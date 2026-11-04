-- Limits on password guesses and new accounts, signing out other devices when
-- a password changes, and taking a live course down.

-- Counted so they can be limited. Rows only matter for a short window and are
-- cleared out as new ones arrive.
CREATE TABLE auth_attempt (
    id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    kind         text NOT NULL CHECK (kind IN ('password', 'signup')),
    -- Who the password guess was for. Empty for new accounts.
    email        text,
    ip           text NOT NULL,
    attempted_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX auth_attempt_email_idx ON auth_attempt (kind, email, attempted_at);
CREATE INDEX auth_attempt_ip_idx ON auth_attempt (kind, ip, attempted_at);
CREATE INDEX auth_attempt_time_idx ON auth_attempt (attempted_at);

-- Goes up when a password changes. A session cookie carries the number it was
-- issued under, so every cookie from before the change stops working.
ALTER TABLE users ADD COLUMN session_version integer NOT NULL DEFAULT 0;

-- An admin pulling a live course is recorded like any other decision.
ALTER TABLE course_decision DROP CONSTRAINT course_decision_decision_check;
ALTER TABLE course_decision ADD CONSTRAINT course_decision_decision_check
    CHECK (decision IN ('approved', 'changes_requested', 'taken_down'));
