import { Button, Card, Text } from '@noexcuse/ui';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { t } from '../../../shared/i18n';
import { useMe } from '../../account/hooks/useMe';
import { useCreateInvite } from '../hooks/useCoachActions';
import { InviteCodeCard } from './InviteCodeCard';

// Create a one-time invite code and show it once; used on the Invite screen and in the coach profile.
// Until the operator approves the application (ADR 0019) the coach sees its state instead: the server refuses invites.
export function InviteSection() {
  const approval = useMe(true).data?.coachApproval;
  if (approval === 'pending' || approval === 'rejected') return <ApplicationState approval={approval} />;
  return <CreateInvite />;
}

function ApplicationState({ approval }: { approval: 'pending' | 'rejected' }) {
  return (
    <Card variant="outline">
      <Text variant="heading">{t(approval === 'pending' ? 'coach.applicationPendingTitle' : 'coach.applicationRejectedTitle')}</Text>
      <Text tone="muted">{t(approval === 'pending' ? 'coach.applicationPendingText' : 'coach.applicationRejectedText')}</Text>
    </Card>
  );
}

function CreateInvite() {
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
