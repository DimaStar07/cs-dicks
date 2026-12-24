// Боты: покупка, маршруты по карте, бой, закладка/разминирование бомбы.
// Честная имитация CS-бота: знает карту, но не видит сквозь стены.

import * as THREE from 'three';
import { WEAPONS, GEAR } from './weapons.js';
import { ROUND } from './game.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[(Math.random() * a.length) | 0];

function dist2d(a, b) { return Math.hypot(a.x - b.x, a.z - b.z); }

// Маршруты на каждую карту: ключевые точки ломаных линий от спавна к точке.
// Координаты в метрах (мир -48..48); каждая точка — центр открытого блока 4x4 м.
const ROUTES = {
  dust2: {
    t: {
      // T spawn -> Suicide -> Upper Mid -> Mid -> Catwalk -> Short -> A site
      A: [
        { x: -5.0, z: 30.6 }, { x: -5.0, z: 27.8 }, { x: -5.0, z: 24.6 }, { x: -5.0, z: 21.8 },
        { x: -4.6, z: 18.6 }, { x: -4.4, z: 14.6 }, { x: -2.8, z: 12.2 }, { x: -1.0, z: 10.4 },
        { x: -1.0, z: 7.6 }, { x: -0.4, z: 4.6 }, { x: -0.6, z: 0.6 }, { x: -4.0, z: -3.0 },
        { x: -1.0, z: -8.2 }, { x: 0.8, z: -10.2 }, { x: 4.4, z: -10.4 }, { x: 8.6, z: -11.4 },
        { x: 14.4, z: -11.4 }, { x: 15.0, z: -14.6 }, { x: 19.6, z: -16.6 }, { x: 21.8, z: -18.6 },
        { x: 22.6, z: -20.6 }, { x: 25.6, z: -23.2 }, { x: 23.4, z: -27.2 }, { x: 23.2, z: -30.8 },
      ],
      // T spawn -> Titanic -> Outside -> B Lobby -> Tunnels -> B site
      B: [
        { x: -8.5, z: 36.8 }, { x: -14.8, z: 36.4 }, { x: -18.6, z: 36.2 }, { x: -22.2, z: 35.2 },
        { x: -26.0, z: 33.6 }, { x: -27.0, z: 31.4 }, { x: -31.0, z: 30.6 }, { x: -33.8, z: 28.4 },
        { x: -31.2, z: 27.4 }, { x: -36.6, z: 25.8 }, { x: -36.6, z: 19.2 }, { x: -35.6, z: 13.6 },
        { x: -35.4, z: 10.2 }, { x: -35.2, z: 6.2 }, { x: -35.2, z: 2.4 }, { x: -35.0, z: -0.8 },
        { x: -35.2, z: -3.4 }, { x: -35.4, z: -7.4 }, { x: -35.4, z: -12.4 }, { x: -35.6, z: -16.6 },
        { x: -35.4, z: -21.0 }, { x: -35.6, z: -24.8 }, { x: -33.4, z: -28.6 }, { x: -30.0, z: -29.6 },
      ],
      // T spawn -> Suicide -> Upper Mid -> Mid -> Mid Doors -> CT spawn
      mid: [
        { x: -5.0, z: 30.6 }, { x: -5.0, z: 27.8 }, { x: -5.0, z: 24.6 }, { x: -5.0, z: 21.8 },
        { x: -4.6, z: 18.6 }, { x: -4.4, z: 14.6 }, { x: -2.8, z: 12.2 }, { x: -1.0, z: 10.4 },
        { x: -1.0, z: 7.6 }, { x: -0.6, z: 0.6 }, { x: 0.2, z: -4.6 }, { x: 0.2, z: -8.4 },
        { x: -1.6, z: -12.4 }, { x: -4.6, z: -16.6 }, { x: -6.0, z: -19.4 }, { x: -6.0, z: -21.0 },
        { x: -6.0, z: -23.2 }, { x: -7.0, z: -26.6 }, { x: -7.0, z: -29.6 },
      ],
      // T spawn -> Outside Long -> Long -> A site
      longA: [
        { x: -1.0, z: 36.0 }, { x: 5.5, z: 36.0 }, { x: 8.6, z: 34.4 }, { x: 10.6, z: 31.6 },
        { x: 14.6, z: 30.2 }, { x: 20.4, z: 29.6 }, { x: 24.4, z: 32.0 }, { x: 26.2, z: 32.4 },
        { x: 32.6, z: 30.6 }, { x: 37.0, z: 25.4 }, { x: 38.6, z: 21.2 }, { x: 39.2, z: 17.2 },
        { x: 39.4, z: 10.0 }, { x: 39.6, z: 2.0 }, { x: 39.4, z: -4.0 }, { x: 39.0, z: -10.0 },
        { x: 39.4, z: -16.0 }, { x: 39.0, z: -20.6 }, { x: 38.8, z: -24.6 }, { x: 35.4, z: -26.2 },
        { x: 31.5, z: -29.6 }, { x: 30.0, z: -34.0 },
      ],
    },
    ct: {
      // CT spawn -> CT ramp -> A site
      A: [
        { x: -7.0, z: -29.4 }, { x: -2.2, z: -29.8 }, { x: 1.0, z: -29.8 }, { x: 5.0, z: -29.6 },
        { x: 11.0, z: -30.2 }, { x: 16.4, z: -30.4 }, { x: 20.2, z: -30.2 }, { x: 23.2, z: -30.8 },
      ],
      // CT spawn -> B doors -> B site
      B: [
        { x: -7.0, z: -29.4 }, { x: -11.4, z: -31.6 }, { x: -15.6, z: -32.0 }, { x: -18.4, z: -32.0 },
        { x: -23.4, z: -32.6 }, { x: -26.4, z: -33.4 }, { x: -29.4, z: -34.0 }, { x: -30.0, z: -29.6 },
      ],
      // CT spawn -> Mid Doors -> Mid -> Upper Mid -> Suicide -> T spawn
      mid: [
        { x: -7.0, z: -29.4 }, { x: -6.2, z: -26.6 }, { x: -6.0, z: -23.2 }, { x: -6.0, z: -21.0 },
        { x: -6.0, z: -19.4 }, { x: -4.6, z: -16.6 }, { x: -1.6, z: -12.4 }, { x: 0.2, z: -8.4 },
        { x: 0.2, z: -4.6 }, { x: -0.6, z: 0.6 }, { x: -1.0, z: 7.6 }, { x: -1.0, z: 10.4 },
        { x: -2.8, z: 12.2 }, { x: -4.4, z: 14.6 }, { x: -4.6, z: 18.6 }, { x: -5.0, z: 21.8 },
        { x: -5.0, z: 24.6 }, { x: -5.0, z: 27.8 }, { x: -5.0, z: 30.6 }, { x: -3.0, z: 35.0 },
      ],
    },
  },
  mirage: {
    t: {
      A: [
        { x: 43, z: -15 }, { x: 42.5, z: -6.5 }, { x: 40.5, z: 2.5 }, { x: 40.5, z: 5.5 },
        { x: 35.5, z: 7.5 }, { x: 30.5, z: 7.5 }, { x: 30.5, z: 14.5 }, { x: 27.5, z: 16.5 },
        { x: 18.5, z: 16.5 }, { x: 14.5, z: 24.5 }, { x: 12.5, z: 28.5 }, { x: 4.5, z: 30.5 },
        { x: 5, z: 31 },
      ],
      B: [
        { x: 43, z: -15 }, { x: 42.5, z: -6.5 }, { x: 40.5, z: 2.5 }, { x: 40.5, z: 5.5 },
        { x: 35.5, z: 7.5 }, { x: 30.5, z: 7.5 }, { x: 30.5, z: 14.5 }, { x: 27.5, z: 16.5 },
        { x: 18.5, z: 16.5 }, { x: 15.5, z: 22.5 }, { x: 6.5, z: 22.5 }, { x: 3.5, z: 24.5 },
        { x: 1.5, z: 24.5 }, { x: -1.5, z: 19.5 }, { x: -1.5, z: 10.5 }, { x: -0.5, z: 1.5 },
        { x: -0.5, z: -7.5 }, { x: -6.5, z: -14.5 }, { x: -7.5, z: -17.5 }, { x: -7.5, z: -20.5 },
        { x: -16.5, z: -20.5 }, { x: -25.5, z: -20.5 }, { x: -31.5, z: -23.5 }, { x: -31, z: -23 },
      ],
      mid: [
        { x: 43, z: -15 }, { x: 42.5, z: -6.5 }, { x: 40.5, z: 2.5 }, { x: 40.5, z: 5.5 },
        { x: 35.5, z: 7.5 }, { x: 30.5, z: 7.5 }, { x: 30.5, z: 14.5 }, { x: 27.5, z: 16.5 },
        { x: 18.5, z: 16.5 }, { x: 15.5, z: 22.5 }, { x: 6.5, z: 22.5 }, { x: 3.5, z: 24.5 },
        { x: 1.5, z: 24.5 }, { x: -1.5, z: 19.5 }, { x: -1.5, z: 10.5 }, { x: -0.5, z: 1.5 },
        { x: 2.5, z: -0.5 }, { x: 8.5, z: -0.5 }, { x: 13.5, z: -4.5 }, { x: 20.5, z: -5.5 },
        { x: 21, z: -5 },
      ],
      longA: [
        { x: 43, z: -15 }, { x: 42.5, z: -6.5 }, { x: 40.5, z: 2.5 }, { x: 40.5, z: 5.5 },
        { x: 35.5, z: 7.5 }, { x: 30.5, z: 7.5 }, { x: 30.5, z: 14.5 }, { x: 27.5, z: 16.5 },
        { x: 18.5, z: 16.5 }, { x: 15.5, z: 22.5 }, { x: 6.5, z: 22.5 }, { x: 3.5, z: 24.5 },
        { x: 1.5, z: 24.5 }, { x: -1.5, z: 19.5 }, { x: -1.5, z: 10.5 }, { x: -0.5, z: 1.5 },
        { x: 2.5, z: -0.5 }, { x: 9.5, z: 0.5 }, { x: 9.5, z: 1.5 }, { x: 8.5, z: 0.5 },
        { x: 3.5, z: -0.5 }, { x: 1.5, z: -0.5 }, { x: -0.5, z: 7.5 }, { x: -1.5, z: 16.5 },
        { x: -1.5, z: 21.5 }, { x: 2.5, z: 24.5 }, { x: 9.5, z: 22.5 }, { x: 11.5, z: 20.5 },
        { x: 4.5, z: 24.5 }, { x: 4.5, z: 30.5 }, { x: 5, z: 31 },
      ],
    },
    ct: {
      A: [
        { x: -21, z: 25 }, { x: -20.5, z: 32.5 }, { x: -16.5, z: 35.5 }, { x: -7.5, z: 37.5 },
        { x: 1.5, z: 37.5 }, { x: 1.5, z: 35.5 }, { x: 4.5, z: 33.5 }, { x: 4.5, z: 30.5 },
        { x: 5, z: 31 },
      ],
      B: [
        { x: -21, z: 25 }, { x: -21.5, z: 16.5 }, { x: -21.5, z: 7.5 }, { x: -23.5, z: -0.5 },
        { x: -25.5, z: -6.5 }, { x: -28.5, z: -10.5 }, { x: -27.5, z: -15.5 }, { x: -31.5, z: -23.5 },
        { x: -31, z: -23 },
      ],
      mid: [
        { x: -21, z: 25 }, { x: -21.5, z: 16.5 }, { x: -20.5, z: 9.5 }, { x: -14.5, z: 3.5 },
        { x: -10.5, z: -0.5 }, { x: -1.5, z: -0.5 }, { x: 7.5, z: -0.5 }, { x: 13.5, z: -4.5 },
        { x: 20.5, z: -5.5 }, { x: 21, z: -5 },
      ],
    },
  },

};

const HOLD = {
  dust2: {
    A: [{ x: 30.0, z: -34.0 }, { x: 23.2, z: -30.8 }, { x: 31.0, z: -27.0 }, { x: 25.4, z: -25.4 }, { x: 24.6, z: -33.6 }, { x: 33.0, z: -29.6 }],
    B: [{ x: -30.0, z: -29.6 }, { x: -33.2, z: -31.4 }, { x: -29.4, z: -34.0 }, { x: -30.8, z: -26.2 }, { x: -35.2, z: -29.4 }],
  },
  mirage: {
    A: [{ x: 4.5, z: 27.0 }, { x: 6.0, z: 28.0 }, { x: 8.5, z: 30.5 }, { x: 1.5, z: 29.5 }, { x: 9.0, z: 32.5 }],
    B: [{ x: -31.5, z: -25.5 }, { x: -33.5, z: -23.5 }, { x: -28.5, z: -23.5 }, { x: -31.5, z: -20.5 }, { x: -28.5, z: -20.5 }],
  },
};

const MID_GUARD = {
  dust2: { x: -2.4, z: -14.4 },
  mirage: { x: 20.5, z: -5.5 },
};

const BUY_RIFLES_T = ['ak47', 'sg553', 'galil'];
const BUY_RIFLES_CT = ['m4a4', 'm4a1', 'famas'];
const BUY_SMG = ['mac10', 'mp9', 'ump', 'bizon'];

export class BotAI {
  constructor(game, pawn) {
    this.game = game;
    this.p = pawn;
    this.diff = this._teamDiff(game.difficulty, pawn.team);
    this.reset();
  }

  // Небольшой перекос в пользу атакующих: иначе CT с хорошими позициями
  // выигрывают почти все раунды, и террористы никогда не доходят до планта.
  _teamDiff(base, team) {
    const d = Object.assign({}, base);
    if (team === 't') {
      d.aim = Math.min(0.97, base.aim + 0.26);
      d.react = base.react * 0.55;
    } else {
      d.aim = Math.max(0.2, base.aim - 0.16);
      d.react = base.react * 1.6;
    }
    return d;
  }

  reset() {
    this.mode = 'idle';
    this.routeIdx = 0;
    this.path = [];
    this.pathT = 0;
    this.target = null;          // враг
    this.aimErr = new THREE.Vector3(rand(-0.05, 0.05), rand(-0.04, 0.04), rand(-0.05, 0.05));
    this.reactionT = 0;
    this.seenT = 0;
    this.lastSeenPos = null;
    this.thinkT = 0;
    this.holdT = 0;
    this.strafe = Math.random() < 0.5 ? 1 : -1;
    this.strafeT = 0;
    this.jiggle = 0;
    this._stuckStrafe = 0;
    this._stuckDir = 1;
    this.burstStart = 0;
    this.burstT = 0;
    this.plan = null;
    this.tasks = [];
    this.plantT = 0;
    this.defuseT = 0;
    this.buyDone = false;
    this.aimTargetPos = new THREE.Vector3();
    this.skillJitter = rand(-0.06, 0.06);
    // таймеры «бесполезных» целей сбрасываем каждый раунд
    this._ignore = null;
    this._fightTarget = null;
    this._fightT = 0;
    // дека: куда идти проверять услышанные «выстрелы»
    this._decoyPos = null;
    this._decoyT = 0;
    this._decoyNextT = 0;
  }

  onRoundStart() {
    this.reset();
    this.buyDone = false;
    // план на раунд: своей команде — куда идти
    const m = this.game.match;
    const def = this.game.mapDef;
    const siteA = Math.random() < 0.5;
    this.plan = {
      site: siteA ? 'A' : 'B',
      route: null,
      hold: null,
    };
    const routes = ROUTES[def.id] || ROUTES.dust2;
    if (this.p.team === 't') {
      const keys = Object.keys(routes.t).filter((k) => k === 'A' || k === 'B' || k === 'mid');
      // команда идёт на одну точку (общий план)
      const g = this.game;
      // план пересобирается каждый раунд (иначе вся команда всегда идёт на одну точку)
      if (!g.botSitePlan || g.botSitePlan.round !== m.round) {
        g.botSitePlan = { site: siteA ? 'A' : 'B', round: m.round, style: pick(['rush', 'split', 'slow']) };
      }
      this.plan.site = g.botSitePlan.site;
      const kind = Math.random() < 0.25 && routes.t.longA ? 'longA' : this.plan.site;
      this.plan.route = routes.t[kind] || routes.t[this.plan.site];
      // не сидим на точке удержания в глубине карты, берём площадку ближе к точке закладки
      const holdPool = (HOLD[def.id] || HOLD.dust2)[this.plan.site] || [{ x: 0, z: 0 }];
      this.plan.hold = pick(holdPool);
    } else {
      // CT: раскидываемся по точкам
      const ctRoutes = routes.ct;
      const s = this.p.name.length % 2 === 0 ? 'A' : 'B';
      this.plan.site = s;
      this.plan.route = ctRoutes[s];
      this.plan.hold = pick((HOLD[def.id] || HOLD.dust2)[s] || [{ x: 0, z: 0 }]);
      const midGuard = Math.random() < 0.3;
      if (midGuard) { this.plan.route = ctRoutes.mid; this.plan.hold = (MID_GUARD[def.id] || MID_GUARD.dust2); }
    }
    if (!this.game._botSitePerRound || this.game._botSitePerRound !== m.round) {
      this.game._botSitePerRound = m.round;
    }
  }

  // ------------------------------------------------------------- думаем
  think(dt) {
    const g = this.game;
    const p = this.p;
    const m = g.match;
    if (!p.alive) {
      // мёртвые боты не думают
      return;
    }
    this.thinkT -= dt;
    this.reactionT = Math.max(0, this.reactionT - dt);

    // покупаем в начале раунда
    if (m.phase === 'buy' && !this.buyDone) {
      this.buy();
      this.buyDone = true;
    }

    // уклонение от огня/молотова
    this._avoidHazards(dt);

    // дека: бот услышал фейковые выстрелы — идёт проверять позицию (но не во время закупки)
    this._hearDecoy(m.phase, dt);

    // цель
    this._acquireTarget(dt);

    // бомба важнее боя: носитель идёт ставить, CT — разминировать, T — подобрать
    const optPriority = this._bombPriority();
    if (optPriority) {
      // носитель бомбы игнорирует перестрелки — его задача донести и поставить
      const isCarrier = this.p.team === 't' && this.p.f.hasBomb;
      const closeEnemy = this.target && dist2d(this.p.pos, this.target.pos) < (isCarrier ? 4 : 11);
      if (!closeEnemy) {
        this._objective(dt);
        this._applyInput(dt);
        return;
      }
    }

    if (this.target && this.target.alive) {
      this._fight(dt);
    } else if (m.phase === 'buy') {
      this._idleInSpawn(dt);
    } else {
      this._objective(dt);
    }

    this._applyInput(dt);
  }

  /** Деко: если рядом «стреляет» приманка — запоминаем точку и идём туда проверять. */
  _hearDecoy(phase, dt) {
    const g = this.game;
    const p = this.p;
    if (phase === 'buy' || phase === 'end') return;
    if (this._decoyT && g.time > this._decoyT) this._decoyPos = null;
    const list = g.decoys || [];
    if (!list.length) return;
    for (const d of list) {
      const dist = dist2d(p.pos, d.pos);
      // слышно в радиусе ~22 м; раз в секунду «подтверждаем» интерес
      if (dist < 22 && g.time > (this._decoyNextT || 0)) {
        this._decoyNextT = g.time + 1.0;
        // не перебиваем бой и закладку/разминирование
        if (!this.target && !this._bombPriority()) {
          this._decoyPos = { x: d.pos.x, z: d.pos.z };
          this._decoyT = g.time + 2.2;
        }
      }
    }
  }

  _bombPriority() {
    const b = this.game.bomb;
    const p = this.p;
    if (p.team === 't' && p.f.hasBomb) return true;
    if (p.team === 'ct' && b.state === 'planted') {
      // разминирует только ближайший CT; остальные не бросают бой, чтобы бежать к бомбе
      // (иначе все пятеро сбегались к ней и подставлялись под огонь T)
      let nearest = null, nd = 1e9;
      for (const o of this.game.pawns) {
        if (o.team !== 'ct' || !o.alive || o.isBot === false) continue;
        const d = dist2d(o.pos, b.pos);
        if (d < nd - 1e-6) { nd = d; nearest = o; }
      }
      for (const o of this.game.pawns) {
        if (o.team === 'ct' && o.alive && !o.isBot && o.defuseProgress > 0.02) return false;
      }
      return nearest === p;
    }
    if (p.team === 't' && b.state === 'dropped') {
      let nearest = null, nd = 1e9;
      for (const o of this.game.pawns) {
        if (o.team !== 't' || !o.alive) continue;
        const d = dist2d(o.pos, b.pos);
        if (d < nd) { nd = d; nearest = o; }
      }
      return nearest === p;
    }
    return false;
  }

  buy() {
    const p = this.p;
    const g = this.game;
    const w = p.weapon;
    let budget = p.money;
    const team = p.team;
    const T = team === 't';
    const hasPrimary = !!p.primary;

    // приоритет: броня, потом винтовка, потом гранаты
    const rifle = T ? pick(BUY_RIFLES_T) : pick(BUY_RIFLES_CT);
    const rifleW = WEAPONS[rifle];

    if (budget >= 1000 && !p.f.helmet && (hasPrimary || budget > 3400)) {
      p.money -= 1000; p.armor = 100; p.helmet = true; p.f.armor = 100; p.f.helmet = true; budget -= 1000;
    } else if (budget >= 650 && p.armor <= 0 && Math.random() < 0.7) {
      p.money -= 650; p.armor = 100; p.f.armor = 100; budget -= 650;
    }

    if (!hasPrimary) {
      if (budget >= rifleW.price + 300) {
        p.money -= rifleW.price; p.giveWeapon(rifle); budget -= rifleW.price;
      } else if (budget >= 1050) {
        const smg = pick(BUY_SMG);
        if (WEAPONS[smg].team === 'both' || WEAPONS[smg].team === team) {
          p.money -= WEAPONS[smg].price;
          p.giveWeapon(smg);
          budget -= WEAPONS[smg].price;
        }
      } else if (budget >= 700) {
        p.money -= 700; p.giveWeapon('deagle'); budget -= 700;
      }
    } else if (budget >= 800 && Math.random() < 0.5) {
      // снайперка иногда
      if (budget >= 4750 && Math.random() < 0.3) {
        p.money -= 4750; p.giveWeapon('awp'); budget -= 4750;
      }
    }

    // гранаты
    if (budget >= 500 && Math.random() < 0.7) { p.money -= 300; p.giveWeapon('he'); budget -= 300; }
    if (budget >= 450 && Math.random() < 0.5) { p.money -= 200; p.giveWeapon('flash'); budget -= 200; }
    if (budget >= 400 && Math.random() < 0.25) { p.money -= 300; p.giveWeapon('smoke'); budget -= 300; }
    if (budget >= 350 && Math.random() < 0.15) { p.money -= 400; p.giveWeapon('molotov'); budget -= 400; }
    if (budget >= 80 && Math.random() < 0.2) { p.money -= 50; p.giveWeapon('decoy'); budget -= 50; }

    // сапёр для CT
    if (!T && budget >= 400 && Math.random() < 0.5) {
      p.money -= 400; p.defuser = true; p.f.hasDefuser = true;
    }
    p.money = clamp(p.money, 0, 16000);
    p.weaponKey = p.primary || p.secondary;
    p.syncWeaponModel();
  }

  _idleInSpawn(dt) {
    const p = this.p;
    const sp = this.game.map.spawn[p.team];
    const to = new THREE.Vector3(sp.x, 0, sp.z).sub(p.pos);
    const d = to.length();
    if (d > 3) {
      this._setMove(to.x, to.z);
    } else {
      p.input.forward = 0;
      p.input.right = 0;
      // смотрим в сторону выхода
      const yaw = p.team === 't' ? Math.PI : 0;
      this._faceToward(p.pos.x + Math.sin(yaw) * 5, p.pos.z + Math.cos(yaw) * 5, dt, 0.6);
    }
  }

  _objective(dt) {
    const g = this.game;
    const p = this.p;
    const b = g.bomb;
    const m = g.match;
    if (!this.plan) this.onRoundStart();

    // дека: услышал фейковые выстрелы — идём к приманке и оглядываемся
    if (this._decoyPos && this._decoyT && g.time < this._decoyT && !(p.team === 't' && p.f.hasBomb) &&
        !(p.team === 'ct' && b.state === 'planted')) {
      const dd = dist2d(p.pos, this._decoyPos);
      if (dd > 2.2) this._followPathTo(this._decoyPos, dt, 1.6);
      else {
        p.input.forward = 0; p.input.right = 0;
        this._scanAround(dt);
      }
      return;
    }

    // террорист с бомбой
    if (p.team === 't' && p.f.hasBomb) {      const site = g._siteAt(p.pos);
      if (site) {
        // ставим
        p.input.forward = 0; p.input.right = 0;
        p.input.crouch = true;
        p.plantProgress += dt / ROUND.plant;
        if (p.plantProgress >= 1) {
          g.plantBomb(p, site);
          p.plantProgress = 0;
        }
        return;
      }
      // идём на точку плана
      const target = this.plan.hold;
      this._followPathTo(target, dt);
      return;
    }

    // CT — идём разминировать. Разминирует только ближайший к бомбе живой CT-бот
    // (все сразу, толпясь у бомбы, они мешали друг другу и не успевали за 10 с);
    // остальные прикрывают: держат точку и смотрят на подступы. Человек-игрок
    // разминирует сам — рядом с ним боты не толпятся.
    if (p.team === 'ct' && b.state === 'planted' && b.pos) {
      let humanDefusing = false;
      for (const o of g.pawns) {
        if (o.team === 'ct' && o.alive && !o.isBot && o.defuseProgress > 0.02) { humanDefusing = true; break; }
      }
      let nearest = null, nd = 1e9;
      for (const o of g.pawns) {
        if (o.team !== 'ct' || !o.alive || !o.isBot) continue;
        const d = dist2d(o.pos, b.pos);
        if (d < nd - 1e-6) { nd = d; nearest = o; }
      }
      if (humanDefusing || nearest !== p) {
        // прикрываем разминирующего: позиция рядом с бомбой, но не в упор
        const ang = (p.name.length % 7) * 0.9;
        const gx = b.pos.x + Math.cos(ang) * 5, gz = b.pos.z + Math.sin(ang) * 5;
        this._followPathTo({ x: gx, z: gz }, dt, 1.2);
        this._scanAround(dt);
        return;
      }
      if (dist2d(p.pos, b.pos) < 1.6) {
        p.input.forward = 0; p.input.right = 0;
        p.input.crouch = true;
        const rate = p.defuser ? 1 / ROUND.defuseKit : 1 / ROUND.defuse;
        p.defuseProgress += dt * rate;
        p.input.use = true;
        if (p.defuseProgress >= 1 && g.match.phase === 'live') {
          g.endRound('ct', 'defuse');
        }
        return;
      }
      this._followPathTo({ x: b.pos.x, z: b.pos.z }, dt);
      return;
    }

    // террористы: если бомба валяется — идём за ней
    if (p.team === 't' && b.state === 'dropped') {
      // ближайший террорист поднимает
      let nearest = null, nd = 1e9;
      for (const o of g.pawns) {
        if (o.team !== 't' || !o.alive) continue;
        const d = dist2d(o.pos, b.pos);
        if (d < nd) { nd = d; nearest = o; }
      }
      if (nearest === p) this._followPathTo({ x: b.pos.x, z: b.pos.z }, dt, 0.8);
      else this._followPathTo(this.plan.hold, dt, 1.8);
      return;
    }

    // террористы: если бомба поставлена — охраняем
    if (p.team === 't' && b.state === 'planted') {
      const spot = this.plan.hold || { x: 0, z: 0 };
      this._followPathTo(spot, dt);
      this._scanAround(dt);
      return;
    }

    // T держат план
    if (p.team === 't') {
      const stage = this._routeStage();
      if (stage) this._followPathTo(stage, dt);
      else {
        this._followPathTo(this.plan.hold, dt, 1.6);
        this._scanAround(dt);
      }
      return;
    }

    // CT: рассредоточиться по своим точкам, иногда смотреть в проход
    this._followPathTo(this.plan.hold, dt, 2.0);
    this._scanAround(dt);
  }

  _routeStage() {
    // продвигаемся по маршруту, если до следующей точки близко
    if (!this.plan || !this.plan.route) return null;
    const route = this.plan.route;
    this.routeIdx = this.routeIdx || 0;
    while (this.routeIdx < route.length) {
      const pt = route[this.routeIdx];
      if (dist2d(this.p.pos, pt) < 2.2) this.routeIdx++;
      else return pt;
    }
    return null;
  }

  _followPathTo(target, dt, stopDist = 0.9) {
    if (!target) return;
    const p = this.p;
    // Групповая синхронизация: не убегать одному вперёд — иначе T заходят по одному
    // и их по очереди расстреливают на позициях CT.
    if (p.team === 't') {
      let sum = 0, n = 0, myD = 0;
      for (const o of this.game.pawns) {
        if (o.team !== 't' || !o.alive) continue;
        sum += dist2d(o.pos, target); n++;
      }
      myD = dist2d(p.pos, target);
      const avg = n ? sum / n : myD;
      // ждём остальных только на подходе, не в финальном заходе на точку
      if (n > 1 && myD > 14 && myD + 9 < avg) {
        // мы сильно впереди — притормаживаем, но не дольше 2.5 с:
        // иначе залипаем навсегда, если остальные увязли в бою
        this.waitT = (this.waitT || 0) + dt;
        if (this.waitT < 2.5) {
          p.input.forward = 0;
          p.input.right = 0;
          this._faceToward(target.x, target.z, dt, 0.8);
          return;
        }
      } else {
        this.waitT = 0;
      }
    }
    const d = dist2d(p.pos, target);
    if (d < stopDist) {
      p.input.forward = 0; p.input.right = 0;
      p.input.crouch = false;
      this._holdPosition(dt);
      return;
    }
    // если бомба/цель далеко — идём по навигации
    const nd = this.game.map.grid.navDir(p.pos.x, p.pos.z, target.x, target.z, 'goal' + Math.round(target.x) + ':' + Math.round(target.z));
    let wx, wz;
    if (nd) { wx = nd.x; wz = nd.z; }
    else {
      wx = target.x - p.pos.x; wz = target.z - p.pos.z;
      const l = Math.hypot(wx, wz) || 1; wx /= l; wz /= l;
    }
    // тайный объезд при застревании
    this.stuckCheck = (this.stuckCheck || 0) + dt;
    if (this.stuckCheck > 1.4) {
      this.stuckCheck = 0;
      const moved = this._lastPos ? dist2d(this._lastPos, p.pos) : 9;
      this._lastPos = p.pos.clone();
      if (moved < 0.25) { this.stuckN = (this.stuckN || 0) + 1; }
      else this.stuckN = 0;
      if (this.stuckN > 1) {
        this._stuckStrafe = rand(0.5, 1.0);
        this._stuckDir = Math.random() < 0.5 ? 1 : -1;
        this.stuckN = 0;
      }
    }
    let strafe = 0;
    if (this._stuckStrafe > 0) { this._stuckStrafe -= dt; strafe = this._stuckDir; }

    // поворачиваемся в сторону движения, ПОТОМ считаем локальные оси:
    // иначе один кадр (а при медленном довороте — много кадров) бот идёт спиной
    this._faceDir(wx, wz, dt, 0.9);
    const yaw = p.input.yaw;
    const fwd = { x: -Math.sin(yaw), z: -Math.cos(yaw) };
    const right = { x: Math.cos(yaw), z: -Math.sin(yaw) };
    p.input.forward = clamp(wx * fwd.x + wz * fwd.z, -1, 1);
    p.input.right = clamp(wx * right.x + wz * right.z, -1, 1) + strafe;
    p.input.walk = false;
  }

  _holdPosition(dt) {
    const p = this.p;
    this.holdT += dt;
    // лёгкое ёрзание
    if (this.holdT > 2.2) {
      this.holdT = 0;
      this.strafe = Math.random() < 0.5 ? 1 : -1;
    }
    p.input.forward = 0;
    p.input.right = Math.sin(this.holdT * 1.4) * 0.25;
    p.input.crouch = false;
  }

  _scanAround(dt) {
    const p = this.p;
    // смотрим на вероятные проходы
    const def = this.game.mapDef;
    const b = this.game.bomb;
    if (b.state === 'planted') {
      this._faceDir(b.pos.x - p.pos.x, b.pos.z - p.pos.z, dt, 0.7);
      return;
    }
    const ang = this._scanPhase = (this._scanPhase || Math.random() * 6.28) + dt * 0.7;
    const lookX = p.pos.x + Math.cos(ang) * 10;
    const lookZ = p.pos.z + Math.sin(ang) * 10;
    this._faceToward(lookX, lookZ, dt, 0.55);
  }

  // ------------------------------------------------------------- бой
  _acquireTarget(dt) {
    const g = this.game;
    const p = this.p;
    const eye = p.eye;
    let best = null, bestScore = Infinity;
    for (const o of g.pawns) {
      if (!o.alive || o.team === p.team) continue;
      // недавно бесполезная цель — пропускаем, пока таймер не истечёт
      if (this._ignore && this._ignore.get(o) > g.time) continue;
      const d = dist2d(p.pos, o.pos);
      if (d > 68) continue;
      const targetPos = o.eye;
      // видимость
      if (!g.map.grid.lineOfSight(eye.x, eye.z, targetPos.x, targetPos.z)) continue;
      // ящики/стены/колонны тоже перекрывают обзор: иначе бот «видит» врага
      // сквозь укрытие и бесконечно стоит, стреляя в ящик
      if (this._propsBlock(eye, targetPos)) continue;
      // проверка на дым
      if (this._smokeBetween(eye, targetPos)) continue;
      // угол зрения: боты замечают в конусе, но при выстреле — шире
      const dirTo = targetPos.clone().sub(eye).normalize();
      const look = p.aimDir();
      const dot = dirTo.dot(look);
      // шум: недавний выстрел рядом (в радиусе 18 м) привлекает внимание даже вне конуса
      const noise = g.lastShotT && (g.time - g.lastShotT < 1.2) && d < 18;
      const noticed = dot > this.diff.fov * 0.25 || d < 6 || noise;
      if (!noticed) continue;
      let score = d;
      if (o === this.target) score -= 8;      // приоритет текущей цели
      if (o.f.hp < 40) score -= 5;
      if (score < bestScore) { bestScore = score; best = o; }
    }
    if (best) {
      if (best !== this.target) {
        this.target = best;
        this.reactionT = this.diff.react * rand(0.6, 1.5);
        this.seenT = 0;
      }
      this.lastSeenPos = best.pos.clone();
      this.seenT += dt;
    } else {
      if (this.target) this.seenT = 0;
      this.seenT += dt;
      if (this.seenT > 1.6) this.target = null;
    }
  }

  /** Перекрывает ли луч от глаз до цели какой-нибудь коллайдер (ящик, стена, колонна). */
  _propsBlock(eye, targetPos) {
    const dx = targetPos.x - eye.x, dy = targetPos.y - eye.y, dz = targetPos.z - eye.z;
    for (const c of this.game.map.colliders) {
      if (c.h == null) continue;
      if (c.glass && c.broken) continue; // разбитое стекло не загораживает бота
      // быстрый отсев по габаритам
      const minX = Math.min(eye.x, targetPos.x), maxX = Math.max(eye.x, targetPos.x);
      const minZ = Math.min(eye.z, targetPos.z), maxZ = Math.max(eye.z, targetPos.z);
      if (maxX < c.x - c.hw || minX > c.x + c.hw || maxZ < c.z - c.hd || minZ > c.z + c.hd) continue;
      // слэб-тест по трём осям: [0..1] — отрезок от глаз до цели
      let tmin = 0, tmax = 1;
      let ok = true;
      for (let ax = 0; ax < 3 && ok; ax++) {
        const o = ax === 0 ? eye.x : ax === 1 ? eye.y : eye.z;
        const d = ax === 0 ? dx : ax === 1 ? dy : dz;
        const lo = ax === 0 ? c.x - c.hw : ax === 1 ? (c.y0 || 0) : c.z - c.hd;
        const hi = ax === 0 ? c.x + c.hw : ax === 1 ? c.h : c.z + c.hd;
        if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) ok = false; }
        else {
          let t1 = (lo - o) / d, t2 = (hi - o) / d;
          if (t1 > t2) { const s = t1; t1 = t2; t2 = s; }
          if (t1 > tmin) tmin = t1;
          if (t2 < tmax) tmax = t2;
          if (tmin > tmax) ok = false;
        }
      }
      if (ok && tmin <= tmax && tmin < 0.97) return true;
    }
    return false;
  }

  _smokeBetween(a, b) {
    const g = this.game;
    for (const s of (this.game.effects.smokesFx || [])) {
      if (s.fire) continue;
      const sm = s.obj.position;
      // лежит ли точка дыма близко к линии
      const dx = b.x - a.x, dz = b.z - a.z;
      const len = Math.hypot(dx, dz) || 1;
      const t = clamp(((sm.x - a.x) * dx + (sm.z - a.z) * dz) / (len * len), 0, 1);
      const px = a.x + dx * t, pz = a.z + dz * t;
      if (Math.hypot(sm.x - px, sm.z - pz) < (s.radius || 4) * 0.7 && s.t > 1) return true;
    }
    return false;
  }

  _fight(dt) {
    const g = this.game;
    const p = this.p;
    const t = this.target;
    const d = dist2d(p.pos, t.pos);
    const eye = p.eye;
    const aimAt = t.eye.clone();
    // предсказание
    aimAt.addScaledVector(t.f.vel, 0.1);

    // выбор оружия по дистанции
    this._pickWeapon(d, dt);

    // прицеливание
    const skill = this.diff.aim;
    this.jiggle += dt * 2.4;
    const errScale = (1 - skill) * (0.02 + d * 0.0016) + Math.abs(this.skillJitter) * 0.006;
    const errX = Math.sin(this.jiggle * 1.7) * errScale;
    const errY = Math.cos(this.jiggle * 2.3) * errScale * 0.7;
    aimAt.x += errX * d;
    aimAt.z += errX * d * 0.6;
    aimAt.y += errY * d;

    const dir = aimAt.clone().sub(eye);
    const len = dir.length();
    const targetYaw = Math.atan2(-dir.x, -dir.z);
    const targetPitch = Math.asin(clamp(dir.y / len, -1, 1));
    // доворот с ограниченной скоростью (реализм)
    const turnSpeed = 4.2 + skill * 5.5;
    p.input.yaw = this._turnToward(p.input.yaw, targetYaw, dt * turnSpeed);
    p.input.pitch = this._turnToward(p.input.pitch, targetPitch, dt * turnSpeed * 0.8);

    // движение в бою: стрейф и подергивания
    this.strafeT -= dt;
    if (this.strafeT <= 0) {
      this.strafeT = rand(0.4, 1.2);
      this.strafe *= Math.random() < 0.35 ? -1 : 1;
    }
    // В бою не бежим вперёд во время стрельбы — разброс съедает точность.
    // Прогресс боя: если долго стреляем по одной цели и она не умирает и не
    // приближается — бросаем бесполезную перестрелку и идём по задаче.
    // Иначе два бота на разных концах карты могут стоять и палить друг в
    // друга весь раунд (наблюдалось: 63 м, огонь без попаданий).
    if (this._fightTarget !== t) {
      this._fightTarget = t;
      this._fightT = 0;
      this._fightD0 = d;
    }
    this._fightT += dt;
    const noProgress = this._fightT > 5 && d > 14 && d > this._fightD0 - 2;
    if (noProgress) {
      // запоминаем бесполезную цель: 6 секунд не берём её снова, иначе
      // _acquireTarget тут же вернёт её и бот опять встанет на 5 секунд
      this._ignore = this._ignore || new Map();
      this._ignore.set(t, g.time + 6);
      this.target = null;
      this._fightTarget = null;
      this._fightT = 0;
      // сразу уходим в задачу на этом кадре
      this._objective(dt);
      return;
    }

    // Двигаемся вперёд, пока цель далеко: стоять и палить с 30+ метров
    // бесполезно — разброс съедает всё, а раунд идёт.
    let forward = 0;
    if (d > 14) forward = 0.9;
    // носитель бомбы не должен вязнуть в перестрелке — ему важнее дойти до точки
    if (p.f.hasBomb && d > 12) forward = 0.9;
    p.input.forward = forward;
    p.input.right = 0;
    p.input.walk = false;
    // присед для точности на дистанции
    // присед для точности на дистанции (и обязательно встаём, если присели у закладки)
    if (d > 12 && Math.random() < 0.02) p.input.crouch = !p.input.crouch;
    else if (d <= 8) p.input.crouch = false;

    // стрельба
    const aimDot = dir.normalize().dot(p.aimDir());
    const aligned = aimDot > 0.96 - (1 - skill) * 0.1 - (d > 20 ? 0.02 : 0);
    const canShoot = this.reactionT <= 0 && aligned;
    const w = p.weapon;
    if (w.slot === 'grenade') { p.input.fire = false; return; }
    // пауза между очередями у ботов
    this.burstT = (this.burstT || 0) - dt;
    if (canShoot && this.burstT <= 0) {
      p.input.fire = true;
      this.burstStart = this.burstStart || g.time;
      const burstLen = w.auto ? rand(0.25, 0.55) : 0.12;
      if (g.time - this.burstStart > burstLen) {
        this.burstT = w.auto ? rand(0.12, 0.35) : rand(0.18, 0.5);
        this.burstStart = 0;
        p.input.fire = false;
      }
    } else {
      p.input.fire = false;
    }
    // граната, если враг за укрытием
    if (!canShoot && d < 22 && Math.random() < 0.004 && p.grenades.he) {
      g.throwGrenade(p, 'he');
    }
    // дека в перестрелке — отвлечь противника фейковыми выстрелами
    if (d < 26 && Math.random() < 0.0015 && p.grenades.decoy) {
      g.throwGrenade(p, 'decoy');
    }
    // при низком HP — отступаем/перезаряжаемся
    if (p.f.hp < 25 && d > 6 && Math.random() < 0.01) {
      p.input.forward = -1;
      p.input.right = this.strafe;
    }
  }

  _turnToward(cur, target, maxStep) {
    let diff = target - cur;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) < maxStep) return target;
    return cur + Math.sign(diff) * maxStep;
  }

  _faceDir(dx, dz, dt, speed = 1) {
    const targetYaw = Math.atan2(-dx, -dz);
    this.p.input.yaw = this._turnToward(this.p.input.yaw, targetYaw, dt * 3.2 * speed);
    this.p.input.pitch = this._turnToward(this.p.input.pitch, 0, dt * 2.4);
  }

  _faceToward(x, z, dt, speed = 1) {
    this._faceDir(x - this.p.pos.x, z - this.p.pos.z, dt, speed);
  }

  _pickWeapon(dist, dt) {
    const p = this.p;
    if (p.reloading > 0 || p.switchCd > 0) return;
    let want = p.primary || p.secondary;
    // если основное пусто и нет патронов — пистолет
    if (p.primary) {
      const w = WEAPONS[p.primary];
      const ammo = p.f.ammo[p.primary] || 0;
      const res = p.f.ammo[p.primary + ':reserve'] || 0;
      if (ammo <= 0 && res <= 0) want = p.secondary;
      else if (dist < 4 && p.secondary) want = p.secondary;
    }
    if (want && want !== p.weaponKey) {
      p.weaponKey = want;
      p.switchCd = 0.35;
      p.reloading = 0;
      p.syncWeaponModel();
    }
  }

  _avoidHazards(dt) {
    const g = this.game;
    const p = this.p;
    // огонь под ногами
    for (const f of g.smokes) {
      if (f.type !== 'fire') continue;
      if (dist2d(p.pos, f.pos) < f.r * 0.8) {
        const away = new THREE.Vector3(p.pos.x - f.pos.x, 0, p.pos.z - f.pos.z).normalize();
        if (away.lengthSq() < 0.01) away.set(1, 0, 0);
        const yaw = p.input.yaw;
        const fwd = { x: -Math.sin(yaw), z: -Math.cos(yaw) };
        const right = { x: Math.cos(yaw), z: -Math.sin(yaw) };
        p.input.forward = clamp(away.x * fwd.x + away.z * fwd.z, -1, 1);
        p.input.right = clamp(away.x * right.x + away.z * right.z, -1, 1);
        p.input.jump = Math.random() < 0.05;
        return;
      }
    }
  }

  _setMove(tx, tz) {
    const p = this.p;
    const dx = tx - p.pos.x, dz = tz - p.pos.z;
    this._faceDir(dx, dz, 1 / 30);
    const yaw = p.input.yaw;
    const fwd = { x: -Math.sin(yaw), z: -Math.cos(yaw) };
    const right = { x: Math.cos(yaw), z: -Math.sin(yaw) };
    const l = Math.hypot(dx, dz) || 1;
    const nx = dx / l, nz = dz / l;
    p.input.forward = clamp(nx * fwd.x + nz * fwd.z, -0.9, 1);
    p.input.right = clamp(nx * right.x + nz * right.z, -0.9, 0.9);
  }

  onDamaged(attacker) {
    if (!this.target && attacker && attacker.alive) {
      this.target = attacker;
      this.reactionT = this.diff.react * 0.6;
      this.lastSeenPos = attacker.pos.clone();
    }
  }

  _applyInput(dt) {
    const p = this.p;
    p.input.jump = p.input.jump && Math.random() < 0.3;
    if (p.input.jump && !p.f.onGround) p.input.jump = false;
  }
}

export default BotAI;
