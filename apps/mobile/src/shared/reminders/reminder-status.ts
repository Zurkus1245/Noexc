import { create } from 'zustand';

// Whether the last attempt to schedule or cancel reminders failed; the profile shows it next to the switch.
export const useReminderStatus = create<{ failed: boolean }>(() => ({ failed: false }));

export const trackReminders = (work: Promise<void>): void => {
  work.then(
    () => useReminderStatus.setState({ failed: false }),
    () => useReminderStatus.setState({ failed: true }),
  );
};
