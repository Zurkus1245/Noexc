import { Button, Text } from '@noexcuse/ui';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { t } from '../../../shared/i18n';
import { useCreateInvite } from '../hooks/useCoachActions';
import { InviteCodeCard } from './InviteCodeCard';

// Create a one-time invite code and show it once; used on the Invite screen and in the coach profile.
export function InviteSection() {
  const invite = useCreateInvite();
  const created = invite.data;
  return (
    <>
      {created === undefined ? <Text tone="muted">{t('coach.inviteHint')}</Text> : null}
      {created === undefined ? (
        <Button label={t('coach.createInvite')} loading={invite.isPending} onPress={() => invite.mutate()} />
      ) : (
        <>
          <InviteCodeCard code={created.code} expiresAt={created.expiresAt} />
          <Button label={t('coach.createAnother')} variant="secondary" onPress={() => invite.reset()} />
        </>
      )}
      {invite.isError ? <ApiErrorBanner error={invite.error} onRetry={() => invite.mutate()} /> : null}
    </>
  );
}
