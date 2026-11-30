import { Alert } from 'react-native';
import { Avatar, Button, Card, ListRow } from '@noexcuse/ui';
import type { ClientLinkSummary } from '@noexcuse/contracts';
import { t } from '../../../shared/i18n';
import { statusLabelKey } from '../../../shared/i18n/link-status';

interface LinkRowProps {
  readonly link: ClientLinkSummary;
  readonly endPending: boolean;
  readonly onEnd: (linkId: string) => void;
}

export function LinkRow({ link, endPending, onEnd }: LinkRowProps) {
  const canEnd = link.status !== 'ended';
  const coachName = link.coachDisplayName ?? t('client.deletedCoach');

  const confirmEnd = () => {
    Alert.alert(t('client.endLinkTitle'), t('client.endLinkBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('client.endLink'), style: 'destructive', onPress: () => onEnd(link.id) },
    ]);
  };

  return (
    <Card>
      <ListRow title={coachName} subtitle={t(statusLabelKey(link.status))} leading={<Avatar name={coachName} />} />
      {canEnd ? (
        <Button label={t('client.endLink')} variant="secondary" loading={endPending} onPress={confirmEnd} />
      ) : null}
    </Card>
  );
}
