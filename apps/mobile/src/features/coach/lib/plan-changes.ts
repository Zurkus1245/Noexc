import type { PlanContent } from '@noexcuse/contracts';
import { t } from '../../../shared/i18n';

type Named = { readonly label: string; readonly content: string };

// Every part of a plan by its stable key. A part's own fields only: a changed exercise does not mark its workout.
const partsOf = (plan: PlanContent): Map<string, Named> => {
  const parts = new Map<string, Named>();
  for (const block of plan.blocks) {
    parts.set(block.key, { label: block.title, content: block.title });
    for (const workout of block.workouts) {
      parts.set(workout.key, { label: workout.title, content: workout.title });
      for (const exercise of workout.exercises) {
        parts.set(exercise.key, { label: `${workout.title} · ${exercise.name}`, content: JSON.stringify(exercise) });
      }
    }
  }
  return parts;
};

// What `next` added, changed and removed against `base`, as lines to read. A pure reorder yields the single "order" line.
export const planChanges = (base: PlanContent, next: PlanContent): string[] => {
  const before = partsOf(base);
  const after = partsOf(next);
  const added = [...after].filter(([key]) => !before.has(key)).map(([, part]) => t('conflict.added', { name: part.label }));
  const changed = [...after]
    .filter(([key, part]) => before.has(key) && before.get(key)?.content !== part.content)
    .map(([, part]) => t('conflict.changed', { name: part.label }));
  const removed = [...before].filter(([key]) => !after.has(key)).map(([, part]) => t('conflict.removed', { name: part.label }));
  const lines = [...added, ...changed, ...removed];
  return lines.length === 0 ? [t('conflict.order')] : lines;
};
