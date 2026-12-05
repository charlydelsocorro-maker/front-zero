'use strict';
/* FRONT ZÉRO — live admin control of rooms and matches, server side (required by server/server.js; lives at the game root like room-vote.js:
   a deploy copies only server.js from server/). Without this file the server runs exactly as before.
   Who may use it: only the server decides. Commands arrive as POST /api/admin/live (admin-server.js: an owner's or a named admin's session),
   and the invisible spectator socket is opened with {t:'watch', code, acct: <session token>} on the game socket, checked here through
   account-server.js (adminOf). Nothing a page sends to another page can carry these orders: the server only relays a fixed list of
   player actions ('reload', 'emote', 'chat', 'jump', 'marker', always with from = the sender), and every order below travels as a top-level
   {t:'adm'} message written by this file only. A client that sends {t:'adm'} itself is struck as an unknown message.
   - Invisible spectator: the socket is kept in room.watchers, never in room.players: absent from every view, scoreboard, count, team,
     vote and bot fill. It receives a copy of what the room receives (server.js all(), the position stream as JSON, damage, zombies) and may
     only send 'unwatch', 'ping', and the read-only requests prop/req, sg/req, zone_setup (answered only once the zone plan exists).
   - Pause: room.paused = { at, reason, by }. The main tick skips the room (match clock, bots, zone, objectives, respawns, burns, gear),
     gameplay messages are dropped, and on resume every absolute time of the match and of its players moves forward by the pause length.
   - Per player: freeze (no move, no shot: the server drops them, the client obeys), teleport (to the admin, or the admin to the player),
     kill, force respawn, move to spectators (dead without respawn until respawned or moved to a team), change team, kick, mute (chat relay).
   - End now: endMatch with the usual results (clients record XP and credits as at any end). Broadcast: a banner on one room or every room.
   Nobody acts on an owner but the owner himself (per-player orders). Every order is logged by admin-server.js (admin-log.jsonl). */

const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const r2 = v => Math.round(v * 100) / 100;
const OPS = new Set(['pause', 'resume', 'end', 'msg', 'freeze', 'unfreeze', 'tp', 'goto', 'kill', 'respawn', 'spec', 'team', 'kick', 'mute', 'unmute']);
const PLAYER_OPS = new Set(['freeze', 'unfreeze', 'tp', 'goto', 'kill', 'respawn', 'spec', 'team', 'kick', 'mute', 'unmute']);
const BOT_OK = new Set(['kill', 'respawn']);       // online bots: their simulator moves them; only life and death are the server's
// Messages a frozen player may not send, and those nobody sends during a pause (positions, shots, hits, pickups, gear, objectives).
const FROZEN_DROP = new Set(['state', 'shot', 'hit', 'boom', 'take', 'gx', 'bk']);
const PAUSE_DROP = new Set(['state', 'shot', 'hit', 'boom', 'take', 'gx', 'bk', 'inv', 'bt', 'prop']);
const OBJ_ACTIONS = new Set(['plant_start', 'defuse_start', 'revive_start', 'z_sync', 'z_kill', 'z_damage', 'zb_tick', 'zb_kill', 'zone_open', 'zone_use', 'zone_rv']);
const SHIFT_SKIP = new Set(['ws', 'room', 'watch', 'players', 'watchers', 'gx', 'bk', 'limits', 'lh', 'ncW', 'dq', 'nd', 'hello', 'ckS', 'match', 'flow', 'paused', 'simP']);
const DAY7 = 7 * 864e5;

module.exports = function createLive(api) {
  const { rooms, send, raw, all, sendRoom, sendScore, sendRound, roomView, lootView, killPlayer, respawn, endMatch, leaveRoom, capOf, bigZone, TEAM_MODES, OPEN } = api;
  const zone = () => (api.zone ? api.zone() : null);
  const accounts = () => (api.accounts ? api.accounts() : null);
  const maint = () => (api.maint ? api.maint() : null);
  const now = () => Date.now();
  const watcherOf = new Map();       // socket player -> room (also p.watch)
  function logAs(acct, action, room, details) { const A = accounts(); try { if (A && A.admin && A.admin.logAs) A.admin.logAs(acct, action, { id: null, pseudo: 'Salon ' + room.code }, { room: room.code, ...details }); } catch (e) { console.error('[live] log', e && e.message); } }

  /* ---------- the invisible spectator ---------- */
  function watchers(room) { return room.watchers && room.watchers.size ? room.watchers : null; }
  /** Copy of a room message to its watchers (server.js all(); the text is the same JSON every player got). */
  function mirror(room, textOrObj) {
    const w = watchers(room); if (!w) return;
    const s = typeof textOrObj === 'string' ? textOrObj : JSON.stringify(textOrObj);
    for (const q of w.values()) raw(q, s);
  }
  function mirrorStates(room, batch, t) { if (batch.length && watchers(room)) mirror(room, JSON.stringify({ t: 'states', ts: t, s: batch })); }
  function mirrorZombies(room, from, zs) { if (watchers(room)) mirror(room, JSON.stringify({ t: 'action', type: 'z_sync', from: from.id, data: { zombies: zs } })); }
  /** {t:'watch', code, acct}: an admin's page asks to watch a running match. -> error code or null */
  function watch(p, m) {
    const A = accounts(); const tok = m.acct; delete m.acct;
    const acct = A && typeof A.adminOf === 'function' ? A.adminOf(tok) : null;
    if (!acct) return 'forbidden';
    if (p.room) return 'already_in_room';
    if (typeof m.code !== 'string' || !/^[A-Za-z]{6}$/.test(m.code)) return 'bad_code';
    const room = rooms.get(m.code.toUpperCase());
    if (!room) return 'room_not_found';
    if (!room.match) return 'not_playing';
    if (p.watch) unwatch(p, null);
    p.acct = acct; p.watch = room; p.watchAt = now(); p.mf = false;
    (room.watchers || (room.watchers = new Map())).set(p.id, p); watcherOf.set(p, room);
    const v = roomView(room);
    send(p, { t: 'start', ...v, you: p.id, hp: 0, armor: 0, late: true, life: 0, watch: 1 });
    const g = room.match, t = now();
    if (g.drops && g.drops.size) send(p, { t: 'loot', op: 'sync', items: [...g.drops.values()].map(d => lootView(d, t)) });
    if (room.mode === 'bomb' || room.mode === 'sabotage' || room.mode === 'zombie') send(p, { t: 'round', mode: g.mode, phase: g.phase, timeLeft: Math.max(0, Math.round(g.phaseEnds - t)), ...(g.mode === 'bomb' || g.mode === 'sabotage' ? { round: g.round, attackers: g.attackers, wins: { ...g.teamScore }, bomb: g.bomb ? { site: g.bomb.site, x: g.bomb.x, y: g.bomb.y, z: g.bomb.z } : null } : { wave: g.wave, remaining: g.remaining }) });       // [sabotage]
    if (api.scoreView) send(p, { t: 'score', ...api.scoreView(room) });
    if (room.paused) send(p, pauseMsg(room));
    logAs(acct, 'live_watch', room, { mode: room.mode, map: room.map });
    return null;
  }
  function unwatch(p, why) {
    const room = p.watch || watcherOf.get(p); if (!room) return false;
    if (room.watchers) room.watchers.delete(p.id);
    watcherOf.delete(p); p.watch = null;
    if (p.acct) logAs(p.acct, 'live_unwatch', room, { s: Math.round((now() - (p.watchAt || now())) / 1000), why: why || 'closed' });
    if (why) send(p, { t: 'adm', op: 'watch_end', why });
    return true;
  }
  /** What a watcher may send. Everything else is dropped without a strike (an older engine path may still try). */
  function fromWatcher(p, m) {
    const room = p.watch;
    if (m.t === 'unwatch') return p.watch ? unwatch(p, 'left') : false;       // already back (match over): nothing to do, never a strike
    if (!room || !room.match) return;
    if (m.t === 'prop' && m.a === 'req' && api.propSync) return api.propSync(p, room);
    if (m.t === 'sg' && isObj(m) && m.a === 'req' && api.guardSync) return api.guardSync(p, room);
    if (m.t === 'action' && m.type === 'zone_setup') {       // the ring and crates of a running zone, never its set-up
      const Z = zone(), z = room.match.zone;
      if (Z && z && z.plan) Z.onAction(p, room, 'zone_setup', null);
    }
  }
  /** The match ended or the room closed: the watchers go back to their admin panel. */
  function onEnd(room, why) { const w = watchers(room); if (!w) return; for (const q of [...w.values()]) unwatch(q, why || 'end'); room.paused = null; }

  /* ---------- pause ---------- */
  const pauseMsg = room => ({ t: 'adm', op: 'pause', on: 1, reason: room.paused.reason || '', at: room.paused.at });
  function shiftDeep(o, d, lo, hi, seen, depth) {
    if (!o || typeof o !== 'object' || depth > 6 || seen.has(o) || ArrayBuffer.isView(o) || o instanceof Set) return;
    seen.add(o);
    if (o instanceof Map) { for (const [k, v] of o) { if (typeof v === 'number') { if (v >= lo && v <= hi) o.set(k, v + d); } else shiftDeep(v, d, lo, hi, seen, depth + 1); } return; }
    if (Array.isArray(o)) { for (let i = 0; i < o.length; i++) { const v = o[i]; if (typeof v === 'number') { if (v >= lo && v <= hi) o[i] = v + d; } else shiftDeep(v, d, lo, hi, seen, depth + 1); } return; }
    for (const k of Object.keys(o)) {
      if (SHIFT_SKIP.has(k)) continue;
      const v = o[k];
      if (typeof v === 'number') { if (v >= lo && v <= hi) o[k] = v + d; }
      else if (v && typeof v === 'object' && typeof v !== 'function') shiftDeep(v, d, lo, hi, seen, depth + 1);
    }
  }
  /** Every absolute time of the match and of its soldiers moves forward by d ms: as if the pause had not happened. */
  function shiftTimes(room, d, at) {
    const lo = at - DAY7, hi = at + DAY7, seen = new Set();
    const g = room.match;
    if (g) { for (const k of Object.keys(g)) { if (k === 'gx' || k === 'bk') continue; const v = g[k]; if (typeof v === 'number') { if (v >= lo && v <= hi) g[k] = v + d; } else shiftDeep(v, d, lo, hi, seen, 1); } }
    for (const q of room.players.values()) {
      for (const k of Object.keys(q)) {
        if (SHIFT_SKIP.has(k) || k === 'connectedAt' || k === 'strikeAt' || k === 'watchAt') continue;
        const v = q[k];
        if (typeof v === 'number') { if (v >= lo && v <= hi) q[k] = v + d; }
        else if (k === 'revive' || k === 'burn' || k === 'damageBy' || k === 'rev') shiftDeep(v, d, lo, hi, seen, 1);
      }
      if (Array.isArray(q.credits)) q.credits.length = 0;       // a shot fired before the pause gives no hit after it
    }
    for (const k of ['btAt', 'botAt', 'simAt']) if (typeof room[k] === 'number' && room[k] >= lo && room[k] <= hi) room[k] += d;
  }
  function pause(room, reason, by) {
    if (!room.match) return 'not_playing';
    if (room.paused) return 'already';
    room.paused = { at: now(), reason: reason || '', by };
    for (const q of room.players.values()) { if (q.dq) q.dq.length = 0; }
    all(room, pauseMsg(room));
    return null;
  }
  function resume(room) {
    if (!room.paused) return 'not_paused';
    const at = room.paused.at, d = Math.max(0, now() - at);
    room.paused = null;
    if (room.match) shiftTimes(room, d, at);
    all(room, { t: 'adm', op: 'pause', on: 0, ms: d });
    if (!room.match) return null;
    sendScore(room);
    if (room.mode === 'bomb' || room.mode === 'sabotage' || room.mode === 'zombie') sendRound(room);       // [sabotage]
    const Z = zone(), z = room.match.zone;
    if (Z && z && z.plan) { for (const q of room.players.values()) if (z.hello.has(q.id)) Z.onAction(q, room, 'zone_setup', null); const w = watchers(room); if (w) for (const q of w.values()) Z.onAction(q, room, 'zone_setup', null); }       // the ring timeline again, from the shifted start
    return null;
  }
  /** server.js: drop this message? (paused room, frozen or muted player). Never a strike: the client simply missed the order. */
  function drop(p, m) {
    const room = p.room;
    if (!room) return false;
    if (room.paused && room.match) {
      if (PAUSE_DROP.has(m.t)) return !(m.t === 'prop' && (m.a === 'req' || m.a === 'man'));
      if (m.t === 'action' && (OBJ_ACTIONS.has(m.type) || m.type === 'jump')) return true;
    }
    if (p.frozen && room.match) {
      if (FROZEN_DROP.has(m.t)) return true;
      if (m.t === 'action' && OBJ_ACTIONS.has(m.type)) return true;
      if (m.t === 'prop' && m.a === 'use') return true;
    }
    if (p.muted && m.t === 'action' && (m.type === 'chat' || m.type === 'emote')) return true;
    return false;
  }
  const dropBinary = p => !!(p.room && p.room.match && (p.room.paused || p.frozen));
  const paused = room => !!(room && room.paused);

  /* ---------- per player ---------- */
  function socketOfAdmin(room, acct) { for (const q of room.players.values()) if (q.acct === acct && !q.bot) return q; return null; }
  function watcherOfAdmin(room, acct) { const w = watchers(room); if (w) for (const q of w.values()) if (q.acct === acct) return q; return null; }
  const note = (q, k, extra) => send(q, { t: 'adm', op: 'note', k, ...extra });
  function placeNear(x, y, z, k) { const a = (k || 0) * 2.1; return { x: r2(x + Math.cos(a) * 1.2), y: r2(y), z: r2(z + Math.sin(a) * 1.2) }; }
  function teleport(q, pos) {
    q.x = pos.x; q.y = pos.y; q.z = pos.z; q.snap = true; q.hasPos = true; q.dirty = true; q.stateAt = now(); q.zoneTp = null;
    if (q.lh) q.lh.n = 0;
    send(q, { t: 'adm', op: 'tp', x: pos.x, y: pos.y, z: pos.z });
  }
  /** -> { err } | { ok, ...details } */
  function playerOp(room, q, op, b, s) {
    const g = room.match, A = accounts();
    switch (op) {
      case 'freeze': if (!g) return { err: 'not_playing' }; q.frozen = true; send(q, { t: 'adm', op: 'freeze', on: 1 }); return { ok: 1 };
      case 'unfreeze': q.frozen = false; send(q, { t: 'adm', op: 'freeze', on: 0 }); return { ok: 1 };
      case 'mute': q.muted = true; note(q, 'mute'); return { ok: 1 };
      case 'unmute': q.muted = false; note(q, 'unmute'); return { ok: 1 };
      case 'kick': {
        send(q, { t: 'error', code: 'kicked' });
        try { leaveRoom(q); } catch (e) { console.error('[live] kick leave', e && e.message); }
        try { if (q.ws) q.ws.close(4001, 'kicked'); } catch { /* gone */ }
        return { ok: 1 };
      }
      case 'tp': {       // the player comes to the admin: the admin's soldier in this room, or the camera of the admin who watches it
        if (!g) return { err: 'not_playing' };
        if (q.status !== 'alive') return { err: 'not_alive' };
        const me = socketOfAdmin(room, s.id), w = watcherOfAdmin(room, s.id);
        let at = null;
        if (me && me !== q && me.hasPos && me.status === 'alive') at = { x: me.x, y: me.y, z: me.z };
        else if (w && isObj(b.at) && [b.at.x, b.at.y, b.at.z].every(v => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 5000)) at = { x: b.at.x, y: b.at.y, z: b.at.z };
        if (!at) return { err: 'admin_not_here' };
        const pos = placeNear(at.x, w && !me ? at.y - 1.6 : at.y, at.z, 1);
        teleport(q, pos); note(q, 'tp');
        return { ok: 1, to: pos };
      }
      case 'goto': {       // the admin goes to the player: its own soldier, or (watching) its camera, which the page moves itself
        if (!g) return { err: 'not_playing' };
        if (!q.hasPos) return { err: 'no_position' };
        const me = socketOfAdmin(room, s.id);
        if (me && me !== q) { if (me.status !== 'alive') return { err: 'not_alive' }; const pos = placeNear(q.x, q.y, q.z, 2); teleport(me, pos); return { ok: 1, to: pos }; }
        if (watcherOfAdmin(room, s.id)) return { ok: 1, camera: { x: r2(q.x), y: r2(q.y), z: r2(q.z) } };
        return { err: 'admin_not_here' };
      }
      case 'kill': {
        if (!g) return { err: 'not_playing' };
        if (q.status !== 'alive') return { err: 'not_alive' };
        killPlayer(room, q, q, null, false);
        if (!q.bot) note(q, 'kill');
        return { ok: 1 };
      }
      case 'respawn': {
        if (!g) return { err: 'not_playing' };
        if (room.mode === 'zone') return { err: 'mode' };
        q.spec = false;
        respawn(room, q);
        if (!q.bot) note(q, 'respawn');
        return { ok: 1 };
      }
      case 'spec': {
        if (!g) return { err: 'not_playing' };
        if (room.mode === 'zone') { if (q.status === 'alive') killPlayer(room, q, q, null, false); note(q, 'spec'); return { ok: 1 }; }       // no respawn in the Zone: out of the match, its referee keeps the placement
        q.spec = true; q.respawnAt = 0;
        if (q.status === 'alive') { q.status = 'dead'; q.hp = 0; q.respawnAt = 0; all(room, { t: 'death', id: q.id, by: null, weapon: null, head: false, assists: [] }); }
        note(q, 'spec');
        sendScore(room);
        if ((room.mode === 'bomb' || room.mode === 'sabotage') && api.checkBomb) api.checkBomb(room);       // [sabotage]
        return { ok: 1 };
      }
      case 'team': {
        if (!TEAM_MODES.has(room.mode)) return { err: 'mode' };
        const want = b.team === 'A' || b.team === 'B' ? b.team : q.team === 'A' ? 'B' : 'A';
        if (q.team === want) return { err: 'already' };
        q.team = want; q.spec = false;
        if (g && q.status === 'alive') respawn(room, q);
        note(q, 'team', { team: want });
        sendRoom(room); if (g) sendScore(room);
        if (g && (room.mode === 'bomb' || room.mode === 'sabotage') && api.checkBomb) api.checkBomb(room);       // [sabotage]
        return { ok: 1, team: want };
      }
    }
    return { err: 'op' };
  }

  /* ---------- the HTTP entry (admin-server.js, after the admin gate) ---------- */
  const cleanMsg = v => (typeof v === 'string' ? v.normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200) : '');
  /** body: { op, code?, id?, reason?, text?, all?, team?, at? }  s: the admin session { id, rec }. -> { status, j, log?: { action, target, details } } */
  function command(s, b) {
    if (!isObj(b) || typeof b.op !== 'string' || !OPS.has(b.op)) return { status: 400, j: { err: 'schema', path: 'op' } };
    const op = b.op, A = accounts(), isOwner = id => !!(A && A.isOwner && A.isOwner(id));
    if (op === 'msg' && b.all === true) {
      const text = cleanMsg(b.text); if (!text) return { status: 400, j: { err: 'schema', path: 'text' } };
      let n = 0; const s1 = JSON.stringify({ t: 'adm', op: 'msg', text, scope: 'all' });
      for (const room of rooms.values()) { for (const q of room.players.values()) if (!q.bot) { raw(q, s1); n++; } mirror(room, s1); }
      return { status: 200, j: { ok: 1, sent: n }, log: { action: 'live_msg', target: { id: null, pseudo: '*' }, details: { all: true, text, sent: n } } };
    }
    if (typeof b.code !== 'string' || !/^[A-Za-z]{6}$/.test(b.code)) return { status: 400, j: { err: 'schema', path: 'code' } };
    const room = rooms.get(b.code.toUpperCase());
    if (!room) return { status: 404, j: { err: 'room_not_found' } };
    const target = { id: null, pseudo: 'Salon ' + room.code };
    if (!PLAYER_OPS.has(op)) {
      if (op === 'pause') { const why = cleanMsg(b.reason); const e = pause(room, why, s.id); if (e) return { status: 409, j: { err: e } }; return { status: 200, j: { ok: 1 }, log: { action: 'live_pause', target, details: { room: room.code, reason: why } } }; }
      if (op === 'resume') { const pausedFor = room.paused ? now() - room.paused.at : 0; const e = resume(room); if (e) return { status: 409, j: { err: e } }; return { status: 200, j: { ok: 1, ms: pausedFor }, log: { action: 'live_resume', target, details: { room: room.code, ms: pausedFor } } }; }
      if (op === 'end') {
        if (!room.match) return { status: 409, j: { err: 'not_playing' } };
        room.paused = null;
        const w = winnerNow(room); endMatch(room, w, 'admin');
        return { status: 200, j: { ok: 1, winner: w }, log: { action: 'live_end', target, details: { room: room.code, mode: room.mode, winner: w } } };
      }
      if (op === 'msg') {
        const text = cleanMsg(b.text); if (!text) return { status: 400, j: { err: 'schema', path: 'text' } };
        const o = { t: 'adm', op: 'msg', text, scope: 'room' }; let n = 0; for (const q of room.players.values()) if (!q.bot) n++;
        all(room, o);
        return { status: 200, j: { ok: 1, sent: n }, log: { action: 'live_msg', target, details: { room: room.code, text, sent: n } } };
      }
    }
    if (typeof b.id !== 'string' || b.id.length > 16) return { status: 400, j: { err: 'schema', path: 'id' } };
    const q = room.players.get(b.id);
    if (!q) return { status: 404, j: { err: 'player_not_found' } };
    if (q.bot && !BOT_OK.has(op)) return { status: 400, j: { err: 'bot' } };
    if (q.acct && isOwner(q.acct) && q.acct !== s.id) return { status: 400, j: { err: 'is_owner' } };
    if (b.team !== undefined && b.team !== 'A' && b.team !== 'B') return { status: 400, j: { err: 'schema', path: 'team' } };
    const r = playerOp(room, q, op, b, s);
    if (r.err) return { status: r.err === 'admin_not_here' || r.err === 'not_playing' || r.err === 'not_alive' || r.err === 'already' || r.err === 'no_position' ? 409 : 400, j: { err: r.err } };
    const pseudo = q.name;
    return { status: 200, j: { ...r }, log: { action: 'live_' + op, target: { id: q.acct || null, pseudo }, details: { room: room.code, player: q.id, guest: !q.acct, ...(q.bot ? { bot: true } : null), ...(r.team ? { team: r.team } : null), ...(r.to ? { to: r.to } : null) } } };
  }
  function winnerNow(room) {
    const g = room.match; if (!g) return null;
    if (room.mode === 'ffa') { const s = [...room.players.values()].sort((a, b) => b.kills - a.kills); return s.length > 1 && s[0].kills === s[1].kills ? null : s[0] ? s[0].id : null; }
    if (TEAM_MODES.has(room.mode)) { const t = g.teamScore || { A: 0, B: 0 }; return t.A === t.B ? null : t.A > t.B ? 'A' : 'B'; }
    return null;
  }

  /* ---------- what the admin panel sees of a room ---------- */
  function joinable(room) {
    const M = maint();
    if (M && M.phase() !== 'off') return { ok: true, note: 'maintenance' };       // admins may still enter (to test)
    const humans = [...room.players.values()].filter(q => !q.bot).length, bots = room.players.size - humans;
    if (room.mode === 'zone' && room.match) return { ok: false, why: 'zone_running' };
    if (room.players.size >= capOf(room) && !bots) return { ok: false, why: 'full' };
    if (humans >= capOf(room)) return { ok: false, why: 'full' };
    if (room.flow) return { ok: true, note: 'vote' };
    if (room.match && (room.mode === 'bomb' || room.mode === 'sabotage')) return { ok: true, note: 'next_round' };       // [sabotage]
    if (room.match && room.mode === 'zombie' && room.match.phase === 'live') return { ok: true, note: 'next_wave' };
    return { ok: true, note: room.match ? 'in_progress' : 'lobby' };
  }
  function info(room) {
    const A = accounts(), g = room.match, t = now();
    const pl = [...room.players.values()].map(q => ({ id: q.id, name: q.name, ...(q.acct ? { acct: q.acct } : null), ...(!q.acct && q.gh ? { gh: q.gh } : null), ...(q.bot ? { bot: 1 } : null), team: q.team || null, status: q.status, kills: q.kills | 0, deaths: q.deaths | 0, ...(q.frozen ? { frozen: 1 } : null), ...(q.muted ? { muted: 1 } : null), ...(q.spec ? { spec: 1 } : null), ...(q.acct && A && A.isOwner && A.isOwner(q.acct) ? { owner: 1 } : null), ...(q.id === room.hostId ? { host: 1 } : null) }));
    const left = g ? Math.max(0, Math.round(((room.mode === 'bomb' || room.mode === 'sabotage' || room.mode === 'zombie') ? g.phaseEnds : g.endsAt) - (room.paused ? room.paused.at : t))) : 0;       // [sabotage]
    return { pl, max: capOf(room), watchers: room.watchers ? room.watchers.size : 0, paused: room.paused ? { reason: room.paused.reason, at: room.paused.at } : null, join: joinable(room), teams: g && g.teamScore ? { ...g.teamScore } : null, left: Number.isFinite(left) ? left : 0, flow: room.flow ? room.flow.phase : null, big: bigZone(room) ? 1 : 0 };
  }
  return { watch, unwatch, fromWatcher, mirror, mirrorStates, mirrorZombies, onEnd, paused, drop, dropBinary, command, info, isWatcher: p => !!p.watch, get watching() { return watcherOf.size; } };
};
