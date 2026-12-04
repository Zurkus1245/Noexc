import { act, screen, waitFor } from '@testing-library/react-native';
import { CONSENT_VERSIONS, type ConsentType } from '@noexcuse/contracts';
import { addDays, startOfWeek, todayInTimeZone } from '@noexcuse/domain';
import { deleteOfflineDatabase, openOfflineDatabase } from '../../../shared/offline/database';
import { eraseReadCache } from '../../../shared/offline/read-cache';
import type { OfflineDatabase } from '../../../shared/offline/schema';
import { StaleDataBanner } from '../../../shared/components/StaleDataBanner';
import { CLIENT_ID, CREATED_AT, USER_ID, renderWithApi, signInTestSession, stubFetch, type RecordedRequest } from '../../../shared/test/api-harness';
import { createTestDatabase } from '../../../shared/test/sqlite';
import { AccountGate } from '../../account/components/AccountGate';
import { TodayScreen } from '../../client/screens/TodayScreen';
import { OfflineReads } from './OfflineReads';

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'en' }],
  getCalendars: () => [{ timeZone: 'Europe/Berlin' }],
}));
jest.mock('expo-router', () => {
  const { Text } = jest.requireActual('react-native');
  const { createElement } = jest.requireActual('react');
  return {
    Redirect: ({ href }: { href: string }) => createElement(Text, null, `redirect:${href}`),
    useFocusEffect: () => undefined,
    useRouter: () => ({ navigate: jest.fn(), push: jest.fn() }),
  };
});

const TIME_ZONE = 'Europe/Berlin';
const TODAY = todayInTimeZone(TIME_ZONE, new Date());
const NEXT_WEEK = addDays(startOfWeek(TODAY), 7);
const LINK_ID = '99999999-9999-4999-8999-999999999999';
const WORKOUT_KEY = '44444444-4444-4444-8444-444444444444';

const consent = (type: ConsentType, granted: boolean) => ({
  id: USER_ID,
  userId: CLIENT_ID,
  type,
  version: CONSENT_VERSIONS[type],
  granted,
  createdAt: CREATED_AT,
});
const todayWorkout = {
  id: '33333333-3333-4333-8333-333333333333',
  linkId: LINK_ID,
  clientId: CLIENT_ID,
  coachId: USER_ID,
  date: TODAY,
  workoutKey: WORKOUT_KEY,
  blockTitle: null,
  workout: {
    key: WORKOUT_KEY,
    title: 'Leg day',
    exercises: [
      { key: '55555555-5555-4555-8555-555555555555', name: 'Back squat', sets: 3, repsMin: 5, repsMax: 8, weightKg: null, restSec: null, note: null },
    ],
  },
  dayStatus: 'not_marked',
  log: null,
};
const survey = {
  birthDate: '1990-01-01',
  sex: 'female',
  heightCm: 170,
  goal: 'keep',
  level: 'beginner',
  trainingDays: [1, 3, 5],
  trainingTime: '18:00',
};

interface Server {
  role: 'client' | 'coach';
  online: boolean;
  healthConsent: boolean;
  linkStatus: 'active' | 'ended';
}

let server: Server;
let database: OfflineDatabase;

const answer = ({ path, query }: RecordedRequest) => {
  if (!server.online) throw new TypeError('Network request failed');
  switch (path) {
    case '/v1/me':
      return { body: { id: CLIENT_ID, role: server.role, displayName: 'Anna', timezone: TIME_ZONE, createdAt: CREATED_AT } };
    case '/v1/me/consents':
      return { body: [consent('adult', true), consent('tos', true), consent('health_data', server.healthConsent)] };
    case '/v1/me/survey':
      return { body: survey };
    case '/v1/client/links':
      return {
        body: {
          items: [{ id: LINK_ID, coachId: USER_ID, coachDisplayName: 'Boris', coachSpecializations: [], status: server.linkStatus, createdAt: CREATED_AT }],
          nextCursor: null,
        },
      };
    case '/v1/client/plans':
      return { body: { items: [] } };
    case '/v1/client/calendar':
      return { body: { items: server.linkStatus === 'active' && query.from !== NEXT_WEEK ? [todayWorkout] : [] } };
    default:
      return { status: 500, body: { type: 'about:blank', title: '', status: 500, code: 'INTERNAL', detail: '', requestId: 'r' } };
  }
};

const renderApp = () =>
  renderWithApi(
    <>
      <OfflineReads />
      <StaleDataBanner />
      <AccountGate>{() => <TodayScreen />}</AccountGate>
    </>,
  );

const storedKeys = async () =>
  (await database.all<{ hash: string }>('SELECT hash FROM cached_query')).map(({ hash }) => JSON.parse(hash).join('/')).sort();

const thisWeekKey = `client/calendar/${startOfWeek(TODAY)}/${addDays(startOfWeek(TODAY), 6)}`;
const nextWeekKey = `client/calendar/${NEXT_WEEK}/${addDays(NEXT_WEEK, 6)}`;

describe('OfflineReads', () => {
  beforeEach(async () => {
    server = { role: 'client', online: true, healthConsent: true, linkStatus: 'active' };
    database = await createTestDatabase();
    (openOfflineDatabase as jest.Mock).mockImplementation(async () => database);
    (deleteOfflineDatabase as jest.Mock).mockImplementation(async () => {
      database = await createTestDatabase();
    });
    await eraseReadCache();
    signInTestSession();
    stubFetch(answer);
  });

  it("opens today's workout without network after it was loaded once, and says how old it is", async () => {
    const online = await renderApp();
    await screen.findByText('Leg day');
    await waitFor(async () =>
      expect(await storedKeys()).toEqual(
        ['client/links', 'client/plans', 'me', 'me/consents', 'me/survey-schedule', nextWeekKey, thisWeekKey].sort(),
      ),
    );
    await online.unmount();

    server.online = false;
    await renderApp();
    expect(await screen.findByText('Leg day')).toBeTruthy();
    expect(await screen.findByText(/You see the data as of/)).toBeTruthy();
  });

  it('stores only the training days of the survey, not the answers about the body', async () => {
    await renderApp();
    await waitFor(async () => expect(await storedKeys()).toContain('me/survey-schedule'));
    const stored = JSON.stringify(await database.all('SELECT data FROM cached_query'));
    expect(stored).toContain('trainingDays');
    expect(stored).not.toContain('heightCm');
    expect(stored).not.toContain('birthDate');
  });

  it('erases everything once the server says the health consent does not hold', async () => {
    const { queryClient } = await renderApp();
    await waitFor(async () => expect(await storedKeys()).toContain(thisWeekKey));

    server.healthConsent = false;
    await act(() => queryClient.refetchQueries({ queryKey: ['me', 'consents'] }));
    expect(await screen.findByText('redirect:/consent')).toBeTruthy();
    await waitFor(async () => expect(await storedKeys()).toEqual([]));
  });

  it('drops the workouts of a link that ended', async () => {
    const { queryClient } = await renderApp();
    await waitFor(async () => expect(await storedKeys()).toContain(thisWeekKey));

    server.linkStatus = 'ended';
    await act(() => queryClient.refetchQueries({ queryKey: ['client', 'links'] }));
    await waitFor(async () =>
      expect(JSON.stringify(await database.all('SELECT data FROM cached_query'))).not.toContain('Leg day'),
    );
  });

  it('stores nothing for a coach', async () => {
    server.role = 'coach';
    await renderWithApi(
      <>
        <OfflineReads />
        <AccountGate>{() => null}</AccountGate>
      </>,
    );
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(await storedKeys()).toEqual([]);
  });
});
