-- Solo mode (ADR 0014): a plan, a calendar entry and a workout log may belong to the client without a coach link.
ALTER TABLE "User" ADD COLUMN "showStreak" BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE "PlanVersion" ALTER COLUMN "linkId" DROP NOT NULL, ADD COLUMN "clientId" UUID;
ALTER TABLE "CalendarEntry" ALTER COLUMN "linkId" DROP NOT NULL;
ALTER TABLE "WorkoutLog" ALTER COLUMN "linkId" DROP NOT NULL;

CREATE UNIQUE INDEX "PlanVersion_clientId_version_key" ON "PlanVersion"("clientId", "version");

ALTER TABLE "PlanVersion" ADD CONSTRAINT "PlanVersion_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Exactly one owner: the link of a coach plan or the client of their own plan.
ALTER TABLE "PlanVersion" ADD CONSTRAINT "PlanVersion_one_owner" CHECK (num_nonnulls("linkId", "clientId") = 1);

-- An entry without a link is the client's own, so the client must be known.
ALTER TABLE "CalendarEntry" ADD CONSTRAINT "CalendarEntry_owner_present" CHECK ("linkId" IS NOT NULL OR "clientId" IS NOT NULL);

-- One own workout per day: also decides a race between two requests filling the same day.
CREATE UNIQUE INDEX "CalendarEntry_own_day_key" ON "CalendarEntry"("clientId", "date") WHERE "linkId" IS NULL;
