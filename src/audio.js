// Звук: всё синтезируется в WebAudio, ни одного файла.
// Профили выстрелов — по оружию (пистолет / автомат / снайперка / дробовик /
// SMG / пулемёт), с широким шумовым ударом, низким «бумом» и коротким
// транзиентом. Без фонового гула.

export class AudioFX {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.started = false;
    this.comp = null;
  }

  start() {
    if (this.started) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    try {
      this.ctx = new Ctx();
    } catch {
      this.ctx = null;
      return;
    }
    // компрессор, чтобы выстрелы не клиппились и не резали уши
    this.comp = this.ctx.createDynamicsCompressor();
    this.comp.threshold.value = -16;
    this.comp.knee.value = 18;
    this.comp.ratio.value = 7;
    this.comp.attack.value = 0.002;
    this.comp.release.value = 0.16;
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.55;
    this.master.connect(this.comp).connect(this.ctx.destination);
    this.noiseBuf = this._noise(2.0);
    this.started = true;
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  _noise(seconds) {
    const n = Math.floor(this.ctx.sampleRate * seconds);
    const buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  _noiseSrc(speed = 1) {
    const s = this.ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    s.loop = true;
    // случайное смещение — каждый выстрел звучит чуть иначе
    s.loopStart = Math.random() * 1.8;
    s.playbackRate.value = speed * (0.94 + Math.random() * 0.12);
    return s;
  }

  _env(gain, t0, peak, attack, decay, hold = 0) {
    const g = gain.gain;
    g.setValueAtTime(0.0001, t0);
    g.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + Math.max(0.0005, attack));
    if (hold > 0) g.setValueAtTime(Math.max(0.0002, peak), t0 + attack + hold);
    g.exponentialRampToValueAtTime(0.0001, t0 + attack + hold + decay);
  }

  _tone({ type = 'sine', f0, f1, dur, peak = 0.3, delay = 0, attack = 0.004, hold = 0, pan = 0 }) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
    this._env(g, t0, peak, attack, dur, hold);
    let node = g;
    if (pan && this.ctx.createStereoPanner) {
      const p = this.ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      g.connect(p);
      node = p;
    }
    osc.connect(g);
    node.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + attack + hold + dur + 0.06);
  }

  _noiseHit({ dur = 0.12, peak = 0.3, freq = 1200, q = 1, type = 'bandpass', sweep = null, delay = 0, attack = 0.004, hold = 0, pan = 0, speed = 1 }) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const src = this._noiseSrc(speed);
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t0);
    if (sweep) f.frequency.exponentialRampToValueAtTime(Math.max(20, sweep), t0 + Math.max(0.01, dur));
    f.Q.value = q;
    const g = this.ctx.createGain();
    this._env(g, t0, peak, attack, dur, hold);
    src.connect(f).connect(g);
    let node = g;
    if (pan && this.ctx.createStereoPanner) {
      const p = this.ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      g.connect(p);
      node = p;
    }
    node.connect(this.master);
    src.start(t0);
    src.stop(t0 + attack + hold + dur + 0.06);
  }

  // ---------- выстрелы ----------
  // vol — затухание по расстоянию/стене (0..1), w — оружие для профиля звука
  seed(vol = 1, w = null, pan = 0) {
    if (!this.ctx || vol <= 0.02) return;
    const key = w && w.key;
    const slot = w && w.slot;
    const v = Math.min(1, vol);

    // профиль по ключу оружия
    let prof;
    if (key === 'awp' || key === 'ssg08') {
      prof = { crack: 0.42, crackF: 2600, crackSweep: 500, body: 0.36, bodyF: 300, bodySweep: 60, thump: 0.55, thumpF: 175, thumpDur: 0.34, tail: 0.16, tailDur: 0.55 };
    } else if (key === 'nova' || key === 'xm1014' || key === 'mag7' || key === 'sawedoff') {
      prof = { crack: 0.4, crackF: 1900, crackSweep: 300, body: 0.42, bodyF: 240, bodySweep: 50, thump: 0.62, thumpF: 120, thumpDur: 0.3, tail: 0.2, tailDur: 0.5 };
    } else if (key === 'negev' || key === 'm249') {
      prof = { crack: 0.3, crackF: 2100, crackSweep: 600, body: 0.26, bodyF: 340, bodySweep: 110, thump: 0.34, thumpF: 130, thumpDur: 0.16, tail: 0.1, tailDur: 0.3 };
    } else if (slot === 'primary') {
      // AK / M4 / galil / famas / SG / AUG
      const heavy = key === 'ak47' || key === 'galil' || key === 'sg553';
      prof = heavy
        ? { crack: 0.34, crackF: 2400, crackSweep: 480, body: 0.32, bodyF: 380, bodySweep: 110, thump: 0.42, thumpF: 118, thumpDur: 0.2, tail: 0.12, tailDur: 0.34 }
        : { crack: 0.3, crackF: 2900, crackSweep: 700, body: 0.26, bodyF: 460, bodySweep: 160, thump: 0.32, thumpF: 128, thumpDur: 0.15, tail: 0.09, tailDur: 0.26 };
    } else if (slot === 'secondary') {
      const big = key === 'deagle';
      prof = big
        ? { crack: 0.3, crackF: 2800, crackSweep: 500, body: 0.28, bodyF: 360, bodySweep: 120, thump: 0.42, thumpF: 135, thumpDur: 0.2, tail: 0.1, tailDur: 0.32 }
        : { crack: 0.24, crackF: 3300, crackSweep: 900, body: 0.2, bodyF: 520, bodySweep: 200, thump: 0.22, thumpF: 160, thumpDur: 0.1, tail: 0.06, tailDur: 0.2 };
    } else {
      // нож/прочее
      this._noiseHit({ dur: 0.06, peak: 0.14 * v, freq: 1800, q: 1.4, sweep: 700, pan });
      return;
    }
    this._shot(prof, v, pan);
  }

  _shot(p, v, pan = 0) {
    // 1) щелчок-треск (высокая часть)
    this._noiseHit({ dur: 0.045, peak: p.crack * v, freq: p.crackF, q: 0.9, type: 'bandpass',
      sweep: p.crackSweep, attack: 0.001, pan });
    // 2) тело выстрела (широкий шум)
    this._noiseHit({ dur: 0.11, peak: p.body * v, freq: p.bodyF, q: 0.5, type: 'lowpass',
      sweep: p.bodySweep, attack: 0.001, pan });
    // 3) низкий «бум»
    this._tone({ type: 'sine', f0: p.thumpF, f1: p.thumpF * 0.35, dur: p.thumpDur,
      peak: p.thump * v, attack: 0.002, pan });
    // 4) хвост-эхо (поздний шум)
    this._noiseHit({ dur: p.tailDur, peak: p.tail * v, freq: 520, q: 0.4, type: 'lowpass',
      sweep: 110, delay: 0.03, attack: 0.015, pan });
  }

  goo() {
    this._tone({ type: 'sine', f0: 280, f1: 60, dur: 0.24, peak: 0.34 });
    this._noiseHit({ dur: 0.18, peak: 0.14, freq: 650, q: 0.8, type: 'lowpass', sweep: 180 });
  }

  launch() {
    this._tone({ type: 'sine', f0: 170, f1: 50, dur: 0.22, peak: 0.32 });
    this._noiseHit({ dur: 0.14, peak: 0.16, freq: 900, q: 0.6, type: 'lowpass', sweep: 220 });
  }

  boom() {
    this._noiseHit({ dur: 0.7, peak: 0.5, freq: 380, q: 0.4, type: 'lowpass', sweep: 55, attack: 0.002 });
    this._tone({ type: 'sine', f0: 100, f1: 26, dur: 0.65, peak: 0.46, attack: 0.002 });
    this._noiseHit({ dur: 0.28, peak: 0.2, freq: 2200, q: 0.8, sweep: 600, delay: 0.02 });
  }

  // ---------- попадания ----------
  // сочный «шлёпок» по телу: низкий толчок + короткий щелчок (как в CS)
  hit() {
    this._tone({ type: 'triangle', f0: 520, f1: 190, dur: 0.06, peak: 0.24 });
    this._noiseHit({ dur: 0.05, peak: 0.18, freq: 1300, q: 1.2, sweep: 420, attack: 0.001 });
  }

  // нож: короткий свист и шлепок
  slash() {
    this._noiseHit({ dur: 0.07, peak: 0.16, freq: 3200, q: 1.6, sweep: 900, attack: 0.001 });
    this._tone({ type: 'triangle', f0: 640, f1: 300, dur: 0.07, peak: 0.07 });
  }

  // попадание в голову: звонкий «дзынь» с хвостом
  headshot() {
    this._tone({ type: 'sine', f0: 2100, f1: 1650, dur: 0.09, peak: 0.24 });
    this._tone({ type: 'sine', f0: 2900, f1: 2400, dur: 0.07, peak: 0.13, delay: 0.02 });
    this._noiseHit({ dur: 0.04, peak: 0.12, freq: 3600, q: 2.0, attack: 0.001 });
  }

  // пуля в стену: короткий сухой удар + рикошет-щелчок
  impact() {
    this._noiseHit({ dur: 0.045, peak: 0.16, freq: 2600, q: 2.2, sweep: 900, attack: 0.001 });
    this._tone({ type: 'triangle', f0: 1300, f1: 420, dur: 0.04, peak: 0.07 });
  }

  splat() {
    this._noiseHit({ dur: 0.18, peak: 0.26, freq: 1000, q: 0.5, type: 'lowpass', sweep: 160 });
    this._tone({ type: 'sine', f0: 240, f1: 50, dur: 0.2, peak: 0.24 });
    // короткий подтверждающий «блип» убийства
    this._tone({ type: 'triangle', f0: 880, f1: 1320, dur: 0.12, peak: 0.14, delay: 0.02 });
  }

  hurt() {
    this._tone({ type: 'sawtooth', f0: 160, f1: 65, dur: 0.22, peak: 0.2 });
    this._noiseHit({ dur: 0.14, peak: 0.14, freq: 550, q: 0.7, type: 'lowpass', sweep: 130 });
  }

  reload() {
    // затвор + магазин
    this._noiseHit({ dur: 0.035, peak: 0.14, freq: 2300, q: 2, attack: 0.001 });
    this._noiseHit({ dur: 0.045, peak: 0.18, freq: 1250, q: 2, delay: 0.16, attack: 0.001 });
    this._noiseHit({ dur: 0.03, peak: 0.12, freq: 2600, q: 2, delay: 0.32, attack: 0.001 });
  }

  switchWeapon() {
    this._noiseHit({ dur: 0.04, peak: 0.11, freq: 1700, q: 2, attack: 0.001 });
  }

  jump() {
    this._tone({ type: 'triangle', f0: 300, f1: 520, dur: 0.1, peak: 0.07 });
  }

  land() {
    this._noiseHit({ dur: 0.09, peak: 0.16, freq: 300, q: 0.6, type: 'lowpass', sweep: 85 });
  }

  pickup() {
    this._tone({ type: 'triangle', f0: 620, f1: 900, dur: 0.08, peak: 0.12 });
    this._tone({ type: 'triangle', f0: 900, f1: 1250, dur: 0.1, peak: 0.1, delay: 0.07 });
  }

  // старт раунда — короткий низкий гонг, без «рогов»
  roundStart() {
    this._tone({ type: 'sine', f0: 220, f1: 180, dur: 0.35, peak: 0.1, attack: 0.01 });
    this._tone({ type: 'sine', f0: 330, f1: 270, dur: 0.3, peak: 0.06, attack: 0.01, delay: 0.02 });
  }

  // конец раунда — два тона
  roundEnd(win = true) {
    if (win) {
      this._tone({ type: 'triangle', f0: 523, f1: 523, dur: 0.14, peak: 0.1 });
      this._tone({ type: 'triangle', f0: 784, f1: 784, dur: 0.2, peak: 0.1, delay: 0.12 });
    } else {
      this._tone({ type: 'triangle', f0: 392, f1: 392, dur: 0.16, peak: 0.09 });
      this._tone({ type: 'triangle', f0: 294, f1: 294, dur: 0.26, peak: 0.09, delay: 0.14 });
    }
  }

  death() {
    this._tone({ type: 'sawtooth', f0: 200, f1: 45, dur: 0.9, peak: 0.2 });
    this._noiseHit({ dur: 0.7, peak: 0.14, freq: 480, q: 0.5, type: 'lowpass', sweep: 80, delay: 0.05 });
  }

  // писк заложенной бомбы
  bombBeep(rate = 1) {
    this._tone({ type: 'square', f0: rate > 1.5 ? 2400 : 1900, f1: rate > 1.5 ? 2400 : 1900, dur: 0.055, peak: 0.06, attack: 0.002 });
  }

  // тикает, когда бомба вот-вот рванёт
  bombTick() {
    this._tone({ type: 'square', f0: 2900, f1: 2900, dur: 0.03, peak: 0.05, attack: 0.001 });
  }
}
