import { useState } from 'react';
import { type GestureResponderEvent, type LayoutChangeEvent, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import { colors, fonts, spacing } from '../tokens';
import { Text } from './Text';

export interface ChartPoint {
  // Milliseconds since epoch; points are drawn in time order on a shared date axis.
  readonly t: number;
  readonly value: number;
}

export interface LineChartProps {
  readonly points: readonly ChartPoint[];
  // A smoothed line drawn over pale raw points (e.g. the 7-day body-weight mean); omit to draw `points` as the line.
  readonly trend?: readonly ChartPoint[];
  readonly caption: string;
  readonly formatValue: (value: number) => string;
  readonly formatDate: (t: number) => string;
  readonly color?: string;
  readonly height?: number;
  readonly accessibilityLabel: string;
}

const DEFAULT_HEIGHT = 150;
const LEFT = 34;
const RIGHT = 58;
const TOP = 12;
const BOTTOM = 18;
const TICKS = 4;
const STROKE = 2.5;
const DOT = 2.6;
const MIN_SPAN = 1;

// One chart panel (prototype c-progress): value grid, line, dots, end label; touch picks the nearest point.
export function LineChart({ points, trend, caption, formatValue, formatDate, color = colors.accent, height = DEFAULT_HEIGHT, accessibilityLabel }: LineChartProps) {
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const line = trend ?? points;
  const all = [...points, ...line];
  if (all.length === 0) return null;

  const tMin = Math.min(...all.map((p) => p.t));
  const tMax = Math.max(...all.map((p) => p.t));
  const vMin = Math.min(...all.map((p) => p.value));
  const vMax = Math.max(...all.map((p) => p.value));
  const span = Math.max(vMax - vMin, MIN_SPAN);
  const plotW = Math.max(width - LEFT - RIGHT, 0);
  const plotH = height - TOP - BOTTOM;
  const x = (t: number) => LEFT + (tMax === tMin ? plotW : ((t - tMin) / (tMax - tMin)) * plotW);
  const y = (v: number) => TOP + plotH - ((v - vMin) / span) * plotH;
  const path = line.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(p.t).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ');
  const last = line[line.length - 1];
  const ticks = Array.from({ length: TICKS }, (_, i) => vMin + (span * i) / (TICKS - 1));

  const pick = (event: GestureResponderEvent) => {
    const touchX = event.nativeEvent.locationX;
    const distances = line.map((p) => Math.abs(x(p.t) - touchX));
    setPicked(distances.indexOf(Math.min(...distances)));
  };
  const selected = picked === null ? undefined : line[picked];

  return (
    <View
      onLayout={(event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width)}
      accessible
      accessibilityLabel={accessibilityLabel}
      onStartShouldSetResponder={() => true}
      onResponderGrant={pick}
      onResponderMove={pick}
    >
      <Text variant="micro" tone="muted">
        {caption}
      </Text>
      {selected === undefined ? null : (
        <Text variant="caption" style={styles.tip}>
          {`${formatDate(selected.t)} · ${formatValue(selected.value)}`}
        </Text>
      )}
      {width === 0 ? null : (
        <Svg width={width} height={height}>
          {ticks.map((value) => (
            <Line key={value} x1={LEFT} x2={LEFT + plotW} y1={y(value)} y2={y(value)} stroke={colors.divider} strokeWidth={1} />
          ))}
          {ticks.map((value) => (
            <SvgText key={`l${value}`} x={LEFT - 6} y={y(value) + 3} fontSize={10} fontFamily={fonts.medium} fill={colors.textMuted} textAnchor="end">
              {formatValue(value)}
            </SvgText>
          ))}
          {trend === undefined
            ? null
            : points.map((p) => <Circle key={`r${p.t}`} cx={x(p.t)} cy={y(p.value)} r={DOT - 0.4} fill={colors.textMuted} opacity={0.45} />)}
          <Path d={path} stroke={color} strokeWidth={STROKE} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          {trend === undefined ? line.map((p) => <Circle key={p.t} cx={x(p.t)} cy={y(p.value)} r={DOT} fill={color} />) : null}
          {last === undefined ? null : (
            <SvgText x={x(last.t) + 8} y={y(last.value) + 4} fontSize={11} fontFamily={fonts.bold} fill={color}>
              {formatValue(last.value)}
            </SvgText>
          )}
          {selected === undefined ? null : (
            <>
              <Line x1={x(selected.t)} x2={x(selected.t)} y1={TOP} y2={TOP + plotH} stroke={colors.text} strokeOpacity={0.5} strokeDasharray="3 3" />
              <Circle cx={x(selected.t)} cy={y(selected.value)} r={5} fill={color} stroke={colors.background} strokeWidth={2} />
            </>
          )}
          {[tMin, tMax].map((t, i) => (
            <SvgText key={i === 0 ? 'start' : 'end'} x={i === 0 ? LEFT : LEFT + plotW} y={height - 4} fontSize={10} fontFamily={fonts.regular} fill={colors.textMuted} textAnchor={i === 0 ? 'start' : 'end'}>
              {formatDate(t)}
            </SvgText>
          ))}
        </Svg>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tip: { position: 'absolute', top: 0, right: 0, paddingHorizontal: spacing.sm },
});
