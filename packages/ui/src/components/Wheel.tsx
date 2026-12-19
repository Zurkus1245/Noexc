import { memo, useCallback, useEffect, useRef, type ComponentRef } from 'react';
import { FlatList, Platform, Pressable, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { borders, colors, glass, radii } from '../tokens';
import { Text } from './Text';

export interface WheelProps {
  readonly label: string;
  // Ascending. Keep the same array while the wheel is mounted; mount it anew (key) to jump to another value.
  readonly values: readonly number[];
  readonly value: number;
  readonly format?: (value: number) => string;
  readonly onChange: (value: number) => void;
}

const ROW_HEIGHT = 44;
// Rows above and below the chosen one; the wheel shows five.
const SIDE_ROWS = 2;
const WHEEL_HEIGHT = ROW_HEIGHT * (2 * SIDE_ROWS + 1);
const SCROLL_EVENT_MS = 16;
const SETTLE_MS = 120;
const ROW_OPACITY = [1, 0.6, 0.3] as const;

const nearestIndex = (values: readonly number[], value: number): number =>
  values.reduce((best, candidate, index) => (Math.abs(candidate - value) < Math.abs((values[best] ?? candidate) - value) ? index : best), 0);

// The scroll offset that puts a row in the middle: the padding above the first row is that of the side rows.
const rowLayout = (_: unknown, index: number) => ({ length: ROW_HEIGHT, offset: ROW_HEIGHT * index, index });

// A scroll picker in the manner of iOS (prototype "wk-wheel"): the row in the middle is the value, reported as it passes.
export function Wheel({ label, values, value, format = String, onChange }: WheelProps) {
  const list = useRef<ComponentRef<typeof FlatList<number>>>(null);
  const settle = useRef<ReturnType<typeof setTimeout> | null>(null);
  const index = nearestIndex(values, value);
  const start = useRef(index).current;

  const scrollToRow = useCallback((row: number, animated: boolean) => list.current?.scrollToOffset({ offset: row * ROW_HEIGHT, animated }), []);

  useEffect(
    () => () => {
      if (settle.current !== null) clearTimeout(settle.current);
    },
    [],
  );

  const select = (row: number) => {
    const next = values[row];
    if (next !== undefined && next !== value) onChange(next);
  };

  const onScroll = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { y } = nativeEvent.contentOffset;
    const row = Math.min(values.length - 1, Math.max(0, Math.round(y / ROW_HEIGHT)));
    select(row);
    // The web has no snapToInterval: once the scroll rests between two rows, it moves to the nearer one.
    if (Platform.OS !== 'web') return;
    if (settle.current !== null) clearTimeout(settle.current);
    settle.current = setTimeout(() => {
      if (Math.abs(y - row * ROW_HEIGHT) > 1) scrollToRow(row, true);
    }, SETTLE_MS);
  };

  const step = (delta: 1 | -1) => {
    const row = index + delta;
    if (values[row] === undefined) return;
    scrollToRow(row, false);
    select(row);
  };

  return (
    <View
      style={styles.root}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      aria-valuetext={format(value)}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={({ nativeEvent }) => step(nativeEvent.actionName === 'increment' ? 1 : -1)}
    >
      <View style={styles.band} pointerEvents="none" />
      <FlatList
        ref={list}
        data={values}
        keyExtractor={String}
        getItemLayout={rowLayout}
        initialScrollIndex={start}
        extraData={index}
        // Every row is drawn soon after opening and stays: a fast spin would outrun the list and show an empty wheel.
        maxToRenderPerBatch={values.length}
        windowSize={values.length}
        showsVerticalScrollIndicator={false}
        snapToInterval={ROW_HEIGHT}
        decelerationRate="fast"
        scrollEventThrottle={SCROLL_EVENT_MS}
        contentContainerStyle={styles.rows}
        onScroll={onScroll}
        renderItem={({ item, index: row }) => (
          <WheelRow row={row} text={format(item)} distance={Math.min(SIDE_ROWS, Math.abs(row - index))} onPress={scrollToRow} />
        )}
      />
    </View>
  );
}

interface WheelRowProps {
  readonly row: number;
  readonly text: string;
  readonly distance: number;
  readonly onPress: (row: number, animated: boolean) => void;
}

// Memoised: a turn re-renders only the rows whose distance changed.
const WheelRow = memo(function WheelRow({ row, text, distance, onPress }: WheelRowProps) {
  return (
    <Pressable accessible={false} onPress={() => onPress(row, true)} style={styles.row}>
      <Text variant={distance === 0 ? 'heading' : 'body'} numberOfLines={1} style={[styles.text, { opacity: ROW_OPACITY[distance] }]}>
        {text}
      </Text>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  root: { height: WHEEL_HEIGHT },
  rows: { paddingVertical: ROW_HEIGHT * SIDE_ROWS },
  row: { height: ROW_HEIGHT, alignItems: 'center', justifyContent: 'center' },
  text: { fontVariant: ['tabular-nums'] },
  band: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: ROW_HEIGHT * SIDE_ROWS,
    height: ROW_HEIGHT,
    borderRadius: radii.sm,
    borderWidth: borders.hairline,
    borderColor: colors.divider,
    ...glass.selected,
  },
});
