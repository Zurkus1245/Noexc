-- ADR 0021: an operator blocks an account; both set together or both null.
ALTER TABLE "User" ADD COLUMN "blockedAt" TIMESTAMPTZ(3), ADD COLUMN "blockReason" VARCHAR(200);
ALTER TABLE "User" ADD CONSTRAINT "User_block_pair" CHECK (("blockedAt" IS NULL) = ("blockReason" IS NULL));
-- Weekly active clients and retention read completed workouts by completion time.
CREATE INDEX "WorkoutLog_completedAt_idx" ON "WorkoutLog" ("completedAt") WHERE "status" = 'completed';
