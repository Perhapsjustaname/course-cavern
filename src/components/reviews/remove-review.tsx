'use client';

import { useMemo, useState } from 'react';
import { removeReview, type ReviewState } from '@/app/actions/reviews';
import { Button } from '@/components/button';
import { Dialog } from '@/components/dialog';
import { TextAreaField } from '@/components/form/field';
import { SubmitButton } from '@/components/form/submit-button';
import { useFormAction } from '@/components/form/use-form-action';
import { Notice } from '@/components/notice';

/** Admins only. The review is kept with the reason, but stops showing and counting. */
export function RemoveReview({ reviewId, reviewer }: { reviewId: string; reviewer: string }) {
  const [open, setOpen] = useState(false);
  const action = useMemo(() => removeReview.bind(null, reviewId), [reviewId]);
  const { state, pending, onSubmit } = useFormAction<ReviewState>(action, undefined);

  return (
    <>
      <Button type="button" variant="text" size="sm" onClick={() => setOpen(true)}>
        Remove
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={`Remove ${reviewer}'s review?`} tone="danger">
        <p className="text-body-md text-md-on-surface-variant">
          It comes off the course page and out of the average. The student sees your note and cannot post it again.
        </p>
        <form onSubmit={onSubmit} noValidate className="mt-5 flex flex-col gap-5">
          {state?.message && !state.ok ? <Notice tone="error">{state.message}</Notice> : null}
          <TextAreaField
            // Every review on the page has one of these dialogs, so each field needs its own id.
            id={`remove-note-${reviewId}`}
            label="Why it is coming down"
            name="note"
            rows={3}
            hint="For example: abusive, or not about the course."
            error={state?.errors?.note}
          />
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="text" onClick={() => setOpen(false)}>
              Keep it
            </Button>
            <SubmitButton size="md" variant="danger" pending={pending} pendingLabel="Removing">
              Remove it
            </SubmitButton>
          </div>
        </form>
      </Dialog>
    </>
  );
}
