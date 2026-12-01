class SoundEngine {
  constructor() {
    this.ctx = null; this.muted = false; this.timer = null;
    this.world = 'ocean'; this.boss = false; this.step = 0; this.nextT = 0;
    this._n = null;
  }
  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14; comp.knee.value = 24; comp.ratio.value = 4;
      comp.attack.value = .004; comp.release.value = .18;
      this.master = this.ctx.createGain(); this.master.gain.value = .9;
      this.master.connect(comp); comp.connect(this.ctx.destination);
      const len = this.ctx.sampleRate, buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this._n = buf;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }
  setMuted(m) {
    this.muted = m;
    if (m) this.stopMusic();
    window.AenroxBridge?.setMusicEnabled?.(!m);
  }
  tone(freq, dur, type = 'sine', vol = .08, slideTo = null, delay = 0) {
    if (this.muted) return;
    const c = this.ensure(), t = c.currentTime + delay;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + .008);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + .03);
  }
  noise(dur, vol, type = 'highpass', freq = 1200, delay = 0) {
    if (this.muted) return;
    const c = this.ensure(), t = c.currentTime + delay;
    const s = c.createBufferSource(); s.buffer = this._n;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t); s.stop(t + dur + .02);
  }
  kick(vol = .5, delay = 0) {
    if (this.muted) return;
    const c = this.ensure(), t = c.currentTime + delay;
    const o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + .12);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + .18);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + .2);
  }
  haptic(kind = 'tap') {
    if (kind === 'heavy') navigator.vibrate?.(40);
    else if (kind === 'win') navigator.vibrate?.([30, 40, 60]);
    else navigator.vibrate?.(12);
  }
  shot(tier = 0) {
    this.tone(880 - tier * 120, .09, 'square', .05, 220);
    this.noise(.05, .03, 'highpass', 3000);
  }
  shoot(tier = 0) { this.shot(tier); }
  enemyDie(boss = false) {
    this.tone(300, .25, 'sawtooth', .08, 60);
    this.noise(.2, .06, 'bandpass', 800);
    if (boss) { this.tone(120, .5, 'sawtooth', .1, 40); this.noise(.4, .08, 'lowpass', 400); }
  }
  gateGood(isMult = false) {
    this.tone(523, .12, 'sine', .07);
    this.tone(784, .16, 'sine', .07, null, .08);
    if (isMult) this.tone(1046, .2, 'sine', .06, null, .16);
  }
  gateBad() { this.tone(220, .3, 'sawtooth', .08, 110); this.noise(.2, .05, 'lowpass', 500); }
  gateCharge(good = true) { this.tone(good ? 440 : 180, .15, 'triangle', .05, good ? 880 : 90); }
  crateHit() { this.tone(180, .08, 'square', .06, 120); this.noise(.06, .04, 'bandpass', 1500); }
  crateBreak() { this.noise(.25, .08, 'bandpass', 900); this.tone(140, .2, 'sawtooth', .06, 70); }
  explosion() { this.noise(.5, .12, 'lowpass', 600); this.tone(90, .4, 'sawtooth', .1, 40); }
  boom() { this.explosion(); }
  champion() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, .2, 'triangle', .07, null, i * .09)); }
  clash() { this.tone(600, .1, 'square', .06, 300); this.noise(.1, .05, 'highpass', 2000); }
  coin() { this.tone(988, .08, 'sine', .06); this.tone(1319, .12, 'sine', .06, null, .06); }
  ui() { this.tone(660, .06, 'sine', .04); }
  click() { this.ui(); }
  win() { [523, 659, 784, 1046, 1319].forEach((f, i) => this.tone(f, .3, 'triangle', .08, null, i * .12)); }
  lose() { [440, 349, 294, 220].forEach((f, i) => this.tone(f, .35, 'sawtooth', .07, null, i * .18)); }
  weaponUp() { [392, 523, 659, 784].forEach((f, i) => this.tone(f, .15, 'square', .06, null, i * .07)); }
  playMusic(trackOrWorldId) {
    const map = { ocean: 'ocean', magma: 'magma', neon: 'neon', skyline: 'skyline', boss: 'ocean' };
    const id = String(trackOrWorldId).replace(/\.wav$/i, '').replace(/^bgm_?/i, '');
    this.playWorldMusic(map[id] || 'ocean', id === 'boss');
  }
  playWorldMusic(worldId, isBoss = false) {
    this.world = worldId; this.boss = isBoss;
    if (this.muted) return;
    this.ensure();
    this.stopMusic();
    this.step = 0; this.nextT = this.ctx.currentTime + .1;
    this.timer = setInterval(() => this._sched(), 25);
  }
  stopMusic() { if (this.timer) { clearInterval(this.timer); this.timer = null; } }
  _sched() {
    const c = this.ctx, spb = 60 / this._bpm() / 4;
    while (this.nextT < c.currentTime + .12) {
      this._step(this.step % 16, this.nextT);
      this.nextT += spb; this.step++;
    }
  }
  _bpm() { return { ocean: 112, magma: 136, neon: 128, skyline: 122 }[this.world] || 112; }
  _step(s, t) {
    const w = this.world, b = this.boss;
    if (w === 'ocean') {
      const bass = [174.6, 130.8, 110, 130.8][Math.floor(s / 4)];
      if (s % 4 === 0) this._pad(bass, t, .35, .05);
      const mel = [523, 587, 659, 784, 880, 1046];
      if (s % 2 === 0) this._pluck(mel[(s / 2) % 6], t, .18, .06);
      if (b && s % 2 === 0) this._sub(bass / 2, t, .15, .08);
    } else if (w === 'magma') {
      const riff = [82.4, 82.4, 98, 82.4, 110, 82.4, 98, 82.4];
      if (s % 2 === 0) this._dist(riff[(s / 2) % 8], t, .18, .09);
      if (s % 4 === 0) this.kick(.5, t - this.ctx.currentTime);
      if (s % 4 === 2) this.noise(.1, .06, 'bandpass', 1800, t - this.ctx.currentTime);
      if (b && s % 2 === 0) this._sub(41.2, t, .15, .1);
    } else if (w === 'neon') {
      const bass = [110, 110, 130.8, 146.8][Math.floor(s / 4)];
      this._dist(bass * ((s % 2 === 0) ? 1 : 2), t, .11, .045);
      const arp = [220, 261.6, 329.6, 392, 440, 392, 329.6, 261.6];
      if (s % 2 === 0) this._pluck(arp[(s / 2) % 8], t, .12, .055, 'sawtooth');
      if (s % 4 === 0) this.kick(.42, t - this.ctx.currentTime);
      if (s % 4 === 2) this.noise(.08, .05, 'highpass', 4000, t - this.ctx.currentTime);
      if (b && s % 8 === 0) this._pad(110, t, .8, .06);
    } else {
      const pad = [130.8, 164.8, 196, 261.6];
      if (s % 8 === 0) this._pad(pad[(s / 8) % 4], t, 1.5, .045);
      if (s % 4 === 0) this._sub(65.4, t, .3, .08);
      if (s % 2 === 0) this._pluck(523.25, t, .08, .035, 'triangle');
      if (b && s % 4 === 0) this.kick(.35, t - this.ctx.currentTime);
    }
  }
  _pad(freq, t, dur, vol) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = 'triangle'; o.frequency.value = freq;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + .08);
    g.gain.linearRampToValueAtTime(.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t); o.stop(t + dur + .02);
  }
  _pluck(freq, t, dur, vol, wave = 'triangle') {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = wave; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t); o.stop(t + dur + .02);
  }
  _dist(freq, t, dur, vol) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain(), d = this.ctx.createWaveShaper();
    o.type = 'sawtooth'; o.frequency.value = freq;
    const curve = new Float32Array(256);
    for (let i = 0; i < 256; i++) curve[i] = Math.tanh((i / 128 - 1) * 3);
    d.curve = curve;
    g.gain.setValueAtTime(vol, t);
    g.gain.linearRampToValueAtTime(.0001, t + dur);
    o.connect(d).connect(g).connect(this.master);
    o.start(t); o.stop(t + dur + .02);
  }
  _sub(freq, t, dur, vol) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t); o.stop(t + dur + .02);
  }
}
export const sfx = new SoundEngine();
