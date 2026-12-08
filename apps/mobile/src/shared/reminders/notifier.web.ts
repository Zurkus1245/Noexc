// Browser preview (ADR 0012): no local notifications, so the reminder switch is hidden.
export const remindersSupported = false;
export const allowReminders = (): Promise<boolean> => Promise.resolve(false);
export const cancelReminders = (): Promise<void> => Promise.resolve();
export const scheduleReminders: (instants: readonly Date[]) => Promise<void> = () => Promise.resolve();
