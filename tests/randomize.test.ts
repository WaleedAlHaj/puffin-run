import { describe, expect, it } from 'vitest';
import { CHUNKS } from '../src/levels/chunks';
import { GROUND_ROW, parseChunk, solidLookup, surfaceRows } from '../src/logic/levelParser';
import { createRng } from '../src/logic/random';
import { fishGroups, hazardChance, mirrorChunk, randomizeChunk } from '../src/logic/randomize';
import { BASE_STAGES } from '../src/logic/stages';

const parsed = CHUNKS.map((c) => ({ name: c.name, chunk: parseChunk(c.rows) }));
const totalHazards = (c: ReturnType<typeof parseChunk>) => c.enemies.length + c.nets.length;

describe('fishGroups', () => {
  it('groups touching fish, including diagonally', () => {
    const groups = fishGroups([
      { col: 0, row: 0 }, { col: 1, row: 1 }, { col: 2, row: 2 }, // one diagonal arc
      { col: 10, row: 0 }, // on its own
    ]);
    expect(groups.map((g) => g.length).sort()).toEqual([1, 3]);
  });
});

describe('mirrorChunk', () => {
  it('flips everything left-to-right and back again', () => {
    for (const { chunk } of parsed) {
      const mirrored = mirrorChunk(chunk);
      expect(mirrored.solids.length).toBe(chunk.solids.length);
      expect(mirrorChunk(mirrored)).toEqual(chunk);
    }
  });

  it('keeps every chunk joinable: ground stays at both ends', () => {
    for (const { chunk } of parsed) {
      const isSolid = solidLookup(mirrorChunk(chunk));
      for (const col of [0, 1, chunk.width - 2, chunk.width - 1]) expect(isSolid(col, GROUND_ROW)).toBe(true);
      expect(surfaceRows(mirrorChunk(chunk))).toEqual([...surfaceRows(chunk)].reverse());
    }
  });
});

describe('hazardChance', () => {
  it('rises with each stage and maxes out at 100%', () => {
    expect(hazardChance(0)).toBe(BASE_STAGES[0].hazardChance);
    expect(hazardChance(400)).toBeGreaterThan(hazardChance(0));
    expect(hazardChance(100000)).toBe(1);
  });
});

describe('randomizeChunk', () => {
  it('never invents terrain and only places things where the design allows', () => {
    const rng = createRng(1);
    for (const { chunk } of parsed) {
      for (let i = 0; i < 50; i++) {
        const r = randomizeChunk(chunk, 500, rng);
        expect(r.solids.length).toBe(chunk.solids.length);
        expect(r.fish.length).toBeLessThanOrEqual(chunk.fish.length);
        expect(totalHazards(r)).toBeLessThanOrEqual(totalHazards(chunk) + chunk.groundSlots.length + chunk.skySlots.length);
        // Crabs and nets always end up standing on something.
        const isSolid = solidLookup(r);
        for (const e of r.enemies.filter((e) => e.kind === 'crab')) expect(isSolid(e.col, e.row + 1)).toBe(true);
        for (const n of r.nets) expect(isSolid(n.col, n.row + 1)).toBe(true);
      }
    }
  });

  it('keeps fish arcs whole: a group appears completely or not at all', () => {
    const rng = createRng(2);
    // The first random number decides mirroring; force "no mirror" so positions can be compared directly.
    const noMirror = () => {
      let first = true;
      return () => (first ? ((first = false), 0.99) : rng());
    };
    for (const { chunk } of parsed) {
      const groups = fishGroups(chunk.fish);
      for (let i = 0; i < 20; i++) {
        const kept = new Set(randomizeChunk(chunk, 0, noMirror()).fish.map((f) => `${f.col},${f.row}`));
        for (const g of groups) {
          const count = g.filter((f) => kept.has(`${f.col},${f.row}`)).length;
          expect([0, g.length]).toContain(count);
        }
      }
    }
  });

  it('roughly halves the fish, and adds more obstacles further into a run', () => {
    const rng = createRng(3);
    let fishBefore = 0, fishAfter = 0, hazardsEarly = 0, hazardsLate = 0;
    for (let i = 0; i < 400; i++) {
      for (const { chunk } of parsed) {
        fishBefore += chunk.fish.length;
        fishAfter += randomizeChunk(chunk, 0, rng).fish.length;
        hazardsEarly += totalHazards(randomizeChunk(chunk, 0, rng));
        hazardsLate += totalHazards(randomizeChunk(chunk, 2000, rng));
      }
    }
    const ratio = fishAfter / fishBefore;
    expect(ratio).toBeGreaterThan(0.4);
    expect(ratio).toBeLessThan(0.6);
    expect(hazardsLate).toBeGreaterThan(hazardsEarly * 1.15);
  });

  it('produces different layouts for the same chunk', () => {
    const rng = createRng(4);
    const chunk = parsed.find((p) => p.name === 'net-run')!.chunk;
    const layouts = new Set(Array.from({ length: 30 }, () => JSON.stringify(randomizeChunk(chunk, 300, rng))));
    expect(layouts.size).toBeGreaterThan(10);
  });
});
