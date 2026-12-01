import * as THREE from 'three';

// Shared Geometries
const GEO_TORSO = new THREE.CapsuleGeometry(0.21, 0.28, 6, 12);
const GEO_VEST = new THREE.BoxGeometry(0.36, 0.26, 0.28);
const GEO_JETPACK = new THREE.BoxGeometry(0.24, 0.28, 0.16);
const GEO_HEAD = new THREE.SphereGeometry(0.20, 14, 12);
const GEO_VISOR = new THREE.BoxGeometry(0.22, 0.06, 0.12);
const GEO_LEG = new THREE.CapsuleGeometry(0.075, 0.24, 6, 10);
const GEO_BOOT = new THREE.BoxGeometry(0.12, 0.12, 0.22);
const GEO_ARM = new THREE.CapsuleGeometry(0.05, 0.22, 4, 8);
const GEO_GUN_BARREL = new THREE.CylinderGeometry(0.03, 0.03, 0.5, 8);
const GEO_GUN_BODY = new THREE.BoxGeometry(0.08, 0.12, 0.35);
const GEO_PALEDRON = new THREE.SphereGeometry(0.1, 8, 6);

// Shared Materials
const MAT_TORSO = new THREE.MeshPhysicalMaterial({ color: 0x0ea5e9, roughness: 0.18, metalness: 0.25, clearcoat: 0.9 });
const MAT_VEST = new THREE.MeshPhysicalMaterial({ color: 0xf8fafc, roughness: 0.28, metalness: 0.15, clearcoat: 0.6 });
const MAT_JETPACK = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35, metalness: 0.45 });
const MAT_HEAD = new THREE.MeshPhysicalMaterial({ color: 0x0284c7, roughness: 0.16, metalness: 0.3, clearcoat: 0.95 });
const MAT_VISOR = new THREE.MeshStandardMaterial({ color: 0x67e8f9, emissive: 0x00f0ff, emissiveIntensity: 1.8 });
const MAT_LEG = new THREE.MeshPhysicalMaterial({ color: 0x0369a1, roughness: 0.25, metalness: 0.3, clearcoat: 0.7 });
const MAT_BOOT = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5, metalness: 0.4 });
const MAT_ARM = new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, roughness: 0.22, metalness: 0.25, clearcoat: 0.8 });
const MAT_GUN = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.25, metalness: 0.85 });

// Champion Materials
const MAT_GOLD = new THREE.MeshPhysicalMaterial({ color: 0xfacc15, roughness: 0.14, metalness: 0.78, clearcoat: 1.0, emissive: 0xb45309, emissiveIntensity: 0.2 });
const MAT_GOLD_TORSO = new THREE.MeshPhysicalMaterial({ color: 0xeab308, roughness: 0.18, metalness: 0.75, clearcoat: 0.95, emissive: 0x92400e, emissiveIntensity: 0.15 });
const MAT_CORE = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x00f0ff, emissiveIntensity: 2.2 });

export function createOrbTrooper(isLead = false, isChampion = false, sharedGunMat = null) {
    const grp = new THREE.Group();
    const s = isChampion ? 1.85 : isLead ? 1.15 : 1.0;
    const gunMat = sharedGunMat || MAT_GUN;

    // Torso
    const torso = new THREE.Mesh(GEO_TORSO, isChampion ? MAT_GOLD_TORSO : MAT_TORSO);
    torso.position.y = 0.68;
    torso.castShadow = true;
    grp.add(torso);

    // Vest (Front -Z)
    const vest = new THREE.Mesh(GEO_VEST, isChampion ? MAT_CORE : MAT_VEST);
    vest.position.set(0, 0.72, -0.06);
    grp.add(vest);

    // Jetpack (Back +Z)
    const jetpack = new THREE.Mesh(GEO_JETPACK, isChampion ? MAT_GOLD : MAT_JETPACK);
    jetpack.position.set(0, 0.68, 0.18);
    grp.add(jetpack);

    // Head
    const head = new THREE.Mesh(GEO_HEAD, isChampion ? MAT_GOLD : MAT_HEAD);
    head.position.y = 1.14;
    head.castShadow = true;
    grp.add(head);

    // Visor (Front -Z)
    const visor = new THREE.Mesh(GEO_VISOR, MAT_VISOR);
    visor.position.set(0, 1.15, -0.17);
    grp.add(visor);

    // Legs (Articulated running)
    const legL = new THREE.Group();
    legL.position.set(-0.11, 0.42, 0);
    const legMeshL = new THREE.Mesh(GEO_LEG, isChampion ? MAT_GOLD : MAT_LEG);
    legMeshL.position.y = -0.18;
    legMeshL.castShadow = true;
    legL.add(legMeshL);
    const bootL = new THREE.Mesh(GEO_BOOT, MAT_BOOT);
    bootL.position.set(0, -0.34, -0.03);
    legL.add(bootL);
    grp.add(legL);

    const legR = new THREE.Group();
    legR.position.set(0.11, 0.42, 0);
    const legMeshR = new THREE.Mesh(GEO_LEG, isChampion ? MAT_GOLD : MAT_LEG);
    legMeshR.position.y = -0.18;
    legMeshR.castShadow = true;
    legR.add(legMeshR);
    const bootR = new THREE.Mesh(GEO_BOOT, MAT_BOOT);
    bootR.position.set(0, -0.34, -0.03);
    legR.add(bootR);
    grp.add(legR);

    // Arms
    const armL = new THREE.Group();
    armL.position.set(-0.26, 0.78, 0);
    const armMeshL = new THREE.Mesh(GEO_ARM, isChampion ? MAT_GOLD : MAT_ARM);
    armMeshL.position.y = -0.14;
    armL.add(armMeshL);
    grp.add(armL);

    const armR = new THREE.Group();
    armR.position.set(0.26, 0.78, 0);
    const armMeshR = new THREE.Mesh(GEO_ARM, isChampion ? MAT_GOLD : MAT_ARM);
    armMeshR.position.y = -0.12;
    armR.add(armMeshR);
    const gunGrp = new THREE.Group();
    gunGrp.position.set(0, -0.12, -0.06);
    const gunBody = new THREE.Mesh(GEO_GUN_BODY, gunMat);
    gunBody.position.z = -0.14;
    gunGrp.add(gunBody);
    const gunBarrel = new THREE.Mesh(GEO_GUN_BARREL, gunMat);
    gunBarrel.rotation.x = Math.PI / 2;
    gunBarrel.position.z = -0.34;
    gunGrp.add(gunBarrel);
    armR.add(gunGrp);
    grp.add(armR);

    if (isChampion) {
        const pL = new THREE.Mesh(GEO_PALEDRON, MAT_GOLD); pL.scale.setScalar(1.6); pL.position.set(-0.28, 0.90, 0);
        const pR = new THREE.Mesh(GEO_PALEDRON, MAT_GOLD); pR.scale.setScalar(1.6); pR.position.set(0.28, 0.90, 0);
        grp.add(pL, pR);
    }

    grp.scale.setScalar(s);
    grp.userData = { torso, legL, legR, armL, armR, gunGrp, cannon: gunGrp, baseY: 0.68, isChampion };
    return grp;
}

export function createOrbEnemy(kind, colorHex, scale = 1) {
    const grp = new THREE.Group();
    const color = new THREE.Color(colorHex);
    const mat = new THREE.MeshPhysicalMaterial({ color, roughness: 0.22, metalness: 0.25, clearcoat: 0.85 });
    const matEye = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 1.8 });
    const matHorn = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.3 });

    // Torso
    const torso = new THREE.Mesh(GEO_TORSO, mat);
    torso.position.y = 0.68;
    torso.castShadow = true;
    grp.add(torso);

    // Head
    const head = new THREE.Mesh(GEO_HEAD, mat);
    head.position.y = 1.14;
    head.castShadow = true;
    grp.add(head);

    // Eyes facing +Z (toward player)
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), matEye);
    eyeL.position.set(-0.07, 1.15, 0.17);
    grp.add(eyeL);
    const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), matEye);
    eyeR.position.set(0.07, 1.15, 0.17);
    grp.add(eyeR);

    // Horns
    const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.22, 6), matHorn);
    hornL.position.set(-0.11, 1.33, 0);
    hornL.rotation.z = 0.45;
    grp.add(hornL);
    const hornR = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.22, 6), matHorn);
    hornR.position.set(0.11, 1.33, 0);
    hornR.rotation.z = -0.45;
    grp.add(hornR);

    // Legs
    const legL = new THREE.Group();
    legL.position.set(-0.11, 0.42, 0);
    const elmL = new THREE.Mesh(GEO_LEG, mat); elmL.position.y = -0.18; legL.add(elmL);
    grp.add(legL);

    const legR = new THREE.Group();
    legR.position.set(0.11, 0.42, 0);
    const elmR = new THREE.Mesh(GEO_LEG, mat); elmR.position.y = -0.18; legR.add(elmR);
    grp.add(legR);

    // Arms
    const armL = new THREE.Group();
    armL.position.set(-0.26, 0.78, 0);
    const eamL = new THREE.Mesh(GEO_ARM, mat); eamL.position.y = -0.14; armL.add(eamL);
    grp.add(armL);

    const armR = new THREE.Group();
    armR.position.set(0.26, 0.78, 0);
    const eamR = new THREE.Mesh(GEO_ARM, mat); eamR.position.y = -0.14; armR.add(eamR);
    grp.add(armR);

    // Boss Crown & Pauldrons
    if (kind === 'boss') {
        const crown = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.035, 6, 12), MAT_GOLD);
        crown.position.y = 1.34;
        crown.rotation.x = Math.PI / 2;
        grp.add(crown);
    }

    grp.scale.setScalar(scale);
    grp.userData = { legL, legR, armL, armR, torso, isBoss: kind === 'boss' };
    return grp;
}

export function animateOrbCharacter(mesh, dt, phase, recoil = 0, bankX = 0) {
    const u = mesh.userData;
    const stride = Math.sin(phase);
    const bob = Math.abs(stride) * 0.11;
    
    mesh.position.y = bob;
    
    u.legL.rotation.x = stride * 0.85;
    u.legR.rotation.x = -stride * 0.85;
    
    u.armL.rotation.x = -stride * 0.65;
    u.armR.rotation.x = stride * 0.18 + recoil * 0.22;
    
    mesh.rotation.x = -0.14;
    mesh.rotation.z = THREE.MathUtils.lerp(mesh.rotation.z, THREE.MathUtils.clamp(-bankX * 0.18, -0.28, 0.28), Math.min(1, dt * 10));
    
    u.gunGrp.position.z = recoil * 0.05;
}

export function animateEnemyOrb(unit, time, idx = 0, isBoss = false) {
    const u = unit.userData;
    const ph = time * (isBoss ? 7.5 : 11.5) + idx * 0.7;
    const s = Math.sin(ph);
    
    unit.position.y = Math.abs(s) * 0.1;
    
    u.legL.rotation.x = s * 0.8;
    u.legR.rotation.x = -s * 0.8;
    
    u.armL.rotation.x = -s * 0.65;
    u.armR.rotation.x = s * 0.65;
    
    unit.rotation.x = 0.16;
}
