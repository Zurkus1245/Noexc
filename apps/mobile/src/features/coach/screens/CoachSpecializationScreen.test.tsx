import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { CREATED_AT, USER_ID, renderWithApi, signInTestSession, stubFetch } from '../../../shared/test/api-harness';
import { CoachSpecializationScreen } from './CoachSpecializationScreen';

const mockBack = jest.fn();
const mockReplace = jest.fn();

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'en' }],
  getCalendars: () => [{ timeZone: 'Europe/Berlin' }],
}));

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({}),
  useRouter: () => ({ back: mockBack, replace: mockReplace, push: jest.fn() }),
}));

const PROFILE_PATH = '/v1/me/coach-profile';
const SAVE_LABEL = 'Save';
const coach = (coachProfile: unknown) => ({
  id: USER_ID,
  role: 'coach',
  displayName: 'Coach',
  timezone: 'Europe/Berlin',
  createdAt: CREATED_AT,
  coachProfile,
});

describe('CoachSpecializationScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    signInTestSession();
  });

  it('saves the chosen directions and experience, then goes back', async () => {
    const requests = stubFetch((request) => (request.method === 'PUT' ? { body: request.body } : { body: coach(null) }));
    await renderWithApi(<CoachSpecializationScreen />);

    await fireEvent.press(await screen.findByRole('button', { name: 'Strength' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Nutrition' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Increase Experience' }));
    await fireEvent.press(screen.getByRole('button', { name: SAVE_LABEL }));

    await waitFor(() => expect(mockBack).toHaveBeenCalledTimes(1));
    expect(requests.find((request) => request.method === 'PUT')).toMatchObject({
      path: PROFILE_PATH,
      body: { specializations: ['strength', 'nutrition'], experienceYears: 1 },
    });
  });

  it('refuses a fourth direction and says so', async () => {
    stubFetch(() => ({ body: coach(null) }));
    await renderWithApi(<CoachSpecializationScreen />);

    for (const name of ['Strength', 'Weight loss', 'Rehab']) await fireEvent.press(await screen.findByRole('button', { name }));
    await fireEvent.press(screen.getByRole('button', { name: 'Functional' }));

    expect(screen.getByRole('button', { name: 'Functional' }).props.accessibilityState).toMatchObject({ selected: false });
    expect(screen.getByText('Three directions at most')).toBeTruthy();
  });

  it('does not save without a direction', async () => {
    const requests = stubFetch(() => ({ body: coach(null) }));
    await renderWithApi(<CoachSpecializationScreen />);

    await fireEvent.press(await screen.findByRole('button', { name: SAVE_LABEL }));

    expect(requests.some((request) => request.method === 'PUT')).toBe(false);
  });

  it('starts from the saved profile', async () => {
    stubFetch(() => ({ body: coach({ specializations: ['rehab'], experienceYears: 4 }) }));
    await renderWithApi(<CoachSpecializationScreen />);

    expect(await screen.findByText('Selected 1 of 3')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Rehab' }).props.accessibilityState).toMatchObject({ selected: true });
  });
});
