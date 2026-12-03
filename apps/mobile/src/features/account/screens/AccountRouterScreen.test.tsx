import { screen } from '@testing-library/react-native';
import { CONSENT_VERSIONS } from '@noexcuse/contracts';
import { CREATED_AT, USER_ID, problem, renderWithApi, signInTestSession, stubFetch } from '../../../shared/test/api-harness';
import { AccountRouterScreen } from './AccountRouterScreen';

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'en' }],
  getCalendars: () => [{ timeZone: 'Europe/Berlin' }],
}));

// Redirect becomes visible text so each test can assert the route it chose.
jest.mock('expo-router', () => {
  const { Text } = jest.requireActual('react-native');
  const { createElement } = jest.requireActual('react');
  return {
    Redirect: ({ href }: { href: string }) => createElement(Text, null, `redirect:${href}`),
  };
});

const OUTDATED_VERSION = '2026-01-01';

const CONSENT_ID = '33333333-3333-4333-8333-333333333333';

const SURVEY = {
  birthDate: '1996-06-01',
  sex: 'male',
  heightCm: 180,
  goal: 'keep',
  level: 'mid',
  trainingDays: [1, 3, 5],
  trainingTime: '18:00',
};

const consent = (type: string, version: string, granted = true) => ({
  id: CONSENT_ID,
  userId: USER_ID,
  type,
  version,
  granted,
  createdAt: CREATED_AT,
});

const currentAdult = () => consent('adult', CONSENT_VERSIONS.adult);
const currentTos = () => consent('tos', CONSENT_VERSIONS.tos);
const currentHealth = () => consent('health_data', CONSENT_VERSIONS.health_data);

// survey null: the client has not answered the survey yet (the API answers 404).
const stubAccount = (role: 'coach' | 'client', consents: unknown[], survey: unknown = null) =>
  stubFetch(({ method, path }) => {
    if (method === 'GET' && path === '/v1/me') {
      return { body: { id: USER_ID, role, displayName: 'Test', timezone: 'Europe/Berlin', createdAt: CREATED_AT } };
    }
    if (method === 'GET' && path === '/v1/me/consents') return { body: consents };
    if (method === 'GET' && path === '/v1/me/survey') {
      return survey === null ? { status: 404, body: problem(404, 'NOT_FOUND') } : { body: survey };
    }
    return { status: 500, body: {} };
  });

describe('AccountRouterScreen consent gate', () => {
  beforeEach(() => signInTestSession());

  it('sends a client without any consent to the consent screen', async () => {
    stubAccount('client', []);
    await renderWithApi(<AccountRouterScreen />);
    expect(await screen.findByText('redirect:/consent')).toBeTruthy();
  });

  it('sends a user whose terms were accepted at an outdated version to the consent screen', async () => {
    stubAccount('coach', [consent('tos', OUTDATED_VERSION)]);
    await renderWithApi(<AccountRouterScreen />);
    expect(await screen.findByText('redirect:/consent')).toBeTruthy();
  });

  it('sends a client missing health data consent to the consent screen', async () => {
    stubAccount('client', [currentAdult(), currentTos()]);
    await renderWithApi(<AccountRouterScreen />);
    expect(await screen.findByText('redirect:/consent')).toBeTruthy();
  });

  it('sends a coach who has not confirmed 18+ to the consent screen', async () => {
    stubAccount('coach', [currentTos()]);
    await renderWithApi(<AccountRouterScreen />);
    expect(await screen.findByText('redirect:/consent')).toBeTruthy();
  });

  it('sends a client with current consents but no survey to the survey', async () => {
    stubAccount('client', [currentAdult(), currentTos(), currentHealth()]);
    await renderWithApi(<AccountRouterScreen />);
    expect(await screen.findByText('redirect:/survey')).toBeTruthy();
  });

  it('routes a client with current consents and a survey to the client home', async () => {
    stubAccount('client', [currentAdult(), currentTos(), currentHealth()], SURVEY);
    await renderWithApi(<AccountRouterScreen />);
    expect(await screen.findByText('redirect:/(client)/(tabs)/today')).toBeTruthy();
  });

  it('routes a coach with current terms and 18+ to the coach home without a survey', async () => {
    stubAccount('coach', [currentAdult(), currentTos()]);
    await renderWithApi(<AccountRouterScreen />);
    expect(await screen.findByText('redirect:/(coach)/(tabs)/today')).toBeTruthy();
  });
});
