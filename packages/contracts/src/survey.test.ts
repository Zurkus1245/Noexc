import { describe, expect, it } from 'vitest';
import { ClientSurveySchema, PutSurveyRequestSchema } from './survey';

const VALID = {
  birthDate: '1996-06-01',
  sex: 'male',
  heightCm: 180,
  goal: 'keep',
  level: 'mid',
  trainingDays: [1, 3, 5],
  trainingTime: '18:00',
} as const;

describe('PutSurveyRequestSchema', () => {
  it('accepts a complete survey', () => {
    expect(PutSurveyRequestSchema.safeParse(VALID).success).toBe(true);
  });

  it.each([
    ['height below range', { heightCm: 99 }],
    ['height above range', { heightCm: 251 }],
    ['fractional height', { heightCm: 180.5 }],
    ['one training day', { trainingDays: [1] }],
    ['eight training days', { trainingDays: [1, 2, 3, 4, 5, 6, 7, 1] }],
    ['duplicate weekday', { trainingDays: [1, 1] }],
    ['weekday zero', { trainingDays: [0, 2] }],
    ['weekday eight', { trainingDays: [2, 8] }],
    ['time out of range', { trainingTime: '25:00' }],
    ['time without leading zero', { trainingTime: '7:00' }],
    ['unknown sex', { sex: 'unknown' }],
    ['unknown goal', { goal: 'shred' }],
    ['impossible birth date', { birthDate: '1996-02-30' }],
  ])('rejects %s', (_label, override) => {
    expect(PutSurveyRequestSchema.safeParse({ ...VALID, ...override }).success).toBe(false);
  });
});

describe('ClientSurveySchema', () => {
  it('reads an unknown enum value as unknown instead of failing', () => {
    expect(ClientSurveySchema.parse({ ...VALID, goal: 'future-goal' }).goal).toBe('unknown');
  });
});
