import { describe, expect, it } from 'vitest';
import { groupByMeal } from './meal';

describe('groupByMeal', () => {
  it('keeps entries under their meal and puts entries without a known meal under none', () => {
    const breakfast = { id: 'a', meal: 'breakfast' as const };
    const unknownMeal = { id: 'b', meal: 'unknown' as const };
    const untagged = { id: 'c', meal: null };
    const groups = groupByMeal([breakfast, unknownMeal, untagged]);

    expect(groups.breakfast).toEqual([breakfast]);
    expect(groups.lunch).toEqual([]);
    expect(groups.none).toEqual([unknownMeal, untagged]);
  });
});
