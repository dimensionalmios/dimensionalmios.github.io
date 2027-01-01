// A small fight made with Phaser 4 and free sprite sheets. Click or tap to strike, 1 to 5 changes the blade.
import { Effects } from './effects.js';

const BLADES = [
  { name: 'steel', spark: 'fire', colour: 0xe8eef7 },
  { name: 'fire', spark: 'fire', colour: 0xff9a2e },
  { name: 'ice', spark: 'ice', colour: 0x6fd8ff },
  { name: 'magic', spark: 'magic', colour: 0xb56bff },
  { name: 'toxic', spark: 'toxic', colour: 0x8fe04a }
];
const STROKES = ['wide', 'up', 'cross'];
const GROUND = 610;
const HP = 8;
const FONT = { fontFamily: '"Open Sans", "Segoe UI", system-ui, sans-serif', fontStyle: 'bold' };

const SHEETS = [
  ...STROKES.flatMap((s) => BLADES.map((b) => `slash_${s}_${b.name}`)),
  ...['fire', 'ice', 'magic', 'toxic'].flatMap((c) => [`hit_spark_${c}`, `sparkle_loop_${c}`]),
  'shockwave_fire', 'smoke_puff_smoke', 'star_burst_gold', 'coin_spin_loop_gold'
];

class Fight extends Phaser.Scene {
  preload() {
    const bar = this.add.rectangle(440, 360, 400, 10, 0xffd98a).setOrigin(0, 0.5).setScale(0, 1);
    this.load.on('progress', (done) => bar.setScale(done, 1));
    this.load.once('complete', () => bar.destroy());
    this.load.image('dusk', 'img/dusk.webp');
    this.load.image('knight', 'img/knight.png');
    this.load.image('golem', 'img/golem.png');
    Effects.preload(this, 's/', '.webp', SHEETS);
  }

  create() {
    Effects.create(this, SHEETS);
    this.fx = new Effects(this);
    this.add.image(640, 360, 'dusk').setScale(1.03);      // a little larger than the view: the shake never shows its edge
    this.shadows = [this.shadow(400, 150), this.shadow(860, 210)];
    this.knight = this.add.image(400, GROUND, 'knight').setOrigin(0.5, 1).setDepth(3);
    this.golem = this.add.image(860, GROUND, 'golem').setOrigin(0.5, 1).setDepth(2);
    this.tweens.add({ targets: this.knight, scaleY: 1.015, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.blade = 0;
    this.stroke = 0;
    this.coins = 0;
    this.busy = false;
    this.lastInput = -5000;
    this.buildInterface();
    this.arrive();

    this.input.on('pointerdown', (pointer, over) => { if (!over.length) this.order(); });
    this.input.keyboard.on('keydown', (event) => {
      const n = '12345'.indexOf(event.key);
      if (n >= 0) this.choose(n);
      if (event.code === 'Space') this.order();
    });
    // nobody plays: the knight fights alone and shows every blade
    this.time.addEvent({ delay: 850, loop: true, callback: () => {
      if (this.time.now - this.lastInput < 4000) return;
      if (this.stroke % 3 === 2) this.choose((this.blade + 1) % 5, false);
      this.strike();
    } });
  }

  update() {
    this.shadows[0].x = this.knight.x;
  }

  order() {
    this.lastInput = this.time.now;
    this.strike();
  }

  strike() {
    if (this.busy || !this.golem.alive) return;
    this.busy = true;
    this.tweens.add({ targets: this.knight, x: 650, duration: 130, ease: 'Cubic.in', onComplete: () => this.hit() });
  }

  hit() {
    const blade = BLADES[this.blade];
    const shape = STROKES[this.stroke++ % STROKES.length];
    const x = 800, y = GROUND - 130;
    // 1. the slash follows the sword, 2. the spark says where it landed
    this.fx.play(`slash_${shape}_${blade.name}`, x - 40, y, { scale: 1.35 });
    this.fx.play(`hit_spark_${blade.spark}`, x + 30, y, { scale: 0.95, angle: Phaser.Math.Between(0, 359), depth: 11, speed: 1.5 });
    // 3. the body answers: a white flash, a push, a shake
    this.golem.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    this.golem.x = 884;
    this.cameras.main.shake(110, 0.006);
    this.hp -= 1;
    this.drawBar();
    this.number(x + 60, y - 178, 10 + Phaser.Math.Between(0, 9), blade.colour);
    // 4. the bodies almost stop for 70 ms (tweens move them), the effects keep playing
    this.tweens.timeScale = 0.02;
    this.time.delayedCall(70, () => {
      this.tweens.timeScale = 1;
      this.golem.clearTint();
      this.tweens.add({ targets: this.golem, x: 860, duration: 220, ease: 'Back.out' });
      this.tweens.add({ targets: this.knight, x: 400, duration: 240, ease: 'Cubic.out', onComplete: () => { this.busy = false; } });
      if (this.hp <= 0) this.fall();
    });
    // 5. a loop stays on the target for a second, then fades
    if (this.hp > 0 && this.blade > 0) {
      const glow = this.fx.play(`sparkle_loop_${blade.spark}`, 866, GROUND - 100, { scale: 1.05, depth: 9 });
      this.time.delayedCall(900, () => this.fx.stop(glow));
    }
  }

  fall() {
    this.golem.alive = false;
    this.fx.play('smoke_puff_smoke', 800, GROUND - 60, { scale: 1.2 });
    this.fx.play('smoke_puff_smoke', 930, GROUND - 80, { scale: 1.4, flip: true });
    this.fx.play('star_burst_gold', 866, GROUND - 130, { scale: 1.3, depth: 12 });
    this.tweens.add({ targets: [this.golem, this.shadows[1]], alpha: 0, duration: 160 });
    for (let i = 0; i < 5; i++) {
      const coin = this.fx.play('coin_spin_loop_gold', 866, GROUND - 120, { scale: 0.3, depth: 13 });
      this.tweens.chain({ targets: coin, tweens: [
        { x: 740 + i * 62, y: GROUND - 220 - (i % 2) * 50, duration: 260, ease: 'Cubic.out' },
        { x: 740 + i * 62, y: GROUND - 34, duration: 420, ease: 'Bounce.out' },
        { x: 66, y: 56, duration: 480, delay: 120 * i, ease: 'Cubic.in', onComplete: () => {
          this.fx.stop(coin, 1);
          this.coins += 1;
          this.score.setText(String(this.coins));
        } }
      ] });
    }
    this.time.delayedCall(2300, () => this.arrive());
  }

  arrive() {
    this.hp = HP;
    this.golem.alive = false;
    this.golem.setAlpha(1).setPosition(860, -40);
    this.tweens.add({ targets: this.shadows[1], alpha: 1, duration: 420 });
    this.tweens.add({ targets: this.golem, y: GROUND, duration: 420, ease: 'Cubic.in', onComplete: () => {
      this.fx.play('shockwave_fire', 866, GROUND - 60, { scale: 1.7, depth: 1 });
      this.cameras.main.shake(220, 0.01);
      this.tweens.add({ targets: this.golem, scaleY: 0.92, scaleX: 1.05, duration: 90, yoyo: true });
      this.golem.alive = true;
      this.drawBar();
    } });
  }

  number(x, y, value, colour) {
    const text = this.add.text(x, y, String(value), { ...FONT, fontSize: 44, color: Phaser.Display.Color.IntegerToColor(colour).rgba, stroke: '#1c1730', strokeThickness: 8 })
      .setOrigin(0.5).setDepth(20);
    this.tweens.add({ targets: text, y: y - 70, duration: 700, ease: 'Cubic.out' });
    this.tweens.add({ targets: text, alpha: 0, delay: 450, duration: 250, onComplete: () => text.destroy() });
  }

  shadow(x, width) {
    return this.add.ellipse(x, GROUND - 4, width, 26, 0x14101f, 0.45).setDepth(1);
  }

  buildInterface() {
    this.bar = this.add.graphics().setDepth(20);
    this.fx.play('coin_spin_loop_gold', 66, 56, { scale: 0.3, depth: 20 });
    this.score = this.add.text(100, 56, '0', { ...FONT, fontSize: 34, color: '#ffe9a8', stroke: '#1c1730', strokeThickness: 7 }).setOrigin(0, 0.5).setDepth(20);
    this.chips = BLADES.map((b, i) => {
      const chip = this.add.circle(1012 + i * 54, 56, 17, b.colour).setStrokeStyle(4, 0x1c1730).setDepth(20).setInteractive({ useHandCursor: true });
      chip.on('pointerdown', () => this.choose(i));
      return chip;
    });
    this.add.text(640, 684, 'Click to strike     1 to 5: blade', { ...FONT, fontSize: 20, color: '#f4ecff', backgroundColor: '#1c1730b0', padding: { x: 18, y: 8 } })
      .setOrigin(0.5).setDepth(20);
    this.choose(0, false);
  }

  choose(n, byHand = true) {
    if (byHand) this.lastInput = this.time.now;
    this.blade = n;
    this.chips.forEach((chip, i) => chip.setScale(i === n ? 1.3 : 0.9).setAlpha(i === n ? 1 : 0.65));
  }

  drawBar() {
    const w = 210, x = 860 - w / 2, y = GROUND - 268;
    this.bar.clear();
    if (this.hp <= 0) return;
    this.bar.fillStyle(0x1c1730, 0.9).fillRoundedRect(x - 4, y - 4, w + 8, 22, 9);
    this.bar.fillStyle(0xe8574a).fillRoundedRect(x, y, w * this.hp / HP, 14, 6);
  }
}

window.game = new Phaser.Game({
  type: Phaser.AUTO, width: 1280, height: 720, parent: 'game', backgroundColor: '#2a2140',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH }, scene: Fight
});
