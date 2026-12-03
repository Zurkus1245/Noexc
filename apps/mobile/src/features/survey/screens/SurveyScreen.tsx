import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Icon, ProgBar, Screen, TOUCH_TARGET_MIN_HEIGHT, Text, glass, radii, spacing } from '@noexcuse/ui';
import type { Goal, LocalDate, Level } from '@noexcuse/contracts';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { t } from '../../../shared/i18n';
import { useSession } from '../../../shared/session/session-store';
import { MyTodayGate } from '../../account/components/MyTodayGate';
import { AboutStep } from '../components/AboutStep';
import { BodyStep } from '../components/BodyStep';
import { ChoiceStep, type ChoiceOption } from '../components/ChoiceStep';
import { ScheduleStep } from '../components/ScheduleStep';
import { useSaveSurvey } from '../hooks/useSurvey';
import {
  EMPTY_DRAFT,
  STEPS,
  isStepComplete,
  nextStep,
  previousStep,
  toSurveyRequest,
  weightOf,
  type SurveyDraft,
  type SurveyStep,
} from '../lib/survey-draft';

const GOAL_OPTIONS: readonly ChoiceOption<Goal>[] = [
  { value: 'cut', labelKey: 'survey.goal.cut' },
  { value: 'bulk', labelKey: 'survey.goal.bulk' },
  { value: 'strength', labelKey: 'survey.goal.strength' },
  { value: 'keep', labelKey: 'survey.goal.keep' },
];

const LEVEL_OPTIONS: readonly ChoiceOption<Level>[] = [
  { value: 'new', labelKey: 'survey.level.new' },
  { value: 'mid', labelKey: 'survey.level.mid' },
  { value: 'pro', labelKey: 'survey.level.pro' },
];

// Route for a client who has consents but no survey (ADR 0014): one question per screen, the plan is created last.
// Not behind the account gate: the gate sends the client here, so it must render for a signed-in user alone.
export function SurveyScreen() {
  const token = useSession((state) => state.token);
  if (token === null) return <Redirect href="/sign-in" />;
  return <MyTodayGate>{(today) => <SurveyFlow today={today} />}</MyTodayGate>;
}

function SurveyFlow({ today }: { readonly today: LocalDate }) {
  const router = useRouter();
  const save = useSaveSurvey();
  const [draft, setDraft] = useState<SurveyDraft>(EMPTY_DRAFT);
  const [step, setStep] = useState<SurveyStep>(STEPS[0]);
  const position = STEPS.indexOf(step);
  const complete = isStepComplete(step, draft, today);
  const back = previousStep(step);

  const onChange = (patch: Partial<SurveyDraft>) => setDraft((previous) => ({ ...previous, ...patch }));

  const submit = () => {
    const survey = toSurveyRequest(draft, today);
    const weightKg = weightOf(draft);
    if (survey === null || weightKg === null) return;
    save.mutate({ survey, weightKg, date: today }, { onSuccess: () => router.replace('/') });
  };

  const advance = () => {
    const next = nextStep(step);
    if (next !== null) setStep(next);
  };

  return (
    <Screen scroll>
      <View style={styles.header}>
        {back === null ? null : (
          <Pressable accessibilityRole="button" accessibilityLabel={t('common.back')} onPress={() => setStep(back)} style={styles.back}>
            <Icon name="back" />
          </Pressable>
        )}
        <ProgBar
          step={position + 1}
          total={STEPS.length}
          accessibilityLabel={t('survey.progress', { step: String(position + 1), total: String(STEPS.length) })}
        />
      </View>
      <View style={styles.body}>
        {step === 'about' ? <AboutStep draft={draft} today={today} onChange={onChange} /> : null}
        {step === 'body' ? <BodyStep draft={draft} onChange={onChange} /> : null}
        {step === 'goal' ? (
          <ChoiceStep title={t('survey.goalTitle')} options={GOAL_OPTIONS} selected={draft.goal} onSelect={(goal) => onChange({ goal })} />
        ) : null}
        {step === 'level' ? (
          <ChoiceStep title={t('survey.levelTitle')} options={LEVEL_OPTIONS} selected={draft.level} onSelect={(level) => onChange({ level })} />
        ) : null}
        {step === 'schedule' ? <ScheduleStep draft={draft} onChange={onChange} /> : null}
        {step === 'build' ? (
          <View style={styles.build}>
            <Text variant="title" accessibilityRole="header" style={styles.center}>
              {t('survey.buildTitle')}
            </Text>
            {save.isError ? <ApiErrorBanner error={save.error} onRetry={submit} /> : null}
          </View>
        ) : null}
      </View>
      <View style={styles.actions}>
        {step === 'build' ? (
          <Button label={t('survey.build')} disabled={!complete} loading={save.isPending} onPress={submit} />
        ) : (
          <Button label={t('entry.next')} disabled={!complete} onPress={advance} />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  // The row keeps its height on the first step, which has nothing to go back to.
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: TOUCH_TARGET_MIN_HEIGHT },
  back: {
    width: TOUCH_TARGET_MIN_HEIGHT,
    height: TOUCH_TARGET_MIN_HEIGHT,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    ...glass.surface,
  },
  body: { flex: 1, gap: spacing.lg, marginTop: spacing.lg },
  build: { gap: spacing.lg, paddingTop: spacing.xl },
  center: { textAlign: 'center' },
  actions: { gap: spacing.sm, marginTop: spacing.xl },
});
