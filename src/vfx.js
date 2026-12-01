import * as THREE from 'three';

export class VFXManager {
  constructor(scene) {
    this.scene = scene;
    this.rings = [];
    this.pillars = [];
    this.speedTimer = 0;
    this.speedIntensity = 0;

    this.ringPool = [];
    this.pillarPool = [];
    this.maxPoolSize = 50;

    this._initSpeedCanvas();
    this._initPools();
  }

  _initPools() {
    const ringGeo = new THREE.RingGeometry(0.45, 0.72, 28);
    const ringMat = new THREE.MeshBasicMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      color: 0xffffff
    });

    for (let i = 0; i < this.maxPoolSize; i++) {
      const mesh = new THREE.Mesh(ringGeo, ringMat.clone());
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      this.ringPool.push(mesh);
      this.scene.add(mesh);
    }

    const pillarGeo = new THREE.CylinderGeometry(0.35, 1.2, 1, 16, 1, true);
    const pillarMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0.6,
      side: THREE.DoubleSide,
      depthWrite: false,
      color: 0xffffff
    });

    for (let i = 0; i < this.maxPoolSize; i++) {
      const mesh = new THREE.Mesh(pillarGeo, pillarMat.clone());
      mesh.visible = false;
      this.pillarPool.push(mesh);
      this.scene.add(mesh);
    }
  }

  _initSpeedCanvas() {
    this.speedCanvas = document.createElement('canvas');
    this.speedCanvas.id = 'vfx-speed-canvas';
    Object.assign(this.speedCanvas.style, {
      position: 'fixed',
      inset: '0',
      pointerEvents: 'none',
      zIndex: '11',
      display: 'block'
    });
    document.body.appendChild(this.speedCanvas);
    this.speedCtx = this.speedCanvas.getContext('2d');
    window.addEventListener('resize', () => this.resizeCanvas());
    this.resizeCanvas();
  }

  resizeCanvas() {
    this.speedCanvas.width = window.innerWidth;
    this.speedCanvas.height = window.innerHeight;
  }

  spawnRing(x, y, z, colorHex = 0x22d3ee, maxRadius = 4.5, duration = 0.45) {
    const mesh = this.ringPool.find(m => !m.visible) || this.ringPool[0];
    mesh.visible = true;
    mesh.position.set(x, y, z);
    mesh.material.color.setHex(colorHex);
    mesh.scale.set(0.2, 0.2, 0.2);
    
    this.rings.push({
      mesh,
      startTime: Date.now(),
      duration,
      maxRadius,
      initialScale: 0.2
    });
  }

  spawnBeamPillar(x, z, colorHex = 0xfde047, height = 16, duration = 0.55) {
    const mesh = this.pillarPool.find(m => !m.visible) || this.pillarPool[0];
    mesh.visible = true;
    mesh.position.set(x, 0, z);
    mesh.material.color.setHex(colorHex);
    mesh.scale.set(1, 1, 1);

    this.pillars.push({
      mesh,
      startTime: Date.now(),
      duration,
      height,
      initialScale: 1
    });
  }

  triggerSpeedLines(intensity = 1.0, duration = 1.2) {
    this.speedTimer = duration;
    this.speedIntensity = intensity;
  }

  update(dt, camera) {
    const now = Date.now();

    this.rings = this.rings.filter(r => {
      const elapsed = (now - r.startTime) / 1000;
      if (elapsed > r.duration) {
        r.mesh.visible = false;
        return false;
      }
      const progress = Math.min(elapsed / r.duration, 1);
      r.mesh.scale.setScalar(r.initialScale + (r.maxRadius - r.initialScale) * progress);
      r.mesh.material.opacity = 1 - progress;
      return true;
    });

    this.pillars = this.pillars.filter(p => {
      const elapsed = (now - p.startTime) / 1000;
      if (elapsed > p.duration) {
        p.mesh.visible = false;
        return false;
      }
      const progress = Math.min(elapsed / p.duration, 1);
      p.mesh.scale.set(1, p.initialScale + (p.height - p.initialScale) * progress, 1);
      p.mesh.position.y = (p.initialScale + (p.height - p.initialScale) * progress) / 2;
      p.mesh.material.opacity = 1 - progress;
      return true;
    });

    const ctx = this.speedCtx;
    const w = this.speedCanvas.width;
    const h = this.speedCanvas.height;
    if (this.speedTimer > 0) {
      this.speedTimer -= dt;
      ctx.clearRect(0, 0, w, h);

      const alpha = Math.min(0.65, Math.max(0, (this.speedTimer / 1.2) * this.speedIntensity));
      const rad = Math.hypot(w, h) * 0.52;
      ctx.lineCap = 'round';
      for (let i = 0; i < 24; i++) {
        const angle = (now * 0.004) + (i * Math.PI / 12);
        const jitter = ((i * 37) % 10) * 0.015;
        const rOuter = rad * (0.98 - jitter);
        const rInner = rad * (0.58 + jitter * 1.4);
        ctx.strokeStyle = i % 2 === 0
          ? `rgba(34, 211, 238, ${alpha})`
          : `rgba(255, 255, 255, ${alpha * 0.85})`;
        ctx.lineWidth = i % 3 === 0 ? 3 : 1.5;
        ctx.beginPath();
        ctx.moveTo(w / 2 + Math.cos(angle) * rOuter, h / 2 + Math.sin(angle) * rOuter);
        ctx.lineTo(w / 2 + Math.cos(angle) * rInner, h / 2 + Math.sin(angle) * rInner);
        ctx.stroke();
      }
    } else if (this._hadSpeed) {
      ctx.clearRect(0, 0, w, h);
    }
    this._hadSpeed = this.speedTimer > 0;
  }

  clear() {
    this.rings.forEach(r => r.mesh.visible = false);
    this.pillars.forEach(p => p.mesh.visible = false);
    this.rings = [];
    this.pillars = [];
    this.speedTimer = 0;
    this._hadSpeed = false;
    if (this.speedCtx) this.speedCtx.clearRect(0, 0, this.speedCanvas.width, this.speedCanvas.height);
  }
}
