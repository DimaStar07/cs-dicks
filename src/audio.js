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
  // «Пыхтенье»: выстрел звучит как серия коротких глухих «пых-пых-пых» —
  // мягкий шумовой пуф с провалом, без резкого треска. У каждого ствола
  // свой профиль: сколько «пыхов», их высота, длина и низкий толчок.
  seed(vol = 1, w = null, pan = 0) {
    if (!this.ctx || vol <= 0.02) return;
    const key = w && w.key;
    const slot = w && w.slot;
    const v = Math.min(1, vol);

    // профиль по ключу оружия
    let prof;
    if (key === 'awp' || key === 'ssg08' || key === 'g3sg1' || key === 'scar20') {
      // снайперка: один длинный тяжёлый «ПЫЫХ» с эхом
      prof = { puffs: 1, gap: 0, dur: 0.20, freq: 520, sweep: 150, q: 1.1, puffPeak: 0.46, thump: 0.5, thumpF: 110, thumpDur: 0.28, tail: 0.16, tailDur: 0.45, bright: 0.06 };
    } else if (key === 'nova' || key === 'xm1014' || key === 'mag7' || key === 'sawedoff') {
      // дробовик: тройное «пых-пых-пых» вразнобой, самое низкое и жирное
      prof = { puffs: 3, gap: 0.032, dur: 0.11, freq: 420, sweep: 110, q: 1.0, puffPeak: 0.38, thump: 0.52, thumpF: 88, thumpDur: 0.22, tail: 0.16, tailDur: 0.36, bright: 0.05 };
    } else if (key === 'negev' || key === 'm249') {
      prof = { puffs: 2, gap: 0.028, dur: 0.075, freq: 600, sweep: 190, q: 1.3, puffPeak: 0.3, thump: 0.3, thumpF: 120, thumpDur: 0.12, tail: 0.08, tailDur: 0.24, bright: 0.05 };
    } else if (slot === 'primary') {
      // AK / M4 / galil / famas / SG / AUG: автоматная очередь «пых-пых-пых»
      const heavy = key === 'ak47' || key === 'galil' || key === 'sg553';
      prof = heavy
        ? { puffs: 3, gap: 0.030, dur: 0.085, freq: 560, sweep: 170, q: 1.25, puffPeak: 0.32, thump: 0.34, thumpF: 108, thumpDur: 0.14, tail: 0.09, tailDur: 0.24, bright: 0.05 }
        : { puffs: 3, gap: 0.026, dur: 0.07, freq: 700, sweep: 240, q: 1.5, puffPeak: 0.27, thump: 0.24, thumpF: 125, thumpDur: 0.1, tail: 0.06, tailDur: 0.18, bright: 0.05 };
    } else if (slot === 'secondary') {
      const big = key === 'deagle';
      prof = big
        ? { puffs: 2, gap: 0.028, dur: 0.10, freq: 520, sweep: 160, q: 1.2, puffPeak: 0.33, thump: 0.36, thumpF: 112, thumpDur: 0.15, tail: 0.08, tailDur: 0.24, bright: 0.05 }
        : { puffs: 2, gap: 0.022, dur: 0.065, freq: 820, sweep: 300, q: 1.6, puffPeak: 0.24, thump: 0.18, thumpF: 140, thumpDur: 0.07, tail: 0.04, tailDur: 0.14, bright: 0.04 };
    } else {
      // нож/прочее
      this._noiseHit({ dur: 0.06, peak: 0.14 * v, freq: 1800, q: 1.4, sweep: 700, pan });
      return;
    }
    this._shot(prof, v, pan);
  }

  _shot(p, v, pan = 0) {
    // серия «пыхов»: каждый — короткий глухой пуф (шум через полосовой фильтр
    // с быстрым провалом вниз) + лёгкий тональный «пых» голосом
    const n = Math.max(1, p.puffs || 1);
    for (let i = 0; i < n; i++) {
      const delay = i * (p.gap || 0.026);
      const detune = 0.9 + Math.random() * 0.22;
      const k = i === 0 ? 1 : 0.78 + Math.random() * 0.12; // первый «пых» громче
      // шумовой пуф
      this._noiseHit({
        dur: p.dur * (0.85 + Math.random() * 0.25), peak: p.puffPeak * v * k,
        freq: p.freq * detune, q: p.q, type: 'bandpass',
        sweep: p.sweep * detune, attack: 0.012, delay, pan,
      });
      // низкая «подкладка» пуфа — глухой толчок воздуха
      this._tone({
        type: 'sine', f0: p.thumpF * detune, f1: p.thumpF * 0.42, dur: p.thumpDur * (0.8 + Math.random() * 0.2),
        peak: p.thump * v * k, attack: 0.012, delay, pan,
      });
      // лёгкая высоковатая «отдушка» (воздух выходит) — совсем тихо
      if (p.bright > 0) {
        this._noiseHit({ dur: 0.04, peak: p.bright * v * k, freq: 1500 * detune, q: 0.8, type: 'highpass',
          sweep: 2600, attack: 0.004, delay: delay + 0.008, pan });
      }
    }
    // хвост-эхо
    if (p.tail > 0) {
      this._noiseHit({ dur: p.tailDur, peak: p.tail * v, freq: 460, q: 0.4, type: 'lowpass',
        sweep: 100, delay: 0.035 + (n - 1) * (p.gap || 0.026), attack: 0.02, pan });
    }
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
  // попадание в человечка — короткий «стон»: голосовой тон с падающей
  // высотой и формантами (о-о-ох), плюс шумовой выдох
  hit() {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime;
    const base = 200 * (0.88 + Math.random() * 0.28);
    // три форманты «стона»: горло/рот/голова
    for (const [formant, q, gain] of [[640, 5.5, 0.30], [1100, 7, 0.17], [2650, 9, 0.05]]) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(base * (1 + Math.random() * 0.07), t0);
      osc.frequency.exponentialRampToValueAtTime(base * 0.58, t0 + 0.24);
      // легкая дрожь голоса
      const lfo = this.ctx.createOscillator();
      lfo.frequency.value = 17 + Math.random() * 7;
      const lg = this.ctx.createGain();
      lg.gain.value = base * 0.03;
      lfo.connect(lg).connect(osc.frequency);
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = formant * (0.92 + Math.random() * 0.16);
      f.Q.value = q;
      const g = this.ctx.createGain();
      this._env(g, t0, gain, 0.028, 0.25);
      osc.connect(f).connect(g).connect(this.master);
      osc.start(t0);
      lfo.start(t0);
      osc.stop(t0 + 0.36);
      lfo.stop(t0 + 0.36);
    }
    // выдох из горла
    this._noiseHit({ dur: 0.18, peak: 0.07, freq: 540, q: 0.8, type: 'bandpass', sweep: 340, attack: 0.025 });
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

  // звон разбитого стекла: резкий шумовой всплеск + россыпь «дзинь»
  glassBreak(vol = 1) {
    this._noiseHit({ dur: 0.26, peak: 0.2 * vol, freq: 3600, q: 1.3, sweep: 1500, attack: 0.001 });
    this._noiseHit({ dur: 0.45, peak: 0.09 * vol, freq: 5400, q: 2.4, type: 'highpass', delay: 0.03 });
    for (let i = 0; i < 4; i++) {
      const f = 2300 + Math.random() * 2600;
      this._tone({ type: 'triangle', f0: f, f1: f * 0.8, dur: 0.09 + Math.random() * 0.1, peak: 0.045 * vol, delay: 0.02 + i * 0.035 + Math.random() * 0.02 });
    }
  }

  hurt() {
    this._tone({ type: 'sawtooth', f0: 160, f1: 65, dur: 0.22, peak: 0.2 });
    this._noiseHit({ dur: 0.14, peak: 0.14, freq: 550, q: 0.7, type: 'lowpass', sweep: 130 });
  }

  reload() {
    if (!this.ctx) return;
    // причмокивание: серия влажных «чмок-чмок» — шум через узкую полосу
    // с быстрым провалом + короткий тональный «пузырь»
    const n = 4;
    let delay = 0;
    for (let i = 0; i < n; i++) {
      const f = 980 - i * 85 + Math.random() * 180;
      this._noiseHit({ dur: 0.05, peak: 0.16, freq: f, q: 3.8, type: 'bandpass',
        sweep: f * 0.42, attack: 0.006, delay });
      this._tone({ type: 'sine', f0: 330 + Math.random() * 170, f1: 85, dur: 0.055,
        peak: 0.14, attack: 0.004, delay: delay + 0.004 });
      delay += 0.08 + Math.random() * 0.055;
    }
    // второй слог — короткий щелчок затвора (вжик) в середине
    this._noiseHit({ dur: 0.035, peak: 0.08, freq: 1500, q: 2, attack: 0.001, delay: 0.2 });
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

  // дверь: скрип при открытии, глухой стук при закрытии
  door(open = true, vol = 1) {
    const v = Math.max(0.1, Math.min(1, vol));
    if (open) {
      // скрип: низкий фильтрованный шум с подъёмом тона + короткий тон
      this._noiseHit({ dur: 0.3, peak: 0.14 * v, freq: 360, q: 2.2, type: 'bandpass', sweep: 720, attack: 0.02 });
      this._noiseHit({ dur: 0.22, peak: 0.09 * v, freq: 820, q: 3.0, type: 'bandpass', sweep: 480, attack: 0.02, delay: 0.1 });
      this._tone({ type: 'triangle', f0: 150, f1: 250, dur: 0.26, peak: 0.05 * v, attack: 0.03 });
    } else {
      this._noiseHit({ dur: 0.14, peak: 0.2 * v, freq: 240, q: 0.7, type: 'lowpass', sweep: 80, attack: 0.003 });
      this._tone({ type: 'sine', f0: 110, f1: 62, dur: 0.12, peak: 0.12 * v, attack: 0.002 });
    }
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
