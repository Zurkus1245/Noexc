import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { TrainingTimePicker } from './TrainingTimePicker';

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'en' }],
  getCalendars: () => [{ timeZone: 'Europe/Berlin' }],
}));

let current = '';
function Harness({ initial }: { readonly initial: string }) {
  const [time, setTime] = useState(initial);
  current = time;
  return <TrainingTimePicker value={time} onChange={setTime} />;
}

describe('TrainingTimePicker', () => {
  it('picks a preset in one tap', async () => {
    await render(<Harness initial="18:00" />);
    await fireEvent.press(screen.getByRole('tab', { name: '07:00' }));
    expect(current).toBe('07:00');
  });

  it('sets any time on the 5-minute grid through "Other" and shows it in place of the label', async () => {
    await render(<Harness initial="18:00" />);
    await fireEvent.press(screen.getByRole('tab', { name: 'Other' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Fewer hours' }));
    await fireEvent.press(screen.getByRole('button', { name: 'More minutes' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));

    expect(current).toBe('17:05');
    expect(screen.getByRole('tab', { name: '17:05', selected: true })).toBeTruthy();
  });
});
