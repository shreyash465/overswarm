import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

export function createPostFX(renderer, scene, camera) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.floor(window.innerWidth * dpr));
    const height = Math.max(1, Math.floor(window.innerHeight * dpr));

    const renderTarget = new THREE.WebGLRenderTarget(
        width,
        height,
        {
            type: THREE.HalfFloatType,
            samples: renderer.capabilities.isWebGL2 ? 4 : 0,
        }
    );

    const composer = new EffectComposer(renderer, renderTarget);

    const renderPass = new RenderPass(scene, camera);
    composer.addPass(renderPass);

    const bloomPass = new UnrealBloomPass(
        new THREE.Vector2(width, height),
        0.24,
        0.42,
        0.88
    );
    composer.addPass(bloomPass);

    const outputPass = new OutputPass();
    composer.addPass(outputPass);

    let baseStrength = 0.24;
    let extraStrength = 0;

    return {
        setWorldBloom(worldId) {
            if (worldId === 'neon') {
                baseStrength = 0.44;
            } else if (worldId === 'magma') {
                baseStrength = 0.34;
            } else {
                baseStrength = 0.22;
            }
            bloomPass.strength = baseStrength + extraStrength;
        },
        kickBloom(amount) {
            extraStrength = Math.min(0.45, Math.max(extraStrength, amount));
            bloomPass.strength = baseStrength + extraStrength;
        },
        resize(width, height) {
            composer.setSize(width, height);
            bloomPass.setSize(width, height);
        },
        render(dt) {
            extraStrength = Math.max(0, extraStrength - dt * 2.5);
            bloomPass.strength = baseStrength + extraStrength;

            try {
                composer.render();
            } catch (e) {
                renderer.render(scene, camera);
            }
        }
    };
}
