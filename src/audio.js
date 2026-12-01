class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.lofi = null;
    this.delay = null;
    this.feedback = null;
    this.compressor = null;
    this._noiseBuf = null;
    this.muted = false;
    this.currentTrack = null;
    this.isBoss = false;
    this.step = 0;
    this.bpm = 84;
    this.nextNoteTime = 0;
    this.timerID = null;
  }

  ensure() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.85;
        this.lofi = this.ctx.createBiquadFilter();
        this.lofi.type = 'lowpass';
        this.lofi.frequency.value = 2600;
        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -16;
        this.compressor.ratio.value = 6;
        this.delay = this.ctx.createDelay(1.0);
        this.delay.delayTime.value = 0.28;
        this.feedback = this.ctx.createGain();
        this.feedback.gain.value = 0.22;
        const wet = this.ctx.createGain();
        wet.gain.value = 0.28;

        this.lofi.connect(this.compressor);
        this.compressor.connect(this.master);
        this.master.connect(this.ctx.destination);
        this.lofi.connect(this.delay);
        this.delay.connect(this.feedback);
        this.feedback.connect(this.delay);
        this.delay.connect(wet);
        wet.connect(this.master);

        const len = this.ctx.sampleRate;
        const buf = this.ctx.createBuffer(1, len, len);
        const d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        this._noiseBuf = buf;
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return !this.muted;
    } catch {
      return false;
    }
  }

  setMuted(val) {
    this.muted = !!val;
    if (this.master && this.ctx) this.master.gain.setValueAtTime(this.muted ? 0 : 0.85, this.ctx.currentTime);
    if (this.muted) this.stopMusic();
    else if (this.currentTrack) this.playWorldMusic(this.currentTrack, this.isBoss);
    try { window.AenroxBridge?.setMusicEnabled?.(!this.muted); } catch {}
  }

  playMusic(trackOrWorldId) {
    const clean = String(trackOrWorldId || 'menu').replace(/\.wav$/i, '').replace(/^bgm_?/i, '');
    const map = { menu: 'menu', ocean: 'ocean', sky: 'ocean', magma: 'magma', neon: 'neon', skyline: 'skyline', canyon: 'skyline', boss: 'magma' };
    this.playWorldMusic(map[clean] || 'menu', clean === 'boss');
  }

  playWorldMusic(worldId, isBoss = false) {
    this.currentTrack = worldId || 'menu';
    this.isBoss = !!isBoss;
    try {
      if (window.AenroxBridge?.playMusicTrack && worldId !== 'menu') {
        window.AenroxBridge.setMusicEnabled(!this.muted);
      }
    } catch {}
    if (this.muted || !this.ensure() || !this.ctx) return;
    if (this.timerID) {
      clearInterval(this.timerID);
      this.timerID = null;
    }
    this.bpm = { menu: 84, ocean: 96, magma: 126, neon: 118, skyline: 104 }[this.currentTrack] || 84;
    this.step = 0;
    this.nextNoteTime = this.ctx.currentTime + 0.08;
    this.timerID = setInterval(() => this._sched(), 35);
  }

  stopMusic() {
    if (this.timerID) {
      clearInterval(this.timerID);
      this.timerID = null;
    }
  }

  _sched() {
    if (!this.ctx || this.ctx.state === 'suspended' || this.muted) return;
    while (this.nextNoteTime < this.ctx.currentTime + 0.12) {
      this._step(this.step, this.nextNoteTime);
      this.nextNoteTime += (60.0 / this.bpm) / 4;
      this.step = (this.step + 1) % 32;
    }
  }

  _note(freq, t, dur, wave = 'triangle', vol = 0.045, detune = 0) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = wave;
    o.frequency.setValueAtTime(freq, t);
    if (detune) o.detune.value = detune;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.lofi);
    o.start(t); o.stop(t + dur + 0.02);
  }

  _step(s, t) {
    if (!this.currentTrack) return;
    const type = this.currentTrack;
    const b = this.isBoss;
    if (s % 8 === 0 || (b && s % 8 === 6)) this._playKick(t, type);
    if (s % 8 === 4) this._playSnare(t, type);
    if (s % 2 === 0 || (b && s % 2 === 1)) this._playHat(t, type);

    if (type === 'menu') this._playMenu(s, t);
    else if (type === 'ocean') this._playOcean(s, t);
    else if (type === 'magma') this._playMagma(s, t);
    else if (type === 'neon') this._playNeon(s, t);
    else this._playSkyline(s, t);
  }

  _playMenu(s, t) {
    const chords = [
      [174.61, 220.00, 261.63, 329.63],
      [164.81, 196.00, 246.94, 293.66],
      [146.83, 174.61, 220.00, 261.63],
      [130.81, 164.81, 196.00, 246.94],
    ];
    const lead = [659.25, 587.33, 523.25, 440.00, 523.25, 587.33, 493.88, 392.00];
    const idx = Math.floor(s / 8) % 4;
    if (s % 8 === 0) {
      chords[idx].forEach((f, i) => this._note(f, t, 1.35, 'triangle', 0.036, i * 3 - 4));
      this._note(chords[idx][0] / 2, t, 1.1, 'sine', 0.09);
    }
    if (s % 4 === 2) this._note(lead[(s >> 2) % lead.length], t, 0.55, 'sine', 0.042);
  }

  _playOcean(s, t) {
    const chords = [
      [261.63, 329.63, 392.00, 493.88],
      [220.00, 261.63, 329.63, 392.00],
      [174.61, 220.00, 261.63, 329.63],
      [196.00, 246.94, 293.66, 392.00],
    ];
    const melody = [523.25, 659.25, 783.99, 659.25, 523.25, 440.00, 587.33, 493.88];
    const idx = Math.floor(s / 8) % 4;
    if (s % 8 === 0) {
      chords[idx].forEach((f, i) => this._note(f, t, 1.1, 'triangle', 0.032, i * 2));
      this._note(chords[idx][0] / 2, t, 0.85, 'sine', 0.085);
    }
    if (s % 4 === 0) this._note(melody[(s >> 2) % melody.length], t, 0.45, 'sine', 0.048);
  }

  _playMagma(s, t) {
    const riff = [55.0, 55.0, 65.41, 55.0, 73.42, 55.0, 61.74, 55.0];
    const lead = [220.0, 233.08, 293.66, 220.0, 329.63, 293.66, 233.08, 220.0];
    if (s % 2 === 0) this._note(riff[(s >> 1) % riff.length], t, 0.22, 'sawtooth', 0.055);
    if (s % 4 === 0) this._note(lead[(s >> 2) % lead.length], t, 0.35, 'sawtooth', 0.035, -8);
  }

  _playNeon(s, t) {
    const bass = [110.0, 110.0, 130.81, 146.83];
    const arp = [220.0, 261.63, 329.63, 392.0, 440.0, 392.0, 329.63, 261.63];
    const bi = Math.floor(s / 8) % 4;
    if (s % 2 === 0) this._note(bass[bi] * ((s % 4 === 0) ? 1 : 2), t, 0.16, 'sawtooth', 0.04);
    if (s % 2 === 0) this._note(arp[(s >> 1) % arp.length], t, 0.18, 'triangle', 0.038);
    if (s % 8 === 0) this._note(bass[bi] * 2, t, 0.9, 'sine', 0.05);
  }

  _playSkyline(s, t) {
    const pad = [261.63, 220.00, 196.00, 246.94];
    const arp = [523.25, 659.25, 783.99, 987.77];
    const idx = Math.floor(s / 8) % 4;
    if (s % 8 === 0) {
      this._note(pad[idx], t, 1.25, 'triangle', 0.045);
      this._note(pad[idx] / 2, t, 1.1, 'sine', 0.075);
    }
    if (s % 4 === 2) this._note(arp[(s >> 2) % arp.length], t, 0.45, 'sine', 0.04);
  }

  _playKick(t, type) {
    const osc = this.ctx.createOscillator(), gain = this.ctx.createGain();
    osc.frequency.setValueAtTime(type === 'magma' ? 140 : 105, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.18);
    gain.gain.setValueAtTime(0.32, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    osc.connect(gain).connect(this.lofi);
    osc.start(t); osc.stop(t + 0.25);
  }

  _playSnare(t, type) {
    if (!this._noiseBuf) return;
    const s = this.ctx.createBufferSource(); s.buffer = this._noiseBuf;
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = type === 'menu' ? 1100 : 1800;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(type === 'menu' ? 0.07 : 0.11, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    s.connect(f).connect(g).connect(this.lofi);
    s.start(t); s.stop(t + 0.15);
  }

  _playHat(t, type) {
    if (!this._noiseBuf) return;
    const s = this.ctx.createBufferSource(); s.buffer = this._noiseBuf;
    const f = this.ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 5200;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(type === 'menu' ? 0.028 : 0.042, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
    s.connect(f).connect(g).connect(this.lofi);
    s.start(t); s.stop(t + 0.045);
  }

  haptic(kind = 'tap') {
    try {
      if (window.AenroxBridge) {
        if (kind === 'tap' && window.AenroxBridge.hapticTap) window.AenroxBridge.hapticTap();
        else if (kind === 'hit' && window.AenroxBridge.hapticMatch) window.AenroxBridge.hapticMatch();
        else if (kind === 'combo' && window.AenroxBridge.hapticCombo) window.AenroxBridge.hapticCombo();
        else if (kind === 'win' && window.AenroxBridge.hapticWin) window.AenroxBridge.hapticWin();
        return;
      }
      navigator.vibrate?.(kind === 'win' ? 50 : kind === 'heavy' ? 40 : 12);
    } catch {}
  }

  tone(freq, dur, type = 'sine', vol = 0.08, slideTo = null, delay = 0) {
    if (!this.ensure() || !this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator(), gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t + dur);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t); osc.stop(t + dur + 0.03);
  }

  shot(tier = 0) { this.tone(760 - tier * 80, 0.08, 'triangle', 0.045, 220); }
  shoot(tier = 0) { this.shot(tier); }
  enemyDie(boss = false) { this.tone(260, boss ? 0.45 : 0.2, 'sawtooth', 0.07, 55); }
  gateGood(isMult = false) {
    this.tone(523.25, 0.12, 'sine', 0.07);
    this.tone(783.99, 0.16, 'sine', 0.07, null, 0.07);
    if (isMult) this.tone(1046.5, 0.2, 'sine', 0.07, null, 0.14);
  }
  gateBad() { this.tone(200, 0.25, 'sawtooth', 0.07, 90); }
  gateCharge(good = true) { this.tone(good ? 460 : 190, 0.14, 'triangle', 0.05, good ? 880 : 95); }
  crateHit() { this.tone(240, 0.06, 'triangle', 0.05, 130); }
  crateBreak() { this.tone(160, 0.22, 'sawtooth', 0.07, 65); }
  explosion() { this.tone(95, 0.4, 'sawtooth', 0.09, 35); }
  boom() { this.explosion(); }
  champion() { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.18, 'triangle', 0.065, null, i * 0.08)); }
  clash() { this.tone(420, 0.1, 'triangle', 0.055, 160); }
  squish() {
    this.tone(360, 0.14, 'sine', 0.11, 55);
    this.tone(140, 0.18, 'triangle', 0.09, 28, 0.03);
  }
  coin() { this.tone(987.77, 0.07, 'sine', 0.055); this.tone(1318.5, 0.1, 'sine', 0.055, null, 0.05); }
  ui() { this.tone(660, 0.05, 'sine', 0.04); }
  click() { this.ui(); }
  win() { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.26, 'triangle', 0.075, null, i * 0.1)); }
  lose() { [440, 349.23, 293.66, 220].forEach((f, i) => this.tone(f, 0.3, 'sawtooth', 0.065, null, i * 0.16)); }
  weaponUp() { [392, 523.25, 659.25, 783.99].forEach((f, i) => this.tone(f, 0.14, 'triangle', 0.06, null, i * 0.06)); }
}

export const sfx = new SoundEngine();
