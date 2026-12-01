// src/character_loader.js

import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const loader = new GLTFLoader();
const models = {
  soldier: null,
  xbot: null,
  robotExpressive: null,
};

const objectPool = {
  soldier: [],
  xbot: [],
  robotExpressive: [],
};

const animations = {
  soldier: {
    walk: null,
    run: null,
  },
  xbot: {
    walk: null,
    run: null,
  },
  robotExpressive: {
    running: null,
    punch: null,
  },
};

export class CharacterRigManager {
  constructor() {
    this.mixer = new THREE.AnimationMixer();
  }

  async preload() {
    const loadModel = async (key, path) => {
      const gltf = await loader.loadAsync(path);
      models[key] = gltf.scene;
      animations[key] = gltf.animations.reduce((acc, clip) => {
        acc[clip.name.toLowerCase()] = clip;
        return acc;
      }, {});
    };

    await Promise.all([
      loadModel('soldier', 'assets/models/Soldier.glb'),
      loadModel('xbot', 'assets/models/Xbot.glb'),
      loadModel('robotExpressive', 'assets/models/RobotExpressive.glb'),
    ]);
  }

  spawnTrooper(rank = 1, skinColor = 0x2288ff) {
    const modelKey = rank === 1 ? 'soldier' : 'xbot';
    let clone;
    if (objectPool[modelKey].length > 0) {
      clone = objectPool[modelKey].pop();
    } else {
      clone = SkeletonUtils.clone(models[modelKey]);
    }

    const mixer = new THREE.AnimationMixer(clone);
    const runClip = animations[modelKey].run;
    const action = mixer.clipAction(runClip);
    action.play();

    clone.scale.setScalar(0.5);
    clone.position.set(0, 0, 0);

    // Apply skin color if applicable
    if (modelKey === 'soldier') {
      clone.traverse((child) => {
        if (child.isMesh) {
          child.material.color.set(skinColor);
        }
      });
    }

    this.mixer = mixer;
    return clone;
  }

  spawnChampion() {
    let clone;
    if (objectPool.robotExpressive.length > 0) {
      clone = objectPool.robotExpressive.pop();
    } else {
      clone = SkeletonUtils.clone(models.robotExpressive);
    }

    const mixer = new THREE.AnimationMixer(clone);
    const runningClip = animations.robotExpressive.running;
    const action = mixer.clipAction(runningClip);
    action.play();

    clone.scale.setScalar(2);
    clone.position.set(0, 0, 0);

    this.mixer = mixer;
    return clone;
  }

  update(dt) {
    this.mixer.update(dt);
  }
}