import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Card } from '@noexcuse/ui';
import type { LocalDate } from '@noexcuse/contracts';
import { useApi } from '../../../shared/api/api-context';
import { blockingError } from '../../../shared/api/api-error';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { LoadingView } from '../../../shared/components/LoadingView';
import type { Period } from '../../../shared/progress/periods';
import { RecordsCard } from '../../../shared/progress/RecordsCard';
import { StrengthPanel } from '../../../shared/progress/StrengthPanel';
import { WorkoutHistoryCard } from '../../../shared/progress/WorkoutHistoryCard';
import { recordsRange } from '../../../shared/progress/strength';
import { coachHistoryQuery, coachStrengthQuery } from '../api/coach-api';
import { BodyEntriesCard } from './BodyEntriesCard';

interface ClientProgressProps {
  readonly clientId: string;
  readonly today: LocalDate;
}

// Prototype t-client «Прогресс»: the same strength, records and history the client sees (current link only),
// then body measurements; a workout opens its plan-vs-fact screen.
export function ClientProgress({ clientId, today }: ClientProgressProps) {
  const api = useApi();
  const router = useRouter();
  const range = recordsRange(today);
  const strength = useQuery(coachStrengthQuery(api, clientId, range));
  const history = useQuery(coachHistoryQuery(api, clientId, range));
  const [period, setPeriod] = useState<Period>('all');
  const [selected, setSelected] = useState<string | null>(null);

  return (
    <>
      <Card>
        {blockingError(strength) !== null ? <ApiErrorBanner error={strength.error} onRetry={() => void strength.refetch()} /> : null}
        {strength.isPending ? <LoadingView /> : null}
        {strength.data === undefined ? null : (
          <StrengthPanel
            exercises={strength.data.exercises}
            today={today}
            period={period}
            onPeriod={setPeriod}
            selectedName={selected}
            onSelect={setSelected}
          />
        )}
      </Card>
      <RecordsCard exercises={strength.data?.exercises ?? []} onSelect={setSelected} />
      {blockingError(history) !== null ? <ApiErrorBanner error={history.error} onRetry={() => void history.refetch()} /> : null}
      <WorkoutHistoryCard items={history.data?.items ?? []} onOpen={(logId) => router.push(`/clients/${clientId}/log/${logId}`)} />
      <BodyEntriesCard clientId={clientId} today={today} />
    </>
  );
}
