import {
  BodyEntryValuesSchema,
  type ClientSurvey,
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
import { parseDecimal } from '../../../shared/forms/number-input';
import { DEFAULT_TRAINING_TIME } from './training-time';

export const STEPS = ['about', 'body', 'goal', 'level', 'schedule', 'build'] as const;
export type SurveyStep = (typeof STEPS)[number];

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
  trainingTime: DEFAULT_TRAINING_TIME,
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
  return Number.isInteger(height) && height >= SURVEY_HEIGHT_CM_RANGE.min && height <= SURVEY_HEIGHT_CM_RANGE.max ? height : null;
};

// The contract's step (0.1 kg) is checked here, on the body step: a value it refuses must not surface on the last one.
export const weightOf = (draft: SurveyDraft): number | null => {
  const weight = BodyEntryValuesSchema.shape.weightKg.safeParse(parseDecimal(draft.weight)).data ?? null;
  return weight !== null && weight >= WEIGHT_KG_RANGE.min && weight <= WEIGHT_KG_RANGE.max ? weight : null;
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
      return toSurveyRequest(draft, today) !== null && weightOf(draft) !== null;
  }
};

// The stored survey as a PUT body, or null when it holds a value this app version does not know ('unknown'): sending
// it back would overwrite what a newer app saved.
export const editableSurvey = (survey: ClientSurvey): PutSurveyRequest | null =>
  survey.sex === 'unknown' || survey.goal === 'unknown' || survey.level === 'unknown'
    ? null
    : { ...survey, sex: survey.sex, goal: survey.goal, level: survey.level };
