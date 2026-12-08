import { z } from 'zod';
import {
  IanaTimezoneSchema,
  IsoDateTimeSchema,
  LocalDateSchema,
  PageQuerySchema,
  UuidSchema,
  cursorPage,
  tolerantEnum,
} from './common';
import { TrainingTimeSchema } from './survey';
import { CoachSpecializationViewSchema, DisplayNameSchema } from './user';

export const LINK_STATUSES = ['active', 'paused', 'ended'] as const;
export const LinkStatusSchema = tolerantEnum(LINK_STATUSES);
export type LinkStatus = z.infer<typeof LinkStatusSchema>;

export const ENDED_BY = ['coach', 'client', 'admin'] as const;
export const EndedBySchema = tolerantEnum(ENDED_BY);
export type EndedBy = z.infer<typeof EndedBySchema>;

// coachId / clientId are null only on an ended link whose user deleted their account.
export const CoachClientSchema = z.object({
  id: UuidSchema,
  coachId: UuidSchema.nullable(),
  clientId: UuidSchema.nullable(),
  status: LinkStatusSchema,
  createdAt: IsoDateTimeSchema,
  endedAt: IsoDateTimeSchema.nullable(),
  endedBy: EndedBySchema.nullable(),
});
export type CoachClient = z.infer<typeof CoachClientSchema>;

// Training status of a client as the coach sees it, computed by the server in the client's time zone.
export const CLIENT_STATUSES = ['active', 'missed', 'waiting_plan', 'paused'] as const;
export const ClientStatusSchema = tolerantEnum(CLIENT_STATUSES);
export type ClientStatus = z.infer<typeof ClientStatusSchema>;

// Coach-written note about a client (e.g. an injury) that the plan must respect. Coach-only.
export const CLIENT_FLAG_MAX_LENGTH = 80;
export const ClientFlagSchema = z.string().trim().min(1).max(CLIENT_FLAG_MAX_LENGTH);
export type ClientFlag = z.infer<typeof ClientFlagSchema>;

export const SetClientFlagRequestSchema = z.object({ text: ClientFlagSchema.nullable() });
export type SetClientFlagRequest = z.infer<typeof SetClientFlagRequestSchema>;

export const ClientFlagResponseSchema = z.object({ flag: ClientFlagSchema.nullable() });
export type ClientFlagResponse = z.infer<typeof ClientFlagResponseSchema>;

// The link id is what pause/resume/end address; clientId is what the coach views.
export const CoachClientSummarySchema = z.object({
  id: UuidSchema,
  clientId: UuidSchema,
  displayName: DisplayNameSchema,
  status: LinkStatusSchema,
  // Null while the client withholds health_data: training status is health data.
  clientStatus: ClientStatusSchema.nullable(),
  flag: ClientFlagSchema.nullable(),
  createdAt: IsoDateTimeSchema,
});
export type CoachClientSummary = z.infer<typeof CoachClientSummarySchema>;

// Filters are applied on the server; the keyset cursor stays valid for the same filters.
export const CLIENT_LIST_STATUSES = ['active', 'paused'] as const;
export const CLIENT_SEARCH_MAX_LENGTH = 80;
export const CoachClientsQuerySchema = PageQuerySchema.extend({
  status: z.enum(CLIENT_LIST_STATUSES).optional(),
  q: z.string().trim().min(1).max(CLIENT_SEARCH_MAX_LENGTH).optional(),
});
export type CoachClientsQuery = z.infer<typeof CoachClientsQuerySchema>;

export const CoachClientPageSchema = cursorPage(CoachClientSummarySchema);
export type CoachClientPage = z.infer<typeof CoachClientPageSchema>;

// Coach-side detail of one client: the link that grants the view, plus the profile fields a coach may see in stage 1.
export const CoachClientDetailSchema = z.object({
  link: CoachClientSchema,
  client: z.object({
    id: UuidSchema,
    displayName: DisplayNameSchema,
    timezone: IanaTimezoneSchema,
    // The client's usual training time in their own zone (survey, health data): absent unless health data is visible
    // to the coach and the client has set one, so the response does not tell whether a hidden time exists.
    trainingTime: TrainingTimeSchema.optional(),
  }),
  flag: ClientFlagSchema.nullable(),
});
export type CoachClientDetail = z.infer<typeof CoachClientDetailSchema>;

// Null coachId and coachDisplayName: the coach deleted their account; the ended link stays visible to the client.
// coachSpecializations is empty in that case.
export const ClientLinkSummarySchema = z.object({
  id: UuidSchema,
  coachId: UuidSchema.nullable(),
  coachDisplayName: DisplayNameSchema.nullable(),
  coachSpecializations: z.array(CoachSpecializationViewSchema),
  status: LinkStatusSchema,
  createdAt: IsoDateTimeSchema,
});
export type ClientLinkSummary = z.infer<typeof ClientLinkSummarySchema>;

export const ClientLinksPageSchema = cursorPage(ClientLinkSummarySchema);
export type ClientLinksPage = z.infer<typeof ClientLinksPageSchema>;

// "Today — who needs a reaction": clients with a miss, without a plan ahead, or with a flag; since is the date of the miss.
export const TodayQueueItemSchema = z.object({
  clientId: UuidSchema,
  displayName: DisplayNameSchema,
  clientStatus: ClientStatusSchema,
  since: LocalDateSchema.nullable(),
  flag: ClientFlagSchema.nullable(),
  // The missed entry that may still be moved (a day of the client's current week); null otherwise.
  missedEntryId: UuidSchema.nullable(),
  // The client's zone: "tomorrow" for a move is the client's tomorrow.
  timezone: IanaTimezoneSchema,
});
export type TodayQueueItem = z.infer<typeof TodayQueueItemSchema>;

export const TodayQueueResponseSchema = z.object({
  items: z.array(TodayQueueItemSchema),
});
export type TodayQueueResponse = z.infer<typeof TodayQueueResponseSchema>;
