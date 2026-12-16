// Карты: сетка открытых прямоугольников -> стены, пол, навигация.
// Мир 96x96 м, клетка 2 м. Стена — всё, что не входит ни в один открытый прямоугольник.

import * as THREE from 'three';
import { concreteMaterial, metalMaterial, paintedMaterial, stainTexture, glowSprite } from './textures.js';

export const CELL = 2;
export const MAP_HALF = 48;
export const N = (MAP_HALF * 2) / CELL;   // 48 клеток
export const WALL_H = 4.6;

// ---------------------------------------------------------------------------
//  dust2
// ---------------------------------------------------------------------------
const dust2 = {
  id: 'dust2',
  name: 'DUST II',
  sub: 'песок, длинная, мид, точка B',
  sky: { top: 0x3a6fa8, mid: 0x7fa8cc, horizon: 0xe0c49a, sun: 0xfff0cc, sunDir: [0.55, 0.62, -0.55] },
  fog: { color: 0xd0b894, density: 0.0045 },
  ground: [0.56, 0.48, 0.36],
  wall: [0.68, 0.58, 0.44],
  rects: [
    // T spawn и выходы
    [-8, 28, 28, 46],
    [18, 18, 34, 34],
    // длинная A
    [24, -16, 36, 24],
    [22, -40, 36, -12],
    [26, -34, 40, -20],
    // A site + шорт
    [8, -40, 24, -20],
    [0, -18, 16, -6],
    [8, -24, 20, -12],
    // мид
    [-6, -24, 6, 20],
    [-4, 16, 8, 30],
    // CT spawn
    [-26, -46, 4, -30],
    [0, -34, 12, -26],
    // B site
    [-40, -34, -14, -12],
    [-36, -16, -18, -4],
    // B туннели
    [-42, -8, -26, 24],
    [-34, 18, -6, 32],
    // коннектор CT -> B
    [-32, -40, -18, -20],
    // мид -> B (нижний туннель)
    [-26, -10, -8, 2],
  ],
  sites: [
    { key: 'A', name: 'A', x: 20, z: -30, r: 7.5 },
    { key: 'B', name: 'B', x: -28, z: -22, r: 7.5 },
  ],
  spawns: {
    t: { x: 14, z: 38, yaw: Math.PI },
    ct: { x: -14, z: -38, yaw: 0 },
  },
  props: [
    // A site: ящики, платформа
    { t: 'crate', x: 16, z: -32, s: 1.6 },
    { t: 'crate', x: 17.8, z: -32.4, s: 1.6, y: 1.6 },
    { t: 'crate', x: 16.6, z: -32.1, s: 1.4, y: 3.0 },
    { t: 'crate', x: 24.5, z: -35, s: 1.8 },
    { t: 'crate', x: 9.5, z: -37, s: 1.6 },
    { t: 'barrel', x: 27, z: -27 },
    { t: 'barrel', x: 12.4, z: -24.5 },
    // A site: платформа и укрытия (настоящая структура точки)
    { t: 'platform', x: 21, z: -38, w: 5, d: 3, h: 0.55 },
    { t: 'wall', x: 12, z: -27, w: 4.5, d: 0.8, h: 1.7 },
    { t: 'wall', x: 27.5, z: -33, w: 0.8, d: 4, h: 1.7 },
    { t: 'window', x: 28, z: -22, w: 3.4, sill: 1.1, top: 2.5 },
    // long doors
    { t: 'crate', x: 26, z: 6, s: 1.5 },
    { t: 'crate', x: 33.4, z: 2, s: 1.6 },
    { t: 'door', x: 29, z: -6, w: 3.0, rot: 0 },
    { t: 'wall', x: 33, z: -12, w: 0.8, d: 5, h: 1.8 },
    // mid
    { t: 'crate', x: -3, z: 4, s: 1.4 },
    { t: 'crate', x: 3.4, z: -14, s: 1.5 },
    { t: 'barrel', x: -5, z: 12 },
    { t: 'wall', x: 0, z: 14, w: 5, d: 0.8, h: 1.6 },
    { t: 'door', x: 0, z: -2, w: 3.2, rot: 0 },
    // B site
    { t: 'crate', x: -34, z: -26, s: 1.8 },
    { t: 'crate', x: -34, z: -24, s: 1.6, y: 1.8 },
    { t: 'crate', x: -20, z: -30, s: 1.6 },
    { t: 'barrel', x: -18, z: -16 },
    { t: 'barrel', x: -38, z: -18 },
    { t: 'platform', x: -30, z: -32, w: 4.5, d: 3, h: 0.55 },
    { t: 'wall', x: -24, z: -18, w: 4, d: 0.8, h: 1.7 },
    { t: 'window', x: -40, z: -26, w: 3.2, sill: 1.0, top: 2.4 },
    // T spawn
    { t: 'crate', x: 22, z: 42, s: 1.6 },
    { t: 'crate', x: -2, z: 40, s: 1.5 },
    { t: 'platform', x: 8, z: 40, w: 4, d: 4, h: 0.55 },
    // CT spawn
    { t: 'crate', x: -22, z: -34, s: 1.6 },
    { t: 'door', x: -8, z: -30, w: 3.0, rot: 0 },
  ],
  signs: [
    { text: 'A', x: 20, z: -30 },
    { text: 'B', x: -28, z: -22 },
  ],
};

// ---------------------------------------------------------------------------
//  anubis
// ---------------------------------------------------------------------------
const anubis = {
  id: 'anubis',
  name: 'ANUBIS',
  sub: 'канал, храм, вода и колонны',
  sky: { top: 0x4a86bc, mid: 0x8fb8d6, horizon: 0xe8d0a0, sun: 0xfff2d0, sunDir: [-0.5, 0.55, 0.6] },
  fog: { color: 0xc8b294, density: 0.005 },
  ground: [0.48, 0.44, 0.36],
  wall: [0.72, 0.64, 0.50],
  rects: [
    // T spawn (юг)
    [-16, 26, 18, 44],
    [-30, 20, -6, 34],
    // канал по центру
    [-6, -16, 6, 32],
    [-2, -34, 8, -10],
    // A (северо-восток): храм
    [10, -42, 36, -18],
    [6, -24, 18, -8],
    [16, -18, 28, -6],
    // B (северо-запад)
    [-40, -36, -10, -14],
    [-30, -18, -12, 0],
    [-34, 0, -14, 18],
    // коннектор CT
    [-10, -46, 12, -32],
    // мост через канал
    [-8, -6, 10, 2],
  ],
  sites: [
    { key: 'A', name: 'A', x: 24, z: -30, r: 8 },
    { key: 'B', name: 'B', x: -26, z: -24, r: 8 },
  ],
  spawns: {
    t: { x: 0, z: 38, yaw: Math.PI },
    ct: { x: 0, z: -40, yaw: 0 },
  },
  props: [
    { t: 'crate', x: 20, z: -34, s: 1.8 },
    { t: 'crate', x: 21.8, z: -34.4, s: 1.6, y: 1.8 },
    { t: 'crate', x: 30, z: -24, s: 1.7 },
    { t: 'crate', x: 12, z: -38, s: 1.6 },
    { t: 'column', x: 16, z: -26 },
    { t: 'column', x: 30, z: -36 },
    { t: 'barrel', x: 34, z: -30 },
    { t: 'platform', x: 27, z: -36, w: 4, d: 3.4, h: 0.55 },
    { t: 'wall', x: 18, z: -20, w: 4.5, d: 0.8, h: 1.7 },
    { t: 'window', x: 35, z: -24, w: 3.2, sill: 1.1, top: 2.5 },
    { t: 'crate', x: -18, z: -28, s: 1.8 },
    { t: 'crate', x: -18, z: -26, s: 1.6, y: 1.8 },
    { t: 'crate', x: -34, z: -30, s: 1.7 },
    { t: 'column', x: -30, z: -18 },
    { t: 'column', x: -14, z: -32 },
    { t: 'barrel', x: -20, z: -14 },
    { t: 'platform', x: -26, z: -30, w: 4, d: 3.2, h: 0.55 },
    { t: 'door', x: -22, z: -12, w: 3.0, rot: 0 },
    { t: 'wall', x: -38, z: -22, w: 0.8, d: 4.5, h: 1.8 },
    { t: 'crate', x: 2, z: 10, s: 1.5 },
    { t: 'crate', x: -4, z: -12, s: 1.4 },
    { t: 'door', x: 0, z: -2, w: 3.2, rot: 0 },
    { t: 'crate', x: 10, z: 32, s: 1.6 },
    { t: 'crate', x: -10, z: 32, s: 1.5 },
    { t: 'window', x: 0, z: 26, w: 3.4, sill: 1.1, top: 2.5 },
  ],
  signs: [
    { text: 'A', x: 24, z: -30 },
    { text: 'B', x: -26, z: -24 },
  ],
  water: [{ x: 0, z: 8, w: 12, d: 40 }],
};

export const MAPS = { dust2, anubis };

// Простое склеивание геометрий одного формата (позиция/нормаль/uv),
// чтобы длинные стены рисовались одним draw call без зависимостей.
function mergeGeos(geos) {
  let vCount = 0, iCount = 0;
  for (const g of geos) { vCount += g.attributes.position.count; iCount += g.index ? g.index.count : 0; }
  const out = new THREE.BufferGeometry();
  const pos = new Float32Array(vCount * 3);
  const nor = new Float32Array(vCount * 3);
  const uv = new Float32Array(vCount * 2);
  const idx = new Uint32Array(iCount);
  let vo = 0, io = 0;
  for (const g of geos) {
    const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, ix = g.index;
    pos.set(p.array, vo * 3);
    nor.set(n.array, vo * 3);
    uv.set(u.array, vo * 2);
    for (let k = 0; k < ix.count; k++) idx[io + k] = ix.array[k] + vo;
    vo += p.count; io += ix.count;  }
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  out.computeBoundingSphere();
  return out;
}

// Мировая UV-проекция: текстура не растягивается и не рвётся на стыках сегментов.
function worldUV(geo, tile = 4) {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)), nz = Math.abs(n.getZ(i));
    let u, v;
    if (ny >= nx && ny >= nz) { u = x / tile; v = z / tile; }
    else if (nx >= nz) { u = z / tile; v = y / tile; }
    else { u = x / tile; v = y / tile; }
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
  return geo;
}

// ---------------------------------------------------------------------------
//  Сетка карты: открытые клетки, стены, навигация
// ---------------------------------------------------------------------------
export class MapGrid {
  constructor(def) {
    this.def = def;
    this.open = new Uint8Array(N * N);
    for (const [x0, z0, x1, z1] of def.rects) {
      const i0 = this.toCell(Math.min(x0, x1));
      const i1 = this.toCell(Math.max(x0, x1));
      const j0 = this.toCell(Math.min(z0, z1));
      const j1 = this.toCell(Math.max(z0, z1));
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          if (i >= 0 && j >= 0 && i < N && j < N) this.open[j * N + i] = 1;
        }
      }
    }
    this._nav = new Map();
  }

  toCell(v) { return Math.floor((v + MAP_HALF) / CELL); }
  cellCenter(i) { return -MAP_HALF + (i + 0.5) * CELL; }
  isOpen(i, j) {
    if (i < 0 || j < 0 || i >= N || j >= N) return false;
    return !!this.open[j * N + i];
  }
  openAt(x, z) { return this.isOpen(this.toCell(x), this.toCell(z)); }

  /** Столкновение круга со стенами (стены = закрытые клетки). */
  collide(pos, radius) {
    const r = radius;
    for (let pass = 0; pass < 2; pass++) {
      const i0 = this.toCell(pos.x - r), i1 = this.toCell(pos.x + r);
      const j0 = this.toCell(pos.z - r), j1 = this.toCell(pos.z + r);
      let moved = false;
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          if (this.isOpen(i, j)) continue;
          // AABB клетки
          const cx0 = -MAP_HALF + i * CELL, cx1 = cx0 + CELL;
          const cz0 = -MAP_HALF + j * CELL, cz1 = cz0 + CELL;
          // ближайшая точка прямоугольника
          const nx = Math.max(cx0, Math.min(pos.x, cx1));
          const nz = Math.max(cz0, Math.min(pos.z, cz1));
          let dx = pos.x - nx, dz = pos.z - nz;
          let d2 = dx * dx + dz * dz;
          if (d2 > r * r) continue;
          if (d2 < 1e-8) {
            // центр внутри клетки — выталкиваем в ближайшую сторону
            const dl = pos.x - cx0, dr = cx1 - pos.x, dt = pos.z - cz0, db = cz1 - pos.z;
            const m = Math.min(dl, dr, dt, db);
            if (m === dl) pos.x = cx0 - r;
            else if (m === dr) pos.x = cx1 + r;
            else if (m === dt) pos.z = cz0 - r;
            else pos.z = cz1 + r;
            moved = true;
            continue;
          }
          const d = Math.sqrt(d2);
          const push = r - d;
          pos.x += (dx / d) * push;
          pos.z += (dz / d) * push;
          moved = true;
        }
      }
      if (!moved) break;
    }
    return pos;
  }

  /** Поле расстояний до точки: BFS по открытым клеткам. */
  navField(gx, gz, key) {
    const k = key || `${Math.round(gx)}:${Math.round(gz)}`;
    const cached = this._nav.get(k);
    if (cached) return cached;
    const dist = new Int16Array(N * N).fill(-1);
    const q = [];
    const gi = this.toCell(gx), gj = this.toCell(gz);
    // стартовые клетки вокруг цели
    for (let dj = -1; dj <= 1; dj++) {
      for (let di = -1; di <= 1; di++) {
        const i = gi + di, j = gj + dj;
        if (!this.isOpen(i, j)) continue;
        dist[j * N + i] = 0;
        q.push(j * N + i);
      }
    }
    if (!q.length) {
      // цель в стене — берём ближайшую открытую
      let best = null, bd = Infinity;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        if (!this.isOpen(i, j)) continue;
        const d = Math.hypot(this.cellCenter(i) - gx, this.cellCenter(j) - gz);
        if (d < bd) { bd = d; best = j * N + i; }
      }
      if (best !== null) { dist[best] = 0; q.push(best); }
    }
    for (let head = 0; head < q.length; head++) {
      const idx = q[head];
      const d = dist[idx] + 1;
      const i = idx % N, j = (idx / N) | 0;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ni = i + di, nj = j + dj;
        if (!this.isOpen(ni, nj)) continue;
        const nidx = nj * N + ni;
        if (dist[nidx] !== -1) continue;
        dist[nidx] = d;
        q.push(nidx);
      }
    }
    const field = { dist, gx, gz };
    if (this._nav.size > 40) this._nav.delete(this._nav.keys().next().value);
    this._nav.set(k, field);
    return field;
  }

  /** Направление к цели по полю (единичный вектор) + «свободен ли прямой шаг». */
  navDir(x, z, gx, gz, key) {
    const f = this.navField(gx, gz, key);
    const i = this.toCell(x), j = this.toCell(z);
    const cur = (i >= 0 && j >= 0 && i < N && j < N) ? f.dist[j * N + i] : -1;
    if (cur === 0) return null;
    let best = null, bestScore = Infinity;
    const span = cur < 0 ? 3 : 1;
    for (let dj = -span; dj <= span; dj++) {
      for (let di = -span; di <= span; di++) {
        if (di === 0 && dj === 0) continue;
        const ni = i + di, nj = j + dj;
        if (!this.isOpen(ni, nj)) continue;
        const d = f.dist[nj * N + ni];
        if (d < 0) continue;
        const score = d + 2.4 * Math.hypot(di, dj);
        if (score < bestScore) { bestScore = score; best = [ni, nj]; }
      }
    }
    if (!best) return null;
    const tx = this.cellCenter(best[0]);
    const tz = this.cellCenter(best[1]);
    const dx = tx - x, dz = tz - z;
    const len = Math.hypot(dx, dz) || 1;
    return { x: dx / len, z: dz / len };
  }

  /** Есть ли прямая видимость между точками (по клеткам). */
  lineOfSight(ax, az, bx, bz) {
    const dx = bx - ax, dz = bz - az;
    const len = Math.hypot(dx, dz);
    const steps = Math.ceil(len / (CELL * 0.5));
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      if (!this.openAt(ax + dx * t, az + dz * t)) return false;
    }
    return true;
  }

  randomOpenNear(x, z, radius) {
    for (let k = 0; k < 40; k++) {
      const a = Math.random() * Math.PI * 2;
      const d = Math.random() * radius;
      const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      if (this.openAt(px, pz)) return { x: px, z: pz };
    }
    return { x, z };
  }
}

// ---------------------------------------------------------------------------
//  Сборка геометрии
// ---------------------------------------------------------------------------
export function buildMap(scene, renderer, def) {
  const grid = new MapGrid(def);
  const root = new THREE.Group();
  scene.add(root);

  scene.background = new THREE.Color(def.fog.color).multiplyScalar(0.86);
  scene.fog = new THREE.FogExp2(def.fog.color, def.fog.density);

  // ----- небо и солнце -----
  const skyGeo = new THREE.SphereGeometry(400, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color(def.sky.top) },
      uMid: { value: new THREE.Color(def.sky.mid) },
      uHorizon: { value: new THREE.Color(def.sky.horizon) },
      uSun: { value: new THREE.Vector3(...def.sky.sunDir).normalize() },
      uSunColor: { value: new THREE.Color(def.sky.sun) },
    },
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vDir = wp.xyz - cameraPosition;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uHorizon;
      uniform vec3 uSun; uniform vec3 uSunColor;
      varying vec3 vDir;
      float hash(vec3 p){ p=fract(p*0.3183099+0.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -0.3, 1.0);
        vec3 c = mix(uHorizon, uMid, smoothstep(-0.03, 0.36, h));
        c = mix(c, uTop, smoothstep(0.30, 0.95, h));
        float md = max(dot(d, uSun), 0.0);
        c += uSunColor * pow(md, 900.0) * 3.2;
        c += uSunColor * pow(md, 24.0) * 0.22;
        c += uSunColor * pow(md, 3.0) * 0.05;
        // лёгкие облачные полосы
        float cl = hash(floor(d * 22.0)) * 0.0;
        c += vec3(cl);
        gl_FragColor = vec4(c, 1.0);
      }`,
    toneMapped: false,
  });
  const sky = new THREE.Mesh(skyGeo, skyMat);
  sky.frustumCulled = false;
  root.add(sky);

  const envScene = new THREE.Scene();
  const envBox = new THREE.Mesh(new THREE.BoxGeometry(100, 60, 100), new THREE.MeshBasicMaterial({ color: def.sky.mid, side: THREE.BackSide }));
  envScene.add(envBox);
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envRT = pmrem.fromScene(envScene, 0.04);
  scene.environment = envRT.texture;
  pmrem.dispose();
  // env-сцена одноразовая — сразу освобождаем её геометрию и материал
  envBox.geometry.dispose();
  envBox.material.dispose();

  // ----- материалы -----
  const groundMat = concreteMaterial({ seed: 91, repeat: [1, 1], base: def.ground, wet: false, normalStrength: 1.0, streakAmount: 0.05 });
  const wallMat = concreteMaterial({ seed: 33, repeat: [1, 1], base: def.wall, wet: false });
  const stoneMat = paintedMaterial({ seed: 12, base: [def.wall[0] * 0.85, def.wall[1] * 0.85, def.wall[2] * 0.82], size: 256 });
  const woodMat = paintedMaterial({ seed: 7, base: [0.26, 0.19, 0.13], size: 256 });
  const metalMat = metalMaterial({ seed: 21, repeat: [1, 1] });
  const crateMat = new THREE.MeshStandardMaterial({ map: crateTexture(), roughness: 0.85, metalness: 0.03 });
  const crateMat2 = new THREE.MeshStandardMaterial({ map: crateTexture(0.62), roughness: 0.8, metalness: 0.05, color: 0xb0a898 });

  // материалы карты складываем в один список — loadMap по нему всё освободит
  const ownMaterials = [groundMat, wallMat, stoneMat, woodMat, metalMat, crateMat, crateMat2, skyMat];

  // ----- пол -----
  const floorGeo = new THREE.PlaneGeometry(MAP_HALF * 2, MAP_HALF * 2);
  floorGeo.rotateX(-Math.PI / 2);
  // UV пола в мировых координатах — без гигантских растянутых пятен
  {
    const p = floorGeo.attributes.position, uv = floorGeo.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 4, p.getZ(i) / 4);
    uv.needsUpdate = true;
  }
  const floor = new THREE.Mesh(floorGeo, groundMat);
  floor.receiveShadow = true;
  root.add(floor);

  // ----- стены: длинные сплошные пролёты вместо столбов из клеток -----
  const isBorder = (i, j) => {
    if (grid.isOpen(i, j)) return false;
    for (let dj = -1; dj <= 1; dj++) {
      for (let di = -1; di <= 1; di++) {
        if (grid.isOpen(i + di, j + dj)) return true;
      }
    }
    return false;
  };
  const wallSpans = [];
  for (let j = 0; j < N; j++) {
    let i = 0;
    while (i < N) {
      if (!isBorder(i, j)) { i++; continue; }
      const start = i;
      while (i < N && isBorder(i, j)) i++;
      wallSpans.push({ start, len: i - start, j });
    }
  }
  if (wallSpans.length) {
    const geos = [];
    for (const w of wallSpans) {
      const geo = new THREE.BoxGeometry(w.len * CELL, WALL_H, CELL);
      geo.translate(-MAP_HALF + (w.start + w.len / 2) * CELL, WALL_H / 2, grid.cellCenter(w.j));
      worldUV(geo, 5);
      geos.push(geo);
    }
    const merged = mergeGeos(geos);
    for (const g of geos) g.dispose();
    const walls = new THREE.Mesh(merged, wallMat);
    walls.castShadow = true;
    walls.receiveShadow = true;
    walls.frustumCulled = false;
    root.add(walls);
  }

  // ----- мелкие пропсы -----
  const props = [];
  const colliders = []; // для пуль/движения: {x,z,r} либо {x,z,hw,hd,h}
  for (const p of def.props || []) {
    const g = new THREE.Group();
    g.position.set(p.x, p.y || 0, p.z);
    const rot = Math.random() * Math.PI;
    if (p.t === 'crate') {
      const s = p.s || 1.5;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), p.y ? crateMat2 : crateMat);
      mesh.position.y = s / 2;
      mesh.rotation.y = Math.PI / 2 * Math.round(rot / (Math.PI / 2));
      mesh.castShadow = true; mesh.receiveShadow = true;
      g.add(mesh);
      if (!p.y) colliders.push({ x: p.x, z: p.z, hw: s / 2, hd: s / 2, h: s, step: s });
    } else if (p.t === 'barrel') {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 1.15, 16), metalMat);
      mesh.position.y = 0.575;
      mesh.castShadow = true; mesh.receiveShadow = true;
      g.add(mesh);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.04, 8, 18), metalMat);
      ring.rotation.x = Math.PI / 2; ring.position.y = 0.85; g.add(ring);
      colliders.push({ x: p.x, z: p.z, hw: 0.55, hd: 0.55, h: 1.15, step: 1.15 });
    } else if (p.t === 'column') {
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.35, 1.7), stoneMat);
      base.position.y = 0.175; base.castShadow = true; base.receiveShadow = true;
      g.add(base);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.66, 3.6, 14), stoneMat);
      col.position.y = 2.1; col.castShadow = true; col.receiveShadow = true;
      g.add(col);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.3, 1.4), stoneMat);
      cap.position.y = 3.95; cap.castShadow = true;
      g.add(cap);
      colliders.push({ x: p.x, z: p.z, hw: 0.8, hd: 0.8, h: 4.1 });
    } else if (p.t === 'platform') {
      // невысокая платформа: можно запрыгнуть, даёт высоту и укрытие
      const w = p.w || 3, d = p.d || 3, h = p.h || 0.55;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), stoneMat);
      mesh.position.y = h / 2;
      mesh.castShadow = true; mesh.receiveShadow = true;
      g.add(mesh);
      colliders.push({ x: p.x, z: p.z, hw: w / 2, hd: d / 2, h });
    } else if (p.t === 'wall') {
      // стена-укрытие внутри площадки (не путать с границей карты)
      const w = p.w || 4, d = p.d || 0.8, h = p.h || 1.6;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
      mesh.position.y = h / 2;
      mesh.castShadow = true; mesh.receiveShadow = true;
      g.add(mesh);
      colliders.push({ x: p.x, z: p.z, hw: w / 2, hd: d / 2, h });
    } else if (p.t === 'door') {
      // дверная рама: две стойки и перекладина, проход свободен
      const w = p.w || 2.6, h = p.h || 2.4;
      const postGeo = new THREE.BoxGeometry(0.28, h, 0.4);
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(postGeo, stoneMat);
        post.position.set(side * (w / 2 - 0.14), h / 2, 0);
        post.castShadow = true; post.receiveShadow = true;
        g.add(post);
        colliders.push({ x: p.x + side * (w / 2 - 0.14) * Math.cos(p.rot || 0), z: p.z - side * (w / 2 - 0.14) * Math.sin(p.rot || 0), hw: 0.16, hd: 0.22, h });
      }
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(w, 0.34, 0.4), stoneMat);
      lintel.position.y = h - 0.17;
      lintel.castShadow = true;
      g.add(lintel);
    } else if (p.t === 'window') {
      // окно: глухая стена снизу и сверху, щель посередине простреливается
      const w = p.w || 3.2, h = p.h || 4.2, sill = p.sill || 1.1, top = p.top || 2.5;
      const lowH = sill;
      const low = new THREE.Mesh(new THREE.BoxGeometry(w, lowH, 0.5), wallMat);
      low.position.y = lowH / 2;
      low.castShadow = true; low.receiveShadow = true;
      g.add(low);
      const highH = h - top;
      if (highH > 0.05) {
        const high = new THREE.Mesh(new THREE.BoxGeometry(w, highH, 0.5), wallMat);
        high.position.y = top + highH / 2;
        high.castShadow = true; high.receiveShadow = true;
        g.add(high);
      }
      colliders.push({ x: p.x, z: p.z, hw: w / 2, hd: 0.25, h: lowH });
    }
    root.add(g);
    props.push(g);
  }

  // ----- вода (anubis) -----
  for (const w of def.water || []) {
    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(w.w, w.d),
      new THREE.MeshPhysicalMaterial({
        color: 0x245a63, roughness: 0.08, metalness: 0.1,
        transparent: true, opacity: 0.82, clearcoat: 1, clearcoatRoughness: 0.05,
      }),
    );
    water.rotation.x = -Math.PI / 2;
    water.position.set(w.x, 0.03, w.z);
    root.add(water);
  }

  // ----- знаки точек A / B -----
  for (const s of def.signs || []) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g2 = c.getContext('2d');
    g2.fillStyle = '#161310'; g2.fillRect(0, 0, 256, 256);
    g2.strokeStyle = '#d8a63c'; g2.lineWidth = 10; g2.strokeRect(12, 12, 232, 232);
    g2.fillStyle = '#f0d9a0';
    g2.font = 'bold 150px Arial';
    g2.textAlign = 'center'; g2.textBaseline = 'middle';
    g2.fillText(s.text, 128, 136);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sign = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: true, transparent: true }));
    sign.scale.set(1.6, 1.6, 1.6);
    sign.position.set(s.x, 3.4, s.z);
    root.add(sign);
  }

  // ----- свет -----
  const hemi = new THREE.HemisphereLight(0xcfe2ff, 0x8a7350, 1.6);
  root.add(hemi);

  const sun = new THREE.DirectionalLight(def.sky.sun, 2.6);
  sun.position.set(def.sky.sunDir[0] * 60, def.sky.sunDir[1] * 60, def.sky.sunDir[2] * 60);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -52;
  sun.shadow.camera.right = 52;
  sun.shadow.camera.top = 52;
  sun.shadow.camera.bottom = -52;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 180;
  sun.shadow.bias = -0.0009;
  sun.shadow.normalBias = 0.05;
  root.add(sun);
  root.add(sun.target);

  // амбиентная «пыль» в воздухе
  const dustGeo = new THREE.BufferGeometry();
  const dp = new Float32Array(700 * 3);
  for (let i = 0; i < 700; i++) {
    dp[i * 3] = (Math.random() - 0.5) * 96;
    dp[i * 3 + 1] = Math.random() * 8;
    dp[i * 3 + 2] = (Math.random() - 0.5) * 96;
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
    size: 0.06, color: 0xf4e6c8, transparent: true, opacity: 0.35, depthWrite: false,
  }));
  root.add(dust);

  const spawn = {
    t: new THREE.Vector3(def.spawns.t.x, 0, def.spawns.t.z),
    ct: new THREE.Vector3(def.spawns.ct.x, 0, def.spawns.ct.z),
  };

  return { grid, root, colliders, spawn, def, sun, sky, dust, props, ownMaterials,
    envTarget: envRT, envTexture: envRT.texture,
    spawnPoints: { t: spawn.t, ct: spawn.ct } };
}

// ---------------------------------------------------------------------------
//  текстура ящика
// ---------------------------------------------------------------------------
function crateTexture(tone = 1) {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  const base = Math.round(120 * tone), base2 = Math.round(92 * tone);
  g.fillStyle = `rgb(${base},${Math.round(base * 0.78)},${Math.round(base * 0.52)})`;
  g.fillRect(0, 0, s, s);
  // доски
  for (let i = 0; i < 5; i++) {
    const y = (i / 5) * s;
    g.fillStyle = `rgba(${base2},${Math.round(base2 * 0.72)},${Math.round(base2 * 0.45)},0.55)`;
    g.fillRect(0, y + 2, s, s / 5 - 4);
    g.fillStyle = 'rgba(30,20,12,0.28)';
    g.fillRect(0, y, s, 2);
  }
  // рамка и крест
  g.strokeStyle = `rgba(${Math.round(base * 0.55)},${Math.round(base * 0.42)},${Math.round(base * 0.28)},0.95)`;
  g.lineWidth = 12;
  g.strokeRect(6, 6, s - 12, s - 12);
  g.beginPath(); g.moveTo(6, 6); g.lineTo(s - 6, s - 6); g.stroke();
  // грязь
  for (let i = 0; i < 90; i++) {
    g.fillStyle = `rgba(40,28,16,${0.03 + Math.random() * 0.08})`;
    g.beginPath();
    g.arc(Math.random() * s, Math.random() * s, 2 + Math.random() * 16, 0, 6.283);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
