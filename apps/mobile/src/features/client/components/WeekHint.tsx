import { Button, Card, Text } from '@noexcuse/ui';
import type { ProgramTemplate } from '@noexcuse/domain';
import { t } from '../../../shared/i18n';

interface WeekHintProps {
  readonly suggested: ProgramTemplate;
  // No training day is left in the current week, so the hint is about the next one.
  readonly nextWeek: boolean;
  readonly trainingDayCount: number;
  readonly onFill: () => void;
  readonly onPickByDay: () => void;
}

// An empty week that is still to be filled: the template that fits the training days, or the reason it cannot.
export function WeekHint({ suggested, nextWeek, trainingDayCount, onFill, onPickByDay }: WeekHintProps) {
  const noDays = trainingDayCount === 0;
  return (
    <Card>
      <Text variant="heading">{t(nextWeek ? 'ownWeek.hintTitleNext' : 'ownWeek.hintTitle')}</Text>
      <Text tone="muted">
        {noDays
          ? t('ownWeek.noDays')
          : t('ownWeek.hintBody', {
              count: String(trainingDayCount),
              name: suggested.name,
              why: suggested.summary.toLowerCase(),
            })}
      </Text>
      <Button label={t('ownWeek.fillWeek')} disabled={noDays} onPress={onFill} />
      <Button variant="ghost" label={t('ownWeek.pickByDay')} onPress={onPickByDay} />
    </Card>
  );
}
