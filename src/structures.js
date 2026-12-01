import * as THREE from 'three';

export function buildFortressMesh(fortTex) {
  const grp = new THREE.Group();
  const mat = new THREE.MeshPhysicalMaterial({
    map: fortTex,
    roughness: 0.34,
    metalness: 0.18,
    clearcoat: 0.65,
    color: 0xe11d48
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffd700,
    roughness: 0.2,
    metalness: 0.8,
    emissive: 0x442200,
    emissiveIntensity: 0.3
  });

  // Main Citadel
  const citadel = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.35, 2.8, 28), mat);
  citadel.position.y = 1.4;
  citadel.castShadow = true;
  citadel.receiveShadow = true;
  grp.add(citadel);

  // Golden Rim
  const rim = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.16, 12, 32), goldMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 2.75;
  rim.castShadow = true;
  grp.add(rim);

  // Mini Towers
  const towerGeo = new THREE.CylinderGeometry(0.5, 0.6, 2.5, 16);
  const roofGeo = new THREE.SphereGeometry(0.55, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  const corners = [[-1.65, 1.4, -1.45], [1.65, 1.4, -1.45], [-1.65, 1.4, 1.45], [1.65, 1.4, 1.45]];
  
  corners.forEach(pos => {
    const t = new THREE.Mesh(towerGeo, mat);
    t.position.set(...pos);
    t.castShadow = true;
    grp.add(t);
    const r = new THREE.Mesh(roofGeo, goldMat);
    r.position.set(pos[0], pos[1] + 1.25, pos[2]);
    r.castShadow = true;
    grp.add(r);
  });

  // Portal Archway
  const archGeo = new THREE.TorusGeometry(0.8, 0.15, 12, 24, Math.PI);
  const arch = new THREE.Mesh(archGeo, goldMat);
  arch.position.set(0, 1.0, 2.15);
  arch.rotation.y = Math.PI;
  arch.castShadow = true;
  grp.add(arch);
  
  const glowGeo = new THREE.PlaneGeometry(1.2, 1.8);
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xffaa00, transparent: true, opacity: 0.6, side: THREE.DoubleSide });
  const glow = new THREE.Mesh(glowGeo, glowMat);
  glow.position.set(0, 0.9, 2.16);
  grp.add(glow);

  // Turret
  const turret = new THREE.Group();
  turret.position.y = 3.1;
  
  const baseGeo = new THREE.CylinderGeometry(0.8, 1.0, 0.8, 16);
  const base = new THREE.Mesh(baseGeo, mat);
  base.castShadow = true;
  turret.add(base);

  const roofGeoT = new THREE.SphereGeometry(0.85, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  const roofT = new THREE.Mesh(roofGeoT, goldMat);
  roofT.position.y = 0.4;
  roofT.castShadow = true;
  turret.add(roofT);

  // Cannons
  const cannonGeo = new THREE.CylinderGeometry(0.15, 0.21, 1.5, 14);
  const c1 = new THREE.Mesh(cannonGeo, goldMat);
  c1.position.set(0.3, 0.2, 0.8);
  c1.rotation.x = Math.PI / 2;
  c1.castShadow = true;
  turret.add(c1);
  
  const c2 = new THREE.Mesh(cannonGeo, goldMat);
  c2.position.set(-0.3, 0.2, 0.8);
  c2.rotation.x = Math.PI / 2;
  c2.castShadow = true;
  turret.add(c2);

  // Flag
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.5), goldMat);
  pole.position.set(0, 1.2, 0);
  turret.add(pole);
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.5), new THREE.MeshStandardMaterial({ color: 0xff0000, side: THREE.DoubleSide }));
  banner.position.set(0.4, 1.6, 0);
  turret.add(banner);

  grp.add(turret);
  return { grp, turret };
}

export function buildFinishPortalMesh(bridgeWidth) {
  const grp = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xffd700, roughness: 0.1, metalness: 0.9 });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0x00ffff, transparent: true, opacity: 0.8 });

  const pillarX = bridgeWidth / 2 - 0.55;
  const pillarGeo = new THREE.CylinderGeometry(0.4, 0.5, 4.2, 16);
  
  [-1, 1].forEach(side => {
    const p = new THREE.Mesh(pillarGeo, goldMat);
    p.position.set(side * pillarX, 2.1, 0);
    p.castShadow = true;
    p.receiveShadow = true;
    grp.add(p);
    
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.62, 16, 12), goldMat);
    s.position.set(side * pillarX, 4.2, 0);
    s.castShadow = true;
    grp.add(s);
  });

  const archGeo = new THREE.TorusGeometry(bridgeWidth / 2 - 0.55, 0.42, 16, 40, Math.PI);
  const arch = new THREE.Mesh(archGeo, goldMat);
  arch.position.y = 4.2;
  arch.castShadow = true;
  grp.add(arch);

  const padGeo = new THREE.CylinderGeometry(bridgeWidth * 0.46, bridgeWidth * 0.46, 0.08, 32);
  const pad = new THREE.Mesh(padGeo, glowMat);
  pad.scale.z = 0.28;
  pad.position.y = 0.04;
  grp.add(pad);

  const prism = new THREE.Mesh(new THREE.OctahedronGeometry(1.7, 1), new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0x00aaff,
    emissiveIntensity: 0.8,
    roughness: 0.0,
    metalness: 0.5,
    transparent: true,
    opacity: 0.9
  }));
  prism.position.set(0, 3.0, -4);
  prism.castShadow = true;
  grp.add(prism);

  return { grp, prism };
}

export function buildBonusVaultMesh(width, hp, multLabel, colorHex, crateTex) {
  const grp = new THREE.Group();
  const mat = new THREE.MeshPhysicalMaterial({
    map: crateTex,
    color: colorHex,
    roughness: 0.28,
    metalness: 0.22,
    clearcoat: 0.85,
  });
  const trimMat = new THREE.MeshPhysicalMaterial({ color: 0xfacc15, roughness: 0.18, metalness: 0.78, clearcoat: 0.8 });

  // Smooth Rounded Capsule Vault Barrier
  const capsule = new THREE.Mesh(new THREE.CapsuleGeometry(1.15, Math.max(1, width - 2.3), 10, 20), mat);
  capsule.rotation.z = Math.PI / 2;
  capsule.scale.set(1, 1, 0.52);
  capsule.castShadow = true;
  capsule.receiveShadow = true;
  grp.add(capsule);

  // Golden Trim Rings
  const ringGeo = new THREE.TorusGeometry(1.18, 0.08, 10, 24);
  const r1 = new THREE.Mesh(ringGeo, trimMat);
  r1.position.x = -width / 2 + 1.15;
  r1.rotation.y = Math.PI / 2;
  r1.scale.x = 0.55;
  grp.add(r1);

  const r2 = r1.clone();
  r2.position.x = width / 2 - 1.15;
  grp.add(r2);

  return grp;
}
