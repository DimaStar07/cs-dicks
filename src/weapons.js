// Арсенал «членов»: пистолеты, ПП, винтовки, снайперки, дробовики, пулемёт, гранаты.
// Модели процедурные: ствол-член, головка-дуло, яйца-рукоять.

import * as THREE from 'three';

export const AMMO_PRICE = { rifle: 80, smg: 50, pistol: 40, sniper: 125, shotgun: 60, lmg: 100 };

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
    moveSpeed: 0.82, armorPen: 0.85, headMul: 4.0, killReward: 300, team: 't', auto: false, scope: true,
  },
  scar20: {
    key: 'scar20', slot: 'primary', name: 'ЧЛЕН-СКАР', short: 'SCAR-20',
    price: 5000, damage: 80, rate: 0.25, range: 72, speed: 180, spread: 0.006,
    falloff: 0.08, pellets: 1, mag: 20, reserve: 90, reload: 3.4, kick: 2.8,
    moveSpeed: 0.82, armorPen: 0.85, headMul: 4.0, killReward: 300, team: 'ct', auto: false, scope: true,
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
    price: 400, damage: 0, radius: 3.8, fuse: 0, speed: 26, gravity: 14,
    duration: 7, dps: 20, team: 'both', maxCarry: 1,
  },
};

export const SHOP = {
  pistols: ['p250', 'tec9', 'fiveseven', 'deagle'],
  smgs: ['mac10', 'mp9', 'ump', 'bizon'],
  rifles: ['galil', 'famas', 'ak47', 'm4a4', 'm4a1', 'sg553', 'aug'],
  snipers: ['ssg08', 'awp', 'g3sg1', 'scar20'],
  heavy: ['nova', 'xm1014', 'mag7', 'sawedoff', 'negev', 'm249'],
  gear: ['armor', 'armorhelmet', 'defuser'],
  grenades: ['he', 'flash', 'smoke', 'molotov'],
};

export const GEAR = {
  armor: { key: 'armor', name: 'БРОНЯ', price: 650, kind: 'armor' },
  armorhelmet: { key: 'armorhelmet', name: 'БРОНЯ + ШЛЕМ', price: 1000, kind: 'armor' },
  defuser: { key: 'defuser', name: 'НАБОР САПЁРА', price: 400, kind: 'defuser', team: 'ct' },
};

// ---------------------------------------------------------------------------
//  Процедурные модели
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

/**
 * Универсальная «член-пушка»:
 * barrelLen, barrelR — ствол; grip — рукоять; mag — магазин; scope — оптика.
 */
function dickGun({
  barrelLen = 0.42, barrelR = 0.05, bodyColor = 0x1f2126, ballsColor = 0xc08d6f,
  mag = null, scope = null, stock = null, pump = null, big = false,
} = {}) {
  const g = new THREE.Group();
  const steel = steelMat();
  const body = mat(bodyColor, 0.5, 0.35);
  const skin = skinMat(ballsColor);
  const skinDark = skinMat(new THREE.Color(ballsColor).multiplyScalar(0.75).getHex());

  // ствол — «член», лежит вдоль +Z? Для вьюмодели оружие смотрит в -Z.
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(barrelR * 0.92, barrelR, barrelLen, 18), skin);
  shaft.rotation.x = Math.PI / 2;
  shaft.position.z = -barrelLen / 2 + 0.02;
  g.add(shaft);

  // головка-дуло
  const glans = new THREE.Mesh(new THREE.SphereGeometry(barrelR * 1.55, 20, 16), skin);
  glans.scale.set(1, 1, 0.95);
  glans.position.z = -barrelLen + 0.0;
  g.add(glans);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(barrelR * 1.15, barrelR * 0.22, 10, 22), skinDark);
  lip.position.z = -barrelLen + 0.06;
  g.add(lip);
  const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(barrelR * 0.48, barrelR * 0.55, 0.05, 14), steel);
  muzzle.rotation.x = Math.PI / 2;
  muzzle.position.z = -barrelLen - 0.015;
  g.add(muzzle);

  // «яйца» — спусковая зона
  for (const side of [-1, 1]) {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(barrelR * 1.15, 16, 12), skinDark);
    ball.scale.set(1, 0.85, 1.3);
    ball.position.set(side * barrelR * 0.72, -barrelR * 1.05, -barrelR * 0.2);
    g.add(ball);
  }

  // корпус — компактный, чтобы не закрывал обзор
  const bodyMesh = new THREE.Mesh(new THREE.BoxGeometry(barrelR * 1.5, barrelR * 1.15, barrelLen * 0.28), steel);
  bodyMesh.position.set(0, 0.0, barrelLen * 0.06);
  g.add(bodyMesh);
  // кожух ствола
  const shroud = new THREE.Mesh(new THREE.CylinderGeometry(barrelR * 0.95, barrelR * 0.95, barrelLen * 0.4, 12), body);
  shroud.rotation.x = Math.PI / 2;
  shroud.position.z = -barrelLen * 0.22;
  g.add(shroud);

  // пистолетная рукоять
  const grip = new THREE.Mesh(new THREE.BoxGeometry(barrelR * 1.15, barrelR * 2.1, barrelR * 1.3), mat(0x1a1c20, 0.85, 0.05));
  grip.position.set(0, -barrelR * 1.5, barrelLen * 0.42);
  grip.rotation.x = -0.26;
  g.add(grip);

  // (рука на рукояти добавляется в buildViewModel)

  // магазин
  if (mag) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(barrelR * 1.2, barrelR * (mag.len || 2.2) * 0.8, barrelR * 1.2), steel);
    m.position.set(0, -barrelR * ((mag.len || 2.2) * 0.4 + 1.0), barrelLen * (mag.z || 0.06));
    m.rotation.x = mag.tilt || 0.1;
    g.add(m);
  }
  if (scope) {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(barrelR * 0.62, barrelR * 0.62, barrelLen * 0.42, 14), steel);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, barrelR * 1.6, barrelLen * 0.05);
    g.add(tube);
    for (const z of [-barrelLen * 0.15, barrelLen * 0.25]) {
      const lens = new THREE.Mesh(new THREE.CircleGeometry(barrelR * 0.58, 14), new THREE.MeshBasicMaterial({ color: 0x2ac4ff }));
      lens.position.set(0, barrelR * 1.6, z);
      lens.rotation.y = z < 0 ? Math.PI : 0;
      g.add(lens);
    }
  }
  if (stock) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(barrelR * 1.4, barrelR * 1.6, barrelLen * 0.34), body);
    st.position.set(0, -barrelR * 0.3, barrelLen * 0.55);
    g.add(st);
  }
  if (pump) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(barrelR * 1.5, barrelR * 1.5, barrelLen * 0.3, 14), mat(0x2a2018, 0.8));
    p.rotation.x = Math.PI / 2;
    p.position.set(0, -barrelR * 0.6, -barrelLen * 0.25);
    g.add(p);
  }
  if (big) {
    for (const side of [-1, 1]) {
      const ball = new THREE.Mesh(new THREE.SphereGeometry(barrelR * 2.0, 16, 12), skin);
      ball.position.set(side * barrelR * 1.5, -barrelR * 1.5, barrelLen * 0.1);
      g.add(ball);
    }
  }
  return g;
}

export function buildWorldWeapon(key) {
  const W = WEAPONS[key];
  if (!W) return new THREE.Group();
  if (W.slot === 'knife') {
    const g = new THREE.Group();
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
    return g;
  }
  if (W.slot === 'grenade') {
    const g = new THREE.Group();
    const skin = skinMat(0xb08a4a);
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), skin);
    body.scale.set(1, 1.25, 1);
    g.add(body);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.05, 10), steelMat(0x555));
    cap.position.y = 0.11;
    g.add(cap);
    const pin = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.008, 6, 12), steelMat(0x888));
    pin.position.set(0.045, 0.11, 0);
    g.add(pin);
    return g;
  }
  const conf = {
    glock: { barrelLen: 0.26, barrelR: 0.045, bodyColor: 0x1c1e22 },
    usp: { barrelLen: 0.30, barrelR: 0.045, bodyColor: 0x22242a },
    p250: { barrelLen: 0.28, barrelR: 0.045, bodyColor: 0x2a2c32 },
    tec9: { barrelLen: 0.32, barrelR: 0.042, bodyColor: 0x24262c, mag: { len: 3.0 } },
    fiveseven: { barrelLen: 0.30, barrelR: 0.044, bodyColor: 0x2c2e34 },
    deagle: { barrelLen: 0.36, barrelR: 0.055, bodyColor: 0x3a3d44, big: true },
    mp9: { barrelLen: 0.40, barrelR: 0.045, bodyColor: 0x22242a, mag: { len: 3.2 } },
    mac10: { barrelLen: 0.34, barrelR: 0.048, bodyColor: 0x1e2024, mag: { len: 3.4 } },
    ump: { barrelLen: 0.44, barrelR: 0.050, bodyColor: 0x26282e, mag: { len: 3.0 } },
    bizon: { barrelLen: 0.44, barrelR: 0.046, bodyColor: 0x2a2c32, mag: { len: 3.6 } },
    galil: { barrelLen: 0.56, barrelR: 0.050, bodyColor: 0x33352c, mag: { len: 3.4 }, stock: true },
    famas: { barrelLen: 0.58, barrelR: 0.048, bodyColor: 0x2c3038, mag: { len: 3.2 }, stock: true },
    ak47: { barrelLen: 0.62, barrelR: 0.052, bodyColor: 0x4a3524, mag: { len: 4.0, tilt: 0.3 }, stock: true },
    m4a4: { barrelLen: 0.62, barrelR: 0.050, bodyColor: 0x2a2d33, mag: { len: 3.6 }, stock: true },
    sg553: { barrelLen: 0.64, barrelR: 0.050, bodyColor: 0x2e3138, mag: { len: 3.6 }, stock: true, scope: true },
    nova: { barrelLen: 0.66, barrelR: 0.058, bodyColor: 0x3a2a1c, pump: true, stock: true },
    awp: { barrelLen: 0.80, barrelR: 0.055, bodyColor: 0x2b3430, scope: true, mag: { len: 2.4 }, stock: true },
    ssg08: { barrelLen: 0.74, barrelR: 0.050, bodyColor: 0x33382e, scope: true, mag: { len: 2.2 }, stock: true },
    negev: { barrelLen: 0.70, barrelR: 0.060, bodyColor: 0x2a2c30, mag: { len: 5.0 }, big: true, stock: true },
  }[key] || { barrelLen: 0.5, barrelR: 0.05 };
  return dickGun(conf);
}

/** Вьюмодель от первого лица: аккуратная «член-пушка» в правом нижнем углу. */
export function buildViewModel(key) {
  const W = WEAPONS[key];
  const g = new THREE.Group();
  if (!W) return g;

  const skin = new THREE.MeshPhysicalMaterial({
    color: 0xd2a184, roughness: 0.5, metalness: 0.0,
    clearcoat: 0.5, clearcoatRoughness: 0.35, sheen: 0.4, sheenColor: new THREE.Color(0xffd9b8),
    envMapIntensity: 0.55,
  });
  const skinDark = new THREE.MeshPhysicalMaterial({
    color: 0xb08468, roughness: 0.56, metalness: 0.0,
    clearcoat: 0.4, clearcoatRoughness: 0.4, envMapIntensity: 0.45,
  });
  const metal = new THREE.MeshStandardMaterial({ color: 0x3c424a, roughness: 0.36, metalness: 0.85, envMapIntensity: 1.15 });
  const metalLight = new THREE.MeshStandardMaterial({ color: 0x7a838e, roughness: 0.28, metalness: 0.92, envMapIntensity: 1.3 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xc9a04a, roughness: 0.3, metalness: 0.95, envMapIntensity: 1.3 });
  const plastic = new THREE.MeshStandardMaterial({ color: 0x2a2d33, roughness: 0.72, metalness: 0.12, envMapIntensity: 0.6 });

  if (W.slot === 'knife') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.034, 0.34, 14), skin);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = -0.20;
    g.add(shaft);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.18, 14), skinDark);
    tip.rotation.x = -Math.PI / 2;
    tip.position.z = -0.45;
    g.add(tip);
    const guard = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.010, 8, 18), metal);
    guard.position.z = -0.02;
    g.add(guard);
    addHands(g, skin, 0.05, 0.14, 0.28);
    return g;
  }
  if (W.slot === 'grenade') {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), new THREE.MeshStandardMaterial({ color: 0x4a5a3a, roughness: 0.7 }));
    body.scale.set(1, 1.3, 1);
    g.add(body);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.05, 10), metal);
    cap.position.y = 0.10;
    g.add(cap);
    addHands(g, skin, 0.06, 0.12, 0.20);
    return g;
  }

  const L = {
    glock: 0.34, usp: 0.36, p250: 0.35, tec9: 0.38, fiveseven: 0.35, deagle: 0.44,
    mp9: 0.44, mac10: 0.40, ump: 0.50, bizon: 0.50,
    galil: 0.60, famas: 0.62, ak47: 0.66, m4a4: 0.66, sg553: 0.68,
    nova: 0.68, awp: 0.80, ssg08: 0.76, negev: 0.72,
  }[key] || 0.6;
  const R = W.slot === 'secondary' ? 0.026 : 0.030;

  // ствол
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.88, R * 1.0, L, 16), skin);
  shaft.rotation.x = Math.PI / 2;
  shaft.position.z = -L / 2 - 0.06;
  g.add(shaft);
  // металлические кольца-«хомуты» по стволу — читается как оружие, а не труба
  const ringCount = W.slot === 'primary' ? 4 : 2;
  for (let i = 0; i < ringCount; i++) {
    const rr = new THREE.Mesh(new THREE.TorusGeometry(R * (1.02 - i * 0.03), R * 0.09, 6, 18), i % 2 ? metalLight : metal);
    rr.rotation.y = Math.PI / 2;
    rr.position.z = -0.14 - i * (L * 0.2);
    g.add(rr);
  }
  // прицельная планка и мушка (с целиком — «ухо» прицела)
  const sightBase = new THREE.Mesh(new THREE.BoxGeometry(R * 0.5, R * 0.5, L * 0.3), metal);
  sightBase.position.set(0, R * 1.25, -L * 0.32);
  g.add(sightBase);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(R * 0.16, R * 0.6, R * 0.5), metalLight);
    ear.position.set(side * R * 0.3, R * 1.62, -L * 0.36);
    g.add(ear);
  }
  const frontSight = new THREE.Mesh(new THREE.BoxGeometry(R * 0.28, R * 0.75, R * 0.28), metalLight);
  frontSight.position.set(0, R * 1.7, -L * 0.86);
  g.add(frontSight);
  // маленький красный «светящийся» целик (подсветка, как на тактических стволах)
  const dotMat = new THREE.MeshStandardMaterial({ color: 0x220000, emissive: 0xff2a1a, emissiveIntensity: 2.0, roughness: 0.4 });
  const dot = new THREE.Mesh(new THREE.SphereGeometry(R * 0.1, 8, 6), dotMat);
  dot.position.set(0, R * 1.58, -L * 0.22);
  g.add(dot);
  // головка
  const glans = new THREE.Mesh(new THREE.SphereGeometry(R * 1.5, 18, 14), skin);
  glans.scale.set(1, 1, 0.92);
  glans.position.z = -L - 0.05;
  g.add(glans);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(R * 1.2, R * 0.22, 8, 20), skinDark);
  rim.position.z = -L + R * 0.4;
  g.add(rim);
  // дуло
  const bore = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.45, R * 0.38, 0.012, 12), metal);
  bore.rotation.x = Math.PI / 2;
  bore.position.z = -L - R * 1.45;
  g.add(bore);

  // яйца
  for (const side of [-1, 1]) {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(R * 1.25, 14, 12), skinDark);
    ball.scale.set(1, 0.9, 1.25);
    ball.position.set(side * R * 0.78, -R * 1.1, -0.02);
    g.add(ball);
  }

  // ресивер
  const rec = new THREE.Mesh(new THREE.BoxGeometry(R * 1.9, R * 1.5, L * 0.26), metal);
  rec.position.set(0, 0, -L * 0.06);
  g.add(rec);
  const rail = new THREE.Mesh(new THREE.BoxGeometry(R * 1.2, R * 0.5, L * 0.18), metalLight);
  rail.position.set(0, R * 0.9, -L * 0.10);
  g.add(rail);

  // окно выброса гильз + латунный патрон (деталь, которая читается крупным планом)
  const eject = new THREE.Mesh(new THREE.BoxGeometry(R * 0.55, R * 0.42, R * 0.95), metal);
  eject.position.set(R * 0.55, R * 0.32, -L * 0.08);
  g.add(eject);
  const casing = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.16, R * 0.16, R * 0.62, 8), brass);
  casing.rotation.z = Math.PI / 2;
  casing.position.set(R * 0.92, R * 0.36, -L * 0.08);
  g.add(casing);

  if (W.slot === 'primary') {
    // магазин
    const mag = new THREE.Mesh(new THREE.BoxGeometry(R * 1.15, R * 2.0, R * 1.5), metalLight);
    mag.position.set(0, -R * 1.5, -L * 0.02);
    mag.rotation.x = key === 'ak47' ? 0.3 : 0.1;
    g.add(mag);
    const magBase = new THREE.Mesh(new THREE.BoxGeometry(R * 1.25, R * 0.28, R * 1.6), metal);
    magBase.position.set(0, -R * 2.52, key === 'ak47' ? -L * 0.02 - R * 0.6 : -L * 0.02 - R * 0.2);
    magBase.rotation.x = mag.rotation.x;
    g.add(magBase);
    // приклад
    const stock = new THREE.Mesh(new THREE.BoxGeometry(R * 1.4, R * 1.5, L * 0.24), plastic);
    stock.position.set(0, -R * 0.35, L * 0.16);
    g.add(stock);
    // цевьё
    const hg = new THREE.Mesh(new THREE.BoxGeometry(R * 1.5, R * 1.2, L * 0.26), plastic);
    hg.position.set(0, -R * 0.15, -L * 0.48);
    g.add(hg);
    if (W.scope) {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.72, R * 0.72, L * 0.34, 14), metal);
      tube.rotation.x = Math.PI / 2;
      tube.position.set(0, R * 1.55, -L * 0.16);
      g.add(tube);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(R * 0.68, 14), new THREE.MeshBasicMaterial({ color: 0x54d0ff }));
      lens.position.set(0, R * 1.55, -L * 0.33);
      lens.rotation.y = Math.PI;
      g.add(lens);
    }
  }

  // рукоять
  const grip = new THREE.Mesh(new THREE.BoxGeometry(R * 1.1, R * 2.2, R * 1.2), plastic);
  grip.position.set(0, -R * 1.5, L * 0.04);
  grip.rotation.x = -0.22;
  g.add(grip);

  addHands(g, skin, R * 1.5, R * 1.9, -L * 0.36);

  g.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = false;
      o.receiveShadow = false;
      o.frustumCulled = false;
    }
  });
  return g;
}

function addHands(g, skin, r, rGrip, frontZ) {
  // правая рука на рукояти (одна, аккуратная)
  const h1 = new THREE.Mesh(new THREE.SphereGeometry(r * 0.9, 14, 12), skin);
  h1.scale.set(0.8, 1.0, 1.15);
  h1.position.set(r * 0.2, -rGrip * 1.05, rGrip * 0.18);
  g.add(h1);
  const a1 = new THREE.Mesh(new THREE.CapsuleGeometry(r * 0.5, r * 1.5, 6, 10), skin);
  a1.position.set(r * 0.7, -rGrip * 1.7, rGrip * 0.85);
  a1.rotation.set(-1.05, 0, -0.22);
  g.add(a1);
}

export function weaponMuzzleOffset(key) {
  const W = WEAPONS[key];
  if (!W) return new THREE.Vector3(0, 0, -0.5);
  if (W.slot === 'knife') return new THREE.Vector3(0, 0, -0.28);
  const conf = {
    glock: 0.26, usp: 0.30, p250: 0.28, tec9: 0.32, fiveseven: 0.30, deagle: 0.36,
    mp9: 0.40, mac10: 0.34, ump: 0.44, bizon: 0.44,
    galil: 0.56, famas: 0.58, ak47: 0.62, m4a4: 0.62, sg553: 0.64,
    nova: 0.66, awp: 0.80, ssg08: 0.74, negev: 0.70,
  }[key] || 0.5;
  return new THREE.Vector3(0, 0, -conf);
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
