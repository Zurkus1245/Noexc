import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { Button, ErrorBanner, Text, spacing } from '@noexcuse/ui';
import { PLAN_LIMITS, type Plan } from '@noexcuse/contracts';
import { useEffect, useRef, useState } from 'react';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { EditConflict } from '../../../shared/components/EditConflict';
import { isVersionConflictError } from '../../../shared/api/api-error';
import { t } from '../../../shared/i18n';
import { usePutPlan } from '../hooks/useCoachPlan';
import {
  PlanFormSchema,
  fromPlan,
  isSameContent,
  newBlock,
  type BlockPath,
  type PlanFormOutput,
  type PlanFormValues,
} from '../lib/plan-form';
import { planChanges } from '../lib/plan-changes';
import { useUndoRemove } from '../lib/undo-remove';
import { BlockEditor } from './BlockEditor';
import { UndoRow } from './UndoRow';

interface PlanEditorProps {
  readonly clientId: string;
  readonly plan: Plan;
  readonly onReload: () => void;
}

// The loaded plan is the form baseline. A newer version replaces an untouched form; over unsaved edits it is a conflict
// the coach resolves (EditConflict).
export function PlanEditor({ clientId, plan, onReload }: PlanEditorProps) {
  const router = useRouter();
  const save = usePutPlan(clientId);
  const [showCheckFields, setShowCheckFields] = useState(false);
  const form = useForm<PlanFormValues, unknown, PlanFormOutput>({
    resolver: zodResolver(PlanFormSchema),
    defaultValues: fromPlan(plan),
  });
  const { reset } = form;
  const { isDirty } = form.formState;
  const blocks = useFieldArray({ control: form.control, name: 'content.blocks' });
  const undo = useUndoRemove(useWatch({ control: form.control, name: 'content.blocks' }), blocks.remove, blocks.insert);
  const blockLimitReached = blocks.fields.length >= PLAN_LIMITS.blocksMax;
  const baseVersion = useWatch({ control: form.control, name: 'baseVersion' });
  // The content the edits started from, to tell what a newer version changed.
  const base = useRef(plan);
  const outdated = isDirty && !save.isPending && plan.version !== baseVersion;
  const isSaved = save.isSuccess && !isDirty;
  const hasWorkouts = plan.content.blocks.some((block) => block.workouts.length > 0);

  const startFrom = (next: Plan) => {
    base.current = next;
    undo.clear();
    reset(fromPlan(next));
  };

  // Keyed by version: a refetch of the same version changes nothing, and a newer one never wipes unsaved edits.
  // A save whose answer was lost comes back as a newer version equal to the draft: that is no conflict.
  useEffect(() => {
    if (!isDirty || isSameContent(form.getValues(), plan)) startFrom(plan);
  }, [plan.version, isDirty, reset]);

  const submit = form.handleSubmit(
    (body) => {
      setShowCheckFields(false);
      save.mutate(body, {
        onSuccess: startFrom,
        // Loads the version that won, so the choice between the two can be shown.
        onError: (error) => {
          if (isVersionConflictError(error)) onReload();
        },
      });
    },
    () => setShowCheckFields(true),
  );

  const keepMine = () => {
    form.setValue('baseVersion', plan.version);
    void submit();
  };

  const takeCurrent = () => {
    save.reset();
    startFrom(plan);
  };

  const conflicted = save.isError && isVersionConflictError(save.error);

  return (
    <>
      {showCheckFields ? <ErrorBanner message={t('plan.checkFields')} /> : null}
      {save.isError && !outdated ? <ApiErrorBanner error={save.error} /> : null}
      {/* The winning version is not loaded yet, for example because the network dropped after the conflict. */}
      {conflicted && !outdated ? <Button label={t('plan.reload')} variant="secondary" onPress={onReload} /> : null}
      {outdated ? (
        <EditConflict
          baseVersion={baseVersion}
          currentVersion={plan.version}
          changes={planChanges(base.current.content, plan.content)}
          saving={save.isPending}
          onKeepMine={keepMine}
          onTakeCurrent={takeCurrent}
        />
      ) : null}
      {blocks.fields.length === 0 ? <Text tone="muted">{t('plan.empty')}</Text> : null}
      {blocks.fields.map((block, index) => (
        <View key={block.id} style={styles.actions}>
          {undo.removedAt === index ? <UndoRow message={t('plan.blockRemoved')} onUndo={undo.undo} /> : null}
          <BlockEditor control={form.control} path={`content.blocks.${index}` as BlockPath} onRemove={() => undo.remove(index)} />
        </View>
      ))}
      {undo.removedAt === blocks.fields.length ? <UndoRow message={t('plan.blockRemoved')} onUndo={undo.undo} /> : null}
      <View style={styles.actions}>
        <Button
          label={t('plan.addBlock')}
          variant="secondary"
          disabled={blockLimitReached}
          onPress={() => blocks.append(newBlock())}
        />
        <Button
          label={t('plan.save')}
          loading={save.isPending}
          disabled={!isDirty || outdated}
          onPress={() => void submit()}
        />
        {isSaved ? (
          <Text variant="label" accessibilityLiveRegion="polite">
            {t('plan.saved', { version: String(plan.version) })}
          </Text>
        ) : null}
        {isSaved && hasWorkouts ? (
          <>
            <Text tone="muted">{t('plan.assignHint')}</Text>
            <Button
              label={t('plan.assignToCalendar')}
              variant="secondary"
              onPress={() => router.push({ pathname: '/clients/[clientId]/calendar', params: { clientId } })}
            />
          </>
        ) : null}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  actions: { gap: spacing.sm },
});
