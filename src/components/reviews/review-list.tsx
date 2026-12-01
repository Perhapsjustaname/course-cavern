import { ProgressBar } from '@/components/learn/progress-bar';
import { RemoveReview } from '@/components/reviews/remove-review';
import { Stars, formatRating } from '@/components/reviews/stars';
import { formatDate, plural } from '@/lib/format';
import type { PublicReview, RatingSummary } from '@/lib/reviews';

/** The average, and how many reviews gave each number of stars. */
export function RatingBreakdown({ summary }: { summary: RatingSummary & { average: number } }) {
  return (
    <div className="flex flex-col gap-5 rounded-md3-lg bg-md-surface-container p-5 shadow-sm sm:flex-row sm:items-center sm:gap-8 sm:p-6">
      <div className="text-center sm:w-36 sm:shrink-0">
        <p className="text-[2.75rem] leading-none font-medium tracking-tight tabular-nums">{formatRating(summary.average)}</p>
        <Stars value={summary.average} className="mt-2 text-[1.15rem]" />
        <p className="mt-1 text-label-md text-md-on-surface-variant">{plural(summary.count, 'review')}</p>
      </div>
      <ul className="flex flex-1 flex-col gap-1.5">
        {summary.byStars.map((b) => (
          <li key={b.stars} className="grid grid-cols-[3.5rem_1fr_1.5rem] items-center gap-3 text-label-md text-md-on-surface-variant tabular-nums">
            <span>{plural(b.stars, 'star')}</span>
            <ProgressBar done={b.count} total={summary.count} label={`${plural(b.count, 'review')} gave ${plural(b.stars, 'star')}`} />
            <span className="text-right">{b.count}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ReviewList({ reviews, canRemove }: { reviews: PublicReview[]; canRemove: boolean }) {
  return (
    <ol className="flex flex-col gap-3">
      {reviews.map((r) => (
        <li key={r.id} className="rounded-md3-lg bg-md-surface-container p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <p className="flex items-center gap-2.5">
              <Stars value={r.rating} className="text-[1rem]" />
              <span className="text-label-md font-medium">{r.reviewer}</span>
            </p>
            {/* A div, not a p: the admin's remove button brings a dialog and a form with it. */}
            <div className="flex items-center gap-1 text-label-sm text-md-on-surface-variant">
              <span>
                {formatDate(r.created_at)}
                {r.updated_at.getTime() - r.created_at.getTime() > 60_000 ? ', edited' : ''}
              </span>
              {canRemove ? <RemoveReview reviewId={r.id} reviewer={r.reviewer} /> : null}
            </div>
          </div>
          {r.comment ? <p className="mt-2 text-body-md break-words whitespace-pre-line">{r.comment}</p> : null}
        </li>
      ))}
    </ol>
  );
}
