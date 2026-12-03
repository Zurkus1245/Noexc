import { useRouter } from 'expo-router';
import { Card, ListRow } from '@noexcuse/ui';
import { t } from '../../../shared/i18n';
import { ProfileScreen } from '../../account/screens/ProfileScreen';
import { useMe } from '../../account/hooks/useMe';
import { InviteSection } from '../components/InviteSection';
import { SPECIALIZATION_LABEL, knownSpecializations } from '../lib/specialization-labels';

// Prototype t-profile: the invite code lives in the profile, right under who the coach is. The code card carries its
// own heading, so the section adds none. The specialization row opens the same screen as onboarding.
export function CoachProfileScreen() {
  const router = useRouter();
  const profile = useMe(true).data?.coachProfile ?? null;
  const subtitle =
    profile === null
      ? undefined
      : `${knownSpecializations(profile.specializations).map((value) => t(SPECIALIZATION_LABEL[value])).join(' · ')} · ${profile.experienceYears} ${t('coachProfile.yearsUnit')}`;
  return (
    <ProfileScreen role="coach" badge={t('onboarding.roleCoach')}>
      <Card>
        <ListRow title={t('coachProfile.title')} subtitle={subtitle} onPress={() => router.push('/specialization')} />
      </Card>
      <Card>
        <InviteSection />
      </Card>
    </ProfileScreen>
  );
}
