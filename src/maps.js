// Карты: сетка открытых прямоугольников -> стены, пол, навигация.
// Мир 96x96 м, клетка 2 м. Стена — всё, что не входит ни в один открытый прямоугольник.

import * as THREE from 'three';
import { concreteMaterial, metalMaterial, paintedMaterial, stainTexture, glowSprite, plasterMaterial, brickMaterial, hieroglyphTexture, carpetTexture, waterNormalTexture, puddleAlphaTexture, cratePBRTextures } from './textures.js';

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
  // Лабиринт: закрытые спавны, каждый выход с поворотом, три ломаные линии
  // (длинная A на востоке, мид в центре, туннели B на западе). Прямых
  // прострелов длиннее ~22 м нет, дальние точки открываются после поворота.
  rects: [
    // CT spawn (Г-образная комната)
    [-8, -44, 7.98, -40.02],
    [-8, -40, 3.98, -32.02],
    [-8, -48, 3.98, -44.02],
    // CT -> A: дверь на восток, коридор, поворот на юг
    [4, -44, 11.98, -40.02],
    [8, -40, 11.98, -32.02],
    // A site
    [8, -32, 35.98, -20.02],
    // CT -> B: дверь на запад, коридор, поворот на юг
    [-16, -44, -8.02, -40.02],
    [-16, -40, -12.02, -32.02],
    // B site
    [-40, -32, -12.02, -20.02],
    // CT -> мид: из спавна на юг, на восток, вниз
    [-8, -32, -4.02, -28.02],
    [-8, -28, 3.98, -24.02],
    [0, -24, 3.98, -16.02],
    // мид-верх
    [-12, -20, 3.98, -12.02],
    // шорт (мид-верх -> A): восток, вверх, в торец A
    [4, -16, 11.98, -12.02],
    [8, -20, 11.98, -16.02],
    // мид (ломаная)
    [-8, -12, 7.98, -8.02],
    [4, -8, 7.98, 3.98],
    [-12, 4, 7.98, 7.98],
    [-12, 8, -8.02, 23.98],
    [-12, 24, 3.98, 27.98],
    [-4, 28, 3.98, 31.98],
    // T spawn
    [-8, 32, 7.98, 43.98],
    // длинная A (восток): тамбур, вверх, восток, вверх, запад, к A
    [8, 32, 19.98, 35.98],
    [16, 16, 19.98, 31.98],
    [16, 12, 35.98, 15.98],
    [32, -4, 35.98, 11.98],
    [16, -4, 35.98, -0.02],
    [16, -20, 19.98, -4.02],
    // туннели B (запад): тамбур, вверх, запад, вверх, восток, к B
    [-20, 32, -8.02, 35.98],
    [-20, 16, -16.02, 31.98],
    [-36, 12, -16.02, 15.98],
    [-36, -12, -32.02, 11.98],
    [-36, -12, -20.02, -8.02],
    [-28, -20, -20.02, -12.02],
  ],
  sites: [
    { key: 'A', name: 'A', x: 22, z: -26, r: 7.8 },
    { key: 'B', name: 'B', x: -26, z: -26, r: 7.8 },
  ],
  spawns: {
    // yaw 0 смотрит в -Z (в центр карты с юга), yaw π — в +Z (с севера)
    t: { x: -2, z: 38, yaw: 0 },
    ct: { x: -2, z: -38, yaw: Math.PI },
  },
  props: [
    // --- T spawn ---
    { t: 'crateStack', x: 5.6, z: 41.6, s: 1.3 },
    { t: 'crate', x: -6.0, z: 42.0, s: 1.5 },
    { t: 'palm', x: -6.8, z: 42.6, s: 0.9 },
    { t: 'crate', x: 6.7, z: 36.6, s: 1.2 },
    { t: 'awning', x: -2, z: 42.6, w: 6, d: 2.4, rot: Math.PI },
    { t: 'lamp', x: -2, z: 43.4, rot: Math.PI },
    { t: 'banner', x: 7.6, z: 39, rot: -Math.PI / 2, w: 1.5, h: 2.2 },
    { t: 'sign', x: 5.8, z: 39.5, dir: 'left' },
    { t: 'palette', x: 0.5, z: 42.8, s: 1.0 },
    { t: 'sack', x: -6.6, z: 36.8 },
    { t: 'doorFrame', x: 0, z: 32.4, w: 3.4, rot: 0 },
    // --- длинная A ---
    { t: 'crate', x: 18.6, z: 34.8, s: 1.3 },
    { t: 'lamp', x: 10.4, z: 35.4, rot: Math.PI },
    { t: 'sign', x: 12, z: 33.0, dir: 'up' },
    { t: 'crate', x: 19.0, z: 27, s: 1.3 },
    { t: 'banner', x: 16.4, z: 24, rot: Math.PI / 2, w: 1.4, h: 2.2 },
    { t: 'pipe', x: 19.4, z: 23, len: 3.6, rot: Math.PI / 2 },
    { t: 'crate', x: 18, z: 13.0, s: 1.4 },
    { t: 'crate', x: 30.5, z: 13.2, s: 1.3 },
    { t: 'awning', x: 25, z: 13.8, w: 5, d: 2.2, rot: Math.PI },
    { t: 'wall', x: 23, z: 15.2, w: 3.0, d: 0.8, h: 1.6 },
    { t: 'crate', x: 34.8, z: 7, s: 1.4 },
    { t: 'lamp', x: 32.4, z: 4, rot: Math.PI / 2 },
    { t: 'banner', x: 35.7, z: 0, rot: -Math.PI / 2, w: 1.5, h: 2.1 },
    { t: 'crate', x: 22, z: -3.0, s: 1.3 },
    { t: 'crate', x: 30, z: -3.0, s: 1.3 },
    { t: 'wall', x: 26, z: -3.4, w: 3.0, d: 0.8, h: 1.7 },
    { t: 'crate', x: 19.2, z: -10, s: 1.2 },
    { t: 'lamp', x: 16.4, z: -12, rot: Math.PI / 2 },
    { t: 'banner', x: 19.7, z: -7, rot: -Math.PI / 2, w: 1.4, h: 2.1 },
    { t: 'rubble', x: 17, z: -17, s: 0.9 },
    { t: 'gate', x: 18, z: -20, w: 3.95, side: -1, lmax: 90, rmax: 90 },
    // --- A site ---
    { t: 'platform', x: 28, z: -26, w: 5, d: 3, h: 0.55 },
    { t: 'stairs', x: 28, z: -23.8, w: 2.4, d: 1.2, h: 0.55 },
    { t: 'wall', x: 22, z: -27.8, w: 4.5, d: 0.8, h: 1.7 },
    { t: 'wall', x: 13, z: -29, w: 0.8, d: 4.0, h: 1.7 },
    { t: 'crate', x: 11, z: -24, s: 1.6 },
    { t: 'crate', x: 12.2, z: -22.6, s: 1.4 },
    { t: 'crateStack', x: 31, z: -29.5, s: 1.4 },
    { t: 'crate', x: 33.5, z: -22.5, s: 1.5 },
    { t: 'barrel', x: 10, z: -30.5 },
    { t: 'barrel', x: 25, z: -21.2 },
    { t: 'barrel', x: 18, z: -30.5 },
    { t: 'crate', x: 15, z: -22, s: 1.3 },
    { t: 'palm', x: 9.5, z: -31, s: 1.0 },
    { t: 'awning', x: 28, z: -30.4, w: 6, d: 2.4, rot: Math.PI },
    { t: 'lamp', x: 8.7, z: -31.4, rot: Math.PI / 2},
    { t: 'lamp', x: 35.3, z: -25, rot: -Math.PI / 2},
    { t: 'sign', x: 20, z: -30, dir: 'up' },
    { t: 'banner', x: 8.4, z: -26, rot: Math.PI / 2, w: 1.6, h: 2.3 },
    { t: 'carpet', x: 26, z: -26, w: 2.4, d: 3.2, rot: 0 },
    { t: 'crateStack', x: 35, z: -31, s: 1.3 },
    { t: 'rubble', x: 34.5, z: -21, s: 1.0 },
    { t: 'palette', x: 14, z: -30.2, s: 1.0 },
    { t: 'sack', x: 30, z: -20.8 },
    // --- CT spawn ---
    { t: 'crate', x: -6.2, z: -46.6, s: 1.5 },
    { t: 'crate', x: 2.2, z: -46.6, s: 1.4 },
    { t: 'crate', x: -7.0, z: -37, s: 1.2 },
    { t: 'palm', x: 2.2, z: -37, s: 1.0 },
    { t: 'carpet', x: 0, z: -42, w: 2.6, d: 3.6, rot: 0 },
    { t: 'lamp', x: -2, z: -47.3, rot: 0},
    { t: 'banner', x: -8.1, z: -40.7, rot: Math.PI, w: 1.5, h: 2.1 },
    { t: 'crateStack', x: -6.8, z: -34.8, s: 1.3 },
    { t: 'sign', x: 3, z: -38, dir: 'down' },
    { t: 'awning', x: -2, z: -46.2, w: 5, d: 2.2, rot: Math.PI },
    { t: 'gate', x: -6, z: -32, w: 3.95, side: -1, lmax: 90, rmax: 90 },
    // --- CT -> A ---
    { t: 'banner', x: 11.7, z: -42, rot: -Math.PI / 2, w: 1.4, h: 2.1 },
    { t: 'crate', x: 10.8, z: -36.2, s: 1.2 },
    { t: 'lamp', x: 8.3, z: -37, rot: Math.PI / 2 },
    // --- CT -> B ---
    { t: 'lamp', x: -12.4, z: -36, rot: -Math.PI / 2 },
    { t: 'crate', x: -15.2, z: -34, s: 1.0 },
    { t: 'banner', x: -15.9, z: -37, rot: Math.PI / 2, w: 1.4, h: 2.0 },
    { t: 'crate', x: -15.4, z: -42.8, s: 1.2 },
    { t: 'gate', x: -14, z: -32, w: 3.95, side: -1, lmax: 50, rmax: 90 },
    // --- CT -> мид ---
    { t: 'crate', x: -6.8, z: -29.6, s: 1.2 },
    { t: 'banner', x: -7.7, z: -30, rot: Math.PI / 2, w: 1.3, h: 2.0 },
    { t: 'pipe', x: -7.4, z: -26.5, len: 3.6, rot: Math.PI / 2 },
    { t: 'crate', x: 2.8, z: -25.6, s: 1.2 },
    { t: 'sign', x: 2, z: -24, dir: 'down' },
    // --- мид-верх + шорт ---
    { t: 'crate', x: -10.8, z: -13.2, s: 1.3 },
    { t: 'crate', x: -3, z: -13.2, s: 1.3 },
    { t: 'lamp', x: -11.4, z: -16, rot: Math.PI / 2 },
    { t: 'carpet', x: -6, z: -16, w: 2.4, d: 3.0, rot: 0 },
    { t: 'rubble', x: -8, z: -18.5, s: 0.9 },
    { t: 'crate', x: 10.8, z: -13.0, s: 1.2 },
    { t: 'lamp', x: 8.4, z: -18, rot: Math.PI / 2 },
    { t: 'gate', x: 10, z: -20, w: 3.95, side: -1, lmax: 90, rmax: 90 },
    // --- мид ---
    { t: 'crate', x: 6.8, z: -10.8, s: 1.3 },
    { t: 'barrel', x: -6.8, z: -8.8 },
    { t: 'door', x: -2, z: -12, w: 3.6, rot: 0 },
    { t: 'lamp', x: -7.4, z: -10, rot: Math.PI / 2 },
    { t: 'sign', x: 4, z: -10, dir: 'up' },
    { t: 'crate', x: 6.8, z: -4, s: 1.2 },
    { t: 'lamp', x: 7.4, z: 0, rot: -Math.PI / 2 },
    { t: 'banner', x: 4.3, z: -6, rot: Math.PI / 2, w: 1.3, h: 2.0 },
    { t: 'crate', x: -10.5, z: 6.8, s: 1.3 },
    { t: 'crate', x: 6.8, z: 6.8, s: 1.3 },
    { t: 'wall', x: -2, z: 4.6, w: 4.0, d: 0.8, h: 1.5 },
    { t: 'barrel', x: 3.6, z: 7.0 },
    { t: 'carpet', x: -7, z: 6, w: 2.4, d: 3.0, rot: 0 },
    { t: 'lamp', x: -11.4, z: 6, rot: Math.PI / 2 },
    { t: 'sign', x: -2, z: 6, dir: 'right' },
    { t: 'crate', x: -10.8, z: 12, s: 1.2 },
    { t: 'crate', x: -9.2, z: 18, s: 1.1 },
    { t: 'pipe', x: -8.4, z: 14, len: 3.6, rot: Math.PI / 2 },
    { t: 'banner', x: -11.7, z: 20, rot: Math.PI / 2, w: 1.3, h: 2.0 },
    { t: 'lamp', x: -8.4, z: 22, rot: -Math.PI / 2 },
    { t: 'rubble', x: -10.5, z: 22.5, s: 0.8 },
    { t: 'crate', x: -10.8, z: 26.8, s: 1.3 },
    { t: 'crate', x: 2.5, z: 27.2, s: 1.2 },
    { t: 'lamp', x: -11.4, z: 25, rot: Math.PI / 2 },
    { t: 'awning', x: -8, z: 27.2, w: 5, d: 2.2, rot: Math.PI },
    { t: 'sign', x: 0, z: 25, dir: 'up' },
    { t: 'crate', x: 3.0, z: 29.5, s: 1.1 },
    { t: 'lamp', x: 3.4, z: 31, rot: -Math.PI / 2 },
    { t: 'banner', x: -3.7, z: 30, rot: Math.PI / 2, w: 1.3, h: 2.0 },
    // --- туннели B ---
    { t: 'crate', x: -18.8, z: 34.8, s: 1.3 },
    { t: 'crate', x: -9.8, z: 33.0, s: 1.2 },
    { t: 'lamp', x: -19.4, z: 34, rot: Math.PI / 2 },
    { t: 'sign', x: -13, z: 34, dir: 'left' },
    { t: 'crate', x: -19.4, z: 24, s: 1.2 },
    { t: 'crate', x: -16.8, z: 29, s: 1.1 },
    { t: 'lamp', x: -16.4, z: 20, rot: -Math.PI / 2 },
    { t: 'banner', x: -19.7, z: 18, rot: Math.PI / 2, w: 1.3, h: 2.0 },
    { t: 'pipe', x: -19.4, z: 27, len: 3.6, rot: Math.PI / 2 },
    { t: 'crate', x: -34.5, z: 15.0, s: 1.3 },
    { t: 'crate', x: -28, z: 12.8, s: 1.3 },
    { t: 'crate', x: -20, z: 15.0, s: 1.2 },
    { t: 'wall', x: -24, z: 15.2, w: 3.0, d: 0.8, h: 1.6 },
    { t: 'awning', x: -30, z: 13.8, w: 5, d: 2.2, rot: 0 },
    { t: 'lamp', x: -35.4, z: 14, rot: Math.PI / 2 },
    { t: 'lamp', x: -16.4, z: 14, rot: -Math.PI / 2 },
    { t: 'banner', x: -32.3, z: 15.3, rot: Math.PI, w: 1.4, h: 2.0 },
    { t: 'rubble', x: -22, z: 13.2, s: 0.9 },
    { t: 'sign', x: -26, z: 14, dir: 'left' },
    { t: 'crate', x: -35.4, z: 4, s: 1.2 },
    { t: 'crate', x: -32.8, z: -2, s: 1.1 },
    { t: 'lamp', x: -32.4, z: 8, rot: -Math.PI / 2 },
    { t: 'banner', x: -35.7, z: 0, rot: Math.PI / 2, w: 1.4, h: 2.0 },
    { t: 'pipe', x: -35.4, z: -6, len: 3.6, rot: Math.PI / 2 },
    { t: 'crate', x: -33.5, z: -11.0, s: 1.3 },
    { t: 'crate', x: -27, z: -9.0, s: 1.2 },
    { t: 'lamp', x: -30, z: -11.6, rot: 0},
    { t: 'carpet', x: -25, z: -10, w: 2.2, d: 2.8, rot: 0 },
    { t: 'crate', x: -27.2, z: -17, s: 1.2 },
    { t: 'lamp', x: -20.4, z: -16, rot: -Math.PI / 2 },
    { t: 'banner', x: -27.7, z: -14, rot: Math.PI / 2, w: 1.3, h: 2.0 },
    { t: 'rubble', x: -21.5, z: -18.5, s: 0.8 },
    { t: 'doorFrame', x: -24, z: -20.3, w: 3.6, rot: 0 },
    // --- B site ---
    { t: 'platform', x: -16, z: -27, w: 4.5, d: 3, h: 0.55 },
    { t: 'stairs', x: -16, z: -25.2, w: 2.4, d: 1.2, h: 0.55 },
    { t: 'wall', x: -22, z: -28.5, w: 4.5, d: 0.8, h: 1.7 },
    { t: 'wall', x: -30, z: -22, w: 0.8, d: 3.5, h: 1.7 },
    { t: 'crateStack', x: -37, z: -29.5, s: 1.5 },
    { t: 'crate', x: -25, z: -30.5, s: 1.6 },
    { t: 'crate', x: -26.4, z: -30.6, s: 1.4 },
    { t: 'barrel', x: -14, z: -30.5 },
    { t: 'barrel', x: -33, z: -21.2 },
    { t: 'crate', x: -20.5, z: -21.3, s: 1.4 },
    { t: 'palm', x: -38.8, z: -21.5, s: 0.9 },
    { t: 'palm', x: -13.2, z: -31.2, s: 0.9 },
    { t: 'awning', x: -28, z: -31.2, w: 6, d: 2.4, rot: Math.PI },
    { t: 'lamp', x: -39.4, z: -26, rot: Math.PI / 2 },
    { t: 'lamp', x: -12.6, z: -24, rot: -Math.PI / 2 },
    { t: 'banner', x: -28, z: -31.7, rot: 0, w: 1.6, h: 2.2 },
    { t: 'carpet', x: -22, z: -24, w: 2.4, d: 3.2, rot: 0 },
    { t: 'sack', x: -24, z: -21.3 },
    { t: 'crateStack', x: -13.5, z: -28, s: 1.2 },
    { t: 'rubble', x: -38, z: -24, s: 1.0 },
    { t: 'palette', x: -19, z: -26, s: 1.0 },
    // --- разбиваемые стеклянные переборки (видно, но не пройти; пуля/нож/взрыв разбивают) ---
    { t: 'glass', x: 33, z: -27, rot: 0, w: 2.8, h: 2.5 },
    { t: 'glass', x: -7, z: -17, rot: Math.PI / 2, w: 2.8, h: 2.5 },
    { t: 'glass', x: 1, z: 33, rot: 0, w: 2.8, h: 2.5 },
    { t: 'glass', x: -19, z: -23, rot: Math.PI / 2, w: 2.8, h: 2.5 },
    { t: 'glass', x: 4, z: -10, rot: 0, w: 2.8, h: 2.5 },
  ],
  signs: [
    { text: 'A', x: 22, z: -26 },
    { text: 'B', x: -26, z: -26 },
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
  // Те же принципы: закрытые спавны, повороты, короткие прострелы.
  // Длинная A на востоке, канал с мостом в центре, западные туннели к B.
  rects: [
    // CT spawn (Г-образная комната)
    [-8, -44, 7.98, -40.02],
    [-8, -40, 3.98, -32.02],
    [-8, -48, 3.98, -44.02],
    // CT -> A: дверь, коридор, поворот на юг
    [4, -44, 11.98, -40.02],
    [8, -40, 11.98, -32.02],
    // A site (храм, восток)
    [8, -32, 31.98, -20.02],
    // CT -> B: дверь, коридор, поворот на юг
    [-16, -44, -8.02, -40.02],
    [-16, -40, -12.02, -32.02],
    // B site (храм, запад)
    [-40, -32, -12.02, -20.02],
    // CT -> мид: из спавна на юг, на восток, вниз к мосту
    [-8, -32, -4.02, -28.02],
    [-8, -28, -0.02, -24.02],
    [-4, -24, -0.02, -16.02],
    // мост / мид-верх (стена между ним и B site)
    [-16, -16, -0.02, -12.02],
    // шорт A (мост -> A): восток, юг, восток, север в A
    [0, -16, 3.98, -8.02],
    [0, -12, 11.98, -8.02],
    [8, -20, 11.98, -8.02],
    // T spawn
    [-8, 32, 7.98, 43.98],
    // восток -> длинная A: тамбур, вверх, восток, вверх, запад, к A
    [8, 32, 19.98, 35.98],
    [16, 16, 19.98, 31.98],
    [16, 12, 23.98, 15.98],
    [20, 0, 23.98, 11.98],
    [16, -4, 23.98, -0.02],
    [16, -20, 19.98, -0.02],
    // запад: тамбур, вверх, развилка (запад -> B, восток -> канал)
    [-16, 32, -8.02, 35.98],
    [-16, 16, -12.02, 31.98],
    // канал (ломаная) к мосту
    [-16, 16, -0.02, 19.98],
    [-4, 4, -0.02, 15.98],
    [-16, 4, -0.02, 7.98],
    [-16, -8, -12.02, 3.98],
    [-16, -8, -0.02, -4.02],
    [-4, -16, -0.02, -8.02],
    // западная ветка туннелей к B
    [-32, 16, -12.02, 19.98],
    [-32, 4, -28.02, 15.98],
    [-44, 4, -28.02, 7.98],
    [-44, -16, -40.02, 3.98],
    [-44, -16, -28.02, -12.02],
    [-36, -20, -28.02, -16.02],
  ],
  sites: [
    { key: 'A', name: 'A', x: 20, z: -26, r: 7.8 },
    { key: 'B', name: 'B', x: -26, z: -26, r: 7.8 },
  ],
  spawns: {
    t: { x: -2, z: 38, yaw: 0 },
    ct: { x: -2, z: -38, yaw: Math.PI },
  },
  props: [
    // --- T spawn ---
    { t: 'obelisk', x: -6.0, z: 42.0, s: 0.9 },
    { t: 'obelisk', x: 6.0, z: 42.0, s: 0.9 },
    { t: 'palm', x: -7.2, z: 42.8, s: 1.0 },
    { t: 'palm', x: 7.2, z: 42.8, s: 0.9 },
    { t: 'frieze', x: 0, z: 43.6, rot: Math.PI, w: 7 },
    { t: 'banner', x: 7.6, z: 38, rot: -Math.PI / 2, w: 1.5, h: 2.3 },
    { t: 'crateStack', x: 5.5, z: 36.8, s: 1.3 },
    { t: 'crate', x: -6.2, z: 37.0, s: 1.4 },
    { t: 'lamp', x: 0, z: 43.4, rot: Math.PI },
    { t: 'rubble', x: -5.5, z: 34.0, s: 0.9 },
    { t: 'sign', x: -5, z: 36, dir: 'left' },
    { t: 'carpet', x: 1.5, z: 38.5, w: 2.4, d: 3.4, rot: 0 },
    { t: 'doorFrame', x: 0, z: 32.4, w: 3.4, rot: 0 },
    // --- длинная A (восток) ---
    { t: 'crate', x: 18.8, z: 34.8, s: 1.3 },
    { t: 'sign', x: 11, z: 33.2, dir: 'up' },
    { t: 'lamp', x: 10.4, z: 35.4, rot: Math.PI },
    { t: 'crate', x: 19.4, z: 26, s: 1.2 },
    { t: 'banner', x: 16.3, z: 23, rot: Math.PI / 2, w: 1.4, h: 2.2 },
    { t: 'pipe', x: 19.4, z: 22, len: 3.6, rot: Math.PI / 2 },
    { t: 'rubble', x: 17, z: 30.5, s: 0.9 },
    { t: 'crate', x: 22.5, z: 13, s: 1.4 },
    { t: 'column', x: 21, z: 15.0 },
    { t: 'crate', x: 17, z: 14.8, s: 1.3 },
    { t: 'lamp', x: 16.4, z: 13.5, rot: Math.PI / 2 },
    { t: 'frieze', x: 23.7, z: 14, rot: -Math.PI / 2, w: 4 },
    { t: 'crate', x: 23.4, z: 8, s: 1.3 },
    { t: 'crate', x: 20.8, z: 2, s: 1.2 },
    { t: 'lamp', x: 20.4, z: 6, rot: Math.PI / 2 },
    { t: 'banner', x: 23.7, z: 3, rot: -Math.PI / 2, w: 1.4, h: 2.2 },
    { t: 'rubble', x: 22, z: 11, s: 0.9 },
    { t: 'crate', x: 22.8, z: -2.8, s: 1.4 },
    { t: 'wall', x: 19, z: -3.4, w: 3.0, d: 0.8, h: 1.6 },
    { t: 'frieze', x: 16.3, z: -2, rot: Math.PI / 2, w: 4 },
    { t: 'lamp', x: 23.4, z: -2, rot: -Math.PI / 2 },
    { t: 'colossus', x: 17.2, z: -3.0, s: 0.7 },
    { t: 'crate', x: 19.2, z: -8, s: 1.2 },
    { t: 'column', x: 19.0, z: -14 },
    { t: 'lamp', x: 16.4, z: -12, rot: Math.PI / 2 },
    { t: 'banner', x: 19.7, z: -5, rot: -Math.PI / 2, w: 1.4, h: 2.0 },
    { t: 'rubble', x: 17, z: -18, s: 0.9 },
    { t: 'gate', x: 18, z: -20, w: 3.95, side: -1, lmax: 90, rmax: 90 },
    // --- A site (храм) ---
    { t: 'column', x: 13, z: -27 },
    { t: 'column', x: 27, z: -27 },
    { t: 'platform', x: 24, z: -28, w: 4.5, d: 3.4, h: 0.55 },
    { t: 'stairs', x: 24, z: -25.6, w: 2.4, d: 1.2, h: 0.55 },
    { t: 'wall', x: 17, z: -23, w: 4.0, d: 0.8, h: 1.7 },
    { t: 'crate', x: 15, z: -30.5, s: 1.6 },
    { t: 'crate', x: 16.4, z: -30.6, s: 1.4 },
    { t: 'crate', x: 29.5, z: -22.5, s: 1.5 },
    { t: 'crateStack', x: 9.5, z: -22.5, s: 1.4 },
    { t: 'barrel', x: 30.5, z: -30.5 },
    { t: 'obelisk', x: 29.5, z: -30.8, s: 0.9 },
    { t: 'obelisk', x: 9.5, z: -30.8, s: 0.9 },
    { t: 'frieze', x: 20, z: -31.6, rot: 0, w: 10 },
    { t: 'frieze', x: 8.3, z: -26, rot: Math.PI / 2, w: 8 },
    { t: 'frieze', x: 31.7, z: -26, rot: -Math.PI / 2, w: 8 },
    { t: 'banner', x: 26, z: -20.3, rot: Math.PI, w: 1.6, h: 2.4 },
    { t: 'palm', x: 30.8, z: -21.2, s: 0.9 },
    { t: 'reeds', x: 12, z: -21.5, s: 0.9 },
    { t: 'lamp', x: 19.6, z: -31.4, rot: 0},
    { t: 'colossus', x: 10.5, z: -26, s: 0.85 },
    { t: 'rubble', x: 28, z: -21, s: 1.0 },
    { t: 'crateStack', x: 26, z: -30.5, s: 1.3 },
    { t: 'carpet', x: 22, z: -23, w: 2.4, d: 3.0, rot: 0 },
    { t: 'sign', x: 18, z: -28, dir: 'up' },
    // --- CT spawn ---
    { t: 'obelisk', x: -6.5, z: -46.8, s: 0.9 },
    { t: 'obelisk', x: 2.5, z: -46.8, s: 0.9 },
    { t: 'frieze', x: -2, z: -47.6, rot: 0, w: 10 },
    { t: 'palm', x: -7, z: -37, s: 1.0 },
    { t: 'crateStack', x: -6.8, z: -34, s: 1.3 },
    { t: 'lamp', x: -8.1, z: -40.7, rot: Math.PI},
    { t: 'banner', x: -7.6, z: -37.5, rot: Math.PI / 2, w: 1.4, h: 2.2 },
    { t: 'reeds', x: 3, z: -33.5, s: 0.8 },
    { t: 'carpet', x: 0, z: -38, w: 2.6, d: 3.4, rot: 0 },
    { t: 'sign', x: 3, z: -36, dir: 'down' },
    { t: 'gate', x: -6, z: -32, w: 3.95, side: 1, lmax: 90, rmax: 90 },
    // --- CT -> A ---
    { t: 'frieze', x: 11.7, z: -42, rot: -Math.PI / 2, w: 3.8 },
    { t: 'crate', x: 10.8, z: -36.2, s: 1.2 },
    { t: 'lamp', x: 8.3, z: -37, rot: Math.PI / 2 },
    // --- CT -> B ---
    { t: 'lamp', x: -12.4, z: -36, rot: -Math.PI / 2 },
    { t: 'crate', x: -15.2, z: -34, s: 1.1 },
    { t: 'banner', x: -15.7, z: -42, rot: Math.PI / 2, w: 1.4, h: 2.0 },
    { t: 'frieze', x: -8.3, z: -40.7, rot: Math.PI, w: 3.8 },
    { t: 'gate', x: -14, z: -32, w: 3.95, side: -1, lmax: 50, rmax: 90 },
    // --- CT -> мид и мост ---
    { t: 'crate', x: -6.8, z: -29.6, s: 1.2 },
    { t: 'banner', x: -7.7, z: -30.5, rot: Math.PI / 2, w: 1.3, h: 2.0 },
    { t: 'pipe', x: -7.4, z: -26.5, len: 3.4, rot: Math.PI / 2 },
    { t: 'crate', x: -1.5, z: -25.2, s: 1.1 },
    { t: 'lamp', x: -0.2, z: -20, rot: -Math.PI / 2},
    { t: 'banner', x: 3.8, z: -16, rot: -Math.PI / 2, w: 1.3, h: 2.0 },
    { t: 'bridge', x: -8, z: -14, w: 8.5, d: 3.0 },
    { t: 'colossus', x: -15, z: -15.0, s: 0.75 },
    { t: 'colossus', x: -1.0, z: -12.9, s: 0.75 },
    { t: 'lamp', x: -15.4, z: -14, rot: Math.PI / 2 },
    { t: 'reeds', x: -12, z: -13.2, s: 0.9 },
    { t: 'frieze', x: -8, z: -15.4, rot: 0, w: 6 },
    // --- шорт (мост -> A) ---
    { t: 'lamp', x: 3.6, z: -14, rot: -Math.PI / 2 },
    { t: 'crate', x: 2.8, z: -9.2, s: 1.2 },
    { t: 'crate', x: 10.8, z: -14.0, s: 1.2 },
    { t: 'lamp', x: 8.4, z: -18, rot: Math.PI / 2 },
    { t: 'gate', x: 10, z: -20, w: 3.95, side: 1, lmax: 90, rmax: 90 },
    // --- канал ---
    { t: 'reeds', x: -14.5, z: 17.0, s: 1.0 },
    { t: 'reeds', x: -1.5, z: 17.2, s: 0.9 },
    { t: 'reeds', x: -14.5, z: 16, s: 0.9 },
    { t: 'lamp', x: -15.4, z: 6, rot: Math.PI / 2 },
    { t: 'frieze', x: -0.25, z: 10, rot: -Math.PI / 2, w: 8 },
    { t: 'reeds', x: -1.4, z: 5.2, s: 0.9 },
    { t: 'reeds', x: -14.5, z: 5.0, s: 0.8 },
    { t: 'colossus', x: -14.8, z: -2, s: 0.75 },
    { t: 'rubble', x: -13.5, z: 1, s: 0.9 },
    { t: 'reeds', x: -14.6, z: -5.2, s: 0.9 },
    { t: 'frieze', x: -1.2, z: -6, rot: -Math.PI / 2, w: 3.6 },
    { t: 'reeds', x: -1.4, z: -11, s: 0.9 },
    { t: 'lamp', x: 0.4, z: -15.3, rot: 0},
    // --- западная ветка (туннели к B) ---
    { t: 'reeds', x: -13.0, z: 17.4, s: 0.7 },
    { t: 'crate', x: -30.5, z: 17.0, s: 1.3 },
    { t: 'lamp', x: -16.4, z: 19.3, rot: Math.PI},
    { t: 'crate', x: -30.8, z: 6, s: 1.2 },
    { t: 'crate', x: -28.8, z: 12, s: 1.1 },
    { t: 'lamp', x: -31.4, z: 10, rot: Math.PI / 2 },
    { t: 'banner', x: -31.9, z: 14, rot: Math.PI / 2, w: 1.6, h: 2.4 },
    { t: 'rubble', x: -29.9, z: 4, s: 1.0 },
    { t: 'crate', x: -42.8, z: 5.0, s: 1.2 },
    { t: 'frieze', x: -37, z: 4.2, rot: 0, w: 8 },
    { t: 'crate', x: -43.2, z: -4, s: 1.2 },
    { t: 'lamp', x: -40.4, z: 0, rot: -Math.PI / 2 },
    { t: 'banner', x: -43.7, z: 1, rot: Math.PI / 2, w: 1.5, h: 2.3 },
    { t: 'rubble', x: -41.2, z: -10, s: 0.9 },
    { t: 'crate', x: -42.8, z: -14.0, s: 1.2 },
    { t: 'frieze', x: -36.1, z: -15.7, rot: 0, w: 8 },
    { t: 'crate', x: -30.5, z: -13.2, s: 1.2 },
    { t: 'lamp', x: -43.9, z: -14, rot: Math.PI / 2},
    { t: 'reeds', x: -41, z: -5, s: 0.8 },
    { t: 'crate', x: -34.8, z: -17.2, s: 1.1 },
    { t: 'lamp', x: -28.4, z: -18, rot: -Math.PI / 2 },
    { t: 'frieze', x: -39.5, z: -15.8, rot: 0, w: 6 },
    { t: 'doorFrame', x: -32, z: -20.3, w: 3.6, rot: 0 },
    // --- B site (храм) ---
    { t: 'column', x: -20, z: -27 },
    { t: 'column', x: -32, z: -27 },
    { t: 'platform', x: -28, z: -29, w: 4.5, d: 3.2, h: 0.55 },
    { t: 'stairs', x: -28, z: -26.6, w: 2.4, d: 1.2, h: 0.55 },
    { t: 'wall', x: -23, z: -23, w: 4.0, d: 0.8, h: 1.7 },
    { t: 'wall', x: -35, z: -24, w: 0.8, d: 3.5, h: 1.7 },
    { t: 'crate', x: -18.5, z: -29.5, s: 1.6 },
    { t: 'crate', x: -17.2, z: -29.6, s: 1.4 },
    { t: 'crate', x: -37, z: -21.5, s: 1.5 },
    { t: 'crateStack', x: -14, z: -29.5, s: 1.3 },
    { t: 'barrel', x: -38.5, z: -30.5 },
    { t: 'obelisk', x: -38.6, z: -30.8, s: 0.9 },
    { t: 'obelisk', x: -13.4, z: -21.2, s: 0.9 },
    { t: 'frieze', x: -26, z: -31.6, rot: 0, w: 14 },
    { t: 'frieze', x: -39.7, z: -26, rot: Math.PI / 2, w: 10 },
    { t: 'frieze', x: -12.3, z: -26, rot: -Math.PI / 2, w: 10 },
    { t: 'banner', x: -26, z: -20.3, rot: Math.PI, w: 1.7, h: 2.5 },
    { t: 'colossus', x: -34, z: -21.5, s: 0.85 },
    { t: 'palm', x: -13.5, z: -30.8, s: 0.9 },
    { t: 'lamp', x: -26, z: -31.4, rot: 0},
    { t: 'rubble', x: -30, z: -21, s: 1.0 },
    { t: 'carpet', x: -24, z: -28, w: 2.4, d: 3.0, rot: 0 },
    { t: 'sign', x: -28, z: -24, dir: 'left' },
    { t: 'crateStack', x: -38, z: -26, s: 1.3 },
    // --- разбиваемые стеклянные переборки ---
    { t: 'glass', x: -3, z: -15, rot: 0, w: 2.8, h: 2.5 },
    { t: 'glass', x: 11, z: -21, rot: 0, w: 2.8, h: 2.5 },
    { t: 'glass', x: -15, z: -25, rot: 0, w: 2.8, h: 2.5 },
    { t: 'glass', x: 19, z: -27, rot: 0, w: 2.8, h: 2.5 },
    { t: 'glass', x: -3, z: 35, rot: Math.PI / 2, w: 2.8, h: 2.5 },
  ],
  signs: [
    { text: 'A', x: 20, z: -26 },
    { text: 'B', x: -26, z: -26 },
  ],
  // канал: вода идёт ломаной линией от туннелей B до моста и дальше к шорту
  water: [
    { x: -8, z: 18, w: 15, d: 3.4 },
    { x: -2, z: 10, w: 3.4, d: 11.6 },
    { x: -8, z: 6, w: 15, d: 3.4 },
    { x: -14, z: -2, w: 3.4, d: 11.6 },
    { x: -8, z: -6, w: 15, d: 3.4 },
    { x: -2, z: -12, w: 3.4, d: 7.6 },
    { x: -8, z: -14, w: 15, d: 3.4 },
  ],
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
    this._fineNav = new Map();
    this._solids = [];
    this._fineOcc = null;
  }

  /** Запоминаем высокие пропсы (ящики, стены, колонны): по ним строится навигация. */
  setColliders(colliders) {
    // noWalk (верх окна), сломанное стекло и двери в навигацию не входят:
    // боты видят проём как открытый и сами распахивают дверь при подходе
    this._defColliders = colliders || [];
    this._solids = this._defColliders.filter((c) => c && c.h != null && c.h > 0.6 && !c.noWalk && !c.door && !(c.glass && c.broken));
    this._fineOcc = null;
    this._fineNav.clear();
    this._nav.clear();
  }

  /** Сбросить кэш навигации (сломали/восстановили стекло, поменялись проходы). */
  invalidateNav() {
    this._solids = (this._defColliders || this._solids).filter((c) => c && c.h != null && c.h > 0.6 && !c.noWalk && !c.door && !(c.glass && c.broken));
    this._fineOcc = null;
    this._fineNav.clear();
    this._nav.clear();
  }

  /** Сетка занятости 1 м с учётом радиуса пауна (0.42 + запас). */
  _fineOccupancy() {
    if (this._fineOcc) return this._fineOcc;
    const FN = 96;
    const occ = new Uint8Array(FN * FN);
    const pad = 0.5;
    for (let j = 0; j < FN; j++) {
      for (let i = 0; i < FN; i++) {
        const x = -MAP_HALF + (i + 0.5), z = -MAP_HALF + (j + 0.5);
        if (!this.openAt(x, z)) { occ[j * FN + i] = 1; continue; }
        for (const c of this._solids) {
          if (Math.abs(x - c.x) < c.hw + pad && Math.abs(z - c.z) < c.hd + pad) { occ[j * FN + i] = 1; break; }
        }
      }
    }
    this._fineOcc = occ;
    return occ;
  }

  _fineField(gx, gz, key) {
    const k = key || `${Math.round(gx)}:${Math.round(gz)}`;
    const cached = this._fineNav.get(k);
    if (cached) return cached;
    const occ = this._fineOccupancy();
    const FN = 96;
    const dist = new Int16Array(FN * FN).fill(-1);
    const q = [];
    const gi = Math.max(0, Math.min(95, Math.floor(gx + MAP_HALF)));
    const gj = Math.max(0, Math.min(95, Math.floor(gz + MAP_HALF)));
    // цель может стоять в «занятой» зоне (вплотную к ящику) — берём ближайшие свободные клетки вокруг
    for (let ring = 0; ring <= 14 && !q.length; ring++) {
      for (let dj = -ring; dj <= ring; dj++) {
        for (let di = -ring; di <= ring; di++) {
          if (Math.max(Math.abs(di), Math.abs(dj)) !== ring) continue;
          const i = gi + di, j = gj + dj;
          if (i < 0 || j < 0 || i >= FN || j >= FN || occ[j * FN + i]) continue;
          dist[j * FN + i] = 0;
          q.push(j * FN + i);
        }
      }
    }
    if (!q.length) {
      // совсем зажато — разрешаем цель как есть
      dist[gj * FN + gi] = 0; q.push(gj * FN + gi);
    }
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    for (let head = 0; head < q.length; head++) {
      const idx = q[head];
      const d = dist[idx] + 1;
      const i = idx % FN, j = (idx / FN) | 0;
      for (const [di, dj] of dirs) {
        const ni = i + di, nj = j + dj;
        if (ni < 0 || nj < 0 || ni >= FN || nj >= FN) continue;
        const nidx = nj * FN + ni;
        if (occ[nidx] || dist[nidx] !== -1) continue;
        // по диагонали нельзя срезать угол занятой клетки
        if (di && dj && (occ[j * FN + ni] || occ[nj * FN + i])) continue;
        dist[nidx] = d;
        q.push(nidx);
      }
    }
    const field = { dist, gx, gz, FN };
    if (this._fineNav.size > 48) this._fineNav.delete(this._fineNav.keys().next().value);
    this._fineNav.set(k, field);
    return field;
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

  /** Направление к цели по полю 1 м (единичный вектор); учитывает ящики и колонны. */
  navDir(x, z, gx, gz, key) {
    const f = this._fineField(gx, gz, key);
    const occ = this._fineOccupancy();
    const FN = f.FN;
    const ci = Math.max(0, Math.min(FN - 1, Math.floor(x + MAP_HALF)));
    const cj = Math.max(0, Math.min(FN - 1, Math.floor(z + MAP_HALF)));
    const curIdx = cj * FN + ci;
    const cur = occ[curIdx] ? -1 : f.dist[curIdx];
    if (cur === 0) return null;
    const cand = [];
    if (cur > 0) {
      for (let dj = -1; dj <= 1; dj++) {
        for (let di = -1; di <= 1; di++) {
          if (!di && !dj) continue;
          const ni = ci + di, nj = cj + dj;
          if (ni < 0 || nj < 0 || ni >= FN || nj >= FN) continue;
          const nidx = nj * FN + ni;
          if (occ[nidx]) continue;
          if (di && dj && (occ[cj * FN + ni] || occ[nj * FN + ci])) continue;
          const d = f.dist[nidx];
          if (d < 0) continue;
          cand.push({ ni, nj, score: d + 0.6 * Math.hypot(di, dj) });
        }
      }
    }
    if (!cand.length) {
      // стоим в «занятой» зоне или тупичке — ищем ближайшую свободную клетку с известным расстоянием
      let best = null, bd = Infinity;
      const R = cur < 0 ? 4 : 2;
      for (let dj = -R; dj <= R; dj++) {
        for (let di = -R; di <= R; di++) {
          const ni = ci + di, nj = cj + dj;
          if (ni < 0 || nj < 0 || ni >= FN || nj >= FN) continue;
          const nidx = nj * FN + ni;
          if (occ[nidx]) continue;
          const d = f.dist[nidx];
          if (d < 0) continue;
          const dd = Math.hypot(di, dj) + d * 0.15;
          if (dd < bd) { bd = dd; best = [ni, nj]; }
        }
      }
      if (!best) return null;
      const tx = -MAP_HALF + best[0] + 0.5, tz = -MAP_HALF + best[1] + 0.5;
      const dx = tx - x, dz = tz - z, len = Math.hypot(dx, dz) || 1;
      return { x: dx / len, z: dz / len };
    }
    cand.sort((a, b) => a.score - b.score);
    const tx = -MAP_HALF + cand[0].ni + 0.5, tz = -MAP_HALF + cand[0].nj + 0.5;
    const dx = tx - x, dz = tz - z, len = Math.hypot(dx, dz) || 1;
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
    const blocked = (px, pz) => this._solids.some((c) => Math.abs(px - c.x) < c.hw + 0.42 && Math.abs(pz - c.z) < c.hd + 0.42);
    let first = null, firstBlocked = null;
    for (let k = 0; k < 60; k++) {
      const a = Math.random() * Math.PI * 2;
      const d = Math.random() * radius;
      const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      if (!this.openAt(px, pz)) continue;
      // не влезать в ящики/колонны
      if (blocked(px, pz)) { if (!firstBlocked) firstBlocked = { x: px, z: pz }; continue; }
      if (!first) first = { x: px, z: pz };
      return { x: px, z: pz };
    }
    if (first) return first;
    // все 60 попыток упёрлись в пропсы — спиралью ищем свободную открытую клетку
    // (раньше тут возвращался first, который мог быть внутри ящика, или {x,z} — стена)
    for (let r = 0.5; r <= radius + 2; r += 0.5) {
      for (let s = 0; s < 16; s++) {
        const a = (s / 16) * Math.PI * 2;
        const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
        if (this.openAt(px, pz) && !blocked(px, pz)) return { x: px, z: pz };
      }
    }
    return firstBlocked || first || { x, z };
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
  const cratePBR = cratePBRTextures(256);
  const crateMat = new THREE.MeshStandardMaterial({
    map: crateMap, normalMap: cratePBR.normalMap, roughnessMap: cratePBR.roughnessMap,
    roughness: 1, metalness: 0.03, envMapIntensity: 0.45,
  });
  const crateMat2 = new THREE.MeshStandardMaterial({ map: crateTexture(0.72), normalMap: cratePBR.normalMap, roughnessMap: cratePBR.roughnessMap, roughness: 1, metalness: 0.05, color: 0xc8bca8 });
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
  const glassSpots = []; // окна-бойницы: сюда попадают разбиваемые стёкла (после батчинга)
  const gateSpots = []; // открываемые двупольные двери: меши и коллайдеры строятся после батчинга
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
      // дерево пробивается пулями: pen — множитель урона за ящиком (CS2-механика)
      if (!p.y) colliders.push({ x: p.x, z: p.z, hw: s / 2, hd: s / 2, h: s, step: s, pen: 0.55 });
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
    } else if (p.t === 'gate') {
      // открываемая двупольная дверь в проёме ~4 м: коллайдер на весь проём (закрытая
      // блокирует движение/пули/обзор), меши створок строятся после батчинга
      gateSpots.push({ x: p.x, z: p.z, w: p.w || 3.95, side: p.side || 1, lmax: p.lmax || 90, rmax: p.rmax || 90, rot: p.rot || 0 });
    } else if (p.t === 'window') {
      // окно-бойница: глухая стена снизу и сверху, щель посередине простреливается.
      // Верхняя перекладина тоже в коллайдере (пуля не проходит сквозь глухой верх).
      // В щель вставлено разбиваемое стекло (см. секцию «стёкла» после батчинга).
      const w = p.w || 3.2, h = p.h || 4.2, sill = p.sill || 1.1, top = p.top || 2.5;
      setRot();
      const lowH = sill;
      const low = new THREE.Mesh(new THREE.BoxGeometry(w, lowH, 0.5), wallMat);
      low.position.set(0, lowH / 2, 0);
      low.castShadow = true; low.receiveShadow = true;
      g.add(low);
      const highH = h - top;
      if (highH > 0.05) {
        const high = new THREE.Mesh(new THREE.BoxGeometry(w, highH, 0.5), wallMat);
        high.position.set(0, top + highH / 2, 0);
        high.castShadow = true; high.receiveShadow = true;
        g.add(high);
      }
      // подоконник
      const sillM = new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, 0.1, 0.66), trimMat);
      sillM.position.set(0, lowH + 0.02, 0);
      sillM.castShadow = true; sillM.receiveShadow = true;
      g.add(sillM);
      // коллайдеры с учётом поворота: rot 90° — окно тянется вдоль Z, толщина вдоль X
      const alongZ = Math.abs(Math.sin(GROT)) > 0.5;
      const chw = alongZ ? 0.25 : w / 2, chd = alongZ ? w / 2 : 0.25;
      colliders.push({ x: p.x, z: p.z, hw: chw, hd: chd, h: lowH, sill: true, window: true });
      if (highH > 0.05) colliders.push({ x: p.x, z: p.z, hw: chw, hd: chd, h, y0: top, noWalk: true, window: true });
      glassSpots.push({ x: p.x, z: p.z, w: w - 0.14, h: top - lowH, y: lowH + (top - lowH) / 2, rot: GROT, alongZ });
    } else if (p.t === 'glass') {
      // отдельная разбиваемая стеклянная переборка: меш строится после батчинга,
      // а коллайдер нужен уже сейчас, чтобы попасть в навигацию ботов
      const alongZ = Math.abs(Math.sin(GROT)) > 0.5;
      colliders.push({ x: p.x, z: p.z, hw: alongZ ? 0.12 : (p.w || 2.8) / 2, hd: alongZ ? (p.w || 2.8) / 2 : 0.12, h: p.h || 2.5, glass: true });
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
      colliders.push({ x: cx, z: cz, hw: s * 0.62, hd: s * 0.62, h: s + s2, step: s + s2, pen: 0.5 });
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

  // ----- батчинг пропсов: вся статика склеивается по (материал, тени) в один меш -----
  // Было ~433 отдельных меша / ~976 draw calls; становятся десятки мешей.
  {
    root.updateMatrixWorld(true);
    const buckets = new Map();
    for (const pg of props) {
      pg.updateMatrixWorld(true);
      pg.traverse((o) => {
        if (!o.isMesh || o.isSprite || o.isInstancedMesh) return;
        if (!o.material || Array.isArray(o.material)) return;
        const key = o.material.uuid + '|' + (o.castShadow ? 1 : 0) + '|' + (o.receiveShadow ? 1 : 0);
        let b = buckets.get(key);
        if (!b) { b = { mat: o.material, cast: o.castShadow, recv: o.receiveShadow, geos: [] }; buckets.set(key, b); }
        const geo = o.geometry.clone();
        geo.applyMatrix4(o.matrixWorld);
        // mergeGeos ждёт index/normal/uv — у неиндексированных (Extrude) и редких геометрий достраиваем
        if (!geo.index) {
          const n = geo.attributes.position.count;
          const idx = new Uint32Array(n);
          for (let i = 0; i < n; i++) idx[i] = i;
          geo.setIndex(new THREE.BufferAttribute(idx, 1));
        }
        if (!geo.attributes.normal) geo.computeVertexNormals();
        if (!geo.attributes.uv) {
          geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
        }
        b.geos.push(geo);
      });
    }
    // старые группы убираем со сцены и освобождаем их геометрии
    for (const pg of props) {
      root.remove(pg);
      pg.traverse((o) => { if (o.isMesh && o.geometry && !o.geometry.userData.disposed) { o.geometry.dispose(); o.geometry.userData.disposed = true; } });
    }
    props.length = 0;
    for (const b of buckets.values()) {
      if (!b.geos.length) continue;
      const merged = mergeGeos(b.geos);
      for (const gg of b.geos) gg.dispose();
      const m = new THREE.Mesh(merged, b.mat);
      m.castShadow = b.cast; m.receiveShadow = b.recv;
      m.frustumCulled = false;
      root.add(m);
      props.push(m);
    }
  }

  // ----- вода (anubis): отражение неба + бегущая рябь нормалей -----
  const waterTex = waterNormalTexture(256);
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x123a42, roughness: 0.12, metalness: 0.3,
    transparent: true, opacity: 0.76, clearcoat: 0.9, clearcoatRoughness: 0.1,
    envMapIntensity: 1.15, normalMap: waterTex, normalScale: new THREE.Vector2(0.55, 0.55),
  });
  ownMaterials.push(waterMat);
  for (const w of def.water || []) {
    const water = new THREE.Mesh(new THREE.PlaneGeometry(w.w, w.d), waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.set(w.x, 0.03, w.z);
    root.add(water);
  }

  // ----- лужи: отражение неба (env) + рябь от шагов -----
  // Точки выбираются детерминированно по клеткам в открытой зоне, вдали от пропсов,
  // чтобы лужи не наезжали на ящики и стены.
  const puddleTex = waterNormalTexture(128);
  puddleTex.repeat.set(1.5, 1.5);
  const puddleAlpha = puddleAlphaTexture(128, 7);
  puddleAlpha.repeat.set(1, 1);
  const puddleMat = new THREE.MeshPhysicalMaterial({
    color: 0x16323a, roughness: 0.03, metalness: 0.25,
    transparent: true, opacity: 0.82, alphaMap: puddleAlpha, alphaTest: 0.02,
    clearcoat: 1.0, clearcoatRoughness: 0.02,
    envMapIntensity: 2.2, normalMap: puddleTex, normalScale: new THREE.Vector2(0.14, 0.14),
    depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  ownMaterials.push(puddleMat);
  // плоскость 2×2: UV 0..1 ложатся на альфа-карту органичной формы
  const puddleGeo = new THREE.PlaneGeometry(2, 2);
  puddleGeo.rotateX(-Math.PI / 2);
  const puddles = [];
  {
    // фиксированный набор клеток для каждой карты (в открытых проходах, не у стен)
    const want = def.id === 'anubis'
      ? [[-3, -19], [9, -19], [-11, -15], [1, -15], [17, -23], [-3, -7], [13, 21], [-19, 21]]
      : [[1, -19], [-7, -15], [17, -23], [-15, -23], [21, -23], [25, 5], [-12, 9], [25, -12]];
    for (const [x, z] of want) {
      // клетка должна быть открытой и не занятой пропсом
      if (!grid.openAt(x, z)) continue;
      let blocked = false;
      for (const c of colliders) {
        if (Math.abs(x - c.x) < (c.hw || 0) + 1.1 && Math.abs(z - c.z) < (c.hd || 0) + 1.1) { blocked = true; break; }
      }
      if (blocked) continue;
      const r = 1.35 + ((Math.abs(Math.round(x * 7 + z * 13)) % 5) * 0.14);
      const m = new THREE.Mesh(puddleGeo, puddleMat);
      m.position.set(x, 0.018, z);
      m.scale.set(r, 1, r * 0.86);
      m.rotation.y = (Math.abs(Math.round(x * 3 + z * 5)) % 6) * 0.5;
      m.receiveShadow = false;
      root.add(m);
      puddles.push({ x, z, r: r * 0.7 });
    }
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

  // ----- дома над стенами: связные кварталы, а не случайные коробки -----
  // Высота задаётся гладким полем шума и квантуется по уровням: соседние
  // клетки попадают в один «дом» (одинаковая высота), поэтому сверху видно
  // ступенчатые кварталы с черепичными крышами, окнами и ставнями.
  {
    const isAn = def.id === 'anubis';
    const houseMat = plasterMaterial({ seed: isAn ? 41 : 17, base: isAn ? [0.82, 0.72, 0.54] : [0.88, 0.76, 0.60], repeat: [1, 1] });
    const roofMat = new THREE.MeshStandardMaterial({ color: isAn ? 0xa8916c : 0xa04c34, roughness: 0.9, metalness: 0.02 });
    const winMat = new THREE.MeshStandardMaterial({ color: 0x14181c, roughness: 0.3, metalness: 0.3 });
    const frameMat = new THREE.MeshStandardMaterial({ color: isAn ? 0xcdb78c : 0xe2d6bd, roughness: 0.8, metalness: 0.02 });
    const shutterMat = new THREE.MeshStandardMaterial({ color: isAn ? 0x6a5236 : 0x2f5a48, roughness: 0.85, metalness: 0.02 });
    const chimneyMat = new THREE.MeshStandardMaterial({ color: isAn ? 0xa08a66 : 0xbfa688, roughness: 0.9, metalness: 0.02 });

    const hash2 = (a, b) => {
      let n = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ (isAn ? 0x9e3779b9 : 0x1234567);
      n = Math.imul(n ^ (n >>> 13), 1274126177);
      return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
    };
    const vnoise = (x, z) => {
      const x0 = Math.floor(x), z0 = Math.floor(z), fx = x - x0, fz = z - z0;
      const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
      const a = hash2(x0, z0), b = hash2(x0 + 1, z0), c = hash2(x0, z0 + 1), d = hash2(x0 + 1, z0 + 1);
      const top = a + (b - a) * sx, bot = c + (d - c) * sx;
      return top + (bot - top) * sz;
    };

    const houseGeos = [], roofGeos = [], parapetGeos = [], frameGeos = [], winGeos = [], shutterGeos = [], chimneyGeos = [];
    const lvl = new Int8Array(N * N);
    const extra = new Float32Array(N * N);
    const oh = isAn ? 31.7 : 3.7, oz = isAn ? 11.3 : 1.9;
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        if (grid.isOpen(i, j)) continue;
        const v = vnoise(i * 0.19 + oh, j * 0.19 + oz) * 0.84 + vnoise(i * 0.52 + oh, j * 0.52 + oz) * 0.16;
        const L = Math.max(0, Math.min(4, Math.floor(v * 5.0)));
        lvl[j * N + i] = L;
        extra[j * N + i] = 0.55 + L * 1.12;
      }
    }
    const box = (w, h, d, x, y, z) => {
      const bg = new THREE.BoxGeometry(w, h, d);
      bg.translate(x, y, z);
      return bg;
    };
    // развёрнутый «фасадный» бокс: для грани, смотрящей вдоль dx/dz
    const faceBox = (alongX, len, hgt, thick, fx, y, fz, n) => {
      // n — нормаль наружу (dx,dz)
      const ox = n[0] * 0.0, oz2 = n[1] * 0.0;
      const x = fx + n[0] * 0.03 + ox, z = fz + n[1] * 0.03 + oz2;
      return alongX ? box(thick, hgt, len, x, y, z) : box(len, hgt, thick, x, y, z);
    };
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        if (grid.isOpen(i, j)) continue;
        const cx = grid.cellCenter(i), cz = grid.cellCenter(j);
        const ex = extra[j * N + i];
        const L = lvl[j * N + i];
        const baseY = WALL_H - 0.12;
        const topW = WALL_H + ex;
        // масса дома
        houseGeos.push(box(CELL, ex + 0.12, CELL, cx, baseY + (ex + 0.12) / 2, cz));
        // крыша-плита с небольшим свесом
        if (!isAn) {
          roofGeos.push(box(CELL + 0.08, 0.14, CELL + 0.08, cx, topW + 0.04, cz));
        } else {
          // плоская крыша-терраса + парапет по краям, где сосед ниже или там проход
          roofGeos.push(box(CELL, 0.1, CELL, cx, topW + 0.0, cz));
          const nb = [[-1, 0], [1, 0], [0, -1], [0, 1]];
          for (const [dx, dz] of nb) {
            const ni = i + dx, nj = j + dz;
            let low = true;
            if (ni >= 0 && nj >= 0 && ni < N && nj < N && !grid.isOpen(ni, nj)) low = extra[nj * N + ni] < ex - 0.01;
            if (!low) continue;
            const px = cx + dx * (CELL / 2 - 0.09), pz = cz + dz * (CELL / 2 - 0.09);
            parapetGeos.push(dx !== 0 ? box(0.18, 0.3, CELL, px, topW + 0.2, pz) : box(CELL, 0.3, 0.18, px, topW + 0.2, pz));
          }
        }
        // черепичная крыша-шатёр на ровных площадках 2x2 (только dust2)
        if (!isAn && (i & 1) === 0 && (j & 1) === 0 && i + 1 < N && j + 1 < N) {
          const c = [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]];
          let ok = true, L2 = -1;
          for (const [ci, cj] of c) {
            if (grid.isOpen(ci, cj)) { ok = false; break; }
            const ll = lvl[cj * N + ci];
            if (L2 < 0) L2 = ll; else if (ll !== L2) { ok = false; break; }
          }
          if (ok && L2 >= 1 && hash2(i * 3 + 11, j * 3 + 7) > 0.42) {
            const t = extra[j * N + i];
            const cap = new THREE.ConeGeometry(3.02, 1.25, 4);
            cap.rotateY(Math.PI / 4);
            cap.translate(cx + 1, WALL_H + t + 0.14 + 0.62, cz + 1);
            roofGeos.push(cap);
          }
        }
        // дымоходы
        if (!isAn && hash2(i * 7 + 3, j * 7 + 5) > 0.86) {
          const ox = (hash2(i, j + 9) - 0.5) * 0.9, oz2 = (hash2(i + 5, j) - 0.5) * 0.9;
          chimneyGeos.push(box(0.36, 0.85, 0.36, cx + ox, topW + 0.14 + 0.42, cz + oz2));
          chimneyGeos.push(box(0.48, 0.1, 0.48, cx + ox, topW + 0.14 + 0.9, cz + oz2));
        }
        // окна на фасадах, смотрящих в открытую часть карты
        for (const [dx, dz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
          const ni = i + dx, nj = j + dz;
          if (ni < 0 || nj < 0 || ni >= N || nj >= N || !grid.isOpen(ni, nj)) continue;
          const fx = cx + dx * (CELL / 2), fz = cz + dz * (CELL / 2);
          const alongX = dx !== 0; // грань лежит в плоскости X=const → тянется вдоль Z
          // нижний ряд — на стене над вывесками/баннерами
          // (верхняя кромка стены 4.6, карниз начинается с 4.39)
          const addWindow = (y, wW, wH) => {
            frameGeos.push(faceBox(alongX, wW + 0.12, wH + 0.12, 0.07, fx, y, fz, [dx, dz]));
            winGeos.push(faceBox(alongX, wW, wH, 0.05, fx + dx * 0.025, y, fz + dz * 0.025, [dx, dz]));
            const off = wW / 2 + 0.15;
            for (const s of [-1, 1]) {
              if (alongX) shutterGeos.push(faceBox(true, 0.24, wH + 0.04, 0.05, fx + dx * 0.05, y, fz + s * off, [dx, dz]));
              else shutterGeos.push(faceBox(false, 0.24, wH + 0.04, 0.05, fx + s * off, y, fz + dz * 0.05, [dx, dz]));
            }
            // подоконник
            frameGeos.push(alongX
              ? box(0.16, 0.06, wW + 0.36, fx + dx * 0.07, y - wH / 2 - 0.07, fz)
              : box(wW + 0.36, 0.06, 0.16, fx, y - wH / 2 - 0.07, fz + dz * 0.07));
          };
          addWindow(4.03, 0.6, 0.66);
          if (ex >= 1.7) addWindow(WALL_H + ex * 0.55, 0.68, 0.8);
        }
      }
    }

    // колокольни в двух углах карты — узнаваемый силуэт старого города
    const towerGeos = [], towerRoofGeos = [], towerWinGeos = [];
    const towers = [[40, -40], [-40, 40]];
    for (const [tx, tz] of towers) {
      towerGeos.push(box(3.0, 10.2, 3.0, tx, 5.1, tz));
      towerGeos.push(box(3.4, 0.34, 3.4, tx, 7.5, tz));
      towerGeos.push(box(3.5, 0.4, 3.5, tx, 10.2, tz));
      // звонница: тёмные проёмы с четырёх сторон
      for (const [dx, dz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const ox = tx + dx * 1.52, oz2 = tz + dz * 1.52;
        towerWinGeos.push(dx !== 0 ? box(0.06, 1.25, 1.05, ox, 8.85, oz2) : box(1.05, 1.25, 0.06, ox, 8.85, oz2));
      }
      const cap = new THREE.ConeGeometry(2.45, 2.5, 4);
      cap.rotateY(Math.PI / 4);
      cap.translate(tx, 10.4 + 1.25, tz);
      towerRoofGeos.push(cap);
      const knob = new THREE.SphereGeometry(0.2, 10, 8);
      knob.translate(tx, 10.4 + 2.55, tz);
      towerRoofGeos.push(knob);
    }

    const addMerged = (geos, mat, shadow, tile = 4) => {
      if (!geos.length) return;
      for (const gg of geos) worldUV(gg, tile);
      const merged = mergeGeos(geos);
      for (const gg of geos) gg.dispose();
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = shadow;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      root.add(mesh);
    };
    addMerged(houseGeos, houseMat, true, 4);
    addMerged(roofGeos, roofMat, true, 2);
    addMerged(parapetGeos, roofMat, false, 2);
    addMerged(frameGeos, frameMat, false, 1);
    addMerged(winGeos, winMat, false, 1);
    addMerged(shutterGeos, shutterMat, false, 1);
    addMerged(chimneyGeos, chimneyMat, false, 1);
    addMerged(towerGeos, houseMat, true, 4);
    addMerged(towerWinGeos, winMat, false, 1);
    addMerged(towerRoofGeos, roofMat, true, 2);
    ownMaterials.push(houseMat, roofMat, winMat, frameMat, shutterMat, chimneyMat);
  }

  // ----- свет -----
  const hemi = new THREE.HemisphereLight(0xbcd6ff, 0x9c7f52, 1.15);
  root.add(hemi);

  const sun = new THREE.DirectionalLight(def.sky.sun, 3.1);
  sun.position.set(def.sky.sunDir[0] * 60, def.sky.sunDir[1] * 60, def.sky.sunDir[2] * 60);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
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

  grid.setColliders(colliders);

  // обновление воды и луж: бегущая рябь нормалей + следы на лужах от шагов
  const rippleGeo = new THREE.RingGeometry(0.72, 1, 24);
  rippleGeo.rotateX(-Math.PI / 2);
  const mapApi = {
    grid, root, colliders, spawn, def, sun, sky, dust, props, ownMaterials,
    envTarget: envRT, envTexture: envRT.texture,
    spawnPoints: { t: spawn.t, ct: spawn.ct },
    puddles,
    // шаг в лужу → волна: пул колец, без new в кадре
    ripples: [],
    water: { tex: waterTex, mat: waterMat },
    puddleTex,
    splash(x, z) {
      for (const pd of puddles) {
        if (pd.splashCd && pd.splashCd > 0) continue;
        if (Math.hypot(x - pd.x, z - pd.z) < pd.r * 0.95) {
          pd.splashCd = 0.22;
          const ring = mapApi.ripples.find((r) => !r.on);
          if (ring) {
            ring.on = true; ring.t = 0; ring.dur = 0.9;
            ring.mesh.position.set(x, 0.035, z);
            ring.mesh.scale.setScalar(0.12);
            ring.mesh.visible = true;
          }
          return pd;
        }
      }
      return null;
    },
    update(dt) {
      // рябь нормалей: бегущая текстура — вода и лужи «живые»
      if (waterTex) {
        waterTex.offset.x = (waterTex.offset.x + dt * 0.018) % 1;
        waterTex.offset.y = (waterTex.offset.y + dt * 0.011) % 1;
      }
      if (puddleTex) {
        puddleTex.offset.x = (puddleTex.offset.x + dt * 0.008) % 1;
        puddleTex.offset.y = (puddleTex.offset.y - dt * 0.006 + 1) % 1;
      }
      for (const pd of puddles) if (pd.splashCd > 0) pd.splashCd -= dt;
      for (const r of mapApi.ripples) {
        if (!r.on) continue;
        r.t += dt;
        const k = 1 - r.t / r.dur;
        if (k <= 0) { r.on = false; r.mesh.visible = false; r.mesh.material.opacity = 0; continue; }
        r.mesh.scale.setScalar(0.12 + (1 - k) * 0.7);
        r.mesh.material.opacity = 0.55 * k;
      }
      if (mapApi._updateDoors) mapApi._updateDoors(dt);
    },
  };
  // пул колец (4 шт): у каждого свой материал — прозрачность затухает отдельно
  for (let i = 0; i < 4; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xbfe6ee, transparent: true, opacity: 0, depthWrite: false });
    mat.userData = { shared: true };
    const mesh = new THREE.Mesh(rippleGeo, mat);
    mesh.visible = false;
    mesh.frustumCulled = false;
    root.add(mesh);
    mapApi.ripples.push({ on: false, t: 0, dur: 0.9, mesh });
  }

  // ----- разбиваемое стекло: окна-бойницы + отдельные переборки -----
  // Каждое стекло: { id, x, y, z, hw, hd, alongZ, w, h, mesh, broken }
  // Стекло в окне: щель между подоконником и верхом; переборка — от пола до 2.6 м.
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x9fc8d8, roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.28,
    clearcoat: 1.0, clearcoatRoughness: 0.03, envMapIntensity: 1.8,
    side: THREE.DoubleSide, depthWrite: false,
  });
  ownMaterials.push(glassMat);
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x4a3a28, roughness: 0.75, metalness: 0.1 });
  ownMaterials.push(frameMat);
  const glass = [];
  const addGlass = (x, y, z, w, h, alongZ, rot, framed) => {
    const id = glass.length;
    const geo = new THREE.BoxGeometry(alongZ ? 0.06 : w, h, alongZ ? w : 0.06);
    const mesh = new THREE.Mesh(geo, glassMat);
    mesh.position.set(x, y, z);
    mesh.renderOrder = 2;
    root.add(mesh);
    if (framed) {
      // рама: стойки и перекладины — сразу в общий статичный меш не идёт, отдельные боксы
      const fg = [];
      const t = 0.12;
      const mk = (bw, bh, bd, bx, by, bz) => { const b = new THREE.BoxGeometry(bw, bh, bd); b.translate(bx, by, bz); return b; };
      if (alongZ) {
        fg.push(mk(t, h + 0.1, t, 0, 0, -w / 2), mk(t, h + 0.1, t, 0, 0, w / 2));
        fg.push(mk(t, t, w + 0.12, 0, h / 2, 0), mk(t, t, w + 0.12, 0, -h / 2, 0));
        fg.push(mk(t, t, w, 0, 0, 0));
      } else {
        fg.push(mk(t, h + 0.1, t, -w / 2, 0, 0), mk(t, h + 0.1, t, w / 2, 0, 0));
        fg.push(mk(w + 0.12, t, t, 0, h / 2, 0), mk(w + 0.12, t, t, 0, -h / 2, 0));
        fg.push(mk(w, t, t, 0, 0, 0));
      }
      const fm = mergeGeos(fg);
      for (const g of fg) g.dispose();
      const fmesh = new THREE.Mesh(fm, frameMat);
      fmesh.position.set(x, y, z);
      fmesh.castShadow = true;
      if (rot) fmesh.rotation.y = 0;
      root.add(fmesh);
      mesh.userData.frame = fmesh;
    }
    const rec = { id, x, z, y, w, h, alongZ, hw: alongZ ? 0.12 : w / 2, hd: alongZ ? w / 2 : 0.12, mesh, broken: false };
    glass.push(rec);
    mapApi.glass = glass;
    return rec;
  };
  // окна-бойницы (пропсы 'window'): стекло в щели
  for (const s of glassSpots) {
    addGlass(s.x, s.y, s.z, s.w, s.h, s.alongZ, s.rot, true);
  }
  // отдельные стеклянные переборки из def.props (t: 'glass'): от пола до 2.6
  for (const p of def.props || []) {
    if (p.t !== 'glass') continue;
    const alongZ = Math.abs(Math.sin(p.rot || 0)) > 0.5;
    const rec = addGlass(p.x, 1.32, p.z, p.w || 2.8, p.h || 2.5, alongZ, p.rot || 0, false);
    // связываем стекло с его коллайдером (коллайдер уже добавлен в цикле пропсов)
    for (const c of colliders) {
      if (c.glass && Math.abs(c.x - p.x) < 0.01 && Math.abs(c.z - p.z) < 0.01) c.glassRec = rec;
    }
  }
  // коллайдеры стёкол: переборки уже добавлены; окна-бойницы коллайдеров не требуют (щель и так между
  // нижним и верхним коллайдерами окна), но пуля должна знать, что попала в стекло — определяется по glass[].
  // При разбитии переборки коллайдер не убираем сразу: он помечается broken — пуля проходит (см. _raycastWalls).
  const glassById = new Map(glass.map((g) => [g.id, g]));
  mapApi.glassById = glassById;
  mapApi.glassHit = (x, y, z) => {
    // попала ли пуля/осколок в целое стекло (запас 0.2 по нормали: шаг луча 0.18)
    for (const g of glass) {
      if (g.broken) continue;
      if (Math.abs(y - g.y) > g.h / 2 + 0.05) continue;
      if (Math.abs(x - g.x) <= g.hw + 0.2 && Math.abs(z - g.z) <= g.hd + 0.2) return g;
    }
    return null;
  };
  mapApi.breakGlass = (g) => {
    if (!g || g.broken) return false;
    g.broken = true;
    if (g.mesh) {
      g.mesh.visible = false;
      if (g.mesh.userData.frame) g.mesh.userData.frame.visible = false;
    }
    // переборка: коллайдер помечаем пробитым (пули/движение сквозь)
    let hadCol = false;
    for (const c of colliders) {
      if (c.glass && Math.abs(c.x - g.x) < 0.01 && Math.abs(c.z - g.z) < 0.01) { c.broken = true; hadCol = true; }
    }
    // стекло выбыло — перестроить навигацию ботов (теперь можно ходить сквозь)
    if (hadCol) grid.invalidateNav();
    return true;
  };
  mapApi.restoreGlass = () => {
    let changed = false;
    for (const g of glass) {
      if (!g.broken) continue;
      g.broken = false;
      changed = true;
      if (g.mesh) {
        g.mesh.visible = true;
        if (g.mesh.userData.frame) g.mesh.userData.frame.visible = true;
      }
      for (const c of colliders) {
        if (c.glass && Math.abs(c.x - g.x) < 0.01 && Math.abs(c.z - g.z) < 0.01) c.broken = false;
      }
    }
    if (changed) grid.invalidateNav();
  };
  mapApi.syncGlass = (arr) => {
    // клиент: массив сломанных id со снапшота
    if (!arr) return;
    const broken = new Set(arr);
    let changed = false;
    for (const g of glass) {
      if (broken.has(g.id) && !g.broken) { g.broken = true; changed = true; if (g.mesh) { g.mesh.visible = false; if (g.mesh.userData.frame) g.mesh.userData.frame.visible = false; } for (const c of colliders) if (c.glass && Math.abs(c.x - g.x) < 0.01 && Math.abs(c.z - g.z) < 0.01) c.broken = true; }
      else if (!broken.has(g.id) && g.broken) { g.broken = false; changed = true; if (g.mesh) { g.mesh.visible = true; if (g.mesh.userData.frame) g.mesh.userData.frame.visible = true; } for (const c of colliders) if (c.glass && Math.abs(c.x - g.x) < 0.01 && Math.abs(c.z - g.z) < 0.01) c.broken = false; }
    }
    if (changed) grid.invalidateNav();
  };
  mapApi.brokenGlassIds = () => glass.filter((g) => g.broken).map((g) => g.id);

  // ----- открываемые двупольные двери в узких проёмах (~4 м) -----
  // Каждая дверь: коллайдер на весь проём (закрытая блокирует движение/пули/обзор,
  // открытая пропускается везде как разбитое стекло), створки на петлях у косяков.
  // Навигация двери не видит (они открываются автоматически при подходе пауна).
  const doors = [];
  const doorWoodMat = new THREE.MeshStandardMaterial({ color: 0x6b4a2c, roughness: 0.8, metalness: 0.08 });
  const doorBandMat = new THREE.MeshStandardMaterial({ color: 0x2c2a28, roughness: 0.55, metalness: 0.55 });
  ownMaterials.push(doorWoodMat, doorBandMat);
  const DOOR_H = 2.7;
  const addDoor = (s) => {
    const id = doors.length;
    const w = s.w, x = s.x, z = s.z, hw = w / 2;
    const len = (w - 0.44) / 2 - 0.02;
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    if (s.rot) g.rotation.y = s.rot;
    // рама: косяки и притолока
    g.add(mergedBoxMesh([
      [0.2, DOOR_H + 0.1, 0.32, -hw + 0.1, (DOOR_H + 0.1) / 2, 0],
      [0.2, DOOR_H + 0.1, 0.32, hw - 0.1, (DOOR_H + 0.1) / 2, 0],
      [w + 0.1, 0.24, 0.36, 0, DOOR_H + 0.02, 0],
    ], woodMat));
    // наддверная стена до верха стен (4.6 м): закрывает проём сверху и держит пули
    const hdrY0 = DOOR_H + 0.14, hdrH = WALL_H - hdrY0;
    if (hdrH > 0.05) {
      const hdr = mergedBoxMesh([[w + 0.1, hdrH, 0.34, 0, hdrY0 + hdrH / 2, 0]], stoneMat);
      g.add(hdr);
      colliders.push({ x, z, hw, hd: 0.17, h: WALL_H, y0: hdrY0, noWalk: true });
    }
    // створки: петли на внутренней кромке косяков
    const hingeL = -hw + 0.22, hingeR = hw - 0.22;
    const mkLeaf = (hingeX, dirX, maxDeg) => {
      // dirX = +1 (левая створка растёт от петли в +x), -1 (правая — в -x)
      const piv = new THREE.Group();
      piv.position.set(hingeX, 0, 0);
      // полотно: box от 0 до dirX*len вдоль x
      const geo = new THREE.BoxGeometry(len, DOOR_H - 0.06, 0.07);
      // вырезаем филёнки полосами: просто доски-накладки
      const leaf = new THREE.Mesh(geo, doorWoodMat);
      leaf.position.set(dirX * len / 2, (DOOR_H - 0.06) / 2 + 0.03, 0);
      leaf.castShadow = true; leaf.receiveShadow = true;
      piv.add(leaf);
      // поперечные железные полосы и ручка
      const bands = mergedBoxMesh([
        [len - 0.08, 0.1, 0.085, dirX * len / 2, 0.55, 0],
        [len - 0.08, 0.1, 0.085, dirX * len / 2, DOOR_H - 0.75, 0],
        [0.08, 0.26, 0.12, dirX * (len - 0.14), 1.05, 0],
      ], doorBandMat);
      piv.add(bands);
      // филёнка-рамка для читаемости (светлее)
      const panel = mergedBoxMesh([
        [len - 0.34, 0.07, 0.085, dirX * len / 2, 0.95, 0],
        [len - 0.34, 0.07, 0.085, dirX * len / 2, 1.85, 0],
        [0.07, 0.9, 0.085, dirX * (len / 2 - (len - 0.34) / 2 + 0.035), 1.4, 0],
        [0.07, 0.9, 0.085, dirX * (len / 2 + (len - 0.34) / 2 - 0.035), 1.4, 0],
      ], doorBandMat);
      piv.add(panel);
      g.add(piv);
      return { piv, hingeX, dirX, maxDeg, ang: 0 };
    };
    const leafL = mkLeaf(hingeL, 1, s.lmax || 90);
    const leafR = mkLeaf(hingeR, -1, s.rmax || 90);
    root.add(g);
    // коллайдер: на весь проём; закрытая дверь блокирует всё, открытая — пропускается
    const col = { x, z, hw, hd: 0.14, h: DOOR_H, door: true, open: false, id };
    colliders.push(col);
    const rec = {
      id, x, z, w, hw, hd: 0.14, h: DOOR_H, side: s.side || 1, rot: s.rot || 0,
      open: false, t: 0, hold: 0, col, group: g, leaves: [leafL, leafR], leafLen: len,
    };
    doors.push(rec);
    return rec;
  };
  for (const s of gateSpots) addDoor(s);
  const doorById = new Map(doors.map((d) => [d.id, d]));
  mapApi.doors = doors;
  mapApi.doorById = doorById;
  // Применить визуальное положение створок по прогрессу t (0 — закрыта, 1 — открыта)
  const applyDoorPose = (d) => {
    const k = d.t;
    // плавнее: ease-out
    const e = 1 - (1 - k) * (1 - k);
    for (const lf of d.leaves) {
      // closed: полотно вдоль X (угол 0). open: поворот вокруг Y в сторону side на maxDeg.
      // Для левой створки (dirX=+1): поворот вокруг Y на +side*angle переводит +x в сторону +z*side
      // (rotation.y положительный вращает +x к -z; поэтому знак: -side для dirX=+1, +side для dirX=-1)
      const ang = (lf.maxDeg * Math.PI / 180) * e;
      lf.ang = ang;
      lf.piv.rotation.y = (lf.dirX > 0 ? -d.side : d.side) * ang;
    }
  };
  mapApi.openDoor = (d, silent) => {
    if (!d || d.open) return false;
    d.open = true;
    d.col.open = true;
    applyDoorPose(d);
    return true;
  };
  mapApi.closeDoor = (d, silent) => {
    if (!d || !d.open) return false;
    d.open = false;
    d.col.open = false;
    applyDoorPose(d);
    return true;
  };
  mapApi.restoreDoors = () => {
    let changed = false;
    for (const d of doors) {
      d.hold = 0;
      if (d.open) { d.open = false; d.col.open = false; changed = true; }
      if (d.t !== 0) { d.t = 0; changed = true; }
      applyDoorPose(d);
    }
    return changed;
  };
  mapApi.syncDoors = (arr) => {
    // клиент: массив id открытых дверей со снапшота
    const openSet = new Set(arr || []);
    for (const d of doors) {
      const want = openSet.has(d.id);
      if (want !== d.open) { d.open = want; d.col.open = want; }
    }
  };
  mapApi.openDoorIds = () => { const out = []; for (const d of doors) if (d.open) out.push(d.id); return out; };
  mapApi.doorHit = (x, y, z) => {
    // попала ли пуля в закрытую дверь (запас по нормали 0.2: шаг луча 0.18)
    for (const d of doors) {
      if (d.open) continue;
      if (y > d.h + 0.05) continue;
      if (Math.abs(x - d.x) <= d.hw + 0.1 && Math.abs(z - d.z) <= 0.34) return d;
    }
    return null;
  };
  // анимация створок в map.update: t едет к цели open ? 1 : 0
  mapApi._updateDoors = (dt) => {
    for (const d of doors) {
      const target = d.open ? 1 : 0;
      if (d.t === target) continue;
      const sp = 5.5; // ~0.18 с на полное открытие
      if (d.t < target) d.t = Math.min(target, d.t + dt * sp);
      else d.t = Math.max(target, d.t - dt * sp);
      applyDoorPose(d);
    }
  };
  return mapApi;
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
