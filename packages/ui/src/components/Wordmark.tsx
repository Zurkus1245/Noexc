import { StyleSheet } from 'react-native';
import { Text } from './Text';

// Brand name: a proper noun, the same in every locale, so it is not an i18n string.
const BRAND_LEAD = 'GYM';
const BRAND_TAIL = 'BRO';

export function Wordmark() {
  return (
    <Text variant="hero" accessibilityRole="header" accessibilityLabel={BRAND_LEAD + BRAND_TAIL} style={styles.mark}>
      {BRAND_LEAD}
      <Text variant="hero" tone="muted">
        {BRAND_TAIL}
      </Text>
    </Text>
  );
}

const styles = StyleSheet.create({
  mark: { textAlign: 'center' },
});
