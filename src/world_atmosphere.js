import * as THREE from 'three';

const VERT = `
uniform float uTime; uniform float uPlayerDist; uniform float uSpeedY; uniform float uSize;
attribute float aSeed;
varying float vA;
void main(){
  vec3 p = position;
  p.y = mod(p.y + uTime * uSpeedY + aSeed * 120.0, 120.0) - 60.0;
  p.x += sin(uTime * 0.6 + aSeed * 6.2831) * 1.5;
  p.z += cos(uTime * 0.5 + aSeed * 6.2831) * 1.5;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float d = max(1.0, -mv.z);
  gl_PointSize = uSize * (300.0 / d);
  vA = smoothstep(140.0, 20.0, d);
  gl_Position = projectionMatrix * mv;
}`;

const FRAG = `
uniform vec3 uColor;
varying float vA;
void main(){
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  gl_FragColor = vec4(uColor, a * vA);
}`;

const SKY_VERT = `
varying vec3 vDir;
void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

const SKY_FRAG = `
uniform vec3 uZenith; uniform vec3 uHorizon;
varying vec3 vDir;
void main(){
  float t = pow(clamp(vDir.y * 0.5 + 0.5, 0.0, 1.0), 1.4);
  vec3 c = mix(uHorizon, uZenith, t);
  float glow = pow(1.0 - abs(vDir.y), 6.0);
  gl_FragColor = vec4(c + uHorizon * glow * 0.35, 1.0);
}`;

const THEMES = {
  ocean:   { zen: '#1d8ce0', hor: '#bae6fd', fog: '#93c5fd', part: '#fff3c4', speed: 1.2, size: 1.0, dens: 1.0 },
  magma:   { zen: '#2b0806', hor: '#ea580c', fog: '#7c2d12', part: '#ff7a1a', speed: 3.2, size: 1.3, dens: 0.85 },
  neon:    { zen: '#090624', hor: '#6d28d9', fog: '#1e1b4b', part: '#22d3ee', speed: 2.0, size: 1.1, dens: 0.9 },
  skyline: { zen: '#0b1026', hor: '#0e7490', fog: '#0f172a', part: '#fbbf24', speed: 0.8, size: 1.0, dens: 0.75 },
};

export class WorldAtmosphere {
  constructor(scene) {
    this.scene = scene;
    this.worldId = 'ocean';
    this.time = 0;
    this.skyDome = null;
    this.envTex = null;
    this._pmrem = null;
    this._density = 1.0;
    this._fov = 60;
    this._bank = 0;

    const N = 900;
    const pos = new Float32Array(N * 3);
    const seed = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 120;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 120;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 120;
      seed[i] = Math.random();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    this._mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 }, uPlayerDist: { value: 0 }, uColor: { value: new THREE.Color('#fff3c4') },
        uSpeedY: { value: 1.2 }, uSize: { value: 1.0 },
      },
      vertexShader: VERT, fragmentShader: FRAG,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.particles = new THREE.Points(geo, this._mat);
    this.particles.frustumCulled = false;
    scene.add(this.particles);

    const skyGeo = new THREE.SphereGeometry(260, 24, 16);
    this._skyMat = new THREE.ShaderMaterial({
      uniforms: { uZenith: { value: new THREE.Color('#1d8ce0') }, uHorizon: { value: new THREE.Color('#bae6fd') } },
      vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.skyDome = new THREE.Mesh(skyGeo, this._skyMat);
    this.skyDome.frustumCulled = false;
    scene.add(this.skyDome);
  }

  _makeEnv(zen, hor, renderer) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, zen); g.addColorStop(0.55, hor); g.addColorStop(1, '#ffffff');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    if (!this._pmrem) this._pmrem = new THREE.PMREMGenerator(renderer);
    const rt = this._pmrem.fromEquirectangular(tex);
    tex.dispose();
    return rt.texture;
  }

  setParticleDensity(factor = 1.0) {
    this._density = THREE.MathUtils.clamp(factor, 0.2, 1.0);
  }

  applyWorld(world, renderer = null) {
    const t = THEMES[world.id] || THEMES.ocean;
    this.worldId = world.id;
    this._skyMat.uniforms.uZenith.value.set(t.zen);
    this._skyMat.uniforms.uHorizon.value.set(t.hor);
    this.scene.background = new THREE.Color(t.hor);
    this.scene.fog = new THREE.FogExp2(new THREE.Color(t.fog), 0.0055);
    this._mat.uniforms.uColor.value.set(t.part);
    this._mat.uniforms.uSpeedY.value = t.speed;
    this._mat.uniforms.uSize.value = t.size;
    this._density = t.dens;
    if (renderer) {
      if (this.envTex) this.envTex.dispose();
      this.envTex = this._makeEnv(t.zen, t.hor, renderer);
      this.scene.environment = this.envTex;
    }
  }

  update(playerDist, dt) {
    this.time += dt;
    this._mat.uniforms.uTime.value = this.time;
    this._mat.uniforms.uPlayerDist.value = playerDist;
    this.particles.geometry.setDrawRange(0, Math.floor(900 * this._density));
    this.skyDome.position.set(0, 0, -playerDist);
    this.particles.position.set(0, 0, -playerDist);
  }

  updateCameraFeel(camera, dirLight, playerX, targetX, playerDist, overdriveTimer, dt) {
    const targetFov = 60 + Math.min(overdriveTimer, 1.0) * 14;
    this._fov += (targetFov - this._fov) * Math.min(1, dt * 6);
    if (Math.abs(camera.fov - this._fov) > 0.01) { camera.fov = this._fov; camera.updateProjectionMatrix(); }
    const targetBank = THREE.MathUtils.clamp((playerX - targetX) * 0.02, -0.12, 0.12);
    this._bank += (targetBank - this._bank) * Math.min(1, dt * 4);
    camera.rotation.z = this._bank;
    if (dirLight) {
      dirLight.position.x += (playerX - dirLight.position.x) * Math.min(1, dt * 3);
      dirLight.position.z += (-playerDist - dirLight.position.z) * Math.min(1, dt * 3);
    }
  }
}
