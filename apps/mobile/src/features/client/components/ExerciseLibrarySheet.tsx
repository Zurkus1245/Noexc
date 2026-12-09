import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { Chip, Icon, ListRow, Sheet, Text, TextField, spacing } from '@noexcuse/ui';
import { PLAN_LIMITS } from '@noexcuse/contracts';
import { EXERCISE_GROUPS, EXERCISE_LIBRARY, normalizeExerciseName } from '@noexcuse/domain';
import { t } from '../../../shared/i18n';

const ALL_GROUPS = null;
const LIST_MAX_HEIGHT = 320;

interface ExerciseLibrarySheetProps {
  readonly takenNames: ReadonlySet<string>;
  readonly onAdd: (name: string) => void;
  readonly onClose: () => void;
}

// Prototype «Добавить упражнение»: one field both searches the library and adds a typed name that is not in it.
// Names compare as the strength history does (case, ё/е, spaces), so a typed library name resolves to the library entry
// and a name already in the workout is marked, not added twice.
export function ExerciseLibrarySheet({ takenNames, onAdd, onClose }: ExerciseLibrarySheetProps) {
  const [group, setGroup] = useState<string | null>(ALL_GROUPS);
  const [query, setQuery] = useState('');
  const typed = query.trim().replace(/\s+/g, ' ');
  const key = normalizeExerciseName(typed);
  const taken = new Set([...takenNames].map(normalizeExerciseName));
  const exercises = EXERCISE_LIBRARY.filter((item) =>
    key === '' ? group === ALL_GROUPS || item.group === group : normalizeExerciseName(item.name).includes(key),
  );
  const custom = key !== '' && !EXERCISE_LIBRARY.some((item) => normalizeExerciseName(item.name) === key) ? typed : null;
  const add = (name: string) => {
    if (!taken.has(normalizeExerciseName(name))) onAdd(name);
  };
  return (
    <Sheet visible title={t('builder.library.title')} onClose={onClose}>
      <TextField
        label={t('builder.library.search')}
        placeholder={t('builder.library.searchHint')}
        value={query}
        onChangeText={setQuery}
        maxLength={PLAN_LIMITS.titleMax}
        returnKeyType="done"
        onSubmitEditing={() => {
          if (custom !== null) add(custom);
        }}
      />
      {key === '' ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          <Chip label={t('builder.library.all')} selected={group === ALL_GROUPS} onPress={() => setGroup(ALL_GROUPS)} />
          {EXERCISE_GROUPS.map((name) => (
            <Chip key={name} label={name} selected={group === name} onPress={() => setGroup(name)} />
          ))}
        </ScrollView>
      ) : null}
      <ScrollView style={styles.list} keyboardShouldPersistTaps="handled">
        {custom !== null ? (
          <ListRow
            title={t('builder.library.addCustom', { name: custom })}
            subtitle={t('builder.library.custom')}
            divided
            chevron={false}
            onPress={() => add(custom)}
            trailing={<Trailing taken={taken.has(key)} />}
          />
        ) : null}
        {exercises.map((item) => (
          <ListRow
            key={item.name}
            title={item.name}
            subtitle={item.group}
            divided
            chevron={false}
            onPress={() => add(item.name)}
            trailing={<Trailing taken={taken.has(normalizeExerciseName(item.name))} />}
          />
        ))}
      </ScrollView>
    </Sheet>
  );
}

function Trailing({ taken }: { readonly taken: boolean }) {
  return taken ? (
    <Text variant="caption" tone="muted">
      {t('builder.library.added')}
    </Text>
  ) : (
    <Icon name="plus" />
  );
}

const styles = StyleSheet.create({
  chips: { gap: spacing.sm },
  list: { maxHeight: LIST_MAX_HEIGHT },
});
