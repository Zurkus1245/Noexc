import { memo } from 'react';
import { Avatar, Card, ListRow } from '@noexcuse/ui';
import type { CoachClientSummary } from '@noexcuse/contracts';
import { t } from '../../../shared/i18n';
import { clientStatusKey, statusLabelKey } from '../../../shared/i18n/link-status';

interface ClientRowProps {
  readonly client: CoachClientSummary;
  readonly onPress: (client: CoachClientSummary) => void;
}

export const ClientRow = memo(function ClientRow({ client, onPress }: ClientRowProps) {
  return (
    <Card>
      <ListRow
        title={client.displayName}
        subtitle={`${t(statusLabelKey(client.status))} · ${t(clientStatusKey(client.clientStatus))}`}
        leading={<Avatar name={client.displayName} />}
        onPress={() => onPress(client)}
      />
    </Card>
  );
});
