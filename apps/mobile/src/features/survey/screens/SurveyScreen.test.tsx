import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { CLIENT_ID, CREATED_AT, renderWithApi, signInTestSession, stubFetch, type RecordedRequest } from '../../../shared/test/api-harness';
import { SurveyScreen } from './SurveyScreen';

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'en' }],
  getCalendars: () => [{ timeZone: 'Europe/Berlin' }],
}));

const mockReplace = jest.fn();
jest.mock('expo-router', () => ({
  Redirect: () => null,
  useRouter: () => ({ replace: mockReplace, push: jest.fn() }),
}));

// 18:00 in Berlin on this day: the local today the survey and the body entry are dated with.
const NOW = new Date('2026-11-18T17:00:00.000Z');
const TODAY = '2026-11-18';
const profile = { id: CLIENT_ID, role: 'client', displayName: 'Anna', timezone: 'Europe/Berlin', createdAt: CREATED_AT };

const NEXT = 'Next';
const BACK = 'Back';
const CREATE_PLAN = 'Create plan';

const answer = async (label: string, value: string) => fireEvent.changeText(screen.getByLabelText(label), value);
const choose = async (name: string) => fireEvent.press(screen.getByRole('radio', { name }));
const next = async () => fireEvent.press(screen.getByRole('button', { name: NEXT }));

describe('SurveyScreen', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: NOW, doNotFake: ['setTimeout', 'clearTimeout', 'setImmediate', 'clearImmediate', 'nextTick', 'queueMicrotask', 'setInterval', 'clearInterval'] });
    signInTestSession();
    mockReplace.mockClear();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  const serve = () =>
    stubFetch((request: RecordedRequest) => {
      if (request.method === 'GET' && request.path === '/v1/me') return { body: profile };
      // Today already has a waist measurement: the survey's weight must not erase it.
      if (request.method === 'GET' && request.path === '/v1/client/body') {
        return { body: { items: [{ date: TODAY, weightKg: null, waistCm: 81, chestCm: null, hipsCm: null, bicepsCm: null, updatedAt: CREATED_AT }], nextCursor: null } };
      }
      if (request.method === 'PUT' && request.path === `/v1/client/body/${TODAY}`) return { body: { date: TODAY, ...(request.body as object), updatedAt: CREATED_AT } };
      if (request.method === 'PUT' && request.path === '/v1/me/survey') return { body: request.body };
      return { status: 500, body: {} };
    });

  it('walks the six steps, then saves the weight of today and the survey and leaves for home', async () => {
    const requests = serve();
    await renderWithApi(<SurveyScreen />);

    expect(await screen.findByText('About you')).toBeTruthy();
    const nextButton = screen.getByRole('button', { name: NEXT });
    expect(nextButton).toBeDisabled();

    await answer('DD', '01');
    await answer('MM', '06');
    await answer('YYYY', '1996');
    await choose('Male');
    expect(screen.getByText('You are 30')).toBeTruthy();
    await next();

    await answer('Height, cm', '180');
    await answer('Weight, kg', '80');
    await next();

    await choose('Stay fit');
    await next();
    await choose('Up to a year');
    await next();

    await fireEvent.press(screen.getByRole('button', { name: 'Mon' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Wed' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Fri' }));
    await next();

    await fireEvent.press(screen.getByRole('button', { name: CREATE_PLAN }));

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/'));
    expect(requests.filter((request) => request.method === 'PUT').map((request) => [request.path, request.body])).toEqual([
      [`/v1/client/body/${TODAY}`, { weightKg: 80, waistCm: 81, chestCm: null, hipsCm: null, bicepsCm: null }],
      [
        '/v1/me/survey',
        {
          birthDate: '1996-06-01',
          sex: 'male',
          heightCm: 180,
          goal: 'keep',
          level: 'mid',
          trainingDays: [1, 3, 5],
          trainingTime: '18:00',
        },
      ],
    ]);
  });

  it('refuses a date of birth under 18 and keeps Next disabled', async () => {
    serve();
    await renderWithApi(<SurveyScreen />);
    await screen.findByText('About you');

    await answer('DD', '01');
    await answer('MM', '06');
    await answer('YYYY', '2010');
    await choose('Female');

    expect(screen.getByText('GymBro is for adults only. We do not save the data.')).toBeTruthy();
    expect(screen.getByRole('button', { name: NEXT })).toBeDisabled();
  });

  it('goes back one step without losing the answers', async () => {
    serve();
    await renderWithApi(<SurveyScreen />);
    await screen.findByText('About you');
    await answer('DD', '01');
    await answer('MM', '06');
    await answer('YYYY', '1996');
    await choose('Male');
    await next();

    await fireEvent.press(screen.getByRole('button', { name: BACK }));

    expect(screen.getByLabelText('DD')).toHaveProp('value', '01');
    expect(screen.getByRole('radio', { name: 'Male' })).toBeSelected();
  });
});
