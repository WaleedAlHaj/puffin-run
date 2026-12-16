import { describe, expect, it } from 'vitest';
import { shiftDeadlines } from '../src/logic/pause';

describe('shiftDeadlines', () => {
  it('pushes active timers back by the length of the pause', () => {
    // Paused at t=1000 with 3 s of flight left, resumed at t=11000.
    const result = shiftDeadlines({ flyingUntil: 4000 }, 10_000, 11_000);
    expect(result.flyingUntil).toBe(14_000); // still 3 s of flight after resuming
  });

  it('leaves finished and unset timers alone', () => {
    const result = shiftDeadlines({ stunnedUntil: 500, slowedUntil: 0, lastGroundedAt: -Infinity }, 2000, 5000);
    expect(result).toEqual({ stunnedUntil: 500, slowedUntil: 0, lastGroundedAt: -Infinity });
  });

  it('does not change the original object', () => {
    const original = { flyingUntil: 4000 };
    shiftDeadlines(original, 1000, 4500);
    expect(original.flyingUntil).toBe(4000);
  });
});
