import * as THREE from 'three';

const vertexShader = `
uniform float uTime;
uniform float uPlayerDist;
uniform float uWorldMode;

varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vWorldPos;

void main() {
    vUv = uv;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vec2 worldXZ = worldPos.xz;

    float ampScale = (uWorldMode > 2.5) ? 0.35 : 1.0;
    float wave1 = sin(worldXZ.x * 0.45 + uTime * 2.1) * cos(worldXZ.y * 0.35 - uTime * 1.7) * 0.24;
    float wave2 = sin(worldXZ.x * 0.8 - uTime * 1.3) * sin(worldXZ.y * 0.6 + uTime * 1.9) * 0.12;
    float displacement = (wave1 + wave2) * ampScale;

    float dx = cos(worldXZ.x * 0.45 + uTime * 2.1) * cos(worldXZ.y * 0.35 - uTime * 1.7) * 0.24 * 0.45
                 + cos(worldXZ.x * 0.8 - uTime * 1.3) * sin(worldXZ.y * 0.6 + uTime * 1.9) * 0.12 * 0.8;
    float dy = -sin(worldXZ.x * 0.45 + uTime * 2.1) * sin(worldXZ.y * 0.35 - uTime * 1.7) * 0.24 * 0.35
                 + cos(worldXZ.x * 0.8 - uTime * 1.3) * cos(worldXZ.y * 0.6 + uTime * 1.9) * 0.12 * 0.6;

    vNormal = normalize(vec3(-dx, 1.0, -dy));
    vec4 displacedWorld = modelMatrix * vec4(position + vec3(0.0, 0.0, displacement), 1.0);
    vWorldPos = displacedWorld.xyz;

    gl_Position = projectionMatrix * viewMatrix * displacedWorld;
}
`;

const fragmentShader = `
uniform float uTime;
uniform float uPlayerDist;
uniform float uWorldMode;
uniform vec3 uColorDeep;
uniform vec3 uColorShallow;
uniform vec3 uGlowColor;

varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vWorldPos;

float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);
    vec2 worldXZ = vWorldPos.xz;

    vec3 color = vec3(0.0);

    if (uWorldMode < 1.5) {
        float caustics = noise(worldXZ * 0.8 + uTime * 0.5) * 0.5 + noise(worldXZ * 1.6 - uTime * 0.3) * 0.5;
        vec3 baseColor = mix(uColorDeep, uColorShallow, caustics * 0.6 + fresnel * 0.4);
        
        vec3 sunDir = normalize(vec3(0.5, 1.0, 0.3));
        vec3 R = reflect(-sunDir, N);
        float spec = pow(max(dot(R, V), 0.0), 48.0);
        baseColor += vec3(1.0, 0.95, 0.8) * spec * 0.8;
        
        float foam = smoothstep(9.2, 6.2, abs(vWorldPos.x));
        float foamAnim = noise(worldXZ * 2.0 + uTime * 2.0) * 0.5 + 0.5;
        baseColor = mix(baseColor, vec3(0.9, 0.95, 1.0), foam * foamAnim * 0.6);
        
        color = baseColor;
    } else if (uWorldMode < 2.5) {
        float n = noise(worldXZ * 0.5 + uTime * 0.2);
        float crack = smoothstep(0.45, 0.55, n);
        vec3 crust = mix(vec3(0.1, 0.08, 0.08), vec3(0.05, 0.04, 0.04), n);
        
        float pulse = 0.5 + 0.5 * sin(uTime * 3.0 + worldXZ.x * 0.5);
        vec3 magma = mix(vec3(1.0, 0.33, 0.0), vec3(0.99, 0.88, 0.28), pulse);
        vec3 baseColor = mix(crust, magma, crack * 0.8);
        
        float heat = smoothstep(8.5, 0.0, abs(vWorldPos.x));
        baseColor += vec3(1.0, 0.2, 0.0) * heat * 0.4;
        
        color = baseColor;
    } else {
        vec3 base = uColorDeep;
        float gridX = fract(worldXZ.x * 0.35);
        float gridY = fract(worldXZ.y * 0.35);
        float lineX = smoothstep(0.0, 0.05, gridX) * smoothstep(0.1, 0.05, gridX);
        float lineY = smoothstep(0.0, 0.05, gridY) * smoothstep(0.1, 0.05, gridY);
        float grid = max(lineX, lineY);
        
        float scan = fract(worldXZ.y * 0.08 - uTime * 2.2);
        float scanWave = smoothstep(0.0, 0.1, scan) * smoothstep(0.2, 0.1, scan);
        
        vec3 neonColor = uGlowColor;
        color = base + neonColor * grid * 0.8 + neonColor * scanWave * 0.5;
        color += neonColor * fresnel * 0.3;
    }

    gl_FragColor = vec4(color, 1.0);
}
`;

export function createAnimatedSurfaceMaterial(worldId = 'ocean') {
    const uniforms = {
        uTime: { value: 0 },
        uPlayerDist: { value: 0 },
        uWorldMode: { value: 0 },
        uColorDeep: { value: new THREE.Color(0x0369a1) },
        uColorShallow: { value: new THREE.Color(0x22d3ee) },
        uGlowColor: { value: new THREE.Color(0x7dd3fc) }
    };

    const material = new THREE.ShaderMaterial({
        uniforms: uniforms,
        vertexShader: vertexShader,
        fragmentShader: fragmentShader,
        transparent: false,
        side: THREE.DoubleSide
    });

    updateAnimatedSurface(material, 0, 0, worldId);
    return material;
}

export function updateAnimatedSurface(mat, time, playerDist, worldId) {
    if (!mat || !mat.uniforms) return;

    mat.uniforms.uTime.value = time;
    mat.uniforms.uPlayerDist.value = playerDist;

    switch (worldId) {
        case 'ocean':
            mat.uniforms.uWorldMode.value = 0;
            mat.uniforms.uColorDeep.value.setHex(0x035388);
            mat.uniforms.uColorShallow.value.setHex(0x06b6d4);
            mat.uniforms.uGlowColor.value.setHex(0xa5f3fc);
            break;
        case 'skyline':
            mat.uniforms.uWorldMode.value = 1;
            mat.uniforms.uColorDeep.value.setHex(0x0284c7);
            mat.uniforms.uColorShallow.value.setHex(0x38bdf8);
            mat.uniforms.uGlowColor.value.setHex(0xfde68a);
            break;
        case 'magma':
            mat.uniforms.uWorldMode.value = 2;
            mat.uniforms.uColorDeep.value.setHex(0x1c1917);
            mat.uniforms.uColorShallow.value.setHex(0xd97706);
            mat.uniforms.uGlowColor.value.setHex(0xff5722);
            break;
        case 'neon':
            mat.uniforms.uWorldMode.value = 3;
            mat.uniforms.uColorDeep.value.setHex(0x07021a);
            mat.uniforms.uColorShallow.value.setHex(0x7e22ce);
            mat.uniforms.uGlowColor.value.setHex(0xe879f9);
            break;
        default:
            break;
    }
}
