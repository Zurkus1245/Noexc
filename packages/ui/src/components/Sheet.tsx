import type { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, glass, layout, radii, spacing } from '../tokens';
import { Text } from './Text';

export interface SheetProps {
  readonly visible: boolean;
  readonly title: string;
  readonly onClose: () => void;
  // false for a sheet with input that a stray tap beside it would lose; back still closes it.
  readonly dismissOnBackdrop?: boolean;
  readonly children: ReactNode;
}

const BACKDROP = 'rgba(5,8,15,0.55)';

// Bottom sheet (prototype "sheet"): a glass panel over a dimmed backdrop; tapping the backdrop or back closes it.
export function Sheet({ visible, title, onClose, dismissOnBackdrop = true, children }: SheetProps) {
  const { bottom } = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.root}>
        {/* The backdrop is a sibling behind the panel, not its parent: a pressable parent would hide the panel's
            controls from screen readers. Screen-reader users close with the system back / escape gesture. */}
        <Pressable style={StyleSheet.absoluteFill} onPress={dismissOnBackdrop ? onClose : undefined} accessible={false} importantForAccessibility="no" />
        <View style={[styles.panel, { paddingBottom: bottom + spacing.xl }]} accessibilityViewIsModal>
          <Text variant="heading" accessibilityRole="header">
            {title}
          </Text>
          <View style={styles.body}>{children}</View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end', backgroundColor: BACKDROP },
  panel: {
    width: '100%',
    maxWidth: layout.contentMaxWidth,
    alignSelf: 'center',
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    paddingTop: spacing.xl,
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
    ...glass.surface,
  },
  body: { gap: spacing.md },
});
