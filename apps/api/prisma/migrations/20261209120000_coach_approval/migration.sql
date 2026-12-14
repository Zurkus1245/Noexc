-- Coach approval (ADR 0019): a coach applies, the operator approves or rejects; clients carry no value.
CREATE TYPE "CoachApproval" AS ENUM ('pending', 'approved', 'rejected');
ALTER TABLE "User" ADD COLUMN "coachApproval" "CoachApproval";
-- Coaches from before this change: development data only, kept usable.
UPDATE "User" SET "coachApproval" = 'approved' WHERE "role" = 'coach';
ALTER TABLE "User" ADD CONSTRAINT "User_coachApproval_role" CHECK (("role" = 'coach') = ("coachApproval" IS NOT NULL));
-- The operator lists open applications.
CREATE INDEX "User_coachApproval_pending_idx" ON "User" ("createdAt") WHERE "coachApproval" = 'pending';
