import { Button, Segmented, Sheet } from '@noexcuse/ui';
import { useState } from 'react';
import { t } from '../../../shared/i18n';
import { TRAINING_TIME_PRESETS, isPresetTime } from '../lib/training-time';
import { TrainingTimeSteppers } from './TrainingTimeSteppers';

const OTHER = 'other';
type TimeOption = (typeof TRAINING_TIME_PRESETS)[number] | typeof OTHER;

interface TrainingTimePickerProps {
  readonly value: string;
  readonly onChange: (time: string) => void;
}

// Four quick presets and "other": any time of day on a 5-minute grid, edited in a sheet without the keyboard.
export function TrainingTimePicker({ value, onChange }: TrainingTimePickerProps) {
  const [editing, setEditing] = useState(false);
  const custom = !isPresetTime(value);
  const options = [
    ...TRAINING_TIME_PRESETS.map((time) => ({ value: time, label: time })),
    { value: OTHER, label: custom ? value : t('survey.timeOther') },
  ] satisfies { value: TimeOption; label: string }[];

  const select = (option: TimeOption) => {
    if (option === OTHER) setEditing(true);
    else onChange(option);
  };

  return (
    <>
      <Segmented<TimeOption> options={options} value={custom ? OTHER : (value as TimeOption)} onChange={select} />
      <Sheet visible={editing} title={t('survey.timeSheetTitle')} onClose={() => setEditing(false)}>
        <TrainingTimeSteppers value={value} onChange={onChange} />
        <Button label={t('survey.timeDone')} onPress={() => setEditing(false)} />
      </Sheet>
    </>
  );
}
