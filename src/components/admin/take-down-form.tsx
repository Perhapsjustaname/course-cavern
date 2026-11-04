'use client';

import { useMemo, useState } from 'react';
import { takeDownCourse, type DecisionState } from '@/app/actions/admin';
import { Button } from '@/components/button';
import { Dialog } from '@/components/dialog';
import { TextAreaField } from '@/components/form/field';
import { SubmitButton } from '@/components/form/submit-button';
import { useFormAction } from '@/components/form/use-form-action';
import { Notice } from '@/components/notice';
import { plural } from '@/lib/format';

/** For a live course that should not be. The reason goes to its instructor. */
export function TakeDownForm({ courseId, students }: { courseId: string; students: number }) {
  const [open, setOpen] = useState(false);
  const action = useMemo(() => takeDownCourse.bind(null, courseId), [courseId]);
  const { state, pending, onSubmit } = useFormAction<DecisionState>(action, undefined);

  return (
    <>
      <Button type="button" variant="danger-outlined" onClick={() => setOpen(true)}>
        Take this course down
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Take this course down?" tone="danger">
        <p className="text-body-md text-md-on-surface-variant">
          It leaves the catalogue straight away.{' '}
          {students ? `${plural(students, 'enrolled student')} ${students === 1 ? 'keeps' : 'keep'} their progress but cannot open any lessons. ` : ''}
          The instructor sees your note, and it has to pass review again before it comes back.
        </p>
        <form onSubmit={onSubmit} noValidate className="mt-5 flex flex-col gap-5">
          {state?.message ? <Notice tone="error">{state.message}</Notice> : null}
          <TextAreaField
            label="Why it is coming down"
            name="note"
            rows={4}
            hint="The instructor sees this, so say what has to change."
            error={state?.errors?.note}
          />
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="text" onClick={() => setOpen(false)}>
              Keep it live
            </Button>
            <SubmitButton size="md" variant="danger" pending={pending} pendingLabel="Taking it down">
              Take it down
            </SubmitButton>
          </div>
        </form>
      </Dialog>
    </>
  );
}
