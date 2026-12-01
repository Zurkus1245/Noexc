import { formatRestClock } from './rest-clock';

describe('formatRestClock', () => {
  it.each([
    [0, '0:00'],
    [45, '0:45'],
    [60, '1:00'],
    [65, '1:05'],
    [600, '10:00'],
  ])('formats %i seconds as %s', (seconds, expected) => {
    expect(formatRestClock(seconds)).toBe(expected);
  });
});
