-- ADR 0022: operators' register of complaints, data-subject requests and personal-data incidents.
CREATE TYPE "CaseKind" AS ENUM ('complaint', 'subject_request', 'incident');
CREATE TYPE "CaseStatus" AS ENUM ('open', 'in_progress', 'closed');
CREATE TYPE "SubjectRequestType" AS ENUM ('access', 'rectify', 'withdraw_consent', 'delete', 'other');

CREATE TABLE "AdminCase" (
    "id" UUID NOT NULL,
    "kind" "CaseKind" NOT NULL,
    "status" "CaseStatus" NOT NULL DEFAULT 'open',
    "title" VARCHAR(120) NOT NULL,
    "note" VARCHAR(2000) NOT NULL DEFAULT '',
    "userId" UUID,
    "requestType" "SubjectRequestType",
    "openedAt" TIMESTAMPTZ(3) NOT NULL,
    "firstNoticeAt" TIMESTAMPTZ(3),
    "finalNoticeAt" TIMESTAMPTZ(3),
    "createdBy" VARCHAR(255) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closedAt" TIMESTAMPTZ(3),

    CONSTRAINT "AdminCase_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "AdminCase_requestType_kind" CHECK (("kind" = 'subject_request') = ("requestType" IS NOT NULL)),
    CONSTRAINT "AdminCase_closed" CHECK (("status" = 'closed') = ("closedAt" IS NOT NULL))
);

CREATE INDEX "AdminCase_kind_status_openedAt_idx" ON "AdminCase"("kind", "status", "openedAt");
ALTER TABLE "AdminCase" ADD CONSTRAINT "AdminCase_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
