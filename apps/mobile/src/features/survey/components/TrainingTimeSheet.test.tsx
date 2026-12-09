import type { PutSurveyRequest } from '@noexcuse/contracts';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { problem, renderWithApi, signInTestSession, stubFetch } from '../../../shared/test/api-harness';
import { TrainingTimeSheet } from './TrainingTimeSheet';

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'en' }],
  getCalendars: () => [{ timeZone: 'Europe/Berlin' }],
}));

const SURVEY: PutSurveyRequest = {
  birthDate: '1996-06-01',
  sex: 'male',
  heightCm: 180,
  goal: 'strength',
  level: 'mid',
  trainingDays: [1, 3, 5],
  trainingTime: '18:00',
};

describe('TrainingTimeSheet', () => {
  beforeEach(() => signInTestSession());

  it('sends the stored survey back with only the new time, then closes', async () => {
    const requests = stubFetch(({ body }) => ({ body }));
    const onClose = jest.fn();
    await renderWithApi(<TrainingTimeSheet survey={SURVEY} onClose={onClose} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Fewer hours' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(requests).toEqual([expect.objectContaining({ method: 'PUT', path: '/v1/me/survey', body: { ...SURVEY, trainingTime: '17:00' } })]);
  });

  it('sends a typed time and ignores a typed hour out of range', async () => {
    const requests = stubFetch(({ body }) => ({ body }));
    const onClose = jest.fn();
    await renderWithApi(<TrainingTimeSheet survey={SURVEY} onClose={onClose} />);

    await fireEvent.changeText(screen.getByLabelText('Hours'), '25');
    await fireEvent.changeText(screen.getByLabelText('Minutes'), '40');
    await fireEvent.changeText(screen.getByLabelText('Hours'), '7');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(requests[0]?.body).toEqual({ ...SURVEY, trainingTime: '07:40' });
  });

  it('stays open with the error when the save fails', async () => {
    stubFetch(() => ({ status: 503, body: problem(503, 'INTERNAL') }));
    const onClose = jest.fn();
    await renderWithApi(<TrainingTimeSheet survey={SURVEY} onClose={onClose} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByRole('button', { name: 'Try again' })).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });
});
