import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { t } from '../i18n';

// Local notifications only (ADR 0018): no push token is asked for, nothing leaves the phone.
const CHANNEL_ID = 'workout-reminders';

export const remindersSupported = true;

// True when the phone lets the app notify; asks only if the person has not answered yet.
export async function allowReminders(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
}

// The app schedules nothing else, so all pending notifications are its reminders.
export const cancelReminders = (): Promise<void> => Notifications.cancelAllScheduledNotificationsAsync();

// Replaces every pending reminder. The text is generic: nothing about the workout or health shows on the lock screen.
export async function scheduleReminders(instants: readonly Date[]): Promise<void> {
  await cancelReminders();
  if (instants.length === 0 || !(await Notifications.getPermissionsAsync()).granted) return;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: t('reminders.channel'),
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  await Promise.all(
    instants.map((date) =>
      Notifications.scheduleNotificationAsync({
        content: { title: t('reminders.title') },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: CHANNEL_ID },
      }),
    ),
  );
}
