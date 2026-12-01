import { Card } from '@noexcuse/ui';
import { ProfileScreen } from '../../account/screens/ProfileScreen';
import { InviteSection } from '../components/InviteSection';

// Prototype t-profile: the invite code lives in the profile, right under who the coach is. The code card carries its
// own heading, so the section adds none.
export function CoachProfileScreen() {
  return (
    <ProfileScreen role="coach">
      <Card>
        <InviteSection />
      </Card>
    </ProfileScreen>
  );
}
