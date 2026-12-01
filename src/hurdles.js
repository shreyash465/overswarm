import * as THREE from 'three';

function tex(draw, w = 256, h = 256) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}

export function createHazardTextures() {
  const hazardTex = tex((g, w, h) => {
    g.fillStyle = '#111827'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#facc15';
    for (let x = -h; x < w + h; x += 48) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 24, 0); g.lineTo(x + 24 + h, h); g.lineTo(x + h, h); g.fill(); }
    g.globalAlpha = 0.12; g.fillStyle = '#fff';
    for (let i = 0; i < 400; i++) g.fillRect(Math.random() * w, Math.random() * h, 1, 1);
    g.globalAlpha = 1;
  });
  const steelTex = tex((g, w, h) => {
    g.fillStyle = '#1f2937'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 2) { g.fillStyle = `rgba(255,255,255,${0.02 + Math.random() * 0.04})`; g.fillRect(0, y, w, 1); }
    g.strokeStyle = '#0b0f17'; g.lineWidth = 4;
    for (let x = 0; x <= w; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    for (let y = 0; y <= h; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.fillStyle = '#4b5563';
    for (let x = 32; x < w; x += 64) for (let y = 32; y < h; y += 64) { g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); }
  });
  const laserTex = tex((g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, 'rgba(255,80,0,0)'); gr.addColorStop(0.5, '#fff7ed'); gr.addColorStop(1, 'rgba(255,80,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }, 64, 64);
  const boostTex = tex((g, w, h) => {
    g.fillStyle = '#0b1220'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f97316';
    for (let i = 0; i < 3; i++) { const cx = 60 + i * 60; g.beginPath(); g.moveTo(cx, 40); g.lineTo(cx + 40, h / 2); g.lineTo(cx, h - 40); g.lineTo(cx + 20, h / 2); g.fill(); }
    g.fillStyle = '#22d3ee'; g.fillRect(0, h / 2 - 4, w, 8);
  });
  const crate = (base, edge) => tex((g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    g.strokeStyle = edge; g.lineWidth = 8; g.strokeRect(12, 12, w - 24, h - 24);
    g.lineWidth = 3; g.strokeRect(30, 30, w - 60, h - 60);
    g.fillStyle = edge;
    for (let x = 40; x < w; x += 40) for (let y = 40; y < h; y += 40) { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); }
  });
  const crateGoldTex = crate('#78350f', '#facc15');
  const cratePurpleTex = crate('#4c1d95', '#a855f7');
  const fortressTex = tex((g, w, h) => {
    g.fillStyle = '#450a0a'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#1c0505'; g.lineWidth = 6;
    for (let x = 0; x <= w; x += 42) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    g.fillStyle = '#7f1d1d';
    for (let x = 21; x < w; x += 42) for (let y = 21; y < h; y += 42) { g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); }
  });
  return { hazardTex, steelTex, laserTex, boostTex, crateGoldTex, cratePurpleTex, fortressTex };
}

const phys = (o) => new THREE.MeshPhysicalMaterial({ metalness: 0.85, roughness: 0.35, clearcoat: 0.5, ...o });
const std = (o) => new THREE.MeshStandardMaterial({ metalness: 0.6, roughness: 0.5, ...o });
const sh = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };

export function buildHurdleMesh(ob, texSet) {
  const grp = new THREE.Group();
  grp.position.set(ob.x, 0, -ob.z);
  let spinner = null, carrier = null, arm = null, beam = null;
  const kind = ob.kind || 'wall';
  const steel = phys({ map: texSet.steelTex, color: 0xcbd5e1 });
  const hazard = std({ map: texSet.hazardTex, color: 0xffffff });
  const glowOrange = new THREE.MeshBasicMaterial({ color: 0xf97316 });

  if (kind === 'saw') {
    ob.halfW = 1.15; ob.halfZ = 0.68;
    const trackW = (ob.moveAmp || 2.1) * 2 + 2.4;
    const track = sh(new THREE.Mesh(new THREE.BoxGeometry(trackW, 0.24, 1.1), steel));
    track.position.y = 0.12;
    grp.add(track);
    carrier = new THREE.Group();
    grp.add(carrier);
    const blade = new THREE.Group();
    const r = Math.max(1.0, ob.radius || 1.1);
    const disc = sh(new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.24, 28), phys({ color: 0xdc2626, metalness: 0.9, roughness: 0.22 })));
    disc.rotation.x = Math.PI / 2;
    blade.add(disc);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const t = sh(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.28), steel));
      t.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
      t.rotation.z = a;
      blade.add(t);
    }
    const hub = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.36, 16), hazard));
    hub.rotation.x = Math.PI / 2;
    blade.add(hub);
    blade.position.y = r + 0.16;
    carrier.add(blade);
    spinner = blade;
  } else if (kind === 'roller') {
    ob.halfW = 1.85; ob.halfZ = 0.85;
    const cyl = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 3.4, 24), hazard));
    cyl.rotation.z = Math.PI / 2;
    cyl.position.y = 0.95;
    grp.add(cyl);
    const ringL = sh(new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.02, 0.25, 20), steel));
    ringL.rotation.z = Math.PI / 2; ringL.position.set(-1.65, 0.95, 0);
    const ringR = ringL.clone(); ringR.position.x = 1.65;
    grp.add(ringL, ringR);
    spinner = new THREE.Group();
    spinner.position.y = 0.95;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      for (const sx of [-1.0, 0, 1.0]) {
        const sp = sh(new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.42, 8), glowOrange));
        sp.position.set(sx, Math.cos(a) * 1.05, Math.sin(a) * 1.05);
        sp.rotation.x = a;
        spinner.add(sp);
      }
    }
    grp.add(spinner);
  } else if (kind === 'hammer') {
    ob.halfW = 1.25; ob.halfZ = 0.82;
    const postL = sh(new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.4, 0.65), steel));
    postL.position.set(-2.6, 2.2, 0);
    const postR = postL.clone(); postR.position.x = 2.6;
    const cross = sh(new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.45, 0.7), hazard));
    cross.position.set(0, 4.35, 0);
    grp.add(postL, postR, cross);
    const pivot = new THREE.Group();
    pivot.position.set(0, 4.2, 0);
    const shaft = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 3.0, 10), steel));
    shaft.position.y = -1.5;
    const head = sh(new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.15, 1.35), hazard));
    head.position.y = -3.15;
    const trim = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.18, 1.42), glowOrange);
    trim.position.y = -3.15;
    pivot.add(shaft, head, trim);
    grp.add(pivot);
    arm = pivot;
  } else if (kind === 'laser') {
    ob.halfW = 1.85; ob.halfZ = 0.52; ob.laserOn = true;
    const pylL = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 2.2, 12), hazard));
    pylL.position.set(-1.85, 1.1, 0);
    const pylR = pylL.clone(); pylR.position.x = 1.85;
    const emitterMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
    const eL = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), emitterMat);
    eL.position.set(-1.85, 1.35, 0);
    const eR = eL.clone(); eR.position.x = 1.85;
    beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 3.6, 10),
      new THREE.MeshBasicMaterial({ map: texSet.laserTex, color: 0xff5722, transparent: true, opacity: 0.92 })
    );
    beam.rotation.z = Math.PI / 2;
    beam.position.y = 1.15;
    grp.add(pylL, pylR, eL, eR, beam);
  } else {
    ob.halfW = 1.65; ob.halfZ = 0.72;
    const wall = sh(new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.3, 1.25), steel));
    wall.position.y = 1.15;
    const stripe = sh(new THREE.Mesh(new THREE.BoxGeometry(3.32, 0.52, 1.32), hazard));
    stripe.position.y = 1.85;
    const glowBar = new THREE.Mesh(new THREE.BoxGeometry(3.36, 0.14, 1.36), glowOrange);
    glowBar.position.y = 0.95;
    grp.add(wall, stripe, glowBar);
  }
  return { data: ob, grp, spinner, carrier, arm, beam, curX: ob.x };
}

export function updateHurdles(obstacleVisuals, dt, time) {
  for (const ov of obstacleVisuals) {
    const ob = ov.data;
    if (ob.shattered) continue;
    const kind = ob.kind || 'wall';
    if (kind === 'saw') {
      const ox = Math.sin(time * (ob.moveSpeed || 2.1) + (ob.phase || 0)) * (ob.moveAmp || 2.1);
      if (ov.carrier) ov.carrier.position.x = ox;
      if (ov.spinner) ov.spinner.rotation.z += dt * 10;
      ob.curX = ob.x + ox;
    } else if (kind === 'roller') {
      if (ov.spinner) ov.spinner.rotation.x -= dt * 5.2;
      ob.curX = ob.x;
    } else if (kind === 'hammer') {
      const swing = Math.sin(time * (ob.moveSpeed || 2.2) + (ob.phase || 0)) * 0.85;
      if (ov.arm) ov.arm.rotation.z = swing;
      ob.curX = ob.x + Math.sin(swing) * 3.15;
    } else if (kind === 'laser') {
      ob.laserOn = Math.sin(time * 2.2 + (ob.phase || 0)) > -0.2;
      if (ov.beam) {
        ov.beam.visible = ob.laserOn;
        const p = 0.85 + 0.25 * Math.sin(time * 18);
        ov.beam.scale.set(p, 1, p);
      }
      ob.curX = ob.x;
    } else {
      ob.curX = ob.x;
    }
  }
}

export function checkPartialSwarmHurdles(app, dt, sfx) {
  if (app.mode !== 'play' || !app.obstacleVisuals || app.squadCount <= 0) return;
  app.hurtGrace = Math.max(0, (app.hurtGrace || 0) - dt);
  const visCount = Math.max(1, app.trooperData.length);
  for (let i = 0; i < app.trooperData.length; i++) {
    app.trooperData[i].hurdleCd = Math.max(0, (app.trooperData[i].hurdleCd || 0) - dt);
  }

  for (const ov of app.obstacleVisuals) {
    const ob = ov.data;
    if (ob.shattered) continue;
    if (ob.kind === 'laser' && !ob.laserOn) continue;
    const hx = ob.curX ?? ob.x;
    const hz = ob.z;
    let hitsOnObstacle = 0;

    for (let i = 0; i < app.trooperData.length; i++) {
      const td = app.trooperData[i];
      const mesh = app.trooperMeshes[i];
      if (!mesh || !mesh.visible) continue;
      const tx = mesh.position.x;
      const tDist = -mesh.position.z;
      const dx = Math.abs(tx - hx);
      const dz = Math.abs(tDist - hz);
      if (dx < (ob.halfW || 1.2) + 0.28 && dz < (ob.halfZ || 0.7) + 0.28) {
        if ((app.overdriveTimer || 0) > 0) {
          ob.shattered = true;
          ov.grp.visible = false;
          app.spawnShards(hx, 0.9, -hz, 0xf97316, 16, 1.15);
          sfx.crateBreak();
          break;
        }
        td.deflectX = ((ob.halfW || 1.2) + 0.35 - dx) * (tx >= hx ? 1 : -1) * 0.7;
        if (td.hurdleCd <= 0) {
          td.hurdleCd = 0.48;
          if ((app.shieldCharges || 0) > 0 && app.hurtGrace <= 0) {
            app.shieldCharges--;
            app.hurtGrace = 0.50;
            sfx.gateGood(false);
            app.triggerShockwave(tx, tDist, 0x38bdf8, 4.8);
            app.showBanner('🛡️ SHIELD BLOCKED!', '#38bdf8');
          } else if (app.hurtGrace <= 0) {
            hitsOnObstacle++;
            app.spawnShards(tx, 0.55, -tDist, 0x38bdf8, 5, 0.78);
          }
        }
      }
    }

    if (hitsOnObstacle > 0) {
      const loss = Math.max(1, Math.min(app.squadCount, Math.round((hitsOnObstacle / visCount) * app.squadCount)));
      sfx.clash();
      app.shake = Math.max(app.shake || 0, 0.24);
      app.syncTrooperCount(app.squadCount - loss, true);
      app.showBanner(`-${loss} HURDLE!`, '#fb7185');
      app.updateHUD();
      if (app.squadCount <= 0) {
        app.triggerGameOver();
        return;
      }
    }
  }
}

export function buildPowerupMesh(pu) {
  const grp = new THREE.Group();
  const kind = pu.kind || 'shield';
  grp.position.set(pu.x, 1.15, -pu.z);
  const col = kind === 'shield' ? 0x38bdf8 : kind === 'magnet' ? 0x4ade80 : 0xf97316;
  const geo = kind === 'shield'
    ? new THREE.SphereGeometry(0.48, 16, 12)
    : kind === 'magnet'
    ? new THREE.TorusGeometry(0.45, 0.14, 10, 20)
    : new THREE.OctahedronGeometry(0.54, 0);
  const core = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color: col, emissive: col, emissiveIntensity: 0.6, metalness: 0.35, roughness: 0.15, clearcoat: 1.0 }));
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.06, 8, 24), new THREE.MeshBasicMaterial({ color: col }));
  halo.rotation.x = Math.PI / 2;
  halo.position.y = -0.65;
  grp.add(core, halo);
  return { data: pu, grp, core, halo };
}

export function updatePowerups(app, dt, sfx) {
  if (!app.powerupVisuals) return;
  for (const pv of app.powerupVisuals) {
    const pu = pv.data;
    if (pu.collected) continue;
    pv.core.rotation.y += dt * 3.0;
    pv.halo.rotation.z += dt * 2.2;
    if (app.mode === 'play' && Math.abs(app.playerDist - pu.z) < 1.8 && Math.abs(app.playerX - pu.x) < 1.9) {
      pu.collected = true;
      pv.grp.visible = false;
      sfx.weaponUp();
      if (pu.kind === 'shield') {
        app.shieldCharges = (app.shieldCharges || 0) + 3;
        app.triggerShockwave(pu.x, pu.z, 0x38bdf8, 5.5);
        app.showBanner('🛡️ +3 SHIELD!', '#38bdf8');
      } else if (pu.kind === 'magnet') {
        app.magnetTimer = 7.5;
        app.triggerShockwave(pu.x, pu.z, 0x4ade80, 5.5);
        app.showBanner('🧲 COIN MAGNET!', '#4ade80');
      } else {
        app.overdriveTimer = Math.max(app.overdriveTimer || 0, 4.5);
        app.triggerShockwave(pu.x, pu.z, 0xf97316, 6.0);
        app.showBanner('⚡ HYPER OVERDRIVE!', '#f97316');
      }
      app.updateHUD();
    }
  }
}
