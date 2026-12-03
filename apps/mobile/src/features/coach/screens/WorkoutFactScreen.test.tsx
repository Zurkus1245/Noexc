import { screen } from '@testing-library/react-native';
import { CLIENT_ID, USER_ID, renderWithApi, signInTestSession, stubFetch } from '../../../shared/test/api-harness';
import { WorkoutFactScreen } from './WorkoutFactScreen';

const LOG_ID = '66666666-6666-4666-8666-666666666666';
const EXERCISE_KEY = '55555555-5555-4555-8555-555555555555';
const WORKOUT_KEY = '44444444-4444-4444-8444-444444444444';

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'en' }],
  getCalendars: () => [{ timeZone: 'Europe/Berlin' }],
}));

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({
    clientId: '22222222-2222-4222-8222-222222222222',
    logId: '66666666-6666-4666-8666-666666666666',
  }),
}));

const set = (setIndex: number, weightKg: number) => ({
  id: `00000000-0000-4000-8000-00000000000${setIndex}`,
  exerciseKey: EXERCISE_KEY,
  setIndex,
  reps: 8,
  weightKg,
  loggedAt: '2026-11-18T11:05:00.000Z',
});

const log = {
  id: LOG_ID,
  linkId: USER_ID,
  clientId: CLIENT_ID,
  calendarEntryId: null,
  date: '2026-11-18',
  workoutKey: WORKOUT_KEY,
  planVersion: 5,
  blockTitle: 'Strength',
  workout: {
    key: WORKOUT_KEY,
    title: 'Leg day',
    exercises: [{ key: EXERCISE_KEY, name: 'Back squat', sets: 3, repsMin: 8, repsMax: 8, weightKg: 60, restSec: 90, note: null }],
  },
  status: 'completed',
  sets: [set(1, 55), set(2, 60), set(4, 50)],
  report: { rpe: 9, wellbeing: 'tired', comment: 'Knee felt fine' },
  summary: { totalSets: 3, plannedSets: 3, volumeKg: 1320 },
  startedAt: '2026-11-18T11:00:00.000Z',
  completedAt: '2026-11-18T11:40:00.000Z',
  planChangedSince: true,
  records: [],
};

describe('WorkoutFactScreen', () => {
  beforeEach(() => {
    signInTestSession();
  });

  it('shows plan against fact per set, the deviation, extra sets, the report, and the plan-changed label', async () => {
    const requests = stubFetch(() => ({ body: log }));
    await renderWithApi(<WorkoutFactScreen />);

    expect(await screen.findByText('Leg day')).toBeTruthy();
    expect(screen.getByText('Plan changed after this workout (done on version 5)')).toBeTruthy();
    expect(screen.getByText('Set 1: plan 8 × 60 kg / fact 8 × 55 kg · -5 kg vs plan')).toBeTruthy();
    expect(screen.getByText('Set 2: plan 8 × 60 kg / fact 8 × 60 kg')).toBeTruthy();
    expect(screen.getByText('Set 3: plan 8 × 60 kg / fact not marked')).toBeTruthy();
    expect(screen.getByText('Extra set 4: 8 × 50 kg')).toBeTruthy();
    expect(screen.getByText('RPE 9')).toBeTruthy();
    expect(screen.getByText('Tired')).toBeTruthy();
    expect(screen.getByText('Knee felt fine')).toBeTruthy();
    expect(requests[0]?.path).toBe(`/v1/coach/clients/${CLIENT_ID}/workout-logs/${LOG_ID}`);
  });
});
