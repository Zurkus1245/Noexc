import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { CREATED_AT, USER_ID, renderWithApi, signInTestSession, stubFetch } from '../../../shared/test/api-harness';
import { DisplayNameSheet } from './DisplayNameSheet';

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'en' }],
  getCalendars: () => [{ timeZone: 'Europe/Berlin' }],
}));

const SAVE = 'Save';
const CURRENT_NAME = 'Anna';
const NEW_NAME = 'Bob';

describe('DisplayNameSheet', () => {
  beforeEach(() => signInTestSession());

  it('saves the trimmed new name through PATCH /v1/me', async () => {
    const requests = stubFetch(({ method, body }) => {
      if (method !== 'PATCH') return { status: 500, body: {} };
      const { displayName } = body as { displayName: string };
      return { body: { id: USER_ID, role: 'client', displayName, timezone: 'Europe/Berlin', createdAt: CREATED_AT } };
    });
    await renderWithApi(<DisplayNameSheet visible currentName={CURRENT_NAME} onClose={jest.fn()} />);

    await fireEvent.changeText(screen.getByDisplayValue(CURRENT_NAME), `  ${NEW_NAME}  `);
    await fireEvent.press(screen.getByRole('button', { name: SAVE }));

    await waitFor(() => expect(requests).toHaveLength(1));
    expect(requests[0]).toMatchObject({ method: 'PATCH', path: '/v1/me', body: { displayName: NEW_NAME } });
  });

  it('keeps save disabled for a blank name and sends nothing', async () => {
    const requests = stubFetch(() => ({ status: 500, body: {} }));
    await renderWithApi(<DisplayNameSheet visible currentName={CURRENT_NAME} onClose={jest.fn()} />);

    await fireEvent.changeText(screen.getByDisplayValue(CURRENT_NAME), '   ');

    expect(screen.getByRole('button', { name: SAVE })).toBeDisabled();
    expect(requests).toHaveLength(0);
  });
});
