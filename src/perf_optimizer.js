import * as THREE from 'three';

export class PerformanceGovernor {
  constructor(renderer, scene, postfx, atmosphere) {
    this.renderer = renderer;
    this.scene = scene;
    this.postfx = postfx;
    this.atmosphere = atmosphere;

    this.isMobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent || '');

    this.rawDpr = window.devicePixelRatio || 1;
    this.baseDpr = this.isMobile ? Math.min(this.rawDpr, 1.15) : Math.min(this.rawDpr, 1.5);

    this.dprScale = 1.0;
    this.frameCount = 0;
    this.elapsed = 0;
    this.highFpsWindows = 0;
    this.currentFps = 60;

    this.applyResolution();
  }

  applyResolution() {
    const pr = Math.max(0.65, this.baseDpr * this.dprScale);
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);

    if (this.renderer) {
      this.renderer.setPixelRatio(pr);
      this.renderer.setSize(w, h, false);
    }

    if (this.postfx && this.postfx.resize) {
      this.postfx.resize(w, h);
    }
  }

  tick(dt) {
    if (!dt || dt > 0.25) return;

    this.frameCount++;
    this.elapsed += dt;

    if (this.elapsed >= 1.5) {
      const fps = this.frameCount / this.elapsed;
      this.currentFps = Math.round(fps);

      this.frameCount = 0;
      this.elapsed = 0;

      if (fps < 46) {
        this.highFpsWindows = 0;

        if (this.dprScale > 0.72) {
          this.dprScale = Math.max(0.72, +(this.dprScale - 0.14).toFixed(2));
          this.applyResolution();
        }

        if (this.atmosphere && this.atmosphere.setParticleDensity) {
          this.atmosphere.setParticleDensity(0.45);
        }
      } else if (fps >= 57) {
        this.highFpsWindows++;

        if (this.highFpsWindows >= 3 && this.dprScale < 1.0) {
          this.dprScale = Math.min(1.0, +(this.dprScale + 0.14).toFixed(2));
          this.applyResolution();

          if (this.atmosphere && this.atmosphere.setParticleDensity) {
            this.atmosphere.setParticleDensity(1.0);
          }

          this.highFpsWindows = 0;
        }
      } else {
        this.highFpsWindows = 0;
      }
    }
  }

  stripHeavyShadows(obj) {
    if (!obj) return;

    obj.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = false;
      }
    });
  }
}
