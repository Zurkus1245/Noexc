import { useState } from 'react';
import { ErrorBanner, ListRow, Toggle } from '@noexcuse/ui';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { t } from '../../../shared/i18n';
import { allowReminders, remindersSupported } from '../../../shared/reminders/notifier';
import { useReminderStatus } from '../../../shared/reminders/reminder-status';
import { useMe } from '../../account/hooks/useMe';
import { useUpdatePreferences } from '../../account/hooks/usePreferences';

// The phone is asked for permission only when the client turns reminders on (ADR 0018); a refusal leaves the switch off.
export function ReminderToggle() {
  const me = useMe(true).data;
  const preferences = useUpdatePreferences();
  const scheduleFailed = useReminderStatus((state) => state.failed);
  const [permission, setPermission] = useState<'denied' | 'failed' | null>(null);
  if (!remindersSupported) return null;

  const change = async (on: boolean) => {
    if (on) {
      const allowed = await allowReminders().catch(() => null);
      if (allowed !== true) {
        setPermission(allowed === null ? 'failed' : 'denied');
        return;
      }
    }
    setPermission(null);
    preferences.mutate({ reminderEnabled: on });
  };
  const failed = permission === 'failed' || (scheduleFailed && me?.reminderEnabled === true);

  return (
    <>
      {preferences.isError ? <ApiErrorBanner error={preferences.error} /> : null}
      {permission === 'denied' ? <ErrorBanner message={t('reminders.denied')} /> : null}
      {failed ? <ErrorBanner message={t('reminders.failed')} /> : null}
      <ListRow
        title={t('reminders.toggle')}
        subtitle={t('reminders.toggleHint')}
        trailing={
          <Toggle
            label={t('reminders.toggle')}
            value={me?.reminderEnabled === true}
            disabled={me === undefined || preferences.isPending}
            onChange={(on) => void change(on)}
          />
        }
      />
    </>
  );
}
