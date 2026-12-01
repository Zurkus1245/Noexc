import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Avatar, Button, Card, ListRow } from '@noexcuse/ui';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { t } from '../../../shared/i18n';
import { ProfileScreen } from '../../account/screens/ProfileScreen';
import { UnlinkCoachSheet } from '../components/UnlinkCoachSheet';
import { useMyLinks } from '../hooks/useClientActions';

// Prototype c-profile: the badge says whether a coach is linked; the coach card (or the code entry) sits under the person.
export function ClientProfileScreen() {
  const router = useRouter();
  const links = useMyLinks();
  const [unlinking, setUnlinking] = useState(false);
  const coachLink = links.data?.pages.flatMap((page) => page.items).find((link) => link.status !== 'ended');

  return (
    <ProfileScreen role="client" badge={t(coachLink === undefined ? 'profile.roleSolo' : 'profile.roleCoached')}>
      <Card>
        {links.isError ? <ApiErrorBanner error={links.error} onRetry={() => void links.refetch()} /> : null}
        {links.isPending || links.isError ? null : coachLink === undefined ? (
          <ListRow title={t('profile.enterCode')} onPress={() => router.navigate('/redeem')} />
        ) : (
          <>
            <ListRow
              title={coachLink.coachDisplayName ?? t('client.deletedCoach')}
              leading={<Avatar name={coachLink.coachDisplayName ?? ''} />}
            />
            <Button label={t('profile.unlinkRow')} variant="danger" onPress={() => setUnlinking(true)} />
            <UnlinkCoachSheet visible={unlinking} link={coachLink} onClose={() => setUnlinking(false)} />
          </>
        )}
      </Card>
    </ProfileScreen>
  );
}
