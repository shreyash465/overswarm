import * as THREE from 'three';
import { loadGLB } from './assets3d.js';

export class SceneryManager {
  constructor(scene) {
    this.scene = scene;
    this.assets = new Map();
    this.chunks = [];
    this.arches = [];
    this.loopSpan = 280;
    this.baseOffset = 0;
    this.worldData = null;
  }

  async preloadWorldAssets() {
    const paths = [
      'assets/models/city-kit-commercial/building-skyscraper-a.glb',
      'assets/models/city-kit-commercial/building-skyscraper-b.glb',
      'assets/models/city-kit-commercial/building-skyscraper-c.glb',
      'assets/models/city-kit-commercial/building-skyscraper-d.glb',
      'assets/models/city-kit-commercial/building-a.glb',
      'assets/models/city-kit-commercial/building-c.glb',
      'assets/models/city-kit-commercial/building-e.glb',
      'assets/models/city-kit-commercial/building-g.glb',
      'assets/models/city-kit-commercial/building-k.glb'
    ];

    const promises = paths.map(async (path, index) => {
      try {
        const model = await loadGLB(path);
        this.assets.set(index, model.scene);
      } catch (e) {
        console.warn(`Failed to load ${path}, using fallback.`);
        this.assets.set(index, null);
      }
    });

    await Promise.all(promises);
  }

  rebuildForWorld(world) {
    this.worldData = world;
    const existing = this.chunks.concat(this.arches);
    existing.forEach((obj) => this.scene.remove(obj));
    this.chunks = [];
    this.arches = [];

    const buildingCount = 32;
    const spanStep = this.loopSpan / buildingCount;

    for (let i = 0; i < buildingCount; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const modelIdx = i % Math.max(1, this.assets.size);
      const rawModel = this.assets.get(modelIdx);
      const isSkyscraper = modelIdx < 4;
      const scale = isSkyscraper ? (10.5 + (i % 3) * 1.8) : (9.5 + (i % 4) * 1.4);

      const group = new THREE.Group();
      const xPos = side * (16.5 + ((i * 7) % 16));
      group.position.set(xPos, -3.5, 0);

      const cloned = rawModel ? rawModel.clone() : this.createFallback();
      cloned.scale.set(scale, scale, scale);
      cloned.rotation.y = side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
      cloned.position.set(0, 0.2, 0);
      group.add(cloned);

      const pierW = isSkyscraper ? 18 : 13;
      const baseColor = world.id === 'magma' ? 0x1c1917 : world.id === 'neon' ? 0x0f172a : 0x334155;
      const base = new THREE.Mesh(
        new THREE.BoxGeometry(pierW, 9, pierW),
        new THREE.MeshStandardMaterial({ color: baseColor, roughness: 0.65, metalness: 0.25 })
      );
      base.position.set(0, -4.3, 0);
      group.add(base);

      group.traverse((child) => {
        if (child.isMesh) {
          child.castShadow = false;
        }
      });
      this.applyTheme(group, world);
      group.userData = { baseOffset: i * spanStep, type: 'chunk' };
      this.chunks.push(group);
      this.scene.add(group);
    }

    const railColor = world.railGlow || 0x00e5ff;
    const trimColor = world.trimColor || 0x1e293b;
    const postMat = new THREE.MeshStandardMaterial({ color: trimColor, roughness: 0.35, metalness: 0.6 });
    const glowMat = new THREE.MeshBasicMaterial({ color: railColor });

    for (let i = 0; i < 8; i++) {
      const arch = new THREE.Group();
      const colGeo = new THREE.BoxGeometry(0.75, 13.4, 0.9);
      const colL = new THREE.Mesh(colGeo, postMat);
      colL.position.set(-7.1, 6.5, 0);
      const colR = new THREE.Mesh(colGeo, postMat);
      colR.position.set(7.1, 6.5, 0);

      const beam = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.95, 1.1), postMat);
      beam.position.set(0, 13.3, 0);

      const signBar = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.55, 1.25), glowMat);
      signBar.position.set(0, 13.3, 0);

      const stripL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 11.8, 1.02), glowMat);
      stripL.position.set(-6.75, 6.5, 0);
      const stripR = stripL.clone();
      stripR.position.x = 6.75;

      arch.add(colL, colR, beam, signBar, stripL, stripR);
      arch.userData = { baseOffset: i * 35, type: 'arch' };
      this.arches.push(arch);
      this.scene.add(arch);
    }
  }

  applyTheme(group, world) {
    const id = world.id;
    group.traverse((child) => {
      if (!child.isMesh || !child.material) return;
      child.material = child.material.clone();
      if (id === 'neon') {
        if (child.material.color) child.material.color.lerp(new THREE.Color(0x4c1d95), 0.35);
        child.material.emissive = new THREE.Color(world.railGlow || 0xe879f9);
        child.material.emissiveIntensity = 0.25;
      } else if (id === 'magma') {
        if (child.material.color) child.material.color.lerp(new THREE.Color(0x292524), 0.45);
        child.material.emissive = new THREE.Color(0xea580c);
        child.material.emissiveIntensity = 0.22;
      } else {
        if (child.material.envMapIntensity !== undefined) child.material.envMapIntensity = 1.15;
      }
    });
  }

  createFallback() {
    const group = new THREE.Group();
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 2.2, 1.1),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.4 })
    );
    mesh.position.y = 1.1;
    group.add(mesh);
    return group;
  }

  update(playerDist, dt) {
    const all = [...this.chunks, ...this.arches];
    all.forEach((obj) => {
      const rate = obj.userData.type === 'chunk' ? 0.65 : 1.0;
      const rel = (((obj.userData.baseOffset - playerDist * rate) % this.loopSpan) + this.loopSpan) % this.loopSpan;
      obj.position.z = -(playerDist + rel - 26);
    });
  }
}
