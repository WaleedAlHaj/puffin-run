import { describe, expect, it } from 'vitest';
import { GRAVITY, PLAYER, TILE } from '../src/constants';
import { fairnessProblems, isJumpPossible, maxJumpHeight } from '../src/logic/fairness';
import { GROUND_ROW, parseChunk, surfaceRows } from '../src/logic/levelParser';
import { createRng } from '../src/logic/random';
import { mirrorChunk } from '../src/logic/randomize';
import { generateHills } from '../src/logic/terrainGen';

/** A 15-row chunk from a list of surface rows per column (null = water). */
function chunkFromProfile(profile: (number | null)[]): string[] {
  return Array.from({ length: 15 }, (_, row) =>
    profile.map((top) => (top !== null && row >= top ? '#' : '.')).join(''));
}

describe('jump physics', () => {
  it('matches the tuning constants', () => {
    expect(maxJumpHeight()).toBeCloseTo((PLAYER.jumpVelocity ** 2) / (2 * GRAVITY));
  });

  it('allows climbing 3 tiles but not 4', () => {
    expect(isJumpPossible(0, 3 * TILE)).toBe(true);
    expect(isJumpPossible(0, 4 * TILE)).toBe(false);
  });

  it('allows wider gaps when not climbing', () => {
    expect(isJumpPossible(5 * TILE, 0)).toBe(true);
    expect(isJumpPossible(5 * TILE, 2 * TILE)).toBe(false);
    expect(isJumpPossible(6 * TILE, 0)).toBe(false);
  });

  it('drops are easier than climbs', () => {
    expect(isJumpPossible(5 * TILE, -3 * TILE)).toBe(true);
  });
});

describe('fairnessProblems', () => {
  const g = GROUND_ROW;

  it('accepts gentle hills', () => {
    expect(fairnessProblems(parseChunk(chunkFromProfile([g, g, g - 2, g - 2, g - 3, g - 1, g, g])))).toEqual([]);
  });

  it('rejects a wall that is too tall', () => {
    expect(fairnessProblems(parseChunk(chunkFromProfile([g, g, g, g - 4, g - 4, g, g, g])))).toHaveLength(2);
  });

  it('rejects a drop that would become an impossible climb when mirrored', () => {
    const chunk = parseChunk(chunkFromProfile([g, g, g - 4, g - 4, g, g]));
    expect(fairnessProblems(chunk).length).toBeGreaterThan(0);
    expect(fairnessProblems(mirrorChunk(chunk)).length).toBeGreaterThan(0);
  });

  it('rejects a gap too wide to jump', () => {
    expect(fairnessProblems(parseChunk(chunkFromProfile([g, g, null, null, null, null, null, null, g, g])))).toHaveLength(1);
  });

  it('ignores high bonus wharves when there is ground underneath', () => {
    const rows = chunkFromProfile([g, g, g, g, g, g]);
    rows[g - 5] = '..==..';
    expect(fairnessProblems(parseChunk(rows))).toEqual([]);
  });
});

describe('generateHills', () => {
  const samples = [0, 1, 2].flatMap((tier) => {
    const rng = createRng(100 + tier);
    return Array.from({ length: 150 }, () => ({ tier, rows: generateHills(rng, tier) }));
  });

  it('always produces valid, fair chunks', () => {
    for (const { rows } of samples) {
      const chunk = parseChunk(rows); // throws if the format is wrong or the ends are not ground
      expect(fairnessProblems(chunk)).toEqual([]);
    }
  });

  it('actually goes up and down', () => {
    for (const { rows } of samples) {
      const tops = surfaceRows(parseChunk(rows)).filter((t): t is number => t !== null);
      expect(Math.min(...tops)).toBeLessThan(GROUND_ROW); // at least one hill
    }
  });

  it('adds pits more often at higher difficulty', () => {
    const pits = (tier: number) => samples
      .filter((s) => s.tier === tier)
      .filter((s) => surfaceRows(parseChunk(s.rows)).some((t) => t === null)).length;
    expect(pits(2)).toBeGreaterThan(pits(0));
  });

  it('rarely repeats itself', () => {
    expect(new Set(samples.map((s) => s.rows.join('\n'))).size).toBeGreaterThan(samples.length * 0.95);
  });
});
