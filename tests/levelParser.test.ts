import { describe, expect, it } from 'vitest';
import { CHUNK_HEIGHT, GROUND_ROW, LevelFormatError, parseChunk, solidLookup, surfaceRows } from '../src/logic/levelParser';
import { CHUNKS } from '../src/levels/chunks';
import { fairnessProblems } from '../src/logic/fairness';

/** Builds a valid 15-row chunk from a few custom rows placed just above the ground. */
function makeChunk(rowsAboveGround: string[], width = rowsAboveGround[0]?.length ?? 6): string[] {
  const empty = '.'.repeat(width);
  const ground = '#'.repeat(width);
  const top = Array(GROUND_ROW - rowsAboveGround.length).fill(empty);
  return [...top, ...rowsAboveGround, ground, ground];
}

describe('parseChunk', () => {
  it('finds maybe-spots on the ground and in the sky', () => {
    const chunk = parseChunk(makeChunk(['..!...', '?.....']));
    expect(chunk.skySlots).toEqual([{ col: 2, row: 11 }]);
    expect(chunk.groundSlots).toEqual([{ col: 0, row: 12 }]);
  });

  it('finds fish, enemies, nets and terrain', () => {
    const chunk = parseChunk(makeChunk(['..c...', '.k.n=.']));
    expect(chunk.width).toBe(6);
    expect(chunk.height).toBe(CHUNK_HEIGHT);
    expect(chunk.fish).toEqual([{ col: 2, row: 11 }]);
    expect(chunk.enemies).toEqual([{ col: 1, row: 12, kind: 'crab' }]);
    expect(chunk.nets).toEqual([{ col: 3, row: 12 }]);
    expect(chunk.solids.find((s) => s.kind === 'wharf')).toMatchObject({ col: 4, row: 12 });
  });

  it('marks only tiles with open space above as having an exposed top', () => {
    const chunk = parseChunk(makeChunk(['......']));
    const top = chunk.solids.find((s) => s.col === 0 && s.row === GROUND_ROW)!;
    const below = chunk.solids.find((s) => s.col === 0 && s.row === GROUND_ROW + 1)!;
    expect(top.exposedTop).toBe(true);
    expect(below.exposedTop).toBe(false);
  });

  it('rejects the wrong number of rows', () => {
    expect(() => parseChunk(['######'])).toThrow(/15 rows/);
  });

  it('rejects rows of different widths', () => {
    const rows = makeChunk(['......']);
    rows[3] = '...';
    expect(() => parseChunk(rows)).toThrow(LevelFormatError);
  });

  it('rejects unknown characters', () => {
    expect(() => parseChunk(makeChunk(['..X...']))).toThrow(/Unknown character 'X'/);
  });

  it('requires ground at both ends so chunks join safely', () => {
    const rows = makeChunk(['......']);
    rows[GROUND_ROW] = '.' + rows[GROUND_ROW].slice(1);
    expect(() => parseChunk(rows)).toThrow(/ground/);
  });

  it('reports the surface height of each column, or null over water', () => {
    const rows = makeChunk(['..#...']);
    rows[GROUND_ROW] = '###.##';
    rows[GROUND_ROW + 1] = '###.##';
    const tops = surfaceRows(parseChunk(rows));
    expect(tops[0]).toBe(GROUND_ROW);
    expect(tops[2]).toBe(GROUND_ROW - 1);
    expect(tops[3]).toBeNull();
  });
});

describe('shipped chunks', () => {
  for (const def of CHUNKS) {
    it(`${def.name} is valid and fair`, () => {
      const chunk = parseChunk(def.rows);
      const isSolid = solidLookup(chunk);

      // Every climb, drop and gap can be made with the puffin's real jump, in both directions.
      expect(fairnessProblems(chunk)).toEqual([]);

      // Crabs and nets must sit on something solid.
      for (const e of chunk.enemies.filter((e) => e.kind === 'crab')) {
        expect(isSolid(e.col, e.row + 1), `crab at column ${e.col}`).toBe(true);
      }
      for (const n of chunk.nets) {
        expect(isSolid(n.col, n.row + 1), `net at column ${n.col}`).toBe(true);
      }
      // A "maybe" ground spot can become a crab or net, so it must be on solid ground too.
      for (const g of chunk.groundSlots) {
        expect(isSolid(g.col, g.row + 1), `? spot at column ${g.col}`).toBe(true);
      }
    });
  }

  it('has unique names and chunks in every tier', () => {
    const names = CHUNKS.map((c) => c.name);
    expect(new Set(names).size).toBe(names.length);
    for (const tier of [0, 1, 2]) expect(CHUNKS.some((c) => c.tier === tier)).toBe(true);
  });
});
