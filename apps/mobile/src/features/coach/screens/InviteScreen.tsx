import { Screen, ScreenHeader } from '@noexcuse/ui';
import { t } from '../../../shared/i18n';
import { InviteSection } from '../components/InviteSection';

export function InviteScreen() {
  return (
    <Screen scroll>
      <ScreenHeader title={t('coach.inviteTitle')} />
      <InviteSection />
    </Screen>
  );
}
