'use strict';
/* FRONT ZÉRO — public rooms, quick play, joining a match in progress, and the hook point of the online bots (net-bots.js).
   Required by server/server.js as ../room-list.js (a deploy copies only server.js from server/, the game root goes with the page).
   Without this file the server keeps private rooms only, exactly as before.
   - Private room (default): code only, never listed. Public room: listed by GET /api/rooms (CORS, cached 1 s, capped, rate-limited per address).
   - GET /api/ping: the page wakes the free host with it when the menu opens.
   - {t:'quick', mode, map, name}: [en-ligne] one click, straight into a match: the best public room of that mode with a match running that takes
     late joiners, else a new public room with bots whose match starts at once (never a lobby waiting for a host; Zone: always a new room).
     [play-picker] optional mp: [map ids]: only rooms on those maps are joined, a new room takes one of them (older pages send none: any map).
   - {t:'ro', pub, bots, bz}: the host's room options (lobby only). {t:'bp'} / {t:'bt'}: see net-bots.js.
   - Join in progress: FFA, TDM, Domination and Zombies at once (spawn protection on the first appearance), Bomb at the next round, Zone never from the list. */

const LIST = { cap: 40, cacheMs: 1000, rate: 2, burst: 10 };
const CREATE = { rate: 0.1, burst: 6, publicPerIp: Math.max(1, Number(process.env.FZ_PUBLIC_PER_IP) || 3) };       // the variable is for tests from one address
const LATE = { ffa: true, tdm: true, dom: true, bomb: true, sabotage: true, zombie: true, zone: false };       // [sabotage] like Bombe: plays from the next round
const LATE_GUARD = new Set(['ffa', 'tdm', 'dom']);       // their first appearance in a running match is protected like a respawn (Bomb waits for the round, Zone has none)
const QUICK_START_MS = 3000;

module.exports = function createRoomList(api) {
  const { rooms, MODES, MAX_PLAYERS, LIMITS, ORIGINS, TRUST_PROXY, reject, strike, sendRoom, onCreate, onJoin, startMatch, guardStart, validMap } = api;
  // [cinquante] Zone up to 50 soldiers (server.js): seats per room, rooms only pages with z50 may enter; an older server.js passes none of them
  const capOf = api.capOf || (() => MAX_PLAYERS), bigZone = api.bigZone || (() => false), zoneSize = api.zoneSize || null;
  let Bots = null;
  try { Bots = require('./net-bots.js')(api); } catch (e) { Bots = null; console.warn('online bots unavailable:', e.message); }
  LIMITS.bt = [30, 45]; LIMITS.bp = [1, 4];
  const isBot = q => !!q && q.bot === true;
  // bot outfits (bot-outfits-rules.js): each match deals outfits of the server's whitelist to its bots (room view `bf`); without it, the standard uniform
  let BotFits = null;
  try { BotFits = api.FIT_IDS ? require('./bot-outfits-rules.js') : null; } catch (e) { BotFits = null; console.warn('bot outfits unavailable:', e.message); }
  const botFits = room => { if (!BotFits) return null; try { const bf = BotFits.roomFits(room, api.FIT_IDS, isBot); return bf ? { bf } : null; } catch (e) { console.error('bot outfits', e); return null; } };

  /* ---------- per-address buckets (list requests, room creation) ---------- */
  const byIp = new Map();
  function allow(ip, key, rate, cap) {
    const now = Date.now(); let e = byIp.get(ip); if (!e) byIp.set(ip, e = {});
    const b = e[key] || (e[key] = { n: cap, at: now });
    b.n = Math.min(cap, b.n + (now - b.at) / 1000 * rate); b.at = now; e.seen = now;
    if (b.n < 1) return false;
    b.n -= 1; return true;
  }
  setInterval(() => { const now = Date.now(); for (const [ip, e] of byIp) if (now - e.seen > 600000) byIp.delete(ip); }, 60000).unref();

  /* ---------- the list ---------- */
  const humans = room => { let n = 0; for (const q of room.players.values()) if (!isBot(q)) n++; return n; };
  const joinable = room => humans(room) < capOf(room) && (!room.match || LATE[room.mode] !== false);
  function item(room, z50) {
    const n = humans(room), h = room.players.get(room.hostId), m = room.match;
    const o = { c: room.code, m: room.mode === 'zone' && room.sq > 1 ? 'zone' + room.sq : room.mode, map: room.map, n, b: room.players.size - n, nt: room.players.size, max: capOf(room), st: m ? 'playing' : room.flow ? 'flow' : 'lobby',       // nt [en-ligne]: every soldier, the bots counted as players (n, b: older pages)
      bo: room.botsOn ? 1 : 0, bz: Bots ? Bots.sizeOf(room) : 0, j: joinable(room) ? 1 : 0, h: h && !isBot(h) ? h.name : '' };
    if (room.mode === 'zone' && room.zs) o.zs = room.zs;
    if (!z50 && bigZone(room)) { o.j = 0; o.max = n; }       // [cinquante] a page without z50 (no ?z=1) sees a 50-soldier room full
    if (m && (room.mode === 'bomb' || room.mode === 'sabotage') && m.round) o.r = m.round;       // [sabotage]
    return o;
  }
  let cache = { at: 0, body: '', bodyZ: '' };       // cache.at = 0 invalidates both lists
  /** z50: a page that knows 50-soldier rooms (asks /api/rooms?z=1); the other list shows those rooms locked. */
  function listBody(z50) {
    const now = Date.now();
    if (now - cache.at >= LIST.cacheMs) {
      const make = z => {
        const out = [];
        for (const room of rooms.values()) if (room.pub && room.players.size) out.push(item(room, z));
        out.sort((a, b) => b.j - a.j || b.n - a.n || (a.st === 'lobby' ? -1 : 0) - (b.st === 'lobby' ? -1 : 0));
        return JSON.stringify({ v: 1, t: now, total: out.length, rooms: out.slice(0, LIST.cap), ...(z && api.ZONE_MAX ? { z50: api.ZONE_MAX, zh: api.ZONE_HUMANS } : null) });       // z50, zh [cinquante]: the menu knows the Zone size before its socket opens
      };
      cache = { at: now, body: make(false), bodyZ: make(true) };
    }
    return z50 ? cache.bodyZ : cache.body;
  }

  /* ---------- HTTP: /api/ping and /api/rooms ---------- */
  function corsOrigin(req) {
    const origin = String(req.headers.origin || '');
    if (!ORIGINS || !ORIGINS.size) return '*';
    const o = origin.toLowerCase().replace(/\/$/, '');
    let same = false; try { same = new URL(o).host === String(req.headers.host || '').toLowerCase(); } catch { /* no origin */ }
    return same || ORIGINS.has(o) ? origin : null;
  }
  function http(req, res) {
    const url = String(req.url || '');
    if (!url.startsWith('/api/')) return false;
    const pathname = url.split(/[?#]/)[0];
    if (pathname !== '/api/rooms' && pathname !== '/api/ping') return false;
    const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', Vary: 'Origin' };
    const allowO = corsOrigin(req); if (allowO) headers['Access-Control-Allow-Origin'] = allowO;
    if (req.method === 'OPTIONS') { res.writeHead(204, { ...headers, 'Access-Control-Allow-Methods': 'GET', 'Access-Control-Max-Age': '600' }); res.end(); return true; }
    const end = (code, body, extra) => { res.writeHead(code, { ...headers, ...(extra || null) }); res.end(req.method === 'HEAD' ? undefined : body); };
    if (req.method !== 'GET' && req.method !== 'HEAD') { end(405, '{"err":"method"}', { Allow: 'GET, HEAD, OPTIONS' }); return true; }
    const fwd = TRUST_PROXY ? String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() : '';
    const ip = fwd || (req.socket && req.socket.remoteAddress) || '?';
    if (!allow(ip, 'list', LIST.rate, LIST.burst)) { end(429, '{"err":"rate_limited"}', { 'Retry-After': '3' }); return true; }
    if (pathname === '/api/ping') { let n = 0; for (const r of rooms.values()) if (r.pub) n++; end(200, JSON.stringify({ ok: 1, v: 1, t: Date.now(), pub: n })); return true; }
    end(200, listBody(/[?&]z=1(?:&|#|$)/.test(url))); return true;
  }

  /* ---------- hooks called by server.js ---------- */
  /** onCreate, before the room exists: per-address creation rate and a cap on public rooms per address. */
  function mayCreate(p, m) {
    if (!allow(p.ip, 'create', CREATE.rate, CREATE.burst)) { reject(p, 'rate_limited'); return false; }
    if (m.pub === 1) { let n = 0; for (const r of rooms.values()) if (r.pub && r.pubIp === p.ip) n++; if (n >= CREATE.publicPerIp) { reject(p, 'too_many_rooms'); return false; } }
    return true;
  }
  /** onCreate, before the creator enters: visibility, bots (on by default in a public room), quick-play start. */
  function setup(room, p, m) {
    p.bc = m.bc === 1;
    room.pub = m.pub === 1; room.pubIp = p.ip;
    room.botsOn = !!Bots && (m.bots === 1 || (room.pub && m.bots !== 0));
    if (Number.isInteger(m.bz) && m.bz >= 2 && m.bz <= MAX_PLAYERS) room.botSize = m.bz;
    void QUICK_START_MS;       // [en-ligne] a quick-play room starts its match at once (onQuick), and again by itself if it ever falls back to its lobby (tick below)
  }
  /** onCreate, once the creator is in its room: the bots fill it. */
  function created(room) {
    if (Bots && Bots.fit(room)) sendRoom(room);
    cache.at = 0;
  }
  /** onJoin, before the capacity check. A full room with bots frees a seat; Zone in progress is not joined from the public list. */
  function beforeJoin(room, p, m) {
    p.bc = m.bc === 1;
    if (m.ls === 1 && room.match && LATE[room.mode] === false) { reject(p, 'in_progress'); return false; }
    if (room.players.size >= capOf(room) && Bots && humans(room) < capOf(room)) Bots.makeRoom(room);
    return true;
  }
  /** onJoin, once in: one bot leaves for the newcomer, and a newcomer in a running match is protected when it first appears. */
  function afterJoin(room, p) {
    if (room.match && LATE_GUARD.has(room.mode)) p.lateSg = true;
    if (Bots && Bots.fit(room)) sendRoom(room);
    cache.at = 0;
  }
  /** leaveRoom, right after the player is removed (before the host migration): no human left = no bot left; otherwise a bot takes the seat. */
  function onLeave(room, p) {
    if (Bots) { if (!Bots.humansIn(room)) Bots.removeAll(room); else Bots.fit(room); }
    cache.at = 0;
  }
  /** onConfig (host changed mode or map), before its sendRoom. */
  function onConfig(room) { if (Bots) Bots.fit(room); cache.at = 0; }
  /** What the room messages carry for this feature (older clients ignore it). */
  function view(room) {
    return { pub: room.pub ? 1 : 0, bo: room.botsOn ? 1 : 0, bz: Bots ? Bots.sizeOf(room) : 0, bs: Bots ? Bots.simOf(room) : null, bm: Bots ? Object.keys(Bots.SIZE) : [], ...(room.quick ? { qk: 1 } : null), ...botFits(room) };       // qk [en-ligne]: a quick-play room (no « back to the lobby »)
  }

  /* ---------- messages ---------- */
  /** Host options in the lobby: {pub: bool, bots: bool, bz: 2..12}. */
  function onOpts(p, m) {
    const room = p.room;
    if (!room) return reject(p, 'not_in_room');
    if (room.hostId !== p.id) return reject(p, 'not_host');
    if (room.match) return reject(p, 'not_in_lobby');
    if (m.pub !== undefined && typeof m.pub !== 'boolean') return strike(p, 'bad_opts');
    if (m.bots !== undefined && typeof m.bots !== 'boolean') return strike(p, 'bad_opts');
    if (m.bz !== undefined && !(Number.isInteger(m.bz) && m.bz >= 2 && m.bz <= MAX_PLAYERS)) return strike(p, 'bad_opts');
    if (m.zs !== undefined && (!zoneSize || !Number.isInteger(m.zs))) return strike(p, 'bad_opts');       // [cinquante] Zone size, checked by server.js below
    if (m.pub === true && !room.pub) { let n = 0; for (const r of rooms.values()) if (r.pub && r.pubIp === p.ip) n++; if (n >= CREATE.publicPerIp) return reject(p, 'too_many_rooms'); room.pubIp = p.ip; }
    if (m.pub !== undefined) room.pub = m.pub;
    if (m.bots !== undefined) room.botsOn = !!Bots && m.bots;
    if (m.bz !== undefined) room.botSize = m.bz;
    if (m.zs !== undefined && p.z50) { const e = zoneSize(room, m.zs); if (e) reject(p, e); }
    if (Bots) Bots.fit(room);
    cache.at = 0;
    sendRoom(room);
  }
  /** [en-ligne] Quick play, one click to a match: the best public room of that mode whose match is running and takes late joiners (most humans,
      a seat a bot can give up), else a new public room with bots whose match starts now. A lobby, a vote or a paused match is never picked. */
  function onQuick(p, m) {
    if (p.room) return reject(p, 'already_in_room');
    const sqm = typeof m.mode === 'string' ? /^zone([234])$/.exec(m.mode) : null, sq = sqm ? +sqm[1] : 0;       // Zone Duo / Trio / Quatuor ('zone2'..'zone4', data.js): a 'zone' room with room.sq
    if (sqm && m.sqv !== 1) return reject(p, 'client_outdated');
    const mode = sqm ? 'zone' : typeof m.mode === 'string' && MODES.has(m.mode) ? m.mode : 'tdm';
    // [play-picker] mp: the maps this player chose (play-picker.js). Absent or empty = any map, exactly as before. It never blocks a match: no running
    // match on those maps = a new room on one of them, with bots, started at once (below)
    const mp = Array.isArray(m.mp) ? [...new Set(m.mp.filter(validMap))].slice(0, 32) : [], want = mp.length ? new Set(mp) : null;
    let pick = null, ps = -Infinity;
    for (const room of rooms.values()) {
      if (!room.pub || room.mode !== mode || (room.sq > 1 ? room.sq : 0) !== sq || !room.players.size || !joinable(room)) continue;
      if (want && !want.has(room.map)) continue;       // [play-picker]
      if (!room.match || room.paused || room.fx || !humans(room)) continue;       // [en-ligne] only a match being played, with someone in it
      if (room.mode === 'zone' && !m.zv) continue;
      if (bigZone(room) && m.z50 !== 1) continue;       // [cinquante] an older page never lands in a 50-soldier room
      if (room.mode === 'bomb' && room.match.eco && m.be !== 1) continue;       // [bombe-eco] nor in a Bombe match played with the solde
      const n = humans(room), s = n * 10 + (room.players.size - n > 0 ? 2 : 0);
      if (s > ps) { ps = s; pick = room; }
    }
    const caps = { zv: m.zv === 1 ? 1 : 0, mf: m.mf === 1 ? 1 : 0, bc: m.bc === 1 ? 1 : 0, sqv: m.sqv === 1 ? 1 : 0, z50: m.z50 === 1 ? 1 : 0, be: m.be === 1 ? 1 : 0 };       // [bombe-eco] be
    if (pick) { onJoin(p, { t: 'join', code: pick.code, name: m.name, ls: 1, ...caps }); return; }       // addToRoom sends the running match ('start', late)
    const map = want ? (want.has(m.map) ? m.map : mp[Math.floor(Math.random() * mp.length)]) : validMap(m.map) ? m.map : 'depot';       // [play-picker] a new room plays one of the chosen maps
    onCreate(p, { t: 'create', mode: sqm ? m.mode : mode, map, name: m.name, pub: 1, bots: 1, quick: 1, ...caps, ...(Number.isInteger(m.zs) ? { zs: m.zs } : null) });
    const room = p.room;
    if (!room || room.match || room.hostId !== p.id) return;       // refused (rate, maintenance, server full): onCreate answered
    room.quick = true;       // [en-ligne] its bots are already in (created): the match starts now, no lobby
    startMatch(room);
    cache.at = 0;
  }

  /* ---------- 4 Hz: late joiners' protection, quick-play start, simulator health ---------- */
  let simCheck = 0;
  setInterval(() => {
    const now = Date.now(), checkSim = now - simCheck >= 2000;
    if (checkSim) simCheck = now;
    for (const room of rooms.values()) {
      try {
        if (room.match) {
          for (const q of room.players.values()) if (q.lateSg && q.hasPos) { q.lateSg = false; if (q.status === 'alive') guardStart(room, q); }
          if (checkSim && Bots) Bots.check(room, now);
        } else if (room.quick && !room.autoAt && !room.flow && room.state === 'lobby' && humans(room) > 0) {
          room.autoAt = now + 3000;       // [en-ligne] a quick-play room sent back to its lobby (too few players for the vote, an older page, maintenance): it starts again by itself
        } else if (room.autoAt && now >= room.autoAt) {
          room.autoAt = 0;
          const host = room.players.get(room.hostId);
          if (room.state === 'lobby' && !room.flow && host && (room.players.size >= 2 || room.mode === 'zombie' || room.mode === 'zone') && !(room.mode === 'zone' && [...room.players.values()].some(q => !isBot(q) && !q.zv))) startMatch(room);
        }
      } catch (e) { console.error('room-list tick', room.code, e); }
    }
  }, 250).unref();

  return {
    http, view, mayCreate, setup, created, beforeJoin, afterJoin, onLeave, onConfig,
    damaged(room, target, msg) { if (Bots && isBot(target)) Bots.damaged(room, target, msg); },
    /** Doors: the bot simulator may open them for its bots, like the Zone simulator (no distance check from the sender). */
    isBotSim(room, p) { return !!Bots && !!room && room.botSim === p.id && Bots.count(room) > 0; },
    handlers: {
      quick: ['join', onQuick], ro: ['lobby', onOpts],
      bt: ['bt', (p, m) => { if (Bots) Bots.onTick(p, m); }], bp: ['bp', (p, m) => { if (Bots) Bots.onPerf(p, m); }],
    },
    caps: { pub: 1, bt: Bots ? 1 : 0 },
    isBot,
  };
};
