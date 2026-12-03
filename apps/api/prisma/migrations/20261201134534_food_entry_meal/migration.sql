-- CreateEnum
CREATE TYPE "Meal" AS ENUM ('breakfast', 'lunch', 'snack', 'dinner');

-- AlterTable
ALTER TABLE "FoodEntry" ADD COLUMN     "meal" "Meal";
