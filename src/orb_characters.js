import * as THREE from 'three';

const _visorGeo = new THREE.TorusGeometry(0.26, 0.045, 8, 20, Math.PI * 0.85);
const _eyeGeo = new THREE.SphereGeometry(0.045, 10, 8);
const _eyeMat = new THREE.MeshBasicMaterial({ color: 0x67e8f9 });
const _visorMat = new THREE.MeshBasicMaterial({ color: 0x67e8f9 });
const _gunFallback = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8, roughness: 0.3 });
const _gunGeo = new THREE.CylinderGeometry(0.05, 0.07, 0.22, 10);
const _hornGeo = new THREE.ConeGeometry(0.05, 0.16, 8);
const _hornMat = new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.9, roughness: 0.25 });
const _spikeGeo = new THREE.ConeGeometry(0.04, 0.12, 6);
const _spikeMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, metalness: 0.85, roughness: 0.3 });
const _eyeBoxGeo = new THREE.BoxGeometry(0.22, 0.05, 0.04);
const _eyeBoxMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
const _crownMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
const _nodeMat = new THREE.MeshBasicMaterial({ color: 0x67e8f9 });
const _nodeGeo = new THREE.SphereGeometry(0.06, 10, 8);
const _wingGeo = new THREE.BoxGeometry(0.04, 0.34, 0.5);
const _wingMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.9, roughness: 0.2 });

function makeGun(mat) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(_gunGeo, mat);
  m.rotation.x = Math.PI / 2;
  g.add(m);
  return g;
}

export function createOrbTrooper(isLead = false, isChampion = false, sharedGunMat = null) {
  const grp = new THREE.Group();

  if (isChampion) {
    const radius = 0.78;
    const orbBody = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 26, 18),
      new THREE.MeshPhysicalMaterial({
        color: 0xfacc15, emissive: 0xb45309, emissiveIntensity: 0.22,
        metalness: 0.72, roughness: 0.12, clearcoat: 1.0, clearcoatRoughness: 0.05,
      })
    );
    orbBody.position.y = 0.98;
    grp.add(orbBody);

    const visor = new THREE.Mesh(_visorGeo, _visorMat);
    visor.position.set(0, 0.98, -radius * 0.82);
    visor.scale.setScalar(radius / 0.26);
    grp.add(visor);

    const halo = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.24, 0.04, 8, 28), _eyeMat);
    halo.position.y = 0.98;
    halo.rotation.x = Math.PI / 2.4;
    grp.add(halo);
    const halo2 = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.42, 0.03, 8, 28), _eyeMat);
    halo2.position.y = 0.98;
    halo2.rotation.x = Math.PI / 1.9;
    grp.add(halo2);

    const wingL = new THREE.Mesh(_wingGeo, _wingMat);
    wingL.position.set(-radius * 1.05, 0.98, 0);
    wingL.rotation.z = 0.35;
    grp.add(wingL);
    const wingR = new THREE.Mesh(_wingGeo, _wingMat);
    wingR.position.set(radius * 1.05, 0.98, 0);
    wingR.rotation.z = -0.35;
    grp.add(wingR);

    const gunGrp = new THREE.Group();
    const c1 = new THREE.Mesh(_gunGeo, sharedGunMat || _gunFallback);
    c1.rotation.x = Math.PI / 2; c1.position.set(-0.12, 0, -0.1);
    const c2 = new THREE.Mesh(_gunGeo, sharedGunMat || _gunFallback);
    c2.rotation.x = Math.PI / 2; c2.position.set(0.12, 0, -0.1);
    gunGrp.add(c1, c2);
    gunGrp.position.set(0, 0.98, -radius * 0.9);
    grp.add(gunGrp);

    grp.userData = { orbBody, visor, halo, halo2, gunGrp, legL: { rotation: { x: 0 } }, legR: { rotation: { x: 0 } }, cannon: gunGrp, baseY: 0.98, isChampion: true };
    return grp;
  }

  const radius = isLead ? 0.40 : 0.34;
  const baseY = radius + 0.08;
  const orbBody = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 22, 16),
    new THREE.MeshPhysicalMaterial({
      color: isLead ? 0x0284c7 : 0x0ea5e9, roughness: 0.10, metalness: 0.25,
      clearcoat: 1.0, clearcoatRoughness: 0.06, reflectivity: 1.0,
    })
  );
  orbBody.position.y = baseY;
  grp.add(orbBody);

  const visor = new THREE.Mesh(_visorGeo, _visorMat);
  visor.position.set(0, baseY, -radius * 0.82);
  visor.scale.setScalar(radius / 0.26);
  grp.add(visor);

  const eyeL = new THREE.Mesh(_eyeGeo, _eyeMat);
  eyeL.position.set(-radius * 0.28, baseY, -radius * 0.92);
  const eyeR = new THREE.Mesh(_eyeGeo, _eyeMat);
  eyeR.position.set(radius * 0.28, baseY, -radius * 0.92);
  grp.add(eyeL, eyeR);

  const halo = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.24, 0.035, 8, 24), _eyeMat);
  halo.position.y = baseY;
  halo.rotation.x = Math.PI / 2.6;
  grp.add(halo);

  const gunGrp = makeGun(sharedGunMat || _gunFallback);
  gunGrp.position.set(radius * 0.92, radius + 0.10, -radius * 0.45);
  grp.add(gunGrp);

  grp.userData = { orbBody, visor, halo, gunGrp, legL: { rotation: { x: 0 } }, legR: { rotation: { x: 0 } }, cannon: gunGrp, baseY, isChampion: false };
  return grp;
}

export function createOrbEnemy(kind, colorHex, scale = 1) {
  const grp = new THREE.Group();
  const orbBody = new THREE.Mesh(
    new THREE.SphereGeometry(0.36, 20, 14),
    new THREE.MeshPhysicalMaterial({ color: colorHex, roughness: 0.14, metalness: 0.30, clearcoat: 1.0, clearcoatRoughness: 0.08 })
  );
  orbBody.position.y = 0.44;
  grp.add(orbBody);

  const visor = new THREE.Mesh(_eyeBoxGeo, _eyeBoxMat);
  visor.position.set(0, 0.44, 0.30);
  grp.add(visor);

  const hornL = new THREE.Mesh(_hornGeo, _hornMat);
  hornL.position.set(-0.12, 0.78, 0);
  hornL.rotation.z = 0.3;
  const hornR = new THREE.Mesh(_hornGeo, _hornMat);
  hornR.position.set(0.12, 0.78, 0);
  hornR.rotation.z = -0.3;
  grp.add(hornL, hornR);

  const halo = new THREE.Group();
  for (let i = 0; i < 8; i++) {
    const s = new THREE.Mesh(_spikeGeo, _spikeMat);
    const a = (i / 8) * Math.PI * 2;
    s.position.set(Math.cos(a) * 0.42, 0.44, Math.sin(a) * 0.42);
    s.lookAt(0, 0.44, 0);
    s.rotateX(Math.PI / 2);
    halo.add(s);
  }
  grp.add(halo);

  if (kind === 'boss') {
    const crown = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.04, 8, 24), _crownMat);
    crown.position.y = 0.44;
    crown.rotation.x = Math.PI / 2.2;
    grp.add(crown);
    const n1 = new THREE.Mesh(_nodeGeo, _nodeMat);
    n1.position.set(-0.4, 0.55, 0);
    const n2 = new THREE.Mesh(_nodeGeo, _nodeMat);
    n2.position.set(0.4, 0.55, 0);
    grp.add(n1, n2);
  }

  grp.scale.setScalar(scale);
  grp.userData = { orbBody, halo, baseY: 0.44 };
  return grp;
}

export function animateOrbCharacter(mesh, dt, phase, recoil = 0, bankX = 0) {
  const u = mesh.userData;
  if (!u.orbBody) return;
  const bounce = Math.abs(Math.sin(phase * 1.4)) * 0.14;
  u.orbBody.position.y = u.baseY + bounce;
  if (u.visor) u.visor.position.y = u.baseY + bounce;
  const sq = 1 + Math.sin(phase * 2.8) * 0.06;
  const invSq = 1 / Math.sqrt(sq);
  u.orbBody.scale.set(invSq, sq, invSq);
  mesh.rotation.z = THREE.MathUtils.lerp(mesh.rotation.z, THREE.MathUtils.clamp(-bankX * 0.24, -0.35, 0.35), Math.min(1, dt * 10));
  if (u.halo) {
    u.halo.position.y = u.baseY + bounce;
    u.halo.rotation.z += dt * 2.8;
  }
  if (u.halo2) {
    u.halo2.position.y = u.baseY + bounce;
    u.halo2.rotation.z -= dt * 2.1;
  }
  if (u.gunGrp) {
    u.gunGrp.position.y = u.baseY + bounce * 0.85;
    u.gunGrp.position.z = (u.isChampion ? -0.70 : -0.16) + recoil * 0.14;
  }
}

export function animateEnemyOrb(unit, time, idx = 0, isBoss = false) {
  const u = unit.userData;
  if (!u || !u.orbBody) return;
  const ph = time * (isBoss ? 4.2 : 6.4) + idx * 0.85;
  const bounce = Math.abs(Math.sin(ph)) * (isBoss ? 0.14 : 0.10);
  u.orbBody.position.y = (u.baseY || 0.44) + bounce;
  unit.rotation.z = Math.sin(ph * 0.6) * (isBoss ? 0.08 : 0.14);
  if (u.halo) u.halo.rotation.y = time * (isBoss ? 1.8 : 2.6) + idx;
}
