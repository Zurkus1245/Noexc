import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Button, Card, Text } from '@noexcuse/ui';
import type { NutritionTargetContent } from '@noexcuse/contracts';
import { macroKcal } from '@noexcuse/domain';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { MacroFields } from '../../../shared/components/MacroFields';
import { TargetKcal } from '../../../shared/components/TargetKcal';
import { gramsTargetFormSchema, macroFormValues, macrosOf, type MacroFormValues } from '../../../shared/forms/macro-form';
import { t } from '../../../shared/i18n';
import { useSaveOwnTarget } from '../hooks/useHealthRecords';

interface OwnTargetCardProps {
  // The client's own macros, or null while the automatic norm applies.
  readonly own: NutritionTargetContent | null;
  // What the form starts from: the own macros, else the automatic norm.
  readonly start: NutritionTargetContent | null;
}
// A client without a coach replaces the automatic norm with own macros, or goes back to it (ADR 0014). Closed until asked,
// so the screen keeps one set of macro fields (the day form).
export function OwnTargetCard({ own, start }: OwnTargetCardProps) {
  const [open, setOpen] = useState(false);
  if (!open) return <Button label={t('nutrition.ownEdit')} variant="secondary" onPress={() => setOpen(true)} />;
  return <OwnTargetForm own={own} start={start} />;
}

function OwnTargetForm({ own, start }: OwnTargetCardProps) {
  const save = useSaveOwnTarget();
  const form = useForm<MacroFormValues>({ resolver: zodResolver(gramsTargetFormSchema), defaultValues: macroFormValues(start) });
  const watched = useWatch({ control: form.control });

  const submit = form.handleSubmit((values) => {
    const macros = macrosOf(values);
    save.mutate({ ...macros, kcal: macroKcal(macros), text: null });
  });

  return (
    <Card>
      <Text variant="heading">{t('nutrition.ownTitle')}</Text>
      <Text variant="caption" tone="muted">
        {t(own === null ? 'nutrition.ownAuto' : 'nutrition.ownSet')}
      </Text>
      <MacroFields control={form.control} limits="target" kcalField={false} />
      <TargetKcal values={watched} />
      {save.isError ? <ApiErrorBanner error={save.error} /> : null}
      <Button label={t('common.save')} loading={save.isPending} onPress={() => void submit()} />
      {own === null ? null : <Button label={t('nutrition.ownReset')} variant="ghost" disabled={save.isPending} onPress={() => save.mutate(null)} />}
    </Card>
  );
}
