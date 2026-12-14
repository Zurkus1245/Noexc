import { assertNoLocalAuthInProduction, requireApiUrl } from './app.config';

describe('assertNoLocalAuthInProduction', () => {
  it('rejects the local auth mode in an EAS production profile', () => {
    expect(() =>
      assertNoLocalAuthInProduction({ EXPO_PUBLIC_AUTH_MODE: 'local', EAS_BUILD_PROFILE: 'production' }),
    ).toThrow('not allowed in production');
  });

  it('rejects the local auth mode when APP_ENV is production', () => {
    expect(() => assertNoLocalAuthInProduction({ EXPO_PUBLIC_AUTH_MODE: 'local', APP_ENV: 'production' })).toThrow();
  });

  it('allows the local auth mode in non-production profiles', () => {
    expect(() =>
      assertNoLocalAuthInProduction({ EXPO_PUBLIC_AUTH_MODE: 'local', EAS_BUILD_PROFILE: 'development' }),
    ).not.toThrow();
  });

  it('allows production builds without the local auth mode', () => {
    expect(() => assertNoLocalAuthInProduction({ EAS_BUILD_PROFILE: 'production' })).not.toThrow();
  });
});

describe('requireApiUrl', () => {
  const PROD = { EAS_BUILD_PROFILE: 'production' };

  it('requires the variable', () => {
    expect(() => requireApiUrl({})).toThrow('must be set');
  });

  it('refuses plain http and non-URLs in production builds', () => {
    expect(() => requireApiUrl({ ...PROD, EXPO_PUBLIC_API_URL: 'http://api.example.ru/v1' })).toThrow('https');
    expect(() => requireApiUrl({ APP_ENV: 'production', EXPO_PUBLIC_API_URL: 'api.example.ru' })).toThrow('https');
  });

  it('accepts https in production and a LAN http server in development', () => {
    expect(requireApiUrl({ ...PROD, EXPO_PUBLIC_API_URL: 'https://api.example.ru/v1' })).toBe('https://api.example.ru/v1');
    expect(requireApiUrl({ EAS_BUILD_PROFILE: 'development', EXPO_PUBLIC_API_URL: 'http://192.168.1.5:3000/v1' })).toBe(
      'http://192.168.1.5:3000/v1',
    );
  });
});
