import { ApiError } from '@noexcuse/api-client';
import type { Role, User } from '@noexcuse/contracts';
import { useConsents } from '../../consent/hooks/useConsentActions';
import { hasPendingRequiredConsent } from '../../consent/lib/required-consents';
import { useSurveySchedule } from '../../survey/hooks/useSurvey';
import { blockingError } from '../../../shared/api/api-error';
import { useSession } from '../../../shared/session/session-store';
import { useMe } from './useMe';

// Single routing decision for every account-bound screen: profile, then mandatory consents, then the client's
// survey (ADR 0014), then the app.
export type AccountGate =
  | { readonly status: 'loading' }
  | { readonly status: 'signed-out' }
  | { readonly status: 'error'; readonly error: unknown; readonly retry: () => void }
  | { readonly status: 'onboarding' }
  | { readonly status: 'consent'; readonly role: Role }
  | { readonly status: 'survey' }
  | { readonly status: 'ready'; readonly user: User };

export const useAccountGate = (): AccountGate => {
  const signedIn = useSession((state) => state.token !== null);
  const me = useMe(signedIn);
  const user = me.data;
  // Consents and the survey are decided per role; a profile whose role this app does not know passes through.
  const role = user?.role === 'coach' || user?.role === 'client' ? user.role : null;
  const consents = useConsents(signedIn && role !== null);
  const consentsCurrent = consents.data !== undefined && role !== null && !hasPendingRequiredConsent(consents.data, role);
  const survey = useSurveySchedule(signedIn && role === 'client' && consentsCurrent);

  if (!signedIn) return { status: 'signed-out' };
  if (blockingError(me) !== null) {
    if (me.error instanceof ApiError && me.error.code === 'PROFILE_REQUIRED') return { status: 'onboarding' };
    return { status: 'error', error: me.error, retry: () => void me.refetch() };
  }
  if (user === undefined) return { status: 'loading' };
  if (user.role === 'unknown') return { status: 'ready', user };
  if (blockingError(consents) !== null) return { status: 'error', error: consents.error, retry: () => void consents.refetch() };
  if (consents.data === undefined) return { status: 'loading' };
  if (hasPendingRequiredConsent(consents.data, user.role)) return { status: 'consent', role: user.role };
  if (user.role === 'client') {
    if (blockingError(survey) !== null) return { status: 'error', error: survey.error, retry: () => void survey.refetch() };
    if (survey.data === undefined) return { status: 'loading' };
    if (survey.data === null) return { status: 'survey' };
  }
  return { status: 'ready', user };
};
