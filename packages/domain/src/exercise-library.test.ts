import { describe, expect, it } from 'vitest';
import { EXERCISE_GROUPS, EXERCISE_LIBRARY } from './exercise-library';

describe('EXERCISE_LIBRARY', () => {
  it('has no duplicate exercise names', () => {
    const names = EXERCISE_LIBRARY.map((item) => item.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it('puts every exercise into a known group', () => {
    for (const item of EXERCISE_LIBRARY) {
      expect(EXERCISE_GROUPS).toContain(item.group);
    }
  });

  it('lists the groups in the order of their first exercise, with no empty group', () => {
    const firstSeen = [...new Set(EXERCISE_LIBRARY.map((item) => item.group))];
    expect(firstSeen).toEqual(EXERCISE_GROUPS);
  });

  it('has no duplicate group names', () => {
    expect(new Set(EXERCISE_GROUPS).size).toBe(EXERCISE_GROUPS.length);
  });
});
