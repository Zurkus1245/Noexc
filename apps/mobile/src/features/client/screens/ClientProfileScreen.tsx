import { useRouter } from 'expo-router';
import { Button, Card, Text } from '@noexcuse/ui';
import { t } from '../../../shared/i18n';
import { ProfileScreen } from '../../account/screens/ProfileScreen';

// Prototype c-profile: the coach link (list, or join by code) sits right under who the client is.
export function ClientProfileScreen() {
  const router = useRouter();
  return (
    <ProfileScreen role="client">
      <Card>
        <Text variant="label">{t('profile.coachSection')}</Text>
        <Button label={t('profile.myCoaches')} variant="secondary" onPress={() => router.navigate('/links')} />
        <Button label={t('profile.enterCode')} variant="secondary" onPress={() => router.navigate('/redeem')} />
      </Card>
    </ProfileScreen>
  );
}
