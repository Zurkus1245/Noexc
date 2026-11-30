-- CreateEnum
CREATE TYPE "WorkoutLogStatus" AS ENUM ('in_progress', 'completed');

-- CreateTable
CREATE TABLE "WorkoutLog" (
    "id" UUID NOT NULL,
    "linkId" UUID NOT NULL,
    "clientId" UUID NOT NULL,
    "calendarEntryId" UUID,
    "date" DATE NOT NULL,
    "workoutKey" UUID NOT NULL,
    "planVersion" INTEGER NOT NULL,
    "blockTitle" VARCHAR(80),
    "workout" JSONB NOT NULL,
    "status" "WorkoutLogStatus" NOT NULL,
    "rpe" SMALLINT,
    "wellbeing" VARCHAR(16),
    "comment" VARCHAR(500),
    "startedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMPTZ(3),
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "WorkoutLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SetLog" (
    "id" UUID NOT NULL,
    "logId" UUID NOT NULL,
    "exerciseKey" UUID NOT NULL,
    "setIndex" SMALLINT NOT NULL,
    "reps" SMALLINT NOT NULL,
    "weightKg" DECIMAL(6,2),
    "loggedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "SetLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductEvent" (
    "id" UUID NOT NULL,
    "type" VARCHAR(48) NOT NULL,
    "userId" UUID NOT NULL,
    "linkId" UUID,
    "occurredAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ProductEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "WorkoutLog_calendarEntryId_key" ON "WorkoutLog"("calendarEntryId");

-- CreateIndex
CREATE INDEX "WorkoutLog_clientId_date_idx" ON "WorkoutLog"("clientId", "date");

-- CreateIndex
CREATE INDEX "WorkoutLog_linkId_date_idx" ON "WorkoutLog"("linkId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "SetLog_logId_exerciseKey_setIndex_key" ON "SetLog"("logId", "exerciseKey", "setIndex");

-- CreateIndex
CREATE INDEX "ProductEvent_type_occurredAt_idx" ON "ProductEvent"("type", "occurredAt");

-- CreateIndex
CREATE UNIQUE INDEX "ProductEvent_linkId_type_key" ON "ProductEvent"("linkId", "type");

-- AddForeignKey
ALTER TABLE "WorkoutLog" ADD CONSTRAINT "WorkoutLog_linkId_fkey" FOREIGN KEY ("linkId") REFERENCES "CoachClient"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkoutLog" ADD CONSTRAINT "WorkoutLog_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkoutLog" ADD CONSTRAINT "WorkoutLog_calendarEntryId_fkey" FOREIGN KEY ("calendarEntryId") REFERENCES "CalendarEntry"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SetLog" ADD CONSTRAINT "SetLog_logId_fkey" FOREIGN KEY ("logId") REFERENCES "WorkoutLog"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductEvent" ADD CONSTRAINT "ProductEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Ranges mirror LOG_LIMITS in packages/contracts; the database refuses what the contract would.
ALTER TABLE "WorkoutLog" ADD CONSTRAINT "WorkoutLog_rpe_range" CHECK ("rpe" BETWEEN 1 AND 10);
ALTER TABLE "WorkoutLog" ADD CONSTRAINT "WorkoutLog_completed_has_time" CHECK (("status" = 'completed') = ("completedAt" IS NOT NULL));
ALTER TABLE "SetLog" ADD CONSTRAINT "SetLog_ranges" CHECK ("setIndex" BETWEEN 1 AND 20 AND "reps" BETWEEN 0 AND 999 AND ("weightKg" IS NULL OR "weightKg" BETWEEN 0 AND 500));
