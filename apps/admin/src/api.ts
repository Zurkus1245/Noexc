import { ApiError, createTransport, type HttpRequest } from "@noexcuse/api-client";
import {
  AdminCaseSchema,
  AdminOperatorsResponseSchema,
  AdminSessionsResponseSchema,
  BackupCodesResponseSchema,
  OperatorResetResponseSchema,
  AdminCasesResponseSchema,
  AdminCoachesResponseSchema,
  type CaseKind,
  type CaseStatus,
  type CreateCaseRequest,
  type UpdateCaseRequest,
  AdminLocalSessionResponseSchema,
  AdminMeSchema,
  AdminMetricsSchema,
  AdminUserDetailSchema,
  AdminUsersPageSchema,
  type AdminUsersQuery,
  type CoachApproval,
  type CoachDecision,
  SessionTokensSchema,
} from "@noexcuse/contracts";
import type { z } from "zod";
import { API_URL } from "./env";
import { accessToken, endSession, startSession } from "./session";

// A 401 never comes from admin routes; when one does (sign-in endpoints are anonymous), the session is over.
const transport = createTransport({
  baseUrl: API_URL,
  getAccessToken: accessToken,
  onRefresh: async () => {
    endSession();
    throw new ApiError({
      code: "UNAUTHENTICATED",
      status: 401,
      requestId: null,
      detail: "Session is over",
    });
  },
  fetch: (input, init) => fetch(input, init),
});

async function call<T extends z.ZodType>(schema: T, request: HttpRequest): Promise<z.output<T>> {
  try {
    return schema.parse(await transport.send(request));
  } catch (error) {
    // 404 on an admin route: the token is no longer an operator's (ADR 0020).
    if (
      error instanceof ApiError &&
      error.code === "NOT_FOUND" &&
      request.auth &&
      request.path === "/v1/admin/me"
    )
      endSession();
    throw error;
  }
}

export const sendEmailCode = (email: string) =>
  transport.send({ method: "POST", path: "/v1/auth/email/code", auth: false, body: { email } });

// The second factor: the authenticator code or a backup code (ADR 0023).
export type SecondFactor = { totp: string } | { backupCode: string };

export async function signIn(email: string, code: string, factor: SecondFactor): Promise<void> {
  const tokens = await call(SessionTokensSchema, {
    method: "POST",
    path: "/v1/admin/session",
    auth: false,
    body: { email, code, ...factor },
  });
  startSession(tokens.accessToken, tokens.refreshToken);
}

export async function signInLocal(email: string, factor: SecondFactor): Promise<void> {
  const body = await call(AdminLocalSessionResponseSchema, {
    method: "POST",
    path: "/v1/admin/session/local",
    auth: false,
    body: { email, ...factor },
  });
  startSession(body.accessToken, null);
}

export const fetchSessions = () =>
  call(AdminSessionsResponseSchema, { method: "GET", path: "/v1/admin/me/sessions", auth: true });

export const endAdminSession = (sessionId: string) =>
  transport.send({ method: "DELETE", path: `/v1/admin/me/sessions/${encodeURIComponent(sessionId)}`, auth: true });

export const regenerateBackupCodes = () =>
  call(BackupCodesResponseSchema, { method: "POST", path: "/v1/admin/me/backup-codes", auth: true });

export const fetchOperators = () =>
  call(AdminOperatorsResponseSchema, { method: "GET", path: "/v1/admin/operators", auth: true });

export const resetOperator = (operatorId: string) =>
  call(OperatorResetResponseSchema, {
    method: "POST",
    path: `/v1/admin/operators/${encodeURIComponent(operatorId)}/reset`,
    auth: true,
  });

export const fetchMe = () =>
  call(AdminMeSchema, { method: "GET", path: "/v1/admin/me", auth: true });

export const fetchMetrics = () =>
  call(AdminMetricsSchema, { method: "GET", path: "/v1/admin/metrics", auth: true });

export const fetchCoaches = (approval: Exclude<CoachApproval, "unknown">) =>
  call(AdminCoachesResponseSchema, {
    method: "GET",
    path: "/v1/admin/coaches",
    auth: true,
    query: new URLSearchParams({ approval }),
  });

export const decideCoach = (userId: string, decision: CoachDecision) =>
  transport.send({
    method: "POST",
    path: `/v1/admin/coaches/${encodeURIComponent(userId)}/decision`,
    auth: true,
    body: { decision },
  });

export const fetchUser = (userId: string) =>
  call(AdminUserDetailSchema, {
    method: "GET",
    path: `/v1/admin/users/${encodeURIComponent(userId)}`,
    auth: true,
  });

export const blockUser = (userId: string, reason: string) =>
  transport.send({
    method: "POST",
    path: `/v1/admin/users/${encodeURIComponent(userId)}/block`,
    auth: true,
    body: { reason },
  });

export const unblockUser = (userId: string) =>
  transport.send({
    method: "POST",
    path: `/v1/admin/users/${encodeURIComponent(userId)}/unblock`,
    auth: true,
  });

export function fetchCases(kind: CaseKind, status?: CaseStatus) {
  const query = new URLSearchParams({ kind, ...(status === undefined ? {} : { status }) });
  return call(AdminCasesResponseSchema, {
    method: "GET",
    path: "/v1/admin/cases",
    auth: true,
    query,
  });
}

export const createCase = (body: CreateCaseRequest) =>
  call(AdminCaseSchema, { method: "POST", path: "/v1/admin/cases", auth: true, body });

export const updateCase = (caseId: string, body: UpdateCaseRequest) =>
  call(AdminCaseSchema, {
    method: "PATCH",
    path: `/v1/admin/cases/${encodeURIComponent(caseId)}`,
    auth: true,
    body,
  });

export function fetchUsers(query: Partial<AdminUsersQuery>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query))
    if (value !== undefined) params.set(key, String(value));
  return call(AdminUsersPageSchema, {
    method: "GET",
    path: "/v1/admin/users",
    auth: true,
    query: params,
  });
}

const MESSAGES: Partial<Record<string, string>> = {
  SIGN_IN_CODE_INVALID:
    "Неверный код. Проверьте код из письма и код из приложения-аутентификатора.",
  RATE_LIMITED: "Слишком много попыток. Подождите несколько минут.",
  EMAIL_NOT_SENT: "Не удалось отправить письмо. Попробуйте позже.",
  NETWORK_ERROR: "Нет связи с сервером.",
  NOT_FOUND: "Не найдено: возможно, решение уже принято.",
  VALIDATION_FAILED: "Проверьте введённые данные.",
};

export const errorMessage = (error: unknown): string => {
  const code = error instanceof ApiError ? error.code : null;
  const text = (code !== null ? MESSAGES[code] : undefined) ?? "Что-то пошло не так.";
  return error instanceof ApiError && error.requestId !== null
    ? `${text} (запрос ${error.requestId})`
    : text;
};
