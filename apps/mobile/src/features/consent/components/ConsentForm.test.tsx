import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { CONSENT_VERSIONS } from '@noexcuse/contracts';
import { CLIENT_ID, CREATED_AT, USER_ID, renderWithApi, signInTestSession, stubFetch } from '../../../shared/test/api-harness';
import { ConsentForm } from './ConsentForm';

// Distinct, valid UUID per call so each grant carries its own Idempotency-Key.
jest.mock('expo-crypto', () => {
  let issued = 0;
  return { randomUUID: () => '00000000-0000-4000-8000-' + String(++issued).padStart(12, '0') };
});

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'en' }],
  getCalendars: () => [{ timeZone: 'Europe/Berlin' }],
}));

const CONTINUE = 'Next';
const ADULT_LABEL = 'I am 18 or older';
const TOS_LABEL = 'Terms and privacy policy';
const HEALTH_LABEL = 'Health data';
const MARKETING_LABEL = 'News and tips';

// The API echoes the stored consent: the request body plus server-assigned fields.
const storedConsent = (requestBody: unknown) => ({ ...(requestBody as object), id: CLIENT_ID, userId: USER_ID, createdAt: CREATED_AT });

const press = async (name: string) => fireEvent.press(screen.getByRole('checkbox', { name }));

describe('ConsentForm', () => {
  beforeEach(() => signInTestSession());

  it('blocks continue until the required consents are checked, then posts them at current versions', async () => {
    const requests = stubFetch(({ body }) => ({ status: 201, body: storedConsent(body) }));
    await renderWithApi(<ConsentForm role="client" />);

    const continueButton = screen.getByRole('button', { name: CONTINUE });
    expect(continueButton).toBeDisabled();
    await press(ADULT_LABEL);
    await press(TOS_LABEL);
    expect(continueButton).toBeDisabled();
    await press(HEALTH_LABEL);
    expect(continueButton).toBeEnabled();
    await fireEvent.press(continueButton);

    await waitFor(() => expect(requests).toHaveLength(3));
    expect(requests.map((request) => request.body)).toEqual([
      { type: 'adult', version: CONSENT_VERSIONS.adult, granted: true },
      { type: 'tos', version: CONSENT_VERSIONS.tos, granted: true },
      { type: 'health_data', version: CONSENT_VERSIONS.health_data, granted: true },
    ]);
    expect(requests.every((request) => request.method === 'POST' && request.path === '/v1/me/consents')).toBe(true);
    expect(requests[0]?.idempotencyKey).toBeDefined();
    expect(requests[0]?.idempotencyKey).not.toBe(requests[1]?.idempotencyKey);
  });

  it('requires 18+ and the terms from a coach and sends marketing only when it is checked', async () => {
    const requests = stubFetch(({ body }) => ({ status: 201, body: storedConsent(body) }));
    await renderWithApi(<ConsentForm role="coach" />);

    expect(screen.queryByRole('checkbox', { name: HEALTH_LABEL })).toBeNull();
    await press(ADULT_LABEL);
    await press(TOS_LABEL);
    await press(MARKETING_LABEL);
    await fireEvent.press(screen.getByRole('button', { name: CONTINUE }));

    await waitFor(() => expect(requests).toHaveLength(3));
    expect(requests.map((request) => request.body)).toEqual([
      { type: 'adult', version: CONSENT_VERSIONS.adult, granted: true },
      { type: 'tos', version: CONSENT_VERSIONS.tos, granted: true },
      { type: 'marketing', version: CONSENT_VERSIONS.marketing, granted: true },
    ]);
  });

  // Regression: the hint promised the coach would see the data, but onboarding grants health_data only; coach access is
  // asked when the client connects to a coach.
  it('says that a coach sees health data only after a separate permission', async () => {
    await renderWithApi(<ConsentForm role="client" />);
    expect(screen.getByText(/A coach sees them only if you allow it when you connect/)).toBeTruthy();
    expect(screen.queryByText(/turn this off in your profile/)).toBeNull();
  });

  it('starts with every consent unchecked', async () => {
    await renderWithApi(<ConsentForm role="client" />);
    for (const name of [ADULT_LABEL, TOS_LABEL, HEALTH_LABEL, MARKETING_LABEL]) {
      expect(screen.getByRole('checkbox', { name })).not.toBeChecked();
    }
  });
});
