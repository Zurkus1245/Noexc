import { zodResolver } from '@hookform/resolvers/zod';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, Card, Screen, ScreenHeader, Text, spacing } from '@noexcuse/ui';
import type { ClientNutritionResponse, LocalDate, NutritionDay } from '@noexcuse/contracts';
import { addDays, isBelowMinKcal } from '@noexcuse/domain';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { LoadingView } from '../../../shared/components/LoadingView';
import { MacroFields } from '../../../shared/components/MacroFields';
import { confirm, confirmLowKcal } from '../../../shared/components/confirm';
import { macroFormSchema, macroFormValues, macroLine, toMacroValues, type MacroFormValues } from '../../../shared/forms/macro-form';
import { t } from '../../../shared/i18n';
import { MyTodayGate } from '../../account/components/MyTodayGate';
import { FoodLog } from '../components/FoodLog';
import { useDeleteNutritionDay, useMyNutrition, useSaveNutritionDay } from '../hooks/useHealthRecords';

const HISTORY_DAYS = 7;

export function NutritionScreen() {
  return <MyTodayGate>{(today) => <Nutrition today={today} />}</MyTodayGate>;
}

function Nutrition({ today }: { readonly today: LocalDate }) {
  const router = useRouter();
  const nutrition = useMyNutrition({ from: addDays(today, 1 - HISTORY_DAYS), to: today });

  // The coach may change the target while the app is elsewhere: each focus refetches.
  useFocusEffect(
    useCallback(() => {
      void nutrition.refetch();
    }, [nutrition.refetch]),
  );

  if (nutrition.isError) {
    return (
      <Screen>
        <ApiErrorBanner error={nutrition.error} onRetry={() => void nutrition.refetch()} />
      </Screen>
    );
  }
  if (nutrition.data === undefined) return <LoadingView />;

  const todayRecord = nutrition.data.days.find((day) => day.date === today) ?? null;
  return (
    <Screen scroll>
      <ScreenHeader title={t('nutrition.title')} />
      <TargetCard data={nutrition.data} />
      <FoodLog entries={nutrition.data.entries.filter((entry) => entry.date === today)} />
      <Button label={t('food.addTitle')} onPress={() => router.push('/food-add')} />
      {/* Remounts when the stored record changes, so the form always starts from the server's value. */}
      <DayForm key={todayRecord?.updatedAt ?? 'new'} date={today} record={todayRecord} threshold={nutrition.data.minKcalWarning} />
      <History days={nutrition.data.days} />
    </Screen>
  );
}

function TargetCard({ data }: { readonly data: ClientNutritionResponse }) {
  const target = data.targets[0];
  if (target === undefined) {
    return (
      <Card variant="outline">
        <Text tone="muted">{t('nutrition.noCoach')}</Text>
      </Card>
    );
  }
  if (target.content === null) {
    return (
      <Card variant="outline">
        <Text tone="muted">{t('nutrition.noTarget')}</Text>
      </Card>
    );
  }
  return (
    <Card>
      <Text variant="label" tone="muted">
        {t('nutrition.target', { version: String(target.version) })}
      </Text>
      <Text variant="heading">{macroLine(target.content)}</Text>
      {target.content.text === null ? null : <Text>{target.content.text}</Text>}
    </Card>
  );
}

interface DayFormProps {
  readonly date: LocalDate;
  readonly record: NutritionDay | null;
  readonly threshold: number | null;
}

function DayForm({ date, record, threshold }: DayFormProps) {
  const save = useSaveNutritionDay();
  const remove = useDeleteNutritionDay();
  const form = useForm<MacroFormValues>({ resolver: zodResolver(macroFormSchema('day')), defaultValues: macroFormValues(record) });

  const submit = form.handleSubmit(async (formValues) => {
    const values = toMacroValues(formValues);
    if (threshold !== null && isBelowMinKcal(values.kcal, threshold) && !(await confirmLowKcal(threshold))) return;
    save.mutate({ date, values });
  });

  const deleteRecord = async () => {
    if (await confirm({ title: 'progress.deleteTitle', body: t('progress.deleteBody', { date }), confirm: 'common.delete', destructive: true })) {
      remove.mutate(date);
    }
  };

  return (
    <Card>
      <Text variant="heading">{t('nutrition.today')}</Text>
      <MacroFields control={form.control} limits="day" />
      {save.isError ? <ApiErrorBanner error={save.error} /> : null}
      {remove.isError ? <ApiErrorBanner error={remove.error} /> : null}
      {save.isSuccess ? (
        <Text tone="muted" accessibilityLiveRegion="polite">
          {t('common.saved')}
        </Text>
      ) : null}
      <View style={styles.actions}>
        <Button label={t('common.save')} loading={save.isPending} onPress={() => void submit()} style={styles.action} />
        {record === null ? null : (
          <Button label={t('common.delete')} variant="danger" loading={remove.isPending} onPress={() => void deleteRecord()} style={styles.action} />
        )}
      </View>
    </Card>
  );
}

function History({ days }: { readonly days: readonly NutritionDay[] }) {
  return (
    <Card variant="outline">
      <Text variant="heading">{t('nutrition.history')}</Text>
      {days.length === 0 ? <Text tone="muted">{t('nutrition.noDays')}</Text> : null}
      {[...days].reverse().map((day) => (
        <Text key={day.date}>{`${day.date} · ${macroLine(day)}`}</Text>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: spacing.sm },
  action: { flex: 1 },
});
