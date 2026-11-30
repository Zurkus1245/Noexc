/*
  Warnings:

  - Added the required column `clientId` to the `NutritionTargetVersion` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "NutritionTargetVersion" ADD COLUMN     "clientId" UUID NOT NULL;

-- CreateIndex
CREATE INDEX "NutritionTargetVersion_clientId_idx" ON "NutritionTargetVersion"("clientId");

-- AddForeignKey
ALTER TABLE "NutritionTargetVersion" ADD CONSTRAINT "NutritionTargetVersion_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
