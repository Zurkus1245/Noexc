-- Client preference for local workout reminders (ADR 0018).
ALTER TABLE "User" ADD COLUMN "reminderEnabled" BOOLEAN NOT NULL DEFAULT false;
