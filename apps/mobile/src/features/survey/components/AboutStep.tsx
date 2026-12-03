import type { LocalDate, Sex } from '@noexcuse/contracts';
import { OptionCard, Text, TextField, spacing } from '@noexcuse/ui';
import { StyleSheet, View } from 'react-native';
import { t, type MessageKey } from '../../../shared/i18n';
import { ageStatus, birthDateOf, type SurveyDraft } from '../lib/survey-draft';

const SEX_OPTIONS: readonly { readonly value: Sex; readonly labelKey: MessageKey }[] = [
  { value: 'female', labelKey: 'survey.female' },
  { value: 'male', labelKey: 'survey.male' },
];
const DATE_PART_MAX_LENGTH = { day: 2, month: 2, year: 4 } as const;
const DIGITS = /\D/g;

interface AboutStepProps {
  readonly draft: SurveyDraft;
  readonly today: LocalDate;
  readonly onChange: (patch: Partial<SurveyDraft>) => void;
}

// Date of birth and sex for the norm. Under 18 (or over 95) the answer is shown and Next stays blocked.
export function AboutStep({ draft, today, onChange }: AboutStepProps) {
  const birthDate = birthDateOf(draft);
  const age = birthDate === null ? null : ageStatus(birthDate, today);
  const dateInvalid = birthDate === null && draft.year.length === DATE_PART_MAX_LENGTH.year;

  return (
    <View style={styles.column}>
      <Text variant="heading" accessibilityRole="header">
        {t('survey.aboutTitle')}
      </Text>
      <Text variant="label">{t('survey.birthDate')}</Text>
      <View style={styles.dateRow}>
        <View style={styles.dayField}>
          <TextField
            label={t('survey.dayPlaceholder')}
            placeholder={t('survey.dayPlaceholder')}
            keyboardType="number-pad"
            maxLength={DATE_PART_MAX_LENGTH.day}
            value={draft.day}
            onChangeText={(day) => onChange({ day: day.replace(DIGITS, '').slice(0, DATE_PART_MAX_LENGTH.day) })}
          />
        </View>
        <View style={styles.dayField}>
          <TextField
            label={t('survey.monthPlaceholder')}
            placeholder={t('survey.monthPlaceholder')}
            keyboardType="number-pad"
            maxLength={DATE_PART_MAX_LENGTH.month}
            value={draft.month}
            onChangeText={(month) => onChange({ month: month.replace(DIGITS, '').slice(0, DATE_PART_MAX_LENGTH.month) })}
          />
        </View>
        <View style={styles.yearField}>
          <TextField
            label={t('survey.yearPlaceholder')}
            placeholder={t('survey.yearPlaceholder')}
            keyboardType="number-pad"
            maxLength={DATE_PART_MAX_LENGTH.year}
            value={draft.year}
            onChangeText={(year) => onChange({ year: year.replace(DIGITS, '').slice(0, DATE_PART_MAX_LENGTH.year) })}
          />
        </View>
      </View>
      <Text variant="caption" tone={age !== null && !age.adult ? 'danger' : 'muted'} accessibilityLiveRegion="polite">
        {age === null ? (dateInvalid ? t('survey.dateInvalid') : '') : age.adult ? t('survey.ageHint', { age: String(age.age) }) : t('survey.ageOut')}
      </Text>

      <Text variant="label">{t('survey.sexTitle')}</Text>
      <View accessibilityRole="radiogroup" style={styles.options}>
        {SEX_OPTIONS.map((option) => (
          <OptionCard
            key={option.value}
            label={t(option.labelKey)}
            selected={draft.sex === option.value}
            onPress={() => onChange({ sex: option.value })}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  column: { gap: spacing.md },
  dateRow: { flexDirection: 'row', gap: spacing.sm },
  dayField: { flex: 1 },
  yearField: { flex: 1.6 },
  options: { gap: spacing.sm },
});
