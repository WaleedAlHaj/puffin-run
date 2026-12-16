/**
 * Turns a text map (one string per row) into the positions of everything in it.
 * Kept free of Phaser so it can be unit tested quickly.
 *
 * The endless world is built from "chunks": short hand-designed sections that are
 * shuffled together at runtime. Every chunk is parsed and validated with this code.
 */

export type SolidKind = 'rock' | 'wharf';
export type EnemyKind = 'crab' | 'gull';

export interface TilePos {
  col: number;
  row: number;
}

export interface Solid extends TilePos {
  kind: SolidKind;
  /** True if nothing solid sits directly above, so the tile gets a grassy top. */
  exposedTop: boolean;
}

export interface Enemy extends TilePos {
  kind: EnemyKind;
}

export interface ParsedChunk {
  width: number;
  height: number;
  solids: Solid[];
  fish: TilePos[];
  enemies: Enemy[];
  nets: TilePos[];
  /** "Maybe" spots on the ground (?) that can become a crab, a net, or nothing. */
  groundSlots: TilePos[];
  /** "Maybe" spots in the sky (!) that can become a gull or nothing. */
  skySlots: TilePos[];
}

export const CHUNK_HEIGHT = 15;
/** Rows 13 and 14 are the ground line that chunks join on. */
export const GROUND_ROW = 13;

const SOLID_CHARS: Record<string, SolidKind> = { '#': 'rock', '=': 'wharf' };
const ENEMY_CHARS: Record<string, EnemyKind> = { k: 'crab', g: 'gull' };
const KNOWN = new Set(['.', '#', '=', 'c', 'k', 'g', 'n', '?', '!']);

export class LevelFormatError extends Error {}

export function parseChunk(rows: string[]): ParsedChunk {
  if (rows.length !== CHUNK_HEIGHT) {
    throw new LevelFormatError(`Chunk must have ${CHUNK_HEIGHT} rows, found ${rows.length}`);
  }

  const width = rows[0].length;
  const solids: Solid[] = [];
  const fish: TilePos[] = [];
  const enemies: Enemy[] = [];
  const nets: TilePos[] = [];
  const groundSlots: TilePos[] = [];
  const skySlots: TilePos[] = [];

  rows.forEach((line, row) => {
    if (line.length !== width) {
      throw new LevelFormatError(`Row ${row} is ${line.length} wide, expected ${width}`);
    }
    [...line].forEach((ch, col) => {
      if (!KNOWN.has(ch)) {
        throw new LevelFormatError(`Unknown character '${ch}' at row ${row}, column ${col}`);
      }
      if (ch in SOLID_CHARS) {
        const above = row > 0 ? rows[row - 1][col] : '.';
        solids.push({ col, row, kind: SOLID_CHARS[ch], exposedTop: !(above in SOLID_CHARS) });
      } else if (ch in ENEMY_CHARS) {
        enemies.push({ col, row, kind: ENEMY_CHARS[ch] });
      } else if (ch === 'c') {
        fish.push({ col, row });
      } else if (ch === 'n') {
        nets.push({ col, row });
      } else if (ch === '?') {
        groundSlots.push({ col, row });
      } else if (ch === '!') {
        skySlots.push({ col, row });
      }
    });
  });

  // Chunks must start and end on solid ground so any two chunks can be joined safely.
  for (const col of [0, 1, width - 2, width - 1]) {
    if (rows[GROUND_ROW][col] !== '#') {
      throw new LevelFormatError(`Chunk must have ground at row ${GROUND_ROW} in its first and last two columns (column ${col})`);
    }
  }

  return { width, height: CHUNK_HEIGHT, solids, fish, enemies, nets, groundSlots, skySlots };
}

/** Fast "is there something solid at this tile?" lookups. */
export function solidLookup(chunk: ParsedChunk): (col: number, row: number) => boolean {
  const set = new Set(chunk.solids.map((s) => `${s.col},${s.row}`));
  return (col, row) => set.has(`${col},${row}`);
}

/** The highest solid row in each column (or null over open water). Used to draw the fox on the ground. */
export function surfaceRows(chunk: ParsedChunk): (number | null)[] {
  const tops: (number | null)[] = Array(chunk.width).fill(null);
  for (const s of chunk.solids) {
    const current = tops[s.col];
    if (current === null || s.row < current) tops[s.col] = s.row;
  }
  return tops;
}
