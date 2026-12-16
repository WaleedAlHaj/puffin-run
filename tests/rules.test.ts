import { describe, expect, it } from 'vitest';
import { CHUNKS } from '../src/levels/chunks';
import { createRng } from '../src/logic/random';
import {
  addFishToMeter, canFly, GULL_STEALS, stealFish, canJump, chooseChunk, CLOSE_CALL, COYOTE_MS, dangerLevel,
  FLIGHT, FOX, foxSpeed, isCaught, isStomp, JUMP_BUFFER_MS, metersRun, STOMP_TOLERANCE,
  trackCloseCall, unlockedTier,
} from '../src/logic/rules';

describe('distance', () => {
  it('measures whole metres from the start, never negative', () => {
    expect(metersRun(100, 100 + 32 * 5 + 10)).toBe(5);
    expect(metersRun(100, 50)).toBe(0);
  });
});

describe('the fox', () => {
  it('gets faster in later stages', () => {
    const gap = 150; // a normal chase distance: no catch-up sprint, no easing off
    expect(foxSpeed(700, gap)).toBeGreaterThan(foxSpeed(0, gap));
  });

  it('sprints to catch up when the puffin is far ahead', () => {
    expect(foxSpeed(0, FOX.farGap + 100)).toBeGreaterThan(foxSpeed(0, 150));
  });

  it('eases off slightly when very close, so near-misses are possible', () => {
    expect(foxSpeed(0, FOX.closeGap - 1)).toBeLessThan(foxSpeed(0, 150));
  });

  it('catches the puffin only when the gap is tiny', () => {
    expect(isCaught(FOX.catchGap - 1)).toBe(true);
    expect(isCaught(FOX.catchGap + 1)).toBe(false);
  });

  it('danger goes from 0 (safe) to 1 (caught)', () => {
    expect(dangerLevel(1000)).toBe(0);
    expect(dangerLevel(FOX.catchGap)).toBe(1);
    const mid = dangerLevel(200);
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(1);
  });
});

describe('close calls', () => {
  it('is earned only after getting close and then escaping', () => {
    let state = trackCloseCall(false, 300);
    expect(state).toEqual({ armed: false, earned: false }); // never close: nothing
    state = trackCloseCall(state.armed, CLOSE_CALL.triggerGap - 1);
    expect(state.armed).toBe(true);
    state = trackCloseCall(state.armed, 150);
    expect(state.earned).toBe(false); // not clear yet
    state = trackCloseCall(state.armed, CLOSE_CALL.escapeGap + 1);
    expect(state).toEqual({ armed: false, earned: true });
  });
});

describe('flight power-up', () => {
  it('fills one step per fish and stops at full', () => {
    let meter = 0;
    for (let i = 0; i < FLIGHT.fishNeeded + 5; i++) meter = addFishToMeter(meter);
    expect(meter).toBe(FLIGHT.fishNeeded);
  });

  it('can only start when full and not already flying', () => {
    expect(canFly(FLIGHT.fishNeeded, false)).toBe(true);
    expect(canFly(FLIGHT.fishNeeded - 1, false)).toBe(false);
    expect(canFly(FLIGHT.fishNeeded, true)).toBe(false);
  });
});

describe('gulls steal fish', () => {
  it('takes up to 3 fish from the flight meter', () => {
    expect(stealFish(10)).toEqual({ meter: 10 - GULL_STEALS, stolen: GULL_STEALS });
    expect(stealFish(2)).toEqual({ meter: 0, stolen: 2 });
    expect(stealFish(0)).toEqual({ meter: 0, stolen: 0 });
  });
});

describe('isStomp', () => {
  it('counts landing on top while falling', () => {
    expect(isStomp({ playerBottom: 100, playerVelocityY: 200, enemyTop: 100 })).toBe(true);
  });

  it('allows a small overlap into the enemy', () => {
    expect(isStomp({ playerBottom: 100 + STOMP_TOLERANCE, playerVelocityY: 50, enemyTop: 100 })).toBe(true);
    expect(isStomp({ playerBottom: 101 + STOMP_TOLERANCE, playerVelocityY: 50, enemyTop: 100 })).toBe(false);
  });

  it('is not a stomp when moving up or walking into the side', () => {
    expect(isStomp({ playerBottom: 100, playerVelocityY: -300, enemyTop: 100 })).toBe(false);
    expect(isStomp({ playerBottom: 130, playerVelocityY: 0, enemyTop: 100 })).toBe(false);
  });
});

describe('canJump (coyote time + jump buffer)', () => {
  it('jumps when grounded and jump was just pressed', () => {
    expect(canJump(1000, 1000, 1000)).toBe(true);
  });

  it('still jumps shortly after leaving a ledge', () => {
    expect(canJump(1000, 1000 - COYOTE_MS, 1000)).toBe(true);
    expect(canJump(1000, 1000 - COYOTE_MS - 1, 1000)).toBe(false);
  });

  it('remembers a jump pressed just before landing', () => {
    expect(canJump(1000, 1000, 1000 - JUMP_BUFFER_MS)).toBe(true);
    expect(canJump(1000, 1000, 1000 - JUMP_BUFFER_MS - 1)).toBe(false);
  });
});

describe('world generation', () => {
  it('unlocks harder tiers in later stages', () => {
    expect(unlockedTier(0)).toBe(0);
    expect(unlockedTier(200)).toBe(1);
    expect(unlockedTier(1000)).toBe(2);
  });

  it('only picks unlocked chunks and never repeats one back to back', () => {
    const rng = createRng(42);
    let previous: string | null = null;
    for (let i = 0; i < 500; i++) {
      const chunk = chooseChunk(CHUNKS, 50, previous, rng);
      expect(chunk.tier).toBe(0);
      expect(chunk.name).not.toBe(previous);
      previous = chunk.name;
    }
  });

  it('eventually uses every chunk once all tiers are unlocked', () => {
    const rng = createRng(7);
    const seen = new Set<string>();
    let previous: string | null = null;
    for (let i = 0; i < 1000; i++) {
      previous = chooseChunk(CHUNKS, 10000, previous, rng).name;
      seen.add(previous);
    }
    expect(seen.size).toBe(CHUNKS.length);
  });

  it('is repeatable with the same seed', () => {
    const run = (seed: number) => {
      const rng = createRng(seed);
      return Array.from({ length: 20 }, () => chooseChunk(CHUNKS, 10000, null, rng).name);
    };
    expect(run(123)).toEqual(run(123));
  });
});
