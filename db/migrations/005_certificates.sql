-- Certificates of completion. One is issued the first time a student finishes a
-- course and is kept after that, even if the course changes, so the names on it
-- are copied in when it is issued. The code is what someone follows or types in
-- to check that a certificate is real.
CREATE TABLE certificate (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    enrolment_id    uuid NOT NULL UNIQUE REFERENCES enrolment (id) ON DELETE CASCADE,
    code            text NOT NULL UNIQUE CHECK (code ~ '^[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$'),
    student_name    text NOT NULL,
    course_title    text NOT NULL,
    instructor_name text NOT NULL,
    issued_at       timestamptz NOT NULL DEFAULT now()
);

-- Students who finished before certificates existed get one dated the day they finished.
INSERT INTO certificate (enrolment_id, code, student_name, course_title, instructor_name, issued_at)
SELECT e.id,
       regexp_replace(upper(substr(md5(gen_random_uuid()::text), 1, 12)), '(.{4})(.{4})(.{4})', '\1-\2-\3'),
       u.name, c.title, p.display_name, e.completed_at
  FROM enrolment e
  JOIN users u ON u.id = e.user_id
  JOIN course c ON c.id = e.course_id
  JOIN instructor_profile p ON p.id = c.instructor_id
 WHERE e.completed_at IS NOT NULL;
