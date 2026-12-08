export const API_PATHS = {
  localAuthToken: '/v1/auth/local/token',
  emailCode: '/v1/auth/email/code',
  emailSession: '/v1/auth/email/session',
  sessionRefresh: '/v1/auth/session/refresh',
  sessionSignOut: '/v1/auth/session/sign-out',
  me: '/v1/me',
  meConsents: '/v1/me/consents',
  meExport: '/v1/me/export',
  meSurvey: '/v1/me/survey',
  meCoachProfile: '/v1/me/coach-profile',
  mePreferences: '/v1/me/preferences',
  invites: '/v1/invites',
  invitesRedeem: '/v1/invites/redeem',
  coachClients: '/v1/coach/clients',
  clientLinks: '/v1/client/links',
  clientCalendar: '/v1/client/calendar',
  clientSchedule: '/v1/client/calendar/schedule',
  clientPlans: '/v1/client/plans',
  clientWorkoutLogs: '/v1/client/workout-logs',
  clientNutrition: '/v1/client/nutrition',
  clientNutritionTarget: '/v1/client/nutrition/target',
  clientBody: '/v1/client/body',
  clientProgress: '/v1/client/progress',
  clientStrength: '/v1/client/progress/strength',
  clientStreak: '/v1/client/progress/streak',
  coachToday: '/v1/coach/today',
  foodSearch: '/v1/foods/search',
  clientFoods: '/v1/client/foods',
  clientFoodEntries: '/v1/client/food-entries',
  links: '/v1/links',
} as const;

export type LinkAction = 'pause' | 'resume' | 'end';

// Ids are validated as UUIDs by the caller before they reach a path.
export const coachClientPath = (clientId: string): string => `${API_PATHS.coachClients}/${clientId}`;

export const coachClientFlagPath = (clientId: string): string => `${coachClientPath(clientId)}/flag`;

export const coachPlanPath = (clientId: string): string => `${coachClientPath(clientId)}/plan`;

export const coachPlanVersionsPath = (clientId: string): string => `${coachPlanPath(clientId)}/versions`;

export const coachPlanVersionPath = (clientId: string, version: number): string =>
  `${coachPlanVersionsPath(clientId)}/${version}`;

export const coachCalendarPath = (clientId: string): string => `${coachClientPath(clientId)}/calendar`;

export const coachCalendarEntryPath = (clientId: string, entryId: string): string =>
  `${coachCalendarPath(clientId)}/${entryId}`;

export const coachWorkoutLogsPath = (clientId: string): string => `${coachClientPath(clientId)}/workout-logs`;

export const coachWorkoutLogPath = (clientId: string, logId: string): string => `${coachWorkoutLogsPath(clientId)}/${logId}`;

export const coachStrengthPath = (clientId: string): string => `${coachClientPath(clientId)}/progress/strength`;

export const clientCalendarEntryPath = (entryId: string): string => `${API_PATHS.clientCalendar}/${entryId}`;

export const workoutLogPath = (logId: string): string => `${API_PATHS.clientWorkoutLogs}/${logId}`;

export const workoutLogSetPath = (logId: string, setId: string): string => `${workoutLogPath(logId)}/sets/${setId}`;

export const workoutLogCompletePath = (logId: string): string => `${workoutLogPath(logId)}/complete`;

export const coachNutritionPath = (clientId: string): string => `${coachClientPath(clientId)}/nutrition`;

export const coachNutritionTargetPath = (clientId: string): string => `${coachNutritionPath(clientId)}/target`;

export const coachBodyPath = (clientId: string): string => `${coachClientPath(clientId)}/body`;

export const nutritionDayPath = (date: string): string => `${API_PATHS.clientNutrition}/days/${date}`;

export const bodyEntryPath = (date: string): string => `${API_PATHS.clientBody}/${date}`;

export const foodBarcodePath = (code: string): string => `/v1/foods/barcode/${code}`;

export const clientFoodPath = (id: string): string => `${API_PATHS.clientFoods}/${id}`;

export const clientFoodEntryPath = (id: string): string => `${API_PATHS.clientFoodEntries}/${id}`;

export const invitePath = (inviteId: string): string => `${API_PATHS.invites}/${inviteId}`;

export const linkActionPath = (linkId: string, action: LinkAction): string =>
  `${API_PATHS.links}/${linkId}/${action}`;
