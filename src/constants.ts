export const TILE = 32;
export const VIEW_WIDTH = 800;
export const VIEW_HEIGHT = 480;
export const GRAVITY = 1300;

export const PLAYER = {
  runSpeed: 220,
  jumpVelocity: -560,
  /** When jump is released early, upward speed is multiplied by this (short hop vs full jump). */
  jumpCutMultiplier: 0.45,
  stompBounce: -380,
  /** Getting hit or falling in the sea freezes the puffin this long, letting the fox catch up. */
  stunMs: 550,
  /** After being hit, enemies can't hit again for this long (so you can't be stun-locked). */
  mercyMs: 1500,
  knockbackX: -100,
  /** Running into a fishing net slows the puffin for this long. */
  netSlowMs: 1500,
  netSlowMultiplier: 0.4,
  flySpeed: 300,
  flyClimb: 280,
} as const;

export const ENEMY = {
  crabSpeed: 85,
  gullSpeed: 120,
  /** A gull dives when the puffin is within this many pixels horizontally. */
  gullDiveRange: 170,
  /** How long a gull flashes red before diving, so you can react. */
  gullWarnMs: 500,
  gullDiveMs: 520,
  /** A gull hit is a quick stumble, not a full stun: gulls steal fish instead. */
  gullStunMs: 300,
  gullKnockbackX: -60,
  gullRange: 160,
} as const;

export const COLORS = {
  sky: 0x8fd3ff,
  skyHigh: 0x5fb4ea,
  sea: 0x1f5f8b,
  seaLight: 0x3b82b0,
  hills: 0x4f7d5b,
  hillsFar: 0x7fa88a,
} as const;
