import { useEffect, useState } from 'react';
import { StyleSheet, Vibration, View } from 'react-native';
import { Card, Chip, Text, spacing } from '@noexcuse/ui';
import { t } from '../../../shared/i18n';
import { formatRestClock } from '../lib/rest-clock';

const TICK_MS = 1000;
const MS_PER_SECOND = 1000;
const ADJUST_SECONDS = 15;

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

  // The rest never goes below zero: taking 15 s off a shorter rest ends it.
  const adjust = (deltaSeconds: number) => {
    const current = Date.now();
    setNow(current);
    setEndsAt(Math.max(current, endsAt + deltaSeconds * MS_PER_SECOND));
  };

  return (
    <Card>
      <View style={styles.row}>
        <View>
          <Text variant="caption" tone="muted">
            {t('workout.restCaption')}
          </Text>
          <Text variant="title">{formatRestClock(remaining)}</Text>
        </View>
        <View style={styles.chips}>
          <Chip label={t('workout.restMinus')} onPress={() => adjust(-ADJUST_SECONDS)} />
          <Chip label={t('workout.restPlus')} onPress={() => adjust(ADJUST_SECONDS)} />
          <Chip label={t('workout.restSkip')} selected onPress={onDone} />
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, justifyContent: 'flex-end', flexShrink: 1 },
});
