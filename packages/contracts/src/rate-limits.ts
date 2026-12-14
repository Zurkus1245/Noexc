const SECONDS_PER_MINUTE = 60;
const SECONDS_PER_HOUR = 60 * SECONDS_PER_MINUTE;

// Enforced by the API against Postgres so limits hold across stateless instances.
export const RATE_LIMITS = {
  createInvite: { limit: 10, windowSeconds: SECONDS_PER_HOUR },
  redeemAttempt: { limit: 5, windowSeconds: 10 * SECONDS_PER_MINUTE },
  // Local issuer only (AUTH_MODE=local): bounds token minting per client address.
  localTokenIssue: { limit: 120, windowSeconds: SECONDS_PER_MINUTE },
  // Sign-in by email code (ADR 0017): mail costs money and lands in someone's inbox, so both the address and the sender count.
  emailCodePerAddress: { limit: 5, windowSeconds: SECONDS_PER_HOUR },
  emailCodePerIp: { limit: 20, windowSeconds: SECONDS_PER_HOUR },
  // Each code also allows only a few attempts; this bounds guessing across many addresses from one sender.
  signInAttemptPerIp: { limit: 30, windowSeconds: 10 * SECONDS_PER_MINUTE },
  sessionRefresh: { limit: 60, windowSeconds: SECONDS_PER_MINUTE },
  // Admin sign-in (ADR 0020): a 6-digit authenticator code allows few guesses.
  adminSignInPerIp: { limit: 10, windowSeconds: 10 * SECONDS_PER_MINUTE },
} as const;
