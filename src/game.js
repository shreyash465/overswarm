// OVERSWARM v2.0 HD — Glossy Clay-3D Three.js Crowd-Runner Engine
// Original IP by Aenrox Studios

import * as THREE from 'three';
import {
  BRIDGE_WIDTH,
  BRIDGE_HALF,
  CAMERA_FOV,
  TOTAL_LEVELS,
  WEAPONS,
  WORLDS,
  UPGRADES,
  getUpgradeCost,
} from './config.js';
import { sfx } from './audio.js';
import {
  loadHDTexture,
  buildStudioEnvMap,
  createGateLabel,
  createBadgePlaque,
  createBoostPadTexture,
} from './textures.js';
import { generateLevel, getRunSquadCap } from './levels.js';
import { cloud } from './cloud.js';
import { HDUpgradeController } from './hd_upgrade.js';

const MAX_VISIBLE_TROOPERS = 36;
const MAX_CHAMPIONS = 4;
const MAX_BULLETS = 380;
const MAX_SHARDS = 300;
const MAX_COINS = 120;
const STORAGE_KEY = 'overswarm_v1_save';

class OverswarmApp {
  constructor() {
    this.canvas = document.getElementById('c');
    this.labelsLayer = document.getElementById('world-labels');

    this.saveData = {
      level: 1,
      maxUnlocked: 1,
      coins: 0,
      muted: false,
      upgrades: { startSquad: 0, fireRate: 0, power: 0 },
      bestStars: {},
    };
    this.loadSave();

    this.mode = 'menu';
    this.levelData = null;
    this.playerDist = 0;
    this.playerX = 0;
    this.targetX = 0;
    this.squadCount = 1;
    this.peakSquad = 1;
    this.kills = 0;
    this.runCoins = 0;
    this.finishMult = 1;
    this.weaponTier = 0;
    this.rateBonus = 0;
    this.dmgBonus = 0;
    this.champCharge = 0; // 0..100 -> Spawns Gold Titan Champion!
    this.overdriveTimer = 0;
    this.time = 0;
    this.slowMo = 0;
    this.shake = 0;
    this.fireAccum = 0;
    this.lastTime = performance.now();

    this.dragging = false;
    this.lastPointerX = 0;
    this.keys = { left: false, right: false };

    this.trooperMeshes = [];
    this.trooperData = [];
    this.champions = []; // Active Gold Titan Champions!
    this.gateVisuals = [];
    this.crateVisuals = [];
    this.barrelVisuals = [];
    this.enemyVisuals = [];
    this.pickupVisuals = [];
    this.obstacleVisuals = [];
    this.padVisuals = [];
    this.bonusWallVisuals = [];
    this.shockwaves = [];
    this.bullets = [];
    this.shards = [];
    this.coins = [];
    this.archGroups = [];
    this.silhouetteMeshes = [];
    this.vaultObj = null;

    this.initThree();
    this.initPools();
    this.initUI();
    this.bindInput();
    this.loadWorldBackdrop(this.getCurrentWorld());
    this.setupMenuShowcase();
    this.refreshMenuUI();
    this.initCloudSync();

    requestAnimationFrame((t) => this.loop(t));
  }

  // ════════════════════════════════════════════════════════════════
  // PERSISTENCE (AenroxBridge / CandyBridge + localStorage)
  // ════════════════════════════════════════════════════════════════
  loadSave() {
    let raw = '';
    try {
      if (window.AenroxBridge && window.AenroxBridge.loadState) {
        raw = window.AenroxBridge.loadState(STORAGE_KEY) || '';
      } else if (window.CandyBridge && window.CandyBridge.loadState) {
        raw = window.CandyBridge.loadState(STORAGE_KEY) || '';
      }
    } catch {}
    if (!raw) {
      try {
        raw = localStorage.getItem(STORAGE_KEY) || '';
      } catch {}
    }
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        this.saveData = {
          ...this.saveData,
          ...parsed,
          upgrades: { ...this.saveData.upgrades, ...(parsed.upgrades || {}) },
          bestStars: { ...(parsed.bestStars || {}) },
        };
      } catch {}
    }
    this.saveData.level = Math.max(1, Math.min(TOTAL_LEVELS, this.saveData.level || 1));
    sfx.setMuted(this.saveData.muted);
  }

  writeSave() {
    const raw = JSON.stringify(this.saveData);
    try {
      localStorage.setItem(STORAGE_KEY, raw);
    } catch {}
    try {
      if (window.AenroxBridge && window.AenroxBridge.saveState) {
        window.AenroxBridge.saveState(STORAGE_KEY, raw);
      } else if (window.CandyBridge && window.CandyBridge.saveState) {
        window.CandyBridge.saveState(STORAGE_KEY, raw);
      }
    } catch {}
    this.scheduleCloudPush();
  }

  scheduleCloudPush() {
    if (!cloud.isLoggedIn()) return;
    clearTimeout(this._cloudTimer);
    this._cloudTimer = setTimeout(() => {
      cloud.pushSave(this.saveData).then(() => this.updateAccountBadge()).catch(() => this.updateAccountBadge());
    }, 1200);
  }

  async initCloudSync() {
    this.updateAccountBadge();
    this.refreshHomeCloudBar();
    if (!cloud.isLoggedIn()) return;
    const u = await cloud.verifySession();
    if (!u) {
      this.updateAccountBadge();
      this.refreshHomeCloudBar();
      return;
    }
    try {
      const remote = await cloud.pullSave();
      if (remote) this.mergeCloudSave(remote);
      else await cloud.pushSave(this.saveData);
    } catch {}
    this.updateAccountBadge();
    this.refreshHomeCloudBar();
  }

  async refreshHomeCloudBar() {
    const txt = document.getElementById('home-cloud-txt');
    const btn = document.getElementById('home-signin-btn');
    if (!txt || !btn) return;
    if (cloud.isLoggedIn()) {
      btn.textContent = '☁️ ACCOUNT';
      txt.innerHTML = `<span style="color:#4ade80">● ${cloud.user.username}</span> · Loading rank...`;
      try {
        const rows = await cloud.fetchLeaderboard();
        const idx = rows.findIndex((r) => r.username.toLowerCase() === cloud.user.username.toLowerCase());
        const rankStr = idx >= 0 ? `Rank #${idx + 1}` : 'Ranked';
        txt.innerHTML = `<span style="color:#4ade80">● ${cloud.user.username}</span> · ${rankStr} · ☁️ Synced`;
      } catch {
        txt.innerHTML = `<span style="color:#4ade80">● ${cloud.user.username}</span> · Saved Locally`;
      }
    } else {
      btn.textContent = '🔑 SIGN IN';
      try {
        const rows = await cloud.fetchLeaderboard();
        if (rows.length > 0) {
          txt.textContent = `👑 #1 ${rows[0].username} (🪙 ${rows[0].score}) · Sign in to save & compete`;
          return;
        }
      } catch {}
      txt.textContent = '☁️ Guest Mode · Sign in to sync progress & rank globally';
    }
  }

  mergeCloudSave(remote) {
    const rStats = remote.stats || {};
    const rUp = remote.upgrades || {};
    const mergedMax = Math.max(this.saveData.maxUnlocked || 1, rStats.maxUnlocked || remote.level || 1);
    const mergedStars = { ...(this.saveData.bestStars || {}) };
    if (rStats.bestStars) {
      for (const [k, v] of Object.entries(rStats.bestStars)) {
        mergedStars[k] = Math.max(mergedStars[k] || 0, v || 0);
      }
    }
    this.saveData = {
      ...this.saveData,
      level: Math.max(this.saveData.level || 1, remote.level || 1),
      maxUnlocked: Math.min(TOTAL_LEVELS, mergedMax),
      coins: Math.max(this.saveData.coins || 0, remote.coins || 0),
      upgrades: {
        startSquad: Math.max(this.saveData.upgrades.startSquad || 0, rUp.startSquad || 0),
        fireRate: Math.max(this.saveData.upgrades.fireRate || 0, rUp.fireRate || 0),
        power: Math.max(this.saveData.upgrades.power || 0, rUp.power || 0),
      },
      bestStars: mergedStars,
    };
    const gifts = Array.isArray(remote.gifts) ? remote.gifts : [];
    if (gifts.length) {
      const last = gifts[gifts.length - 1];
      this.showBanner(`🎁 ${last.message || 'CLOUD BONUS SYNCED!'}`, '#fde047');
      cloud.ackGifts(gifts.map((g) => g.id)).catch(() => {});
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.saveData));
    } catch {}
    this.refreshMenuUI();
  }

  getCurrentWorld() {
    const worldIdx = Math.floor((this.saveData.level - 1) / 5) % WORLDS.length;
    return WORLDS[worldIdx];
  }

  // ════════════════════════════════════════════════════════════════
  // THREE.JS RENDERER, STUDIO REFLECTIONS & HD BRIDGE ENVIRONMENT
  // ════════════════════════════════════════════════════════════════
  initThree() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;

    this.scene = new THREE.Scene();
    this.scene.environment = buildStudioEnvMap(this.renderer);
    this.scene.fog = new THREE.FogExp2(0x9bd8fc, 0.0042);

    this.camera = new THREE.PerspectiveCamera(
      CAMERA_FOV,
      window.innerWidth / window.innerHeight,
      0.5,
      260
    );
    this.camera.position.set(0, 11.2, 13.5);

    this.hemiLight = new THREE.HemisphereLight(0xffffff, 0x1e3a8a, 0.85);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xfffbeb, 1.45);
    this.dirLight.position.set(16, 30, 12);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.set(1024, 1024);
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 95;
    this.dirLight.shadow.camera.left = -22;
    this.dirLight.shadow.camera.right = 22;
    this.dirLight.shadow.camera.top = 34;
    this.dirLight.shadow.camera.bottom = -20;
    this.dirLight.shadow.bias = -0.0007;
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);

    this.levelGroup = new THREE.Group();
    this.scene.add(this.levelGroup);

    this.envGroup = new THREE.Group();
    this.scene.add(this.envGroup);

    // Bridge Deck with HD 1024px Modular Armor Plates + Bump Map
    const deckGeo = new THREE.BoxGeometry(BRIDGE_WIDTH, 1.8, 260);
    this.deckMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.48,
      metalness: 0.22,
      bumpScale: 0.08,
    });
    this.deckMesh = new THREE.Mesh(deckGeo, this.deckMat);
    this.deckMesh.position.set(0, -0.9, -100);
    this.deckMesh.receiveShadow = true;
    this.envGroup.add(this.deckMesh);

    // Curb & Glowing Neon Guard Rails
    const railBaseGeo = new THREE.BoxGeometry(0.72, 0.82, 260);
    this.trimMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.35,
      metalness: 0.55,
    });
    this.railStripMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff });
    const stripGeo = new THREE.BoxGeometry(0.22, 0.20, 260);

    [-BRIDGE_WIDTH / 2 - 0.35, BRIDGE_WIDTH / 2 + 0.35].forEach((rx) => {
      const rail = new THREE.Mesh(railBaseGeo, this.trimMat);
      rail.position.set(rx, 0.25, -100);
      rail.receiveShadow = true;
      this.envGroup.add(rail);

      const strip = new THREE.Mesh(stripGeo, this.railStripMat);
      strip.position.set(rx, 0.72, -100);
      this.envGroup.add(strip);
    });

    // HD Animated Ocean/Lava/Cyber Void Plane
    const waterGeo = new THREE.PlaneGeometry(360, 320);
    this.waterMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.22,
      metalness: 0.15,
      emissive: 0x0369a1,
      emissiveIntensity: 0.18,
    });
    this.waterMesh = new THREE.Mesh(waterGeo, this.waterMat);
    this.waterMesh.rotation.x = -Math.PI / 2;
    this.waterMesh.position.set(0, -3.8, -110);
    this.envGroup.add(this.waterMesh);

    // Bridge Support Columns & Lit Beacons
    this.pillarMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.42,
      metalness: 0.42,
    });
    const postGeo = new THREE.CylinderGeometry(0.32, 0.38, 5.4, 14);
    const supportGeo = new THREE.BoxGeometry(1.2, 6.2, 1.4);
    for (let i = 0; i < 14; i++) {
      const grp = new THREE.Group();
      const postL = new THREE.Mesh(postGeo, this.pillarMat);
      postL.position.set(-BRIDGE_WIDTH / 2 - 0.62, 1.7, 0);
      const postR = new THREE.Mesh(postGeo, this.pillarMat);
      postR.position.set(BRIDGE_WIDTH / 2 + 0.62, 1.7, 0);
      const underL = new THREE.Mesh(supportGeo, this.pillarMat);
      underL.position.set(-BRIDGE_WIDTH / 2 - 0.2, -3.1, 0);
      const underR = new THREE.Mesh(supportGeo, this.pillarMat);
      underR.position.set(BRIDGE_WIDTH / 2 + 0.2, -3.1, 0);
      const glowL = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10), this.railStripMat);
      glowL.position.set(-BRIDGE_WIDTH / 2 - 0.62, 4.4, 0);
      const glowR = glowL.clone();
      glowR.position.x = BRIDGE_WIDTH / 2 + 0.62;
      grp.add(postL, postR, underL, underR, glowL, glowR);
      grp.userData.baseOffset = i * 16;
      this.archGroups.push(grp);
      this.envGroup.add(grp);
    }

    // Horizon Silhouettes anchored firmly below water
    this.silMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.26,
    });
    const towerGeo = new THREE.BoxGeometry(1, 1, 1);
    for (let i = 0; i < 22; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const m = new THREE.Mesh(towerGeo, this.silMat);
      const w = 4.5 + (i % 4) * 2.5;
      const h = 22 + (i % 5) * 9;
      m.scale.set(w, h, w);
      m.position.set(side * (25 + (i % 4) * 11), h / 2 - 14, -i * 11);
      m.userData.offset = i * 11;
      this.silhouetteMeshes.push(m);
      this.envGroup.add(m);
    }

    this.squadBadge = document.createElement('div');
    this.squadBadge.className = 'w-badge squad';
    this.labelsLayer.appendChild(this.squadBadge);

    this.hd = new HDUpgradeController(this);

    window.addEventListener('resize', () => this.onResize());
  }

  onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    if (this.hd) this.hd.resize(w, h);
  }

  loadWorldBackdrop(world) {
    const skyCanvas = document.createElement('canvas');
    skyCanvas.width = 4;
    skyCanvas.height = 256;
    const sctx = skyCanvas.getContext('2d');
    const g = sctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, world.skyTop);
    g.addColorStop(0.62, world.skyBottom);
    g.addColorStop(1, world.skyBottom);
    sctx.fillStyle = g;
    sctx.fillRect(0, 0, 4, 256);
    const skyTex = new THREE.CanvasTexture(skyCanvas);
    skyTex.colorSpace = THREE.SRGBColorSpace;
    this.scene.background = skyTex;
    this.scene.fog.color.setHex(world.fogColor);

    this.deckTex = loadHDTexture(world.deckImg, 1.5, 32, true);
    this.deckBumpTex = loadHDTexture(world.deckBump, 1.5, 32, false);
    this.deckMat.map = this.deckTex;
    this.deckMat.bumpMap = this.deckBumpTex;
    this.deckMat.color.setHex(world.deckTint);
    this.deckMat.needsUpdate = true;

    this.waterTex = loadHDTexture(world.underImg, 18, 42, true);
    this.waterMat.map = this.waterTex;
    this.waterMat.normalMap = (world.id === 'ocean' || world.id === 'skyline')
      ? loadHDTexture('assets/tex/tex_water_normal.png', 18, 42, false)
      : null;
    this.waterMat.color.setHex(world.underTint);
    this.waterMat.emissive.setHex(world.underEmissive);
    this.waterMat.needsUpdate = true;

    this.trimMat.color.setHex(world.trimColor);
    this.railStripMat.color.setHex(world.railGlow);
    this.pillarMat.color.setHex(world.pillarColor);
    this.silMat.color.setHex(world.bgSilhouette);
    if (this.hd) this.hd.applyWorld(world);
  }

  // ════════════════════════════════════════════════════════════════
  // GLOSSY CLAY-3D POOLS (Troopers, Gold Champions, Projectiles, Shards, Coins)
  // ════════════════════════════════════════════════════════════════
  initPools() {
    // High-segment glossy clay-3D geometries for smooth spherical highlights!
    const torsoGeo = new THREE.CapsuleGeometry(0.25, 0.34, 8, 16);
    const chestGeo = new THREE.BoxGeometry(0.42, 0.32, 0.34);
    const packGeo = new THREE.BoxGeometry(0.30, 0.34, 0.20);
    const headGeo = new THREE.SphereGeometry(0.25, 18, 14);
    const visorGeo = new THREE.CylinderGeometry(0.245, 0.245, 0.12, 16, 1, false, Math.PI * 0.65, Math.PI * 0.7);
    const legGeo = new THREE.CapsuleGeometry(0.09, 0.22, 6, 12);
    const gunBodyGeo = new THREE.BoxGeometry(0.14, 0.16, 0.52);
    const gunTipGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.22, 10);
    gunTipGeo.rotateX(Math.PI / 2);

    const clayBlueMat = new THREE.MeshPhysicalMaterial({
      color: 0x0ea5e9,
      roughness: 0.22,
      metalness: 0.18,
      clearcoat: 0.88,
      clearcoatRoughness: 0.15,
    });
    const leadBlueMat = new THREE.MeshPhysicalMaterial({
      color: 0x0284c7,
      roughness: 0.20,
      metalness: 0.25,
      clearcoat: 0.92,
      clearcoatRoughness: 0.12,
    });
    const vestWhiteMat = new THREE.MeshPhysicalMaterial({
      color: 0xf8fafc,
      roughness: 0.28,
      metalness: 0.12,
      clearcoat: 0.7,
    });
    const visorMat = new THREE.MeshBasicMaterial({ color: 0x00f6ff });

    this.trooperGunMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.45,
      roughness: 0.25,
      metalness: 0.65,
    });
    const gunDarkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.3 });

    this.trooperPool = new THREE.Group();
    this.scene.add(this.trooperPool);

    for (let i = 0; i < MAX_VISIBLE_TROOPERS; i++) {
      const grp = new THREE.Group();
      grp.visible = false;

      const body = new THREE.Mesh(torsoGeo, i === 0 ? leadBlueMat : clayBlueMat);
      body.position.y = 0.74;
      body.castShadow = true;

      const vest = new THREE.Mesh(chestGeo, vestWhiteMat);
      vest.position.set(0, 0.78, -0.03);

      const pack = new THREE.Mesh(packGeo, leadBlueMat);
      pack.position.set(0, 0.80, 0.22);

      const head = new THREE.Mesh(headGeo, i === 0 ? leadBlueMat : clayBlueMat);
      head.position.y = 1.30;
      head.castShadow = true;

      const visor = new THREE.Mesh(visorGeo, visorMat);
      visor.position.set(0, 1.31, -0.02);

      const legL = new THREE.Mesh(legGeo, leadBlueMat);
      legL.position.set(-0.12, 0.26, 0);
      const legR = new THREE.Mesh(legGeo, leadBlueMat);
      legR.position.set(0.12, 0.26, 0);

      const gunGrp = new THREE.Group();
      gunGrp.position.set(0.27, 0.80, -0.26);
      const gunBody = new THREE.Mesh(gunBodyGeo, gunDarkMat);
      const gunTip = new THREE.Mesh(gunTipGeo, this.trooperGunMat);
      gunTip.position.z = -0.30;
      gunGrp.add(gunBody, gunTip);

      grp.add(body, vest, pack, head, visor, legL, legR, gunGrp);
      grp.userData = { legL, legR, gunGrp };
      this.trooperMeshes.push(grp);
      this.trooperPool.add(grp);
    }

    // GOLD TITAN CHAMPION MESH POOL (up to 4 giant heroic champions at once!)
    const goldMat = new THREE.MeshPhysicalMaterial({
      color: 0xfacc15,
      roughness: 0.20,
      metalness: 0.68,
      clearcoat: 0.92,
      clearcoatRoughness: 0.12,
      emissive: 0xb45309,
      emissiveIntensity: 0.16,
    });
    const goldTrimMat = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x0284c7,
      emissiveIntensity: 0.75,
      metalness: 0.5,
      roughness: 0.2,
    });
    this.championMeshes = [];
    for (let i = 0; i < MAX_CHAMPIONS; i++) {
      const grp = new THREE.Group();
      grp.visible = false;

      const cBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.45, 0.56, 10, 18), goldMat);
      cBody.position.y = 1.35;
      cBody.castShadow = true;

      const reactor = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.15, 16), goldTrimMat);
      reactor.rotation.x = Math.PI / 2;
      reactor.position.set(0, 1.45, -0.42);

      const pL = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.52), goldMat);
      pL.position.set(-0.62, 1.72, 0);
      pL.castShadow = true;
      const pR = pL.clone();
      pR.position.x = 0.62;

      const cHead = new THREE.Mesh(new THREE.SphereGeometry(0.36, 18, 14), goldMat);
      cHead.position.y = 2.22;
      cHead.castShadow = true;

      const cVisor = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.13, 0.24), goldTrimMat);
      cVisor.position.set(0, 2.24, -0.25);

      const cLegL = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.42, 8, 14), goldMat);
      cLegL.position.set(-0.22, 0.48, 0);
      const cLegR = cLegL.clone();
      cLegR.position.x = 0.22;

      const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.20, 1.15, 14), gunDarkMat);
      cannon.rotation.x = Math.PI / 2;
      cannon.position.set(0.55, 1.35, -0.62);

      grp.add(cBody, reactor, pL, pR, cHead, cVisor, cLegL, cLegR, cannon);
      grp.userData = { legL: cLegL, legR: cLegR, cannon };
      this.championMeshes.push(grp);
      this.scene.add(grp);
    }

    // Instanced Projectiles
    const bulletGeo = new THREE.CapsuleGeometry(0.42, 0.85, 6, 8);
    bulletGeo.rotateX(Math.PI / 2);
    const bulletMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.bulletInstanced = new THREE.InstancedMesh(bulletGeo, bulletMat, MAX_BULLETS);
    this.bulletInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.bulletInstanced.setColorAt(0, new THREE.Color(0xffffff));
    this.bulletInstanced.frustumCulled = false;
    this.scene.add(this.bulletInstanced);

    // Instanced 3D Shards
    const shardGeo = new THREE.BoxGeometry(0.28, 0.28, 0.28);
    const shardMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.2 });
    this.shardInstanced = new THREE.InstancedMesh(shardGeo, shardMat, MAX_SHARDS);
    this.shardInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.shardInstanced.setColorAt(0, new THREE.Color(0xffffff));
    this.shardInstanced.frustumCulled = false;
    this.scene.add(this.shardInstanced);

    // Instanced Spinning Coins
    const coinGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.11, 16);
    coinGeo.rotateX(Math.PI / 2);
    const coinMat = new THREE.MeshPhysicalMaterial({
      color: 0xfacc15,
      emissive: 0xca8a04,
      emissiveIntensity: 0.45,
      metalness: 0.72,
      roughness: 0.18,
      clearcoat: 0.8,
    });
    this.coinInstanced = new THREE.InstancedMesh(coinGeo, coinMat, MAX_COINS);
    this.coinInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.coinInstanced.frustumCulled = false;
    this.scene.add(this.coinInstanced);

    this.dummy = new THREE.Object3D();
    this.tmpColor = new THREE.Color();
  }

  // ════════════════════════════════════════════════════════════════
  // UI BINDING
  // ════════════════════════════════════════════════════════════════
  initUI() {
    this.el = {
      scrMenu: document.getElementById('scr-menu'),
      scrLevels: document.getElementById('scr-levels'),
      scrDead: document.getElementById('scr-dead'),
      scrWin: document.getElementById('scr-win'),
      scrPause: document.getElementById('scr-pause'),
      hud: document.getElementById('hud'),
      progressFill: document.getElementById('progress-fill'),
      levelTitle: document.getElementById('level-label'),
      hudSquad: document.getElementById('h-crowd'),
      hudCoins: document.getElementById('h-coins'),
      hudWeapon: document.getElementById('h-weap'),
      hudWeaponStats: document.getElementById('h-wstats'),
      champWrap: document.getElementById('champ-wrap'),
      champFill: document.getElementById('champ-fill'),
      comboBanner: document.getElementById('float-txt'),
      bossWrap: document.getElementById('boss-bar-wrap'),
      bossFill: document.getElementById('boss-bar-fill'),
      menuCoins: document.getElementById('m-coins'),
      menuLevelInfo: document.getElementById('m-level-info'),
      muteBtn: document.getElementById('btn-mute'),
      upgradeGrid: document.getElementById('upgrade-grid'),
      levelsGrid: document.getElementById('levels-grid'),
    };

    window.handleNativeBack = () => {
      const acct = document.getElementById('scr-account');
      if (acct && !acct.classList.contains('off')) {
        window.G.closeAccount();
        return true;
      }
      const lb = document.getElementById('scr-lb');
      if (lb && !lb.classList.contains('off')) {
        window.G.closeLeaderboard();
        return true;
      }
      if (!this.el.scrLevels.classList.contains('off')) {
        window.G.closeLevels();
        return true;
      }
      if (this.mode === 'play') {
        window.G.pause();
        return true;
      }
      if (this.mode === 'paused') {
        window.G.resume();
        return true;
      }
      return false;
    };

    window.onAppPause = () => {
      if (this.mode === 'play') window.G.pause();
    };

    window.G = {
      play: () => {
        sfx.click();
        this.startLevel(this.saveData.level);
      },
      playSpecific: (lv) => {
        sfx.click();
        this.saveData.level = lv;
        this.writeSave();
        this.startLevel(lv);
      },
      retry: () => {
        sfx.click();
        this.startLevel(this.saveData.level);
      },
      next: () => {
        sfx.click();
        const nextLv = Math.min(TOTAL_LEVELS, this.saveData.level + 1);
        this.saveData.level = nextLv;
        this.writeSave();
        this.startLevel(nextLv);
      },
      home: () => {
        sfx.click();
        this.goMenu();
      },
      openLevels: () => {
        sfx.click();
        this.levelDrawerPage = Math.floor((this.saveData.level - 1) / 20);
        this.renderLevelsDrawer();
        this.el.scrLevels.classList.remove('off');
      },
      levelsPrev: () => {
        sfx.click();
        this.levelDrawerPage = Math.max(0, (this.levelDrawerPage || 0) - 1);
        this.renderLevelsDrawer();
      },
      levelsNext: () => {
        sfx.click();
        const maxPage = Math.floor((TOTAL_LEVELS - 1) / 20);
        this.levelDrawerPage = Math.min(maxPage, (this.levelDrawerPage || 0) + 1);
        this.renderLevelsDrawer();
      },
      closeLevels: () => {
        sfx.click();
        this.el.scrLevels.classList.add('off');
      },
      pause: () => {
        if (this.mode !== 'play') return;
        sfx.click();
        this.mode = 'paused';
        sfx.stopMusic();
        this.el.scrPause.classList.remove('off');
      },
      resume: () => {
        if (this.mode !== 'paused') return;
        sfx.click();
        this.mode = 'play';
        this.lastTime = performance.now();
        if (this.levelData) sfx.playMusic(this.levelData.world.bgm);
        this.el.scrPause.classList.add('off');
      },
      toggleMute: () => {
        this.saveData.muted = !this.saveData.muted;
        sfx.setMuted(this.saveData.muted);
        this.writeSave();
        this.el.muteBtn.textContent = this.saveData.muted ? '🔇' : '🔊';
        if (!this.saveData.muted) sfx.click();
      },
      buyUpgrade: (key) => {
        const curLv = this.saveData.upgrades[key] || 0;
        const cfg = UPGRADES[key];
        if (curLv >= cfg.maxLevel) return;
        const cost = getUpgradeCost(key, curLv);
        if (this.saveData.coins < cost) return;
        this.saveData.coins -= cost;
        this.saveData.upgrades[key] = curLv + 1;
        this.writeSave();
        sfx.weaponUp();
        this.refreshMenuUI();
        this.setupMenuShowcase();
      },
      openAccount: () => {
        sfx.click();
        this.openAccount();
      },
      closeAccount: () => {
        sfx.click();
        this.closeAccount();
      },
      switchAuthTab: (tab) => {
        sfx.click();
        this.switchAuthTab(tab);
      },
      submitAuth: (e) => this.submitAuth(e),
      syncCloudNow: () => {
        sfx.click();
        this.syncCloudNow();
      },
      logoutAccount: () => {
        sfx.click();
        this.logoutAccount();
      },
      openLeaderboard: () => {
        sfx.click();
        this.openLeaderboard();
      },
      closeLeaderboard: () => {
        sfx.click();
        this.closeLeaderboard();
      },
    };
  }

  refreshMenuUI() {
    const world = this.getCurrentWorld();
    this.el.menuCoins.textContent = this.saveData.coins;
    this.el.menuLevelInfo.textContent = `WORLD ${Math.floor((this.saveData.level - 1) / 5) + 1} · ${world.name} — LEVEL ${this.saveData.level}`;
    this.el.muteBtn.textContent = this.saveData.muted ? '🔇' : '🔊';

    this.el.upgradeGrid.innerHTML = Object.keys(UPGRADES)
      .map((key) => {
        const cfg = UPGRADES[key];
        const lv = this.saveData.upgrades[key] || 0;
        const maxed = lv >= cfg.maxLevel;
        const cost = maxed ? 'MAX' : getUpgradeCost(key, lv);
        const canBuy = !maxed && this.saveData.coins >= cost;
        return `
          <button class="upg-card ${canBuy ? 'can' : ''} ${maxed ? 'maxed' : ''}" onclick="G.buyUpgrade('${key}')">
            <div class="u-top"><span>${cfg.icon}</span><span class="u-lv">LV ${lv}</span></div>
            <div class="u-name">${cfg.label}</div>
            <div class="u-desc">${cfg.desc(lv)}</div>
            <div class="u-cost">${maxed ? 'MAXED' : '🪙 ' + cost}</div>
          </button>
        `;
      })
      .join('');
  }

  renderLevelsDrawer() {
    const page = Math.max(0, Math.min(Math.floor((TOTAL_LEVELS - 1) / 20), this.levelDrawerPage || 0));
    const startLv = page * 20 + 1;
    const endLv = Math.min(TOTAL_LEVELS, startLv + 19);
    const tier = page + 1;
    const maxPage = Math.floor((TOTAL_LEVELS - 1) / 20);

    let html = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;gap:8px;">
        <button class="icon-btn" style="width:auto;padding:0 12px;font-size:11px;opacity:${page === 0 ? 0.35 : 1}" onclick="G.levelsPrev()">◀ PREV 20</button>
        <div style="font-size:11px;font-weight:900;color:#fde047;letter-spacing:1.2px;">TIER ${tier} · LVL ${startLv}–${endLv} / ${TOTAL_LEVELS}</div>
        <button class="icon-btn" style="width:auto;padding:0 12px;font-size:11px;opacity:${page >= maxPage ? 0.35 : 1}" onclick="G.levelsNext()">NEXT 20 ▶</button>
      </div>
    `;

    for (let w = 0; w < WORLDS.length; w++) {
      const world = WORLDS[w];
      html += `<div class="lv-world-hdr">${w + 1}. ${world.name}</div><div class="lv-grid">`;
      for (let s = 1; s <= 5; s++) {
        const lv = startLv + w * 5 + (s - 1);
        if (lv > TOTAL_LEVELS) break;
        const stars = this.saveData.bestStars[lv] || 0;
        const isCurrent = lv === this.saveData.level;
        const isBoss = lv % 5 === 0;
        const starStr = [0, 1, 2].map((i) => (i < stars ? '★' : '☆')).join('');
        html += `
          <button class="lv-tile ${isCurrent ? 'cur' : ''} ${isBoss ? 'boss' : ''}" onclick="G.playSpecific(${lv})">
            <span class="lv-num">${isBoss ? '👑 ' : ''}${lv}</span>
            <span class="lv-stars">${starStr}</span>
          </button>
        `;
      }
      html += '</div>';
    }
    this.el.levelsGrid.innerHTML = html;
  }

  bindInput() {
    const startDrag = (clientX) => {
      if (this.mode !== 'play') return;
      sfx.ensure();
      this.dragging = true;
      this.lastPointerX = clientX;
    };
    const moveDrag = (clientX) => {
      if (!this.dragging || this.mode !== 'play') return;
      const dx = clientX - this.lastPointerX;
      this.lastPointerX = clientX;
      const sensitivity = BRIDGE_WIDTH / Math.min(window.innerWidth * 0.72, 420);
      this.targetX = Math.max(
        -BRIDGE_HALF,
        Math.min(BRIDGE_HALF, this.targetX + dx * sensitivity)
      );
    };
    const endDrag = () => {
      this.dragging = false;
    };

    this.canvas.addEventListener('touchstart', (e) => {
      if (e.touches[0]) startDrag(e.touches[0].clientX);
    }, { passive: true });
    this.canvas.addEventListener('touchmove', (e) => {
      if (e.touches[0]) moveDrag(e.touches[0].clientX);
    }, { passive: true });
    this.canvas.addEventListener('touchend', endDrag, { passive: true });

    this.canvas.addEventListener('mousedown', (e) => startDrag(e.clientX));
    window.addEventListener('mousemove', (e) => moveDrag(e.clientX));
    window.addEventListener('mouseup', endDrag);

    window.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') this.keys.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') this.keys.right = true;
      if (e.key === 'Escape' && this.mode === 'play') window.G.pause();
    });
    window.addEventListener('keyup', (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') this.keys.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') this.keys.right = false;
    });
  }

  // ════════════════════════════════════════════════════════════════
  // MENU SHOWCASE & HD LEVEL BUILDER
  // ════════════════════════════════════════════════════════════════
  clearLevelVisuals() {
    while (this.levelGroup.children.length > 0) {
      this.levelGroup.remove(this.levelGroup.children[0]);
    }
    this.enemyVisuals.forEach((ev) => ev.badgeEl && ev.badgeEl.remove());
    this.gateVisuals.forEach((gv) => gv.label?.tex?.dispose());
    this.crateVisuals.forEach((cv) => cv.plaque?.tex?.dispose());
    this.bonusWallVisuals.forEach((bv) => bv.plaque?.tex?.dispose());

    this.championMeshes.forEach((cm) => (cm.visible = false));
    this.champions = [];
    this.gateVisuals = [];
    this.crateVisuals = [];
    this.barrelVisuals = [];
    this.enemyVisuals = [];
    this.pickupVisuals = [];
    this.obstacleVisuals = [];
    this.padVisuals = [];
    this.bonusWallVisuals = [];
    this.shockwaves = [];
    this.bullets = [];
    this.shards = [];
    this.coins = [];
    this.vaultObj = null;
  }

  setupMenuShowcase() {
    this.clearLevelVisuals();
    this.mode = 'menu';
    sfx.stopMusic();
    this.loadWorldBackdrop(this.getCurrentWorld());
    this.playerDist = 0;
    this.playerX = 0;
    this.targetX = 0;
    this.weaponTier = 0;
    this.syncTrooperCount(1 + (this.saveData.upgrades.startSquad || 0), false);
    this.squadBadge.style.display = 'none';
    this.el.hud.style.display = 'none';
    this.el.champWrap.style.display = 'none';
    this.el.bossWrap.style.display = 'none';
    this.el.levelTitle.textContent = 'AENROX STUDIOS';
    this.el.progressFill.style.width = '0%';
  }

  goMenu() {
    this.el.scrDead.classList.add('off');
    this.el.scrWin.classList.add('off');
    this.el.scrPause.classList.add('off');
    this.el.scrLevels.classList.add('off');
    const acct = document.getElementById('scr-account');
    if (acct) acct.classList.add('off');
    const lb = document.getElementById('scr-lb');
    if (lb) lb.classList.add('off');
    this.el.scrMenu.classList.remove('off');
    this.setupMenuShowcase();
    this.refreshMenuUI();
    this.refreshHomeCloudBar();
  }

  startLevel(levelNum) {
    this.clearLevelVisuals();
    this.el.scrMenu.classList.add('off');
    this.el.scrLevels.classList.add('off');
    this.el.scrDead.classList.add('off');
    this.el.scrWin.classList.add('off');
    this.el.scrPause.classList.add('off');

    this.levelData = generateLevel(levelNum);
    this.loadWorldBackdrop(this.levelData.world);
    sfx.playMusic(this.levelData.isBossLevel ? 'bgm_boss.wav' : this.levelData.world.bgm);

    this.mode = 'play';
    this.playerDist = 0;
    this.playerX = 0;
    this.targetX = 0;
    this.weaponTier = 0;
    this.rateBonus = (this.saveData.upgrades.fireRate || 0) * 0.08;
    this.dmgBonus = (this.saveData.upgrades.power || 0) * 0.10;
    this.champCharge = 25; // Start 25% charged so you unleash first Gold Titan fast!
    this.overdriveTimer = 0;
    this.kills = 0;
    this.runCoins = 0;
    this.finishMult = 1;
    this.slowMo = 0;
    this.shake = 0;
    this.fireAccum = 0;

    const startCount = 1 + (this.saveData.upgrades.startSquad || 0);
    this.squadCount = 0;
    this.peakSquad = startCount;
    this.syncTrooperCount(startCount, true);

    this.buildLevelGeometry();

    this.el.hud.style.display = 'flex';
    this.el.champWrap.style.display = 'flex';
    this.el.champFill.style.height = `${this.champCharge}%`;
    this.el.progressFill.style.width = '0%';
    this.el.levelTitle.textContent = `LVL ${levelNum} · ${this.levelData.world.name}`;
    this.el.bossWrap.style.display = 'none';
    this.squadBadge.style.display = 'block';
    this.updateHUD();
  }

  buildLevelGeometry() {
    const ld = this.levelData;

    // 1. HOLOGRAPHIC BEVELED GATES (including Sliding Gates!)
    const postGeo = new THREE.CylinderGeometry(0.22, 0.28, 3.7, 14);
    const capGeo = new THREE.SphereGeometry(0.28, 12, 10);
    ld.gates.forEach((g) => {
      const grp = new THREE.Group();
      grp.position.set(g.x, 0, -g.z);

      const halfW = g.width / 2 - 0.22;
      const postMat = new THREE.MeshPhysicalMaterial({
        color: g.op === '-' || g.op === '÷' ? 0xef4444 : g.kind === 'stat' ? 0xf59e0b : 0x06b6d4,
        emissive: g.op === '-' || g.op === '÷' ? 0x7f1d1d : 0x0e7490,
        emissiveIntensity: 0.45,
        metalness: 0.5,
        roughness: 0.22,
        clearcoat: 0.7,
      });
      const pL = new THREE.Mesh(postGeo, postMat);
      pL.position.set(-halfW, 1.85, 0);
      pL.castShadow = true;
      const pR = new THREE.Mesh(postGeo, postMat);
      pR.position.set(halfW, 1.85, 0);
      pR.castShadow = true;
      const cL = new THREE.Mesh(capGeo, postMat);
      cL.position.set(-halfW, 3.7, 0);
      const cR = cL.clone();
      cR.position.x = halfW;

      const label = createGateLabel();
      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(g.width - 0.44, 2.65),
        new THREE.MeshBasicMaterial({ map: label.tex, transparent: true, side: THREE.DoubleSide })
      );
      sign.position.set(0, 1.9, 0);

      grp.add(pL, pR, cL, cR, sign);
      this.levelGroup.add(grp);

      const vis = { data: g, grp, sign, postMat, label, punch: 0 };
      this.redrawGateLabel(vis);
      this.gateVisuals.push(vis);
    });

    // 2. HD ARMORED CRATES (PNG Armor Texture + Crisp Center Plaque!)
    const crateGeo = new THREE.BoxGeometry(2.35, 2.35, 2.35);
    const goldCrateTex = loadHDTexture('assets/tex/tex_crate.png', 1, 1, true);
    const purpCrateTex = loadHDTexture('assets/tex/tex_crate_purple.png', 1, 1, true);
    const plaqueGeo = new THREE.PlaneGeometry(2.05, 2.05);

    ld.crates.forEach((c) => {
      const grp = new THREE.Group();
      grp.position.set(c.x, 1.18, -c.z);

      const mat = new THREE.MeshStandardMaterial({
        map: c.reward === 'weapon' ? purpCrateTex : goldCrateTex,
        roughness: 0.34,
        metalness: 0.42,
      });
      const box = new THREE.Mesh(crateGeo, mat);
      box.castShadow = true;
      box.receiveShadow = true;

      const plaque = createBadgePlaque();
      const isWeap = c.reward === 'weapon';
      plaque.draw(Math.ceil(c.hp), isWeap ? 'GUN UP!' : '', isWeap ? '#e879f9' : '#fde047');

      const pMat = new THREE.MeshBasicMaterial({ map: plaque.tex, transparent: true });
      const frontBadge = new THREE.Mesh(plaqueGeo, pMat);
      frontBadge.position.z = 1.19;
      const topBadge = new THREE.Mesh(plaqueGeo, pMat);
      topBadge.rotation.x = -Math.PI / 2;
      topBadge.position.y = 1.19;

      grp.add(box, frontBadge, topBadge);
      this.levelGroup.add(grp);
      this.crateVisuals.push({ data: c, mesh: grp, plaque, punch: 0 });
    });

    // 3. EXPLOSIVE HAZARD BARRELS
    const barGeo = new THREE.CylinderGeometry(0.72, 0.76, 1.75, 20);
    const barBandGeo = new THREE.CylinderGeometry(0.75, 0.75, 0.36, 20);
    const barBandMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    ld.barrels.forEach((b) => {
      const grp = new THREE.Group();
      grp.position.set(b.x, 0.88, -b.z);
      const barMat = new THREE.MeshPhysicalMaterial({
        color: 0xdc2626,
        emissive: 0x7f1d1d,
        emissiveIntensity: 0.35,
        roughness: 0.25,
        metalness: 0.45,
        clearcoat: 0.75,
      });
      const cyl = new THREE.Mesh(barGeo, barMat);
      cyl.castShadow = true;
      const band = new THREE.Mesh(barBandGeo, barBandMat);
      grp.add(cyl, band);
      this.levelGroup.add(grp);
      this.barrelVisuals.push({ data: b, grp, barMat });
    });

    // 4. OVERDRIVE SPEED & RAPID-FIRE FLOOR PADS (like Image 1!)
    const padTex = createBoostPadTexture();
    const padGeo = new THREE.PlaneGeometry(2.8, 2.8);
    const padMat = new THREE.MeshBasicMaterial({ map: padTex, transparent: true });
    ld.boostPads.forEach((pad) => {
      const mesh = new THREE.Mesh(padGeo, padMat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(pad.x, 0.04, -pad.z);
      this.levelGroup.add(mesh);
      this.padVisuals.push({ data: pad, mesh });
    });

    // 5. OBSIDIAN BUMPER PILLARS (like Image 1 & 2!)
    const bumpMat = new THREE.MeshPhysicalMaterial({
      color: 0x334155,
      roughness: 0.3,
      metalness: 0.55,
      clearcoat: 0.7,
    });
    const bumpTrimMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xc2410c,
      emissiveIntensity: 0.45,
    });
    ld.obstacles.forEach((ob) => {
      const grp = new THREE.Group();
      grp.position.set(ob.x, 0, -ob.z);
      if (ob.kind === 'cylinder') {
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(ob.radius, ob.radius * 1.06, 1.5, 24), bumpMat);
        cyl.position.y = 0.75;
        cyl.castShadow = true;
        cyl.receiveShadow = true;
        const ring = new THREE.Mesh(new THREE.TorusGeometry(ob.radius * 0.92, 0.08, 8, 24), bumpTrimMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 1.51;
        grp.add(cyl, ring);
      } else {
        const blk = new THREE.Mesh(new THREE.BoxGeometry(ob.radius * 1.5, 1.4, ob.radius * 1.5), bumpMat);
        blk.position.y = 0.7;
        blk.rotation.y = Math.PI / 4;
        blk.castShadow = true;
        blk.receiveShadow = true;
        grp.add(blk);
      }
      this.levelGroup.add(grp);
      this.obstacleVisuals.push({ data: ob, grp });
    });

    // 6. WEAPON EVOLUTION PICKUPS
    const ringGeo = new THREE.TorusGeometry(0.92, 0.11, 10, 28);
    const coreGeo = new THREE.OctahedronGeometry(0.55, 0);
    ld.pickups.forEach((p) => {
      const grp = new THREE.Group();
      grp.position.set(p.x, 1.35, -p.z);
      const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
      ring.rotation.x = Math.PI / 2;
      ring.position.y = -0.9;
      const core = new THREE.Mesh(
        coreGeo,
        new THREE.MeshPhysicalMaterial({
          color: 0xfde047,
          emissive: 0xf59e0b,
          emissiveIntensity: 0.85,
          metalness: 0.75,
          roughness: 0.15,
          clearcoat: 0.9,
        })
      );
      core.castShadow = true;
      grp.add(ring, core);
      this.levelGroup.add(grp);
      this.pickupVisuals.push({ data: p, grp, core, ring });
    });

    // 7. HORNED CRIMSON ENEMY FIENDS, HULK TITANS, FORTRESS BASES & COLOSSUS BOSSES
    ld.enemies.forEach((e) => {
      this.spawnEnemyGroupMesh(e);
    });

    // 8. BONUS MULTIPLIER VAULT WALLS
    ld.bonusWalls.forEach((bw) => {
      const grp = new THREE.Group();
      grp.position.set(0, 1.55, -bw.z);

      const wallMat = new THREE.MeshStandardMaterial({
        map: goldCrateTex,
        color: bw.color,
        roughness: 0.28,
        metalness: 0.45,
      });
      const wallMesh = new THREE.Mesh(new THREE.BoxGeometry(bw.width, 3.1, 0.95), wallMat);
      wallMesh.castShadow = true;

      const plaque = createBadgePlaque();
      plaque.draw(bw.hp, `BONUS ${bw.multLabel}`, bw.color);
      const badge = new THREE.Mesh(
        new THREE.PlaneGeometry(3.2, 2.7),
        new THREE.MeshBasicMaterial({ map: plaque.tex, transparent: true })
      );
      badge.position.z = 0.49;

      grp.add(wallMesh, badge);
      this.levelGroup.add(grp);
      this.bonusWallVisuals.push({ data: bw, mesh: grp, plaque, punch: 0 });
    });

    // 9. FINISH ARCH & SPINNING PRISM CRYSTAL
    const fz = -ld.finishZ;
    const archMat = new THREE.MeshPhysicalMaterial({
      color: 0xfacc15,
      emissive: 0xb45309,
      emissiveIntensity: 0.45,
      metalness: 0.75,
      roughness: 0.2,
      clearcoat: 0.8,
    });
    const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.95, 5.4, 0.95), archMat);
    pillarL.position.set(-BRIDGE_WIDTH / 2 + 0.55, 2.7, fz);
    const pillarR = pillarL.clone();
    pillarR.position.x = BRIDGE_WIDTH / 2 - 0.55;
    const header = new THREE.Mesh(new THREE.BoxGeometry(BRIDGE_WIDTH, 1.25, 1.05), archMat);
    header.position.set(0, 5.4, fz);

    const finishStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(BRIDGE_WIDTH, 1.9),
      new THREE.MeshBasicMaterial({ color: 0xfde047 })
    );
    finishStrip.rotation.x = -Math.PI / 2;
    finishStrip.position.set(0, 0.03, fz);

    const prism = new THREE.Mesh(
      new THREE.OctahedronGeometry(1.75, 0),
      new THREE.MeshPhysicalMaterial({
        color: 0x00f0ff,
        emissive: 0x0284c7,
        emissiveIntensity: 0.75,
        metalness: 0.85,
        roughness: 0.12,
        clearcoat: 1.0,
      })
    );
    prism.position.set(0, 2.9, fz - 4);
    this.prism = prism;
    this.vaultObj = prism;
    this.levelGroup.add(pillarL, pillarR, header, finishStrip, prism);
    if (this.hd) this.hd.onLevelBuilt();
  }

  // Reusable glossy Clay-3D Enemy Builder (Horned Fiends, Brutes, Fortresses, Bosses)
  spawnEnemyGroupMesh(e) {
    const grp = new THREE.Group();
    grp.position.set(e.x, 0, -e.z);

    const isBoss = e.type === 'boss';
    const isBrute = e.type === 'brute';
    const isFort = e.type === 'fortress';

    const unitColor = isBoss ? 0x991b1b : isBrute ? 0x16a34a : isFort ? 0x7f1d1d : 0xdc2626;
    const unitMat = new THREE.MeshPhysicalMaterial({
      color: unitColor,
      roughness: 0.24,
      metalness: 0.22,
      clearcoat: 0.85,
      clearcoatRoughness: 0.15,
    });
    const eyeMat = new THREE.MeshBasicMaterial({ color: isBoss || isFort ? 0xfacc15 : 0xfef08a });
    const hornMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.3 });

    const units = [];

    if (isFort) {
      // Towering Armored Red Bastion Fortress with Roof Cannon & Flag!
      const fortTex = loadHDTexture('assets/tex/tex_fortress.png', 2, 2, true);
      const fortMat = new THREE.MeshPhysicalMaterial({
        color: 0xdc2626,
        map: fortTex,
        bumpMap: fortTex,
        bumpScale: 0.08,
        roughness: 0.32,
        metalness: 0.35,
        clearcoat: 0.5,
      });
      const base = new THREE.Mesh(new THREE.BoxGeometry(3.6, 3.2, 3.2), fortMat);
      base.position.y = 1.6;
      base.castShadow = true;
      base.receiveShadow = true;

      const darkTrim = new THREE.MeshPhysicalMaterial({ color: 0x1e293b, metalness: 0.55, roughness: 0.3 });
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.6, 0.35), darkTrim);
      door.position.set(0, 0.8, 1.55);

      const portalGlow = new THREE.Mesh(
        new THREE.PlaneGeometry(1.05, 1.25),
        new THREE.MeshBasicMaterial({ color: 0xf97316 })
      );
      portalGlow.position.set(0, 0.78, 1.74);

      const roofRim = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.45, 3.5), darkTrim);
      roofRim.position.y = 3.25;

      const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.8, 0.9, 14), darkTrim);
      turret.position.y = 3.8;
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 1.6, 12), eyeMat);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 3.85, 0.9);

      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.0, 8), darkTrim);
      pole.position.set(-1.3, 4.3, 0);
      const flag = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.65, 0.08), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
      flag.position.set(-0.75, 4.95, 0);

      grp.add(base, door, portalGlow, roofRim, turret, barrel, pole, flag);
      units.push(turret);
    } else {
      const eBodyGeo = new THREE.CapsuleGeometry(0.25, 0.34, 8, 14);
      const eHeadGeo = new THREE.SphereGeometry(0.24, 16, 12);
      const hornGeo = new THREE.ConeGeometry(0.08, 0.24, 8);
      const eEyeGeo = new THREE.SphereGeometry(0.055, 8, 6);

      const visCount = isBoss ? 1 : Math.min(e.count, 34);
      const scale = isBoss ? 4.1 : isBrute ? 1.85 : 1.02;

      for (let i = 0; i < visCount; i++) {
        const u = new THREE.Group();
        const b = new THREE.Mesh(eBodyGeo, unitMat);
        b.position.y = 0.74;
        b.castShadow = true;

        const h = new THREE.Mesh(eHeadGeo, unitMat);
        h.position.y = 1.28;
        h.castShadow = true;

        // Cute Devil Horns
        const hL = new THREE.Mesh(hornGeo, hornMat);
        hL.position.set(-0.16, 1.48, 0);
        hL.rotation.z = 0.45;
        const hR = new THREE.Mesh(hornGeo, hornMat);
        hR.position.set(0.16, 1.48, 0);
        hR.rotation.z = -0.45;

        const eyeL = new THREE.Mesh(eEyeGeo, eyeMat);
        eyeL.position.set(-0.09, 1.29, 0.21);
        const eyeR = eyeL.clone();
        eyeR.position.x = 0.09;

        u.add(b, h, hL, hR, eyeL, eyeR);

        if (isBoss) {
          const padGeo = new THREE.BoxGeometry(0.36, 0.36, 0.58);
          const goldMat = new THREE.MeshPhysicalMaterial({ color: 0xfacc15, metalness: 0.7, roughness: 0.2, clearcoat: 0.8 });
          const padL = new THREE.Mesh(padGeo, goldMat);
          padL.position.set(-0.44, 0.96, 0.08);
          const padR = padL.clone();
          padR.position.x = 0.44;
          u.add(padL, padR);
        }

        const r = visCount === 1 ? 0 : 0.44 * Math.sqrt(i + 0.5);
        const a = i * 2.39996;
        u.position.set(Math.cos(a) * r * (isBrute ? 1.3 : 1), 0, Math.sin(a) * r);
        u.scale.setScalar(scale);
        grp.add(u);
        units.push(u);
      }
    }

    this.levelGroup.add(grp);

    const badgeEl = document.createElement('div');
    badgeEl.className = isBoss || isFort ? 'w-badge boss' : 'w-badge enemy';
    badgeEl.textContent = isBoss
      ? `BOSS ${e.hpPerUnit}`
      : isFort
      ? `🏰 ${e.hpPerUnit}`
      : e.count;
    this.labelsLayer.appendChild(badgeEl);

    const vis = {
      data: e,
      grp,
      units,
      unitMat,
      origColor: unitColor,
      badgeEl,
      active: true,
      curDist: e.z,
    };
    this.enemyVisuals.push(vis);
    return vis;
  }

  redrawGateLabel(vis) {
    const g = vis.data;
    let main = '';
    let style = 'good';
    let sub = '';

    if (g.op === 'rate') {
      main = `+${g.val}%`;
      sub = '⚡ FIRE RATE';
      style = 'stat';
    } else if (g.op === 'dmg') {
      main = `+${g.val}%`;
      sub = '💥 DAMAGE';
      style = 'stat';
    } else if (g.op === '×') {
      main = `×${g.val}`;
      style = 'mult';
    } else if (g.op === '÷') {
      main = `÷${g.val}`;
      style = 'bad';
    } else if (g.op === '-') {
      main = `-${g.val}`;
      style = 'bad';
    } else {
      main = `+${g.val}`;
      style = 'good';
    }

    const colHex = style === 'bad' ? 0xef4444 : style === 'stat' ? 0xf59e0b : style === 'mult' ? 0x0ea5e9 : 0x06b6d4;
    vis.postMat.color.setHex(colHex);
    const pct = g.shootable ? g.hits / g.hitsPerStep : 0;
    vis.label.draw(main, sub, style, pct, g.shootable);
  }

  // ════════════════════════════════════════════════════════════════
  // SQUAD FORMATION & GOLD CHAMPION DEPLOYMENT
  // ════════════════════════════════════════════════════════════════
  syncTrooperCount(targetCount, animateNew = true) {
    const lvNum = this.levelData?.levelNum || this.saveData.level || 1;
    const cap = getRunSquadCap(lvNum, this.saveData.upgrades?.startSquad || 0);
    const rawTarget = Math.max(0, Math.round(targetCount));
    let clamped = rawTarget;
    if (rawTarget > cap) {
      const excess = rawTarget - cap;
      clamped = cap;
      if (this.mode === 'play' && excess > 0) {
        this.runCoins += Math.min(500, excess * 2);
        this.dmgBonus += Math.min(0.25, excess * 0.002);
        if (animateNew) this.showBanner(`MAX CAP ${cap}! +DMG & COINS`, '#fde047');
      }
    }
    const prev = this.squadCount;
    this.squadCount = clamped;
    this.peakSquad = Math.max(this.peakSquad, clamped);

    const targetVis = Math.min(clamped, MAX_VISIBLE_TROOPERS);
    const curVis = this.trooperData.length;

    if (targetVis > curVis) {
      for (let i = curVis; i < targetVis; i++) {
        const angle = i * 2.3999632;
        const radius = i === 0 ? 0 : 0.44 * Math.sqrt(i);
        this.trooperData.push({
          angle,
          radius,
          phase: Math.random() * Math.PI * 2,
          pop: animateNew ? 1.0 : 0.0,
          recoil: 0,
          deflectX: 0,
        });
        this.trooperMeshes[i].visible = true;
      }
    } else if (targetVis < curVis) {
      for (let i = targetVis; i < curVis; i++) {
        this.trooperMeshes[i].visible = false;
      }
      this.trooperData.length = targetVis;
    }

    if (clamped < prev && animateNew) {
      this.shake = Math.max(this.shake, 0.25);
    }
  }

  addChampionCharge(amount) {
    if (this.champions.length >= MAX_CHAMPIONS) return;
    this.champCharge += amount;
    if (this.champCharge >= 100) {
      this.champCharge = 0;
      this.deployGoldChampion();
    }
    this.el.champFill.style.height = `${Math.min(100, this.champCharge)}%`;
  }

  deployGoldChampion() {
    const slot = this.champions.length;
    if (slot >= MAX_CHAMPIONS) return;
    const ox = (slot - 0.5) * 1.65;
    const mesh = this.championMeshes[slot];
    mesh.visible = true;
    this.champions.push({
      mesh,
      ox: Math.max(-2.6, Math.min(2.6, ox)),
      oz: -1.4,
      hp: 85 + this.levelData.levelNum * 12,
      phase: Math.random() * Math.PI * 2,
      fireTimer: 0,
    });
    sfx.champion();
    this.shake = Math.max(this.shake, 0.36);
    this.triggerShockwave(this.playerX, this.playerDist + 1.2, 0xfacc15, 6.5);
    if (this.hd) this.hd.onChampionDeploy(this.playerX, this.playerDist + 1.2);
    this.spawnShards(this.playerX, 1.5, -this.playerDist - 1.2, 0xfacc15, 22, 1.25);
    this.showBanner('⚡ GOLD CHAMPION DEPLOYED!', '#facc15');
  }

  updateTrooperVisuals(dt) {
    const weap = WEAPONS[this.weaponTier];
    const gunHex = this.squadCount >= 750
      ? 0xf43f5e
      : this.squadCount >= 350
      ? 0xd946ef
      : this.squadCount >= 100
      ? 0xfacc15
      : weap.barrelColor;
    this.trooperGunMat.color.setHex(gunHex);
    this.trooperGunMat.emissive.setHex(gunHex);

    const n = this.trooperData.length;
    const maxR = Math.max(1, 0.44 * Math.sqrt(Math.max(1, n)));
    const xFit = maxR > 3.9 ? 3.9 / maxR : 1.0;

    for (let i = 0; i < n; i++) {
      const td = this.trooperData[i];
      const mesh = this.trooperMeshes[i];

      td.phase += dt * 13.5;
      if (td.pop > 0) td.pop = Math.max(0, td.pop - dt * 3.8);
      if (td.recoil > 0) td.recoil = Math.max(0, td.recoil - dt * 8.0);

      const ox = Math.cos(td.angle) * td.radius * xFit;
      const oz = Math.sin(td.angle) * td.radius * 0.92;
      let wx = this.playerX + ox;
      const wz = -this.playerDist + oz;

      // Liquid mob obstacle channeling around Obsidian Bumpers!
      for (const ob of this.obstacleVisuals) {
        const dz = (-wz) - ob.data.z;
        const dx = wx - ob.data.x;
        const r = ob.data.radius + 0.35;
        if (Math.abs(dz) < r && Math.abs(dx) < r) {
          const push = (r - Math.abs(dx)) * (dx >= 0 ? 1 : -1);
          wx += push * 0.85;
        }
      }
      wx = Math.max(-BRIDGE_HALF + 0.35, Math.min(BRIDGE_HALF - 0.35, wx));

      const stride = Math.sin(td.phase);
      const bob = Math.abs(stride) * 0.11;
      const popScale = td.pop > 0 ? 1 + Math.sin(td.pop * Math.PI) * 0.45 : 1;

      mesh.position.set(wx, bob, wz);
      mesh.scale.setScalar(popScale);

      const { legL, legR, gunGrp } = mesh.userData;
      legL.rotation.x = stride * 0.65;
      legR.rotation.x = -stride * 0.65;
      gunGrp.position.z = -0.26 + td.recoil * 0.14;
    }

    // Update Gold Titan Champions marching right ahead of swarm
    for (let c = 0; c < this.champions.length; c++) {
      const ch = this.champions[c];
      ch.phase += dt * 9.0;
      const stride = Math.sin(ch.phase);
      const wx = Math.max(-BRIDGE_HALF + 0.7, Math.min(BRIDGE_HALF - 0.7, this.playerX + ch.ox));
      ch.mesh.position.set(wx, Math.abs(stride) * 0.14, -this.playerDist + ch.oz);
      ch.mesh.userData.legL.rotation.x = stride * 0.55;
      ch.mesh.userData.legR.rotation.x = -stride * 0.55;
    }
  }

  // ════════════════════════════════════════════════════════════════
  // PROJECTILES, SHARDS, EXPLOSIONS & ENEMY FORTRESSES
  // ════════════════════════════════════════════════════════════════
  spawnBullet(x, dist, dxVel, color, scaleVec, speed, damage, splash) {
    if (this.bullets.length >= MAX_BULLETS) return;
    this.bullets.push({
      x,
      dist,
      vx: dxVel,
      speed,
      damage,
      splash,
      color,
      scaleVec,
      life: 1.05,
    });
  }

  spawnShards(x, y, z, color, count = 10, scale = 1) {
    for (let i = 0; i < count; i++) {
      if (this.shards.length >= MAX_SHARDS) this.shards.shift();
      this.shards.push({
        x: x + (Math.random() - 0.5) * 0.85,
        y: y + Math.random() * 0.6,
        z: z + (Math.random() - 0.5) * 0.85,
        vx: (Math.random() - 0.5) * 9.5,
        vy: 3.2 + Math.random() * 7.2,
        vz: (Math.random() - 0.5) * 9.5,
        rx: Math.random() * 6,
        ry: Math.random() * 6,
        color,
        scale: scale * (0.65 + Math.random() * 0.85),
        life: 0.7 + Math.random() * 0.35,
      });
    }
  }

  spawnCoins(x, dist, count = 5) {
    for (let i = 0; i < count; i++) {
      if (this.coins.length >= MAX_COINS) this.coins.shift();
      this.coins.push({
        x: x + (Math.random() - 0.5) * 2.2,
        y: 0.9 + Math.random() * 1.4,
        dist: dist + (Math.random() - 0.5) * 1.8,
        vy: 3.5 + Math.random() * 3.5,
        rot: Math.random() * Math.PI * 2,
        magnet: false,
        life: 3.5,
      });
    }
  }

  triggerShockwave(x, dist, color = 0xff7b00, maxRadius = 6) {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.4, 0.85, 24),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
      })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.14, -dist);
    this.levelGroup.add(mesh);
    this.shockwaves.push({ mesh, age: 0, dur: 0.32, maxRadius });
  }

  explodeBarrel(bv) {
    if (bv.data.exploded) return;
    bv.data.exploded = true;
    bv.grp.visible = false;
    const bx = bv.data.x;
    const bz = bv.data.z;
    sfx.boom(true);
    this.shake = Math.max(this.shake, 0.58);
    this.triggerShockwave(bx, bz, 0xff5722, 8.0);
    if (this.hd) this.hd.onExplosion(bx, bz);
    this.spawnShards(bx, 1.0, -bz, 0xff5722, 24, 1.35);
    this.spawnShards(bx, 1.0, -bz, 0xfacc15, 16, 1.05);
    this.showBanner('💥 BOOM!', '#ff7b00');

    const aoeDmg = 90 * (1 + this.dmgBonus) + this.squadCount * 2;
    this.enemyVisuals.forEach((ev) => {
      if (!ev.active) return;
      const distSq = (ev.data.x - bx) ** 2 + (ev.curDist - bz) ** 2;
      if (distSq <= 45) this.damageEnemyGroup(ev, aoeDmg);
    });
    this.crateVisuals.forEach((cv) => {
      if (cv.data.broken) return;
      const distSq = (cv.data.x - bx) ** 2 + (cv.data.z - bz) ** 2;
      if (distSq <= 38) this.damageCrate(cv, aoeDmg);
    });
  }

  damageCrate(cv, dmg) {
    const c = cv.data;
    if (c.broken) return;
    const prevInt = Math.ceil(c.hp);
    c.hp -= dmg;
    cv.punch = 1.0;
    if (c.hp <= 0) {
      c.broken = true;
      cv.mesh.visible = false;
      sfx.crateBreak();
      this.addChampionCharge(18);
      this.spawnShards(c.x, 1.2, -c.z, c.reward === 'weapon' ? 0xa855f7 : 0xf59e0b, 18, 1.25);
      this.spawnCoins(c.x, c.z, 6);
      this.runCoins += c.coins;

      if (c.reward === 'weapon') {
        this.evolveWeapon();
      } else {
        this.showBanner(`+${c.coins} 🪙`, '#fde047');
      }
    } else {
      sfx.crateHit();
      if (Math.ceil(c.hp) !== prevInt) {
        const isWeap = c.reward === 'weapon';
        cv.plaque.draw(Math.ceil(c.hp), isWeap ? 'GUN UP!' : '', isWeap ? '#e879f9' : '#fde047');
      }
    }
  }

  damageEnemyGroup(ev, dmg) {
    if (!ev.active) return;
    const e = ev.data;
    let remaining = dmg;

    while (remaining > 0 && e.count > 0) {
      if (remaining >= e.currentLeadHp) {
        remaining -= e.currentLeadHp;
        e.count--;
        this.kills++;
        this.addChampionCharge(e.type === 'fortress' ? 35 : e.type === 'boss' ? 40 : 6);
        if (e.count > 0) {
          e.currentLeadHp = e.hpPerUnit;
          const popped = ev.units[e.count];
          if (popped) {
            popped.visible = false;
            this.spawnShards(
              ev.grp.position.x + popped.position.x,
              0.9,
              ev.grp.position.z + popped.position.z,
              ev.origColor,
              5,
              0.85
            );
          }
          this.spawnCoins(e.x, ev.curDist, 1);
          this.runCoins += e.type === 'brute' ? 8 : 3;
        }
      } else {
        e.currentLeadHp -= remaining;
        remaining = 0;
      }
    }

    e.hitFlash = 0.07;

    if (e.count <= 0) {
      ev.active = false;
      ev.grp.visible = false;
      if (ev.badgeEl) ev.badgeEl.style.display = 'none';
      if (e.type === 'boss') {
        sfx.boom(true);
        this.slowMo = 0.65;
        this.shake = 0.85;
        this.triggerShockwave(e.x, ev.curDist, 0xfacc15, 11);
        this.spawnShards(e.x, 2.2, -ev.curDist, 0xef4444, 38, 1.5);
        this.spawnShards(e.x, 2.2, -ev.curDist, 0xfacc15, 24, 1.3);
        this.spawnCoins(e.x, ev.curDist, 24);
        this.runCoins += 160;
        this.el.bossWrap.style.display = 'none';
        this.showBanner('👑 BOSS SLAIN! +160 🪙', '#fde047');
      } else if (e.type === 'fortress') {
        sfx.boom(true);
        this.shake = Math.max(this.shake, 0.55);
        this.triggerShockwave(e.x, ev.curDist, 0xf97316, 8.5);
        this.spawnShards(e.x, 2.0, -ev.curDist, 0xef4444, 32, 1.4);
        this.spawnShards(e.x, 2.0, -ev.curDist, 0xfacc15, 18, 1.15);
        this.spawnCoins(e.x, ev.curDist, 14);
        this.runCoins += 80;
        this.showBanner('🏰 FORTRESS RAZED! +80 🪙', '#fb923c');
      } else {
        sfx.boom(false);
        this.spawnShards(e.x, 0.9, -ev.curDist, ev.origColor, 10, 0.9);
      }
    } else if (ev.badgeEl) {
      ev.badgeEl.textContent = e.type === 'boss'
        ? `BOSS ${Math.ceil(e.currentLeadHp)}`
        : e.type === 'fortress'
        ? `🏰 ${Math.ceil(e.currentLeadHp)}`
        : e.count;
      if (e.type === 'boss') {
        this.el.bossWrap.style.display = 'block';
        this.el.bossFill.style.width = Math.max(0, (e.currentLeadHp / e.hpPerUnit) * 100) + '%';
      }
    }
  }

  evolveWeapon() {
    if (this.weaponTier < WEAPONS.length - 1) {
      this.weaponTier++;
      const w = WEAPONS[this.weaponTier];
      sfx.weaponUp();
      this.shake = Math.max(this.shake, 0.3);
      this.triggerShockwave(this.playerX, this.playerDist, w.bulletColor, 5.5);
      this.showBanner(`${w.icon} ${w.name}!`, '#facc15');
      this.updateHUD();
    } else {
      this.dmgBonus += 0.25;
      sfx.weaponUp();
      this.showBanner('🔥 OVERCHARGE +25% DMG!', '#facc15');
    }
  }

  // ════════════════════════════════════════════════════════════════
  // MAIN SIMULATION LOOP
  // ════════════════════════════════════════════════════════════════
  update(rawDt) {
    this.time += rawDt;

    if (this.mode === 'menu') {
      this.playerDist += 9.5 * rawDt;
      this.playerX = Math.sin(this.time * 0.9) * 2.6;
      this.updateTrooperVisuals(rawDt);
      this.updateEnvironmentScrolling(rawDt);
      if (this.hd) this.hd.update(rawDt);
      this.updateCamera(rawDt);
      if (this.hd) this.hd.updateCamera(rawDt);
      return;
    }

    if (this.mode !== 'play') {
      this.updateParticlesAndCoins(rawDt);
      return;
    }

    let dt = rawDt;
    if (this.slowMo > 0) {
      this.slowMo -= rawDt;
      dt *= 0.35;
    }

    if (this.overdriveTimer > 0) {
      this.overdriveTimer = Math.max(0, this.overdriveTimer - dt);
    }

    const keyMove = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
    if (keyMove !== 0) {
      this.targetX = Math.max(
        -BRIDGE_HALF,
        Math.min(BRIDGE_HALF, this.targetX + keyMove * 11.5 * dt)
      );
    }
    this.playerX += (this.targetX - this.playerX) * Math.min(1, dt * 16);

    const boostMult = this.overdriveTimer > 0 ? 1.35 : 1.0;
    const forwardSpeed = (14.4 + Math.min(this.levelData.levelNum, 20) * 0.22) * boostMult;
    this.playerDist += forwardSpeed * dt;

    if (this.bannerTimer > 0) {
      this.bannerTimer -= rawDt;
      if (this.bannerTimer <= 0) {
        this.el.comboBanner.className = 'gone';
      }
    }

    // Oscillate Sliding Multiplier Gates smoothly!
    for (const gv of this.gateVisuals) {
      const g = gv.data;
      if (g.passed || !g.oscillate) continue;
      g.x = g.baseX + Math.sin(this.time * g.oscillate.speed + g.oscillate.phase) * g.oscillate.amp;
      gv.grp.position.x = g.x;
    }

    // ── AUTO-FIRE FROM SWARM & GOLD CHAMPIONS ──
    const weap = WEAPONS[this.weaponTier];
    const fireBoost = this.overdriveTimer > 0 ? 1.85 : 1.0;
    const squadScale = 1 + Math.min(20, this.squadCount - 1) * 0.44;
    const effectiveVolleyRate =
      weap.fireRate * (1 + this.rateBonus) * fireBoost * (1 + Math.log2(1 + this.squadCount) * 0.9);
    this.fireAccum += effectiveVolleyRate * dt;

    while (this.fireAccum >= 1) {
      this.fireAccum -= 1;
      const shooterIdx = Math.floor(Math.random() * Math.max(1, this.trooperData.length));
      const td = this.trooperData[shooterIdx];
      const mesh = this.trooperMeshes[shooterIdx];
      const sx = mesh && mesh.visible ? mesh.position.x : this.playerX;
      const szDist = mesh && mesh.visible ? -mesh.position.z + 0.6 : this.playerDist + 0.6;
      if (td) td.recoil = 1.0;

      const perShotDamage =
        weap.damage *
        (1 + this.dmgBonus) *
        (squadScale / Math.max(1, 1 + Math.log2(1 + this.squadCount) * 0.65));

      for (let s = 0; s < weap.spread; s++) {
        const offsetAngle = weap.spread === 1 ? 0 : (s - (weap.spread - 1) / 2) * 3.8;
        this.spawnBullet(
          sx,
          szDist,
          offsetAngle,
          weap.bulletColor,
          weap.bulletScale,
          weap.speed,
          perShotDamage,
          weap.splash
        );
      }
      sfx.shoot(this.weaponTier);
    }

    // Heavy Cannon Volleys from Active Gold Titan Champions!
    for (const ch of this.champions) {
      ch.fireTimer += dt;
      if (ch.fireTimer >= 0.28) {
        ch.fireTimer = 0;
        const cx = ch.mesh.position.x;
        const cd = -ch.mesh.position.z + 1.1;
        this.spawnBullet(cx - 0.35, cd, -0.5, 0xfacc15, [0.36, 0.36, 1.35], 76, 14 * (1 + this.dmgBonus), 1.5);
        this.spawnBullet(cx + 0.35, cd, 0.5, 0xfacc15, [0.36, 0.36, 1.35], 76, 14 * (1 + this.dmgBonus), 1.5);
      }
    }

    // ── UPDATE BULLETS & COLLISIONS ──
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.dist += b.speed * dt;
      b.x += b.vx * dt;
      b.life -= dt;
      if (b.life <= 0 || b.dist > this.levelData.length + 15) {
        this.bullets.splice(i, 1);
        continue;
      }

      let hit = false;

      // Barrels
      for (const bv of this.barrelVisuals) {
        if (bv.data.exploded) continue;
        if (Math.abs(b.dist - bv.data.z) < 1.15 && Math.abs(b.x - bv.data.x) < 1.1) {
          bv.data.hp -= b.damage;
          hit = true;
          if (bv.data.hp <= 0) this.explodeBarrel(bv);
          break;
        }
      }
      if (hit) {
        this.bullets.splice(i, 1);
        continue;
      }

      // Enemies, Bosses & Fortresses
      for (const ev of this.enemyVisuals) {
        if (!ev.active) continue;
        const hitRad = ev.data.type === 'boss' ? 2.7 : ev.data.type === 'fortress' ? 2.1 : 1.75;
        if (Math.abs(b.dist - ev.curDist) < hitRad && Math.abs(b.x - ev.data.x) < hitRad + 0.5) {
          this.damageEnemyGroup(ev, b.damage);
          this.spawnShards(b.x, 1.0, -b.dist, b.color, 2, 0.45);
          if (b.splash > 0) this.triggerShockwave(b.x, b.dist, b.color, b.splash);
          hit = true;
          break;
        }
      }
      if (hit) {
        this.bullets.splice(i, 1);
        continue;
      }

      // Crates
      for (const cv of this.crateVisuals) {
        if (cv.data.broken) continue;
        if (Math.abs(b.dist - cv.data.z) < 1.38 && Math.abs(b.x - cv.data.x) < 1.38) {
          this.damageCrate(cv, b.damage);
          this.spawnShards(b.x, 1.0, -b.dist, b.color, 2, 0.45);
          hit = true;
          break;
        }
      }
      if (hit) {
        this.bullets.splice(i, 1);
        continue;
      }

      // Bonus Walls
      for (const bwv of this.bonusWallVisuals) {
        if (bwv.data.broken) continue;
        if (Math.abs(b.dist - bwv.data.z) < 0.85 && Math.abs(b.x - bwv.data.x) < bwv.data.width / 2) {
          const prevHp = Math.ceil(bwv.data.hp);
          bwv.data.hp -= b.damage;
          bwv.punch = 1.0;
          if (bwv.data.hp <= 0) {
            bwv.data.broken = true;
            bwv.mesh.visible = false;
            const multNum = parseInt(bwv.data.multLabel.replace('×', ''), 10) || 2;
            this.finishMult = Math.max(this.finishMult, multNum);
            sfx.crateBreak();
            this.shake = Math.max(this.shake, 0.35);
            this.spawnShards(b.x, 1.5, -bwv.data.z, 0xfacc15, 22, 1.25);
            this.showBanner(`🏆 BONUS ${bwv.data.multLabel}!`, '#facc15');
          } else {
            sfx.crateHit();
            if (Math.ceil(bwv.data.hp) !== prevHp) {
              bwv.plaque.draw(Math.ceil(bwv.data.hp), `BONUS ${bwv.data.multLabel}`, bwv.data.color);
            }
          }
          hit = true;
          break;
        }
      }
      if (hit) {
        this.bullets.splice(i, 1);
        continue;
      }

      // Shootable Gates
      for (const gv of this.gateVisuals) {
        const g = gv.data;
        if (g.passed || !g.shootable) continue;
        if (Math.abs(b.dist - g.z) < 0.85 && Math.abs(b.x - g.x) < g.width / 2 - 0.1) {
          g.hits++;
          gv.punch = 1.0;
          this.addChampionCharge(2.8);
          this.spawnShards(b.x, 1.4, -g.z, 0x67e8f9, 2, 0.4);

          if (g.hits >= g.hitsPerStep) {
            g.hits = 0;
            if (g.op === '-') {
              g.val -= 1;
              if (g.val <= 0) {
                g.op = '+';
                g.val = 1;
                sfx.gateGood(false);
              }
            } else if (g.op === '+') {
              g.val += 1;
            } else if (g.op === 'rate' || g.op === 'dmg') {
              g.val += 2;
            }
            sfx.gateCharge(g.op !== '-');
            this.redrawGateLabel(gv);
          } else {
            this.redrawGateLabel(gv);
          }
          hit = true;
          break;
        }
      }
      if (hit) {
        this.bullets.splice(i, 1);
      }
    }

    // ── OVERDRIVE BOOST PADS ──
    for (const pv of this.padVisuals) {
      if (pv.data.used) continue;
      if (Math.abs(this.playerDist - pv.data.z) < 1.7 && Math.abs(this.playerX - pv.data.x) < 1.9) {
        pv.data.used = true;
        pv.mesh.visible = false;
        this.overdriveTimer = 2.4;
        this.addChampionCharge(25);
        sfx.weaponUp();
        this.triggerShockwave(pv.data.x, pv.data.z, 0xf97316, 5.5);
        if (this.hd) this.hd.onBoost(pv.data.x, pv.data.z);
        this.showBanner('⚡ TURBO OVERDRIVE!', '#fb923c');
      }
    }

    // ── GATE PASSES (Precise Single-Closest-Gate Selection) ──
    let hitGv = null;
    let bestDx = Infinity;
    for (const gv of this.gateVisuals) {
      const g = gv.data;
      if (g.passed) continue;
      if (Math.abs(this.playerDist - g.z) < 0.95) {
        const dx = Math.abs(this.playerX - g.x);
        if (dx <= g.width / 2 - 0.10 && dx < bestDx) {
          bestDx = dx;
          hitGv = gv;
        }
      }
    }

    if (hitGv) {
      const gv = hitGv;
      const g = gv.data;
      if (!g.passed) {
        g.passed = true;
        gv.grp.visible = false;

        this.gateVisuals.forEach((other) => {
          if (other !== gv && Math.abs(other.data.z - g.z) < 1.5) {
            other.data.passed = true;
            other.grp.visible = false;
          }
        });

        if (g.op === '+') {
          this.syncTrooperCount(this.squadCount + g.val, true);
          this.addChampionCharge(16);
          sfx.gateGood(false);
          this.spawnShards(this.playerX, 1.0, -this.playerDist, 0x00e5ff, 14, 1.0);
          this.showBanner(`+${g.val}`, '#00e5ff');
        } else if (g.op === '×') {
          const nextCount = this.squadCount * g.val;
          this.syncTrooperCount(nextCount, true);
          this.addChampionCharge(28);
          sfx.gateGood(true);
          this.shake = Math.max(this.shake, 0.34);
          if (g.val >= 3) this.slowMo = 0.28;
          this.spawnShards(this.playerX, 1.0, -this.playerDist, 0x4ade80, 22, 1.15);
          this.showBanner(`×${g.val}!`, '#4ade80');
        } else if (g.op === '-') {
          this.syncTrooperCount(Math.max(0, this.squadCount - g.val), true);
          sfx.gateBad();
          this.spawnShards(this.playerX, 1.0, -this.playerDist, 0xef4444, 14, 1.0);
          this.showBanner(`-${g.val}`, '#ff4d6d');
        } else if (g.op === '÷') {
          this.syncTrooperCount(Math.max(1, Math.floor(this.squadCount / g.val)), true);
          sfx.gateBad();
          this.spawnShards(this.playerX, 1.0, -this.playerDist, 0xef4444, 14, 1.0);
          this.showBanner(`÷${g.val}`, '#ff4d6d');
        } else if (g.op === 'rate') {
          this.rateBonus += g.val / 100;
          this.addChampionCharge(20);
          sfx.gateGood(true);
          this.spawnShards(this.playerX, 1.0, -this.playerDist, 0xfacc15, 16, 1.0);
          this.showBanner(`⚡ +${g.val}% FIRE RATE!`, '#facc15');
        } else if (g.op === 'dmg') {
          this.dmgBonus += g.val / 100;
          this.addChampionCharge(20);
          sfx.gateGood(true);
          this.spawnShards(this.playerX, 1.0, -this.playerDist, 0xf97316, 16, 1.0);
          this.showBanner(`💥 +${g.val}% DAMAGE!`, '#fb923c');
        }

        if (this.squadCount <= 0) {
          this.triggerGameOver();
          return;
        }
        this.updateHUD();
      }
    }

    // ── WEAPON EVOLUTION PICKUPS ──
    for (const pv of this.pickupVisuals) {
      if (pv.data.collected) continue;
      pv.core.rotation.y += dt * 3.0;
      pv.core.position.y = Math.sin(this.time * 4) * 0.22;
      pv.ring.rotation.z += dt * 2.2;
      if (Math.abs(this.playerDist - pv.data.z) < 1.65 && Math.abs(this.playerX - pv.data.x) < 1.95) {
        pv.data.collected = true;
        pv.grp.visible = false;
        this.evolveWeapon();
      }
    }

    // ── ENEMY MOVEMENT, FORTRESS SPAWNING & MELEE CLASH ──
    const currentEnemies = [...this.enemyVisuals];
    for (const ev of currentEnemies) {
      if (!ev.active) continue;
      const e = ev.data;
      const distGap = ev.curDist - this.playerDist;

      // Spin Fortress turret & periodically spawn red fiend reinforcements!
      if (e.type === 'fortress') {
        if (ev.units[0]) ev.units[0].rotation.y += dt * 1.4;
        if (distGap < 55 && distGap > 6 && e.spawnedWaves < 4) {
          e.spawnTimer -= dt;
          if (e.spawnTimer <= 0) {
            e.spawnTimer = 2.4;
            e.spawnedWaves++;
            const waveCount = 3 + Math.min(4, Math.floor(this.levelData.levelNum / 3));
            this.spawnEnemyGroupMesh({
              z: ev.curDist - 2.4,
              x: e.x + (Math.random() - 0.5) * 1.6,
              count: waveCount,
              maxCount: waveCount,
              hpPerUnit: 4 + this.levelData.levelNum,
              currentLeadHp: 4 + this.levelData.levelNum,
              type: 'drone',
              speed: 5.5,
              hitFlash: 0,
            });
          }
        }
      } else if (distGap < 48 && distGap > 0) {
        ev.curDist -= e.speed * dt;
        ev.grp.position.z = -ev.curDist;
        const dx = this.playerX - e.x;
        e.x += Math.sign(dx) * Math.min(Math.abs(dx), dt * 2.2);
        ev.grp.position.x = e.x;

        if (e.type === 'boss' && distGap < 38) {
          this.el.bossWrap.style.display = 'block';
          this.el.bossFill.style.width = Math.max(0, (e.currentLeadHp / e.hpPerUnit) * 100) + '%';
        }
      }

      if (e.hitFlash > 0) {
        e.hitFlash -= dt;
        ev.unitMat.emissive.setHex(e.hitFlash > 0 ? 0xffffff : 0x000000);
        ev.unitMat.emissiveIntensity = e.hitFlash > 0 ? 0.85 : 0;
      }

      // Melee Clash
      const meleeWidth = e.type === 'boss' ? 3.5 : e.type === 'fortress' ? 2.5 : 2.3;
      if (Math.abs(ev.curDist - this.playerDist) < 1.5 && Math.abs(e.x - this.playerX) < meleeWidth) {
        sfx.clash();
        const rawCost = e.type === 'boss' || e.type === 'fortress' ? Math.ceil(e.currentLeadHp / 12) : e.count;
        // Active Gold Champions absorb heavy impacts cleanly!
        const lossCost = Math.max(1, rawCost - this.champions.length * 6);
        if (this.squadCount > lossCost) {
          this.syncTrooperCount(this.squadCount - lossCost, true);
          this.damageEnemyGroup(ev, 99999);
          this.showBanner(`⚔ -${lossCost}`, '#ff4d6d');
        } else {
          this.syncTrooperCount(0, true);
          this.triggerGameOver();
          return;
        }
        this.updateHUD();
      }
    }

    // ── CRATE & BONUS WALL COLLISIONS ──
    for (const cv of this.crateVisuals) {
      const c = cv.data;
      if (c.broken) continue;
      if (cv.punch > 0) {
        cv.punch = Math.max(0, cv.punch - dt * 10);
        cv.mesh.scale.setScalar(1 + cv.punch * 0.1);
      }
      if (Math.abs(this.playerDist - c.z) < 1.4 && Math.abs(this.playerX - c.x) < 1.75) {
        const loss = Math.max(1, Math.ceil(c.hp / 8));
        c.broken = true;
        cv.mesh.visible = false;
        sfx.clash();
        this.spawnShards(c.x, 1.2, -c.z, 0xf59e0b, 14, 1.1);
        this.syncTrooperCount(this.squadCount - loss, true);
        this.showBanner(`-${loss}`, '#ff4d6d');
        if (this.squadCount <= 0) {
          this.triggerGameOver();
          return;
        }
        this.updateHUD();
      }
    }

    for (const bwv of this.bonusWallVisuals) {
      const bw = bwv.data;
      if (bw.broken) continue;
      if (bwv.punch > 0) {
        bwv.punch = Math.max(0, bwv.punch - dt * 10);
        bwv.mesh.scale.setScalar(1 + bwv.punch * 0.06);
      }
      if (Math.abs(this.playerDist - bw.z) < 1.0) {
        const loss = Math.max(1, Math.ceil(bw.hp / 12));
        bw.broken = true;
        bwv.mesh.visible = false;
        if (this.squadCount > loss) {
          this.syncTrooperCount(this.squadCount - loss, true);
          const multNum = parseInt(bw.multLabel.replace('×', ''), 10) || 2;
          this.finishMult = Math.max(this.finishMult, multNum);
          sfx.crateBreak();
          this.spawnShards(this.playerX, 1.4, -bw.z, 0xfacc15, 18, 1.1);
        } else {
          this.triggerLevelWin();
          return;
        }
        this.updateHUD();
      }
    }

    if (this.vaultObj) {
      this.vaultObj.rotation.y += dt * 1.8;
      this.vaultObj.rotation.x = Math.sin(this.time * 2) * 0.2;
    }
    if (this.playerDist >= this.levelData.finishZ) {
      this.triggerLevelWin();
      return;
    }

    const prog = Math.min(100, Math.max(0, (this.playerDist / this.levelData.finishZ) * 100));
    this.el.progressFill.style.width = prog.toFixed(1) + '%';

    this.gateVisuals.forEach((gv) => {
      if (gv.punch > 0) {
        gv.punch = Math.max(0, gv.punch - dt * 12);
        gv.sign.scale.setScalar(1 + gv.punch * 0.08);
      }
    });

    this.updateTrooperVisuals(dt);
    this.updateEnvironmentScrolling(dt);
    if (this.hd) this.hd.update(dt);
    this.updateParticlesAndCoins(dt);
    this.updateCamera(dt);
    if (this.hd) this.hd.updateCamera(dt);
    this.updateWorldLabels();
    this.updateHUD();
  }

  updateEnvironmentScrolling(dt) {
    this.deckMesh.position.z = -this.playerDist - 60;
    this.envGroup.children.forEach((c) => {
      if (c !== this.deckMesh && c !== this.waterMesh && !this.archGroups.includes(c) && !this.silhouetteMeshes.includes(c)) {
        c.position.z = -this.playerDist - 60;
      }
    });
    if (this.deckTex) this.deckTex.offset.y = -(this.playerDist * 0.12);
    if (this.deckBumpTex) this.deckBumpTex.offset.y = -(this.playerDist * 0.12);
    if (this.waterTex) {
      this.waterTex.offset.y = -(this.playerDist * 0.045) - this.time * 0.03;
      this.waterTex.offset.x = Math.sin(this.time * 0.4) * 0.05;
    }
    this.waterMesh.position.z = -this.playerDist - 85;

    const span = 16 * 14;
    this.archGroups.forEach((grp) => {
      const rel = ((grp.userData.baseOffset - this.playerDist) % span + span) % span;
      grp.position.z = -(this.playerDist + rel - 22);
    });

    const sSpan = 11 * 22;
    this.silhouetteMeshes.forEach((m) => {
      const rel = ((m.userData.offset - this.playerDist * 0.45) % sSpan + sSpan) % sSpan;
      m.position.z = -(this.playerDist + rel - 25);
    });
  }

  updateParticlesAndCoins(dt) {
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.age += dt;
      const t = sw.age / sw.dur;
      if (t >= 1) {
        this.levelGroup.remove(sw.mesh);
        this.shockwaves.splice(i, 1);
      } else {
        sw.mesh.scale.setScalar(1 + t * sw.maxRadius);
        sw.mesh.material.opacity = (1 - t) * 0.85;
      }
    }

    for (let i = this.shards.length - 1; i >= 0; i--) {
      const s = this.shards[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.shards.splice(i, 1);
        continue;
      }
      s.vy -= 22 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      if (s.y < 0.14) {
        s.y = 0.14;
        s.vy *= -0.45;
        s.vx *= 0.7;
        s.vz *= 0.7;
      }
      s.rx += dt * 7;
      s.ry += dt * 9;
    }

    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      c.life -= dt;
      c.rot += dt * 6;
      if (c.life <= 0) {
        this.coins.splice(i, 1);
        continue;
      }
      const distGap = Math.abs(c.dist - this.playerDist);
      if (distGap < 18) c.magnet = true;
      if (c.magnet) {
        c.x += (this.playerX - c.x) * Math.min(1, dt * 11);
        c.dist += (this.playerDist - c.dist) * Math.min(1, dt * 11);
        c.y += (1.1 - c.y) * Math.min(1, dt * 10);
        if (Math.abs(c.x - this.playerX) < 1.2 && Math.abs(c.dist - this.playerDist) < 1.4) {
          sfx.coin();
          this.coins.splice(i, 1);
        }
      } else {
        c.vy -= 14 * dt;
        c.y = Math.max(0.45, c.y + c.vy * dt);
      }
    }
  }

  updateCamera(dt) {
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 2.2);
    const crowdZoom = Math.min(8.2, Math.sqrt(Math.max(1, this.squadCount)) * 0.75);
    const targetCamX = this.playerX * 0.42;
    const targetCamY = 10.6 + crowdZoom * 0.48;
    const targetCamZ = -this.playerDist + 12.6 + crowdZoom;

    this.camera.position.x += (targetCamX - this.camera.position.x) * Math.min(1, dt * 8);
    this.camera.position.y += (targetCamY - this.camera.position.y) * Math.min(1, dt * 8);
    this.camera.position.z = targetCamZ;

    this.camera.position.x += (Math.random() - 0.5) * this.shake;
    this.camera.position.y += (Math.random() - 0.5) * this.shake;

    const lookAhead = this.mode === 'menu' ? -6.5 : -12.5;
    this.camera.lookAt(this.playerX * 0.35, this.mode === 'menu' ? 0.9 : 1.35, -this.playerDist + lookAhead);

    this.dirLight.position.set(this.playerX + 14, 30, -this.playerDist + 10);
    this.dirLight.target.position.set(this.playerX, 0, -this.playerDist - 14);
  }

  projectToScreen(wx, wy, wz) {
    const v = new THREE.Vector3(wx, wy, wz);
    v.project(this.camera);
    if (v.z > 1) return null;
    return {
      x: (v.x * 0.5 + 0.5) * window.innerWidth,
      y: (-v.y * 0.5 + 0.5) * window.innerHeight,
    };
  }

  updateWorldLabels() {
    if (this.mode === 'play' && this.squadCount > 0) {
      const badgeH = this.champions.length > 0 ? 3.85 : 2.75;
      const p = this.projectToScreen(this.playerX, badgeH, -this.playerDist);
      if (p) {
        this.squadBadge.style.display = 'block';
        this.squadBadge.style.left = `${p.x}px`;
        this.squadBadge.style.top = `${p.y}px`;
        this.squadBadge.textContent = this.champions.length > 0 ? `${this.squadCount} + ${this.champions.length}⚡` : this.squadCount;
      } else {
        this.squadBadge.style.display = 'none';
      }
    } else {
      this.squadBadge.style.display = 'none';
    }

    for (const ev of this.enemyVisuals) {
      if (!ev.active || !ev.badgeEl) continue;
      const gap = ev.curDist - this.playerDist;
      if (gap < -2 || gap > 75) {
        ev.badgeEl.style.display = 'none';
        continue;
      }
      const badgeY = ev.data.type === 'boss' ? 7.0 : ev.data.type === 'fortress' ? 5.8 : ev.data.type === 'brute' ? 3.5 : 2.4;
      const p = this.projectToScreen(ev.data.x, badgeY, -ev.curDist);
      if (p) {
        ev.badgeEl.style.display = 'block';
        ev.badgeEl.style.left = `${p.x}px`;
        ev.badgeEl.style.top = `${p.y}px`;
      } else {
        ev.badgeEl.style.display = 'none';
      }
    }
  }

  updateHUD() {
    const weap = WEAPONS[this.weaponTier];
    this.el.hudSquad.textContent = this.squadCount;
    this.el.hudCoins.textContent = this.saveData.coins + this.runCoins;
    this.el.hudWeapon.textContent = `${weap.icon} ${weap.short}`;
    const ratePct = Math.round((1 + this.rateBonus) * (this.overdriveTimer > 0 ? 185 : 100));
    const dmgPct = Math.round((1 + this.dmgBonus) * 100);
    this.el.hudWeaponStats.textContent = `RATE ${ratePct}% · DMG ${dmgPct}%`;
  }

  showBanner(text, color = '#ffffff') {
    this.el.comboBanner.textContent = text;
    this.el.comboBanner.style.color = color;
    this.el.comboBanner.className = 'pop';
    this.bannerTimer = 0.85;
  }

  triggerGameOver() {
    this.mode = 'dead';
    sfx.lose();
    sfx.stopMusic();
    this.el.hud.style.display = 'none';
    this.el.champWrap.style.display = 'none';
    this.squadBadge.style.display = 'none';
    this.el.bossWrap.style.display = 'none';

    const keptCoins = Math.max(10, Math.round(this.runCoins * 0.4));
    this.saveData.coins += keptCoins;
    this.writeSave();

    document.getElementById('d-peak').textContent = this.peakSquad;
    document.getElementById('d-coins').textContent = '+' + keptCoins;
    this.el.scrDead.classList.remove('off');
  }

  triggerLevelWin() {
    this.mode = 'win';
    sfx.win();
    sfx.stopMusic();
    this.el.hud.style.display = 'none';
    this.el.champWrap.style.display = 'none';
    this.squadBadge.style.display = 'none';
    this.el.bossWrap.style.display = 'none';

    const stars = this.squadCount >= 35 ? 3 : this.squadCount >= 14 ? 2 : 1;
    const baseReward = 45 + this.levelData.levelNum * 10 + this.squadCount * 2;
    const totalEarned = Math.round((baseReward + this.runCoins) * this.finishMult);

    this.saveData.coins += totalEarned;
    this.saveData.maxUnlocked = Math.max(
      this.saveData.maxUnlocked,
      Math.min(TOTAL_LEVELS, this.levelData.levelNum + 1)
    );
    this.saveData.bestStars[this.levelData.levelNum] = Math.max(
      this.saveData.bestStars[this.levelData.levelNum] || 0,
      stars
    );
    this.writeSave();

    this.spawnShards(this.playerX, 3.0, -this.levelData.finishZ, 0x00e5ff, 26, 1.25);
    this.spawnShards(this.playerX, 3.0, -this.levelData.finishZ, 0xfacc15, 26, 1.25);
    this.spawnShards(this.playerX, 3.0, -this.levelData.finishZ, 0x4ade80, 26, 1.25);

    document.getElementById('w-crowd').textContent = this.squadCount;
    document.getElementById('w-kills').textContent = this.kills;
    document.getElementById('w-coins').textContent = `+${totalEarned}`;
    document.getElementById('w-mult').textContent = this.finishMult > 1 ? `(${this.finishMult}× BONUS!)` : '';
    document.querySelectorAll('#w-stars span').forEach((s, i) => {
      s.classList.toggle('on', i < stars);
    });

    this.el.scrWin.classList.remove('off');
  }

  renderScene(dt = 0.016) {
    this.bulletInstanced.count = this.bullets.length;
    for (let i = 0; i < this.bullets.length; i++) {
      const b = this.bullets[i];
      this.dummy.position.set(b.x, 0.88, -b.dist);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.set(b.scaleVec[0], b.scaleVec[1], b.scaleVec[2]);
      this.dummy.updateMatrix();
      this.bulletInstanced.setMatrixAt(i, this.dummy.matrix);
      this.bulletInstanced.setColorAt(i, this.tmpColor.setHex(b.color));
    }
    this.bulletInstanced.instanceMatrix.needsUpdate = true;
    if (this.bulletInstanced.instanceColor) this.bulletInstanced.instanceColor.needsUpdate = true;

    this.shardInstanced.count = this.shards.length;
    for (let i = 0; i < this.shards.length; i++) {
      const s = this.shards[i];
      this.dummy.position.set(s.x, s.y, s.z);
      this.dummy.rotation.set(s.rx, s.ry, 0);
      const shrink = Math.min(1, s.life / 0.3) * s.scale;
      this.dummy.scale.setScalar(shrink);
      this.dummy.updateMatrix();
      this.shardInstanced.setMatrixAt(i, this.dummy.matrix);
      this.shardInstanced.setColorAt(i, this.tmpColor.setHex(s.color));
    }
    this.shardInstanced.instanceMatrix.needsUpdate = true;
    if (this.shardInstanced.instanceColor) this.shardInstanced.instanceColor.needsUpdate = true;

    this.coinInstanced.count = this.coins.length;
    for (let i = 0; i < this.coins.length; i++) {
      const c = this.coins[i];
      this.dummy.position.set(c.x, c.y, -c.dist);
      this.dummy.rotation.set(0, c.rot, 0);
      this.dummy.scale.setScalar(1);
      this.dummy.updateMatrix();
      this.coinInstanced.setMatrixAt(i, this.dummy.matrix);
    }
    this.coinInstanced.instanceMatrix.needsUpdate = true;

    if (this.hd) {
      this.hd.render(dt);
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  loop(now) {
    requestAnimationFrame((t) => this.loop(t));
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.update(dt);
    this.renderScene(dt);
  }

  // ════════════════════════════════════════════════════════════════
  // ACCOUNT, CLOUD SAVE & GLOBAL LEADERBOARD UI
  // ════════════════════════════════════════════════════════════════
  updateAccountBadge() {
    const btn = document.getElementById('btn-account');
    if (btn) {
      if (cloud.isLoggedIn()) {
        btn.textContent = '☁️';
        btn.title = `Signed in as ${cloud.user.username} (${cloud.lastSyncStatus})`;
        btn.style.borderColor = cloud.lastSyncStatus === 'synced' ? '#4ade80' : '#38bdf8';
      } else {
        btn.textContent = '👤';
        btn.title = 'Sign In / Cloud Save';
        btn.style.borderColor = 'rgba(255,255,255,0.2)';
      }
    }
    this.refreshHomeCloudBar();
  }

  openAccount() {
    const scr = document.getElementById('scr-account');
    if (!scr) return;
    this.renderAccountModal();
    scr.classList.remove('off');
  }

  closeAccount() {
    const scr = document.getElementById('scr-account');
    if (scr) scr.classList.add('off');
  }

  switchAuthTab(tab) {
    this._authMode = tab;
    const isSignup = tab === 'signup';
    const emailRow = document.getElementById('auth-email-row');
    const subBtn = document.getElementById('auth-submit-btn');
    const tLogin = document.getElementById('tab-login');
    const tSignup = document.getElementById('tab-signup');
    if (emailRow) emailRow.style.display = isSignup ? 'block' : 'none';
    if (subBtn) subBtn.textContent = isSignup ? '🚀 CREATE ACCOUNT' : '🔑 SIGN IN';
    if (tLogin) tLogin.classList.toggle('active', !isSignup);
    if (tSignup) tSignup.classList.toggle('active', isSignup);
    const err = document.getElementById('auth-err');
    if (err) err.textContent = '';
  }

  renderAccountModal() {
    const loggedBox = document.getElementById('acct-loggedin');
    const guestBox = document.getElementById('acct-guest');
    if (!loggedBox || !guestBox) return;
    if (cloud.isLoggedIn()) {
      guestBox.style.display = 'none';
      loggedBox.style.display = 'block';
      document.getElementById('acct-name').textContent = cloud.user.username;
      document.getElementById('acct-email').textContent = cloud.user.email || '';
      document.getElementById('acct-sync-lbl').textContent =
        cloud.lastSyncStatus === 'synced' ? '✅ Synced with Render PostgreSQL Cloud' : '☁️ Ready to sync';
    } else {
      loggedBox.style.display = 'none';
      guestBox.style.display = 'block';
      this.switchAuthTab(this._authMode || 'login');
    }
  }

  async submitAuth(e) {
    if (e) e.preventDefault();
    const isSignup = (this._authMode || 'login') === 'signup';
    const userVal = (document.getElementById('auth-user')?.value || '').trim();
    const emailVal = (document.getElementById('auth-email')?.value || '').trim();
    const passVal = document.getElementById('auth-pass')?.value || '';
    const err = document.getElementById('auth-err');
    const btn = document.getElementById('auth-submit-btn');
    if (err) err.textContent = '';
    if (!userVal || !passVal) {
      if (err) err.textContent = 'Enter username and password.';
      return;
    }
    if (btn) { btn.disabled = true; btn.textContent = '⏳ CONNECTING...'; }
    try {
      if (isSignup) {
        await cloud.signup(userVal, emailVal, passVal);
        const remote = await cloud.pullSave();
        if (remote) this.mergeCloudSave(remote);
        await cloud.pushSave(this.saveData);
      } else {
        await cloud.login(userVal, passVal);
        const remote = await cloud.pullSave();
        if (remote) this.mergeCloudSave(remote);
        await cloud.pushSave(this.saveData);
      }
      this.updateAccountBadge();
      this.renderAccountModal();
      this.showBanner('☁️ CLOUD ACCOUNT CONNECTED!', '#4ade80');
    } catch (ex) {
      if (err) err.textContent = ex.message || 'Connection error';
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = isSignup ? '🚀 CREATE ACCOUNT' : '🔑 SIGN IN';
      }
    }
  }

  async syncCloudNow() {
    const lbl = document.getElementById('acct-sync-lbl');
    if (lbl) lbl.textContent = '⏳ Syncing with Render PostgreSQL...';
    try {
      const remote = await cloud.pullSave();
      if (remote) this.mergeCloudSave(remote);
      await cloud.pushSave(this.saveData);
      if (lbl) lbl.textContent = '✅ Cloud Save Synced!';
      this.updateAccountBadge();
    } catch (ex) {
      if (lbl) lbl.textContent = '⚠️ Sync failed: ' + (ex.message || 'Offline');
    }
  }

  logoutAccount() {
    cloud.logout();
    this.updateAccountBadge();
    this.renderAccountModal();
  }

  async openLeaderboard() {
    const scr = document.getElementById('scr-lb');
    const list = document.getElementById('lb-list');
    const sub = document.getElementById('lb-sub');
    if (!scr || !list) return;
    scr.classList.remove('off');
    list.innerHTML = '<div style="text-align:center;padding:24px;color:rgba(255,255,255,0.6)">⏳ Loading Global Rankings...</div>';
    try {
      const rows = await cloud.fetchLeaderboard();
      if (!rows.length) {
        if (sub) sub.textContent = 'Render PostgreSQL Leaderboard · Top 50';
        list.innerHTML = '<div style="text-align:center;padding:24px;color:rgba(255,255,255,0.6)">No commanders ranked yet — sign in &amp; clear a stage!</div>';
        return;
      }
      const myName = cloud.isLoggedIn() ? cloud.user.username.toLowerCase() : '';
      const myIdx = myName ? rows.findIndex((r) => r.username.toLowerCase() === myName) : -1;
      if (sub) {
        sub.textContent = myIdx >= 0
          ? `Your Global Rank: #${myIdx + 1} of ${rows.length} Commanders`
          : `${rows.length} Global Commanders · Sign in to post your score`;
      }
      list.innerHTML = rows.map((r, i) => {
        const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`;
        const isMe = myName && r.username.toLowerCase() === myName;
        const border = isMe ? 'border:1.5px solid #22d3ee;background:rgba(34,211,238,0.16);' : '';
        return `<div class="lb-row" style="${border}"><span><b>${medal}</b> ${r.username}${isMe ? ' <span style="color:#22d3ee;font-size:10px">(YOU)</span>' : ''}</span><span style="color:#7dd3fc">LV ${r.max_level}</span><span style="color:#fde047;font-weight:900">🪙 ${r.score}</span></div>`;
      }).join('');
    } catch {
      list.innerHTML = '<div style="text-align:center;padding:24px;color:#fca5a5">Unable to reach cloud leaderboard right now.</div>';
    }
  }

  closeLeaderboard() {
    const scr = document.getElementById('scr-lb');
    if (scr) scr.classList.add('off');
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new OverswarmApp();
});
