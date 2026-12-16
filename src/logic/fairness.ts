/**
 * Checks that a chunk can actually be beaten, using the puffin's real jump physics
 * (jump speed, gravity and run speed from constants.ts), not guesswork.
 *
 * Every pair of neighbouring landing spots is checked in BOTH directions, because
 * chunks can be mirrored at runtime: a safe drop becomes a climb when flipped.
 */
import { GRAVITY, PLAYER, TILE } from '../constants';
import type { ParsedChunk } from './levelParser';

/** Feet must clear a ledge by this much to land on it. */
const CLEARANCE_PX = 6;
/** The puffin's body must get this far past the edge to stand on the landing. */
const LANDING_MARGIN_PX = 10;

/** Highest the puffin can jump (px). */
export function maxJumpHeight(): number {
  const v = -PLAYER.jumpVelocity;
  return (v * v) / (2 * GRAVITY);
}

/**
 * Can the puffin jump across a gap of `gapPx` and land on a spot `risePx` higher
 * (negative = lower)? Works out how far it travels before falling back below the landing height.
 */
export function isJumpPossible(gapPx: number, risePx: number): boolean {
  const v = -PLAYER.jumpVelocity;
  const needHeight = risePx + CLEARANCE_PX;
  const disc = v * v - 2 * GRAVITY * needHeight;
  if (disc < 0) return false; // can't get that high at all
  const timeAboveLanding = (v + Math.sqrt(disc)) / GRAVITY;
  const reach = PLAYER.runSpeed * timeAboveLanding;
  return reach >= gapPx + LANDING_MARGIN_PX;
}

/**
 * The lowest place you can stand in each column (null = open water).
 * A wharf above solid ground is an optional bonus route, so the ground below is what counts.
 */
export function walkableRows(chunk: ParsedChunk): (number | null)[] {
  const rows: (number | null)[] = Array(chunk.width).fill(null);
  for (const s of chunk.solids) {
    if (!s.exposedTop) continue;
    const current = rows[s.col];
    if (current === null || s.row > current) rows[s.col] = s.row;
  }
  return rows;
}

/** Returns a list of problems; an empty list means the chunk is fair. */
export function fairnessProblems(chunk: ParsedChunk): string[] {
  const problems: string[] = [];
  const tops = walkableRows(chunk);
  let prevCol: number | null = null;

  tops.forEach((row, col) => {
    if (row === null) return;
    if (prevCol !== null) {
      const prevRow = tops[prevCol]!;
      const gapPx = (col - prevCol - 1) * TILE;
      const risePx = (prevRow - row) * TILE; // positive = landing is higher
      if (!isJumpPossible(gapPx, risePx) || !isJumpPossible(gapPx, -risePx)) {
        problems.push(`columns ${prevCol}→${col}: gap ${gapPx / TILE} tiles, height change ${risePx / TILE} tiles`);
      }
    }
    prevCol = col;
  });
  return problems;
}
