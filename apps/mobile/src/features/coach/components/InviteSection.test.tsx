import { screen } from '@testing-library/react-native';
import { CREATED_AT, USER_ID, renderWithApi, signInTestSession, stubFetch } from '../../../shared/test/api-harness';
import { InviteSection } from './InviteSection';

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'en' }],
  getCalendars: () => [{ timeZone: 'Europe/Berlin' }],
}));

const coach = (coachApproval: string) => ({
  id: USER_ID,
  role: 'coach',
  displayName: 'Coach',
  timezone: 'Europe/Berlin',
  createdAt: CREATED_AT,
  coachProfile: null,
  coachApproval,
});

describe('InviteSection', () => {
  beforeEach(() => {
    signInTestSession();
  });

  it('shows the application under review instead of the invite button', async () => {
    stubFetch(() => ({ body: coach('pending') }));
    await renderWithApi(<InviteSection />);

    expect(await screen.findByText('Application under review')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Create invite' })).toBeNull();
  });

  it('says a declined application cannot invite', async () => {
    stubFetch(() => ({ body: coach('rejected') }));
    await renderWithApi(<InviteSection />);

    expect(await screen.findByText('Application declined')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Create invite' })).toBeNull();
  });

  it('offers the invite to an approved coach', async () => {
    stubFetch(() => ({ body: coach('approved') }));
    await renderWithApi(<InviteSection />);

    expect(await screen.findByRole('button', { name: 'Create invite' })).toBeTruthy();
  });
});
