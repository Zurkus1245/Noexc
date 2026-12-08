import type { ClientNutritionResponse, NutritionTargetContent } from '@noexcuse/contracts';

export interface DayTarget {
  readonly content: NutritionTargetContent | null;
  // The norm comes from the survey, not from a coach or the client: screens label it as reference, not medical advice.
  readonly automatic: boolean;
}

// A coach's target wins, then the client's own macros, then the automatic norm from the survey (ADR 0014). One rule for every screen.
export const dayTargetOf = ({ targets, ownTarget, autoTarget }: Pick<ClientNutritionResponse, 'targets' | 'ownTarget' | 'autoTarget'>): DayTarget => {
  const chosen = targets[0]?.content ?? ownTarget;
  return chosen === null ? { content: autoTarget, automatic: autoTarget !== null } : { content: chosen, automatic: false };
};
