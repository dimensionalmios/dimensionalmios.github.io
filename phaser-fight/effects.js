// Sprite sheet effects for Phaser 4: one line plays one, a one shot gives itself back.
// A name with "loop" in it plays until you stop it.

export class Effects {
  constructor(scene) {
    this.scene = scene;
    // finished sprites wait in the pool and are used again
    this.pool = scene.add.group({
      createCallback: (fx) => fx.on('animationcomplete', () => this.pool.killAndHide(fx))
    });
  }

  // Call it in preload(). Every sheet here is a grid of 256 px frames.
  static preload(scene, folder, extension, names) {
    for (const name of names) {
      scene.load.spritesheet(name, folder + name + extension, { frameWidth: 256, frameHeight: 256 });
    }
  }

  // Call it once in create(): animations belong to the game, every scene can play them.
  static create(scene, names) {
    for (const name of names) {
      if (scene.anims.exists(name)) continue;
      scene.anims.create({
        key: name,
        frames: scene.anims.generateFrameNumbers(name),     // every cell of these sheets is a frame
        frameRate: 24,
        repeat: name.includes('loop') ? -1 : 0
      });
    }
  }

  play(name, x, y, { scale = 1, angle = 0, flip = false, depth = 10, speed = 1 } = {}) {
    const fx = this.pool.get(x, y, name);
    fx.setActive(true).setVisible(true).setAlpha(1);
    fx.setScale(scale).setAngle(angle).setFlipX(flip).setDepth(depth);
    fx.anims.timeScale = speed;
    return fx.play(name);
  }

  // Loops never complete: fade them out, then give them back.
  stop(fx, fade = 250) {
    this.scene.tweens.add({
      targets: fx, alpha: 0, duration: fade,
      onComplete: () => { fx.stop(); this.pool.killAndHide(fx); }
    });
  }
}
