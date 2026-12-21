// Бойцы — буквально антропоморфные члены. Жёлтые — террористы, синие — спецназ.
// Модель процедурная: ствол-латhe, головка с венчиком и уретрой, яйца-основание, руки-капсулы.

import * as THREE from 'three';

export const TEAMS = {
  t: {
    key: 't',
    name: 'ТЕРРОРИСТЫ',
    short: 'T',
    body: 0xe0b43c,
    bodyDark: 0xb88e24,
    accent: 0xd8a63c,
    skin: 0xf0cf6a,
    glow: 0xffd45a,
    ring: 0xe8c14a,
  },
  ct: {
    key: 'ct',
    name: 'СПЕЦНАЗ',
    short: 'CT',
    body: 0x3f7fbe,
    bodyDark: 0x2b5c8f,
    accent: 0x6fb2ef,
    skin: 0x8fc4ee,
    glow: 0x7fc4ff,
    ring: 0x4f9fe0,
  },
};

const SEG = 12;

function capsule(r, len, mat) {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, 14), mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function sphere(r, mat, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), mat);
  m.scale.set(sx, sy, sz);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export function makeBodyMaterials(team) {
  const T = TEAMS[team] || TEAMS.t;
  const body = new THREE.MeshPhysicalMaterial({
    color: T.body, roughness: 0.38, metalness: 0.0,
    clearcoat: 0.65, clearcoatRoughness: 0.28,
    sheen: 0.6, sheenColor: new THREE.Color(T.accent), sheenRoughness: 0.5,
    emissive: 0x000000, emissiveIntensity: 0,
    envMapIntensity: 0.85,
  });
  const bodyDark = new THREE.MeshPhysicalMaterial({
    color: T.bodyDark, roughness: 0.46, metalness: 0.0,
    clearcoat: 0.5, clearcoatRoughness: 0.4, envMapIntensity: 0.7,
  });
  const skin = new THREE.MeshPhysicalMaterial({
    color: T.skin, roughness: 0.34, metalness: 0.0,
    clearcoat: 0.7, clearcoatRoughness: 0.25, envMapIntensity: 0.95,
  });
  const eye = new THREE.MeshStandardMaterial({ color: 0xf6f2e6, roughness: 0.15 });
  const pupil = new THREE.MeshStandardMaterial({ color: 0x0a0c0e, roughness: 0.1 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x3a3f46, roughness: 0.32, metalness: 0.85, envMapIntensity: 1.1 });
  const cloth = new THREE.MeshStandardMaterial({ color: T.bodyDark, roughness: 0.9, metalness: 0.0 });
  const visor = new THREE.MeshPhysicalMaterial({
    color: T.bodyDark, roughness: 0.08, metalness: 0.45,
    clearcoat: 1.0, clearcoatRoughness: 0.05, envMapIntensity: 1.4,
  });
  const slit = new THREE.MeshStandardMaterial({ color: 0x3a2418, roughness: 0.85, metalness: 0.0 });
  return { body, bodyDark, skin, eye, pupil, metal, cloth, visor, slit };
}

export class Fighter {
  /**
   * @param {THREE.Scene} scene
   * @param {'t'|'ct'} team
   * @param {'player'|'bot'} kind
   * @param {string} name
   */
  constructor(scene, team, kind, name) {
    this.scene = scene;
    this.team = team;
    this.kind = kind;
    this.name = name;
    this.hp = 100;
    this.armor = 0;
    this.helmet = false;
    this.alive = true;
    this.radius = 0.42;
    this.eyeH = 1.62;
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.pitch = 0;
    this.onGround = true;
    this.crouch = 0;
    this.walkPhase = 0;
    this.recoilT = 0;
    this.hitFlash = 0;
    this.deadT = 0;
    this.deathVel = new THREE.Vector3();
    this.deathSpin = new THREE.Vector3();
    this.kills = 0;
    this.deaths = 0;
    this.assists = 0;
    this.money = 800;
    this.weapon = 'knife';
    this.weaponKind = 'knife';   // 'rifle' | 'pistol' | 'knife' | 'grenade' — для позы рук
    this.weapons = { primary: null, secondary: 'glock', knife: 'knife' };
    this.ammo = {};
    this.reloading = 0;
    this.fireCd = 0;
    this.hasBomb = false;
    this.hasDefuser = false;
    this.aimTarget = null;
    this.brain = null;

    const M = makeBodyMaterials(team);
    this.mats = M;

    const g = new THREE.Group();
    this.group = g;
    scene.add(g);

    const base = new THREE.Group();
    base.position.y = 0;
    g.add(base);
    this.base = base;

    // ---- яйца-основание: на них персонаж стоит ----
    this.legs = [];
    for (const side of [-1, 1]) {
      const ball = new THREE.Group();
      ball.position.set(side * 0.25, 0.30, -0.02);
      const b = sphere(0.30, M.bodyDark, 1.0, 0.95, 1.02);
      ball.add(b);
      base.add(ball);
      // legs оставлен для совместимости: ссылки на «ноги»-шары (hip/knee/ankle)
      this.legs.push({ hip: ball, knee: ball, ankle: ball, side });
    }

    // ---- ствол (shaft) ----
    const torso = new THREE.Group();
    torso.position.y = 0.15;
    base.add(torso);
    this.torso = torso;

    const pts = [];
    const prof = [
      [0.20, 0.00], [0.275, 0.08], [0.305, 0.18], [0.295, 0.34],
      [0.270, 0.54], [0.250, 0.76], [0.238, 0.98], [0.236, 1.18],
      [0.245, 1.30], [0.255, 1.38],
    ];
    for (const [r, y] of prof) pts.push(new THREE.Vector2(r, y));
    const shaft = new THREE.Mesh(new THREE.LatheGeometry(pts, 24), M.body);
    shaft.scale.z = 0.92;
    // лёгкий изгиб ствола (небольшой наклон вперёд)
    shaft.rotation.x = 0.035;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    torso.add(shaft);

    // ---- головка (glans) с венчиком и уретрой ----
    const head = new THREE.Group();
    head.position.y = 1.24;
    head.rotation.x = 0.035;
    torso.add(head);
    this.head = head;

    const glans = sphere(0.30, M.skin, 1.0, 1.05, 1.0);
    glans.position.y = 0.14;
    head.add(glans);

    // выраженный венчик (torus) под головкой
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.265, 0.058, 10, 24), M.bodyDark);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = -0.025;
    rim.castShadow = true;
    rim.receiveShadow = true;
    head.add(rim);

    // щель-уретра на самом верху
    const slit = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.13, 4, 8), M.slit);
    slit.rotation.x = Math.PI / 2;
    slit.rotation.z = Math.PI / 2;
    slit.position.set(0, 0.335, 0.065);
    slit.scale.set(1, 0.55, 1);
    head.add(slit);

    // экипировка головки: CT — тактическая каска с визором и ремешком, T — бандана
    if (team === 'ct') {
      const helm = new THREE.Mesh(
        new THREE.SphereGeometry(0.322, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
        M.metal,
      );
      helm.position.y = 0.14;
      helm.castShadow = true;
      helm.receiveShadow = true;
      head.add(helm);
      // визор спереди
      const visor = new THREE.Mesh(
        new THREE.SphereGeometry(0.328, 18, 10, -Math.PI * 0.42, Math.PI * 0.84, Math.PI * 0.28, Math.PI * 0.24),
        M.visor,
      );
      visor.position.y = 0.10;
      head.add(visor);
      // ремешок вокруг головки
      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.305, 0.03, 8, 22), M.cloth);
      strap.rotation.x = Math.PI / 2;
      strap.position.y = 0.035;
      head.add(strap);
    } else {
      // бандана-повязка и узелок сзади
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.298, 0.048, 8, 22), M.bodyDark);
      band.rotation.x = Math.PI / 2;
      band.position.y = 0.05;
      band.castShadow = true;
      head.add(band);
      const knot = sphere(0.07, M.bodyDark, 1.1, 0.9, 0.8);
      knot.position.set(0, 0.05, -0.30);
      head.add(knot);
    }

    // ---- короткие руки-капсулы по бокам ствола ----
    this.arms = [];
    for (const side of [-1, 1]) {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.26, 0.78, 0.02);
      shoulder.rotation.z = side * 0.16;
      const delt = sphere(0.105, M.body, 1, 1, 1);
      shoulder.add(delt);
      const upper = capsule(0.085, 0.22, M.body);
      upper.position.y = -0.15;
      shoulder.add(upper);
      const elbow = new THREE.Group();
      elbow.position.y = -0.28;
      const fore = capsule(0.072, 0.22, M.skin);
      fore.position.y = -0.14;
      elbow.add(fore);
      const wrist = new THREE.Group();
      wrist.position.y = -0.27;
      const hand = sphere(0.082, M.skin, 0.9, 1.15, 0.7);
      hand.position.y = -0.06;
      wrist.add(hand);
      elbow.add(wrist);
      shoulder.add(elbow);
      torso.add(shoulder);
      this.arms.push({ shoulder, elbow, wrist, side });
    }

    // ---- оружие в руках ----
    // Локальные оси модели: лицо и взгляд — в +Z, правая сторона — в -X
    // (group разворачивается на 180°, чтобы модель смотрела в -Z мира = aimDir).
    // Оружие перед грудью справа: дуло вперёд (+Z), рукоять у правой руки.
    const wHolder = new THREE.Group();
    wHolder.position.set(-0.18, 0.64, 0.12);
    wHolder.rotation.y = Math.PI;
    torso.add(wHolder);
    this.weaponHolder = wHolder;

    // ---- тёмные «подсумки»/ремни на стволе: добавляют детализацию силуэту ----
    for (const [yy, wdt] of [[0.42, 0.02], [0.92, 0.014]]) {
      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.288, wdt, 6, 26), M.cloth);
      strap.rotation.x = Math.PI / 2;
      strap.position.y = yy;
      strap.scale.z = 0.92;
      strap.castShadow = true;
      torso.add(strap);
    }
    // «жилка» вдоль ствола — рельеф, который ловит свет
    const vein = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.72, 4, 8), M.bodyDark);
    vein.position.set(0, 0.62, 0.265);
    vein.rotation.x = 0.04;
    torso.add(vein);
    // воротник-«крайняя плоть» на переходе к головке
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.246, 0.05, 8, 24), M.body);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 1.33;
    collar.castShadow = true;
    torso.add(collar);

    // ---- «нимб» команды и подпись ----
    const ringGeo = new THREE.RingGeometry(0.34, 0.46, 24);
    const ringMat = new THREE.MeshBasicMaterial({
      color: TEAMS[team].ring, transparent: true, opacity: 0.55,
      side: THREE.DoubleSide, depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    base.add(ring);
    this.ring = ring;

    // тень-пятно под ногами
    const blob = new THREE.Mesh(
      new THREE.CircleGeometry(0.55, 20),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false }),
    );
    blob.rotation.x = -Math.PI / 2;
    blob.position.y = 0.012;
    base.add(blob);
    this.blob = blob;
  }

  setVisible(v) { this.group.visible = v; }

  /** Смена стороны: перекрашиваем материалы в цвета новой команды. */
  setTeam(team) {
    if (this.team === team) return;
    this.team = team;
    const T = TEAMS[team] || TEAMS.t;
    const M = this.mats;
    M.body.color.setHex(T.body);
    M.bodyDark.color.setHex(T.bodyDark);
    M.skin.color.setHex(T.skin);
    M.cloth.color.setHex(T.bodyDark);
    if (M.visor) M.visor.color.setHex(T.bodyDark);
    if (M.body.sheenColor) M.body.sheenColor.setHex(T.accent);
    if (this.ring && this.ring.material) this.ring.material.color.setHex(T.ring);
  }

  /** Освободить геометрию/материалы откреплённой модели оружия. */
  _disposeGroup(root) {
    if (!root) return;
    root.traverse((o) => {
      if (o.geometry && !o.geometry.userData?.shared) o.geometry.dispose();
      if (o.material) {
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of ms) {
          if (m.userData?.shared) continue;
          for (const k of Object.keys(m)) {
            const v = m[k];
            if (v && v.isTexture && !v.userData?.shared) v.dispose();
          }
          m.dispose();
        }
      }
    });
  }

  /** Установить модель оружия (THREE.Group) в руки. */
  setWeaponModel(group) {
    // старую модель надо освободить, иначе каждая смена оружия течёт
    // геометрией и материалами (наблюдалось +70 геометрий за раунд)
    for (const old of [...this.weaponHolder.children]) {
      this.weaponHolder.remove(old);
      this._disposeGroup(old);
    }
    if (group) {
      group.position.set(0, 0, 0);
      group.rotation.set(0, 0, 0);
      this.weaponHolder.add(group);
    }
  }

  respawn(x, z, yaw) {
    this.pos.set(x, 0, z);
    this.vel.set(0, 0, 0);
    this.yaw = yaw;
    this.pitch = 0;
    this.hp = 100;
    this.alive = true;
    this.deadT = 0;
    this.group.visible = true;
    if (this.ring) this.ring.visible = true;
    if (this.blob) this.blob.visible = true;
    this.group.rotation.set(0, 0, 0);
    this.group.scale.setScalar(1);
    this.base.rotation.set(0, 0, 0);
    this.base.position.y = 0;
    this.crouch = 0;
    this.hitFlash = 0;
    this.reloading = 0;
    this.fireCd = 0;
    this.hasBomb = false;
    this.syncVisual(1);
  }

  /** Смерть: тело заваливается по направлению выстрела (см. updateDead). */
  die(impulse, yawPush) {
    if (!this.alive) return;
    this.alive = false;
    this.deadT = 0;
    this.deaths++;
    // куда падаем: по импульсу от выстрела в плоскости XZ, иначе — назад по взгляду
    let dx = impulse ? impulse.x : 0, dz = impulse ? impulse.z : 0;
    const len = Math.hypot(dx, dz);
    if (len > 0.001) { dx /= len; dz /= len; }
    else { dx = Math.sin(yawPush || 0); dz = Math.cos(yawPush || 0); }
    this.deathYaw = Math.atan2(dx, dz);
    this.deathVel.set(dx * 2.4, 1.5, dz * 2.4);
    this.deathSpin.set(1, 0, (Math.random() - 0.5) * 0.5);
    this.ring.visible = false;
    this.blob.visible = false;
    // рука с оружием остаётся при теле; модель не прячем
    this.group.rotation.order = 'YXZ';
    this.group.rotation.set(0, this.deathYaw, 0);
  }

  /** Урон. Возвращает { died, hp }. */
  hurt(dmg, opts = {}) {
    if (!this.alive) return { died: false, hp: this.hp };
    let d = dmg;
    const head = !!opts.head;
    const hasHelmet = this.helmet && head;
    if (head) d *= hasHelmet ? 2.1 : 3.6;
    if (this.armor > 0) {
      // броня гасит часть, но тратится
      const absorb = Math.min(this.armor, d * 0.55);
      this.armor -= absorb * 0.9;
      d -= absorb;
      if (this.armor < 0) this.armor = 0;
    }
    this.hp -= d;
    this.hitFlash = 0.16;
    if (this.hp <= 0) {
      this.hp = 0;
      return { died: true, hp: 0 };
    }
    return { died: false, hp: this.hp };
  }

  addMoney(v) { this.money = Math.max(0, Math.min(16000, this.money + v)); }

  /** Визуальная синхронизация с логикой. */
  syncVisual(dt) {
    if (!this.alive) return;
    const sp = Math.hypot(this.vel.x, this.vel.z);
    this.walkPhase += dt * (sp > 0.4 ? 3.0 + sp * 1.6 : 1.2);
    const s = Math.sin(this.walkPhase);
    const c = Math.cos(this.walkPhase);
    const amp = Math.min(0.9, 0.25 + sp * 0.16);

    this.group.position.set(this.pos.x, this.pos.y + this.bobHeight(), this.pos.z);
    // геометрия нарисована «лицом» в +Z, а aimDir при yaw=0 смотрит в -Z:
    // разворачиваем на 180°, чтобы лицо/оружие/руки смотрели туда же, куда прицел
    this.group.rotation.y = this.yaw + Math.PI;

    const crouchK = this.crouch;
    this.base.position.y = -crouchK * 0.42;
    this.base.rotation.x = crouchK * 0.12;

    // яйца-основание: лёгкое переваливание при ходьбе
    const sway = Math.min(0.35, sp * 0.05);
    const l0 = this.legs[0], l1 = this.legs[1];
    l0.hip.position.y = 0.30 + Math.max(0, Math.sin(this.walkPhase)) * 0.02 * sway;
    l1.hip.position.y = 0.30 + Math.max(0, -Math.sin(this.walkPhase)) * 0.02 * sway;
    l0.hip.rotation.z = -s * sway * 0.35;
    l1.hip.rotation.z = -s * sway * 0.35;
    l0.hip.rotation.x = c * sway * 0.2;
    l1.hip.rotation.x = -c * sway * 0.2;

    // руки: в локальных осях модели (лицо +Z) правая рука — arms[0] (side -1, x=-0.26),
    // левая — arms[1] (side +1, x=+0.26). Позы подобраны IK-перебором под рукоять
    // и цевьё так, чтобы кисти лежали на оружии, а локти были разведены вниз-в стороны.
    const aimPitch = Math.max(-0.9, Math.min(0.9, this.pitch));
    const rec = this.recoilT;
    const w = this.weaponKind || 'rifle';
    const long = w === 'rifle' || w === 'smg' || w === 'shotgun' || w === 'sniper' || w === 'lmg';
    const lift = aimPitch * 0.55;          // при взгляде вверх руки поднимаются вместе со стволом
    const kick = rec * 0.45;               // отдача: руки чуть подаются назад-вниз
    this.arms[0].shoulder.rotation.set(-1.9 - lift + kick, 0, 1.45);
    this.arms[0].elbow.rotation.x = 2.3 + rec * 0.35;
    if (long) {
      this.arms[1].shoulder.rotation.set(-1.9 - lift * 0.9 + kick * 0.6, 0, -1.0);
      this.arms[1].elbow.rotation.x = 0.9 + rec * 0.3;
    } else if (w === 'knife') {
      this.arms[1].shoulder.rotation.set(-2.3 - lift * 0.5, 0, -1.5);
      this.arms[1].elbow.rotation.x = 1.1 + rec * 0.2;
    } else {
      // пистолет / граната: левая рука поддерживает рукоять снизу-сбоку
      this.arms[1].shoulder.rotation.set(-1.8 - lift * 0.8, 0, -1.45);
      this.arms[1].elbow.rotation.x = 1.15 + rec * 0.3;
    }

    // ствол смотрит вперёд (+Z локально); rotation.y=PI развернул модель оружия,
    // поэтому наклон по взгляду — с минусом (положительный x наклонил бы дуло вниз)
    this.weaponHolder.rotation.set(-aimPitch + rec * 0.12, Math.PI, 0);
    this.weaponHolder.position.set(-0.18, 0.64, 0.12 - rec * 0.08);
    this.head.rotation.x = 0.035 - aimPitch * 0.35;
    // ствол покачивается при ходьбе (маятник)
    const bobSway = sp > 0.4 ? 1 : 0;
    this.torso.rotation.z = Math.sin(this.walkPhase * 0.5) * 0.055 * (0.4 + bobSway * 0.6);
    this.torso.rotation.x = -crouchK * 0.10 + s * 0.02 * bobSway;
    this.torso.rotation.y = s * 0.08 * bobSway;

    this.recoilT = Math.max(0, this.recoilT - dt * 6);

    if (this.hitFlash > 0) {
      this.hitFlash -= dt;
      const k = Math.max(0, this.hitFlash / 0.16);
      this.mats.body.emissive.setRGB(1 * k, 0.1 * k, 0.05 * k);
      this.mats.body.emissiveIntensity = 1;
      this.mats.skin.emissive.setRGB(1 * k, 0.1 * k, 0.05 * k);
      this.mats.skin.emissiveIntensity = 1;
    } else if (this.mats.body.emissiveIntensity !== 0) {
      this.mats.body.emissiveIntensity = 0;
      this.mats.skin.emissiveIntensity = 0;
    }
  }

  bobHeight() {
    const sp = Math.hypot(this.vel.x, this.vel.z);
    return Math.abs(Math.sin(this.walkPhase)) * 0.03 * Math.min(1, sp / 4);
  }

  /** Анимация падения: заваливание на землю в сторону выстрела (вызывается каждый кадр из Game.step). */
  updateDead(dt) {
    if (this.alive) return;
    this.deadT += dt;
    // небольшой отлёт/скольжение по инерции удара, затухает за ~0.3 с
    const slide = Math.max(0, 1 - this.deadT / 0.3);
    this.group.position.set(
      this.pos.x + this.deathVel.x * 0.12 * slide,
      this.pos.y,
      this.pos.z + this.deathVel.z * 0.12 * slide,
    );
    // падение: поворот вокруг ступней в сторону выстрела
    const k = Math.min(1, this.deadT / 0.42);
    const ease = 1 - (1 - k) * (1 - k);          // быстро стартует, мягко ложится
    const fall = ease * (Math.PI / 2) * 0.97;
    // лёгкий подскок в начале падения
    const hop = this.deadT < 0.5 ? Math.sin((this.deadT / 0.5) * Math.PI) * 0.22 : 0;
    this.group.position.y = this.pos.y + hop;
    const yaw = this.deathYaw != null ? this.deathYaw : this.yaw;
    this.group.rotation.set(fall, yaw, 0);
  }

  dispose() {
    this.scene.remove(this.group);
    this.group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        // материалы бойца создаются персонально в makeBodyMaterials, поэтому
        // освобождаем все — раньше body/skin пропускались и текли
        for (const m of ms) m.dispose();
      }
    });
    // материалы, не попавшие в модель (например, visor у T), тоже освобождаем
    if (this.mats) {
      for (const m of Object.values(this.mats)) {
        if (m && m.dispose && !m.userData?.shared) m.dispose();
      }
    }
  }
}

/** Простой рэгдолл из кубов для эффекта — не используется, оставлено для идеи. */
export function hitMarkerSprite() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.strokeStyle = '#fff';
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(12, 12); g.lineTo(26, 26);
  g.moveTo(52, 12); g.lineTo(38, 26);
  g.moveTo(12, 52); g.lineTo(26, 38);
  g.moveTo(52, 52); g.lineTo(38, 38);
  g.stroke();
  const t = new THREE.CanvasTexture(c);
  return t;
}

