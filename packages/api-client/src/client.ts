import { z } from 'zod';
import {
  AccountExportSchema,
  ScheduleWorkoutsRequestSchema,
  UpdatePreferencesRequestSchema,
  WorkoutStreakResponseSchema,
  ClientSurveySchema,
  PutSurveyRequestSchema,
  BarcodeSchema,
  ClientFlagResponseSchema,
  CoachClientsQuerySchema,
  CoachProfileSchema,
  SetClientFlagRequestSchema,
  BodyEntriesPageSchema,
  BodyEntrySchema,
  BodyEntryValuesSchema,
  CalendarEntriesResponseSchema,
  CalendarEntrySchema,
  CalendarRangeQuerySchema,
  ClientNutritionResponseSchema,
  ClientPlansResponseSchema,
  ClientProgressResponseSchema,
  CoachNutritionResponseSchema,
  CreateFoodEntryRequestSchema,
  CreateUserFoodRequestSchema,
  FoodEntrySchema,
  FoodItemSchema,
  FoodSearchQuerySchema,
  FoodSearchResponseSchema,
  ClientLinksPageSchema,
  CoachCalendarResponseSchema,
  CoachClientDetailSchema,
  CoachClientPageSchema,
  CoachClientSchema,
  CompleteWorkoutLogRequestSchema,
  ConsentSchema,
  CreateCalendarEntryRequestSchema,
  CreateInviteResponseSchema,
  CreateProfileRequestSchema,
  GrantConsentRequestSchema,
  LocalDateSchema,
  LocalTokenRequestSchema,
  EmailCodeRequestSchema,
  EmailSessionRequestSchema,
  SessionTokenRequestSchema,
  SessionTokensSchema,
  LocalTokenResponseSchema,
  MoveCalendarEntryRequestSchema,
  NutritionDaySchema,
  PutOwnNutritionTargetRequestSchema,
  NutritionDayValuesSchema,
  NutritionTargetSchema,
  PageQuerySchema,
  PlanSchema,
  PlanVersionSummarySchema,
  PlanVersionsPageSchema,
  PutNutritionTargetRequestSchema,
  PutPlanRequestSchema,
  PutSetLogRequestSchema,
  DeleteSetLogQuerySchema,
  RedeemInviteRequestSchema,
  SetLogSchema,
  StartWorkoutLogRequestSchema,
  TodayQueueResponseSchema,
  UserFoodsResponseSchema,
  UpdateProfileRequestSchema,
  UserSchema,
  StrengthSeriesResponseSchema,
  UuidSchema,
  WorkoutHistoryRangeQuerySchema,
  WorkoutHistoryResponseSchema,
  WorkoutLogSchema,
} from '@noexcuse/contracts';
import {
  API_PATHS,
  bodyEntryPath,
  clientCalendarEntryPath,
  coachClientFlagPath,
  clientFoodEntryPath,
  clientFoodPath,
  foodBarcodePath,
  coachBodyPath,
  coachNutritionPath,
  coachNutritionTargetPath,
  nutritionDayPath,
  coachCalendarEntryPath,
  coachCalendarPath,
  coachClientPath,
  coachPlanPath,
  coachPlanVersionPath,
  coachPlanVersionsPath,
  coachWorkoutLogPath,
  coachWorkoutLogsPath,
  coachStrengthPath,
  invitePath,
  linkActionPath,
  type LinkAction,
  workoutLogCompletePath,
  workoutLogPath,
  workoutLogSetPath,
} from './paths';
import { createTransport, type FetchLike } from './transport';
import { parseRequest, parseResponse } from './validation';

export interface MutationOptions {
  // Client-generated UUID; reuse it when retrying the same mutation (server keeps it 24h).
  readonly idempotencyKey?: string;
}

export interface ApiClientOptions {
  readonly baseUrl: string;
  // Returns null when signed out; the request is then sent without credentials and the server answers 401.
  readonly getAccessToken: () => Promise<string | null>;
  // Refreshes the session before the single retry of a 401, given the token that was rejected. The caller decides
  // whether that token is still current. Its own failures propagate to the caller.
  readonly onRefresh: (rejectedToken: string | null) => Promise<void>;
  readonly fetch: FetchLike;
  // Per attempt; a stalled request fails with NETWORK_ERROR after this long.
  readonly requestTimeoutMs?: number;
}

const ANONYMOUS = false;
const AUTHENTICATED = true;

export const createApiClient = (options: ApiClientOptions) => {
  const { send } = createTransport(options);

  const idempotencyKeyOf = (opts?: MutationOptions): string | undefined =>
    opts?.idempotencyKey === undefined ? undefined : parseRequest(UuidSchema, opts.idempotencyKey);
  const idOf = (id: string): string => parseRequest(UuidSchema, id);
  const versionOf = (version: number): number => parseRequest(PlanVersionSummarySchema.shape.version, version);
  const dateOf = (date: string): string => parseRequest(LocalDateSchema, date);

  const pageParams = (query: z.input<typeof PageQuerySchema>): URLSearchParams => {
    const page = parseRequest(PageQuerySchema, query);
    const params = new URLSearchParams({ limit: String(page.limit) });
    if (page.cursor !== undefined) params.set('cursor', page.cursor);
    return params;
  };

  const clientsParams = (query: z.input<typeof CoachClientsQuerySchema>): URLSearchParams => {
    const parsed = parseRequest(CoachClientsQuerySchema, query);
    const params = pageParams(parsed);
    if (parsed.status !== undefined) params.set('status', parsed.status);
    if (parsed.q !== undefined) params.set('q', parsed.q);
    return params;
  };

  const rangeParams = (range: z.input<typeof CalendarRangeQuerySchema>): URLSearchParams => {
    const parsed = parseRequest(CalendarRangeQuerySchema, range);
    return new URLSearchParams({ from: parsed.from, to: parsed.to });
  };

  const historyRangeParams = (range: z.input<typeof WorkoutHistoryRangeQuerySchema>): URLSearchParams => {
    const parsed = parseRequest(WorkoutHistoryRangeQuerySchema, range);
    return new URLSearchParams({ from: parsed.from, to: parsed.to });
  };

  const linkAction = async (linkId: string, action: LinkAction, opts?: MutationOptions) =>
    parseResponse(
      CoachClientSchema,
      await send({
        method: 'POST',
        path: linkActionPath(idOf(linkId), action),
        auth: AUTHENTICATED,
        idempotencyKey: idempotencyKeyOf(opts),
      }),
    );

  return {
    localAuth: {
      token: async (body: z.input<typeof LocalTokenRequestSchema>, opts?: MutationOptions) =>
        parseResponse(
          LocalTokenResponseSchema,
          await send({
            method: 'POST',
            path: API_PATHS.localAuthToken,
            auth: ANONYMOUS,
            body: parseRequest(LocalTokenRequestSchema, body),
            idempotencyKey: idempotencyKeyOf(opts),
          }),
        ),
    },

    // Sign-in by email code and the session it opens (ADR 0017). All anonymous: a refusal here is never retried with a refresh.
    auth: {
      sendEmailCode: async (body: z.input<typeof EmailCodeRequestSchema>): Promise<void> => {
        await send({ method: 'POST', path: API_PATHS.emailCode, auth: ANONYMOUS, body: parseRequest(EmailCodeRequestSchema, body) });
      },
      openEmailSession: async (body: z.input<typeof EmailSessionRequestSchema>) =>
        parseResponse(
          SessionTokensSchema,
          await send({ method: 'POST', path: API_PATHS.emailSession, auth: ANONYMOUS, body: parseRequest(EmailSessionRequestSchema, body) }),
        ),
      refresh: async (refreshToken: string) =>
        parseResponse(
          SessionTokensSchema,
          await send({
            method: 'POST',
            path: API_PATHS.sessionRefresh,
            auth: ANONYMOUS,
            body: parseRequest(SessionTokenRequestSchema, { refreshToken }),
          }),
        ),
      signOut: async (refreshToken: string): Promise<void> => {
        await send({
          method: 'POST',
          path: API_PATHS.sessionSignOut,
          auth: ANONYMOUS,
          body: parseRequest(SessionTokenRequestSchema, { refreshToken }),
        });
      },
    },

    me: {
      get: async () =>
        parseResponse(UserSchema, await send({ method: 'GET', path: API_PATHS.me, auth: AUTHENTICATED })),
      create: async (body: z.input<typeof CreateProfileRequestSchema>, opts?: MutationOptions) =>
        parseResponse(
          UserSchema,
          await send({
            method: 'POST',
            path: API_PATHS.me,
            auth: AUTHENTICATED,
            body: parseRequest(CreateProfileRequestSchema, body),
            idempotencyKey: idempotencyKeyOf(opts),
          }),
        ),
      update: async (body: z.input<typeof UpdateProfileRequestSchema>) =>
        parseResponse(
          UserSchema,
          await send({
            method: 'PATCH',
            path: API_PATHS.me,
            auth: AUTHENTICATED,
            body: parseRequest(UpdateProfileRequestSchema, body),
          }),
        ),
      delete: async (): Promise<void> => {
        await send({ method: 'DELETE', path: API_PATHS.me, auth: AUTHENTICATED });
      },
      updateCoachProfile: async (body: z.input<typeof CoachProfileSchema>) =>
        parseResponse(
          CoachProfileSchema,
          await send({
            method: 'PUT',
            path: API_PATHS.meCoachProfile,
            auth: AUTHENTICATED,
            body: parseRequest(CoachProfileSchema, body),
          }),
        ),
      updatePreferences: async (body: z.input<typeof UpdatePreferencesRequestSchema>) =>
        parseResponse(
          UserSchema,
          await send({
            method: 'PATCH',
            path: API_PATHS.mePreferences,
            auth: AUTHENTICATED,
            body: parseRequest(UpdatePreferencesRequestSchema, body),
          }),
        ),
      export: async () =>
        parseResponse(
          AccountExportSchema,
          await send({ method: 'GET', path: API_PATHS.meExport, auth: AUTHENTICATED }),
        ),
      survey: {
        get: async () =>
          parseResponse(ClientSurveySchema, await send({ method: 'GET', path: API_PATHS.meSurvey, auth: AUTHENTICATED })),
        put: async (body: z.input<typeof PutSurveyRequestSchema>) =>
          parseResponse(
            ClientSurveySchema,
            await send({ method: 'PUT', path: API_PATHS.meSurvey, auth: AUTHENTICATED, body: parseRequest(PutSurveyRequestSchema, body) }),
          ),
      },
    },

    consents: {
      list: async () =>
        parseResponse(
          z.array(ConsentSchema),
          await send({ method: 'GET', path: API_PATHS.meConsents, auth: AUTHENTICATED }),
        ),
      grant: async (body: z.input<typeof GrantConsentRequestSchema>, opts?: MutationOptions) =>
        parseResponse(
          ConsentSchema,
          await send({
            method: 'POST',
            path: API_PATHS.meConsents,
            auth: AUTHENTICATED,
            body: parseRequest(GrantConsentRequestSchema, body),
            idempotencyKey: idempotencyKeyOf(opts),
          }),
        ),
    },

    invites: {
      create: async (opts?: MutationOptions) =>
        parseResponse(
          CreateInviteResponseSchema,
          await send({
            method: 'POST',
            path: API_PATHS.invites,
            auth: AUTHENTICATED,
            idempotencyKey: idempotencyKeyOf(opts),
          }),
        ),
      revoke: async (inviteId: string): Promise<void> => {
        await send({ method: 'DELETE', path: invitePath(idOf(inviteId)), auth: AUTHENTICATED });
      },
      redeem: async (body: z.input<typeof RedeemInviteRequestSchema>, opts?: MutationOptions) =>
        parseResponse(
          CoachClientSchema,
          await send({
            method: 'POST',
            path: API_PATHS.invitesRedeem,
            auth: AUTHENTICATED,
            body: parseRequest(RedeemInviteRequestSchema, body),
            idempotencyKey: idempotencyKeyOf(opts),
          }),
        ),
    },

    coach: {
      listClients: async (query: z.input<typeof CoachClientsQuerySchema> = {}) =>
        parseResponse(
          CoachClientPageSchema,
          await send({
            method: 'GET',
            path: API_PATHS.coachClients,
            auth: AUTHENTICATED,
            query: clientsParams(query),
          }),
        ),
      setFlag: async (clientId: string, text: string | null) =>
        parseResponse(
          ClientFlagResponseSchema,
          await send({
            method: 'PUT',
            path: coachClientFlagPath(idOf(clientId)),
            auth: AUTHENTICATED,
            body: parseRequest(SetClientFlagRequestSchema, { text }),
          }),
        ),
      getClient: async (clientId: string) =>
        parseResponse(
          CoachClientDetailSchema,
          await send({ method: 'GET', path: coachClientPath(idOf(clientId)), auth: AUTHENTICATED }),
        ),
      getPlan: async (clientId: string) =>
        parseResponse(
          PlanSchema,
          await send({ method: 'GET', path: coachPlanPath(idOf(clientId)), auth: AUTHENTICATED }),
        ),
      putPlan: async (clientId: string, body: z.input<typeof PutPlanRequestSchema>, opts?: MutationOptions) =>
        parseResponse(
          PlanSchema,
          await send({
            method: 'PUT',
            path: coachPlanPath(idOf(clientId)),
            auth: AUTHENTICATED,
            body: parseRequest(PutPlanRequestSchema, body),
            idempotencyKey: idempotencyKeyOf(opts),
          }),
        ),
      listPlanVersions: async (clientId: string, query: z.input<typeof PageQuerySchema> = {}) =>
        parseResponse(
          PlanVersionsPageSchema,
          await send({
            method: 'GET',
            path: coachPlanVersionsPath(idOf(clientId)),
            auth: AUTHENTICATED,
            query: pageParams(query),
          }),
        ),
      getPlanVersion: async (clientId: string, version: number) =>
        parseResponse(
          PlanSchema,
          await send({
            method: 'GET',
            path: coachPlanVersionPath(idOf(clientId), versionOf(version)),
            auth: AUTHENTICATED,
          }),
        ),
      getCalendar: async (clientId: string, range: z.input<typeof CalendarRangeQuerySchema>) =>
        parseResponse(
          CoachCalendarResponseSchema,
          await send({
            method: 'GET',
            path: coachCalendarPath(idOf(clientId)),
            auth: AUTHENTICATED,
            query: rangeParams(range),
          }),
        ),
      createCalendarEntry: async (
        clientId: string,
        body: z.input<typeof CreateCalendarEntryRequestSchema>,
        opts?: MutationOptions,
      ) =>
        parseResponse(
          CalendarEntrySchema,
          await send({
            method: 'POST',
            path: coachCalendarPath(idOf(clientId)),
            auth: AUTHENTICATED,
            body: parseRequest(CreateCalendarEntryRequestSchema, body),
            idempotencyKey: idempotencyKeyOf(opts),
          }),
        ),
      moveCalendarEntry: async (clientId: string, entryId: string, body: z.input<typeof MoveCalendarEntryRequestSchema>) =>
        parseResponse(
          CalendarEntrySchema,
          await send({
            method: 'PATCH',
            path: coachCalendarEntryPath(idOf(clientId), idOf(entryId)),
            auth: AUTHENTICATED,
            body: parseRequest(MoveCalendarEntryRequestSchema, body),
          }),
        ),
      deleteCalendarEntry: async (clientId: string, entryId: string): Promise<void> => {
        await send({
          method: 'DELETE',
          path: coachCalendarEntryPath(idOf(clientId), idOf(entryId)),
          auth: AUTHENTICATED,
        });
      },
      getWorkoutLog: async (clientId: string, logId: string) =>
        parseResponse(
          WorkoutLogSchema,
          await send({ method: 'GET', path: coachWorkoutLogPath(idOf(clientId), idOf(logId)), auth: AUTHENTICATED }),
        ),
      // The client's completed workouts and strength from the current link only, as the client's own lists show them.
      listWorkoutHistory: async (clientId: string, range: z.input<typeof WorkoutHistoryRangeQuerySchema>) =>
        parseResponse(
          WorkoutHistoryResponseSchema,
          await send({ method: 'GET', path: coachWorkoutLogsPath(idOf(clientId)), auth: AUTHENTICATED, query: historyRangeParams(range) }),
        ),
      getStrengthSeries: async (clientId: string, range: z.input<typeof WorkoutHistoryRangeQuerySchema>) =>
        parseResponse(
          StrengthSeriesResponseSchema,
          await send({ method: 'GET', path: coachStrengthPath(idOf(clientId)), auth: AUTHENTICATED, query: historyRangeParams(range) }),
        ),
      getNutrition: async (clientId: string, range: z.input<typeof CalendarRangeQuerySchema>) =>
        parseResponse(
          CoachNutritionResponseSchema,
          await send({ method: 'GET', path: coachNutritionPath(idOf(clientId)), auth: AUTHENTICATED, query: rangeParams(range) }),
        ),
      putNutritionTarget: async (clientId: string, body: z.input<typeof PutNutritionTargetRequestSchema>, opts?: MutationOptions) =>
        parseResponse(
          NutritionTargetSchema,
          await send({
            method: 'PUT',
            path: coachNutritionTargetPath(idOf(clientId)),
            auth: AUTHENTICATED,
            body: parseRequest(PutNutritionTargetRequestSchema, body),
            idempotencyKey: idempotencyKeyOf(opts),
          }),
        ),
      listBodyEntries: async (clientId: string, query: z.input<typeof PageQuerySchema> = {}) =>
        parseResponse(
          BodyEntriesPageSchema,
          await send({ method: 'GET', path: coachBodyPath(idOf(clientId)), auth: AUTHENTICATED, query: pageParams(query) }),
        ),
      getToday: async () =>
        parseResponse(TodayQueueResponseSchema, await send({ method: 'GET', path: API_PATHS.coachToday, auth: AUTHENTICATED })),
    },

    client: {
      getCalendar: async (range: z.input<typeof CalendarRangeQuerySchema>) =>
        parseResponse(
          CalendarEntriesResponseSchema,
          await send({
            method: 'GET',
            path: API_PATHS.clientCalendar,
            auth: AUTHENTICATED,
            query: rangeParams(range),
          }),
        ),
      // Fills the client's own days from a template or a workout they built; returns the new entries.
      scheduleWorkouts: async (body: z.input<typeof ScheduleWorkoutsRequestSchema>, opts?: MutationOptions) =>
        parseResponse(
          CalendarEntriesResponseSchema,
          await send({
            method: 'POST',
            path: API_PATHS.clientSchedule,
            auth: AUTHENTICATED,
            body: parseRequest(ScheduleWorkoutsRequestSchema, body),
            idempotencyKey: idempotencyKeyOf(opts),
          }),
        ),
      // An own entry or a coach's one of the client's link (a missed day of this week moves forward only).
      moveEntry: async (entryId: string, body: z.input<typeof MoveCalendarEntryRequestSchema>) =>
        parseResponse(
          CalendarEntrySchema,
          await send({
            method: 'PATCH',
            path: clientCalendarEntryPath(idOf(entryId)),
            auth: AUTHENTICATED,
            body: parseRequest(MoveCalendarEntryRequestSchema, body),
          }),
        ),
      deleteOwnEntry: async (entryId: string): Promise<void> => {
        await send({ method: 'DELETE', path: clientCalendarEntryPath(idOf(entryId)), auth: AUTHENTICATED });
      },
      getStreak: async () =>
        parseResponse(WorkoutStreakResponseSchema, await send({ method: 'GET', path: API_PATHS.clientStreak, auth: AUTHENTICATED })),
      listPlans: async () =>
        parseResponse(
          ClientPlansResponseSchema,
          await send({ method: 'GET', path: API_PATHS.clientPlans, auth: AUTHENTICATED }),
        ),
      startWorkoutLog: async (body: z.input<typeof StartWorkoutLogRequestSchema>, opts?: MutationOptions) =>
        parseResponse(
          WorkoutLogSchema,
          await send({
            method: 'POST',
            path: API_PATHS.clientWorkoutLogs,
            auth: AUTHENTICATED,
            body: parseRequest(StartWorkoutLogRequestSchema, body),
            idempotencyKey: idempotencyKeyOf(opts),
          }),
        ),
      getWorkoutLog: async (logId: string) =>
        parseResponse(WorkoutLogSchema, await send({ method: 'GET', path: workoutLogPath(idOf(logId)), auth: AUTHENTICATED })),
      listWorkoutHistory: async (range: z.input<typeof WorkoutHistoryRangeQuerySchema>) =>
        parseResponse(
          WorkoutHistoryResponseSchema,
          await send({
            method: 'GET',
            path: API_PATHS.clientWorkoutLogs,
            auth: AUTHENTICATED,
            query: historyRangeParams(range),
          }),
        ),
      getStrengthSeries: async (range: z.input<typeof WorkoutHistoryRangeQuerySchema>) =>
        parseResponse(
          StrengthSeriesResponseSchema,
          await send({ method: 'GET', path: API_PATHS.clientStrength, auth: AUTHENTICATED, query: historyRangeParams(range) }),
        ),
      // PUT by the client-generated set id: a retry with the same id replaces, never duplicates.
      putSet: async (logId: string, setId: string, body: z.input<typeof PutSetLogRequestSchema>) =>
        parseResponse(
          SetLogSchema,
          await send({
            method: 'PUT',
            path: workoutLogSetPath(idOf(logId), idOf(setId)),
            auth: AUTHENTICATED,
            body: parseRequest(PutSetLogRequestSchema, body),
          }),
        ),
      deleteSet: async (logId: string, setId: string, query: z.input<typeof DeleteSetLogQuerySchema> = {}): Promise<void> => {
        const { deletedAt } = parseRequest(DeleteSetLogQuerySchema, query);
        await send({
          method: 'DELETE',
          path: workoutLogSetPath(idOf(logId), idOf(setId)),
          auth: AUTHENTICATED,
          query: new URLSearchParams(deletedAt === undefined ? {} : { deletedAt }),
        });
      },
      getNutrition: async (range: z.input<typeof CalendarRangeQuerySchema>) =>
        parseResponse(
          ClientNutritionResponseSchema,
          await send({ method: 'GET', path: API_PATHS.clientNutrition, auth: AUTHENTICATED, query: rangeParams(range) }),
        ),
      // The client's own macros, or null to go back to the automatic norm; PUT replaces, so a retry is safe.
      putOwnNutritionTarget: async (body: z.input<typeof PutOwnNutritionTargetRequestSchema>) =>
        parseResponse(
          PutOwnNutritionTargetRequestSchema,
          await send({ method: 'PUT', path: API_PATHS.clientNutritionTarget, auth: AUTHENTICATED, body: parseRequest(PutOwnNutritionTargetRequestSchema, body) }),
        ),
      // PUT by date: the date is the record's identity, so a retry replaces, never duplicates.
      putNutritionDay: async (date: string, body: z.input<typeof NutritionDayValuesSchema>) =>
        parseResponse(
          NutritionDaySchema,
          await send({ method: 'PUT', path: nutritionDayPath(dateOf(date)), auth: AUTHENTICATED, body: parseRequest(NutritionDayValuesSchema, body) }),
        ),
      deleteNutritionDay: async (date: string): Promise<void> => {
        await send({ method: 'DELETE', path: nutritionDayPath(dateOf(date)), auth: AUTHENTICATED });
      },
      listBodyEntries: async (query: z.input<typeof PageQuerySchema> = {}) =>
        parseResponse(
          BodyEntriesPageSchema,
          await send({ method: 'GET', path: API_PATHS.clientBody, auth: AUTHENTICATED, query: pageParams(query) }),
        ),
      putBodyEntry: async (date: string, body: z.input<typeof BodyEntryValuesSchema>) =>
        parseResponse(
          BodyEntrySchema,
          await send({ method: 'PUT', path: bodyEntryPath(dateOf(date)), auth: AUTHENTICATED, body: parseRequest(BodyEntryValuesSchema, body) }),
        ),
      deleteBodyEntry: async (date: string): Promise<void> => {
        await send({ method: 'DELETE', path: bodyEntryPath(dateOf(date)), auth: AUTHENTICATED });
      },
      getProgress: async () =>
        parseResponse(ClientProgressResponseSchema, await send({ method: 'GET', path: API_PATHS.clientProgress, auth: AUTHENTICATED })),
      completeWorkoutLog: async (logId: string, body: z.input<typeof CompleteWorkoutLogRequestSchema>, opts?: MutationOptions) =>
        parseResponse(
          WorkoutLogSchema,
          await send({
            method: 'POST',
            path: workoutLogCompletePath(idOf(logId)),
            auth: AUTHENTICATED,
            body: parseRequest(CompleteWorkoutLogRequestSchema, body),
            idempotencyKey: idempotencyKeyOf(opts),
          }),
        ),
    },

    foods: {
      search: async (query: z.input<typeof FoodSearchQuerySchema>) => {
        const parsed = parseRequest(FoodSearchQuerySchema, query);
        return parseResponse(
          FoodSearchResponseSchema,
          await send({
            method: 'GET',
            path: API_PATHS.foodSearch,
            auth: AUTHENTICATED,
            query: new URLSearchParams({ q: parsed.q, limit: String(parsed.limit) }),
          }),
        );
      },
      byBarcode: async (code: string) =>
        parseResponse(
          FoodItemSchema,
          await send({ method: 'GET', path: foodBarcodePath(parseRequest(BarcodeSchema, code)), auth: AUTHENTICATED }),
        ),
      listOwn: async () =>
        parseResponse(UserFoodsResponseSchema, await send({ method: 'GET', path: API_PATHS.clientFoods, auth: AUTHENTICATED })),
      createOwn: async (body: z.input<typeof CreateUserFoodRequestSchema>, opts?: MutationOptions) =>
        parseResponse(
          FoodItemSchema,
          await send({
            method: 'POST',
            path: API_PATHS.clientFoods,
            auth: AUTHENTICATED,
            body: parseRequest(CreateUserFoodRequestSchema, body),
            idempotencyKey: idempotencyKeyOf(opts),
          }),
        ),
      archiveOwn: async (id: string): Promise<void> => {
        await send({ method: 'DELETE', path: clientFoodPath(idOf(id)), auth: AUTHENTICATED });
      },
      createEntry: async (body: z.input<typeof CreateFoodEntryRequestSchema>, opts?: MutationOptions) =>
        parseResponse(
          FoodEntrySchema,
          await send({
            method: 'POST',
            path: API_PATHS.clientFoodEntries,
            auth: AUTHENTICATED,
            body: parseRequest(CreateFoodEntryRequestSchema, body),
            idempotencyKey: idempotencyKeyOf(opts),
          }),
        ),
      deleteEntry: async (id: string): Promise<void> => {
        await send({ method: 'DELETE', path: clientFoodEntryPath(idOf(id)), auth: AUTHENTICATED });
      },
    },

    links: {
      listOwn: async (query: z.input<typeof PageQuerySchema> = {}) =>
        parseResponse(
          ClientLinksPageSchema,
          await send({
            method: 'GET',
            path: API_PATHS.clientLinks,
            auth: AUTHENTICATED,
            query: pageParams(query),
          }),
        ),
      pause: async (linkId: string, opts?: MutationOptions) => linkAction(linkId, 'pause', opts),
      resume: async (linkId: string, opts?: MutationOptions) => linkAction(linkId, 'resume', opts),
      end: async (linkId: string, opts?: MutationOptions) => linkAction(linkId, 'end', opts),
    },
  };
};

export type ApiClient = ReturnType<typeof createApiClient>;
