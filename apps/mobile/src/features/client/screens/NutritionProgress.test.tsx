import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Alert, type AlertButton } from 'react-native';
import { CLIENT_ID, USER_ID, renderWithApi, signInTestSession, stubFetch, type RecordedRequest } from '../../../shared/test/api-harness';
import { NutritionScreen } from './NutritionScreen';
import { ProgressScreen } from './ProgressScreen';

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'en' }],
  getCalendars: () => [{ timeZone: 'Europe/Berlin' }],
}));

jest.mock('expo-router', () => ({
  useFocusEffect: () => undefined,
  useRouter: () => ({ push: jest.fn() }),
}));

const NOW = new Date('2026-11-18T12:00:00.000Z');
const TODAY = '2026-11-18';
const profile = { id: CLIENT_ID, role: 'client', displayName: 'Anna', timezone: 'Europe/Berlin', createdAt: '2026-11-02T10:00:00.000Z' };
const target = {
  linkId: USER_ID,
  clientId: CLIENT_ID,
  version: 2,
  content: { kcal: 2000, proteinG: 150, fatG: 70, carbsG: 200, text: 'Veggies with every meal' },
  updatedAt: '2026-11-10T10:00:00.000Z',
  minKcalWarning: 1200,
};

// Presses the button with the given label in the next system dialog.
const answerAlert = (label: string) =>
  jest.spyOn(Alert, 'alert').mockImplementationOnce((_title, _body, buttons?: AlertButton[]) => {
    buttons?.find((button) => button.text === label)?.onPress?.();
  });

const savedDay = (request: RecordedRequest) => ({ date: TODAY, ...(request.body as object), updatedAt: '2026-11-18T12:00:00.000Z' });

describe('NutritionScreen', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: NOW, doNotFake: ['setTimeout', 'clearTimeout', 'setImmediate', 'clearImmediate', 'nextTick', 'queueMicrotask', 'setInterval', 'clearInterval'] });
    signInTestSession();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  const serve = (targets: unknown[] = [target]) =>
    stubFetch((request) => {
      if (request.path === '/v1/me') return { body: profile };
      if (request.method === 'PUT') return { body: savedDay(request) };
      return { body: { targets, days: [], entries: [], minKcalWarning: 1200 } };
    });

  const fill = async (kcal: string) => {
    await fireEvent.changeText(screen.getByLabelText('Calories, kcal'), kcal);
    await fireEvent.changeText(screen.getByLabelText('Protein, g'), '120,5');
    await fireEvent.changeText(screen.getByLabelText('Fat, g'), '60');
    await fireEvent.changeText(screen.getByLabelText('Carbs, g'), '200');
  };

  it('shows the coach target and saves a day after the server answers', async () => {
    const requests = serve();
    await renderWithApi(<NutritionScreen />);

    expect(await screen.findByText('Daily target · version 2')).toBeTruthy();
    expect(screen.getByText('Veggies with every meal')).toBeTruthy();
    await fill('1800');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Saved')).toBeTruthy();
    const put = requests.find((request) => request.method === 'PUT');
    expect(put?.path).toBe(`/v1/client/nutrition/days/${TODAY}`);
    expect(put?.body).toEqual({ kcal: 1800, proteinG: 120.5, fatG: 60, carbsG: 200 });
  });

  it('asks for confirmation below the threshold and does not send when the client chooses to change', async () => {
    const requests = serve();
    await renderWithApi(<NutritionScreen />);
    await screen.findByText('Daily target · version 2');
    await fill('900');
    answerAlert('Change');

    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(Alert.alert).toHaveBeenCalledTimes(1));
    expect(requests.some((request) => request.method === 'PUT')).toBe(false);
  });

  it('saves below the threshold after explicit confirmation', async () => {
    const requests = serve();
    await renderWithApi(<NutritionScreen />);
    await screen.findByText('Daily target · version 2');
    await fill('900');
    answerAlert('Save this value');

    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Saved')).toBeTruthy();
    expect(requests.find((request) => request.method === 'PUT')?.body).toMatchObject({ kcal: 900 });
  });

  it('refuses kcal out of range without sending, and says when there is no coach', async () => {
    const requests = serve([]);
    await renderWithApi(<NutritionScreen />);

    expect(await screen.findByText('No coach: this data is visible only to you')).toBeTruthy();
    await fill('12000');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Enter 0 to 10000')).toBeTruthy();
    expect(requests.some((request) => request.method === 'PUT')).toBe(false);
  });
});

describe('ProgressScreen', () => {
  const entry = { date: TODAY, weightKg: 78.4, waistCm: null, chestCm: null, hipsCm: null, bicepsCm: null, updatedAt: '2026-11-18T08:00:00.000Z' };

  beforeEach(() => {
    jest.useFakeTimers({ now: NOW, doNotFake: ['setTimeout', 'clearTimeout', 'setImmediate', 'clearImmediate', 'nextTick', 'queueMicrotask', 'setInterval', 'clearInterval'] });
    signInTestSession();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  const serve = () =>
    stubFetch((request) => {
      if (request.path === '/v1/me') return { body: profile };
      if (request.path === '/v1/client/progress') return { body: { coachSeesHealthData: false } };
      if (request.method === 'PUT') return { body: { ...entry, ...(request.body as object) } };
      return { body: { items: [entry], nextCursor: null } };
    });

  it('shows coach visibility from the server and asks before replacing an entry of the same date', async () => {
    const requests = serve();
    await renderWithApi(<ProgressScreen />);

    expect(await screen.findByText('Your coach does not see your health data')).toBeTruthy();
    expect(await screen.findByText('Weight, kg: 78.4')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Weight, kg'), '78,1');
    answerAlert('Replace');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(requests.some((request) => request.method === 'PUT')).toBe(true));
    expect(Alert.alert).toHaveBeenCalledTimes(1);
    expect(requests.find((request) => request.method === 'PUT')?.body).toEqual({
      weightKg: 78.1,
      waistCm: null,
      chestCm: null,
      hipsCm: null,
      bicepsCm: null,
    });
  });

  it('requires at least one measurement', async () => {
    const requests = serve();
    await renderWithApi(<ProgressScreen />);
    await screen.findByText('Weight, kg: 78.4');

    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Enter at least one measurement')).toBeTruthy();
    expect(requests.some((request) => request.method === 'PUT')).toBe(false);
  });
});
