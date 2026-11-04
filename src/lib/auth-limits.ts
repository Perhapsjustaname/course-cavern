import 'server-only';
import bcrypt from 'bcryptjs';
import { headers } from 'next/headers';
import { query, queryOne } from '@/lib/db';

/**
 * Limits on the two things a stranger can make the server do slowly: check a
 * password and hash a new one. Bcrypt is deliberately expensive, so without
 * these a flood of requests slows the site down as well as guessing passwords.
 *
 * Guesses are counted three ways. The same account from the same connection
 * trips first. The account overall stops guessing spread across many
 * connections, and the connection overall stops one trying many accounts. A
 * correct password clears that account's count on that connection.
 */
const WINDOW_MINUTES = 15;
const PER_ACCOUNT_AND_IP = 5;
const PER_ACCOUNT = 20;
const PER_IP = 30;
const SIGNUPS_PER_HOUR_PER_IP = 20;

/**
 * The visitor's address. Cloudflare, and Caddy later, add the address they saw
 * to the end of X-Forwarded-For, so the last entry is the one a visitor cannot
 * forge. Anything before it is whatever they chose to send.
 */
async function clientIp() {
  const last = (await headers()).get('x-forwarded-for')?.split(',').pop()?.trim();
  if (!last) return 'unknown';
  // An IPv6 connection gets a whole /64 to hop around in. Treat it as one address.
  return last.includes(':') ? last.split(':').slice(0, 4).join(':') : last;
}

function waitMessage(oldest: Date[]) {
  const until = Math.max(...oldest.map((d) => new Date(d).getTime())) + WINDOW_MINUTES * 60_000;
  const minutes = Math.max(1, Math.ceil((until - Date.now()) / 60_000));
  return `Too many tries. Wait ${minutes === 1 ? 'a minute' : `${minutes} minutes`}, then try again.`;
}

/**
 * Call before checking a password. Returns what to tell the visitor if they
 * have to wait, or null to go ahead. The try is counted now rather than after
 * the check, so a burst of parallel guesses cannot all get past while each slow
 * check is still running.
 */
export async function startPasswordAttempt(email: string): Promise<string | null> {
  const ip = await clientIp();
  const row = await queryOne<{
    pair: number;
    account: number;
    connection: number;
    pair_oldest: Date | null;
    account_oldest: Date | null;
    connection_oldest: Date | null;
  }>(
    `SELECT count(*) FILTER (WHERE email = $1 AND ip = $2)::int AS pair,
            count(*) FILTER (WHERE email = $1)::int AS account,
            count(*) FILTER (WHERE ip = $2)::int AS connection,
            min(attempted_at) FILTER (WHERE email = $1 AND ip = $2) AS pair_oldest,
            min(attempted_at) FILTER (WHERE email = $1) AS account_oldest,
            min(attempted_at) FILTER (WHERE ip = $2) AS connection_oldest
       FROM auth_attempt
      WHERE kind = 'password' AND attempted_at > now() - make_interval(mins => $3) AND (email = $1 OR ip = $2)`,
    [email, ip, WINDOW_MINUTES],
  );
  const hit = [
    row && row.pair >= PER_ACCOUNT_AND_IP ? row.pair_oldest : null,
    row && row.account >= PER_ACCOUNT ? row.account_oldest : null,
    row && row.connection >= PER_IP ? row.connection_oldest : null,
  ].filter((d): d is Date => d !== null);
  if (hit.length) return waitMessage(hit);

  await query(`INSERT INTO auth_attempt (kind, email, ip) VALUES ('password', $1, $2)`, [email, ip]);
  await query(`DELETE FROM auth_attempt WHERE attempted_at < now() - interval '1 day'`);
  return null;
}

/** The password was right, so these were not guesses. */
export async function clearPasswordAttempts(email: string) {
  await query(`DELETE FROM auth_attempt WHERE kind = 'password' AND email = $1 AND ip = $2`, [email, await clientIp()]);
}

/** Call before hashing a new account's password. Same return as above. */
export async function startSignup(): Promise<string | null> {
  const ip = await clientIp();
  const row = await queryOne<{ n: number }>(
    `SELECT count(*)::int AS n FROM auth_attempt
      WHERE kind = 'signup' AND ip = $1 AND attempted_at > now() - interval '1 hour'`,
    [ip],
  );
  if ((row?.n ?? 0) >= SIGNUPS_PER_HOUR_PER_IP) return 'Too many new accounts from this connection. Try again in an hour.';
  await query(`INSERT INTO auth_attempt (kind, ip) VALUES ('signup', $1)`, [ip]);
  return null;
}

/**
 * Asking a signed-in person for their password again, before something hard to
 * undo. Counted with sign-in guesses, or a stolen session could guess here
 * without limit. Null when it is theirs, otherwise what to tell them.
 */
export async function confirmPassword(user: { id: string; email: string }, password: unknown): Promise<string | null> {
  if (typeof password !== 'string' || !password) return 'Enter your password to confirm.';
  const blocked = await startPasswordAttempt(user.email);
  if (blocked) return blocked;
  const row = await queryOne<{ password_hash: string }>('SELECT password_hash FROM users WHERE id = $1', [user.id]);
  if (!row || !(await bcrypt.compare(password, row.password_hash))) return 'That password is not right.';
  await clearPasswordAttempts(user.email);
  return null;
}
