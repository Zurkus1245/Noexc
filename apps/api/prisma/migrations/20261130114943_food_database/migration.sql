-- Typo-tolerant food search (ADR 0011).
-- Extensions live in public, so every schema (app or test) finds the operator class by its qualified name.
CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA public;

-- CreateEnum
CREATE TYPE "FoodSource" AS ENUM ('generic', 'off', 'user');

-- CreateTable
CREATE TABLE "GenericFood" (
    "id" UUID NOT NULL,
    "sourceRef" VARCHAR(32) NOT NULL,
    "sourceVersion" VARCHAR(32) NOT NULL,
    "nameRu" VARCHAR(160) NOT NULL,
    "nameEn" VARCHAR(200) NOT NULL,
    "nameReviewed" BOOLEAN NOT NULL DEFAULT false,
    "searchName" VARCHAR(160) NOT NULL,
    "kcal" DECIMAL(5,1) NOT NULL,
    "proteinG" DECIMAL(4,1) NOT NULL,
    "fatG" DECIMAL(4,1) NOT NULL,
    "carbsG" DECIMAL(4,1) NOT NULL,
    "kcalMismatch" BOOLEAN NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "GenericFood_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OffProduct" (
    "barcode" VARCHAR(32) NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "brand" VARCHAR(160),
    "searchName" VARCHAR(200) NOT NULL,
    "kcal" DECIMAL(5,1) NOT NULL,
    "proteinG" DECIMAL(4,1) NOT NULL,
    "fatG" DECIMAL(4,1) NOT NULL,
    "carbsG" DECIMAL(4,1) NOT NULL,
    "kcalMismatch" BOOLEAN NOT NULL,
    "importedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "OffProduct_pkey" PRIMARY KEY ("barcode")
);

-- CreateTable
CREATE TABLE "UserFood" (
    "id" UUID NOT NULL,
    "clientId" UUID NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "searchName" VARCHAR(80) NOT NULL,
    "kcal" DECIMAL(5,1) NOT NULL,
    "proteinG" DECIMAL(4,1) NOT NULL,
    "fatG" DECIMAL(4,1) NOT NULL,
    "carbsG" DECIMAL(4,1) NOT NULL,
    "archivedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserFood_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FoodEntry" (
    "id" UUID NOT NULL,
    "clientId" UUID NOT NULL,
    "date" DATE NOT NULL,
    "source" "FoodSource" NOT NULL,
    "foodId" VARCHAR(40) NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "brand" VARCHAR(160),
    "kcal" DECIMAL(5,1) NOT NULL,
    "proteinG" DECIMAL(4,1) NOT NULL,
    "fatG" DECIMAL(4,1) NOT NULL,
    "carbsG" DECIMAL(4,1) NOT NULL,
    "grams" DECIMAL(6,1) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FoodEntry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "GenericFood_sourceRef_key" ON "GenericFood"("sourceRef");

-- CreateIndex
CREATE INDEX "UserFood_clientId_idx" ON "UserFood"("clientId");

-- CreateIndex
CREATE INDEX "FoodEntry_clientId_date_idx" ON "FoodEntry"("clientId", "date");

-- AddForeignKey
ALTER TABLE "UserFood" ADD CONSTRAINT "UserFood_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FoodEntry" ADD CONSTRAINT "FoodEntry_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Trigram indexes for search over the normalized names.
CREATE INDEX "GenericFood_searchName_trgm" ON "GenericFood" USING GIN ("searchName" public.gin_trgm_ops);
CREATE INDEX "OffProduct_searchName_trgm" ON "OffProduct" USING GIN ("searchName" public.gin_trgm_ops);
CREATE INDEX "UserFood_searchName_trgm" ON "UserFood" USING GIN ("searchName" public.gin_trgm_ops);

-- Reference values per 100 g and portions mirror FOOD_LIMITS in packages/contracts.
ALTER TABLE "GenericFood" ADD CONSTRAINT "GenericFood_values" CHECK ("kcal" BETWEEN 0 AND 900 AND "proteinG" >= 0 AND "fatG" >= 0 AND "carbsG" >= 0 AND "proteinG" + "fatG" + "carbsG" <= 100);
ALTER TABLE "OffProduct" ADD CONSTRAINT "OffProduct_values" CHECK ("kcal" BETWEEN 0 AND 900 AND "proteinG" >= 0 AND "fatG" >= 0 AND "carbsG" >= 0 AND "proteinG" + "fatG" + "carbsG" <= 100);
ALTER TABLE "UserFood" ADD CONSTRAINT "UserFood_values" CHECK ("kcal" BETWEEN 0 AND 900 AND "proteinG" >= 0 AND "fatG" >= 0 AND "carbsG" >= 0 AND "proteinG" + "fatG" + "carbsG" <= 100);
ALTER TABLE "FoodEntry" ADD CONSTRAINT "FoodEntry_grams" CHECK ("grams" BETWEEN 0.1 AND 5000);
