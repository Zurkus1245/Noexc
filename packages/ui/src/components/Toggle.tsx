import { Pressable, StyleSheet, View } from 'react-native';
import { colors, radii } from '../tokens';

export interface ToggleProps {
  readonly value: boolean;
  readonly onChange: (value: boolean) => void;
  // Spoken name; the visible label sits beside the toggle in the row.
  readonly label: string;
  readonly disabled?: boolean;
}

const TRACK_WIDTH = 51;
const TRACK_HEIGHT = 31;
const KNOB = 27;
const INSET = 2;
const OFF_TRACK = 'rgba(120,120,128,0.32)';

// iOS-style switch from the prototype ("tgl"): white knob, filled track when on.
export function Toggle({ value, onChange, label, disabled = false }: ToggleProps) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      onPress={() => onChange(!value)}
      style={[styles.track, { backgroundColor: value ? colors.primary : OFF_TRACK }]}
    >
      <View style={[styles.knob, { left: value ? TRACK_WIDTH - KNOB - INSET : INSET }]} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: { width: TRACK_WIDTH, height: TRACK_HEIGHT, borderRadius: radii.full, justifyContent: 'center' },
  knob: {
    position: 'absolute',
    width: KNOB,
    height: KNOB,
    borderRadius: radii.full,
    backgroundColor: colors.primary,
    boxShadow: '0 2px 6px rgba(0,0,0,0.3)',
  },
});
