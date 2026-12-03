import { type PutSurveyRequest, utcMsToLocalDate } from '@noexcuse/contracts';
import type { SurveyRow } from './survey.repository';

// Null until the survey is complete. The stored values were validated by the contract on write.
export const toSurvey = (row: SurveyRow): PutSurveyRequest | null => {
  if (row.birthDate === null || row.sex === null || row.heightCm === null || row.goal === null) return null;
  if (row.level === null || row.trainingTime === null) return null;
  return {
    birthDate: utcMsToLocalDate(row.birthDate.getTime()),
    sex: row.sex,
    heightCm: row.heightCm,
    goal: row.goal,
    level: row.level,
    trainingDays: row.trainingDays,
    trainingTime: row.trainingTime,
  };
};
