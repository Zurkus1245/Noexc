import type { ConfigContext, ExpoConfig } from 'expo/config';

const REQUIRED_PUBLIC_ENV = 'EXPO_PUBLIC_API_URL';
const PRODUCTION_PROFILE = 'production';
const HTTPS_PROTOCOL = 'https:';

type BuildEnv = Readonly<Record<string, string | undefined>>;

const isProductionBuild = (env: BuildEnv): boolean =>
  env.EAS_BUILD_PROFILE === PRODUCTION_PROFILE || env.APP_ENV === PRODUCTION_PROFILE;

// Fail at build time when the API host is missing; the app reads the same variable at runtime. A production build
// sends tokens and health data to it, so plain http (fine for a LAN dev server) is refused there.
export const requireApiUrl = (env: BuildEnv): string => {
  const value = env[REQUIRED_PUBLIC_ENV];
  if (value === undefined || value === '') {
    throw new Error(`${REQUIRED_PUBLIC_ENV} must be set (see .env.example)`);
  }
  if (isProductionBuild(env) && (!URL.canParse(value) || new URL(value).protocol !== HTTPS_PROTOCOL)) {
    throw new Error(`${REQUIRED_PUBLIC_ENV} must be an https URL in production builds`);
  }
  return value;
};

// The local issuer must never ship: a production build with the dev-login mode fails before bundling.
export const assertNoLocalAuthInProduction = (env: BuildEnv): void => {
  if (env.EXPO_PUBLIC_AUTH_MODE === 'local' && isProductionBuild(env)) {
    throw new Error('EXPO_PUBLIC_AUTH_MODE=local is not allowed in production builds');
  }
};

export default ({ config }: ConfigContext): ExpoConfig => {
  requireApiUrl(process.env);
  assertNoLocalAuthInProduction(process.env);
  return {
    ...config,
    name: 'NoExcuse',
    slug: 'noexcuse',
    scheme: 'noexcuse',
    version: '0.0.0',
    orientation: 'portrait',
    userInterfaceStyle: 'light',
    ios: { bundleIdentifier: 'app.noexcuse.mobile', supportsTablet: false },
    android: { package: 'app.noexcuse.mobile' },
    plugins: ['expo-router', 'expo-secure-store', 'expo-localization', ['expo-sqlite', { useSQLCipher: true }]],
  };
};
