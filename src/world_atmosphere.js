import * as THREE from 'three';
import { loadGLB } from './assets3d.js';

export class WorldAtmosphere {
  constructor(scene) {
    this.scene = scene;
    this.worldId = 'ocean';
    this.time = 0;
    this.birdMixers = [];
    this.birds = [];
    this.rockChunks = [];
    this.rockAssets = [];
    this.particles = null;
    this.sceneryExtra = [];
    this.industrialAssets = [];
    this.spaceAssets = [];

    this.initWeatherParticles();
    this.preloadAtmosphereAssets();
  }

  initWeatherParticles() {
    const count = 240;
    const positions = new Float32Array(count * 3);
    const seeds = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      positions[i * 3] = -28 + Math.random() * 56;
      positions[i * 3 + 1] = 0.5 + Math.random() * 21.5;
      positions[i * 3 + 2] = -110 + Math.random() * 120;
      seeds[i] = Math.random();
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));

    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPlayerDist: { value: 0 },
        uColor: { value: new THREE.Color(0xa5f3fc) },
        uSpeedY: { value: 0.6 },
        uSize: { value: 22 }
      },
      vertexShader: `
        uniform float uTime;
        uniform float uPlayerDist;
        uniform float uSpeedY;
        uniform float uSize;
        attribute float aSeed;
        varying float vAlpha;

        void main() {
          vec3 pos = position;
          float t = uTime * uSpeedY;
          float seedOffset = aSeed * 100.0;
          
          pos.y += sin(t + seedOffset) * 0.5;
          pos.x += cos(t * 0.7 + seedOffset) * 0.3;
          
          float windowSize = 120.0;
          float relZ = pos.z + uPlayerDist;
          relZ = mod(relZ, windowSize);
          if (relZ < 0.0) relZ += windowSize;
          pos.z = -uPlayerDist + relZ - 60.0;

          vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          
          float dist = length(mvPosition.xyz);
          gl_PointSize = uSize * (10.0 / dist);
          
          vAlpha = smoothstep(120.0, 0.0, abs(relZ - 60.0));
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        varying float vAlpha;

        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          float alpha = smoothstep(0.5, 0.05, d) * vAlpha;
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(uColor, alpha);
        }
      `
    });

    this.particles = new THREE.Points(geometry, material);
    this.particleMaxCount = count;
    this.scene.add(this.particles);
  }

  setParticleDensity(factor = 1.0) {
    if (!this.particles || !this.particles.geometry) return;
    const clamped = Math.max(0.2, Math.min(1.0, factor));
    this.particles.geometry.setDrawRange(0, Math.floor((this.particleMaxCount || 240) * clamped));
  }

  async preloadAtmosphereAssets() {
    const birdPaths = [
      'assets/models/Parrot.glb',
      'assets/models/Flamingo.glb',
      'assets/models/Stork.glb'
    ];
    const rockPaths = [
      'assets/models/ph_boulder_01/model.gltf',
      'assets/models/space-kit/rock_largeA.glb',
      'assets/models/space-kit/rock_largeB.glb'
    ];
    const industrialPaths = [
      'assets/models/city-kit-industrial/building-a.glb',
      'assets/models/city-kit-industrial/building-c.glb',
      'assets/models/city-kit-industrial/building-f.glb',
      'assets/models/city-kit-industrial/building-k.glb',
      'assets/models/city-kit-industrial/chimney-large.glb',
      'assets/models/city-kit-industrial/detail-tank-large.glb'
    ];
    const spacePaths = [
      'assets/models/space-kit/hangar_largeA.glb',
      'assets/models/space-kit/hangar_roundB.glb',
      'assets/models/space-kit/rocket_baseB.glb',
      'assets/models/space-kit/craft_speederA.glb',
      'assets/models/space-kit/rock_crystalsLargeA.glb'
    ];

    const allPaths = [...birdPaths, ...rockPaths, ...industrialPaths, ...spacePaths];
    const results = await Promise.allSettled(allPaths.map(p => loadGLB(p)));

    let birdIndex = 0;
    let rockIndex = 0;
    let indIndex = 0;
    let spaceIndex = 0;

    for (let i = 0; i < results.length; i++) {
      const res = results[i];
      if (res.status !== 'fulfilled' || !res.value) continue;
      const glb = res.value;

      if (i < birdPaths.length) {
        for (let bIdx = 0; bIdx < 2; bIdx++) {
          const bird = glb.scene.clone();
          bird.traverse((c) => { if (c.isMesh) c.castShadow = false; });
          bird.scale.setScalar(0.032 + Math.random() * 0.013);
          bird.position.set(-22 + Math.random() * 44, 14 + Math.random() * 10, -Math.random() * 50);

          const mixer = new THREE.AnimationMixer(bird);
          if (glb.animations && glb.animations.length > 0) {
            const action = mixer.clipAction(glb.animations[0]);
            action.play();
            mixer.setTime(bIdx * 0.45 + i * 0.2);
          }

          this.birds.push(bird);
          this.birdMixers.push(mixer);
          this.scene.add(bird);
        }
        birdIndex++;
      } else if (i < birdPaths.length + rockPaths.length) {
        this.rockAssets.push(glb);
        rockIndex++;
      } else if (i < birdPaths.length + rockPaths.length + industrialPaths.length) {
        this.industrialAssets.push(glb);
        indIndex++;
      } else {
        this.spaceAssets.push(glb);
        spaceIndex++;
      }
    }

    if (this.rockAssets.length > 0) {
      this.rebuildRocks();
    }
    if (this.worldId === 'magma' || this.worldId === 'neon') {
      this.applyWorld({ id: this.worldId });
    }
  }

  rebuildRocks() {
    this.rockChunks.forEach(chunk => {
      if (chunk.parent) chunk.parent.remove(chunk);
    });
    this.rockChunks = [];

    if (this.rockAssets.length === 0) return;

    for (let i = 0; i < 14; i++) {
      const asset = this.rockAssets[i % this.rockAssets.length];
      const rock = (asset.scene || asset).clone();
      rock.traverse((c) => { if (c.isMesh) c.castShadow = false; });
      rock.scale.setScalar(2.4 + (i % 3) * 0.9);
      
      const side = i % 2 === 0 ? 1 : -1;
      rock.position.x = side * (32 + (i % 3) * 12);
      rock.position.y = -4.2;
      rock.position.z = -i * 20;
      
      rock.userData.baseOffset = i * 20;
      rock.userData.loopSpan = 280;
      
      this.rockChunks.push(rock);
      this.scene.add(rock);
    }
  }

  applyWorld(world) {
    this.worldId = world.id;

    if (this.particles) {
      const mat = this.particles.material;
      switch (world.id) {
        case 'ocean':
          mat.uniforms.uColor.value.setHex(0xa5f3fc);
          mat.uniforms.uSpeedY.value = 0.6;
          mat.uniforms.uSize.value = 22;
          break;
        case 'skyline':
          mat.uniforms.uColor.value.setHex(0xfde68a);
          mat.uniforms.uSpeedY.value = 0.9;
          mat.uniforms.uSize.value = 20;
          break;
        case 'magma':
          mat.uniforms.uColor.value.setHex(0xff6d00);
          mat.uniforms.uSpeedY.value = 4.2;
          mat.uniforms.uSize.value = 28;
          break;
        case 'neon':
          mat.uniforms.uColor.value.setHex(0xe879f9);
          mat.uniforms.uSpeedY.value = 1.6;
          mat.uniforms.uSize.value = 25;
          break;
      }
    }

    this.sceneryExtra.forEach(obj => {
      if (obj.parent) obj.parent.remove(obj);
    });
    this.sceneryExtra = [];

    let assetsToUse = [];
    if (world.id === 'magma') {
      assetsToUse = this.industrialAssets;
    } else if (world.id === 'neon') {
      assetsToUse = this.spaceAssets;
    }

    if (assetsToUse.length > 0) {
      for (let i = 0; i < 16; i++) {
        const asset = assetsToUse[i % assetsToUse.length];
        const obj = (asset.scene || asset).clone();
        obj.traverse((c) => { if (c.isMesh) c.castShadow = false; });
        obj.scale.setScalar(world.id === 'neon' ? 2.4 : 4.2);

        if (world.id === 'magma') {
          obj.traverse(child => {
            if (child.isMesh && child.material) {
              child.material = child.material.clone();
              child.material.color.setHex(0x222222);
              child.material.emissive.setHex(0xff4500);
              child.material.emissiveIntensity = 0.5;
            }
          });
        } else if (world.id === 'neon') {
          obj.traverse(child => {
            if (child.isMesh && child.material) {
              child.material = child.material.clone();
              child.material.color.setHex(0x1a1a3a);
              child.material.emissive.setHex(0x00ffff);
              child.material.emissiveIntensity = 0.8;
            }
          });
        }

        const side = i % 2 === 0 ? 1 : -1;
        obj.position.x = side * (14 + (i % 2) * 5);
        obj.position.y = 0;
        obj.position.z = -i * 17.5;
        
        obj.userData.baseOffset = i * 17.5;
        obj.userData.loopSpan = 280;
        
        this.sceneryExtra.push(obj);
        this.scene.add(obj);
      }
    }
  }

  update(playerDist, dt) {
    this.time += dt;

    if (this.particles) {
      this.particles.material.uniforms.uTime.value = this.time;
      this.particles.material.uniforms.uPlayerDist.value = playerDist;
    }

    const updateLoopObject = (obj) => {
      const baseOffset = obj.userData.baseOffset;
      const loopSpan = obj.userData.loopSpan;
      let rel = baseOffset - playerDist;
      rel = rel % loopSpan;
      if (rel < 0) rel += loopSpan;
      obj.position.z = -(playerDist + rel - 26);
    };

    this.rockChunks.forEach(updateLoopObject);
    this.sceneryExtra.forEach(updateLoopObject);

    for (let i = 0; i < this.birds.length; i++) {
      const bird = this.birds[i];
      const mixer = this.birdMixers[i];
      
      if (mixer) mixer.update(dt);
      
      const t = this.time * 0.5 + i * 1.3;
      bird.position.z = -playerDist - 10 - (i * 5) + Math.sin(t) * 2;
      bird.position.x = Math.sin(t * 0.7 + i) * 15;
      bird.position.y = 13 + Math.sin(t * 0.5 + i * 2) * 5;
      bird.rotation.y = Math.cos(t * 0.7 + i) * 0.2;
    }
  }

  updateCameraFeel(camera, dirLight, playerX, targetX, playerDist, overdriveTimer, dt) {
    const targetBank = (playerX - targetX) * 0.032;
    camera.rotation.z += (targetBank - camera.rotation.z) * Math.min(1, dt * 5);

    const targetFov = overdriveTimer > 0 ? 61 : 52;
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 4);
      camera.updateProjectionMatrix();
    }

    dirLight.position.set(playerX + 18, 32, -playerDist + 14);
    dirLight.target.position.set(playerX, 0, -playerDist - 22);
    dirLight.target.updateMatrixWorld();
  }
}
