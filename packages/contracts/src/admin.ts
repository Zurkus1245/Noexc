import { z } from 'zod';
import { EmailAddressSchema, EmailSessionRequestSchema } from './auth';
import { IsoDateTimeSchema, PageQuerySchema, UuidSchema, cursorPage, tolerantEnum } from './common';
import { CONSENT_TYPES } from './consent';
import { COACH_APPROVALS, CoachProfileViewSchema, ROLES } from './user';

// Admin app (ADR 0020). Every route but sign-in answers 404 to anyone who is not a signed-in operator.
export const TOTP_CODE_LENGTH = 6;
export const TotpCodeSchema = z.string().length(TOTP_CODE_LENGTH).regex(/^\d+$/);

// ADR 0023: a one-time backup code, "xxxx-xxxx" in lower-case base32; typed in any case, with or without the dash.
export const BACKUP_CODE_COUNT = 10;
export const BackupCodeSchema = z
  .string()
  .trim()
  .toLowerCase()
  .transform((value) => value.replace('-', ''))
  .pipe(z.string().regex(/^[a-z2-7]{8}$/));

// The second factor: the authenticator code, or a backup code instead of it (ADR 0023); exactly one.
const SecondFactorSchema = z.object({ totp: TotpCodeSchema.optional(), backupCode: BackupCodeSchema.optional() });
const oneSecondFactor = (value: { totp?: string; backupCode?: string }) => (value.totp === undefined) !== (value.backupCode === undefined);
const SECOND_FACTOR_ISSUE = { error: 'Give either totp or backupCode', path: ['totp'] };

// Email code and second factor in one request: a wrong part never says which one.
export const AdminSessionRequestSchema = EmailSessionRequestSchema.extend(SecondFactorSchema.shape).refine(oneSecondFactor, SECOND_FACTOR_ISSUE);
export type AdminSessionRequest = z.infer<typeof AdminSessionRequestSchema>;

// Development only (AUTH_MODE=local): no mail, the second factor alone.
export const AdminLocalSessionRequestSchema = z.object({ email: EmailAddressSchema }).extend(SecondFactorSchema.shape).refine(oneSecondFactor, SECOND_FACTOR_ISSUE);
export type AdminLocalSessionRequest = z.infer<typeof AdminLocalSessionRequestSchema>;

export const AdminLocalSessionResponseSchema = z.object({ accessToken: z.string().min(1) });
export type AdminLocalSessionResponse = z.infer<typeof AdminLocalSessionResponseSchema>;

export const AdminMeSchema = z.object({ email: z.string() });
export type AdminMe = z.infer<typeof AdminMeSchema>;

export const AdminCoachesQuerySchema = z.object({ approval: z.enum(COACH_APPROVALS).default('pending') });
export type AdminCoachesQuery = z.infer<typeof AdminCoachesQuerySchema>;

export const AdminCoachSchema = z.object({
  id: UuidSchema,
  displayName: z.string(),
  email: z.string().nullable(),
  approval: tolerantEnum(COACH_APPROVALS),
  profile: CoachProfileViewSchema.nullable(),
  createdAt: IsoDateTimeSchema,
});
export type AdminCoach = z.infer<typeof AdminCoachSchema>;

export const AdminCoachesResponseSchema = z.object({ items: z.array(AdminCoachSchema) });
export type AdminCoachesResponse = z.infer<typeof AdminCoachesResponseSchema>;

// Only a pending application changes (ADR 0019).
export const COACH_DECISIONS = ['approved', 'rejected'] as const;
export type CoachDecision = (typeof COACH_DECISIONS)[number];
export const CoachDecisionRequestSchema = z.object({ decision: z.enum(COACH_DECISIONS) });
export type CoachDecisionRequest = z.infer<typeof CoachDecisionRequestSchema>;

export const ADMIN_USER_QUERY_MAX_LENGTH = 80;
export const AdminUsersQuerySchema = PageQuerySchema.extend({
  query: z.string().trim().min(1).max(ADMIN_USER_QUERY_MAX_LENGTH).optional(),
  role: z.enum(ROLES).optional(),
});
export type AdminUsersQuery = z.infer<typeof AdminUsersQuerySchema>;

// No health data: who the person is to the service, and which consents are in force.
export const AdminUserSchema = z.object({
  id: UuidSchema,
  role: tolerantEnum(ROLES),
  displayName: z.string(),
  email: z.string().nullable(),
  coachApproval: tolerantEnum(COACH_APPROVALS).nullable(),
  consents: z.array(tolerantEnum(CONSENT_TYPES)),
  createdAt: IsoDateTimeSchema,
  // ADR 0021: set while an operator has blocked the account.
  blockedAt: IsoDateTimeSchema.nullable(),
});
export type AdminUser = z.infer<typeof AdminUserSchema>;

export const AdminUsersPageSchema = cursorPage(AdminUserSchema);
export type AdminUsersPage = z.infer<typeof AdminUsersPageSchema>;

// ADR 0021: the operator's note on why; never shown to the person.
export const BLOCK_REASON_MAX_LENGTH = 200;
export const BlockUserRequestSchema = z.object({ reason: z.string().trim().min(1).max(BLOCK_REASON_MAX_LENGTH) });
export type BlockUserRequest = z.infer<typeof BlockUserRequestSchema>;

export const ADMIN_AUDIT_ACTIONS = ['sign_in', 'coach_approved', 'coach_rejected', 'users_searched', 'user_viewed', 'user_blocked', 'user_unblocked', 'case_created', 'case_updated', 'backup_codes_regenerated', 'session_ended', 'operator_reset'] as const;
export type AdminAuditAction = (typeof ADMIN_AUDIT_ACTIONS)[number];

// The support card (ADR 0021): counts of activity, never its content.
export const AdminUserDetailSchema = AdminUserSchema.extend({
  blockReason: z.string().nullable(),
  coachProfile: CoachProfileViewSchema.nullable(),
  activeLinks: z.number().int(),
  completedWorkouts30Days: z.number().int(),
  adminActions: z.array(z.object({ action: tolerantEnum(ADMIN_AUDIT_ACTIONS), operatorEmail: z.string().nullable(), at: IsoDateTimeSchema })),
});
export type AdminUserDetail = z.infer<typeof AdminUserDetailSchema>;

// Values over fewer than ADMIN_METRIC_MIN_GROUP people are null: too few to mean anything, and closer to one person.
export const ADMIN_METRIC_MIN_GROUP = 5;
const SmallGroupNumber = z.number().nullable();

export const AdminMetricsSchema = z.object({
  users: z.object({ coaches: z.number().int(), clients: z.number().int(), pendingCoaches: z.number().int() }),
  // ADR 0022: cases not closed, and those past a deadline.
  cases: z.object({ open: z.record(z.string(), z.number().int()), overdue: z.number().int() }),
  signUps: z.object({ last7Days: z.number().int(), last30Days: z.number().int() }),
  // ADR 0021 beta metrics; weeklyActiveClients is the north star.
  beta: z.object({
    weeklyActiveClients: z.number().int(),
    medianHoursToFirstWorkout: SmallGroupNumber,
    week1Retention: SmallGroupNumber,
    activeCoachShare: SmallGroupNumber,
    medianActiveClientsPerCoach: SmallGroupNumber,
  }),
  // Product events (ADR 0010) of the last 30 days, by type.
  events30Days: z.record(z.string(), z.number().int()),
});
export type AdminMetrics = z.infer<typeof AdminMetricsSchema>;

// ADR 0022: complaints, data-subject requests and personal-data incidents, entered by operators.
export const CASE_KINDS = ['complaint', 'subject_request', 'incident'] as const;
export const CaseKindSchema = z.enum(CASE_KINDS);
export type CaseKind = z.infer<typeof CaseKindSchema>;

export const CASE_STATUSES = ['open', 'in_progress', 'closed'] as const;
export const CaseStatusSchema = z.enum(CASE_STATUSES);
export type CaseStatus = z.infer<typeof CaseStatusSchema>;

export const SUBJECT_REQUEST_TYPES = ['access', 'rectify', 'withdraw_consent', 'delete', 'other'] as const;

// Our reading of 152-FZ art. 14, 20, 21 and 21 part 3.1; to be confirmed by the lawyer (D2).
export const SUBJECT_REQUEST_DEADLINE_DAYS = 30;
export const INCIDENT_FIRST_NOTICE_HOURS = 24;
export const INCIDENT_FINAL_NOTICE_HOURS = 72;

export const CASE_TITLE_MAX_LENGTH = 120;
export const CASE_NOTE_MAX_LENGTH = 2000;

export const CreateCaseRequestSchema = z
  .object({
    kind: CaseKindSchema,
    title: z.string().trim().min(1).max(CASE_TITLE_MAX_LENGTH),
    note: z.string().trim().max(CASE_NOTE_MAX_LENGTH).default(''),
    userId: UuidSchema.nullable().default(null),
    requestType: z.enum(SUBJECT_REQUEST_TYPES).nullable().default(null),
    openedAt: IsoDateTimeSchema,
  })
  .refine((value) => (value.kind === 'subject_request') === (value.requestType !== null), {
    error: 'requestType is required for a subject request and only for it',
    path: ['requestType'],
  });
export type CreateCaseRequest = z.infer<typeof CreateCaseRequestSchema>;

export const UpdateCaseRequestSchema = z.object({
  status: CaseStatusSchema.optional(),
  note: z.string().trim().max(CASE_NOTE_MAX_LENGTH).optional(),
  // Incidents only: the operator marks a notice to Roskomnadzor as sent.
  firstNoticeSent: z.literal(true).optional(),
  finalNoticeSent: z.literal(true).optional(),
});
export type UpdateCaseRequest = z.infer<typeof UpdateCaseRequestSchema>;

export const AdminCasesQuerySchema = z.object({
  kind: CaseKindSchema,
  // Without it: every case that is not closed.
  status: CaseStatusSchema.optional(),
});
export type AdminCasesQuery = z.infer<typeof AdminCasesQuerySchema>;

export const AdminCaseSchema = z.object({
  id: UuidSchema,
  kind: tolerantEnum(CASE_KINDS),
  status: tolerantEnum(CASE_STATUSES),
  title: z.string(),
  note: z.string(),
  user: z.object({ id: UuidSchema, displayName: z.string() }).nullable(),
  requestType: tolerantEnum(SUBJECT_REQUEST_TYPES).nullable(),
  openedAt: IsoDateTimeSchema,
  // Computed by the API from openedAt and the kind; null for complaints.
  dueAt: IsoDateTimeSchema.nullable(),
  finalDueAt: IsoDateTimeSchema.nullable(),
  firstNoticeAt: IsoDateTimeSchema.nullable(),
  finalNoticeAt: IsoDateTimeSchema.nullable(),
  createdByEmail: z.string().nullable(),
  closedAt: IsoDateTimeSchema.nullable(),
});
export type AdminCase = z.infer<typeof AdminCaseSchema>;

export const AdminCasesResponseSchema = z.object({ items: z.array(AdminCaseSchema) });
export type AdminCasesResponse = z.infer<typeof AdminCasesResponseSchema>;

// ADR 0023: what an operator sees about their own access.
export const BackupCodesResponseSchema = z.object({ backupCodes: z.array(z.string()) });
export type BackupCodesResponse = z.infer<typeof BackupCodesResponseSchema>;

export const AdminSessionsResponseSchema = z.object({
  items: z.array(z.object({ id: UuidSchema, createdAt: IsoDateTimeSchema, lastUsedAt: IsoDateTimeSchema })),
});
export type AdminSessionsResponse = z.infer<typeof AdminSessionsResponseSchema>;

export const AdminOperatorsResponseSchema = z.object({
  items: z.array(z.object({ id: UuidSchema, email: z.string().nullable(), createdAt: IsoDateTimeSchema, isMe: z.boolean(), backupCodesLeft: z.number().int() })),
});
export type AdminOperatorsResponse = z.infer<typeof AdminOperatorsResponseSchema>;

// Shown once, to the operator who reset another (ADR 0023): to be passed on in person.
export const OperatorResetResponseSchema = z.object({ secret: z.string(), otpauth: z.string(), backupCodes: z.array(z.string()) });
export type OperatorResetResponse = z.infer<typeof OperatorResetResponseSchema>;
