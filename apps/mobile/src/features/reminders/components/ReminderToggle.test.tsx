import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { USER_ID, renderWithApi, signInTestSession, stubFetch } from '../../../shared/test/api-harness';
import { allowReminders } from '../../../shared/reminders/notifier';
import { ReminderToggle } from './ReminderToggle';

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'en' }],
  getCalendars: () => [{ timeZone: 'Europe/Berlin' }],
}));

const SWITCH_LABEL = 'Workout reminders';
const PREFERENCES_PATH = '/v1/me/preferences';
const profile = { id: USER_ID, role: 'client', displayName: 'Anna', timezone: 'Europe/Berlin', createdAt: '2026-11-02T10:00:00.000Z', showStreak: true, reminderEnabled: false };

const stub = () =>
  stubFetch((request) => (request.path === PREFERENCES_PATH ? { body: { ...profile, reminderEnabled: true } } : { body: profile }));

const enabledSwitch = async () => {
  await waitFor(() => expect(screen.getByRole('switch', { name: SWITCH_LABEL }).props.accessibilityState).toMatchObject({ disabled: false }));
  return screen.getByRole('switch', { name: SWITCH_LABEL });
};

describe('ReminderToggle', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    signInTestSession();
  });

  it('asks the phone first, then stores the switch on the server', async () => {
    const requests = stub();
    await renderWithApi(<ReminderToggle />);

    await fireEvent.press(await enabledSwitch());

    await waitFor(() => expect(screen.getByRole('switch', { name: SWITCH_LABEL }).props.accessibilityState).toMatchObject({ checked: true }));
    expect(allowReminders).toHaveBeenCalledTimes(1);
    expect(requests.find((request) => request.path === PREFERENCES_PATH)?.body).toEqual({ reminderEnabled: true });
  });

  it('leaves the switch off and explains when the phone refuses', async () => {
    jest.mocked(allowReminders).mockResolvedValueOnce(false);
    const requests = stub();
    await renderWithApi(<ReminderToggle />);

    await fireEvent.press(await enabledSwitch());

    expect(await screen.findByText(/Notifications are off/)).toBeTruthy();
    expect(requests.some((request) => request.path === PREFERENCES_PATH)).toBe(false);
    expect(screen.getByRole('switch', { name: SWITCH_LABEL }).props.accessibilityState).toMatchObject({ checked: false });
  });
});
