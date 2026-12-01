import * as THREE from 'three';

// --- Shared Geometries & Materials ---

const torsoGeo = new THREE.CapsuleGeometry(0.24, 0.22, 10, 18);
const headGeo = new THREE.SphereGeometry(0.25, 18, 14);
const legGeo = new THREE.CapsuleGeometry(0.085, 0.18, 8, 12);
const armGeo = new THREE.CapsuleGeometry(0.065, 0.16, 8, 10);
const footGeo = new THREE.SphereGeometry(0.095, 10, 8);
const backpackGeo = new THREE.SphereGeometry(0.16, 12, 10);
const visorGeo = new THREE.CapsuleGeometry(0.055, 0.16, 6, 10);
const gunBarrelGeo = new THREE.CylinderGeometry(0.045, 0.055, 0.36, 12);
const gunTipGeo = new THREE.SphereGeometry(0.05, 8, 8);
const hornGeo = new THREE.ConeGeometry(0.05, 0.16, 12);
const shoulderGeo = new THREE.SphereGeometry(0.12, 12, 10);
const crownGeo = new THREE.TorusGeometry(0.15, 0.03, 8, 16);

const trooperMat = new THREE.MeshPhysicalMaterial({
  color: 0x0ea5e9, roughness: 0.22, metalness: 0.06,
  clearcoat: 0.92, clearcoatRoughness: 0.14
});
const trooperMatLight = new THREE.MeshPhysicalMaterial({
  color: 0x38bdf8, roughness: 0.22, metalness: 0.06,
  clearcoat: 0.92, clearcoatRoughness: 0.14
});
const championMat = new THREE.MeshPhysicalMaterial({
  color: 0xfacc15, roughness: 0.15, metalness: 0.1,
  clearcoat: 1.0, clearcoatRoughness: 0.05, emissive: 0x332200, emissiveIntensity: 0.2
});
const enemyMat = new THREE.MeshPhysicalMaterial({
  color: 0xf43f5e, roughness: 0.25, metalness: 0.05,
  clearcoat: 0.8, clearcoatRoughness: 0.2
});
const gunMat = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.4, metalness: 0.6 });
const glowMat = new THREE.MeshStandardMaterial({ color: 0x00ffff, emissive: 0x00ffff, emissiveIntensity: 2 });
const eyeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 1.5 });

// --- Factory Functions ---

export function createOrbTrooper(isLead = false, isChampion = false, sharedGunMat = null) {
  const grp = new THREE.Group();
  const mat = isChampion ? championMat : (isLead ? trooperMatLight : trooperMat);
  const gMat = sharedGunMat || gunMat;

  // Torso
  const torso = new THREE.Mesh(torsoGeo, mat);
  torso.position.y = 0.64;
  torso.castShadow = true;
  grp.add(torso);

  // Backpack
  const backpack = new THREE.Mesh(backpackGeo, mat);
  backpack.position.set(0, 0.64, 0.18);
  backpack.scale.set(1, 1.1, 0.4);
  grp.add(backpack);

  // Head
  const head = new THREE.Mesh(headGeo, mat);
  head.position.y = 1.06;
  head.castShadow = true;
  grp.add(head);

  // Visor (front -Z)
  const visor = new THREE.Mesh(visorGeo, glowMat);
  visor.rotation.z = Math.PI / 2;
  visor.position.set(0, 1.07, -0.22);
  grp.add(visor);

  // Legs
  const legL = new THREE.Mesh(legGeo, mat);
  legL.position.set(-0.11, 0.40, 0);
  legL.castShadow = true;
  grp.add(legL);
  const footL = new THREE.Mesh(footGeo, mat);
  footL.position.set(0, -0.18, -0.05);
  legL.add(footL);

  const legR = new THREE.Mesh(legGeo, mat);
  legR.position.set(0.11, 0.40, 0);
  legR.castShadow = true;
  grp.add(legR);
  const footR = new THREE.Mesh(footGeo, mat);
  footR.position.set(0, -0.18, -0.05);
  legR.add(footR);

  // Arms
  const armL = new THREE.Mesh(armGeo, mat);
  armL.position.set(-0.27, 0.72, 0);
  grp.add(armL);

  const armR = new THREE.Mesh(armGeo, mat);
  armR.position.set(0.27, 0.72, 0);
  grp.add(armR);

  // Gun pointing forward -Z
  const gunGrp = new THREE.Group();
  const barrel = new THREE.Mesh(gunBarrelGeo, gMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.z = -0.18;
  gunGrp.add(barrel);
  const tip = new THREE.Mesh(gunTipGeo, glowMat);
  tip.position.z = -0.36;
  gunGrp.add(tip);
  armR.add(gunGrp);

  // Champion Extras
  if (isChampion) {
    const chestReactor = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 12), glowMat);
    chestReactor.position.set(0, 0.72, -0.22);
    grp.add(chestReactor);
    const shoulderL = new THREE.Mesh(shoulderGeo, championMat);
    shoulderL.position.set(-0.3, 0.85, 0);
    grp.add(shoulderL);
    const shoulderR = new THREE.Mesh(shoulderGeo, championMat);
    shoulderR.position.set(0.3, 0.85, 0);
    grp.add(shoulderR);
    const gunL = gunGrp.clone();
    armL.add(gunL);
  }

  grp.scale.setScalar(isChampion ? 1.88 : isLead ? 1.15 : 1.0);
  grp.userData = { torso, legL, legR, armL, armR, gunGrp, cannon: gunGrp, baseScale: isChampion ? 1.88 : isLead ? 1.15 : 1.0, isChampion };
  return grp;
}

export function createOrbEnemy(kind, colorHex, scale = 1) {
  const grp = new THREE.Group();
  const mat = new THREE.MeshPhysicalMaterial({
    color: colorHex, roughness: 0.25, metalness: 0.05,
    clearcoat: 0.85, clearcoatRoughness: 0.16
  });

  const torso = new THREE.Mesh(torsoGeo, mat);
  torso.position.y = 0.64;
  torso.castShadow = true;
  grp.add(torso);

  const head = new THREE.Mesh(headGeo, mat);
  head.position.y = 1.06;
  head.castShadow = true;
  grp.add(head);

  // Glowing Eyes facing +Z
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), eyeMat);
  eyeL.position.set(-0.08, 1.07, 0.21);
  grp.add(eyeL);
  const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), eyeMat);
  eyeR.position.set(0.08, 1.07, 0.21);
  grp.add(eyeR);

  // Horns
  const hornL = new THREE.Mesh(hornGeo, mat);
  hornL.position.set(-0.15, 1.25, 0);
  hornL.rotation.z = 0.3;
  grp.add(hornL);
  const hornR = new THREE.Mesh(hornGeo, mat);
  hornR.position.set(0.15, 1.25, 0);
  hornR.rotation.z = -0.3;
  grp.add(hornR);

  // Legs
  const legL = new THREE.Mesh(legGeo, mat);
  legL.position.set(-0.11, 0.40, 0);
  legL.castShadow = true;
  grp.add(legL);
  const legR = new THREE.Mesh(legGeo, mat);
  legR.position.set(0.11, 0.40, 0);
  legR.castShadow = true;
  grp.add(legR);

  // Arms
  const armL = new THREE.Mesh(armGeo, mat);
  armL.position.set(-0.27, 0.72, 0);
  grp.add(armL);
  const armR = new THREE.Mesh(armGeo, mat);
  armR.position.set(0.27, 0.72, 0);
  grp.add(armR);

  // Boss Extras
  if (kind === 'boss') {
    const shoulderL = new THREE.Mesh(shoulderGeo, new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.8, roughness: 0.2 }));
    shoulderL.position.set(-0.3, 0.85, 0);
    grp.add(shoulderL);
    const shoulderR = new THREE.Mesh(shoulderGeo, new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.8, roughness: 0.2 }));
    shoulderR.position.set(0.3, 0.85, 0);
    grp.add(shoulderR);
    const crown = new THREE.Mesh(crownGeo, new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.8, roughness: 0.2 }));
    crown.position.set(0, 1.35, 0);
    crown.rotation.x = Math.PI / 2;
    grp.add(crown);
  }

  grp.scale.setScalar(scale);
  grp.userData = { legL, legR, armL, armR, torso, isBoss: kind === 'boss' };
  return grp;
}

// --- Animation Functions ---

export function animateOrbCharacter(mesh, dt, phase, recoil = 0, bankX = 0) {
  const { legL, legR, armL, armR, gunGrp, baseScale } = mesh.userData;
  const stride = Math.sin(phase);

  // Grounded bouncy sprint
  mesh.position.y = Math.abs(stride) * 0.11;

  // Gentle squash & stretch around baseScale
  const stretch = 1 + Math.abs(stride) * 0.04;
  const bs = baseScale || 1;
  mesh.scale.set(bs * stretch, bs / stretch, bs * stretch);

  // Limbs
  legL.rotation.x = stride * 0.88;
  legR.rotation.x = -stride * 0.88;
  armL.rotation.x = -stride * 0.65;
  armR.rotation.x = stride * 0.16 + recoil * 0.22;

  // Forward lean & turn banking
  mesh.rotation.x = -0.12;
  mesh.rotation.z = THREE.MathUtils.lerp(mesh.rotation.z, THREE.MathUtils.clamp(-bankX * 0.18, -0.28, 0.28), Math.min(1, dt * 10));

  // Gun Recoil
  gunGrp.position.z = recoil * 0.06;
}

export function animateEnemyOrb(unit, time, idx = 0, isBoss = false) {
  const { legL, legR, armL, armR } = unit.userData;
  const speed = isBoss ? 4.2 : 6.2;
  const phase = time * speed + idx * 0.7;
  const stride = Math.sin(phase);

  unit.position.y = Math.abs(stride) * 0.11;

  legL.rotation.x = stride * 0.9;
  legR.rotation.x = -stride * 0.9;
  armL.rotation.x = -stride * 0.7;
  armR.rotation.x = stride * 0.7;

  unit.rotation.x = 0.12;
  unit.rotation.z = Math.sin(time * 2 + idx) * 0.04;
}
