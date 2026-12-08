import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Avatar, Button, Card, Text, spacing } from '@noexcuse/ui';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { useSetClientFlag } from '../hooks/useCoachActions';
import { useMoveCalendarEntry } from '../hooks/useCoachCalendar';
import type { TodayQueueItem } from '@noexcuse/contracts';
import { addDays, todayInTimeZone } from '@noexcuse/domain';
import { t } from '../../../shared/i18n';
import { ClientStatusPill } from './ClientStatusPill';

// A client who needs a reaction (prototype t-today card): why, and the action the status asks for.
export function QueueCard({ item }: { readonly item: TodayQueueItem }) {
  const router = useRouter();
  const params = { clientId: item.clientId };
  const action = primaryAction(item);
  const clearFlag = useSetClientFlag(item.clientId);
  const move = useMoveCalendarEntry(item.clientId);
  const missedEntryId = item.flag === null ? item.missedEntryId : null;
  return (
    <Card>
      <View style={styles.person}>
        <Avatar name={item.displayName} />
        <View style={styles.text}>
          <Text variant="label">{item.displayName}</Text>
          {item.clientStatus === 'missed' && item.since !== null ? (
            <Text variant="caption" tone="muted">
              {t('today.missedSince', { date: item.since })}
            </Text>
          ) : null}
          {item.flag === null ? null : (
            <>
              <Text variant="label">{item.flag}</Text>
              <Text variant="caption" tone="muted">
                {t('flag.todayHint')}
              </Text>
            </>
          )}
        </View>
        <ClientStatusPill status={item.clientStatus} />
      </View>
      {clearFlag.isError ? <ApiErrorBanner error={clearFlag.error} /> : null}
      {move.isError ? <ApiErrorBanner error={move.error} /> : null}
      <View style={styles.actions}>
        {missedEntryId !== null ? (
          <Button
            label={t('coachToday.moveTomorrow')}
            loading={move.isPending}
            // Tomorrow in the client's zone: that is the day the client sees.
            onPress={() => move.mutate({ entryId: missedEntryId, date: addDays(todayInTimeZone(item.timezone, new Date()), 1) })}
            style={styles.action}
          />
        ) : action === null ? null : (
          <Button label={t(action.label)} onPress={() => router.push({ pathname: action.pathname, params })} style={styles.action} />
        )}
        {item.flag === null ? (
          <Button
            label={t('today.open')}
            variant="secondary"
            onPress={() => router.push({ pathname: '/clients/[clientId]', params })}
            style={styles.action}
          />
        ) : (
          <Button
            label={t('flag.clearToday')}
            variant="secondary"
            loading={clearFlag.isPending}
            onPress={() => clearFlag.mutate(null)}
            style={styles.action}
          />
        )}
      </View>
    </Card>
  );
}

// The one thing the card asks for: the plan for a flag or someone waiting, the calendar for a missed workout.
function primaryAction(item: TodayQueueItem) {
  if (item.flag !== null) return { label: 'coachToday.openPlan', pathname: '/clients/[clientId]/plan' } as const;
  if (item.clientStatus === 'waiting_plan') return { label: 'coachToday.createPlan', pathname: '/clients/[clientId]/plan' } as const;
  if (item.clientStatus === 'missed') return { label: 'coachToday.openCalendar', pathname: '/clients/[clientId]/calendar' } as const;
  return null;
}

const styles = StyleSheet.create({
  person: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  text: { flex: 1, gap: spacing.xxs },
  actions: { flexDirection: 'row', gap: spacing.sm },
  action: { flex: 1 },
});
