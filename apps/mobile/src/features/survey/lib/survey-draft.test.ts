import { EMPTY_DRAFT, ageStatus, birthDateOf, isStepComplete, nextStep, parseDecimal, previousStep, toSurveyRequest, toggleTrainingDay, weightEntryOf, type SurveyDraft } from './survey-draft';

const TODAY = '2026-11-18';

const ANSWERED: SurveyDraft = {
  day: '1',
  month: '6',
  year: '1996',
  sex: 'male',
  height: '180',
  weight: '80,5',
  goal: 'keep',
  level: 'mid',
  trainingDays: [5, 1, 3],
  trainingTime: '18:00',
};

describe('birthDateOf', () => {
  it('reads the three fields as a real calendar date', () => {
    expect(birthDateOf(ANSWERED)).toBe('1996-06-01');
  });

  it('is null while a field is missing or the date does not exist', () => {
    expect(birthDateOf({ ...ANSWERED, year: '199' })).toBeNull();
    expect(birthDateOf({ ...ANSWERED, day: '' })).toBeNull();
    expect(birthDateOf({ ...ANSWERED, day: '31', month: '2' })).toBeNull();
  });
});

describe('ageStatus', () => {
  it.each([
    ['exactly 18 today', '2008-11-18', 18, true],
    ['17 until tomorrow', '2008-11-19', 17, false],
    ['exactly 95 today', '1931-11-18', 95, true],
    ['96 from tomorrow on', '1930-11-17', 96, false],
  ])('%s', (_label, birthDate, age, adult) => {
    expect(ageStatus(birthDate, TODAY)).toEqual({ age, adult });
  });
});

describe('parseDecimal', () => {
  it('accepts a comma as the decimal separator', () => {
    expect(parseDecimal('80,5')).toBe(80.5);
  });

  it('is null for empty or non-numeric input', () => {
    expect(parseDecimal('')).toBeNull();
    expect(parseDecimal('abc')).toBeNull();
  });
});

describe('training days and steps', () => {
  it('adds a weekday in order and removes it when toggled again', () => {
    expect(toggleTrainingDay([1, 5], 3)).toEqual([1, 3, 5]);
    expect(toggleTrainingDay([1, 3, 5], 3)).toEqual([1, 5]);
  });

  it('needs two to seven training days to complete the schedule step', () => {
    expect(isStepComplete('schedule', { ...ANSWERED, trainingDays: [1] }, TODAY)).toBe(false);
    expect(isStepComplete('schedule', { ...ANSWERED, trainingDays: [1, 3] }, TODAY)).toBe(true);
    expect(isStepComplete('schedule', { ...ANSWERED, trainingDays: [1, 2, 3, 4, 5, 6, 7, 7] }, TODAY)).toBe(false);
  });

  it('walks the steps in the mockup order and stops at both ends', () => {
    expect(nextStep('about')).toBe('body');
    expect(nextStep('build')).toBeNull();
    expect(previousStep('about')).toBeNull();
    expect(previousStep('level')).toBe('goal');
  });
});

describe('body values', () => {
  it('turns the weight into a body entry and rejects weights outside 30–300 kg', () => {
    expect(weightEntryOf(ANSWERED)).toEqual({ weightKg: 80.5, waistCm: null, chestCm: null, hipsCm: null, bicepsCm: null });
    expect(weightEntryOf({ ...ANSWERED, weight: '29' })).toBeNull();
  });

  it('rejects heights outside 100–250 cm', () => {
    expect(isStepComplete('body', { ...ANSWERED, height: '99' }, TODAY)).toBe(false);
    expect(isStepComplete('body', { ...ANSWERED, height: '250' }, TODAY)).toBe(true);
  });
});

describe('toSurveyRequest', () => {
  it('builds the contract request from a complete draft', () => {
    expect(toSurveyRequest(ANSWERED, TODAY)).toEqual({
      birthDate: '1996-06-01',
      sex: 'male',
      heightCm: 180,
      goal: 'keep',
      level: 'mid',
      trainingDays: [5, 1, 3],
      trainingTime: '18:00',
    });
  });

  it('refuses a draft of a person under 18 (the server would answer AGE_OUT_OF_RANGE)', () => {
    expect(toSurveyRequest({ ...ANSWERED, year: '2010' }, TODAY)).toBeNull();
  });

  it('is null while an answer is missing', () => {
    expect(toSurveyRequest(EMPTY_DRAFT, TODAY)).toBeNull();
  });
});
