// Онлайн: MQTT-over-WebSocket транспорт + публичное лобби + хост-репликация.
// GitHub Pages — статика, поэтому сигналинг и данные идут через публичный MQTT-брокер
// (broker.emqx.io / broker.hivemq.com, оба WebSocket без CORS-ограничений).
// Хост — браузер создателя лобби: он гоняет полную симуляцию и 20 раз в секунду
// шлёт снапшоты; клиенты шлют только ввод (yaw/pitch/клавиши/покупки).

import * as THREE from 'three';
import { BOT_NAMES } from './game.js';
import { WEAPONS } from './weapons.js';

// Порядок важен: хост и клиенты должны сесть на ОДИН брокер (между разными
// брокерами сообщения не ходят). emqx стабильнее и быстрее отвечает.
const BROKERS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
];
// сколько пакетов пропускает брокер на одном соединении до «молчания»
const ROTATE_LIMIT = 9;
const TOPIC_BASE = 'csd/17';
const LOBBY_TOPIC = TOPIC_BASE + '/lobby';
const roomTopic = (code, dir) => `${TOPIC_BASE}/r/${code}/${dir}`;

const enc = new TextEncoder();
const dec = new TextDecoder();

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function makeCode(n = 5) {
  let s = '';
  for (let i = 0; i < n; i++) s += CODE_CHARS[(Math.random() * CODE_CHARS.length) | 0];
  return s;
}
function rndId(n = 8) {
  let s = '';
  for (let i = 0; i < n; i++) s += CODE_CHARS[(Math.random() * CODE_CHARS.length) | 0];
  return s;
}
function encLen(n) {
  const b = [];
  do {
    let d = n % 128;
    n = Math.floor(n / 128);
    if (n > 0) d |= 128;
    b.push(d);
  } while (n > 0);
  return b;
}
function encStr(s) {
  const u = enc.encode(s);
  return [u.length >> 8, u.length & 255, ...u];
}

// ---------------------------------------------------------------------------
//  Минимальный MQTT 3.1.1 over WebSocket (QoS 0): CONNECT / SUBSCRIBE / PUBLISH.
//  Публичные брокеры иногда «холодно» отвечают на первые соединения, поэтому
//  подключаемся к ОДНОМУ брокеру (первому в списке) с «хеджированием»: каждые
//  ~1.2 с поднимаем новую попытку к тому же брокеру с новым clientId — кто
//  первый прислал CONNACK, тот и рабочий. На другой брокер уходим только если
//  этот не отвечает 12 с подряд — чтобы хост и клиенты не оказались на разных
//  брокерах (сообщения между брокерами не ходят).
// ---------------------------------------------------------------------------
class MqttConn {
  constructor() {
    this.ws = null;
    this.clientId = 'csd_' + Math.random().toString(36).slice(2, 12);
    this.subs = new Set();
    this.onMsg = null;
    this.onOpen = null;
    this.onRotate = null;
    this.onClose = null;
    this.connected = false;
    this.rx = new Uint8Array(0);
    this.pingTimer = null;
    this.retryT = null;
    this.hedgeT = null;
    this.closedByUs = false;
    this.pid = 1;
    this.attempts = 0;
    this.brokerT = null;
    this.brokerIdx = 0;
    this._connectedOnce = false;
    this._pending = new Set();
    this._prefer = null;
    // закреплённый брокер (индекс): хост закрепляет свой, клиент — брокер хоста.
    // Без этого после переподключения хост и клиент могли разъехаться по разным
    // брокерам (emqx/hivemq) и сигналинг join/offer/answer терялся навсегда.
    this.pinnedBroker = null;
  }

  pinBroker(idx) {
    if (idx == null) { this.pinnedBroker = null; return; }
    const i = idx % BROKERS.length;
    const same = this.pinnedBroker === i && this.brokerIdx === i;
    this.pinnedBroker = i;
    if (same || this.closedByUs) return;
    this.useBroker(i);
  }

  /** Пересесть на брокер сейчас (без закрепления; клиент до получения state хоста). */
  useBroker(idx) {
    const i = idx % BROKERS.length;
    if (this.brokerIdx === i && this.connected) return;
    this.brokerIdx = i;
    this.connected = false;
    this._closeAll();
    this._connect();
  }

  start() {
    this.closedByUs = false;
    this._connect();
  }

  stop() {
    this.closedByUs = true;
    clearTimeout(this.retryT);
    clearTimeout(this.brokerT);
    clearInterval(this.pingTimer);
    clearInterval(this.hedgeT);
    this.pingTimer = null;
    this.hedgeT = null;
    this._closeAll();
    this.ws = null;
    this.connected = false;
    this.subs.clear();
  }

  _closeAll() {
    for (const ws of [...this._pending]) {
      this._kill(ws);
    }
    this._pending.clear();
    if (this.ws) { this._kill(this.ws); this.ws = null; }
  }

  _kill(ws) {
    ws.onopen = null; ws.onmessage = null; ws.onerror = null; ws.onclose = null;
    try { ws.close(); } catch {}
  }

  _connect() {
    clearInterval(this.pingTimer);
    clearInterval(this.hedgeT);
    clearTimeout(this.brokerT);
    this.pingTimer = null;
    this.hedgeT = null;
    this.rx = new Uint8Array(0);
    if (this.pinnedBroker != null) this.brokerIdx = this.pinnedBroker;
    const t0 = performance.now();
    this._spawn();
    // хедж: пока не подключились, пробуем свежими сокетами к ТОМУ ЖЕ брокеру
    this.hedgeT = setInterval(() => {
      if (this.closedByUs || this.connected) return;
      if (this._pending.size >= 2) {
        const arr = [...this._pending];
        this._kill(arr[0]); this._pending.delete(arr[0]);
      }
      this._spawn();
    }, 1800);
    // этот брокер не отвечает 12 с — переключаемся на следующий и пробуем его.
    // Если брокер был закреплён — закрепление переезжает вместе с нами: хост
    // объявит новый br в анонсе/state, и клиенты подтянутся за ним.
    this.brokerT = setTimeout(() => {
      if (this.closedByUs || this.connected) return;
      this.brokerIdx = (this.brokerIdx + 1) % BROKERS.length;
      if (this.pinnedBroker != null) this.pinnedBroker = this.brokerIdx;
      this._closeAll();
      this._connect();
    }, 12000);
  }

  _spawn() {
    if (this.closedByUs) return;
    const url = BROKERS[this.brokerIdx % BROKERS.length];
    const n = ++this.attempts;
    let ws;
    try { ws = new WebSocket(url, 'mqtt'); } catch { return; }
    ws.binaryType = 'arraybuffer';
    this._pending.add(ws);
    let connected = false;
    ws.onopen = () => {
      if (this.closedByUs || this.connected) { this._kill(ws); this._pending.delete(ws); return; }
      // короткий CONNECT (keepalive 30, clean session).
      // clientId уникален для попытки: иначе брокер рвёт предыдущую сессию,
      // когда «хеджевый» сокет с тем же id успевает отправить CONNECT.
      const vh = [0, 4, 0x4d, 0x51, 0x54, 0x54, 4, 2, 0, 30];
      const body = [...vh, ...encStr(this.clientId + '_' + n)];
      try { ws.send(Uint8Array.from([0x10, ...encLen(body.length), ...body])); } catch {}
    };
    ws.onmessage = (ev) => {
      if (this.ws !== ws) {
        // пока не выбран основной сокет: ждём CONNACK именно от этого
        const a = new Uint8Array(ev.data);
        if (!connected && a[0] === 0x20) {
          connected = true;
          if (a.length >= 4 && a[3] !== 0) { this._kill(ws); this._pending.delete(ws); return; }
          // этот сокет первый — он становится основным
          this._pending.delete(ws);
          this._closePendingExcept(ws);
          this.ws = ws;
          this.connected = true;
          this.txCount = 0; this.rxCount = 0; this._rotating = false;
          this._connectedOnce = true;
          this._retryDelay = 600;
          clearInterval(this.hedgeT);
          this.hedgeT = null;
          clearTimeout(this.brokerT);
          clearInterval(this.pingTimer);
          this.pingTimer = setInterval(() => this._raw(Uint8Array.from([0xc0, 0])), 15000);
          this.rx = new Uint8Array(0);
          this.ws.onclose = () => this._onMainClose(ws);
          this.ws.onerror = () => {};
          for (const t of this.subs) this._sub(t);
          if (this.onOpen) this.onOpen();
        }
        return;
      }
      this.rxCount = (this.rxCount || 0) + 1;
      this._onData(new Uint8Array(ev.data));
    };
    ws.onerror = () => {};
    ws.onclose = () => {
      this._pending.delete(ws);
      if (ws === this.ws) this._onMainClose(ws);
    };
  }

  _closePendingExcept(keep) {
    for (const p of [...this._pending]) {
      this._kill(p);
      this._pending.delete(p);
    }
  }

  _onMainClose(ws) {
    if (this.ws !== ws) return;
    this.ws = null;
    this.connected = false;
    clearInterval(this.pingTimer);
    this.pingTimer = null;
    clearInterval(this.hedgeT);
    this.hedgeT = null;
    clearTimeout(this.brokerT);
    this.rx = new Uint8Array(0);
    if (this.onClose) this.onClose();
    if (!this.closedByUs) {
      clearTimeout(this.retryT);
      // backoff: 0.6 → 1.2 → 2.4 → 4.8 → 5 с (брокер не любит шквал CONNECT с одного IP)
      const d = this._retryDelay || 600;
      this._retryDelay = Math.min(5000, Math.round(d * 1.6));
      this.retryT = setTimeout(() => { if (!this.closedByUs && !this.connected) this._connect(); }, d);
    }
  }

  _raw(u8) {
    try { if (this.ws && this.ws.readyState === 1) this.ws.send(u8); } catch {}
  }

  _onData(chunk) {
    const buf = new Uint8Array(this.rx.length + chunk.length);
    buf.set(this.rx);
    buf.set(chunk, this.rx.length);
    let pos = 0;
    while (pos < buf.length) {
      const b0 = buf[pos];
      let mult = 1, len = 0, p = pos + 1, byte = 0, ok = false;
      while (p < buf.length) {
        byte = buf[p++];
        len += (byte & 127) * mult;
        mult *= 128;
        if (!(byte & 128)) { ok = true; break; }
        if (mult > 128 * 128 * 128) break;
      }
      if (!ok || p + len > buf.length) break;
      const type = b0 >> 4;
      const flags = b0 & 15;
      const body = buf.subarray(p, p + len);
      pos = p + len;
      try { this._packet(type, flags, body); } catch (e) { this._onHandlerError && this._onHandlerError(e); }
    }
    this.rx = buf.slice(pos);
  }

  _packet(type, flags, body) {
    if (type === 2) {
      // CONNACK уже обработан при «выбора» сокета в _spawn; сюда попадает только
      // повторный/неожиданный — игнорируем
      return;
    }
    if (type === 3) {
      // PUBLISH
      const qos = (flags >> 1) & 3;
      if (body.length < 2) return;
      const tl = (body[0] << 8) | body[1];
      if (body.length < 2 + tl) return;
      const topic = dec.decode(body.subarray(2, 2 + tl));
      let off = 2 + tl + (qos > 0 ? 2 : 0);
      const text = dec.decode(body.subarray(off));
      if (this.onMsg) this.onMsg(topic, text);
    }
  }

  // Публичные брокеры (emqx/hivemq) отдают примерно по 10-18 сообщений на
  // соединение, после чего замолкают. Поэтому сокет «ротируется»: как только
  // счётчик tx+rx доходит до порога — тихо поднимаем свежий сокет, перепод-
  // писываемся на те же топики и закрываем старый.
  _noteActivity() {
    if (!this.connected || this._rotating) return;
    this.txCount = (this.txCount || 0) + 1;
    if ((this.txCount + (this.rxCount || 0)) >= ROTATE_LIMIT) this._rotate();
  }

  _rotate() {
    if (this._rotating || this.closedByUs || !this.ws) return;
    this._rotating = true;
    const old = this.ws;
    const url = BROKERS[this.brokerIdx % BROKERS.length];
    const n = ++this.attempts;
    let ws;
    try { ws = new WebSocket(url, 'mqtt'); } catch { this._rotating = false; return; }
    ws.binaryType = 'arraybuffer';
    let done = false;
    const fail = () => {
      if (done) return; done = true;
      this._rotating = false;
      this._kill(ws);
    };
    const to = setTimeout(fail, 5000);
    ws.onopen = () => {
      const vh = [0, 4, 0x4d, 0x51, 0x54, 0x54, 4, 2, 0, 30];
      const body = [...vh, ...encStr(this.clientId + '_' + n)];
      try { ws.send(Uint8Array.from([0x10, ...encLen(body.length), ...body])); } catch {}
    };
    ws.onmessage = (ev) => {
      if (done) return;
      const a = new Uint8Array(ev.data);
      if (a[0] !== 0x20) return;
      done = true; clearTimeout(to);
      this._rotating = false;
      if (this.closedByUs) { this._kill(ws); return; }
      this._kill(old);
      this.ws = ws;
      this.connected = true;
      this.txCount = 0; this.rxCount = 0;
      this.rx = new Uint8Array(0);
      ws.onopen = null;
      ws.onmessage = (e2) => { if (this.ws !== ws) return; this.rxCount = (this.rxCount || 0) + 1; this._onData(new Uint8Array(e2.data)); };
      ws.onerror = () => {};
      ws.onclose = () => this._onMainClose(ws);
      for (const t of this.subs) this._sub(t);
      // ротация ≠ первичное подключение: не дёргаем onOpen (иначе хост заново
      // публикует state/announce, а клиент — join, и всё это ест лимит пакетов)
      if (this.onRotate) this.onRotate();
    };
    ws.onerror = () => {};
    ws.onclose = () => fail();
  }

  subscribe(topic) {
    if (this.subs.has(topic)) return;
    this.subs.add(topic);
    if (this.connected) this._sub(topic);
  }

  unsubscribe(topic) {
    if (!this.subs.delete(topic)) return;
    if (this.connected) {
      const pid = this.pid++ & 0xffff;
      const body = [pid >> 8, pid & 255, ...encStr(topic)];
      this._raw(Uint8Array.from([0xa2, ...encLen(body.length), ...body]));
    }
  }

  _sub(topic) {
    const pid = this.pid++ & 0xffff;
    const body = [pid >> 8, pid & 255, ...encStr(topic), 0];
    this._raw(Uint8Array.from([0x82, ...encLen(body.length), ...body]));
  }

  publish(topic, obj) {
    if (!this.connected) return false;
    const payload = enc.encode(JSON.stringify(obj));
    const tb = encStr(topic);
    const body = new Uint8Array(tb.length + payload.length);
    body.set(tb, 0);
    body.set(payload, tb.length);
    const hdr = [0x30, ...encLen(body.length)];
    const out = new Uint8Array(hdr.length + body.length);
    out.set(hdr, 0);
    out.set(body, hdr.length);
    this._raw(out);
    this._noteActivity();
    return true;
  }
}

// ---------------------------------------------------------------------------
//  WebRTC: игровой канал между браузерами (хост ↔ клиент). MQTT нужен только
//  для сигналинга (offer/answer), потому что публичный брокер режет поток
//  сообщений до ~16 штук на соединение.
// ---------------------------------------------------------------------------
const RTC_CFG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};
function waitIce(pc, ms = 5000) {
  return new Promise((res) => {
    if (pc.iceGatheringState === 'complete') { res(); return; }
    let done = false;
    const fin = () => {
      if (done) return; done = true;
      clearInterval(t); clearTimeout(to);
      res();
    };
    const t = setInterval(() => { if (pc.iceGatheringState === 'complete') fin(); }, 60);
    const to = setTimeout(fin, ms);
  });
}

const BCAST = new Set(['roundStart', 'live', 'roundEnd', 'matchEnd', 'planted', 'killAny']);

// ---------------------------------------------------------------------------
//  Сетевая сессия: лобби + игра
// ---------------------------------------------------------------------------
export class Net {
  constructor(game) {
    this.game = game;
    this.id = rndId(8);
    this.name = 'Боец';
    this.mqtt = null;
    this.role = null;        // 'host' | 'client' | null
    this.code = null;
    this.room = null;        // host: { code, hostId, hostName, mapId, size, difficulty, public, status, players: Map }
    this.roomInfo = null;    // client: последнее состояние лобби от хоста
    this.publicRooms = new Map();
    this.active = false;     // в комнате (лобби или матч)
    this.inGame = false;
    this.rtt = 0;
    this.ev = {};            // колбэки UI: onStatus, onLobby, onRooms, onDeny, onStart, onLost

    this._buf = [];          // host: broadcast-события к следующему снапшоту
    this._roster = null;     // host: полный состав матча
    this._origOnEvent = null;
    this._lobbyTimer = null;
    this._tickT = 0;
    this._snapT = 0;
    this._stateT = 0;
    this._annT = 0;
    this._pingT = 0;
    this._inT = 0;
    this._joinT = 0;
    this._stateAt = 0;
    this._lostReported = false;
    this._endSent = false;

    this._myTeam = 'auto';
    this._errCount = 0;
    this.lastErr = '';
    // WebRTC: host → peers: Map<clientId, {pc, dc}>; client → pc/dc
    this.peers = new Map();
    this.pc = null;
    this.dc = null;
    this._rtcT = 0;
    this._rtcSeq = 0;
    this.snap = null;
    this.snapAt = 0;
    this._lastQ = 0;
    this._interp = [];
    this._objSeen = new WeakSet();
    this._hudEl = null;
  }

  // ------------------------------------------------------------- lifecycle
  start() {
    if (this._lobbyTimer) return;
    this._lobbyTimer = setInterval(() => this.tick(), 33);
  }

  _ensureMqtt() {
    if (this.mqtt) return this.mqtt;
    const m = new MqttConn();
    m.onMsg = (topic, text) => {
      try { this._onMqtt(topic, text); } catch (e) {
        this._errCount++;
        this.lastErr = String(e && e.stack || e);
      }
    };
    m.onOpen = () => this._onMqttOpen();
    m.onClose = () => { this._onMqttClose(); };
    this.mqtt = m;
    m.start();
    return m;
  }

  /** Открыть экран лобби: подключиться и слушать публичные анонсы. */
  openLobby() {
    const m = this._ensureMqtt();
    m.subscribe(LOBBY_TOPIC);
  }

  _onMqttOpen() {
    if (this.role === 'host' && this.code) {
      // хост закрепляет брокер комнаты, как только подключился
      if (this.mqtt && this.mqtt.pinnedBroker == null) this.mqtt.pinBroker(this.mqtt.brokerIdx);
      this.mqtt.subscribe(roomTopic(this.code, 'c'));
      // после переподключения брокера старые подписки потеряны — вернуть и публичную ленту
      this.mqtt.subscribe(LOBBY_TOPIC);
      this._publishState();
      if (this.room && this.room.public) this._publishAnnounce();
    } else if (this.role === 'client' && this.code) {
      this.mqtt.subscribe(roomTopic(this.code, 'h'));
      this._sendJoin();
    }
  }

  _onMqttClose() {
    if (this.role) this._status('Связь с брокером потеряна — переподключаюсь…', 'warn');
  }

  _status(text, kind = '') {
    const k = kind || '';
    if (this._statusText === text && this._statusKind === k) return;
    this._statusText = text;
    this._statusKind = k;
    if (this.ev.onStatus) this.ev.onStatus(text, kind);
  }

  // ------------------------------------------------------------- host: лобби
  hostCreate({ name, mapId = 'dust2', size = 5, difficulty = 'normal', isPublic = true }) {
    this.leave(true);
    this.id = rndId(8);
    this.name = String(name || 'Хост').slice(0, 14);
    this.code = makeCode(5);
    this.role = 'host';
    this.active = true;
    this.inGame = false;
    this.roomInfo = null;
    // хост закрепляет тот брокер, на котором создана комната: клиенты сядут туда же
    if (this.mqtt) this.mqtt.pinBroker(this.mqtt.brokerIdx);
    this.room = {
      code: this.code, hostId: this.id, hostName: this.name,
      mapId: mapId === 'anubis' ? 'anubis' : 'dust2',
      size: size === 3 ? 3 : 5,
      difficulty,
      public: !!isPublic,
      status: 'lobby',
      players: new Map([[this.id, { id: this.id, name: this.name, team: 't', host: true }]]),
    };
    const m = this._ensureMqtt();
    if (m.connected) m.pinBroker(m.brokerIdx);
    m.subscribe(roomTopic(this.code, 'c'));
    if (m.connected) {
      this._publishState();
      if (this.room.public) this._publishAnnounce();
    }
    return this.code;
  }

  hostSetMap(mapId) {
    if (this.role !== 'host' || !this.room || this.room.status !== 'lobby') return;
    this.room.mapId = mapId === 'anubis' ? 'anubis' : 'dust2';
    this._publishState();
  }

  hostSetSize(size) {
    if (this.role !== 'host' || !this.room || this.room.status !== 'lobby') return;
    const s = size === 3 ? 3 : 5;
    if ([...this.room.players.values()].length > s * 2) {
      this._status('В лобби больше игроков, чем мест в формате ' + s + '×' + s + '.', 'err');
      return;
    }
    this.room.size = s;
    this._publishState();
  }

  _stateMsg() {
    const r = this.room;
    return {
      t: 'state', code: r.code, hostId: r.hostId, hostName: r.hostName,
      map: r.mapId, size: r.size, difficulty: r.difficulty, public: r.public, status: r.status,
      // брокер хоста: клиент закрепляется на нём же (иначе сигналинг теряется)
      br: this.mqtt ? this.mqtt.brokerIdx : 0,
      players: [...r.players.values()].map((p) => ({ id: p.id, name: p.name, team: p.team, host: p.id === r.hostId })),
    };
  }

  _publishState() {
    if (this.role !== 'host' || !this.room || !this.mqtt) return;
    const st = this._stateMsg();
    this.mqtt.publish(roomTopic(this.code, 'h'), st);
    // в игре состояние уходит и напрямую по WebRTC (надёжнее и не ест лимит брокера)
    if (st.status === 'playing') {
      for (const [, peer] of this.peers) if (peer.dc && peer.dc.readyState === 'open') { try { peer.dc.send(JSON.stringify(st)); } catch {} }
    }
    if (this.ev.onLobby) this.ev.onLobby(st);
  }

  _publishAnnounce() {
    if (this.role !== 'host' || !this.room || !this.mqtt) return;
    const r = this.room;
    this.mqtt.publish(LOBBY_TOPIC, {
      t: 'pub', code: r.code, host: r.hostName, map: r.mapId, size: r.size,
      humans: r.players.size, max: r.size * 2, status: r.status,
      br: this.mqtt ? this.mqtt.brokerIdx : 0, ts: Date.now(),
    });
  }

  _onClientMsgToHost(m) {
    if (this.role !== 'host' || !this.room || !this.mqtt) return;
    const r = this.room;
    const code = r.code;
    switch (m.t) {
      case 'join': {
        if (!m.id) return;
        const known = r.players.get(m.id);
        if (r.status !== 'lobby') {
          // матч идёт: пускаем того, кто уже в комнате, или чей паун забрал бот
          // после обрыва канала (вернулся по коду/ссылке) — паун вернётся в _reclaimPawn
          const reclaimed = !known && this._reclaimPawn(m.id, m.name);
          if (known || reclaimed) {
            // повторный join (например, после ротации сокета) — просто синхронизируем
            this._publishState();
            let peer = this.peers.get(m.id);
            if (peer && !peer.opened) {
              // соединение умерло — пересоздаём, иначе оффер уйдёт в мёртвый pc
              const dead = !peer.pc || ['failed', 'closed', 'disconnected'].includes(peer.pc.connectionState) ||
                (peer.dc && (peer.dc.readyState === 'closed' || peer.dc.readyState === 'closing'));
              if (dead) { this._closePeer(m.id); peer = null; }
            }
            if (!peer) peer = this._ensurePeer(m.id);
            if (peer && !peer.opened) this._sendOffer(peer);
            return;
          }
          this.mqtt.publish(roomTopic(code, 'h'), { t: 'deny', to: m.id, why: r.status === 'playing' ? 'started' : 'closed' });
          return;
        }
        const max = r.size * 2;
        if (!known && r.players.size >= max) {
          this.mqtt.publish(roomTopic(code, 'h'), { t: 'deny', to: m.id, why: 'full' });
          return;
        }
        r.players.set(m.id, {
          id: m.id,
          name: String(m.name || 'Боец').slice(0, 14),
          team: known ? known.team : (['t', 'ct', 'auto'].includes(m.team) ? m.team : 'auto'),
          host: false,
        });
        this._ensurePeer(m.id);
        this._publishState();
        break;
      }
      case 'team': {
        const p = r.players.get(m.id);
        if (p) {
          p.team = ['t', 'ct', 'auto'].includes(m.team) ? m.team : 'auto';
          this._publishState();
        }
        break;
      }
      case 'leave': {
        const p = r.players.get(m.id);
        if (p) {
          r.players.delete(m.id);
          this._closePeer(m.id);
          this._publishState();
          if (r.status === 'playing') this._peerLeft(m.id, p.name);
        }
        break;
      }
      case 'i': {
        this._applyRemoteInput(m);
        break;
      }
      case 'buy': {
        const p = this._pawnById(m.id);
        if (p && p !== this.game.player) this.game.buyItem(p, m.key);
        break;
      }
      case 'slot': {
        const p = this._pawnById(m.id);
        if (p && p !== this.game.player && p.alive) p.selectSlot(+m.n);
        break;
      }
      case 'nade': {
        const p = this._pawnById(m.id);
        if (p && p !== this.game.player && p.alive && (p.grenades[m.key] || 0) > 0) {
          p.grenadePending = null;
          this.game.throwGrenade(p, m.key);
        }
        break;
      }
      case 'ping': {
        if (!this._peerSend(m.id, { t: 'pong', ts: m.ts })) {
          this.mqtt.publish(roomTopic(code, 'h'), { t: 'pong', to: m.id, ts: m.ts });
        }
        break;
      }
      case 'want': {
        // клиент только что увидел «матч идёт» — шлём ему состояние и снапшот немедленно
        if (r.status === 'playing') {
          this._publishState();
          this._sendSnapshot();
        }
        break;
      }
      case 'rtc': {
        if (m.k === 'answer' && m.id && m.sdp) this._handleAnswer(m.id, m.sdp, m.seq);
        break;
      }
      case 'rtcWant': {
        if (!m.id) return;
        let peer = this.peers.get(m.id);
        // канал оборвался (dc закрыт, pc в failed/closed/disconnected) — пересоздаём
        // соединение, иначе повторный оффер на мёртвом pc ни к чему не приведёт
        const dead = peer && !peer.opened && (
          !peer.pc || ['failed', 'closed', 'disconnected'].includes(peer.pc.connectionState) ||
          (peer.dc && (peer.dc.readyState === 'closed' || peer.dc.readyState === 'closing'))
        );
        if (dead) { this._closePeer(m.id); peer = null; }
        if (!peer) peer = this._ensurePeer(m.id);
        // если паун уже бот (обрыв > 10 с) — его вернёт _peerOpened, когда dc откроется
        if (peer && !peer.opened) this._sendOffer(peer);
        break;
      }
    }
  }

  _pawnById(id) {
    const g = this.game;
    for (const p of g.pawns) if (p.remote && p.netId === id) return p;
    return null;
  }

  _applyRemoteInput(m) {
    const p = this._pawnById(m.id);
    if (!p) return;
    const inp = p.input;
    inp.yaw = +m.yaw || 0;
    inp.pitch = Math.max(-1.45, Math.min(1.45, +m.pit || 0));
    inp.forward = Math.max(-1, Math.min(1, +m.f || 0));
    inp.right = Math.max(-1, Math.min(1, +m.r || 0));
    inp.jump = !!m.j;
    inp.crouch = !!m.c;
    inp.aimFocus = !!m.af;
    inp.walk = !!m.w;
    const g = this.game;
    inp.fire = !!m.fi && g.match && g.match.phase !== 'buy';
    // короткий клик: пакеты fi=1 и fi=0 могут прийти хосту между его шагами —
    // inp.fire уже снова false к шагу, выстрел теряется. Запоминаем нажатие
    // до следующего шага хоста (потребляется в _updatePawnWeapon).
    if (inp.fire) p._fireLatch = true;
    inp.alt = !!m.al;
    inp.use = !!m.u;
    if (m.rl) inp.reload = true;
    if (m.sc != null) p.scoped = m.sc ? 1 : 0;
    if (m.sl) p.selectSlot(+m.sl);
    if (m.nd) {
      p.grenadePending = null;
      if (p.alive && (p.grenades[m.nd] || 0) > 0) g.throwGrenade(p, m.nd);
    }
  }

  _peerLeft(id, name) {
    const p = this._pawnById(id);
    if (p) {
      this.game.takeoverBot(p);
      this.hostEvent({ type: 'left', name: p.name });
    }
    // в ростере игрок теперь бот (иначе в рематче его паун воскреснет без ввода);
    // запоминаем, кто это был, — если клиент вернётся (канал восстановился или
    // перезашёл по коду), вернём ему тот же паун вместо нового бота
    if (this._roster) {
      for (const r of this._roster) {
        if (r.netId === id) {
          r.bot = true; r.netId = null; r.local = false;
          r._wasId = id; r._wasName = r.name;
        }
      }
    }
  }

  /**
   * Хост: живой клиент снова на связи (dc открылся после обрыва) — вернуть ему
   * пауна, которого за время обрыва забрал бот. Без этого после >10 с обрыва
   * клиент возвращался «в пустоту»: канал есть, а его пауна нет.
   */
  _reclaimPawn(id, name) {
    if (this.role !== 'host' || !this._roster || !this.game || !this.game.match) return false;
    if (this._pawnById(id)) return false;
    // тот же id (канал восстановился) или тот же ник (перезашёл по коду/ссылке с новым id)
    let r = this._roster.find((x) => x._wasId === id);
    if (!r && name) r = this._roster.find((x) => !x.netId && x.bot && x.name === String(name).slice(0, 14));
    if (!r) return false;
    const g = this.game;
    // паун ищем по имени из ростера: у него мог остаться старый netId или его уже
    // пересоздал рематч (тогда паун — просто бот с тем же ником)
    const p = g.pawns.find((x) => x.isBot && x !== g.player && x.name === r.name);
    if (!p) return false;
    if (p.controller) p.controller = null;
    const bi = g.bots.indexOf(p);
    if (bi >= 0) g.bots.splice(bi, 1);
    p.remote = true;
    p.isBot = false;
    p.netId = id;
    p._reclaimedFrom = id;
    r.bot = false; r.netId = id; r.local = false;
    delete r._wasId;
    this.hostEvent({ type: 'join', name: p.name });
    return true;
  }

  // ------------------------------------------------------------- WebRTC (хост)
  _ensurePeer(id) {
    let peer = this.peers.get(id);
    if (peer) return peer;
    let pc;
    try { pc = new RTCPeerConnection(RTC_CFG); } catch { return null; }
    peer = { id, pc, dc: null, opened: false, offerSeq: 0, created: performance.now() };
    this.peers.set(id, peer);
    pc.onicecandidate = (e) => { /* non-trickle: ждём ICE и шлём целиком в SDP */ };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') {
        // ICE восстановился после временного disconnected — канал снова живой
        if (peer.dc && peer.dc.readyState === 'open' && !peer.opened) this._peerOpened(peer);
        return;
      }
      if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected' || pc.connectionState === 'closed') {
        if (peer.opened) {
          peer.opened = false;
          this._peerLost(id);
        }
      }
    };
    try {
      const dc = pc.createDataChannel('game', { ordered: true });
      peer.dc = dc;
      dc.onopen = () => this._peerOpened(peer);
      dc.onmessage = (ev) => this._onPeerInput(id, ev.data);
      dc.onclose = () => {
        if (peer.opened) { peer.opened = false; this._peerLost(id); }
      };
    } catch {}
    this._sendOffer(peer);
    return peer;
  }

  async _sendOffer(peer) {
    const pc = peer.pc;
    if (!pc || peer.opened || peer.offering) return;
    peer.offering = true;
    try {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await waitIce(pc, 4000);
      if (!pc.localDescription) return;
      peer.offerSeq++;
      this.mqtt && this.mqtt.publish(roomTopic(this.code, 'h'), {
        t: 'rtc', k: 'offer', to: peer.id, seq: peer.offerSeq, sdp: pc.localDescription.sdp,
      });
      peer.offerAt = performance.now();
    } catch (e) {
      this._errCount++; this.lastErr = String(e && e.stack || e);
    } finally {
      peer.offering = false;
    }
  }

  async _handleAnswer(id, sdp, seq) {
    const peer = this.peers.get(id);
    if (!peer || !peer.pc) return;
    // повторный/устаревший answer (клиент ответил на тот же оффер дважды) — не трогаем
    if (seq && peer.answerSeq === seq) return;
    if (peer.pc.signalingState !== 'have-local-offer' || peer.answering) return;
    peer.answering = true;
    try {
      await peer.pc.setRemoteDescription({ type: 'answer', sdp });
      if (seq) peer.answerSeq = seq;
    } catch (e) {
      this._errCount++; this.lastErr = String(e && e.stack || e);
    } finally {
      peer.answering = false;
    }
  }

  _peerOpened(peer) {
    if (peer.opened) return;
    peer.opened = true;
    peer.everOpened = true;
    this._rtcT = performance.now();
    // после обрыва канала пауна мог забрать бот — возвращаем его вернувшемуся клиенту
    this._reclaimPawn(peer.id);
    // после установки канала сразу шлём снапшот (если матч идёт)
    if (this.room && this.room.status === 'playing' && this.inGame) this._sendSnapshotNow(peer.id);
  }

  _peerSend(id, m) {
    const peer = this.peers.get(id);
    if (!peer || !peer.dc || peer.dc.readyState !== 'open') return false;
    try { peer.dc.send(JSON.stringify(m)); return true; } catch { return false; }
  }

  _peerLost(id) {
    const r = this.room;
    if (this.role !== 'host' || !r || r.status !== 'playing') return;
    // канал игры пропал: если клиент не переподключится за 10 с — его пауна заберёт бот
    // (клиент просит новый оффер раз в 2.5 с; рукопожатие занимает ~1-3 с)
    clearTimeout(this._peerLostT && this._peerLostT.get && this._peerLostT.get(id));
    if (!this._peerLostT) this._peerLostT = new Map();
    const t = setTimeout(() => {
      const peer = this.peers.get(id);
      if (peer && peer.opened) return;
      // transient disconnected: канал на самом деле жив — не забираем пауна
      if (peer && peer.dc && peer.dc.readyState === 'open') { this._peerOpened(peer); return; }
      const p = this._pawnById(id);
      if (!p) return;
      // паун переходит боту, но игрока из комнаты не выкидываем: вернётся по
      // каналу или перезайдёт по коду — _reclaimPawn отдаст пауна обратно
      this._peerLeft(id, p.name);
      // при этом продолжаем присылать ему снапшоты (dc может открыться позже)
      peer.opened = false;
    }, 10000);
    this._peerLostT.set(id, t);
  }

  _closePeer(id) {
    const peer = this.peers.get(id);
    if (!peer) return;
    this.peers.delete(id);
    try { peer.dc && peer.dc.close(); } catch {}
    try { peer.pc && peer.pc.close(); } catch {}
  }

  _onPeerInput(id, data) {
    let m;
    try { m = typeof data === 'string' ? JSON.parse(data) : JSON.parse(new TextDecoder().decode(data)); } catch { return; }
    if (!m || !m.t) return;
    if (m.t === 'i') { this._applyRemoteInput({ ...m, id }); return; }
    if (m.t === 'want') {
      // клиент только что подключил канал: сразу шлём состояние и снапшот
      if (this.room) {
        if (this.room.status === 'playing' && this.inGame) this._sendSnapshotNow(id);
        const peer = this.peers.get(id);
        if (peer && peer.dc && peer.dc.readyState === 'open') { try { peer.dc.send(JSON.stringify(this._stateMsg())); } catch {} }
      }
      return;
    }
    if (m.t === 'buy') {
      const p = this._pawnById(id);
      if (p && p !== this.game.player) this.game.buyItem(p, m.key);
      return;
    }
    if (m.t === 'slot') {
      const p = this._pawnById(id);
      if (p && p !== this.game.player && p.alive) p.selectSlot(+m.n);
      return;
    }
    if (m.t === 'ping') { this._peerSend(id, { t: 'pong', ts: m.ts }); return; }
    if (m.t === 'leave') { this._onClientMsgToHost({ t: 'leave', id }); return; }
  }

  // ------------------------------------------------------------- WebRTC (клиент)
  _clientSetupRtc(silent = false) {
    if (this.role !== 'client' || this._rtcBusy) return;
    this._rtcBusy = true;
    try {
      // мёртвое соединение (failed/closed) не переиспользуем — поднимаем новое
      if (this.pc && ['failed', 'closed'].includes(this.pc.connectionState)) {
        try { this.pc.close(); } catch {}
        this.pc = null; this.dc = null; this._rtcOpen = false;
      }
      if (!this.pc) {
        const pc = new RTCPeerConnection(RTC_CFG);
        this.pc = pc;
        pc.onicecandidate = () => {};
        pc.onconnectionstatechange = () => {
          if (this.pc !== pc) return;
          if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
            this._rtcOpen = false;
            this.dc = null;
            // соединение умерло — к следующему rtcWant хост даст свежий оффер
            try { pc.close(); } catch {}
            if (this.pc === pc) this.pc = null;
          } else if (pc.connectionState === 'disconnected') {
            if (this.dc && this.dc.readyState !== 'open') this.dc = null;
          }
        };
        pc.ondatachannel = (e) => {
          const dc = e.channel || e.dc;
          this.dc = dc;
          dc.onopen = () => {
            this._rtcOpen = true;
            try { dc.send(JSON.stringify({ t: 'want' })); } catch {}
          };
          dc.onmessage = (ev) => {
            let m;
            try { m = typeof ev.data === 'string' ? JSON.parse(ev.data) : JSON.parse(new TextDecoder().decode(ev.data)); } catch { return; }
            if (m && m.t === 's') this._onSnapshot(m);
            else if (m && m.t === 'e' && m.e) this._dispatchEvent(m.e);
            else if (m && m.t === 'state') this._onHostMsg(m);
            else if (m && m.t === 'pong') {
              // ts — наш же локальный штамп из ping; считаем по нему, а не по часам хоста
              const r = this._pingSentAt ? performance.now() - this._pingSentAt : -1;
              if (r >= 0 && r < 3000) this.rtt = Math.round(r);
            }
            else this._onHostMsg(m);
          };
          dc.onclose = () => {
            if (this.dc !== dc) return;
            this.dc = null;
            this._rtcOpen = false;
            // канал игры умер — pc для него больше не годится; следующий оффер
            // хоста создаст соединение заново (см. _clientSetupRtc)
            if (this.pc) { try { this.pc.close(); } catch {} this.pc = null; }
          };
        };
      }
      // молча создаём pc под входящий оффер; rtcWant шлёт tick, пока канал не открыт
      if (!silent) this.mqtt && this.mqtt.publish(roomTopic(this.code, 'c'), { t: 'rtcWant', id: this.id });
    } finally {
      this._rtcBusy = false;
    }
  }

  async _clientHandleOffer(sdp, seq) {
    if (this.role !== 'client') return;
    if (this._rtcOpen) return;
    if (this._rtcAnswering) { this._pendingOffer = [sdp, seq]; return; }
    this._rtcSeq = seq || 0;
    if (!this.pc) this._clientSetupRtc(true);
    const pc = this.pc;
    if (!pc) return;
    this._rtcAnswering = true;
    try {
      // если уже в состоянии have-remote-offer — нужен reset (rollback) или новый pc
      if (pc.signalingState !== 'stable' && pc.signalingState !== 'have-local-offer') {
        try { pc.close(); } catch {}
        this.pc = null; this.dc = null;
        this._clientSetupRtc(true);
        this._pendingOffer = [sdp, seq];
        return;
      }
      await pc.setRemoteDescription({ type: 'offer', sdp });
      const ans = await pc.createAnswer();
      await pc.setLocalDescription(ans);
      await waitIce(pc, 4000);
      const ld = pc.localDescription;
      if (!ld) return;
      this._rtcAnswerAt = performance.now();
      this.mqtt && this.mqtt.publish(roomTopic(this.code, 'c'), {
        t: 'rtc', k: 'answer', id: this.id, seq: this._rtcSeq, sdp: ld.sdp,
      });
    } catch (e) {
      this._errCount++; this.lastErr = String(e && e.stack || e);
      // битый оффер/состояние — пересоздадим соединение и попросим новый оффер
      try { pc.close(); } catch {}
      this.pc = null; this.dc = null;
    } finally {
      this._rtcAnswering = false;
      const po = this._pendingOffer; this._pendingOffer = null;
      if (po && !this._rtcOpen) setTimeout(() => this._clientHandleOffer(po[0], po[1]), 150);
    }
  }

  // ------------------------------------------------------------- host: игра
  _installHostEvents() {
    if (this._origOnEvent) return;
    const game = this.game;
    this._origOnEvent = game.onEvent;
    game.onEvent = (e) => {
      if (this.role === 'host' && e && BCAST.has(e.type) && !e.to) this._buf.push(e);
      this._origOnEvent(e);
    };
  }

  _uninstallHostEvents() {
    if (!this._origOnEvent) return;
    this.game.onEvent = this._origOnEvent;
    this._origOnEvent = null;
  }

  /** Broadcast-событие: уйдёт клиентам в ближайшем снапшоте. */
  hostEvent(e) {
    if (this.role !== 'host') return;
    if (!e || e.to) return;
    this._buf.push(e);
  }

  /** Персональное событие конкретному клиенту. */
  sendTo(id, e) {
    if (!this.code || !id) return;
    if (this._peerSend(id, { t: 'e', e })) return;
    if (!this.mqtt) return;
    this.mqtt.publish(roomTopic(this.code, 'h'), { t: 'e', to: id, e });
  }

  hostStartMatch() {
    const r = this.room;
    if (!r || r.status !== 'lobby') return false;
    const game = this.game;
    const size = r.size;
    const humans = [...r.players.values()].sort((a, b) => (b.id === r.hostId ? 1 : 0) - (a.id === r.hostId ? 1 : 0));
    const teams = { t: [], ct: [] };
    const roster = [];
    for (const h of humans) {
      let tm = h.team === 'ct' || h.team === 't' ? h.team : (teams.t.length <= teams.ct.length ? 't' : 'ct');
      if (teams[tm].length >= size) tm = tm === 't' ? 'ct' : 't';
      if (teams[tm].length >= size) continue;
      teams[tm].push(h);
      roster.push({ team: tm, name: h.name, netId: h.id, local: h.id === this.id, bot: false });
    }
    const names = BOT_NAMES.slice().sort(() => Math.random() - 0.5);
    let ni = 0;
    for (const tm of ['t', 'ct']) {
      while (teams[tm].length < size) {
        teams[tm].push(null);
        roster.push({ team: tm, name: names[ni++ % names.length], netId: null, local: false, bot: true });
      }
    }
    r.status = 'playing';
    this._roster = roster;
    this.inGame = true;
    this._lastQ = 0;
    this._buf = [];
    // у каждого удалённого игрока должен быть живой WebRTC-канал; если ещё не открыт — дожмём оффером
    for (const h of humans) {
      if (h.id === this.id) continue;
      const peer = this.peers.get(h.id) || this._ensurePeer(h.id);
      if (peer && !peer.opened) this._sendOffer(peer);
    }
    this._installHostEvents();
    const me = roster.find((x) => x.local);
    // у хоста game.net уже должен быть выставлен до startMatch (нужен startRound → onEvent)
    game.net = this;
    game.startMatch({ team: me ? me.team : 't', roster, mapId: r.mapId, difficulty: r.difficulty, size, mode: 'defusal' });
    if (this.ev.onStart) this.ev.onStart();
    this._publishState();
    this._sendSnapshot();
    return true;
  }

  hostRematch() {
    const r = this.room;
    if (this.role !== 'host' || !r || !this._roster) return;
    const game = this.game;
    r.status = 'playing';
    this.inGame = true;
    this._buf = [];
    this._lastQ = 0;
    this._endSent = false;
    this.snapAt = performance.now();
    const me = this._roster.find((x) => x.local);
    game.net = this;
    game.startMatch({ team: me ? me.team : 't', roster: this._roster, mapId: r.mapId, difficulty: r.difficulty, size: r.size, mode: 'defusal' });
    this._sendSnapshot();
  }

  _sendSnapshot() {
    if (this.role !== 'host' || !this.inGame || !this.mqtt || !this.game.match) return;
    const s = this.game.makeSnapshot();
    if (!s) return;
    s.mp = this.room.mapId;
    s.diff = this.room.difficulty;
    s.r = this._roster.map((x) => [x.team, x.name, x.bot ? 1 : 0, x.netId || '']);
    const ev = this._buf;
    this._buf = [];
    // 1) напрямую каждому клиенту по WebRTC (если канал открыт)
    let anyoneRtc = false;
    s.ev = ev;
    const body = JSON.stringify(s);
    for (const [, peer] of this.peers) {
      if (!peer.dc || peer.dc.readyState !== 'open') continue;
      anyoneRtc = true;
      try { peer.dc.send(body); } catch {}
    }
    // 2) MQTT-дубль — только если WebRTC-канал не открыт ни у одного клиента
    // и это первичный подъём канала (никто из пиров его ещё не открывал).
    // Оборванный канал восстанавливается через rtcWant/offer, без MQTT-спама
    // 20 раз в секунду (он сжигает лимит брокера и глушит сам сигналинг).
    if (!anyoneRtc) {
      let allHadRtc = this.peers.size > 0;
      for (const [, peer] of this.peers) if (!peer.everOpened) allHadRtc = false;
      const now = performance.now();
      if (allHadRtc || now - (this._mqttSnapT || 0) < 600) {
        // никому не отправили — не теряем накопленные события до следующего шанса
        if (ev.length) this._buf = ev.concat(this._buf).slice(-80);
        return;
      }
      this._mqttSnapT = now;
      this.mqtt.publish(roomTopic(this.code, 'h'), s);
    }
  }

  /** Хост: снапшот конкретному клиенту (при открытии канала). */
  _sendSnapshotNow(id) {
    if (this.role !== 'host' || !this.inGame || !this.game.match) return;
    const s = this.game.makeSnapshot();
    if (!s) return;
    s.mp = this.room.mapId;
    s.diff = this.room.difficulty;
    s.r = this._roster.map((x) => [x.team, x.name, x.bot ? 1 : 0, x.netId || '']);
    s.ev = [];
    this._peerSend(id, s);
  }

  // ------------------------------------------------------------- client
  join(code, name, team = 'auto') {
    this.leave(true);
    this.id = rndId(8);
    this.name = String(name || 'Боец').slice(0, 14);
    this.code = String(code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    this._myTeam = ['t', 'ct', 'auto'].includes(team) ? team : 'auto';
    this.role = 'client';
    this.active = true;
    this.inGame = false;
    this.roomInfo = null;
    this.room = null;
    this._lastQ = 0;
    this.snap = null;
    this.snapAt = 0;
    this._joinT = performance.now();
    this._joinTries = 0;
    // отсчёт «лобби не отвечает» ведём от момента входа, а не от 0:
    // иначе performance.now() - 0 > 9000 сразу и статус ошибки мигает мгновенно
    this._stateAt = performance.now();
    this._lostReported = false;
    const m = this._ensureMqtt();
    // комнату видим в публичном списке — знаем её брокер, садимся туда же
    const pub = this.publicRooms.get(this.code);
    if (pub && pub.br != null) m.pinBroker(pub.br);
    m.subscribe(roomTopic(this.code, 'h'));
    this._sendJoin();
    // поднимаем WebRTC-канал заранее, ещё в лобби
    this._clientSetupRtc();
  }

  _sendJoin() {
    if (this.role !== 'client' || !this.code || !this.mqtt) return;
    this.mqtt.publish(roomTopic(this.code, 'c'), { t: 'join', id: this.id, name: this.name, team: this._myTeam });
  }

  setTeam(team) {
    if (this.role !== 'client') return;
    this._myTeam = ['t', 'ct', 'auto'].includes(team) ? team : 'auto';
    this.mqtt && this.mqtt.publish(roomTopic(this.code, 'c'), { t: 'team', id: this.id, team: this._myTeam });
  }

  sendBuy(key) {
    if (this.role !== 'client') return;
    if (this.dc && this.dc.readyState === 'open') { this.dc.send(JSON.stringify({ t: 'buy', key })); return; }
    if (!this.mqtt) return;
    this.mqtt.publish(roomTopic(this.code, 'c'), { t: 'buy', id: this.id, key });
  }

  sendSlot(n) {
    if (this.role !== 'client') return;
    if (this.dc && this.dc.readyState === 'open') { this.dc.send(JSON.stringify({ t: 'slot', n })); return; }
    if (!this.mqtt) return;
    this.mqtt.publish(roomTopic(this.code, 'c'), { t: 'slot', id: this.id, n });
  }

  _sendInput() {
    const g = this.game;
    const p = g.player;
    if (!p || !this.inGame) return;
    if (!this.dc || this.dc.readyState !== 'open') return;
    const inp = p.input;
    const m = {
      t: 'i',
      yaw: +(+inp.yaw).toFixed(3), pit: +(+inp.pitch).toFixed(3),
      f: Math.round(inp.forward * 100) / 100, r: Math.round(inp.right * 100) / 100,
    };
    if (inp.jump) m.j = 1;
    if (inp.crouch) m.c = 1;
    if (inp.aimFocus) m.af = 1;
    if (inp.walk) m.w = 1;
    if (inp.fire) m.fi = 1;
    if (inp.alt) m.al = 1;
    if (inp.use) m.u = 1;
    if (p.scoped) m.sc = 1;
    if (g._netReload) { m.rl = 1; g._netReload = false; inp.reload = false; }
    if (g._netSlot) { m.sl = g._netSlot; g._netSlot = 0; }
    if (g._netNade) { m.nd = g._netNade; g._netNade = null; p.grenadePending = null; }
    try { this.dc.send(JSON.stringify(m)); } catch {}
  }

  _onHostMsg(m) {
    if (this.role !== 'client' || !m) return;
    if (m.to && m.to !== this.id) return;
    if (m.t === 'state') {
      this.roomInfo = m;
      this._stateAt = performance.now();
      // хост ответил и мы в комнате — снимаем любой статус ожидания
      // («Подключение к …», «Лобби не отвечает…» — main.js ставит их сам, мимо _status)
      if (m.players && m.players.some((p) => p.id === this.id)) this._status('', '');
      // закрепляемся на брокере хоста (если уже на нём — no-op)
      if (m.br != null && this.mqtt) this.mqtt.pinBroker(m.br);
      if (m.status === 'playing' && !this.inGame) {
        // матч начался: просим у хоста снапшот вне очереди, чтобы не ждать 50 мс
        this.mqtt && this.mqtt.publish(roomTopic(this.code, 'c'), { t: 'want', id: this.id });
      }
      if (this.ev.onLobby) this.ev.onLobby(m);
    } else if (m.t === 'deny') {
      const why = m.why;
      this.leave(true);
      if (this.ev.onDeny) this.ev.onDeny(why);
    } else if (m.t === 'pong') {
      // по MQTT pong может прийти с опозданием на секунды (очередь брокера) — не врём в HUD
      const r = this._pingSentAt ? performance.now() - this._pingSentAt : -1;
      if (r >= 0 && r < 3000) this.rtt = Math.round(r);
    } else if (m.t === 'e') {
      if (m.to === this.id && m.e) this._dispatchEvent(m.e);
    } else if (m.t === 's') {
      this._onSnapshot(m);
    } else if (m.t === 'closed') {
      this.leave(true);
      if (this.ev.onClosed) this.ev.onClosed();
    } else if (m.t === 'rtc') {
      if (m.k === 'offer' && m.to === this.id && m.sdp) this._clientHandleOffer(m.sdp, m.seq);
    }
  }

  _onSnapshot(s) {
    if (this.role !== 'client' || !s || !s.r) return;
    const now = performance.now();
    // дубль по MQTT после DataChannel (или наоборот) отбрасываем по номеру q
    if (this.snap && s.q <= this._lastQ && now - this.snapAt < 2500) return;
    this._lastQ = s.q;
    this.snap = s;
    this.snapAt = now;
    this._lostReported = false;
    const game = this.game;
    const m = game.match;
    const needNew = !m || (game.mode !== 'playing' && !(game.mode === 'matchEnd' && s.ov)) || m.mapId !== s.mp
      || (m.over && !s.ov)
      || (s.rd === 1 && s.st === 0 && s.sc === 0 && !s.ov && m.round > 1);
    if (needNew) {
      game.net = this;
      game.startClientMatch(s, this.id);
      this.inGame = true;
      this._interp = [];
      if (this.ev.onStart) this.ev.onStart();
    }
    game.applyClientSnapshot(s);
    if (s.ev && s.ev.length) {
      for (const e of s.ev) {
        // matchEnd клиент выводит сам по флагам оверлея снапшота — не дублируем
        if (e.type === 'matchEnd') continue;
        this._dispatchEvent(e);
      }
    }
    // конец матча: показываем экран результатов у клиента один раз
    if (s.ov && !this._endSent) {
      this._endSent = true;
      game.mode = 'matchEnd';
      game.releaseLock && game.releaseLock();
      this._dispatchEvent({
        type: 'matchEnd',
        winner: s.wi || (s.st > s.sc ? 't' : 'ct'),
        reason: s.rs || '',
        scoreT: s.st, scoreCT: s.sc,
      });
    } else if (!s.ov && this._endSent && needNew) {
      this._endSent = false;
    }
  }

  _dispatchEvent(e) {
    if (!e) return;
    if (e.to && e.to !== this.id) return;
    if (e.type === 'killAny' && (e.killerId || e.victimId)) {
      // киллфид: «ТЫ» — только тот, чей это клиент; локальный паун хоста в
      // ростере тоже назван «ТЫ», поэтому для не-себя подставляем ник хоста
      const meId = this.id;
      const hostName = (this.roomInfo && this.roomInfo.hostName) || (this.room && this.room.hostName) || 'ХОСТ';
      const nm = (id, name) => {
        if (id && id === meId) return 'ТЫ';
        if (name === 'ТЫ') return hostName;
        return name;
      };
      e.killer = nm(e.killerId, e.killer);
      e.victim = nm(e.victimId, e.victim);
      e.killerIsPlayer = !!e.killerId && e.killerId === meId;
      e.victimIsPlayer = !!e.victimId && e.victimId === meId;
    }
    if (e.type === 'fxShot') { this._fxShot(e); return; }
    if (e.type === 'fxNade') { this._fxNade(e); return; }
    if (e.type === 'fxGlass') {
      // стекло разбито хостом: осколки/звук у всех (само стекло клиент берёт из снапшота)
      this.game.onRemoteGlass(e);
      return;
    }
    if (e.type === 'fxDoor') {
      // дверь открылась/закрылась на хосте: звук у всех (состояние клиент берёт из снапшота)
      this.game.onRemoteDoor(e);
      return;
    }
    if (e.type === 'fxBoom') {
      const g = this.game;
      g.effects.explosion(new THREE.Vector3(e.x, 0, e.z), 18);
      g.audio.boom();
      return;
    }
    this.game.onEvent(e);
  }

  _fxShot(e) {
    const g = this.game;
    const p = e.p >= 0 ? g.pawns[e.p] : null;
    if (e.p >= 0 && !p) return;
    const muzzle = new THREE.Vector3(e.mx, e.my, e.mz);
    const dir = new THREE.Vector3(e.dx, e.dy, e.dz);
    g.effects.muzzleFlash(muzzle, dir, e.sl === 'primary' ? 1.2 : 0.8);
    g.effects.tracer(muzzle, new THREE.Vector3(e.hx, e.hy, e.hz), 0.055, 0.9);
    const me = g.player;
    if (!p) {
      // дека: фейковый выстрел без стрелка — вспышка, трассер и звук для всех
      if (me && g.map) {
        const d = muzzle.distanceTo(me.eye);
        if (d < 40) {
          let vol = Math.max(0.12, 1 - d / 40);
          if (!g.map.grid.lineOfSight(muzzle.x, muzzle.z, me.pos.x, me.pos.z)) vol *= 0.45;
          const pyaw = me.input.yaw;
          const rx = Math.cos(pyaw), rz = -Math.sin(pyaw);
          const dx = muzzle.x - me.pos.x, dz = muzzle.z - me.pos.z;
          const pan = Math.max(-0.8, Math.min(0.8, (dx * rx + dz * rz) / (Math.hypot(dx, dz) + 0.001)));
          g.audio.seed(vol * 0.85, WEAPONS[e.w] || WEAPONS.ak47, pan);
        }
      }
      return;
    }
    if (p === me) {
      // Свой выстрел, посчитанный хостом: у клиента сам он не стреляет, поэтому
      // звук, вспышку на экране, отдачу и разброс предсказываем здесь — иначе
      // клиент стреляет «немо», а прицел/пули не поднимаются (хост-то отдачу считает).
      const w = WEAPONS[e.w] || WEAPONS.knife;
      const k = w.kick || 1;
      g.audio.seed(1, w);
      g.cameraShake = Math.min(0.8, (g.cameraShake || 0) + k * 0.06);
      g._fovKick = Math.min(5, (g._fovKick || 0) + k * 0.9);
      p._burst = (p._burst || 0) + 1;
      const b = p._burst;
      p.recoil.y += k * (0.0075 + Math.min(0.0065, b * 0.0009));
      p.recoil.x += k * (Math.sin(b * 0.7 + 0.4) * 0.0042 + (Math.random() * 2 - 1) * 0.0024);
      p.spreadHeat = Math.min(3, p.spreadHeat + k * 0.55);
      p.f.recoilT = 0.16;
      if (g._recoilViewModel) g._recoilViewModel(p);
      g.onEvent({ type: 'shot', kick: k, slot: w.slot });
      return;
    }
    if (me && g.map) {
      const d = muzzle.distanceTo(me.eye);
      if (d < 40) {
        let vol = Math.max(0.12, 1 - d / 40);
        if (!g.map.grid.lineOfSight(muzzle.x, muzzle.z, me.pos.x, me.pos.z)) vol *= 0.45;
        const pyaw = me.input.yaw;
        const rx = Math.cos(pyaw), rz = -Math.sin(pyaw);
        const dx = muzzle.x - me.pos.x, dz = muzzle.z - me.pos.z;
        const pan = Math.max(-0.8, Math.min(0.8, (dx * rx + dz * rz) / (Math.hypot(dx, dz) + 0.001)));
        g.audio.seed(vol, WEAPONS[e.w] || WEAPONS.knife, pan);
      }
    }
  }

  _fxNade(e) {
    const g = this.game;
    const pos = new THREE.Vector3(e.x, e.y, e.z);
    if (e.k === 'he') { g.effects.explosion(pos, e.r || 6); g.audio.boom(); }
    else if (e.k === 'flash') { g.effects.flash(pos); g.audio.boom(); }
    else if (e.k === 'smoke') { g.effects.smokeBlob(pos, e.r || 4, e.dur || 18); g.audio.goo(); }
    else if (e.k === 'molotov') { g.effects.fireBlob(pos, e.r || 3.8, e.dur || 7); g.audio.boom(); }
    else if (e.k === 'decoy') { g.effects.dust(pos, 3, 1); g.audio.launch(); }
  }

  // ------------------------------------------------------------- tick
  tick() {
    const now = performance.now();
    // чистка старых публичных лобби
    if (this.publicRooms.size) {
      let changed = false;
      for (const [code, r] of this.publicRooms) {
        if (now - r.seen > 9000) { this.publicRooms.delete(code); changed = true; }
      }
      if (changed && this.ev.onRooms) this.ev.onRooms([...this.publicRooms.values()]);
    }
    if (!this.role || !this.mqtt) return;

    if (this.role === 'host' && this.room) {
      if (this.room.status === 'lobby') {
        if (now - this._stateT > 1200) { this._stateT = now; this._publishState(); }
        if (this.room.public && now - this._annT > 2000) { this._annT = now; this._publishAnnounce(); }
      } else if (this.room.status === 'playing') {
        if (now - this._snapT >= 50) { this._snapT = now; this._sendSnapshot(); }
        // в игре публичный анонс не нужен: он лишь жёг лимит брокера (и ронял
        // сигналинг восстановления канала). Лобби-список и так чистится по TTL.
      }
      return;
    }

    if (this.role === 'client') {
      // WebRTC-канал: если ещё не открыт — напоминаем хосту «дай оффер» не чаще раза в 2.5 с
      if (!this._rtcOpen && now - (this._rtcWantT || 0) > 2500 && this.mqtt) {
        this._rtcWantT = now;
        this.mqtt.publish(roomTopic(this.code, 'c'), { t: 'rtcWant', id: this.id });
      }
      if (!this.inGame) {
        // ждём ответ хоста; если тишина — повторяем join
        const hasMe = this.roomInfo && this.roomInfo.players && this.roomInfo.players.some((p) => p.id === this.id);
        if (!hasMe) {
          if (now - this._joinT > 1500) {
            this._joinT = now;
            this._joinTries = (this._joinTries || 0) + 1;
            // если хост не отвечает — возможно, он на другом брокере: пробуем пересесть
            if (this._joinTries % 3 === 0 && this.mqtt && this.mqtt.pinnedBroker == null) {
              this.mqtt.useBroker((this.mqtt.brokerIdx + 1) % BROKERS.length);
            }
            this._sendJoin();
          }
          if (now - this._stateAt > 9000) {
            this._status('Лобби не отвечает. Проверь код — или хост закрыл комнату.', 'err');
          }
        } else if (now - this._stateAt > 8000 && !this._rtcOpen) {
          this._status('Хост не отвечает…', 'warn');
        }
      }
      // в игре: если dc закрыт или pc нет — восстанавливаем канал (rtcWant раз в 2.5 с)
      if (this.inGame && !this._rtcOpen && (!this.pc || !this.dc)) this._clientSetupRtc(true);
      {
        // Ввод — ТОЛЬКО по DataChannel. По MQTT 30 пакетов/с мгновенно сжигали
        // лимит брокера (ротация каждые ~0.3 с), и rtcWant/offer терялись —
        // оборванный канал не мог восстановиться. Пока dc закрыт, клиент
        // предсказывает движение локально и ждёт новый оффер.
        if (this.dc && this.dc.readyState === 'open') {
          if (now - this._inT >= 33) { this._inT = now; this._sendInput(); }
          if (now - this._pingT > 1000) {
            this._pingT = now;
            this._pingSentAt = now;
            try { this.dc.send(JSON.stringify({ t: 'ping', ts: now })); } catch {}
          }
        }
        if (this.snapAt && now - this.snapAt > 5000 && !this._lostReported) {
          this._lostReported = true;
          if (this.ev.onLost) this.ev.onLost();
        }
      }
    }
  }

  /** Периодически зовётся из main.js для индикатора в HUD. */
  hudText() {
    if (!this.active || !this.role) return '';
    if (!this.inGame) return 'ЛОББИ ' + this.code;
    const ping = this.role === 'client' ? ' · ' + this.rtt + 'мс' : ' · ХОСТ';
    const lost = this.role === 'client' && this.snapAt && performance.now() - this.snapAt > 4000 ? ' · СВЯЗЬ…' : '';
    return 'ОНЛАЙН ' + this.code + ping + lost;
  }

  // ------------------------------------------------------------- leave
  leave(silent = false) {
    const wasRole = this.role;
    const wasCode = this.code;
    if (this.role === 'host' && this.room && this.mqtt) {
      // сначала закрываем WebRTC-каналы, потом говорим MQTT-закрытие
      for (const id of [...this.peers.keys()]) this._closePeer(id);
      if (this._peerLostT) {
        for (const t of this._peerLostT.values()) clearTimeout(t);
        this._peerLostT.clear();
      }
      if (this.room.status === 'playing') {
        this.mqtt.publish(roomTopic(this.code, 'h'), { t: 'closed', to: null, why: 'host' });
      }
      try { this.mqtt.unsubscribe(roomTopic(this.code, 'c')); } catch {}
      this._uninstallHostEvents();
    } else if (this.role === 'client' && this.mqtt && this.code) {
      if (this.dc && this.dc.readyState === 'open') { try { this.dc.send(JSON.stringify({ t: 'leave' })); } catch {} }
      this.mqtt.publish(roomTopic(this.code, 'c'), { t: 'leave', id: this.id });
      try { this.mqtt.unsubscribe(roomTopic(this.code, 'h')); } catch {}
    }
    // клиент: закрыть своё WebRTC-соединение
    if (this.pc) { try { this.pc.close(); } catch {} }
    if (this.dc) { try { this.dc.close(); } catch {} }
    this.pc = null; this.dc = null;
    this._rtcOpen = false; this._rtcAnswering = false; this._pendingOffer = null;
    this._rtcSeq = 0; this._rtcWantT = 0; this._rtcBusy = false;
    // закрепление брокера снимаем при выходе из комнаты: в лобби снова можно менять брокер
    if (this.mqtt) this.mqtt.pinnedBroker = null;
    this.role = null;
    this.code = null;
    this.room = null;
    this.roomInfo = null;
    this.active = false;
    this.inGame = false;
    this.snap = null;
    this.snapAt = 0;
    this._endSent = false;
    this._buf = [];
    this._roster = null;
    this._interp = [];
    this._myTeam = 'auto';
    if (!silent && wasRole) this._status(wasRole === 'host' ? 'Лобби закрыто.' : '', '');
    return wasCode;
  }

  // ------------------------------------------------------------- mqtt routing
  _onMqtt(topic, text) {
    let m;
    try { m = JSON.parse(text); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (topic === LOBBY_TOPIC) {
      if (m.t !== 'pub' || !m.code) return;
      if (m.code === this.code) {
        // анонс нашей же комнаты: если мы клиент и ещё не закрепились — сесть на брокер хоста
        if (this.role === 'client' && m.br != null && this.mqtt && this.mqtt.pinnedBroker == null) this.mqtt.pinBroker(m.br);
        return;
      }
      const prev = this.publicRooms.get(m.code);
      const rec = { code: m.code, host: m.host || '', map: m.map || 'dust2', size: m.size || 5, humans: m.humans || 1, max: m.max || 10, status: m.status || 'lobby', br: m.br || 0, seen: performance.now() };
      const changed = !prev || prev.humans !== rec.humans || prev.status !== rec.status || prev.host !== rec.host || prev.map !== rec.map || prev.size !== rec.size;
      this.publicRooms.set(m.code, rec);
      if (changed && this.ev.onRooms) this.ev.onRooms([...this.publicRooms.values()]);
      return;
    }
    if (!this.code || topic !== roomTopic(this.code, 'h') && topic !== roomTopic(this.code, 'c')) return;
    if (topic === roomTopic(this.code, 'h')) {
      if (this.role === 'client') this._onHostMsg(m);
    } else if (this.role === 'host') {
      this._onClientMsgToHost(m);
    }
  }
}
