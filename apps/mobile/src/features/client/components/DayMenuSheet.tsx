import { useRouter } from 'expo-router';
import { Button, Sheet, Text } from '@noexcuse/ui';
import type { CalendarEntry } from '@noexcuse/contracts';
import { t } from '../../../shared/i18n';
import { builderPath, dayTitle } from '../lib/own-week';

interface DayMenuSheetProps {
  readonly entry: CalendarEntry;
  readonly onChangeTemplate: () => void;
  readonly onRemove: () => void;
  readonly onClose: () => void;
}

// The actions of an own workout (prototype «Действия»): template, exercises in the builder, or removal from the day.
export function DayMenuSheet({ entry, onChangeTemplate, onRemove, onClose }: DayMenuSheetProps) {
  const router = useRouter();
  const editExercises = () => {
    onClose();
    router.navigate(builderPath(entry.date));
  };

  return (
    <Sheet visible title={dayTitle(entry.date)} onClose={onClose}>
      <Text variant="caption" tone="muted">
        {entry.workout?.title ?? t('clientCalendar.workoutUnavailable')}
      </Text>
      <Button variant="secondary" label={t('ownWeek.changeTemplate')} onPress={onChangeTemplate} />
      <Button variant="secondary" label={t('ownWeek.editExercises')} onPress={editExercises} />
      <Button variant="danger" label={t('ownWeek.removeFromDay')} onPress={onRemove} />
    </Sheet>
  );
}
