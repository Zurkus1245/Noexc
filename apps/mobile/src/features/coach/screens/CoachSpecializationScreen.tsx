import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Screen, ScreenHeader, Stepper, Text, spacing } from '@noexcuse/ui';
import {
  COACH_EXPERIENCE_MAX_YEARS,
  COACH_SPECIALIZATIONS,
  COACH_SPECIALIZATIONS_MAX,
  type CoachProfile,
  type CoachProfileView,
  type CoachSpecialization,
  CoachProfileSchema,
} from '@noexcuse/contracts';
import { useForm } from 'react-hook-form';
import { blockingError } from '../../../shared/api/api-error';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { LoadingView } from '../../../shared/components/LoadingView';
import { t } from '../../../shared/i18n';
import { useMe } from '../../account/hooks/useMe';
import { useSaveCoachProfile } from '../hooks/useCoachProfile';
import { SPECIALIZATION_LABEL, knownSpecializations } from '../lib/specialization-labels';

const EXPERIENCE_STEP = 1;

// Prototype t-spec: up to three directions and the years of experience. Shown after a coach's profile is created
// (onboarding) and from the coach profile to edit it. Both paths save the same contract object.
export function CoachSpecializationScreen() {
  const router = useRouter();
  const { onboarding } = useLocalSearchParams<{ onboarding?: string }>();
  const me = useMe(true);
  const onDone = () => (onboarding === 'true' ? router.replace('/') : router.back());

  if (me.data === undefined) {
    return blockingError(me) !== null ? (
      <Screen>
        <ApiErrorBanner error={me.error} onRetry={() => void me.refetch()} />
      </Screen>
    ) : (
      <LoadingView />
    );
  }
  return <SpecializationForm initial={me.data.coachProfile ?? null} onDone={onDone} />;
}

function SpecializationForm({ initial, onDone }: { readonly initial: CoachProfileView | null; readonly onDone: () => void }) {
  const save = useSaveCoachProfile();
  const form = useForm<CoachProfile>({
    resolver: zodResolver(CoachProfileSchema),
    defaultValues: { specializations: knownSpecializations(initial?.specializations ?? []), experienceYears: initial?.experienceYears ?? 0 },
  });
  const specializations = form.watch('specializations');
  const experience = form.watch('experienceYears');
  const atLimit = specializations.length >= COACH_SPECIALIZATIONS_MAX;

  const toggle = (value: CoachSpecialization) => {
    if (specializations.includes(value)) {
      form.setValue('specializations', specializations.filter((item) => item !== value), { shouldValidate: true });
    } else if (!atLimit) {
      form.setValue('specializations', [...specializations, value], { shouldValidate: true });
    }
  };
  const setExperience = (years: number) => form.setValue('experienceYears', years, { shouldValidate: true });
  const submit = form.handleSubmit((profile) => save.mutate(profile, { onSuccess: onDone }));

  return (
    <Screen scroll>
      <ScreenHeader title={t('coachProfile.title')} />
      <Text tone="muted">{t('coachProfile.hint')}</Text>
      <Text variant="caption" tone="muted">
        {t('coachProfile.selected', { count: String(specializations.length) })}
      </Text>
      <View style={styles.chips}>
        {COACH_SPECIALIZATIONS.map((value) => (
          <Chip key={value} label={t(SPECIALIZATION_LABEL[value])} selected={specializations.includes(value)} onPress={() => toggle(value)} />
        ))}
      </View>
      {atLimit ? (
        <Text variant="caption" tone="muted">
          {t('coachProfile.maxReached')}
        </Text>
      ) : null}
      <Card>
        <View style={styles.experience}>
          <View style={styles.experienceText}>
            <Text variant="label">{t('coachProfile.experience')}</Text>
            <Text variant="caption" tone="muted">
              {t('coachProfile.experienceHint')}
            </Text>
          </View>
          <Stepper
            value={String(experience)}
            unit={t('coachProfile.yearsUnit')}
            decrementLabel={t('coach.decrease', { label: t('coachProfile.experience') })}
            incrementLabel={t('coach.increase', { label: t('coachProfile.experience') })}
            onDecrement={() => setExperience(Math.max(0, experience - EXPERIENCE_STEP))}
            onIncrement={() => setExperience(Math.min(COACH_EXPERIENCE_MAX_YEARS, experience + EXPERIENCE_STEP))}
          />
        </View>
      </Card>
      {save.isError ? <ApiErrorBanner error={save.error} onRetry={() => void submit()} /> : null}
      <Button
        label={t('coachProfile.save')}
        loading={save.isPending}
        disabled={specializations.length === 0}
        onPress={() => void submit()}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  experience: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  experienceText: { flex: 1, gap: spacing.xxs },
});
