const MS_PER_HOUR = 60 * 60 * 1000;
const SESSION_IDLE_HOURS = 90 * 24;
// An admin session (ADR 0020) ends after a working day without use.
const ADMIN_SESSION_IDLE_HOURS = 12;

// How long a session may stay unused before it ends. The refresh enforces it; the daily cleanup removes the rest.
export const idleLimitMs = (secondFactor: boolean): number =>
  (secondFactor ? ADMIN_SESSION_IDLE_HOURS : SESSION_IDLE_HOURS) * MS_PER_HOUR;
