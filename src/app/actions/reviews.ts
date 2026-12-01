'use server';

import { revalidatePath } from 'next/cache';
import { getCurrentUser, requireAdmin } from '@/lib/dal';
import { query, queryOne } from '@/lib/db';
import { isUuid } from '@/lib/ids';
import { decisionNoteSchema, fieldErrors, formText, reviewSchema } from '@/lib/validation';

export type ReviewState =
  | { ok?: boolean; message?: string; errors?: { rating?: string[]; comment?: string[]; note?: string[] } }
  | undefined;

type Standing = { enrolment_id: string; live: boolean; lessons_done: number; review_id: string | null; removed: boolean };

/** Where a student stands with a course: enrolled or not, how far in, and any review they left. */
async function standing(userId: string, courseId: string) {
  return queryOne<Standing>(
    `SELECT e.id AS enrolment_id,
            (c.status = 'published' AND p.status = 'approved') AS live,
            (SELECT count(*)::int FROM progress pr WHERE pr.enrolment_id = e.id) AS lessons_done,
            r.id AS review_id, (r.removed_at IS NOT NULL) AS removed
       FROM enrolment e
       JOIN course c ON c.id = e.course_id
       JOIN instructor_profile p ON p.id = c.instructor_id
       LEFT JOIN review r ON r.enrolment_id = e.id
      WHERE e.user_id = $1 AND e.course_id = $2`,
    [userId, courseId],
  );
}

/**
 * Post or change a review. The page only offers the form to students who can
 * use it, and every rule is checked again here, since anyone can call this.
 */
export async function saveReview(courseId: string, _prev: ReviewState, form: FormData): Promise<ReviewState> {
  const user = await getCurrentUser();
  if (!user) return { message: 'Sign in to review this course.' };
  if (user.role === 'admin') return { message: 'Admins check reviews, so they cannot leave one.' };
  if (!isUuid(courseId)) return { message: 'Course not found.' };

  const s = await standing(user.id, courseId);
  if (!s) return { message: 'Only students taking this course can review it.' };
  if (s.removed) return { message: 'An admin removed your review, so it cannot be changed.' };
  if (!s.live) return { message: 'This course is offline for now, so reviews are closed.' };
  if (!s.lessons_done) return { message: 'Do at least one lesson first, so your review is about the course itself.' };

  const parsed = reviewSchema.safeParse(formText(form, 'rating', 'comment'));
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };

  const saved = await queryOne<{ id: string }>(
    `INSERT INTO review (enrolment_id, course_id, rating, comment) VALUES ($1, $2, $3, $4)
     ON CONFLICT (enrolment_id) DO UPDATE
        SET rating = EXCLUDED.rating, comment = EXCLUDED.comment, updated_at = now()
      WHERE review.removed_at IS NULL
     RETURNING id`,
    [s.enrolment_id, courseId, parsed.data.rating, parsed.data.comment ?? null],
  );
  if (!saved) return { message: 'An admin removed your review, so it cannot be changed.' };

  revalidatePath('/', 'layout');
  return { ok: true, message: s.review_id ? 'Your review is updated.' : 'Thanks. Your review is up.' };
}

export async function deleteReview(courseId: string): Promise<ReviewState> {
  const user = await getCurrentUser();
  if (!user) return { message: 'Sign in first.' };
  if (!isUuid(courseId)) return { message: 'Review not found.' };
  const s = await standing(user.id, courseId);
  if (!s?.review_id) return { message: 'Review not found.' };
  if (s.removed) return { message: 'An admin removed this review already.' };

  await query('DELETE FROM review WHERE id = $1 AND removed_at IS NULL', [s.review_id]);
  revalidatePath('/', 'layout');
  return { ok: true, message: 'Your review is deleted.' };
}

/** Take down a review that breaks the rules. It is kept, with who removed it and why. */
export async function removeReview(reviewId: string, _prev: ReviewState, form: FormData): Promise<ReviewState> {
  const admin = await requireAdmin();
  if (!isUuid(reviewId)) return { message: 'Review not found.' };

  const note = decisionNoteSchema.safeParse(form.get('note') ?? '');
  if (!note.success) return { errors: { note: ['Keep the note under 2,000 characters.'] } };
  if (!note.data) return { errors: { note: ['Say why. The student sees this note.'] } };

  const removed = await queryOne<{ id: string }>(
    `UPDATE review SET removed_at = now(), removed_by = $2, removed_note = $3
      WHERE id = $1 AND removed_at IS NULL
     RETURNING id`,
    [reviewId, admin.id, note.data],
  );
  if (!removed) return { message: 'This review is gone already. Someone may have got to it first.' };

  revalidatePath('/', 'layout');
  return { ok: true, message: 'Review removed.' };
}
