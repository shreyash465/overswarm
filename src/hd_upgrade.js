import * as THREE from 'three';
import { createUltraPostFX } from './postfx_ultra.js';
import { VFXManager } from './vfx.js';
import { SceneryManager } from './scenery.js';
import { WorldAtmosphere } from './world_atmosphere.js';
import { EntityUpgrader } from './entity_upgraders.js';
import { preloadCoreModels, loadHDRIEnv } from './assets3d.js';
import { createAnimatedSurfaceMaterial, updateAnimatedSurface } from './water_shader.js';
import { loadHDTexture } from './textures.js';
import { PerformanceGovernor } from './perf_optimizer.js';

export class HDUpgradeController {
  constructor(app) {
    this.app = app;
    this.sceneryReady = false;
    this.modelsReady = false;
    this.currentWorld = null;
    this.shaderWaterMat = null;
    this.pbrCache = {};

    this.postfx = createUltraPostFX(app.renderer, app.scene, app.camera);
    this.vfx = new VFXManager(app.scene);
    this.scenery = new SceneryManager(app.scene);
    this.atmosphere = new WorldAtmosphere(app.scene);
    this.upgrader = new EntityUpgrader();
    this.perf = new PerformanceGovernor(app.renderer, app.scene, this.postfx, this.atmosphere);

    this.bootstrapAssets();
  }

  async bootstrapAssets() {
    const results = await Promise.allSettled([
      this.scenery.preloadWorldAssets(),
      preloadCoreModels(),
      this.upgrader.preloadAll()
    ]);

    if (results[0].status === 'fulfilled') {
      this.sceneryReady = true;
      if (this.app.silhouetteMeshes) {
        this.app.silhouetteMeshes.forEach(m => m.visible = false);
      }
      if (this.currentWorld) {
        this.scenery.rebuildForWorld(this.currentWorld);
      }
    }

    if (results[1].status === 'fulfilled' && results[2].status === 'fulfilled') {
      this.modelsReady = true;
      this.upgrader.upgradeTrooperPools(this.app);
      this.upgrader.upgradeLevelVisuals(this.app);
    }
  }

  applyWorld(world) {
    this.currentWorld = world;
    this.postfx.setWorldBloom(world.id);
    this.atmosphere.applyWorld(world);

    if (this.sceneryReady) {
      this.scenery.rebuildForWorld(world);
    }

    if (this.app.waterMesh) {
      if (!this.shaderWaterMat) {
        this.shaderWaterMat = createAnimatedSurfaceMaterial(world.id);
        if (this.app.waterMesh.geometry) {
          const geo = this.app.waterMesh.geometry;
          if (geo.parameters && geo.parameters.widthSegments === 1 && geo.parameters.heightSegments === 1) {
            const newGeo = new THREE.PlaneGeometry(360, 320, 32, 32);
            this.app.waterMesh.geometry.dispose();
            this.app.waterMesh.geometry = newGeo;
          }
        }
      }
      this.app.waterMesh.material = this.shaderWaterMat;
      updateAnimatedSurface(this.shaderWaterMat, this.app.time || 0, this.app.playerDist || 0, world.id);
    }

    const prefixMap = {
      'ocean': 'blue_metal_plate',
      'skyline': 'asphalt_pit_lane',
      'magma': 'aerial_rocks_04',
      'neon': 'box_profile_metal_sheet'
    };
    const prefix = prefixMap[world.id] || 'blue_metal_plate';
    const basePath = `assets/tex/pbr4k/${prefix}`;

    if (this.app.deckMat) {
      const diffTex = loadHDTexture(`${basePath}_diff.jpg`, 1.5, 32, true);
      const norTex = loadHDTexture(`${basePath}_nor.jpg`, 1.5, 32, false);
      const roughTex = loadHDTexture(`${basePath}_rough.jpg`, 1.5, 32, false);
      this.app.deckMat.map = diffTex;
      this.app.deckMat.normalMap = norTex;
      this.app.deckMat.roughnessMap = roughTex;
      this.app.deckMat.bumpMap = null;
      this.app.deckMat.color.setHex(0xffffff);
      this.app.deckMat.roughness = 0.72;
      this.app.deckMat.metalness = 0.28;
      this.app.deckMat.envMapIntensity = 1.25;
      this.app.deckMat.needsUpdate = true;
      this.app.deckTex = diffTex;
    }

    if (this.app.trimMat) {
      this.app.trimMat.map = loadHDTexture('assets/tex/pbr4k/anti_slip_concrete_diff.jpg', 1, 32, true);
      this.app.trimMat.normalMap = loadHDTexture('assets/tex/pbr4k/anti_slip_concrete_nor.jpg', 1, 32, false);
      this.app.trimMat.needsUpdate = true;
    }

    const hdriMap = {
      'ocean': 'sky_ocean_4k.hdr',
      'skyline': 'sky_skyline_4k.hdr',
      'magma': 'sky_magma_4k.hdr',
      'neon': 'sky_neon_4k.hdr'
    };
    const hdriUrl = `assets/hdri/${hdriMap[world.id] || 'sky_ocean_4k.hdr'}`;
    loadHDRIEnv(this.app.renderer, hdriUrl).then(res => {
      if (!res) return;
      this.app.scene.environment = res.envTex;
      this.app.scene.background = res.bgTex;
      this.app.scene.backgroundBlurriness = 0.04;
      this.app.scene.backgroundIntensity = 0.82;
      this.app.renderer.toneMappingExposure = 0.92;
    });
  }

  onLevelBuilt() {
    this.upgrader.upgradeLevelVisuals(this.app);
  }

  update(dt) {
    if (this.sceneryReady) {
      this.scenery.update(this.app.playerDist, dt);
    }
    this.vfx.update(dt, this.app.camera);
    this.atmosphere.update(this.app.playerDist, dt);
    this.upgrader.updateMixers(dt, this.app.playerDist);
    if (this.perf) this.perf.tick(dt);

    if (this.app.trooperMeshes) {
      this.app.trooperMeshes.slice(0, 14).forEach(m => {
        if (m.visible && m.userData.rigMixer) {
          m.userData.rigMixer.update(dt * 1.15);
        }
      });
    }
    if (this.app.championMeshes) {
      this.app.championMeshes.forEach(m => {
        if (m.visible && m.userData.rigMixer) {
          m.userData.rigMixer.update(dt * 1.15);
        }
      });
    }

    if (this.shaderWaterMat) {
      updateAnimatedSurface(this.shaderWaterMat, this.app.time || 0, this.app.playerDist || 0, this.currentWorld ? this.currentWorld.id : 'ocean');
    }

    if (this.app.deckMat && this.app.deckTex) {
      if (this.app.deckMat.normalMap) {
        this.app.deckMat.normalMap.offset.copy(this.app.deckTex.offset);
      }
      if (this.app.deckMat.roughnessMap) {
        this.app.deckMat.roughnessMap.offset.copy(this.app.deckTex.offset);
      }
    }

    this.postfx.setOverdrive(this.app.overdriveTimer > 0 ? 1 : 0);
  }

  updateCamera(dt) {
    this.atmosphere.updateCameraFeel(this.app.camera, this.app.dirLight, this.app.playerX, this.app.targetX, this.app.playerDist, this.app.overdriveTimer, dt);
  }

  render(dt) {
    this.postfx.render(dt);
  }

  resize(w, h) {
    this.postfx.resize(w, h);
  }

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
