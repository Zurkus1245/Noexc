-- ADR 0023: a public id for operators, and their one-time backup codes.
ALTER TABLE "Operator" ADD COLUMN "id" UUID NOT NULL DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX "Operator_id_key" ON "Operator"("id");

CREATE TABLE "OperatorBackupCode" (
    "id" UUID NOT NULL,
    "operatorSubject" VARCHAR(255) NOT NULL,
    "codeHash" CHAR(64) NOT NULL,
    "usedAt" TIMESTAMPTZ(3),

    CONSTRAINT "OperatorBackupCode_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "OperatorBackupCode_operatorSubject_codeHash_key" ON "OperatorBackupCode"("operatorSubject", "codeHash");
