import 'server-only';
import { queryOne } from '@/lib/db';

/**
 * SQL for a new certificate code: twelve hex digits in groups of four, like
 * 3F9A-0C21-B47E. Made in the database, the same way 005_certificates.sql made
 * the first ones.
 */
export const NEW_CERTIFICATE_CODE = String.raw`regexp_replace(upper(substr(md5(gen_random_uuid()::text), 1, 12)), '(.{4})(.{4})(.{4})', '\1-\2-\3')`;

const CODE = /^[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$/;

export type Certificate = {
  code: string;
  student_name: string;
  course_title: string;
  instructor_name: string;
  issued_at: Date;
  owner_id: string;
};

/** Anyone with the code can see the certificate. Anything that is not a real one is null. */
export async function getCertificate(raw: string) {
  const code = raw.toUpperCase();
  if (!CODE.test(code)) return null;
  return queryOne<Certificate>(
    `SELECT ct.code, ct.student_name, ct.course_title, ct.instructor_name, ct.issued_at, e.user_id AS owner_id
       FROM certificate ct JOIN enrolment e ON e.id = ct.enrolment_id
      WHERE ct.code = $1`,
    [code],
  );
}

export async function getCertificateCode(enrolmentId: string) {
  const row = await queryOne<{ code: string }>('SELECT code FROM certificate WHERE enrolment_id = $1', [enrolmentId]);
  return row?.code ?? null;
}
