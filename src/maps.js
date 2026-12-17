// Карты: сетка открытых прямоугольников -> стены, пол, навигация.
// Мир 96x96 м, клетка 2 м. Стена — всё, что не входит ни в один открытый прямоугольник.

import * as THREE from 'three';
import { concreteMaterial, metalMaterial, paintedMaterial, stainTexture, glowSprite, plasterMaterial, brickMaterial, hieroglyphTexture, carpetTexture } from './textures.js';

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
    // yaw 0 смотрит в -Z (в центр карты с юга), yaw π — в +Z (с севера)
    t: { x: 14, z: 38, yaw: 0 },
    ct: { x: -14, z: -38, yaw: Math.PI },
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
    // --- детализация: песчаный город ---
    // T spawn
    { t: 'awning', x: 14, z: 29.6, w: 7, d: 2.6, rot: 0 },
    { t: 'palm', x: -5, z: 44, s: 1.0 },
    { t: 'palm', x: 25.5, z: 31, s: 0.9 },
    { t: 'crateStack', x: 26, z: 37, s: 1.4 },
    { t: 'lamp', x: 0, z: 29.3, rot: 0 },
    { t: 'lamp', x: 18.5, z: 20, rot: 0 },
    { t: 'sign', x: 18, z: 29, rot: 0, dir: 'right' },
    { t: 'sack', x: -6.4, z: 32 },
    { t: 'palette', x: 10, z: 44.5, s: 1.2 },
    { t: 'banner', x: -7.6, z: 38, rot: Math.PI / 2, w: 1.6, h: 2.2 },
    { t: 'crateStack', x: 4, z: 43, s: 1.3 },
    // long A (коридор 12 м)
    { t: 'awning', x: 34.4, z: 10, w: 5, d: 2.2, rot: Math.PI },
    { t: 'banner', x: 25, z: 4, rot: -Math.PI / 2, w: 1.5, h: 2.1 },
    { t: 'lamp', x: 34.5, z: 16, rot: Math.PI },
    { t: 'pipe', x: 25.2, z: 18, len: 4.2, rot: Math.PI / 2 },
    { t: 'rubble', x: 25.4, z: -9.5, s: 1.1 },
    { t: 'sack', x: 35, z: -2 },
    { t: 'palette', x: 25, z: 9, s: 1.0 },
    { t: 'doorFrame', x: 29, z: 22, w: 3.4, rot: 0 },
    // A site
    { t: 'palm', x: 9.6, z: -38.6, s: 1.1 },
    { t: 'stairs', x: 21, z: -35.9, w: 2.4, d: 1.2, h: 0.55 },
    { t: 'banner', x: 23.4, z: -30, rot: -Math.PI / 2, w: 1.6, h: 2.3 },
    { t: 'lamp', x: 23.5, z: -25, rot: Math.PI / 2 },
    { t: 'crateStack', x: 13.5, z: -37, s: 1.3 },
    { t: 'sack', x: 9.4, z: -31 },
    { t: 'sign', x: 16.5, z: -21.5, rot: 0, dir: 'left' },
    { t: 'carpet', x: 19, z: -28, w: 2.4, d: 3.2, rot: 0 },
    { t: 'rubble', x: 23, z: -39, s: 1.0 },
    // mid
    { t: 'awning', x: -5.2, z: 8, w: 4, d: 1.8, rot: Math.PI / 2 },
    { t: 'sign', x: 5, z: 18, rot: Math.PI / 2, dir: 'up' },
    { t: 'pipe', x: -5.3, z: 2, len: 4.2, rot: Math.PI / 2 },
    { t: 'lamp', x: 5.4, z: 10, rot: -Math.PI / 2 },
    { t: 'rubble', x: 4.8, z: -20, s: 0.9 },
    { t: 'banner', x: -5.5, z: -8, rot: Math.PI / 2, w: 1.4, h: 2.0 },
    { t: 'palette', x: -4.8, z: 18, s: 0.9 },
    // B site
    { t: 'palm', x: -39, z: -33, s: 1.0 },
    { t: 'palm', x: -15.4, z: -13.4, s: 0.9 },
    { t: 'crateStack', x: -36, z: -28, s: 1.5 },
    { t: 'sack', x: -16, z: -32.4 },
    { t: 'awning', x: -28, z: -33.4, w: 6, d: 2.4, rot: 0 },
    { t: 'lamp', x: -20, z: -33.4, rot: 0 },
    { t: 'stairs', x: -30, z: -29.9, w: 2.4, d: 1.2, h: 0.55 },
    { t: 'balcony', x: -39.6, z: -23, rot: Math.PI / 2, w: 3.4 },
    { t: 'carpet', x: -39.94, z: -24, rot: Math.PI / 2, w: 1.8, h: 2.6, wall: true },
    { t: 'banner', x: -24, z: -33.94, rot: 0, w: 1.6, h: 2.2 },
    { t: 'sign', x: -29, z: -13.5, rot: 0, dir: 'down' },
    // B tunnels
    { t: 'awning', x: -40.4, z: 10, w: 5, d: 2.2, rot: Math.PI },
    { t: 'lamp', x: -40.4, z: 16, rot: Math.PI },
    { t: 'crateStack', x: -40.4, z: -4, s: 1.3 },
    { t: 'pipe', x: -26.2, z: 20, len: 4.2, rot: Math.PI / 2 },
    { t: 'rubble', x: -27.2, z: -6, s: 1.0 },
    { t: 'palm', x: -40.4, z: 22.4, s: 0.9 },
    { t: 'banner', x: -26.5, z: 6, rot: -Math.PI / 2, w: 1.5, h: 2.1 },
    // CT spawn
    { t: 'palm', x: -24, z: -44.4, s: 1.0 },
    { t: 'crateStack', x: -10, z: -44.4, s: 1.4 },
    { t: 'lamp', x: -8, z: -45.4, rot: 0 },
    { t: 'sack', x: -25, z: -32 },
    { t: 'banner', x: 2.6, z: -38, rot: -Math.PI / 2, w: 1.5, h: 2.1 },
    { t: 'carpet', x: -15, z: -38, w: 2.6, d: 3.6, rot: 0 },
    { t: 'sign', x: -22, z: -30.6, rot: Math.PI, dir: 'left' },
    // коннектор CT -> B
    { t: 'lamp', x: -31.6, z: -36, rot: Math.PI / 2 },
    { t: 'pipe', x: -18.6, z: -30, len: 4.2, rot: Math.PI / 2 },
    { t: 'rubble', x: -19, z: -37, s: 1.0 },
    { t: 'banner', x: -25, z: -39.4, rot: 0, w: 1.5, h: 2.1 },
    { t: 'crateStack', x: -19, z: -22, s: 1.3 },
    { t: 'doorFrame', x: -29, z: -24, w: 3.4, rot: Math.PI / 2 },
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
    t: { x: 0, z: 38, yaw: 0 },
    ct: { x: 0, z: -40, yaw: Math.PI },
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
    // --- детализация: египетский храм ---
    // T spawn
    { t: 'obelisk', x: -14.6, z: 40, s: 1.0 },
    { t: 'obelisk', x: 16.6, z: 40, s: 1.0 },
    { t: 'palm', x: -8, z: 43, s: 1.1 },
    { t: 'palm', x: 12, z: 43, s: 1.0 },
    { t: 'frieze', x: 1, z: 26.06, w: 9, rot: 0 },
    { t: 'banner', x: -15.4, z: 30, rot: Math.PI / 2, w: 1.6, h: 2.4 },
    { t: 'crateStack', x: 14, z: 28, s: 1.4 },
    { t: 'frieze', x: -29.94, z: 27, w: 8, rot: Math.PI / 2 },
    { t: 'palm', x: -28, z: 32.6, s: 0.9 },
    { t: 'rubble', x: -7, z: 36, s: 1.0 },
    // канал / мост
    { t: 'bridge', x: 0, z: -2, w: 8.5, d: 3.0 },
    { t: 'reeds', x: 5.2, z: 14, s: 1.0 },
    { t: 'reeds', x: -5.2, z: 22, s: 0.9 },
    { t: 'reeds', x: 5.2, z: 26, s: 0.9 },
    { t: 'reeds', x: -5.2, z: 4, s: 0.8 },
    { t: 'lamp', x: -5.7, z: -12, rot: Math.PI / 2 },
    { t: 'frieze', x: 5.94, z: 20, w: 8, rot: -Math.PI / 2 },
    { t: 'palm', x: -5.4, z: 30.5, s: 0.9 },
    { t: 'rubble', x: 4.9, z: 8, s: 0.9 },
    { t: 'colossus', x: -4.9, z: -14.5, s: 0.85 },
    { t: 'colossus', x: 4.9, z: -14.5, s: 0.85 },
    // храм A
    { t: 'stairs', x: 27, z: -33.2, w: 2.6, d: 1.2, h: 0.55 },
    { t: 'obelisk', x: 34.4, z: -40, s: 1.1 },
    { t: 'obelisk', x: 12, z: -40, s: 1.1 },
    { t: 'column', x: 34, z: -32 },
    { t: 'column', x: 12, z: -21 },
    { t: 'frieze', x: 23, z: -41.94, w: 14, rot: 0 },
    { t: 'frieze', x: 35.94, z: -30, w: 12, rot: -Math.PI / 2 },
    { t: 'frieze', x: 10.06, z: -30, w: 10, rot: Math.PI / 2 },
    { t: 'banner', x: 26, z: -18.6, rot: 0, w: 1.7, h: 2.5 },
    { t: 'palm', x: 34.4, z: -20.5, s: 1.0 },
    { t: 'reeds', x: 34, z: -27, s: 0.9 },
    { t: 'crateStack', x: 24, z: -39, s: 1.4 },
    { t: 'lamp', x: 27, z: -39.4, rot: 0 },
    { t: 'colossus', x: 18, z: -27.5, s: 0.8 },
    { t: 'rubble', x: 15.4, z: -36, s: 1.0 },
    // храм B
    { t: 'stairs', x: -26, z: -27.3, w: 2.6, d: 1.2, h: 0.55 },
    { t: 'obelisk', x: -38.4, z: -34, s: 1.1 },
    { t: 'obelisk', x: -12, z: -34, s: 1.1 },
    { t: 'column', x: -38, z: -18 },
    { t: 'column', x: -12, z: -29 },
    { t: 'frieze', x: -25, z: -35.94, w: 14, rot: 0 },
    { t: 'frieze', x: -39.94, z: -25, w: 10, rot: Math.PI / 2 },
    { t: 'frieze', x: -10.06, z: -26, w: 10, rot: -Math.PI / 2 },
    { t: 'banner', x: -29.9, z: -9, rot: Math.PI / 2, w: 1.7, h: 2.5 },
    { t: 'palm', x: -38.6, z: -15.4, s: 1.0 },
    { t: 'colossus', x: -33, z: -14, s: 0.85 },
    { t: 'crateStack', x: -34, z: -33, s: 1.4 },
    { t: 'lamp', x: -31, z: -35.4, rot: 0 },
    { t: 'rubble', x: -14.6, z: -20, s: 1.0 },
    { t: 'reeds', x: -37, z: -31, s: 0.9 },
    // B нижняя часть / запад
    { t: 'frieze', x: -33.94, z: 8, w: 10, rot: Math.PI / 2 },
    { t: 'palm', x: -14.6, z: 10, s: 1.0 },
    { t: 'palm', x: -24, z: 17.4, s: 0.9 },
    { t: 'reeds', x: -15, z: 2, s: 0.9 },
    { t: 'banner', x: -33.4, z: 14, rot: Math.PI / 2, w: 1.6, h: 2.4 },
    { t: 'rubble', x: -29, z: 12, s: 1.0 },
    // CT spawn / коннектор
    { t: 'obelisk', x: -8, z: -44, s: 1.0 },
    { t: 'obelisk', x: 10, z: -44, s: 1.0 },
    { t: 'frieze', x: 1, z: -45.94, w: 12, rot: 0 },
    { t: 'palm', x: -9.4, z: -36, s: 1.0 },
    { t: 'lamp', x: 11, z: -42, rot: Math.PI / 2 },
    { t: 'crateStack', x: 9.4, z: -33.5, s: 1.4 },
    { t: 'reeds', x: -9, z: -40, s: 0.9 },
    { t: 'banner', x: 11.4, z: -40, rot: -Math.PI / 2, w: 1.6, h: 2.4 },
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
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1,0)), f.x),
                   mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y);
      }
      float fbm(vec2 p){
        float a = 0.5, s = 0.0;
        for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + vec2(17.0, 9.0); a *= 0.5; }
        return s;
      }
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -0.3, 1.0);
        vec3 c = mix(uHorizon, uMid, smoothstep(-0.03, 0.36, h));
        c = mix(c, uTop, smoothstep(0.30, 0.95, h));
        float md = max(dot(d, uSun), 0.0);
        c += uSunColor * pow(md, 900.0) * 3.2;
        c += uSunColor * pow(md, 24.0) * 0.26;
        c += uSunColor * pow(md, 3.0) * 0.06;
        // объёмные облака: проекция луча на «небесный свод»
        if (d.y > 0.02) {
          vec2 uv = d.xz / (d.y + 0.22);
          float cl = fbm(uv * 0.55 + vec2(3.1, 1.7));
          cl += fbm(uv * 1.4 + vec2(1.3, 5.2)) * 0.35;
          float cover = smoothstep(0.58, 0.92, cl) * smoothstep(0.02, 0.22, d.y);
          // подсветка облаков со стороны солнца
          float lit = 0.55 + 0.45 * pow(md, 2.0) + 0.25 * (1.0 - smoothstep(0.58, 0.82, cl));
          vec3 cloudCol = mix(vec3(0.62, 0.68, 0.78), uSunColor, 0.65) * lit;
          c = mix(c, cloudCol, cover * 0.82);
        }
        // горизонтная дымка
        c = mix(c, uHorizon, (1.0 - smoothstep(0.0, 0.10, abs(d.y))) * 0.35);
        gl_FragColor = vec4(c, 1.0);
      }`,
    toneMapped: false,
  });
  const sky = new THREE.Mesh(skyGeo, skyMat);
  sky.frustumCulled = false;
  root.add(sky);

  // Env-карта для отражений: градиент неба + земля + солнце + «город»
  // (силуэты стен дают живые блики на металле и коже, как в CS2).
  const envScene = new THREE.Scene();
  const envGrad = new THREE.Mesh(
    new THREE.SphereGeometry(50, 24, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {
        uTop: { value: new THREE.Color(def.sky.top) },
        uMid: { value: new THREE.Color(def.sky.mid) },
        uHorizon: { value: new THREE.Color(def.sky.horizon) },
        uGround: { value: new THREE.Color(def.ground[0] * 0.55, def.ground[1] * 0.5, def.ground[2] * 0.42) },
        uSun: { value: new THREE.Vector3(...def.sky.sunDir).normalize() },
        uSunColor: { value: new THREE.Color(def.sky.sun) },
      },
      vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        uniform vec3 uTop, uMid, uHorizon, uGround, uSun, uSunColor; varying vec3 vD;
        void main(){
          vec3 d = normalize(vD);
          float h = d.y;
          vec3 c = mix(uHorizon, uMid, smoothstep(0.0, 0.35, h));
          c = mix(c, uTop, smoothstep(0.3, 0.95, h));
          c = mix(c, uGround, smoothstep(0.0, -0.25, h));
          float md = max(dot(d, uSun), 0.0);
          c += uSunColor * pow(md, 60.0) * 1.6;
          c += uSunColor * pow(md, 6.0) * 0.18;
          gl_FragColor = vec4(c, 1.0);
        }`,
    }),
  );
  envScene.add(envGrad);
  // тёмные «здания» по горизонту — для контрастных отражений
  const envBuildMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(def.wall[0] * 0.4, def.wall[1] * 0.38, def.wall[2] * 0.34) });
  const envBuildGeos = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.3;
    const w = 3 + (i % 3) * 2, hh = 4 + (i % 4) * 3;
    const bg = new THREE.BoxGeometry(w, hh, 2);
    bg.translate(Math.cos(a) * 22, hh / 2 - 2, Math.sin(a) * 22);
    bg.rotateY(-a);
    envBuildGeos.push(bg);
  }
  const envBuilds = new THREE.Mesh(mergeGeos(envBuildGeos), envBuildMat);
  envScene.add(envBuilds);
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envRT = pmrem.fromScene(envScene, 0.02);
  scene.environment = envRT.texture;
  pmrem.dispose();
  // env-сцена одноразовая — сразу освобождаем её геометрию и материал
  envGrad.geometry.dispose();
  envGrad.material.dispose();
  for (const g of envBuildGeos) g.dispose();
  envBuilds.geometry.dispose();
  envBuildMat.dispose();

  // ----- материалы -----
  const groundMat = concreteMaterial({ seed: 91, repeat: [1, 1], base: def.ground, wet: false, normalStrength: 1.0, streakAmount: 0.05 });
  const wallMat = concreteMaterial({ seed: 33, repeat: [1, 1], base: def.wall, wet: false });
  const stoneMat = paintedMaterial({ seed: 12, base: [def.wall[0] * 0.85, def.wall[1] * 0.85, def.wall[2] * 0.82], size: 256 });
  const woodMat = paintedMaterial({ seed: 7, base: [0.26, 0.19, 0.13], size: 256 });
  const metalMat = metalMaterial({ seed: 21, repeat: [1, 1] });
  const crateMap = crateTexture();
  crateMap.anisotropy = 8;
  const crateMat = new THREE.MeshStandardMaterial({ map: crateMap, roughness: 0.82, metalness: 0.03, envMapIntensity: 0.4 });
  const crateMat2 = new THREE.MeshStandardMaterial({ map: crateTexture(0.72), roughness: 0.8, metalness: 0.05, color: 0xc8bca8 });
  // материалы детализации: штукатурка, кирпич, дерево, ткань, камень, ковёр, иероглифы, лампа
  const plasterMat = plasterMaterial({ seed: def.id === 'anubis' ? 14 : 4, base: def.wall, repeat: [1, 1] });
  const brickMat = brickMaterial({
    seed: 8,
    base: def.id === 'anubis' ? [0.68, 0.54, 0.34] : [0.62, 0.34, 0.22],
    mortar: def.id === 'anubis' ? [0.76, 0.68, 0.50] : [0.72, 0.64, 0.52],
  });
  const trimMat = paintedMaterial({ seed: 31, base: [def.wall[0] * 0.55, def.wall[1] * 0.54, def.wall[2] * 0.50], size: 256 });
  const groundMat2 = concreteMaterial({ seed: 97, repeat: [1, 1], base: [def.ground[0] * 0.82, def.ground[1] * 0.8, def.ground[2] * 0.78], wet: false, streakAmount: 0.02 });
  const clothRedMat = new THREE.MeshStandardMaterial({ color: 0x7d2a22, roughness: 0.92, metalness: 0.02, side: THREE.DoubleSide });
  const clothSandMat = new THREE.MeshStandardMaterial({ color: 0xb89a6c, roughness: 0.94, metalness: 0.02, side: THREE.DoubleSide });
  const clothBlueMat = new THREE.MeshStandardMaterial({ color: 0x2e4a63, roughness: 0.92, metalness: 0.02, side: THREE.DoubleSide });
  const carpetMat = new THREE.MeshStandardMaterial({ map: carpetTexture(def.id === 'anubis' ? 1 : 0), roughness: 0.95, metalness: 0.0, side: THREE.DoubleSide });
  const hieroMat = new THREE.MeshStandardMaterial({ map: hieroglyphTexture(def.id === 'anubis' ? [0.80, 0.68, 0.44] : [0.72, 0.62, 0.44]), roughness: 0.9, metalness: 0.02 });
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xffe6b0, emissive: 0xffb45a, emissiveIntensity: 1.8, roughness: 0.4, metalness: 0.0 });
  const palmMat = new THREE.MeshStandardMaterial({ color: 0x3f6a32, roughness: 0.9, metalness: 0.0 });
  const sackMat = new THREE.MeshStandardMaterial({ color: 0x9c8560, roughness: 0.97, metalness: 0.0 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4a23a, roughness: 0.35, metalness: 0.75, envMapIntensity: 0.9 });

  // материалы карты складываем в один список — loadMap по нему всё освободит
  const ownMaterials = [groundMat, wallMat, stoneMat, woodMat, metalMat, crateMat, crateMat2, skyMat,
    plasterMat, brickMat, trimMat, groundMat2, clothRedMat, clothSandMat, clothBlueMat, carpetMat, hieroMat, lampMat, palmMat, sackMat, goldMat];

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
    // Разбиваем пролёты на 3 группы материалов по зонам, чтобы стены не были одной серой массой.
    const groups = [[], [], []];
    const plinthGeos = [];
    const corniceGeos = [];
    wallSpans.forEach((w, idx) => {
      const gx = -MAP_HALF + (w.start + w.len / 2) * CELL;
      const gz = grid.cellCenter(w.j);
      const cellHash = Math.abs(Math.round(gx * 0.13 + gz * 0.29));
      let mi;
      if (def.id === 'anubis') mi = (idx % 5 === 0) ? 1 : ((idx % 7 === 3) ? 0 : 2);
      else mi = (idx % 4 === 0) ? 1 : ((idx % 6 === 2) ? 0 : 2);
      mi = (mi + cellHash) % 3;
      const geo = new THREE.BoxGeometry(w.len * CELL, WALL_H, CELL);
      geo.translate(gx, WALL_H / 2, gz);
      worldUV(geo, 5);
      groups[mi].push(geo);
      // плинтус (цоколь) и верхний карниз
      const pg = new THREE.BoxGeometry(w.len * CELL, 0.34, CELL + 0.12);
      pg.translate(gx, 0.17, gz);
      worldUV(pg, 3);
      plinthGeos.push(pg);
      const cg = new THREE.BoxGeometry(w.len * CELL, 0.42, CELL + 0.22);
      cg.translate(gx, WALL_H - 0.21, gz);
      worldUV(cg, 3);
      corniceGeos.push(cg);
    });
    const wallMats = [wallMat, plasterMat, brickMat];
    for (let mi = 0; mi < 3; mi++) {
      if (!groups[mi].length) continue;
      const merged = mergeGeos(groups[mi]);
      for (const g of groups[mi]) g.dispose();
      const walls = new THREE.Mesh(merged, wallMats[mi]);
      walls.castShadow = true;
      walls.receiveShadow = true;
      walls.frustumCulled = false;
      root.add(walls);
    }
    const mergeAndAdd = (geos, mat, shadow) => {
      if (!geos.length) return;
      const merged = mergeGeos(geos);
      for (const g of geos) g.dispose();
      const m = new THREE.Mesh(merged, mat);
      m.castShadow = shadow;
      m.receiveShadow = true;
      m.frustumCulled = false;
      root.add(m);
    };
    mergeAndAdd(plinthGeos, trimMat, false);
    mergeAndAdd(corniceGeos, trimMat, true);
  }

  // ----- мелкие пропсы -----
  const props = [];
  const colliders = []; // для пуль/движения: {x,z,r} либо {x,z,hw,hd,h}
  // материалы вывесок-указателей (кэш по тексту/направлению)
  const signTexCache = new Map();
  function signMaterial(text, dir) {
    const key = text + '|' + dir;
    if (signTexCache.has(key)) return signTexCache.get(key);
    const c = document.createElement('canvas');
    c.width = 256; c.height = 128;
    const x2 = c.getContext('2d');
    x2.fillStyle = '#2a2018'; x2.fillRect(0, 0, 256, 128);
    x2.strokeStyle = '#c89a3c'; x2.lineWidth = 8; x2.strokeRect(6, 6, 244, 116);
    x2.fillStyle = '#f0d9a0';
    x2.font = 'bold 74px Arial';
    x2.textAlign = 'center'; x2.textBaseline = 'middle';
    const arrow = dir === 'left' ? '◄ ' : dir === 'up' ? '▲ ' : dir === 'down' ? '▼ ' : '► ';
    x2.fillText(arrow + text, 128, 68);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.8, metalness: 0.1 });
    signTexCache.set(key, mat);
    ownMaterials.push(mat);
    return mat;
  }
  // склеивает набор боксов (в локальных координатах группы) в один меш
  function mergedBoxMesh(list, mat) {
    const geos = list.map(([w, h, d, x, y, z]) => {
      const bg = new THREE.BoxGeometry(w, h, d);
      bg.translate(x, y, z);
      return bg;
    });
    const merged = mergeGeos(geos);
    for (const gg of geos) gg.dispose();
    const m = new THREE.Mesh(merged, mat);
    m.castShadow = true; m.receiveShadow = true;
    return m;
  }
  for (const p of def.props || []) {
    // Настенные пропсы (баннеры, фризы, фонари, ковры на стене) прибиваем к
    // реальной поверхности стены: ищем ближайшую закрытую клетку позади
    // пропса по нормали и подвигаем его вплотную, иначе они висят в воздухе.
    if (p.t === 'banner' || p.t === 'frieze' || p.t === 'lamp' || (p.t === 'carpet' && p.wall)) {
      const r = p.rot || 0;
      const nx = Math.sin(r), nz = Math.cos(r); // нормаль «лицом в комнату»
      const step = 0.05;
      let hit = -1;
      for (let t = 0; t <= 2.4; t += step) {
        if (!grid.openAt(p.x - nx * t, p.z - nz * t)) { hit = t; break; }
      }
      if (hit > 0) {
        const shift = hit - step + 0.04;
        p.x += nx * shift;
        p.z += nz * shift;
      }
    }
    const g = new THREE.Group();
    g.position.set(p.x, p.y || 0, p.z);
    const rot = Math.random() * Math.PI;
    const GROT = p.rot || 0;
    const setRot = () => { if (p.rot) g.rotation.y = p.rot; };
    // поворот локальной точки (x,z) вокруг центра группы на p.rot
    const loc = (lx, lz) => [p.x + lx * Math.cos(GROT) + lz * Math.sin(GROT), p.z - lx * Math.sin(GROT) + lz * Math.cos(GROT)];
    if (p.t === 'crate') {
      const s = p.s || 1.5;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), crateMat);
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
    } else if (p.t === 'crateStack') {
      // стопка из 2-3 ящиков разного размера
      const s = p.s || 1.4;
      setRot();
      const lg = new THREE.Group();
      const a = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), crateMat);
      a.position.set(0, s / 2, 0); a.castShadow = a.receiveShadow = true; lg.add(a);
      const s2 = s * 0.72;
      const b = new THREE.Mesh(new THREE.BoxGeometry(s2, s2, s2), crateMat2);
      b.position.set(s * 0.16, s + s2 / 2, -s * 0.12); b.rotation.y = 0.28; b.castShadow = b.receiveShadow = true; lg.add(b);
      if ((p.s || 0) > 1.35) {
        const s3 = s * 0.56;
        const c3 = new THREE.Mesh(new THREE.BoxGeometry(s3, s3, s3), crateMat);
        c3.position.set(-s * 0.62, s3 / 2, s * 0.46); c3.rotation.y = -0.2; c3.castShadow = true; c3.receiveShadow = true; lg.add(c3);
      }
      g.add(lg);
      const [cx, cz] = loc(0.08 * s, -0.06 * s);
      colliders.push({ x: cx, z: cz, hw: s * 0.62, hd: s * 0.62, h: s + s2, step: s + s2 });
    } else if (p.t === 'sack') {
      // мешок/тюк из песка
      const lg = new THREE.Group();
      for (let k = 0; k < 2; k++) {
        const geo = new THREE.SphereGeometry(0.42, 8, 6);
        geo.scale(1.15, 0.62, 0.82);
        const m = new THREE.Mesh(geo, sackMat);
        m.position.set(k ? 0.12 : -0.1, 0.26 + k * 0.02, k ? 0.34 : 0);
        m.rotation.y = k ? 0.15 : -0.1;
        m.castShadow = true; m.receiveShadow = true; lg.add(m);
      }
      g.add(lg);
    } else if (p.t === 'palette') {
      // деревянный поддон
      const s = p.s || 1.1;
      setRot();
      g.add(mergedBoxMesh([
        [s, 0.1, s * 0.9, 0, 0.16, 0],
        [s, 0.1, 0.16, 0, 0.06, -s * 0.36],
        [s, 0.1, 0.16, 0, 0.06, 0],
        [s, 0.1, 0.16, 0, 0.06, s * 0.36],
        [0.14, 0.1, s * 0.9, -s * 0.4, 0.11, 0],
        [0.14, 0.1, s * 0.9, s * 0.4, 0.11, 0],
      ], woodMat));
    } else if (p.t === 'stairs') {
      // ступени (низкие, с коллизией-ступенькой)
      const w = p.w || 2.4, d = p.d || 1.2, h = p.h || 0.55;
      setRot();
      const n = 3;
      const parts = [];
      for (let k = 0; k < n; k++) {
        const sh = h * ((k + 1) / n);
        const sz = d * ((k + 1) / n);
        parts.push([w, sh, sz, 0, sh / 2, -d / 2 + sz / 2]);
      }
      g.add(mergedBoxMesh(parts, stoneMat));
      const [sx, sz] = loc(0, -d / 2 + d / 2);
      colliders.push({ x: sx, z: sz, hw: w / 2, hd: d / 2, h });
    } else if (p.t === 'ramp') {
      // рампа-пандус: треугольная призма
      const w = p.w || 2.4, d = p.d || 2.4, h = p.h || 0.55;
      setRot();
      const shape = new THREE.Shape();
      shape.moveTo(-d / 2, 0); shape.lineTo(d / 2, 0); shape.lineTo(d / 2, h); shape.closePath();
      const geo = new THREE.ExtrudeGeometry(shape, { depth: w, bevelEnabled: false });
      geo.rotateY(Math.PI / 2);
      geo.translate(-w / 2, 0, 0);
      worldUV(geo, 3);
      const m = new THREE.Mesh(geo, stoneMat);
      m.castShadow = true; m.receiveShadow = true;
      g.add(m);
      colliders.push({ x: p.x, z: p.z, hw: w / 2, hd: d / 2, h });
    } else if (p.t === 'rubble') {
      // куча камней/обломков
      const s = p.s || 1.0;
      const lg = new THREE.Group();
      for (let k = 0; k < 4; k++) {
        const r = (0.18 + (k % 2) * 0.12) * s;
        const geo = new THREE.DodecahedronGeometry(r, 0);
        const m = new THREE.Mesh(geo, k % 2 ? stoneMat : wallMat);
        const a = k * 1.7;
        m.position.set(Math.cos(a) * 0.42 * s, r * 0.6, Math.sin(a) * 0.42 * s);
        m.rotation.set(k * 0.6, k * 1.1, k * 0.4);
        m.castShadow = true; m.receiveShadow = true; lg.add(m);
      }
      g.add(lg);
    } else if (p.t === 'pipe') {
      // горизонтальная труба вдоль стены + крепления
      const len = p.len || 4;
      const geo = new THREE.CylinderGeometry(0.11, 0.11, len, 8);
      geo.rotateZ(Math.PI / 2);
      const m = new THREE.Mesh(geo, metalMat);
      m.position.y = 3.1; m.castShadow = true; m.receiveShadow = true;
      g.add(m);
      for (const sx of [-len / 2 + 0.3, len / 2 - 0.3]) {
        const br = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.3, 0.26), trimMat);
        br.position.set(sx, 3.1, 0.1); g.add(br);
      }
    } else if (p.t === 'awning') {
      // навес/тент: наклонный полотнище на деревянных стойках
      const w = p.w || 5, d = p.d || 2.2;
      setRot();
      const lg = new THREE.Group();
      const tarp = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, d), p.mat === 'red' ? clothRedMat : clothSandMat);
      tarp.position.set(0, 3.25, 0);
      tarp.rotation.x = 0.16;
      tarp.castShadow = true; tarp.receiveShadow = true; lg.add(tarp);
      for (const sx of [-w / 2 + 0.18, w / 2 - 0.18]) {
        const postGeo = new THREE.CylinderGeometry(0.07, 0.08, 3.2, 8);
        const post = new THREE.Mesh(postGeo, woodMat);
        post.position.set(sx, 1.6, -d / 2 + 0.2); post.castShadow = true; lg.add(post);
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, d), woodMat);
        bar.position.set(sx, 3.2, 0); lg.add(bar);
      }
      g.add(lg);
    } else if (p.t === 'banner') {
      // ткань/баннер на стене
      const w = p.w || 1.5, h = p.h || 2.1;
      const mat = p.mat === 'blue' ? clothBlueMat : (p.mat === 'red' ? clothRedMat : clothSandMat);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      mesh.position.set(0, 2.55, 0.04);
      mesh.castShadow = true; mesh.receiveShadow = true;
      g.add(mesh);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, w + 0.3, 6), woodMat);
      rod.rotation.z = Math.PI / 2; rod.position.set(0, 2.55 + h / 2 + 0.06, 0.06); g.add(rod);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(w, 0.09, 0.06), goldMat);
      trim.position.set(0, 2.55 - h / 2 + 0.06, 0.05); g.add(trim);
    } else if (p.t === 'carpet') {
      // ковёр: на полу или на стене
      const w = p.w || 2.4, d = p.d || 3.2, h = p.h || 2.6;
      setRot();
      if (p.wall) {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.06), carpetMat);
        mesh.position.set(0, 1.55, 0.04);
        mesh.castShadow = true; mesh.receiveShadow = true;
        g.add(mesh);
      } else {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.035, d), carpetMat);
        mesh.position.set(0, 0.025, 0);
        mesh.receiveShadow = true;
        g.add(mesh);
      }
    } else if (p.t === 'lamp') {
      // фонарь на кронштейне (только emissive-геометрия, без PointLight)
      const lg = new THREE.Group();
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.5), metalMat);
      arm.position.set(0, 3.55, 0.25); lg.add(arm);
      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.24, 10, 1, true), metalMat);
      shade.position.set(0, 3.5, 0.5); lg.add(shade);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), lampMat);
      bulb.position.set(0, 3.38, 0.5); lg.add(bulb);
      lg.add((() => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.28, 0.06), metalMat); m.position.set(0, 3.55, 0.03); return m; })());
      g.add(lg);
    } else if (p.t === 'sign') {
      // вывеска-указатель на столбе
      let nearKey = 'A', nearD = Infinity;
      for (const st of (def.sites || [])) {
        const dd = Math.hypot(st.x - p.x, st.z - p.z);
        if (dd < nearD) { nearD = dd; nearKey = st.key || st.text || 'A'; }
      }
      const mat = signMaterial(nearKey, p.dir || 'right');
      const board = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.65), mat);
      board.position.set(0, 2.7, 0.03);
      board.castShadow = true;
      g.add(board);
      const back = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.69, 0.05), woodMat);
      back.position.set(0, 2.7, 0); g.add(back);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 3.0, 6), woodMat);
      pole.position.set(0, 1.5, 0); pole.castShadow = true; g.add(pole);
    } else if (p.t === 'palm') {
      // пальма: ствол + пучок листьев
      const s = p.s || 1.0;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.13 * s, 0.22 * s, 4.0 * s, 8), woodMat);
      trunk.position.y = 2.0 * s; trunk.rotation.z = 0.06;
      trunk.castShadow = true; trunk.receiveShadow = true;
      g.add(trunk);
      const leafGeo = new THREE.ConeGeometry(0.42 * s, 2.4 * s, 5);
      leafGeo.scale(1, 1, 0.18);
      for (let k = 0; k < 6; k++) {
        const leaf = new THREE.Mesh(leafGeo, palmMat);
        const a = (k / 6) * Math.PI * 2;
        leaf.position.set(Math.cos(a) * 0.95 * s, 4.05 * s, Math.sin(a) * 0.95 * s);
        leaf.rotation.order = 'YXZ';
        leaf.rotation.y = -a + Math.PI / 2;
        leaf.rotation.x = 1.18;
        leaf.castShadow = true;
        g.add(leaf);
      }
      const top = new THREE.Mesh(new THREE.SphereGeometry(0.26 * s, 8, 6), palmMat);
      top.position.y = 4.05 * s; g.add(top);
      colliders.push({ x: p.x, z: p.z, hw: 0.22, hd: 0.22, h: 4.0 * s });
    } else if (p.t === 'reeds') {
      // тростник у воды
      const s = p.s || 1.0;
      const lg = new THREE.Group();
      for (let k = 0; k < 5; k++) {
        const hgt = (1.0 + (k % 3) * 0.35) * s;
        const st = new THREE.Mesh(new THREE.ConeGeometry(0.05 * s, hgt, 4), palmMat);
        st.position.set(Math.cos(k * 2.1) * 0.22 * s, hgt / 2, Math.sin(k * 2.1) * 0.22 * s);
        st.rotation.z = (k % 2 ? 0.1 : -0.08);
        lg.add(st);
      }
      g.add(lg);
    } else if (p.t === 'bridge') {
      // каменный мост через канал: настил + бордюры + опоры
      const w = p.w || 8.5, d = p.d || 3.0;
      const lg = new THREE.Group();
      const deck = mergedBoxMesh([
        [w, 0.22, d, 0, 0.42, 0],
        [w, 0.22, 0.26, 0, 0.66, -d / 2 + 0.13],
        [w, 0.22, 0.26, 0, 0.66, d / 2 - 0.13],
        [0.34, 0.5, d, -w / 2 + 0.17, 0.25, 0],
        [0.34, 0.5, d, w / 2 - 0.17, 0.25, 0],
      ], stoneMat);
      lg.add(deck);
      g.add(lg);
      // настил моста приподнят над водой на 0.53, но коллизию не ставим — ходить по воде можно, мост декоративный
    } else if (p.t === 'obelisk') {
      // обелиск с золотой вершиной
      const s = p.s || 1.0;
      const base = mergedBoxMesh([
        [1.1 * s, 0.4 * s, 1.1 * s, 0, 0.2 * s, 0],
        [0.8 * s, 0.3 * s, 0.8 * s, 0, 0.55 * s, 0],
      ], stoneMat);
      g.add(base);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.26 * s, 0.42 * s, 3.4 * s, 4), stoneMat);
      shaft.rotation.y = Math.PI / 4;
      shaft.position.y = 0.7 * s + 1.7 * s;
      shaft.castShadow = true; shaft.receiveShadow = true;
      g.add(shaft);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.28 * s, 0.5 * s, 4), goldMat);
      tip.rotation.y = Math.PI / 4;
      tip.position.y = 0.7 * s + 3.4 * s + 0.25 * s;
      tip.castShadow = true;
      g.add(tip);
      colliders.push({ x: p.x, z: p.z, hw: 0.55 * s, hd: 0.55 * s, h: 4.3 * s });
    } else if (p.t === 'frieze') {
      // иероглифическая полоса на стене
      const w = p.w || 8;
      setRot();
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.9), hieroMat);
      mesh.position.set(0, 3.55, 0.055);
      mesh.receiveShadow = true;
      g.add(mesh);
    } else if (p.t === 'colossus') {
      // статуя-страж: постамент, тело, голова
      const s = p.s || 0.85;
      const lg = new THREE.Group();
      lg.add(mergedBoxMesh([
        [1.1 * s, 0.5 * s, 1.1 * s, 0, 0.25 * s, 0],
        [0.7 * s, 1.9 * s, 0.6 * s, 0, 1.45 * s, 0],
        [0.86 * s, 0.5 * s, 0.5 * s, 0, 1.75 * s, 0],
        [0.5 * s, 0.55 * s, 0.5 * s, 0, 2.68 * s, 0],
      ], stoneMat));
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.4 * s, 0.42 * s, 0.46 * s), goldMat);
      head.position.set(0, 2.66 * s, 0.02 * s);
      head.castShadow = true;
      lg.add(head);
      g.add(lg);
      colliders.push({ x: p.x, z: p.z, hw: 0.55 * s, hd: 0.55 * s, h: 3.0 * s });
    } else if (p.t === 'doorFrame') {
      // декоративная деревянная дверная рама с притолокой и створками по бокам
      const w = p.w || 3.2, h = 2.7;
      setRot();
      const lg = new THREE.Group();
      lg.add(mergedBoxMesh([
        [0.22, h, 0.28, -w / 2 + 0.11, h / 2, 0],
        [0.22, h, 0.28, w / 2 - 0.11, h / 2, 0],
        [w + 0.3, 0.26, 0.34, 0, h - 0.13, 0],
        [0.5, 1.9, 0.1, -w / 2 + 0.39, 0.98, 0],
        [0.5, 1.9, 0.1, w / 2 - 0.39, 0.98, 0],
      ], woodMat));
      g.add(lg);
    } else if (p.t === 'balcony') {
      // балкон: плита, перила, стойки (на стене)
      const w = p.w || 3.4;
      setRot();
      const lg = new THREE.Group();
      lg.add(mergedBoxMesh([
        [w, 0.16, 0.9, 0, 3.3, 0.45],
        [w, 0.2, 0.14, 0, 0, 0],
        [w, 0.1, 0.1, 0, 3.95, 0.88],
        [0.1, 0.8, 0.1, -w / 2 + 0.06, 3.6, 0.88],
        [0.1, 0.8, 0.1, w / 2 - 0.06, 3.6, 0.88],
      ], woodMat));
      g.add(lg);
    } else if (p.t === 'step') {
      // одиночная ступень-порог
      const w = p.w || 2, d = p.d || 0.8, h = p.h || 0.18;
      setRot();
      g.add(mergedBoxMesh([[w, h, d, 0, h / 2, 0]], stoneMat));
      colliders.push({ x: p.x, z: p.z, hw: w / 2, hd: d / 2, h });
    } else if (p.t === 'arch') {
      // декоративная арка: две опоры и перемычка (проход свободен, опоры не в проходе)
      const w = p.w || 3, h = p.h || 3.4;
      setRot();
      const lg = new THREE.Group();
      lg.add(mergedBoxMesh([
        [0.34, h, 0.5, -w / 2 + 0.17, h / 2, 0],
        [0.34, h, 0.5, w / 2 - 0.17, h / 2, 0],
        [w, 0.36, 0.55, 0, h - 0.18, 0],
      ], stoneMat));
      g.add(lg);
    }
    if (p.rot) setRot();
    root.add(g);
    props.push(g);
  }

  // ----- вода (anubis) -----
  for (const w of def.water || []) {
    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(w.w, w.d),
      new THREE.MeshPhysicalMaterial({
        color: 0x123a42, roughness: 0.16, metalness: 0.25,
        transparent: true, opacity: 0.72, clearcoat: 0.8, clearcoatRoughness: 0.12,
        envMapIntensity: 0.75,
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

  // ----- город сверху: над стенами — крыши, зубцы, башни, окна -----
  // Стены заканчиваются на WALL_H=4.6, а камера смотрит вверх — без этого
  // над картой была пустота. Строим силуэт «сверху» над закрытыми клетками.
  {
    const roofMat = new THREE.MeshStandardMaterial({ color: def.id === 'anubis' ? 0xb8a47c : 0xa8865a, roughness: 0.88, metalness: 0.02 });
    const roofMat2 = new THREE.MeshStandardMaterial({ color: def.id === 'anubis' ? 0x8a7650 : 0x8a6b48, roughness: 0.9, metalness: 0.02, side: THREE.DoubleSide });
    const winMat = new THREE.MeshStandardMaterial({ color: 0x1a1612, roughness: 0.4, metalness: 0.2 });
    const woodDMat = new THREE.MeshStandardMaterial({ color: 0x4a3524, roughness: 0.85, metalness: 0.02 });
    const beamMat = new THREE.MeshStandardMaterial({ color: 0x3a2c1e, roughness: 0.9, metalness: 0.02 });
    const roofGeos = [], winGeos = [], beamGeos = [];
    // разбросанные «дома» над стенами: берём клетки стен подальше от края карты
    let seed = 1337;
    const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    for (let j = 1; j < N - 1; j++) {
      for (let i = 1; i < N - 1; i++) {
        if (grid.isOpen(i, j)) continue;
        // только «толстые» куски стен — чтобы крыши не висели над проходами
        let thick = 0;
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) if (!grid.isOpen(i + di, j + dj)) thick++;
        if (thick < 8) continue;
        if (rnd() > 0.42) continue;
        const x = grid.cellCenter(i), z = grid.cellCenter(j);
        const hh = 1.2 + rnd() * 2.2;         // высота дома над стеной
        const w = 1.4 + rnd() * 0.6, d = 1.4 + rnd() * 0.6;
        const bg = new THREE.BoxGeometry(w, hh, d);
        bg.translate(x, WALL_H + hh / 2, z);
        roofGeos.push(bg);
        // «зубцы»/парапет поверх крыши
        const par = new THREE.BoxGeometry(w + 0.25, 0.28, d + 0.25);
        par.translate(x, WALL_H + hh + 0.14, z);
        roofGeos.push(par);
        // тёмные окна-проёмы на стороне, обращённой к карте (случайная)
        if (rnd() > 0.45) {
          const along = (rnd() > 0.5);
          const side = rnd() > 0.5 ? 1 : -1;
          const wg = new THREE.BoxGeometry(along ? 0.55 : 0.08, 0.85, along ? 0.08 : 0.55);
          if (along) wg.translate(x + (rnd() - 0.5) * w * 0.4, WALL_H + hh * 0.58, z + side * (d / 2 + 0.04));
          else wg.translate(x + side * (w / 2 + 0.04), WALL_H + hh * 0.58, z + (rnd() - 0.5) * d * 0.4);
          winGeos.push(wg);
        }
        // деревянная балка-консоль
        if (rnd() > 0.6) {
          const bm = new THREE.BoxGeometry(0.16, 0.16, d + 0.9);
          bm.translate(x, WALL_H + hh - 0.25, z + (rnd() > 0.5 ? 0.4 : -0.4));
          beamGeos.push(bm);
        }
      }
    }
    // высокие башни-минареты в углах карты для силуэта
    for (const [tx, tz, th] of [[-44, -44, 6], [44, -44, 5], [-44, 44, 5.5], [44, 44, 6.5]]) {
      const tw = new THREE.BoxGeometry(2.6, th, 2.6);
      tw.translate(tx, WALL_H + th / 2, tz);
      roofGeos.push(tw);
      const cap = new THREE.ConeGeometry(2.1, 2.0, 4);
      cap.rotateY(Math.PI / 4);
      cap.translate(tx, WALL_H + th + 1.0, tz);
      roofGeos.push(cap);
    }
    const addMerged = (geos, mat, shadow) => {
      if (!geos.length) return;
      for (const gg of geos) worldUV(gg, 3);
      const merged = mergeGeos(geos);
      for (const gg of geos) gg.dispose();
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = shadow;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      root.add(mesh);
    };
    addMerged(roofGeos, roofMat, true);
    addMerged(winGeos, winMat, false);
    addMerged(beamGeos, beamMat, false);
    ownMaterials.push(roofMat, roofMat2, winMat, woodDMat, beamMat);
  }

  // ----- свет -----
  const hemi = new THREE.HemisphereLight(0xbcd6ff, 0x9c7f52, 1.15);
  root.add(hemi);

  const sun = new THREE.DirectionalLight(def.sky.sun, 3.1);
  sun.position.set(def.sky.sunDir[0] * 60, def.sky.sunDir[1] * 60, def.sky.sunDir[2] * 60);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -52;
  sun.shadow.camera.right = 52;
  sun.shadow.camera.top = 52;
  sun.shadow.camera.bottom = -52;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 180;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.035;
  root.add(sun);
  root.add(sun.target);

  // тёплый заполняющий свет с противоположной стороны — тени не чёрные,
  // а с холодным/тёплым оттенком, как в CS2
  const fill = new THREE.DirectionalLight(0x9fc0ff, 0.55);
  fill.position.set(-def.sky.sunDir[0] * 40, 22, -def.sky.sunDir[2] * 40);
  root.add(fill);
  // отражённый от песка тёплый свет снизу
  const bounce = new THREE.DirectionalLight(new THREE.Color(def.ground[0], def.ground[1], def.ground[2]), 0.35);
  bounce.position.set(0, -30, 0);
  root.add(bounce);

  // ----- мелкие камни/щебень по земле (InstancedMesh — один draw call) -----
  {
    const rockGeo = new THREE.DodecahedronGeometry(1, 0);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x8a7c64, roughness: 0.95, metalness: 0.0 });
    const count = 420;
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, count);
    rocks.receiveShadow = true;
    const mat4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    const pos = new THREE.Vector3(), scl = new THREE.Vector3();
    let placed = 0;
    for (let k = 0; k < 3000 && placed < count; k++) {
      const x = (Math.random() - 0.5) * 92, z = (Math.random() - 0.5) * 92;
      if (!grid.openAt(x, z)) continue;
      // камни кучкуются у стен
      const nearWall = !grid.openAt(x + 0.8, z) || !grid.openAt(x - 0.8, z) || !grid.openAt(x, z + 0.8) || !grid.openAt(x, z - 0.8);
      if (!nearWall && Math.random() < 0.72) continue;
      const s = 0.035 + Math.random() * 0.11;
      pos.set(x, s * 0.35, z);
      e.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      q.setFromEuler(e);
      scl.set(s * (0.7 + Math.random() * 0.9), s * (0.45 + Math.random() * 0.5), s * (0.7 + Math.random() * 0.9));
      mat4.compose(pos, q, scl);
      rocks.setMatrixAt(placed++, mat4);
    }
    rocks.count = placed;
    rocks.instanceMatrix.needsUpdate = true;
    root.add(rocks);
    ownMaterials.push(rockMat);
  }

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
