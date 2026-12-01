import { createPostFX } from './postfx.js';
import { VFXManager } from './vfx.js';
import { SceneryManager } from './scenery.js';

export class EngineFXBridge {
  constructor() {
    this.postFX = null;
    this.vfxManager = null;
    this.sceneryManager = null;
  }

  init(renderer, scene, camera) {
    this.postFX = createPostFX(renderer, scene, camera);
    this.vfxManager = new VFXManager(scene);
    this.sceneryManager = new SceneryManager(scene);
  }

  async onWorldChange(worldIdx) {
    await this.sceneryManager.preloadWorldAssets();
    this.sceneryManager.rebuildForWorld(worldIdx);
    this.postFX.setWorld(worldIdx);
  }

  update(dt, playerDist, camera) {
    this.sceneryManager.update(playerDist, dt);
    this.vfxManager.update(dt, camera);
  }

  render(dt) {
    this.postFX.render(dt);
  }

  onSpeedBoost() {
    this.vfxManager.triggerSpeedStreak(1.0);
  }

  onExplosion(x, z) {
    this.vfxManager.spawnGroundShockwave(x, z, 0xff0000);
  }

  resize(w, h) {
    this.postFX.resize(w, h);
  }
}