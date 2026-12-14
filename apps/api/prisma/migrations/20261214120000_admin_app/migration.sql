-- ADR 0020: admin app operators, their audit trail, and admin sessions.
ALTER TABLE "AuthSession" ADD COLUMN "secondFactor" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "Operator" (
    "subject" VARCHAR(255) NOT NULL,
    "totpSecret" VARCHAR(200) NOT NULL,
    "totpLastStep" BIGINT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Operator_pkey" PRIMARY KEY ("subject")
);

CREATE TABLE "AdminAuditEntry" (
    "id" UUID NOT NULL,
    "operatorSubject" VARCHAR(255) NOT NULL,
    "action" VARCHAR(48) NOT NULL,
    "targetId" UUID,
    "at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdminAuditEntry_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AdminAuditEntry_at_idx" ON "AdminAuditEntry"("at");
