import { Text } from '@noexcuse/ui';
import { KCAL_PER_G, macroKcal } from '@noexcuse/domain';
import type { MacroFormValues } from '../forms/macro-form';
import { parseDecimal } from '../forms/number-input';
import { formatNumber } from '../format/number';
import { t, type MessageKey } from '../i18n';

type TypedMacros = Partial<Pick<MacroFormValues, 'proteinG' | 'fatG' | 'carbsG'>>;

// Each macro's grams times its Atwater factor, so the kcal of every line is next to its own grams.
const LINES: readonly { label: MessageKey; grams: 'proteinG' | 'fatG' | 'carbsG'; factor: number }[] = [
  { label: 'nutrition.kcalLine.protein', grams: 'proteinG', factor: KCAL_PER_G.protein },
  { label: 'nutrition.kcalLine.fat', grams: 'fatG', factor: KCAL_PER_G.fat },
  { label: 'nutrition.kcalLine.carbs', grams: 'carbsG', factor: KCAL_PER_G.carbs },
];

// A target's kcal from the typed grams: the total, then each macro as grams × kcal per gram = kcal.
export function TargetKcal({ values }: { readonly values: TypedMacros }) {
  const [proteinG, fatG, carbsG] = [values.proteinG, values.fatG, values.carbsG].map((value) => parseDecimal(value ?? ''));
  if (proteinG === undefined || fatG === undefined || carbsG === undefined || ![proteinG, fatG, carbsG].every(Number.isFinite)) return null;
  return (
    <>
      <Text variant="heading">{t('nutrition.targetKcal', { kcal: formatNumber(macroKcal({ proteinG, fatG, carbsG }), 0) })}</Text>
      {LINES.map(({ label, grams, factor }) => {
        const value = { proteinG, fatG, carbsG }[grams];
        return (
          <Text key={grams} variant="caption" tone="muted">
            {t(label, { grams: formatNumber(value, 1), factor: String(factor), kcal: formatNumber(value * factor, 0) })}
          </Text>
        );
      })}
    </>
  );
}
