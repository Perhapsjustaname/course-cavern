'use server';

import bcrypt from 'bcryptjs';
import { revalidatePath } from 'next/cache';
import { confirmPassword } from '@/lib/auth-limits';
import { requireUser } from '@/lib/dal';
import { query, queryOne } from '@/lib/db';
import { createSession } from '@/lib/session';
import { fieldErrors, formText, nameSchema, passwordChangeSchema, type FieldErrors } from '@/lib/validation';

export type AccountState = { errors?: FieldErrors; message?: string; ok?: boolean } | undefined;

export async function updateName(_prev: AccountState, form: FormData): Promise<AccountState> {
  const user = await requireUser('/account');
  const parsed = nameSchema.safeParse(formText(form, 'name'));
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  await query('UPDATE users SET name = $2, updated_at = now() WHERE id = $1', [user.id, parsed.data.name]);
  // The header shows the name's initials on every page.
  revalidatePath('/', 'layout');
  return { ok: true, message: 'Saved.' };
}

export async function changePassword(_prev: AccountState, form: FormData): Promise<AccountState> {
  const user = await requireUser('/account');
  const parsed = passwordChangeSchema.safeParse(formText(form, 'current', 'password', 'confirm'));
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };

  const wrong = await confirmPassword(user, parsed.data.current);
  if (wrong) return { errors: { current: [wrong] } };

  const hash = await bcrypt.hash(parsed.data.password, 12);
  const row = await queryOne<{ session_version: number }>(
    `UPDATE users SET password_hash = $2, session_version = session_version + 1, updated_at = now()
      WHERE id = $1 RETURNING session_version`,
    [user.id, hash],
  );
  // Every other device is signed out now. This one gets a fresh cookie and stays in.
  await createSession(user.id, row!.session_version);
  return { ok: true, message: 'Password changed. Any other devices have been signed out.' };
}
