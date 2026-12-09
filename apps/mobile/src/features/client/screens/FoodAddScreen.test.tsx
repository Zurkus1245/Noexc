import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { CLIENT_ID, renderWithApi, signInTestSession, stubFetch } from '../../../shared/test/api-harness';
import { FoodAddScreen } from './FoodAddScreen';

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'en' }],
  getCalendars: () => [{ timeZone: 'Europe/Berlin' }],
}));

jest.mock('expo-crypto', () => ({ randomUUID: () => '44444444-4444-4444-8444-444444444444' }));

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ meal: 'lunch' }),
}));

const NOW = new Date('2026-11-18T12:00:00.000Z');
const TODAY = '2026-11-18';
const profile = { id: CLIENT_ID, role: 'client', displayName: 'Anna', timezone: 'Europe/Berlin', createdAt: '2026-11-02T10:00:00.000Z' };
const buckwheat = {
  source: 'generic',
  id: '33333333-3333-4333-8333-333333333333',
  name: 'Buckwheat',
  brand: null,
  values: { kcal: 343, proteinG: 13.3, fatG: 3.4, carbsG: 71.5 },
  kcalMismatch: false,
};
const TEN_STEPS = 10;

describe('FoodAddScreen', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: NOW, doNotFake: ['setTimeout', 'clearTimeout', 'setImmediate', 'clearImmediate', 'nextTick', 'queueMicrotask', 'setInterval', 'clearInterval'] });
    signInTestSession();
  });

  afterEach(() => jest.useRealTimers());

  it('searches once typing pauses, previews the portion in a grams sheet and adds it for today', async () => {
    const requests = stubFetch((request) => {
      if (request.path === '/v1/me') return { body: profile };
      if (request.path.startsWith('/v1/foods/search')) return { body: { items: [buckwheat] } };
      const body = request.body as { id: string; grams: number };
      return {
        status: 201,
        body: { ...body, date: TODAY, source: 'generic', foodId: buckwheat.id, name: 'Buckwheat', brand: null, per100: buckwheat.values, totals: buckwheat.values, meal: 'lunch', createdAt: NOW.toISOString() },
      };
    });
    await renderWithApi(<FoodAddScreen />);

    expect(await screen.findByText('Lunch')).toBeTruthy();
    await fireEvent.changeText(await screen.findByLabelText('Find a food'), 'b');
    await fireEvent.changeText(screen.getByLabelText('Find a food'), 'buck');
    await fireEvent.press(await screen.findByText('Buckwheat'));
    expect(requests.filter((request) => request.path.startsWith('/v1/foods/search'))).toHaveLength(1);

    for (let press = 0; press < TEN_STEPS; press += 1) {
      await fireEvent.press(screen.getByRole('button', { name: 'More grams' }));
    }
    expect(screen.getByDisplayValue('200')).toBeTruthy();
    expect(screen.getByText('686 kcal · P 26.6 · F 6.8 · C 143')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Add to “Lunch”' }));

    await waitFor(() => expect(requests.some((request) => request.method === 'POST')).toBe(true));
    const post = requests.find((request) => request.method === 'POST');
    expect(post?.path).toBe('/v1/client/food-entries');
    expect(post?.body).toMatchObject({ date: TODAY, source: 'generic', foodId: buckwheat.id, grams: 200, meal: 'lunch' });
  });

  it('takes typed grams with a comma and blocks the add button for grams out of range', async () => {
    const requests = stubFetch((request) => {
      if (request.path === '/v1/me') return { body: profile };
      if (request.path.startsWith('/v1/foods/search')) return { body: { items: [buckwheat] } };
      const body = request.body as { id: string; grams: number };
      return {
        status: 201,
        body: { ...body, date: TODAY, source: 'generic', foodId: buckwheat.id, name: 'Buckwheat', brand: null, per100: buckwheat.values, totals: buckwheat.values, meal: 'lunch', createdAt: NOW.toISOString() },
      };
    });
    await renderWithApi(<FoodAddScreen />);
    await fireEvent.changeText(await screen.findByLabelText('Find a food'), 'buck');
    await fireEvent.press(await screen.findByText('Buckwheat'));

    await fireEvent.changeText(screen.getByLabelText('Grams'), '6000');
    expect(screen.getByText('Enter grams from 0.1 to 5,000')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Add to “Lunch”' }).props.accessibilityState).toEqual(expect.objectContaining({ disabled: true }));

    await fireEvent.changeText(screen.getByLabelText('Grams'), '150,5');
    await fireEvent.press(screen.getByRole('button', { name: 'Add to “Lunch”' }));
    await waitFor(() => expect(requests.find((request) => request.method === 'POST')?.body).toMatchObject({ grams: 150.5 }));
  });
});
