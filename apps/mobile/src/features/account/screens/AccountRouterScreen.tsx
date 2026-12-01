import { Redirect } from 'expo-router';
import { Screen, Text } from '@noexcuse/ui';
import type { User } from '@noexcuse/contracts';
import { t } from '../../../shared/i18n';
import { AccountGate } from '../components/AccountGate';

// Where each role lands after sign-in. Both groups have a "today" screen, so the group is part of the path: a bare
// "/today" would resolve to the first group and bounce the other role. An unknown role (newer server) is not routed.
const HOME_ROUTE: Record<User['role'], string | null> = {
  coach: '/(coach)/(tabs)/today',
  client: '/(client)/(tabs)/today',
  unknown: null,
};

export function AccountRouterScreen() {
  return (
    <AccountGate>
      {(user) => {
        const home = HOME_ROUTE[user.role];
        if (home === null) {
          return (
            <Screen>
              <Text tone="muted">{t('account.unsupportedRole')}</Text>
            </Screen>
          );
        }
        return <Redirect href={home} />;
      }}
    </AccountGate>
  );
}
