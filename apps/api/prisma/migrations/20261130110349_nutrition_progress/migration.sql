-- CreateTable
CREATE TABLE "NutritionTargetVersion" (
    "id" UUID NOT NULL,
    "linkId" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "content" JSONB NOT NULL,
    "createdById" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NutritionTargetVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NutritionDay" (
    "clientId" UUID NOT NULL,
    "date" DATE NOT NULL,
    "kcal" INTEGER NOT NULL,
    "proteinG" DECIMAL(5,1) NOT NULL,
    "fatG" DECIMAL(5,1) NOT NULL,
    "carbsG" DECIMAL(5,1) NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "NutritionDay_pkey" PRIMARY KEY ("clientId","date")
);

-- CreateTable
CREATE TABLE "BodyEntry" (
    "clientId" UUID NOT NULL,
    "date" DATE NOT NULL,
    "weightKg" DECIMAL(4,1),
    "waistCm" DECIMAL(4,1),
    "chestCm" DECIMAL(4,1),
    "hipsCm" DECIMAL(4,1),
    "bicepsCm" DECIMAL(4,1),
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "BodyEntry_pkey" PRIMARY KEY ("clientId","date")
);

-- CreateIndex
CREATE UNIQUE INDEX "NutritionTargetVersion_linkId_version_key" ON "NutritionTargetVersion"("linkId", "version");

-- AddForeignKey
ALTER TABLE "NutritionTargetVersion" ADD CONSTRAINT "NutritionTargetVersion_linkId_fkey" FOREIGN KEY ("linkId") REFERENCES "CoachClient"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NutritionTargetVersion" ADD CONSTRAINT "NutritionTargetVersion_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NutritionDay" ADD CONSTRAINT "NutritionDay_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BodyEntry" ADD CONSTRAINT "BodyEntry_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Ranges mirror NUTRITION_LIMITS and BODY_LIMITS in packages/contracts; the database refuses what the contract would.
ALTER TABLE "NutritionDay" ADD CONSTRAINT "NutritionDay_ranges" CHECK ("kcal" BETWEEN 0 AND 10000 AND "proteinG" BETWEEN 0 AND 1000 AND "fatG" BETWEEN 0 AND 1000 AND "carbsG" BETWEEN 0 AND 1000);
ALTER TABLE "BodyEntry" ADD CONSTRAINT "BodyEntry_has_value" CHECK (COALESCE("weightKg", "waistCm", "chestCm", "hipsCm", "bicepsCm") IS NOT NULL);
ALTER TABLE "BodyEntry" ADD CONSTRAINT "BodyEntry_ranges" CHECK (
  ("weightKg" IS NULL OR "weightKg" BETWEEN 20 AND 400) AND
  ("waistCm" IS NULL OR "waistCm" BETWEEN 10 AND 250) AND ("chestCm" IS NULL OR "chestCm" BETWEEN 10 AND 250) AND
  ("hipsCm" IS NULL OR "hipsCm" BETWEEN 10 AND 250) AND ("bicepsCm" IS NULL OR "bicepsCm" BETWEEN 10 AND 250));
