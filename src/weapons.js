// Арсенал «членов»: пистолеты, ПП, винтовки, снайперки, дробовики, пулемёт, гранаты.
// Модели процедурные: ствол-член, головка-дуло, яйца-рукоять.

import * as THREE from 'three';

// ---------------------------------------------------------------------------
//  Оружие
// ---------------------------------------------------------------------------
// slot: primary | secondary | knife | grenade
// price — цена в магазине (0 — стартовое)
// rate — секунд между выстрелами (60 / RPM), damage — база в тело,
// headMul/chestMul/stomachMul/legMul — зоны, armorPen — пробитие брони (CS2),
// killReward — награда за убийство (CS2: SMG $600, дробовик $900, AWP $100).
const P = 0;
export const WEAPONS = {
  knife: {
    key: 'knife', slot: 'knife', name: 'НОЖ-ЧЛЕН', short: 'НОЖ',
    price: 0, damage: 40, backstab: 180, rate: 0.45, range: 2.4, speed: 0, spread: 0,
    falloff: 0, pellets: 1, mag: 0, reserve: 0, reload: 0, kick: 0,
    moveSpeed: 1.0, armorPen: 0.85, headMul: 4.0, killReward: 1500, team: 'both',
  },
  glock: {
    key: 'glock', slot: 'secondary', name: 'ЧЛЕН-ГЛОК', short: 'ГЛОК',
    price: 200, damage: 30, rate: 0.15, range: 34, speed: 130, spread: 0.012,
    falloff: 0.55, pellets: 1, mag: 20, reserve: 120, reload: 2.1, kick: 0.9,
    moveSpeed: 1.0, armorPen: 0.47, headMul: 4.0, killReward: 300, team: 't', auto: false,
  },
  usp: {
    key: 'usp', slot: 'secondary', name: 'ЧЛЕН-USP', short: 'USP',
    price: 200, damage: 35, rate: 0.17, range: 38, speed: 135, spread: 0.010,
    falloff: 0.5, pellets: 1, mag: 12, reserve: 100, reload: 2.2, kick: 1.0,
    moveSpeed: 1.0, armorPen: 0.50, headMul: 4.0, killReward: 300, team: 'ct', auto: false,
  },
  p250: {
    key: 'p250', slot: 'secondary', name: 'ЧЛЕН-P250', short: 'P250',
    price: 300, damage: 35, rate: 0.15, range: 36, speed: 132, spread: 0.011,
    falloff: 0.48, pellets: 1, mag: 13, reserve: 90, reload: 2.0, kick: 1.1,
    moveSpeed: 1.0, armorPen: 0.64, headMul: 4.0, killReward: 300, team: 'both', auto: false,
  },
  tec9: {
    key: 'tec9', slot: 'secondary', name: 'ЧЛЕН-TEC9', short: 'TEC-9',
    price: 500, damage: 33, rate: 0.12, range: 30, speed: 128, spread: 0.016,
    falloff: 0.6, pellets: 1, mag: 18, reserve: 120, reload: 2.2, kick: 0.9,
    moveSpeed: 1.0, armorPen: 0.90, headMul: 4.0, killReward: 300, team: 't', auto: false,
  },
  fiveseven: {
    key: 'fiveseven', slot: 'secondary', name: 'ЧЛЕН-57', short: '5-7',
    price: 500, damage: 32, rate: 0.15, range: 36, speed: 132, spread: 0.010,
    falloff: 0.5, pellets: 1, mag: 20, reserve: 100, reload: 2.2, kick: 0.95,
    moveSpeed: 1.0, armorPen: 0.69, headMul: 4.0, killReward: 300, team: 'ct', auto: false,
  },
  deagle: {
    key: 'deagle', slot: 'secondary', name: 'ЧЛЕН-ДИГЛ', short: 'DEAGLE',
    price: 700, damage: 63, rate: 0.225, range: 48, speed: 150, spread: 0.008,
    falloff: 0.42, pellets: 1, mag: 7, reserve: 35, reload: 2.4, kick: 2.4,
    moveSpeed: 1.0, armorPen: 0.93, headMul: 4.0, killReward: 300, team: 'both', auto: false,
  },
  mp9: {
    key: 'mp9', slot: 'primary', name: 'ЧЛЕН-МП9', short: 'MP9',
    price: 1250, damage: 26, rate: 0.07, range: 28, speed: 118, spread: 0.020,
    falloff: 0.62, pellets: 1, mag: 30, reserve: 120, reload: 2.1, kick: 0.7,
    moveSpeed: 0.98, armorPen: 0.60, headMul: 4.0, killReward: 600, team: 'ct', auto: true,
  },
  mac10: {
    key: 'mac10', slot: 'primary', name: 'ЧЛЕН-МАК10', short: 'MAC-10',
    price: 1050, damage: 29, rate: 0.075, range: 26, speed: 116, spread: 0.024,
    falloff: 0.66, pellets: 1, mag: 30, reserve: 120, reload: 2.0, kick: 0.75,
    moveSpeed: 0.98, armorPen: 0.57, headMul: 4.0, killReward: 600, team: 't', auto: true,
  },
  ump: {
    key: 'ump', slot: 'primary', name: 'ЧЛЕН-УМП', short: 'UMP-45',
    price: 1200, damage: 35, rate: 0.09, range: 30, speed: 120, spread: 0.018,
    falloff: 0.6, pellets: 1, mag: 25, reserve: 100, reload: 2.2, kick: 0.95,
    moveSpeed: 0.97, armorPen: 0.65, headMul: 4.0, killReward: 600, team: 'both', auto: true,
  },
  bizon: {
    key: 'bizon', slot: 'primary', name: 'ЧЛЕН-БИЗОН', short: 'BIZON',
    price: 1400, damage: 27, rate: 0.08, range: 26, speed: 116, spread: 0.022,
    falloff: 0.66, pellets: 1, mag: 64, reserve: 120, reload: 2.4, kick: 0.62,
    moveSpeed: 0.98, armorPen: 0.50, headMul: 4.0, killReward: 600, team: 'both', auto: true,
  },
  galil: {
    key: 'galil', slot: 'primary', name: 'ЧЛЕН-ГАЛИЛ', short: 'GALIL',
    price: 1800, damage: 30, rate: 0.09, range: 44, speed: 142, spread: 0.014,
    falloff: 0.5, pellets: 1, mag: 35, reserve: 90, reload: 2.5, kick: 1.1,
    moveSpeed: 0.94, armorPen: 0.77, headMul: 4.0, killReward: 300, team: 't', auto: true,
  },
  famas: {
    key: 'famas', slot: 'primary', name: 'ЧЛЕН-ФАМАС', short: 'FAMAS',
    price: 2050, damage: 30, rate: 0.09, range: 44, speed: 142, spread: 0.013,
    falloff: 0.5, pellets: 1, mag: 25, reserve: 90, reload: 2.5, kick: 1.0,
    moveSpeed: 0.94, armorPen: 0.77, headMul: 4.0, killReward: 300, team: 'ct', auto: true,
  },
  ak47: {
    key: 'ak47', slot: 'primary', name: 'ЧЛЕН-АК47', short: 'AK-47',
    price: 2700, damage: 36, rate: 0.1, range: 52, speed: 148, spread: 0.012,
    falloff: 0.45, pellets: 1, mag: 30, reserve: 90, reload: 2.5, kick: 1.9,
    moveSpeed: 0.91, armorPen: 0.775, headMul: 4.0, killReward: 300, team: 't', auto: true,
  },
  m4a4: {
    key: 'm4a4', slot: 'primary', name: 'ЧЛЕН-М4', short: 'M4A4',
    price: 3100, damage: 33, rate: 0.09, range: 50, speed: 148, spread: 0.010,
    falloff: 0.45, pellets: 1, mag: 30, reserve: 90, reload: 2.4, kick: 1.4,
    moveSpeed: 0.92, armorPen: 0.70, headMul: 4.0, killReward: 300, team: 'ct', auto: true,
  },
  m4a1: {
    key: 'm4a1', slot: 'primary', name: 'ЧЛЕН-М4-С', short: 'M4A1-S',
    price: 2900, damage: 38, rate: 0.1, range: 50, speed: 148, spread: 0.009,
    falloff: 0.44, pellets: 1, mag: 20, reserve: 80, reload: 2.6, kick: 1.25,
    moveSpeed: 0.92, armorPen: 0.70, headMul: 4.0, killReward: 300, team: 'ct', auto: true,
  },
  sg553: {
    key: 'sg553', slot: 'primary', name: 'ЧЛЕН-SG553', short: 'SG553',
    price: 3000, damage: 30, rate: 0.11, range: 52, speed: 150, spread: 0.011,
    falloff: 0.44, pellets: 1, mag: 30, reserve: 90, reload: 2.6, kick: 1.5,
    moveSpeed: 0.9, armorPen: 0.77, headMul: 4.0, killReward: 300, team: 't', auto: true,
  },
  aug: {
    key: 'aug', slot: 'primary', name: 'ЧЛЕН-АУГ', short: 'AUG',
    price: 3300, damage: 28, rate: 0.09, range: 50, speed: 148, spread: 0.010,
    falloff: 0.44, pellets: 1, mag: 30, reserve: 90, reload: 2.6, kick: 1.3,
    moveSpeed: 0.9, armorPen: 0.90, headMul: 4.0, killReward: 300, team: 'ct', auto: true,
  },
  nova: {
    key: 'nova', slot: 'primary', name: 'ЧЛЕН-НОВА', short: 'NOVA',
    price: 1050, damage: 26, rate: 0.88, range: 14, speed: 110, spread: 0.075,
    falloff: 0.94, pellets: 9, mag: 8, reserve: 32, reload: 3.2, kick: 2.6,
    moveSpeed: 0.95, armorPen: 0.50, headMul: 2.4, killReward: 900, team: 'both', auto: false,
  },
  xm1014: {
    key: 'xm1014', slot: 'primary', name: 'ЧЛЕН-ХМ', short: 'XM1014',
    price: 2000, damage: 20, rate: 0.35, range: 16, speed: 112, spread: 0.08,
    falloff: 0.9, pellets: 8, mag: 7, reserve: 32, reload: 3.4, kick: 2.2,
    moveSpeed: 0.95, armorPen: 0.60, headMul: 2.4, killReward: 900, team: 'both', auto: false,
  },
  mag7: {
    key: 'mag7', slot: 'primary', name: 'ЧЛЕН-МАГ7', short: 'MAG-7',
    price: 1300, damage: 30, rate: 0.56, range: 12, speed: 110, spread: 0.085,
    falloff: 0.96, pellets: 8, mag: 5, reserve: 32, reload: 3.1, kick: 2.4,
    moveSpeed: 0.95, armorPen: 0.65, headMul: 2.4, killReward: 900, team: 'ct', auto: false,
  },
  sawedoff: {
    key: 'sawedoff', slot: 'primary', name: 'ЧЛЕН-ОБРЕЗ', short: 'SAWED',
    price: 1100, damage: 32, rate: 0.8, range: 10, speed: 108, spread: 0.09,
    falloff: 0.98, pellets: 8, mag: 7, reserve: 32, reload: 3.4, kick: 2.8,
    moveSpeed: 0.95, armorPen: 0.50, headMul: 2.4, killReward: 900, team: 't', auto: false,
  },
  awp: {
    key: 'awp', slot: 'primary', name: 'ЧЛЕН-АВП', short: 'AWP',
    price: 4750, damage: 115, rate: 1.46, range: 84, speed: 200, spread: 0.002,
    falloff: 0.02, pellets: 1, mag: 10, reserve: 30, reload: 3.6, kick: 4.2,
    moveSpeed: 0.78, armorPen: 0.975, headMul: 2.5, killReward: 100, team: 'both', auto: false, scope: true,
  },
  ssg08: {
    key: 'ssg08', slot: 'primary', name: 'ЧЛЕН-ССГ', short: 'SSG-08',
    price: 1700, damage: 88, rate: 1.25, range: 76, speed: 190, spread: 0.004,
    falloff: 0.04, pellets: 1, mag: 10, reserve: 30, reload: 3.0, kick: 2.6,
    moveSpeed: 0.86, armorPen: 0.85, headMul: 2.5, killReward: 300, team: 'both', auto: false, scope: true,
  },
  g3sg1: {
    key: 'g3sg1', slot: 'primary', name: 'ЧЛЕН-Г3', short: 'G3SG1',
    price: 5000, damage: 80, rate: 0.25, range: 72, speed: 180, spread: 0.006,
    falloff: 0.08, pellets: 1, mag: 20, reserve: 90, reload: 3.4, kick: 2.8,
    moveSpeed: 0.82, armorPen: 0.85, headMul: 2.5, killReward: 300, team: 't', auto: false, scope: true,
  },
  scar20: {
    key: 'scar20', slot: 'primary', name: 'ЧЛЕН-СКАР', short: 'SCAR-20',
    price: 5000, damage: 80, rate: 0.25, range: 72, speed: 180, spread: 0.006,
    falloff: 0.08, pellets: 1, mag: 20, reserve: 90, reload: 3.4, kick: 2.8,
    moveSpeed: 0.82, armorPen: 0.85, headMul: 2.5, killReward: 300, team: 'ct', auto: false, scope: true,
  },
  negev: {
    key: 'negev', slot: 'primary', name: 'ЧЛЕН-НЕГЕВ', short: 'NEGEV',
    price: 1700, damage: 35, rate: 0.075, range: 46, speed: 145, spread: 0.026,
    falloff: 0.5, pellets: 1, mag: 150, reserve: 150, reload: 5.2, kick: 1.2,
    moveSpeed: 0.82, armorPen: 0.80, headMul: 4.0, killReward: 300, team: 'both', auto: true,
  },
  m249: {
    key: 'm249', slot: 'primary', name: 'ЧЛЕН-М249', short: 'M249',
    price: 5200, damage: 32, rate: 0.08, range: 44, speed: 140, spread: 0.024,
    falloff: 0.52, pellets: 1, mag: 100, reserve: 200, reload: 5.6, kick: 1.4,
    moveSpeed: 0.8, armorPen: 0.80, headMul: 4.0, killReward: 300, team: 'both', auto: true,
  },
  // гранаты — реальные радиусы и тайминги CS2
  he: {
    key: 'he', slot: 'grenade', name: 'ГРАНАТА-ЧЛЕН', short: 'HE',
    price: 300, damage: 98, radius: 8.7, fuse: 1.6, speed: 24, gravity: 14,
    team: 'both', maxCarry: 1,
  },
  flash: {
    key: 'flash', slot: 'grenade', name: 'СЛЕПУН', short: 'FLASH',
    price: 200, damage: 0, radius: 9, fuse: 1.5, speed: 26, gravity: 14,
    blindTime: 5.1, team: 'both', maxCarry: 2,
  },
  smoke: {
    key: 'smoke', slot: 'grenade', name: 'ДЫМ-ЧЛЕН', short: 'SMOKE',
    price: 300, damage: 0, radius: 4.0, fuse: 1.4, speed: 24, gravity: 14,
    duration: 18, team: 'both', maxCarry: 1,
  },
  molotov: {
    key: 'molotov', slot: 'grenade', name: 'МОЛОТОВ', short: 'MOLOTOV',
    price: 400, damage: 0, radius: 3.5, fuse: 0, speed: 26, gravity: 14,
    duration: 12, dps: 18, team: 'both', maxCarry: 1,
  },
  // дека: не взрывается и не бьёт — 15 с «стреляет» фейками и отвлекает ботов
  decoy: {
    key: 'decoy', slot: 'grenade', name: 'ДЕКОЙ', short: 'DECOY',
    price: 50, damage: 0, radius: 0, fuse: 1.5, speed: 24, gravity: 14,
    duration: 15, team: 'both', maxCarry: 1,
  },
};

export const SHOP = {
  pistols: ['p250', 'tec9', 'fiveseven', 'deagle'],
  smgs: ['mac10', 'mp9', 'ump', 'bizon'],
  rifles: ['galil', 'famas', 'ak47', 'm4a4', 'm4a1', 'sg553', 'aug'],
  snipers: ['ssg08', 'awp', 'g3sg1', 'scar20'],
  heavy: ['nova', 'xm1014', 'mag7', 'sawedoff', 'negev', 'm249'],
  gear: ['armor', 'armorhelmet', 'defuser'],
  grenades: ['he', 'flash', 'smoke', 'molotov', 'decoy'],
};

export const GEAR = {
  armor: { key: 'armor', name: 'БРОНЯ', price: 650, kind: 'armor' },
  armorhelmet: { key: 'armorhelmet', name: 'БРОНЯ + ШЛЕМ', price: 1000, kind: 'armor' },
  defuser: { key: 'defuser', name: 'НАБОР САПЁРА', price: 400, kind: 'defuser', team: 'ct' },
};

// ---------------------------------------------------------------------------
//  Процедурные модели: у каждого ствола свой силуэт и своя палитра
// ---------------------------------------------------------------------------
function mat(color, rough = 0.55, metal = 0.1) {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
}

function skinMat(color = 0xc08d6f) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0.05 });
}

function steelMat(color = 0x2b2e34, rough = 0.38) {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.82 });
}

// kind: pistol | smg | rifle | shotgun | sniper | lmg
const GUNS = {
  glock:     { kind: 'pistol', len: 0.24, r: 0.033, body: 0x24272c, accent: 0x3d434b, mag: 0.15 },
  usp:       { kind: 'pistol', len: 0.24, r: 0.032, body: 0x2b2f35, accent: 0x4b535d, mag: 0.15, suppressor: 0.19 },
  p250:      { kind: 'pistol', len: 0.24, r: 0.035, body: 0x34383f, accent: 0x606875, mag: 0.16 },
  tec9:      { kind: 'pistol', len: 0.29, r: 0.029, body: 0x26292e, accent: 0x3a3f46, mag: 0.26, shroud: true, stock: 'wire' },
  fiveseven: { kind: 'pistol', len: 0.26, r: 0.032, body: 0x8d939b, accent: 0xbac0c8, mag: 0.16, metal: 0.65 },
  deagle:    { kind: 'pistol', len: 0.34, r: 0.042, body: 0xb4b8bf, accent: 0xd9b24a, mag: 0.18, big: true, gold: true, metal: 0.72 },

  mp9:       { kind: 'smg', len: 0.36, r: 0.034, body: 0x22252a, accent: 0x3a4048, stock: 'none', mag: 0.28, foregrip: true, rail: true },
  mac10:     { kind: 'smg', len: 0.30, r: 0.037, body: 0x1f2126, accent: 0x30353c, stock: 'wire', mag: 0.30, skin: 0xa97a5e },
  ump:       { kind: 'smg', len: 0.42, r: 0.036, body: 0x2b2e34, accent: 0x4a515a, stock: 'solid', mag: 0.34, foregrip: true },
  bizon:     { kind: 'smg', len: 0.42, r: 0.034, body: 0x30343a, accent: 0x4d555f, stock: 'skeleton', mag: 'drum' },

  galil:     { kind: 'rifle', len: 0.56, r: 0.036, body: 0x3a3d32, accent: 0x4c5040, stock: 'solid', mag: 0.34, magTilt: 0.18, handguard: true, wood: 0x5b4a34 },
  famas:     { kind: 'rifle', len: 0.54, r: 0.035, body: 0x33373e, accent: 0x4a5058, bullpup: true, mag: 0.32, handguard: true, carryHandle: true },
  ak47:      { kind: 'rifle', len: 0.62, r: 0.038, body: 0x2a2c30, accent: 0x3c4047, wood: 0x844f25, stock: 'wood', mag: 0.40, magTilt: 0.34, handguard: true, woodHG: true, gasTube: true, skin: 0xb07d60 },
  m4a4:      { kind: 'rifle', len: 0.62, r: 0.036, body: 0x2c3036, accent: 0x474e57, stock: 'telescopic', mag: 0.35, handguard: true, rail: true },
  m4a1:      { kind: 'rifle', len: 0.60, r: 0.035, body: 0x2a2e34, accent: 0x454c55, stock: 'telescopic', mag: 0.33, handguard: true, rail: true, suppressor: 0.24, carryHandle: true },
  sg553:     { kind: 'rifle', len: 0.60, r: 0.036, body: 0x2e3138, accent: 0x474d56, stock: 'solid', mag: 0.34, handguard: true, scope: true, rail: true },
  aug:       { kind: 'rifle', len: 0.56, r: 0.037, body: 0x33383f, accent: 0x4d555f, bullpup: true, mag: 0.34, handguard: true, scope: true },

  nova:      { kind: 'shotgun', len: 0.68, r: 0.046, body: 0x3a2a1c, accent: 0x5a4128, wood: 0x6b4526, stock: 'wood', pump: true, skin: 0xa87458 },
  xm1014:    { kind: 'shotgun', len: 0.66, r: 0.045, body: 0x24272c, accent: 0x3c424a, stock: 'solid', mag: 0.32, semi: true },
  mag7:      { kind: 'shotgun', len: 0.50, r: 0.046, body: 0x2a2d33, accent: 0x41474f, stock: 'solid', mag: 0.26, semi: true },
  sawedoff:  { kind: 'shotgun', len: 0.34, r: 0.047, body: 0x4a3a2a, accent: 0x6a5236, wood: 0x70492a, pump: false, short: true, skin: 0xa87458 },

  ssg08:     { kind: 'sniper', len: 0.74, r: 0.030, body: 0x33382e, accent: 0x4a5140, wood: 0x4a4a34, stock: 'solid', mag: 0.22, scope: true, bolt: true },
  awp:       { kind: 'sniper', len: 0.82, r: 0.034, body: 0x2b3430, accent: 0x3f4a42, wood: 0x3f4a3a, stock: 'solid', mag: 0.24, scope: true, bolt: true, bipod: true, brake: true },
  g3sg1:     { kind: 'sniper', len: 0.70, r: 0.034, body: 0x26292e, accent: 0x3b4048, stock: 'solid', mag: 0.36, scope: true, brake: true },
  scar20:    { kind: 'sniper', len: 0.72, r: 0.035, body: 0x8a7a52, accent: 0x4a4436, stock: 'solid', mag: 0.36, scope: true, brake: true, skin: 0xb58466 },

  negev:     { kind: 'lmg', len: 0.70, r: 0.044, body: 0x2a2c30, accent: 0x454b53, stock: 'solid', mag: 0.44, bipod: true, carryHandle: true, belt: true },
  m249:      { kind: 'lmg', len: 0.74, r: 0.045, body: 0x33363b, accent: 0x4f565f, stock: 'solid', mag: 0.46, bipod: true, carryHandle: true, belt: true, skin: 0xb58466 },
};

function buildGunModel(key, forView) {
  const W = WEAPONS[key];
  const g = new THREE.Group();
  if (!W) return g;

  if (W.slot === 'knife') {
    const skin = skinMat(0xd6a17c);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.036, 0.3, 12), skin);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = -0.1;
    g.add(shaft);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 12), skinMat(0xb8875f));
    tip.rotation.x = -Math.PI / 2;
    tip.position.z = -0.32;
    g.add(tip);
    const guard = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 8, 16), steelMat());
    guard.position.z = 0.05;
    g.add(guard);
    if (forView) addHands(g, skin, 0.03, 0.3, 'knife');
    return g;
  }
  if (W.slot === 'grenade') {
    const col = key === 'flash' ? 0x9aa4ae : key === 'smoke' ? 0x55605a : key === 'molotov' ? 0x9a4a22 : key === 'decoy' ? 0xb9a23a : 0x4a5a3a;
    const skin = skinMat(col);
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), skin);
    body.scale.set(1, 1.25, 1);
    g.add(body);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.030, 0.05, 10), steelMat(0x555));
    cap.position.y = 0.11;
    g.add(cap);
    const pin = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.008, 6, 12), steelMat(0x888));
    pin.position.set(0.045, 0.11, 0);
    g.add(pin);
    if (forView) addHands(g, skinMat(0xc08d6f), 0.06, 0.18, 'grenade');
    return g;
  }

  const C = GUNS[key] || { kind: 'rifle', len: 0.56, r: 0.036, body: 0x2a2d33, accent: 0x3c424a };
  const L = C.len, R = C.r;
  const kind = C.kind;

  const steel = steelMat(C.body, 0.42);
  steel.metalness = C.metal ?? 0.42;
  steel.color.setHex(C.body);
  const accent = mat(C.accent ?? 0x3c424a, C.gold ? 0.28 : 0.46, C.gold ? 0.85 : 0.55);
  const dark = mat(0x15171b, 0.72, 0.15);
  const wood = mat(C.wood ?? 0x6a4426, 0.62, 0.04);
  const skinCol = C.skin ?? 0xc08d6f;
  const skin = skinMat(skinCol);
  const skinDark = skinMat(new THREE.Color(skinCol).multiplyScalar(0.78).getHex());
  const lensMat = new THREE.MeshStandardMaterial({ color: 0x2ac4ff, emissive: 0x1a6a9a, emissiveIntensity: 0.9, roughness: 0.15, metalness: 0.3 });

  // --- ствол-«член»: общий мотив для всех стволов, но толщина/длина/цвет свои ---
  const shaftLen = kind === 'pistol' ? L * 0.82 : L * 0.9;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.9, R, shaftLen, 16), skin);
  shaft.rotation.x = Math.PI / 2;
  shaft.position.z = -shaftLen / 2 + (kind === 'pistol' ? 0.04 : 0.0);
  g.add(shaft);
  const frontZ = -shaftLen + (kind === 'pistol' ? 0.04 : 0.0);
  const glans = new THREE.Mesh(new THREE.SphereGeometry(R * 1.5, 18, 14), skin);
  glans.scale.set(1, 1, 0.95);
  glans.position.z = frontZ - R * 0.35;
  g.add(glans);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(R * 1.18, R * 0.2, 8, 20), skinDark);
  rim.position.z = frontZ + R * 0.12;
  g.add(rim);
  const bore = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.45, R * 0.38, 0.02, 12), dark);
  bore.rotation.x = Math.PI / 2;
  bore.position.z = frontZ - R * 1.78;
  g.add(bore);

  // «яйца» под стволом у рукояти — узнаваемый мотив
  for (const side of [-1, 1]) {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(R * 1.12, 14, 12), skinDark);
    ball.scale.set(1, 0.88, 1.25);
    ball.position.set(side * R * 0.72, -R * 0.95, R * 0.55);
    g.add(ball);
  }

  const add = (geo, material, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    g.add(m);
    return m;
  };

  // --- рукоять и спусковая скоба (есть у всех) ---
  const gripLen = kind === 'pistol' ? R * 2.7 : R * 2.2;
  add(new THREE.BoxGeometry(R * 1.15, gripLen, R * 1.35), dark, 0, -gripLen * 0.42, R * 0.5, -0.24);
  add(new THREE.BoxGeometry(R * 0.3, R * 0.7, R * 0.9), steel, 0, -R * 1.25, -R * 0.2);

  // ============================ ПИСТОЛЕТЫ ============================
  if (kind === 'pistol') {
    // затвор
    const slide = add(new THREE.BoxGeometry(R * 1.72, R * 0.92, L * 0.98), accent, 0, R * 0.92, -L * 0.44);
    slide.name = 'slide';
    // насечки на затворе
    for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(R * 1.76, R * 0.5, R * 0.12), dark, 0, R * 0.95, L * 0.02 + i * R * 0.32);
    // целик и мушка
    add(new THREE.BoxGeometry(R * 0.95, R * 0.28, R * 0.28), dark, 0, R * 1.52, L * 0.0);
    add(new THREE.BoxGeometry(R * 0.3, R * 0.3, R * 0.34), dark, 0, R * 1.52, -L * 0.86);
    // магазин в рукояти
    add(new THREE.BoxGeometry(R * 0.9, R * (C.mag || 0.15) * 0.85, R * 1.05), steel, 0, -gripLen * 0.86, R * 0.42, -0.24);
    // выбрасыватель
    add(new THREE.BoxGeometry(R * 0.3, R * 0.36, R * 1.1), dark, R * 0.86, R * 0.95, -L * 0.42);
    if (C.suppressor) {
      const sup = add(new THREE.CylinderGeometry(R * 0.92, R * 0.92, C.suppressor, 16), dark, 0, 0, frontZ - R * 1.4 - C.suppressor / 2);
      sup.rotation.x = Math.PI / 2;
    }
    if (C.shroud) {
      // вентилируемый кожух TEC-9
      add(new THREE.BoxGeometry(R * 1.5, R * 1.25, L * 0.5), steel, 0, R * 0.35, -L * 0.42);
      for (let i = 0; i < 5; i++) {
        add(new THREE.BoxGeometry(R * 1.56, R * 0.22, R * 0.2), dark, 0, R * 0.38, -L * 0.24 - i * R * 0.72);
      }
    }
    if (C.stock === 'wire') {
      // складной проволочный приклад
      add(new THREE.CylinderGeometry(R * 0.16, R * 0.16, R * 4.4, 6), steel, 0, R * 1.15, -L * 0.2);
      for (const s of [-1, 1]) {
        const rod = add(new THREE.CylinderGeometry(R * 0.14, R * 0.14, R * 5.0, 6), steel, s * R * 0.6, 0, -L * 0.1);
        rod.rotation.x = Math.PI / 2;
        rod.rotation.z = s * 0.25;
      }
    }
    if (C.big) {
      // массивный ствол Desert Eagle + верхняя планка
      add(new THREE.BoxGeometry(R * 0.9, R * 0.35, L * 0.6), steel, 0, R * 1.55, -L * 0.42);
      add(new THREE.CylinderGeometry(R * 0.55, R * 0.55, L * 0.5, 12), accent, 0, R * 0.75, -L * 0.55, Math.PI / 2);
    }
  }

  // ============================ ПП ============================
  if (kind === 'smg') {
    // коробчатый ресивер
    add(new THREE.BoxGeometry(R * 1.85, R * 1.75, L * 0.38), steel, 0, R * 0.5, -L * 0.06);
    add(new THREE.BoxGeometry(R * 1.3, R * 0.42, L * 0.5), accent, 0, R * 1.48, -L * 0.28);
    // длинный ствол вперёд
    add(new THREE.CylinderGeometry(R * 0.55, R * 0.55, L * 0.34, 12), steel, 0, R * 0.35, -L * 0.62, Math.PI / 2);
    // экстрактор
    add(new THREE.BoxGeometry(R * 0.35, R * 0.4, R * 1.3), dark, R * 0.9, R * 0.65, -L * 0.2);
    // магазин
    if (C.mag === 'drum') {
      const drum = add(new THREE.CylinderGeometry(R * 1.9, R * 1.9, R * 1.5, 16), steel, 0, -R * 1.15, -L * 0.12);
      drum.rotation.z = Math.PI / 2;
      add(new THREE.CylinderGeometry(R * 0.5, R * 0.5, R * 1.6, 10), dark, 0, -R * 1.15, -L * 0.12, 0, 0, Math.PI / 2);
    } else {
      const ml = C.mag || 0.3;
      add(new THREE.BoxGeometry(R * 1.05, R * ml * 2.0, R * 1.3), steel, 0, -R * (ml * 0.9 + 0.5), -L * 0.08, 0.08);
      add(new THREE.BoxGeometry(R * 1.15, R * 0.22, R * 1.4), dark, 0, -R * (ml * 1.9 + 0.55), -L * 0.08 - R * 0.1, 0.08);
    }
    if (C.foregrip) {
      add(new THREE.BoxGeometry(R * 0.8, R * 1.9, R * 0.9), dark, 0, -R * 0.75, -L * 0.44, 0.12);
    }
    if (C.stock === 'solid' || C.stock === 'skeleton') {
      add(new THREE.BoxGeometry(R * 1.15, R * 1.5, L * 0.30), C.stock === 'skeleton' ? accent : dark, 0, R * 0.35, L * 0.36);
      add(new THREE.BoxGeometry(R * 1.35, R * 2.0, R * 0.45), dark, 0, R * 0.05, L * 0.52);
      if (C.stock === 'skeleton') add(new THREE.BoxGeometry(R * 0.9, R * 0.5, L * 0.24), dark, 0, R * 0.35, L * 0.36);
    } else if (C.stock === 'wire') {
      // проволочный приклад
      const rod = add(new THREE.BoxGeometry(R * 0.16, R * 0.16, L * 0.42), steel, 0, R * 0.85, L * 0.36);
      add(new THREE.BoxGeometry(R * 0.16, R * 1.7, R * 0.16), steel, 0, R * 0.15, L * 0.56);
      add(new THREE.BoxGeometry(R * 1.0, R * 1.6, R * 0.22), dark, 0, R * 0.15, L * 0.58);
      rod.position.y = R * 0.9;
    }
    if (C.rail) add(new THREE.BoxGeometry(R * 0.8, R * 0.26, L * 0.34), dark, 0, R * 1.82, -L * 0.28);
  }

  // ============================ ВИНТОВКИ ============================
  if (kind === 'rifle') {
    const recLen = L * 0.30;
    // ресивер
    add(new THREE.BoxGeometry(R * 1.85, R * 1.75, recLen), steel, 0, R * 0.5, -L * 0.02);
    // крышка ресивера / планка
    add(new THREE.BoxGeometry(R * 1.25, R * 0.42, recLen * 0.9), accent, 0, R * 1.52, -L * 0.02);
    // выбрасыватель + гильза
    add(new THREE.BoxGeometry(R * 0.35, R * 0.42, R * 1.2), dark, R * 0.9, R * 0.65, -L * 0.04);
    // цевьё
    if (C.woodHG) {
      add(new THREE.BoxGeometry(R * 1.6, R * 1.4, L * 0.34), wood, 0, R * 0.35, -L * 0.40);
      add(new THREE.BoxGeometry(R * 1.35, R * 0.5, L * 0.3), wood, 0, R * 1.05, -L * 0.40);
    } else if (C.handguard) {
      const hg = add(new THREE.CylinderGeometry(R * 1.22, R * 1.22, L * 0.34, 12), accent, 0, R * 0.42, -L * 0.40);
      hg.rotation.x = Math.PI / 2;
      for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(R * 2.5, R * 0.16, R * 0.22), dark, 0, R * 0.42, -L * 0.28 - i * R * 1.1);
    }
    if (C.gasTube) {
      add(new THREE.CylinderGeometry(R * 0.28, R * 0.28, L * 0.42, 8), steel, 0, R * 1.35, -L * 0.42, Math.PI / 2);
    }
    // ствол впереди цевья
    add(new THREE.CylinderGeometry(R * 0.5, R * 0.5, L * 0.24, 12), steel, 0, R * 0.25, -L * 0.72, Math.PI / 2);
    add(new THREE.BoxGeometry(R * 0.34, R * 1.15, R * 0.34), dark, 0, R * 1.05, -L * 0.86);
    // магазин
    const ml = C.mag || 0.33;
    const tilt = C.magTilt ?? 0.12;
    if (C.bullpup) {
      // магазин позади рукояти
      add(new THREE.BoxGeometry(R * 1.05, R * ml * 1.6, R * 1.35), steel, 0, -R * (ml * 0.75 + 0.35), L * 0.30, tilt);
      add(new THREE.BoxGeometry(R * 1.15, R * 0.2, R * 1.45), dark, 0, -R * (ml * 1.55 + 0.35), L * 0.30 - R * 0.15, tilt);
    } else {
      add(new THREE.BoxGeometry(R * 1.05, R * ml * 1.75, R * 1.3), steel, 0, -R * (ml * 0.78 + 0.45), -L * 0.08, tilt);
      add(new THREE.BoxGeometry(R * 1.15, R * 0.22, R * 1.4), dark, 0, -R * (ml * 1.72 + 0.5), -L * 0.08 - R * 0.22, tilt);
    }
    // приклад
    if (C.stock === 'wood') {
      add(new THREE.BoxGeometry(R * 1.5, R * 1.7, L * 0.32), wood, 0, R * 0.05, L * 0.30, 0.08);
      add(new THREE.BoxGeometry(R * 1.6, R * 2.0, R * 0.4), dark, 0, -R * 0.1, L * 0.48, 0.08);
    } else if (C.stock === 'telescopic') {
      add(new THREE.CylinderGeometry(R * 0.62, R * 0.62, L * 0.26, 10), accent, 0, R * 0.45, L * 0.22, Math.PI / 2);
      add(new THREE.BoxGeometry(R * 1.4, R * 2.0, R * 0.42), dark, 0, R * 0.0, L * 0.42, 0.08);
    } else if (C.stock === 'solid') {
      add(new THREE.BoxGeometry(R * 1.3, R * 1.6, L * 0.28), accent, 0, R * 0.25, L * 0.27);
      add(new THREE.BoxGeometry(R * 1.42, R * 2.0, R * 0.42), dark, 0, R * 0.0, L * 0.44);
    } else if (!C.bullpup) {
      add(new THREE.BoxGeometry(R * 1.25, R * 1.5, L * 0.26), dark, 0, R * 0.25, L * 0.26);
    }
    if (C.bullpup) {
      // бычья компоновка: толстый задник + рукоять для переноски
      add(new THREE.BoxGeometry(R * 1.7, R * 1.9, L * 0.34), steel, 0, R * 0.4, L * 0.34);
      add(new THREE.BoxGeometry(R * 1.7, R * 2.1, R * 0.45), dark, 0, R * 0.2, L * 0.52);
    }
    if (C.carryHandle) {
      // рукоять для переноски: две стойки + перекладина
      for (const zz of [-L * 0.02, -L * 0.28]) add(new THREE.BoxGeometry(R * 0.3, R * 0.75, R * 0.3), accent, 0, R * 2.05, zz);
      add(new THREE.BoxGeometry(R * 0.4, R * 0.3, L * 0.32), accent, 0, R * 2.45, -L * 0.15);
    }
    if (C.scope) {
      const tube = add(new THREE.CylinderGeometry(R * 0.78, R * 0.78, L * 0.34, 14), dark, 0, R * 2.15, -L * 0.2, Math.PI / 2);
      add(new THREE.CylinderGeometry(R * 1.0, R * 0.95, R * 0.5, 14), dark, 0, R * 2.15, -L * 0.37, Math.PI / 2);
      const lens = add(new THREE.CircleGeometry(R * 0.86, 14), lensMat, 0, R * 2.15, -L * 0.37 - R * 0.26 + 0.002, 0, Math.PI);
      lens.rotation.y = Math.PI;
      add(new THREE.BoxGeometry(R * 0.26, R * 0.3, R * 0.26), accent, 0, R * 2.95, -L * 0.2);
      void tube;
    }
    if (C.suppressor) {
      const sup = add(new THREE.CylinderGeometry(R * 0.9, R * 0.9, C.suppressor, 16), dark, 0, R * 0.25, -L * 0.84 - C.suppressor / 2);
      sup.rotation.x = Math.PI / 2;
    }
    if (C.rail) add(new THREE.BoxGeometry(R * 0.7, R * 0.2, L * 0.24), dark, 0, R * 1.78, -L * 0.38);
  }

  // ============================ ДРОБОВИКИ ============================
  if (kind === 'shotgun') {
    const bodyLen = C.short ? L * 0.7 : L * 0.84;
    // толстый ствол
    add(new THREE.CylinderGeometry(R * 0.92, R * 0.92, L * 0.9, 14), steel, 0, R * 0.6, -L * 0.44, Math.PI / 2);
    // подствольный магазин
    add(new THREE.CylinderGeometry(R * 0.72, R * 0.72, bodyLen * 0.72, 12), dark, 0, -R * 0.55, -L * 0.38, Math.PI / 2);
    // ресивер
    add(new THREE.BoxGeometry(R * 1.8, R * 1.9, L * 0.26), steel, 0, R * 0.25, L * 0.02);
    add(new THREE.BoxGeometry(R * 0.32, R * 0.42, R * 1.1), dark, R * 0.9, R * 0.55, -L * 0.04);
    // цевьё-помпа или полуавтоматический кожух
    if (C.pump) {
      const pump = add(new THREE.CylinderGeometry(R * 1.15, R * 1.15, L * 0.26, 12), wood, 0, -R * 0.2, -L * 0.56, Math.PI / 2);
      for (let i = 0; i < 5; i++) add(new THREE.TorusGeometry(R * 1.17, R * 0.1, 6, 12), dark, 0, -R * 0.2, -L * 0.46 - i * R * 0.95, Math.PI / 2);
      void pump;
    } else if (!C.short) {
      add(new THREE.BoxGeometry(R * 1.5, R * 1.3, L * 0.3), accent, 0, -R * 0.25, -L * 0.48);
    }
    // приклад
    if (C.stock === 'wood') {
      add(new THREE.BoxGeometry(R * 1.5, R * 2.0, L * 0.30), wood, 0, -R * 0.1, L * 0.28, 0.16);
      add(new THREE.BoxGeometry(R * 1.6, R * 2.4, R * 0.4), dark, 0, -R * 0.35, L * 0.46, 0.16);
    } else if (C.stock === 'solid') {
      add(new THREE.BoxGeometry(R * 1.3, R * 1.7, L * 0.26), accent, 0, R * 0.25, L * 0.26);
      add(new THREE.BoxGeometry(R * 1.42, R * 2.2, R * 0.42), dark, 0, R * 0.0, L * 0.42);
    }
    if (C.short) {
      // обрез: короткая рукоять
      add(new THREE.BoxGeometry(R * 1.3, R * 1.6, R * 0.5), wood, 0, -R * 0.7, L * 0.26, -0.3);
    }
    if (C.semi && C.mag) {
      // коробчатый магазин самозарядного дробовика
      add(new THREE.BoxGeometry(R * 0.95, R * (C.mag * 2.4), R * 1.3), steel, 0, -R * (C.mag * 1.2 + 0.8), -L * 0.1, 0.1);
    }
    // мушка
    add(new THREE.SphereGeometry(R * 0.28, 8, 6), accent, 0, R * 1.72, -L * 0.86);
  }

  // ============================ СНАЙПЕРКИ ============================
  if (kind === 'sniper') {
    // длинный тонкий ствол
    add(new THREE.CylinderGeometry(R * 0.62, R * 0.72, L * 0.78, 14), steel, 0, R * 0.5, -L * 0.5, Math.PI / 2);
    // ресивер
    add(new THREE.BoxGeometry(R * 1.8, R * 1.8, L * 0.30), steel, 0, R * 0.45, L * 0.0);
    add(new THREE.BoxGeometry(R * 0.32, R * 0.42, R * 1.2), dark, R * 0.9, R * 0.7, -L * 0.04);
    // ложа
    add(new THREE.BoxGeometry(R * 1.45, R * 1.2, L * 0.5), wood, 0, -R * 0.35, -L * 0.3);
    add(new THREE.BoxGeometry(R * 1.5, R * 1.7, L * 0.26), C.stock === 'solid' ? dark : wood, 0, R * 0.1, L * 0.28, 0.06);
    add(new THREE.BoxGeometry(R * 1.65, R * 2.2, R * 0.42), dark, 0, -R * 0.15, L * 0.46, 0.06);
    // щека приклада
    add(new THREE.BoxGeometry(R * 1.1, R * 0.5, L * 0.2), dark, 0, R * 1.0, L * 0.24);
    // магазин
    const ml = C.mag || 0.24;
    add(new THREE.BoxGeometry(R * 1.05, R * ml * 1.7, R * 1.3), steel, 0, -R * (ml * 0.75 + 0.5), -L * 0.04, 0.08);
    // затвор с ручкой
    if (C.bolt) {
      const bolt = add(new THREE.CylinderGeometry(R * 0.32, R * 0.32, R * 1.5, 8), accent, R * 0.95, R * 0.85, L * 0.07);
      bolt.rotation.z = Math.PI / 2;
      add(new THREE.SphereGeometry(R * 0.36, 8, 6), accent, R * 1.72, R * 0.85, L * 0.07);
    }
    // дульный тормоз
    if (C.brake) {
      add(new THREE.CylinderGeometry(R * 0.85, R * 0.85, R * 2.2, 10), dark, 0, R * 0.5, -L * 0.92, Math.PI / 2);
      for (let i = 0; i < 3; i++) add(new THREE.BoxGeometry(R * 1.8, R * 0.22, R * 0.22), steel, 0, R * 0.5, -L * 0.88 - i * R * 0.55);
    }
    // большая оптика
    const scopeR = R * 1.15;
    add(new THREE.CylinderGeometry(scopeR, scopeR, L * 0.42, 16), dark, 0, R * 2.35, -L * 0.14, Math.PI / 2);
    add(new THREE.CylinderGeometry(scopeR * 1.25, scopeR * 1.05, R * 1.6, 16), dark, 0, R * 2.35, -L * 0.36, Math.PI / 2);
    add(new THREE.CylinderGeometry(scopeR * 0.95, scopeR * 0.95, R * 0.9, 16), dark, 0, R * 2.35, L * 0.09, Math.PI / 2);
    const lens1 = add(new THREE.CircleGeometry(scopeR * 1.08, 16), lensMat, 0, R * 2.35, -L * 0.36 - R * 0.82, 0, Math.PI);
    lens1.rotation.y = Math.PI;
    const lens2 = add(new THREE.CircleGeometry(scopeR * 0.8, 16), lensMat, 0, R * 2.35, L * 0.135 + 0.001, 0, 0);
    void lens2;
    // барабаны поправок
    add(new THREE.CylinderGeometry(R * 0.34, R * 0.34, R * 0.6, 10), accent, 0, R * 2.35 + scopeR + R * 0.22, -L * 0.12);
    add(new THREE.CylinderGeometry(R * 0.34, R * 0.34, R * 0.6, 10), accent, R * 0.0 - R * 0.0 + 0, R * 2.35, -L * 0.12, 0, 0, Math.PI / 2);
    // крепления оптики
    for (const zz of [-L * 0.04, -L * 0.24]) add(new THREE.BoxGeometry(R * 1.1, R * 0.9, R * 0.55), accent, 0, R * 1.55, zz);
    if (C.bipod) {
      for (const s of [-1, 1]) {
        const leg = add(new THREE.CylinderGeometry(R * 0.18, R * 0.18, L * 0.34, 6), steel, s * R * 1.4, -R * 1.3, -L * 0.5);
        leg.rotation.z = s * 0.42;
        leg.rotation.x = -0.25;
      }
      add(new THREE.BoxGeometry(R * 2.0, R * 0.4, R * 0.5), dark, 0, -R * 0.25, -L * 0.62);
    }
  }

  // ============================ ПУЛЕМЁТЫ ============================
  if (kind === 'lmg') {
    // толстый ствол в кожухе
    add(new THREE.CylinderGeometry(R * 0.85, R * 0.85, L * 0.5, 12), steel, 0, R * 0.5, -L * 0.56, Math.PI / 2);
    add(new THREE.CylinderGeometry(R * 1.25, R * 1.25, L * 0.3, 12), dark, 0, R * 0.5, -L * 0.38, Math.PI / 2);
    for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(R * 2.6, R * 0.18, R * 0.24), dark, 0, R * 0.5, -L * 0.28 - i * R * 1.0);
    // ресивер
    add(new THREE.BoxGeometry(R * 1.95, R * 2.0, L * 0.36), steel, 0, R * 0.45, 0.0);
    add(new THREE.BoxGeometry(R * 0.32, R * 0.42, R * 1.2), dark, R * 0.95, R * 0.7, -L * 0.06);
    // короб с лентой
    const ml = C.mag || 0.45;
    add(new THREE.BoxGeometry(R * 1.7, R * ml * 1.5, R * 1.6), accent, 0, -R * (ml * 0.75 + 0.6), -L * 0.16);
    add(new THREE.BoxGeometry(R * 1.85, R * 0.24, R * 1.75), dark, 0, -R * (ml * 1.5 + 0.65), -L * 0.16);
    // лента патронов
    if (C.belt) {
      for (let i = 0; i < 4; i++) add(new THREE.CylinderGeometry(R * 0.16, R * 0.16, R * 0.9, 6), mat(0xc9a04a, 0.35, 0.9), R * 0.95, R * 0.45, -L * 0.16 - i * R * 0.5, Math.PI / 2);
    }
    // приклад
    add(new THREE.BoxGeometry(R * 1.45, R * 1.8, L * 0.26), dark, 0, R * 0.15, L * 0.28, 0.06);
    add(new THREE.BoxGeometry(R * 1.6, R * 2.3, R * 0.42), dark, 0, -R * 0.1, L * 0.45, 0.06);
    // рукоять для переноски
    if (C.carryHandle) {
      for (const zz of [-L * 0.12, -L * 0.34]) add(new THREE.BoxGeometry(R * 0.26, R * 0.7, R * 0.26), accent, 0, R * 1.85, zz);
      add(new THREE.BoxGeometry(R * 0.36, R * 0.26, L * 0.26), accent, 0, R * 2.2, -L * 0.23);
    }
    // сошки
    if (C.bipod) {
      for (const s of [-1, 1]) {
        const leg = add(new THREE.CylinderGeometry(R * 0.17, R * 0.17, L * 0.3, 6), steel, s * R * 1.3, -R * 1.2, -L * 0.6);
        leg.rotation.z = s * 0.4;
        leg.rotation.x = -0.3;
      }
      add(new THREE.BoxGeometry(R * 1.9, R * 0.4, R * 0.45), dark, 0, -R * 0.25, -L * 0.68);
    }
  }

  g.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = !forView;
      o.receiveShadow = !forView;
      o.frustumCulled = !forView;
    }
  });
  if (forView) addHands(g, skin, R, L, kind);
  return g;
}

function addHands(g, skin, R, L, kind) {
  // правая рука на рукояти
  const hr = Math.max(0.028, R * 1.25);
  const h1 = new THREE.Mesh(new THREE.SphereGeometry(hr, 12, 10), skin);
  h1.scale.set(0.82, 1.0, 1.15);
  h1.position.set(hr * 0.25, -hr * 1.1, hr * 0.35);
  h1.frustumCulled = false;
  g.add(h1);
  const a1 = new THREE.Mesh(new THREE.CapsuleGeometry(hr * 0.52, hr * 1.6, 5, 8), skin);
  a1.position.set(hr * 0.8, -hr * 1.8, hr * 1.05);
  a1.rotation.set(-1.0, 0, -0.22);
  a1.frustumCulled = false;
  g.add(a1);
  // левая рука поддерживает цевьё (у длинного оружия)
  if (kind === 'rifle' || kind === 'smg' || kind === 'shotgun' || kind === 'sniper' || kind === 'lmg') {
    const fz = -L * 0.42;
    const h2 = new THREE.Mesh(new THREE.SphereGeometry(hr * 0.95, 12, 10), skin);
    h2.scale.set(1.0, 0.85, 1.2);
    h2.position.set(-hr * 0.25, -hr * 0.75, fz);
    h2.frustumCulled = false;
    g.add(h2);
    const a2 = new THREE.Mesh(new THREE.CapsuleGeometry(hr * 0.5, hr * 1.7, 5, 8), skin);
    a2.position.set(-hr * 1.0, -hr * 1.9, fz + hr * 1.3);
    a2.rotation.set(-0.75, 0, 0.42);
    a2.frustumCulled = false;
    g.add(a2);
  }
}

/**
 * Слить все меши группы в один: геометрия + вершинные цвета.
 * Нужно для оружия в руках у ботов и на земле: вместо ~25 draw call на
 * ствол получаем один (у бойцов 10 стволов → минус ~240 вызовов за кадр).
 */
function mergeColored(root) {
  root.updateMatrixWorld(true);
  const pos = [], nor = [], col = [];
  const c = new THREE.Color();
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(o.matrixWorld);
    const p = g.attributes.position, n = g.attributes.normal;
    const m = o.material;
    c.copy(m && m.color ? m.color : { r: 0.5, g: 0.5, b: 0.5 });
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      nor.push(n ? n.getX(i) : 0, n ? n.getY(i) : 1, n ? n.getZ(i) : 0);
      col.push(c.r, c.g, c.b);
    }
    g.dispose();
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  out.computeBoundingSphere();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.52, metalness: 0.28 });
  const mesh = new THREE.Mesh(out, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  root.traverse((o) => {
    if (!o.isMesh) return;
    if (o.geometry) o.geometry.dispose();
    if (o.material && o.material.dispose) o.material.dispose();
  });
  root.clear();
  root.add(mesh);
  return root;
}

export function buildWorldWeapon(key) {
  const g = buildGunModel(key, false);
  // нож и гранаты и так из 1-3 деталей — им слияние не нужно, остальным важно
  const W = WEAPONS[key];
  if (W && W.slot !== 'knife' && W.slot !== 'grenade') {
    try { mergeColored(g); } catch { /* оставляем как есть */ }
  }
  return g;
}

/** Вьюмодель от первого лица: тот же ствол, но с руками и без теней. */
export function buildViewModel(key) {
  return buildGunModel(key, true);
}

export function weaponMuzzleOffset(key) {
  const W = WEAPONS[key];
  if (!W) return new THREE.Vector3(0, 0, -0.5);
  if (W.slot === 'knife') return new THREE.Vector3(0, 0, -0.28);
  const C = GUNS[key];
  const len = C ? C.len + (C.suppressor || 0) : 0.5;
  return new THREE.Vector3(0, 0, -len);
}

export function tracerTexture() {
  const c = document.createElement('canvas');
  c.width = 4; c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0, 'rgba(255,240,190,0)');
  grad.addColorStop(0.45, 'rgba(255,230,150,0.95)');
  grad.addColorStop(0.6, 'rgba(255,255,240,1)');
  grad.addColorStop(1, 'rgba(255,200,120,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
