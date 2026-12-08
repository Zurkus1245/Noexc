import { Controller, type Control, type Path } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { TextField, spacing } from '@noexcuse/ui';
import { t, type MessageKey } from '../i18n';
import { macroMaxOf, type MacroFormValues, type MacroLimits } from '../forms/macro-form';

interface MacroFieldsProps<T extends MacroFormValues> {
  // The macro fields of any form that embeds them (client day, coach target with its text).
  readonly control: Control<T>;
  readonly limits: MacroLimits;
  readonly editable?: boolean;
  // false where kcal is derived from the macros (the coach target), so only grams are typed.
  readonly kcalField?: boolean;
}

const MACROS: readonly { name: 'proteinG' | 'fatG' | 'carbsG'; label: MessageKey }[] = [
  { name: 'proteinG', label: 'nutrition.protein' },
  { name: 'fatG', label: 'nutrition.fat' },
  { name: 'carbsG', label: 'nutrition.carbs' },
];

// Calories (unless derived) plus protein, fat and carbs; invalid input shows the localized range, never schema text.
export function MacroFields<T extends MacroFormValues>({ control, limits, editable = true, kcalField = true }: MacroFieldsProps<T>) {
  const macroError = t('nutrition.invalidMacro', { max: String(macroMaxOf(limits)) });
  return (
    <View style={styles.fields}>
      {kcalField ? (
        <Controller
          control={control}
          name={fieldName<T>('kcal')}
          render={({ field, fieldState }) => (
            <TextField
              label={t('nutrition.kcal')}
              value={String(field.value)}
              onChangeText={field.onChange}
              keyboardType="number-pad"
              editable={editable}
              error={fieldState.error === undefined ? undefined : t(limits === 'food' ? 'food.invalidKcal' : 'nutrition.invalidKcal')}
            />
          )}
        />
      ) : null}
      <View style={styles.row}>
        {MACROS.map((macro) => (
          <View key={macro.name} style={styles.cell}>
            <Controller
              control={control}
              name={fieldName<T>(macro.name)}
              render={({ field, fieldState }) => (
                <TextField
                  label={t(macro.label)}
                  value={String(field.value)}
                  onChangeText={field.onChange}
                  keyboardType="decimal-pad"
                  editable={editable}
                  error={fieldState.error === undefined ? undefined : macroError}
                />
              )}
            />
          </View>
        ))}
      </View>
    </View>
  );
}

// Every T extends MacroFormValues, so these keys are paths of T; TypeScript cannot prove that for a generic T.
const fieldName = <T extends MacroFormValues>(name: keyof MacroFormValues): Path<T> => name as Path<T>;

const styles = StyleSheet.create({
  fields: { gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm },
  cell: { flex: 1 },
});
