import { Chip, Segmented, Text, spacing } from '@noexcuse/ui';
import { StyleSheet, View } from 'react-native';
import { t, type MessageKey } from '../../../shared/i18n';
import { TRAINING_TIMES, WEEKDAYS, toggleTrainingDay, type SurveyDraft } from '../lib/survey-draft';

const DAY_LABEL_KEY = {
  1: 'survey.day.1',
  2: 'survey.day.2',
  3: 'survey.day.3',
  4: 'survey.day.4',
  5: 'survey.day.5',
  6: 'survey.day.6',
  7: 'survey.day.7',
} as const satisfies Record<(typeof WEEKDAYS)[number], MessageKey>;

const TIME_OPTIONS = TRAINING_TIMES.map((time) => ({ value: time, label: time }));

interface ScheduleStepProps {
  readonly draft: SurveyDraft;
  readonly onChange: (patch: Partial<SurveyDraft>) => void;
}

// Training days (ISO weekdays, at least two) and the time of day. The number of days sets the activity factor.
export function ScheduleStep({ draft, onChange }: ScheduleStepProps) {
  const count = draft.trainingDays.length;
  return (
    <View style={styles.column}>
      <Text variant="title" accessibilityRole="header">
        {t('survey.scheduleTitle')}
      </Text>
      <View style={styles.days}>
        {WEEKDAYS.map((day) => (
          <Chip
            key={day}
            label={t(DAY_LABEL_KEY[day])}
            selected={draft.trainingDays.includes(day)}
            onPress={() => onChange({ trainingDays: toggleTrainingDay(draft.trainingDays, day) })}
          />
        ))}
      </View>
      <Text variant="caption" tone="muted">
        {count < 2 ? t('survey.minDays') : t('survey.daysCount', { count: String(count) })}
      </Text>
      <Text variant="label">{t('survey.time')}</Text>
      <Segmented options={TIME_OPTIONS} value={draft.trainingTime} onChange={(trainingTime) => onChange({ trainingTime })} />
    </View>
  );
}

const styles = StyleSheet.create({
  column: { gap: spacing.md },
  days: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.xs },
});
