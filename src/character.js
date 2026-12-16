// Бойцы: «человечки-члены». Жёлтые — террористы, синие — спецназ.
// Модель процедурная: ствол-торс, головка, «яйца» вместо бёдер, руки и ноги.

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
    color: T.body, roughness: 0.42, metalness: 0.0,
    clearcoat: 0.55, clearcoatRoughness: 0.35,
    sheen: 0.6, sheenColor: new THREE.Color(T.accent), sheenRoughness: 0.5,
    emissive: 0x000000, emissiveIntensity: 0,
  });
  const bodyDark = new THREE.MeshPhysicalMaterial({
    color: T.bodyDark, roughness: 0.5, metalness: 0.0,
    clearcoat: 0.45, clearcoatRoughness: 0.45,
  });
  const skin = new THREE.MeshPhysicalMaterial({
    color: T.skin, roughness: 0.38, metalness: 0.0,
    clearcoat: 0.6, clearcoatRoughness: 0.3,
  });
  const eye = new THREE.MeshStandardMaterial({ color: 0xf6f2e6, roughness: 0.15 });
  const pupil = new THREE.MeshStandardMaterial({ color: 0x0a0c0e, roughness: 0.1 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x3a3f46, roughness: 0.4, metalness: 0.8 });
  const cloth = new THREE.MeshStandardMaterial({ color: T.bodyDark, roughness: 0.9, metalness: 0.0 });
  return { body, bodyDark, skin, eye, pupil, metal, cloth };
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

    // ---- «яйца» (таз) ----
    for (const side of [-1, 1]) {
      const b = sphere(0.30, M.bodyDark, 1.0, 0.92, 1.0);
      b.position.set(side * 0.24, 0.52, -0.02);
      base.add(b);
    }

    // ---- ноги ----
    this.legs = [];
    for (const side of [-1, 1]) {
      const hip = new THREE.Group();
      hip.position.set(side * 0.19, 0.52, 0);
      const thigh = capsule(0.13, 0.34, M.body);
      thigh.position.y = -0.22;
      hip.add(thigh);
      const knee = new THREE.Group();
      knee.position.y = -0.46;
      const shin = capsule(0.105, 0.34, M.skin);
      shin.position.y = -0.21;
      knee.add(shin);
      const ankle = new THREE.Group();
      ankle.position.y = -0.42;
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.12, 0.36), M.cloth);
      foot.position.set(0, -0.05, 0.09);
      foot.castShadow = true;
      ankle.add(foot);
      knee.add(ankle);
      hip.add(knee);
      base.add(hip);
      this.legs.push({ hip, knee, ankle, side });
    }

    // ---- торс-ствол ----
    const torso = new THREE.Group();
    torso.position.y = 0.55;
    base.add(torso);
    this.torso = torso;

    const pts = [];
    const prof = [
      [0.28, 0.00], [0.335, 0.12], [0.345, 0.28], [0.335, 0.44],
      [0.315, 0.62], [0.30, 0.78], [0.285, 0.90],
    ];
    for (const [r, y] of prof) pts.push(new THREE.Vector2(r, y * 0.92));
    const shaft = new THREE.Mesh(new THREE.LatheGeometry(pts, 24), M.body);
    shaft.scale.z = 0.9;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    torso.add(shaft);

    // головка-«шлем»
    const head = new THREE.Group();
    head.position.y = 0.86;
    torso.add(head);
    this.head = head;
    const glans = sphere(0.30, M.skin, 1.0, 1.06, 1.0);
    glans.position.y = 0.16;
    head.add(glans);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.255, 0.045, 10, 24), M.bodyDark);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.02;
    head.add(rim);
    // лицо: глаза и рот (всегда смотрит вперёд, +Z)
    for (const side of [-1, 1]) {
      const white = sphere(0.062, M.eye, 1, 1.15, 0.55);
      white.position.set(side * 0.105, 0.19, 0.235);
      head.add(white);
      const pup = sphere(0.032, M.pupil, 1, 1.3, 0.5);
      pup.position.set(side * 0.105, 0.19, 0.285);
      head.add(pup);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.028, 0.04), M.bodyDark);
      brow.position.set(side * 0.108, 0.27, 0.25);
      brow.rotation.z = side * -0.22;
      head.add(brow);
    }
    const mouth = sphere(0.075, M.pupil, 1.3, 0.45, 0.4);
    mouth.position.set(0, 0.055, 0.265);
    head.add(mouth);

    // каска/шапка у спецназа
    if (team === 'ct') {
      const helm = new THREE.Mesh(new THREE.SphereGeometry(0.315, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), M.metal);
      helm.position.y = 0.23;
      helm.castShadow = true;
      head.add(helm);
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.305, 0.035, 8, 22), M.accentMat || M.metal);
      band.rotation.x = Math.PI / 2;
      band.position.y = 0.19;
      head.add(band);
    } else {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.305, 0.04, 8, 22), M.bodyDark);
      band.rotation.x = Math.PI / 2;
      band.position.y = 0.18;
      head.add(band);
    }

    // ---- руки ----
    this.arms = [];
    for (const side of [-1, 1]) {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.30, 0.62, 0);
      shoulder.rotation.z = side * 0.16;
      const delt = sphere(0.115, M.body, 1, 1, 1);
      shoulder.add(delt);
      const upper = capsule(0.095, 0.24, M.body);
      upper.position.y = -0.16;
      shoulder.add(upper);
      const elbow = new THREE.Group();
      elbow.position.y = -0.30;
      const fore = capsule(0.08, 0.24, M.skin);
      fore.position.y = -0.15;
      elbow.add(fore);
      const wrist = new THREE.Group();
      wrist.position.y = -0.29;
      const hand = sphere(0.088, M.skin, 0.9, 1.15, 0.7);
      hand.position.y = -0.06;
      wrist.add(hand);
      elbow.add(wrist);
      shoulder.add(elbow);
      torso.add(shoulder);
      this.arms.push({ shoulder, elbow, wrist, side });
    }

    // ---- оружие в руках ----
    const wHolder = new THREE.Group();
    wHolder.position.set(0.30, 0.30, 0.34);
    torso.add(wHolder);
    this.weaponHolder = wHolder;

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

  /** Мгновенная смерть с падением (для рэгдолла). */
  die(impulse, yawPush) {
    if (!this.alive) return;
    this.alive = false;
    this.deadT = 0;
    this.deaths++;
    this.deathVel.set(
      (impulse ? impulse.x : 0) * 0.9 + Math.sin(yawPush || 0) * 0.6,
      1.6,
      (impulse ? impulse.z : 0) * 0.9 + Math.cos(yawPush || 0) * 0.6,
    );
    this.deathSpin.set((Math.random() - 0.5) * 5, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 5);
    this.ring.visible = false;
    this.blob.visible = false;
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
    this.group.rotation.y = this.yaw;

    const crouchK = this.crouch;
    this.base.position.y = -crouchK * 0.62;
    this.base.rotation.x = crouchK * 0.12;

    this.legs[0].hip.rotation.x = s * amp;
    this.legs[1].hip.rotation.x = -s * amp;
    this.legs[0].knee.rotation.x = Math.max(0, -s) * 1.1;
    this.legs[1].knee.rotation.x = Math.max(0, s) * 1.1;
    this.legs[0].ankle.rotation.x = -Math.max(0, -s) * 0.35;
    this.legs[1].ankle.rotation.x = -Math.max(0, s) * 0.35;

    // руки: правая «держит» оружие у груди, левая поддерживает
    const aimPitch = Math.max(-0.9, Math.min(0.9, this.pitch));
    const rec = this.recoilT;
    this.arms[0].shoulder.rotation.x = -1.15 + aimPitch * 0.7 - rec * 0.5;
    this.arms[0].shoulder.rotation.z = 0.30;
    this.arms[0].elbow.rotation.x = 1.05 + rec * 0.4;
    this.arms[1].shoulder.rotation.x = -1.05 + aimPitch * 0.55 - rec * 0.3;
    this.arms[1].shoulder.rotation.z = -0.55;
    this.arms[1].elbow.rotation.x = 0.95 + rec * 0.3;

    this.weaponHolder.rotation.x = aimPitch;
    this.head.rotation.x = aimPitch * 0.35;
    this.torso.rotation.z = Math.sin(this.walkPhase * 0.5) * 0.03;
    this.torso.rotation.y = s * 0.06 * (sp > 0.4 ? 1 : 0);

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

  /** Анимация падения. */
  updateDead(dt) {
    this.deadT += dt;
    this.deathVel.y -= 22 * dt;
    this.group.position.addScaledVector(this.deathVel, dt);
    if (this.group.position.y < 0) {
      this.group.position.y = 0;
      this.deathVel.y *= -0.28;
      this.deathVel.x *= 0.72;
      this.deathVel.z *= 0.72;
    }
    this.group.rotation.x += this.deathSpin.x * dt;
    this.group.rotation.z += this.deathSpin.z * dt;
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
