import type { Block, PlanContent, Workout } from '@noexcuse/contracts';

export type WorkoutLocation = { workout: Workout; blockTitle: string };

export function workoutKeys(content: PlanContent): Set<string> {
  const keys = new Set<string>();
  for (const block of content.blocks) {
    for (const workout of block.workouts) keys.add(workout.key);
  }
  return keys;
}

// Calendar entries resolve through this lookup, so an edited workout shows its current content.
export function findWorkout(content: PlanContent, key: string): WorkoutLocation | null {
  for (const block of content.blocks) {
    const workout = block.workouts.find((candidate) => candidate.key === key);
    if (workout !== undefined) return { workout, blockTitle: block.title };
  }
  return null;
}

// Keys the new version drops while a calendar entry still references them; returned once each, in first-seen order.
export function missingScheduledKeys(newContent: PlanContent, scheduledKeys: readonly string[]): string[] {
  const present = workoutKeys(newContent);
  return [...new Set(scheduledKeys)].filter((key) => !present.has(key));
}

export type SelfPlanChange = {
  blockTitle: string;
  workouts: readonly Workout[];
  // Used only when the plan has no block with this title yet.
  newBlockKey: string;
  // Workouts the client's calendar still references; every other old workout leaves the plan.
  keptKeys: ReadonlySet<string>;
};

// The next version of the client's own plan: incoming workouts replace the ones with the same key and join their block.
// Dropping unreferenced workouts keeps a plan that is refilled every week from growing without end.
export function mergeSelfPlan(content: PlanContent, { blockTitle, workouts, newBlockKey, keptKeys }: SelfPlanChange): PlanContent {
  const incoming = new Set(workouts.map((workout) => workout.key));
  const blocks: Block[] = content.blocks.map((block) => ({
    ...block,
    workouts: block.workouts.filter((workout) => keptKeys.has(workout.key) && !incoming.has(workout.key)),
  }));
  const target = blocks.find((block) => block.title === blockTitle);
  if (target === undefined) blocks.push({ key: newBlockKey, title: blockTitle, workouts: [...workouts] });
  else target.workouts.push(...workouts);
  return { blocks: blocks.filter((block) => block.workouts.length > 0) };
}
