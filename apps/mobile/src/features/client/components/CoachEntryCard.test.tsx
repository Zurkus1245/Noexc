import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import type { CalendarEntry } from '@noexcuse/contracts';
import { CLIENT_ID, USER_ID, renderWithApi, signInTestSession, stubFetch } from '../../../shared/test/api-harness';
import { CoachEntryCard } from './CoachEntryCard';

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'en' }],
  getCalendars: () => [{ timeZone: 'Europe/Berlin' }],
}));

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn(), navigate: jest.fn() }) }));

const TODAY = '2026-11-18';
const ENTRY_ID = '33333333-3333-4333-8333-333333333333';
const missed: CalendarEntry = {
  id: ENTRY_ID,
  linkId: USER_ID,
  clientId: CLIENT_ID,
  coachId: USER_ID,
  date: '2026-11-16',
  workoutKey: '44444444-4444-4444-8444-444444444444',
  blockTitle: null,
  workout: { key: '44444444-4444-4444-8444-444444444444', title: 'Leg day', exercises: [] },
  dayStatus: 'missed',
  log: null,
};

describe('CoachEntryCard', () => {
  beforeEach(() => signInTestSession());

  it('moves a missed coach workout of this week to today', async () => {
    const requests = stubFetch(() => ({ body: { ...missed, date: TODAY, dayStatus: 'not_marked' } }));
    await renderWithApi(<CoachEntryCard entry={missed} today={TODAY} isToday={false} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Move to today' }));

    await waitFor(() => expect(requests).toHaveLength(1));
    expect(requests[0]).toMatchObject({ method: 'PATCH', path: `/v1/client/calendar/${ENTRY_ID}`, body: { date: TODAY } });
  });

  it('offers no move for a done day', async () => {
    stubFetch(() => ({ body: {} }));
    await renderWithApi(<CoachEntryCard entry={{ ...missed, dayStatus: 'done' }} today={TODAY} isToday={false} />);

    expect(screen.queryByRole('button', { name: 'Move to today' })).toBeNull();
  });
});
