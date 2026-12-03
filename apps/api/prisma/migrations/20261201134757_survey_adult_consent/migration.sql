-- CreateEnum
CREATE TYPE "Sex" AS ENUM ('female', 'male');

-- CreateEnum
CREATE TYPE "Goal" AS ENUM ('cut', 'bulk', 'strength', 'keep');

-- CreateEnum
CREATE TYPE "Level" AS ENUM ('new', 'mid', 'pro');

-- AlterEnum
ALTER TYPE "ConsentType" ADD VALUE 'adult';

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "birthDate" DATE,
ADD COLUMN     "goal" "Goal",
ADD COLUMN     "heightCm" SMALLINT,
ADD COLUMN     "level" "Level",
ADD COLUMN     "sex" "Sex",
ADD COLUMN     "trainingDays" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
ADD COLUMN     "trainingTime" VARCHAR(5);
