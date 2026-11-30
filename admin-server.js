'use strict';
/* FRONT ZÉRO — admin tools, server side. Required by account-server.js; without this file there is no admin and the game runs as before.
   Who is an admin: env FZ_ADMINS = comma-separated ACCOUNT IDS (the 32 hex characters naming <data dir>/accounts/<id>.json). Never pseudos:
   a deleted pseudo can be registered again by someone else. Only this server decides; GET /api/me says admin:true to those accounts and
   carries no admin field for anyone else. Nothing sent by a page grants anything, and no admin id or secret is ever in the client code.
   Routes (served through account-server.js http(): same origin check, JSON only, "Cache-Control: no-store", same rate limits; reads use the
   'read' bucket, actions the 'write' bucket plus the per-account limit). Every route needs the session of an FZ_ADMINS account that is not
   suspended, otherwise 403 {err:'forbidden'} (no token, unknown token, or not an admin: the same answer).
     GET  /api/admin/accounts?q=<pseudo prefix | account id>   -> {items:[brief], total}   at most 20; no q: the newest accounts
     GET  /api/admin/account?id=<id>                            -> {account}   detail (dates, sessions, sync revision, progress summary, ban, online)
     POST /api/admin/ban    {id, dur, reason}                   -> {ban:{until, reason, at}, kicked}   dur: '1h' | '1d' | '7d' | '30d' | 'perm'; reason 1..200 characters
     POST /api/admin/unban  {id}                                -> {ok, was}   was: a ban was running
     POST /api/admin/kick   {id}                                -> {kicked}    the account's game sockets leave their room and are closed now
     GET  /api/admin/online                                     -> {rooms:[{code, mode, map, state, pub, match, players:[{name, acct?|guest}], bots}], sockets, accounts}
     GET  /api/admin/log                                        -> {items}     the last 100 log lines, newest first
   A ban is stored in the account record (account-store.js setBan): ban = { until: ms | null (permanent), reason, by: admin id, at: ms }. It is enforced
   by account-server.js (sign-in, pseudo creation, every authenticated call: 403 {err:'banned', until, reason}; game socket: create / join / quick
   answered {t:'error', code:'banned', until, reason}). On ban the account's live game sockets get that message and are closed (code 4003 'banned');
   a kick sends {t:'error', code:'kicked'} and closes them (4001 'kicked'). Sessions are never deleted by a ban: refused while it runs, valid again after.
   An admin account cannot be banned (remove it from FZ_ADMINS first). Guests have no account: they cannot be banned here.
   Log: <data dir>/admin-log.jsonl, append only, one JSON object per line:
     { t: ISO time, at: ms, admin: id, adminPseudo, action: 'ban' | 'unban' | 'kick', target: id, pseudo, details }. */

const fs = require('fs'), path = require('path');

const ID_RE = /^[a-f0-9]{32}$/;
const DUR = { '1h': 36e5, '1d': 864e5, '7d': 7 * 864e5, '30d': 30 * 864e5, perm: null };
const XP_PER_LEVEL = 1000;       // the game's levels: attachments.js levelOfXp = floor(xp / 1000) + 1
const MAX_RESULTS = 20, LOG_LINES = 100, LOG_TAIL = 256 * 1024;
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const len = a => (Array.isArray(a) ? a.length : 0);

/** FZ_ADMINS -> { ids: Set of account ids, bad: entries that are not account ids } */
function parseAdmins(v) {
  const ids = new Set(); let bad = 0;
  for (const s of String(v || '').split(',')) { const x = s.trim().toLowerCase(); if (!x) continue; if (ID_RE.test(x)) ids.add(x); else bad++; }
  return { ids, bad };
}
/** A ban reason: 1..200 characters once control characters are turned into spaces; null when refused. */
function cleanReason(v) {
  if (typeof v !== 'string' || v.length > 200) return null;
  const c = v.normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, ' ').replace(/\s+/g, ' ').trim();
  return c.length >= 1 && c.length <= 200 ? c : null;
}

/** api: { env, store, now, rooms, sockets() (the game's WebSocket clients, each with .player), send(p, msg), leave(p), shape, bearer, withSession, body, allowAcct } */
function createAdmin(api) {
  const { store, rooms, send, leave, shape, bearer, withSession, body, allowAcct } = api;
  const env = api.env || process.env, now = api.now || Date.now, sockets = api.sockets || (() => []);
  const { ids: ADMINS, bad } = parseAdmins(env.FZ_ADMINS);
  if (bad) console.warn(`[admin] FZ_ADMINS: ${bad} entry(ies) ignored (an account id is 32 hexadecimal characters)`);
  { let missing = 0; for (const id of ADMINS) if (!store || !store.get(id)) missing++; console.log(`[admin] ${ADMINS.size} admin account(s)${missing ? ', ' + missing + ' not found in the store' : ''}`); }
  const isAdmin = id => typeof id === 'string' && ADMINS.has(id);
  const LOG = path.join(store.dir, 'admin-log.jsonl');

  /* ---------- live sockets ---------- */
  const OPEN = 1, CLOSED = 3;
  function liveOf() {       // account id -> [player] for the open game sockets that showed an account
    const out = new Map();
    for (const ws of sockets()) { const p = ws && ws.player; if (!p || !p.acct || ws.readyState !== OPEN) continue; const a = out.get(p.acct); if (a) a.push(p); else out.set(p.acct, [p]); }
    return out;
  }
  const modeOf = room => (room.mode === 'zone' && room.sq > 1 ? 'zone' + room.sq : room.mode);
  const where = p => (p.room ? { room: p.room.code, mode: modeOf(p.room), map: p.room.map, state: p.room.state, match: p.room.match ? 1 : 0 } : { room: null });
  /** Sends msg to every open game socket of the account, takes it out of its room and closes it. -> how many */
  function closeAccount(id, code, why, msg) {
    let n = 0;
    for (const ws of sockets()) {
      const p = ws && ws.player; if (!p || p.acct !== id || ws.readyState !== OPEN) continue;
      n++;
      try { if (msg && send) send(p, msg); } catch { /* closing anyway */ }
      try { if (leave) leave(p); } catch (e) { console.error('[admin] leave', e && e.message); }       // out of the room now; the close handler finds nothing left to do
      try { ws.close(code, why); } catch { try { ws.terminate(); } catch { /* gone */ } }
      const t = setTimeout(() => { try { if (ws.readyState !== CLOSED) ws.terminate(); } catch { /* gone */ } }, 2000); if (t.unref) t.unref();
    }
    return n;
  }

  /* ---------- log ---------- */
  let chain = Promise.resolve();
  function log(s, action, rec, details) {
    const t = now();
    const line = JSON.stringify({ t: new Date(t).toISOString(), at: t, admin: s.id, adminPseudo: s.rec.pseudo, action, target: rec.id, pseudo: rec.pseudo, details: details || null }) + '\n';
    console.log(`[admin] ${action} ${rec.pseudo} by ${s.rec.pseudo}${details && details.dur ? ' (' + details.dur + ')' : ''}`);
    chain = chain.then(() => fs.promises.mkdir(path.dirname(LOG), { recursive: true, mode: 0o700 })).then(() => fs.promises.appendFile(LOG, line, { mode: 0o600 }))
      .catch(e => console.error('[admin] log write failed:', e && e.message));
    return chain;
  }
  async function tail(n) {
    await chain;
    let fh; try { fh = await fs.promises.open(LOG, 'r'); } catch { return []; }
    try {
      const st = await fh.stat(), size = Math.min(st.size, LOG_TAIL), buf = Buffer.alloc(size);
      if (size) await fh.read(buf, 0, size, st.size - size);
      const lines = buf.toString('utf8').split('\n'); if (size < st.size) lines.shift();       // the first one may be cut
      const out = [];
      for (let i = lines.length - 1; i >= 0 && out.length < n; i--) { const l = lines[i].trim(); if (!l) continue; try { const o = JSON.parse(l); if (isObj(o)) out.push(o); } catch { /* damaged line */ } }
      return out;
    } finally { await fh.close(); }
  }

  /* ---------- views ---------- */
  const pseudoOf = id => { const r = typeof id === 'string' && ID_RE.test(id) ? store.get(id) : null; return r ? r.pseudo : null; };
  function brief(a, live) {
    const b = a.ban && (a.ban.until === null || a.ban.until > now()) ? { until: a.ban.until, reason: a.ban.reason } : null;
    return { id: a.id, pseudo: a.pseudo, created: a.created || null, seen: a.seen || null, ban: b, online: live.has(a.id) ? 1 : 0, ...(isAdmin(a.id) ? { admin: 1 } : null) };
  }
  function view(rec) {
    const t = now(), p = isObj(rec.profile) ? rec.profile : {}, cos = isObj(p.cos) ? p.cos : {};
    const xp = Number.isFinite(p.xp) ? p.xp : 0;
    const ec = [p.ec, rec.ec, isObj(rec.wallet) ? rec.wallet.ec : undefined].find(v => Number.isFinite(v));       // Éclats: only once the server keeps them (today the balance is local to each device)
    const b = isObj(rec.ban) ? rec.ban : null;
    const live = liveOf().get(rec.id) || [];
    return {
      id: rec.id, pseudo: rec.pseudo, created: rec.created || null, updated: rec.updated || null, seen: rec.seen || null, rev: rec.rev,
      sessions: rec.sessions.filter(x => x.e > t && !(x.r && x.r <= t)).length,
      profile: { level: Math.floor(xp / XP_PER_LEVEL) + 1, xp, cr: Number.isFinite(p.cr) ? p.cr : null, ...(ec !== undefined ? { ec } : null),
        outfits: len(p.outfits), weapons: len(p.weapons), finishes: len(cos.fin), special: len(cos.out), gear: len(p.gxOwned), empty: !rec.profile },
      ban: b ? { until: b.until === null ? null : Number(b.until), reason: String(b.reason || ''), at: b.at || null, by: b.by || null, byPseudo: pseudoOf(b.by), active: b.until === null || b.until > t } : null,
      admin: isAdmin(rec.id), online: live.map(where),
    };
  }

  /* ---------- routes ---------- */
  const deny = ctx => { ctx.req.resume(); return ctx.end(403, { v: 1, err: 'forbidden' }); };
  /** Only an admin's live session gets through (then withSession: suspension check, rotation, last seen). */
  const gate = fn => ctx => {
    const tok = bearer(ctx.req), pk = tok ? store.peekSession(tok) : null;
    if (!pk || !isAdmin(pk.id)) return deny(ctx);
    return withSession(ctx, (s, extra) => fn(ctx, s, extra || null));
  };
  const idOf = v => (typeof v === 'string' && ID_RE.test(v) ? v : null);
  async function action(ctx, s, keys) {       // common start of the POST routes: per-account limit, body, exact keys, account id
    if (!allowAcct(s.id)) { ctx.req.resume(); ctx.end(429, { v: 1, err: 'rate_limited' }, { 'Retry-After': '3' }); return null; }
    const b = await body(ctx, 4096); if (b === null) return null;
    const bad = shape(b, keys); if (bad) { ctx.end(400, { v: 1, err: 'schema', path: bad }); return null; }
    if (!idOf(b.id)) { ctx.end(400, { v: 1, err: 'schema', path: 'id' }); return null; }
    return b;
  }

  function search(ctx, s, extra) {
    ctx.req.resume();
    const q = String(ctx.u.searchParams.get('q') || '').trim();
    if (q.length > 32 || (q && !/^[A-Za-z0-9_-]+$/.test(q))) return ctx.end(400, { v: 1, err: 'schema', path: 'q' });
    const all = store.scan(), k = q.toLowerCase(), live = liveOf();
    let items;
    if (!q) items = all.sort((a, b) => (b.created || 0) - (a.created || 0));
    else if (ID_RE.test(k)) items = all.filter(a => a.id === k);
    else items = all.filter(a => a.pseudo.toLowerCase().startsWith(k)).sort((a, b) => a.pseudo.length - b.pseudo.length || a.pseudo.localeCompare(b.pseudo));
    return ctx.end(200, { v: 1, q, total: items.length, items: items.slice(0, MAX_RESULTS).map(a => brief(a, live)), ...extra });
  }
  function detail(ctx, s, extra) {
    ctx.req.resume();
    const id = idOf(ctx.u.searchParams.get('id')); if (!id) return ctx.end(400, { v: 1, err: 'schema', path: 'id' });
    const rec = store.get(id); if (!rec) return ctx.end(404, { v: 1, err: 'not_found' });
    return ctx.end(200, { v: 1, account: view(rec), ...extra });
  }
  async function ban(ctx, s, extra) {
    const b = await action(ctx, s, ['id', 'dur', 'reason']); if (!b) return;
    if (typeof b.dur !== 'string' || !own(DUR, b.dur)) return ctx.end(400, { v: 1, err: 'schema', path: 'dur' });
    const reason = cleanReason(b.reason); if (reason === null) return ctx.end(400, { v: 1, err: 'schema', path: 'reason' });
    if (!store.get(b.id)) return ctx.end(404, { v: 1, err: 'not_found' });
    if (isAdmin(b.id)) return ctx.end(400, { v: 1, err: 'is_admin' });
    const t = now(), until = DUR[b.dur] === null ? null : t + DUR[b.dur];
    const r = store.setBan(b.id, { until, reason, by: s.id, at: t }); if (!r) return ctx.end(404, { v: 1, err: 'not_found' });
    await r.saved;
    const kicked = closeAccount(b.id, 4003, 'banned', { t: 'error', code: 'banned', until, reason });
    await log(s, 'ban', r.rec, { dur: b.dur, until, reason, kicked });
    return ctx.end(200, { v: 1, ban: { until, reason, at: t }, kicked, ...extra });
  }
  async function unban(ctx, s, extra) {
    const b = await action(ctx, s, ['id']); if (!b) return;
    const rec = store.get(b.id); if (!rec) return ctx.end(404, { v: 1, err: 'not_found' });
    const was = !!store.banOf(b.id), prev = isObj(rec.ban) ? { until: rec.ban.until, reason: rec.ban.reason } : null;
    const r = store.setBan(b.id, null); if (!r) return ctx.end(404, { v: 1, err: 'not_found' });
    await r.saved;
    await log(s, 'unban', r.rec, { was, prev });
    return ctx.end(200, { v: 1, ok: 1, was, ...extra });
  }
  async function kick(ctx, s, extra) {
    const b = await action(ctx, s, ['id']); if (!b) return;
    const rec = store.get(b.id); if (!rec) return ctx.end(404, { v: 1, err: 'not_found' });
    const kicked = closeAccount(b.id, 4001, 'kicked', { t: 'error', code: 'kicked' });
    await log(s, 'kick', rec, { kicked });
    return ctx.end(200, { v: 1, kicked, ...extra });
  }
  function online(ctx, s, extra) {
    ctx.req.resume();
    const list = [];
    for (const room of rooms ? rooms.values() : []) {
      const players = []; let bots = 0;
      for (const q of room.players.values()) { if (q.bot) { bots++; continue; } players.push(q.acct ? { name: q.name, acct: q.acct } : { name: q.name, guest: 1 }); }
      list.push({ code: room.code, mode: modeOf(room), map: room.map, state: room.state, pub: room.pub ? 1 : 0, match: room.match ? 1 : 0, players, bots });
    }
    list.sort((a, b) => b.players.length - a.players.length || (a.code < b.code ? -1 : 1));
    let socks = 0; const accts = new Set();
    for (const ws of sockets()) { if (!ws || ws.readyState !== OPEN) continue; socks++; const p = ws.player; if (p && p.acct) accts.add(p.acct); }
    return ctx.end(200, { v: 1, at: now(), rooms: list.slice(0, 200), sockets: socks, accounts: accts.size, ...extra });
  }
  async function logView(ctx, s, extra) {
    ctx.req.resume();
    return ctx.end(200, { v: 1, items: await tail(LOG_LINES), ...extra });
  }

  const routes = {
    'GET /api/admin/accounts': ['read', gate(search)], 'GET /api/admin/account': ['read', gate(detail)], 'GET /api/admin/online': ['read', gate(online)], 'GET /api/admin/log': ['read', gate(logView)],
    'POST /api/admin/ban': ['write', gate(ban)], 'POST /api/admin/unban': ['write', gate(unban)], 'POST /api/admin/kick': ['write', gate(kick)],
  };
  return { isAdmin, routes, closeAccount, count: ADMINS.size };
}

module.exports = { createAdmin, parseAdmins, cleanReason, DUR };
