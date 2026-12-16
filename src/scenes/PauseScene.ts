import Phaser from 'phaser';
import { VIEW_HEIGHT, VIEW_WIDTH } from '../constants';

export interface PauseData {
  meters: number;
  score: number;
  stage: string;
}

const FONT = 'Trebuchet MS, Arial, sans-serif';

/**
 * Runs on top of the paused Game scene. The Game scene is frozen (physics, tweens,
 * timers), and this scene handles all input until the player resumes.
 */
export class PauseScene extends Phaser.Scene {
  private buttons: { text: Phaser.GameObjects.Text; action: () => void }[] = [];
  private selected = 0;

  constructor() {
    super('Pause');
  }

  create(data: PauseData) {
    const cx = VIEW_WIDTH / 2;
    this.buttons = [];
    this.selected = 0;

    this.add.rectangle(0, 0, VIEW_WIDTH, VIEW_HEIGHT, 0x0b1d2e, 0.72).setOrigin(0, 0);
    this.add.text(cx, 70, 'Paused', {
      fontFamily: FONT, fontSize: '48px', fontStyle: 'bold', color: '#ffffff', stroke: '#0b1d2e', strokeThickness: 6,
    }).setOrigin(0.5);
    this.add.text(cx, 122, `${data.stage}     ${data.meters} m     Score ${data.score.toLocaleString()}`, {
      fontFamily: FONT, fontSize: '18px', color: '#ffe066',
    }).setOrigin(0.5);

    this.addButton('Resume', 190, () => this.resumeGame());
    this.addButton('Restart run', 245, () => this.scene.start('Game'));
    this.addButton('Main menu', 300, () => {
      this.scene.stop('Game');
      this.scene.start('Menu');
    });

    this.add.text(cx, 372, '←/→ move  ·  SPACE jump  ·  SHIFT fly (12 fish)  ·  land on crabs and gulls', {
      fontFamily: FONT, fontSize: '15px', color: '#d8ecff',
    }).setOrigin(0.5);
    this.add.text(cx, 400, 'ESC / P resume  ·  R restart  ·  M menu  ·  ↑/↓ + ENTER to choose', {
      fontFamily: FONT, fontSize: '15px', color: '#9fb8cc',
    }).setOrigin(0.5);

    const kb = this.input.keyboard!;
    kb.on('keydown-ESC', () => this.resumeGame());
    kb.on('keydown-P', () => this.resumeGame());
    kb.on('keydown-R', () => this.buttons[1].action());
    kb.on('keydown-M', () => this.buttons[2].action());
    kb.on('keydown-UP', () => this.select(this.selected - 1));
    kb.on('keydown-DOWN', () => this.select(this.selected + 1));
    kb.on('keydown-W', () => this.select(this.selected - 1));
    kb.on('keydown-S', () => this.select(this.selected + 1));
    kb.on('keydown-ENTER', () => this.buttons[this.selected].action());
    kb.on('keydown-SPACE', () => this.buttons[this.selected].action());
    this.select(0);
  }

  private addButton(label: string, y: number, action: () => void) {
    const index = this.buttons.length;
    const text = this.add.text(VIEW_WIDTH / 2, y, label, {
      fontFamily: FONT, fontSize: '28px', color: '#ffffff', backgroundColor: '#1f4a6e',
      padding: { x: 28, y: 8 }, fixedWidth: 260, align: 'center',
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    text.on('pointerover', () => this.select(index));
    text.on('pointerdown', action);
    this.buttons.push({ text, action });
  }

  private select(index: number) {
    this.selected = (index + this.buttons.length) % this.buttons.length;
    this.buttons.forEach((b, i) => {
      const active = i === this.selected;
      b.text.setBackgroundColor(active ? '#ffe066' : '#1f4a6e').setColor(active ? '#16324a' : '#ffffff');
    });
  }

  private resumeGame() {
    this.scene.resume('Game');
    this.scene.stop();
  }
}
