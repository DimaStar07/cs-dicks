// Ядро: матч, раунды, экономика, стрельба, бомба, гранаты, эффекты.
// Всё считается на клиенте; для онлайна хост — авторитет (см. net.js).

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { MAPS, buildMap, CELL, MAP_HALF, N } from './maps.js';
import { Fighter, TEAMS } from './character.js';
import { WEAPONS, SHOP, GEAR, buildWorldWeapon, buildViewModel, weaponMuzzleOffset } from './weapons.js';
import { AudioFX } from './audio.js';
import BotAI from './bots.js';

export const ROUND = {
  freeze: 6.0,
  live: 115,
  bomb: 40,
  plant: 3.2,
  defuse: 10,
  defuseKit: 5,
  endDelay: 4.0,
  winKill: 3250,
  winBomb: 3500,
  winDefuse: 3500,
  winTime: 3250,
  lossBase: 1400,
  lossStep: 500,
  plantBonus: 800,
  maxRounds: 24,          // до 13 побед
};

export const DIFFICULTY = {
  easy: { aim: 0.42, react: 0.55, spray: 0.5, speed: 0.85, fov: 0.55, name: 'ЛЕГКО' },
  normal: { aim: 0.62, react: 0.34, spray: 0.68, speed: 1.0, fov: 0.7, name: 'НОРМА' },
  hard: { aim: 0.8, react: 0.2, spray: 0.82, speed: 1.08, fov: 0.85, name: 'СЛОЖНО' },
  insane: { aim: 0.92, react: 0.11, spray: 0.92, speed: 1.15, fov: 1.0, name: 'ЧЛЕН-БОГ' },
};

export const BOT_NAMES = [
  'Членозавр', 'Головка', 'Ствол', 'Шланг', 'Батон', 'Колбаса', 'Огурец',
  'Кабан', 'Пельмень', 'Бублик', 'Хобот', 'Сарделька', 'Кабачок', 'Морковка',
  'Баклажан', 'Палочка', 'Труба', 'Сосиска', 'Штырь', 'Кукуруза',
];

function rand(a, b) { return a + Math.random() * (b - a); }
function pick(arr) { return arr[(Math.random() * arr.length) | 0]; }
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

// ---------------------------------------------------------------------------
//  Игрок/бот: контроллер
// ---------------------------------------------------------------------------
class FighterPawn {
  constructor(game, team, kind, name, isBot) {
    this.game = game;
    this.f = new Fighter(game.scene, team, kind, name);
    this.isBot = isBot;
    this.remote = false;      // онлайн: паун другого игрока (ввод приходит по сети)
    this.netId = null;
    this.name = name;
    this.team = team;
    this.input = {
      forward: 0, right: 0, jump: false, crouch: false, walk: false,
      fire: false, alt: false, reload: false, use: false,
      yaw: 0, pitch: 0, slot: null, drop: false,
    };
    this.alive = true;
    this.respawnQueued = false;
    this.recoil = { x: 0, y: 0 };
    this.spreadHeat = 0;
    this.blind = 0;
    this.shake = 0;
    this.lastDamageFrom = null;
    this.plantProgress = 0;
    this.defuseProgress = 0;
    this.weaponKey = 'knife';
    this.primary = null;
    this.secondary = 'glock';
    this.grenades = {};
    this.armor = 0;
    this.helmet = false;
    this.defuser = false;
    this.scoped = 0;
    this.scopeDelay = 0;
    this.reloading = 0;
    this.switchCd = 0;
    this.autoReload = false;
    this.grenadePending = null;
    this.plantProgress = 0;
    this.defuseProgress = 0;
    this.bobT = 0;
    this.stepT = 0;
    this.footPhase = 0;
    this.lastShotT = 0;
    this.controller = null;
  }

  get pos() { return this.f.pos; }
  set pos(v) { this.f.pos.copy(v); }

  get eye() {
    // Кэш на пауна: вызывается каждый кадр на каждого бота — без аллокаций.
    const v = this._eyeTmp || (this._eyeTmp = new THREE.Vector3());
    return v.set(
      this.f.pos.x,
      this.f.pos.y + this.f.eyeH - this.f.crouch * 0.42,
      this.f.pos.z,
    );
  }

  get eyeHeight() { return this.f.eyeH - this.f.crouch * 0.42; }

  get weapon() {
    return WEAPONS[this.weaponKey] || WEAPONS.knife;
  }

  get ammoNow() {
    const w = this.weapon;
    if (!w.mag) return Infinity;
    return this.f.ammo[this.weaponKey] || 0;
  }

  resetForRound(spawn, yaw) {
    this.f.respawn(spawn.x, spawn.z, yaw);
    this.f.weapons = { primary: this.primary, secondary: this.secondary, knife: 'knife' };
    this.f.alive = true;
    this.alive = true;
    this.recoil.x = 0; this.recoil.y = 0;
    this.spreadHeat = 0;
    this.blind = 0;
    this.shake = 0;
    this.plantProgress = 0;
    this.defuseProgress = 0;
    this._fireLatch = false;
    this._firePrevDown = false;
    this.scoped = 0;
    this.scopeDelay = 0;
    this.reloading = 0;
    this.switchCd = 0;
    this.autoReload = false;
    this.fireCd = 0;
    this.weaponKey = this.primary ? this.primary : this.secondary;
    this.f.weapon = this.weaponKey;
    this.f.ammo = {};
    if (this.primary) this._ammoFor(this.primary, true);
    this._ammoFor(this.secondary, true);
    this.f.hasBomb = false;
    this.f.hasDefuser = this.defuser;
    this.f.armor = this.armor;
    this.f.helmet = this.helmet;
    this.f.hp = 100;
    this.syncWeaponModel();
    // НЕ трогаем f.hasBomb здесь: носитель бомбы назначается ДО сброса паунов,
    // иначе бомба навсегда остаётся «carried» без носителя (баг: T никогда не ставят).
  }

  _ammoFor(key, full) {
    const w = WEAPONS[key];
    if (!w || !w.mag) return;
    this.f.ammo[key] = w.mag;
    this.f.ammo[key + ':reserve'] = full ? w.reserve : (this.f.ammo[key + ':reserve'] || 0);
  }

  refillAmmo() {
    const w = this.weapon;
    if (!w.mag) return;
    const resKey = this.weaponKey + ':reserve';
    const reserve = this.f.ammo[resKey] || 0;
    const need = w.mag - (this.f.ammo[this.weaponKey] || 0);
    if (need <= 0) return;
    const take = Math.min(need, reserve);
    this.f.ammo[this.weaponKey] = (this.f.ammo[this.weaponKey] || 0) + take;
    this.f.ammo[resKey] = reserve - take;
  }

  /** Полный боезапас при покупке. */
  giveWeapon(key) {
    const w = WEAPONS[key];
    if (!w) return;
    if (w.slot === 'primary') {
      this.primary = key;
      this._ammoFor(key, true);
      this.weaponKey = key;
    } else if (w.slot === 'secondary') {
      this.secondary = key;
      this._ammoFor(key, true);
      if (!this.primary) this.weaponKey = key;
    } else if (w.slot === 'grenade') {
      this.grenades[key] = Math.min(w.maxCarry || 1, (this.grenades[key] || 0) + 1);
      return;
    }
    this.f.weapons.primary = this.primary;
    this.f.weapons.secondary = this.secondary;
    this.syncWeaponModel();
  }

  selectSlot(slot) {
    if (this === this.game.player && this.game.netClient) {
      // клиент: выбор слота/гранаты исполняет хост
      if (slot >= 4) {
        const keys = Object.keys(this.grenades).filter((k) => this.grenades[k] > 0);
        const key = keys[slot - 4];
        if (key) this.game._netNade = key;
      } else {
        this.game._netSlot = slot;
      }
      return;
    }
    if (slot === 1 && this.primary) this._switchTo(this.primary);
    else if (slot === 2 && this.secondary) this._switchTo(this.secondary);
    else if (slot === 3) this._switchTo('knife');
    else if (slot >= 4) {
      const keys = Object.keys(this.grenades).filter((k) => this.grenades[k] > 0);
      const key = keys[slot - 4];
      if (key) {
        // граната не «выбирается в руку», а сразу готовится к броску
        this.grenadePending = key;
        if (this === this.game.player) this.game.input.pendingGrenade = key;
      }
    }
  }

  _switchTo(key) {
    if (this.weaponKey === key) return;
    this.grenadePending = null;
    this.weaponKey = key;
    this.reloading = 0;
    this.switchCd = 0.32;
    this.scoped = 0;
    this.scopeDelay = 0;
    this.f.weapon = key;
    // syncWeaponModel сам переприкрепляет вьюмодель игроку
    this.syncWeaponModel();
    if (this === this.game.player) this.game.audio.switchWeapon();
  }

  canBuy(key, team) {
    const w = WEAPONS[key];
    if (!w) return false;
    if (w.team !== 'both' && w.team !== team) return false;
    if (w.slot === 'grenade' && (this.grenades[key] || 0) >= (w.maxCarry || 1)) return false;
    return true;
  }

  syncWeaponModel() {
    // та же модель — ничего не пересоздаём (иначе течёт геометрия на каждый
    // вызов, а он идёт после каждой смены оружия и у каждого бота)
    if (this._vmKey === this.weaponKey && this.f.weaponHolder.children.length) return;
    const oldView = this.viewModel;
    const g = buildWorldWeapon(this.weaponKey);
    this.f.setWeaponModel(g);
    // вид оружия для позы рук: rifle (любое длинное) / pistol / knife / grenade (см. Fighter.syncVisual)
    const ws = WEAPONS[this.weaponKey] && WEAPONS[this.weaponKey].slot;
    this.f.weaponKind = ws === 'primary' ? 'rifle' : ws === 'knife' ? 'knife' : ws === 'grenade' ? 'grenade' : 'pistol';
    // вьюмодель нужна только игроку: ботам она не рендерится, а раньше
    // создавалась каждому и висела в памяти (основная причина роста счётчика)
    if (this === this.game.player) {
      this.viewModel = buildViewModel(this.weaponKey);
      if (this.game.viewModelRoot) this.game._attachViewModel();
    } else {
      this.viewModel = null;
    }
    if (oldView) this.f._disposeGroup(oldView);
    this._vmKey = this.weaponKey;
  }
  aimDir(out) {
    const yaw = this.input.yaw + this.recoil.x;
    const pitch = this.input.pitch + this.recoil.y;
    const v = out || (this._aimTmp || (this._aimTmp = new THREE.Vector3()));
    v.set(
      -Math.sin(yaw) * Math.cos(pitch),
      Math.sin(pitch),
      -Math.cos(yaw) * Math.cos(pitch),
    );
    return v;
  }

  muzzleWorld(out) {
    const dir = this.aimDir(this._aimTmp2 || (this._aimTmp2 = new THREE.Vector3()));
    const eye = this.eye;
    const right = this._aimTmp3 || (this._aimTmp3 = new THREE.Vector3());
    right.set(dir.z, 0, -dir.x).normalize();
    const v = out || (this._muzzleTmp || (this._muzzleTmp = new THREE.Vector3()));
    v.copy(eye).addScaledVector(dir, 0.55).addScaledVector(right, 0.14);
    v.y -= 0.12;
    return v;
  }
}

// ---------------------------------------------------------------------------
//  Игра
// ---------------------------------------------------------------------------
export class Game {
  constructor(container, opts = {}) {
    this.container = container;
    this.audio = new AudioFX();
    this.quality = opts.quality || 'high';
    this.onEvent = opts.onEvent || (() => {});
    this.onState = opts.onState || (() => {});
    this.net = null;          // сетевой слой (net.js)
    this.netClient = false;   // true — мы клиент: свой ввод предсказываем, остальное из снапшотов

    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    // Защита от потери WebGL-контекста и от ошибок рендера: без этого при
    // context lost / исчерпании памяти браузер просто вешает страницу.
    const gl = this.renderer.getContext && this.renderer.getContext();
    if (gl && gl.canvas) {
      gl.canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        this.contextLost = true;
        this.onEvent({ type: 'glLost' });
      }, false);
      gl.canvas.addEventListener('webglcontextrestored', () => {
        this.contextLost = false;
        this.onEvent({ type: 'glRestored' });
      }, false);
    }
    this.contextLost = false;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, this.quality === 'high' ? 1.5 : 1));
    this.renderer.shadowMap.enabled = this.quality !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(74, 1, 0.06, 420);
    this.viewScene = new THREE.Scene();
    this.viewCamera = new THREE.PerspectiveCamera(58, 1, 0.01, 8);

    this.clock = new THREE.Clock();
    this.time = 0;
    this.state = null;
    this.map = null;
    this.mapDef = null;
    this.pawns = [];
    this.player = null;
    this.bots = [];
    this.spectate = null;
    this.projectiles = [];   // гранаты
    this.tracers = [];
    this.sparks = [];
    this.smokes = [];
    this.decoys = [];        // активные декои: { pos, t, dur, next, w, dead }
    this.decals = [];
    this.damageTexts = [];

    this.effects = new Effects(this);

    this.input = {
      keys: new Set(),
      mouseDown: false,
      mouse2: false,
      dx: 0, dy: 0,
      locked: false,
      wheel: 0,
      reloadQueued: false,
      pendingGrenade: null,
    };

    this.settings = {
      sens: 1.0,
      fov: 74,
      volume: 0.6,
      showFps: true,
    };

    this._setupPost();
    this._bindEvents();
    this._resize();
    window.addEventListener('resize', () => this._resize());

    this.mode = 'idle';
    this.lastFrame = performance.now();
    this.fpsAvg = 60;
    this._loop = this._loop.bind(this);
    this._raf = null;
    // временные векторы — переиспользуются в кадре, чтобы не плодить мусор
    this._tmpA = new THREE.Vector3();
    this._tmpB = new THREE.Vector3();
    this._tmpC = new THREE.Vector3();
    this._tmpDir = new THREE.Vector3();
    this._tmpPoint = new THREE.Vector3();
    this._tmpHitPoint = new THREE.Vector3();
    this._tmpHitNormal = new THREE.Vector3();
    this._tmpPenPoint = new THREE.Vector3();
    this._tmpPenNormal = new THREE.Vector3();
    this._shotResult = { hit: false, point: this._tmpPoint, head: false };
    this._lowFpsTime = 0;
    this._autoQuality = 0;
  }

  // ---------------------------------------------------------------- setup
  // Постобработка: HDR-буфер -> bloom (лампы/солнце/вспышки) ->
  // ACES-тонмаппинг -> цветокоррекция+виньетка+зерно -> FXAA.
  _setupPost() {
    const size = new THREE.Vector2(
      Math.max(1, this.container.clientWidth || window.innerWidth),
      Math.max(1, this.container.clientHeight || window.innerHeight),
    );
    const rt = new THREE.WebGLRenderTarget(size.x, size.y, {
      type: THREE.HalfFloatType,
      samples: this.quality === 'high' ? 4 : (this.quality === 'low' ? 0 : 2),
    });
    this.composer = new EffectComposer(this.renderer, rt);
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.composer.setSize(size.x, size.y);

    this.renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(this.renderPass);

    // вьюмодель рисуется вторым проходом в тот же буфер с очисткой глубины
    this.viewRenderPass = new RenderPass(this.viewScene, this.viewCamera);
    this.viewRenderPass.clear = false;
    this.viewRenderPass.clearDepth = true;
    this.composer.addPass(this.viewRenderPass);

    this.bloomPass = new UnrealBloomPass(size, 0.34, 0.55, 0.82);
    this.bloomPass.enabled = this.quality === 'high';
    this.composer.addPass(this.bloomPass);

    this.composer.addPass(new OutputPass());

    // Цветокоррекция «как в шутерах»: контраст, насыщенность, тёплые света,
    // холодные тени, виньетка и лёгкое зерно (убирает «пластиковость»).
    this.gradePass = new ShaderPass({
      uniforms: {
        tDiffuse: { value: null },
        uVignette: { value: 0.34 },
        uGrain: { value: 0.035 },
        uSat: { value: 1.12 },
        uContrast: { value: 1.08 },
        uTime: { value: 0 },
        uHit: { value: 0 },
      },
      vertexShader: /* glsl */`
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */`
        uniform sampler2D tDiffuse;
        uniform float uVignette; uniform float uGrain; uniform float uSat;
        uniform float uContrast; uniform float uTime; uniform float uHit;
        varying vec2 vUv;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
        void main() {
          vec3 c = texture2D(tDiffuse, vUv).rgb;
          // контраст и насыщенность
          c = (c - 0.5) * uContrast + 0.5;
          float l = dot(c, vec3(0.299, 0.587, 0.114));
          c = mix(vec3(l), c, uSat);
          // тёплый свет / холодные тени
          c += vec3(0.018, 0.008, -0.012) * smoothstep(0.35, 1.0, l);
          c += vec3(-0.010, 0.0, 0.022) * smoothstep(0.45, 0.0, l);
          // виньетка
          vec2 q = vUv - 0.5;
          float v = smoothstep(0.85, 0.25, length(q) * (1.0 + uVignette));
          c *= mix(1.0, v, uVignette * 1.35);
          // красная пульсация урона
          if (uHit > 0.001) c = mix(c, vec3(0.55, 0.03, 0.02), uHit * smoothstep(0.25, 0.78, length(q)));
          // зерно
          float g = hash(vUv * vec2(1920.0, 1080.0) + fract(uTime) * 37.0) - 0.5;
          c += g * uGrain * (1.0 - l * 0.6);
          gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
        }`,
    });
    this.composer.addPass(this.gradePass);

    this.fxaaPass = new ShaderPass(FXAAShader);
    this.fxaaPass.material.uniforms.resolution.value.set(
      1 / (size.x * this.renderer.getPixelRatio()),
      1 / (size.y * this.renderer.getPixelRatio()),
    );
    this.composer.addPass(this.fxaaPass);
  }

  _bindEvents() {
    const el = this.renderer.domElement;
    el.addEventListener('mousedown', (e) => {
      if (!this.input.locked) return;
      if (e.button === 0) this.input.mouseDown = true;
      if (e.button === 2) this.input.mouse2 = true;
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.input.mouseDown = false;
      if (e.button === 2) this.input.mouse2 = false;
    });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('pointerlockchange', () => {
      this.input.locked = document.pointerLockElement === el;
      if (!this.input.locked) {
        this.input.mouseDown = false;
        this.input.mouse2 = false;
        this.input.keys.clear();
      }
      this.onEvent({ type: 'lock', locked: this.input.locked });
    });
    document.addEventListener('mousemove', (e) => {
      if (!this.input.locked) return;
      this.input.dx += e.movementX || 0;
      this.input.dy += e.movementY || 0;
    });
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Tab') e.preventDefault();
      this.input.keys.add(e.code);
      this.onEvent({ type: 'keydown', code: e.code });
      if (this.input.locked && ['Space', 'KeyB', 'KeyE', 'KeyR', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'KeyG', 'KeyQ'].includes(e.code)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.input.keys.delete(e.code));
    window.addEventListener('blur', () => { this.input.keys.clear(); this.input.mouseDown = false; });
  }

  requestLock() {
    const el = this.renderer.domElement;
    if (document.pointerLockElement !== el) {
      try {
        // В новых Chrome requestPointerLock возвращает Promise и при
        // отсутствии жеста пользователя реджектится — без .catch это
        // вылетает как unhandled rejection в консоли (и в логах охотников).
        const p = el.requestPointerLock?.();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } catch {}
    }
  }

  releaseLock() {
    if (document.pointerLockElement) document.exitPointerLock?.();
  }

  _resize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.viewCamera.aspect = w / h;
    this.viewCamera.updateProjectionMatrix();
    if (this.composer) {
      this.composer.setPixelRatio(this.renderer.getPixelRatio());
      this.composer.setSize(w, h);
      const pr = this.renderer.getPixelRatio();
      this.fxaaPass.material.uniforms.resolution.value.set(1 / (w * pr), 1 / (h * pr));
    }
  }

  // ---------------------------------------------------------------- map
  loadMap(id) {
    if (this.mapRoot) {
      this.scene.remove(this.mapRoot);
      const seenMats = new Set();
      const seenTex = new Set();
      // Освобождаем всё, что держит карта: геометрии, материалы и все их текстуры.
      // Раньше текстура, встречавшаяся в нескольких материалах, dispose-илась
      // повторно, а часть (sky shader, материалы, не видимые обходом) утекала.
      this.mapRoot.traverse((o) => {
        if (o.geometry && !o.geometry.userData.disposed) {
          o.geometry.dispose();
          o.geometry.userData.disposed = true;
        }
        const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
        for (const mat of mats) seenMats.add(mat);
      });
      // материалы и текстуры берём ещё и из явного списка карты
      for (const mat of (this.map && this.map.ownMaterials) || []) seenMats.add(mat);
      for (const mat of seenMats) {
        for (const k of Object.keys(mat)) {
          const v = mat[k];
          if (v && v.isTexture && !seenTex.has(v)) { seenTex.add(v); v.dispose(); }
        }
        mat.dispose();
      }
      // env-карта (PMREM RenderTarget) и shadow map источника света тоже принадлежат карте
      if (this.map && this.map.envTarget && this.map.envTarget.dispose) this.map.envTarget.dispose();
      else if (this.map && this.map.envTexture) this.map.envTexture.dispose();
      if (this.map && this.map.sun && this.map.sun.shadow && this.map.sun.shadow.map) {
        this.map.sun.shadow.map.dispose();
        this.map.sun.shadow.map = null;
      }
      this.mapRoot = null;
    }
    this.clearEntities();
    this.mapDef = MAPS[id] || MAPS.dust2;
    const m = buildMap(this.scene, this.renderer, this.mapDef);
    this.mapRoot = m.root;
    this.map = m;
    this._setupViewModel();
    this._spawnPoints = [];
    for (const team of ['t', 'ct']) {
      // 5 точек вокруг спавна команды: кольцо + проверка минимальной дистанции,
      // чтобы тела не появлялись друг в друге
      const base = this.map.spawn[team];
      const placed = [];
      for (let i = 0; i < 5; i++) {
        // игрок (i=0) встаёт в центр спавна, боты — по кольцу 3.4+ м,
        // чтобы союзник не перекрывал обзор с первого кадра
        const a = (i / 5) * Math.PI * 2 + 0.55;
        let best = null, bestScore = -1;
        for (let attempt = 0; attempt < 14; attempt++) {
          const rad = 5.0 + (attempt % 4) * 0.85;
          const ang = a + (attempt > 3 ? 0.5 : 0);
          const c = this.map.grid.randomOpenNear(
            base.x + Math.cos(ang) * rad,
            base.z + Math.sin(ang) * rad,
            1.6,
          );
          let minD = Infinity;
          for (const q of placed) minD = Math.min(minD, Math.hypot(c.x - q.x, c.z - q.z));
          minD = Math.min(minD, Math.hypot(c.x - base.x, c.z - base.z));
          if (minD > bestScore) { bestScore = minD; best = c; }
          if (minD >= 1.8) break;
        }
        placed.push(best || { x: base.x, z: base.z });
        this._spawnPoints.push({ team, x: placed[i].x, z: placed[i].z });
      }
    }
    return this.mapDef;
  }

  _setupViewModel() {
    this.viewScene.clear();
    this.viewScene.environment = this.map ? this.map.envTexture : null;
    this.viewScene.background = null;
    const hemi = new THREE.HemisphereLight(0xfff0d8, 0x40372c, 1.6);
    this.viewScene.add(hemi);
    const key = new THREE.DirectionalLight(0xfff4e0, 2.6);
    key.position.set(0.6, 1.2, 0.8);
    this.viewScene.add(key);
    const rim = new THREE.DirectionalLight(0x8fb8ff, 1.1);
    rim.position.set(-1, 0.4, -1);
    this.viewScene.add(rim);
    // тёплый контровой от солнца карты — вьюмодель не висит в вакууме
    const sun = new THREE.DirectionalLight(0xffe2b0, 1.4);
    const sd = (this.mapDef && this.mapDef.sky && this.mapDef.sky.sunDir) || [0.55, 0.62, -0.55];
    sun.position.set(sd[0], sd[1], sd[2]);
    this.viewScene.add(sun);
    this.viewModelRoot = new THREE.Group();
    this.viewScene.add(this.viewModelRoot);
  }

  clearEntities() {
    for (const p of this.pawns) p.f.dispose();
    this.pawns.length = 0;
    this.bots.length = 0;
    this.player = null;
    if (this.bomb && this.bomb.mesh) {
      this.scene.remove(this.bomb.mesh);
      this.bomb.mesh.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
      });
      this.bomb.mesh = null;
      this.bomb.light = null;
    }
    for (const pr of this.projectiles) {
      if (!pr.mesh) continue;
      this.scene.remove(pr.mesh);
      pr.mesh.geometry?.dispose();
      pr.mesh.material?.dispose();
    }
    this.projectiles.length = 0;
    this.tracers.length = 0;
    this.effects.clear();
    this.smokes.length = 0;
    this.decoys.length = 0;
    // декали: мало того, что чистим массив — убираем меши из сцены, иначе
    // на каждой новой карте остаётся до 60 «мусорных» кругов (утечка)
    for (const d of this.decals) {
      this.scene.remove(d);
      // геометрия и материалы декалей общие (пул) — не dispose'им
      if (d.geometry && !d.geometry.userData?.shared) d.geometry.dispose();
      if (d.material && !d.material.userData?.shared) d.material.dispose();
    }
    this.decals.length = 0;
  }

  // ---------------------------------------------------------------- match
  startMatch({ team = 't', botCount = 4, difficulty = 'normal', mapId = 'dust2', mode = 'defusal', roster = null } = {}) {
    this.audio.start();
    this.audio.resume();
    this.difficulty = DIFFICULTY[difficulty] || DIFFICULTY.normal;
    // рематч/перезапуск на той же карте: не пересобираем карту (это секунды
    // на компиляцию шейдеров и PMREM), только чистим паунов и эффекты
    if (roster && this.map && this.mapDef && this.mapDef.id === mapId) {
      this.clearEntities();
    } else {
      this.loadMap(mapId);
      this.clearEntities();
    }
    this.match = {
      mapId, team, mode,
      round: 0,
      scoreT: 0, scoreCT: 0,
      lossT: 0, lossCT: 0,
      phase: 'buy',
      phaseT: ROUND.freeze,
      winner: null,
      reason: '',
      over: false,
      startedAt: performance.now(),
      halfSwapped: false,
      online: !!(this.net && this.net.role === 'host'),
      spawnSnap: {},
    };
    this.bomb = { state: 'carried', pos: new THREE.Vector3(), timer: 0, carrier: null, defusing: null, plantedAt: 0, site: null, droppedAt: 0 };
    this.pickupQueue = [];
    this.roundKills = [];
    this.netClient = false;
    this.netSlot = 0;
    this._netReload = false;
    this._netSlot = 0;
    this._netNade = null;

    const names = BOT_NAMES.slice().sort(() => Math.random() - 0.5);
    let ni = 0;
    const addPawn = (tm, isPlayer, name, opts = {}) => {
      const pw = new FighterPawn(this, tm, isPlayer ? 'player' : (opts.remote ? 'player' : 'bot'), name, !isPlayer && !opts.remote);
      pw.remote = !!opts.remote;
      pw.netId = opts.netId || null;
      if (!isPlayer && !pw.remote) pw.controller = new BotAI(this, pw);
      if (isPlayer) this.player = pw;
      pw.money = 800;
      pw.loadoutBought = false;
      // стартовые пистолеты по команде
      pw.secondary = tm === 't' ? 'glock' : 'usp';
      pw.f.weapons.secondary = pw.secondary;
      pw.f.weapons.primary = null;
      pw.weaponKey = 'knife';
      pw.syncWeaponModel();
      this.pawns.push(pw);
      if (!isPlayer && !pw.remote) this.bots.push(pw);
      return pw;
    };

    if (roster) {
      // онлайн-матч: состав задаёт хост (люди + добивающие боты)
      for (const r of roster) {
        addPawn(r.team, !!r.local, r.local ? 'ТЫ' : r.name, { remote: !r.local && !r.bot, netId: r.netId });
      }
    } else {
      // локальный матч: игрок + боты своей команды, боты врагов
      const make = (tm, isPlayer) => addPawn(tm, isPlayer, isPlayer ? 'ТЫ' : names[ni++ % names.length]);
      const teamSize = Math.max(1, Math.min(5, botCount + 1));
      make(team, true);
      for (let i = 1; i < teamSize; i++) make(team, false);
      for (let i = 0; i < teamSize; i++) make(team === 't' ? 'ct' : 't', false);
    }

    this.mode = 'playing';
    this.startRound(true);
    if (this.player) this.player.f.group.visible = false;
    this._attachViewModel();
    if (!this._raf) this._loop();
  }

  // ---------------------------------------------------------------- онлайн
  /** Клиент: собрать локальный матч по первому снапшоту хоста и перейти в режим зеркала. */
  startClientMatch(s, myId) {
    // локальный игрок — тот, у кого netId совпал с нашим
    let localTeam = 't';
    const roster = (s.r || []).map((x) => {
      const isLocal = !x[2] && x[3] === myId;
      if (isLocal) localTeam = x[0];
      return { team: x[0], name: x[1], bot: !!x[2], netId: x[3] || null, local: isLocal };
    });
    if (this._clientMapId !== s.mp) {
      this.difficulty = DIFFICULTY[s.diff] || DIFFICULTY.normal;
      this.loadMap(s.mp);
      this.clearEntities();
      this._clientMapId = s.mp;
      this.match = this.lazyMatch(s.mp, localTeam);
      this.bomb = { state: 'carried', pos: new THREE.Vector3(), timer: 0, carrier: null, defusing: null, plantedAt: 0, site: null, droppedAt: 0 };
      this.pickupQueue = [];
      this.roundKills = [];
    } else if (this.match) {
      this.match.team = localTeam;
      this.match.online = true;
    }
    // подчищаем клиентские «лежачие стволы» прошлого матча
    if (this._clientPickups) {
      for (const c of this._clientPickups) if (c.mesh) { this.scene.remove(c.mesh); this._disposeObjGroup(c.mesh); }
      this._clientPickups = [];
    }
    this.netClient = true;
    this.netSlot = 0;
    this.match.over = false;
    this.match.pendingMatchEnd = null;
    this.match.online = true;
    this.mode = 'playing';
    this.spectate = null;
    // пересоздаём состав (ссылки на паунов живут в снапшотах по индексу)
    for (const p of this.pawns) p.f.dispose();
    this.pawns.length = 0;
    this.bots.length = 0;
    this.player = null;
    for (const r of roster) {
      this._clientAddPawn(r.team, r.name, r.local, r.netId, r.bot);
    }
    this._interp = [];
    this._lastSnapRound = -1;
    this._attachViewModel();
    if (this.player) this.player.f.group.visible = false;
    if (!this._raf) this._loop();
  }

  lazyMatch(mapId, team) {
    return {
      mapId, team, mode: 'defusal', round: 0, scoreT: 0, scoreCT: 0, lossT: 0, lossCT: 0,
      phase: 'buy', phaseT: ROUND.freeze, winner: null, reason: '', over: false,
      startedAt: performance.now(), halfSwapped: false, pendingMatchEnd: null, online: true,
    };
  }

  _clientAddPawn(team, name, local, netId, isBot) {
    const pw = new FighterPawn(this, team, local ? 'player' : 'bot', local ? 'ТЫ' : name, !!isBot);
    pw.remote = !local && !isBot;
    pw.netId = netId || null;
    pw.isBot = !!isBot;
    if (local) this.player = pw;
    pw.money = 800;
    pw.secondary = team === 't' ? 'glock' : 'usp';
    pw.f.weapons.secondary = pw.secondary;
    pw.f.weapons.primary = null;
    pw.weaponKey = 'knife';
    pw.syncWeaponModel();
    this.pawns.push(pw);
    if (isBot && !local) this.bots.push(pw);
    return pw;
  }

  /** Клиент: применить снапшот хоста (зеркало). */
  applyClientSnapshot(s) {
    const m = this.match;
    if (!m) return;
    // стекло: массив разбитых id (синхронизация с хостом; отсутствует, если всё цело)
    if (this.map && this.map.syncGlass) this.map.syncGlass(s.gl || []);
    // двери: массив id открытых дверей (синхронизация с хостом)
    if (this.map && this.map.syncDoors) this.map.syncDoors(s.dr || []);
    if (this._lastSnapRound !== s.rd) {
      const first = this._lastSnapRound === -1;
      this._lastSnapRound = s.rd;
      if (!first) {
        // новый раунд: стёкла и двери восстанавливаются
        if (this.map && this.map.restoreGlass) this.map.restoreGlass();
        if (this.map && this.map.restoreDoors) this.map.restoreDoors();
        // начало нового раунда у клиента: та же чистка, что и в startRound
        for (const p of this.pawns) { p.roundDead = false; p.plantProgress = 0; p.defuseProgress = 0; p.reloading = 0; p.switchCd = 0; p.recoil.x = 0; p.recoil.y = 0; p.spreadHeat = 0; }
        for (const pr of this.projectiles) {
          if (!pr.mesh) continue;
          this.scene.remove(pr.mesh);
          pr.mesh.geometry?.dispose();
          pr.mesh.material?.dispose();
        }
        this.projectiles.length = 0;
        this.effects.clear();
        this.smokes.length = 0;
        this.decoys.length = 0;
        if (this.pickupQueue) {
          for (const it of this.pickupQueue) { if (it.mesh) { this.scene.remove(it.mesh); this._disposeObjGroup(it.mesh); } }
          this.pickupQueue.length = 0;
        }
        if (this._clientPickups) {
          for (const c of this._clientPickups) if (c.mesh) { this.scene.remove(c.mesh); this._disposeObjGroup(c.mesh); }
          this._clientPickups = [];
        }
        for (const d of this.decals) {
          this.scene.remove(d);
          if (d.geometry && !d.geometry.userData?.shared) d.geometry.dispose();
          if (d.material && !d.material.userData?.shared) d.material.dispose();
        }
        this.decals.length = 0;
        this._buf = [];
      }
    }
    m.phase = s.ph;
    m.phaseT = s.pt;
    m.round = s.rd;
    m.scoreT = s.st;
    m.scoreCT = s.sc;
    m.winner = s.wi || null;
    m.reason = s.rs || '';
    m.over = !!s.ov;
    const b = this.bomb;
    const pb = s.b;
    if (pb) {
      const st = pb[0];
      const prevState = b.state;
      b.state = st === 1 ? 'planted' : st === 2 ? 'dropped' : st === 0 ? 'carried' : 'exploded';
      b.timer = pb[1] || 0;
      if (pb[1] != null) b.pos.set(pb[2] || 0, 0, pb[3] || 0);
      const site = pb[4] ? this.mapDef.sites.find((x) => x.key === pb[4]) : null;
      if (site) b.site = site;
      if (b.state === 'planted' && prevState !== 'planted' && !b.mesh) this._spawnBombMesh(b.pos);
      if (b.state !== 'planted' && b.mesh) {
        this.scene.remove(b.mesh);
        b.mesh.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
        b.mesh = null; b.light = null;
      }
      if (b.state === 'planted' && b.mesh && b.light) {
        const blink = Math.sin(this.time * (b.timer < 10 ? 20 : 9)) > 0 ? 1 : 0.15;
        b.light.material.color.setRGB(blink, blink * 0.16, 0.02);
        this._beepT = (this._beepT || 0) - 0.05;
        if (this._beepT <= 0) {
          const fast = b.timer < 10;
          this._beepT = fast ? 0.16 : (b.timer < 25 ? 0.5 : 1.0);
          if (blink > 0.5) this.audio.bombBeep(fast ? 2 : 1);
        }
      }
    }
    if (s.pk) {
      // подобранные/выпавшие стволы: только визуал
      if (!this._clientPickups) this._clientPickups = [];
      const seen = new Set();
      for (const pk of s.pk) {
        const k = pk[0] + ':' + Math.round(pk[1] * 4) + ':' + Math.round(pk[2] * 4);
        seen.add(k);
        if (!this._clientPickups.find((c) => c.k === k)) {
          let mesh = null;
          try {
            mesh = buildWorldWeapon(pk[0]);
            mesh.position.set(pk[1], 0.16, pk[2]);
            mesh.rotation.set(0, 0.8, Math.PI / 2);
            this.scene.add(mesh);
          } catch {}
          this._clientPickups.push({ k, mesh });
        }
      }
      for (let i = this._clientPickups.length - 1; i >= 0; i--) {
        if (!seen.has(this._clientPickups[i].k)) {
          const c = this._clientPickups[i];
          if (c.mesh) { this.scene.remove(c.mesh); this._disposeObjGroup(c.mesh); }
          this._clientPickups.splice(i, 1);
        }
      }
    }

    const arr = s.p;
    const now = performance.now();
    const cur = (this._interp = this._interp || []);
    const n = Math.min(this.pawns.length, arr.length);
    for (let i = 0; i < n; i++) {
      const p = this.pawns[i];
      const a = arr[i];
      // [x,y,z,yaw,pitch,hp,arm,rl,_,kills,deaths,money,flags,weapon,ammo,reserve,crouch,hasBomb]
      // в онлайне у клиента ВСЕ пауны (кроме самого игрока) — remote, интерполируются
      const flags = a[12] || 0;
      const prevAlive = p.alive;
      p.alive = !!(flags & 1);
      p.reloading = a[7] || 0;
      p.scoped = (flags & 2) ? 1 : 0;
      // слепота: реальная длительность в снапшоте (a[18], см. makeSnapshot)
      p.blind = (flags & 4) ? (a[18] != null ? a[18] : 10) : 0;
      p.input.aimFocus = !!(flags & 8);
      p.input.crouch = !!(flags & 16);
      p.f.hasDefuser = !!(flags & 32);
      p.f.hasBomb = !!(flags & 64);
      p.plantProgress = (flags & 128) ? 0.5 : 0;
      p.money = a[11] || 0;
      if (p.f.hp !== a[5] && a[5] < p.f.hp && !p.remote && p !== this.player) p.f.hitFlash = 0.16;
      p.f.hp = a[5];
      p.f.armor = a[6] || 0;
      // шлем и потраченная броня — в снапшоте: флаги биты 256 (шлем) и 512 (armor в a[19])
      p.f.helmet = !!(flags & 256);
      if (a[19] != null) p.armor = a[19];
      // инвентарь (стволы/пистолет/гранаты) — из снапшота
      const inv = s.inv && s.inv[i];
      if (inv) {
        p._remotePrimary = inv[0] || null;
        if (p.primary !== p._remotePrimary) {
          p.primary = p._remotePrimary;
          if (p.f.weapons) p.f.weapons.primary = p.primary;
        }
        const sec = inv[1] || (p.team === 't' ? 'glock' : 'usp');
        if (p.secondary !== sec) {
          p.secondary = sec;
          if (p.f.weapons) p.f.weapons.secondary = sec;
        }
        p.defuser = !!inv[2];
        const gr = inv[3] || {};
        p.grenades = gr;
      }
      const wkey = a[13] || 'knife';
      if (p.weaponKey !== wkey) {
        p.weaponKey = wkey;
        p.f.weapon = wkey;
        if (WEAPONS[wkey] && WEAPONS[wkey].slot === 'primary') {
          p.primary = wkey;
          p.f.weapons.primary = wkey;
        } else if (WEAPONS[wkey] && WEAPONS[wkey].slot === 'secondary') {
          p.secondary = wkey;
          p.f.weapons.secondary = wkey;
        }
        p.syncWeaponModel();
      }
      p.f.ammo[wkey] = a[14] == null ? 0 : a[14];
      p.f.ammo[wkey + ':reserve'] = a[15] || 0;
      p.f.kills = a[9] || 0;
      p.f.deaths = a[10] || 0;

      if (!p.alive && prevAlive) {
        // умер по снапшоту: заваливаем тело
        p.f.hp = 0;
        p.f.die(new THREE.Vector3(p.pos.x, 0, p.pos.z), p.input.yaw);
        if (p === this.player) this.audio.death();
      } else if (p.alive && !prevAlive) {
        p.f.respawn(a[0], a[2], a[3] || 0);
        p.f.hp = a[5];
        p.roundDead = false;
        p.plantProgress = 0;
        p.defuseProgress = 0;
        p.recoil.x = 0; p.recoil.y = 0;
        p.spreadHeat = 0;
        p.reloading = 0;
        p.switchCd = 0;
        if (p === this.player) this.spectate = null;
      }
      // спавн в начале раунда (или после смены сторон): у клиента нет своего
      // startRound, поэтому позицию/угол новорождённого пауна ставим из снапшота
      if (p.alive && p !== this.player && !p.remote && Math.hypot(a[0] - p.pos.x, a[2] - p.pos.z) > 4) {
        p.pos.set(a[0], a[1] || 0, a[2]);
        p.input.yaw = a[3] || 0;
        p.input.pitch = a[4] || 0;
        p.f.pos.set(a[0], a[1] || 0, a[2]);
        p.f.yaw = a[3] || 0;
      }

      if (p === this.player && !p.alive && !this.spectate) {
        this.spectate = this.pawns.find((x) => x !== p && x.team === p.team && x.alive) || null;
      }
      if (p === this.player) {
        // свой паун: позицию/угол ведёт предсказание, снапшот только мягко правит
        if (p.alive) {
          const ex = a[0] - p.pos.x, ez = a[2] - p.pos.z;
          const d = Math.hypot(ex, ez);
          if (d > 2.5) { p.pos.x = a[0]; p.pos.z = a[2]; p.pos.y = a[1] || 0; }
          else if (d > 0.05) { p.pos.x += ex * 0.25; p.pos.z += ez * 0.25; p.pos.y += ((a[1] || 0) - p.pos.y) * 0.3; }
        } else {
          p.pos.set(a[0], a[1] || 0, a[2]);
          p.input.yaw = a[3] || 0;
          p.input.pitch = a[4] || 0;
        }
        p.f.hp = a[5];
        p.f.armor = a[6] || 0;
      } else {
        let st = cur[i];
        if (!st) st = cur[i] = { a: [a[0], a[1] || 0, a[2], a[3] || 0, a[4] || 0], b: [a[0], a[1] || 0, a[2], a[3] || 0, a[4] || 0], t: now };
        else {
          st.a = st.b;
          st.b = [a[0], a[1] || 0, a[2], a[3] || 0, a[4] || 0];
          st.t = now;
        }
        if (!s.noInt) {
          // сразу чуть сдвигаем к цели, чтобы не отставать на целый интервал
          p.pos.x += (st.b[0] - p.pos.x) * 0.2;
          p.pos.z += (st.b[2] - p.pos.z) * 0.2;
          p.pos.y += (st.b[1] - p.pos.y) * 0.2;
        }
      }
    }
    // счёт живых по фазам — для раунд-логики/HUD уже есть в emitState
    this._clientSnapshotApplied = true;
  }

  /** Хост: клиент ушёл — его паун становится ботом, чтобы команда не осталась без игрока. */
  takeoverBot(p) {
    if (!p) return;
    // имя не меняем: оно должно совпадать с ростeром (s.r) в снапшотах,
    // иначе у остальных клиентов тот же паун называется по-старому
    p.remote = false;
    p.isBot = true;
    p.netId = null;
    p.controller = new BotAI(this, p);
    if (!this.bots.includes(p)) this.bots.push(p);
  }

  /** Хост: покупка для удалённого пауна. Возвращает true, если покупка прошла. */
  buyItem(p, key) {
    if (!p || !this.match || this.match.phase !== 'buy') return false;
    const m = /^(.*):(\d+)$/.exec(String(key || ''));
    if (!m) return false;
    const k = m[1];
    const idx = +(m[2] || 0);
    const price = (WEAPONS[k] ? WEAPONS[k].price : (GEAR[k] ? GEAR[k].price : 99999));
    if (!WEAPONS[k] && !GEAR[k]) return false;
    if (WEAPONS[k]) {
      const w = WEAPONS[k];
      if (w.team !== 'both' && w.team !== p.team) return false;
      if (w.slot === 'grenade' && (p.grenades[k] || 0) >= (w.maxCarry || 1)) return false;
      if (w.slot === 'primary' && p.primary === k) return false;
      if (w.slot === 'secondary' && p.secondary === k) return false;
    } else {
      const g = GEAR[k];
      if (g.kind === 'armor') {
        if (k === 'armorhelmet' && p.helmet) return false;
        if (k === 'armor' && p.armor >= 100) return false;
      } else if (g.kind === 'defuser') {
        if (p.team !== 'ct' || p.defuser) return false;
      }
    }
    if (p.money < price) return false;
    p.money -= price;
    if (WEAPONS[k]) {
      p.giveWeapon(k);
    } else {
      const g = GEAR[k];
      if (g.kind === 'armor') {
        p.armor = 100;
        if (k === 'armorhelmet') p.helmet = true;
        p.f.armor = p.armor; p.f.helmet = p.helmet;
      } else if (g.kind === 'defuser') {
        p.defuser = true; p.f.hasDefuser = true;
      }
    }
    p.money = clamp(p.money, 0, 16000);
    return true;
  }

  /** Хост: компактный снапшот мира для клиентов. */
  makeSnapshot() {
    const m = this.match;
    if (!m) return null;
    const packFlags = (p) => {
      let f = 0;
      if (p.alive) f |= 1;
      if (p.scoped > 0) f |= 2;
      if (p.blind > 0) f |= 4;
      if (p.input.aimFocus) f |= 8;
      if (p.input.crouch) f |= 16;
      if (p.f.hasDefuser) f |= 32;
      if (p.f.hasBomb) f |= 64;
      if (p.plantProgress > 0.01) f |= 128;
      if (p.f.helmet) f |= 256;
      return f;
    };
    const b = this.bomb;
    let pb = null;
    const bstate = b.state === 'planted' ? 1 : b.state === 'dropped' ? 2 : b.state === 'carried' ? 0 : 3;
    pb = [bstate, b.state === 'planted' ? +b.timer.toFixed(1) : 0,
      +b.pos.x.toFixed(1), +b.pos.z.toFixed(1), b.site && b.state === 'planted' ? b.site.key : ''];
    this._snapQ = ((this._snapQ || 0) + 1) & 0xffff;
    this._snapT = (this._snapT || 0) + 0.05;
    return {
      t: 's', q: this._snapQ,
      mp: m.mapId, diff: this.difficulty === DIFFICULTY.easy ? 'easy' : this.difficulty === DIFFICULTY.hard ? 'hard' : this.difficulty === DIFFICULTY.insane ? 'insane' : 'normal',
      ph: m.phase, pt: +m.phaseT.toFixed(2), rd: m.round, st: m.scoreT, sc: m.scoreCT,
      wi: m.winner, rs: m.reason, ov: m.over ? 1 : 0, tm: m.team,
      b: pb,
      p: this.pawns.map((p) => [
        +p.pos.x.toFixed(2), +p.pos.y.toFixed(2), +p.pos.z.toFixed(2),
        +p.input.yaw.toFixed(3), +p.input.pitch.toFixed(3),
        Math.max(0, Math.round(p.f.hp)), Math.round(p.f.armor),
        +p.reloading.toFixed(2), 0,
        p.f.kills, p.f.deaths, p.money, packFlags(p), p.weaponKey,
        p.weapon.mag ? (p.f.ammo[p.weaponKey] || 0) : null,
        p.weapon.mag ? (p.f.ammo[p.weaponKey + ':reserve'] || 0) : 0,
        +p.f.crouch.toFixed(2), p.f.hasBomb ? 1 : 0,
        +p.blind.toFixed(1), p.armor, // [18] слепота (сек), [19] купленная броня
      ]),
      pk: (this.pickupQueue || []).map((it) => [it.key, +it.pos.x.toFixed(2), +it.pos.z.toFixed(2)]),
      // разбитые стёкла (id) — клиентам для синхронизации; пусто → не шлём лишнего
      gl: (this.map && this.map.brokenGlassIds && this.map.brokenGlassIds().length) ? this.map.brokenGlassIds() : undefined,
      // открытые двери (id) — клиентам для синхронизации
      dr: (this.map && this.map.openDoorIds && this.map.openDoorIds().length) ? this.map.openDoorIds() : undefined,
      // клиенту: его основное/пистолет/гранаты (у клиента нет своего инвентаря)
      inv: this.pawns.map((p) => [p.primary || '', p.secondary || '', p.defuser ? 1 : 0, p.grenades || {}]),
    };
  }

  _swapSides() {
    const m = this.match;
    for (const p of this.pawns) {
      const nt = p.team === 't' ? 'ct' : 't';
      p.team = nt;
      if (p.f) p.f.setTeam(nt);
      // пистолет по новой стороне (только если не куплен свой)
      if (!p.secondary || p.secondary === 'glock' || p.secondary === 'usp') {
        p.secondary = nt === 't' ? 'glock' : 'usp';
        p.f.weapons.secondary = p.secondary;
      }
      p.f.hasBomb = false;
    }
    [m.scoreT, m.scoreCT] = [m.scoreCT, m.scoreT];
    [m.lossT, m.lossCT] = [m.lossCT, m.lossT];
    // сторона игрока теперь другая — HUD и экран конца матча должны это знать
    if (this.player) m.team = this.player.team;
    this.onEvent({ type: 'swapSides', team: this.player ? this.player.team : m.team });
  }

  startRound(first = false) {
    const m = this.match;
    m.round++;
    if (m.round > ROUND.maxRounds) {
      this.endMatch('НИЧЬЯ', 'лимит раундов');
      return;
    }
    // смена сторон после первой половины (как в CS: 12 раундов)
    const half = ROUND.maxRounds / 2;
    let swappedThisRound = false;
    if (!m.halfSwapped && m.round > half) {
      m.halfSwapped = true;
      this._swapSides();
      swappedThisRound = true;
    }
    m.phase = 'buy';
    m.phaseT = ROUND.freeze;
    m.winner = null;
    m.reason = '';

    // бомба у случайного террориста (выдаём ПОСЛЕ сброса паунов — respawn() чистит hasBomb)
    for (const p of this.pawns) p.f.hasBomb = false;
    this.bomb.state = 'carried';
    this.bomb.timer = 0;
    this.bomb.site = null;
    this.bomb.defusing = null;
    if (this.bomb.mesh) { this.scene.remove(this.bomb.mesh); this.bomb.mesh = null; }

    // позиции: каждому пауну — своя точка, без наложения тел друг на друга.
    // В онлайне (match.online) позиции, углы и носитель бомбы фиксируются один
    // раз по индексу пауна в этом же списке this.pawns — у хоста и клиентов
    // порядок состава одинаковый, поэтому все видят одно и то же.
    const online = !!this.match.online;
    const teamPts = { t: [], ct: [] };
    for (const team of ['t', 'ct']) {
      const pts = this._spawnPoints.filter((s) => s.team === team).slice();
      if (!online) {
        for (let i = pts.length - 1; i > 0; i--) {
          const j = (Math.random() * (i + 1)) | 0;
          [pts[i], pts[j]] = [pts[j], pts[i]];
        }
      }
      teamPts[team] = pts;
    }
    if (!this.match.spawnSnap) this.match.spawnSnap = {};
    const snapKey = 'r' + m.round;
    if (!this.match.spawnSnap[snapKey]) {
      const sp = { pts: [] };
      const usedT = { t: 0, ct: 0 };
      for (let i = 0; i < this.pawns.length; i++) {
        const p = this.pawns[i];
        const def = this.mapDef.spawns[p.team];
        let pt;
        if (!online && p === this.player) {
          pt = { x: this.map.spawn[p.team].x, z: this.map.spawn[p.team].z };
        } else if (!online && !p.isBot) {
          pt = { x: this.map.spawn[p.team].x, z: this.map.spawn[p.team].z };
        } else {
          const list = teamPts[p.team];
          pt = list[usedT[p.team] % Math.max(1, list.length)] || this.map.spawn[p.team];
          usedT[p.team]++;
        }
        sp.pts.push({ x: +pt.x.toFixed(2), z: +pt.z.toFixed(2), yaw: +(def.yaw + rand(-0.15, 0.15)).toFixed(3) });
      }
      const tsIdx = [];
      for (let i = 0; i < this.pawns.length; i++) if (this.pawns[i].team === 't') tsIdx.push(i);
      sp.carrier = tsIdx.length ? tsIdx[(Math.random() * tsIdx.length) | 0] : -1;
      sp.count = this.pawns.length;
      this.match.spawnSnap[snapKey] = sp;
    }
    let sp = this.match.spawnSnap[snapKey];
    if (sp.count !== this.pawns.length) {
      // состав изменился (например, клиент отключился) — пересобираем
      delete this.match.spawnSnap[snapKey];
      if (online) { m.round--; return this.startRound(first); }
    }
    for (let i = 0; i < this.pawns.length; i++) {
      const p = this.pawns[i];
      const rec = sp.pts[i] || { x: this.map.spawn[p.team].x, z: this.map.spawn[p.team].z, yaw: this.mapDef.spawns[p.team].yaw };
      p.pos.set(rec.x, 0, rec.z);
      p.input.yaw = rec.yaw;
      p.input.pitch = 0;
      p.resetForRound({ x: rec.x, z: rec.z }, rec.yaw);
      p.roundDead = false;
      p.plantProgress = 0;
      p.defuseProgress = 0;
      if (p.controller) p.controller.onRoundStart();
    }
    {
      // назначаем носителя бомбы (после respawn, который сбрасывает hasBomb)
      for (const p of this.pawns) p.f.hasBomb = false;
      const carrier = sp.carrier >= 0 && this.pawns[sp.carrier] && this.pawns[sp.carrier].team === 't'
        ? this.pawns[sp.carrier] : (this.pawns.find((p) => p.team === 't') || null);
      if (carrier) { carrier.f.hasBomb = true; this.bomb.carrier = carrier; }
      else this.bomb.carrier = null;
    }

    // эффекты
    for (const pr of this.projectiles) {
      if (!pr.mesh) continue;
      this.scene.remove(pr.mesh);
      pr.mesh.geometry?.dispose();
      pr.mesh.material?.dispose();
    }
    this.projectiles.length = 0;
    this.effects.clear();
    this.smokes.length = 0;
    this.decoys.length = 0;
    // стёкла и двери восстанавливаются к началу раунда
    if (this.map && this.map.restoreGlass) this.map.restoreGlass();
    if (this.map && this.map.restoreDoors) this.map.restoreDoors();
    // выпавшее за прошлый раунд оружие убираем вместе с мешами
    if (this.pickupQueue) {
      for (const it of this.pickupQueue) {
        if (it.mesh) { this.scene.remove(it.mesh); this._disposeObjGroup(it.mesh); }
      }
      this.pickupQueue.length = 0;
    }
    for (const d of this.decals) {
      this.scene.remove(d);
      if (d.geometry && !d.geometry.userData?.shared) d.geometry.dispose();
      if (d.material && !d.material.userData?.shared) d.material.dispose();
    }
    this.decals.length = 0;
    this.damageTexts.length = 0;
    this.roundKills.length = 0;

    this.onEvent({ type: 'roundStart', round: m.round, team: m.team });
    this._attachViewModel();
    this.emitState();
  }

  endRound(winner, reason) {
    const m = this.match;
    if (m.phase === 'end') return;
    m.phase = 'end';
    m.phaseT = ROUND.endDelay;
    m.winner = winner;
    m.reason = reason;

    const winMoney = reason === 'bomb' ? ROUND.winBomb : reason === 'defuse' ? ROUND.winDefuse : ROUND.winKill;
    if (winner === 't') {
      m.scoreT++;
      m.lossCT++;
      m.lossT = 0;
      for (const p of this.pawns) if (p.team === 't') p.money += winMoney;
      for (const p of this.pawns) if (p.team === 'ct') p.money += ROUND.lossBase + (m.lossCT - 1) * ROUND.lossStep;
    } else {
      m.scoreCT++;
      m.lossT++;
      m.lossCT = 0;
      for (const p of this.pawns) if (p.team === 'ct') p.money += winMoney;
      for (const p of this.pawns) if (p.team === 't') p.money += ROUND.lossBase + (m.lossT - 1) * ROUND.lossStep;
    }
    // бонус за плант
    if (reason === 'bomb' || (this.bomb.state === 'planted')) {
      for (const p of this.pawns) if (p.team === 't') p.money += ROUND.plantBonus;
    }
    for (const p of this.pawns) p.money = clamp(p.money, 0, 16000);

    // гонг окончания раунда — победный или проигрышный
    this.audio.roundEnd(winner === (this.player ? this.player.team : 't'));
    if (this.net && this.net.role === 'host' && this.match.online) {
      // круг и счёт уходят клиентам только через снапшот: персональный круг
      // клиента (roundEnd) не шлём broadcast'ом, чтобы не задвоить его
      this.onEvent({ type: 'roundEnd', winner, reason, scoreT: m.scoreT, scoreCT: m.scoreCT });
    } else {
      this.onEvent({ type: 'roundEnd', winner, reason, scoreT: m.scoreT, scoreCT: m.scoreCT });
    }
    this.emitState();

    if (m.scoreT >= 13 || m.scoreCT >= 13) {
      m.pendingMatchEnd = m.scoreT >= 13 ? 't' : 'ct';
    }
  }

  endMatch(winner, reason) {
    this.match.over = true;
    this.mode = 'matchEnd';
    this.onEvent({ type: 'matchEnd', winner, reason, scoreT: this.match.scoreT, scoreCT: this.match.scoreCT });
    this.emitState();
  }

  // ---------------------------------------------------------------- loop
  _loop() {
    this._raf = requestAnimationFrame(this._loop);
    const now = performance.now();
    let dt = (now - this.lastFrame) / 1000;
    this.lastFrame = now;
    if (dt > 0.1) dt = 0.1;
    if (dt <= 0) dt = 1 / 60;
    this.fpsAvg = this.fpsAvg * 0.94 + (1 / dt) * 0.06;
    this.time += dt;
    // тикаем только если вкладка реально рисует: в headless/фоне rAF может
    // не тикать, но клиент обязан принимать снапшоты в любом случае
    this.step(dt);
    // не рендерим пустоту в меню и на паузе — это грело GPU впустую
    if (this.mode === 'playing' || this.mode === 'matchEnd') this.render();
    this._autoTune(dt);
  }

  /** Уровни графики: low / medium / high. Применяется на лету. */
  applyQuality(q) {
    if (q !== 'low' && q !== 'medium' && q !== 'high') q = 'high';
    const prev = this.quality;
    this.quality = q;
    const pr = q === 'high' ? Math.min(devicePixelRatio || 1, 1.5) : 1;
    this.renderer.setPixelRatio(pr);
    this.renderer.shadowMap.enabled = q !== 'low';
    if (this.map && this.map.sun) {
      this.map.sun.castShadow = q !== 'low';
      if (this.map.sun.shadow) this.map.sun.shadow.needsUpdate = true;
    }
    this.renderer.shadowMap.needsUpdate = true;
    if (this.bloomPass) this.bloomPass.enabled = q === 'high';
    if (this.fxaaPass) this.fxaaPass.enabled = q !== 'low';
    if (q === 'low') {
      // низкая: без 4x MSAA буфера и без цветокоррекции (зерно/виньетка — шейдер на весь экран)
      if (this.gradePass) this.gradePass.enabled = false;
    } else if (this.gradePass) {
      this.gradePass.enabled = true;
    }
    // смена теней/проходов требует пересборки материалов
    if (prev !== q) {
      this.scene.traverse((o) => { if (o.material && o.material.needsUpdate !== undefined) o.material.needsUpdate = true; });
      if (this.viewScene) this.viewScene.traverse((o) => { if (o.material && o.material.needsUpdate !== undefined) o.material.needsUpdate = true; });
    }
    this._resize();
    this._lowFpsTime = 0;
  }

  /** Авто-подбор уровня графики по GPU: renderer.info + deviceMemory + экран. */
  static autoQuality(renderer) {
    try {
      const gl = renderer && renderer.getContext && renderer.getContext();
      let name = '';
      if (gl) {
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        if (ext) name = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
      }
      const low = /swiftshader|llvmpipe|software|microsoft basic|intel.*(hd graphics [2-5]|gma)/i.test(name);
      const slow = (navigator.deviceMemory && navigator.deviceMemory <= 2) ||
        (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2);
      const small = Math.min(window.innerWidth, window.innerHeight) < 600;
      if (low || small) return 'low';
      if (slow) return 'medium';
      // дискретные/современные встроенные — high
      return 'high';
    } catch { return 'high'; }
  }

  _autoTune(dt) {
    // авто-деградация: high → medium → low при FPS < 45 дольше 1.5 с
    if (this.mode !== 'playing' || this.quality === 'low') return;
    if (this._autoQuality >= 2) return;
    if (this.fpsAvg < 45) {
      this._lowFpsTime += dt;
    } else {
      this._lowFpsTime = Math.max(0, this._lowFpsTime - dt * 0.5);
    }
    if (this._lowFpsTime > 1.5) {
      this._lowFpsTime = 0;
      this._autoQuality++;
      // запоминаем предыдущий уровень (applyQuality сам сбрасывает _lowFpsTime)
      const prevQ = this.quality;
      if (prevQ === 'high') {
        this.applyQuality('medium');
      } else if (prevQ === 'medium') {
        this.applyQuality('low');
      }
    }
  }

  step(dt) {
    if (this.mode === 'idle') return;
    if (this.mode === 'paused') return;
    const m = this.match;
    if (!m) return;

    if (this.netClient) {
      // Клиент: мир авторитетно ведёт хост. Локально только ввод игрока
      // (предсказание движения), интерполяция чужих паунов и анимации.
      if (this.player && this.player.alive) this._applyInput(dt);
      const pred = this.player;
      for (const p of this.pawns) {
        if (p.alive) {
          if (p === pred) this._movePawn(p, dt);
          else this._clientInterp(p, dt);
        } else {
          p.f.updateDead(dt);
        }
      }
      // прогресс закладки/разминирования для HUD клиента (само действие исполняет хост)
      if (pred && pred.alive) this._clientUseProgress(pred, dt);
      // затухание отдачи/разброса прицела у себя (и сброс серии, как у хоста)
      if (pred) {
        if (!pred.input.fire) pred._burst = 0;
        pred.recoil.x *= Math.max(0, 1 - dt * 5.0);
        pred.recoil.y *= Math.max(0, 1 - dt * 7.5);
        pred.spreadHeat = Math.max(0, pred.spreadHeat - dt * (pred.input.fire ? 1.1 : 2.6));
        if (pred.switchCd > 0) pred.switchCd -= dt;
      }
      this.effects.update(dt);
      this._updateTimers(dt);
      this._updateCamera(dt);
      this.emitState();
      return;
    }

    if (m.phase === 'buy') {
      m.phaseT -= dt;
      if (m.phaseT <= 0) {
        m.phase = 'live';
        m.phaseT = ROUND.live;
        this.audio.roundStart();
        this.onEvent({ type: 'live' });
      }
    } else if (m.phase === 'live') {
      m.phaseT -= dt;
    } else if (m.phase === 'end') {
      m.phaseT -= dt;
      if (m.phaseT <= 0 && !m.over && !m.pendingMatchEnd) {
        this.startRound();
      }
    }

    // конец матча по счёту (через тик, а не setTimeout — иначе в ручном step не срабатывает)
    if (m.pendingMatchEnd && m.phase === 'end' && m.phaseT <= ROUND.endDelay - 1.2) {
      const w = m.pendingMatchEnd;
      m.pendingMatchEnd = null;
      this.endMatch(w, 'счёт');
      return;
    }

    // управление игрока
    if (this.player && this.player.alive) this._applyInput(dt);

    // онлайн-хост: разминка/фаза закупки для удалённых людей — их ввод уже в p.input
    if (this.match.online) this._applyRemoteUse(dt);

    // боты
    for (const b of this.bots) if (b.controller) b.controller.think(dt);

    // движение паунов; мёртвые — анимация падения тела
    for (const p of this.pawns) {
      if (p.alive) this._movePawn(p, dt);
      else p.f.updateDead(dt);
    }
    this._updatePickups(dt);

    // бомба
    this._updateBomb(dt);

    // стрельба
    for (const p of this.pawns) if (p.alive) this._updatePawnWeapon(p, dt);

    this._updateProjectiles(dt);
    this._updateDecoys(dt);
    this.effects.update(dt);
    this._updateTimers(dt);

    // проверка условий раунда
    if (m.phase === 'live') {
      const tAlive = this.pawns.some((p) => p.team === 't' && p.alive);
      const ctAlive = this.pawns.some((p) => p.team === 'ct' && p.alive);
      if (!tAlive && !ctAlive) this.endRound('ct', 'все мертвы');
      else if (!tAlive && this.bomb.state !== 'planted') this.endRound('ct', 'все террористы мертвы');
      else if (!ctAlive) this.endRound('t', 'все спецназовцы мертвы');
      else if (m.phaseT <= 0 && this.bomb.state !== 'planted') this.endRound('ct', 'время');
    }

    if (this.player && !this.player.alive && this.spectate && m.phase !== 'end') {
      // камера следует за живым союзником
    }
    this._updateCamera(dt);
    this.emitState();
  }

  _updateTimers(dt) {
    // вода и лужи: рябь нормалей + затухание волн от шагов
    if (this.map && this.map.update) this.map.update(dt);
    for (const p of this.pawns) {
      p.blind = Math.max(0, p.blind - dt);
      p.shake = Math.max(0, p.shake - dt * 2.4);
    }
    // двери: авто-открытие при подходе живого пауна, авто-закрытие через 2.5 с после отхода
    if (!this.netClient) this._updateDoors(dt);
  }

  /** Хост: двери сами распахиваются перед живыми паунами и закрываются, когда все отошли. */
  _updateDoors(dt) {
    const doors = (this.map && this.map.doors) || null;
    if (!doors || !doors.length) return;
    for (const d of doors) {
      let near = false;
      let useNear = false;
      for (const p of this.pawns) {
        if (!p.alive) continue;
        const dx = Math.max(0, Math.abs(p.pos.x - d.x) - d.hw);
        const dz = Math.max(0, Math.abs(p.pos.z - d.z) - d.hd);
        const dist = Math.hypot(dx, dz);
        if (dist < 1.5) near = true;
        if (dist < 2.0 && p.input && p.input.use) useNear = true;
      }
      if (near || useNear) {
        d.hold = 0;
        if (!d.open) this._setDoor(d, true);
      } else if (d.open) {
        d.hold += dt;
        if (d.hold >= 2.5) { d.hold = 0; this._setDoor(d, false); }
      }
    }
  }

  _setDoor(d, open) {
    if (!d || d.open === open) return;
    if (open) { if (this.map.openDoor) this.map.openDoor(d); } else { if (this.map.closeDoor) this.map.closeDoor(d); }
    // звук у себя (если близко) и событие клиентам
    const me = this.player;
    if (me && me.eye) {
      const dx = Math.max(0, Math.abs(me.pos.x - d.x) - d.hw);
      const dz = Math.max(0, Math.abs(me.pos.z - d.z) - d.hd);
      const dist = Math.hypot(dx, dz);
      if (dist < 30) {
        let vol = Math.max(0.15, 1 - dist / 32);
        if (!this.map.grid.lineOfSight(me.pos.x, me.pos.z, d.x, d.z)) vol *= 0.6;
        this.audio.door(open, vol);
      }
    }
    if (this.match && this.match.online && this.net && this.net.role === 'host') {
      this.net.hostEvent({ type: 'fxDoor', id: d.id, open: open ? 1 : 0, x: d.x, z: d.z });
    }
  }

  /** Клиент: дверь открылась/закрылась на хосте (событие fxDoor) — проигрываем звук. */
  onRemoteDoor(e) {
    if (!e || !this.map || !this.map.doorById) return;
    const d = this.map.doorById.get(e.id);
    if (!d) return;
    const me = this.player;
    if (me && me.eye) {
      const dx = Math.max(0, Math.abs(me.pos.x - d.x) - d.hw);
      const dz = Math.max(0, Math.abs(me.pos.z - d.z) - d.hd);
      const dist = Math.hypot(dx, dz);
      if (dist < 30) {
        let vol = Math.max(0.15, 1 - dist / 32);
        if (!this.map.grid.lineOfSight(me.pos.x, me.pos.z, d.x, d.z)) vol *= 0.6;
        this.audio.door(!!e.open, vol);
      }
    }
  }

  // ---------------------------------------------------------------- input
  _applyInput(dt) {
    const p = this.player;
    const k = this.input.keys;
    const inp = p.input;
    if (document.pointerLockElement) {
      const s = this.settings.sens * 0.0022;
      inp.yaw -= this.input.dx * s;
      inp.pitch -= this.input.dy * s;
      inp.pitch = clamp(inp.pitch, -1.45, 1.45);
    }
    this.input.dx = 0; this.input.dy = 0;

    inp.forward = (k.has('KeyW') ? 1 : 0) - (k.has('KeyS') ? 1 : 0);
    inp.right = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0);
    inp.jump = k.has('Space');
    // Ctrl — точное прицеливание (присед + сведение прицела в точку), C/ShiftRight — обычный присед
    inp.aimFocus = k.has('ControlLeft') || k.has('ControlRight');
    inp.crouch = inp.aimFocus || k.has('KeyC') || k.has('ShiftRight');
    inp.walk = k.has('ShiftLeft');
    inp.fire = this.input.mouseDown && this.match.phase !== 'buy';
    inp.alt = this.input.mouse2;
    inp.reload = !!this.input.reloadQueued;
    if (this.netClient && this.input.reloadQueued) this._netReload = true;
    this.input.reloadQueued = false;
    inp.use = k.has('KeyE');

    // плант / разминирование (у клиента это ведёт хост; прогресс придёт снапшотом)
    if (!this.netClient) this._useProgress(p, dt);
    // Граната: выбрал слот — держишь в руке, бросок по ЛКМ (как в CS)
    if (p.grenadePending && !p.grenades[p.grenadePending]) p.grenadePending = null;
    if (this.input.pendingGrenade) {
      if (p.grenades[this.input.pendingGrenade] > 0) p.grenadePending = this.input.pendingGrenade;
      this.input.pendingGrenade = null;
    }
    if (p.grenadePending) {
      const down = !!this.input.mouseDown;
      if (down && !this._firePrevGrenade) {
        if (this.netClient) {
          // клиент: бросок исполнит хост, себе лишь отправляем команду
          this._netNade = p.grenadePending;
          p.grenadePending = null;
        } else {
          this.throwGrenade(p, p.grenadePending);
          if (!p.grenades[p.grenadePending]) p.grenadePending = null;
        }
      }
      this._firePrevGrenade = down;
    } else {
      this._firePrevGrenade = false;
    }
  }

  /** Плант/разминирование для одного пауна (локальный игрок — из _applyInput, удалённые — отсюда на хосте). */
  _useProgress(p, dt) {
    const b = this.bomb;
    const inp = p.input;
    if (b.state === 'planted') {
      if (p.team === 'ct' && inp.use && p.pos.distanceTo(b.pos) < 1.8) {
        p.input.crouch = true;
        const rate = p.defuser ? 1 / ROUND.defuseKit : 1 / ROUND.defuse;
        p.defuseProgress += dt * rate;
        if (p.defuseProgress >= 1) this.endRound('ct', 'defuse');
      } else {
        p.defuseProgress = Math.max(0, p.defuseProgress - dt * 2);
      }
      if (p.team === 't') p.plantProgress = Math.max(0, p.plantProgress - dt * 2);
    } else if (b.state === 'carried' && b.carrier === p) {
      const site = this._siteAt(p.pos);
      if (site && inp.use) {
        p.plantProgress += dt / ROUND.plant;
        p.input.crouch = true;
        if (Math.random() < 0.15) this.onEvent({ type: 'plantTick' });
        if (p.plantProgress >= 1) {
          this.plantBomb(p, site);
          p.plantProgress = 0;
        }
      } else {
        p.plantProgress = Math.max(0, p.plantProgress - dt * 2);
      }
    } else {
      p.plantProgress = Math.max(0, p.plantProgress - dt * 2);
      p.defuseProgress = Math.max(0, p.defuseProgress - dt * 2);
    }
  }

  /** Хост: плант/дефьюз для удалённых людей (их ввод приходит по сети, _applyInput не зовётся). */
  _applyRemoteUse(dt) {
    for (const p of this.pawns) {
      if (!p.remote || !p.alive) continue;
      this._useProgress(p, dt);
    }
  }

  /** Клиент: локальный прогресс планта/дефьюза только для полоски HUD. */
  _clientUseProgress(p, dt) {
    const b = this.bomb;
    const inp = p.input;
    if (b.state === 'planted') {
      if (p.team === 'ct' && inp.use && p.pos.distanceTo(b.pos) < 1.8) {
        const rate = (p.f.hasDefuser || p.defuser) ? 1 / ROUND.defuseKit : 1 / ROUND.defuse;
        p.defuseProgress = Math.min(1, p.defuseProgress + dt * rate);
      } else p.defuseProgress = Math.max(0, p.defuseProgress - dt * 2);
      p.plantProgress = Math.max(0, p.plantProgress - dt * 2);
    } else if (b.state === 'carried' && b.carrier === p) {
      const site = this._siteAt(p.pos);
      if (site && inp.use) p.plantProgress = Math.min(1, p.plantProgress + dt / ROUND.plant);
      else p.plantProgress = Math.max(0, p.plantProgress - dt * 2);
      p.defuseProgress = Math.max(0, p.defuseProgress - dt * 2);
    } else {
      p.plantProgress = Math.max(0, p.plantProgress - dt * 2);
      p.defuseProgress = Math.max(0, p.defuseProgress - dt * 2);
    }
  }

  /** Клиент: интерполяция чужого пауна между двумя последними снапшотами. */
  _clientInterp(p, dt) {
    const cur = this._interp;
    if (!cur) return;
    const i = this.pawns.indexOf(p);
    const st = cur[i];
    let px, py, pz, yaw, pitch;
    if (st) {
      const k = Math.min(1, dt * 12);
      const nx = p.pos.x + (st.b[0] - p.pos.x) * k;
      const ny = p.pos.y + (st.b[1] - p.pos.y) * k;
      const nz = p.pos.z + (st.b[2] - p.pos.z) * k;
      let dy = st.b[3] - p.input.yaw;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      p.input.yaw += dy * Math.min(1, dt * 14);
      p.input.pitch += ((st.b[4] || 0) - p.input.pitch) * k;
      px = nx; py = ny; pz = nz;
    } else {
      px = p.pos.x; py = p.pos.y; pz = p.pos.z;
    }
    // движение/коллизии для анимации ног: сдвигаем vel по факту
    if (dt > 0) {
      p.f.vel.x = (px - p.pos.x) / dt;
      p.f.vel.z = (pz - p.pos.z) / dt;
    }
    p.pos.set(px, py, pz);
    p.f.yaw = p.input.yaw;
    p.f.pitch = p.input.pitch;
    const wantCrouch = p.input.crouch ? 1 : 0;
    p.f.crouch += (wantCrouch - p.f.crouch) * Math.min(1, dt * 10);
    p.f.syncVisual(dt);
  }

  // ---------------------------------------------------------------- движение
  _movePawn(p, dt) {
    const f = p.f;
    const w = p.weapon;
    const speedBase = 250 / 64;                 // ≈3.9 м/с
    let speed = speedBase * (w.moveSpeed || 1);
    if (p.input.walk) speed *= 0.52;
    if (f.crouch > 0) speed *= 0.62;
    if (p.scoped > 0) speed *= 0.55;

    // цель по скорости (плавный разгон)
    const fwd = new THREE.Vector3(-Math.sin(p.input.yaw), 0, -Math.cos(p.input.yaw));
    const right = new THREE.Vector3(Math.cos(p.input.yaw), 0, -Math.sin(p.input.yaw));
    const wish = new THREE.Vector3()
      .addScaledVector(fwd, p.input.forward)
      .addScaledVector(right, p.input.right);
    if (wish.lengthSq() > 1) wish.normalize();
    const wishSpeed = wish.length() * speed;

    const accel = f.onGround ? 12 : 2.4;
    f.vel.x += (wish.x * wishSpeed - f.vel.x) * Math.min(1, accel * dt);
    f.vel.z += (wish.z * wishSpeed - f.vel.z) * Math.min(1, accel * dt);
    if (wish.lengthSq() < 0.001 && f.onGround) {
      f.vel.x *= Math.max(0, 1 - 9 * dt);
      f.vel.z *= Math.max(0, 1 - 9 * dt);
    }

    if (p.input.jump && f.onGround) {
      f.vel.y = 5.1;
      f.onGround = false;
      if (!p.isBot) this.audio.jump();
    }

    // гравитация
    f.vel.y -= 20 * dt;
    f.pos.addScaledVector(f.vel, dt);

    // коллизии со стенами и пропсами
    this.map.grid.collide(f.pos, f.radius);
    for (const c of this.map.colliders) {
      if (c.h == null) continue;
      if (c.glass && c.broken) continue; // разбитая переборка проходима
      if (c.door && c.open) continue; // открытая дверь проходима
      if (c.noWalk) continue; // верх окна: не толкаем, он и так над головой
      if (c.y0 && f.pos.y + 1.6 < c.y0) continue;
      const dx = f.pos.x - c.x, dz = f.pos.z - c.z;
      const hx = c.hw + f.radius, hz = c.hd + f.radius;
      if (Math.abs(dx) < hx && Math.abs(dz) < hz) {
        // если паун уже стоит на крышке пропса — не выталкиваем
        if (f.pos.y >= c.h - 0.06) continue;
        // низкий уступ (до 0.6 м) — просто шагаем наверх, без прыжка
        if (c.h <= 0.6 && f.vel.y <= 0.5) {
          f.pos.y = c.h;
          f.vel.y = 0;
          f.onGround = true;
          continue;
        }
        if (Math.abs(dx) / hx > Math.abs(dz) / hz) {
          f.pos.x = c.x + Math.sign(dx || 0.001) * hx;
          f.vel.x = 0;
        } else {
          f.pos.z = c.z + Math.sign(dz || 0.001) * hz;
          f.vel.z = 0;
        }
      }
    }

    // пол/приземление + приземление на пропсы (ящики, платформы)
    let groundY = 0;
    for (const c of this.map.colliders) {
      if (c.h == null) continue;
      if (c.glass && c.broken) continue;
      if (c.door && c.open) continue;
      if (c.noWalk) continue;
      const dx = f.pos.x - c.x, dz = f.pos.z - c.z;
      if (Math.abs(dx) < c.hw + f.radius * 0.5 && Math.abs(dz) < c.hd + f.radius * 0.5) {
        if (f.pos.y >= c.h - 0.06 && c.h > groundY) groundY = c.h;
      }
    }
    if (f.pos.y <= groundY) {
      if (!f.onGround && f.vel.y < -4) {
        if (!p.isBot) this.audio.land();
        this.effects.dust(f.pos.clone().setY(groundY + 0.05), 4);
      }
      f.pos.y = groundY;
      f.vel.y = 0;
      f.onGround = true;
    } else {
      f.onGround = false;
    }
    // ступенька: низкие уступы до 0.5 м проходятся без прыжка
    for (const c of this.map.colliders) {
      if (c.h == null || c.h > 0.55) continue;
      if (c.glass && c.broken) continue;
      if (c.door && c.open) continue;
      const dx = f.pos.x - c.x, dz = f.pos.z - c.z;
      const hx = c.hw + f.radius, hz = c.hd + f.radius;
      if (Math.abs(dx) < hx && Math.abs(dz) < hz && f.pos.y < c.h - 0.06 && f.pos.y > c.h - 0.55) {
        f.pos.y = c.h;
        f.onGround = true;
      }
    }
    // присед
    const wantCrouch = p.input.crouch ? 1 : 0;
    f.crouch += (wantCrouch - f.crouch) * Math.min(1, dt * 10);

    // шаги
    const sp = Math.hypot(f.vel.x, f.vel.z);
    if (sp > 1.5 && f.onGround) {
      p.footPhase += dt * sp * 1.7;
      if (p.footPhase - p.stepT > 1.35) {
        p.stepT = p.footPhase;
        this.effects.dust(f.pos.clone(), 2, 0.35);
        // лужа: кольцо-волна + брызги; обычный шаг — только пыль
        const pd = (this.map && this.map.splash) ? this.map.splash(f.pos.x, f.pos.z) : null;
        if (pd) {
          this.effects.dust(f.pos.clone().setY(0.1), 4, 0.6);
          if (p === this.player) this.audio._noiseHit && this.audio._noiseHit({ dur: 0.08, peak: 0.09, freq: 950, q: 0.9, type: 'bandpass', sweep: 420 });
        }
        if (p === this.player) this._footstepSound();
      }
    }

    f.yaw = p.input.yaw;
    f.pitch = p.input.pitch;
    f.syncVisual(dt);

    // выход за пределы арены
    const lim = MAP_HALF - 1;
    f.pos.x = clamp(f.pos.x, -lim, lim);
    f.pos.z = clamp(f.pos.z, -lim, lim);
    // pawn.pos — авторитетная позиция для логики/снапшотов; без этой синхронизации
    // у клиента предсказание двигало только f.pos, а pawn.pos оставался на спавне
    p.pos.set(f.pos.x, f.pos.y, f.pos.z);
  }

  _footstepSound() {
    if (!this.audio.ctx) return;
    if (Math.random() < 0.55) return;
    this.audio._noiseHit({ dur: 0.06, peak: 0.05, freq: 620, q: 0.7, type: 'lowpass', sweep: 260 });
  }

  // ---------------------------------------------------------------- оружие
  _updatePawnWeapon(p, dt) {
    const f = p.f;
    // защёлка выстрела (удалённые клиенты): короткий клик, чьи fi=1 и fi=0
    // пришли между шагами хоста, всё равно даёт один шаг с зажатым огнём
    let wantFire = p.input.fire;
    if (p.remote && p._fireLatch) {
      wantFire = true;
      p._fireLatch = false;
    }
    if (!wantFire) { p._burst = 0; p._firePrevDown = false; }
    p.spreadHeat = Math.max(0, p.spreadHeat - dt * (wantFire ? 1.1 : 2.6));
    p.recoil.x *= Math.max(0, 1 - dt * 5.0);
    p.recoil.y *= Math.max(0, 1 - dt * 7.5);
    if (p.reloading > 0) {
      p.reloading -= dt;
      if (p.reloading <= 0) {
        p.reloading = 0;
        p.refillAmmo();
      }
      return;
    }
    if (p.fireCd > 0) p.fireCd -= dt;
    if (p.switchCd > 0) p.switchCd -= dt;

    // перезарядка
    if (p.input.reload || p.autoReload) {
      p.input.reload = false;
      p.autoReload = false;
      const w = p.weapon;
      if (w.mag && (p.f.ammo[p.weaponKey] || 0) < w.mag && (p.f.ammo[p.weaponKey + ':reserve'] || 0) > 0) {
        p.reloading = w.reload;
        p.scoped = 0;
        p.scopeDelay = 0;
        if (p === this.player) this.audio.reload();
      }
    }

    // прицеливание (снайперка)
    if (p.scopeDelay > 0) p.scopeDelay = Math.max(0, p.scopeDelay - dt);
    if (p.weapon.scope && p === this.player) {
      if (p.input.alt && !p._altPrev) {
        p.scoped = p.scoped > 0 ? 0 : 1;
        // задержка прицеливания: первые ~0.22 с после нажатия ПКМ прицел ещё
        // «поднимается» — точность как без зума (CS2-механика)
        if (p.scoped) p.scopeDelay = 0.22;
        else p.scopeDelay = 0;
      }
      p._altPrev = p.input.alt;
    } else if (p.isBot) {
      // боты со снайперкой всегда смотрят в прицел — иначе разброс ×4 и
      // их выстрелы улетают мимо (в _firePawn без прицела spread множится на 1)
      p.scoped = p.weapon.scope ? 1 : 0;
    } else if (!p.remote) p.scoped = 0; // у удалённого прицел приходит из ввода клиента

    if (!wantFire || p.switchCd > 0 || p.grenadePending) return;
    const w = p.weapon;
    if (w.slot === 'grenade') { /* гранаты метаются по кнопке */ }
    if (w.mag) {
      const ammo = p.f.ammo[p.weaponKey] || 0;
      if (ammo <= 0) {
        if ((p.f.ammo[p.weaponKey + ':reserve'] || 0) > 0) p.autoReload = true;
        return;
      }
    }
    if (p.fireCd > 0) return;
    // полуавтоматы (пистолеты, дробовики, снайперки): один выстрел на нажатие,
    // а не очередь при зажатой ЛКМ
    if (!w.auto) {
      if (p._firePrevDown) return;
      p._firePrevDown = true;
    } else {
      p._firePrevDown = true;
    }
    const rate = w.rate || 0.5;
    // переносим остаток в следующий выстрел, чтобы темп не «плыл» на низком FPS
    p.fireCd = rate + Math.min(0, p.fireCd);
    this._firePawn(p);
  }

  _firePawn(p) {
    const w = p.weapon;
    const eye = p.eye;
    const dir = p.aimDir();
    // дрожание рук: разброс у каждого оружия свой (w.spread),
    // присед сильно сжимает конус (до 0.32 от стоячего), движение/прыжок расширяют
    const moving = Math.hypot(p.f.vel.x, p.f.vel.z);
    const heat = p.spreadHeat;
    const crouchK = Math.max(0, Math.min(1, p.f.crouch || 0));
    // точное прицеливание на Ctrl: разброс сжимается почти в точку (как «одна точка»),
    // при этом бег/прыжок всё равно не дают идеальной точности
    const focus = p.input.aimFocus ? 1 : 0;
    const spread = (w.spread || 0.01)
      * (1 + heat * (focus ? 1.2 : 2.6))
      * (1 + moving * (focus ? 0.1 : 0.22))
      // прицел снайперки ×0.25; без прицела (или пока прицел поднимается)
      // «мажет»: конус не меньше ~2.6° — как в CS2 (AWP без зума почти не попадает)
      * (w.scope ? ((!p.scoped || p.scopeDelay > 0) ? Math.max(9, 0.045 / (w.spread || 0.01)) : 0.25) : 1)
      * (p.f.onGround ? 1 : (focus ? 1.3 : 1.9))
      * (1 - (focus ? 0.9 : 0.68) * crouchK)
      * (focus && p.input.forward === 0 && p.input.right === 0 ? 0.35 : 1);
    const pellets = w.pellets || 1;

    if (w.slot === 'knife') {
      this._knifeAttack(p);
      return;
    }
    if (w.mag) p.f.ammo[p.weaponKey]--;

    const muzzle = p.muzzleWorld();
    if (p === this.player) {
      this.audio.seed(1, w);
      this.cameraShake = Math.min(0.8, (this.cameraShake || 0) + (w.kick || 1) * 0.06);
      this._fovKick = Math.min(5, (this._fovKick || 0) + (w.kick || 1) * 0.9);
      this.effects.muzzleFlash(muzzle, dir, w.slot === 'primary' ? 1.2 : 0.8);
      // вспышка выстрела на экране (от первого лица) — без неё стрельба «немая»
      this.onEvent({ type: 'shot', kick: w.kick || 1, slot: w.slot });
    } else if (this._hearable(eye) && !(this.match && this.match.online && p.remote)) {
      // громкость падает с расстоянием, ослабление сквозь стену
      // (удалённым людям звук рассылают клиентам через fxShot, а не хост)
      const d = eye.distanceTo(this.player.eye);
      let vol = Math.max(0.12, 1 - d / 40);
      if (!this.map.grid.lineOfSight(eye.x, eye.z, this.player.pos.x, this.player.pos.z)) vol *= 0.45;
      // стерео: слева/справа относительно взгляда игрока
      const pyaw = this.player.input.yaw;
      const rx = Math.cos(pyaw), rz = -Math.sin(pyaw);
      const dx = eye.x - this.player.pos.x, dz = eye.z - this.player.pos.z;
      const pan = Math.max(-0.8, Math.min(0.8, (dx * rx + dz * rz) / (Math.hypot(dx, dz) + 0.001)));
      this.audio.seed(vol, w, pan);
    }
    // трассер
    this._tmpA.copy(muzzle).addScaledVector(dir, 1.2);
    this.effects.tracer(muzzle, this._tmpA, 0.05);

    let hitAny = false, headHit = false;
    let fxEnd = null;
    const isHost = !!(this.net && this.net.role === 'host');
    const online = !!(this.match && this.match.online);
    for (let i = 0; i < pellets; i++) {
      const d = this._tmpDir.copy(dir);
      this._tmpB.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(spread);
      d.add(this._tmpB).normalize();
      // пуля летит через всю карту (96×96, диагональ ~136 м) — прострел полный;
      // падение урона по дистанции считается отдельно в _castShot через w.range
      const res = this._castShot(p, eye, d, 220);
      if (res.hit) { hitAny = true; if (res.head) headHit = true; }
      if (!fxEnd) fxEnd = res.point.clone(); else fxEnd.copy(res.point);
      if (!isHost) this.effects.tracer(muzzle, res.point, 0.055, 0.9);
    }
    // онлайн-хост: рассылаем выстрел клиентам (свой выстрел и выстрелы удалённых
    // людей), чтобы у всех были вспышка, трассер и звук
    if (isHost && fxEnd) {
      const idx = this.pawns.indexOf(p);
      if (idx >= 0) {
        this.net.hostEvent({
          type: 'fxShot', p: idx, w: p.weaponKey, sl: w.slot,
          mx: +muzzle.x.toFixed(2), my: +muzzle.y.toFixed(2), mz: +muzzle.z.toFixed(2),
          dx: +dir.x.toFixed(3), dy: +dir.y.toFixed(3), dz: +dir.z.toFixed(3),
          hx: +fxEnd.x.toFixed(2), hy: +fxEnd.y.toFixed(2), hz: +fxEnd.z.toFixed(2),
        });
      }
    }
    // Отдача и разброс: у своего игрока и у удалённых людей-клиентов на хосте.
    // Раньше блок был только для p === this.player, и у клиентов пули летели
    // строго по прицелу без подъёма и разброса (хост — авторитет выстрелов).
    if (p === this.player || p.remote) {
      // отдача: первые выстрелы вверх, дальше вверх-влево/вправо (как паттерн CS)
      p._burst = (p._burst || 0) + 1;
      const b = p._burst;
      const k = w.kick || 1;
      p.recoil.y += k * (0.0075 + Math.min(0.0065, b * 0.0009));
      p.recoil.x += k * (Math.sin(b * 0.7 + 0.4) * 0.0042 + rand(-1, 1) * 0.0024);
      p.spreadHeat = Math.min(3, p.spreadHeat + k * 0.55);
      if (p === this.player && hitAny) {
        this.onEvent({ type: 'hitmark' });
        // звук попадания в тело — раньше его не было совсем, поэтому
        // игрок не понимал, попал он или нет
        this.audio.hit();
        if (headHit) { this.onEvent({ type: 'hitmarkHead' }); this.audio.headshot(); }
      }
    }
    p.f.recoilT = 0.16;
    this._recoilViewModel(p);
    if (p.f.ammo[p.weaponKey] === 0 && (p.f.ammo[p.weaponKey + ':reserve'] || 0) > 0) p.autoReload = true;
  }

  _knifeAttack(p) {
    const eye = p.eye;
    const dir = p.aimDir();
    const w = p.weapon || WEAPONS.knife;
    let best = null, bestD = 2.6;
    for (const o of this.pawns) {
      if (!o.alive || o === p || o.team === p.team) continue;
      this._tmpA.copy(o.pos).setY(o.f.eyeH * 0.6).sub(eye);
      const dist = this._tmpA.length();
      if (dist > bestD) continue;
      if (this._tmpA.normalize().dot(dir) < 0.55) continue;
      best = o; bestD = dist;
    }
    if (best) {
      // удар в спину: цель смотрит ОТ атакующего, т.е. скалярное произведение
      // взгляда цели и направления на атакующего отрицательное
      const toAttacker = this._tmpB.copy(p.pos).sub(best.pos).setY(0).normalize();
      const look = this._tmpC.set(-Math.sin(best.input.yaw), 0, -Math.cos(best.input.yaw));
      const fromBack = look.dot(toAttacker) < -0.55;
      // нож не «стреляет в голову»: удар фиксированный, спина — ×4.5 по таблице
      const base = fromBack ? (w.backstab || 180) : (w.damage || 40);
      this._damage(best, base, p, 'knife', false, 'chest');
      if (p === this.player) {
        this.onEvent({ type: 'hitmark' });
        this.audio.hit();
        if (fromBack) this.onEvent({ type: 'backstab' });
      }
    }
    if (p === this.player) this.audio.slash();
    this._tmpA.copy(eye).addScaledVector(dir, 1.0);
    this.effects.tracer(eye, this._tmpA, 0.05, 0.4);
  }

  _castShot(src, eye, dir, range) {
    // стены: шаг по сетке; деревянные ящики пробиваются с падением урона
    let wallDist = range;
    const wallHit = this._raycastWalls(eye, dir, range);
    if (wallHit) wallDist = wallHit.dist;
    // стекло: первая пуля разбивает его и останавливается сама; следующая летит насквозь
    if (wallHit && wallHit.glass) {
      const gl = wallHit.glass;
      this.effects.glassShards(wallHit.point, dir, gl);
      this._breakGlass(gl, wallHit.point, dir);
    }
    // вход в пробитый ящик храним и при промахе (луч вышел за range/в небо)
    const penEntry = (wallHit && wallHit.penEntry) || this._lastPenEntry || null;
    const penMult = wallHit && wallHit.penEntry ? wallHit.pen : (this._lastPenMult || 1);

    let best = null, bestDist = wallDist;
    for (const o of this.pawns) {
      if (!o.alive || o === src || o.team === src.team) continue;
      const hit = this._raySphere(eye, dir, o);
      if (hit && hit.dist < bestDist) {
        best = { pawn: o, dist: hit.dist, head: hit.head, zone: hit.zone || 'chest' };
        bestDist = hit.dist;
      }
    }
    // дым: пуля гаснет на входе в облако (как в CS2) — иначе дым ничего не решает
    if (this.effects.smokesFx && this.effects.smokesFx.length) {
      const step = 0.75;
      for (let t = 1.2; t < bestDist; t += step) {
        const px = eye.x + dir.x * t, py = eye.y + dir.y * t, pz = eye.z + dir.z * t;
        if (this._inSmoke(px, py, pz)) {
          best = null;
          bestDist = t;
          break;
        }
      }
    }
    const point = this._tmpPoint.copy(eye).addScaledVector(dir, Math.min(bestDist, range));
    if (best) {
      const w = src.weapon;
      let dmg = w.damage || 30;
      const falloff = w.falloff || 0;
      const k = clamp(1 - (best.dist / (w.range || 60)) * falloff * 1.4, 0.18, 1);
      dmg *= k;
      // пуля прошла сквозь дерево до цели — урон режется (pen кажого ящика)
      if (penEntry && best.dist > penEntry.dist) {
        dmg *= penMult;
        // вход в ящик: искра/щепки на входе, пуля летит дальше
        this.effects.spark(penEntry.point, penEntry.normal);
      }
      this._damage(best.pawn, dmg, src, w.key, best.head, best.zone);
      // крови/брызг побольше: попадание должно читаться издалека
      this.effects.goo(point, dir, best.head ? 18 : 11, best.head ? 1.7 : 1.05);
      if (src === this.player) {
        // короткий толчок цели, чтобы тело дёрнулось от пули
        best.pawn.f.hitFlash = 0.18;
        best.pawn.f.recoilT = 0.18;
      }
    } else if (wallHit) {
      if (wallHit.glass) {
        // стекло уже разбито выше: осколки и звон, без искры и дырки от пули
        if (src === this.player) this.audio.glassBreak();
      } else {
        this.effects.spark(point, wallHit.normal);
        if (src === this.player) this.audio.impact();
      }
    } else if (penEntry) {
      // пуля ушла сквозь ящик и никого не задела — щепки на входе
      this.effects.spark(penEntry.point, penEntry.normal);
    }
    this._shotResult.hit = !!best;
    this._shotResult.head = best ? best.head : false;
    return this._shotResult;
  }

  /** Разбить стекло (локально + сообщить клиентам, если хост). */
  _breakGlass(gl, point, dir) {
    if (!gl || gl.broken) return false;
    if (this.map && this.map.breakGlass) this.map.breakGlass(gl);
    if (this.match && this.match.online && this.net && this.net.role === 'host') {
      this.net.hostEvent({
        type: 'fxGlass', id: gl.id,
        x: +(point ? point.x : gl.x).toFixed(2), y: +(point ? point.y : gl.y).toFixed(2), z: +(point ? point.z : gl.z).toFixed(2),
      });
    }
    return true;
  }

  /** Клиент: стекло разбито хостом (событие fxGlass или снапшот). */
  onRemoteGlass(e) {
    if (!e || !this.map) return;
    const gl = this.map.glassById ? this.map.glassById.get(e.id) : null;
    if (!gl) return;
    const wasBroken = gl.broken;
    const changed = this.map.breakGlass(gl);
    if (!changed && wasBroken) return;
    const pos = new THREE.Vector3(e.x != null ? e.x : gl.x, e.y != null ? e.y : gl.y, e.z != null ? e.z : gl.z);
    const me = this.player;
    if (me && me.eye) {
      const d = pos.distanceTo(me.eye);
      if (d < 34) {
        let vol = Math.max(0.15, 1 - d / 36);
        if (!this.map.grid.lineOfSight(pos.x, pos.z, me.pos.x, me.pos.z)) vol *= 0.55;
        this.audio.glassBreak(vol);
      }
    }
    this.effects.glassShards(pos, null, gl);
  }

  /** Точка внутри дымового облака (кроме огня)? Пули и обзор сквозь дым не проходят. */
  _inSmoke(px, py, pz) {
    const list = this.effects.smokesFx;
    if (!list || !list.length) return false;
    for (const s of list) {
      if (s.fire || s.t < 0.4) continue;
      const o = s.obj.position;
      const dy = py - (o.y + 1.0);
      const r = (s.radius || 4) * 0.9;
      const dx = px - o.x, dz = pz - o.z;
      if (dx * dx + dz * dz + dy * dy * 0.35 < r * r) return true;
    }
    return false;
  }

  _raySphere(eye, dir, pawn) {
    // приближение: цилиндр по телу + сфера головы
    const bodyH = 1.25;
    const feet = pawn.f.pos;
    const headY = feet.y + pawn.f.eyeH + 0.06 - pawn.f.crouch * 0.42;
    // голова
    const hdx = feet.x - eye.x, hdy = headY - eye.y, hdz = feet.z - eye.z;
    const tHead = hdx * dir.x + hdy * dir.y + hdz * dir.z;
    if (tHead > 0) {
      const px = eye.x + dir.x * tHead - feet.x;
      const py = eye.y + dir.y * tHead - headY;
      const pz = eye.z + dir.z * tHead - feet.z;
      if (px * px + py * py + pz * pz < 0.24 * 0.24) return { dist: tHead, head: true };
    }
    // тело (цилиндр)
    const ox = eye.x - feet.x, oz = eye.z - feet.z;
    const a = dir.x * dir.x + dir.z * dir.z;
    if (a < 1e-6) return null;
    const b = 2 * (ox * dir.x + oz * dir.z);
    const c = ox * ox + oz * oz - pawn.f.radius * pawn.f.radius * 1.35;
    const disc = b * b - 4 * a * c;
    if (disc < 0) return null;
    const sq = Math.sqrt(disc);
    let t = (-b - sq) / (2 * a);
    if (t < 0) t = (-b + sq) / (2 * a);
    if (t < 0) return null;
    const y = eye.y + dir.y * t - feet.y;
    if (y < 0.08 || y > bodyH + 0.2) return null;
    // зона: ноги 0..0.42, живот 0.42..0.72, грудь 0.72..1.22
    let zone = 'chest';
    if (y < 0.42) zone = 'legs';
    else if (y < 0.72) zone = 'stomach';
    return { dist: t, head: false, zone };
  }

  _raycastWalls(eye, dir, range) {
    // DDA по клеткам; деревянные пропсы (pen) пробиваются: запоминаем вход и
    // множитель урона, а пуля летит дальше до первой твёрдой стены
    const g = this.map.grid;
    const step = 0.18;
    let px = eye.x, py = eye.y, pz = eye.z;
    let inPen = null;
    let penEntry = null;
    let penMult = 1;
    this._lastPenEntry = null;
    this._lastPenMult = 1;
    for (let t = step; t < range; t += step) {
      const x = eye.x + dir.x * t;
      const z = eye.z + dir.z * t;
      const y = eye.y + dir.y * t;
      if (y < 0.02) {
        this._tmpHitPoint.set(x, 0.02, z);
        this._tmpHitNormal.set(0, 1, 0);
        return { dist: t, point: this._tmpHitPoint, normal: this._tmpHitNormal, penEntry, pen: penMult };
      }
      if (y > 4.6) { px = x; py = y; pz = z; continue; }
      if (!g.openAt(x, z)) {
        this._tmpHitPoint.set(x, y, z);
        this._tmpHitNormal.set(px - x, 0, pz - z).normalize();
        return { dist: t, point: this._tmpHitPoint, normal: this._tmpHitNormal, penEntry, pen: penMult };
      }
      // стекло: целая панель/окно останавливает пулю (её сразу разобьёт _castShot),
      // разбитое — пропускаем
      const gl = this.map.glassHit ? this.map.glassHit(x, y, z) : null;
      if (gl) {
        this._tmpHitPoint.set(x, y, z);
        this._tmpHitNormal.set(-dir.x, 0, -dir.z).normalize();
        return { dist: t, point: this._tmpHitPoint, normal: this._tmpHitNormal, penEntry, pen: penMult, glass: gl };
      }
      // закрытая дверь останавливает пулю; открытая — пропускается
      const dr = this.map.doorHit ? this.map.doorHit(x, y, z) : null;
      if (dr) {
        this._tmpHitPoint.set(x, y, z);
        this._tmpHitNormal.set(-dir.x, 0, -dir.z).normalize();
        return { dist: t, point: this._tmpHitPoint, normal: this._tmpHitNormal, penEntry, pen: penMult, door: dr };
      }
      // пропсы
      let hitC = null;
      for (const c of this.map.colliders) {
        if (c.glass) continue; // стекло обрабатывается выше (и пропускается после разбития)
        if (c.door) continue; // двери обрабатываются выше (doorHit)
        if (Math.abs(x - c.x) < c.hw && Math.abs(z - c.z) < c.hd && y < (c.h || 1.2)) {
          if (c.y0 && y < c.y0) continue;
          hitC = c; break;
        }
      }
      if (hitC) {
        if (hitC.pen) {
          // вошли в пробиваемый ящик — фиксируем вход один раз и летим дальше
          if (inPen !== hitC) {
            inPen = hitC;
            penMult *= hitC.pen;
            if (!penEntry) {
              this._tmpPenPoint.set(x, y, z);
              this._tmpPenNormal.set(-dir.x, 0, -dir.z).normalize();
              penEntry = { dist: t, point: this._tmpPenPoint, normal: this._tmpPenNormal };
            }
          }
        } else {
          this._tmpHitPoint.set(x, y, z);
          this._tmpHitNormal.set(-dir.x, 0, -dir.z).normalize();
          return { dist: t, point: this._tmpHitPoint, normal: this._tmpHitNormal, penEntry, pen: penMult };
        }
      } else if (inPen) {
        inPen = null; // вышли из ящика
      }
      px = x; py = y; pz = z;
    }
    this._lastPenEntry = penEntry;
    this._lastPenMult = penMult;
    return null;
  }

  _hearable(pos) {
    if (!this.player) return false;
    return pos.distanceTo(this.player.eye) < 34;
  }

  _damage(target, dmg, attacker, weaponKey, head, zone = 'chest') {
    if (!target.alive) return;
    const w = WEAPONS[weaponKey] || { armorPen: 0.6, headMul: 4.0 };
    // шум выстрела: боты рядом (в т.ч. вне конуса зрения) на секунду настораживаются
    if (weaponKey !== 'knife' && weaponKey !== 'he' && weaponKey !== 'molotov') this.lastShotT = this.time;
    let d = dmg;
    // ---- зоны попадания CS2 ----
    if (head) d *= (w.headMul || 4.0);
    else if (zone === 'stomach') d *= 1.25;
    else if (zone === 'legs') d *= 0.75;
    else d *= 1.0;
    // ---- броня: реальная формула CS ----
    const armored = target.f.armor > 0 && (!head || target.f.helmet);
    if (armored) {
      const pen = w.armorPen ?? 0.6;
      const afterArmor = d * pen;
      let armorLoss = (d - afterArmor) * 0.5;
      if (armorLoss > target.f.armor) {
        // броня не выдерживает — урон растёт до полного
        armorLoss = target.f.armor;
        d = d - armorLoss;
        target.f.armor = 0;
      } else {
        target.f.armor = Math.max(0, target.f.armor - armorLoss);
        d = afterArmor;
      }
    }
    // потраченная броня остаётся потраченной: переносим в p.armor, иначе
    // следующий раунд бесплатно восстанавливал 100 брони
    target.armor = Math.max(0, Math.round(target.f.armor));
    target.f.hp -= d;
    target.f.hitFlash = 0.16;
    target.lastDamageFrom = attacker;
    const online = !!(this.match && this.match.online);
    const net = this.net;
    const isHost = !!(net && net.role === 'host');
    if (target === this.player) {
      this.cameraShake = Math.min(1.2, (this.cameraShake || 0) + 0.45);
      this._hurtFlash = Math.min(1.4, (this._hurtFlash || 0) + 0.55);
      this.audio.hurt();
      this.onEvent({ type: 'hurt', hp: Math.max(0, Math.round(target.f.hp)), dmg: Math.round(d), from: attacker ? attacker.name : '', head, zone,
        ax: attacker ? attacker.pos.x : target.pos.x, az: attacker ? attacker.pos.z : target.pos.z,
        px: target.pos.x, pz: target.pos.z, yaw: target.input.yaw });
    } else if (attacker === this.player) {
      this.onEvent({ type: 'damage', name: target.name, hp: Math.max(0, Math.round(target.f.hp)), head, zone, dmg: Math.round(d) });
      if (online && isHost && target.remote && net) {
        // клиенту-жертве — уведомление об уроне для его HUD
        net.sendTo(target.netId, { type: 'hurt', hp: Math.max(0, Math.round(target.f.hp)), dmg: Math.round(d), from: attacker.name, head, zone,
          ax: attacker.pos.x, az: attacker.pos.z, px: target.pos.x, pz: target.pos.z, yaw: target.input.yaw });
      }
    }
    // бот чувствует урон
    if (target.isBot && target.controller && attacker) target.controller.onDamaged(attacker);
    // онлайн-хост: удалённому стрелку — хитмаркер/цифра урона
    if (online && isHost && attacker && attacker.remote && attacker !== target && net) {
      net.sendTo(attacker.netId, { type: head ? 'hitmarkHead' : 'hitmark' });
      net.sendTo(attacker.netId, { type: 'damage', name: target.name, hp: Math.max(0, Math.round(target.f.hp)), head, zone, dmg: Math.round(d) });
    }

    if (target.f.hp <= 0) {
      target.f.hp = 0;
      this._killPawn(target, attacker, weaponKey, head);
    }
  }

  _killPawn(target, attacker, weaponKey, head) {
    if (!target.alive) return;
    target.alive = false;
    const impulse = new THREE.Vector3(
      (target.pos.x - (attacker ? attacker.pos.x : target.pos.x)) * 0.3,
      0,
      (target.pos.z - (attacker ? attacker.pos.z : target.pos.z)) * 0.3,
    );
    target.f.die(impulse, target.input.yaw);
    target.roundDead = true;
    if (attacker) attacker.f.kills++;
    // deaths++ делает FighterPawn.die() — здесь не дублируем
    // общий киллфид: видят все убийства, не только свои
    const wAll = WEAPONS[weaponKey];
    const online = !!(this.match && this.match.online);
    const isHost = !!(this.net && this.net.role === 'host');
    const wName = wAll ? wAll.name : weaponKey;
    const reward = wAll && wAll.killReward != null ? wAll.killReward : 300;
    // имена для сети: локальный паун хоста назван «ТЫ» — клиентам его имя не подходит
    const netName = (p, fallback) => (p === this.player && online && isHost ? ((this.net && this.net.name) || 'ХОСТ') : (p ? p.name : fallback));
    const killerDisp = netName(attacker, 'мир');
    const victimDisp = netName(target, 'враг');
    this.onEvent({
      type: 'killAny',
      killer: attacker ? attacker.name : 'мир',
      victim: target.name,
      weapon: wAll ? wAll.short || wAll.name : weaponKey,
      head,
      killerIsPlayer: attacker === this.player,
      victimIsPlayer: target === this.player,
      // сетевые id участников: клиенты по ним сами решают, кто из них «ТЫ» в киллфиде
      killerId: attacker && attacker.remote ? attacker.netId : (attacker === this.player && online && isHost ? (this.net && this.net.id) || null : null),
      victimId: target && target.remote ? target.netId : (target === this.player && online && isHost ? (this.net && this.net.id) || null : null),
    });
    if (online && isHost && this.net) {
      // клиентам — персональные награды: убийце «kill»+деньги, жертве «death»
      for (const p of [attacker, target]) {
        if (p && p.remote && p.netId) {
          if (p === attacker) {
            this.net.sendTo(p.netId, { type: 'kill', name: victimDisp, weapon: wName, head, reward });
          } else if (p === target) {
            this.net.sendTo(p.netId, { type: 'death', killer: killerDisp });
          }
        }
      }
    }
    if (attacker && attacker !== this.player && attacker.remote) {
      // удалённый убийца: деньги всё равно начисляем его пауну
      attacker.money = clamp(attacker.money + reward, 0, 16000);
    }
    if (attacker === this.player) {
      this.audio.splat();
      this.onEvent({ type: 'kill', name: target.name, weapon: wName, head });
      this.player.money = clamp(this.player.money + reward, 0, 16000);
    } else if (target === this.player) {
      this.audio.death();
      this.onEvent({ type: 'death', killer: killerDisp });
      // спектатор за союзника
      const mate = this.pawns.find((p) => p.team === this.player.team && p.alive && !p.isBot) ||
        this.pawns.find((p) => p.team === this.player.team && p.alive);
      this.spectate = mate || null;
    }

    // выпавшая бомба
    if (target.f.hasBomb) {
      target.f.hasBomb = false;
      this.bomb.state = 'dropped';
      this.bomb.pos.copy(target.pos);
      this.bomb.droppedAt = this.time;
      this.bomb.carrier = null;
      this._spawnBombMesh(target.pos);
    }
    // выпавшее оружие — лежит на земле, подбирается живыми (кто ближе)
    if (target.primary) this._dropWeapon(target.primary, target.pos);
  }

  _disposeObjGroup(root) {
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

  /** Уронить основное оружие убитого: модель на земле + запись в очереди подбора. */
  _dropWeapon(key, pos) {
    if (!key || !this.pickupQueue) return;
    // чистим самые старые, чтобы очередь не росла бесконечно
    while (this.pickupQueue.length >= 10) {
      const old = this.pickupQueue.shift();
      if (old.mesh) { this.scene.remove(old.mesh); this._disposeObjGroup(old.mesh); }
    }
    let mesh = null;
    try {
      mesh = buildWorldWeapon(key);
      mesh.position.set(pos.x, 0.16, pos.z);
      mesh.rotation.set(0, Math.random() * 6.28, Math.PI / 2);
      mesh.scale.setScalar(1.0);
      mesh.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
      this.scene.add(mesh);
    } catch { mesh = null; }
    this.pickupQueue.push({ key, pos: pos.clone(), t: this.time, mesh });
  }

  _updatePickups(dt) {
    if (!this.pickupQueue || !this.pickupQueue.length) return;
    for (let i = this.pickupQueue.length - 1; i >= 0; i--) {
      const it = this.pickupQueue[i];
      // оружие лежит 25 секунд, потом исчезает
      if (this.time - it.t > 25) {
        if (it.mesh) { this.scene.remove(it.mesh); this._disposeObjGroup(it.mesh); }
        this.pickupQueue.splice(i, 1);
        continue;
      }
      // подбирает ближайший живой паун (кроме стоящих в закупке)
      if (this.match && this.match.phase === 'buy') continue;
      let who = null, best = 1.35;
      for (const p of this.pawns) {
        if (!p.alive) continue;
        const d = Math.hypot(p.pos.x - it.pos.x, p.pos.z - it.pos.z);
        if (d < best) {
          // берёт, если нет своей основной или она дешевле лежащей
          const cur = p.primary ? (WEAPONS[p.primary]?.price || 0) : -1;
          const nw = WEAPONS[it.key]?.price || 0;
          if (cur < nw) { best = d; who = p; }
        }
      }
      if (who) {
        if (who.primary && who.primary !== it.key) {
          // старая пушка остаётся лежать на том же месте
          const oldKey = who.primary;
          who.giveWeapon(it.key);
          if (it.mesh) { this.scene.remove(it.mesh); this._disposeObjGroup(it.mesh); it.mesh = null; }
          this.pickupQueue.splice(i, 1);
          if (oldKey && oldKey !== it.key) {
            const pm = buildWorldWeapon(oldKey);
            pm.position.set(it.pos.x, 0.16, it.pos.z);
            pm.rotation.set(0, who.input.yaw, Math.PI / 2);
            this.scene.add(pm);
            this.pickupQueue.push({ key: oldKey, pos: it.pos.clone(), t: this.time, mesh: pm });
          }
        } else {
          who.giveWeapon(it.key);
          if (it.mesh) { this.scene.remove(it.mesh); this._disposeObjGroup(it.mesh); it.mesh = null; }
          this.pickupQueue.splice(i, 1);
        }
      }
    }
  }

  // ---------------------------------------------------------------- бомба
  _spawnBombMesh(pos) {
    if (this.bomb.mesh) {
      // убирая меш бомбы, освобождаем его геометрию и материалы: иначе каждая
      // постановка/подбор бомбы оставляла в памяти 2 геометрии навсегда
      this.scene.remove(this.bomb.mesh);
      this.bomb.mesh.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
      });
      this.bomb.mesh = null;
      this.bomb.light = null;
    }
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.2, 0.22),
      new THREE.MeshStandardMaterial({ color: 0x2c2a26, roughness: 0.7, metalness: 0.2 }),
    );
    body.castShadow = true;
    g.add(body);
    const light = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xff3a1a }),
    );
    light.position.set(0.1, 0.11, 0);
    g.add(light);
    g.position.copy(pos).setY(0.11);
    this.scene.add(g);
    this.bomb.mesh = g;
    this.bomb.light = light;
  }

  _updateBomb(dt) {
    const b = this.bomb;
    if (b.state === 'carried') {
      if (b.carrier && b.carrier.alive) {
        b.pos.copy(b.carrier.pos);
      } else if (b.carrier) {
        b.state = 'dropped';
        b.pos.copy(b.carrier.pos);
        this.bomb.carrier = null;
        this._spawnBombMesh(b.pos);
      }
    } else if (b.state === 'dropped') {
      for (const p of this.pawns) {
        if (!p.alive || p.team !== 't') continue;
        if (p.pos.distanceTo(b.pos) < 1.4) {
          b.state = 'carried';
          b.carrier = p;
          p.f.hasBomb = true;
          if (b.mesh) {
            this.scene.remove(b.mesh);
            b.mesh.traverse((o) => {
              if (o.geometry) o.geometry.dispose();
              if (o.material) o.material.dispose();
            });
            b.mesh = null;
            b.light = null;
          }
          if (p === this.player) this.audio.pickup();
          break;
        }
      }
    } else if (b.state === 'planted') {
      b.timer -= dt;
      if (b.mesh && b.light) {
        const blink = Math.sin(this.time * (b.timer < 10 ? 20 : 9)) > 0 ? 1 : 0.15;
        b.light.material.color.setRGB(blink, blink * 0.16, 0.02);
        // писк бомбы: ускоряется по мере приближения взрыва
        this._beepT = (this._beepT || 0) - dt;
        if (this._beepT <= 0) {
          const fast = b.timer < 10;
          this._beepT = fast ? 0.16 : (b.timer < 25 ? 0.5 : 1.0);
          if (blink > 0.5) this.audio.bombBeep(fast ? 2 : 1);
        }
      }
      if (b.timer <= 0) {
        this._bombExplode();
      }
    }
  }

  _siteAt(pos) {
    for (const s of this.mapDef.sites) {
      if (Math.hypot(pos.x - s.x, pos.z - s.z) < s.r) return s;
    }
    return null;
  }

  tryPlant(p) {
    if (this.bomb.state !== 'carried' || this.bomb.carrier !== p) return false;
    const site = this._siteAt(p.pos);
    if (!site) return false;
    if (p.input.crouch) {
      p.plantProgress += 1 / ROUND.plant;
      p.f.crouch = Math.min(1, p.f.crouch + 0.02);
    } else {
      p.plantProgress = 0;
    }
    return p.plantProgress >= 1;
  }

  plantBomb(p, site) {
    const b = this.bomb;
    if (b.state !== 'carried') return;
    b.state = 'planted';
    b.timer = ROUND.bomb;
    b.plantedAt = this.time;
    b.site = site;
    for (const q of this.pawns) if (b.carrier === q || p === q) q.f.hasBomb = false;
    b.carrier = null;
    p.f.hasBomb = false;
    b.pos.copy(p.pos);
    this._spawnBombMesh(p.pos);
    this.onEvent({ type: 'planted', site: site.key });
  }

  _bombExplode() {
    const b = this.bomb;
    b.state = 'exploded';
    if (this.match && this.match.online && this.net && this.net.role === 'host') {
      this.net.hostEvent({ type: 'fxBoom', x: +b.pos.x.toFixed(2), z: +b.pos.z.toFixed(2) });
    }
    this.effects.explosion(b.pos.clone(), 18);
    this.audio.boom();
    for (const p of this.pawns) {
      if (!p.alive) continue;
      const d = p.pos.distanceTo(b.pos);
      if (d < 16) this._damage(p, 500 * (1 - d / 16), null, 'he', false);
    }
    if (b.mesh) { this.scene.remove(b.mesh); b.mesh = null; }
    this.endRound('t', 'bomb');
  }

  // ---------------------------------------------------------------- гранаты
  _fxNade(kind, pos, r, dur) {
    const key = kind === 'he' ? 'he' : kind === 'flash' ? 'flash' : kind === 'smoke' ? 'smoke' : kind === 'decoy' ? 'decoy' : 'molotov';
    if (this._detFxSuppress) return;
    if (key === 'he') { this.effects.explosion(pos, r || 6); this.audio.boom(); }
    else if (key === 'flash') { this.effects.flash(pos); this.audio.boom(); }
    else if (key === 'smoke') { this.effects.smokeBlob(pos, r || 4, dur || 18); this.audio.goo(); }
    else if (key === 'molotov') { this.effects.fireBlob(pos, r || 3.8, dur || 7); this.audio.boom(); }
    else if (key === 'decoy') { this.effects.dust(pos, 3, 1); this.audio.launch(); }
  }

  _updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const g = this.projectiles[i];
      g.t += dt;
      g.fuse -= dt;
      g.vel.y -= (g.cfg.gravity || 14) * dt;
      g.pos.addScaledVector(g.vel, dt);
      // стены
      const before = g.pos.clone();
      this.map.grid.collide(g.pos, 0.1);
      if (g.pos.distanceTo(before) > 0.001) {
        g.vel.x *= -0.45; g.vel.z *= -0.45;
        if (g.cfg.type === 'flash') g.vel.multiplyScalar(0.9);
      }
      if (g.pos.y <= 0.08) {
        g.pos.y = 0.08;
        g.vel.y *= -0.42;
        g.vel.x *= 0.72; g.vel.z *= 0.72;
        // молотов разбивается о землю (а не взрывается в воздухе по таймеру)
        if (g.cfg.type === 'molotov') { g.fuse = Math.min(g.fuse, 0); }
      }
      if (g.mesh) g.mesh.position.copy(g.pos);
      if (g.fuse <= 0) {
        this._detonate(g);
        this.projectiles.splice(i, 1);
        if (g.mesh) {
          this.scene.remove(g.mesh);
          g.mesh.geometry?.dispose();
          g.mesh.material?.dispose();
        }
      }
    }
  }

  throwGrenade(p, key) {
    const w = WEAPONS[key];
    if (!w || (p.grenades[key] || 0) <= 0) return;
    p.grenades[key]--;
    const dir = p.aimDir();
    const eye = p.eye.clone();
    const start = eye.clone().addScaledVector(dir, 0.45);
    const vel = dir.clone().multiplyScalar(w.speed || 24);
    vel.y += 2.2;
    this._spawnGrenade(key, start, vel, p);
    if (p === this.player) this.audio.launch();
    if (this.match && this.match.online && this.net && this.net.role === 'host' && p !== this.player) {
      // клиенты уже летят своей гранатой? нет — граната авторитетна на хосте;
      // рисуем её локально у себя и всё, у клиентов она появится из fxNade на взрыве
    }
  }

  _spawnGrenade(key, pos, vel, owner) {
    const w = WEAPONS[key] || {};
    const cfg = {
      type: key === 'he' ? 'he' : key === 'flash' ? 'flash' : key === 'smoke' ? 'smoke' : key === 'decoy' ? 'decoy' : 'molotov',
      radius: w.radius || 6, damage: w.damage || 0, dps: w.dps || 0,
      fuse: key === 'molotov' ? 0.75 : (w.fuse || 1.6),
      gravity: 14, duration: w.duration || 0, blindTime: w.blindTime || 0,
    };
    if (key === 'decoy') {
      // дека «стреляет» тем стволом, что был в руках при броске (как в CS2)
      const wk = owner && owner.weaponKey;
      cfg.shotW = (wk && wk !== 'knife' && WEAPONS[wk] && WEAPONS[wk].slot !== 'grenade')
        ? wk : ((owner && owner.primary) || (owner && owner.secondary) || 'ak47');
    }
    let mesh = null;
    if (key === 'smoke' || key === 'molotov') {
      mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.07, 0.17, 10),
        new THREE.MeshStandardMaterial({ color: key === 'smoke' ? 0x5a6a58 : 0x8a3a1c, roughness: 0.8 }),
      );
    } else if (key === 'decoy') {
      mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.17, 10), new THREE.MeshStandardMaterial({ color: 0xb9a23a, roughness: 0.7 }));
    } else if (key === 'flash') {
      mesh = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), new THREE.MeshStandardMaterial({ color: 0xd8d6b0, roughness: 0.4 }));
    } else {
      mesh = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 8), new THREE.MeshStandardMaterial({ color: 0x3a4a2a, roughness: 0.6, metalness: 0.3 }));
    }
    mesh.position.copy(pos);
    this.scene.add(mesh);
    this.projectiles.push({ key, cfg, pos: pos.clone(), vel: vel.clone(), fuse: cfg.fuse, t: 0, mesh, owner, bounces: 0 });
  }

  _detonate(g) {
    const c = g.cfg;
    // онлайн-хост: рассылаем взрыв гранаты клиентам (эффекты/звук на всех)
    if (this.match && this.match.online && this.net && this.net.role === 'host') {
      this.net.hostEvent({ type: 'fxNade', k: c.type, x: +g.pos.x.toFixed(2), y: +g.pos.y.toFixed(2), z: +g.pos.z.toFixed(2), r: c.radius, dur: c.duration || 0 });
    }
    if (c.type === 'he') {
      this.effects.explosion(g.pos, c.radius);
      this.audio.boom();
      for (const p of this.pawns) {
        if (!p.alive) continue;
        const d = p.pos.distanceTo(g.pos);
        if (d > c.radius) continue;
        // не бьёт через стену
        if (!this.map.grid.lineOfSight(g.pos.x, g.pos.z, p.pos.x, p.pos.z) && d > 1.5) continue;
        // в эпицентре — ~98 (таблица CS2), к краю радиуса линейно к нулю
        const dmg = c.damage * Math.max(0, 1 - d / c.radius) * 0.98;
        this._damage(p, dmg, g.owner, 'he', false);
      }
    } else if (c.type === 'flash') {
      this.effects.flash(g.pos);
      this.audio.boom();
      for (const p of this.pawns) {
        if (!p.alive) continue;
        const eye = p.eye;
        const d = eye.distanceTo(g.pos);
        if (d > c.radius) continue;
        if (!this.map.grid.lineOfSight(g.pos.x, g.pos.z, p.pos.x, p.pos.z)) continue;
        const dirTo = g.pos.clone().sub(eye).normalize();
        const look = p.aimDir();
        const facing = dirTo.dot(look);
        if (facing > -0.2) p.blind = Math.max(p.blind, c.blindTime * (1 - d / c.radius) * (facing > 0.6 ? 1 : 0.5));
      }
    } else if (c.type === 'smoke') {
      this.effects.smokeBlob(g.pos, c.radius, c.duration);
      this.audio.goo();
    } else if (c.type === 'molotov') {
      this.effects.fireBlob(g.pos, c.radius, c.duration);
      this.audio.boom();
      this._addFire(g.pos, c.radius, c.duration, c.dps, g.owner);
    } else if (c.type === 'decoy') {
      this._addDecoy(g.pos, c.duration || 15, c.shotW);
    }
  }

  _addFire(pos, radius, duration, dps, owner) {
    this.smokes.push({ type: 'fire', pos: pos.clone(), r: radius, t: 0, dur: duration, dps, owner });
  }

  // Деко: лежит на земле 15 с и «стреляет» фейками (вспышка + звук выстрела),
  // боты слышат это как настоящую стрельбу и идут проверять позицию.
  // Не наносит урона; сетевые клиенты получают фейки через fxShot (в _updateDecoys).
  _addDecoy(pos, duration, shotW) {
    const p = pos.clone();
    p.y = Math.max(0.1, Math.min(p.y, 0.5));
    const w = (WEAPONS[shotW] && WEAPONS[shotW].slot !== 'grenade' && WEAPONS[shotW].slot !== 'knife') ? WEAPONS[shotW] : WEAPONS.ak47;
    this.decoys.push({ pos: p, t: 0, dur: duration || 15, next: 0.35, w });
  }

  _updateDecoys(dt) {
    if (!this.decoys.length) return;
    for (let i = this.decoys.length - 1; i >= 0; i--) {
      const d = this.decoys[i];
      d.t += dt;
      d.next -= dt;
      if (d.next <= 0) {
        d.next = rand(0.28, 0.85);
        const dir = this._tmpDir.set(rand(-1, 1), rand(-0.1, 0.25), rand(-1, 1)).normalize();
        const from = this._tmpA.copy(d.pos).setY(d.pos.y + 0.25);
        const to = this._tmpB.copy(d.pos).addScaledVector(dir, 1.6);
        this.effects.muzzleFlash(from, dir, 0.9);
        if (!this.netClient) this.effects.tracer(from, to, 0.05, 0.8);
        // шум для ботов: тот же lastShotT, что и у настоящего выстрела — но
        // без урона; боты сами проверят точку (см. bots.js _decoyHear)
        this.lastShotT = this.time;
        const me = this.player;
        if (me && !this.netClient) {
          const dist = from.distanceTo(me.eye);
          if (dist < 34) {
            const vol = Math.max(0.12, 1 - dist / 40) * 0.85;
            this.audio.seed(vol, d.w || WEAPONS.ak47);
          }
        }
        // онлайн-хост: пусть клиенты видят/слышат фейковый «выстрел» дека
        if (this.match && this.match.online && this.net && this.net.role === 'host') {
          this.net.hostEvent({
            type: 'fxShot', p: -1, w: d.w ? d.w.key : 'ak47', sl: 'primary',
            mx: +from.x.toFixed(2), my: +from.y.toFixed(2), mz: +from.z.toFixed(2),
            dx: +dir.x.toFixed(3), dy: +dir.y.toFixed(3), dz: +dir.z.toFixed(3),
            hx: +to.x.toFixed(2), hy: +to.y.toFixed(2), hz: +to.z.toFixed(2),
          });
        }
      }
      if (d.t >= d.dur) {
        this.effects.dust(d.pos, 4, 1.2);
        this.decoys.splice(i, 1);
      }
    }
  }

  // ---------------------------------------------------------------- камера
  _updateCamera(dt) {
    let view = this.player;
    if (this.player && !this.player.alive && this.spectate) view = this.spectate;
    if (!view) return;
    // своё тело не показываем от первого лица, и тело того, за кем наблюдаем тоже
    if (this.player) this.player.f.group.visible = !(view === this.player && view.alive);
    // восстановить модель предыдущего объекта наблюдения
    if (this._hiddenViewer && this._hiddenViewer !== view && this._hiddenViewer.alive) {
      this._hiddenViewer.f.group.visible = true;
    }
    if (view !== this.player) { view.f.group.visible = false; this._hiddenViewer = view; }
    else this._hiddenViewer = null;
    if (!view.alive) {
      // камера над телом
      const p = view.f.pos;
      this.camera.position.set(p.x, p.y + 2.4, p.z);
      this.camera.lookAt(this.bomb.state === 'planted' ? this.bomb.pos : p);
      return;
    }
    const eye = view.eye;
    const yaw = view.input.yaw + view.recoil.x;
    const pitch = clamp(view.input.pitch + view.recoil.y, -1.45, 1.45);
    const shake = view.shake;
    let shakeX = 0, shakeY = 0;
    if (this.cameraShake > 0) {
      const s = this.cameraShake;
      shakeX = rand(-1, 1) * s * 0.06;
      shakeY = rand(-1, 1) * s * 0.06;
      this.cameraShake = Math.max(0, this.cameraShake - dt * 4.2);
    }
    this.camera.position.set(eye.x + shakeX, eye.y + shakeY, eye.z);
    // отдача камеры: короткий подскок FOV при выстреле
    this._fovKick = Math.max(0, (this._fovKick || 0) - dt * 26);
    if (view.scoped > 0) {
      this.camera.fov = Math.max(18, this.settings.fov * 0.32);
    } else {
      this.camera.fov = this.settings.fov + (view.f.vel.length() > 3 ? 1.4 : 0) + this._fovKick;
    }
    this.camera.updateProjectionMatrix();
    const dir = new THREE.Vector3(
      -Math.sin(yaw) * Math.cos(pitch),
      Math.sin(pitch),
      -Math.cos(yaw) * Math.cos(pitch),
    );
    this.camera.lookAt(this.camera.position.clone().add(dir));
    this._cameraDir = dir;
    this._cameraYaw = yaw;

    // вьюмодель
    this._updateViewModel(view, dt);
  }

  _attachViewModel() {
    const p = this.player;
    if (!p) return;
    // уже прикреплена именно эта модель — повторно не трогаем: dispose и
    // повторное добавление того же объекта оставило бы оружие без геометрии
    if (this.viewGroup && this.viewGroup.children.length === 1
        && this.viewGroup.children[0] === p.viewModel) return;
    // освобождаем прошлую вьюмодель вместе с её геометрией и материалами:
    // просто clear() оставляет их в памяти (утечка +70 геометрий за раунд)
    for (const old of [...this.viewModelRoot.children]) {
      this.viewModelRoot.remove(old);
      old.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          const ms = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of ms) {
            for (const k of Object.keys(m)) {
              const v = m[k];
              if (v && v.isTexture) v.dispose();
            }
            m.dispose();
          }
        }
      });
    }
    this.viewGroup = new THREE.Group();
    this.viewGroup.add(p.viewModel || buildViewModel(p.weaponKey));
    this.viewModelRoot.add(this.viewGroup);
    this._vmKick = 0;
    this._vmSway = new THREE.Vector2();
    this._vmSwapT = 0.25;
  }

  _recoilViewModel(p) {
    if (p === this.player) this._vmKick = 1;
  }

  _updateViewModel(view, dt) {
    if (!this.viewGroup) return;
    this.viewModelRoot.visible = view === this.player && view.alive;
    if (!this.viewModelRoot.visible) return;
    const scoped = view.scoped > 0;
    this.viewGroup.visible = !scoped;
    const w = view.weapon;
    const sp = Math.hypot(view.f.vel.x, view.f.vel.z);
    this._vmSway = this._vmSway || new THREE.Vector2();
    this._vmSway.x += ((view.input.yaw - (this._lastYaw || view.input.yaw)) * -6 - this._vmSway.x) * Math.min(1, dt * 8);
    this._lastYaw = view.input.yaw;
    const bob = Math.sin(view.footPhase * 1.4) * Math.min(0.02, sp * 0.006);

    // вьюмодель в правом нижнем углу, компактная (как в CS2), а не на полэкрана
    this.viewGroup.position.set(0.20 + this._vmSway.x * 0.18, -0.19 + bob, -0.55);
    this.viewGroup.rotation.set(0.02, 0.06, 0.03);
    this.viewGroup.scale.setScalar(0.50);
    this._vmKick = Math.max(0, (this._vmKick || 0) - dt * 7);
    this.viewGroup.position.z += this._vmKick * (w.kick || 1) * 0.05;
    this.viewGroup.rotation.x = -this._vmKick * 0.10;
    // покачивание от бега
    this.viewGroup.position.y += Math.abs(Math.sin(view.footPhase * 1.4)) * Math.min(0.018, sp * 0.005);
    // перезарядка — опускание
    if (view.reloading > 0) {
      const k = Math.sin(Math.min(1, view.reloading / (w.reload || 2)) * Math.PI);
      this.viewGroup.position.y -= k * 0.22;
      this.viewGroup.rotation.x -= k * 0.55;
    }
    this.viewGroup.position.x += view.input.crouch ? 0.01 : 0;
  }

  // ---------------------------------------------------------------- рендер
  render() {
    // при потерянном WebGL-контексте не даём рендерить, чтобы не сыпать ошибками
    if (this.contextLost) return;
    // счётчик renderer.info для HUD: без autoReset=false каждый проход
    // постобработки сбрасывал бы статистику и показывал «1 вызов · 0k тр.»
    const info = this.renderer.info;
    info.autoReset = false;
    info.reset();
    try {
      this.effects.render();
      if (this.composer && this.composer.passes.length) {
        // вьюмодель рисуем только когда она видима (не в скоупе, не в смерти)
        const showView = !!(this.viewModelRoot && this.viewModelRoot.visible);
        this.viewRenderPass.enabled = showView;
        if (this.gradePass) {
          this.gradePass.uniforms.uTime.value = this.time;
          this._hurtFlash = Math.max(0, (this._hurtFlash || 0) - 0.03);
          this.gradePass.uniforms.uHit.value = Math.min(1, this._hurtFlash * 2.2);
        }
        this.composer.render();
      } else {
        this.renderer.clear();
        this.renderer.render(this.scene, this.camera);
        if (this.viewModelRoot && this.viewModelRoot.visible) {
          this.renderer.autoClear = false;
          this.renderer.clearDepth();
          this.renderer.render(this.viewScene, this.viewCamera);
          this.renderer.autoClear = true;
        }
      }
    } catch (e) {
      // одна ошибка рендера не должна ронять игру: логируем и продолжаем
      if (!this._renderErrLogged) {
        this._renderErrLogged = true;
        console.error('[render]', e);
      }
    }
    if (this.onFrame) this.onFrame(this);
  }

  // ---------------------------------------------------------------- сервис
  emitState() {
    if (this._stateT && performance.now() - this._stateT < 45) return;
    this._stateT = performance.now();
    const m = this.match;
    if (!m) return;
    const b = this.bomb;
    const p = this.player;
    let bombInfo = null;
    if (b.state === 'planted') bombInfo = { timer: b.timer, site: b.site ? b.site.key : null };
    else if (b.state === 'dropped') bombInfo = { dropped: true };
    this.onState({
      mode: this.mode,
      phase: m.phase,
      phaseT: m.phaseT,
      round: m.round,
      scoreT: m.scoreT,
      scoreCT: m.scoreCT,
      team: m.team,
      money: p ? p.money : 0,
      hp: p ? Math.max(0, Math.round(p.f.hp)) : 0,
      armor: p ? Math.round(p.f.armor) : 0,
      helmet: p ? p.f.helmet : false,
      weapon: p ? p.weaponKey : 'knife',
      weaponName: p ? p.weapon.name : '',
      // клиент: ствол из инвентаря хоста (p.primary у клиента приходит из снапшота)
      myPrimary: p ? (p._remotePrimary || p.primary || null) : null,
      ammo: p ? (p.weapon.mag ? (p.f.ammo[p.weaponKey] || 0) : Infinity) : 0,
      reserve: p ? (p.weapon.mag ? (p.f.ammo[p.weaponKey + ':reserve'] || 0) : 0) : 0,
      reloading: p ? p.reloading > 0 : false,
      alive: p ? p.alive : false,
      blind: p ? p.blind : 0,
      scoped: p ? p.scoped : 0,
      // прицел показывает реальный разброс текущего оружия: свой у каждого
      // ствола, растёт от очереди/бега, сжимается в приседе; на Ctrl — одна точка
      aimFocus: p ? !!p.input.aimFocus : false,
      spread: p ? (p.input.aimFocus ? 0 : Math.min(2.2, ((p.weapon && p.weapon.spread) || 0.01) * 55
        * (1 + p.spreadHeat * 0.9)
        * (1 + Math.min(1, Math.hypot(p.f.vel.x, p.f.vel.z) / 5) * 0.6)
        * (1 - 0.68 * Math.max(0, Math.min(1, p.f.crouch || 0)))
        * (p.weapon && p.weapon.scope ? ((!p.scoped || p.scopeDelay > 0) ? Math.max(9, 0.045 / (p.weapon.spread || 0.01)) : 0.25) : 1))) : 0,
      spectating: p && !p.alive && this.spectate ? this.spectate.name : null,
      bomb: bombInfo,
      kills: p ? p.f.kills : 0,
      deaths: p ? p.f.deaths : 0,
      hasBomb: p ? p.f.hasBomb : false,
      canPlant: p ? !!this._siteAt(p.pos) && this.bomb.state === 'carried' && (this.bomb.carrier === p || p.f.hasBomb) : false,
      plantProgress: p ? p.plantProgress : 0,
      defuseProgress: p ? p.defuseProgress : 0,
      aliveT: this.pawns.filter((x) => x.team === 't' && x.alive).length,
      aliveCT: this.pawns.filter((x) => x.team === 'ct' && x.alive).length,
      pawns: this.pawns.map((x) => ({
        name: x.name, team: x.team, alive: x.alive, hp: Math.max(0, Math.round(x.f.hp)),
        x: x.pos.x, z: x.pos.z, yaw: x.input.yaw, isPlayer: x === this.player, isBot: x.isBot,
        kills: x.f.kills, deaths: x.f.deaths, money: x.money, hasBomb: x.f.hasBomb,
      })),
      fps: Math.round(this.fpsAvg),
      // счётчик рендера для замеров (renderer.info от последнего кадра)
      calls: this.renderer ? this.renderer.info.render.calls : 0,
      tris: this.renderer ? this.renderer.info.render.triangles : 0,
    });
  }
}

// ---------------------------------------------------------------------------
//  Эффекты
// ---------------------------------------------------------------------------
class Effects {
  constructor(game) {
    this.game = game;
    this.scene = game.scene;
    this.items = [];
    this.tracerPool = [];
    this.pointLights = [];
    this.flashPool = [];
    this.grenadeFx = [];
    this._initParticles();
    this._initLightPool();
    this._initTracerPool();
    this._initFlashPool();
    this._burstIdx = 0;
    this._tracerIdx = 0;
    this._flashIdx = 0;
    this._tmpV1 = new THREE.Vector3();
    this._tmpV2 = new THREE.Vector3();
    this._tmpV3 = new THREE.Vector3();
    this._sparkCol = new THREE.Color(1, 0.72, 0.35);
    this._gooCol = new THREE.Color(0.72, 0.05, 0.06);
    this._dustCol = new THREE.Color(0.62, 0.55, 0.44);
    this._flashCol = new THREE.Color(1, 0.78, 0.42);
    this._fireCol = new THREE.Color(1, 0.65, 0.2);
    this._explGeo = new THREE.SphereGeometry(1, 16, 12);
    this._explMat = new THREE.MeshBasicMaterial({ color: 0xffb060, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false });
    this._flashBallGeo = new THREE.SphereGeometry(0.4, 12, 8);
    this._flashBallMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1 });
  }

  // --- Пул источников света: НИКОГДА не создаём PointLight в кадре.
  // Раньше каждый выстрел создавал новый свет → десятки источников → вылет.
  _initLightPool() {
    for (let i = 0; i < 3; i++) {
      const l = new THREE.PointLight(0xffffff, 0, 14, 2);
      l.position.set(0, -100, 0);
      l.castShadow = false;
      this.scene.add(l);
      this.pointLights.push({ light: l, life: 0, max: 1, base: 0 });
    }
  }

  _initTracerPool() {
    // геометрия из двух вершин, обновляем позиции — ноль аллокаций на выстрел
    for (let i = 0; i < 16; i++) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3).setUsage(THREE.DynamicDrawUsage));
      const mat = new THREE.LineBasicMaterial({
        color: 0xffe6a8, transparent: true, opacity: 0, depthWrite: false,
      });
      const line = new THREE.Line(geo, mat);
      line.frustumCulled = false;
      line.visible = false;
      this.scene.add(line);
      this.tracerPool.push({ line, geo, mat, life: 0, max: 0.06, alpha: 1 });
    }
  }

  _initFlashPool() {
    const geo = new THREE.SphereGeometry(0.09, 8, 6);
    this._flashGeo = geo;
    for (let i = 0; i < 10; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffd68a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false,
      });
      const m = new THREE.Mesh(geo, mat);
      m.visible = false;
      m.frustumCulled = false;
      this.scene.add(m);
      this.flashPool.push({ mesh: m, mat, life: 0, max: 0.05 });
    }
  }

  _initParticles() {
    // система искр
    const count = 220;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const size = new Float32Array(count);
    const color = new Float32Array(count * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aColor', new THREE.BufferAttribute(color, 3).setUsage(THREE.DynamicDrawUsage));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uScale: { value: 480 } },
      vertexShader: `
        attribute float aSize; attribute vec3 aColor;
        varying vec3 vC;
        void main(){
          vC = aColor;
          vec4 mv = modelViewMatrix * vec4(position,1.0);
          gl_PointSize = aSize * (300.0 / -mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        varying vec3 vC;
        void main(){
          vec2 p = gl_PointCoord - 0.5;
          float d = dot(p,p);
          if (d > 0.25) discard;
          gl_FragColor = vec4(vC, 1.0 - d*4.0);
        }`,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.scene.add(this.points);
    this.pCount = count;
    this.pData = new Array(count).fill(null).map(() => ({ life: 0, vel: new THREE.Vector3() }));
    this.pPos = pos; this.pSize = size; this.pColor = color;
    for (let i = 0; i < count; i++) { size[i] = 0; }
  }

  spawnParticle(pos, vel, color, size, life) {
    const idx = this.pData.findIndex((p) => p.life <= 0);
    if (idx < 0) return;
    const d = this.pData[idx];
    d.life = life; d.max = life;
    d.vel.copy(vel) || d.vel.set(0, 0, 0);
    this.pPos[idx * 3] = pos.x;
    this.pPos[idx * 3 + 1] = pos.y;
    this.pPos[idx * 3 + 2] = pos.z;
    this.pSize[idx] = size;
    this.pColor[idx * 3] = color.r;
    this.pColor[idx * 3 + 1] = color.g;
    this.pColor[idx * 3 + 2] = color.b;
  }

  tracer(from, to, life = 0.06, alpha = 1) {
    const t = this.tracerPool[this._tracerIdx % this.tracerPool.length];
    this._tracerIdx++;
    if (!t) return;
    const pos = t.geo.attributes.position;
    pos.array[0] = from.x; pos.array[1] = from.y; pos.array[2] = from.z;
    pos.array[3] = to.x; pos.array[4] = to.y; pos.array[5] = to.z;
    pos.needsUpdate = true;
    t.geo.computeBoundingSphere();
    t.line.visible = true;
    t.mat.opacity = 0.75 * alpha;
    t.life = life; t.max = life; t.alpha = alpha;
  }

  glassShards(pos, dir, gl) {
    // осколки: холодные голубоватые брызги + короткий блик, пятно не ставим (стекло само исчезло)
    const col = this._glassCol || (this._glassCol = new THREE.Color(0.72, 0.9, 0.98));
    const along = gl && gl.alongZ;
    for (let i = 0; i < 16; i++) {
      const v = this._tmpV1.set(rand(-1, 1), rand(-1, 1.2), rand(-1, 1));
      if (along) v.x *= 1.8; else v.z *= 1.8;
      v.multiplyScalar(rand(1.2, 3.6));
      if (dir) v.addScaledVector(dir, rand(0.6, 2.2));
      this.spawnParticle(pos, v, col, rand(0.025, 0.07), rand(0.25, 0.6));
    }
    this.lightBurst(pos, 0xbfe6ff, 2.0, 0.08);
  }

  spark(pos, normal) {
    for (let i = 0; i < 5; i++) {
      const v = this._tmpV1.set(rand(-1, 1), rand(0.2, 1.6), rand(-1, 1)).multiplyScalar(2.4);
      if (normal) v.addScaledVector(normal, 1.6);
      this.spawnParticle(pos, v, this._sparkCol, rand(0.02, 0.055), rand(0.15, 0.35));
    }
    this.lightBurst(pos, 0xffb060, 2.2, 0.06);
    // отметина от пули на стене/полу
    const d = this.decal(pos, rand(0.05, 0.085), 0x14100c);
    if (d) {
      // материал общий на все пятна этой группы — opacity не трогаем,
      // только чуть сдвигаем по нормали, чтобы не мерцало
      if (normal) d.position.addScaledVector(normal, 0.02);
    }
  }

  goo(pos, dir, n, scale = 1) {
    const col = this._gooCol;
    for (let i = 0; i < n; i++) {
      // часть брызг летит по направлению пули, часть — назад на стрелка (как кровь в CS2)
      const back = i % 3 === 0;
      const v = this._tmpV1.copy(dir).multiplyScalar(back ? -rand(0.4, 1.8) : rand(1.5, 5.5))
        .add(this._tmpV2.set(rand(-1, 1), rand(-0.2, 1.6), rand(-1, 1)).multiplyScalar(back ? 1.4 : 2.6));
      this.spawnParticle(pos, v, col, rand(0.035, 0.10) * scale, rand(0.3, 0.75));
    }
    // тёмное пятно на стене/полу + облачко «тумана» из крови
    const decal = this.decal(pos, 0.42 * scale, 0x4a0708);
    if (decal) decal.rotation.z = Math.random() * Math.PI * 2;
    const puff = this.decal(pos, 0.26 * scale, 0x7a0d0e);
    if (puff) {
      puff.rotation.z = Math.random() * Math.PI * 2;
      if (puff.parent) puff.position.addScaledVector(dir, -0.03);
    }
  }

  dust(pos, n, scale = 1) {
    const col = this._dustCol;
    for (let i = 0; i < n; i++) {
      const v = this._tmpV1.set(rand(-1, 1), rand(0.2, 0.9), rand(-1, 1)).multiplyScalar(0.9 * scale);
      this.spawnParticle(this._tmpV2.copy(pos).setY(rand(0.02, 0.16)), v, col, rand(0.04, 0.11) * scale, rand(0.3, 0.7));
    }
  }

  muzzleFlash(pos, dir, scale = 1) {
    const f = this.flashPool[this._flashIdx % this.flashPool.length];
    this._flashIdx++;
    if (!f) return;
    f.mesh.position.copy(pos);
    f.mesh.scale.set(scale, scale, scale * 1.8);
    f.mesh.visible = true;
    f.mat.opacity = 0.95;
    f.life = 0.05; f.max = 0.05;
    for (let i = 0; i < 4; i++) {
      const v = this._tmpV1.copy(dir).multiplyScalar(rand(3, 7))
        .add(this._tmpV2.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)));
      this.spawnParticle(pos, v, this._flashCol, rand(0.02, 0.05), rand(0.05, 0.14));
    }
    this.lightBurst(pos, 0xffc070, 3.5, 0.05);
  }

  explosion(pos, radius) {
    const n = 26;
    for (let i = 0; i < n; i++) {
      const v = this._tmpV1.set(rand(-1, 1), rand(-0.2, 1), rand(-1, 1)).normalize().multiplyScalar(rand(3, 13));
      this.spawnParticle(pos, v, this._fireCol, rand(0.06, 0.2), rand(0.3, 0.8));
    }
    this.lightBurst(pos, 0xffa040, 30, 0.4);
    const sphere = new THREE.Mesh(this._explGeo, this._explMat);
    sphere.material = this._explMat.clone();
    sphere.position.copy(pos);
    this.scene.add(sphere);
    this.items.push({
      obj: sphere, life: 0.45, max: 0.45, geo: null,
      update: (o, k) => {
        o.scale.setScalar(0.4 + k * radius * 0.75);
        o.material.opacity = 0.7 * (1 - k);
      },
    });
    for (let i = 0; i < 12; i++) {
      const ang = Math.random() * Math.PI * 2;
      this.dust(this._tmpV2.set(pos.x + Math.cos(ang) * rand(0.5, 3), 0.1, pos.z + Math.sin(ang) * rand(0.5, 3)), 2, 2.2);
    }
  }

  flash(pos) {
    this.lightBurst(pos, 0xffffff, 40, 0.25);
    const s = new THREE.Mesh(this._flashBallGeo, this._flashBallMat.clone());
    s.position.copy(pos);
    this.scene.add(s);
    this.items.push({ obj: s, life: 0.2, max: 0.2, geo: null, update: (o, k) => { o.material.opacity = 1 - k; o.scale.setScalar(1 + k * 6); } });
  }

  smokeBlob(pos, radius, duration) {
    const group = new THREE.Group();
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(rand(0.7, 1.5), 10, 8),
        new THREE.MeshStandardMaterial({ color: 0xb9bfb4, roughness: 1, transparent: true, opacity: 0, depthWrite: false }),
      );
      m.position.set(rand(-1, 1) * radius * 0.55, rand(0.4, 2.2), rand(-1, 1) * radius * 0.55);
      group.add(m);
    }
    group.position.copy(pos);
    this.scene.add(group);
    this.smokesFx = this.smokesFx || [];
    this.smokesFx.push({ obj: group, t: 0, dur: duration, radius });
  }

  fireBlob(pos, radius, duration) {
    const group = new THREE.Group();
    for (let i = 0; i < 18; i++) {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(rand(0.35, 0.9), 8, 6),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(1, rand(0.3, 0.6), 0.1), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }),
      );
      const a = Math.random() * Math.PI * 2, r = Math.random() * radius * 0.8;
      m.position.set(Math.cos(a) * r, rand(0.1, 0.5), Math.sin(a) * r);
      m.userData.baseY = m.position.y;
      m.userData.phase = Math.random() * 6.28;
      group.add(m);
    }
    group.position.copy(pos);
    this.scene.add(group);
    this.smokesFx = this.smokesFx || [];
    this.smokesFx.push({ obj: group, t: 0, dur: duration, radius, fire: true });
    this.lightBurst(pos.clone().setY(1.2), 0xff7a20, 14, duration * 0.6);
  }

  decal(pos, size, color) {
    if (!this.game.map) return null;
    // куда ставить: стена (если рядом), пол (если внизу) или пропс.
    // В воздухе пятен не оставляем — иначе кровь/отметины «висят» в воздухе.
    const g = this.game.map.grid;
    let normal = new THREE.Vector3(0, 1, 0);
    let onWall = false;
    let p = pos.clone();
    if (pos.y > 0.5) {
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (const [dx, dz] of dirs) {
        if (!g.openAt(pos.x + dx * 0.35, pos.z + dz * 0.35)) {
          normal.set(-dx, 0, -dz);
          p = pos.clone().addScaledVector(normal, 0.05);
          onWall = true;
          break;
        }
      }
      // ближайший высокий пропс (ящик/колонна): цепляем пятно на его грань
      if (!onWall) {
        for (const c of this.game.map.colliders) {
          if (c.h == null || pos.y > c.h + 0.02) continue;
          const ox = pos.x - c.x, oz = pos.z - c.z;
          const px = c.hw - Math.abs(ox), pz = c.hd - Math.abs(oz);
          if (px < 0.22 && pz < 0.22) {
            if (px < pz) { normal.set(Math.sign(ox) || 1, 0, 0); p.x = c.x + normal.x * (c.hw + 0.02); }
            else { normal.set(0, 0, Math.sign(oz) || 1); p.z = c.z + normal.z * (c.hd + 0.02); }
            onWall = true;
            break;
          }
        }
      }
      // не нашли поверхность — пятно не ставим (тело — не стена)
      if (!onWall && pos.y > 1.1) return null;
    }
    if (!onWall) p.y = 0.035;
    // Пул декалей: геометрия и 3 материала (пол/стена/кровь) создаются один раз.
    // Раньше каждое пятно — new CircleGeometry + new Material: при пачке
    // попаданий (дробовик/пулемёт) это давало спайки по 300 мс на создание
    // и утечку геометрий.
    if (!this._decalGeo) {
      this._decalGeo = new THREE.CircleGeometry(1, 12);
      this._decalGeo.userData = { ...(this._decalGeo.userData || {}), shared: true };
      this._decalMats = {};
    }
    const pool = this._decalMats;
    // цвет округляем до нескольких оттенков: кровь, тёмное, пыль
    const ck = (color & 0xffffff) === 0x4a0708 || (color & 0xff) < 0x20 ? 'blood' : 'dust';
    let dm = pool[ck];
    if (!dm) {
      dm = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
      dm.userData = { shared: true };
      pool[ck] = dm;
    } else if ((dm.color.getHex() & 0xffffff) !== (color & 0xffffff)) {
      // тот же материал, но цвет чуть другой — оставляем базовый оттенок группы
    }
    const m = new THREE.Mesh(this._decalGeo, dm);
    m.scale.setScalar(size);
    m.position.copy(p);
    m.lookAt(p.clone().add(normal));
    m.userData.sharedGeo = true;
    this.scene.add(m);
    this.game.decals.push(m);
    if (this.game.decals.length > 70) {
      const old = this.game.decals.shift();
      this.scene.remove(old);
      // геометрия и материал общие — не dispose'им
    }
    return m;
  }

  lightBurst(pos, color, intensity, life) {
    // Переиспользуем пул: никаких new THREE.PointLight в кадре.
    let slot = null;
    for (const s of this.pointLights) {
      if (s.life <= 0) { slot = s; break; }
    }
    if (!slot) {
      // все заняты — забираем самый старый
      slot = this.pointLights[this._burstIdx % this.pointLights.length];
      this._burstIdx++;
    }
    slot.light.position.copy(pos);
    slot.light.color.setHex(color);
    slot.light.intensity = intensity;
    slot.base = intensity;
    slot.life = life; slot.max = life;
  }

  update(dt) {
    // частицы
    for (let i = 0; i < this.pCount; i++) {
      const d = this.pData[i];
      if (d.life <= 0) { if (this.pSize[i] !== 0) this.pSize[i] = 0; continue; }
      d.life -= dt;
      const k = Math.max(0, d.life / d.max);
      this.pPos[i * 3] += d.vel.x * dt;
      this.pPos[i * 3 + 1] += d.vel.y * dt;
      this.pPos[i * 3 + 2] += d.vel.z * dt;
      d.vel.y -= 7 * dt;
      d.vel.multiplyScalar(1 - 1.6 * dt);
      if (this.pPos[i * 3 + 1] < 0.02) { this.pPos[i * 3 + 1] = 0.02; d.vel.y *= -0.3; d.vel.x *= 0.6; d.vel.z *= 0.6; }
      this.pSize[i] = (this.pSize[i] || 0.03) * (1 - 0.4 * dt) * (k > 0.06 ? 1 : 0);
      if (d.life <= 0) this.pSize[i] = 0;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.aSize.needsUpdate = true;
    this.points.geometry.attributes.aColor.needsUpdate = true;

    // временные объекты
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.life -= dt;
      const k = 1 - Math.max(0, it.life / it.max);
      if (it.obj.material) {
        if (it.obj.material.opacity !== undefined && !it.update) {
          it.obj.material.opacity = (1 - k) * (it.obj.material.userData?.baseOpacity ?? 0.9);
        }
      }
      if (it.update) it.update(it.obj, k);
      if (it.life <= 0) {
        this.scene.remove(it.obj);
        if (it.geo) it.geo.dispose();
        if (it.obj.material) it.obj.material.dispose?.();
        this.items.splice(i, 1);
      }
    }
    // пул света
    for (const s of this.pointLights) {
      if (s.life > 0) {
        s.life -= dt;
        const k = 1 - Math.max(0, s.life / s.max);
        s.light.intensity = s.base * (1 - k) * (1 - k);
        if (s.life <= 0) { s.light.intensity = 0; s.light.position.set(0, -100, 0); }
      }
    }
    // пул трассеров
    for (const t of this.tracerPool) {
      if (t.life > 0) {
        t.life -= dt;
        const k = Math.max(0, t.life / t.max);
        t.mat.opacity = 0.75 * t.alpha * k;
        if (t.life <= 0) { t.line.visible = false; t.mat.opacity = 0; }
      }
    }
    // пул вспышек
    for (const f of this.flashPool) {
      if (f.life > 0) {
        f.life -= dt;
        f.mat.opacity = Math.max(0, f.life / f.max) * 0.95;
        if (f.life <= 0) { f.mesh.visible = false; f.mat.opacity = 0; }
      }
    }
    // огонь: зона молотова реально жжёт всех в радиусе (раньше game.smokes
    // только пополнялся и никогда не обновлялся — молотов не наносил урона)
    const fires = this.game.smokes;
    for (let i = fires.length - 1; i >= 0; i--) {
      const s = fires[i];
      s.t += dt;
      if (s.type === 'fire') {
        for (const p of this.game.pawns) {
          if (!p.alive) continue;
          const dx = p.pos.x - s.pos.x, dz = p.pos.z - s.pos.z;
          if (dx * dx + dz * dz > s.r * s.r) continue;
          this.game._damage(p, s.dps * dt, s.owner, 'molotov', false);
        }
      }
      if (s.t > s.dur) fires.splice(i, 1);
    }
    // дым и огонь
    if (this.smokesFx) {
      for (let i = this.smokesFx.length - 1; i >= 0; i--) {
        const s = this.smokesFx[i];
        s.t += dt;
        const fadeIn = Math.min(1, s.t / 0.8);
        const fadeOut = Math.min(1, (s.dur - s.t) / 1.2);
        const a = Math.max(0, Math.min(fadeIn, fadeOut));
        s.obj.children.forEach((c, j) => {
          if (s.fire) {
            c.material.opacity = a * 0.8;
            c.position.y = c.userData.baseY + Math.sin(s.t * 6 + c.userData.phase) * 0.12 + s.t * 0.05;
          } else {
            c.material.opacity = a * 0.42;
            c.position.y += dt * 0.08;
          }
        });
        if (s.fire) s.obj.children.forEach((c, j) => { c.scale.setScalar(1 + Math.sin(s.t * 8 + j) * 0.15); });
        if (s.t > s.dur) {
          this.scene.remove(s.obj);
          s.obj.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
          this.smokesFx.splice(i, 1);
        }
      }
    }
  }

  render() {}
  clear() {
    for (const it of this.items) { this.scene.remove(it.obj); if (it.geo) it.geo.dispose(); }
    this.items.length = 0;
    if (this.smokesFx) {
      for (const s of this.smokesFx) this.scene.remove(s.obj);
      this.smokesFx.length = 0;
    }
    for (const d of this.game.decals) this.scene.remove(d);
    this.game.decals.length = 0;
    for (const d of this.pData) d.life = 0;
    for (let i = 0; i < this.pSize.length; i++) this.pSize[i] = 0;
  }
}

