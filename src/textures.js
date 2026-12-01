// OVERSWARM v2.0 HD — PBR Asset Textures, Studio Reflections & Crisp 1024px Signage
import * as THREE from 'three';

const imgTexCache = new Map();

// Works reliably on BOTH http://localhost AND Android WebView file:///android_asset/
export function loadHDTexture(url, repeatX = 1, repeatY = 1, isColor = true) {
  const key = `${url}|${repeatX}|${repeatY}|${isColor}`;
  if (imgTexCache.has(key)) return imgTexCache.get(key);

  const img = new Image();
  const tex = new THREE.Texture(img);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 16;
  img.onload = () => {
    tex.needsUpdate = true;
  };
  img.src = url;

  imgTexCache.set(key, tex);
  return tex;
}

// Studio PMREM reflection environment so glossy clay-3D characters & gold Champions shine!
export function buildStudioEnvMap(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');

  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0.0, '#ffffff');
  g.addColorStop(0.28, '#bae6fd');
  g.addColorStop(0.50, '#7dd3fc');
  g.addColorStop(0.55, '#0369a1');
  g.addColorStop(1.0, '#0f172a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);

  // Soft overhead studio softboxes for creamy rim highlights on rounded models
  ctx.fillStyle = 'rgba(255, 252, 240, 0.9)';
  ctx.beginPath();
  ctx.ellipse(160, 48, 85, 28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(370, 56, 70, 24, 0, 0, Math.PI * 2);
  ctx.fill();

  const eqTex = new THREE.CanvasTexture(c);
  eqTex.mapping = THREE.EquirectangularReflectionMapping;
  eqTex.colorSpace = THREE.SRGBColorSpace;

  const envRT = pmrem.fromEquirectangular(eqTex);
  eqTex.dispose();
  pmrem.dispose();
  return envRT.texture;
}

// 1024x512 crisp Holographic Gate Banner
export function createGateLabel() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  function draw(mainText, subText, style, chargePct = 0, shootable = false) {
    ctx.clearRect(0, 0, 1024, 512);

    let topC, botC, borderC;
    if (style === 'bad') {
      topC = 'rgba(239, 68, 68, 0.78)';
      botC = 'rgba(153, 27, 27, 0.92)';
      borderC = '#ff8787';
    } else if (style === 'stat') {
      topC = 'rgba(251, 191, 36, 0.82)';
      botC = 'rgba(180, 83, 9, 0.92)';
      borderC = '#fef08a';
    } else if (style === 'mult') {
      topC = 'rgba(34, 211, 238, 0.80)';
      botC = 'rgba(37, 99, 235, 0.92)';
      borderC = '#a5f3fc';
    } else {
      topC = 'rgba(6, 182, 212, 0.80)';
      botC = 'rgba(14, 116, 144, 0.92)';
      borderC = '#67e8f9';
    }

    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, topC);
    grad.addColorStop(1, botC);

    roundRect(ctx, 18, 18, 988, 476, 44);
    ctx.fillStyle = grad;
    ctx.fill();

    // Glossy diagonal glass sheen
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.moveTo(-60, 0);
    ctx.lineTo(440, 0);
    ctx.lineTo(200, 512);
    ctx.lineTo(-260, 512);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = borderC;
    ctx.lineWidth = 16;
    roundRect(ctx, 18, 18, 988, 476, 44);
    ctx.stroke();

    if (shootable) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      roundRect(ctx, 80, 412, 864, 34, 17);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      roundRect(ctx, 84, 416, Math.max(24, 856 * chargePct), 26, 13);
      ctx.fill();

      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.font = '900 42px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🎯 SHOOT TO BOOST', 512, 92);
    } else if (subText) {
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.font = '900 48px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(subText, 512, 96);
    }

    ctx.font = mainText.length > 5
      ? '900 144px system-ui, sans-serif'
      : '900 220px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const centerY = shootable || subText ? 268 : 258;
    ctx.lineWidth = 26;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.lineJoin = 'round';
    ctx.strokeText(mainText, 512, centerY);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(mainText, 512, centerY);

    tex.needsUpdate = true;
  }

  return { tex, draw };
}

// 512x512 Transparent HP Plaque overlay rendered cleanly over textured crates & fortresses
export function createBadgePlaque() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  function draw(numText, topTag = '', accentHex = '#fde047') {
    ctx.clearRect(0, 0, 512, 512);

    // Center badge box so gorgeous crate armor stays framed all around!
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    roundRect(ctx, 56, 136, 400, 240, 42);
    ctx.fill();

    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 14;
    roundRect(ctx, 56, 136, 400, 240, 42);
    ctx.stroke();

    if (topTag) {
      ctx.fillStyle = accentHex;
      ctx.font = '900 40px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(topTag, 256, 108);
    }

    const txt = String(numText);
    ctx.font = txt.length >= 4
      ? '900 108px system-ui, sans-serif'
      : '900 148px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 14;
    ctx.strokeStyle = '#000';
    ctx.strokeText(txt, 256, 260);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(txt, 256, 260);

    tex.needsUpdate = true;
  }

  return { tex, draw };
}

// Fiery glowing Overdrive Booster Pad texture (matching Image 1 floor pads!)
export function createBoostPadTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  const g = ctx.createRadialGradient(256, 256, 20, 256, 256, 250);
  g.addColorStop(0, '#fef08a');
  g.addColorStop(0.5, '#f97316');
  g.addColorStop(1, '#dc2626');
  roundRect(ctx, 16, 16, 480, 480, 52);
  ctx.fillStyle = g;
  ctx.fill();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 18;
  roundRect(ctx, 16, 16, 480, 480, 52);
  ctx.stroke();

  // Triple forward speed chevrons
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 34;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  [170, 265, 360].forEach((cy) => {
    ctx.beginPath();
    ctx.moveTo(150, cy + 52);
    ctx.lineTo(256, cy - 32);
    ctx.lineTo(362, cy + 52);
    ctx.stroke();
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
