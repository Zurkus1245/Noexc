import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Text, spacing } from '@noexcuse/ui';
import { t } from '../../../shared/i18n';

const UNDO_SECONDS = 5;
const SECOND_MS = 1000;

interface UndoBarProps {
  readonly name: string;
  readonly undoing: boolean;
  readonly onUndo: () => void;
  readonly onExpire: () => void;
}

// A few seconds to take back the exercise just recorded; mount it anew (key) for each recording.
export function UndoBar({ name, undoing, onUndo, onExpire }: UndoBarProps) {
  const [left, setLeft] = useState(UNDO_SECONDS);

  useEffect(() => {
    const timer = setInterval(() => setLeft((seconds) => seconds - 1), SECOND_MS);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (left <= 0 && !undoing) onExpire();
  }, [left, undoing, onExpire]);

  return (
    <View style={styles.bar}>
      <Text style={styles.text} numberOfLines={2} accessibilityLiveRegion="polite">
        {t('workout.recorded', { name })}
      </Text>
      <Button label={t('workout.undo', { seconds: String(Math.max(0, left)) })} variant="secondary" loading={undoing} onPress={onUndo} />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  text: { flex: 1 },
});
