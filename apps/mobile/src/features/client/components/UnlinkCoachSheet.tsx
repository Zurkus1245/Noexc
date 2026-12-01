import { Button, Sheet, Text } from '@noexcuse/ui';
import type { ClientLinkSummary } from '@noexcuse/contracts';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { t } from '../../../shared/i18n';
import { useEndLink } from '../hooks/useClientActions';

interface UnlinkCoachSheetProps {
  readonly visible: boolean;
  readonly link: ClientLinkSummary;
  readonly onClose: () => void;
}

// Ending the link closes the coach's access at once, so the sheet names the coach and asks once.
export function UnlinkCoachSheet({ visible, link, onClose }: UnlinkCoachSheetProps) {
  const endLink = useEndLink();
  const coachName = link.coachDisplayName ?? t('client.deletedCoach');
  return (
    <Sheet visible={visible} title={t('profile.unlinkTitle')} onClose={onClose}>
      <Text tone="muted">{t('profile.unlinkBody', { name: coachName })}</Text>
      {endLink.isError ? <ApiErrorBanner error={endLink.error} onRetry={() => endLink.mutate(link.id)} /> : null}
      <Button
        label={t('profile.unlink')}
        variant="danger"
        loading={endLink.isPending}
        onPress={() => endLink.mutate(link.id)}
      />
      <Button label={t('common.cancel')} variant="ghost" onPress={onClose} />
    </Sheet>
  );
}
