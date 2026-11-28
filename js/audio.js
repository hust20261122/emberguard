// WebAudio 实时合成音效 + 生成式背景音乐（无需任何音频文件）
const MODES = {
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  aeolian: [0, 2, 3, 5, 7, 8, 10],
  harmonic: [0, 2, 3, 5, 7, 8, 11],
  major: [0, 2, 4, 5, 7, 9, 11],
  lydian: [0, 2, 4, 6, 7, 9, 11],
};
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

const THROTTLE = {
  arrow: 0.06, cannon: 0.09, boom: 0.07, magic: 0.07, zap: 0.08, frost: 0.09, venom: 0.09, die: 0.05, diefly: 0.06,
  coin: 0.07, beam: 0.14, slash: 0.06, crit: 0.08, rocket: 0.12, snipe: 0.1, hit: 0.05, heal: 0.3, blink: 0.2, thud: 0.1, hawkhit: 0.1,
};

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.sfxOn = true;
    this.musicOn = true;
    this.last = {};
    this.intensity = 0;
    this.musicTheme = null;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      const c = this.ctx;
      this.comp = c.createDynamicsCompressor();
      this.comp.threshold.value = -16;
      this.comp.ratio.value = 6;
      this.master = c.createGain();
      this.master.gain.value = 0.9;
      this.sfxGain = c.createGain();
      this.sfxGain.gain.value = this.sfxOn ? 0.55 : 0;
      this.musicGain = c.createGain();
      this.musicGain.gain.value = this.musicOn ? 0.5 : 0;
      this.sfxGain.connect(this.comp);
      this.musicGain.connect(this.comp);
      this.comp.connect(this.master);
      this.master.connect(c.destination);
      const len = c.sampleRate * 1.5;
      this.noiseBuf = c.createBuffer(1, len, c.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      // 简单混响
      this.reverb = c.createConvolver();
      const rl = c.sampleRate * 2.2;
      const ir = c.createBuffer(2, rl, c.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const data = ir.getChannelData(ch);
        for (let i = 0; i < rl; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / rl, 3);
      }
      this.reverb.buffer = ir;
      this.revGain = c.createGain();
      this.revGain.gain.value = 0.35;
      this.reverb.connect(this.revGain);
      this.revGain.connect(this.comp);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  setSfx(on) { this.sfxOn = on; if (this.sfxGain) this.sfxGain.gain.value = on ? 0.55 : 0; }
  setMusic(on) {
    this.musicOn = on;
    if (this.musicGain) this.musicGain.gain.setTargetAtTime(on ? 0.5 : 0, this.ctx.currentTime, 0.2);
  }

  // ---------- 基础合成 ----------
  tone(f, dur, { type = 'sine', vol = 0.3, slide = null, attack = 0.005, delay = 0, dest = null, rev = 0 } = {}) {
    const c = this.ctx, t = c.currentTime + delay;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(dest || this.sfxGain);
    if (rev) { const rg = c.createGain(); rg.gain.value = rev; g.connect(rg); rg.connect(this.reverb); }
    o.start(t);
    o.stop(t + dur + 0.05);
  }
  noise(dur, { vol = 0.3, type = 'bandpass', freq = 1000, q = 1, slide = null, delay = 0, attack = 0.003, dest = null, rev = 0 } = {}) {
    const c = this.ctx, t = c.currentTime + delay;
    const s = c.createBufferSource();
    s.buffer = this.noiseBuf;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (slide) f.frequency.exponentialRampToValueAtTime(slide, t + dur);
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest || this.sfxGain);
    if (rev) { const rg = c.createGain(); rg.gain.value = rev; g.connect(rg); rg.connect(this.reverb); }
    s.start(t, Math.random() * 0.5);
    s.stop(t + dur + 0.05);
  }
  arp(notes, step, opts) { notes.forEach((m, i) => this.tone(mtof(m), opts.dur || 0.25, { ...opts, delay: (opts.delay || 0) + i * step })); }

  play(name) {
    if (!this.ctx || !this.sfxOn) return;
    const now = this.ctx.currentTime;
    const th = THROTTLE[name] || 0.03;
    if (this.last[name] && now - this.last[name] < th) return;
    this.last[name] = now;
    const r = () => 0.92 + Math.random() * 0.16;
    switch (name) {
      case 'arrow': this.noise(0.07, { vol: 0.12, freq: 3200 * r(), q: 2, slide: 1500 }); break;
      case 'snipe': this.noise(0.12, { vol: 0.2, freq: 4000, q: 3, slide: 800 }); this.tone(1400, 0.08, { type: 'square', vol: 0.04, slide: 600 }); break;
      case 'cannon': this.tone(110 * r(), 0.25, { vol: 0.3, slide: 40 }); this.noise(0.18, { vol: 0.18, type: 'lowpass', freq: 900 }); break;
      case 'boom': this.noise(0.45, { vol: 0.32, type: 'lowpass', freq: 1400, slide: 120, rev: 0.3 }); this.tone(70, 0.35, { vol: 0.28, slide: 30 }); break;
      case 'rocket': this.noise(0.3, { vol: 0.14, freq: 1800, q: 1, slide: 500 }); break;
      case 'magic': this.tone(620 * r(), 0.16, { type: 'triangle', vol: 0.11, slide: 1240 }); this.tone(930 * r(), 0.12, { type: 'sine', vol: 0.06, slide: 1600, delay: 0.02 }); break;
      case 'zap': this.noise(0.14, { vol: 0.18, type: 'highpass', freq: 2500 }); this.tone(180, 0.12, { type: 'sawtooth', vol: 0.06, slide: 900 }); break;
      case 'beam': this.tone(300 + Math.random() * 60, 0.15, { type: 'sawtooth', vol: 0.025, slide: 340 }); break;
      case 'frost': this.tone(1800 * r(), 0.18, { type: 'triangle', vol: 0.06, rev: 0.3 }); this.tone(2600 * r(), 0.14, { type: 'sine', vol: 0.04, delay: 0.03 }); break;
      case 'venom': this.noise(0.15, { vol: 0.1, freq: 600, q: 4, slide: 300 }); this.tone(220, 0.12, { type: 'sine', vol: 0.06, slide: 440 }); break;
      case 'freeze': this.arp([88, 91, 95, 100], 0.03, { type: 'triangle', vol: 0.08, dur: 0.4, rev: 0.5 }); this.noise(0.4, { vol: 0.1, type: 'highpass', freq: 5000 }); break;
      case 'die': this.tone(420 * r(), 0.14, { type: 'square', vol: 0.05, slide: 120 }); this.noise(0.08, { vol: 0.08, freq: 700 }); break;
      case 'diefly': this.tone(900 * r(), 0.16, { type: 'triangle', vol: 0.06, slide: 200 }); break;
      case 'bossdie': this.noise(1.4, { vol: 0.4, type: 'lowpass', freq: 2000, slide: 60, rev: 0.6 }); this.tone(90, 1.2, { vol: 0.35, slide: 25 }); this.arp([72, 76, 79, 84], 0.12, { type: 'triangle', vol: 0.12, dur: 0.6, delay: 0.5, rev: 0.6 }); break;
      case 'coin': this.tone(1568 * r(), 0.06, { type: 'triangle', vol: 0.05 }); this.tone(2093 * r(), 0.12, { type: 'sine', vol: 0.04, delay: 0.05 }); break;
      case 'build': this.tone(140, 0.2, { vol: 0.25, slide: 70 }); this.noise(0.2, { vol: 0.15, type: 'lowpass', freq: 600 }); this.tone(660, 0.18, { type: 'triangle', vol: 0.08, delay: 0.12 }); break;
      case 'upgrade': this.arp([72, 76, 79, 84], 0.06, { type: 'triangle', vol: 0.1, dur: 0.3, rev: 0.4 }); break;
      case 'sell': this.arp([79, 74, 67], 0.06, { type: 'square', vol: 0.04, dur: 0.12 }); break;
      case 'buy': this.arp([76, 83], 0.07, { type: 'square', vol: 0.05, dur: 0.15 }); break;
      case 'error': this.tone(160, 0.15, { type: 'square', vol: 0.06 }); this.tone(120, 0.18, { type: 'square', vol: 0.06, delay: 0.1 }); break;
      case 'wave': this.tone(196, 0.9, { type: 'sawtooth', vol: 0.08, attack: 0.15, rev: 0.5 }); this.tone(294, 0.9, { type: 'sawtooth', vol: 0.05, attack: 0.2, delay: 0.1, rev: 0.5 }); break;
      case 'bosswave': this.tone(98, 1.6, { type: 'sawtooth', vol: 0.12, attack: 0.3, rev: 0.6 }); this.tone(104, 1.6, { type: 'sawtooth', vol: 0.08, attack: 0.3, rev: 0.6 }); this.noise(1.4, { vol: 0.1, type: 'lowpass', freq: 300, attack: 0.4 }); break;
      case 'bossroar': this.noise(1.0, { vol: 0.25, freq: 300, q: 2, slide: 120, attack: 0.1, rev: 0.4 }); this.tone(70, 0.9, { type: 'sawtooth', vol: 0.1, slide: 50, attack: 0.1 }); break;
      case 'roar': this.noise(0.6, { vol: 0.22, freq: 400, q: 2, slide: 150, attack: 0.05 }); break;
      case 'levelup': this.arp([67, 71, 74, 79, 83], 0.07, { type: 'triangle', vol: 0.12, dur: 0.4, rev: 0.5 }); break;
      case 'leak': this.tone(220, 0.3, { type: 'square', vol: 0.08, slide: 110 }); this.tone(80, 0.3, { vol: 0.25 }); break;
      case 'whoosh': this.noise(0.5, { vol: 0.16, freq: 400, q: 1, slide: 2400, attack: 0.15 }); break;
      case 'meteor': this.noise(0.9, { vol: 0.42, type: 'lowpass', freq: 1800, slide: 80, rev: 0.5 }); this.tone(60, 0.7, { vol: 0.35, slide: 25 }); break;
      case 'whirl': this.noise(1.4, { vol: 0.12, freq: 900, q: 3, slide: 1600, attack: 0.1 }); break;
      case 'dash': this.noise(0.3, { vol: 0.2, freq: 800, slide: 3000 }); this.tone(300, 0.25, { type: 'sawtooth', vol: 0.06, slide: 900 }); break;
      case 'slash': this.noise(0.08, { vol: 0.12, freq: 2400 * r(), q: 1.5 }); break;
      case 'crit': this.noise(0.12, { vol: 0.2, freq: 3000, q: 1 }); this.tone(1200, 0.1, { type: 'square', vol: 0.05, slide: 2400 }); break;
      case 'pierce': this.noise(0.35, { vol: 0.2, freq: 2000, q: 2, slide: 6000 }); this.tone(880, 0.3, { type: 'triangle', vol: 0.06, slide: 1760 }); break;
      case 'hawk': this.tone(1800, 0.25, { type: 'triangle', vol: 0.06, slide: 2600 }); this.tone(2200, 0.2, { type: 'triangle', vol: 0.05, slide: 1600, delay: 0.15 }); break;
      case 'hawkhit': this.noise(0.06, { vol: 0.08, freq: 3000 }); break;
      case 'starfall': this.arp([84, 88, 91, 96, 91, 88], 0.08, { type: 'sine', vol: 0.06, dur: 0.5, rev: 0.7 }); break;
      case 'nova': this.noise(0.4, { vol: 0.16, type: 'highpass', freq: 3000 }); this.tone(1200, 0.4, { type: 'triangle', vol: 0.08, slide: 300, rev: 0.4 }); break;
      case 'blizzard': this.noise(2.0, { vol: 0.14, freq: 1200, q: 0.6, attack: 0.4, rev: 0.4 }); break;
      case 'quake': this.tone(55, 0.6, { vol: 0.4, slide: 30 }); this.noise(0.6, { vol: 0.22, type: 'lowpass', freq: 500 }); break;
      case 'thud': this.tone(90, 0.18, { vol: 0.2, slide: 45 }); break;
      case 'heal': this.arp([79, 84], 0.08, { type: 'sine', vol: 0.04, dur: 0.3 }); break;
      case 'blink': this.tone(1600, 0.12, { type: 'sine', vol: 0.05, slide: 400 }); break;
      case 'summon': this.tone(150, 0.6, { type: 'sawtooth', vol: 0.06, slide: 300, attack: 0.1, rev: 0.4 }); break;
      case 'breath': this.noise(0.7, { vol: 0.25, freq: 700, q: 1, slide: 200, attack: 0.05 }); break;
      case 'herodie': this.arp([64, 60, 55], 0.12, { type: 'triangle', vol: 0.1, dur: 0.4 }); break;
      case 'respawn': this.arp([60, 67, 72], 0.08, { type: 'triangle', vol: 0.08, dur: 0.4, rev: 0.4 }); break;
      case 'rune': this.arp([79, 83, 86, 91], 0.05, { type: 'sine', vol: 0.08, dur: 0.6, rev: 0.7 }); break;
      case 'reroll': this.noise(0.2, { vol: 0.1, freq: 1500, q: 2, slide: 3000 }); break;
      case 'runepick': this.arp([72, 79, 84, 88], 0.06, { type: 'triangle', vol: 0.1, dur: 0.5, rev: 0.6 }); break;
      case 'ui': this.tone(880, 0.05, { type: 'triangle', vol: 0.06 }); break;
      case 'uiBack': this.tone(660, 0.05, { type: 'triangle', vol: 0.05 }); break;
      case 'victory': this.arp([60, 64, 67, 72, 76, 79, 84], 0.11, { type: 'triangle', vol: 0.12, dur: 0.7, rev: 0.6 }); this.arp([48, 55, 60], 0.33, { type: 'sine', vol: 0.15, dur: 1.2 }); break;
      case 'defeat': this.arp([67, 63, 60, 55], 0.25, { type: 'triangle', vol: 0.1, dur: 0.8, rev: 0.6 }); break;
      case 'star': this.tone(1568, 0.3, { type: 'triangle', vol: 0.1, rev: 0.5 }); break;
      case 'card': this.noise(0.25, { vol: 0.08, freq: 1200, q: 1, slide: 3000 }); this.arp([84, 91], 0.07, { type: 'sine', vol: 0.06, dur: 0.4, rev: 0.5 }); break;
      case 'bossintro': this.tone(55, 1.4, { vol: 0.35, slide: 40, rev: 0.6 }); this.tone(58.3, 1.4, { type: 'sawtooth', vol: 0.05, attack: 0.05, rev: 0.6 }); this.noise(1.2, { vol: 0.18, type: 'lowpass', freq: 600, slide: 100, rev: 0.6 }); break;
    }
  }

  // ---------- 生成式音乐 ----------
  // 每个主题：调式 + 和弦进行 + 主奏音色；旋律由主题种子生成，同一张地图的旋律固定，便于形成记忆点
  startMusic(theme) {
    if (!this.ctx) return;
    const c = this.ctx;
    if (!this.layers) {
      this.layers = {};
      for (const k of ['pad', 'arp', 'lead', 'bass', 'drums']) {
        const gn = c.createGain();
        gn.gain.value = 0;
        gn.connect(this.musicGain);
        this.layers[k] = gn;
      }
    }
    if (this.musicTheme === theme && this.timer) return;
    this.musicTheme = theme;
    this.buildSong(theme);
    this.step = 0;
    this.nextTime = c.currentTime + 0.15;
    // 切换主题时淡入
    this.musicGain.gain.cancelScheduledValues(c.currentTime);
    this.musicGain.gain.setValueAtTime(0, c.currentTime);
    this.musicGain.gain.linearRampToValueAtTime(this.musicOn ? 0.5 : 0, c.currentTime + 2.5);
    this.applyIntensity(true);
    if (!this.timer) this.timer = setInterval(() => this.schedule(), 80);
  }
  stopMusic() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
  setIntensity(i) {
    if (this.intensity === i) return;
    this.intensity = i;
    this.applyIntensity(false);
  }
  applyIntensity(instant) {
    if (!this.layers) return;
    const mix = [
      { pad: 1, arp: 0.55, lead: 1, bass: 0.45, drums: 0 },
      { pad: 0.75, arp: 1, lead: 0.55, bass: 1, drums: 0.9 },
      { pad: 0.9, arp: 1, lead: 0.75, bass: 1.1, drums: 1.1 },
    ][this.intensity || 0];
    const t = this.ctx.currentTime;
    for (const k in mix) {
      const gp = this.layers[k].gain;
      gp.cancelScheduledValues(t);
      gp.setValueAtTime(gp.value, t);
      gp.linearRampToValueAtTime(mix[k], t + (instant ? 0.05 : 1.6));
    }
  }

  buildSong(th) {
    let seed = (th.root * 131 + th.bpm * 17 + (th.mode || '').length * 7) >>> 0;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const scale = MODES[th.mode] || MODES.aeolian;
    this.scale = scale;
    this.prog = th.prog || (th.mode === 'major' || th.mode === 'lydian' ? [0, 4, 5, 3] : [0, 5, 3, 4]);
    // 两小节动机（16 个八分音符），A A' B A 的乐句结构
    const rhythms = [
      [1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 1, 0, 0],
      [1, 0, 0, 1, 1, 0, 1, 0, 1, 1, 0, 0, 1, 0, 0, 0],
      [1, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 1, 0, 0, 0],
    ];
    const mk = (startDeg) => {
      const rh = rhythms[Math.floor(rnd() * rhythms.length)];
      const notes = [];
      let deg = startDeg;
      for (let k = 0; k < 16; k++) {
        if (!rh[k]) { notes.push(null); continue; }
        const strong = k % 4 === 0;
        const step = strong ? [-2, 0, 2][Math.floor(rnd() * 3)] : [-1, 1, 1, -1, 2][Math.floor(rnd() * 5)];
        deg = Math.max(-2, Math.min(9, deg + step));
        const len = k % 8 === 6 || !rh[k + 1] ? 2 : 1;
        notes.push({ deg, len });
      }
      return notes;
    };
    const A = mk(4), B = mk(6);
    const A2 = A.map((n, k) => (k >= 12 && n ? { deg: Math.max(0, n.deg - 2), len: n.len } : n));
    // 乐句以主音结尾
    for (const P of [A2]) for (let k = 15; k >= 0; k--) if (P[k]) { P[k] = { deg: 0, len: 2 }; break; }
    this.melody = [...A, ...A2, ...B, ...A2];
    this.lead = th.lead || (th.mode === 'phrygian' ? 'pluck' : th.mode === 'aeolian' ? 'bell' : th.mode === 'harmonic' ? 'pluck' : 'flute');
  }

  schedule() {
    const c = this.ctx;
    if (!c || !this.musicTheme || c.state !== 'running' || !this.melody) return;
    const th = this.musicTheme;
    const spb = 60 / th.bpm / 2; // 八分音符时长
    const scale = this.scale;
    const I = this.intensity || 0;
    const note = (deg, oct = 0) => th.root + scale[((deg % 7) + 7) % 7] + 12 * (Math.floor(deg / 7) + oct);
    while (this.nextTime < c.currentTime + 0.3) {
      const s = this.step;
      const t = this.nextTime;
      const bar = Math.floor(s / 8);
      const chordDeg = this.prog[Math.floor(bar / 2) % this.prog.length];
      const L = this.layers;
      // 和弦铺底（每两小节）
      if (s % 16 === 0) {
        for (const d of [0, 2, 4]) this.voice('pad', mtof(note(chordDeg + d, 1)), spb * 16, t, L.pad);
        this.voice('sub', mtof(note(chordDeg, -1)), spb * 16, t, L.pad);
      }
      // 琶音
      const arpPat = I >= 1 ? [0, 2, 4, 7, 4, 2, 4, 7] : [0, 4, 7, 4, 2, 4, 7, 9];
      if (I >= 1 || s % 2 === 0) this.voice('pluck', mtof(note(chordDeg + arpPat[s % 8], 1)), spb * 1.6, t, L.arp, 0.032);
      // 旋律（32 步循环 × 2 = 8 小节）
      const m = this.melody[s % this.melody.length];
      if (m) this.voice(this.lead, mtof(note(m.deg, 2)), spb * (m.len + 0.6), t, L.lead, 0.05);
      // 低音
      if (I >= 1) {
        if (s % 2 === 0) this.voice('bass', mtof(note(chordDeg, -1) + (s % 4 === 2 && I >= 2 ? 12 : 0)), spb * 1.8, t, L.bass);
      } else if (s % 8 === 0) this.voice('bass', mtof(note(chordDeg, -1)), spb * 6, t, L.bass);
      // 鼓
      if (I >= 1) {
        if (s % 8 === 0 || s % 8 === 5 || (I >= 2 && s % 8 === 3)) this.kick(t);
        if (s % 8 === 4) this.snare(t);
        if (s % 2 === 1 || I >= 2) this.hat(t, s % 2 ? 0.03 : 0.018);
        if (I >= 2 && s % 32 >= 28) this.tom(t, 1 + (s % 4) * 0.15);
      }
      this.nextTime += spb;
      this.step++;
    }
  }

  voice(type, f, dur, t, dest, vol) {
    const c = this.ctx;
    const g = c.createGain();
    g.connect(dest);
    const env = (a, peak, rel) => {
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(peak, t + a);
      g.gain.setTargetAtTime(0.0001, t + Math.max(a, dur - rel), rel / 3);
    };
    const osc = (wave, freq, det = 0) => {
      const o = c.createOscillator();
      o.type = wave; o.frequency.value = freq; o.detune.value = det;
      o.start(t); o.stop(t + dur + 1.2);
      return o;
    };
    if (type === 'pad') {
      const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 1100; fl.Q.value = 0.3;
      fl.connect(g);
      osc('sawtooth', f, -7).connect(fl); osc('sawtooth', f, 7).connect(fl);
      env(1.4, 0.022, 1.6);
      const rg = c.createGain(); rg.gain.value = 0.6; g.connect(rg); rg.connect(this.reverb);
    } else if (type === 'sub') {
      osc('triangle', f).connect(g);
      env(1.0, 0.05, 1.5);
    } else if (type === 'pluck') {
      const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.Q.value = 2;
      fl.frequency.setValueAtTime(3200, t); fl.frequency.exponentialRampToValueAtTime(500, t + dur);
      fl.connect(g);
      osc('square', f).connect(fl);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol || 0.04, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      const rg = c.createGain(); rg.gain.value = 0.5; g.connect(rg); rg.connect(this.reverb);
    } else if (type === 'bell') {
      const g2 = c.createGain(); g2.gain.value = 0.35; g2.connect(g);
      osc('sine', f).connect(g);
      osc('sine', f * 2.76).connect(g2);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol || 0.05, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.6);
      const rg = c.createGain(); rg.gain.value = 0.7; g.connect(rg); rg.connect(this.reverb);
    } else if (type === 'flute') {
      const o = osc('triangle', f);
      const lfo = c.createOscillator(); lfo.frequency.value = 5.2;
      const lg = c.createGain(); lg.gain.value = f * 0.008;
      lfo.connect(lg); lg.connect(o.frequency); lfo.start(t); lfo.stop(t + dur + 1);
      o.connect(g);
      env(0.06, (vol || 0.05) * 1.1, 0.25);
      const rg = c.createGain(); rg.gain.value = 0.6; g.connect(rg); rg.connect(this.reverb);
    } else if (type === 'bass') {
      const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 420;
      fl.connect(g);
      osc('sine', f).connect(g);
      osc('sawtooth', f).connect(fl);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.09, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    }
  }
  kick(t) {
    const c = this.ctx;
    const o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    g.gain.setValueAtTime(0.3, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
    o.connect(g); g.connect(this.layers.drums);
    o.start(t); o.stop(t + 0.3);
  }
  hat(t, vol) {
    const c = this.ctx;
    const s = c.createBufferSource(); s.buffer = this.noiseBuf;
    const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7500;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
    s.connect(f); f.connect(g); g.connect(this.layers.drums);
    s.start(t, Math.random()); s.stop(t + 0.06);
  }
  snare(t) {
    const c = this.ctx;
    const s = c.createBufferSource(); s.buffer = this.noiseBuf;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = 0.8;
    const g = c.createGain();
    g.gain.setValueAtTime(0.11, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    s.connect(f); f.connect(g); g.connect(this.layers.drums);
    const rg = c.createGain(); rg.gain.value = 0.4; g.connect(rg); rg.connect(this.reverb);
    s.start(t, Math.random()); s.stop(t + 0.2);
    const o = c.createOscillator(), og = c.createGain();
    o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(140, t + 0.08);
    og.gain.setValueAtTime(0.06, t); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    o.connect(og); og.connect(this.layers.drums); o.start(t); o.stop(t + 0.12);
  }
  tom(t, k) {
    const c = this.ctx;
    const o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(160 / k, t);
    o.frequency.exponentialRampToValueAtTime(70 / k, t + 0.2);
    g.gain.setValueAtTime(0.16, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
    o.connect(g); g.connect(this.layers.drums);
    o.start(t); o.stop(t + 0.3);
  }
}
