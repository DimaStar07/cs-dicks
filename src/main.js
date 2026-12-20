// Точка входа: экраны, HUD, магазин, звук, связка с Game.
import { Game, ROUND, DIFFICULTY } from './game.js';
import { WEAPONS, SHOP, GEAR } from './weapons.js';
import { TEAMS } from './character.js';
import { Net } from './net.js';

const $ = (id) => document.getElementById(id);
const viewport = $('viewport');

const game = new Game(viewport, {
  // авто-подбор по GPU/памяти/экрану; ниже можно переключить вручную (opt-low → сегмент «ГРАФИКА»)
  quality: 'high',
  onEvent: handleEvent,
  onState: handleState,
});
window.__game = game;
window.__THREE = (await import('three'));

// ------------------------------------------------------------------ состояние UI
const ui = {
  mapId: 'dust2',
  team: 't',
  difficulty: 'normal',
  size: 5,
  money: 800,
  loaded: false,
};

// ------------------------------------------------------------------ титул
// карты
document.querySelectorAll('.map-card').forEach((b) => {
  b.addEventListener('click', () => {
    document.querySelectorAll('.map-card').forEach((x) => x.classList.remove('sel'));
    b.classList.add('sel');
    ui.mapId = b.dataset.map;
  });
});
document.querySelectorAll('.side-card').forEach((b) => {
  b.addEventListener('click', () => {
    document.querySelectorAll('.side-card').forEach((x) => x.classList.remove('sel'));
    b.classList.add('sel');
    ui.team = b.dataset.team;
  });
});
document.querySelectorAll('.diff').forEach((b) => {
  b.addEventListener('click', () => {
    document.querySelectorAll('.diff').forEach((x) => x.classList.remove('sel'));
    b.classList.add('sel');
    ui.difficulty = b.dataset.diff;
  });
});
document.querySelectorAll('.size').forEach((b) => {
  b.addEventListener('click', () => {
    document.querySelectorAll('.size').forEach((x) => x.classList.remove('sel'));
    b.classList.add('sel');
    ui.size = +b.dataset.size;
  });
});

function bindSlider(id, key, fmt, target) {
  const el = $(id);
  const out = $(id + '-v');
  const apply = () => {
    const v = +el.value;
    target[key] = v;
    if (out) out.textContent = fmt(v);
  };
  el.addEventListener('input', apply);
  apply();
}
bindSlider('opt-sens', 'sens', (v) => v.toFixed(2), game.settings);
bindSlider('opt-fov', 'fov', (v) => v + '', game.settings);
const volEl = $('opt-vol');
volEl.addEventListener('input', () => {
  game.settings.volume = +volEl.value;
  if (game.audio.master) game.audio.master.gain.value = game.settings.volume;
  $('opt-vol-v').textContent = Math.round(+volEl.value * 100);
});
$('opt-vol-v').textContent = '60';
$('opt-fps').addEventListener('change', (e) => {
  game.settings.showFps = e.target.checked;
  $('fps').classList.toggle('off', !e.target.checked);
});
// выбор уровня графики (сегмент на титуле) + авто-подбор по GPU
function selectQuality(q, persist = true) {
  game.applyQuality(q === 'auto' ? Game.autoQuality(game.renderer) : q);
  // ручной выбор сбрасывает счётчик авто-деградации
  game._autoQuality = 0;
  document.querySelectorAll('.qual').forEach((b) => {
    b.classList.toggle('sel', b.dataset.qual === q);
  });
  if (persist) { try { localStorage.setItem('csd-quality', q); } catch {} }
}
document.querySelectorAll('.qual').forEach((b) => {
  b.addEventListener('click', () => selectQuality(b.dataset.qual));
});
{
  let saved = null;
  try { saved = localStorage.getItem('csd-quality'); } catch {}
  selectQuality(saved || 'auto', false);
}

$('btn-play').addEventListener('click', () => startGame());
$('btn-online').addEventListener('click', () => {
  showScreen('lobby');
  initLobby();
});

function showScreen(id) {
  for (const s of document.querySelectorAll('.screen')) s.classList.remove('show');
  if (id) $(id).classList.add('show');
}

function startGame(opts = {}) {
  showScreen(null);
  $('hud').classList.add('show');
  $('lock-hint').classList.remove('hidden');
  resetBuyState();
  game.settings.sens = +$('opt-sens').value;
  game.settings.fov = +$('opt-fov').value;
  game.settings.volume = +$('opt-vol').value;
  if (game.audio.master) game.audio.master.gain.value = game.settings.volume;
  if (!opts.netStart) {
    game.startMatch({
      team: ui.team,
      botCount: ui.size - 1,
      difficulty: ui.difficulty,
      mapId: ui.mapId,
      mode: 'defusal',
    });
  }
  ui.loaded = true;
  feedClear();
  game.audio.start();
  game.audio.resume();
  game.requestLock();
}

// ------------------------------------------------------------------ события игры
function handleEvent(e) {
  switch (e.type) {
    case 'roundStart': {
      showCenter(`РАУНД ${e.round}`, e.team === 't' ? 'ТЕРРОРИСТЫ' : 'СПЕЦНАЗ');
      updateBuyVisibility(true);
      break;
    }
    case 'live':
      hideCenter();
      updateBuyVisibility(false);
      // после автозакрытия закупки на старте раунда мышь не захвачена —
      // просим захват (сработает только по жесту, иначе подсказка «кликни»)
      if (game.mode === 'playing' && !game.input.locked && !document.pointerLockElement) {
        game.requestLock();
      }
      break;
    case 'roundEnd': {
      const won = (e.winner === 't' && game.match.team === 't') || (e.winner === 'ct' && game.match.team === 'ct');
      const reasons = {
        bomb: 'БОМБА ВЗОРВАНА', defuse: 'БОМБА РАЗМИНИРОВАНА', time: 'ВРЕМЯ ВЫШЛО',
        'все террористы мертвы': 'ТЕРРОРИСТЫ УНИЧТОЖЕНЫ', 'все спецназовцы мертвы': 'СПЕЦНАЗ УНИЧТОЖЕН',
        'все мертвы': 'ВСЕ МЕРТВЫ',
      };
      showCenter(won ? 'РАУНД ВЫИГРАН' : 'РАУНД ПРОИГРАН', `${reasons[e.reason] || e.reason} · ${e.scoreT}:${e.scoreCT}`, won);
      closeBuy();
      break;
    }
    case 'matchEnd': {
      closeBuy();
      game.releaseLock();
      const draw = e.winner !== 't' && e.winner !== 'ct';
      const won = (e.winner === 't' && game.match.team === 't') || (e.winner === 'ct' && game.match.team === 'ct');
      $('end-title').textContent = draw ? 'НИЧЬЯ' : won ? 'ПОБЕДА' : 'ПОРАЖЕНИЕ';
      $('end-title').className = 'end-title ' + (draw ? '' : won ? 'win' : 'lose');
      $('end-score').textContent = `${e.scoreT} : ${e.scoreCT}`;
      $('end-detail').textContent = draw
        ? `${game.mapDef.name} · НИЧЬЯ`
        : `${game.mapDef.name} · ${e.winner === 't' ? 'ТЕРРОРИСТЫ' : 'СПЕЦНАЗ'} ВЗЯЛИ МАТЧ`;
      // итоговая статистика игрока
      const st = $('end-stats');
      if (st && game.player) {
        const me = game.player;
        const kd = me.f.deaths ? (me.f.kills / me.f.deaths).toFixed(2) : me.f.kills.toFixed(2);
        st.innerHTML = `<span>УБИЙСТВА <b>${me.f.kills}</b></span><span>СМЕРТИ <b>${me.f.deaths}</b></span><span>K/D <b>${kd}</b></span>` +
          `<span>${e.reason === 'счёт' ? '' : escapeHtml(e.reason || '')}</span>`;
      }
      $('hud').classList.remove('show');
      showScreen('end');
      break;
    }
    case 'death':
      showCenter('ТЫ УБИТ', e.killer ? `убил: ${e.killer}` : '', false, 2.2);
      break;
    case 'kill':
      flashHitmark(true);
      showKillToast(e.head ? 'УБИТ · В ГОЛОВУ' : 'УБИТ', e.name || '');
      break;
    case 'killAny':
      addKillfeed(e.killer, e.weapon, e.head, e.killerIsPlayer, e.victim);
      break;
    case 'hurt':
      flashHurt(e);
      break;
    case 'hitmark':
      flashHitmark(false);
      break;
    case 'hitmarkHead':
      flashHitmark(false, true);
      break;
    case 'damage':
      showDamageInfo(e);
      break;
    case 'backstab':
      showDamageInfo({ zone: 'backstab', dmg: 0 });
      break;
    case 'shot':
      flashShot(e);
      break;
    case 'lock':
      $('lock-hint').classList.toggle('hidden', e.locked);
      break;
    case 'keydown':
      handleKey(e.code);
      break;
    case 'planted':
      showCenter('БОМБА ЗАЛОЖЕНА', `точка ${e.site}`, false, 2.4);
      break;
    case 'plantTick':
      game.audio.reload();
      break;
    case 'swapSides':
      showCenter('СМЕНА СТОРОН', e.team === 't' ? 'теперь ты за террористов' : 'теперь ты за спецназ', false, 3.0);
      break;
  }
}

// ------------------------------------------------------------------ клавиши
let tabHeld = false;
function handleKey(code) {
  if (!ui.loaded) return;
  if (code === 'KeyB') {
    if ($('buy').classList.contains('show')) closeBuy();
    else if (game.mode === 'playing' && game.match && game.match.phase !== 'buy') {
      // отбивка: закупка уже закрыта — не молчим
      game.audio.switchWeapon();
      showCenter('ЗАКУПКА ЗАКРЫТА', 'магазин доступен только в начале раунда', false, 1.4);
    } else openBuy();
  }
  if (code === 'Escape') {
    if ($('buy').classList.contains('show')) { closeBuy(); return; }
    if (game.mode === 'playing') togglePause();
  }
  if (code === 'Tab') {
    // автоповтор keydown не должен мигать таблицей
    if (tabHeld) return;
    tabHeld = true;
    $('scoreboard').classList.toggle('show');
    renderScoreboard();
  }
  if (game.mode !== 'playing' || !game.player) return;
  const p = game.player;
  if (code === 'KeyR') game.input.reloadQueued = true;
  if (code === 'Digit1') p.selectSlot(1);
  if (code === 'Digit2') p.selectSlot(2);
  if (code === 'Digit3') p.selectSlot(3);
  if (code === 'Digit4') p.selectSlot(4);
  if (code === 'Digit5') p.selectSlot(5);
  if (code === 'Digit6') p.selectSlot(6);
  if (code === 'Digit7') p.selectSlot(7);
  if (code === 'Digit8') p.selectSlot(8);
  if (code === 'Digit9') p.selectSlot(9);
  if (code === 'KeyG') {
    const keys = Object.keys(p.grenades).filter((k) => p.grenades[k] > 0);
    if (keys.length) { game.input.pendingGrenade = keys[0]; }
  }
}
window.addEventListener('keyup', (e) => {
  if (e.code === 'Tab') {
    tabHeld = false;
    $('scoreboard').classList.remove('show');
  }
});
window.addEventListener('blur', () => {
  tabHeld = false;
  $('scoreboard').classList.remove('show');
});

// ------------------------------------------------------------------ HUD
let lastState = null;
let centerT = 0;

function handleState(s) {
  lastState = s;
  if (!ui.loaded) return;
  $('score-t').textContent = s.scoreT;
  $('score-ct').textContent = s.scoreCT;
  $('round-num').textContent = s.round;
  $('money-num').textContent = s.money;
  $('hp-num').textContent = Math.max(0, s.hp);
  $('hp-num').style.color = s.hp <= 25 ? 'var(--red)' : '';
  $('armor-num').textContent = s.armor + (s.helmet ? '+' : '');
  $('weapon-name').textContent = s.weaponName || 'НОЖ';
  $('ammo-num').textContent = s.ammo === Infinity ? '∞' : s.ammo;
  $('reserve-num').textContent = s.reserve ? ' / ' + s.reserve : '';
  $('ammo-num').style.color = (s.ammo !== Infinity && s.ammo <= 5) ? 'var(--red)' : '';
  $('fps').textContent = s.fps + ' FPS · ' + (s.calls || 0) + ' вызовов · ' + Math.round((s.tris || 0) / 1000) + 'k тр.';
  $('buy-money').textContent = s.money;
  {
    const nh = $('net-hud');
    const txt = game.net && game.net.active ? game.net.hudText() : '';
    if (nh) {
      nh.textContent = txt;
      nh.classList.toggle('on', !!txt);
    }
  }

  const t = Math.max(0, s.phaseT);
  const mm = Math.floor(t / 60), ss = Math.floor(t % 60);
  const timer = $('timer');
  if (s.bomb && s.bomb.timer !== undefined) {
    const bt = Math.max(0, s.bomb.timer);
    timer.textContent = bt.toFixed(1);
    timer.classList.add('low');
    $('bomb-status').textContent = '💣 ' + bt.toFixed(0) + 'с';
    $('bomb-status').style.color = bt < 10 ? 'var(--red)' : 'var(--t)';
  } else {
    timer.textContent = `${mm}:${String(ss).padStart(2, '0')}`;
    timer.classList.toggle('low', s.phase === 'live' && t < 20);
    $('bomb-status').textContent = s.bomb && s.bomb.dropped ? 'БОМБА' : '';
    $('bomb-status').style.color = '';
  }

  // живые
  function renderAlive(el, team, alive) {
    el.innerHTML = '';
    for (let i = 0; i < 5; i++) {
      const d = document.createElement('i');
      if (i >= alive) d.classList.add('dead');
      if (i >= ui.size) d.style.visibility = 'hidden';
      el.appendChild(d);
    }
  }
  renderAlive($('alive-t'), 't', s.aliveT);
  renderAlive($('alive-ct'), 'ct', s.aliveCT);

  // слоты
  const p = game.player;
  const slotsEl = $('slots');
  if (p) {
    const list = [];
    const pk = p.primary || (s.myPrimary || null);
    if (pk && WEAPONS[pk]) list.push(['1', WEAPONS[pk].short, p.weaponKey === pk]);
    if (p.secondary && WEAPONS[p.secondary]) list.push(['2', WEAPONS[p.secondary].short, p.weaponKey === p.secondary]);
    list.push(['3', 'НОЖ', p.weaponKey === 'knife']);
    const gk = Object.keys(p.grenades).filter((k) => p.grenades[k] > 0);
    gk.forEach((k, i) => list.push([String(4 + i), WEAPONS[k].short, false]));
    slotsEl.innerHTML = list.map(([k, n, on]) => `<span class="${on ? 'on' : ''}">${k} ${n}</span>`).join('');
  }

  // вспышка
  const flash = 1 - Math.min(1, s.blind / 1.4);
  ensureFlash().style.opacity = s.blind > 0 ? (0.15 + 0.85 * Math.min(1, s.blind / 2.2)) : 0;

  // прицел
  $('crosshair').classList.toggle('hidden', s.scoped > 0 || !s.alive);
  if (s.scoped > 0) $('crosshair').classList.add('hidden');
  // разброс: линии расходятся при беге и стрельбе; на Ctrl — одна точка
  const ch = $('crosshair');
  if (ch) {
    ch.classList.toggle('focus', !!s.aimFocus);
    ch.style.setProperty('--spread', ((s.spread || 0) * 7).toFixed(1) + 'px');
  }
  const scopeEl = $('scope-overlay');
  if (scopeEl) scopeEl.classList.toggle('hidden', !(s.scoped > 0 && s.alive));

  // прогресс
  const pb = $('plant-bar');
  pb.classList.toggle('hidden', !(s.plantProgress > 0.01));
  if (s.plantProgress > 0) $('plant-fill').style.width = Math.min(100, s.plantProgress * 100) + '%';
  const db = $('defuse-bar');
  db.classList.toggle('hidden', !(s.defuseProgress > 0.01));
  if (s.defuseProgress > 0) $('defuse-fill').style.width = Math.min(100, s.defuseProgress * 100) + '%';

  // подсказка
  const hint = $('hint-bomb');
  if (s.canPlant) {
    hint.textContent = s.plantProgress > 0 ? 'ДЕРЖИ E — ИДЁТ ЗАКЛАДКА' : 'ЖМИ E — ЗАЛОЖИТЬ БОМБУ';
    hint.classList.add('on');
  } else if (s.spectating) {
    hint.textContent = 'НАБЛЮДЕНИЕ: ' + s.spectating;
    hint.classList.add('on');
  } else {
    hint.classList.remove('on');
  }

  const spec = $('spectate-msg');
  if (s.spectating) { spec.textContent = 'ТЫ МЁРТВ · НАБЛЮДАЕШЬ ЗА ' + s.spectating; spec.classList.add('on'); }
  else spec.classList.remove('on');

  // мини-карта (не чаще 5 раз в секунду)
  const nowT = performance.now();
  if (!window.__lastMini || nowT - window.__lastMini > 200) {
    window.__lastMini = nowT;
    drawMinimap(s);
  }

  // магазин: обновляем доступность пока открыт
  if ($('buy').classList.contains('show')) {
    if (s.phase !== 'buy') closeBuy();
    else refreshBuy();
  }
  if ($('scoreboard').classList.contains('show')) renderScoreboard();
}

// ------------------------------------------------------------------ мини-карта
let miniCache = null;
let miniCacheMapId = null;
function drawMinimap(s) {
  const cv = $('minimap');
  if (!cv || !game.map) return;
  const ctx = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  const grid = game.map.grid;
  const N = 48;
  const cell = W / N;
  const mapId = game.mapDef && game.mapDef.id;
  if (miniCacheMapId !== mapId || !miniCache) {
    // статичный слой: стены + точки A/B
    miniCache = document.createElement('canvas');
    miniCache.width = W; miniCache.height = H;
    const c = miniCache.getContext('2d');
    c.fillStyle = 'rgba(10,13,16,0.9)';
    c.fillRect(0, 0, W, H);
    c.fillStyle = 'rgba(150,140,120,0.32)';
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        if (grid.isOpen(i, j)) c.fillRect(i * cell, j * cell, cell + 0.4, cell + 0.4);
      }
    }
    // точки
    for (const site of (game.mapDef.sites || [])) {
      const cx = (site.x + 48) / 96 * W;
      const cy = (site.z + 48) / 96 * H;
      c.fillStyle = 'rgba(232,193,74,0.18)';
      c.beginPath(); c.arc(cx, cy, site.r / 96 * W, 0, Math.PI * 2); c.fill();
      c.strokeStyle = 'rgba(232,193,74,0.7)';
      c.lineWidth = 1.5; c.stroke();
      c.fillStyle = '#e8c14a';
      c.font = 'bold 11px Bahnschrift, sans-serif';
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(site.key, cx, cy);
    }
    miniCacheMapId = mapId;
  }
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(miniCache, 0, 0);

  // pawns
  if (s.pawns) {
    for (const p of s.pawns) {
      if (!p.alive && !p.isPlayer) continue;
      const x = (p.x + 48) / 96 * W;
      const y = (p.z + 48) / 96 * H;
      const friendly = p.team === s.team;
      ctx.beginPath();
      ctx.arc(x, y, p.isPlayer ? 3.6 : 2.6, 0, Math.PI * 2);
      ctx.fillStyle = p.isPlayer ? '#fff' : friendly ? (p.team === 't' ? '#e8c14a' : '#5aa8ee') : '#e04a38';
      ctx.fill();
      if (p.isPlayer) {
        // направление взгляда
        const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + fx * 9, y + fz * 9);
        ctx.stroke();
      }
    }
  }
  // бомба
  if (s.bomb && s.bomb.dropped && game.bomb) {
    const bx = (game.bomb.pos.x + 48) / 96 * W;
    const by = (game.bomb.pos.z + 48) / 96 * H;
    ctx.fillStyle = '#ff5a3c';
    ctx.fillRect(bx - 2.5, by - 2.5, 5, 5);
  }
}

// Короткая вспышка-подсветка кадра при выстреле (как отдача/вспышка в CS):
// без неё выстрел от первого лица визуально почти не ощущается.
function flashShot(e) {
  const el = ensureShotFlash();
  const kick = Math.min(2.5, e.kick || 1);
  el.style.opacity = Math.min(0.55, 0.14 + kick * 0.12);
  clearTimeout(el._t);
  el._t = setTimeout(() => { el.style.opacity = 0; }, 45);
  // лёгкий толчок прицела
  const ch = $('crosshair');
  if (ch) {
    ch.classList.remove('kick');
    void ch.offsetWidth;
    ch.classList.add('kick');
  }
}
// Крупное подтверждение убийства по центру экрана.
function showKillToast(text, sub) {
  const el = $('kill-toast');
  if (!el) return;
  el.innerHTML = `${escapeHtml(text)}${sub ? `<span>${escapeHtml(sub)}</span>` : ''}`;
  el.classList.remove('on');
  void el.offsetWidth;
  el.classList.add('on');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('on'), 1100);
}
function ensureShotFlash() {
  let el = document.getElementById('shot-flash');
  if (!el) {
    el = document.createElement('div');
    el.id = 'shot-flash';
    $('app').appendChild(el);
  }
  return el;
}

function ensureFlash() {  let el = document.getElementById('flash-overlay');
  if (!el) {
    el = document.createElement('div');
    el.id = 'flash-overlay';
    $('app').appendChild(el);
  }
  return el;
}

// Красная вспышка по краям + индикатор направления урона (как в CS2)
function flashHurt(e) {
  const el = ensureHurt();
  const strength = e.head ? 1 : Math.min(0.85, 0.35 + (e.dmg || 10) / 60);
  el.style.opacity = strength;
  clearTimeout(el._t);
  el._t = setTimeout(() => { el.style.opacity = 0; }, 140);
  // стрелка направления: куда смотреть, откуда стреляли
  const arrow = ensureDamageDir();
  const a = Math.atan2(-(e.ax - e.px), -(e.az - e.pz));
  let rel = a - e.yaw;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  arrow.style.transform = `translate(-50%,-50%) rotate(${-rel}rad)`;
  arrow.style.opacity = 0.95;
  clearTimeout(arrow._t);
  arrow._t = setTimeout(() => { arrow.style.opacity = 0; }, 700);
}

function ensureHurt() {
  let el = document.getElementById('hurt-overlay');
  if (!el) {
    el = document.createElement('div');
    el.id = 'hurt-overlay';
    $('app').appendChild(el);
  }
  return el;
}
function ensureDamageDir() {
  let el = document.getElementById('damage-dir');
  if (!el) {
    el = document.createElement('div');
    el.id = 'damage-dir';
    el.innerHTML = '<i></i>';
    $('app').appendChild(el);
  }
  return el;
}

function flashHitmark(kill, head) {
  const h = $('hitmark');
  h.classList.toggle('kill', kill);
  h.classList.toggle('head', !!head);
  // перезапуск анимации (pop): снять класс, форсировать reflow, добавить снова
  h.classList.remove('on');
  void h.offsetWidth;
  h.classList.add('on');
  clearTimeout(h._t);
  h._t = setTimeout(() => h.classList.remove('on'), kill ? 320 : head ? 280 : 200);
}

// Всплывающая цифра урона у прицела: голова — жёлтым, тело — белым.
function showDamageInfo(e) {
  if (!e || !e.dmg) return;
  const el = $('dmg-popup');
  if (!el) return;
  const head = e.zone === 'head' || e.head;
  el.textContent = (head ? 'В ГОЛОВУ  ' : '') + e.dmg;
  el.className = 'dmg-popup';
  void el.offsetWidth;
  el.className = 'dmg-popup on' + (head ? ' head' : '');
  clearTimeout(el._t);
  el._t = setTimeout(() => { el.className = 'dmg-popup'; }, 700);
}

function showCenter(text, sub, good, dur = 2.2) {
  const el = $('center-msg');
  el.innerHTML = `${escapeHtml(text)}${sub ? `<span class="sub">${escapeHtml(sub)}</span>` : ''}`;
  el.style.color = good === true ? 'var(--t)' : good === false ? '#f0efe8' : '';
  el.classList.add('on');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('on'), dur * 1000);
}
function hideCenter() {
  const el = $('center-msg');
  el.classList.remove('on');
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

// ------------------------------------------------------------------ киллфид
function feedClear() { $('killfeed').innerHTML = ''; }
function addKillfeed(killer, weapon, head, playerKill, victim) {
  const el = document.createElement('div');
  el.className = 'kf';
  const k = killer === 'ТЫ' || playerKill ? `<span class="me">${escapeHtml(killer)}</span>` : escapeHtml(killer);
  const v = victim && victim !== 'враг'
    ? (victim === 'ТЫ' ? '<span class="victim-me">ТЫ</span>' : escapeHtml(victim))
    : escapeHtml(victim || 'враг');
  el.innerHTML = `${k}<span class="w">${head ? '<span class="hs">⌖</span> ' : ''}[${escapeHtml(weapon)}]</span>→ ${v}`;
  $('killfeed').appendChild(el);
  setTimeout(() => el.remove(), 4500);
  while ($('killfeed').children.length > 6) $('killfeed').firstChild.remove();
}

// ------------------------------------------------------------------ счёт
function renderScoreboard() {
  if (!game.match) return;
  $('sb-t').textContent = game.match.scoreT;
  $('sb-ct').textContent = game.match.scoreCT;
  $('sb-map').textContent = game.mapDef ? game.mapDef.name : '';
  const fill = (el, team) => {
    const list = game.pawns.filter((p) => p.team === team)
      .sort((a, b) => b.f.kills - a.f.kills);
    el.innerHTML = list.map((p) => `
      <div class="sb-row ${p === game.player ? 'player' : ''} ${p.alive ? '' : 'dead'}">
        <span class="n"><i class="dot"></i>${escapeHtml(p.name)}${p.f.hasBomb ? ' 💣' : ''}${p.isBot ? '' : ' ★'}</span>
        <span>${p.f.kills}</span><span>${p.f.deaths}</span><span>$${p.money}</span>
      </div>`).join('');
  };
  fill($('sb-t-list'), 't');
  fill($('sb-ct-list'), 'ct');
}

// ------------------------------------------------------------------ магазин
let buyOpen = false;
let buyOpenedForRound = -1;
let buyRenderedForRound = -1;

function resetBuyState() {
  buyOpenedForRound = -1;
  buyRenderedForRound = -1;
  buyOpen = false;
  $('buy').classList.remove('show');
}

function updateBuyVisibility(open) {
  const m = game.match;
  if (!m) return;
  if (open) {
    // открываем магазин ровно один раз за раунд, без setTimeout-шторма
    if (m.phase === 'buy' && buyOpenedForRound !== m.round) {
      buyOpenedForRound = m.round;
      openBuy(true);
    }
  } else if (open === false) {
    if ($('buy').classList.contains('show')) closeBuy();
  }
}

function openBuy() {
  if (!game.match || game.match.phase !== 'buy') return;
  buyOpen = true;
  $('buy').classList.add('show');
  if (buyRenderedForRound !== game.match.round) {
    buyRenderedForRound = game.match.round;
    buildBuyDOM();
  }
  refreshBuy();
  game.releaseLock();
}
function closeBuy() {
  const wasOpen = $('buy').classList.contains('show');
  buyOpen = false;
  $('buy').classList.remove('show');
  // закрытие закупки B/Esc возвращает захват мыши, но не в онлайне-лобби
  // (матч ещё не идёт) — только когда идёт закупка живого матча
  if (wasOpen && game.mode === 'playing' && game.match && game.match.phase === 'buy' &&
      !(net && net.active && !net.inGame)) {
    game.requestLock();
  }
}
$('buy-close').addEventListener('click', (e) => {
  e.stopPropagation();
  closeBuy();
  game.requestLock();
});

function buySections(team) {
  const sec = [];
  sec.push({ title: 'ПИСТОЛЕТЫ', keys: SHOP.pistols });
  sec.push({ title: 'ПП', keys: SHOP.smgs });
  sec.push({ title: 'ВИНТОВКИ', keys: SHOP.rifles });
  sec.push({ title: 'СНАЙПЕРКИ / ТЯЖЁЛОЕ', keys: [...SHOP.snipers, ...SHOP.heavy] });
  sec.push({ title: 'ГРАНАТЫ', keys: SHOP.grenades });
  const gear = SHOP.gear.filter((k) => k !== 'defuser' || team === 'ct');
  sec.push({ title: 'СНАРЯЖЕНИЕ', keys: gear });
  return sec;
}

function priceOf(key) {
  if (WEAPONS[key]) return WEAPONS[key].price;
  if (GEAR[key]) return GEAR[key].price;
  return 9999;
}
function nameOf(key) {
  if (WEAPONS[key]) return WEAPONS[key].name;
  if (GEAR[key]) return GEAR[key].name;
  return key;
}

// Строим DOM магазина ОДИН раз на раунд. Клики — делегированные, поэтому
// перестройка DOM никогда не съедает нажатие.
function buildBuyDOM() {
  const p = game.player;
  if (!p) return;
  const cols = $('buy-cols');
  const secs = buySections(p.team);
  const columns = [
    [secs[0], secs[1]],
    [secs[2]],
    [secs[3], secs[4]],
    [secs[5]],
  ];
  let html = '';
  columns.forEach((col) => {
    html += '<div class="buy-col">';
    for (const s of col) {
      if (!s) continue;
      html += `<h4>${s.title}</h4>`;
      for (const key of s.keys) {
        const price = priceOf(key);
        const w = WEAPONS[key];
        const tag = w && w.team !== 'both' && w.team !== p.team ? ' · не твоё' : '';
        html += `<button class="buy-item" data-buy="${key}" data-price="${price}">
          <span class="bi-name">${escapeHtml(nameOf(key))}${tag}</span>
          <span class="bi-price">$${price}</span></button>`;
      }
    }
    html += '</div>';
  });
  cols.innerHTML = html;
}

// Быстрое обновление состояния кнопок: только классы, без пересборки DOM.
function refreshBuy() {
  const p = game.player;
  if (!p || !game.match) return;
  const cols = $('buy-cols');
  const btns = cols.querySelectorAll('.buy-item');
  for (const b of btns) {
    const key = b.dataset.buy;
    const price = +b.dataset.price;
    const w = WEAPONS[key];
    const owned =
      (w && w.slot === 'primary' && p.primary === key) ||
      (w && w.slot === 'secondary' && p.secondary === key) ||
      (w && w.slot === 'grenade' && (p.grenades[key] || 0) >= (w.maxCarry || 1)) ||
      (key === 'armor' && p.armor > 0) ||
      (key === 'armorhelmet' && p.helmet) ||
      (key === 'defuser' && p.defuser);
    const can = p.money >= price && !owned && canBuyTeam(key, p.team);
    b.classList.toggle('disabled', !can);
    b.classList.toggle('owned', !!owned);
  }
  $('buy-money').textContent = p.money;
  const lo = [];
  if (p.primary) lo.push(WEAPONS[p.primary].short);
  if (p.secondary) lo.push(WEAPONS[p.secondary].short);
  if (p.armor) lo.push(p.helmet ? 'БРОНЯ+ШЛЕМ' : 'БРОНЯ');
  const g = Object.keys(p.grenades).filter((k) => p.grenades[k] > 0).map((k) => WEAPONS[k].short);
  if (g.length) lo.push(...g);
  if (p.defuser) lo.push('САПЁР');
  $('buy-loadout').textContent = lo.join(' · ');
  $('buy-timer').textContent = Math.max(0, Math.ceil(game.match.phaseT));
}

// Делегированный клик: живёт даже если DOM пересобран.
$('buy-cols').addEventListener('click', (e) => {
  const btn = e.target.closest('.buy-item');
  if (!btn) return;
  e.preventDefault();
  e.stopPropagation();
  // Не блокируем по CSS-классу: он может быть устаревшим между тиками HUD.
  // Реальную проверку денег/команды делает doBuy().
  doBuy(btn.dataset.buy, 0);
});

function canBuyTeam(key, team) {
  const w = WEAPONS[key];
  if (w && w.team !== 'both' && w.team !== team) return false;
  return true;
}

function doBuy(key, idx) {
  const p = game.player;
  if (!p || game.match.phase !== 'buy') return;
  if (game.netClient) {
    // онлайн-клиент: покупку исполняет хост, сюда придут деньги/ствол в снапшоте
    if (net && net.role === 'client') {
      net.sendBuy(key + ':' + (idx || 0));
      game.audio.pickup();
    }
    return;
  }
  const price = priceOf(key);
  if (p.money < price) { game.audio.switchWeapon(); return; }
  if (!canBuyTeam(key, p.team)) { game.audio.switchWeapon(); return; }
  if (WEAPONS[key]) {
    if (!p.canBuy(key, p.team)) { game.audio.switchWeapon(); return; }
    p.money -= price;
    p.giveWeapon(key);
    game.audio.pickup();
  } else if (GEAR[key]) {
    const g = GEAR[key];
    if (g.kind === 'armor') {
      if (key === 'armorhelmet' && p.helmet) { game.audio.switchWeapon(); return; }
      if (key === 'armor' && p.armor >= 100) { game.audio.switchWeapon(); return; }
      p.armor = 100;
      if (key === 'armorhelmet') p.helmet = true;
      p.f.armor = p.armor; p.f.helmet = p.helmet;
      p.money -= price;
    } else if (g.kind === 'defuser') {
      if (p.defuser) { game.audio.switchWeapon(); return; }
      p.defuser = true; p.f.hasDefuser = true; p.money -= price;
    }
    game.audio.pickup();
  }
  p.money = Math.max(0, Math.min(16000, p.money));
  refreshBuy();
}

// клик по окну магазина не должен лочиться
$('buy').addEventListener('mousedown', (e) => e.stopPropagation());

// ------------------------------------------------------------------ пауза
// Синхронизация слайдеров паузы (#p-sens/#p-vol) и титульных (#opt-sens/#opt-vol)
// с game.settings — чтобы правки из паузы не терялись при возврате в меню/старте.
function syncSettingsSliders() {
  const sens = game.settings.sens;
  const vol = game.settings.volume;
  const optsSens = $('opt-sens'), optsSensV = $('opt-sens-v');
  if (optsSens) { optsSens.value = sens; if (optsSensV) optsSensV.textContent = (+sens).toFixed(2); }
  const optsVol = $('opt-vol'), optsVolV = $('opt-vol-v');
  if (optsVol) { optsVol.value = vol; if (optsVolV) optsVolV.textContent = Math.round(+vol * 100); }
  const pSens = $('p-sens'), pVol = $('p-vol');
  if (pSens) pSens.value = sens;
  if (pVol) pVol.value = vol;
  ui.sens = sens;
  ui.vol = vol;
}
function togglePause() {
  if (net && net.active) {
    showKillToast('Пауза недоступна в онлайне');
    return;
  }
  if (game.mode === 'playing') {
    game.mode = 'paused';
    game.releaseLock();
    showScreen('pause');
    syncSettingsSliders();
    $('hud').classList.remove('show');
  } else if (game.mode === 'paused') {
    game.mode = 'playing';
    syncSettingsSliders();
    showScreen(null);
    $('hud').classList.add('show');
    game.requestLock();
  }
}
$('btn-resume').addEventListener('click', togglePause);
$('btn-restart').addEventListener('click', () => {
  if (net && net.active) {
    showKillToast('В онлайне перезапуск — через лобби');
    return;
  }
  resetBuyState();
  feedClear();
  game.mode = 'idle';
  showScreen(null);
  $('hud').classList.add('show');
  game.settings.sens = +$('opt-sens').value;
  game.settings.fov = +$('opt-fov').value;
  game.settings.volume = +$('opt-vol').value;
  if (game.audio.master) game.audio.master.gain.value = game.settings.volume;
  game.startMatch({ team: ui.team, botCount: ui.size - 1, difficulty: ui.difficulty, mapId: ui.mapId });
  game.requestLock();
});
$('btn-menu').addEventListener('click', () => {
  if (net && net.active) { leaveRoom(true); }
  toMenu();
});
$('btn-end-menu').addEventListener('click', () => {
  if (net && net.active) {
    leaveRoom(true);
    showScreen('title');
  } else toMenu();
});
$('btn-again').addEventListener('click', () => {
  if (net && net.active) {
    if (net.role === 'host' && net.room) {
      // хост перезапускает матч для всех
      resetBuyState();
      feedClear();
      hideEndScreen();
      showScreen(null);
      $('hud').classList.add('show');
      net.hostRematch();
      game.requestLock();
    } else if (game.netClient) {
      // клиент: рематч запустит хост снапшотом — экран не прячем
      showKillToast('Ждём хоста…');
    } else {
      showKillToast('Ждём хоста…');
    }
    return;
  }
  resetBuyState();
  feedClear();
  showScreen(null);
  $('hud').classList.add('show');
  game.startMatch({ team: ui.team, botCount: ui.size - 1, difficulty: ui.difficulty, mapId: ui.mapId });
  game.requestLock();
});

function hideEndScreen() {
  $('end').classList.remove('show');
}
$('p-sens').addEventListener('input', (e) => {
  game.settings.sens = +e.target.value;
  syncSettingsSliders();
});
$('p-vol').addEventListener('input', (e) => {
  game.settings.volume = +e.target.value;
  if (game.audio.master) game.audio.master.gain.value = game.settings.volume;
  syncSettingsSliders();
});

function toMenu() {
  game.mode = 'idle';
  game.releaseLock();
  game.clearEntities?.();
  syncSettingsSliders();
  ui.loaded = false;
  $('scoreboard').classList.remove('show');
  tabHeld = false;
  resetBuyState();
  if (game.mode === 'paused') game.mode = 'idle';
  const pauseScreen = $('pause');
  if (pauseScreen) pauseScreen.classList.remove('show');
  showScreen('title');
  $('hud').classList.remove('show');
  closeBuy();
}

// ------------------------------------------------------------------ онлайн
let net = null;           // экземпляр Net (src/net.js)
let roomIsHost = false;
let lobbyInited = false;
const lobbyCfg = { mapId: 'dust2', size: 5, public: true, team: 'auto' };

function initLobby() {
  track('lobby_open');
  if (!net) {
    net = new Net(game);
    net.ev = {
      onStatus: (text, kind) => setLobbyStatus(text, kind),
      onLobby: (st) => renderRoom(st),
      onRooms: (rooms) => renderPublicRooms(rooms),
      onDeny: (why) => {
        const map = {
          full: 'Комната заполнена — все места заняты.',
          started: 'Матч в этой комнате уже начался. Дождись следующего.',
          closed: 'Хост закрыл комнату.',
        };
        setLobbyStatus(map[why] || 'Не удалось войти.', 'err');
        showLobbyPane('home');
      },
      onStart: () => {
        // матч уже собран (хост — startMatch, клиент — startClientMatch);
        // остаётся включить игровой экран
        const st = (net && net.room) || net.roomInfo;
        if (st && (st.size === 3 || st.size === 5)) ui.size = st.size;
        if (net && net.role === 'host' && net.room) ui.mapId = net.room.mapId;
        showLobbyPane('room');
        setLobbyStatus('');
        startGame({ netStart: true });
      },
      onLost: () => {
        showCenter('СВЯЗЬ С ХОСТОМ ПОТЕРЯНА', 'ждём восстановления…', false, 2.4);
      },
      onClosed: () => {
        showCenter('ХОСТ ЗАКРЫЛ КОМНАТУ', '', false, 2.4);
        closeBuy();
        game.releaseLock();
        game.clearEntities?.();
        hideEndScreen();
        ui.loaded = false;
        game.mode = 'idle';
        game.netClient = false;
        $('scoreboard').classList.remove('show');
        $('hud').classList.remove('show');
        showScreen('title');
        showLobbyPane('home');
      },
    };
    window.__net = net;
  }
  net.start();
  const m = net._ensureMqtt();
  if (!m.connected) setLobbyStatus('Подключение к сети лобби…', '');
  else if (!net.active) setLobbyStatus('');
  net.openLobby();

  if (!lobbyInited) {
    lobbyInited = true;
    const nick = $('lobby-nick');
    try { nick.value = localStorage.getItem('csd-nick') || ''; } catch {}
    nick.addEventListener('input', () => { try { localStorage.setItem('csd-nick', nick.value.trim()); } catch {} });

    const bindGroup = (id, attr, cfgKey) => {
      $(id).addEventListener('click', (e) => {
        const b = e.target.closest('.lo-btn');
        if (!b) return;
        for (const x of $(id).querySelectorAll('.lo-btn')) x.classList.toggle('sel', x === b);
        const v = b.dataset[attr];
        if (cfgKey) lobbyCfg[cfgKey] = attr === 'size' ? +v : v;
        else if (net && net.role === 'host') {
          if (attr === 'map') net.hostSetMap(v);
          else if (attr === 'size') { net.hostSetSize(+v); syncRoomSettings(); }
        } else if (net && net.role === 'client') {
          if (attr === 'team' && b.closest('#room-team')) net.setTeam(v);
        }
      });
    };
    bindGroup('lobby-map', 'map', 'mapId');
    bindGroup('lobby-size', 'size', 'size');
    bindGroup('lobby-team', 'team', 'team');
    // в комнате: клиент меняет свою команду
    $('room-team').addEventListener('click', (e) => {
      const b = e.target.closest('.lo-btn'); if (!b) return;
      for (const x of $('room-team').querySelectorAll('.lo-btn')) x.classList.toggle('sel', x === b);
      lobbyCfg.team = b.dataset.team;
      if (net && net.role === 'client') net.setTeam(b.dataset.team);
    });
    $('lobby-team').addEventListener('click', (e) => {
      const b = e.target.closest('.lo-btn'); if (!b) return;
      for (const x of $('room-team').querySelectorAll('.lo-btn')) x.classList.toggle('sel', x.dataset.team === b.dataset.team);
    });
    // в комнате: хост меняет карту/формат, клиент — команду
    $('room-map').addEventListener('click', (e) => {
      const b = e.target.closest('.lo-btn'); if (!b) return;
      for (const x of $('room-map').querySelectorAll('.lo-btn')) x.classList.toggle('sel', x === b);
      if (net && net.role === 'host') net.hostSetMap(b.dataset.map);
    });
    $('room-size').addEventListener('click', (e) => {
      const b = e.target.closest('.lo-btn'); if (!b) return;
      if (net && net.role === 'host') { net.hostSetSize(+b.dataset.size); syncRoomSettings(); }
    });
    $('lobby-public').addEventListener('change', (e) => { lobbyCfg.public = e.target.checked; });

    $('btn-host').addEventListener('click', () => {
      const name = ($('lobby-nick').value || '').trim() || 'ХОСТ';
      const code = net.hostCreate({ name, mapId: lobbyCfg.mapId, size: lobbyCfg.size, difficulty: 'normal', isPublic: lobbyCfg.public });
      roomIsHost = true;
      setLobbyStatus('Комната создана. Отправь код или ссылку друзьям — они увидят комнату и в списке публичных.', 'ok');
      showRoom(code);
    });
    $('btn-join').addEventListener('click', () => joinFromInput());
    $('join-code').addEventListener('keydown', (e) => { if (e.key === 'Enter') joinFromInput(); });
    $('room-copy').addEventListener('click', () => copyRoomLink());
    $('btn-room-start').addEventListener('click', () => {
      if (!net || net.role !== 'host') return;
      if (!net.hostStartMatch()) {
        setLobbyStatus('Не удалось начать — проверь соединение.', 'err');
      }
    });
    $('btn-room-leave').addEventListener('click', () => leaveRoom(true));
    $('lobby-players').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-act="team"]');
      if (!b) return;
      const team = b.dataset.team;
      if (net && net.role === 'client') net.setTeam(team);
    });
    $('lobby-rooms').addEventListener('click', (e) => {
      const b = e.target.closest('.pr-join');
      if (!b) return;
      const code = b.dataset.code;
      if (code) joinRoom(code);
    });
  }
  // ссылка-приглашение ?join=CODE: сразу входим в комнату (без лишнего клика)
  const url = new URL(location.href);
  const j = parseJoinInput(url.searchParams.get('join') || url.searchParams.get('code') || '');
  if (j) {
    $('join-code').value = j;
    joinRoom(j);
  } else if (net.role === 'host' && net.code) {
    showRoom(net.code);
  } else if (net.role === 'client' && net.code) {
    showRoom(net.code);
  } else {
    showLobbyPane('home');
  }
}

function setLobbyStatus(text, kind = '') {
  // синхронизируем кэш net: «Подключение к …» ставит main.js, минуя Net,
  // иначе net._status('') счёл бы статус пустым и не снял бы его
  if (net) { net._statusText = text || ''; net._statusKind = kind || ''; }
  for (const id of ['lobby-status', 'lobby-status2']) {
    const el = $(id);
    if (!el) continue;
    el.textContent = text || '';
    el.className = 'lobby-status ' + (kind || '');
  }
}

function showLobbyPane(which) {
  const home = $('lobby-home'), room = $('lobby-room');
  if (!home || !room) return;
  home.classList.toggle('hidden', which !== 'home');
  room.classList.toggle('hidden', which !== 'room');
}

function parseJoinInput(v) {
  v = String(v || '').trim();
  if (!v) return '';
  // принимаем и ссылку целиком (…?join=CODE), и голый код
  const m = /[?&](?:join|code)=([A-Za-z0-9]+)/.exec(v);
  if (m) return m[1].toUpperCase();
  const m2 = /\/join\/([A-Za-z0-9]+)/.exec(v);
  if (m2) return m2[1].toUpperCase();
  return v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
}

function joinFromInput() {
  const code = parseJoinInput($('join-code').value);
  if (!code) { setLobbyStatus('Введи код комнаты.', 'err'); return; }
  joinRoom(code);
}

function joinRoom(code) {
  const name = ($('lobby-nick').value || '').trim() || 'БОЕЦ';
  roomIsHost = false;
  net.join(code, name, lobbyCfg.team);
  setLobbyStatus('Подключение к ' + code + '…', '');
  showRoom(code);
}

function roomLink(code) {
  const u = new URL(location.href);
  u.search = '';
  u.hash = '';
  u.searchParams.set('join', code);
  return u.toString();
}

function showRoom(code) {
  showLobbyPane('room');
  const isHost = !!(net && net.role === 'host');
  $('btn-room-start').classList.toggle('hidden', !isHost);
  $('btn-room-start').disabled = !isHost;
  $('room-code').classList.toggle('waiting', !isHost);
  $('room-map').querySelectorAll('.lo-btn').forEach((b) => { b.disabled = !isHost; });
  $('room-size').querySelectorAll('.lo-btn').forEach((b) => { b.disabled = !isHost; });
  if (net && net.room) renderRoom(net._stateMsg());
  else if (net && net.roomInfo) renderRoom(net.roomInfo);
  else paintRoomEmpty(code);
}

function paintRoomEmpty(code) {
  $('room-code').textContent = code || '—';
  $('room-link').textContent = code ? roomLink(code) : '';
  $('room-count').textContent = '…';
  $('room-wait').textContent = 'Подключение к комнате…';
  const nick = ($('lobby-nick').value || '').trim() || 'БОЕЦ';
  $('lobby-players').innerHTML = `<div class="room-row"><span class="rr-name">${escapeHtml(nick)}</span><span class="rr-tag auto">ПОДКЛЮЧЕНИЕ…</span></div>`;
}

function syncRoomSettings() {
  const st = net && net.role === 'host' && net.room ? net._stateMsg() : (net && net.roomInfo);
  if (!st) return;
  const isHost = !!(net && net.role === 'host');
  $('room-map').querySelectorAll('.lo-btn').forEach((b) => { b.classList.toggle('sel', b.dataset.map === st.map); b.disabled = !isHost; });
  $('room-size').querySelectorAll('.lo-btn').forEach((b) => { b.classList.toggle('sel', +b.dataset.size === st.size); b.disabled = !isHost; });
}

function renderRoom(st) {
  if (!st || !$('lobby-room')) return;
  if (!net || !net.active) { showLobbyPane('home'); return; }
  showLobbyPane('room');
  const isHost = !!(net && net.role === 'host');
  const code = st.code || net.code || '';
  $('room-code').textContent = code;
  $('room-link').textContent = roomLink(code);
  $('btn-room-start').classList.toggle('hidden', !isHost);
  $('btn-room-start').disabled = !isHost;
  $('room-map').querySelectorAll('.lo-btn').forEach((b) => { b.classList.toggle('sel', b.dataset.map === st.map); b.disabled = !isHost; });
  $('room-size').querySelectorAll('.lo-btn').forEach((b) => { b.classList.toggle('sel', +b.dataset.size === st.size); b.disabled = !isHost; });
  const players = st.players || [];
  $('room-count').textContent = players.length + '/' + (st.size * 2);
  const mapName = st.map === 'anubis' ? 'ANUBIS' : 'DUST II';
  if (!isHost) {
    $('room-wait').textContent = (st.status === 'playing')
      ? 'Матч уже идёт — подключаемся…'
      : `Ждём старта. ${st.hostName || 'Хост'} · ${mapName} · ${st.size}×${st.size}`;
  } else {
    $('room-wait').textContent = 'Ты хост. Нажми «НАЧАТЬ МАТЧ», когда все зашли. Свободные места займут боты.';
  }
  const meId = net.id;
  const meP = players.find((p) => p.id === meId);
  const myTeam = meP ? (meP.team === 'ct' ? 'ct' : meP.team === 't' ? 't' : 'auto') : lobbyCfg.team;
  $('room-myteam').classList.remove('hidden');
  $('room-team').querySelectorAll('.lo-btn').forEach((b) => {
    b.classList.toggle('sel', b.dataset.team === myTeam);
    b.disabled = !(net && net.role === 'client');
  });
  if (isHost) $('room-myteam').classList.add('hidden');
  $('lobby-players').innerHTML = players.map((p) => {
    const team = p.team === 't' ? 't' : p.team === 'ct' ? 'ct' : 'auto';
    const teamLbl = team === 't' ? 'T' : team === 'ct' ? 'CT' : 'АВТО';
    const canChange = p.id === meId && !isHost && !!(net && net.role === 'client');
    const btns = canChange
      ? `<span class="rr-team">
           <button data-act="team" data-team="t" class="${team === 't' ? 'sel' : ''}">T</button>
           <button data-act="team" data-team="ct" class="${team === 'ct' ? 'sel' : ''}">CT</button>
           <button data-act="team" data-team="auto" class="${team === 'auto' ? 'sel' : ''}">A</button>
         </span>`
      : '';
    return `<div class="room-row">
      <span class="rr-name">${escapeHtml(p.name || 'Боец')}${p.host ? ' <span class="rr-tag host">ХОСТ</span>' : ''}${p.id === meId ? ' · ты' : ''}</span>
      ${btns}
      <span class="rr-tag ${team}">${teamLbl}</span>
    </div>`;
  }).join('');
}

function renderPublicRooms(rooms) {
  const el = $('lobby-rooms');
  if (!el) return;
  const now = performance.now();
  const list = (rooms || [])
    .filter((r) => r.code !== (net && net.code))
    .filter((r) => !(r.seen && now - r.seen > 9000))
    .sort((a, b) => (a.status === 'lobby' ? 0 : 1) - (b.status === 'lobby' ? 0 : 1) || a.humans - b.humans);
  $('lobby-rooms-n').textContent = list.length;
  if (!list.length) {
    el.innerHTML = '<div class="lobby-empty">Пока никого. Создай свою комнату — она появится здесь у всех.</div>';
    return;
  }
  el.innerHTML = list.map((r) => {
    const mapName = r.map === 'anubis' ? 'ANUBIS' : 'DUST II';
    const full = r.humans >= r.max;
    const playing = r.status === 'playing';
    return `<div class="pub-row">
      <span class="pr-code">${escapeHtml(r.code)}</span>
      <span class="pr-meta"><b>${escapeHtml(r.host || 'Хост')}</b> · ${mapName} · ${r.size}×${r.size} · ${r.humans}/${r.max}${playing ? ' · матч идёт' : ''}</span>
      <button class="pr-join" data-code="${escapeHtml(r.code)}" ${full || playing ? 'disabled' : ''}>${playing ? 'ИДЁТ' : full ? 'ПОЛНО' : 'ВОЙТИ'}</button>
    </div>`;
  }).join('');
}

function copyRoomLink() {
  const link = $('room-link').textContent;
  if (!link || !$('room-code').textContent || $('room-code').textContent === '—') {
    setLobbyStatus('Код ещё не получен.', 'warn');
    return;
  }
  const done = () => setLobbyStatus('Ссылка скопирована: ' + link, 'ok');
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(link).then(done).catch(() => fallbackCopy(link, done));
  } else fallbackCopy(link, done);
}
function fallbackCopy(text, done) {
  try {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
    done();
  } catch { setLobbyStatus('Не удалось скопировать. Выдели ссылку вручную: ' + text, 'warn'); }
}

function leaveRoom(toHome) {
  if (net) net.leave();
  roomIsHost = false;
  if (toHome) {
    showLobbyPane('home');
    setLobbyStatus('Ты вышел из комнаты.', '');
  }
  if (!game.netClient) {
    // хост (в т.ч. посреди матча) и соло: останавливаем матч и выходим на титул
    if (ui.loaded || game.match || game.mode !== 'idle') toMenu();
  }
}
$('lobby-close').addEventListener('click', () => {
  if (net && net.active && net.inGame) {
    // из лобби посреди матча просто закрыть нельзя — выходим из комнаты
    leaveRoom(true);
  } else if (net && net.active) {
    leaveRoom(true);
  }
  if (!(net && net.active)) showScreen('title');
});

// ------------------------------------------------------------------ клик-лок
viewport.addEventListener('click', () => {
  if (game.mode === 'playing' && !$('buy').classList.contains('show') && !$('scoreboard').classList.contains('show')) {
    game.requestLock();
  }
});

// ------------------------------------------------------------------ трекинг (без сети)
function track() {}

// ------------------------------------------------------------------ отладка
window.__ui = ui;
window.__start = startGame;

// ссылка-приглашение ?join=CODE: открываем лобби и подключаемся сами
{
  const url0 = new URL(location.href);
  if (url0.searchParams.get('join') || url0.searchParams.get('code')) {
    showScreen('lobby');
    initLobby();
  }
}

// автостарт при ?auto=1 (для тестов)
if (new URL(location.href).searchParams.get('auto') === '1') {
  setTimeout(() => startGame(), 600);
}
