import 'server-only';
import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';

/**
 * Stateless session: a signed cookie that carries the user id and the session
 * version it was issued under. Role and application status are read fresh from
 * the database on every request (see dal.ts), so when an admin approves someone
 * it takes effect on their next click rather than whenever their cookie happens
 * to expire. Changing a password bumps the version, which ends every older cookie.
 */
export const SESSION_COOKIE = 'cc_session';
const MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

function key() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('SESSION_SECRET is missing or too short. Start the app with `npm run dev`.');
  }
  return new TextEncoder().encode(secret);
}

export type SessionPayload = { sub: string; v: number };

export async function encrypt(userId: string, version: number): Promise<string> {
  return new SignJWT({ v: version })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE_SECONDS}s`)
    .sign(key());
}

export async function decrypt(token: string | undefined): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: ['HS256'] });
    if (typeof payload.sub !== 'string') return null;
    // Cookies from before versions existed count as version 0.
    return { sub: payload.sub, v: typeof payload.v === 'number' ? payload.v : 0 };
  } catch {
    return null;
  }
}

export async function createSession(userId: string, version: number) {
  const token = await encrypt(userId, version);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: MAX_AGE_SECONDS,
  });
}

export async function deleteSession() {
  (await cookies()).delete(SESSION_COOKIE);
}
