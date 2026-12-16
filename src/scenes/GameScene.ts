import Phaser from 'phaser';
import { ENEMY, PLAYER, TILE, VIEW_HEIGHT, VIEW_WIDTH } from '../constants';
import { CHUNKS, type ChunkDef } from '../levels/chunks';
import { GROUND_ROW, parseChunk, surfaceRows } from '../logic/levelParser';
import { shiftDeadlines } from '../logic/pause';
import { createRng } from '../logic/random';
import { randomizeChunk } from '../logic/randomize';
import { generateHills, GENERATED_NAME } from '../logic/terrainGen';
import {
  addFishToMeter, canFly, canJump, chooseChunk, dangerLevel, FLIGHT, FOX, foxSpeed,
  GENERATED_AFTER_METERS, isCaught, isStomp, metersRun, SCORE, stealFish, trackCloseCall, unlockedTier,
} from '../logic/rules';
import { ScoreTracker, stageAt, type Stage } from '../logic/stages';
import type { EndData } from './EndScene';
import type { PauseData } from './PauseScene';

type Sprite = Phaser.Physics.Arcade.Sprite;
type Body = Phaser.Physics.Arcade.Body;

const FONT = 'Trebuchet MS, Arial, sans-serif';
const WORLD_WIDTH = 10_000_000; // effectively endless
const START_CHUNK = 'start-meadow';

/** Everything created for one chunk, so it can be removed once the fox has passed it. */
interface LiveChunk {
  startCol: number;
  endX: number;
  objects: Phaser.GameObjects.GameObject[];
}

export class GameScene extends Phaser.Scene {
  private rng!: () => number;
  private player!: Sprite;
  private fox!: Phaser.GameObjects.Image;
  private solids!: Phaser.Physics.Arcade.StaticGroup;
  private fishGroup!: Phaser.Physics.Arcade.Group;
  private crabs!: Phaser.Physics.Arcade.Group;
  private gulls!: Phaser.Physics.Arcade.Group;
  private nets!: Phaser.Physics.Arcade.StaticGroup;
  private backdrops: { sprite: Phaser.GameObjects.TileSprite; factor: number }[] = [];
  private keys!: Record<'left' | 'right' | 'up' | 'down' | 'jump' | 'fly', Phaser.Input.Keyboard.Key[]>;

  // World generation
  private liveChunks: LiveChunk[] = [];
  private nextChunkCol = 0;
  private previousChunk: string | null = null;
  private solidTiles = new Set<string>();
  private surface = new Map<number, number | null>();

  // Run state
  private score = new ScoreTracker(SCORE);
  private stage: Stage = stageAt(0);
  private startX = 0;
  private furthestX = 0;
  private foxX = 0;
  private foxY = 0;
  private closeCallArmed = false;
  private flightMeter = 0;
  private flyingUntil = 0;
  private stunnedUntil = 0;
  private mercyUntil = 0;
  private slowedUntil = 0;
  private lastGroundedAt = -Infinity;
  private lastJumpPressedAt = -Infinity;
  private lastSafe = new Phaser.Math.Vector2();
  private lastTrailAt = 0;
  private over = false;

  // HUD
  private hudText!: Phaser.GameObjects.Text;
  private flightBar!: Phaser.GameObjects.Graphics;
  private dangerBar!: Phaser.GameObjects.Graphics;
  private dangerEdge!: Phaser.GameObjects.Rectangle;
  private flyHint!: Phaser.GameObjects.Text;
  private banner?: Phaser.GameObjects.Text;
  private stageText!: Phaser.GameObjects.Text;

  // Weather and lighting layers that change with the stage
  private shade!: Phaser.GameObjects.Rectangle;
  private fog!: Phaser.GameObjects.TileSprite;
  private rain!: Phaser.GameObjects.TileSprite;
  private lightningAt = 0;
  private pausedAt = 0;

  constructor() {
    super('Game');
  }

  create() {
    this.resetState();
    this.rng = createRng(Date.now());

    this.physics.world.setBounds(0, 0, WORLD_WIDTH, VIEW_HEIGHT + 400);
    this.physics.world.setBoundsCollision(true, true, true, false); // no floor: you can fall in the sea
    this.createBackdrops();

    this.solids = this.physics.add.staticGroup();
    this.nets = this.physics.add.staticGroup();
    this.fishGroup = this.physics.add.group({ allowGravity: false, immovable: true });
    this.crabs = this.physics.add.group();
    this.gulls = this.physics.add.group({ allowGravity: false });

    // Build the first few chunks before the run starts.
    this.ensureChunksAhead(VIEW_WIDTH * 2);

    // Puffin
    this.startX = 3 * TILE + TILE / 2;
    this.furthestX = this.startX;
    this.player = this.physics.add.sprite(this.startX, (GROUND_ROW - 1) * TILE + TILE / 2, 'puffin');
    (this.player.body as Body).setSize(20, 28).setOffset(6, 4);
    this.player.setCollideWorldBounds(true).setDepth(10);
    this.lastSafe.set(this.player.x, this.player.y);

    // Fox starts off-screen behind
    this.foxX = this.startX - FOX.startGap;
    this.foxY = GROUND_ROW * TILE;
    this.fox = this.add.image(this.foxX, this.foxY, 'fox').setOrigin(0.5, 1).setDepth(9);

    // Physics rules
    this.physics.add.collider(this.player, this.solids);
    this.physics.add.collider(this.crabs, this.solids);
    this.physics.add.overlap(this.player, this.fishGroup, (_p, f) => this.collectFish(f as Sprite));
    this.physics.add.overlap(this.player, this.crabs, (_p, e) => this.touchEnemy(e as Sprite));
    this.physics.add.overlap(this.player, this.gulls, (_p, e) => this.touchEnemy(e as Sprite));
    this.physics.add.overlap(this.player, this.nets, (_p, n) => this.hitNet(n as Sprite));

    // Camera: puffin sits left of centre so you can see what's coming
    const cam = this.cameras.main;
    cam.setBounds(0, 0, WORLD_WIDTH, VIEW_HEIGHT);
    cam.startFollow(this.player, true, 0.15, 0.15, -80, 0);

    this.createWeather();
    this.createInput();
    this.createHud();
    this.setUpPausing();
  }

  update(time: number, delta: number) {
    if (this.over) return;
    const dt = delta / 1000;
    const body = this.player.body as Body;
    const flying = time < this.flyingUntil;

    this.handleMovement(time, body, flying);
    this.updateFox(dt);
    this.updateCrabs();
    this.updateGulls();
    this.updateBackdrops();

    // Progress
    this.furthestX = Math.max(this.furthestX, this.player.x);
    this.score.advanceTo(metersRun(this.startX, this.furthestX));
    const stage = stageAt(this.score.meters);
    if (stage.number !== this.stage.number) this.enterStage(stage);
    this.updateWeather(time);
    this.ensureChunksAhead(this.cameras.main.scrollX + VIEW_WIDTH * 2);
    this.removeChunksBehind();

    // Fell into the sea: climb back out where you were, but the fox gains ground
    if (this.player.y > VIEW_HEIGHT + 40) this.fallInSea();

    // The chase
    const gap = this.player.x - this.foxX;
    const cc = trackCloseCall(this.closeCallArmed, gap);
    this.closeCallArmed = cc.armed;
    if (cc.earned) {
      const pts = this.score.addCloseCall();
      this.popText(this.player.x, this.player.y - 40, `Close call! +${pts}`, '#7CFC9A');
    }
    if (isCaught(gap)) this.caught();

    this.updateHud(time, gap);
  }

  // ---------- Player ----------

  private handleMovement(time: number, body: Body, flying: boolean) {
    const down = (k: Phaser.Input.Keyboard.Key[]) => k.some((key) => key.isDown);
    const stunned = time < this.stunnedUntil;

    if (flying) {
      body.setAllowGravity(false);
      const vx = down(this.keys.left) ? -PLAYER.runSpeed * 0.6 : down(this.keys.right) ? PLAYER.flySpeed : PLAYER.runSpeed;
      const vy = down(this.keys.up) || down(this.keys.jump) ? -PLAYER.flyClimb : down(this.keys.down) ? PLAYER.flyClimb : 0;
      body.setVelocity(vx, this.player.y < 50 && vy < 0 ? 0 : vy);
      this.player.setFlipX(vx < 0).setAngle(vy * -0.04);
      this.player.setScale(1, 0.9 + Math.abs(Math.sin(time / 40)) * 0.2); // flapping
      if (time - this.lastTrailAt > 60) {
        this.lastTrailAt = time;
        const ghost = this.add.image(this.player.x, this.player.y, 'puffin').setAlpha(0.4).setTint(0xffe066).setDepth(8);
        ghost.setFlipX(this.player.flipX);
        this.tweens.add({ targets: ghost, alpha: 0, duration: 300, onComplete: () => ghost.destroy() });
      }
      return;
    }

    body.setAllowGravity(true);
    this.player.setScale(1);

    if (stunned) {
      this.player.setTint(0xff7b7b);
      return; // no control while stunned (knockback keeps its velocity)
    }
    this.player.clearTint();

    const slowed = time < this.slowedUntil;
    const speed = PLAYER.runSpeed * (slowed ? PLAYER.netSlowMultiplier : 1);
    if (down(this.keys.left)) {
      body.setVelocityX(-speed);
      this.player.setFlipX(true);
    } else if (down(this.keys.right)) {
      body.setVelocityX(speed);
      this.player.setFlipX(false);
    } else {
      body.setVelocityX(0);
    }

    if (body.blocked.down) {
      this.lastGroundedAt = time;
      this.lastSafe.set(this.player.x, this.player.y);
    }
    if (canJump(time, this.lastGroundedAt, this.lastJumpPressedAt)) {
      body.setVelocityY(PLAYER.jumpVelocity);
      this.lastGroundedAt = -Infinity;
      this.lastJumpPressedAt = -Infinity;
    }

    this.player.setAngle(body.blocked.down && body.velocity.x !== 0 ? Math.sin(time / 60) * 6 : 0);
    if (slowed) this.player.setTint(0xcbb38a);
  }

  private startFlight() {
    const now = this.time.now;
    if (this.over || !canFly(this.flightMeter, now < this.flyingUntil)) return;
    this.flightMeter = 0;
    this.flyingUntil = now + FLIGHT.durationMs;
    this.stunnedUntil = 0;
    this.slowedUntil = 0;
    this.player.clearTint();
    this.flash('FLY!', '#ffe066');
    this.cameras.main.flash(150, 255, 240, 180);
  }

  private stun(ms: number) {
    this.stunnedUntil = this.time.now + ms;
    this.cameras.main.shake(160, 0.006);
  }

  private fallInSea() {
    const body = this.player.body as Body;
    this.popText(this.lastSafe.x, this.lastSafe.y - 30, 'Splash!', '#9fd8ff');
    body.reset(this.lastSafe.x, this.lastSafe.y - 8);
    this.flyingUntil = 0;
    this.stun(PLAYER.stunMs);
  }

  // ---------- Pickups, enemies, obstacles ----------

  private collectFish(fish: Sprite) {
    fish.disableBody(true, true);
    this.score.addFish();
    const wasFull = this.flightMeter >= FLIGHT.fishNeeded;
    this.flightMeter = addFishToMeter(this.flightMeter);
    if (!wasFull && this.flightMeter >= FLIGHT.fishNeeded && this.time.now >= this.flyingUntil) {
      this.flash('Flight ready! Press SHIFT', '#ffe066');
    }
  }

  private touchEnemy(enemy: Sprite) {
    if (this.over) return;
    const pb = this.player.body as Body;
    const eb = enemy.body as Body;
    if (!eb.enable) return;
    const flying = this.time.now < this.flyingUntil;

    if (flying || isStomp({ playerBottom: pb.bottom, playerVelocityY: pb.velocity.y, enemyTop: eb.top })) {
      eb.enable = false;
      this.tweens.killTweensOf(enemy);
      this.tweens.add({
        targets: enemy, scaleY: 0.2, alpha: 0, y: enemy.y + 8, duration: 250, onComplete: () => enemy.destroy(),
      });
      if (!flying) pb.setVelocityY(PLAYER.stompBounce);
      const pts = this.score.addStomp();
      this.popText(enemy.x, enemy.y - 20, `+${pts}`, '#ffe066');
    } else if (this.time.now >= this.mercyUntil) {
      if (enemy.texture.key === 'gull') {
        // Gulls rob you: lose fish from the flight meter, but only stumble briefly.
        const { meter, stolen } = stealFish(this.flightMeter);
        this.flightMeter = meter;
        pb.setVelocity(ENEMY.gullKnockbackX, Math.max(pb.velocity.y, 0));
        this.stun(ENEMY.gullStunMs);
        this.popText(this.player.x, this.player.y - 36, stolen > 0 ? `Gull stole ${stolen} fish!` : 'Gull hit!', '#ff9f8a');
      } else {
        pb.setVelocity(PLAYER.knockbackX, -220); // knocked back towards the fox
        this.stun(PLAYER.stunMs);
      }
      this.mercyUntil = this.time.now + PLAYER.mercyMs;
      this.tweens.add({
        targets: this.player, alpha: 0.35, duration: 100, yoyo: true, repeat: PLAYER.mercyMs / 200 - 1,
        onComplete: () => this.player.setAlpha(1),
      });
    }
  }

  private hitNet(net: Sprite) {
    if (this.time.now < this.flyingUntil) return;
    net.disableBody(true, false);
    this.tweens.add({ targets: net, alpha: 0, y: net.y + 10, angle: 20, duration: 600, onComplete: () => net.destroy() });
    this.slowedUntil = this.time.now + PLAYER.netSlowMs;
    this.popText(this.player.x, this.player.y - 30, 'Tangled!', '#cbb38a');
  }

  /**
   * Gulls ahead of the puffin dive-bomb it: they flash red first (a fair warning),
   * swoop at where the puffin is, then fly off. Each gull dives once.
   */
  private updateGulls() {
    for (const obj of this.gulls.getChildren()) {
      const gull = obj as Sprite;
      const body = gull.body as Body | null;
      if (!gull.active || !body || !body.enable || gull.getData('diving')) continue;

      const dx = gull.x - this.player.x;
      if (dx > 0 && dx < ENEMY.gullDiveRange && gull.y < this.player.y - 40) {
        gull.setData('diving', true);
        this.tweens.killTweensOf(gull);
        gull.setTint(0xff5a4a).setFlipX(false);
        this.time.delayedCall(ENEMY.gullWarnMs, () => {
          if (!gull.active || !(gull.body as Body).enable) return;
          gull.clearTint();
          // Aim slightly ahead of where the puffin is heading.
          const targetX = this.player.x + (this.player.body as Body).velocity.x * 0.3;
          this.tweens.add({
            targets: gull, x: targetX, y: this.player.y, duration: ENEMY.gullDiveMs, ease: 'Quad.in',
            onComplete: () => {
              if (!gull.active) return;
              this.tweens.add({
                targets: gull, x: gull.x - 260, y: -60, duration: 800, ease: 'Quad.out',
                onComplete: () => gull.destroy(),
              });
            },
          });
        });
      }
    }
  }

  private updateCrabs() {
    for (const obj of this.crabs.getChildren()) {
      const crab = obj as Sprite;
      const body = crab.body as Body | null;
      if (!crab.active || !body || !body.enable) continue;

      let dir = crab.getData('dir') as number;
      if (body.blocked.left) dir = 1;
      else if (body.blocked.right) dir = -1;
      else if (body.blocked.down) {
        // Turn around at ledges instead of walking off.
        const aheadCol = Math.floor((body.center.x + dir * (body.width / 2 + 2)) / TILE);
        const belowRow = Math.floor((body.bottom + 2) / TILE);
        if (!this.solidTiles.has(`${aheadCol},${belowRow}`)) dir = -dir;
      }
      crab.setData('dir', dir);
      body.setVelocityX(dir * ENEMY.crabSpeed);
      crab.setFlipX(dir > 0);
    }
  }

  // ---------- The fox ----------

  private updateFox(dt: number) {
    const gap = this.player.x - this.foxX;
    this.foxX += foxSpeed(this.score.meters, gap) * dt;

    // Run along the ground; leap over water.
    const col = Math.floor(this.foxX / TILE);
    const top = this.surface.get(col);
    const targetY = top == null ? this.foxY - 6 : top * TILE;
    this.foxY = Phaser.Math.Linear(this.foxY, Math.min(targetY, GROUND_ROW * TILE), 0.25);
    this.fox.setPosition(this.foxX, this.foxY);
    this.fox.setAngle(top == null ? -12 : Math.sin(this.time.now / 55) * 5);
  }

  private caught() {
    this.over = true;
    this.physics.pause();
    this.player.setScale(1).clearTint();
    this.tweens.add({ targets: this.fox, x: this.player.x, y: this.player.y + 16, duration: 200 });
    this.tweens.add({ targets: this.player, angle: 200, alpha: 0, y: this.player.y - 30, duration: 500 });
    this.cameras.main.shake(300, 0.012);
    this.flash('The fox caught you!', '#ff8a5c');

    const s = this.score;
    const data: EndData = {
      meters: s.meters, fish: s.fish, stomps: s.stomps, closeCalls: s.closeCalls,
      points: { ...s.points }, score: s.total, stage: `Stage ${this.stage.number} · ${this.stage.name}`,
    };
    this.time.delayedCall(1300, () => this.scene.start('End', data));
  }

  // ---------- Pausing ----------

  private setUpPausing() {
    const kb = this.input.keyboard!;
    kb.on('keydown-ESC', () => this.pauseGame());
    kb.on('keydown-P', () => this.pauseGame());

    // Pause automatically when the window loses focus, so the fox can't catch you while you're away.
    const onBlur = () => this.pauseGame();
    this.game.events.on(Phaser.Core.Events.BLUR, onBlur);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.game.events.off(Phaser.Core.Events.BLUR, onBlur));

    this.events.on(Phaser.Scenes.Events.RESUME, () => this.onResume());
  }

  private pauseGame() {
    if (this.over || !this.scene.isActive()) return;
    this.pausedAt = this.time.now;
    const data: PauseData = {
      meters: this.score.meters, score: this.score.total, stage: `Stage ${this.stage.number} · ${this.stage.name}`,
    };
    this.scene.pause();
    this.scene.launch('Pause', data);
  }

  private onResume() {
    // The clock kept running while paused, so push every timed effect back by the pause length.
    const now = this.game.loop.time;
    const shifted = shiftDeadlines({
      flyingUntil: this.flyingUntil,
      stunnedUntil: this.stunnedUntil,
      mercyUntil: this.mercyUntil,
      slowedUntil: this.slowedUntil,
      lightningAt: this.lightningAt,
    }, now - this.pausedAt, now);
    Object.assign(this, shifted);
    // Keys held when pausing may have been released while paused; forget them.
    this.input.keyboard?.resetKeys();
    this.lastJumpPressedAt = -Infinity;
  }

  // ---------- Stages and weather ----------

  private enterStage(stage: Stage) {
    this.stage = stage;
    this.flash(`Stage ${stage.number}: ${stage.name}  ×${stage.multiplier}`, '#ffe066');
    this.cameras.main.flash(250, 255, 255, 255, false);
    this.applyLook(stage.look, 2500);
  }

  private applyLook(look: Stage['look'], durationMs: number) {
    const looks = {
      day: { sky: 0x8fd3ff, tint: 0xffffff, shade: 0, fog: 0, rain: 0 },
      windy: { sky: 0x78b8e0, tint: 0xe6eef2, shade: 0, fog: 0.12, rain: 0 },
      sunset: { sky: 0xf2a36b, tint: 0xffc49a, shade: 0.05, fog: 0, rain: 0 },
      fog: { sky: 0x3a4964, tint: 0x8796b4, shade: 0.25, fog: 0.4, rain: 0 },
      storm: { sky: 0x262b36, tint: 0x666d7d, shade: 0.34, fog: 0.3, rain: 0.55 },
    } as const;
    const target = looks[look];
    const cam = this.cameras.main;
    const from = Phaser.Display.Color.ValueToColor(cam.backgroundColor.color);
    const to = Phaser.Display.Color.ValueToColor(target.sky);

    // Fade the sky colour gradually instead of snapping.
    this.tweens.addCounter({
      from: 0, to: 100, duration: durationMs,
      onUpdate: (tween) => {
        const c = Phaser.Display.Color.Interpolate.ColorWithColor(from, to, 100, tween.getValue() ?? 0);
        cam.setBackgroundColor(Phaser.Display.Color.GetColor(c.r, c.g, c.b));
      },
    });
    for (const b of this.backdrops) if (b.factor < 1) b.sprite.setTint(target.tint);
    this.tweens.add({ targets: this.shade, fillAlpha: target.shade, duration: durationMs });
    this.tweens.add({ targets: this.fog, alpha: target.fog, duration: durationMs });
    this.tweens.add({ targets: this.rain, alpha: target.rain, duration: durationMs });
  }

  private createWeather() {
    this.shade = this.add.rectangle(0, 0, VIEW_WIDTH, VIEW_HEIGHT, 0x0b1530, 0)
      .setOrigin(0, 0).setScrollFactor(0).setDepth(8);
    this.fog = this.add.tileSprite(0, 0, VIEW_WIDTH, VIEW_HEIGHT, 'fog')
      .setOrigin(0, 0).setScrollFactor(0).setDepth(11).setAlpha(0);
    this.rain = this.add.tileSprite(0, 0, VIEW_WIDTH, VIEW_HEIGHT, 'rain')
      .setOrigin(0, 0).setScrollFactor(0).setDepth(12).setAlpha(0);
  }

  private updateWeather(time: number) {
    const scrollX = this.cameras.main.scrollX;
    this.fog.tilePositionX = scrollX * 0.6 + time * 0.02;
    this.rain.tilePositionX = scrollX * 1.1 - time * 0.25;
    this.rain.tilePositionY = -time * 0.9;

    // Lightning every few seconds in the storm.
    if (this.stage.look === 'storm' && time > this.lightningAt) {
      if (this.lightningAt > 0) this.cameras.main.flash(120, 230, 235, 255, false);
      this.lightningAt = time + 4000 + this.rng() * 5000;
    }
  }

  // ---------- Endless world ----------

  private ensureChunksAhead(untilX: number) {
    while (this.nextChunkCol * TILE < untilX) {
      this.spawnChunk(this.nextChunkDef());
    }
  }

  /** First the calm start chunk, then a mix of hand-made chunks and freshly generated hills. */
  private nextChunkDef(): ChunkDef {
    if (this.previousChunk === null) return CHUNKS.find((c) => c.name === START_CHUNK)!;

    const meters = this.score.meters;
    const useGenerated = meters >= GENERATED_AFTER_METERS
      && this.previousChunk !== GENERATED_NAME
      && this.rng() < stageAt(meters).generatedChance;
    if (useGenerated) {
      const tier = unlockedTier(meters) as ChunkDef['tier'];
      return { name: GENERATED_NAME, tier, rows: generateHills(this.rng, tier) };
    }
    return chooseChunk(CHUNKS, meters, this.previousChunk, this.rng);
  }

  private spawnChunk(def: ChunkDef) {
    // Same chunk design, different layout every time: mirroring, random fish and obstacles.
    const chunk = randomizeChunk(parseChunk(def.rows), this.score.meters, this.rng);
    const offset = this.nextChunkCol;
    const objects: Phaser.GameObjects.GameObject[] = [];
    const x = (col: number) => (offset + col) * TILE + TILE / 2;
    const y = (row: number) => row * TILE + TILE / 2;

    for (const s of chunk.solids) {
      const key = s.kind === 'wharf' ? 'wharf' : s.exposedTop ? 'rock-top' : 'rock';
      objects.push(this.solids.create(x(s.col), y(s.row), key));
      this.solidTiles.add(`${offset + s.col},${s.row}`);
    }
    surfaceRows(chunk).forEach((top, col) => this.surface.set(offset + col, top));

    for (const f of chunk.fish) {
      const fish = this.fishGroup.create(x(f.col), y(f.row), 'capelin') as Sprite;
      (fish.body as Body).moves = false; // follows its tween
      this.tweens.add({ targets: fish, y: fish.y - 5, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut', delay: (f.col * 37) % 700 });
      objects.push(fish);
    }

    for (const n of chunk.nets) {
      const net = this.nets.create(x(n.col), y(n.row), 'net') as Sprite;
      (net.body as Phaser.Physics.Arcade.StaticBody).setSize(20, 26).setOffset(6, 6);
      objects.push(net);
    }

    for (const e of chunk.enemies) {
      if (e.kind === 'crab') {
        const crab = this.crabs.create(x(e.col), y(e.row) + 4, 'crab') as Sprite;
        crab.setData('dir', -1);
        (crab.body as Body).setSize(24, 16).setOffset(3, 6);
        objects.push(crab);
      } else {
        const gx = x(e.col);
        const gy = y(e.row);
        const gull = this.gulls.create(gx, gy, 'gull') as Sprite;
        (gull.body as Body).moves = false;
        (gull.body as Body).setSize(30, 10).setOffset(5, 6);
        this.tweens.add({
          targets: gull, x: gx - ENEMY.gullRange, duration: (ENEMY.gullRange / ENEMY.gullSpeed) * 1000,
          yoyo: true, repeat: -1, ease: 'Sine.inOut',
          onYoyo: () => gull.setFlipX(true), onRepeat: () => gull.setFlipX(false),
        });
        this.tweens.add({ targets: gull, y: gy + 18, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
        objects.push(gull);
      }
    }

    this.liveChunks.push({ startCol: offset, endX: (offset + chunk.width) * TILE, objects });
    this.nextChunkCol += chunk.width;
    this.previousChunk = def.name;
  }

  /** Destroy chunks well behind the fox so memory stays flat no matter how far you run. */
  private removeChunksBehind() {
    while (this.liveChunks.length > 0 && this.liveChunks[0].endX < this.foxX - VIEW_WIDTH) {
      const old = this.liveChunks.shift()!;
      for (const obj of old.objects) {
        this.tweens.killTweensOf(obj);
        obj.destroy();
      }
      const endCol = old.endX / TILE;
      for (let col = old.startCol; col < endCol; col++) {
        this.surface.delete(col);
        for (let row = 0; row < 15; row++) this.solidTiles.delete(`${col},${row}`);
      }
    }
  }

  // ---------- Setup helpers ----------

  private resetState() {
    this.liveChunks = [];
    this.nextChunkCol = 0;
    this.previousChunk = null;
    this.solidTiles = new Set();
    this.surface = new Map();
    this.backdrops = [];
    this.score = new ScoreTracker(SCORE);
    this.stage = stageAt(0);
    this.lightningAt = 0;
    this.closeCallArmed = false;
    this.flightMeter = 0;
    this.flyingUntil = 0;
    this.stunnedUntil = 0;
    this.mercyUntil = 0;
    this.slowedUntil = 0;
    this.lastGroundedAt = -Infinity;
    this.lastJumpPressedAt = -Infinity;
    this.lastTrailAt = 0;
    this.banner = undefined;
    this.over = false;
  }

  private createInput() {
    const kb = this.input.keyboard!;
    const K = Phaser.Input.Keyboard.KeyCodes;
    this.keys = {
      left: [kb.addKey(K.LEFT), kb.addKey(K.A)],
      right: [kb.addKey(K.RIGHT), kb.addKey(K.D)],
      up: [kb.addKey(K.UP), kb.addKey(K.W)],
      down: [kb.addKey(K.DOWN), kb.addKey(K.S)],
      jump: [kb.addKey(K.SPACE), kb.addKey(K.UP), kb.addKey(K.W)],
      fly: [kb.addKey(K.SHIFT), kb.addKey(K.F)],
    };
    for (const key of this.keys.jump) {
      key.on('down', () => (this.lastJumpPressedAt = this.time.now));
      // Releasing jump early cuts the jump short, so taps make small hops.
      key.on('up', () => {
        const body = this.player.body as Body;
        if (this.time.now >= this.flyingUntil && body.velocity.y < 0) {
          body.setVelocityY(body.velocity.y * PLAYER.jumpCutMultiplier);
        }
      });
    }
    for (const key of this.keys.fly) key.on('down', () => this.startFlight());
  }

  private createBackdrops() {
    this.cameras.main.setBackgroundColor(0x8fd3ff);
    const layer = (key: string, y: number, h: number, factor: number, depth: number) => {
      const sprite = this.add.tileSprite(0, y, VIEW_WIDTH, h, key).setOrigin(0, 0).setScrollFactor(0).setDepth(depth);
      this.backdrops.push({ sprite, factor });
    };
    layer('bg-clouds', 10, 200, 0.1, -5);
    layer('bg-hills-far', VIEW_HEIGHT - 260, 200, 0.2, -4);
    layer('bg-hills-near', VIEW_HEIGHT - 200, 160, 0.45, -3);
    layer('bg-sea', GROUND_ROW * TILE + 10, 80, 1, -1);
  }

  private updateBackdrops() {
    const scrollX = this.cameras.main.scrollX;
    for (const b of this.backdrops) b.sprite.tilePositionX = scrollX * b.factor;
  }

  private createHud() {
    const style = { fontFamily: FONT, fontSize: '20px', color: '#ffffff', stroke: '#16324a', strokeThickness: 5 };
    this.dangerEdge = this.add.rectangle(0, 0, 26, VIEW_HEIGHT, 0xff3b1f, 0).setOrigin(0, 0).setScrollFactor(0).setDepth(90);
    this.hudText = this.add.text(16, 10, '', style).setScrollFactor(0).setDepth(100);
    this.flightBar = this.add.graphics().setScrollFactor(0).setDepth(100);
    this.dangerBar = this.add.graphics().setScrollFactor(0).setDepth(100);
    this.add.text(VIEW_WIDTH - 236, 10, 'FOX', { ...style, fontSize: '16px' }).setScrollFactor(0).setDepth(100);
    this.add.text(16, 42, 'FLY', { ...style, fontSize: '16px' }).setScrollFactor(0).setDepth(100);
    this.flyHint = this.add.text(178, 40, '', { ...style, fontSize: '16px', color: '#ffe066' }).setScrollFactor(0).setDepth(100);
    this.stageText = this.add.text(VIEW_WIDTH - 16, 36, '', { ...style, fontSize: '16px', color: '#ffe066' })
      .setOrigin(1, 0).setScrollFactor(0).setDepth(100);

    // Clickable pause button (also handy on touch screens later).
    const pauseButton = this.add.text(VIEW_WIDTH - 290, 8, 'II', {
      ...style, fontSize: '20px', fontStyle: 'bold', backgroundColor: '#16324a', padding: { x: 9, y: 2 },
    }).setScrollFactor(0).setDepth(100).setInteractive({ useHandCursor: true });
    pauseButton.on('pointerdown', () => this.pauseGame());
  }

  private updateHud(time: number, gap: number) {
    this.hudText.setText(`${this.score.meters} m     Score ${this.score.total}     Fish ${this.score.fish}`);
    this.stageText.setText(`Stage ${this.stage.number} · ${this.stage.name}   ×${this.stage.multiplier}`);

    // Flight meter (or time left while flying)
    const flying = time < this.flyingUntil;
    const fill = flying ? (this.flyingUntil - time) / FLIGHT.durationMs : this.flightMeter / FLIGHT.fishNeeded;
    this.flightBar.clear();
    this.flightBar.fillStyle(0x16324a, 0.7).fillRoundedRect(56, 44, 112, 16, 6);
    this.flightBar.fillStyle(flying ? 0xffe066 : fill >= 1 ? 0x7cfc9a : 0x9fd8ff).fillRoundedRect(58, 46, 108 * fill, 12, 5);
    this.flyHint.setText(flying ? '' : fill >= 1 ? 'SHIFT to fly!' : '');

    // Danger meter: how close the fox is
    const danger = dangerLevel(gap);
    this.dangerBar.clear();
    this.dangerBar.fillStyle(0x16324a, 0.7).fillRoundedRect(VIEW_WIDTH - 196, 12, 180, 16, 6);
    const color = Phaser.Display.Color.Interpolate.ColorWithColor(
      Phaser.Display.Color.ValueToColor(0x7cfc9a), Phaser.Display.Color.ValueToColor(0xff3b1f), 100, danger * 100);
    this.dangerBar.fillStyle(Phaser.Display.Color.GetColor(color.r, color.g, color.b)).fillRoundedRect(VIEW_WIDTH - 194, 14, 176 * danger, 12, 5);

    // Red pulse on the left edge when the fox is close
    const pulse = danger > 0.6 ? (0.35 + Math.sin(time / 90) * 0.15) * danger : 0;
    this.dangerEdge.setFillStyle(0xff3b1f, pulse);
  }

  private popText(x: number, y: number, text: string, color: string) {
    const t = this.add.text(x, y, text, {
      fontFamily: FONT, fontSize: '18px', color, stroke: '#16324a', strokeThickness: 4,
    }).setOrigin(0.5).setDepth(50);
    this.tweens.add({ targets: t, y: y - 30, alpha: 0, duration: 800, onComplete: () => t.destroy() });
  }

  /** Big centred message. Only one at a time, so messages never overlap. */
  private flash(text: string, color: string) {
    this.banner?.destroy();
    const t = this.add.text(VIEW_WIDTH / 2, 110, text, {
      fontFamily: FONT, fontSize: '30px', color, stroke: '#16324a', strokeThickness: 6,
    }).setOrigin(0.5).setScrollFactor(0).setDepth(100);
    this.banner = t;
    this.tweens.add({ targets: t, alpha: 0, delay: 800, duration: 500, onComplete: () => t.destroy() });
  }
}
