import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError, type ApiClient } from '@noexcuse/api-client';
import type { BodyEntryValues, ClientSurvey, LocalDate, PutSurveyRequest } from '@noexcuse/contracts';
import { useApi } from '../../../shared/api/api-context';
import { bodyQueryKey, nutritionQueryKey } from '../../client/api/client-api';

export const surveyQueryKey = ['me', 'survey'] as const;

const NOT_FOUND_STATUS = 404;

// A client who has not answered the survey yet: the server answers 404, which is an answer, not a failure.
const surveyQuery = (api: ApiClient) => ({
  queryKey: surveyQueryKey,
  queryFn: async (): Promise<ClientSurvey | null> => {
    try {
      return await api.me.survey.get();
    } catch (error) {
      if (error instanceof ApiError && error.status === NOT_FOUND_STATUS) return null;
      throw error;
    }
  },
});

export const useSurvey = (enabled: boolean) => {
  const api = useApi();
  return useQuery({ ...surveyQuery(api), enabled });
};

// The weight of today goes first: a survey saved without it would leave the automatic norm empty.
export const useSaveSurvey = () => {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ survey, date, weight }: { survey: PutSurveyRequest; date: LocalDate; weight: BodyEntryValues }) => {
      await api.client.putBodyEntry(date, weight);
      return api.me.survey.put(survey);
    },
    onSuccess: (survey) => {
      queryClient.setQueryData(surveyQueryKey, survey);
      void queryClient.invalidateQueries({ queryKey: bodyQueryKey });
      void queryClient.invalidateQueries({ queryKey: nutritionQueryKey });
    },
  });
};
