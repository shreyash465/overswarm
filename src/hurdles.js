import * as THREE from 'three';

export function createHazardTextures() {
    const set = {};
    const make = (w, h, draw) => {
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        const ctx = c.getContext('2d');
        draw(ctx, w, h);
        const t = new THREE.CanvasTexture(c);
        t.colorSpace = THREE.SRGBColorSpace;
        return t;
    };

    // 1. Hazard Chevron
    set.hazardTex = make(512, 512, (ctx, w, h) => {
        ctx.fillStyle = '#111827'; ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#facc15';
        for (let i = -h; i < w + h; i += 64) {
            ctx.beginPath();
            ctx.moveTo(i, 0); ctx.lineTo(i + 32, 0); ctx.lineTo(i - 32, h); ctx.lineTo(i - 64, h);
            ctx.fill();
        }
        // Grain
        const imgData = ctx.getImageData(0, 0, w, h);
        for (let i = 0; i < imgData.data.length; i += 4) {
            const n = (Math.random() - 0.5) * 15;
            imgData.data[i] += n; imgData.data[i+1] += n; imgData.data[i+2] += n;
        }
        ctx.putImageData(imgData, 0, 0);
    });

    // 2. Steel + Bump
    set.steelTex = make(512, 512, (ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, w, h);
        g.addColorStop(0, '#374151'); g.addColorStop(0.5, '#4b5563'); g.addColorStop(1, '#1f2937');
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        // Grooves
        ctx.strokeStyle = '#111827'; ctx.lineWidth = 4;
        for(let y=0; y<h; y+=64) { ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(w,y); ctx.stroke(); }
        // Bolts
        ctx.fillStyle = '#9ca3af';
        [[32,32],[w-32,32],[32,h-32],[w-32,h-32]].forEach(([x,y]) => {
            ctx.beginPath(); ctx.arc(x,y,6,0,Math.PI*2); ctx.fill();
            ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(x,y,2,0,Math.PI*2); ctx.fill(); ctx.fillStyle = '#9ca3af';
        });
    });
    set.steelBump = make(512, 512, (ctx, w, h) => {
        ctx.fillStyle = '#808080'; ctx.fillRect(0,0,w,h);
        ctx.strokeStyle = '#000'; ctx.lineWidth = 2;
        for(let y=0; y<h; y+=64) { ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(w,y); ctx.stroke(); }
    });

    // 3. Laser
    set.laserTex = make(512, 512, (ctx, w, h) => {
        const g = ctx.createRadialGradient(w/2, h/2, 10, w/2, h/2, 256);
        g.addColorStop(0, '#ffffff'); g.addColorStop(0.2, '#ff4500'); g.addColorStop(1, 'rgba(255,69,0,0)');
        ctx.fillStyle = g; ctx.fillRect(0,0,w,h);
    });

    // 4. Boost
    set.boostTex = make(512, 512, (ctx, w, h) => {
        const g = ctx.createLinearGradient(0,0,w,h);
        g.addColorStop(0, '#ff7f00'); g.addColorStop(1, '#00ffff');
        ctx.fillStyle = g; ctx.fillRect(0,0,w,h);
        ctx.fillStyle = '#fff';
        for(let i=0; i<10; i++) ctx.fillRect(Math.random()*w, Math.random()*h, 20, 2);
    });

    // 5. Crate Gold
    set.crateGoldTex = make(512, 512, (ctx, w, h) => {
        ctx.fillStyle = '#b45309'; ctx.fillRect(0,0,w,h);
        ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 8;
        ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(w,h); ctx.moveTo(w,0); ctx.lineTo(0,h); ctx.stroke();
        ctx.fillStyle = '#78350f';
        [[20,20],[w-20,20],[20,h-20],[w-20,h-20]].forEach(([x,y]) => {
            ctx.beginPath(); ctx.arc(x,y,10,0,Math.PI*2); ctx.fill();
        });
    });

    // 6. Crate Purple
    set.cratePurpleTex = make(512, 512, (ctx, w, h) => {
        ctx.fillStyle = '#581c87'; ctx.fillRect(0,0,w,h);
        ctx.strokeStyle = '#d8b4fe'; ctx.lineWidth = 8;
        ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(w,h); ctx.moveTo(w,0); ctx.lineTo(0,h); ctx.stroke();
    });

    // 7. Fortress
    set.fortressTex = make(512, 512, (ctx, w, h) => {
        ctx.fillStyle = '#7f1d1d'; ctx.fillRect(0,0,w,h);
        ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2;
        for(let y=0; y<h; y+=32) {
            const off = (y/32)%2===0 ? 0 : 32;
            for(let x=0; x<w; x+=64) {
                ctx.strokeRect(x+off, y, 64, 32);
            }
        }
        // Glow seams
        ctx.shadowBlur = 10; ctx.shadowColor = '#ff0000'; ctx.strokeStyle = '#ff0000'; ctx.lineWidth = 4;
        ctx.strokeRect(10,10,w-20,h-20);
    });

    // 8. Splat
    set.splatTex = make(512, 512, (ctx, w, h) => {
        ctx.fillStyle = 'rgba(0,0,0,0)'; ctx.fillRect(0,0,w,h);
        const g = ctx.createRadialGradient(w/2,h/2,0,w/2,h/2,256);
        g.addColorStop(0, '#0ea5e9'); g.addColorStop(0.5, '#a855f7'); g.addColorStop(1, 'rgba(168,85,247,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(w/2,h/2,256,0,Math.PI*2); ctx.fill();
        // Droplets
        for(let i=0; i<20; i++) {
            const a = Math.random()*Math.PI*2;
            const r = 100 + Math.random()*100;
            ctx.fillStyle = Math.random()>0.5 ? '#0ea5e9' : '#a855f7';
            ctx.beginPath(); ctx.arc(w/2+Math.cos(a)*r, h/2+Math.sin(a)*r, 10+Math.random()*20, 0, Math.PI*2); ctx.fill();
        }
    });

    return set;
}

const sh = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };

export function buildHurdleMesh(ob, texSet) {
    const grp = new THREE.Group();
    grp.position.set(ob.x, 0, -ob.z);
    let spinner = null, carrier = null, arm = null, beam = null;
    const kind = ob.kind || ob.type || 'wall';
    const steelMat = new THREE.MeshStandardMaterial({ map: texSet.steelTex, bumpMap: texSet.steelBump, bumpScale: 0.05, metalness: 0.78, roughness: 0.25 });
    const hazMat = new THREE.MeshStandardMaterial({ map: texSet.hazardTex, metalness: 0.45, roughness: 0.45 });
    const laserMat = new THREE.MeshBasicMaterial({ map: texSet.laserTex, color: 0xff5722, transparent: true, blending: THREE.AdditiveBlending });

    if (kind === 'saw') {
        ob.halfW = 1.25; ob.halfZ = 0.68;
        const base = sh(new THREE.Mesh(new THREE.BoxGeometry((ob.moveAmp || 2.1) * 2 + 2.4, 0.22, 1.1), steelMat));
        base.position.y = 0.11; grp.add(base);
        carrier = new THREE.Group();
        grp.add(carrier);
        const blade = new THREE.Group();
        const disc = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.18, 28), new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.85, roughness: 0.22 })));
        disc.rotation.x = Math.PI / 2;
        blade.add(disc);
        const hub = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.28, 16), hazMat));
        hub.rotation.x = Math.PI / 2;
        blade.add(hub);
        const toothGeo = new THREE.ConeGeometry(0.14, 0.3, 4);
        for (let i = 0; i < 12; i++) {
            const t = sh(new THREE.Mesh(toothGeo, steelMat));
            const a = (i / 12) * Math.PI * 2;
            t.position.set(Math.cos(a) * 0.98, Math.sin(a) * 0.98, 0);
            t.rotation.z = a - Math.PI / 2;
            blade.add(t);
        }
        blade.position.y = 1.1;
        carrier.add(blade);
        spinner = blade;
    } else if (kind === 'roller') {
        ob.halfW = 1.85; ob.halfZ = 0.88;
        const drum = new THREE.Group();
        drum.position.y = 0.82;
        const cyl = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 3.2, 24), hazMat));
        cyl.rotation.z = Math.PI / 2;
        drum.add(cyl);
        const spikeGeo = new THREE.ConeGeometry(0.12, 0.36, 6);
        const spMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
        for (let i = 0; i < 10; i++) {
            const a = (i / 10) * Math.PI * 2;
            for (const sx of [-1.0, 0, 1.0]) {
                const s = sh(new THREE.Mesh(spikeGeo, spMat));
                s.position.set(sx, Math.cos(a) * 0.82, Math.sin(a) * 0.82);
                s.rotation.x = a;
                drum.add(s);
            }
        }
        spinner = drum; grp.add(drum);
        const mountGeo = new THREE.BoxGeometry(0.28, 1.4, 0.8);
        const mL = sh(new THREE.Mesh(mountGeo, steelMat)); mL.position.set(-1.72, 0.7, 0);
        const mR = sh(new THREE.Mesh(mountGeo, steelMat)); mR.position.set(1.72, 0.7, 0);
        grp.add(mL, mR);
    } else if (kind === 'hammer') {
        ob.halfW = 1.3; ob.halfZ = 0.85;
        const pGeo = new THREE.BoxGeometry(0.42, 3.8, 0.52);
        const p1 = sh(new THREE.Mesh(pGeo, steelMat)); p1.position.set(-2.2, 1.9, 0);
        const p2 = sh(new THREE.Mesh(pGeo, steelMat)); p2.position.set(2.2, 1.9, 0);
        const top = sh(new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.38, 0.56), hazMat)); top.position.y = 3.75;
        grp.add(p1, p2, top);
        arm = new THREE.Group(); arm.position.set(0, 3.65, 0);
        const shaft = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.7, 10), steelMat)); shaft.position.y = -1.35;
        const head = sh(new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.05, 1.25), hazMat)); head.position.y = -2.85;
        const strip = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.18, 1.32), new THREE.MeshBasicMaterial({ color: 0xf97316 }));
        strip.position.y = -2.85;
        arm.add(shaft, head, strip);
        grp.add(arm);
    } else if (kind === 'laser') {
        ob.halfW = 1.85; ob.halfZ = 0.55; ob.laserOn = true;
        const pylonGeo = new THREE.BoxGeometry(0.36, 2.1, 0.42);
        const lPy = sh(new THREE.Mesh(pylonGeo, hazMat)); lPy.position.set(-1.75, 1.05, 0);
        const rPy = sh(new THREE.Mesh(pylonGeo, hazMat)); rPy.position.set(1.75, 1.05, 0);
        beam = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.28, 0.28), laserMat);
        beam.position.y = 1.1;
        grp.add(lPy, rPy, beam);
    } else {
        ob.halfW = 1.7; ob.halfZ = 0.72;
        const block = sh(new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.1, 1.1), steelMat));
        block.position.y = 1.05; grp.add(block);
        const band = sh(new THREE.Mesh(new THREE.BoxGeometry(3.32, 0.48, 1.18), hazMat));
        band.position.y = 1.7; grp.add(band);
        const trim = new THREE.Mesh(new THREE.BoxGeometry(3.36, 0.14, 1.22), new THREE.MeshBasicMaterial({ color: 0xf97316 }));
        trim.position.y = 0.85; grp.add(trim);
    }
    return { data: ob, grp, spinner, carrier, arm, beam, curX: ob.x };
}

export function updateHurdles(obstacleVisuals, dt, time) {
    for (const v of obstacleVisuals) {
        const ob = v.data;
        if (ob.shattered) continue;
        const kind = ob.kind || ob.type || 'wall';
        if (kind === 'saw') {
            const ox = Math.sin(time * (ob.moveSpeed || 2.1) + (ob.phase || 0)) * (ob.moveAmp || 2.1);
            if (v.carrier) v.carrier.position.x = ox;
            if (v.spinner) v.spinner.rotation.z += dt * 10;
            ob.curX = ob.x + ox;
        } else if (kind === 'roller') {
            if (v.spinner) v.spinner.rotation.x -= dt * 5.5;
            ob.curX = ob.x;
        } else if (kind === 'hammer') {
            const swing = Math.sin(time * (ob.moveSpeed || 2.1) + (ob.phase || 0)) * 0.85;
            if (v.arm) v.arm.rotation.z = swing;
            ob.curX = ob.x + Math.sin(swing) * 2.85;
        } else if (kind === 'laser') {
            ob.laserOn = Math.sin(time * 2.2 + (ob.phase || 0)) > -0.2;
            if (v.beam) v.beam.visible = ob.laserOn;
            ob.curX = ob.x;
        } else {
            ob.curX = ob.x;
        }
    }
}

export function spawnGrapeSquish(app, x, z, colorHex = 0x7c3aed) {
    if (!app.squishes) app.squishes = [];
    if (app.squishes.length >= 40) return;
    const orb = new THREE.Mesh(
        new THREE.SphereGeometry(0.42, 14, 12),
        new THREE.MeshPhysicalMaterial({ color: colorHex, roughness: 0.12, metalness: 0.2, clearcoat: 1.0 })
    );
    orb.position.set(x, 0.55, z);
    const splat = new THREE.Mesh(
        new THREE.PlaneGeometry(1.55, 1.55),
        new THREE.MeshBasicMaterial({ map: app.texSet.splatTex, transparent: true, opacity: 0.88, depthWrite: false })
    );
    splat.rotation.x = -Math.PI / 2;
    splat.position.set(x, 0.03, z);
    app.scene.add(orb, splat);
    app.squishes.push({ orb, splat, t: 0 });
}

export function updateSquishes(app, dt) {
    if (!app.squishes) return;
    for (let i = app.squishes.length - 1; i >= 0; i--) {
        const s = app.squishes[i];
        s.t += dt;
        if (s.t < 0.22) {
            const p = s.t / 0.22;
            s.orb.scale.set(1.0 + p * 1.45, Math.max(0.06, 1.0 - p * 0.94), 1.0 + p * 1.45);
            s.orb.position.y = 0.55 - p * 0.49;
        } else {
            s.orb.visible = false;
            s.splat.material.opacity = Math.max(0, 0.88 * (1 - (s.t - 0.22) / 2.2));
            if (s.splat.material.opacity <= 0.01) {
                app.scene.remove(s.orb, s.splat);
                s.orb.geometry.dispose(); s.orb.material.dispose();
                s.splat.geometry.dispose(); s.splat.material.dispose();
                app.squishes.splice(i, 1);
            }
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
        if ((ob.kind || ob.type) === 'laser' && !ob.laserOn) continue;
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
            if (dx < (ob.halfW || 1.3) + 0.28 && dz < (ob.halfZ || 0.72) + 0.28) {
                if ((app.overdriveTimer || 0) > 0) {
                    ob.shattered = true;
                    ov.grp.visible = false;
                    app.spawnShards(hx, 0.9, -hz, 0xf97316, 16, 1.15);
                    sfx.crateBreak();
                    break;
                }
                td.deflectX = ((ob.halfW || 1.3) + 0.35 - dx) * (tx >= hx ? 1 : -1) * 0.75;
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
                        spawnGrapeSquish(app, tx, -tDist, 0x7c3aed);
                        app.spawnShards(tx, 0.45, -tDist, 0x38bdf8, 7, 0.85);
                    }
                }
            }
        }

        if (hitsOnObstacle > 0) {
            const loss = Math.max(1, Math.min(app.squadCount, Math.round((hitsOnObstacle / visCount) * app.squadCount)));
            if (sfx.squish) sfx.squish(); else sfx.clash();
            app.shake = Math.max(app.shake || 0, 0.26);
            app.syncTrooperCount(app.squadCount - loss, true);
            app.showBanner(`-${loss} SQUISHED!`, '#c084fc');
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
    const kind = pu.kind || pu.type || 'shield';
    grp.position.set(pu.x, 1.15, -pu.z);
    const col = kind === 'shield' ? 0x38bdf8 : kind === 'magnet' ? 0x4ade80 : 0xf97316;
    const geo = kind === 'shield'
        ? new THREE.OctahedronGeometry(0.48, 0)
        : kind === 'magnet'
        ? new THREE.TorusGeometry(0.42, 0.14, 10, 20)
        : new THREE.ConeGeometry(0.42, 0.85, 6);
    const core = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color: col, emissive: col, emissiveIntensity: 0.65, metalness: 0.4, roughness: 0.15, clearcoat: 1.0 }));
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.06, 8, 24), new THREE.MeshBasicMaterial({ color: col }));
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
            const k = pu.kind || pu.type;
            if (k === 'shield') {
                app.shieldCharges = (app.shieldCharges || 0) + 3;
                app.triggerShockwave(pu.x, pu.z, 0x38bdf8, 5.5);
                app.showBanner('🛡️ +3 SHIELD!', '#38bdf8');
            } else if (k === 'magnet') {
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
