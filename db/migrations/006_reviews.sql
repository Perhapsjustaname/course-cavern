-- Ratings and reviews. The review table has been here since 001, one per
-- enrolment, so one per student per course. This adds what the feature needs
-- around it: when a review was last changed, a length limit on the comment, and
-- a record when an admin removes one. A removed review stays in the table so
-- there is a record of who removed it and why, but it stops showing and
-- counting, and its author cannot put it back by editing it.
ALTER TABLE review
    ADD COLUMN updated_at   timestamptz NOT NULL DEFAULT now(),
    ADD COLUMN removed_at   timestamptz,
    ADD COLUMN removed_by   uuid REFERENCES users (id),
    ADD COLUMN removed_note text,
    ADD CONSTRAINT review_comment_length CHECK (comment IS NULL OR char_length(comment) <= 1000),
    ADD CONSTRAINT review_removal_recorded
        CHECK (removed_at IS NULL OR (removed_by IS NOT NULL AND removed_note IS NOT NULL));
