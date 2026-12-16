import Phaser from 'phaser';
import { COLORS, VIEW_HEIGHT, VIEW_WIDTH } from '../constants';
import { readBestScore } from '../storage';

export class MenuScene extends Phaser.Scene {
  constructor() {
    super('Menu');
  }

  create() {
    const cx = VIEW_WIDTH / 2;
    this.cameras.main.setBackgroundColor(COLORS.skyHigh);
    this.add.rectangle(cx, VIEW_HEIGHT - 60, VIEW_WIDTH, 120, COLORS.sea);

    this.add.text(cx, 110, 'PUFFIN RUN', {
      fontFamily: 'Trebuchet MS, Arial, sans-serif', fontSize: '64px', fontStyle: 'bold',
      color: '#ffffff', stroke: '#16324a', strokeThickness: 8,
    }).setOrigin(0.5);

    this.add.text(cx, 168, 'A fox is hungry. You are a puffin. Run!', {
      fontFamily: 'Trebuchet MS, Arial, sans-serif', fontSize: '20px', color: '#16324a',
    }).setOrigin(0.5);

    const puffin = this.add.image(cx + 70, 250, 'puffin').setScale(3);
    this.tweens.add({ targets: puffin, y: 236, duration: 300, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    const fox = this.add.image(cx - 110, 262, 'fox').setScale(2.4);
    this.tweens.add({ targets: fox, angle: 5, duration: 160, yoyo: true, repeat: -1 });

    const start = this.add.text(cx, 340, 'Press SPACE or click to start', {
      fontFamily: 'Trebuchet MS, Arial, sans-serif', fontSize: '26px', color: '#ffffff',
      stroke: '#16324a', strokeThickness: 5,
    }).setOrigin(0.5);
    this.tweens.add({ targets: start, alpha: 0.35, duration: 700, yoyo: true, repeat: -1 });

    this.add.text(cx, 392, '←/→ move   ·   SPACE jump   ·   eat 12 fish, then SHIFT to fly   ·   stomp crabs and gulls   ·   ESC pause', {
      fontFamily: 'Trebuchet MS, Arial, sans-serif', fontSize: '16px', color: '#d8ecff',
    }).setOrigin(0.5);

    const best = readBestScore();
    if (best > 0) {
      this.add.text(cx, 440, `Best score: ${best}`, {
        fontFamily: 'Trebuchet MS, Arial, sans-serif', fontSize: '18px', color: '#ffe066',
      }).setOrigin(0.5);
    }

    const go = () => this.scene.start('Game');
    this.input.keyboard?.once('keydown-SPACE', go);
    this.input.once('pointerdown', go);
  }
}
