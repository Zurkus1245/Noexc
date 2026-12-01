import { StyleSheet, View } from 'react-native';
import { borders, colors, radii } from '../tokens';
import { Text } from './Text';

const SIZE = { md: 40, lg: 72 } as const;
const MAX_INITIALS = 2;

export type AvatarSize = keyof typeof SIZE;

export interface AvatarProps {
  readonly name: string;
  readonly size?: AvatarSize;
}

const initialsOf = (name: string): string =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, MAX_INITIALS)
    .map((word) => word.charAt(0).toUpperCase())
    .join('');

// Initials on a raised surface with a hairline ring (prototype "av"). Decorative: the name is always shown beside it.
export function Avatar({ name, size = 'md' }: AvatarProps) {
  const dimension = SIZE[size];
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={[styles.circle, { width: dimension, height: dimension }]}
    >
      <Text variant={size === 'lg' ? 'title' : 'label'} style={styles.initials}>
        {initialsOf(name)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceRaised,
    borderWidth: borders.hairline,
    borderColor: colors.highlight,
  },
  initials: { color: colors.text },
});
