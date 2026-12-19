import { ApiError, type ApiErrorCode } from '@noexcuse/api-client';
import { OutboxFullError, WorkoutNotStoredError } from '../offline/outbox-store';
import type { MessageKey } from '../i18n';

// Exhaustive over every code the client can produce; the UI shows these keys, never server detail text.
const MESSAGE_KEY_BY_CODE: Record<ApiErrorCode, MessageKey> = {
  VALIDATION_FAILED: 'error.VALIDATION_FAILED',
  UNAUTHENTICATED: 'error.UNAUTHENTICATED',
  PROFILE_REQUIRED: 'error.PROFILE_REQUIRED',
  PROFILE_EXISTS: 'error.PROFILE_EXISTS',
  FORBIDDEN_ROLE: 'error.FORBIDDEN_ROLE',
  NOT_FOUND: 'error.NOT_FOUND',
  INVITE_INVALID: 'error.INVITE_INVALID',
  LINK_EXISTS: 'error.LINK_EXISTS',
  INVALID_TRANSITION: 'error.INVALID_TRANSITION',
  CONSENT_REQUIRED: 'error.CONSENT_REQUIRED',
  RATE_LIMITED: 'error.RATE_LIMITED',
  IDEMPOTENCY_CONFLICT: 'error.IDEMPOTENCY_CONFLICT',
  VERSION_CONFLICT: 'error.VERSION_CONFLICT',
  WORKOUT_SCHEDULED: 'error.WORKOUT_SCHEDULED',
  WORKOUT_NOT_IN_PLAN: 'error.WORKOUT_NOT_IN_PLAN',
  ENTRY_ID_CONFLICT: 'error.ENTRY_ID_CONFLICT',
  ENTRY_IN_PAST: 'error.ENTRY_IN_PAST',
  ENTRY_LOGGED: 'error.ENTRY_LOGGED',
  DAY_OCCUPIED: 'error.DAY_OCCUPIED',
  ENTRY_NOT_TODAY: 'error.ENTRY_NOT_TODAY',
  WORKOUT_ALREADY_LOGGED: 'error.WORKOUT_ALREADY_LOGGED',
  LOG_EMPTY: 'error.LOG_EMPTY',
  FACT_TOO_LATE: 'error.FACT_TOO_LATE',
  SIGN_IN_CODE_INVALID: 'error.SIGN_IN_CODE_INVALID',
  EMAIL_NOT_SENT: 'error.EMAIL_NOT_SENT',
  NOT_READY: 'error.NOT_READY',
  COACH_NOT_APPROVED: 'error.COACH_NOT_APPROVED',
  ACCOUNT_BLOCKED: 'error.ACCOUNT_BLOCKED',
  AGE_OUT_OF_RANGE: 'survey.ageOut',
  INTERNAL: 'error.INTERNAL',
  unknown: 'error.INTERNAL',
  NETWORK_ERROR: 'error.NETWORK_ERROR',
  INVALID_RESPONSE: 'error.INVALID_RESPONSE',
  INVALID_REQUEST: 'error.INVALID_REQUEST',
};

// Only transient failures get a retry button; a server answer is retried by the user acting again.
const RETRYABLE_CODES: ReadonlySet<ApiErrorCode> = new Set<ApiErrorCode>(['NETWORK_ERROR', 'INTERNAL', 'EMAIL_NOT_SENT', 'NOT_READY']);

export interface ErrorPresentation {
  readonly messageKey: MessageKey;
  readonly retryable: boolean;
}

export const presentError = (error: unknown): ErrorPresentation => {
  if (error instanceof OutboxFullError) return { messageKey: 'workout.outboxFull', retryable: false };
  if (error instanceof WorkoutNotStoredError) return { messageKey: 'workout.startNeedsNetwork', retryable: true };
  if (!(error instanceof ApiError)) return { messageKey: 'error.INTERNAL', retryable: false };
  return { messageKey: MESSAGE_KEY_BY_CODE[error.code], retryable: RETRYABLE_CODES.has(error.code) };
};

// The message of an error code the outbox stored with a refused fact.
export const presentFailure = (code: string): MessageKey =>
  code in MESSAGE_KEY_BY_CODE ? MESSAGE_KEY_BY_CODE[code as ApiErrorCode] : 'error.INTERNAL';

// No usable answer from the server: no network, a timeout, a failing server, or a proxy page instead of the API.
const TRANSIENT_CODES: ReadonlySet<ApiErrorCode> = new Set<ApiErrorCode>(['NETWORK_ERROR', 'INTERNAL', 'INVALID_RESPONSE']);

interface QueryOutcome {
  readonly data: unknown;
  readonly error: unknown;
}

// Loaded data survives a background refetch that got no answer: the screen, and the input on it, stays and
// StaleDataBanner says the data may be old.
export const isStaleOutcome = ({ data, error }: QueryOutcome): boolean =>
  data !== undefined && error instanceof ApiError && TRANSIENT_CODES.has(error.code);

// The error that replaces a query's content, or null. A refusal (404 after an unlink, for one) always replaces it.
export const blockingError = (outcome: QueryOutcome): unknown => (isStaleOutcome(outcome) ? null : outcome.error);

export const isNetworkError = (error: unknown): boolean =>
  error instanceof ApiError && error.code === 'NETWORK_ERROR';

export const isNotFoundError = (error: unknown): boolean => error instanceof ApiError && error.code === 'NOT_FOUND';

const ACCESS_REFUSED_STATUSES: ReadonlySet<number | null> = new Set([403, 404]);

// The server answered that the caller may not, or no longer, see this data.
export const isAccessRefused = (error: unknown): boolean =>
  error instanceof ApiError && ACCESS_REFUSED_STATUSES.has(error.status);

export const isVersionConflictError = (error: unknown): boolean =>
  error instanceof ApiError && error.code === 'VERSION_CONFLICT';
