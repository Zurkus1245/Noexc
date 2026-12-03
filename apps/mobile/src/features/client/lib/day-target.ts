import type { ClientNutritionResponse, NutritionTargetContent } from '@noexcuse/contracts';

export interface DayTarget {
  readonly content: NutritionTargetContent | null;
  // The norm comes from the survey, not from a coach: screens label it as reference, not medical advice.
  readonly automatic: boolean;
}

// A coach's target wins; without one the automatic norm from the survey applies (ADR 0014). One rule for every screen.
export const dayTargetOf = ({ targets, autoTarget }: Pick<ClientNutritionResponse, 'targets' | 'autoTarget'>): DayTarget => {
  const coach = targets[0]?.content ?? null;
  return coach === null ? { content: autoTarget, automatic: autoTarget !== null } : { content: coach, automatic: false };
};
