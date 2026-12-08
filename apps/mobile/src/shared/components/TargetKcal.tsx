import { Text } from '@noexcuse/ui';
import { KCAL_PER_G, macroKcal } from '@noexcuse/domain';
import type { MacroFormValues } from '../forms/macro-form';
import { parseDecimal } from '../forms/number-input';
import { formatNumber } from '../format/number';
import { t } from '../i18n';

type TypedMacros = Partial<Pick<MacroFormValues, 'proteinG' | 'fatG' | 'carbsG'>>;

// A target's kcal from the typed grams: the total, then what each macro gives (4, 9 and 4 kcal per gram).
export function TargetKcal({ values }: { readonly values: TypedMacros }) {
  const [proteinG, fatG, carbsG] = [values.proteinG, values.fatG, values.carbsG].map((value) => parseDecimal(value ?? ''));
  if (proteinG === undefined || fatG === undefined || carbsG === undefined || ![proteinG, fatG, carbsG].every(Number.isFinite)) return null;
  return (
    <>
      <Text variant="heading">{t('nutrition.targetKcal', { kcal: formatNumber(macroKcal({ proteinG, fatG, carbsG }), 0) })}</Text>
      <Text variant="caption" tone="muted">
        {t('nutrition.macroKcal', {
          protein: formatNumber(proteinG * KCAL_PER_G.protein, 0),
          fat: formatNumber(fatG * KCAL_PER_G.fat, 0),
          carbs: formatNumber(carbsG * KCAL_PER_G.carbs, 0),
        })}
      </Text>
    </>
  );
}
