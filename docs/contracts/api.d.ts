// admin.d.ts
import { z } from 'zod';
export declare const TOTP_CODE_LENGTH = 6;
export declare const TotpCodeSchema: z.ZodString;
export declare const BACKUP_CODE_COUNT = 10;
export declare const BackupCodeSchema: z.ZodPipe<z.ZodPipe<z.ZodString, z.ZodTransform<string, string>>, z.ZodString>;
export declare const AdminSessionRequestSchema: z.ZodObject<{
    email: z.ZodPipe<z.ZodString, z.ZodEmail>;
    code: z.ZodString;
    totp: z.ZodOptional<z.ZodString>;
    backupCode: z.ZodOptional<z.ZodPipe<z.ZodPipe<z.ZodString, z.ZodTransform<string, string>>, z.ZodString>>;
}, z.core.$strip>;
export type AdminSessionRequest = z.infer<typeof AdminSessionRequestSchema>;
export declare const AdminLocalSessionRequestSchema: z.ZodObject<{
    email: z.ZodPipe<z.ZodString, z.ZodEmail>;
    totp: z.ZodOptional<z.ZodString>;
    backupCode: z.ZodOptional<z.ZodPipe<z.ZodPipe<z.ZodString, z.ZodTransform<string, string>>, z.ZodString>>;
}, z.core.$strip>;
export type AdminLocalSessionRequest = z.infer<typeof AdminLocalSessionRequestSchema>;
export declare const AdminLocalSessionResponseSchema: z.ZodObject<{
    accessToken: z.ZodString;
}, z.core.$strip>;
export type AdminLocalSessionResponse = z.infer<typeof AdminLocalSessionResponseSchema>;
export declare const AdminMeSchema: z.ZodObject<{
    email: z.ZodString;
}, z.core.$strip>;
export type AdminMe = z.infer<typeof AdminMeSchema>;
export declare const AdminCoachesQuerySchema: z.ZodObject<{
    approval: z.ZodDefault<z.ZodEnum<{
        pending: "pending";
        approved: "approved";
        rejected: "rejected";
    }>>;
}, z.core.$strip>;
export type AdminCoachesQuery = z.infer<typeof AdminCoachesQuerySchema>;
export declare const AdminCoachSchema: z.ZodObject<{
    id: z.ZodUUID;
    displayName: z.ZodString;
    email: z.ZodNullable<z.ZodString>;
    approval: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
        pending: "pending";
        approved: "approved";
        rejected: "rejected";
    }>, z.ZodLiteral<"unknown">]>>;
    profile: z.ZodNullable<z.ZodObject<{
        specializations: z.ZodArray<z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
            strength: "strength";
            weight_loss: "weight_loss";
            muscle_gain: "muscle_gain";
            rehab: "rehab";
            functional: "functional";
            nutrition: "nutrition";
        }>, z.ZodLiteral<"unknown">]>>>;
        experienceYears: z.ZodNumber;
    }, z.core.$strip>>;
    createdAt: z.ZodISODateTime;
}, z.core.$strip>;
export type AdminCoach = z.infer<typeof AdminCoachSchema>;
export declare const AdminCoachesResponseSchema: z.ZodObject<{
    items: z.ZodArray<z.ZodObject<{
        id: z.ZodUUID;
        displayName: z.ZodString;
        email: z.ZodNullable<z.ZodString>;
        approval: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
            pending: "pending";
            approved: "approved";
            rejected: "rejected";
        }>, z.ZodLiteral<"unknown">]>>;
        profile: z.ZodNullable<z.ZodObject<{
            specializations: z.ZodArray<z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
                strength: "strength";
                weight_loss: "weight_loss";
                muscle_gain: "muscle_gain";
                rehab: "rehab";
                functional: "functional";
                nutrition: "nutrition";
            }>, z.ZodLiteral<"unknown">]>>>;
            experienceYears: z.ZodNumber;
        }, z.core.$strip>>;
        createdAt: z.ZodISODateTime;
    }, z.core.$strip>>;
}, z.core.$strip>;
export type AdminCoachesResponse = z.infer<typeof AdminCoachesResponseSchema>;
export declare const COACH_DECISIONS: readonly ["approved", "rejected"];
export type CoachDecision = (typeof COACH_DECISIONS)[number];
export declare const CoachDecisionRequestSchema: z.ZodObject<{
    decision: z.ZodEnum<{
        approved: "approved";
        rejected: "rejected";
    }>;
}, z.core.$strip>;
export type CoachDecisionRequest = z.infer<typeof CoachDecisionRequestSchema>;
export declare const ADMIN_USER_QUERY_MAX_LENGTH = 80;
export declare const AdminUsersQuerySchema: z.ZodObject<{
    limit: z.ZodDefault<z.ZodCoercedNumber<unknown>>;
    cursor: z.ZodOptional<z.ZodString>;
    query: z.ZodOptional<z.ZodString>;
    role: z.ZodOptional<z.ZodEnum<{
        coach: "coach";
        client: "client";
    }>>;
}, z.core.$strip>;
export type AdminUsersQuery = z.infer<typeof AdminUsersQuerySchema>;
export declare const AdminUserSchema: z.ZodObject<{
    id: z.ZodUUID;
    role: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
        coach: "coach";
        client: "client";
    }>, z.ZodLiteral<"unknown">]>>;
    displayName: z.ZodString;
    email: z.ZodNullable<z.ZodString>;
    coachApproval: z.ZodNullable<z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
        pending: "pending";
        approved: "approved";
        rejected: "rejected";
    }>, z.ZodLiteral<"unknown">]>>>;
    consents: z.ZodArray<z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
        tos: "tos";
        health_data: "health_data";
        coach_access: "coach_access";
        marketing: "marketing";
        adult: "adult";
    }>, z.ZodLiteral<"unknown">]>>>;
    createdAt: z.ZodISODateTime;
    blockedAt: z.ZodNullable<z.ZodISODateTime>;
}, z.core.$strip>;
export type AdminUser = z.infer<typeof AdminUserSchema>;
export declare const AdminUsersPageSchema: z.ZodObject<{
    items: z.ZodArray<z.ZodObject<{
        id: z.ZodUUID;
        role: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
            coach: "coach";
            client: "client";
        }>, z.ZodLiteral<"unknown">]>>;
        displayName: z.ZodString;
        email: z.ZodNullable<z.ZodString>;
        coachApproval: z.ZodNullable<z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
            pending: "pending";
            approved: "approved";
            rejected: "rejected";
        }>, z.ZodLiteral<"unknown">]>>>;
        consents: z.ZodArray<z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
            tos: "tos";
            health_data: "health_data";
            coach_access: "coach_access";
            marketing: "marketing";
            adult: "adult";
        }>, z.ZodLiteral<"unknown">]>>>;
        createdAt: z.ZodISODateTime;
        blockedAt: z.ZodNullable<z.ZodISODateTime>;
    }, z.core.$strip>>;
    nextCursor: z.ZodNullable<z.ZodString>;
}, z.core.$strip>;
export type AdminUsersPage = z.infer<typeof AdminUsersPageSchema>;
export declare const BLOCK_REASON_MAX_LENGTH = 200;
export declare const BlockUserRequestSchema: z.ZodObject<{
    reason: z.ZodString;
}, z.core.$strip>;
export type BlockUserRequest = z.infer<typeof BlockUserRequestSchema>;
export declare const ADMIN_AUDIT_ACTIONS: readonly ["sign_in", "coach_approved", "coach_rejected", "users_searched", "user_viewed", "user_blocked", "user_unblocked", "case_created", "case_updated", "backup_codes_regenerated", "session_ended", "operator_reset"];
export type AdminAuditAction = (typeof ADMIN_AUDIT_ACTIONS)[number];
export declare const AdminUserDetailSchema: z.ZodObject<{
    id: z.ZodUUID;
    role: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
        coach: "coach";
        client: "client";
    }>, z.ZodLiteral<"unknown">]>>;
    displayName: z.ZodString;
    email: z.ZodNullable<z.ZodString>;
    coachApproval: z.ZodNullable<z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
        pending: "pending";
        approved: "approved";
        rejected: "rejected";
    }>, z.ZodLiteral<"unknown">]>>>;
    consents: z.ZodArray<z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
        tos: "tos";
        health_data: "health_data";
        coach_access: "coach_access";
        marketing: "marketing";
        adult: "adult";
    }>, z.ZodLiteral<"unknown">]>>>;
    createdAt: z.ZodISODateTime;
    blockedAt: z.ZodNullable<z.ZodISODateTime>;
    blockReason: z.ZodNullable<z.ZodString>;
    coachProfile: z.ZodNullable<z.ZodObject<{
        specializations: z.ZodArray<z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
            strength: "strength";
            weight_loss: "weight_loss";
            muscle_gain: "muscle_gain";
            rehab: "rehab";
            functional: "functional";
            nutrition: "nutrition";
        }>, z.ZodLiteral<"unknown">]>>>;
        experienceYears: z.ZodNumber;
    }, z.core.$strip>>;
    activeLinks: z.ZodNumber;
    completedWorkouts30Days: z.ZodNumber;
    adminActions: z.ZodArray<z.ZodObject<{
        action: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
            sign_in: "sign_in";
            coach_approved: "coach_approved";
            coach_rejected: "coach_rejected";
            users_searched: "users_searched";
            user_viewed: "user_viewed";
            user_blocked: "user_blocked";
            user_unblocked: "user_unblocked";
            case_created: "case_created";
            case_updated: "case_updated";
            backup_codes_regenerated: "backup_codes_regenerated";
            session_ended: "session_ended";
            operator_reset: "operator_reset";
        }>, z.ZodLiteral<"unknown">]>>;
        operatorEmail: z.ZodNullable<z.ZodString>;
        at: z.ZodISODateTime;
    }, z.core.$strip>>;
}, z.core.$strip>;
export type AdminUserDetail = z.infer<typeof AdminUserDetailSchema>;
export declare const ADMIN_METRIC_MIN_GROUP = 5;
export declare const AdminMetricsSchema: z.ZodObject<{
    users: z.ZodObject<{
        coaches: z.ZodNumber;
        clients: z.ZodNumber;
        pendingCoaches: z.ZodNumber;
    }, z.core.$strip>;
    cases: z.ZodObject<{
        open: z.ZodRecord<z.ZodString, z.ZodNumber>;
        overdue: z.ZodNumber;
    }, z.core.$strip>;
    signUps: z.ZodObject<{
        last7Days: z.ZodNumber;
        last30Days: z.ZodNumber;
    }, z.core.$strip>;
    beta: z.ZodObject<{
        weeklyActiveClients: z.ZodNumber;
        medianHoursToFirstWorkout: z.ZodNullable<z.ZodNumber>;
        week1Retention: z.ZodNullable<z.ZodNumber>;
        activeCoachShare: z.ZodNullable<z.ZodNumber>;
        medianActiveClientsPerCoach: z.ZodNullable<z.ZodNumber>;
    }, z.core.$strip>;
    events30Days: z.ZodRecord<z.ZodString, z.ZodNumber>;
}, z.core.$strip>;
export type AdminMetrics = z.infer<typeof AdminMetricsSchema>;
export declare const CASE_KINDS: readonly ["complaint", "subject_request", "incident"];
export declare const CaseKindSchema: z.ZodEnum<{
    complaint: "complaint";
    subject_request: "subject_request";
    incident: "incident";
}>;
export type CaseKind = z.infer<typeof CaseKindSchema>;
export declare const CASE_STATUSES: readonly ["open", "in_progress", "closed"];
export declare const CaseStatusSchema: z.ZodEnum<{
    open: "open";
    in_progress: "in_progress";
    closed: "closed";
}>;
export type CaseStatus = z.infer<typeof CaseStatusSchema>;
export declare const SUBJECT_REQUEST_TYPES: readonly ["access", "rectify", "withdraw_consent", "delete", "other"];
export declare const SUBJECT_REQUEST_DEADLINE_DAYS = 30;
export declare const INCIDENT_FIRST_NOTICE_HOURS = 24;
export declare const INCIDENT_FINAL_NOTICE_HOURS = 72;
export declare const CASE_TITLE_MAX_LENGTH = 120;
export declare const CASE_NOTE_MAX_LENGTH = 2000;
export declare const CreateCaseRequestSchema: z.ZodObject<{
    kind: z.ZodEnum<{
        complaint: "complaint";
        subject_request: "subject_request";
        incident: "incident";
    }>;
    title: z.ZodString;
    note: z.ZodDefault<z.ZodString>;
    userId: z.ZodDefault<z.ZodNullable<z.ZodUUID>>;
    requestType: z.ZodDefault<z.ZodNullable<z.ZodEnum<{
        access: "access";
        rectify: "rectify";
        withdraw_consent: "withdraw_consent";
        delete: "delete";
        other: "other";
    }>>>;
    openedAt: z.ZodISODateTime;
}, z.core.$strip>;
export type CreateCaseRequest = z.infer<typeof CreateCaseRequestSchema>;
export declare const UpdateCaseRequestSchema: z.ZodObject<{
    status: z.ZodOptional<z.ZodEnum<{
        open: "open";
        in_progress: "in_progress";
        closed: "closed";
    }>>;
    note: z.ZodOptional<z.ZodString>;
    firstNoticeSent: z.ZodOptional<z.ZodLiteral<true>>;
    finalNoticeSent: z.ZodOptional<z.ZodLiteral<true>>;
}, z.core.$strip>;
export type UpdateCaseRequest = z.infer<typeof UpdateCaseRequestSchema>;
export declare const AdminCasesQuerySchema: z.ZodObject<{
    kind: z.ZodEnum<{
        complaint: "complaint";
        subject_request: "subject_request";
        incident: "incident";
    }>;
    status: z.ZodOptional<z.ZodEnum<{
        open: "open";
        in_progress: "in_progress";
        closed: "closed";
    }>>;
}, z.core.$strip>;
export type AdminCasesQuery = z.infer<typeof AdminCasesQuerySchema>;
export declare const AdminCaseSchema: z.ZodObject<{
    id: z.ZodUUID;
    kind: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
        complaint: "complaint";
        subject_request: "subject_request";
        incident: "incident";
    }>, z.ZodLiteral<"unknown">]>>;
    status: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
        open: "open";
        in_progress: "in_progress";
        closed: "closed";
    }>, z.ZodLiteral<"unknown">]>>;
    title: z.ZodString;
    note: z.ZodString;
    user: z.ZodNullable<z.ZodObject<{
        id: z.ZodUUID;
        displayName: z.ZodString;
    }, z.core.$strip>>;
    requestType: z.ZodNullable<z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
        access: "access";
        rectify: "rectify";
        withdraw_consent: "withdraw_consent";
        delete: "delete";
        other: "other";
    }>, z.ZodLiteral<"unknown">]>>>;
    openedAt: z.ZodISODateTime;
    dueAt: z.ZodNullable<z.ZodISODateTime>;
    finalDueAt: z.ZodNullable<z.ZodISODateTime>;
    firstNoticeAt: z.ZodNullable<z.ZodISODateTime>;
    finalNoticeAt: z.ZodNullable<z.ZodISODateTime>;
    createdByEmail: z.ZodNullable<z.ZodString>;
    closedAt: z.ZodNullable<z.ZodISODateTime>;
}, z.core.$strip>;
export type AdminCase = z.infer<typeof AdminCaseSchema>;
export declare const AdminCasesResponseSchema: z.ZodObject<{
    items: z.ZodArray<z.ZodObject<{
        id: z.ZodUUID;
        kind: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
            complaint: "complaint";
            subject_request: "subject_request";
            incident: "incident";
        }>, z.ZodLiteral<"unknown">]>>;
        status: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
            open: "open";
            in_progress: "in_progress";
            closed: "closed";
        }>, z.ZodLiteral<"unknown">]>>;
        title: z.ZodString;
        note: z.ZodString;
        user: z.ZodNullable<z.ZodObject<{
            id: z.ZodUUID;
            displayName: z.ZodString;
        }, z.core.$strip>>;
        requestType: z.ZodNullable<z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
            access: "access";
            rectify: "rectify";
            withdraw_consent: "withdraw_consent";
            delete: "delete";
            other: "other";
        }>, z.ZodLiteral<"unknown">]>>>;
        openedAt: z.ZodISODateTime;
        dueAt: z.ZodNullable<z.ZodISODateTime>;
        finalDueAt: z.ZodNullable<z.ZodISODateTime>;
        firstNoticeAt: z.ZodNullable<z.ZodISODateTime>;
        finalNoticeAt: z.ZodNullable<z.ZodISODateTime>;
        createdByEmail: z.ZodNullable<z.ZodString>;
        closedAt: z.ZodNullable<z.ZodISODateTime>;
    }, z.core.$strip>>;
}, z.core.$strip>;
export type AdminCasesResponse = z.infer<typeof AdminCasesResponseSchema>;
export declare const BackupCodesResponseSchema: z.ZodObject<{
    backupCodes: z.ZodArray<z.ZodString>;
}, z.core.$strip>;
export type BackupCodesResponse = z.infer<typeof BackupCodesResponseSchema>;
export declare const AdminSessionsResponseSchema: z.ZodObject<{
    items: z.ZodArray<z.ZodObject<{
        id: z.ZodUUID;
        createdAt: z.ZodISODateTime;
        lastUsedAt: z.ZodISODateTime;
    }, z.core.$strip>>;
}, z.core.$strip>;
export type AdminSessionsResponse = z.infer<typeof AdminSessionsResponseSchema>;
export declare const AdminOperatorsResponseSchema: z.ZodObject<{
    items: z.ZodArray<z.ZodObject<{
        id: z.ZodUUID;
        email: z.ZodNullable<z.ZodString>;
        createdAt: z.ZodISODateTime;
        isMe: z.ZodBoolean;
        backupCodesLeft: z.ZodNumber;
    }, z.core.$strip>>;
}, z.core.$strip>;
export type AdminOperatorsResponse = z.infer<typeof AdminOperatorsResponseSchema>;
export declare const OperatorResetResponseSchema: z.ZodObject<{
    secret: z.ZodString;
    otpauth: z.ZodString;
    backupCodes: z.ZodArray<z.ZodString>;
}, z.core.$strip>;
export type OperatorResetResponse = z.infer<typeof OperatorResetResponseSchema>;

// auth.d.ts
import { z } from 'zod';
export declare const AUTH_SUBJECT_MAX_LENGTH = 255;
export declare const LocalTokenRequestSchema: z.ZodObject<{
    subject: z.ZodString;
}, z.core.$strip>;
export type LocalTokenRequest = z.infer<typeof LocalTokenRequestSchema>;
export declare const LocalTokenResponseSchema: z.ZodObject<{
    accessToken: z.ZodString;
}, z.core.$strip>;
export type LocalTokenResponse = z.infer<typeof LocalTokenResponseSchema>;
export declare const EMAIL_MAX_LENGTH = 254;
export declare const SIGN_IN_CODE_LENGTH = 6;
export declare const SIGN_IN_CODE_TTL_MINUTES = 10;
export declare const EmailAddressSchema: z.ZodPipe<z.ZodString, z.ZodEmail>;
export declare const EmailCodeRequestSchema: z.ZodObject<{
    email: z.ZodPipe<z.ZodString, z.ZodEmail>;
}, z.core.$strip>;
export type EmailCodeRequest = z.infer<typeof EmailCodeRequestSchema>;
export declare const EmailSessionRequestSchema: z.ZodObject<{
    email: z.ZodPipe<z.ZodString, z.ZodEmail>;
    code: z.ZodString;
}, z.core.$strip>;
export type EmailSessionRequest = z.infer<typeof EmailSessionRequestSchema>;
export declare const SessionTokensSchema: z.ZodObject<{
    accessToken: z.ZodString;
    refreshToken: z.ZodString;
}, z.core.$strip>;
export type SessionTokens = z.infer<typeof SessionTokensSchema>;
export declare const SessionTokenRequestSchema: z.ZodObject<{
    refreshToken: z.ZodString;
}, z.core.$strip>;
export type SessionTokenRequest = z.infer<typeof SessionTokenRequestSchema>;

// calendar.d.ts
import { z } from 'zod';
export declare const CALENDAR_MAX_RANGE_DAYS = 62;
export declare const CALENDAR_DATE_WINDOW_DAYS = 366;
export declare const CalendarRangeQuerySchema: z.ZodObject<{
    from: z.ZodString;
    to: z.ZodString;
}, z.core.$strip>;
export type CalendarRangeQuery = z.infer<typeof CalendarRangeQuerySchema>;
export declare const CalendarEntrySchema: z.ZodObject<{
    id: z.ZodUUID;
    linkId: z.ZodNullable<z.ZodUUID>;
    clientId: z.ZodUUID;
    coachId: z.ZodNullable<z.ZodUUID>;
    date: z.ZodString;
    workoutKey: z.ZodUUID;
    blockTitle: z.ZodNullable<z.ZodString>;
    workout: z.ZodNullable<z.ZodObject<{
        key: z.ZodUUID;
        title: z.ZodString;
        exercises: z.ZodArray<z.ZodObject<{
            key: z.ZodUUID;
            name: z.ZodString;
            sets: z.ZodNumber;
            repsMin: z.ZodNumber;
            repsMax: z.ZodNumber;
            weightKg: z.ZodNullable<z.ZodNumber>;
            restSec: z.ZodNullable<z.ZodNumber>;
            note: z.ZodNullable<z.ZodString>;
        }, z.core.$strip>>;
    }, z.core.$strip>>;
    dayStatus: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
        done: "done";
        partial: "partial";
        missed: "missed";
        paused: "paused";
        not_marked: "not_marked";
    }>, z.ZodLiteral<"unknown">]>>;
    log: z.ZodNullable<z.ZodObject<{
        id: z.ZodUUID;
        status: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
            in_progress: "in_progress";
            completed: "completed";
        }>, z.ZodLiteral<"unknown">]>>;
    }, z.core.$strip>>;
}, z.core.$strip>;
export type CalendarEntry = z.infer<typeof CalendarEntrySchema>;
export declare const CalendarEntriesResponseSchema: z.ZodObject<{
    items: z.ZodArray<z.ZodObject<{
        id: z.ZodUUID;
        linkId: z.ZodNullable<z.ZodUUID>;
        clientId: z.ZodUUID;
        coachId: z.ZodNullable<z.ZodUUID>;
        date: z.ZodString;
        workoutKey: z.ZodUUID;
        blockTitle: z.ZodNullable<z.ZodString>;
        workout: z.ZodNullable<z.ZodObject<{
            key: z.ZodUUID;
            title: z.ZodString;
            exercises: z.ZodArray<z.ZodObject<{
                key: z.ZodUUID;
                name: z.ZodString;
                sets: z.ZodNumber;
                repsMin: z.ZodNumber;
                repsMax: z.ZodNumber;
                weightKg: z.ZodNullable<z.ZodNumber>;
                restSec: z.ZodNullable<z.ZodNumber>;
                note: z.ZodNullable<z.ZodString>;
            }, z.core.$strip>>;
        }, z.core.$strip>>;
        dayStatus: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
            done: "done";
            partial: "partial";
            missed: "missed";
            paused: "paused";
            not_marked: "not_marked";
        }>, z.ZodLiteral<"unknown">]>>;
        log: z.ZodNullable<z.ZodObject<{
            id: z.ZodUUID;
            status: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
                in_progress: "in_progress";
                completed: "completed";
            }>, z.ZodLiteral<"unknown">]>>;
        }, z.core.$strip>>;
    }, z.core.$strip>>;
}, z.core.$strip>;
export type CalendarEntriesResponse = z.infer<typeof CalendarEntriesResponseSchema>;
export declare const UnscheduledWorkoutSchema: z.ZodObject<{
    date: z.ZodString;
    blockTitle: z.ZodNullable<z.ZodString>;
    title: z.ZodString;
    dayStatus: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
        done: "done";
        partial: "partial";
        missed: "missed";
        paused: "paused";
        not_marked: "not_marked";
    }>, z.ZodLiteral<"unknown">]>>;
    log: z.ZodObject<{
        id: z.ZodUUID;
        status: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
            in_progress: "in_progress";
            completed: "completed";
        }>, z.ZodLiteral<"unknown">]>>;
    }, z.core.$strip>;
}, z.core.$strip>;
export type UnscheduledWorkout = z.infer<typeof UnscheduledWorkoutSchema>;
export declare const CoachCalendarResponseSchema: z.ZodObject<{
    items: z.ZodArray<z.ZodObject<{
        id: z.ZodUUID;
        linkId: z.ZodNullable<z.ZodUUID>;
        clientId: z.ZodUUID;
        coachId: z.ZodNullable<z.ZodUUID>;
        date: z.ZodString;
        workoutKey: z.ZodUUID;
        blockTitle: z.ZodNullable<z.ZodString>;
        workout: z.ZodNullable<z.ZodObject<{
            key: z.ZodUUID;
            title: z.ZodString;
            exercises: z.ZodArray<z.ZodObject<{
                key: z.ZodUUID;
                name: z.ZodString;
                sets: z.ZodNumber;
                repsMin: z.ZodNumber;
                repsMax: z.ZodNumber;
                weightKg: z.ZodNullable<z.ZodNumber>;
                restSec: z.ZodNullable<z.ZodNumber>;
                note: z.ZodNullable<z.ZodString>;
            }, z.core.$strip>>;
        }, z.core.$strip>>;
        dayStatus: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
            done: "done";
            partial: "partial";
            missed: "missed";
            paused: "paused";
            not_marked: "not_marked";
        }>, z.ZodLiteral<"unknown">]>>;
        log: z.ZodNullable<z.ZodObject<{
            id: z.ZodUUID;
            status: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
                in_progress: "in_progress";
                completed: "completed";
            }>, z.ZodLiteral<"unknown">]>>;
        }, z.core.$strip>>;
    }, z.core.$strip>>;
    unscheduled: z.ZodArray<z.ZodObject<{
        date: z.ZodString;
        blockTitle: z.ZodNullable<z.ZodString>;
        title: z.ZodString;
        dayStatus: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
            done: "done";
            partial: "partial";
            missed: "missed";
            paused: "paused";
            not_marked: "not_marked";
        }>, z.ZodLiteral<"unknown">]>>;
        log: z.ZodObject<{
            id: z.ZodUUID;
            status: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
                in_progress: "in_progress";
                completed: "completed";
            }>, z.ZodLiteral<"unknown">]>>;
        }, z.core.$strip>;
    }, z.core.$strip>>;
}, z.core.$strip>;
export type CoachCalendarResponse = z.infer<typeof CoachCalendarResponseSchema>;
export declare const CreateCalendarEntryRequestSchema: z.ZodObject<{
    id: z.ZodUUID;
    date: z.ZodString;
    workoutKey: z.ZodUUID;
}, z.core.$strip>;
export type CreateCalendarEntryRequest = z.infer<typeof CreateCalendarEntryRequestSchema>;
export declare const MoveCalendarEntryRequestSchema: z.ZodObject<{
    date: z.ZodString;
}, z.core.$strip>;
export type MoveCalendarEntryRequest = z.infer<typeof MoveCalendarEntryRequestSchema>;
export declare const SCHEDULE_DAYS_MAX = 7;
export declare const ScheduleDaySchema: z.ZodObject<{
    entryId: z.ZodUUID;
    date: z.ZodString;
    workoutKey: z.ZodUUID;
}, z.core.$strip>;
export type ScheduleDay = z.infer<typeof ScheduleDaySchema>;
export declare const ScheduleWorkoutsRequestSchema: z.ZodObject<{
    blockTitle: z.ZodString;
    workouts: z.ZodArray<z.ZodObject<{
        key: z.ZodUUID;
        title: z.ZodString;
        exercises: z.ZodArray<z.ZodObject<{
            key: z.ZodUUID;
            name: z.ZodString;
            sets: z.ZodNumber;
            repsMin: z.ZodNumber;
            repsMax: z.ZodNumber;
            weightKg: z.ZodNullable<z.ZodNumber>;
            restSec: z.ZodNullable<z.ZodNumber>;
            note: z.ZodNullable<z.ZodString>;
        }, z.core.$strip>>;
    }, z.core.$strip>>;
    days: z.ZodArray<z.ZodObject<{
        entryId: z.ZodUUID;
        date: z.ZodString;
        workoutKey: z.ZodUUID;
    }, z.core.$strip>>;
}, z.core.$strip>;
export type ScheduleWorkoutsRequest = z.infer<typeof ScheduleWorkoutsRequestSchema>;

// coaching.d.ts
import { z } from 'zod';
export declare const LINK_STATUSES: readonly ["active", "paused", "ended"];
export declare const LinkStatusSchema: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
    paused: "paused";
    active: "active";
    ended: "ended";
}>, z.ZodLiteral<"unknown">]>>;
export type LinkStatus = z.infer<typeof LinkStatusSchema>;
export declare const ENDED_BY: readonly ["coach", "client", "admin"];
export declare const EndedBySchema: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
    coach: "coach";
    client: "client";
    admin: "admin";
}>, z.ZodLiteral<"unknown">]>>;
export type EndedBy = z.infer<typeof EndedBySchema>;
export declare const CoachClientSchema: z.ZodObject<{
    id: z.ZodUUID;
    coachId: z.ZodNullable<z.ZodUUID>;
    clientId: z.ZodNullable<z.ZodUUID>;
    status: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
        paused: "paused";
        active: "active";
        ended: "ended";
    }>, z.ZodLiteral<"unknown">]>>;
    createdAt: z.ZodISODateTime;
    endedAt: z.ZodNullable<z.ZodISODateTime>;
    endedBy: z.ZodNullable<z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
        coach: "coach";
        client: "client";
        admin: "admin";
    }>, z.ZodLiteral<"unknown">]>>>;
}, z.core.$strip>;
export type CoachClient = z.infer<typeof CoachClientSchema>;
export declare const CLIENT_STATUSES: readonly ["active", "missed", "waiting_plan", "paused"];
export declare const ClientStatusSchema: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
    missed: "missed";
    paused: "paused";
    active: "active";
    waiting_plan: "waiting_plan";
}>, z.ZodLiteral<"unknown">]>>;
export type ClientStatus = z.infer<typeof ClientStatusSchema>;
export declare const CLIENT_FLAG_MAX_LENGTH = 80;
export declare const ClientFlagSchema: z.ZodString;
export type ClientFlag = z.infer<typeof ClientFlagSchema>;
export declare const SetClientFlagRequestSchema: z.ZodObject<{
    text: z.ZodNullable<z.ZodString>;
}, z.core.$strip>;
export type SetClientFlagRequest = z.infer<typeof SetClientFlagRequestSchema>;
export declare const ClientFlagResponseSchema: z.ZodObject<{
    flag: z.ZodNullable<z.ZodString>;
}, z.core.$strip>;
export type ClientFlagResponse = z.infer<typeof ClientFlagResponseSchema>;
export declare const CoachClientSummarySchema: z.ZodObject<{
    id: z.ZodUUID;
    clientId: z.ZodUUID;
    displayName: z.ZodString;
    status: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
        paused: "paused";
        active: "active";
        ended: "ended";
    }>, z.ZodLiteral<"unknown">]>>;
    clientStatus: z.ZodNullable<z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
        missed: "missed";
        paused: "paused";
        active: "active";
        waiting_plan: "waiting_plan";
    }>, z.ZodLiteral<"unknown">]>>>;
    flag: z.ZodNullable<z.ZodString>;
    createdAt: z.ZodISODateTime;
}, z.core.$strip>;
export type CoachClientSummary = z.infer<typeof CoachClientSummarySchema>;
export declare const CLIENT_LIST_STATUSES: readonly ["active", "paused"];
export declare const CLIENT_SEARCH_MAX_LENGTH = 80;
export declare const CoachClientsQuerySchema: z.ZodObject<{
    limit: z.ZodDefault<z.ZodCoercedNumber<unknown>>;
    cursor: z.ZodOptional<z.ZodString>;
    status: z.ZodOptional<z.ZodEnum<{
        paused: "paused";
        active: "active";
    }>>;
    q: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export type CoachClientsQuery = z.infer<typeof CoachClientsQuerySchema>;
export declare const CoachClientPageSchema: z.ZodObject<{
    items: z.ZodArray<z.ZodObject<{
        id: z.ZodUUID;
        clientId: z.ZodUUID;
        displayName: z.ZodString;
        status: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
            paused: "paused";
            active: "active";
            ended: "ended";
        }>, z.ZodLiteral<"unknown">]>>;
        clientStatus: z.ZodNullable<z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
            missed: "missed";
            paused: "paused";
            active: "active";
            waiting_plan: "waiting_plan";
        }>, z.ZodLiteral<"unknown">]>>>;
        flag: z.ZodNullable<z.ZodString>;
        createdAt: z.ZodISODateTime;
    }, z.core.$strip>>;
    nextCursor: z.ZodNullable<z.ZodString>;
}, z.core.$strip>;
export type CoachClientPage = z.infer<typeof CoachClientPageSchema>;
export declare const CoachClientDetailSchema: z.ZodObject<{
    link: z.ZodObject<{
        id: z.ZodUUID;
        coachId: z.ZodNullable<z.ZodUUID>;
        clientId: z.ZodNullable<z.ZodUUID>;
        status: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
            paused: "paused";
            active: "active";
            ended: "ended";
        }>, z.ZodLiteral<"unknown">]>>;
        createdAt: z.ZodISODateTime;
        endedAt: z.ZodNullable<z.ZodISODateTime>;
        endedBy: z.ZodNullable<z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
            coach: "coach";
            client: "client";
            admin: "admin";
        }>, z.ZodLiteral<"unknown">]>>>;
    }, z.core.$strip>;
    client: z.ZodObject<{
        id: z.ZodUUID;
        displayName: z.ZodString;
        timezone: z.ZodString;
        trainingTime: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>;
    flag: z.ZodNullable<z.ZodString>;
}, z.core.$strip>;
export type CoachClientDetail = z.infer<typeof CoachClientDetailSchema>;
export declare const ClientLinkSummarySchema: z.ZodObject<{
    id: z.ZodUUID;
    coachId: z.ZodNullable<z.ZodUUID>;
    coachDisplayName: z.ZodNullable<z.ZodString>;
    coachSpecializations: z.ZodArray<z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
        strength: "strength";
        weight_loss: "weight_loss";
        muscle_gain: "muscle_gain";
        rehab: "rehab";
        functional: "functional";
        nutrition: "nutrition";
    }>, z.ZodLiteral<"unknown">]>>>;
    status: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
        paused: "paused";
        active: "active";
        ended: "ended";
    }>, z.ZodLiteral<"unknown">]>>;
    createdAt: z.ZodISODateTime;
}, z.core.$strip>;
export type ClientLinkSummary = z.infer<typeof ClientLinkSummarySchema>;
export declare const ClientLinksPageSchema: z.ZodObject<{
    items: z.ZodArray<z.ZodObject<{
        id: z.ZodUUID;
        coachId: z.ZodNullable<z.ZodUUID>;
        coachDisplayName: z.ZodNullable<z.ZodString>;
        coachSpecializations: z.ZodArray<z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
            strength: "strength";
            weight_loss: "weight_loss";
            muscle_gain: "muscle_gain";
            rehab: "rehab";
            functional: "functional";
            nutrition: "nutrition";
        }>, z.ZodLiteral<"unknown">]>>>;
        status: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
            paused: "paused";
            active: "active";
            ended: "ended";
        }>, z.ZodLiteral<"unknown">]>>;
        createdAt: z.ZodISODateTime;
    }, z.core.$strip>>;
    nextCursor: z.ZodNullable<z.ZodString>;
}, z.core.$strip>;
export type ClientLinksPage = z.infer<typeof ClientLinksPageSchema>;
export declare const TodayQueueItemSchema: z.ZodObject<{
    clientId: z.ZodUUID;
    displayName: z.ZodString;
    clientStatus: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
        missed: "missed";
        paused: "paused";
        active: "active";
        waiting_plan: "waiting_plan";
    }>, z.ZodLiteral<"unknown">]>>;
    since: z.ZodNullable<z.ZodString>;
    flag: z.ZodNullable<z.ZodString>;
    missedEntryId: z.ZodNullable<z.ZodUUID>;
    timezone: z.ZodString;
}, z.core.$strip>;
export type TodayQueueItem = z.infer<typeof TodayQueueItemSchema>;
export declare const TodayQueueResponseSchema: z.ZodObject<{
    items: z.ZodArray<z.ZodObject<{
        clientId: z.ZodUUID;
        displayName: z.ZodString;
        clientStatus: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
            missed: "missed";
            paused: "paused";
            active: "active";
            waiting_plan: "waiting_plan";
        }>, z.ZodLiteral<"unknown">]>>;
        since: z.ZodNullable<z.ZodString>;
        flag: z.ZodNullable<z.ZodString>;
        missedEntryId: z.ZodNullable<z.ZodUUID>;
        timezone: z.ZodString;
    }, z.core.$strip>>;
}, z.core.$strip>;
export type TodayQueueResponse = z.infer<typeof TodayQueueResponseSchema>;

// common.d.ts
import { z } from 'zod';
export declare const DEFAULT_PAGE_LIMIT = 20;
export declare const MAX_PAGE_LIMIT = 100;
export declare const UNKNOWN_ENUM_VALUE = "unknown";
export declare const UuidSchema: z.ZodUUID;
export type Uuid = z.infer<typeof UuidSchema>;
export declare const IsoDateTimeSchema: z.ZodISODateTime;
export type IsoDateTime = z.infer<typeof IsoDateTimeSchema>;
export declare const IanaTimezoneSchema: z.ZodString;
export type IanaTimezone = z.infer<typeof IanaTimezoneSchema>;
export declare const PageQuerySchema: z.ZodObject<{
    limit: z.ZodDefault<z.ZodCoercedNumber<unknown>>;
    cursor: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export type PageQuery = z.infer<typeof PageQuerySchema>;
export declare const cursorPage: <T extends z.ZodType>(item: T) => z.ZodObject<{
    items: z.ZodArray<T>;
    nextCursor: z.ZodNullable<z.ZodString>;
}, z.core.$strip>;
export declare const tolerantEnum: <const T extends readonly [string, ...string[]]>(values: T) => z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{ [k_1 in T[number]]: k_1; } extends infer T_1 ? { [k in keyof T_1]: T_1[k]; } : never>, z.ZodLiteral<"unknown">]>>;
export declare const MS_PER_DAY: number;
export declare const localDateToUtcMs: (date: string) => number;
export declare const utcMsToLocalDate: (ms: number) => string;
export declare const LocalDateSchema: z.ZodString;
export type LocalDate = z.infer<typeof LocalDateSchema>;
export declare const rangeDays: (range: {
    from: LocalDate;
    to: LocalDate;
}) => number;
export declare const dateRangeQuery: (maxDays: number) => z.ZodObject<{
    from: z.ZodString;
    to: z.ZodString;
}, z.core.$strip>;

// consent.d.ts
import { z } from 'zod';
export declare const CONSENT_TYPES: readonly ["tos", "health_data", "coach_access", "marketing", "adult"];
export declare const ConsentTypeSchema: z.ZodEnum<{
    tos: "tos";
    health_data: "health_data";
    coach_access: "coach_access";
    marketing: "marketing";
    adult: "adult";
}>;
export type ConsentType = z.infer<typeof ConsentTypeSchema>;
export declare const CONSENT_VERSIONS: {
    readonly tos: "2026-11-01";
    readonly health_data: "2026-11-01";
    readonly coach_access: "2026-11-01";
    readonly marketing: "2026-11-01";
    readonly adult: "2026-12-01";
};
export declare const CONSENT_VERSION_MAX_LENGTH = 32;
export declare const REQUIRED_CONSENT_TYPES: readonly ["tos", "health_data", "coach_access", "adult"];
export declare const ConsentSchema: z.ZodObject<{
    id: z.ZodUUID;
    userId: z.ZodUUID;
    type: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
        tos: "tos";
        health_data: "health_data";
        coach_access: "coach_access";
        marketing: "marketing";
        adult: "adult";
    }>, z.ZodLiteral<"unknown">]>>;
    version: z.ZodString;
    granted: z.ZodBoolean;
    createdAt: z.ZodISODateTime;
}, z.core.$strip>;
export type Consent = z.infer<typeof ConsentSchema>;
export declare const GrantConsentRequestSchema: z.ZodObject<{
    type: z.ZodEnum<{
        tos: "tos";
        health_data: "health_data";
        coach_access: "coach_access";
        marketing: "marketing";
        adult: "adult";
    }>;
    version: z.ZodString;
    granted: z.ZodBoolean;
}, z.core.$strip>;
export type GrantConsentRequest = z.infer<typeof GrantConsentRequestSchema>;

// errors.d.ts
import { z } from 'zod';
export declare const ERROR_CODES: readonly ["VALIDATION_FAILED", "UNAUTHENTICATED", "PROFILE_REQUIRED", "PROFILE_EXISTS", "FORBIDDEN_ROLE", "NOT_FOUND", "INVITE_INVALID", "LINK_EXISTS", "INVALID_TRANSITION", "CONSENT_REQUIRED", "RATE_LIMITED", "IDEMPOTENCY_CONFLICT", "VERSION_CONFLICT", "WORKOUT_SCHEDULED", "WORKOUT_NOT_IN_PLAN", "ENTRY_ID_CONFLICT", "ENTRY_IN_PAST", "ENTRY_LOGGED", "DAY_OCCUPIED", "ENTRY_NOT_TODAY", "WORKOUT_ALREADY_LOGGED", "LOG_EMPTY", "FACT_TOO_LATE", "AGE_OUT_OF_RANGE", "SIGN_IN_CODE_INVALID", "EMAIL_NOT_SENT", "NOT_READY", "COACH_NOT_APPROVED", "ACCOUNT_BLOCKED", "INTERNAL"];
export declare const ErrorCodeSchema: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
    VALIDATION_FAILED: "VALIDATION_FAILED";
    UNAUTHENTICATED: "UNAUTHENTICATED";
    PROFILE_REQUIRED: "PROFILE_REQUIRED";
    PROFILE_EXISTS: "PROFILE_EXISTS";
    FORBIDDEN_ROLE: "FORBIDDEN_ROLE";
    NOT_FOUND: "NOT_FOUND";
    INVITE_INVALID: "INVITE_INVALID";
    LINK_EXISTS: "LINK_EXISTS";
    INVALID_TRANSITION: "INVALID_TRANSITION";
    CONSENT_REQUIRED: "CONSENT_REQUIRED";
    RATE_LIMITED: "RATE_LIMITED";
    IDEMPOTENCY_CONFLICT: "IDEMPOTENCY_CONFLICT";
    VERSION_CONFLICT: "VERSION_CONFLICT";
    WORKOUT_SCHEDULED: "WORKOUT_SCHEDULED";
    WORKOUT_NOT_IN_PLAN: "WORKOUT_NOT_IN_PLAN";
    ENTRY_ID_CONFLICT: "ENTRY_ID_CONFLICT";
    ENTRY_IN_PAST: "ENTRY_IN_PAST";
    ENTRY_LOGGED: "ENTRY_LOGGED";
    DAY_OCCUPIED: "DAY_OCCUPIED";
    ENTRY_NOT_TODAY: "ENTRY_NOT_TODAY";
    WORKOUT_ALREADY_LOGGED: "WORKOUT_ALREADY_LOGGED";
    LOG_EMPTY: "LOG_EMPTY";
    FACT_TOO_LATE: "FACT_TOO_LATE";
    AGE_OUT_OF_RANGE: "AGE_OUT_OF_RANGE";
    SIGN_IN_CODE_INVALID: "SIGN_IN_CODE_INVALID";
    EMAIL_NOT_SENT: "EMAIL_NOT_SENT";
    NOT_READY: "NOT_READY";
    COACH_NOT_APPROVED: "COACH_NOT_APPROVED";
    ACCOUNT_BLOCKED: "ACCOUNT_BLOCKED";
    INTERNAL: "INTERNAL";
}>, z.ZodLiteral<"unknown">]>>;
export type ErrorCode = z.infer<typeof ErrorCodeSchema>;
export declare const ValidationIssueSchema: z.ZodObject<{
    path: z.ZodString;
    message: z.ZodString;
}, z.core.$strip>;
export type ValidationIssue = z.infer<typeof ValidationIssueSchema>;
export declare const ProblemDetailsSchema: z.ZodObject<{
    type: z.ZodString;
    title: z.ZodString;
    status: z.ZodNumber;
    code: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
        VALIDATION_FAILED: "VALIDATION_FAILED";
        UNAUTHENTICATED: "UNAUTHENTICATED";
        PROFILE_REQUIRED: "PROFILE_REQUIRED";
        PROFILE_EXISTS: "PROFILE_EXISTS";
        FORBIDDEN_ROLE: "FORBIDDEN_ROLE";
        NOT_FOUND: "NOT_FOUND";
        INVITE_INVALID: "INVITE_INVALID";
        LINK_EXISTS: "LINK_EXISTS";
        INVALID_TRANSITION: "INVALID_TRANSITION";
        CONSENT_REQUIRED: "CONSENT_REQUIRED";
        RATE_LIMITED: "RATE_LIMITED";
        IDEMPOTENCY_CONFLICT: "IDEMPOTENCY_CONFLICT";
        VERSION_CONFLICT: "VERSION_CONFLICT";
        WORKOUT_SCHEDULED: "WORKOUT_SCHEDULED";
        WORKOUT_NOT_IN_PLAN: "WORKOUT_NOT_IN_PLAN";
        ENTRY_ID_CONFLICT: "ENTRY_ID_CONFLICT";
        ENTRY_IN_PAST: "ENTRY_IN_PAST";
        ENTRY_LOGGED: "ENTRY_LOGGED";
        DAY_OCCUPIED: "DAY_OCCUPIED";
        ENTRY_NOT_TODAY: "ENTRY_NOT_TODAY";
        WORKOUT_ALREADY_LOGGED: "WORKOUT_ALREADY_LOGGED";
        LOG_EMPTY: "LOG_EMPTY";
        FACT_TOO_LATE: "FACT_TOO_LATE";
        AGE_OUT_OF_RANGE: "AGE_OUT_OF_RANGE";
        SIGN_IN_CODE_INVALID: "SIGN_IN_CODE_INVALID";
        EMAIL_NOT_SENT: "EMAIL_NOT_SENT";
        NOT_READY: "NOT_READY";
        COACH_NOT_APPROVED: "COACH_NOT_APPROVED";
        ACCOUNT_BLOCKED: "ACCOUNT_BLOCKED";
        INTERNAL: "INTERNAL";
    }>, z.ZodLiteral<"unknown">]>>;
    detail: z.ZodString;
    requestId: z.ZodString;
    errors: z.ZodOptional<z.ZodArray<z.ZodObject<{
        path: z.ZodString;
        message: z.ZodString;
    }, z.core.$strip>>>;
}, z.core.$strip>;
export type ProblemDetails = z.infer<typeof ProblemDetailsSchema>;

// export.d.ts
import { z } from 'zod';
export declare const AccountExportSchema: z.ZodObject<{
    exportedAt: z.ZodISODateTime;
    user: z.ZodObject<{
        id: z.ZodUUID;
        role: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
            coach: "coach";
            client: "client";
        }>, z.ZodLiteral<"unknown">]>>;
        displayName: z.ZodString;
        timezone: z.ZodString;
        createdAt: z.ZodISODateTime;
        coachProfile: z.ZodOptional<z.ZodNullable<z.ZodObject<{
            specializations: z.ZodArray<z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
                strength: "strength";
                weight_loss: "weight_loss";
                muscle_gain: "muscle_gain";
                rehab: "rehab";
                functional: "functional";
                nutrition: "nutrition";
            }>, z.ZodLiteral<"unknown">]>>>;
            experienceYears: z.ZodNumber;
        }, z.core.$strip>>>;
        coachApproval: z.ZodOptional<z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
            pending: "pending";
            approved: "approved";
            rejected: "rejected";
        }>, z.ZodLiteral<"unknown">]>>>;
        showStreak: z.ZodOptional<z.ZodBoolean>;
        reminderEnabled: z.ZodOptional<z.ZodBoolean>;
    }, z.core.$strip>;
    consents: z.ZodArray<z.ZodObject<{
        id: z.ZodUUID;
        userId: z.ZodUUID;
        type: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
            tos: "tos";
            health_data: "health_data";
            coach_access: "coach_access";
            marketing: "marketing";
            adult: "adult";
        }>, z.ZodLiteral<"unknown">]>>;
        version: z.ZodString;
        granted: z.ZodBoolean;
        createdAt: z.ZodISODateTime;
    }, z.core.$strip>>;
    links: z.ZodArray<z.ZodObject<{
        id: z.ZodUUID;
        coachId: z.ZodNullable<z.ZodUUID>;
        clientId: z.ZodNullable<z.ZodUUID>;
        status: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
            paused: "paused";
            active: "active";
            ended: "ended";
        }>, z.ZodLiteral<"unknown">]>>;
        createdAt: z.ZodISODateTime;
        endedAt: z.ZodNullable<z.ZodISODateTime>;
        endedBy: z.ZodNullable<z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
            coach: "coach";
            client: "client";
            admin: "admin";
        }>, z.ZodLiteral<"unknown">]>>>;
        flag: z.ZodNullable<z.ZodString>;
    }, z.core.$strip>>;
    invites: z.ZodArray<z.ZodObject<{
        id: z.ZodUUID;
        coachId: z.ZodUUID;
        expiresAt: z.ZodISODateTime;
        usedAt: z.ZodNullable<z.ZodISODateTime>;
        revokedAt: z.ZodNullable<z.ZodISODateTime>;
        createdAt: z.ZodISODateTime;
    }, z.core.$strip>>;
    plans: z.ZodArray<z.ZodObject<{
        linkId: z.ZodNullable<z.ZodUUID>;
        clientId: z.ZodUUID;
        version: z.ZodNumber;
        content: z.ZodObject<{
            blocks: z.ZodArray<z.ZodObject<{
                key: z.ZodUUID;
                title: z.ZodString;
                workouts: z.ZodArray<z.ZodObject<{
                    key: z.ZodUUID;
                    title: z.ZodString;
                    exercises: z.ZodArray<z.ZodObject<{
                        key: z.ZodUUID;
                        name: z.ZodString;
                        sets: z.ZodNumber;
                        repsMin: z.ZodNumber;
                        repsMax: z.ZodNumber;
                        weightKg: z.ZodNullable<z.ZodNumber>;
                        restSec: z.ZodNullable<z.ZodNumber>;
                        note: z.ZodNullable<z.ZodString>;
                    }, z.core.$strip>>;
                }, z.core.$strip>>;
            }, z.core.$strip>>;
        }, z.core.$strip>;
        updatedAt: z.ZodNullable<z.ZodISODateTime>;
    }, z.core.$strip>>;
    calendarEntries: z.ZodArray<z.ZodObject<{
        id: z.ZodUUID;
        linkId: z.ZodNullable<z.ZodUUID>;
        clientId: z.ZodUUID;
        coachId: z.ZodNullable<z.ZodUUID>;
        date: z.ZodString;
        workoutKey: z.ZodUUID;
        blockTitle: z.ZodNullable<z.ZodString>;
        workout: z.ZodNullable<z.ZodObject<{
            key: z.ZodUUID;
            title: z.ZodString;
            exercises: z.ZodArray<z.ZodObject<{
                key: z.ZodUUID;
                name: z.ZodString;
                sets: z.ZodNumber;
                repsMin: z.ZodNumber;
                repsMax: z.ZodNumber;
                weightKg: z.ZodNullable<z.ZodNumber>;
                restSec: z.ZodNullable<z.ZodNumber>;
                note: z.ZodNullable<z.ZodString>;
            }, z.core.$strip>>;
        }, z.core.$strip>>;
        dayStatus: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
            done: "done";
            partial: "partial";
            missed: "missed";
            paused: "paused";
            not_marked: "not_marked";
        }>, z.ZodLiteral<"unknown">]>>;
        log: z.ZodNullable<z.ZodObject<{
            id: z.ZodUUID;
            status: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
                in_progress: "in_progress";
                completed: "completed";
            }>, z.ZodLiteral<"unknown">]>>;
        }, z.core.$strip>>;
    }, z.core.$strip>>;
    workoutLogs: z.ZodArray<z.ZodObject<{
        id: z.ZodUUID;
        linkId: z.ZodNullable<z.ZodUUID>;
        clientId: z.ZodUUID;
        calendarEntryId: z.ZodNullable<z.ZodUUID>;
        date: z.ZodString;
        workoutKey: z.ZodUUID;
        planVersion: z.ZodNumber;
        blockTitle: z.ZodNullable<z.ZodString>;
        workout: z.ZodObject<{
            key: z.ZodUUID;
            title: z.ZodString;
            exercises: z.ZodArray<z.ZodObject<{
                key: z.ZodUUID;
                name: z.ZodString;
                sets: z.ZodNumber;
                repsMin: z.ZodNumber;
                repsMax: z.ZodNumber;
                weightKg: z.ZodNullable<z.ZodNumber>;
                restSec: z.ZodNullable<z.ZodNumber>;
                note: z.ZodNullable<z.ZodString>;
            }, z.core.$strip>>;
        }, z.core.$strip>;
        status: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
            in_progress: "in_progress";
            completed: "completed";
        }>, z.ZodLiteral<"unknown">]>>;
        sets: z.ZodArray<z.ZodObject<{
            id: z.ZodUUID;
            loggedAt: z.ZodISODateTime;
            exerciseKey: z.ZodUUID;
            setIndex: z.ZodNumber;
            reps: z.ZodNumber;
            weightKg: z.ZodNullable<z.ZodNumber>;
        }, z.core.$strip>>;
        report: z.ZodNullable<z.ZodObject<{
            wellbeing: z.ZodNullable<z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
                great: "great";
                good: "good";
                ok: "ok";
                tired: "tired";
                unwell: "unwell";
            }>, z.ZodLiteral<"unknown">]>>>;
            rpe: z.ZodNullable<z.ZodNumber>;
            comment: z.ZodNullable<z.ZodString>;
        }, z.core.$strip>>;
        summary: z.ZodObject<{
            totalSets: z.ZodNumber;
            plannedSets: z.ZodNumber;
            volumeKg: z.ZodNumber;
        }, z.core.$strip>;
        startedAt: z.ZodISODateTime;
        completedAt: z.ZodNullable<z.ZodISODateTime>;
        planChangedSince: z.ZodBoolean;
        records: z.ZodArray<z.ZodObject<{
            exerciseKey: z.ZodUUID;
            oneRepMaxKg: z.ZodNumber;
        }, z.core.$strip>>;
        previous: z.ZodDefault<z.ZodArray<z.ZodObject<{
            exerciseKey: z.ZodUUID;
            date: z.ZodString;
            sets: z.ZodArray<z.ZodObject<{
                reps: z.ZodNumber;
                weightKg: z.ZodNullable<z.ZodNumber>;
            }, z.core.$strip>>;
        }, z.core.$strip>>>;
    }, z.core.$strip>>;
    nutritionTargets: z.ZodArray<z.ZodObject<{
        linkId: z.ZodUUID;
        clientId: z.ZodUUID;
        version: z.ZodNumber;
        content: z.ZodNullable<z.ZodObject<{
            kcal: z.ZodNumber;
            proteinG: z.ZodNumber;
            fatG: z.ZodNumber;
            carbsG: z.ZodNumber;
            text: z.ZodNullable<z.ZodString>;
        }, z.core.$strip>>;
        updatedAt: z.ZodNullable<z.ZodISODateTime>;
        minKcalWarning: z.ZodNullable<z.ZodNumber>;
    }, z.core.$strip>>;
    ownNutritionTarget: z.ZodNullable<z.ZodObject<{
        kcal: z.ZodNumber;
        proteinG: z.ZodNumber;
        fatG: z.ZodNumber;
        carbsG: z.ZodNumber;
        text: z.ZodNullable<z.ZodString>;
    }, z.core.$strip>>;
    nutritionDays: z.ZodArray<z.ZodObject<{
        kcal: z.ZodNumber;
        proteinG: z.ZodNumber;
        fatG: z.ZodNumber;
        carbsG: z.ZodNumber;
        date: z.ZodString;
        updatedAt: z.ZodISODateTime;
    }, z.core.$strip>>;
    bodyEntries: z.ZodArray<z.ZodObject<{
        weightKg: z.ZodNullable<z.ZodNumber>;
        waistCm: z.ZodNullable<z.ZodNumber>;
        chestCm: z.ZodNullable<z.ZodNumber>;
        hipsCm: z.ZodNullable<z.ZodNumber>;
        bicepsCm: z.ZodNullable<z.ZodNumber>;
        date: z.ZodString;
        updatedAt: z.ZodISODateTime;
    }, z.core.$strip>>;
    survey: z.ZodNullable<z.ZodObject<{
        sex: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
            female: "female";
            male: "male";
        }>, z.ZodLiteral<"unknown">]>>;
        goal: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
            strength: "strength";
            cut: "cut";
            bulk: "bulk";
            keep: "keep";
        }>, z.ZodLiteral<"unknown">]>>;
        level: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
            new: "new";
            mid: "mid";
            pro: "pro";
        }>, z.ZodLiteral<"unknown">]>>;
        birthDate: z.ZodString;
        heightCm: z.ZodNumber;
        trainingDays: z.ZodArray<z.ZodNumber>;
        trainingTime: z.ZodString;
    }, z.core.$strip>>;
    userFoods: z.ZodArray<z.ZodObject<{
        source: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
            user: "user";
            generic: "generic";
            off: "off";
        }>, z.ZodLiteral<"unknown">]>>;
        id: z.ZodString;
        name: z.ZodString;
        brand: z.ZodNullable<z.ZodString>;
        values: z.ZodObject<{
            kcal: z.ZodNumber;
            proteinG: z.ZodNumber;
            fatG: z.ZodNumber;
            carbsG: z.ZodNumber;
        }, z.core.$strip>;
        kcalMismatch: z.ZodBoolean;
    }, z.core.$strip>>;
    foodEntries: z.ZodArray<z.ZodObject<{
        id: z.ZodUUID;
        date: z.ZodString;
        source: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
            user: "user";
            generic: "generic";
            off: "off";
        }>, z.ZodLiteral<"unknown">]>>;
        foodId: z.ZodString;
        name: z.ZodString;
        brand: z.ZodNullable<z.ZodString>;
        per100: z.ZodObject<{
            kcal: z.ZodNumber;
            proteinG: z.ZodNumber;
            fatG: z.ZodNumber;
            carbsG: z.ZodNumber;
        }, z.core.$strip>;
        grams: z.ZodNumber;
        totals: z.ZodObject<{
            kcal: z.ZodNumber;
            proteinG: z.ZodNumber;
            fatG: z.ZodNumber;
            carbsG: z.ZodNumber;
        }, z.core.$strip>;
        meal: z.ZodNullable<z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
            breakfast: "breakfast";
            lunch: "lunch";
            snack: "snack";
            dinner: "dinner";
        }>, z.ZodLiteral<"unknown">]>>>;
        createdAt: z.ZodISODateTime;
    }, z.core.$strip>>;
}, z.core.$strip>;
export type AccountExport = z.infer<typeof AccountExportSchema>;

// food.d.ts
import { z } from 'zod';
export declare const FOOD_LIMITS: {
    readonly nameMin: 1;
    readonly nameMax: 80;
    readonly queryMin: 2;
    readonly queryMax: 80;
    readonly searchDefault: 20;
    readonly searchMax: 50;
    readonly kcalMax: 900;
    readonly macroMaxG: 100;
    readonly gramsMin: 0.1;
    readonly gramsMax: 5000;
    readonly step: 0.1;
    readonly barcodeMax: 32;
};
export declare const FOOD_SOURCES: readonly ["generic", "off", "user"];
export declare const FoodSourceSchema: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
    user: "user";
    generic: "generic";
    off: "off";
}>, z.ZodLiteral<"unknown">]>>;
export type FoodSource = z.infer<typeof FoodSourceSchema>;
export declare const MEALS: readonly ["breakfast", "lunch", "snack", "dinner"];
export declare const MealSchema: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
    breakfast: "breakfast";
    lunch: "lunch";
    snack: "snack";
    dinner: "dinner";
}>, z.ZodLiteral<"unknown">]>>;
export type Meal = z.infer<typeof MealSchema>;
export declare const MealInputSchema: z.ZodEnum<{
    breakfast: "breakfast";
    lunch: "lunch";
    snack: "snack";
    dinner: "dinner";
}>;
export type MealInput = z.infer<typeof MealInputSchema>;
export declare const FoodValuesSchema: z.ZodObject<{
    kcal: z.ZodNumber;
    proteinG: z.ZodNumber;
    fatG: z.ZodNumber;
    carbsG: z.ZodNumber;
}, z.core.$strip>;
export type FoodValues = z.infer<typeof FoodValuesSchema>;
export declare const FoodTotalsSchema: z.ZodObject<{
    kcal: z.ZodNumber;
    proteinG: z.ZodNumber;
    fatG: z.ZodNumber;
    carbsG: z.ZodNumber;
}, z.core.$strip>;
export type FoodTotals = z.infer<typeof FoodTotalsSchema>;
export declare const FoodItemSchema: z.ZodObject<{
    source: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
        user: "user";
        generic: "generic";
        off: "off";
    }>, z.ZodLiteral<"unknown">]>>;
    id: z.ZodString;
    name: z.ZodString;
    brand: z.ZodNullable<z.ZodString>;
    values: z.ZodObject<{
        kcal: z.ZodNumber;
        proteinG: z.ZodNumber;
        fatG: z.ZodNumber;
        carbsG: z.ZodNumber;
    }, z.core.$strip>;
    kcalMismatch: z.ZodBoolean;
}, z.core.$strip>;
export type FoodItem = z.infer<typeof FoodItemSchema>;
export declare const FoodSearchQuerySchema: z.ZodObject<{
    q: z.ZodString;
    limit: z.ZodDefault<z.ZodCoercedNumber<unknown>>;
}, z.core.$strip>;
export type FoodSearchQuery = z.infer<typeof FoodSearchQuerySchema>;
export declare const FoodSearchResponseSchema: z.ZodObject<{
    items: z.ZodArray<z.ZodObject<{
        source: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
            user: "user";
            generic: "generic";
            off: "off";
        }>, z.ZodLiteral<"unknown">]>>;
        id: z.ZodString;
        name: z.ZodString;
        brand: z.ZodNullable<z.ZodString>;
        values: z.ZodObject<{
            kcal: z.ZodNumber;
            proteinG: z.ZodNumber;
            fatG: z.ZodNumber;
            carbsG: z.ZodNumber;
        }, z.core.$strip>;
        kcalMismatch: z.ZodBoolean;
    }, z.core.$strip>>;
}, z.core.$strip>;
export type FoodSearchResponse = z.infer<typeof FoodSearchResponseSchema>;
export declare const BarcodeSchema: z.ZodString;
export declare const CreateUserFoodRequestSchema: z.ZodObject<{
    id: z.ZodUUID;
    name: z.ZodString;
    values: z.ZodObject<{
        kcal: z.ZodNumber;
        proteinG: z.ZodNumber;
        fatG: z.ZodNumber;
        carbsG: z.ZodNumber;
    }, z.core.$strip>;
}, z.core.$strip>;
export type CreateUserFoodRequest = z.infer<typeof CreateUserFoodRequestSchema>;
export declare const CreateFoodEntryRequestSchema: z.ZodObject<{
    id: z.ZodUUID;
    date: z.ZodString;
    source: z.ZodEnum<{
        user: "user";
        generic: "generic";
        off: "off";
    }>;
    foodId: z.ZodString;
    grams: z.ZodNumber;
    meal: z.ZodOptional<z.ZodEnum<{
        breakfast: "breakfast";
        lunch: "lunch";
        snack: "snack";
        dinner: "dinner";
    }>>;
}, z.core.$strip>;
export type CreateFoodEntryRequest = z.infer<typeof CreateFoodEntryRequestSchema>;
export declare const FoodEntrySchema: z.ZodObject<{
    id: z.ZodUUID;
    date: z.ZodString;
    source: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
        user: "user";
        generic: "generic";
        off: "off";
    }>, z.ZodLiteral<"unknown">]>>;
    foodId: z.ZodString;
    name: z.ZodString;
    brand: z.ZodNullable<z.ZodString>;
    per100: z.ZodObject<{
        kcal: z.ZodNumber;
        proteinG: z.ZodNumber;
        fatG: z.ZodNumber;
        carbsG: z.ZodNumber;
    }, z.core.$strip>;
    grams: z.ZodNumber;
    totals: z.ZodObject<{
        kcal: z.ZodNumber;
        proteinG: z.ZodNumber;
        fatG: z.ZodNumber;
        carbsG: z.ZodNumber;
    }, z.core.$strip>;
    meal: z.ZodNullable<z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
        breakfast: "breakfast";
        lunch: "lunch";
        snack: "snack";
        dinner: "dinner";
    }>, z.ZodLiteral<"unknown">]>>>;
    createdAt: z.ZodISODateTime;
}, z.core.$strip>;
export type FoodEntry = z.infer<typeof FoodEntrySchema>;
export declare const UserFoodsResponseSchema: z.ZodObject<{
    items: z.ZodArray<z.ZodObject<{
        source: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
            user: "user";
            generic: "generic";
            off: "off";
        }>, z.ZodLiteral<"unknown">]>>;
        id: z.ZodString;
        name: z.ZodString;
        brand: z.ZodNullable<z.ZodString>;
        values: z.ZodObject<{
            kcal: z.ZodNumber;
            proteinG: z.ZodNumber;
            fatG: z.ZodNumber;
            carbsG: z.ZodNumber;
        }, z.core.$strip>;
        kcalMismatch: z.ZodBoolean;
    }, z.core.$strip>>;
}, z.core.$strip>;
export type UserFoodsResponse = z.infer<typeof UserFoodsResponseSchema>;

// index.d.ts
export * from './admin';
export * from './auth';
export * from './calendar';
export * from './coaching';
export * from './common';
export * from './consent';
export * from './errors';
export * from './export';
export * from './food';
export * from './invite';
export * from './nutrition';
export * from './plan';
export * from './progress';
export * from './rate-limits';
export * from './survey';
export * from './user';
export * from './workout-log';

// invite.d.ts
import { z } from 'zod';
export declare const INVITE_TTL_HOURS = 168;
export declare const INVITE_CODE_LENGTH = 8;
export declare const normalizeInviteCode: (raw: string) => string;
export declare const formatInviteCode: (code: string) => string;
export declare const InviteCodeSchema: z.ZodPipe<z.ZodPipe<z.ZodString, z.ZodTransform<string, string>>, z.ZodString>;
export type InviteCode = z.infer<typeof InviteCodeSchema>;
export declare const CreateInviteResponseSchema: z.ZodObject<{
    id: z.ZodUUID;
    code: z.ZodPipe<z.ZodPipe<z.ZodString, z.ZodTransform<string, string>>, z.ZodString>;
    expiresAt: z.ZodISODateTime;
}, z.core.$strip>;
export type CreateInviteResponse = z.infer<typeof CreateInviteResponseSchema>;
export declare const RedeemInviteBodySchema: z.ZodObject<{
    code: z.ZodPipe<z.ZodPipe<z.ZodString, z.ZodTransform<string, string>>, z.ZodString>;
    consents: z.ZodArray<z.ZodObject<{
        type: z.ZodEnum<{
            tos: "tos";
            health_data: "health_data";
            coach_access: "coach_access";
            marketing: "marketing";
            adult: "adult";
        }>;
        version: z.ZodString;
        granted: z.ZodBoolean;
    }, z.core.$strip>>;
}, z.core.$strip>;
export type RedeemInviteBody = z.infer<typeof RedeemInviteBodySchema>;
export declare const RedeemInviteRequestSchema: z.ZodObject<{
    code: z.ZodPipe<z.ZodPipe<z.ZodString, z.ZodTransform<string, string>>, z.ZodString>;
    consents: z.ZodArray<z.ZodObject<{
        type: z.ZodEnum<{
            tos: "tos";
            health_data: "health_data";
            coach_access: "coach_access";
            marketing: "marketing";
            adult: "adult";
        }>;
        version: z.ZodString;
        granted: z.ZodBoolean;
    }, z.core.$strip>>;
}, z.core.$strip>;
export type RedeemInviteRequest = z.infer<typeof RedeemInviteRequestSchema>;

// nutrition.d.ts
import { z } from 'zod';
export declare const NUTRITION_LIMITS: {
    readonly kcalMin: 0;
    readonly kcalMax: 10000;
    readonly macroMinG: 0;
    readonly targetMacroMaxG: 500;
    readonly dayMacroMaxG: 1000;
    readonly macroStepG: 0.1;
    readonly textMax: 2000;
    readonly macroTolerancePct: 10;
};
export declare const NutritionTargetContentSchema: z.ZodObject<{
    kcal: z.ZodNumber;
    proteinG: z.ZodNumber;
    fatG: z.ZodNumber;
    carbsG: z.ZodNumber;
    text: z.ZodNullable<z.ZodString>;
}, z.core.$strip>;
export type NutritionTargetContent = z.infer<typeof NutritionTargetContentSchema>;
export declare const NutritionTargetSchema: z.ZodObject<{
    linkId: z.ZodUUID;
    clientId: z.ZodUUID;
    version: z.ZodNumber;
    content: z.ZodNullable<z.ZodObject<{
        kcal: z.ZodNumber;
        proteinG: z.ZodNumber;
        fatG: z.ZodNumber;
        carbsG: z.ZodNumber;
        text: z.ZodNullable<z.ZodString>;
    }, z.core.$strip>>;
    updatedAt: z.ZodNullable<z.ZodISODateTime>;
    minKcalWarning: z.ZodNullable<z.ZodNumber>;
}, z.core.$strip>;
export type NutritionTarget = z.infer<typeof NutritionTargetSchema>;
export declare const PutNutritionTargetRequestSchema: z.ZodObject<{
    baseVersion: z.ZodNumber;
    content: z.ZodObject<{
        kcal: z.ZodNumber;
        proteinG: z.ZodNumber;
        fatG: z.ZodNumber;
        carbsG: z.ZodNumber;
        text: z.ZodNullable<z.ZodString>;
    }, z.core.$strip>;
}, z.core.$strip>;
export type PutNutritionTargetRequest = z.infer<typeof PutNutritionTargetRequestSchema>;
export declare const NutritionDayValuesSchema: z.ZodObject<{
    kcal: z.ZodNumber;
    proteinG: z.ZodNumber;
    fatG: z.ZodNumber;
    carbsG: z.ZodNumber;
}, z.core.$strip>;
export type NutritionDayValues = z.infer<typeof NutritionDayValuesSchema>;
export declare const NutritionDaySchema: z.ZodObject<{
    kcal: z.ZodNumber;
    proteinG: z.ZodNumber;
    fatG: z.ZodNumber;
    carbsG: z.ZodNumber;
    date: z.ZodString;
    updatedAt: z.ZodISODateTime;
}, z.core.$strip>;
export type NutritionDay = z.infer<typeof NutritionDaySchema>;
export declare const PutOwnNutritionTargetRequestSchema: z.ZodObject<{
    content: z.ZodNullable<z.ZodObject<{
        kcal: z.ZodNumber;
        proteinG: z.ZodNumber;
        fatG: z.ZodNumber;
        carbsG: z.ZodNumber;
        text: z.ZodNullable<z.ZodString>;
    }, z.core.$strip>>;
}, z.core.$strip>;
export type PutOwnNutritionTargetRequest = z.infer<typeof PutOwnNutritionTargetRequestSchema>;
export declare const ClientNutritionResponseSchema: z.ZodObject<{
    targets: z.ZodArray<z.ZodObject<{
        linkId: z.ZodUUID;
        clientId: z.ZodUUID;
        version: z.ZodNumber;
        content: z.ZodNullable<z.ZodObject<{
            kcal: z.ZodNumber;
            proteinG: z.ZodNumber;
            fatG: z.ZodNumber;
            carbsG: z.ZodNumber;
            text: z.ZodNullable<z.ZodString>;
        }, z.core.$strip>>;
        updatedAt: z.ZodNullable<z.ZodISODateTime>;
        minKcalWarning: z.ZodNullable<z.ZodNumber>;
    }, z.core.$strip>>;
    autoTarget: z.ZodNullable<z.ZodObject<{
        kcal: z.ZodNumber;
        proteinG: z.ZodNumber;
        fatG: z.ZodNumber;
        carbsG: z.ZodNumber;
        text: z.ZodNullable<z.ZodString>;
    }, z.core.$strip>>;
    ownTarget: z.ZodNullable<z.ZodObject<{
        kcal: z.ZodNumber;
        proteinG: z.ZodNumber;
        fatG: z.ZodNumber;
        carbsG: z.ZodNumber;
        text: z.ZodNullable<z.ZodString>;
    }, z.core.$strip>>;
    days: z.ZodArray<z.ZodObject<{
        kcal: z.ZodNumber;
        proteinG: z.ZodNumber;
        fatG: z.ZodNumber;
        carbsG: z.ZodNumber;
        date: z.ZodString;
        updatedAt: z.ZodISODateTime;
    }, z.core.$strip>>;
    entries: z.ZodArray<z.ZodObject<{
        id: z.ZodUUID;
        date: z.ZodString;
        source: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
            user: "user";
            generic: "generic";
            off: "off";
        }>, z.ZodLiteral<"unknown">]>>;
        foodId: z.ZodString;
        name: z.ZodString;
        brand: z.ZodNullable<z.ZodString>;
        per100: z.ZodObject<{
            kcal: z.ZodNumber;
            proteinG: z.ZodNumber;
            fatG: z.ZodNumber;
            carbsG: z.ZodNumber;
        }, z.core.$strip>;
        grams: z.ZodNumber;
        totals: z.ZodObject<{
            kcal: z.ZodNumber;
            proteinG: z.ZodNumber;
            fatG: z.ZodNumber;
            carbsG: z.ZodNumber;
        }, z.core.$strip>;
        meal: z.ZodNullable<z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
            breakfast: "breakfast";
            lunch: "lunch";
            snack: "snack";
            dinner: "dinner";
        }>, z.ZodLiteral<"unknown">]>>>;
        createdAt: z.ZodISODateTime;
    }, z.core.$strip>>;
    minKcalWarning: z.ZodNullable<z.ZodNumber>;
}, z.core.$strip>;
export type ClientNutritionResponse = z.infer<typeof ClientNutritionResponseSchema>;
export declare const CoachNutritionResponseSchema: z.ZodObject<{
    target: z.ZodObject<{
        linkId: z.ZodUUID;
        clientId: z.ZodUUID;
        version: z.ZodNumber;
        content: z.ZodNullable<z.ZodObject<{
            kcal: z.ZodNumber;
            proteinG: z.ZodNumber;
            fatG: z.ZodNumber;
            carbsG: z.ZodNumber;
            text: z.ZodNullable<z.ZodString>;
        }, z.core.$strip>>;
        updatedAt: z.ZodNullable<z.ZodISODateTime>;
        minKcalWarning: z.ZodNullable<z.ZodNumber>;
    }, z.core.$strip>;
    days: z.ZodArray<z.ZodObject<{
        kcal: z.ZodNumber;
        proteinG: z.ZodNumber;
        fatG: z.ZodNumber;
        carbsG: z.ZodNumber;
        date: z.ZodString;
        updatedAt: z.ZodISODateTime;
    }, z.core.$strip>>;
    entries: z.ZodArray<z.ZodObject<{
        id: z.ZodUUID;
        date: z.ZodString;
        source: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
            user: "user";
            generic: "generic";
            off: "off";
        }>, z.ZodLiteral<"unknown">]>>;
        foodId: z.ZodString;
        name: z.ZodString;
        brand: z.ZodNullable<z.ZodString>;
        per100: z.ZodObject<{
            kcal: z.ZodNumber;
            proteinG: z.ZodNumber;
            fatG: z.ZodNumber;
            carbsG: z.ZodNumber;
        }, z.core.$strip>;
        grams: z.ZodNumber;
        totals: z.ZodObject<{
            kcal: z.ZodNumber;
            proteinG: z.ZodNumber;
            fatG: z.ZodNumber;
            carbsG: z.ZodNumber;
        }, z.core.$strip>;
        meal: z.ZodNullable<z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
            breakfast: "breakfast";
            lunch: "lunch";
            snack: "snack";
            dinner: "dinner";
        }>, z.ZodLiteral<"unknown">]>>>;
        createdAt: z.ZodISODateTime;
    }, z.core.$strip>>;
}, z.core.$strip>;
export type CoachNutritionResponse = z.infer<typeof CoachNutritionResponseSchema>;

// plan.d.ts
import { z } from 'zod';
export declare const PLAN_LIMITS: {
    readonly textMin: 1;
    readonly titleMax: 80;
    readonly noteMax: 280;
    readonly blocksMax: 20;
    readonly workoutsPerBlockMax: 14;
    readonly exercisesPerWorkoutMin: 1;
    readonly exercisesPerWorkoutMax: 30;
    readonly setsMin: 1;
    readonly setsMax: 20;
    readonly repsMin: 1;
    readonly repsMax: 100;
    readonly weightKgMin: 0;
    readonly weightKgMax: 500;
    readonly weightKgStep: 0.25;
    readonly restSecMin: 0;
    readonly restSecMax: 900;
};
export declare const PlanTitleSchema: z.ZodString;
export declare const ExerciseSchema: z.ZodObject<{
    key: z.ZodUUID;
    name: z.ZodString;
    sets: z.ZodNumber;
    repsMin: z.ZodNumber;
    repsMax: z.ZodNumber;
    weightKg: z.ZodNullable<z.ZodNumber>;
    restSec: z.ZodNullable<z.ZodNumber>;
    note: z.ZodNullable<z.ZodString>;
}, z.core.$strip>;
export type Exercise = z.infer<typeof ExerciseSchema>;
export declare const WorkoutSchema: z.ZodObject<{
    key: z.ZodUUID;
    title: z.ZodString;
    exercises: z.ZodArray<z.ZodObject<{
        key: z.ZodUUID;
        name: z.ZodString;
        sets: z.ZodNumber;
        repsMin: z.ZodNumber;
        repsMax: z.ZodNumber;
        weightKg: z.ZodNullable<z.ZodNumber>;
        restSec: z.ZodNullable<z.ZodNumber>;
        note: z.ZodNullable<z.ZodString>;
    }, z.core.$strip>>;
}, z.core.$strip>;
export type Workout = z.infer<typeof WorkoutSchema>;
export declare const BlockSchema: z.ZodObject<{
    key: z.ZodUUID;
    title: z.ZodString;
    workouts: z.ZodArray<z.ZodObject<{
        key: z.ZodUUID;
        title: z.ZodString;
        exercises: z.ZodArray<z.ZodObject<{
            key: z.ZodUUID;
            name: z.ZodString;
            sets: z.ZodNumber;
            repsMin: z.ZodNumber;
            repsMax: z.ZodNumber;
            weightKg: z.ZodNullable<z.ZodNumber>;
            restSec: z.ZodNullable<z.ZodNumber>;
            note: z.ZodNullable<z.ZodString>;
        }, z.core.$strip>>;
    }, z.core.$strip>>;
}, z.core.$strip>;
export type Block = z.infer<typeof BlockSchema>;
export declare const PlanContentSchema: z.ZodObject<{
    blocks: z.ZodArray<z.ZodObject<{
        key: z.ZodUUID;
        title: z.ZodString;
        workouts: z.ZodArray<z.ZodObject<{
            key: z.ZodUUID;
            title: z.ZodString;
            exercises: z.ZodArray<z.ZodObject<{
                key: z.ZodUUID;
                name: z.ZodString;
                sets: z.ZodNumber;
                repsMin: z.ZodNumber;
                repsMax: z.ZodNumber;
                weightKg: z.ZodNullable<z.ZodNumber>;
                restSec: z.ZodNullable<z.ZodNumber>;
                note: z.ZodNullable<z.ZodString>;
            }, z.core.$strip>>;
        }, z.core.$strip>>;
    }, z.core.$strip>>;
}, z.core.$strip>;
export type PlanContent = z.infer<typeof PlanContentSchema>;
export declare const PlanSchema: z.ZodObject<{
    linkId: z.ZodNullable<z.ZodUUID>;
    clientId: z.ZodUUID;
    version: z.ZodNumber;
    content: z.ZodObject<{
        blocks: z.ZodArray<z.ZodObject<{
            key: z.ZodUUID;
            title: z.ZodString;
            workouts: z.ZodArray<z.ZodObject<{
                key: z.ZodUUID;
                title: z.ZodString;
                exercises: z.ZodArray<z.ZodObject<{
                    key: z.ZodUUID;
                    name: z.ZodString;
                    sets: z.ZodNumber;
                    repsMin: z.ZodNumber;
                    repsMax: z.ZodNumber;
                    weightKg: z.ZodNullable<z.ZodNumber>;
                    restSec: z.ZodNullable<z.ZodNumber>;
                    note: z.ZodNullable<z.ZodString>;
                }, z.core.$strip>>;
            }, z.core.$strip>>;
        }, z.core.$strip>>;
    }, z.core.$strip>;
    updatedAt: z.ZodNullable<z.ZodISODateTime>;
}, z.core.$strip>;
export type Plan = z.infer<typeof PlanSchema>;
export declare const PutPlanRequestSchema: z.ZodObject<{
    baseVersion: z.ZodNumber;
    content: z.ZodObject<{
        blocks: z.ZodArray<z.ZodObject<{
            key: z.ZodUUID;
            title: z.ZodString;
            workouts: z.ZodArray<z.ZodObject<{
                key: z.ZodUUID;
                title: z.ZodString;
                exercises: z.ZodArray<z.ZodObject<{
                    key: z.ZodUUID;
                    name: z.ZodString;
                    sets: z.ZodNumber;
                    repsMin: z.ZodNumber;
                    repsMax: z.ZodNumber;
                    weightKg: z.ZodNullable<z.ZodNumber>;
                    restSec: z.ZodNullable<z.ZodNumber>;
                    note: z.ZodNullable<z.ZodString>;
                }, z.core.$strip>>;
            }, z.core.$strip>>;
        }, z.core.$strip>>;
    }, z.core.$strip>;
}, z.core.$strip>;
export type PutPlanRequest = z.infer<typeof PutPlanRequestSchema>;
export declare const PlanVersionSummarySchema: z.ZodObject<{
    version: z.ZodNumber;
    createdAt: z.ZodISODateTime;
}, z.core.$strip>;
export type PlanVersionSummary = z.infer<typeof PlanVersionSummarySchema>;
export declare const PlanVersionsPageSchema: z.ZodObject<{
    items: z.ZodArray<z.ZodObject<{
        version: z.ZodNumber;
        createdAt: z.ZodISODateTime;
    }, z.core.$strip>>;
    nextCursor: z.ZodNullable<z.ZodString>;
}, z.core.$strip>;
export type PlanVersionsPage = z.infer<typeof PlanVersionsPageSchema>;
export declare const ClientPlansResponseSchema: z.ZodObject<{
    items: z.ZodArray<z.ZodObject<{
        linkId: z.ZodNullable<z.ZodUUID>;
        clientId: z.ZodUUID;
        version: z.ZodNumber;
        content: z.ZodObject<{
            blocks: z.ZodArray<z.ZodObject<{
                key: z.ZodUUID;
                title: z.ZodString;
                workouts: z.ZodArray<z.ZodObject<{
                    key: z.ZodUUID;
                    title: z.ZodString;
                    exercises: z.ZodArray<z.ZodObject<{
                        key: z.ZodUUID;
                        name: z.ZodString;
                        sets: z.ZodNumber;
                        repsMin: z.ZodNumber;
                        repsMax: z.ZodNumber;
                        weightKg: z.ZodNullable<z.ZodNumber>;
                        restSec: z.ZodNullable<z.ZodNumber>;
                        note: z.ZodNullable<z.ZodString>;
                    }, z.core.$strip>>;
                }, z.core.$strip>>;
            }, z.core.$strip>>;
        }, z.core.$strip>;
        updatedAt: z.ZodNullable<z.ZodISODateTime>;
    }, z.core.$strip>>;
}, z.core.$strip>;
export type ClientPlansResponse = z.infer<typeof ClientPlansResponseSchema>;

// progress.d.ts
import { z } from 'zod';
export declare const BODY_LIMITS: {
    readonly weightKgMin: 20;
    readonly weightKgMax: 400;
    readonly cmMin: 10;
    readonly cmMax: 250;
    readonly step: 0.1;
};
export declare const BODY_MEASUREMENTS: readonly ["weightKg", "waistCm", "chestCm", "hipsCm", "bicepsCm"];
export type BodyMeasurement = (typeof BODY_MEASUREMENTS)[number];
export declare const BodyEntryValuesSchema: z.ZodObject<{
    weightKg: z.ZodNullable<z.ZodNumber>;
    waistCm: z.ZodNullable<z.ZodNumber>;
    chestCm: z.ZodNullable<z.ZodNumber>;
    hipsCm: z.ZodNullable<z.ZodNumber>;
    bicepsCm: z.ZodNullable<z.ZodNumber>;
}, z.core.$strip>;
export type BodyEntryValues = z.infer<typeof BodyEntryValuesSchema>;
export declare const BodyEntrySchema: z.ZodObject<{
    weightKg: z.ZodNullable<z.ZodNumber>;
    waistCm: z.ZodNullable<z.ZodNumber>;
    chestCm: z.ZodNullable<z.ZodNumber>;
    hipsCm: z.ZodNullable<z.ZodNumber>;
    bicepsCm: z.ZodNullable<z.ZodNumber>;
    date: z.ZodString;
    updatedAt: z.ZodISODateTime;
}, z.core.$strip>;
export type BodyEntry = z.infer<typeof BodyEntrySchema>;
export declare const BodyEntriesPageSchema: z.ZodObject<{
    items: z.ZodArray<z.ZodObject<{
        weightKg: z.ZodNullable<z.ZodNumber>;
        waistCm: z.ZodNullable<z.ZodNumber>;
        chestCm: z.ZodNullable<z.ZodNumber>;
        hipsCm: z.ZodNullable<z.ZodNumber>;
        bicepsCm: z.ZodNullable<z.ZodNumber>;
        date: z.ZodString;
        updatedAt: z.ZodISODateTime;
    }, z.core.$strip>>;
    nextCursor: z.ZodNullable<z.ZodString>;
}, z.core.$strip>;
export type BodyEntriesPage = z.infer<typeof BodyEntriesPageSchema>;
export declare const StrengthPointSchema: z.ZodObject<{
    date: z.ZodString;
    oneRepMaxKg: z.ZodNumber;
    weightKg: z.ZodNumber;
    reps: z.ZodNumber;
}, z.core.$strip>;
export type StrengthPoint = z.infer<typeof StrengthPointSchema>;
export declare const StrengthExerciseSchema: z.ZodObject<{
    name: z.ZodString;
    points: z.ZodArray<z.ZodObject<{
        date: z.ZodString;
        oneRepMaxKg: z.ZodNumber;
        weightKg: z.ZodNumber;
        reps: z.ZodNumber;
    }, z.core.$strip>>;
    best: z.ZodObject<{
        date: z.ZodString;
        oneRepMaxKg: z.ZodNumber;
        weightKg: z.ZodNumber;
        reps: z.ZodNumber;
    }, z.core.$strip>;
}, z.core.$strip>;
export type StrengthExercise = z.infer<typeof StrengthExerciseSchema>;
export declare const StrengthSeriesResponseSchema: z.ZodObject<{
    exercises: z.ZodArray<z.ZodObject<{
        name: z.ZodString;
        points: z.ZodArray<z.ZodObject<{
            date: z.ZodString;
            oneRepMaxKg: z.ZodNumber;
            weightKg: z.ZodNumber;
            reps: z.ZodNumber;
        }, z.core.$strip>>;
        best: z.ZodObject<{
            date: z.ZodString;
            oneRepMaxKg: z.ZodNumber;
            weightKg: z.ZodNumber;
            reps: z.ZodNumber;
        }, z.core.$strip>;
    }, z.core.$strip>>;
}, z.core.$strip>;
export type StrengthSeriesResponse = z.infer<typeof StrengthSeriesResponseSchema>;
export declare const WorkoutStreakResponseSchema: z.ZodObject<{
    streak: z.ZodNumber;
}, z.core.$strip>;
export type WorkoutStreakResponse = z.infer<typeof WorkoutStreakResponseSchema>;
export declare const ClientProgressResponseSchema: z.ZodObject<{
    coachSeesHealthData: z.ZodBoolean;
}, z.core.$strip>;
export type ClientProgressResponse = z.infer<typeof ClientProgressResponseSchema>;

// rate-limits.d.ts
export declare const RATE_LIMITS: {
    readonly createInvite: {
        readonly limit: 10;
        readonly windowSeconds: number;
    };
    readonly redeemAttempt: {
        readonly limit: 5;
        readonly windowSeconds: number;
    };
    readonly localTokenIssue: {
        readonly limit: 120;
        readonly windowSeconds: 60;
    };
    readonly emailCodePerAddress: {
        readonly limit: 5;
        readonly windowSeconds: number;
    };
    readonly emailCodePerIp: {
        readonly limit: 20;
        readonly windowSeconds: number;
    };
    readonly signInAttemptPerIp: {
        readonly limit: 30;
        readonly windowSeconds: number;
    };
    readonly sessionRefresh: {
        readonly limit: 60;
        readonly windowSeconds: 60;
    };
    readonly adminSignInPerIp: {
        readonly limit: 10;
        readonly windowSeconds: number;
    };
};

// survey.d.ts
import { z } from 'zod';
export declare const SEXES: readonly ["female", "male"];
export declare const GOALS: readonly ["cut", "bulk", "strength", "keep"];
export declare const LEVELS: readonly ["new", "mid", "pro"];
export type Sex = (typeof SEXES)[number];
export type Goal = (typeof GOALS)[number];
export type Level = (typeof LEVELS)[number];
export declare const SURVEY_AGE_RANGE: {
    readonly min: 18;
    readonly max: 95;
};
export declare const SURVEY_HEIGHT_CM_RANGE: {
    readonly min: 100;
    readonly max: 250;
};
export declare const SURVEY_TRAINING_DAYS_RANGE: {
    readonly min: 2;
    readonly max: 7;
};
export declare const TrainingTimeSchema: z.ZodString;
export declare const PutSurveyRequestSchema: z.ZodObject<{
    birthDate: z.ZodString;
    sex: z.ZodEnum<{
        female: "female";
        male: "male";
    }>;
    heightCm: z.ZodNumber;
    goal: z.ZodEnum<{
        strength: "strength";
        cut: "cut";
        bulk: "bulk";
        keep: "keep";
    }>;
    level: z.ZodEnum<{
        new: "new";
        mid: "mid";
        pro: "pro";
    }>;
    trainingDays: z.ZodArray<z.ZodNumber>;
    trainingTime: z.ZodString;
}, z.core.$strip>;
export type PutSurveyRequest = z.infer<typeof PutSurveyRequestSchema>;
export declare const ClientSurveySchema: z.ZodObject<{
    sex: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
        female: "female";
        male: "male";
    }>, z.ZodLiteral<"unknown">]>>;
    goal: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
        strength: "strength";
        cut: "cut";
        bulk: "bulk";
        keep: "keep";
    }>, z.ZodLiteral<"unknown">]>>;
    level: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
        new: "new";
        mid: "mid";
        pro: "pro";
    }>, z.ZodLiteral<"unknown">]>>;
    birthDate: z.ZodString;
    heightCm: z.ZodNumber;
    trainingDays: z.ZodArray<z.ZodNumber>;
    trainingTime: z.ZodString;
}, z.core.$strip>;
export type ClientSurvey = z.infer<typeof ClientSurveySchema>;

// user.d.ts
import { z } from 'zod';
export declare const ROLES: readonly ["coach", "client"];
export declare const RoleSchema: z.ZodEnum<{
    coach: "coach";
    client: "client";
}>;
export type Role = z.infer<typeof RoleSchema>;
export declare const DISPLAY_NAME_MIN_LENGTH = 1;
export declare const DISPLAY_NAME_MAX_LENGTH = 80;
export declare const DisplayNameSchema: z.ZodString;
export declare const COACH_SPECIALIZATIONS: readonly ["strength", "weight_loss", "muscle_gain", "rehab", "functional", "nutrition"];
export declare const CoachSpecializationSchema: z.ZodEnum<{
    strength: "strength";
    weight_loss: "weight_loss";
    muscle_gain: "muscle_gain";
    rehab: "rehab";
    functional: "functional";
    nutrition: "nutrition";
}>;
export type CoachSpecialization = z.infer<typeof CoachSpecializationSchema>;
export declare const COACH_SPECIALIZATIONS_MAX = 3;
export declare const COACH_EXPERIENCE_MAX_YEARS = 40;
export declare const CoachProfileSchema: z.ZodObject<{
    specializations: z.ZodArray<z.ZodEnum<{
        strength: "strength";
        weight_loss: "weight_loss";
        muscle_gain: "muscle_gain";
        rehab: "rehab";
        functional: "functional";
        nutrition: "nutrition";
    }>>;
    experienceYears: z.ZodNumber;
}, z.core.$strip>;
export type CoachProfile = z.infer<typeof CoachProfileSchema>;
export declare const CoachSpecializationViewSchema: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
    strength: "strength";
    weight_loss: "weight_loss";
    muscle_gain: "muscle_gain";
    rehab: "rehab";
    functional: "functional";
    nutrition: "nutrition";
}>, z.ZodLiteral<"unknown">]>>;
export type CoachSpecializationView = z.infer<typeof CoachSpecializationViewSchema>;
export declare const CoachProfileViewSchema: z.ZodObject<{
    specializations: z.ZodArray<z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
        strength: "strength";
        weight_loss: "weight_loss";
        muscle_gain: "muscle_gain";
        rehab: "rehab";
        functional: "functional";
        nutrition: "nutrition";
    }>, z.ZodLiteral<"unknown">]>>>;
    experienceYears: z.ZodNumber;
}, z.core.$strip>;
export type CoachProfileView = z.infer<typeof CoachProfileViewSchema>;
export declare const COACH_APPROVALS: readonly ["pending", "approved", "rejected"];
export declare const CoachApprovalSchema: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
    pending: "pending";
    approved: "approved";
    rejected: "rejected";
}>, z.ZodLiteral<"unknown">]>>;
export type CoachApproval = z.infer<typeof CoachApprovalSchema>;
export declare const UserSchema: z.ZodObject<{
    id: z.ZodUUID;
    role: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
        coach: "coach";
        client: "client";
    }>, z.ZodLiteral<"unknown">]>>;
    displayName: z.ZodString;
    timezone: z.ZodString;
    createdAt: z.ZodISODateTime;
    coachProfile: z.ZodOptional<z.ZodNullable<z.ZodObject<{
        specializations: z.ZodArray<z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
            strength: "strength";
            weight_loss: "weight_loss";
            muscle_gain: "muscle_gain";
            rehab: "rehab";
            functional: "functional";
            nutrition: "nutrition";
        }>, z.ZodLiteral<"unknown">]>>>;
        experienceYears: z.ZodNumber;
    }, z.core.$strip>>>;
    coachApproval: z.ZodOptional<z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
        pending: "pending";
        approved: "approved";
        rejected: "rejected";
    }>, z.ZodLiteral<"unknown">]>>>;
    showStreak: z.ZodOptional<z.ZodBoolean>;
    reminderEnabled: z.ZodOptional<z.ZodBoolean>;
}, z.core.$strip>;
export type User = z.infer<typeof UserSchema>;
export declare const UpdatePreferencesRequestSchema: z.ZodObject<{
    showStreak: z.ZodOptional<z.ZodBoolean>;
    reminderEnabled: z.ZodOptional<z.ZodBoolean>;
}, z.core.$strip>;
export type UpdatePreferencesRequest = z.infer<typeof UpdatePreferencesRequestSchema>;
export declare const CreateProfileRequestSchema: z.ZodObject<{
    role: z.ZodEnum<{
        coach: "coach";
        client: "client";
    }>;
    displayName: z.ZodString;
    timezone: z.ZodString;
}, z.core.$strip>;
export type CreateProfileRequest = z.infer<typeof CreateProfileRequestSchema>;
export declare const UpdateProfileRequestSchema: z.ZodObject<{
    displayName: z.ZodOptional<z.ZodString>;
    timezone: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export type UpdateProfileRequest = z.infer<typeof UpdateProfileRequestSchema>;

// workout-log.d.ts
import { z } from 'zod';
export declare const HISTORY_MAX_RANGE_DAYS = 366;
export declare const LOG_LIMITS: {
    readonly setIndexMin: 1;
    readonly setIndexMax: 20;
    readonly repsMin: 0;
    readonly repsMax: 999;
    readonly weightKgMin: 0;
    readonly weightKgMax: 500;
    readonly weightKgStep: 0.25;
    readonly rpeMin: 1;
    readonly rpeMax: 10;
    readonly commentMax: 500;
};
export declare const WELLBEING_VALUES: readonly ["great", "good", "ok", "tired", "unwell"];
export declare const WellbeingSchema: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
    great: "great";
    good: "good";
    ok: "ok";
    tired: "tired";
    unwell: "unwell";
}>, z.ZodLiteral<"unknown">]>>;
export type Wellbeing = z.infer<typeof WellbeingSchema>;
export declare const WORKOUT_LOG_STATUSES: readonly ["in_progress", "completed"];
export declare const WorkoutLogStatusSchema: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
    in_progress: "in_progress";
    completed: "completed";
}>, z.ZodLiteral<"unknown">]>>;
export type WorkoutLogStatus = z.infer<typeof WorkoutLogStatusSchema>;
export declare const DAY_STATUSES: readonly ["done", "partial", "missed", "paused", "not_marked"];
export declare const DayStatusSchema: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
    done: "done";
    partial: "partial";
    missed: "missed";
    paused: "paused";
    not_marked: "not_marked";
}>, z.ZodLiteral<"unknown">]>>;
export type DayStatus = z.infer<typeof DayStatusSchema>;
export declare const PutSetLogRequestSchema: z.ZodObject<{
    loggedAt: z.ZodOptional<z.ZodISODateTime>;
    exerciseKey: z.ZodUUID;
    setIndex: z.ZodNumber;
    reps: z.ZodNumber;
    weightKg: z.ZodNullable<z.ZodNumber>;
}, z.core.$strip>;
export type PutSetLogRequest = z.infer<typeof PutSetLogRequestSchema>;
export declare const DeleteSetLogQuerySchema: z.ZodObject<{
    deletedAt: z.ZodOptional<z.ZodISODateTime>;
}, z.core.$strip>;
export type DeleteSetLogQuery = z.infer<typeof DeleteSetLogQuerySchema>;
export declare const SetLogSchema: z.ZodObject<{
    id: z.ZodUUID;
    loggedAt: z.ZodISODateTime;
    exerciseKey: z.ZodUUID;
    setIndex: z.ZodNumber;
    reps: z.ZodNumber;
    weightKg: z.ZodNullable<z.ZodNumber>;
}, z.core.$strip>;
export type SetLog = z.infer<typeof SetLogSchema>;
export declare const CompleteWorkoutLogRequestSchema: z.ZodObject<{
    wellbeing: z.ZodNullable<z.ZodEnum<{
        great: "great";
        good: "good";
        ok: "ok";
        tired: "tired";
        unwell: "unwell";
    }>>;
    completedAt: z.ZodOptional<z.ZodISODateTime>;
    rpe: z.ZodNullable<z.ZodNumber>;
    comment: z.ZodNullable<z.ZodString>;
}, z.core.$strip>;
export type CompleteWorkoutLogRequest = z.infer<typeof CompleteWorkoutLogRequestSchema>;
export declare const WorkoutReportSchema: z.ZodObject<{
    wellbeing: z.ZodNullable<z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
        great: "great";
        good: "good";
        ok: "ok";
        tired: "tired";
        unwell: "unwell";
    }>, z.ZodLiteral<"unknown">]>>>;
    rpe: z.ZodNullable<z.ZodNumber>;
    comment: z.ZodNullable<z.ZodString>;
}, z.core.$strip>;
export type WorkoutReport = z.infer<typeof WorkoutReportSchema>;
export declare const RecordedStartSchema: z.ZodObject<{
    startedAt: z.ZodISODateTime;
    linkId: z.ZodNullable<z.ZodUUID>;
    planVersion: z.ZodNumber;
    workoutKey: z.ZodUUID;
}, z.core.$strip>;
export type RecordedStart = z.infer<typeof RecordedStartSchema>;
export declare const StartWorkoutLogRequestSchema: z.ZodObject<{
    id: z.ZodUUID;
    calendarEntryId: z.ZodUUID;
    recorded: z.ZodOptional<z.ZodObject<{
        startedAt: z.ZodISODateTime;
        linkId: z.ZodNullable<z.ZodUUID>;
        planVersion: z.ZodNumber;
        workoutKey: z.ZodUUID;
    }, z.core.$strip>>;
}, z.core.$strip>;
export type StartWorkoutLogRequest = z.infer<typeof StartWorkoutLogRequestSchema>;
export declare const WorkoutLogSummarySchema: z.ZodObject<{
    totalSets: z.ZodNumber;
    plannedSets: z.ZodNumber;
    volumeKg: z.ZodNumber;
}, z.core.$strip>;
export type WorkoutLogSummary = z.infer<typeof WorkoutLogSummarySchema>;
export declare const WorkoutRecordSchema: z.ZodObject<{
    exerciseKey: z.ZodUUID;
    oneRepMaxKg: z.ZodNumber;
}, z.core.$strip>;
export type WorkoutRecord = z.infer<typeof WorkoutRecordSchema>;
export declare const PreviousExerciseSchema: z.ZodObject<{
    exerciseKey: z.ZodUUID;
    date: z.ZodString;
    sets: z.ZodArray<z.ZodObject<{
        reps: z.ZodNumber;
        weightKg: z.ZodNullable<z.ZodNumber>;
    }, z.core.$strip>>;
}, z.core.$strip>;
export type PreviousExercise = z.infer<typeof PreviousExerciseSchema>;
export declare const WorkoutLogSchema: z.ZodObject<{
    id: z.ZodUUID;
    linkId: z.ZodNullable<z.ZodUUID>;
    clientId: z.ZodUUID;
    calendarEntryId: z.ZodNullable<z.ZodUUID>;
    date: z.ZodString;
    workoutKey: z.ZodUUID;
    planVersion: z.ZodNumber;
    blockTitle: z.ZodNullable<z.ZodString>;
    workout: z.ZodObject<{
        key: z.ZodUUID;
        title: z.ZodString;
        exercises: z.ZodArray<z.ZodObject<{
            key: z.ZodUUID;
            name: z.ZodString;
            sets: z.ZodNumber;
            repsMin: z.ZodNumber;
            repsMax: z.ZodNumber;
            weightKg: z.ZodNullable<z.ZodNumber>;
            restSec: z.ZodNullable<z.ZodNumber>;
            note: z.ZodNullable<z.ZodString>;
        }, z.core.$strip>>;
    }, z.core.$strip>;
    status: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
        in_progress: "in_progress";
        completed: "completed";
    }>, z.ZodLiteral<"unknown">]>>;
    sets: z.ZodArray<z.ZodObject<{
        id: z.ZodUUID;
        loggedAt: z.ZodISODateTime;
        exerciseKey: z.ZodUUID;
        setIndex: z.ZodNumber;
        reps: z.ZodNumber;
        weightKg: z.ZodNullable<z.ZodNumber>;
    }, z.core.$strip>>;
    report: z.ZodNullable<z.ZodObject<{
        wellbeing: z.ZodNullable<z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
            great: "great";
            good: "good";
            ok: "ok";
            tired: "tired";
            unwell: "unwell";
        }>, z.ZodLiteral<"unknown">]>>>;
        rpe: z.ZodNullable<z.ZodNumber>;
        comment: z.ZodNullable<z.ZodString>;
    }, z.core.$strip>>;
    summary: z.ZodObject<{
        totalSets: z.ZodNumber;
        plannedSets: z.ZodNumber;
        volumeKg: z.ZodNumber;
    }, z.core.$strip>;
    startedAt: z.ZodISODateTime;
    completedAt: z.ZodNullable<z.ZodISODateTime>;
    planChangedSince: z.ZodBoolean;
    records: z.ZodArray<z.ZodObject<{
        exerciseKey: z.ZodUUID;
        oneRepMaxKg: z.ZodNumber;
    }, z.core.$strip>>;
    previous: z.ZodDefault<z.ZodArray<z.ZodObject<{
        exerciseKey: z.ZodUUID;
        date: z.ZodString;
        sets: z.ZodArray<z.ZodObject<{
            reps: z.ZodNumber;
            weightKg: z.ZodNullable<z.ZodNumber>;
        }, z.core.$strip>>;
    }, z.core.$strip>>>;
}, z.core.$strip>;
export type WorkoutLog = z.infer<typeof WorkoutLogSchema>;
export declare const WorkoutLogRefSchema: z.ZodObject<{
    id: z.ZodUUID;
    status: z.ZodCatch<z.ZodUnion<readonly [z.ZodEnum<{
        in_progress: "in_progress";
        completed: "completed";
    }>, z.ZodLiteral<"unknown">]>>;
}, z.core.$strip>;
export type WorkoutLogRef = z.infer<typeof WorkoutLogRefSchema>;
export declare const WorkoutHistoryRangeQuerySchema: z.ZodObject<{
    from: z.ZodString;
    to: z.ZodString;
}, z.core.$strip>;
export type WorkoutHistoryRangeQuery = z.infer<typeof WorkoutHistoryRangeQuerySchema>;
export declare const WorkoutHistoryItemSchema: z.ZodObject<{
    id: z.ZodUUID;
    date: z.ZodString;
    title: z.ZodString;
    sets: z.ZodNumber;
    volumeKg: z.ZodNumber;
    rpe: z.ZodNullable<z.ZodNumber>;
    completedAt: z.ZodNullable<z.ZodISODateTime>;
}, z.core.$strip>;
export type WorkoutHistoryItem = z.infer<typeof WorkoutHistoryItemSchema>;
export declare const WorkoutHistoryResponseSchema: z.ZodObject<{
    items: z.ZodArray<z.ZodObject<{
        id: z.ZodUUID;
        date: z.ZodString;
        title: z.ZodString;
        sets: z.ZodNumber;
        volumeKg: z.ZodNumber;
        rpe: z.ZodNullable<z.ZodNumber>;
        completedAt: z.ZodNullable<z.ZodISODateTime>;
    }, z.core.$strip>>;
}, z.core.$strip>;
export type WorkoutHistoryResponse = z.infer<typeof WorkoutHistoryResponseSchema>;
