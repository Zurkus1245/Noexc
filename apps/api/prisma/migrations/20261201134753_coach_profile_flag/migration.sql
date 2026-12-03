-- CreateEnum
CREATE TYPE "CoachSpecialization" AS ENUM ('strength', 'weight_loss', 'muscle_gain', 'rehab', 'functional', 'nutrition');

-- AlterTable
ALTER TABLE "CoachClient" ADD COLUMN     "flag" VARCHAR(80);

-- AlterTable: searchName is filled for existing users before it becomes required (same fold as the API search key).
ALTER TABLE "User" ADD COLUMN     "experienceYears" SMALLINT,
ADD COLUMN     "searchName" VARCHAR(80),
ADD COLUMN     "specializations" "CoachSpecialization"[] DEFAULT ARRAY[]::"CoachSpecialization"[];

UPDATE "User" SET "searchName" = replace(lower("displayName"), 'ё', 'е');

ALTER TABLE "User" ALTER COLUMN "searchName" SET NOT NULL;

ALTER TABLE "User" ADD CONSTRAINT "User_experienceYears_range" CHECK ("experienceYears" IS NULL OR "experienceYears" BETWEEN 0 AND 40);

-- CreateIndex
CREATE INDEX "User_searchName_trgm" ON "User" USING GIN ("searchName" public.gin_trgm_ops);

-- The flag is health data about the client: an ended link (including account deletion) must not keep it.
ALTER TABLE "CoachClient" ADD CONSTRAINT "CoachClient_ended_has_no_flag" CHECK ("status" <> 'ended' OR "flag" IS NULL);
