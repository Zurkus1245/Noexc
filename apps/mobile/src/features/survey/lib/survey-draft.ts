import {
  BodyEntryValuesSchema,
  type BodyEntryValues,
  type Goal,
  type Level,
  type LocalDate,
  LocalDateSchema,
  PutSurveyRequestSchema,
  type PutSurveyRequest,
  type Sex,
  SURVEY_AGE_RANGE,
  SURVEY_HEIGHT_CM_RANGE,
  SURVEY_TRAINING_DAYS_RANGE,
} from '@noexcuse/contracts';
import { ageOn } from '@noexcuse/domain';

export const STEPS = ['about', 'body', 'goal', 'level', 'schedule', 'build'] as const;
export type SurveyStep = (typeof STEPS)[number];

// The training times offered by the mockup; the contract accepts any HH:MM.
export const TRAINING_TIMES = ['07:00', '12:00', '18:00', '20:00'] as const;
export const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const;

export const nextStep = (step: SurveyStep): SurveyStep | null => STEPS[STEPS.indexOf(step) + 1] ?? null;
export const previousStep = (step: SurveyStep): SurveyStep | null => {
  const index = STEPS.indexOf(step);
  return index <= 0 ? null : (STEPS[index - 1] ?? null);
};

const WEIGHT_KG_RANGE = { min: 30, max: 300 } as const;
const DATE_PART_LENGTH = { day: 2, month: 2, year: 4 } as const;

export interface SurveyDraft {
  readonly day: string;
  readonly month: string;
  readonly year: string;
  readonly sex: Sex | null;
  readonly height: string;
  readonly weight: string;
  readonly goal: Goal | null;
  readonly level: Level | null;
  readonly trainingDays: readonly number[];
  readonly trainingTime: string;
}

export const EMPTY_DRAFT: SurveyDraft = {
  day: '',
  month: '',
  year: '',
  sex: null,
  height: '',
  weight: '',
  goal: null,
  level: null,
  trainingDays: [],
  trainingTime: TRAINING_TIMES[2],
};

// A decimal typed with a comma (Russian keyboards) or a dot; null while empty or not a number.
export const parseDecimal = (value: string): number | null => {
  const normalized = value.trim().replace(',', '.');
  if (normalized === '') return null;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
};

// The birth date from the three fields: a real calendar date, or null while incomplete or impossible.
export const birthDateOf = (draft: SurveyDraft): LocalDate | null => {
  if (draft.day.length === 0 || draft.month.length === 0 || draft.year.length !== DATE_PART_LENGTH.year) return null;
  const candidate = `${draft.year}-${draft.month.padStart(DATE_PART_LENGTH.month, '0')}-${draft.day.padStart(DATE_PART_LENGTH.day, '0')}`;
  const parsed = LocalDateSchema.safeParse(candidate);
  return parsed.success ? parsed.data : null;
};

export interface AgeStatus {
  readonly age: number;
  readonly adult: boolean;
}

// Age on the user's local today; adult only inside the range the server accepts.
export const ageStatus = (birthDate: LocalDate, today: LocalDate): AgeStatus => {
  const age = ageOn(birthDate, today);
  return { age, adult: age >= SURVEY_AGE_RANGE.min && age <= SURVEY_AGE_RANGE.max };
};

export const heightOf = (draft: SurveyDraft): number | null => {
  const height = parseDecimal(draft.height);
  if (height === null || !Number.isInteger(height)) return null;
  return height >= SURVEY_HEIGHT_CM_RANGE.min && height <= SURVEY_HEIGHT_CM_RANGE.max ? height : null;
};

export const weightOf = (draft: SurveyDraft): number | null => {
  const weight = parseDecimal(draft.weight);
  return weight !== null && weight >= WEIGHT_KG_RANGE.min && weight <= WEIGHT_KG_RANGE.max ? weight : null;
};

// Today's body entry carries the weight the survey was started with (the norm needs it).
export const weightEntryOf = (draft: SurveyDraft): BodyEntryValues | null => {
  const weightKg = weightOf(draft);
  const parsed = BodyEntryValuesSchema.safeParse({ weightKg, waistCm: null, chestCm: null, hipsCm: null, bicepsCm: null });
  return parsed.success ? parsed.data : null;
};

export const toggleTrainingDay = (days: readonly number[], day: number): number[] =>
  days.includes(day) ? days.filter((value) => value !== day) : [...days, day].sort((a, b) => a - b);

// The whole survey as the contract sees it, or null while any answer is missing or out of range.
export const toSurveyRequest = (draft: SurveyDraft, today: LocalDate): PutSurveyRequest | null => {
  const birthDate = birthDateOf(draft);
  const height = heightOf(draft);
  if (birthDate === null || height === null || draft.sex === null || draft.goal === null || draft.level === null) return null;
  if (!ageStatus(birthDate, today).adult) return null;
  const parsed = PutSurveyRequestSchema.safeParse({
    birthDate,
    sex: draft.sex,
    heightCm: height,
    goal: draft.goal,
    level: draft.level,
    trainingDays: [...draft.trainingDays],
    trainingTime: draft.trainingTime,
  });
  return parsed.success ? parsed.data : null;
};

// Whether the step's questions are all answered; Next stays disabled until they are.
export const isStepComplete = (step: SurveyStep, draft: SurveyDraft, today: LocalDate): boolean => {
  switch (step) {
    case 'about': {
      const birthDate = birthDateOf(draft);
      return birthDate !== null && ageStatus(birthDate, today).adult && draft.sex !== null;
    }
    case 'body':
      return heightOf(draft) !== null && weightOf(draft) !== null;
    case 'goal':
      return draft.goal !== null;
    case 'level':
      return draft.level !== null;
    case 'schedule':
      return draft.trainingDays.length >= SURVEY_TRAINING_DAYS_RANGE.min && draft.trainingDays.length <= SURVEY_TRAINING_DAYS_RANGE.max;
    case 'build':
      return toSurveyRequest(draft, today) !== null && weightEntryOf(draft) !== null;
  }
};
