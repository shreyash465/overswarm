import * as THREE from 'three';
import { createUltraPostFX } from './postfx_ultra.js';
import { VFXManager } from './vfx.js';
import { SceneryManager } from './scenery.js';
import { WorldAtmosphere } from './world_atmosphere.js';
import { createAnimatedSurfaceMaterial, updateAnimatedSurface } from './water_shader.js';
import { PerformanceGovernor } from './perf_optimizer.js';

function makeDeckMaps(worldId) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  const pal = {
    ocean: { bg: '#1e293b', seam: '#0f172a', glow: '#38bdf8', hi: '#475569' },
    magma: { bg: '#291512', seam: '#120705', glow: '#fb923c', hi: '#572820' },
    neon: { bg: '#111033', seam: '#07061a', glow: '#e879f9', hi: '#2a2468' },
    skyline: { bg: '#334155', seam: '#1e293b', glow: '#7dd3fc', hi: '#64748b' },
  }[worldId] || { bg: '#1e293b', seam: '#0f172a', glow: '#38bdf8', hi: '#475569' };

  g.fillStyle = pal.bg;
  g.fillRect(0, 0, 512, 512);
  g.fillStyle = pal.hi;
  for (let y = 16; y < 512; y += 64) {
    for (let x = 16; x < 512; x += 128) {
      g.fillRect(x, y, 108, 44);
    }
  }
  g.strokeStyle = pal.seam;
  g.lineWidth = 4;
  for (let y = 0; y <= 512; y += 64) {
    g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke();
  }
  for (let x = 0; x <= 512; x += 128) {
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 512); g.stroke();
  }
  g.fillStyle = pal.glow;
  g.globalAlpha = 0.65;
  g.fillRect(10, 0, 5, 512);
  g.fillRect(497, 0, 5, 512);
  g.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.5, 32);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export class HDUpgradeController {
  constructor(app) {
    this.app = app;
    this.sceneryReady = true;
    this.modelsReady = true;
    this.currentWorld = null;
    this.shaderWaterMat = null;
    this.deckTexCache = {};

    this.postfx = createUltraPostFX(app.renderer, app.scene, app.camera);
    this.vfx = new VFXManager(app.scene);
    this.scenery = new SceneryManager(app.scene);
    this.atmosphere = new WorldAtmosphere(app.scene);
    this.perf = new PerformanceGovernor(app.renderer, app.scene, this.postfx, this.atmosphere);
    if (app.silhouetteMeshes) app.silhouetteMeshes.forEach((m) => (m.visible = false));
  }

  applyWorld(world) {
    this.currentWorld = world;
    this.postfx.setWorldBloom(world.id);
    this.atmosphere.applyWorld(world, this.app.renderer);
    this.scenery.rebuildForWorld(world);

    if (this.app.waterMesh) {
      if (!this.shaderWaterMat) {
        this.shaderWaterMat = createAnimatedSurfaceMaterial(world.id);
        const geo = this.app.waterMesh.geometry;
        if (geo?.parameters?.widthSegments === 1) {
          this.app.waterMesh.geometry = new THREE.PlaneGeometry(360, 320, 28, 28);
          geo.dispose();
        }
      }
      this.app.waterMesh.material = this.shaderWaterMat;
      updateAnimatedSurface(this.shaderWaterMat, this.app.time || 0, this.app.playerDist || 0, world.id);
    }

    if (this.app.deckMat) {
      if (!this.deckTexCache[world.id]) this.deckTexCache[world.id] = makeDeckMaps(world.id);
      const tex = this.deckTexCache[world.id];
      this.app.deckMat.map = tex;
      this.app.deckMat.bumpMap = null;
      this.app.deckMat.normalMap = null;
      this.app.deckMat.roughness = 0.42;
      this.app.deckMat.metalness = 0.38;
      this.app.deckMat.envMapIntensity = 1.25;
      this.app.deckMat.color.setHex(0xffffff);
      this.app.deckMat.needsUpdate = true;
      this.app.deckTex = tex;
    }
    this.app.renderer.toneMappingExposure = 1.02;
  }

  onLevelBuilt() {}

  update(dt) {
    this.scenery.update(this.app.playerDist, dt);
    this.vfx.update(dt, this.app.camera);
    this.atmosphere.update(this.app.playerDist, dt);
    if (this.perf) this.perf.tick(dt);
    if (this.shaderWaterMat) {
      updateAnimatedSurface(this.shaderWaterMat, this.app.time || 0, this.app.playerDist || 0, this.currentWorld ? this.currentWorld.id : 'ocean');
    }
    this.postfx.setOverdrive(this.app.overdriveTimer > 0 ? 1 : 0);
  }

  updateCamera(dt) {
    this.atmosphere.updateCameraFeel(this.app.camera, this.app.dirLight, this.app.playerX, this.app.targetX, this.app.playerDist, this.app.overdriveTimer, dt);
  }

  render(dt) { this.postfx.render(dt); }
  resize(w, h) { this.postfx.resize(w, h); }

  onExplosion(x, z) {
    this.vfx.spawnRing(x, 0.15, -z, 0xff5722, 8.5, 0.5);
    this.postfx.kickBloom(0.38);
    this.postfx.kickHitFlash(0.45);
  }

  onBoost(x, z) {
    this.vfx.triggerSpeedLines(1.0, 2.2);
    this.vfx.spawnRing(x, 0.15, -z, 0x00e5ff, 6.5, 0.45);
    this.postfx.kickBloom(0.32);
  }

  onChampionDeploy(x, z) {
    this.vfx.spawnBeamPillar(x, -z, 0xfacc15, 20, 0.75);
    this.vfx.spawnRing(x, 0.15, -z, 0xfacc15, 7.5, 0.5);
    this.postfx.kickBloom(0.4);
  }
}
