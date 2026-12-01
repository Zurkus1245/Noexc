import { memo } from 'react';
import { Avatar, Card, ListRow } from '@noexcuse/ui';
import type { CoachClientSummary } from '@noexcuse/contracts';
import { t } from '../../../shared/i18n';
import { statusLabelKey } from '../../../shared/i18n/link-status';
import { ClientStatusPill } from './ClientStatusPill';

interface ClientRowProps {
  readonly client: CoachClientSummary;
  readonly onPress: (client: CoachClientSummary) => void;
}

// Prototype t-clients row: who, the link state, and the training status as a pill.
export const ClientRow = memo(function ClientRow({ client, onPress }: ClientRowProps) {
  return (
    <Card>
      <ListRow
        title={client.displayName}
        subtitle={t(statusLabelKey(client.status))}
        leading={<Avatar name={client.displayName} />}
        trailing={<ClientStatusPill status={client.clientStatus} />}
        onPress={() => onPress(client)}
      />
    </Card>
  );
});
