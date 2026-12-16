/**
 * Difficulty stages. Distance (not score) decides the stage, so collecting fish and
 * stomping enemies never makes the game harder: everyone hits the same wall at the same place.
 *
 * After the last stage the storm keeps intensifying every STORM_STEP_METERS, forever,
 * so there is always a next milestone.
 */

export interface Stage {
  /** 1-based stage number (6, 7, 8... are storm levels 2, 3, 4...). */
  number: number;
  name: string;
  startMeters: number;
  /** Points earned during this stage are multiplied by this. */
  multiplier: number;
  /** Fox base speed in px/s (the puffin runs at 220). */
  foxSpeed: number;
  /** Chance that a placed obstacle appears. */
  hazardChance: number;
  /** Chance the next chunk is generated hills. */
  generatedChance: number;
  /** Which tiers of hand-made chunks can appear (0 = easy, 2 = hard). */
  maxTier: 0 | 1 | 2;
  look: 'day' | 'windy' | 'sunset' | 'fog' | 'storm';
}

export const BASE_STAGES: Stage[] = [
  { number: 1, name: 'Calm Shore', startMeters: 0, multiplier: 1, foxSpeed: 165, hazardChance: 0.7, generatedChance: 0.15, maxTier: 0, look: 'day' },
  { number: 2, name: 'Windy Cliffs', startMeters: 150, multiplier: 1.5, foxSpeed: 180, hazardChance: 0.8, generatedChance: 0.3, maxTier: 1, look: 'windy' },
  { number: 3, name: 'Sunset Run', startMeters: 350, multiplier: 2, foxSpeed: 196, hazardChance: 0.9, generatedChance: 0.35, maxTier: 2, look: 'sunset' },
  { number: 4, name: 'Into the Fog', startMeters: 600, multiplier: 2.5, foxSpeed: 212, hazardChance: 1, generatedChance: 0.4, maxTier: 2, look: 'fog' },
  { number: 5, name: 'Endless Storm', startMeters: 900, multiplier: 3, foxSpeed: 222, hazardChance: 1, generatedChance: 0.45, maxTier: 2, look: 'storm' },
];

export const STORM_STEP_METERS = 300;
export const STORM_MULTIPLIER_STEP = 0.5;
export const STORM_FOX_STEP = 6;
/** The fox never gets faster than this, so very long runs stay (barely) survivable with flight. */
export const FOX_SPEED_CAP = 260;
/** Fox speed eases into a new stage over this many metres instead of jumping. */
export const FOX_BLEND_METERS = 40;

export function stageAt(meters: number): Stage {
  const last = BASE_STAGES[BASE_STAGES.length - 1];
  if (meters >= last.startMeters) {
    const level = Math.floor((meters - last.startMeters) / STORM_STEP_METERS) + 1; // storm level 1, 2, 3...
    if (level === 1) return last;
    return {
      ...last,
      number: last.number + level - 1,
      name: `Storm ${level}`,
      startMeters: last.startMeters + (level - 1) * STORM_STEP_METERS,
      multiplier: last.multiplier + (level - 1) * STORM_MULTIPLIER_STEP,
      foxSpeed: Math.min(FOX_SPEED_CAP, last.foxSpeed + (level - 1) * STORM_FOX_STEP),
    };
  }
  let stage = BASE_STAGES[0];
  for (const s of BASE_STAGES) if (meters >= s.startMeters) stage = s;
  return stage;
}

/** Fox base speed, blended smoothly from the previous stage's speed at the start of each stage. */
export function foxBaseSpeed(meters: number): number {
  const stage = stageAt(meters);
  if (stage.startMeters === 0) return stage.foxSpeed;
  const previous = stageAt(stage.startMeters - 1);
  const t = Math.min(1, (meters - stage.startMeters) / FOX_BLEND_METERS);
  return previous.foxSpeed + (stage.foxSpeed - previous.foxSpeed) * t;
}

/**
 * Keeps score as the run goes, applying the multiplier of the stage you were in
 * when you earned the points.
 */
export class ScoreTracker {
  meters = 0;
  fish = 0;
  stomps = 0;
  closeCalls = 0;
  points = { distance: 0, fish: 0, stomps: 0, closeCalls: 0 };

  constructor(private readonly values: { perMeter: number; fish: number; stomp: number; closeCall: number }) {}

  private get multiplier() {
    return stageAt(this.meters).multiplier;
  }

  /** Award distance points for every new metre reached. */
  advanceTo(meters: number) {
    while (this.meters < meters) {
      this.meters++;
      this.points.distance += this.values.perMeter * this.multiplier;
    }
  }

  addFish() {
    this.fish++;
    this.points.fish += this.values.fish * this.multiplier;
  }

  addStomp(): number {
    this.stomps++;
    const pts = this.values.stomp * this.multiplier;
    this.points.stomps += pts;
    return pts;
  }

  addCloseCall(): number {
    this.closeCalls++;
    const pts = this.values.closeCall * this.multiplier;
    this.points.closeCalls += pts;
    return pts;
  }

  get total(): number {
    const p = this.points;
    return Math.floor(p.distance + p.fish + p.stomps + p.closeCalls);
  }
}
