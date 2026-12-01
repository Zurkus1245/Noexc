import { ScrollView, StyleSheet, View, type ViewProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, glass, layout, spacing } from '../tokens';

export interface ScreenProps extends ViewProps {
  readonly scroll?: boolean;
}

// On phones the column is the screen; on wide screens (web for coaches, tablets) it stays centred and readable.
export function Screen({ scroll = false, style, children, ...rest }: ScreenProps) {
  if (scroll) {
    return (
      <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
        <ScrollView contentContainerStyle={[styles.content, style]} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      </SafeAreaView>
    );
  }
  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <View style={[styles.content, style]} {...rest}>
        {children}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // The lit backdrop the glass surfaces catch light from (prototype phone background).
  root: { flex: 1, backgroundColor: colors.background, ...glass.screen },
  content: {
    flexGrow: 1,
    width: '100%',
    maxWidth: layout.contentMaxWidth,
    alignSelf: 'center',
    padding: spacing.lg,
    gap: spacing.md,
  },
});
