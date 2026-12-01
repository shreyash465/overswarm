import { WORLDS } from './config.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getRunSquadCap(levelNum = 1, startSquadLv = 0) {
  return Math.round(32 + Math.pow(Math.max(1, levelNum), 1.06) * 0.72 + Math.max(0, startSquadLv || 0) * 3.8);
}

export function generateLevel(levelNum) {
  const lv = Math.max(1, Math.min(1000, Math.round(levelNum)));
  const rng = mulberry32(lv * 9973 + 1337);
  const worldIdx = Math.floor((lv - 1) / 5) % WORLDS.length;
  const world = WORLDS[worldIdx];
  const isBossLevel = lv % 5 === 0;
  const stageInWorld = ((lv - 1) % 5) + 1;
  const length = 295 + Math.min(lv, 40) * 10 + (isBossLevel ? 45 : 0);
  const GATE_X = 3.1;

  const makeGate = (z, x, op, val, shootable, kind = 'squad', oscillate = null) => ({
    z, x, baseX: x, width: oscillate ? 4.4 : 6.0, op, val, shootable,
    hitsPerStep: shootable ? 2 : 0, hits: 0, kind, oscillate, passed: false
  });

  const gates = [], crates = [], barrels = [], enemies = [], pickups = [], obstacles = [], boostPads = [], bonusWalls = [], powerups = [];
  const HURDLE_KINDS = ['saw', 'roller', 'hammer', 'laser', 'wall'];
  const POWERUP_KINDS = ['shield', 'magnet', 'overdrive'];

  const starterHp = Math.round(5 + Math.min(lv, 30) * 1.1 + Math.max(0, lv - 30) * 0.8);
  crates.push({ z: 24, x: 0, width: 2.5, hp: starterHp, maxHp: starterHp, reward: 'coins', coins: 15 + Math.floor(lv * 0.6), broken: false });

  if (lv === 1) {
    gates.push(makeGate(42, -GATE_X, '+', 3, true), makeGate(42, GATE_X, '+', 6, false));
  } else {
    gates.push(
      makeGate(42, -GATE_X, '+', 3 + Math.min(25, Math.floor(lv * 0.12)), true),
      makeGate(42, GATE_X, '-', 2 + Math.min(18, Math.floor(lv * 0.08)), true)
    );
  }

  const difficulty = 1 + Math.min(lv - 1, 25) * 0.25 + Math.max(0, lv - 26) * 0.12 + Math.max(0, lv - 200) * 0.08;
  const maxMultGates = lv <= 14 ? 1 : lv <= 99 ? 2 : 3;
  let multGatesPlaced = 0;
  let weaponDropsPlaced = 0;
  let z = 72;

  while (z < length - 92) {
    const roll = rng();
    if (roll < 0.34) {
      if (multGatesPlaced < maxMultGates && lv >= 2 && rng() < 0.26) {
        gates.push(makeGate(z, 0, '×', (lv >= 30 && rng() < 0.35) ? 3 : 2, false, 'squad', {
          amp: 3.6, speed: 1.9 + rng() * 0.8, phase: rng() * Math.PI * 2
        }));
        multGatesPlaced++;
      } else {
        const leftGood = rng() < 0.5;
        if (rng() < 0.32) {
          const op = rng() < 0.5 ? 'rate' : 'dmg';
          const val = op === 'rate' ? 25 : 30;
          gates.push(makeGate(z, leftGood ? -GATE_X : GATE_X, op, val, true, 'stat'));
          gates.push(makeGate(z, leftGood ? GATE_X : -GATE_X, '-', Math.round(2 + difficulty * 1.1), true, 'squad'));
        } else {
          const useMult = multGatesPlaced < maxMultGates && rng() < 0.25;
          const goodOp = useMult ? '×' : '+';
          const goodVal = useMult ? 2 : Math.round(3 + Math.min(60, lv * 0.08) + rng() * (3 + Math.min(18, lv * 0.04)));
          const badOp = lv >= 4 && rng() < 0.24 ? '÷' : '-';
          const badVal = badOp === '÷' ? 2 : Math.round(2 + difficulty * 1.2 + rng() * 3);
          gates.push(makeGate(z, leftGood ? -GATE_X : GATE_X, goodOp, goodVal, !useMult, 'squad'));
          gates.push(makeGate(z, leftGood ? GATE_X : -GATE_X, badOp, badVal, badOp === '-', 'squad'));
          if (useMult) multGatesPlaced++;
        }
      }
      z += 28 + rng() * 10;
    } else if (roll < 0.62) {
      const ex = (rng() - 0.5) * 6.8;
      if (lv >= 4 && rng() < 0.22) {
        enemies.push({ z, x: ex, type: 'fortress', count: 1, hpPerUnit: Math.round(28 + difficulty * 16), spawnTimer: 0.4, speed: 0, radius: 1.9 });
      } else if (lv >= 3 && rng() < 0.26) {
        enemies.push({ z, x: ex, type: 'brute', count: Math.min(6, 1 + Math.floor(rng() * 3)), hpPerUnit: Math.round(14 + difficulty * 7), speed: 2.8, radius: 1.8 });
      } else {
        enemies.push({ z, x: ex, type: 'enemy', count: Math.min(28, Math.round(5 + difficulty * 2.1 + rng() * 5)), hpPerUnit: Math.round(3 + difficulty * 1.45), speed: 3.1, radius: 1.7 });
      }
      if (rng() < 0.45) {
        barrels.push({ z: z - 4, x: Math.max(-4.5, Math.min(4.5, ex + (rng() < 0.5 ? -2.2 : 2.2))), exploded: false });
      } else {
        const isWep = weaponDropsPlaced < 3 && rng() < 0.22;
        if (isWep) weaponDropsPlaced++;
        const hp = Math.round(8 + difficulty * 4.5);
        crates.push({ z: z + 7, x: -Math.sign(ex || 1) * (1.8 + rng() * 2.2), width: 2.35, hp, maxHp: hp, reward: isWep ? 'weapon' : 'coins', coins: 20 + lv * 2, broken: false });
      }
      z += 29 + rng() * 11;
    } else if (roll < 0.86) {
      const hKind = HURDLE_KINDS[Math.floor(rng() * HURDLE_KINDS.length)];
      const hx = hKind === 'laser' ? (rng() < 0.5 ? -1.8 : 1.8) : (rng() - 0.5) * 6.4;
      obstacles.push({
        z,
        x: hx,
        baseX: hx,
        kind: hKind,
        radius: 0.9 + rng() * 0.3,
        moveAmp: hKind === 'saw' ? 2.1 + rng() * 1.1 : 0,
        moveSpeed: 1.8 + rng() * 1.1,
        phase: rng() * Math.PI * 2,
      });
      if (rng() < 0.45) {
        boostPads.push({ z: z + 5, x: -Math.sign(hx || 1) * (1.8 + rng() * 2.0), used: false });
      } else if (rng() < 0.55) {
        const pk = POWERUP_KINDS[Math.floor(rng() * POWERUP_KINDS.length)];
        powerups.push({ z: z + 5, x: -Math.sign(hx || 1) * (1.6 + rng() * 2.2), kind: pk, collected: false });
      } else if (weaponDropsPlaced < 3) {
        weaponDropsPlaced++;
        pickups.push({ z: z + 5, x: (rng() - 0.5) * 5, collected: false });
      }
      z += 23 + rng() * 7;
    } else {
      const x1 = (rng() - 0.5) * 6;
      const x2 = (rng() - 0.5) * 6;
      const hp1 = Math.round(8 + difficulty * 3.8);
      const hp2 = Math.round(8 + difficulty * 3.8);
      crates.push({ z, x: x1, width: 2.35, hp: hp1, maxHp: hp1, reward: 'coins', coins: 15 + Math.floor(lv * 0.5), broken: false });
      crates.push({ z: z + 7, x: x2, width: 2.35, hp: hp2, maxHp: hp2, reward: 'coins', coins: 15 + Math.floor(lv * 0.5), broken: false });
      if (rng() < 0.6) {
        const pk = POWERUP_KINDS[Math.floor(rng() * POWERUP_KINDS.length)];
        powerups.push({ z: z + 3.5, x: -Math.sign(x1 || 1) * 2.4, kind: pk, collected: false });
      }
      z += 24 + rng() * 8;
    }
  }

  // Ensure every stage always has at least 2 varied interactive hurdles & 1 powerup!
  if (obstacles.length < 2 && length > 160) {
    obstacles.push({
      z: 96, x: 0, baseX: 0, kind: HURDLE_KINDS[lv % HURDLE_KINDS.length],
      radius: 1.0, moveAmp: 2.3, moveSpeed: 2.1, phase: 0.4,
    });
    obstacles.push({
      z: Math.min(length - 100, 168), x: (lv % 2 === 0 ? -2.2 : 2.2), baseX: (lv % 2 === 0 ? -2.2 : 2.2),
      kind: HURDLE_KINDS[(lv + 2) % HURDLE_KINDS.length],
      radius: 1.0, moveAmp: 2.0, moveSpeed: 2.3, phase: 1.7,
    });
  }
  if (powerups.length === 0) {
    powerups.push({ z: 62, x: 2.4, kind: POWERUP_KINDS[lv % POWERUP_KINDS.length], collected: false });
  }

  const bossZ = length - 56;
  if (isBossLevel) {
    enemies.push({ z: bossZ, x: 0, type: 'boss', count: 1, hpPerUnit: Math.round(115 + difficulty * 38), speed: 1.6, radius: 2.6 });
  } else {
    enemies.push({ z: bossZ, x: 0, type: 'fortress', count: 1, hpPerUnit: Math.round(45 + difficulty * 22), spawnTimer: 0.3, speed: 0, radius: 2.0 });
  }

  const finishZ = length - 12;
  const colors = [0x38bdf8, 0xf59e0b, 0xf43f5e];
  const labels = ['×2', '×3', '×5'];
  for (let i = 0; i < 3; i++) {
    bonusWalls.push({
      z: finishZ + 18 + i * 18, x: 0, width: 11.4, multLabel: labels[i],
      hp: Math.round(30 + difficulty * 16 * (i + 1)), color: colors[i], broken: false
    });
  }

  return { levelNum: lv, world, worldIdx, stageInWorld, isBossLevel, length, finishZ, gates, crates, barrels, enemies, pickups, obstacles, boostPads, powerups, bonusWalls };
}
