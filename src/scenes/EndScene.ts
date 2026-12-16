import Phaser from 'phaser';
import { VIEW_WIDTH } from '../constants';
import { readBestScore, saveBestScore } from '../storage';

export interface EndData {
  meters: number;
  fish: number;
  stomps: number;
  closeCalls: number;
  /** Points per category, with stage multipliers already applied. */
  points: { distance: number; fish: number; stomps: number; closeCalls: number };
  score: number;
  /** The furthest stage reached, e.g. "Stage 3 · Sunset Run". */
  stage: string;
}

export class EndScene extends Phaser.Scene {
  constructor() {
    super('End');
  }

  create(data: EndData) {
    const cx = VIEW_WIDTH / 2;
    const font = 'Trebuchet MS, Arial, sans-serif';
    this.cameras.main.setBackgroundColor(0x16324a);
    const isBest = saveBestScore(data.score);
    const n = (v: number) => Math.floor(v).toLocaleString();

    this.add.text(cx, 52, 'The fox caught you!', {
      fontFamily: font, fontSize: '40px', fontStyle: 'bold', color: '#ffffff', stroke: '#0b1d2e', strokeThickness: 6,
    }).setOrigin(0.5);
    this.add.image(cx, 108, 'fox').setScale(1.3);
    this.add.text(cx, 146, `Reached ${data.stage}`, { fontFamily: font, fontSize: '20px', color: '#ffe066' }).setOrigin(0.5);

    const lines: [string, string][] = [
      ['Distance', `${data.meters} m  →  ${n(data.points.distance)}`],
      ['Fish', `${data.fish}  →  ${n(data.points.fish)}`],
      ['Stomps', `${data.stomps}  →  ${n(data.points.stomps)}`],
      ['Close calls', `${data.closeCalls}  →  ${n(data.points.closeCalls)}`],
    ];
    lines.forEach(([label, value], i) => {
      const y = 178 + i * 28;
      this.add.text(cx - 20, y, label, { fontFamily: font, fontSize: '19px', color: '#9fd8ff' }).setOrigin(1, 0);
      this.add.text(cx + 20, y, value, { fontFamily: font, fontSize: '19px', color: '#ffffff' });
    });
    this.add.text(cx, 296, 'Points earned in later stages are multiplied', {
      fontFamily: font, fontSize: '14px', color: '#9fb8cc',
    }).setOrigin(0.5);

    this.add.text(cx, 334, `Score ${n(data.score)}`, { fontFamily: font, fontSize: '38px', fontStyle: 'bold', color: '#ffe066' }).setOrigin(0.5);
    this.add.text(cx, 374, isBest ? 'New best score!' : `Best: ${n(readBestScore())}`, {
      fontFamily: font, fontSize: '20px', color: isBest ? '#7CFC9A' : '#d8ecff',
    }).setOrigin(0.5);

    const again = this.add.text(cx, 430, 'Press SPACE or click to run again', { fontFamily: font, fontSize: '24px', color: '#ffffff' }).setOrigin(0.5);
    this.tweens.add({ targets: again, alpha: 0.4, duration: 700, yoyo: true, repeat: -1 });

    // Short delay so a held key from the last run doesn't instantly restart.
    this.time.delayedCall(500, () => {
      const go = () => this.scene.start('Game');
      this.input.keyboard?.once('keydown-SPACE', go);
      this.input.once('pointerdown', go);
    });
  }
}
