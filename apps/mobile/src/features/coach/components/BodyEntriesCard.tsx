import { useQuery } from '@tanstack/react-query';
import { Card, Text } from '@noexcuse/ui';
import { bodyDeltas } from '@noexcuse/domain';
import { useApi } from '../../../shared/api/api-context';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { BodyEntryRow } from '../../../shared/components/BodyEntryRow';
import { t } from '../../../shared/i18n';
import { coachBodyQuery } from '../api/coach-api';

// Read-only for the coach (FR-PROG-003): there is no edit or delete here, and none on the server.
export function BodyEntriesCard({ clientId }: { readonly clientId: string }) {
  const api = useApi();
  const body = useQuery(coachBodyQuery(api, clientId));

  if (body.isError) return <ApiErrorBanner error={body.error} onRetry={() => void body.refetch()} />;
  if (body.data === undefined) return null;

  const deltas = bodyDeltas(body.data.items);
  return (
    <Card>
      <Text variant="heading">{t('progress.coachTitle')}</Text>
      {body.data.items.length === 0 ? <Text tone="muted">{t('progress.empty')}</Text> : null}
      {body.data.items.map((entry, index) => {
        const entryDeltas = deltas[index];
        return entryDeltas === undefined ? null : <BodyEntryRow key={entry.date} entry={entry} deltas={entryDeltas} />;
      })}
    </Card>
  );
}
