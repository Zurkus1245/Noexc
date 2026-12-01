import type { CalendarEntry } from '@noexcuse/contracts';
import { adherencePercent } from './adherence';

const withStatuses = (...statuses: CalendarEntry['dayStatus'][]) => statuses.map((dayStatus) => ({ dayStatus }));

describe('adherencePercent', () => {
  it('is null when no workout was due', () => {
    expect(adherencePercent([])).toBeNull();
    expect(adherencePercent(withStatuses('paused', 'not_marked'))).toBeNull();
  });

  it('counts done out of done, partial and missed days', () => {
    expect(adherencePercent(withStatuses('done', 'done', 'missed', 'partial'))).toBe(50);
  });

  it('ignores paused and not-yet-marked days', () => {
    expect(adherencePercent(withStatuses('done', 'paused', 'not_marked', 'done'))).toBe(100);
  });

  it('rounds to a whole percent', () => {
    expect(adherencePercent(withStatuses('done', 'missed', 'missed'))).toBe(33);
  });
});
