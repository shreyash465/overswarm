// OVERSWARM v2.0 HD — Tactile Polyphonic Audio + Native Android MediaPlayer BGM & Haptics

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicMuted = false;
    this.lastShotTime = 0;
    this.lastTickTime = 0;
    this.lastCoinTime = 0;
    this.lastHapticTime = 0;
    this.comboStep = 0;
    this.webBgm = null;
    this.currentTrack = '';
  }

  ensure() {
    if (this.muted) return false;
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        this.ctx = new AC();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return true;
    } catch {
      return false;
    }
  }

  setMuted(m) {
    this.muted = !!m;
    this.musicMuted = !!m;
    if (window.AenroxBridge && window.AenroxBridge.setMusicEnabled) {
      try {
        window.AenroxBridge.setMusicEnabled(!this.musicMuted);
      } catch {}
    } else if (this.webBgm) {
      if (this.musicMuted) this.webBgm.pause();
      else if (this.currentTrack) this.webBgm.play().catch(() => {});
    }
  }

  playMusic(trackFile) {
    if (!trackFile) return;
    this.currentTrack = trackFile;
    if (window.AenroxBridge && window.AenroxBridge.playMusicTrack) {
      try {
        window.AenroxBridge.setMusicEnabled(!this.musicMuted);
        window.AenroxBridge.playMusicTrack(trackFile);
      } catch {}
      return;
    }
    try {
      if (!this.webBgm) {
        this.webBgm = new Audio();
        this.webBgm.loop = true;
        this.webBgm.volume = 0.28;
      }
      if (!this.webBgm.src.endsWith(trackFile)) {
        this.webBgm.src = `assets/audio/${trackFile}`;
      }
      if (!this.musicMuted) {
        this.webBgm.play().catch(() => {});
      }
    } catch {}
  }

  stopMusic() {
    if (this.webBgm) {
      try {
        this.webBgm.pause();
      } catch {}
    }
  }

  haptic(kind = 'tap') {
    const now = performance.now();
    if (now - this.lastHapticTime < 45) return;
    this.lastHapticTime = now;
    try {
      if (window.AenroxBridge) {
        if (kind === 'tap' && window.AenroxBridge.hapticTap) window.AenroxBridge.hapticTap();
        else if (kind === 'hit' && window.AenroxBridge.hapticMatch) window.AenroxBridge.hapticMatch();
        else if (kind === 'combo' && window.AenroxBridge.hapticCombo) window.AenroxBridge.hapticCombo();
        else if (kind === 'win' && window.AenroxBridge.hapticWin) window.AenroxBridge.hapticWin();
        return;
      }
      if (window.CandyBridge && window.CandyBridge.vibrate) {
        window.CandyBridge.vibrate(kind === 'win' ? 60 : kind === 'combo' ? 28 : 12);
      } else if (navigator.vibrate) {
        navigator.vibrate(kind === 'win' ? 50 : 12);
      }
    } catch {}
  }

  tone(freq, dur, type = 'sine', vol = 0.08, slideTo = null, delay = 0) {
    if (!this.ensure()) return;
    try {
      const t = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
      }
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.007);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.01);
    } catch {}
  }

  noise(dur, vol = 0.05, filterFreq = 1200) {
    if (!this.ensure()) return;
    try {
      const rate = this.ctx.sampleRate;
      const len = Math.max(1, Math.floor(rate * dur));
      const buf = this.ctx.createBuffer(1, len, rate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = filterFreq;
      filter.Q.value = 1.2;

      const gain = this.ctx.createGain();
      const t = this.ctx.currentTime;
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(t);
    } catch {}
  }

  shoot(tier) {
    const now = performance.now();
    const minInterval = tier >= 4 ? 42 : 65;
    if (now - this.lastShotTime < minInterval) return;
    this.lastShotTime = now;

    if (tier <= 1) {
      this.tone(540, 0.045, 'triangle', 0.032, 190);
    } else if (tier === 2) {
      this.tone(310, 0.075, 'sawtooth', 0.038, 95);
      this.noise(0.045, 0.025, 1600);
    } else if (tier <= 4) {
      this.tone(680, 0.04, 'square', 0.024, 240);
      this.noise(0.03, 0.022, 2400);
    } else if (tier === 5) {
      this.tone(940, 0.055, 'sine', 0.032, 420);
    } else {
      this.tone(240, 0.11, 'sawtooth', 0.045, 70);
      this.noise(0.08, 0.035, 900);
    }
  }

  gateCharge(positive) {
    const now = performance.now();
    if (now - this.lastTickTime < 42) return;
    this.lastTickTime = now;
    this.comboStep = (this.comboStep + 1) % 10;
    const base = positive ? 560 : 380;
    const freq = base + this.comboStep * 42;
    this.tone(freq, 0.055, 'sine', 0.05, freq * 1.2);
  }

  crateHit() {
    const now = performance.now();
    if (now - this.lastTickTime < 48) return;
    this.lastTickTime = now;
    this.tone(300 + Math.random() * 60, 0.04, 'triangle', 0.035, 130);
  }

  crateBreak() {
    this.noise(0.14, 0.06, 1400);
    this.tone(440, 0.09, 'triangle', 0.06, 680);
    this.tone(680, 0.12, 'sine', 0.055, 980, 0.04);
    this.haptic('hit');
  }

  gateGood(isMult = false) {
    if (isMult) {
      this.tone(523, 0.09, 'sine', 0.09, null, 0);
      this.tone(659, 0.09, 'sine', 0.09, null, 0.05);
      this.tone(784, 0.11, 'sine', 0.09, null, 0.10);
      this.tone(1047, 0.18, 'triangle', 0.10, null, 0.15);
      this.haptic('combo');
    } else {
      this.tone(587, 0.08, 'sine', 0.08, null, 0);
      this.tone(880, 0.12, 'triangle', 0.085, null, 0.055);
      this.haptic('tap');
    }
  }

  gateBad() {
    this.tone(240, 0.14, 'sawtooth', 0.055, 130);
    this.tone(175, 0.20, 'sawtooth', 0.05, 95, 0.07);
    this.haptic('hit');
  }

  champion() {
    [392, 523, 659, 784, 1047, 1318].forEach((f, i) => {
      this.tone(f, 0.13, 'triangle', 0.09, null, i * 0.05);
    });
    this.haptic('combo');
  }

  weaponUp() {
    [440, 554, 659, 880, 1108].forEach((f, i) => {
      this.tone(f, 0.10, 'triangle', 0.075, null, i * 0.055);
    });
    this.haptic('combo');
  }

  boom(big = false) {
    this.noise(big ? 0.35 : 0.18, big ? 0.11 : 0.065, big ? 480 : 750);
    this.tone(big ? 110 : 160, big ? 0.32 : 0.16, 'sawtooth', big ? 0.09 : 0.055, 35);
    this.haptic(big ? 'win' : 'hit');
  }

  coin() {
    const now = performance.now();
    if (now - this.lastCoinTime < 45) return;
    this.lastCoinTime = now;
    this.tone(1240, 0.06, 'sine', 0.045, null, 0);
    this.tone(1660, 0.09, 'sine', 0.04, null, 0.035);
  }

  clash() {
    const now = performance.now();
    if (now - this.lastTickTime < 55) return;
    this.lastTickTime = now;
    this.noise(0.06, 0.04, 1800);
    this.tone(190, 0.06, 'square', 0.03, 90);
    this.haptic('tap');
  }

  win() {
    [523, 659, 784, 1047, 1318].forEach((f, i) => {
      this.tone(f, 0.22, 'triangle', 0.09, null, i * 0.095);
    });
    this.haptic('win');
  }

  lose() {
    [392, 349, 311, 220].forEach((f, i) => {
      this.tone(f, 0.24, 'sawtooth', 0.055, f * 0.85, i * 0.14);
    });
    this.haptic('combo');
  }

  click() {
    this.tone(860, 0.04, 'sine', 0.045, 1040);
    this.haptic('tap');
  }
}

export const sfx = new SoundEngine();
