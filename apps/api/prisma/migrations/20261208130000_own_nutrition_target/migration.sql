-- Own macros of a client without a coach instead of the automatic norm (ADR 0014).
CREATE TABLE "OwnNutritionTarget" (
    "clientId" UUID NOT NULL,
    "content" JSONB NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "OwnNutritionTarget_pkey" PRIMARY KEY ("clientId")
);

ALTER TABLE "OwnNutritionTarget" ADD CONSTRAINT "OwnNutritionTarget_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
