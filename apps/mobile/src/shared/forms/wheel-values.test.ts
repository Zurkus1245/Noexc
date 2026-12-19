import { wheelValues } from './wheel-values';

describe('wheelValues', () => {
  it('gives a value between the wheel steps a row of its own', () => {
    expect(wheelValues({ step: 2.5, min: 0, max: 10 }, 6.25)).toEqual([0, 2.5, 5, 6.25, 7.5, 10]);
  });

  it('does not repeat a value that is already a step', () => {
    expect(wheelValues({ step: 2.5, min: 0, max: 5 }, 2.5)).toEqual([0, 2.5, 5]);
  });
});
