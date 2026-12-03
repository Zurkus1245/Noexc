import { StyleSheet, View } from 'react-native';
import { Card, Text, spacing } from '@noexcuse/ui';
import type { Plan } from '@noexcuse/contracts';

// A coach plan: the link it belongs to is known. The client's own plan has no link and no coach.
export type LinkPlan = Plan & { readonly linkId: string };
import { t } from '../../../shared/i18n';
import { WorkoutCollapsible } from './WorkoutCollapsible';

interface PlanCardProps {
  readonly plan: LinkPlan;
  readonly coachName: string | undefined;
}

export function PlanCard({ plan, coachName }: PlanCardProps) {
  const planTitle = t('clientPlan.planTitle', { version: String(plan.version) });
  const title =
    coachName === undefined ? planTitle : t('clientPlan.titleWithCoach', { coach: coachName, plan: planTitle });
  const { blocks } = plan.content;

  return (
    <Card>
      <Text variant="heading">{title}</Text>
      {blocks.length === 0 ? <Text tone="muted">{t('clientPlan.empty')}</Text> : null}
      {blocks.map((block) => (
        <View key={block.key} style={styles.block}>
          <Text variant="caption" tone="muted" style={styles.blockTitle}>
            {block.title}
          </Text>
          {block.workouts.map((workout, index) => (
            <WorkoutCollapsible key={workout.key} workout={workout} position={index + 1} />
          ))}
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  block: { paddingTop: spacing.sm },
  blockTitle: { textTransform: 'uppercase' },
});
