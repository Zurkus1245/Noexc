import { StyleSheet, View, type ViewProps } from 'react-native';
import { borders, colors, radii, spacing } from '../tokens';

export type CardVariant = 'solid' | 'outline' | 'accent';

export interface CardProps extends ViewProps {
  readonly variant?: CardVariant;
}

// The one content surface: screens group related content in cards instead of styling their own boxes.
export function Card({ variant = 'solid', style, ...rest }: CardProps) {
  return <View style={[styles.base, VARIANT_STYLE[variant], style]} {...rest} />;
}

const styles = StyleSheet.create({
  base: { padding: spacing.lg, borderRadius: radii.md, gap: spacing.sm },
});

const VARIANT_STYLE = StyleSheet.create({
  // The prototype's glass card: a solid surface with a lighter top edge.
  solid: { backgroundColor: colors.surface, borderTopWidth: borders.hairline, borderTopColor: colors.highlight },
  // Empty states: a dashed frame reads as "nothing here yet" rather than as content.
  outline: { borderWidth: borders.control, borderStyle: 'dashed', borderColor: colors.border },
  accent: {
    backgroundColor: colors.accentSurface,
    borderWidth: borders.hairline,
    borderColor: colors.accent,
  },
});
