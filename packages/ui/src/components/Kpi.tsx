import { StyleSheet } from 'react-native';
import { spacing, typography } from '../tokens';
import { Card } from './Card';
import { Text } from './Text';

export interface KpiProps {
  readonly label: string;
  readonly value: string;
}

// One number with its caption (prototype "kpi"); several sit side by side in a row.
export function Kpi({ label, value }: KpiProps) {
  return (
    <Card style={styles.card} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text variant="micro" tone="muted">
        {label}
      </Text>
      <Text style={styles.value}>{value}</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, padding: spacing.md, gap: spacing.xs },
  value: { ...typography.title, fontVariant: ['tabular-nums'] },
});
