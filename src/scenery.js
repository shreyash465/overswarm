import * as THREE from 'three';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const M = (c, r = 0, m = 0, e = 0x000000, ei = 0) =>
  new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, emissive: e, emissiveIntensity: ei });

export class SceneryManager {
  constructor(scene) {
    this.scene = scene;
    this.chunks = [];
    this.arches = [];
    this.loopSpan = 260;
    this.worldData = null;
    this.time = 0;
  }

  async preloadWorldAssets() { return Promise.resolve(); }

  _bob(o, a, f, ph) { o.userData.bob = { a, f, ph, y0: o.position.y }; }

  _island(x, z, s, m) {
    const g = new THREE.Group();
    const rock = new THREE.Mesh(new THREE.CylinderGeometry(1.1 * s, 0.5 * s, 1.7 * s, 12), m.rock);
    rock.position.y = -0.85 * s;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.25 * s, 1.1 * s, 0.5 * s, 12), m.cap);
    cap.position.y = 0.25 * s;
    g.add(rock, cap);
    for (let i = 0; i < 4; i++) {
      const a = i * 1.7 + z, r = 0.5 * s;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.08 * s, 0.12 * s, 1.1 * s, 6), m.trunk);
      trunk.position.set(Math.cos(a) * r, 0.9 * s, Math.sin(a) * r);
      const crown = new THREE.Mesh(new THREE.SphereGeometry(0.42 * s, 10, 8), m.leaf);
      crown.position.set(Math.cos(a) * r, 1.6 * s, Math.sin(a) * r);
      g.add(trunk, crown);
    }
    g.position.set(x, 0, z);
    this._bob(g, 0.35, 0.6, z * 0.7);
    return g;
  }

  _cloud(x, z, s, m) {
    const g = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const p = new THREE.Mesh(new THREE.SphereGeometry((0.7 + i * 0.25) * s, 10, 8), m.cloud);
      p.position.set(i * 0.9 * s - 0.9 * s, (i % 2) * 0.2 * s, 0);
      g.add(p);
    }
    g.position.set(x, 9 + (z % 7), z);
    this._bob(g, 0.5, 0.4, z);
    return g;
  }

  _spire(x, z, s, m) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.9 * s, 3.2 * s, 6), m.rock);
    body.position.y = 1.6 * s;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.5 * s, 1.1 * s, 6), m.tip);
    tip.position.y = 3.6 * s;
    g.add(body, tip);
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1 + z, r = 1.1 * s;
      const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.32 * s), m.crystal);
      c.position.set(Math.cos(a) * r, 0.6 * s, Math.sin(a) * r);
      g.add(c);
    }
    g.position.set(x, 0, z);
    this._bob(g, 0.15, 1.2, z);
    return g;
  }

  _tower(x, z, s, m) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.75 * s, 0.9 * s, 4.6 * s, 20), m.rock);
    body.position.y = 2.3 * s;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.76 * s, 16, 12), m.rock);
    cap.position.y = 4.6 * s;
    g.add(body, cap);
    for (let i = 0; i < 3; i++) {
      const strip = new THREE.Mesh(new THREE.TorusGeometry(0.84 * s, 0.08 * s, 8, 22), i % 2 ? m.a : m.b);
      strip.rotation.x = Math.PI / 2;
      strip.position.y = (1.0 + i * 1.3) * s;
      g.add(strip);
    }
    g.position.set(x, 0, z);
    return g;
  }

  _ring(x, z, s, m) {
    const g = new THREE.Group();
    const r = new THREE.Mesh(new THREE.TorusGeometry(1.1 * s, 0.14 * s, 12, 28), m.a);
    r.rotation.x = Math.PI / 2.4;
    g.add(r);
    g.position.set(x, 2.5 + (z % 3), z);
    this._bob(g, 0.4, 0.8, z);
    return g;
  }

  _monolith(x, z, s, m) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.62 * s, 0.78 * s, 4.0 * s, 18), m.rock);
    body.position.y = 2.0 * s;
    const spire = new THREE.Mesh(new THREE.SphereGeometry(0.64 * s, 16, 12), m.crystal);
    spire.position.y = 4.2 * s;
    const halo = new THREE.Mesh(new THREE.TorusGeometry(1.3 * s, 0.09 * s, 10, 28), m.halo);
    halo.position.y = 3 * s;
    halo.rotation.x = Math.PI / 2;
    g.add(body, spire, halo);
    g.userData.halo = halo;
    g.position.set(x, 0, z);
    this._bob(g, 0.3, 0.5, z);
    return g;
  }

  _arch(z, trimMat) {
    const g = new THREE.Group();
    const postMat = M(0x1e293b, 0.35, 0.65);
    const colGeo = new THREE.CylinderGeometry(0.30, 0.36, 7.2, 16);
    const pL = new THREE.Mesh(colGeo, postMat); pL.position.set(-7.1, 3.6, 0);
    const pR = new THREE.Mesh(colGeo, postMat); pR.position.set(7.1, 3.6, 0);
    const arch = new THREE.Mesh(new THREE.TorusGeometry(7.1, 0.32, 12, 32, Math.PI), trimMat);
    arch.position.set(0, 7.2, 0);
    g.add(pL, pR, arch);
    g.position.set(0, 0, z);
    return g;
  }

  rebuildForWorld(world) {
    for (const c of this.chunks) this.scene.remove(c);
    for (const a of this.arches) this.scene.remove(a);
    this.chunks = [];
    this.arches = [];
    this.worldData = world;
    const m = {
      ocean: { rock: M(0x2f8f5b, 0.35, 0.1), cap: M(0x4fd07a, 0.25, 0.05), trunk: M(0x8a5a2b, 0.6), leaf: M(0x2fae5f, 0.3), cloud: M(0xffffff, 0.9, 0) },
      magma: { rock: M(0x1a1418, 0.85, 0.1), tip: M(0xff5a1a, 0.4, 0, 0xff3a00, 2.2), crystal: M(0xff7a2a, 0.2, 0, 0xff4400, 2.6) },
      neon: { rock: M(0x0a1024, 0.4, 0.6), a: M(0x00e5ff, 0.2, 0, 0x00e5ff, 2.4), b: M(0xff2ad4, 0.2, 0, 0xff2ad4, 2.4) },
      skyline: { rock: M(0xeef0ff, 0.25, 0.2), crystal: M(0x9fb0ff, 0.15, 0.3, 0x4455ff, 0.8), halo: M(0xffd24a, 0.2, 0.9, 0xffb020, 1.6) }
    }[world.id];
    const trim = M(world.railGlow, 0.25, 0.4, world.railGlow, 0.65);
    const span = this.loopSpan, step = span / 14;
    for (let i = 0; i < 28; i++) {
      const side = i % 2 ? 1 : -1;
      const z = (i >> 1) * step - span / 2;
      const x = side * (13 + (i % 5) * 4.2);
      const s = 0.8 + (i % 3) * 0.35;
      let c;
      if (world.id === 'ocean') c = i % 4 === 3 ? this._cloud(x, z, s, m) : this._island(x, z, s, m);
      else if (world.id === 'magma') c = this._spire(x, z, s, m);
      else if (world.id === 'neon') c = i % 3 === 2 ? this._ring(x, z, s, m) : this._tower(x, z, s, m);
      else c = this._monolith(x, z, s, m);
      this.scene.add(c);
      this.chunks.push(c);
    }
    for (let i = 0; i < 8; i++) {
      const a = this._arch(i * (span / 8) - span / 2, trim);
      this.scene.add(a);
      this.arches.push(a);
    }
  }

  update(playerDist, dt) {
    this.time += dt;
    const span = this.loopSpan;
    const loop = (o) => {
      const targetRel = ((-o.position.z) - playerDist);
      if (targetRel < -30) {
        o.position.z -= span;
      } else if (targetRel > span) {
        o.position.z += span;
      }
      if (o.userData.halo) o.userData.halo.rotation.z += dt * 1.1;
      if (o.userData.bob) {
        const b = o.userData.bob;
        o.position.y = b.y0 + Math.sin(this.time * b.f + b.ph) * b.a;
      }
    };
    for (let i = 0; i < this.chunks.length; i++) loop(this.chunks[i]);
    for (let i = 0; i < this.arches.length; i++) loop(this.arches[i]);
  }
}
