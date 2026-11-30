import { useEffect, useState } from 'react';
import { StyleSheet, Vibration, View } from 'react-native';
import { Button, Card, Text, spacing } from '@noexcuse/ui';
import { t } from '../../../shared/i18n';

const TICK_MS = 1000;
const MS_PER_SECOND = 1000;
const EXTEND_SECONDS = 15;

interface RestTimerProps {
  readonly seconds: number;
  readonly onDone: () => void;
}

// Local only (FR-WORK-103): counts down to a fixed end time, so time spent in the background is not lost.
export function RestTimer({ seconds, onDone }: RestTimerProps) {
  const [endsAt, setEndsAt] = useState(() => Date.now() + seconds * MS_PER_SECOND);
  const [now, setNow] = useState(() => Date.now());
  const remaining = Math.max(0, Math.ceil((endsAt - now) / MS_PER_SECOND));

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (remaining > 0) return;
    Vibration.vibrate();
    onDone();
  }, [remaining, onDone]);

  return (
    <Card variant="outline">
      <Text variant="heading" accessibilityLiveRegion="polite">
        {t('workout.rest', { seconds: String(remaining) })}
      </Text>
      <View style={styles.actions}>
        <Button
          label={t('workout.restAdd')}
          variant="secondary"
          onPress={() => setEndsAt((value) => value + EXTEND_SECONDS * MS_PER_SECOND)}
          style={styles.action}
        />
        <Button label={t('workout.restSkip')} variant="secondary" onPress={onDone} style={styles.action} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: spacing.sm },
  action: { flex: 1 },
});
