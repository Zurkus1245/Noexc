import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Alert, type AlertButton } from 'react-native';
import { CLIENT_ID, USER_ID, renderWithApi, signInTestSession, stubFetch, type RecordedRequest } from '../../../shared/test/api-harness';
import { NutritionScreen } from './NutritionScreen';
import { ProgressScreen } from './ProgressScreen';

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'en' }],
  getCalendars: () => [{ timeZone: 'Europe/Berlin' }],
}));

const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useFocusEffect: () => undefined,
  useRouter: () => ({ push: mockPush }),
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

// A logged portion for today; the snapshot values are all that the screen reads.
const food = (kcal: number, proteinG: number, meal: string | null = null) => ({
  id: '55555555-5555-4555-8555-555555555555',
  date: TODAY,
  source: 'generic',
  foodId: '33333333-3333-4333-8333-333333333333',
  name: 'Oats',
  brand: null,
  grams: 100,
  per100: { kcal, proteinG, fatG: 0, carbsG: 0 },
  totals: { kcal, proteinG, fatG: 0, carbsG: 0 },
  meal,
  createdAt: NOW.toISOString(),
});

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

  const serve = (targets: unknown[] = [target], entries: unknown[] = [], autoTarget: unknown = null) =>
    stubFetch((request) => {
      if (request.path === '/v1/me') return { body: profile };
      if (request.method === 'PUT') return { body: savedDay(request) };
      return { body: { targets, autoTarget, ownTarget: null, days: [], entries, minKcalWarning: 1200 } };
    });

  const automaticNorm = { kcal: 2450, proteinG: 144, fatG: 72, carbsG: 307, text: null };

  const fill = async (kcal: string) => {
    await fireEvent.changeText(screen.getByLabelText('Calories, kcal'), kcal);
    await fireEvent.changeText(screen.getByLabelText('Protein, g'), '120,5');
    await fireEvent.changeText(screen.getByLabelText('Fat, g'), '60');
    await fireEvent.changeText(screen.getByLabelText('Carbs, g'), '200');
  };

  it('shows what is left of the coach kcal and the protein share, with the logged foods', async () => {
    serve([target], [food(1500, 100)]);
    await renderWithApi(<NutritionScreen />);

    expect(await screen.findByText('500 kcal left')).toBeTruthy();
    expect(screen.getByText('1,500 / 2,000 kcal')).toBeTruthy();
    expect(screen.getByText('100 / 150 g')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Delete Oats' })).toBeTruthy();
  });

  it('groups the day by meal, with an add button per meal that opens the add screen for it', async () => {
    mockPush.mockClear();
    serve([target], [food(1500, 100, 'lunch'), food(300, 10, null)]);
    await renderWithApi(<NutritionScreen />);

    expect(await screen.findByText('Lunch')).toBeTruthy();
    expect(screen.getByText('1,500 kcal')).toBeTruthy();
    expect(screen.getByText('Breakfast')).toBeTruthy();
    expect(screen.getByText('No meal')).toBeTruthy();
    const addButtons = screen.getAllByRole('button', { name: 'Add' });
    expect(addButtons).toHaveLength(4);
    const [, lunchAdd] = addButtons;
    if (lunchAdd === undefined) throw new Error('Lunch has no add button');
    await fireEvent.press(lunchAdd);
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/food-add', params: { meal: 'lunch' } });
  });

  it('shows how far over the target the day is', async () => {
    serve([target], [food(2300, 40)]);
    await renderWithApi(<NutritionScreen />);

    expect(await screen.findByText('300 kcal over target')).toBeTruthy();
  });

  it('shows only the eaten total when no target applies', async () => {
    serve([], [food(2300, 40)]);
    await renderWithApi(<NutritionScreen />);

    expect(await screen.findByText('Target not calculated')).toBeTruthy();
    // The day summary and the untagged card both show the 2,300 kcal sum.
    expect(screen.getAllByText('2,300 kcal')).toHaveLength(2);
  });

  it('uses the automatic norm when no coach target applies, marked as reference and not medical advice', async () => {
    serve([], [food(2300, 40)], automaticNorm);
    await renderWithApi(<NutritionScreen />);

    expect(await screen.findByText('150 kcal left')).toBeTruthy();
    expect(screen.getByText('2,300 / 2,450 kcal')).toBeTruthy();
    expect(screen.getByText('The norm is calculated automatically. It is not medical advice.')).toBeTruthy();
  });

  it('lets a client without a coach set own macros, with kcal derived as 4P + 4C + 9F, and go back to automatic', async () => {
    let own: unknown = null;
    const requests = stubFetch((request) => {
      if (request.path === '/v1/me') return { body: profile };
      if (request.path === '/v1/client/nutrition/target') {
        own = (request.body as { content: unknown }).content;
        return { body: { content: own } };
      }
      return { body: { targets: [], autoTarget: automaticNorm, ownTarget: own, days: [], entries: [], minKcalWarning: null } };
    });
    await renderWithApi(<NutritionScreen />);

    await fireEvent.press(await screen.findByRole('button', { name: 'Change my macros' }));
    expect(screen.queryByLabelText('Calories, kcal')).toBeTruthy();
    // The own norm card comes before the day form on the screen.
    const [carbs] = screen.getAllByLabelText('Carbs, g');
    if (carbs === undefined) throw new Error('No carbs field');
    await fireEvent.changeText(carbs, '300');
    expect(screen.getByText('2,424 kcal')).toBeTruthy();
    // Every line puts its kcal next to its own grams, so 576 never reads as grams of protein.
    expect(screen.getByText('Protein: 144 g × 4 = 576 kcal')).toBeTruthy();
    expect(screen.getByText('Fat: 72 g × 9 = 648 kcal')).toBeTruthy();
    expect(screen.getByText('Carbs: 300 g × 4 = 1,200 kcal')).toBeTruthy();
    const [save] = screen.getAllByRole('button', { name: 'Save' });
    if (save === undefined) throw new Error('No save button');
    await fireEvent.press(save);

    expect(await screen.findByText('2,424 kcal left')).toBeTruthy();
    expect(screen.queryByText('The norm is calculated automatically. It is not medical advice.')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Change my macros' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Back to automatic' }));

    expect(await screen.findByText('2,450 kcal left')).toBeTruthy();
    const puts = requests.filter((request) => request.path === '/v1/client/nutrition/target').map((request) => request.body);
    expect(puts).toEqual([{ content: { kcal: 2424, proteinG: 144, fatG: 72, carbsG: 300, text: null } }, { content: null }]);
  });

  it('hides own macros while a coach is linked', async () => {
    serve([target]);
    await renderWithApi(<NutritionScreen />);

    expect(await screen.findByText('2,000 kcal left')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Change my macros' })).toBeNull();
  });

  it('prefers the coach target over the automatic norm and shows no reference note', async () => {
    serve([target], [food(1500, 100)], automaticNorm);
    await renderWithApi(<NutritionScreen />);

    expect(await screen.findByText('500 kcal left')).toBeTruthy();
    expect(screen.queryByText('The norm is calculated automatically. It is not medical advice.')).toBeNull();
  });

  it('saves a manual day after the server answers', async () => {
    const requests = serve();
    await renderWithApi(<NutritionScreen />);

    expect(await screen.findByText('Today')).toBeTruthy();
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
    await screen.findByText('Today');
    await fill('900');
    answerAlert('Change');

    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(Alert.alert).toHaveBeenCalledTimes(1));
    expect(requests.some((request) => request.method === 'PUT')).toBe(false);
  });

  it('saves below the threshold after explicit confirmation', async () => {
    const requests = serve();
    await renderWithApi(<NutritionScreen />);
    await screen.findByText('Today');
    await fill('900');
    answerAlert('Save this value');

    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Saved')).toBeTruthy();
    expect(requests.find((request) => request.method === 'PUT')?.body).toMatchObject({ kcal: 900 });
  });

  it('refuses kcal out of range without sending, when no target applies', async () => {
    const requests = serve([]);
    await renderWithApi(<NutritionScreen />);

    expect(await screen.findByText('Target not calculated')).toBeTruthy();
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

  const serve = (items: unknown[] = [entry]) =>
    stubFetch((request) => {
      if (request.path === '/v1/me') return { body: profile };
      if (request.path === '/v1/client/progress') return { body: { coachSeesHealthData: false } };
      if (request.method === 'PUT') return { body: { ...entry, ...(request.body as object) } };
      return { body: { items, nextCursor: null } };
    });

  const openWeightSheet = async () => {
    await fireEvent.press(screen.getByRole('button', { name: 'Log weight' }));
  };

  it('shows coach visibility and records today weight, keeping the other measurements of the day', async () => {
    const requests = serve([{ ...entry, waistCm: 82 }]);
    await renderWithApi(<ProgressScreen />);

    expect(await screen.findByText('Your coach does not see your health data')).toBeTruthy();
    expect(await screen.findByText('Weight, kg: 78.4')).toBeTruthy();
    await openWeightSheet();
    expect(screen.getByText('78.4')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'More weight' }));
    answerAlert('Replace');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(requests.some((request) => request.method === 'PUT')).toBe(true));
    expect(Alert.alert).toHaveBeenCalledTimes(1);
    expect(requests.find((request) => request.method === 'PUT')?.body).toEqual({
      weightKg: 78.5,
      waistCm: 82,
      chestCm: null,
      hipsCm: null,
      bicepsCm: null,
    });
  });

  it('starts from the default weight when none is recorded and saves without asking', async () => {
    const alert = jest.spyOn(Alert, 'alert');
    const requests = serve([]);
    await renderWithApi(<ProgressScreen />);

    expect(await screen.findByText('No entries yet. Add your first weight')).toBeTruthy();
    await openWeightSheet();
    expect(screen.getByText('70')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Less weight' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(requests.some((request) => request.method === 'PUT')).toBe(true));
    expect(alert).not.toHaveBeenCalled();
    expect(requests.find((request) => request.method === 'PUT')?.body).toEqual({
      weightKg: 69.9,
      waistCm: null,
      chestCm: null,
      hipsCm: null,
      bicepsCm: null,
    });
  });
});
