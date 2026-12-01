import 'server-only';
import { query, queryOne } from '@/lib/db';

/**
 * Ratings and reviews. Only students who enrolled and have done at least one
 * lesson can leave one, one per course, and they can change or delete it. An
 * admin can remove a review with a reason. It then stops showing and counting.
 */

const SHOWN = 'r.removed_at IS NULL';

export type RatingSummary = {
  average: number | null;
  count: number;
  /** How many reviews gave 5 stars, 4 stars and so on down to 1. */
  byStars: { stars: number; count: number }[];
};

export async function getRatingSummary(courseId: string): Promise<RatingSummary> {
  const rows = await query<{ rating: number; n: number }>(
    `SELECT r.rating, count(*)::int AS n FROM review r WHERE r.course_id = $1 AND ${SHOWN} GROUP BY r.rating`,
    [courseId],
  );
  const count = rows.reduce((sum, r) => sum + r.n, 0);
  const total = rows.reduce((sum, r) => sum + r.rating * r.n, 0);
  return {
    average: count ? Math.round((total / count) * 10) / 10 : null,
    count,
    byStars: [5, 4, 3, 2, 1].map((stars) => ({ stars, count: rows.find((r) => r.rating === stars)?.n ?? 0 })),
  };
}

export type PublicReview = {
  id: string;
  rating: number;
  comment: string | null;
  created_at: Date;
  updated_at: Date;
  reviewer: string;
};

export async function listReviews(courseId: string, limit = 50): Promise<PublicReview[]> {
  const rows = await query<Omit<PublicReview, 'reviewer'> & { name: string }>(
    `SELECT r.id, r.rating, r.comment, r.created_at, r.updated_at, u.name
       FROM review r
       JOIN enrolment e ON e.id = r.enrolment_id
       JOIN users u ON u.id = e.user_id
      WHERE r.course_id = $1 AND ${SHOWN}
      ORDER BY r.created_at DESC
      LIMIT $2`,
    [courseId, limit],
  );
  return rows.map(({ name, ...r }) => ({ ...r, reviewer: shortName(name) }));
}

/** "Dana Kowalski" shows as "Dana K.", so a public review never carries a full name. */
export function shortName(name: string) {
  const parts = name.trim().split(/\s+/);
  const initial = parts.length > 1 ? Array.from(parts[parts.length - 1]!)[0]!.toUpperCase() : '';
  return initial ? `${parts[0]} ${initial}.` : (parts[0] ?? '');
}

export type MyReview = {
  id: string;
  rating: number;
  comment: string | null;
  removed_at: Date | null;
  removed_note: string | null;
};

export async function getMyReview(enrolmentId: string) {
  return queryOne<MyReview>(
    'SELECT id, rating, comment, removed_at, removed_note FROM review WHERE enrolment_id = $1',
    [enrolmentId],
  );
}
