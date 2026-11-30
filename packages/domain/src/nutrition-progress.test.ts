import { describe, expect, it } from 'vitest';
import { clientStatus, linkWindowStart } from './client-status';
import { hasMacroMismatch, isBelowMinKcal, macroKcal, macroMismatchPct } from './nutrition';
import { bodyDeltas } from './progress';

describe('nutrition', () => {
  const macros = { proteinG: 150, fatG: 70, carbsG: 200 };

  it('computes kcal of macros with 4/4/9', () => {
    expect(macroKcal(macros)).toBe(2030);
  });

  it('accepts a small mismatch and flags a large one', () => {
    expect(macroMismatchPct(2000, macros)).toBe(1);
    expect(hasMacroMismatch(2000, macros)).toBe(false);
    expect(macroMismatchPct(2600, macros)).toBe(22);
    expect(hasMacroMismatch(2600, macros)).toBe(true);
  });

  it('treats all-zero as consistent', () => {
    expect(macroMismatchPct(0, { proteinG: 0, fatG: 0, carbsG: 0 })).toBe(0);
  });

  it('never warns without an approved threshold', () => {
    expect(isBelowMinKcal(500, null)).toBe(false);
    expect(isBelowMinKcal(1100, 1200)).toBe(true);
    expect(isBelowMinKcal(1200, 1200)).toBe(false);
  });
});

describe('bodyDeltas', () => {
  const entry = (weightKg: number | null, waistCm: number | null) => ({ weightKg, waistCm, chestCm: null, hipsCm: null, bicepsCm: null });

  it('compares each field to the next older entry that has it', () => {
    const deltas = bodyDeltas([entry(78.4, null), entry(null, 82.5), entry(79.1, 84)]);
    expect(deltas[0]).toMatchObject({ weightKg: -0.7, waistCm: null });
    expect(deltas[1]).toMatchObject({ weightKg: null, waistCm: -1.5 });
    expect(deltas[2]).toMatchObject({ weightKg: null, waistCm: null });
  });
});

describe('clientStatus', () => {
  const base = { linkStatus: 'active' as const, lastFinishedAssigned: 'done' as const, hasEntryFromToday: true };

  it.each([
    ['paused wins over a miss', { ...base, linkStatus: 'paused' as const, lastFinishedAssigned: 'missed' as const }, 'paused'],
    ['latest finished day missed', { ...base, lastFinishedAssigned: 'missed' as const }, 'missed'],
    ['a miss followed by a partly done day is cleared', { ...base, lastFinishedAssigned: 'partial' as const }, 'active'],
    ['missed with no plan ahead is still missed', { ...base, lastFinishedAssigned: 'missed' as const, hasEntryFromToday: false }, 'missed'],
    ['nothing ahead', { ...base, hasEntryFromToday: false }, 'waiting_plan'],
    ['new client without any entry', { ...base, lastFinishedAssigned: null, hasEntryFromToday: false }, 'waiting_plan'],
    ['planned', base, 'active'],
  ] as const)('%s', (_label, input, expected) => {
    expect(clientStatus(input)).toBe(expected);
  });
});

describe('linkWindowStart', () => {
  it('is the link creation date in the client zone', () => {
    expect(linkWindowStart(new Date('2026-11-30T22:30:00Z'), 'Europe/Moscow')).toBe('2026-12-01');
    expect(linkWindowStart(new Date('2026-11-30T22:30:00Z'), 'UTC')).toBe('2026-11-30');
  });
});
