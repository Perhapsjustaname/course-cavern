'use client';

import { useMemo, useState, useTransition, type FormEvent } from 'react';
import { deleteReview, saveReview, type ReviewState } from '@/app/actions/reviews';
import { Button } from '@/components/button';
import { Dialog } from '@/components/dialog';
import { TextAreaField } from '@/components/form/field';
import { SubmitButton } from '@/components/form/submit-button';
import { useFormAction } from '@/components/form/use-form-action';
import { Notice } from '@/components/notice';
import { STAR_PATH } from '@/components/reviews/stars';
import { cn } from '@/lib/cn';
import { REVIEW_MAX_CHARS } from '@/lib/validation';

const WORDS = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];

/** Stars and an optional comment. Posting again changes the same review. */
export function ReviewForm({
  courseId,
  existing,
}: {
  courseId: string;
  existing: { rating: number; comment: string | null } | null;
}) {
  const save = useMemo(() => saveReview.bind(null, courseId), [courseId]);
  const { state, pending, onSubmit } = useFormAction<ReviewState>(save, undefined);
  const [rating, setRating] = useState(existing?.rating ?? 0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState(existing?.comment ?? '');
  const [confirming, setConfirming] = useState(false);
  const [deleting, startDelete] = useTransition();
  const [deleted, setDeleted] = useState<ReviewState>(undefined);
  const shown = hover || rating;
  // Whichever happened last, a save or a delete, gets the message.
  const result = deleted ?? state;

  function submit(e: FormEvent<HTMLFormElement>) {
    setDeleted(undefined);
    onSubmit(e);
  }

  function remove() {
    startDelete(async () => {
      const r = await deleteReview(courseId);
      setDeleted(r);
      if (r?.ok) {
        setRating(0);
        setComment('');
      }
      setConfirming(false);
    });
  }

  return (
    <div className="rounded-md3-lg bg-md-surface-container p-5 shadow-sm sm:p-6">
      <h3 className="text-title-lg">{existing ? 'Your review' : 'Rate this course'}</h3>
      <form onSubmit={submit} noValidate className="mt-4 flex flex-col gap-5">
        {result?.message ? <Notice tone={result.ok ? 'success' : 'error'}>{result.message}</Notice> : null}

        <fieldset>
          <legend className="text-label-md font-medium text-md-on-surface-variant">Your rating</legend>
          <div className="mt-1 flex items-center gap-3">
            <div className="flex" onMouseLeave={() => setHover(0)}>
              {[1, 2, 3, 4, 5].map((n) => (
                <label key={n} className="cursor-pointer p-0.5" onMouseEnter={() => setHover(n)}>
                  <input
                    type="radio"
                    name="rating"
                    value={n}
                    checked={rating === n}
                    onChange={() => setRating(n)}
                    className="peer sr-only"
                  />
                  <span className="block rounded-full peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-md-primary">
                    <svg
                      viewBox="0 0 20 20"
                      aria-hidden="true"
                      fill="currentColor"
                      className={cn('h-9 w-9 transition-colors duration-150', shown >= n ? 'text-md-primary' : 'text-md-outline-variant')}
                    >
                      <path d={STAR_PATH} />
                    </svg>
                  </span>
                  <span className="sr-only">
                    {n === 1 ? '1 star' : `${n} stars`}, {WORDS[n]}
                  </span>
                </label>
              ))}
            </div>
            <span aria-hidden="true" className="text-body-md text-md-on-surface-variant">
              {WORDS[shown]}
            </span>
          </div>
          {state?.errors?.rating ? <p className="mt-1 text-label-sm text-md-error">{state.errors.rating[0]}</p> : null}
        </fieldset>

        <TextAreaField
          label="Your review (optional)"
          name="comment"
          rows={4}
          maxLength={REVIEW_MAX_CHARS}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          hint="What helped, and who would you recommend it to?"
          error={state?.errors?.comment}
        />

        <div className="flex flex-wrap items-center gap-2">
          <SubmitButton size="md" pending={pending} pendingLabel="Posting">
            {existing ? 'Save changes' : 'Post review'}
          </SubmitButton>
          {existing ? (
            <Button type="button" variant="text" onClick={() => setConfirming(true)}>
              Delete my review
            </Button>
          ) : null}
        </div>
      </form>

      <Dialog open={confirming} onClose={() => setConfirming(false)} title="Delete your review?" tone="danger">
        <p className="text-body-md text-md-on-surface-variant">
          It comes off the course page and out of the average. You can write a new one later.
        </p>
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <Button type="button" variant="text" onClick={() => setConfirming(false)}>
            Keep it
          </Button>
          <Button type="button" variant="danger" disabled={deleting} onClick={remove}>
            {deleting ? 'Deleting' : 'Delete it'}
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
