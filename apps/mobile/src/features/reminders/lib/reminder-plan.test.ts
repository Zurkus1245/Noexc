import type { CalendarEntry } from '@noexcuse/contracts';
import { reminderInstants, reminderRange } from './reminder-plan';

const ZONE = 'Europe/Moscow';
const NOW = new Date('2026-12-08T09:00:00.000Z'); // 12:00 in Moscow

const entry = (date: string, overrides: Partial<CalendarEntry> = {}): CalendarEntry => ({
  id: '11111111-1111-4111-8111-111111111111',
  linkId: null,
  clientId: '22222222-2222-4222-8222-222222222222',
  coachId: null,
  date,
  workoutKey: '33333333-3333-4333-8333-333333333333',
  blockTitle: null,
  workout: null,
  dayStatus: 'not_marked',
  log: null,
  ...overrides,
});

const iso = (dates: Date[]) => dates.map((date) => date.toISOString());

describe('reminderInstants', () => {
  it('reminds an hour before the training time in the client zone, once per date', () => {
    const entries = [entry('2026-12-09'), entry('2026-12-09'), entry('2026-12-10')];

    expect(iso(reminderInstants(entries, '18:00', ZONE, NOW))).toEqual(['2026-12-09T14:00:00.000Z', '2026-12-10T14:00:00.000Z']);
  });

  it('skips a started workout, a paused date and a reminder already past', () => {
    const entries = [
      entry('2026-12-08'),
      entry('2026-12-09', { log: { id: '44444444-4444-4444-8444-444444444444', status: 'in_progress' } }),
      entry('2026-12-10', { dayStatus: 'paused' }),
    ];

    expect(reminderInstants(entries, '12:30', ZONE, NOW)).toEqual([]);
  });

  it('reminds on the evening before for a workout just after midnight', () => {
    expect(iso(reminderInstants([entry('2026-12-09')], '00:30', ZONE, NOW))).toEqual(['2026-12-08T20:30:00.000Z']);
  });
});

describe('reminderRange', () => {
  it('covers fourteen days from today', () => {
    expect(reminderRange('2026-12-08')).toEqual({ from: '2026-12-08', to: '2026-12-21' });
  });
});
