import { describe, expect, it } from 'vitest';
import { SCORE } from '../src/logic/rules';
import {
  BASE_STAGES, FOX_SPEED_CAP, foxBaseSpeed, ScoreTracker, stageAt, STORM_MULTIPLIER_STEP, STORM_STEP_METERS,
} from '../src/logic/stages';

describe('stageAt', () => {
  it('starts on stage 1 and moves up at each boundary', () => {
    expect(stageAt(0).name).toBe('Calm Shore');
    expect(stageAt(149).number).toBe(1);
    expect(stageAt(150).number).toBe(2);
    expect(stageAt(350).name).toBe('Sunset Run');
    expect(stageAt(600).name).toBe('Into the Fog');
    expect(stageAt(900).name).toBe('Endless Storm');
  });

  it('keeps getting harder forever after the last stage', () => {
    const storm1 = stageAt(900);
    const storm2 = stageAt(900 + STORM_STEP_METERS);
    const storm3 = stageAt(900 + 2 * STORM_STEP_METERS);
    expect(storm2.name).toBe('Storm 2');
    expect(storm3.name).toBe('Storm 3');
    expect(storm2.number).toBe(6);
    expect(storm2.multiplier).toBe(storm1.multiplier + STORM_MULTIPLIER_STEP);
    expect(storm3.foxSpeed).toBeGreaterThan(storm2.foxSpeed);
    expect(stageAt(100_000).foxSpeed).toBe(FOX_SPEED_CAP);
  });

  it('never gets easier as you go further', () => {
    for (let m = 1; m < 3000; m++) {
      const before = stageAt(m - 1);
      const now = stageAt(m);
      expect(now.multiplier).toBeGreaterThanOrEqual(before.multiplier);
      expect(now.foxSpeed).toBeGreaterThanOrEqual(before.foxSpeed);
      expect(now.hazardChance).toBeGreaterThanOrEqual(before.hazardChance);
    }
  });
});

describe('foxBaseSpeed', () => {
  it('eases into a new stage instead of jumping', () => {
    const start = BASE_STAGES[2].startMeters;
    expect(foxBaseSpeed(start)).toBe(BASE_STAGES[1].foxSpeed);
    expect(foxBaseSpeed(start + 20)).toBeGreaterThan(BASE_STAGES[1].foxSpeed);
    expect(foxBaseSpeed(start + 20)).toBeLessThan(BASE_STAGES[2].foxSpeed);
    expect(foxBaseSpeed(start + 100)).toBe(BASE_STAGES[2].foxSpeed);
  });
});

describe('ScoreTracker', () => {
  it('scores at ×1 in the first stage', () => {
    const s = new ScoreTracker(SCORE);
    s.advanceTo(100);
    s.addFish();
    expect(s.addStomp()).toBe(SCORE.stomp);
    expect(s.total).toBe(100 + SCORE.fish + SCORE.stomp);
  });

  it('applies the multiplier of the stage you are in when you earn points', () => {
    const s = new ScoreTracker(SCORE);
    s.advanceTo(400); // stage 3 (×2)
    const before = s.total;
    s.addFish();
    expect(s.total - before).toBe(SCORE.fish * stageAt(400).multiplier);
    expect(s.addCloseCall()).toBe(SCORE.closeCall * stageAt(400).multiplier);
  });

  it('gives more points per metre in later stages', () => {
    const s = new ScoreTracker(SCORE);
    s.advanceTo(150);
    const stage1 = s.points.distance; // metres 1-149 at ×1, metre 150 at ×1.5
    s.advanceTo(160);
    expect(s.points.distance - stage1).toBe(10 * 1.5);
  });

  it('never counts the same metre twice', () => {
    const s = new ScoreTracker(SCORE);
    s.advanceTo(50);
    s.advanceTo(30); // moving backwards earns nothing
    s.advanceTo(50);
    expect(s.points.distance).toBe(50);
  });
});
