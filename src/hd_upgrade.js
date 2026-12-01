import * as THREE from 'three';
import { createUltraPostFX } from './postfx_ultra.js';
import { VFXManager } from './vfx.js';
import { SceneryManager } from './scenery.js';
import { WorldAtmosphere } from './world_atmosphere.js';
import { createAnimatedSurfaceMaterial, updateAnimatedSurface } from './water_shader.js';
import { PerformanceGovernor } from './perf_optimizer.js';

function makeDeckMaps(worldId) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 1024;
  const g = c.getContext('2d');
  const bc = document.createElement('canvas');
  bc.width = 1024; bc.height = 1024;
  const bg = bc.getContext('2d');

  const pal = {
    ocean: { bg: '#1e293b', seam: '#0f172a', glow: '#38bdf8', hi: '#334155', bolt: '#94a3b8' },
    magma: { bg: '#2b1410', seam: '#120705', glow: '#fb923c', hi: '#4c1d16', bolt: '#f97316' },
    neon: { bg: '#0f0e2e', seam: '#060516', glow: '#e879f9', hi: '#1e1b5c', bolt: '#22d3ee' },
    skyline: { bg: '#334155', seam: '#1e293b', glow: '#7dd3fc', hi: '#475569', bolt: '#cbd5e1' },
  }[worldId] || { bg: '#1e293b', seam: '#0f172a', glow: '#38bdf8', hi: '#334155', bolt: '#94a3b8' };

  g.fillStyle = pal.bg; g.fillRect(0, 0, 1024, 1024);
  bg.fillStyle = '#808080'; bg.fillRect(0, 0, 1024, 1024);

  for (let y = 24; y < 1024; y += 128) {
    for (let x = 32; x < 1024; x += 256) {
      g.fillStyle = pal.hi; g.fillRect(x, y, 212, 88);
      bg.fillStyle = '#c8c8c8'; bg.fillRect(x, y, 212, 88);
      g.fillStyle = pal.bolt;
      for (const [bx, by] of [[x+12,y+12],[x+200,y+12],[x+12,y+76],[x+200,y+76]]) {
        g.beginPath(); g.arc(bx, by, 5, 0, Math.PI * 2); g.fill();
        bg.fillStyle = '#ffffff'; bg.beginPath(); bg.arc(bx, by, 6, 0, Math.PI * 2); bg.fill();
      }
    }
  }
  g.strokeStyle = pal.seam; g.lineWidth = 8;
  bg.strokeStyle = '#202020'; bg.lineWidth = 10;
  for (let y = 0; y <= 1024; y += 128) {
    g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke();
    bg.beginPath(); bg.moveTo(0, y); bg.lineTo(1024, y); bg.stroke();
  }
  for (let x = 0; x <= 1024; x += 256) {
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 1024); g.stroke();
    bg.beginPath(); bg.moveTo(x, 0); bg.lineTo(x, 1024); bg.stroke();
  }
  g.fillStyle = pal.glow; g.globalAlpha = 0.85;
  g.fillRect(18, 0, 10, 1024);
  g.fillRect(996, 0, 10, 1024);
  g.fillRect(508, 0, 8, 1024);
  g.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.5, 32);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  const bump = new THREE.CanvasTexture(bc);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(1.5, 32);
  return { tex, bump };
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
      const { tex, bump } = this.deckTexCache[world.id];
      this.app.deckMat.map = tex;
      this.app.deckMat.bumpMap = bump;
      this.app.deckMat.bumpScale = 0.05;
      this.app.deckMat.normalMap = null;
      this.app.deckMat.roughness = 0.36;
      this.app.deckMat.metalness = 0.42;
      this.app.deckMat.envMapIntensity = 1.3;
      this.app.deckMat.color.setHex(0xffffff);
      this.app.deckMat.needsUpdate = true;
      this.app.deckTex = tex;
      this.app.deckBumpTex = bump;
    }
    if (this.app.trimMat) {
      if (!this.deckTexCache[world.id]) this.deckTexCache[world.id] = makeDeckMaps(world.id);
      this.app.trimMat.map = this.deckTexCache[world.id].tex;
      this.app.trimMat.bumpMap = this.deckTexCache[world.id].bump;
      this.app.trimMat.bumpScale = 0.04;
      this.app.trimMat.needsUpdate = true;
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
