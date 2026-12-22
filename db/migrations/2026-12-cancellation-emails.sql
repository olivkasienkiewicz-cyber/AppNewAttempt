-- On/off switches for "session cancelled" emails. Run once BEFORE deploying
-- the code that uses them. Both are on by default.
--
-- cancel_email_tutor: email this tutor when a student/parent cancels.
-- cancel_email_admin: email the admin about every cancellation. Only read
-- for the ADMIN_EMAIL account (which may also be a tutor, hence two columns).

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS cancel_email_tutor boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS cancel_email_admin boolean NOT NULL DEFAULT true;
