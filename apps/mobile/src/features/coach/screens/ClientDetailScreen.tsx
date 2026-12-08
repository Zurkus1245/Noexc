import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Avatar, Button, Card, Icon, ListRow, Screen, Segmented, Text, TOUCH_TARGET_MIN_HEIGHT, colors, spacing } from '@noexcuse/ui';
import { timeOfDayInTimeZone, todayInTimeZone, zonedInstant } from '@noexcuse/domain';
import { blockingError, isNotFoundError } from '../../../shared/api/api-error';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { LoadingView } from '../../../shared/components/LoadingView';
import { formatNumber } from '../../../shared/format/number';
import { t } from '../../../shared/i18n';
import { useMe } from '../../account/hooks/useMe';
import { statusLabelKey } from '../../../shared/i18n/link-status';
import { BodyEntriesCard } from '../components/BodyEntriesCard';
import { FlagBanner } from '../components/FlagBanner';
import { FlagSheet } from '../components/FlagSheet';
import { ManageClientSheet } from '../components/ManageClientSheet';
import { NutritionTargetCard } from '../components/NutritionTargetCard';
import { useCoachBody, useCoachClient } from '../hooks/useCoachActions';

type Section = 'plan' | 'food' | 'progress';

// The client's time is read in the client's zone; a coach elsewhere also sees it on their own clock, for today.
function trainingTimeLine(time: string, clientZone: string, today: string, coachZone: string | undefined): string {
  if (coachZone === undefined || coachZone === clientZone) return t('coachClient.trainingTime', { time });
  const coachTime = timeOfDayInTimeZone(zonedInstant(today, time, clientZone), coachZone);
  return coachTime === time ? t('coachClient.trainingTime', { time }) : t('coachClient.trainingTimeZoned', { time, coachTime });
}

// Prototype t-client: who the client is, then one section at a time — plan, nutrition, progress.
export function ClientDetailScreen() {
  const { clientId } = useLocalSearchParams<{ clientId: string }>();
  const router = useRouter();
  const detail = useCoachClient(clientId);
  const body = useCoachBody(clientId);
  const coachTimezone = useMe(true).data?.timezone;
  const [section, setSection] = useState<Section>('plan');
  const [manageOpen, setManageOpen] = useState(false);
  const [flagOpen, setFlagOpen] = useState(false);
  const goBack = () => router.back();

  if (blockingError(detail) !== null) {
    return (
      <Screen>
        {isNotFoundError(detail.error) ? (
          <Text tone="muted">{t('coach.detailGone')}</Text>
        ) : (
          <ApiErrorBanner error={detail.error} onRetry={() => void detail.refetch()} />
        )}
        <Button label={t('common.back')} variant="secondary" onPress={goBack} />
      </Screen>
    );
  }
  if (detail.data === undefined) return <LoadingView />;

  const { client, link } = detail.data;
  // Entries come newest first; the header shows the latest weigh-in, if any.
  const latestWeight = body.data?.items.find((entry) => entry.weightKg !== null)?.weightKg ?? null;
  const statusText = t(statusLabelKey(link.status));
  const subtitle = latestWeight === null ? statusText : `${statusText} · ${t('workout.kg', { value: formatNumber(latestWeight) })}`;
  const today = todayInTimeZone(client.timezone, new Date());
  const trainingTimeText = client.trainingTime === undefined ? null : trainingTimeLine(client.trainingTime, client.timezone, today, coachTimezone);
  return (
    <Screen scroll>
      <View style={styles.profile}>
        <Avatar name={client.displayName} size="lg" />
        <View style={styles.text}>
          <Text variant="title" accessibilityRole="header">
            {client.displayName}
          </Text>
          <Text variant="caption" tone="muted">
            {subtitle}
          </Text>
          {trainingTimeText === null ? null : (
            <Text variant="caption" tone="muted">
              {trainingTimeText}
            </Text>
          )}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('coach.manage')}
          onPress={() => setManageOpen(true)}
          hitSlop={spacing.sm}
          style={styles.more}
        >
          <Icon name="more" size={24} color={colors.text} />
        </Pressable>
      </View>
      {detail.data.flag === null ? null : <FlagBanner clientId={clientId} flag={detail.data.flag} />}
      <Segmented
        options={[
          { value: 'plan', label: t('coachClient.plan') },
          { value: 'food', label: t('coachClient.food') },
          { value: 'progress', label: t('coachClient.progress') },
        ]}
        value={section}
        onChange={setSection}
      />
      {section === 'plan' ? <PlanSection clientId={clientId} /> : null}
      {section === 'food' ? <NutritionTargetCard clientId={clientId} today={today} /> : null}
      {section === 'progress' ? <BodyEntriesCard clientId={clientId} today={today} /> : null}
      <ManageClientSheet
        visible={manageOpen}
        clientId={clientId}
        link={link}
        onClose={() => setManageOpen(false)}
        onFlag={() => {
          setManageOpen(false);
          setFlagOpen(true);
        }}
      />
      <FlagSheet visible={flagOpen} clientId={clientId} flag={detail.data.flag} onClose={() => setFlagOpen(false)} />
    </Screen>
  );
}

function PlanSection({ clientId }: { readonly clientId: string }) {
  const router = useRouter();
  const params = { clientId };
  return (
    <Card>
      <Button label={t('coachClient.editPlan')} onPress={() => router.push({ pathname: '/clients/[clientId]/plan', params })} />
      <ListRow
        title={t('coachCalendar.open')}
        divided
        onPress={() => router.push({ pathname: '/clients/[clientId]/calendar', params })}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  profile: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
  text: { flex: 1, gap: spacing.xxs },
  more: { width: TOUCH_TARGET_MIN_HEIGHT, height: TOUCH_TARGET_MIN_HEIGHT, alignItems: 'center', justifyContent: 'center' },
});
