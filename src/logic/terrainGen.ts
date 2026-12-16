/**
 * Generates brand-new hilly terrain chunks at runtime: climbs, drops, valleys and pits.
 *
 * Approach: "generate, then validate". Build a random height profile within rough limits,
 * turn it into a normal text chunk, and run the same parser and fairness checks that
 * hand-made chunks must pass. If it fails, throw it away and try again.
 */
import { CHUNK_HEIGHT, GROUND_ROW, parseChunk } from './levelParser';
import { fairnessProblems } from './fairness';

export const GENERATED_NAME = 'generated-hills';

/** Highest a generated surface can go (row number; smaller = higher). */
const TOP_LIMIT = 7;

const randInt = (rng: () => number, min: number, max: number) => min + Math.floor(rng() * (max - min + 1));

/** Surface row for each column, or null for open water. */
function generateProfile(rng: () => number, tier: number): (number | null)[] {
  const width = randInt(rng, 26, 34);
  const levels: (number | null)[] = Array(width).fill(null);
  levels[0] = levels[1] = levels[width - 2] = levels[width - 1] = GROUND_ROW;

  const maxStep = tier === 0 ? 2 : 3;
  const pitChance = [0.1, 0.25, 0.35][tier] ?? 0.35;
  let level = GROUND_ROW;
  let col = 2;

  while (col < width - 2) {
    if (rng() < pitChance && col > 3 && col < width - 6) {
      // A pit of open water
      const len = randInt(rng, 2, tier === 0 ? 2 : 3);
      col += len; // columns stay null
      level = Math.min(GROUND_ROW, Math.max(TOP_LIMIT, level + randInt(rng, -1, 1)));
      continue;
    }
    // A flat stretch, then a step up or down
    const len = randInt(rng, 2, 4);
    for (let i = 0; i < len && col < width - 2; i++) levels[col++] = level;
    // At ground level the only way is up; otherwise go up or down.
    const delta = level === GROUND_ROW ? -randInt(rng, 1, maxStep) : randInt(rng, -maxStep, maxStep);
    level = Math.min(GROUND_ROW, Math.max(TOP_LIMIT, level + delta));
  }

  // Smooth the end so it steps back down to ground level for the next chunk.
  let next = GROUND_ROW;
  for (let c = width - 3; c >= 2; c--) {
    const l = levels[c];
    if (l === null) continue;
    if (next - l > 3) levels[c] = next - 3;
    next = levels[c]!;
  }
  return levels;
}

function profileToRows(levels: (number | null)[], rng: () => number): string[] {
  const width = levels.length;
  const grid = Array.from({ length: CHUNK_HEIGHT }, () => Array<string>(width).fill('.'));

  levels.forEach((top, col) => {
    if (top === null) return;
    for (let row = top; row < CHUNK_HEIGHT; row++) grid[row][col] = '#';
  });

  // Fish arcs over high points, "maybe" obstacle spots on flat ground, one maybe-gull.
  for (let col = 3; col < width - 3; col++) {
    const top = levels[col];
    if (top === null) continue;
    const flat = levels[col - 1] === top && levels[col + 1] === top;
    if (top <= GROUND_ROW - 2 && rng() < 0.35) grid[top - 2][col] = 'c';
    else if (flat && rng() < 0.18 && grid[top - 1][col] === '.') grid[top - 1][col] = '?';
  }
  const skyCol = randInt(rng, 6, width - 6);
  if (grid[4][skyCol] === '.' && grid[5][skyCol] === '.') grid[4][skyCol] = '!';

  return grid.map((r) => r.join(''));
}

/** Returns a fair, freshly generated chunk as text rows (same format as hand-made chunks). */
export function generateHills(rng: () => number, tier: number): string[] {
  for (let attempt = 0; attempt < 60; attempt++) {
    const levels = generateProfile(rng, tier);
    const hasHill = levels.some((l) => l !== null && l < GROUND_ROW);
    const rows = profileToRows(levels, rng);
    if (hasHill && fairnessProblems(parseChunk(rows)).length === 0) return rows;
  }
  // Practically never reached: fall back to gentle flat ground.
  const flat = '.'.repeat(24);
  const ground = '#'.repeat(24);
  return [...Array(GROUND_ROW).fill(flat), ground, ground];
}
