import { Text, TextField, spacing } from '@noexcuse/ui';
import { StyleSheet, View } from 'react-native';
import { isBlank } from '../../../shared/forms/number-input';
import { t } from '../../../shared/i18n';
import { heightOf, weightOf, type SurveyDraft } from '../lib/survey-draft';

const HEIGHT_MAX_LENGTH = 3;
const WEIGHT_MAX_LENGTH = 5;

interface BodyStepProps {
  readonly draft: SurveyDraft;
  readonly onChange: (patch: Partial<SurveyDraft>) => void;
}

// Height is stored on the survey; the weight becomes today's body entry (it drives the automatic norm).
export function BodyStep({ draft, onChange }: BodyStepProps) {
  const heightError = draft.height !== '' && heightOf(draft) === null;
  const weightError = !isBlank(draft.weight) && weightOf(draft) === null;

  return (
    <View style={styles.column}>
      <Text variant="heading" accessibilityRole="header">
        {t('survey.bodyTitle')}
      </Text>
      <TextField
        label={`${t('survey.height')}, ${t('survey.cm')}`}
        keyboardType="number-pad"
        maxLength={HEIGHT_MAX_LENGTH}
        value={draft.height}
        onChangeText={(height) => onChange({ height: height.replace(/\D/g, '').slice(0, HEIGHT_MAX_LENGTH) })}
        error={heightError ? t('survey.heightRange') : undefined}
      />
      <TextField
        label={`${t('survey.weight')}, ${t('survey.kg')}`}
        keyboardType="decimal-pad"
        maxLength={WEIGHT_MAX_LENGTH}
        value={draft.weight}
        onChangeText={(weight) => onChange({ weight: weight.replace(/[^0-9.,]/g, '').slice(0, WEIGHT_MAX_LENGTH) })}
        error={weightError ? t('survey.weightRange') : undefined}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  column: { gap: spacing.md },
});
