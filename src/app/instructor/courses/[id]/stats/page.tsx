import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { requireInstructor } from '@/lib/dal';
import { getOwnedCourse } from '@/lib/courses';
import { getCourseStats } from '@/lib/stats';
import { getRatingSummary } from '@/lib/reviews';
import { formatRating } from '@/components/reviews/stars';
import { isUuid } from '@/lib/ids';
import { Notice } from '@/components/notice';
import { ProgressBar } from '@/components/learn/progress-bar';
import { LESSON_KINDS } from '@/lib/constants';
import { plural } from '@/lib/format';
import { cn } from '@/lib/cn';

export const metadata: Metadata = { title: 'Stats | Course Cavern' };

const KIND_LABEL: Record<string, string> = Object.fromEntries(LESSON_KINDS.map((k) => [k.value, k.label]));
const percent = (n: number, of: number) => (of ? Math.round((n / of) * 100) : 0);

/** How many of the students still going stopped at the same lesson, worded for one student or for all of them. */
function stopNote(stopped: number, unfinished: number) {
  if (unfinished === 1) return 'The one student who has not finished stopped here.';
  if (stopped === unfinished) return `All ${unfinished} students who have not finished stopped here.`;
  return `${stopped} of the ${unfinished} students who have not finished stopped here.`;
}

function Figure({ label, value, note, className }: { label: string; value: string; note?: string; className?: string }) {
  return (
    <div className={cn('rounded-md3-lg bg-md-surface-container p-5 shadow-sm', className)}>
      <p className="text-label-md text-md-on-surface-variant">{label}</p>
      <p className="mt-1 text-headline-md font-medium tracking-tight tabular-nums">{value}</p>
      {note ? <p className="mt-1 text-label-sm text-md-on-surface-variant">{note}</p> : null}
    </div>
  );
}

export default async function StatsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { instructor } = await requireInstructor(`/instructor/courses/${id}/stats`);
  if (!isUuid(id)) notFound();
  const course = await getOwnedCourse(id, instructor.id);
  if (!course) notFound();
  const [stats, rating] = await Promise.all([getCourseStats(course.id), getRatingSummary(course.id)]);

  if (!stats.students) {
    return (
      <section className="rounded-md3-2xl bg-md-surface-container px-6 py-12 text-center sm:px-10">
        <h2 className="text-title-lg">No students yet</h2>
        <p className="mx-auto mt-2 max-w-md text-body-md text-md-on-surface-variant">
          {course.status === 'published'
            ? 'These numbers fill in once people enrol.'
            : 'Once the course is published and people enrol, this page shows how far they get.'}
        </p>
      </section>
    );
  }

  const unfinished = stats.students - stats.finished;

  return (
    <div className="flex flex-col gap-8">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Figure label="Students enrolled" value={String(stats.students)} />
        <Figure
          label="Finished the course"
          value={`${percent(stats.finished, stats.students)}%`}
          note={`${stats.finished} of ${plural(stats.students, 'student')}`}
        />
        <Figure label="Active in the last 7 days" value={String(stats.activeThisWeek)} />
        <Figure
          label="Average rating"
          value={rating.average === null ? 'None yet' : `${formatRating(rating.average)} / 5`}
          note={rating.count ? `From ${plural(rating.count, 'review')}` : 'No reviews yet.'}
        />
        <Figure
          label="Sales"
          value="None yet"
          note="Payments are not switched on yet."
          className="col-span-2 lg:col-span-1"
        />
      </div>

      {stats.stuck ? (
        <Notice tone="warning" title={`Where students stop: lesson ${stats.stuck.lesson.number}, ${stats.stuck.lesson.title}`}>
          {stopNote(stats.stuck.students, unfinished)}
        </Notice>
      ) : (
        <Notice tone="success">Everyone who enrolled has finished the course.</Notice>
      )}

      <section className="rounded-md3-2xl bg-md-surface-container p-6 shadow-sm sm:p-8">
        <h2 className="text-title-lg">Lesson by lesson</h2>
        <p className="mt-1 text-label-md text-md-on-surface-variant">How many students have done each lesson.</p>
        <ol className="mt-6 flex flex-col gap-5">
          {stats.lessons.map((l) => (
            <li key={l.id} className="grid gap-x-8 gap-y-2 sm:grid-cols-[1fr_15rem] sm:items-center">
              <div className="min-w-0">
                <p className="text-body-md break-words">
                  <span className="text-md-on-surface-variant tabular-nums">{l.number}.</span> {l.title}
                  {stats.stuck?.lesson.id === l.id ? (
                    <span className="ml-2 inline-block rounded-full bg-md-tertiary-container px-2.5 py-0.5 align-middle text-label-sm font-medium text-md-on-tertiary-container">
                      Most stop here
                    </span>
                  ) : null}
                </p>
                <p className="text-label-sm text-md-on-surface-variant">
                  Section {l.section}  ·  {KIND_LABEL[l.kind]}
                </p>
              </div>
              <div>
                <ProgressBar done={l.done} total={stats.students} label={`${l.done} of ${stats.students} students have done this lesson`} />
                <p className="mt-1 text-label-sm text-md-on-surface-variant tabular-nums">
                  {l.done} of {stats.students} ({percent(l.done, stats.students)}%)
                </p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {stats.quizzes.length ? (
        <section className="rounded-md3-2xl bg-md-surface-container p-6 shadow-sm sm:p-8">
          <h2 className="text-title-lg">Quizzes</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[34rem] text-left text-body-md">
              <thead className="text-label-md text-md-on-surface-variant">
                <tr>
                  <th className="pb-2 pr-4 font-medium">Quiz</th>
                  <th className="pb-2 pr-4 font-medium">Students who tried</th>
                  <th className="pb-2 pr-4 font-medium">Passed</th>
                  <th className="pb-2 pr-4 font-medium">Average score</th>
                  <th className="pb-2 font-medium">Attempts</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {stats.quizzes.map((q) => (
                  <tr key={q.lessonId} className="border-t border-md-outline/15">
                    <td className="py-3 pr-4 break-words">
                      <span className="text-md-on-surface-variant">{q.number}.</span> {q.title}
                    </td>
                    <td className="py-3 pr-4">{q.tried}</td>
                    <td className="py-3 pr-4">{q.tried ? `${q.passed} (${percent(q.passed, q.tried)}%)` : '0'}</td>
                    <td className="py-3 pr-4">{q.averageScore === null ? 'No attempts' : `${q.averageScore}%`}</td>
                    <td className="py-3">{q.attempts}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      <p className="text-label-sm text-md-on-surface-variant">
        Counts include everyone who has enrolled. Your own previews and checks by reviewers are not counted.
      </p>
    </div>
  );
}
