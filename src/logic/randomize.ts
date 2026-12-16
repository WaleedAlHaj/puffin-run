/**
 * Makes every appearance of a chunk different, so the endless run never repeats exactly:
 *  - the chunk may be mirrored left-to-right
 *  - each group of fish appears only some of the time
 *  - crabs, nets and gulls appear by chance, more often the further you've run
 *  - "maybe" spots (? on the ground, ! in the sky) can become an obstacle or stay empty
 *
 * Pure function: same chunk + same random numbers = same result, which keeps it testable.
 */
import type { Enemy, ParsedChunk, Solid, TilePos } from './levelParser';
import { stageAt } from './stages';

export const RANDOMIZE = {
  mirrorChance: 0.5,
  /** Chance that a whole group of fish appears. */
  fishGroupChance: 0.5,
  /** "Maybe" spots fill less often than placed obstacles. */
  slotFactor: 0.8,
} as const;

/** Chance a placed obstacle (k, n, g) appears. Set by the current stage. */
export function hazardChance(meters: number): number {
  return stageAt(meters).hazardChance;
}

/** Groups fish that touch each other (including diagonally), so an arc of fish appears or vanishes as a whole. */
export function fishGroups(fish: TilePos[]): TilePos[][] {
  const key = (p: TilePos) => `${p.col},${p.row}`;
  const remaining = new Map(fish.map((f) => [key(f), f]));
  const groups: TilePos[][] = [];

  for (const start of fish) {
    if (!remaining.has(key(start))) continue;
    const group: TilePos[] = [];
    const stack = [start];
    remaining.delete(key(start));
    while (stack.length > 0) {
      const f = stack.pop()!;
      group.push(f);
      for (let dc = -1; dc <= 1; dc++) {
        for (let dr = -1; dr <= 1; dr++) {
          const n = remaining.get(`${f.col + dc},${f.row + dr}`);
          if (n) {
            remaining.delete(key(n));
            stack.push(n);
          }
        }
      }
    }
    groups.push(group);
  }
  return groups;
}

export function mirrorChunk(chunk: ParsedChunk): ParsedChunk {
  const flip = <T extends TilePos>(p: T): T => ({ ...p, col: chunk.width - 1 - p.col });
  return {
    ...chunk,
    solids: chunk.solids.map(flip),
    fish: chunk.fish.map(flip),
    enemies: chunk.enemies.map(flip),
    nets: chunk.nets.map(flip),
    groundSlots: chunk.groundSlots.map(flip),
    skySlots: chunk.skySlots.map(flip),
  };
}

export function randomizeChunk(chunk: ParsedChunk, meters: number, rng: () => number): ParsedChunk {
  const base = rng() < RANDOMIZE.mirrorChance ? mirrorChunk(chunk) : chunk;
  const hazard = hazardChance(meters);
  const slot = hazard * RANDOMIZE.slotFactor;

  const fish = fishGroups(base.fish).filter(() => rng() < RANDOMIZE.fishGroupChance).flat();
  const enemies: Enemy[] = base.enemies.filter(() => rng() < hazard);
  const nets = base.nets.filter(() => rng() < hazard);

  // Ground slots: half crabs, half nets.
  for (const s of base.groundSlots) {
    if (rng() < slot) {
      if (rng() < 0.5) enemies.push({ ...s, kind: 'crab' });
      else nets.push({ ...s });
    }
  }
  for (const s of base.skySlots) {
    if (rng() < slot) enemies.push({ ...s, kind: 'gull' });
  }

  const solids: Solid[] = base.solids;
  return { ...base, solids, fish, enemies, nets, groundSlots: [], skySlots: [] };
}
