import * as THREE from 'three';
import { loadGLB, spawnRiggedModel } from './assets3d.js';

export class EntityUpgrader {
  constructor() {
    this.ready = false;
    this.models = {};
    this.enemyMixers = [];
    this.spinningPickups = [];
  }

  async preloadAll() {
    const tasks = [
      loadGLB('assets/models/ph_Barrel_01/model.gltf').then(r => { this.models.barrel = r; }),
      loadGLB('assets/models/ph_ammo_box/model.gltf').then(r => { this.models.ammoBox = r; }),
      loadGLB('assets/models/ph_concrete_road_barrier/model.gltf').then(r => { this.models.barrier = r; }),
      loadGLB('assets/models/ph_cannon_01/model.gltf').then(r => { this.models.cannon = r; }),
      loadGLB('assets/models/DamagedHelmet.glb').then(r => { this.models.helmet = r; }),
      loadGLB('assets/models/PrimaryIonDrive.glb').then(r => { this.models.ionDrive = r; }),
      loadGLB('assets/models/Michelle.glb'),
      loadGLB('assets/models/space-kit/hangar_largeA.glb').then(r => { this.models.fortress = r; })
    ];

    await Promise.allSettled(tasks);
    this.ready = true;
  }

  upgradeTrooperPools(app) {
    if (!app || !app.trooperMeshes) return;

    const troopers = app.trooperMeshes.slice(0, 14);
    for (let i = 0; i < troopers.length; i++) {
      const grp = troopers[i];
      if (grp.userData.v3Upgraded) continue;

      let url, opts;
      if (i === 0) {
        url = 'assets/models/Soldier.glb';
        opts = { scale: 1.08, tintHex: 0x00e5ff };
      } else if (i % 4 === 2) {
        url = 'assets/models/Xbot.glb';
        opts = { scale: 0.94, rotationY: Math.PI, tintHex: 0x38bdf8 };
      } else if (i % 4 === 0) {
        url = 'assets/models/Michelle.glb';
        opts = { scale: 0.94, rotationY: Math.PI, tintHex: 0x22d3ee };
      } else {
        url = 'assets/models/Soldier.glb';
        opts = { scale: 0.94, tintHex: 0x0ea5e9 };
      }

      const rig = spawnRiggedModel(url, opts);
      if (rig && rig.root) {
        rig.root.traverse((c) => { if (c.isMesh) c.castShadow = (i < 8); });
        grp.children.forEach(child => {
          if (child.isMesh) child.visible = false;
        });
        grp.add(rig.root);
        grp.userData.rigMixer = rig.mixer;
        grp.userData.v3Upgraded = true;
        if (rig.mixer && rig.mixer.setTime) {
          rig.mixer.setTime(i * 0.11);
        }
      }
    }

    if (app.championMeshes) {
      for (const grp of app.championMeshes) {
        if (grp.userData.v3Upgraded) continue;

        const rig = spawnRiggedModel('assets/models/RobotExpressive.glb', {
          scale: 0.72,
          rotationY: Math.PI,
          tintHex: 0xfacc15,
          tintStrength: 0.65,
          clipPattern: /running/i
        });

        if (rig && rig.root) {
          const ringGeo = new THREE.RingGeometry(0.95, 1.32, 24);
          const ringMat = new THREE.MeshBasicMaterial({
            color: 0xfde047,
            transparent: true,
            opacity: 0.7,
            side: THREE.DoubleSide
          });
          const aura = new THREE.Mesh(ringGeo, ringMat);
          aura.rotation.x = -Math.PI / 2;
          aura.position.y = 0.05;

          grp.children.forEach(child => {
            if (child.isMesh) child.visible = false;
          });
          grp.add(rig.root);
          grp.add(aura);
          grp.userData.rigMixer = rig.mixer;
          grp.userData.v3Upgraded = true;
        }
      }
    }
  }

  upgradeLevelVisuals(app) {
    this.enemyMixers = [];
    this.spinningPickups = [];
    if (!app) return;

    if (this.models.barrel && app.barrelVisuals) {
      for (const bv of app.barrelVisuals) {
        if (!bv.grp) continue;
        bv.grp.children.forEach(c => { if (c.isMesh) c.visible = false; });
        const clone = this.models.barrel.scene.clone();
        const box = new THREE.Box3().setFromObject(clone);
        const size = box.getSize(new THREE.Vector3());
        const height = size.y || 1;
        const scale = 1.85 / height;
        clone.scale.setScalar(scale);
        clone.position.y = -0.88;
        clone.traverse(child => {
          if (child.isMesh) {
            child.castShadow = false;
            if (child.material) {
              child.material = child.material.clone();
              child.material.emissive = new THREE.Color(0xff4500);
              child.material.emissiveIntensity = 0.15;
            }
          }
        });
        bv.grp.add(clone);
      }
    }

    if (this.models.ammoBox && app.crateVisuals) {
      for (const cv of app.crateVisuals) {
        if (!cv.mesh) continue;
        if (cv.mesh.children[0]) cv.mesh.children[0].visible = false;
        
        const clone = this.models.ammoBox.scene.clone();
        const box = new THREE.Box3().setFromObject(clone);
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const scale = 2.25 / maxDim;
        clone.scale.setScalar(scale);
        clone.position.set(0, 0, 0);
        
        const tintHex = cv.data && cv.data.reward === 'weapon' ? 0xc084fc : 0xfacc15;
        clone.traverse(child => {
          if (child.isMesh) {
            child.castShadow = false;
            if (child.material) {
              child.material = child.material.clone();
              child.material.color.lerp(new THREE.Color(tintHex), 0.35);
            }
          }
        });
        cv.mesh.add(clone);
      }
    }

    if (this.models.barrier && app.obstacleVisuals) {
      for (const ov of app.obstacleVisuals) {
        if (!ov.grp) continue;
        ov.grp.children.forEach(c => { if (c.isMesh) c.visible = false; });
        const clone = this.models.barrier.scene.clone();
        const box = new THREE.Box3().setFromObject(clone);
        const size = box.getSize(new THREE.Vector3());
        const width = size.x || 1;
        const targetWidth = ov.data.radius * 2.1;
        const scale = targetWidth / width;
        clone.scale.setScalar(scale);
        clone.traverse(c => { if (c.isMesh) c.castShadow = false; });
        clone.position.y = 0;
        ov.grp.add(clone);
      }
    }

    if (this.models.helmet && app.pickupVisuals) {
      for (const pv of app.pickupVisuals) {
        if (!pv.core) continue;
        pv.core.visible = false;
        const clone = this.models.helmet.scene.clone();
        clone.traverse(c => { if (c.isMesh) c.castShadow = false; });
        const box = new THREE.Box3().setFromObject(clone);
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const scale = 0.68 / maxDim;
        clone.scale.setScalar(scale);
        clone.position.copy(pv.core.position);
        pv.core.parent.add(clone);
        this.spinningPickups.push(clone);
      }
    }

    if (app.enemyVisuals) {
      for (const ev of app.enemyVisuals) {
        if (ev.data.type === 'fortress' && this.models.cannon) {
          const clone = this.models.cannon.scene.clone();
          clone.traverse(c => { if (c.isMesh) c.castShadow = false; });
          const box = new THREE.Box3().setFromObject(clone);
          const size = box.getSize(new THREE.Vector3());
          const width = size.x || 1;
          const scale = 2.2 / width;
          clone.scale.setScalar(scale);
          clone.position.y = 3.45;
          clone.rotation.y = Math.PI;
          ev.grp.add(clone);
        } else if (ev.data.type === 'boss') {
          const rig = spawnRiggedModel('assets/models/RobotExpressive.glb', {
            scale: 2.05,
            rotationY: 0,
            tintHex: 0xdc2626,
            tintStrength: 0.72,
            clipPattern: /idle|running|punch/i
          });
          if (rig && rig.root && ev.units && ev.units[0]) {
            const unit = ev.units[0];
            unit.children.forEach(c => { if (c.isMesh) c.visible = false; });
            unit.add(rig.root);
            
            if (this.models.helmet) {
              const crown = this.models.helmet.scene.clone();
              const box = new THREE.Box3().setFromObject(crown);
              const size = box.getSize(new THREE.Vector3());
              const maxDim = Math.max(size.x, size.y, size.z) || 1;
              const scale = 1.5 / maxDim;
              crown.scale.setScalar(scale);
              crown.position.y = 7.4;
              unit.add(crown);
            }
            
            this.enemyMixers.push({
              mixer: rig.mixer,
              grp: ev.grp,
              activeCheck: () => ev.active
            });
          }
        } else if (ev.data.type === 'enemy' || ev.data.type === 'brute') {
          const units = ev.units || [];
          const count = Math.min(6, units.length);
          const isBrute = ev.data.type === 'brute';
          const scale = isBrute ? 1.55 : 0.92;
          const tintHex = isBrute ? 0x16a34a : 0xef4444;
          
          for (let j = 0; j < count; j++) {
            const unit = units[j];
            if (!unit) continue;
            const rig = spawnRiggedModel('assets/models/Xbot.glb', {
              scale: scale,
              rotationY: 0,
              tintHex: tintHex,
              clipPattern: /run|walk/i
            });
            if (rig && rig.root) {
              rig.root.traverse(c => { if (c.isMesh) c.castShadow = false; });
              unit.children.forEach(c => { if (c.isMesh) c.visible = false; });
              unit.add(rig.root);
              this.enemyMixers.push({
                mixer: rig.mixer,
                grp: ev.grp,
                ev
              });
            }
          }
        }
      }
    }
  }

  updateMixers(dt, playerDist = null) {
    for (const item of this.enemyMixers) {
      if (item.grp && item.grp.visible && item.grp.parent) {
        if (playerDist !== null && item.ev && Math.abs((item.ev.curDist || 0) - playerDist) > 65) {
          continue;
        }
        if (item.mixer && item.mixer.update) {
          item.mixer.update(dt);
        }
      }
    }
    for (const mesh of this.spinningPickups) {
      if (mesh) {
        mesh.rotation.y += dt * 2.4;
      }
    }
  }
}
