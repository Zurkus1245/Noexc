import { zodResolver } from '@hookform/resolvers/zod';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, Card, Screen, ScreenHeader, Text, TextField, spacing } from '@noexcuse/ui';
import { BODY_MEASUREMENTS, type BodyEntry, type LocalDate } from '@noexcuse/contracts';
import { bodyDeltas, todayInTimeZone } from '@noexcuse/domain';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { BodyEntryRow, MEASUREMENT_LABELS } from '../../../shared/components/BodyEntryRow';
import { LoadingView } from '../../../shared/components/LoadingView';
import { confirm } from '../../../shared/components/confirm';
import { t } from '../../../shared/i18n';
import { useMe } from '../../account/hooks/useMe';
import { useBodyEntries, useDeleteBodyEntry, useProgressState, useSaveBodyEntry } from '../hooks/useHealthRecords';
import { bodyFormSchema, emptyBodyForm, toBodyValues, type BodyFormValues } from '../lib/body-form';

export function ProgressScreen() {
  const me = useMe(true);
  if (me.isError) {
    return (
      <Screen>
        <ApiErrorBanner error={me.error} onRetry={() => void me.refetch()} />
      </Screen>
    );
  }
  if (me.data === undefined) return <LoadingView />;
  return <Progress today={todayInTimeZone(me.data.timezone, new Date())} />;
}

function Progress({ today }: { readonly today: LocalDate }) {
  const state = useProgressState();
  const entries = useBodyEntries();
  const remove = useDeleteBodyEntry();
  const [formRun, setFormRun] = useState(0);

  useFocusEffect(
    useCallback(() => {
      void state.refetch();
    }, [state.refetch]),
  );

  const loaded = entries.data?.pages.flatMap((page) => page.items) ?? [];
  const deltas = bodyDeltas(loaded);

  const deleteEntry = async (entry: BodyEntry) => {
    if (await confirm({ title: 'progress.deleteTitle', body: t('progress.deleteBody', { date: entry.date }), confirm: 'common.delete', destructive: true })) {
      remove.mutate(entry.date);
    }
  };

  return (
    <Screen scroll>
      <ScreenHeader title={t('progress.title')} />
      {state.data === undefined ? null : (
        <Text tone="muted">{t(state.data.coachSeesHealthData ? 'progress.coachSees' : 'progress.coachHidden')}</Text>
      )}
      {state.isError ? <ApiErrorBanner error={state.error} onRetry={() => void state.refetch()} /> : null}
      <EntryForm key={formRun} today={today} existing={loaded} onSaved={() => setFormRun((run) => run + 1)} />
      <Card variant="outline">
        {entries.isError ? <ApiErrorBanner error={entries.error} onRetry={() => void entries.refetch()} /> : null}
        {entries.isPending ? <LoadingView /> : null}
        {entries.isSuccess && loaded.length === 0 ? <Text tone="muted">{t('progress.empty')}</Text> : null}
        {remove.isError ? <ApiErrorBanner error={remove.error} /> : null}
        {loaded.map((entry, index) => (
          <View key={entry.date}>
            <BodyEntryRow entry={entry} deltas={deltas[index] ?? emptyDeltas} />
            <Button label={t('common.delete')} variant="secondary" disabled={remove.isPending} onPress={() => void deleteEntry(entry)} />
          </View>
        ))}
        {entries.hasNextPage ? (
          <Button label={t('coach.loadMore')} variant="secondary" loading={entries.isFetchingNextPage} onPress={() => void entries.fetchNextPage()} />
        ) : null}
      </Card>
    </Screen>
  );
}

const emptyDeltas = Object.fromEntries(BODY_MEASUREMENTS.map((key) => [key, null])) as ReturnType<typeof bodyDeltas>[number];

interface EntryFormProps {
  readonly today: LocalDate;
  readonly existing: readonly BodyEntry[];
  readonly onSaved: () => void;
}

// Saving a date that already has an entry replaces it, after an explicit confirmation (FR-PROG-101).
function EntryForm({ today, existing, onSaved }: EntryFormProps) {
  const save = useSaveBodyEntry();
  const form = useForm<BodyFormValues>({ resolver: zodResolver(bodyFormSchema(today)), defaultValues: emptyBodyForm(today) });

  const submit = form.handleSubmit(async (values) => {
    const taken = existing.some((entry) => entry.date === values.date);
    if (taken && !(await confirm({ title: 'progress.replaceTitle', body: t('progress.replaceBody', { date: values.date }), confirm: 'progress.replace' }))) {
      return;
    }
    save.mutate({ date: values.date, values: toBodyValues(values) }, { onSuccess: onSaved });
  });

  return (
    <Card>
      <Controller
        control={form.control}
        name="date"
        render={({ field, fieldState }) => (
          <TextField
            label={t('progress.date')}
            value={field.value}
            onChangeText={field.onChange}
            error={fieldState.error === undefined ? undefined : t('progress.invalidDate')}
          />
        )}
      />
      {BODY_MEASUREMENTS.map((key) => (
        <Controller
          key={key}
          control={form.control}
          name={key}
          render={({ field, fieldState }) => (
            <TextField
              label={t(MEASUREMENT_LABELS[key])}
              value={field.value}
              onChangeText={field.onChange}
              keyboardType="decimal-pad"
              error={fieldError(key, fieldState.error?.message)}
            />
          )}
        />
      ))}
      {save.isError ? <ApiErrorBanner error={save.error} /> : null}
      <View style={styles.actions}>
        <Button label={t('common.save')} loading={save.isPending} onPress={() => void submit()} style={styles.action} />
      </View>
    </Card>
  );
}

function fieldError(key: (typeof BODY_MEASUREMENTS)[number], message: string | undefined): string | undefined {
  if (message === undefined) return undefined;
  if (message === 'atLeastOne') return t('progress.atLeastOne');
  return t(key === 'weightKg' ? 'progress.invalidWeight' : 'progress.invalidCm');
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: spacing.sm },
  action: { flex: 1 },
});
