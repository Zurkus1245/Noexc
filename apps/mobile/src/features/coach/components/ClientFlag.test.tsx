import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { CLIENT_ID, renderWithApi, signInTestSession, stubFetch } from '../../../shared/test/api-harness';
import { FlagBanner } from './FlagBanner';
import { FlagSheet } from './FlagSheet';

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'en' }],
  getCalendars: () => [{ timeZone: 'Europe/Berlin' }],
}));

const FLAG_PATH = `/v1/coach/clients/${CLIENT_ID}/flag`;
const FLAG_TEXT = 'Knee pain';

describe('client flag', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    signInTestSession();
  });

  it('shows the flag on the client card and clears it with a null text', async () => {
    const requests = stubFetch((request) => (request.method === 'PUT' ? { body: { flag: null } } : { status: 404 }));
    await renderWithApi(<FlagBanner clientId={CLIENT_ID} flag={FLAG_TEXT} />);

    expect(screen.getByText(FLAG_TEXT)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Clear' }));

    await waitFor(() => expect(requests.some((request) => request.method === 'PUT')).toBe(true));
    expect(requests.find((request) => request.method === 'PUT')).toMatchObject({ path: FLAG_PATH, body: { text: null } });
  });

  it('sets the trimmed flag text from the sheet', async () => {
    const requests = stubFetch((request) => (request.method === 'PUT' ? { body: { flag: request.body } } : { status: 404 }));
    await renderWithApi(<FlagSheet visible clientId={CLIENT_ID} flag={null} onClose={jest.fn()} />);

    await fireEvent.changeText(screen.getByLabelText('Client flag'), `  ${FLAG_TEXT}  `);
    await fireEvent.press(screen.getByRole('button', { name: 'Save flag' }));

    await waitFor(() => expect(requests.some((request) => request.method === 'PUT')).toBe(true));
    expect(requests.find((request) => request.method === 'PUT')).toMatchObject({ path: FLAG_PATH, body: { text: FLAG_TEXT } });
  });

  it('refuses an empty flag in the sheet without a request', async () => {
    const requests = stubFetch(() => ({ status: 404 }));
    await renderWithApi(<FlagSheet visible clientId={CLIENT_ID} flag={null} onClose={jest.fn()} />);

    await fireEvent.changeText(screen.getByLabelText('Client flag'), '   ');
    await fireEvent.press(screen.getByRole('button', { name: 'Save flag' }));

    expect(await screen.findByText('Check this field')).toBeTruthy();
    expect(requests.some((request) => request.method === 'PUT')).toBe(false);
  });
});
