import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';

const glbCache = new Map();
const hdriCache = new Map();
const loader = new GLTFLoader();

export async function loadGLB(url) {
    if (glbCache.has(url)) return glbCache.get(url);
    try {
        const gltf = await loader.loadAsync(url);
        gltf.scene.traverse((child) => {
            if (child.isMesh) {
                child.castShadow = true;
                child.receiveShadow = true;
                const mats = Array.isArray(child.material) ? child.material : [child.material];
                mats.forEach((m) => {
                    if (!m) return;
                    ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap'].forEach((k) => {
                        if (m[k]) m[k].anisotropy = 8;
                    });
                });
            }
        });
        const entry = { scene: gltf.scene, animations: gltf.animations };
        glbCache.set(url, entry);
        return entry;
    } catch (e) {
        console.error(`Failed to load GLB: ${url}`, e);
        return null;
    }
}

export async function preloadCoreModels() {
    const urls = [
        'assets/models/Soldier.glb',
        'assets/models/RobotExpressive.glb',
        'assets/models/Xbot.glb',
        'assets/models/Fox.glb'
    ];
    return Promise.allSettled(urls.map(url => loadGLB(url)));
}

export function spawnRiggedModel(url, opts = {}) {
    const entry = glbCache.get(url);
    if (!entry) return null;

    const root = SkeletonUtils.clone(entry.scene);
    const scale = opts.scale ?? 1;
    const rotationY = opts.rotationY ?? Math.PI;
    root.scale.set(scale, scale, scale);
    root.rotation.y = rotationY;

    if (opts.tintHex) {
        const color = new THREE.Color(opts.tintHex);
        const tintStrength = opts.tintStrength ?? 0.55;
        root.traverse((child) => {
            if (!child.isMesh || !child.material) return;
            const mats = Array.isArray(child.material)
                ? child.material.map((m) => m.clone())
                : [child.material.clone()];
            mats.forEach((m) => {
                if (m.color) m.color.lerp(color, tintStrength);
                if (m.emissive) m.emissive.copy(color).multiplyScalar(0.18);
                if (m.envMapIntensity !== undefined) m.envMapIntensity = 1.35;
            });
            child.material = Array.isArray(child.material) ? mats : mats[0];
        });
    }

    const mixer = new THREE.AnimationMixer(root);
    const pattern = opts.clipPattern || /run|sprint|gallop|walk/i;
    let action = null;

    if (entry.animations && entry.animations.length > 0) {
        const clip = entry.animations.find((a) => pattern.test(a.name)) || entry.animations[0];
        action = mixer.clipAction(clip);
        action.play();
    }

    const playClip = (patternOrRegex, fade = 0.2) => {
        if (!entry.animations || !entry.animations.length) return;
        const regex = patternOrRegex instanceof RegExp ? patternOrRegex : new RegExp(patternOrRegex, 'i');
        const nextClip = entry.animations.find((a) => regex.test(a.name));
        if (nextClip && action?.getClip() !== nextClip) {
            const nextAction = mixer.clipAction(nextClip);
            nextAction.reset().play();
            if (action) nextAction.crossFadeFrom(action, fade, true);
            action = nextAction;
        }
    };

    return { root, mixer, action, animations: entry.animations, playClip };
}

export async function loadHDRIEnv(renderer, url) {
    if (hdriCache.has(url)) return hdriCache.get(url);
    try {
        const rgbe = new RGBELoader();
        rgbe.setDataType(THREE.HalfFloatType);
        const texture = await rgbe.loadAsync(url);
        texture.mapping = THREE.EquirectangularReflectionMapping;

        const pmremGenerator = new THREE.PMREMGenerator(renderer);
        pmremGenerator.compileEquirectangularShader();
        const envMap = pmremGenerator.fromEquirectangular(texture).texture;
        pmremGenerator.dispose();

        const result = { envTex: envMap, bgTex: texture };
        hdriCache.set(url, result);
        return result;
    } catch (e) {
        console.error(`Failed to load HDRI: ${url}`, e);
        return null;
    }
}
