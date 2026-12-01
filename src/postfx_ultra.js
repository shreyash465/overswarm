import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

const CinematicGradeShader = {
    uniforms: {
        tDiffuse: { value: null },
        uVignette: { value: 0.24 },
        uChromatic: { value: 0.0 },
        uSaturation: { value: 1.18 },
        uContrast: { value: 1.05 },
        uHitFlash: { value: 0.0 }
    },
    vertexShader: `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `,
    fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform float uVignette;
        uniform float uChromatic;
        uniform float uSaturation;
        uniform float uContrast;
        uniform float uHitFlash;
        varying vec2 vUv;

        void main() {
            vec2 dir = vUv - 0.5;
            float dist = length(dir);
            vec2 offset = dir * uChromatic * dist;

            float r = texture2D(tDiffuse, vUv + offset).r;
            float g = texture2D(tDiffuse, vUv).g;
            float b = texture2D(tDiffuse, vUv - offset).b;
            vec3 col = vec3(r, g, b);

            col = (col - 0.5) * uContrast + 0.5;

            float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
            col = mix(vec3(lum), col, uSaturation);

            vec3 flashColor = vec3(1.0, 0.88, 0.65);
            col = mix(col, flashColor, uHitFlash * 0.28);

            float vignette = 1.0 - smoothstep(0.45, 0.95, dist) * uVignette;
            col *= vignette;

            col = clamp(col, 0.0, 1.0);
            gl_FragColor = vec4(col, 1.0);
        }
    `
};

export function createUltraPostFX(renderer, scene, camera) {
    const isWebGL2 = renderer.capabilities.isWebGL2;
    const isMobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent || '');
    const samples = isMobile ? 0 : (isWebGL2 ? 2 : 0);
    
    const renderTarget = new THREE.WebGLRenderTarget(
        renderer.domElement.width,
        renderer.domElement.height,
        {
            type: THREE.HalfFloatType,
            samples: samples
        }
    );

    const composer = new EffectComposer(renderer, renderTarget);
    
    const renderPass = new RenderPass(scene, camera);
    composer.addPass(renderPass);

    const bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(1, renderer.domElement.width >> 1), Math.max(1, renderer.domElement.height >> 1)),
        0.14,
        0.40,
        0.95
    );
    composer.addPass(bloomPass);

    const gradePass = new ShaderPass(CinematicGradeShader);
    composer.addPass(gradePass);

    const outputPass = new OutputPass();
    composer.addPass(outputPass);

    let baseStrength = 0.14;
    let extraStrength = 0;
    let overdriveNorm = 0;
    let hitFlash = 0;

    return {
        setWorldBloom(worldId) {
            switch (worldId) {
                case 'neon':
                    baseStrength = 0.28;
                    gradePass.uniforms.uSaturation.value = 1.24;
                    break;
                case 'magma':
                    baseStrength = 0.22;
                    gradePass.uniforms.uSaturation.value = 1.20;
                    break;
                case 'skyline':
                    baseStrength = 0.14;
                    gradePass.uniforms.uSaturation.value = 1.15;
                    break;
                default:
                    baseStrength = 0.13;
                    gradePass.uniforms.uSaturation.value = 1.16;
                    break;
            }
        },
        setOverdrive(norm) {
            overdriveNorm = Math.max(0, Math.min(1, norm));
        },
        kickBloom(amount) {
            extraStrength = Math.min(0.45, Math.max(extraStrength, amount));
        },
        kickHitFlash(amount) {
            hitFlash = Math.min(1.0, Math.max(hitFlash, amount));
        },
        resize(width, height) {
            composer.setSize(width, height);
            bloomPass.setSize(Math.max(1, width >> 1), Math.max(1, height >> 1));
        },
        render(dt) {
            extraStrength = Math.max(0, extraStrength - dt * 0.5);
            hitFlash = Math.max(0, hitFlash - dt * 2.0);

            bloomPass.strength = baseStrength + extraStrength;
            gradePass.uniforms.uChromatic.value = overdriveNorm * 0.0045;
            gradePass.uniforms.uHitFlash.value = hitFlash;

            try {
                composer.render();
            } catch (e) {
                renderer.render(scene, camera);
            }
        }
    };
}
