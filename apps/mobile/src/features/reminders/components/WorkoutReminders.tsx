import { useEffect } from 'react';
import { todayInTimeZone } from '@noexcuse/domain';
import { cancelReminders, remindersSupported, scheduleReminders } from '../../../shared/reminders/notifier';
import { trackReminders } from '../../../shared/reminders/reminder-status';
import { useMe } from '../../account/hooks/useMe';
import { useMyCalendar } from '../../client/hooks/useClientActions';
import { useSurvey } from '../../survey/hooks/useSurvey';
import { reminderInstants, reminderRange } from '../lib/reminder-plan';

// Keeps the phone's reminders in step with the switch (ADR 0018); renders nothing.
export function WorkoutReminders() {
  const me = useMe(remindersSupported).data;
  const enabled = me?.reminderEnabled === true;

  useEffect(() => {
    if (me !== undefined && !enabled) trackReminders(cancelReminders());
  }, [me, enabled]);

  if (!remindersSupported || me === undefined || !enabled) return null;
  return <ReminderScheduler timezone={me.timezone} />;
}

// Every refetch of the calendar or the survey (app start, return to the app, a change to the plan, the time or a
// started workout) schedules the next fourteen days again.
function ReminderScheduler({ timezone }: { timezone: string }) {
  const trainingTime = useSurvey(true).data?.trainingTime;
  const entries = useMyCalendar(reminderRange(todayInTimeZone(timezone, new Date()))).data?.items;

  useEffect(() => {
    if (trainingTime === undefined || entries === undefined) return;
    trackReminders(scheduleReminders(reminderInstants(entries, trainingTime, timezone, new Date())));
  }, [trainingTime, entries, timezone]);

  return null;
}
