import { useQuery } from '@tanstack/react-query';
import { useApi } from '../../../shared/api/api-context';
import { strengthQuery, workoutHistoryQuery, type CalendarRange } from '../api/client-api';

export const useWorkoutHistory = (range: CalendarRange) => {
  const api = useApi();
  return useQuery(workoutHistoryQuery(api, range));
};

export const useStrengthSeries = (range: CalendarRange) => {
  const api = useApi();
  return useQuery(strengthQuery(api, range));
};
