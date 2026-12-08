import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError, type ApiClient } from '@noexcuse/api-client';
import { ClientSurveySchema, type ClientSurvey, type LocalDate, type PutSurveyRequest } from '@noexcuse/contracts';
import { useApi } from '../../../shared/api/api-context';
import { offlineRead } from '../../../shared/offline/read-cache';
import { bodyQueryKey, nutritionQueryKey } from '../../client/api/client-api';
import { withWeight } from '../../client/lib/body-values';

export const surveyQueryKey = ['me', 'survey'] as const;

export const surveyScheduleQueryKey = ['me', 'survey-schedule'] as const;

const NOT_FOUND_STATUS = 404;

// A client who has not answered the survey yet: the server answers 404, which is an answer, not a failure.
const readSurvey = async (api: ApiClient): Promise<ClientSurvey | null> => {
  try {
    return await api.me.survey.get();
  } catch (error) {
    if (error instanceof ApiError && error.status === NOT_FOUND_STATUS) return null;
    throw error;
  }
};

// The only part of the survey kept for offline use (ADR 0016): the rest describes the client's body.
const SurveyScheduleSchema = ClientSurveySchema.pick({ trainingDays: true }).nullable();

const toSchedule = (survey: ClientSurvey | null) => (survey === null ? null : { trainingDays: survey.trainingDays });

export const useSurvey = (enabled: boolean) => {
  const api = useApi();
  return useQuery({ queryKey: surveyQueryKey, queryFn: () => readSurvey(api), enabled });
};

// Whether the survey is filled (null: not yet) and the training days chosen in it.
export const useSurveySchedule = (enabled: boolean) => {
  const api = useApi();
  return useQuery({
    queryKey: surveyScheduleQueryKey,
    queryFn: async () => toSchedule(await readSurvey(api)),
    ...offlineRead(surveyScheduleQueryKey, SurveyScheduleSchema),
    enabled,
  });
};

// The weight of today goes first: a survey saved without it would leave the automatic norm empty.
export const useSaveSurvey = () => {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ survey, date, weightKg }: { survey: PutSurveyRequest; date: LocalDate; weightKg: number }) => {
      // Clients who used the app before the survey existed may have measurements for today; entries come newest first.
      const { items } = await api.client.listBodyEntries();
      await api.client.putBodyEntry(date, withWeight(items.find((entry) => entry.date === date) ?? null, weightKg));
      return api.me.survey.put(survey);
    },
    onSuccess: (survey) => {
      queryClient.setQueryData(surveyQueryKey, survey);
      queryClient.setQueryData(surveyScheduleQueryKey, toSchedule(survey));
      void queryClient.invalidateQueries({ queryKey: bodyQueryKey });
      void queryClient.invalidateQueries({ queryKey: nutritionQueryKey });
    },
  });
};

// Profile edit of the training time alone: the rest of the stored survey goes back unchanged.
export const useUpdateTrainingTime = () => {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ survey, trainingTime }: { survey: PutSurveyRequest; trainingTime: string }) =>
      api.me.survey.put({ ...survey, trainingTime }),
    onSuccess: (survey) => queryClient.setQueryData(surveyQueryKey, survey),
  });
};
