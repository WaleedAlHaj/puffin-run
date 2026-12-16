/**
 * Game rules with no Phaser dependency, so they can be unit tested.
 */
import type { ChunkDef } from '../levels/chunks';
import { foxBaseSpeed, stageAt } from './stages';

// ---------- Scoring ----------

export const SCORE = {
  perMeter: 1,
  fish: 10,
  stomp: 50,
  closeCall: 100,
} as const;

/** 1 tile (32 px) = 1 metre. */
export const PX_PER_METER = 32;

export function metersRun(startX: number, x: number): number {
  return Math.max(0, Math.floor((x - startX) / PX_PER_METER));
}

// ---------- The fox ----------

export const FOX = {
  // The fox's base speed comes from the current stage (see stages.ts). The puffin runs at 220.
  /** Gap (px) at which the fox starts the run behind the puffin. */
  startGap: 330,
  /** If the puffin gets further ahead than this, the fox sprints to catch up (rubber-banding). */
  farGap: 240,
  catchUpPerPx: 1.0,
  /** When the fox is this close it eases off slightly, so near-misses happen instead of instant losses. */
  closeGap: 90,
  closeSlowdown: 0.85,
  /** The fox catches the puffin when the gap drops below this. */
  catchGap: 26,
  /** At or beyond this gap the danger meter reads 0. */
  safeGap: 400,
} as const;

export function foxSpeed(meters: number, gap: number): number {
  let speed = foxBaseSpeed(meters);
  if (gap > FOX.farGap) speed += (gap - FOX.farGap) * FOX.catchUpPerPx;
  else if (gap < FOX.closeGap) speed *= FOX.closeSlowdown;
  return speed;
}

export function isCaught(gap: number): boolean {
  return gap < FOX.catchGap;
}

/** 0 = safe, 1 = about to be caught. Drives the danger meter. */
export function dangerLevel(gap: number): number {
  return Math.min(1, Math.max(0, 1 - (gap - FOX.catchGap) / (FOX.safeGap - FOX.catchGap)));
}

/**
 * A "close call" is scored when the fox got very close and the puffin then pulled
 * well clear again. Returns the new tracking state and whether one was just earned.
 */
export const CLOSE_CALL = { triggerGap: 80, escapeGap: 260 } as const;

export function trackCloseCall(armed: boolean, gap: number): { armed: boolean; earned: boolean } {
  if (gap < CLOSE_CALL.triggerGap) return { armed: true, earned: false };
  if (armed && gap > CLOSE_CALL.escapeGap) return { armed: false, earned: true };
  return { armed, earned: false };
}

// ---------- Flight power-up ----------

export const FLIGHT = {
  fishNeeded: 12,
  durationMs: 5000,
} as const;

export function addFishToMeter(meter: number): number {
  return Math.min(FLIGHT.fishNeeded, meter + 1);
}

/** Gulls steal fish, just like real gulls rob puffins. Taken from the flight meter. */
export const GULL_STEALS = 3;

export function stealFish(meter: number): { meter: number; stolen: number } {
  const stolen = Math.min(meter, GULL_STEALS);
  return { meter: meter - stolen, stolen };
}

export function canFly(meter: number, flying: boolean): boolean {
  return !flying && meter >= FLIGHT.fishNeeded;
}

// ---------- Stomping and jumping ----------

/** How far (px) the puffin's feet can be below an enemy's top and still count as landing on it. */
export const STOMP_TOLERANCE = 12;

export interface StompCheck {
  playerBottom: number;
  playerVelocityY: number;
  enemyTop: number;
}

/**
 * A stomp happens when the puffin is falling (moving down) and its feet are at or
 * just below the top of the enemy. Anything else is the enemy hitting the puffin.
 */
export function isStomp({ playerBottom, playerVelocityY, enemyTop }: StompCheck): boolean {
  return playerVelocityY > 0 && playerBottom <= enemyTop + STOMP_TOLERANCE;
}

/**
 * "Coyote time" and "jump buffering" make platformers feel fair:
 *  - you can still jump for a moment after running off a ledge
 *  - pressing jump just before landing still counts
 * Times are in milliseconds.
 */
export const COYOTE_MS = 100;
export const JUMP_BUFFER_MS = 120;

export function canJump(now: number, lastGroundedAt: number, lastJumpPressedAt: number): boolean {
  return now - lastGroundedAt <= COYOTE_MS && now - lastJumpPressedAt <= JUMP_BUFFER_MS;
}

// ---------- World generation ----------

/** No generated terrain in the first stretch, so the opening is always the same gentle start. */
export const GENERATED_AFTER_METERS = 40;

/** Highest chunk tier allowed at this distance (set by the stage). */
export function unlockedTier(meters: number): number {
  return stageAt(meters).maxTier;
}

/**
 * Picks the next chunk: only from unlocked tiers, never the same chunk twice in a row,
 * and the newest unlocked tier is twice as likely so difficulty actually rises.
 */
export function chooseChunk(chunks: ChunkDef[], meters: number, previous: string | null, rng: () => number): ChunkDef {
  const tier = unlockedTier(meters);
  const pool = chunks.filter((c) => c.tier <= tier && c.name !== previous);
  if (pool.length === 0) throw new Error('No chunks available');

  const weights = pool.map((c) => (c.tier === tier && tier > 0 ? 2 : 1));
  const total = weights.reduce((a, b) => a + b, 0);
  let pick = rng() * total;
  for (let i = 0; i < pool.length; i++) {
    pick -= weights[i];
    if (pick < 0) return pool[i];
  }
  return pool[pool.length - 1];
}
