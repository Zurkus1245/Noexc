import { createPrivateKey } from 'node:crypto';
import { z } from 'zod';

const DEFAULT_API_PORT = 3000;
const DEFAULT_DATABASE_SCHEMA = 'public';
const SCHEMA_NAME_PATTERN = /^[a-z_][a-z0-9_]*$/;
const ASYMMETRIC_KEY_TYPE_RSA = 'rsa';
const HTTPS_PROTOCOL = 'https:';
const HTTP_PROTOCOL = 'http:';
// Loopback only: a plain-HTTP JWKS on a remote host would let anyone on the path forge tokens.
const LOOPBACK_HOSTS: ReadonlySet<string> = new Set(['localhost', '127.0.0.1', '[::1]']);
const LOCAL_AUTH_ENVIRONMENTS: ReadonlySet<string> = new Set(['development', 'test']);
// The sign-in code secret keys an HMAC: at least 256 bits of base64 or hex text.
const CODE_SECRET_MIN_LENGTH = 32;
// Keys the HMAC of short secrets kept in the database (invite codes, request bodies that carry them): same strength.
const DATA_HASH_SECRET_MIN_LENGTH = 32;
// Reverse proxies between the internet and the API; each one appends to X-Forwarded-For.
const TRUST_PROXY_HOPS_MAX = 10;
// AES-256 key that encrypts operators' authenticator secrets (ADR 0020).
const ADMIN_TOTP_KEY_BYTES = 32;
const AUTH_MODES = ['local', 'oidc', 'email'] as const;
type AuthMode = (typeof AUTH_MODES)[number];

// An empty value means unset: env files and test runners cannot always remove a variable.
const unsetIfEmpty = <T extends z.ZodType>(schema: T) => z.preprocess((value) => (value === '' ? undefined : value), schema);

const EnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']),
    API_PORT: z.coerce.number().int().min(1).max(65535).default(DEFAULT_API_PORT),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    // 0 = the API faces clients directly. Behind a load balancer: the number of proxies, so the client IP that rate
    // limits count is the one the outermost trusted proxy saw, not the proxy's own address.
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(TRUST_PROXY_HOPS_MAX).default(0),
    DATA_HASH_SECRET: z.string().min(DATA_HASH_SECRET_MIN_LENGTH),
    AUTH_MODE: z.enum(AUTH_MODES),
    AUTH_ISSUER: z.string().min(1),
    AUTH_AUDIENCE: z.string().min(1),
    // Where tokens are verified from; in email mode the API checks its own key and needs no URL.
    AUTH_JWKS_URL: z.url({ protocol: /^https?$/ }).optional(),
    LOCAL_AUTH_PRIVATE_KEY_PEM: z.string().optional(),
    // Email mode (ADR 0017): the key that signs access tokens, the secret of the code HMAC, and the outgoing mail server.
    AUTH_SIGNING_KEY_PEM: z.string().optional(),
    AUTH_CODE_SECRET: z.string().min(CODE_SECRET_MIN_LENGTH).optional(),
    SMTP_URL: z.url({ protocol: /^smtps?$/ }).optional(),
    MAIL_FROM: z.email().optional(),
    // Specialist-approved low-calorie threshold (BR-NUT-001, BR-SAFETY-003). Unset: the warning is off everywhere.
    NUTRITION_MIN_KCAL: z.coerce.number().int().positive().optional(),
    // Browser preview of the app during development (ADR 0012): comma-separated loopback origins. Unset: no CORS.
    DEV_WEB_ORIGINS: z.string().optional(),
    // Admin app (ADR 0020): base64 of 32 random bytes; unset, the admin routes do not exist.
    ADMIN_TOTP_KEY: unsetIfEmpty(z.base64().refine((value) => Buffer.from(value, 'base64').length === ADMIN_TOTP_KEY_BYTES, { error: 'must be base64 of 32 bytes' }).optional()),
    // The one origin the admin page is served from: https, or loopback in development.
    ADMIN_WEB_ORIGIN: unsetIfEmpty(z.string().optional()),
  })
  .superRefine((env, ctx) => {
    const webOrigins = parseOrigins(env.DEV_WEB_ORIGINS);
    if (webOrigins.length > 0 && (env.NODE_ENV !== 'development' || !webOrigins.every(isLoopbackOrigin))) {
      ctx.addIssue({
        code: 'custom',
        path: ['DEV_WEB_ORIGINS'],
        message: 'allowed only when NODE_ENV=development, and only http(s) origins on localhost, 127.0.0.1 or [::1]',
      });
    }
    if (env.ADMIN_WEB_ORIGIN !== undefined && !isAdminOrigin(env.ADMIN_WEB_ORIGIN, env.NODE_ENV)) {
      ctx.addIssue({ code: 'custom', path: ['ADMIN_WEB_ORIGIN'], message: 'must be an https origin (loopback http only when NODE_ENV=development)' });
    }
    if (env.AUTH_MODE === 'email') {
      requireEmailSettings(env, ctx);
      return;
    }
    if (env.AUTH_JWKS_URL === undefined || !isAllowedJwksUrl(env.AUTH_JWKS_URL, env.AUTH_MODE)) {
      ctx.addIssue({
        code: 'custom',
        path: ['AUTH_JWKS_URL'],
        message: 'must be https (plain http only for localhost, 127.0.0.1 or [::1] when AUTH_MODE=local)',
      });
    }
    if (env.AUTH_MODE !== 'local') return;
    if (!LOCAL_AUTH_ENVIRONMENTS.has(env.NODE_ENV)) {
      ctx.addIssue({
        code: 'custom',
        path: ['AUTH_MODE'],
        message: 'local auth is allowed only when NODE_ENV is development or test',
      });
    }
    if (!isRsaPrivateKeyPem(env.LOCAL_AUTH_PRIVATE_KEY_PEM)) {
      ctx.addIssue({
        code: 'custom',
        path: ['LOCAL_AUTH_PRIVATE_KEY_PEM'],
        message: 'must be an RSA private key PEM when AUTH_MODE=local (run pnpm auth:keygen)',
      });
    }
  });

type EmailSettings = Pick<z.input<typeof EnvSchema>, 'AUTH_SIGNING_KEY_PEM' | 'AUTH_CODE_SECRET' | 'SMTP_URL' | 'MAIL_FROM'>;

function requireEmailSettings(env: EmailSettings, ctx: z.RefinementCtx): void {
  if (!isRsaPrivateKeyPem(env.AUTH_SIGNING_KEY_PEM)) {
    ctx.addIssue({ code: 'custom', path: ['AUTH_SIGNING_KEY_PEM'], message: 'must be an RSA private key PEM when AUTH_MODE=email' });
  }
  for (const name of ['AUTH_CODE_SECRET', 'SMTP_URL', 'MAIL_FROM'] as const) {
    if (env[name] === undefined) ctx.addIssue({ code: 'custom', path: [name], message: 'is required when AUTH_MODE=email' });
  }
}

// The JWKS is fetched on every verification path, so its transport must be TLS unless it is a local issuer.
function isAllowedJwksUrl(raw: string, mode: AuthMode): boolean {
  // A value that is not a URL at all is already reported by the base URL check.
  if (!URL.canParse(raw)) return true;
  const url = new URL(raw);
  if (url.protocol === HTTPS_PROTOCOL) return true;
  return url.protocol === HTTP_PROTOCOL && mode === 'local' && LOOPBACK_HOSTS.has(url.hostname);
}

function parseOrigins(raw: string | undefined): string[] {
  return (raw ?? '').split(',').map((origin) => origin.trim()).filter((origin) => origin.length > 0);
}

// An origin is scheme + host + port only; anything else (path, credentials, remote host) is refused.
function isLoopbackOrigin(raw: string): boolean {
  if (!URL.canParse(raw)) return false;
  const url = new URL(raw);
  const isWeb = url.protocol === HTTP_PROTOCOL || url.protocol === HTTPS_PROTOCOL;
  return isWeb && LOOPBACK_HOSTS.has(url.hostname) && url.origin === raw;
}

function isAdminOrigin(raw: string, nodeEnv: string): boolean {
  if (!URL.canParse(raw) || new URL(raw).origin !== raw) return false;
  return new URL(raw).protocol === HTTPS_PROTOCOL || (nodeEnv === 'development' && isLoopbackOrigin(raw));
}

// Never echoes the value: a malformed key must not end up in logs.
function isRsaPrivateKeyPem(pem: string | undefined): pem is string {
  if (pem === undefined) return false;
  try {
    return createPrivateKey(pem).asymmetricKeyType === ASYMMETRIC_KEY_TYPE_RSA;
  } catch {
    return false;
  }
}

export type AppConfig = {
  nodeEnv: 'development' | 'test' | 'production';
  port: number;
  databaseUrl: string;
  databaseSchema: string;
  trustProxyHops: number;
  dataHashSecret: string;
  auth: {
    mode: AuthMode;
    issuer: string;
    audience: string;
    // null in email mode, where the API verifies with its own key.
    jwksUrl: string | null;
  };
  // Set in email mode only.
  emailAuth: { signingKeyPem: string; codeSecret: string; smtpUrl: string; mailFrom: string } | null;
  localAuthPrivateKeyPem: string | undefined;
  nutritionMinKcal: number | null;
  devWebOrigins: string[];
  // Null: the admin app is off (ADR 0020).
  admin: { totpKey: Buffer; webOrigin: string | null } | null;
};

export const CONFIG = Symbol('CONFIG');

// The schema name is interpolated into the connection's search_path, so it is restricted to plain identifiers.
function databaseSchema(databaseUrl: string): string {
  const schema = new URL(databaseUrl).searchParams.get('schema') ?? DEFAULT_DATABASE_SCHEMA;
  if (!SCHEMA_NAME_PATTERN.test(schema)) {
    throw new Error('DATABASE_URL schema parameter must be a plain identifier');
  }
  return schema;
}

function emailAuthOf(data: z.output<typeof EnvSchema>): AppConfig['emailAuth'] {
  const { AUTH_MODE, AUTH_SIGNING_KEY_PEM, AUTH_CODE_SECRET, SMTP_URL, MAIL_FROM } = data;
  if (AUTH_MODE !== 'email' || !AUTH_SIGNING_KEY_PEM || !AUTH_CODE_SECRET || !SMTP_URL || !MAIL_FROM) return null;
  return { signingKeyPem: AUTH_SIGNING_KEY_PEM, codeSecret: AUTH_CODE_SECRET, smtpUrl: SMTP_URL, mailFrom: MAIL_FROM };
}

export function loadConfig(env: NodeJS.ProcessEnv): AppConfig {
  const parsed = EnvSchema.safeParse(env);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
    throw new Error(`Invalid configuration:\n${problems.join('\n')}`);
  }
  const data = parsed.data;
  return {
    nodeEnv: data.NODE_ENV,
    port: data.API_PORT,
    databaseUrl: data.DATABASE_URL,
    databaseSchema: databaseSchema(data.DATABASE_URL),
    trustProxyHops: data.TRUST_PROXY_HOPS,
    dataHashSecret: data.DATA_HASH_SECRET,
    auth: {
      mode: data.AUTH_MODE,
      issuer: data.AUTH_ISSUER,
      audience: data.AUTH_AUDIENCE,
      jwksUrl: data.AUTH_JWKS_URL ?? null,
    },
    emailAuth: emailAuthOf(data),
    localAuthPrivateKeyPem: data.LOCAL_AUTH_PRIVATE_KEY_PEM,
    nutritionMinKcal: data.NUTRITION_MIN_KCAL ?? null,
    devWebOrigins: parseOrigins(data.DEV_WEB_ORIGINS),
    admin: data.ADMIN_TOTP_KEY === undefined ? null : { totpKey: Buffer.from(data.ADMIN_TOTP_KEY, 'base64'), webOrigin: data.ADMIN_WEB_ORIGIN ?? null },
  };
}
