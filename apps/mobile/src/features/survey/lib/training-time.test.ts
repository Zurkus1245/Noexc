import { isPresetTime, shiftHour, shiftMinutes, withTypedPart } from './training-time';

describe('training time editing', () => {
  it('recognises the quick presets only', () => {
    expect(isPresetTime('18:00')).toBe(true);
    expect(isPresetTime('17:05')).toBe(false);
  });

  it('moves the hour and wraps around midnight', () => {
    expect(shiftHour('17:05', 1)).toBe('18:05');
    expect(shiftHour('23:30', 1)).toBe('00:30');
    expect(shiftHour('00:30', -1)).toBe('23:30');
  });

  it('steps minutes on the 5-minute grid within the hour', () => {
    expect(shiftMinutes('17:00', 1)).toBe('17:05');
    expect(shiftMinutes('17:55', 1)).toBe('17:00');
    expect(shiftMinutes('17:00', -1)).toBe('17:55');
    expect(shiftMinutes('17:03', 1)).toBe('17:05');
    expect(shiftMinutes('17:03', -1)).toBe('17:00');
  });
});

describe('typed training time', () => {
  it('puts a typed hour or minute into the time and keeps the other part', () => {
    expect(withTypedPart('19:30', 'hours', '7')).toBe('07:30');
    expect(withTypedPart('19:30', 'minutes', '45')).toBe('19:45');
    expect(withTypedPart('19:30', 'minutes', '03')).toBe('19:03');
  });

  it('gives null for text that is not an hour or a minute', () => {
    for (const text of ['', '24', '-1', '1,5', 'ab', '123']) expect(withTypedPart('19:30', 'hours', text)).toBeNull();
    expect(withTypedPart('19:30', 'minutes', '60')).toBeNull();
  });
});
