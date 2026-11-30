import 'server-only';
import { query } from '@/lib/db';
import { getOutline, type LessonKind } from '@/lib/courses';

export type LessonStat = { id: string; title: string; kind: LessonKind; section: number; number: number; done: number };

export type QuizStat = {
  lessonId: string;
  title: string;
  number: number;
  tried: number;
  passed: number;
  averageScore: number | null;
  attempts: number;
};

export type CourseStats = {
  students: number;
  /** Done every lesson the course has now, the same test My learning uses. */
  finished: number;
  activeThisWeek: number;
  lessons: LessonStat[];
  /** The lesson most unfinished students have not done yet, counting only the first gap in each. */
  stuck: { lesson: LessonStat; students: number } | null;
  quizzes: QuizStat[];
};

/**
 * How students are getting on with one course. Only enrolments count, so the
 * instructor's own previews and an admin's review never show up here.
 */
export async function getCourseStats(courseId: string): Promise<CourseStats> {
  const [outline, enrolments, progress, attempts] = await Promise.all([
    getOutline(courseId),
    query<{ id: string; active: boolean }>(
      `SELECT id, last_active_at > now() - interval '7 days' AS active FROM enrolment WHERE course_id = $1`,
      [courseId],
    ),
    query<{ enrolment_id: string; lesson_id: string }>(
      `SELECT pr.enrolment_id, pr.lesson_id
         FROM progress pr JOIN enrolment e ON e.id = pr.enrolment_id
        WHERE e.course_id = $1`,
      [courseId],
    ),
    query<{ lesson_id: string; tried: number; passed: number; average_score: number | null; attempts: number }>(
      `SELECT qa.lesson_id,
              count(DISTINCT qa.enrolment_id)::int AS tried,
              (count(DISTINCT qa.enrolment_id) FILTER (WHERE qa.passed))::int AS passed,
              round(avg(qa.score_percent))::int AS average_score,
              count(*)::int AS attempts
         FROM quiz_attempt qa JOIN enrolment e ON e.id = qa.enrolment_id
        WHERE e.course_id = $1
        GROUP BY qa.lesson_id`,
      [courseId],
    ),
  ]);

  let number = 0;
  const lessons: LessonStat[] = outline.flatMap((s, i) =>
    s.lessons.map((l) => ({ id: l.id, title: l.title, kind: l.kind, section: i + 1, number: ++number, done: 0 })),
  );
  const byId = new Map(lessons.map((l) => [l.id, l]));
  const doneBy = new Map(enrolments.map((e) => [e.id, new Set<string>()]));
  for (const p of progress) {
    const lesson = byId.get(p.lesson_id);
    if (!lesson) continue;
    lesson.done++;
    doneBy.get(p.enrolment_id)?.add(p.lesson_id);
  }

  let finished = 0;
  const waitingAt = new Map<string, number>();
  for (const done of doneBy.values()) {
    const next = lessons.find((l) => !done.has(l.id));
    if (lessons.length && !next) finished++;
    else if (next) waitingAt.set(next.id, (waitingAt.get(next.id) ?? 0) + 1);
  }
  let stuck: CourseStats['stuck'] = null;
  for (const l of lessons) {
    const n = waitingAt.get(l.id) ?? 0;
    if (n > (stuck?.students ?? 0)) stuck = { lesson: l, students: n };
  }

  const tries = new Map(attempts.map((a) => [a.lesson_id, a]));
  const quizzes = lessons
    .filter((l) => l.kind === 'quiz')
    .map((l) => {
      const a = tries.get(l.id);
      return {
        lessonId: l.id,
        title: l.title,
        number: l.number,
        tried: a?.tried ?? 0,
        passed: a?.passed ?? 0,
        averageScore: a?.average_score ?? null,
        attempts: a?.attempts ?? 0,
      };
    });

  return {
    students: enrolments.length,
    finished,
    activeThisWeek: enrolments.filter((e) => e.active).length,
    lessons,
    stuck,
    quizzes,
  };
}
