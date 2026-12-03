import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Button, Segmented, Sheet, Text } from '@noexcuse/ui';
import type { LocalDate } from '@noexcuse/contracts';
import { t } from '../../../shared/i18n';
import { TemplateList } from './TemplateList';
import { builderPath, dayAccusative } from '../lib/own-week';

type Mode = 'template' | 'own';

const MODES = [
  { value: 'template', label: 'ownWeek.modeTemplate' },
  { value: 'own', label: 'ownWeek.modeOwn' },
] as const;

interface PickWorkoutSheetProps {
  readonly date: LocalDate;
  readonly trainingDayCount: number;
  readonly onSelectTemplate: (templateId: string) => void;
  readonly onClose: () => void;
}

// Chooses what goes on one day: a template (next step: its sheet) or the builder ("с нуля").
export function PickWorkoutSheet({ date, trainingDayCount, onSelectTemplate, onClose }: PickWorkoutSheetProps) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('template');
  const options = MODES.map((option) => ({ value: option.value, label: t(option.label) }));

  const openBuilder = () => {
    onClose();
    router.navigate(builderPath(date));
  };

  return (
    <Sheet visible title={t('ownWeek.pickTitle', { day: dayAccusative(date) })} onClose={onClose}>
      <Segmented options={options} value={mode} onChange={setMode} />
      {mode === 'template' ? (
        <TemplateList trainingDayCount={trainingDayCount} onSelect={onSelectTemplate} />
      ) : (
        <>
          <Text tone="muted">{t('ownWeek.ownHint')}</Text>
          <Button label={t('ownWeek.openBuilder')} onPress={openBuilder} />
        </>
      )}
    </Sheet>
  );
}

