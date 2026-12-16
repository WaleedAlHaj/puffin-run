import Phaser from 'phaser';
import { COLORS, TILE } from '../constants';

/**
 * Draws every sprite with code instead of loading image files.
 * All art is original, and the game has no asset downloads to wait for.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create() {
    this.makePuffin();
    this.makeRock();
    this.makeWharf();
    this.makeCapelin();
    this.makeCrab();
    this.makeGull();
    this.makeFox();
    this.makeNet();
    this.makeBackdrops();
    this.scene.start('Menu');
  }

  private draw(key: string, w: number, h: number, paint: (g: Phaser.GameObjects.Graphics) => void) {
    const g = this.add.graphics();
    paint(g);
    g.generateTexture(key, w, h);
    g.destroy();
  }

  private makePuffin() {
    this.draw('puffin', 32, 32, (g) => {
      g.fillStyle(0xff8a1f).fillRect(9, 27, 5, 4).fillRect(18, 27, 5, 4); // feet
      g.fillStyle(0x1b1b22).fillEllipse(15, 18, 22, 22); // body
      g.fillStyle(0xf4f1ea).fillEllipse(17, 21, 13, 14); // belly
      g.fillStyle(0x1b1b22).fillCircle(18, 9, 8); // head
      g.fillStyle(0xf4f1ea).fillEllipse(20, 9, 9, 9); // face
      g.fillStyle(0x1b1b22).fillCircle(21, 8, 1.6); // eye
      g.fillStyle(0xff6a00).fillTriangle(24, 6, 31, 10, 24, 13); // beak
      g.fillStyle(0xffc23a).fillTriangle(24, 6, 27, 8, 24, 9); // beak stripe
      g.fillStyle(0x2c2c38).fillEllipse(10, 18, 8, 14); // wing
    });
  }

  private makeRock() {
    const speckles = (g: Phaser.GameObjects.Graphics) => {
      g.fillStyle(0x5d6672).fillRect(0, 0, TILE, TILE);
      g.fillStyle(0x4c5460);
      [[4, 6], [20, 4], [12, 18], [26, 22], [6, 26], [18, 12]].forEach(([x, y]) => g.fillRect(x, y, 4, 3));
      g.fillStyle(0x6e7884).fillRect(0, 0, TILE, 2);
    };
    this.draw('rock', TILE, TILE, speckles);
    this.draw('rock-top', TILE, TILE, (g) => {
      speckles(g);
      g.fillStyle(0x4f9a3f).fillRect(0, 0, TILE, 7);
      g.fillStyle(0x6cc04f).fillRect(0, 0, TILE, 3);
      g.fillStyle(0x4f9a3f).fillTriangle(3, 7, 7, 7, 5, 10).fillTriangle(17, 7, 21, 7, 19, 11);
    });
  }

  private makeWharf() {
    this.draw('wharf', TILE, TILE, (g) => {
      g.fillStyle(0x8a5a33).fillRect(0, 0, TILE, 12);
      g.fillStyle(0x6e4526).fillRect(0, 11, TILE, 2).fillRect(15, 0, 2, 12);
      g.fillStyle(0xa8703f).fillRect(0, 0, TILE, 2);
      g.fillStyle(0x5c3a20).fillRect(4, 12, 5, 20).fillRect(23, 12, 5, 20); // posts
    });
  }

  private makeCapelin() {
    this.draw('capelin', 22, 12, (g) => {
      g.fillStyle(0xb8c7d6).fillEllipse(10, 6, 18, 9);
      g.fillStyle(0x6f8ba6).fillEllipse(10, 4, 16, 4);
      g.fillStyle(0xb8c7d6).fillTriangle(17, 6, 22, 1, 22, 11); // tail
      g.fillStyle(0x1b1b22).fillCircle(5, 5, 1.2);
    });
  }

  private makeCrab() {
    this.draw('crab', 30, 22, (g) => {
      g.fillStyle(0xc0392b);
      g.fillRect(3, 16, 3, 6).fillRect(9, 17, 3, 5).fillRect(18, 17, 3, 5).fillRect(24, 16, 3, 6); // legs
      g.fillEllipse(15, 14, 24, 13); // shell
      g.fillCircle(3, 8, 4).fillCircle(27, 8, 4); // claws
      g.fillStyle(0xe8594a).fillEllipse(15, 12, 18, 6);
      g.fillStyle(0xffffff).fillCircle(11, 6, 3).fillCircle(19, 6, 3);
      g.fillStyle(0x1b1b22).fillCircle(11, 6, 1.4).fillCircle(19, 6, 1.4);
    });
  }

  private makeGull() {
    this.draw('gull', 40, 20, (g) => {
      g.fillStyle(0xdfe6ec).fillTriangle(2, 4, 20, 10, 14, 13); // left wing
      g.fillStyle(0xdfe6ec).fillTriangle(38, 4, 20, 10, 26, 13); // right wing
      g.fillStyle(0x3a3f45).fillTriangle(2, 4, 7, 6, 5, 8).fillTriangle(38, 4, 33, 6, 35, 8); // wing tips
      g.fillStyle(0xffffff).fillEllipse(20, 12, 16, 8); // body
      g.fillStyle(0xf2c12e).fillTriangle(9, 11, 13, 10, 13, 13); // beak
      g.fillStyle(0x1b1b22).fillCircle(14, 11, 1);
    });
  }

  private makeFox() {
    this.draw('fox', 56, 34, (g) => {
      g.fillStyle(0xd9601f).fillEllipse(10, 14, 22, 11); // tail
      g.fillStyle(0xffffff).fillEllipse(3, 13, 8, 7); // tail tip
      g.fillStyle(0x3a2516).fillRect(17, 24, 4, 10).fillRect(24, 25, 4, 9).fillRect(33, 25, 4, 9).fillRect(39, 24, 4, 10); // legs
      g.fillStyle(0xe8742a).fillEllipse(29, 19, 28, 14); // body
      g.fillStyle(0xf6e7d6).fillEllipse(31, 23, 16, 6); // chest
      g.fillStyle(0xe8742a).fillCircle(44, 13, 8); // head
      g.fillTriangle(39, 8, 42, 0, 45, 7).fillTriangle(45, 7, 49, 0, 50, 9); // ears
      g.fillStyle(0x3a2516).fillTriangle(41, 6, 42, 2, 44, 6).fillTriangle(46, 6, 48, 2, 49, 7);
      g.fillStyle(0xf6e7d6).fillTriangle(46, 14, 56, 15, 46, 19); // snout
      g.fillStyle(0x1b1b22).fillCircle(55, 15, 1.6).fillCircle(46, 11, 1.6); // nose, eye
    });
  }

  private makeNet() {
    this.draw('net', TILE, TILE, (g) => {
      g.lineStyle(2, 0xcbb38a, 1);
      for (let i = 4; i <= 28; i += 6) {
        g.lineBetween(i, 6, i, 32);
        g.lineBetween(2, i + 2, 30, i + 2);
      }
      g.fillStyle(0xe8462f).fillCircle(4, 5, 3).fillCircle(16, 4, 3).fillCircle(28, 5, 3); // floats
    });
  }

  /** Wide strips that repeat forever behind the endless level. */
  private makeBackdrops() {
    const W = 800;
    this.draw('bg-clouds', W, 200, (g) => {
      g.fillStyle(0xffffff, 0.9);
      [[90, 60], [330, 100], [560, 45], [720, 130]].forEach(([x, y]) => {
        g.fillEllipse(x, y, 120, 36).fillEllipse(x + 35, y - 12, 74, 34).fillEllipse(x - 32, y + 4, 62, 24);
      });
    });
    this.draw('bg-hills-far', W, 200, (g) => {
      g.fillStyle(COLORS.hillsFar);
      for (let x = -130; x <= W + 130; x += 266) g.fillEllipse(x, 200, 420, 260);
    });
    this.draw('bg-hills-near', W, 160, (g) => {
      g.fillStyle(COLORS.hills);
      for (let x = -200; x < W; x += 400) g.fillTriangle(x, 160, x + 200, 10, x + 400, 160);
      g.fillStyle(0x2e5a3a);
      for (let x = 30; x < W; x += 90) g.fillTriangle(x, 160, x + 14, 120, x + 28, 160); // spruce trees
    });
    this.draw('fog', W, 480, (g) => {
      // Soft banks of fog, thicker towards the right so it hides what's coming.
      for (let i = 0; i < 40; i++) {
        const x = (i * 197) % W;
        const y = 120 + ((i * 89) % 340);
        g.fillStyle(0xdfe6ee, 0.1 + (x / W) * 0.2);
        // Draw each bank again one tile-width left and right, so the repeating edges line up seamlessly.
        for (const offset of [-W, 0, W]) g.fillEllipse(x + offset, y, 260, 70);
      }
    });
    this.draw('rain', 200, 200, (g) => {
      g.lineStyle(2, 0xbfd4ff, 0.7);
      for (let i = 0; i < 26; i++) {
        const x = (i * 53) % 200;
        const y = (i * 71) % 200;
        for (const [ox, oy] of [[0, 0], [200, 0], [0, 200], [200, 200]]) g.lineBetween(x - ox, y - oy, x - 6 - ox, y + 18 - oy);
      }
    });
    this.draw('bg-sea', W, 80, (g) => {
      g.fillStyle(COLORS.sea).fillRect(0, 0, W, 80);
      g.fillStyle(COLORS.seaLight);
      for (let x = 0; x < W; x += 50) g.fillEllipse(x + 25, 4, 32, 6);
    });
  }
}
