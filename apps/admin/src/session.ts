import { SessionTokensSchema } from "@noexcuse/contracts";
import { API_URL } from "./env";

// Admin routes answer 404, never 401, to a stale token (ADR 0020), so the page renews the access token before it
// expires instead of after a refusal. The refresh token lives in this tab only and dies with it.
const REFRESH_KEY = "admin.refresh";
const RENEW_BEFORE_EXPIRY_MS = 30_000;
const MS_PER_SECOND = 1000;

type Session = { accessToken: string; refreshToken: string | null };

let current: Session | null = null;
let renewing: Promise<string | null> | null = null;
const listeners = new Set<() => void>();

const notify = (): void => listeners.forEach((listener) => listener());

export const onSessionChange = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const isSignedIn = (): boolean =>
  current !== null || sessionStorage.getItem(REFRESH_KEY) !== null;

export function startSession(accessToken: string, refreshToken: string | null): void {
  current = { accessToken, refreshToken };
  if (refreshToken === null) sessionStorage.removeItem(REFRESH_KEY);
  else sessionStorage.setItem(REFRESH_KEY, refreshToken);
  notify();
}

export function endSession(): void {
  const refreshToken = current?.refreshToken ?? sessionStorage.getItem(REFRESH_KEY);
  current = null;
  sessionStorage.removeItem(REFRESH_KEY);
  notify();
  if (refreshToken !== null) {
    void fetch(`${API_URL}/v1/auth/session/sign-out`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
    }).catch(() => undefined);
  }
}

function expiresAtMs(token: string): number {
  try {
    const payload = JSON.parse(
      atob((token.split(".")[1] ?? "").replace(/-/g, "+").replace(/_/g, "/")),
    ) as { exp?: unknown };
    return typeof payload.exp === "number" ? payload.exp * MS_PER_SECOND : 0;
  } catch {
    return 0;
  }
}

async function renew(refreshToken: string): Promise<string | null> {
  const response = await fetch(`${API_URL}/v1/auth/session/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refreshToken }),
  });
  if (!response.ok) {
    endSession();
    return null;
  }
  const tokens = SessionTokensSchema.parse(await response.json());
  startSession(tokens.accessToken, tokens.refreshToken);
  return tokens.accessToken;
}

// A valid access token, renewed when close to expiry; null once the session is over.
export async function accessToken(): Promise<string | null> {
  if (current !== null && expiresAtMs(current.accessToken) - Date.now() > RENEW_BEFORE_EXPIRY_MS)
    return current.accessToken;
  const refreshToken = current?.refreshToken ?? sessionStorage.getItem(REFRESH_KEY);
  if (refreshToken === null) {
    if (current !== null) endSession();
    return null;
  }
  renewing ??= renew(refreshToken).finally(() => {
    renewing = null;
  });
  return renewing;
}
