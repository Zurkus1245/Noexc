import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { Chip, Icon, ListRow, Sheet, Text, spacing } from '@noexcuse/ui';
import { EXERCISE_GROUPS, EXERCISE_LIBRARY } from '@noexcuse/domain';
import { t } from '../../../shared/i18n';

const ALL_GROUPS = null;
const LIST_MAX_HEIGHT = 320;

interface ExerciseLibrarySheetProps {
  readonly takenNames: ReadonlySet<string>;
  readonly onAdd: (name: string) => void;
  readonly onClose: () => void;
}

// Prototype «Добавить упражнение»: the library by muscle group; a name already in the workout is marked, not hidden.
export function ExerciseLibrarySheet({ takenNames, onAdd, onClose }: ExerciseLibrarySheetProps) {
  const [group, setGroup] = useState<string | null>(ALL_GROUPS);
  const exercises = group === ALL_GROUPS ? EXERCISE_LIBRARY : EXERCISE_LIBRARY.filter((item) => item.group === group);
  return (
    <Sheet visible title={t('builder.library.title')} onClose={onClose}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        <Chip label={t('builder.library.all')} selected={group === ALL_GROUPS} onPress={() => setGroup(ALL_GROUPS)} />
        {EXERCISE_GROUPS.map((name) => (
          <Chip key={name} label={name} selected={group === name} onPress={() => setGroup(name)} />
        ))}
      </ScrollView>
      <ScrollView style={styles.list}>
        {exercises.map((item) => (
          <ListRow
            key={item.name}
            title={item.name}
            subtitle={item.group}
            divided
            chevron={false}
            onPress={() => onAdd(item.name)}
            trailing={
              takenNames.has(item.name) ? (
                <Text variant="caption" tone="muted">
                  {t('builder.library.added')}
                </Text>
              ) : (
                <Icon name="plus" />
              )
            }
          />
        ))}
      </ScrollView>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  chips: { gap: spacing.sm },
  list: { maxHeight: LIST_MAX_HEIGHT },
});
