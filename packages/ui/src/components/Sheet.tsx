import type { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, glass, layout, radii, spacing } from '../tokens';
import { Text } from './Text';

export interface SheetProps {
  readonly visible: boolean;
  readonly title: string;
  readonly onClose: () => void;
  readonly children: ReactNode;
}

const BACKDROP = 'rgba(5,8,15,0.55)';

// Bottom sheet (prototype "sheet"): a glass panel over a dimmed backdrop; tapping the backdrop or back closes it.
export function Sheet({ visible, title, onClose, children }: SheetProps) {
  const { bottom } = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityRole="button" accessibilityLabel={title}>
        {/* The panel swallows presses so tapping inside does not close the sheet. */}
        <Pressable style={[styles.panel, { paddingBottom: bottom + spacing.xl }]} onPress={() => undefined} accessible={false}>
          <Text variant="heading" accessibilityRole="header">
            {title}
          </Text>
          <View style={styles.body}>{children}</View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: BACKDROP },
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
