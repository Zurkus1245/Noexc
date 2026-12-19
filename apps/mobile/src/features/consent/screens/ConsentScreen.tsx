import { Redirect } from 'expo-router';
import { Screen } from '@noexcuse/ui';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { LoadingView } from '../../../shared/components/LoadingView';
import { AccountDataCards } from '../../account/components/AccountDataCards';
import { useAccountGate } from '../../account/hooks/useAccountGate';
import { ConsentForm } from '../components/ConsentForm';
import { useConsents } from '../hooks/useConsentActions';

// Reached only through the account gate; once the consents are current the gate passes and this screen leaves.
export function ConsentScreen() {
  const gate = useAccountGate();
  // Someone who withdrew a consent already has data here: they can take it, sign out or delete it without agreeing again.
  const decidedBefore = (useConsents(gate.status === 'consent').data?.length ?? 0) > 0;
  switch (gate.status) {
    case 'loading':
      return <LoadingView />;
    case 'signed-out':
      return <Redirect href="/sign-in" />;
    case 'error':
      return (
        <Screen>
          <ApiErrorBanner error={gate.error} onRetry={gate.retry} />
        </Screen>
      );
    case 'onboarding':
      return <Redirect href="/onboarding" />;
    case 'ready':
      return <Redirect href="/" />;
    case 'consent':
      return <ConsentForm role={gate.role}>{decidedBefore ? <AccountDataCards /> : null}</ConsentForm>;
    case 'survey':
      return <Redirect href="/survey" />;
  }
}
