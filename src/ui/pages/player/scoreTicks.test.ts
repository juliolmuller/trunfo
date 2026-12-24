import { describe, expect, it } from 'vitest';

import { scoreTicks } from './scoreTicks';

describe('scoreTicks', () => {
  it('covers every score in round steps', () => {
    expect(scoreTicks([0, 30, 75])).toEqual([0, 20, 40, 60, 80]);
  });

  it('includes zero among negative and positive scores', () => {
    expect(scoreTicks([-30, 45])).toEqual([-50, 0, 50]);
  });

  it('starts from zero, however high the scores are', () => {
    expect(scoreTicks([600, 640])).toEqual([0, 200, 400, 600, 800]);
  });

  describe('when every score is zero', () => {
    it('still has a range', () => {
      expect(scoreTicks([0, 0])).toEqual([0, 10]);
    });
  });
});
