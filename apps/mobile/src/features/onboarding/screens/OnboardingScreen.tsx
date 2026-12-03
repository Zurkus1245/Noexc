import { Redirect, useRouter } from 'expo-router';
import { Screen, ScreenHeader } from '@noexcuse/ui';
import { t } from '../../../shared/i18n';
import { useSession } from '../../../shared/session/session-store';
import { ProfileForm } from '../components/ProfileForm';
import { useCreateProfile } from '../hooks/useCreateProfile';

export function OnboardingScreen() {
  const token = useSession((state) => state.token);
  const createProfile = useCreateProfile();
  const router = useRouter();
  if (token === null) return <Redirect href="/sign-in" />;

  return (
    <Screen scroll>
      <ScreenHeader title={t('onboarding.title')} />
      <ProfileForm
        pending={createProfile.isPending}
        error={createProfile.error}
        onSubmit={(body) =>
          createProfile.mutate(body, {
            // A coach names their directions before the invite screen (prototype t-name → t-spec).
            onSuccess: (user) =>
              router.replace(user.role === 'coach' ? { pathname: '/specialization', params: { onboarding: 'true' } } : '/'),
          })
        }
      />
    </Screen>
  );
}
