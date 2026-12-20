// Процедурные PBR-текстуры: бетон, ржавый металл, краска, резина.
// Ничего не скачиваем — всё считается в canvas при загрузке.

import * as THREE from 'three';

let MAX_ANISO = 8;
export function setMaxAnisotropy(a) { MAX_ANISO = Math.min(8, a || 8); }

function hash2(x, y, seed) {
  let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  h = (h ^ (h >>> 13)) | 0;
  h = (h * 1274126177) | 0;
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967295;
}

const smooth = (t) => t * t * (3 - 2 * t);

function noise2(x, y, period, seed) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const wrap = (v) => ((v % period) + period) % period;
  const x0 = wrap(xi), x1 = wrap(xi + 1);
  const y0 = wrap(yi), y1 = wrap(yi + 1);
  const a = hash2(x0, y0, seed), b = hash2(x1, y0, seed);
  const c = hash2(x0, y1, seed), d = hash2(x1, y1, seed);
  const u = smooth(xf), v = smooth(yf);
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}

/**
 * Тайлящийся фрактальный шум.
 * @param {number} size сторона текстуры
 * @param {number} basePeriod число ячеек на сторону у первого октава
 * @param {number} octaves
 * @param {number} seed
 * @param {number} gain
 */
function fbm(size, basePeriod, octaves, seed, gain = 0.5, stretchY = 1) {
  const out = new Float32Array(size * size);
  let amp = 1, sum = 0, period = basePeriod;
  for (let o = 0; o < octaves; o++) {
    const p = Math.max(2, Math.round(period));
    for (let y = 0; y < size; y++) {
      const ny = (y / size) * p * stretchY;
      const row = y * size;
      for (let x = 0; x < size; x++) {
        out[row + x] += amp * noise2((x / size) * p, ny, p, seed + o * 17);
      }
    }
    sum += amp; amp *= gain; period *= 2;
  }
  for (let i = 0; i < out.length; i++) out[i] /= sum;
  return out;
}

function normalize01(arr) {
  let min = Infinity, max = -Infinity;
  for (let i = 0; i < arr.length; i++) { const v = arr[i]; if (v < min) min = v; if (v > max) max = v; }
  const d = max - min || 1;
  for (let i = 0; i < arr.length; i++) arr[i] = (arr[i] - min) / d;
  return arr;
}

function canvasTexture(canvas, { srgb = false, repeat = [1, 1] } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = MAX_ANISO;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

function makeCanvas(size) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return c;
}

/** Нормаль-мапа из карты высот (Sobel-подобный градиент с обёрткой). */
function normalMapFromHeight(size, h, strength) {
  const c = makeCanvas(size);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const at = (x, y) => h[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const hl = at(x - 1, y), hr = at(x + 1, y);
      const hd = at(x, y - 1), hu = at(x, y + 1);
      let nx = (hl - hr) * strength;
      let ny = (hd - hu) * strength;
      let nz = 1;
      const len = Math.hypot(nx, ny, nz);
      nx /= len; ny /= len; nz /= len;
      const i = (y * size + x) * 4;
      d[i] = (nx * 0.5 + 0.5) * 255;
      d[i + 1] = (ny * 0.5 + 0.5) * 255;
      d[i + 2] = (nz * 0.5 + 0.5) * 255;
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

function grayCanvas(size, values, map) {
  const c = makeCanvas(size);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let i = 0; i < values.length; i++) {
    const v = Math.max(0, Math.min(255, map(values[i]) * 255));
    d[i * 4] = v; d[i * 4 + 1] = v; d[i * 4 + 2] = v; d[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

function colorCanvas(size, values, base) {
  const c = makeCanvas(size);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    d[i * 4] = Math.min(255, base[0] * v * 255);
    d[i * 4 + 1] = Math.min(255, base[1] * v * 255);
    d[i * 4 + 2] = Math.min(255, base[2] * v * 255);
    d[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

/**
 * Бетон: пятна, мелкое зерно, потёки, ржавые разводы.
 */
export function concreteMaterial({ size = 512, seed = 1, repeat = [4, 8], base = [0.34, 0.33, 0.31], wet = false, normalStrength = 2.2, streakAmount = 0.45 } = {}) {
  const blotch = normalize01(fbm(size, 5, 5, seed));
  const grain = normalize01(fbm(size, 48, 3, seed + 31));
  const streaks = normalize01(fbm(size, 3, 4, seed + 77, 0.55, 5.0));
  const rust = normalize01(fbm(size, 7, 4, seed + 131));

  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);
  const color = new Float32Array(size * size);

  for (let i = 0; i < size * size; i++) {
    const b = blotch[i], g = grain[i], s = streaks[i], r = rust[i];
    height[i] = b * 0.55 + g * 0.45;
    let shade = 0.72 + b * 0.42 + g * 0.16;
    shade *= 1.0 - Math.pow(s, 2.6) * streakAmount;  // вертикальные потёки темнее
    shade *= 1.0 - Math.pow(Math.max(0, r - 0.74) / 0.26, 2) * 0.20; // рыжие разводы
    color[i] = Math.max(0.16, Math.min(1.55, shade));
    let rgh = 0.92 - b * 0.16 - g * 0.06;
    if (wet && b > 0.62) rgh = 0.10 + (1 - b) * 0.25;  // лужи
    rough[i] = Math.max(0.06, Math.min(0.98, rgh));
  }

  // ржавчина как цветовой сдвиг поверх серого
  const colCanvas = colorCanvas(size, color, base);
  if (true) {
    const ctx = colCanvas.getContext('2d');
    const img = ctx.getImageData(0, 0, size, size);
    const d = img.data;
    for (let i = 0; i < size * size; i++) {
      const r = rust[i];
      const k = Math.max(0, (r - 0.72) / 0.28);
      if (k > 0) {
        const a = Math.pow(k, 1.8) * 0.6;
        d[i * 4] = d[i * 4] * (1 - a) + 108 * a;
        d[i * 4 + 1] = d[i * 4 + 1] * (1 - a) + 62 * a;
        d[i * 4 + 2] = d[i * 4 + 2] * (1 - a) + 34 * a;
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  const mat = new THREE.MeshStandardMaterial({
    map: canvasTexture(colCanvas, { srgb: true, repeat }),
    roughnessMap: canvasTexture(grayCanvas(size, rough, (v) => v), { repeat }),
    normalMap: canvasTexture(normalMapFromHeight(size, height, normalStrength), { repeat }),
    roughness: 1,
    metalness: 0.04,
    envMapIntensity: 0.5,
  });
  mat.normalScale.set(0.85, 0.85);
  return mat;
}

/**
 * Металл с ржавчиной: трубы, балки, рамы.
 */
export function metalMaterial({ size = 512, seed = 5, repeat = [2, 2], base = [0.42, 0.43, 0.44], rustAmount = 0.55 } = {}) {
  const blotch = normalize01(fbm(size, 6, 5, seed));
  const grain = normalize01(fbm(size, 64, 2, seed + 12));
  const rustMask = normalize01(fbm(size, 9, 5, seed + 44));

  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);
  const color = new Float32Array(size * size);
  const metalness = new Float32Array(size * size);
  const colCanvas = makeCanvas(size);
  const ctx = colCanvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const mc = makeCanvas(size);
  const mctx = mc.getContext('2d');
  const mimg = mctx.createImageData(size, size);
  const md = mimg.data;

  for (let i = 0; i < size * size; i++) {
    const b = blotch[i], g = grain[i];
    const rk = Math.min(1, Math.max(0, (rustMask[i] - (1 - rustAmount)) / Math.max(0.05, rustAmount)));
    const r = Math.pow(rk, 1.3);
    height[i] = b * 0.5 + g * 0.5 + r * 0.25;
    const shade = 0.72 + b * 0.5 + g * 0.22;
    rough[i] = (0.24 + b * 0.30 + g * 0.10) * (1 - r) + r * 0.95;
    metalness[i] = (0.92 - g * 0.08) * (1 - r * 0.85);
    // сталь -> ржавчина
    const cr = shade * base[0];
    const cg = shade * base[1];
    const cb = shade * base[2];
    d[i * 4] = (cr * (1 - r) + 0.42 * r) * 255;
    d[i * 4 + 1] = (cg * (1 - r) + 0.22 * r) * 255;
    d[i * 4 + 2] = (cb * (1 - r) + 0.11 * r) * 255;
    d[i * 4 + 3] = 255;
    const mv = metalness[i] * 255;
    md[i * 4] = mv; md[i * 4 + 1] = mv; md[i * 4 + 2] = mv; md[i * 4 + 3] = 255;
    color[i] = shade;
  }
  ctx.putImageData(img, 0, 0);
  mctx.putImageData(mimg, 0, 0);

  const mat = new THREE.MeshStandardMaterial({
    map: canvasTexture(colCanvas, { srgb: true, repeat }),
    roughnessMap: canvasTexture(grayCanvas(size, rough, (v) => v), { repeat }),
    metalnessMap: canvasTexture(mc, { repeat }),
    normalMap: canvasTexture(normalMapFromHeight(size, height, 3.0), { repeat }),
    roughness: 1,
    metalness: 1,
    envMapIntensity: 1.0,
  });
  return mat;
}

/**
 * Крашеная сталь: облупившаяся краска, под ней металл.
 */
export function paintedMaterial({ size = 512, seed = 9, repeat = [1, 1], base = [0.20, 0.34, 0.30] } = {}) {
  const blotch = normalize01(fbm(size, 7, 4, seed));
  const chips = normalize01(fbm(size, 14, 5, seed + 21));
  const grain = normalize01(fbm(size, 60, 2, seed + 5));

  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);
  const metalness = new Float32Array(size * size);
  const colCanvas = makeCanvas(size);
  const ctx = colCanvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const mc = makeCanvas(size);
  const mctx = mc.getContext('2d');
  const mimg = mctx.createImageData(size, size);
  const md = mimg.data;

  for (let i = 0; i < size * size; i++) {
    const c = Math.min(1, Math.max(0, (chips[i] - 0.62) / 0.18));
    const metal = Math.pow(c, 1.4);
    const b = blotch[i], g = grain[i];
    height[i] = metal * 0.6 + b * 0.4;
    rough[i] = (0.55 + b * 0.25) * (1 - metal) + metal * 0.35;
    metalness[i] = metal * 0.9;
    const shade = 0.78 + b * 0.34 + g * 0.15;
    d[i * 4] = (base[0] * shade * (1 - metal) + 0.45 * metal) * 255;
    d[i * 4 + 1] = (base[1] * shade * (1 - metal) + 0.44 * metal) * 255;
    d[i * 4 + 2] = (base[2] * shade * (1 - metal) + 0.43 * metal) * 255;
    d[i * 4 + 3] = 255;
    const mv = metalness[i] * 255;
    md[i * 4] = mv; md[i * 4 + 1] = mv; md[i * 4 + 2] = mv; md[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  mctx.putImageData(mimg, 0, 0);

  return new THREE.MeshStandardMaterial({
    map: canvasTexture(colCanvas, { srgb: true, repeat }),
    roughnessMap: canvasTexture(grayCanvas(size, rough, (v) => v), { repeat }),
    metalnessMap: canvasTexture(mc, { repeat }),
    normalMap: canvasTexture(normalMapFromHeight(size, height, 2.0), { repeat }),
    roughness: 1,
    metalness: 1,
    envMapIntensity: 0.9,
  });
}

/** Тёмная резина/брезент для «смотрителей». */
export function rubberMaterial({ size = 256, seed = 3, repeat = [1, 1], base = [0.055, 0.058, 0.062] } = {}) {
  const blotch = normalize01(fbm(size, 8, 4, seed));
  const grain = normalize01(fbm(size, 40, 3, seed + 8));
  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);
  const color = new Float32Array(size * size);
  for (let i = 0; i < size * size; i++) {
    height[i] = blotch[i] * 0.6 + grain[i] * 0.4;
    rough[i] = 0.44 + blotch[i] * 0.28 + grain[i] * 0.1;
    color[i] = 0.75 + blotch[i] * 0.5 + grain[i] * 0.15;
  }
  return new THREE.MeshStandardMaterial({
    map: canvasTexture(colorCanvas(size, color, base), { srgb: true, repeat }),
    roughnessMap: canvasTexture(grayCanvas(size, rough, (v) => v), { repeat }),
    normalMap: canvasTexture(normalMapFromHeight(size, height, 1.6), { repeat }),
    roughness: 1,
    metalness: 0.02,
    envMapIntensity: 0.35,
  });
}

/**
 * Штукатурка / саманная стена: пятна, трещины, осыпавшиеся участки.
 */
export function plasterMaterial({ size = 512, seed = 4, repeat = [2, 2], base = [0.72, 0.62, 0.46] } = {}) {
  const blotch = normalize01(fbm(size, 5, 5, seed));
  const grain = normalize01(fbm(size, 48, 3, seed + 19));
  const cracks = normalize01(fbm(size, 4, 4, seed + 53, 0.55, 0.35));
  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);
  const color = new Float32Array(size * size);
  for (let i = 0; i < size * size; i++) {
    const b = blotch[i], g = grain[i];
    // тонкие трещины: узкая тёмная линия там, где шум близок к порогу
    const cr = Math.abs(cracks[i] - 0.5) < 0.015 ? 1 : 0;
    height[i] = b * 0.6 + g * 0.4 - cr * 0.5;
    let shade = 0.80 + b * 0.34 + g * 0.14 - cr * 0.42;
    // осыпавшиеся пятна темнее и теплее
    const chip = Math.max(0, (b - 0.72) / 0.28);
    shade *= 1 - chip * 0.22;
    color[i] = Math.max(0.18, Math.min(1.4, shade));
    rough[i] = Math.max(0.55, Math.min(0.98, 0.86 - b * 0.15 + g * 0.08));
  }
  return new THREE.MeshStandardMaterial({
    map: canvasTexture(colorCanvas(size, color, base), { srgb: true, repeat }),
    roughnessMap: canvasTexture(grayCanvas(size, rough, (v) => v), { repeat }),
    normalMap: canvasTexture(normalMapFromHeight(size, height, 2.6), { repeat }),
    roughness: 1,
    metalness: 0.02,
    envMapIntensity: 0.4,
  });
}

/**
 * Кирпичная кладка (процедурный рисунок + шум).
 */
export function brickMaterial({ size = 512, seed = 8, repeat = [1, 1], base = [0.62, 0.30, 0.20], mortar = [0.70, 0.64, 0.54] } = {}) {
  const noise = normalize01(fbm(size, 8, 4, seed));
  const grain = normalize01(fbm(size, 64, 2, seed + 11));
  const c = makeCanvas(size);
  const ctx = c.getContext('2d');
  ctx.fillStyle = `rgb(${mortar[0] * 255 | 0},${mortar[1] * 255 | 0},${mortar[2] * 255 | 0})`;
  ctx.fillRect(0, 0, size, size);
  const rows = 10, cols = 4;
  const bh = size / rows, bw = size / cols;
  const img = ctx.getImageData(0, 0, size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    const row = Math.floor(y / bh);
    const off = (row % 2) * bw * 0.5;
    for (let x = 0; x < size; x++) {
      const xx = (x + off) % size;
      const col = ((Math.floor(xx / bw) + row * 3) % 7);
      const lx = xx % bw, ly = y % bh;
      const joint = lx < 3 || ly < 3;
      const i = (y * size + x) * 4;
      if (joint) continue;
      const v = 0.82 + ((col * 37 + row * 13) % 11) / 30 + noise[y * size + x] * 0.28 + grain[y * size + x] * 0.1;
      d[i] = Math.min(255, base[0] * v * 255);
      d[i + 1] = Math.min(255, base[1] * v * 255 * (0.92 + ((col * 7) % 5) / 25));
      d[i + 2] = Math.min(255, base[2] * v * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  // грязь и потёки поверх
  for (let k = 0; k < 60; k++) {
    const x = Math.random() * size, y = Math.random() * size;
    const r = 6 + Math.random() * 26;
    const gr = ctx.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(30,22,14,${0.05 + Math.random() * 0.12})`);
    gr.addColorStop(1, 'rgba(30,22,14,0)');
    ctx.fillStyle = gr;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const row = Math.floor(y / bh);
    const off = (row % 2) * bw * 0.5;
    for (let x = 0; x < size; x++) {
      const lx = (x + off) % bw, ly = y % bh;
      height[y * size + x] = (lx < 3 || ly < 3) ? 0.2 : 0.7 + noise[y * size + x] * 0.3;
    }
  }
  return new THREE.MeshStandardMaterial({
    map: canvasTexture(c, { srgb: true, repeat }),
    normalMap: canvasTexture(normalMapFromHeight(size, height, 3.2), { repeat }),
    roughness: 0.94,
    metalness: 0.02,
    envMapIntensity: 0.35,
  });
}

/**
 * Иероглифический фриз для храма: ряд значков на тёплом камне.
 */
export function hieroglyphTexture(tint = [0.78, 0.66, 0.42]) {
  const w = 512, h = 128;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = `rgb(${tint[0] * 255 | 0},${tint[1] * 255 | 0},${tint[2] * 255 | 0})`;
  g.fillRect(0, 0, w, h);
  // рамки сверху/снизу
  g.fillStyle = 'rgba(70,50,26,0.75)';
  g.fillRect(0, 0, w, 8); g.fillRect(0, h - 8, w, 8);
  g.fillStyle = 'rgba(86,62,32,0.8)';
  const glyphs = [
    (x, y, s) => { g.beginPath(); g.arc(x, y, s * 0.32, 0, 6.283); g.stroke(); g.beginPath(); g.arc(x, y, s * 0.10, 0, 6.283); g.fill(); },
    (x, y, s) => { g.beginPath(); g.moveTo(x, y - s * 0.4); g.lineTo(x + s * 0.32, y + s * 0.34); g.lineTo(x - s * 0.32, y + s * 0.34); g.closePath(); g.stroke(); },
    (x, y, s) => { g.beginPath(); g.moveTo(x - s * 0.34, y - s * 0.2); g.quadraticCurveTo(x, y - s * 0.45, x + s * 0.34, y - s * 0.2); g.quadraticCurveTo(x, y + s * 0.4, x - s * 0.34, y - s * 0.2); g.stroke(); },
    (x, y, s) => { g.beginPath(); g.moveTo(x - s * 0.3, y); g.lineTo(x + s * 0.3, y); g.moveTo(x, y - s * 0.38); g.lineTo(x, y + s * 0.38); g.stroke(); g.beginPath(); g.arc(x - s * 0.3, y, s * 0.1, 0, 6.283); g.arc(x + s * 0.3, y, s * 0.1, 0, 6.283); g.fill(); },
    (x, y, s) => { g.beginPath(); g.moveTo(x - s * 0.25, y - s * 0.3); g.lineTo(x - s * 0.25, y + s * 0.3); g.lineTo(x + s * 0.3, y + s * 0.3); g.stroke(); },
    (x, y, s) => { g.beginPath(); g.moveTo(x - s * 0.34, y + s * 0.2); g.quadraticCurveTo(x - s * 0.2, y - s * 0.4, x + s * 0.1, y - s * 0.3); g.quadraticCurveTo(x + s * 0.34, y - s * 0.2, x + s * 0.3, y + s * 0.1); g.stroke(); },
  ];
  g.lineWidth = 5;
  g.lineCap = 'round';
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 12; i++) {
    const x = 30 + i * 42;
    const fn = glyphs[Math.floor(rnd() * glyphs.length)];
    fn(x, h / 2, 52);
    if (i < 11) { g.fillStyle = 'rgba(70,50,26,0.35)'; g.fillRect(x + 20, 16, 2, h - 32); g.fillStyle = 'rgba(86,62,32,0.8)'; }
  }
  // выветривание
  for (let k = 0; k < 40; k++) {
    const x = rnd() * w, y = rnd() * h;
    const r = 4 + rnd() * 14;
    g.fillStyle = `rgba(60,44,24,${0.04 + rnd() * 0.07})`;
    g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = MAX_ANISO;
  return t;
}

/** Ковёр / ткань с геометрическим узором. */
export function carpetTexture(seed = 3) {
  const s = 256;
  const c = makeCanvas(s);
  const g = c.getContext('2d');
  const rnd = (() => { let x = seed * 99991 + 17; return () => { x = (x * 16807) % 2147483647; return x / 2147483647; }; })();
  const palettes = [
    ['#7a2320', '#c99a3a', '#241a16', '#e6d3a8'],
    ['#253f5a', '#c9b06a', '#1a1410', '#e8dcc0'],
    ['#5a3a1e', '#d0a35a', '#2a1810', '#efe0bc'],
  ];
  const p = palettes[seed % palettes.length];
  g.fillStyle = p[0]; g.fillRect(0, 0, s, s);
  g.strokeStyle = p[1]; g.lineWidth = 6; g.strokeRect(14, 14, s - 28, s - 28);
  g.strokeStyle = p[2]; g.lineWidth = 3; g.strokeRect(24, 24, s - 48, s - 48);
  // ромбы
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      const cx = 52 + i * 76, cy = 52 + j * 76;
      g.fillStyle = (i + j) % 2 ? p[3] : p[1];
      g.beginPath(); g.moveTo(cx, cy - 22); g.lineTo(cx + 22, cy); g.lineTo(cx, cy + 22); g.lineTo(cx - 22, cy); g.closePath(); g.fill();
      g.fillStyle = p[0];
      g.beginPath(); g.moveTo(cx, cy - 10); g.lineTo(cx + 10, cy); g.lineTo(cx, cy + 10); g.lineTo(cx - 10, cy); g.closePath(); g.fill();
    }
  }
  // потёртости
  for (let k = 0; k < 120; k++) {
    g.fillStyle = `rgba(20,14,10,${0.03 + rnd() * 0.08})`;
    g.beginPath(); g.arc(rnd() * s, rnd() * s, 2 + rnd() * 10, 0, 6.283); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Круглый мягкий спрайт: пыль, вспышка, свечение. */
export function glowSprite(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)', power = 1) {
  const c = makeCanvas(128);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, inner);
  g.addColorStop(0.25 * power, 'rgba(255,255,255,0.55)');
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Тайлящаяся карта нормалей для воды: бегущая рябь (offset анимируется в map.update). */
export function waterNormalTexture(size = 256) {
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2, v = (y / size) * Math.PI * 2;
      h[y * size + x] = 0.5 + 0.5 * (
        Math.sin(u * 3 + Math.sin(v * 2) * 1.4) * 0.45 +
        Math.sin(v * 4 + Math.sin(u * 3) * 1.1) * 0.35 +
        Math.sin((u + v) * 5) * 0.2
      );
    }
  }
  const t = new THREE.CanvasTexture(normalMapFromHeight(size, h, 2.6));
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = MAX_ANISO;
  t.needsUpdate = true;
  return t;
}

/** PBR-карты для деревянных ящиков: швы досок (normal) и шероховатость (roughness). */
export function cratePBRTextures(size = 256) {
  const h = new Float32Array(size * size);
  const rgh = new Float32Array(size * size);
  const boards = 5;
  for (let y = 0; y < size; y++) {
    const fy = (y / size) * boards;
    const bi = Math.floor(fy), bf = fy - bi;
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      // доска чуть выпуклая, шов между досками — глубокая борозда
      const seam = Math.min(bf, 1 - bf);
      const groove = Math.min(1, seam / 0.07);
      const grain = 0.5 + 0.5 * Math.sin((x / size) * 40 + bi * 1.7) * Math.sin((y / size) * 9 + bi);
      h[i] = groove * 0.7 + grain * 0.08 + 0.12;
      rgh[i] = 0.78 + groove * 0.12 + grain * 0.06;
    }
  }
  const normalMap = new THREE.CanvasTexture(normalMapFromHeight(size, h, 2.2));
  normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.anisotropy = MAX_ANISO;
  const roughnessMap = canvasTexture(grayCanvas(size, rgh, (v) => v), { repeat: [1, 1] });
  return { normalMap, roughnessMap };
}

/** Альфа-карта лужи: органичное пятно с рваным краем (белое — вода, чёрное — нет). */
export function puddleAlphaTexture(size = 128, seed = 7) {
  const n = normalize01(fbm(size, 3, 4, seed));
  const n2 = normalize01(fbm(size, 8, 3, seed + 41));
  const c = makeCanvas(size);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const dx = (x / size - 0.5) * 2, dy = (y / size - 0.5) * 2;
      const r = Math.hypot(dx, dy);
      // рваный радиус: шум сдвигает границу лужи
      const edgeR = 0.62 + (n[i] - 0.5) * 0.42 + (n2[i] - 0.5) * 0.14;
      let a = Math.max(0, Math.min(1, (edgeR - r) / 0.16));
      a = a * a * (3 - 2 * a);
      const v = Math.round(a * 255);
      d[i * 4] = v; d[i * 4 + 1] = v; d[i * 4 + 2] = v; d[i * 4 + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.needsUpdate = true;
  return t;
}

/** Мягкое пятно на полу: лужа, потёк, масло. */
export function stainTexture(size = 256, seed = 12) {
  const n = normalize01(fbm(size, 4, 4, seed));
  const c = makeCanvas(size);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const dx = (x / size - 0.5) * 2, dy = (y / size - 0.5) * 2;
      const r = Math.hypot(dx, dy);
      const edge = 1 - Math.min(1, Math.max(0, (r - 0.35) / 0.5));
      const a = Math.pow(Math.max(0, edge), 1.2) * (0.45 + n[i] * 0.75);
      d[i * 4] = 10; d[i * 4 + 1] = 11; d[i * 4 + 2] = 12;
      d[i * 4 + 3] = Math.min(255, a * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
