import { Button, Sheet, Text } from '@noexcuse/ui';
import type { CoachClient } from '@noexcuse/contracts';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { confirm } from '../../../shared/components/confirm';
import { t } from '../../../shared/i18n';
import { useLinkAction } from '../hooks/useCoachActions';

interface ManageClientSheetProps {
  readonly visible: boolean;
  readonly clientId: string;
  readonly link: CoachClient;
  readonly onClose: () => void;
  // Opens the flag sheet; the parent closes this one.
  readonly onFlag: () => void;
}

// Link actions the server supports for the coach: pause and resume are reversible; ending the link is confirmed first.
export function ManageClientSheet({ visible, clientId, link, onClose, onFlag }: ManageClientSheetProps) {
  const action = useLinkAction(clientId, link.id);

  const unlink = async () => {
    const confirmed = await confirm({
      title: 'coach.unlinkTitle',
      body: t('coach.unlinkBody'),
      confirm: 'coach.unlinkConfirm',
      destructive: true,
    });
    if (confirmed) action.mutate('end');
  };

  const canPause = link.status === 'active';
  const canResume = link.status === 'paused';
  const canEnd = link.status === 'active' || link.status === 'paused';

  return (
    <Sheet visible={visible} title={t('coach.manage')} onClose={onClose}>
      {canPause || canResume || canEnd ? null : <Text tone="muted">{t('coach.linkEnded')}</Text>}
      {canEnd ? <Button label={t('flag.set')} variant="secondary" onPress={onFlag} /> : null}
      {canPause ? <Button label={t('coach.pause')} variant="secondary" disabled={action.isPending} onPress={() => action.mutate('pause')} /> : null}
      {canResume ? <Button label={t('coach.resume')} variant="secondary" disabled={action.isPending} onPress={() => action.mutate('resume')} /> : null}
      {canEnd ? <Button label={t('coach.unlink')} variant="danger" disabled={action.isPending} onPress={() => void unlink()} /> : null}
      {action.isError ? <ApiErrorBanner error={action.error} /> : null}
    </Sheet>
  );
}
