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
     GET  /api/admin/log                                        -> {items}     the last 100 log lines, newest first ([ventes] 'sales_*' lines: owners only)
     POST /api/admin/edit   {id, ops:[{kind, field, value}], note?}  -> {account, changes}   1..24 changes in one revision (FIELDS below)
   A ban is stored in the account record (account-store.js setBan): ban = { until: ms | null (permanent), reason, by: admin id, at: ms }. It is enforced
   by account-server.js (sign-in, pseudo creation, every authenticated call: 403 {err:'banned', until, reason}; game socket: create / join / quick
   answered {t:'error', code:'banned', until, reason}). On ban the account's live game sockets get that message and are closed (code 4003 'banned');
   a kick sends {t:'error', code:'kicked'} and closes them (4001 'kicked'). Sessions are never deleted by a ban: refused while it runs, valid again after.
   An admin account cannot be banned (remove it from FZ_ADMINS first). Guests have no account: they cannot be banned here.
   Log: <data dir>/admin-log.jsonl, append only, one JSON object per line:
     { t: ISO time, at: ms, admin: id, adminPseudo, action: 'ban' | 'unban' | 'kick' | 'edit' | 'promote' | 'demote', target: id, pseudo, details }.
     edit: details = { changes: [{ field, kind, value, before, after, n?, device? }], note }; lists log the ids asked for that were owned before
     and after, plus the counts n: [before, after]; device-only fields log the last device report as `before`.
   Editing (POST /api/admin/edit). The profile is written by the player's devices (account-sync.js merges them), so a change made here must WIN on
   every device at its next sync, lower values included. Each change is applied here to the stored profile (checked against the same SCHEMA as a
   PUT /api/me) AND recorded as an adjustment { id, kind, field, value } (account-store.js serverUpdate): every device applies each adjustment once,
   to its own save and to the base it merges from, so its unsent progress cannot bring an old value back. Fields:
     xp, cr                         set | add (add may be negative; the result is kept within the schema)
     ec                             set | add: the server wallet (rec.wallet.ec) AND, by adjustment, each device's Éclats balance (local today)
     weapons, outfits, cos.fin, cos.out, gxOwned, attOwned, avOwned    add | del (value: an id or a list of 1..50 ids)
     av                             set (an avatar-data.js id, or null for the default picture)
     wstats.<weapon>                set {xp, kills, heads, wins} (the weapon's record)
     pass.tier, pass.prem, streak   set: local to each device (season pass save, login streak), so carried by the adjustment only
     pseudo                         set: same rules and uniqueness as a new account; devices take the new pseudo from GET /api/me
   Real time: the account's pages waiting on GET /api/me/live (account-server.js) are answered at once (wake): they pull and apply the change within a
   second, in a match, a lobby or the menu; a ban answers them 403 banned (the suspension notice shows on the menu too). The live game sockets of the
   account are also told {t:'acct', sync:1} (older pages ignore it).
   adjust(id, ops, by) does the same for other server modules (season rewards, Éclats bought on another device), logged as action 'adjust'.
   Owners and admins. OWNERS = the FZ_ADMINS accounts: permanent; nothing in the panel can remove them, and no admin can ban, kick, edit or remove an
   owner (an owner may edit their own account). Admins named by an owner are kept in <data dir>/admins.json ({ v:1, list:[{ id, by, at }] }, written
   atomically); only owners name or remove them:
     GET  /api/admin/admins          -> {items:[{id, pseudo, av, owner, by, byPseudo, at}], owner}   owner: whether the caller is an owner
     POST /api/admin/promote {id}    -> {ok}   owners only (403 owner_only); 400 already | banned
     POST /api/admin/demote  {id}    -> {ok}   owners only; 400 is_owner (never) | not_admin
   The account is told at once through account-server.js live (its ADMIN button appears or goes within a second); every admin route checks the roster
   at each request, so a removed admin is refused immediately. Logged as 'promote' / 'demote'.
   Total ban (POST /api/admin/ban {…, total: true}): the account ban plus its Google identity, its recent addresses (minus any address an admin used
   in the last 30 days) and its devices (total-ban.js); the account's sockets and the sockets of guests on those addresses are closed. Unban lifts it all.
   [admin-live] {…, total: true, shared: true} (« même box »): the addresses an admin used are blocked too; admin sessions stay allowed there. The
   ban view gives ips, skipped (left out because an admin used them), shared, google. POST /api/admin/bans/shared (guest-admin.js) switches it on later.
   [admin-live] Live control of rooms (admin-live.js) and the maintenance mode (maint-server.js), same gate, every order logged:
     POST /api/admin/live  {op, code?, id?, reason?, text?, all?, team?, at?}  -> {ok, ...}   op: pause | resume | end | msg | freeze | unfreeze | tp | goto | kill |
                           respawn | spec | team | kick | mute | unmute   (own bucket: 12 then 4/s per admin; 400 is_owner on an owner's soldier but the owner's own)
     GET  /api/admin/maint -> {maint}      POST /api/admin/maint {op:'start', notice: 0|2|5|10, dur: 1..480, msg?} | {op:'end'} | {op:'extend', dur}
     GET  /api/admin/online also carries, per room, live: {pl (players with ids, status, team, frozen, muted, spec, owner), paused, watchers, join, teams, left}
     and maint (the maintenance state). The invisible spectator (game socket {t:'watch'}) is logged as live_watch / live_unwatch through logAs.
   [front-classement] Exclusive items (exclusive-data.js: season podium outfit / finish / titles, exclusive pictures): an edit that gives or takes
   one (cos.out, cos.fin, outfits, avOwned, av, or the field `titles` add | del) is refused to anyone but an owner (403 owner_only); it is
   recorded in the account's grant list (account-store.js excl) in the same write, and a revoked item leaves the game at once (revoked()).
   The card carries excl (the grants, pending ones too) and title. adjust(id, ops, by, extra) takes extra = { excl: [grant entries with season,
   rank, pending], title } for the season rewards (front-rank.js); logSys(by, action, rec, details) writes a line for a server module. */

const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { writeAtomic } = require('./account-store.js');

const ID_RE = /^[a-f0-9]{32}$/;
const BAD_KEY = new Set(['__proto__', 'constructor', 'prototype', 'toString', 'valueOf', 'hasOwnProperty']);
const DUR = { '1h': 36e5, '1d': 864e5, '7d': 7 * 864e5, '30d': 30 * 864e5, perm: null };
const XP_PER_LEVEL = 1000;       // the game's levels: attachments.js levelOfXp = floor(xp / 1000) + 1
const MAX_RESULTS = 20, LOG_LINES = 100, LOG_TAIL = 256 * 1024;
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const len = a => (Array.isArray(a) ? a.length : 0);
const arr = a => (Array.isArray(a) ? a.slice() : []);

/* ---------- editable fields ---------- */
const OBJ_ID = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,47}$/;       // the profile schema's item ids (account-server.js ID)
const NUMS = { xp: { lo: 0, hi: 1e10 }, cr: { lo: 0, hi: 1e9 }, ec: { lo: 0, hi: 1e9, wallet: true } };
const LISTS = { weapons: { path: ['weapons'], max: 200 }, outfits: { path: ['outfits'], max: 200 }, 'cos.fin': { path: ['cos', 'fin'], max: 400 }, 'cos.out': { path: ['cos', 'out'], max: 200 },
  gxOwned: { path: ['gxOwned'], max: 100 }, attOwned: { path: ['attOwned'], max: 60 }, avOwned: { path: ['avOwned'], max: 64, av: true } };
const DEVICE = { 'pass.tier': { lo: 1, hi: 100, rep: 'pt' }, 'pass.prem': { bool: true, rep: 'pp' }, streak: { lo: 0, hi: 7, rep: 'sd' } };
const SLOT_DEF = { primary: 'ar', secondary: 'p9', gear: 'frag' };       // profile.js SLOT_DEF: an emptied slot goes back to the starting weapon
const FIELDS = Object.freeze([...Object.keys(NUMS), ...Object.keys(LISTS), 'av', 'wstats.<weapon>', ...Object.keys(DEVICE), 'pseudo', 'titles']);
let EX = null; try { EX = require('./exclusive-data.js'); } catch { EX = null; }       // [front-classement] exclusive items: owners only
const isExcl = id => !!EX && EX.isExclusive(id);
const MAX_OPS = 24, MAX_IDS = 50;
const clampInt = (v, lo, hi) => Math.min(hi, Math.max(lo, Math.floor(v)));
const getAt = (o, p) => p.reduce((x, k) => (isObj(x) ? x[k] : undefined), o);
const setAt = (o, p, v) => { let x = o; for (let i = 0; i < p.length - 1; i++) { if (!isObj(x[p[i]])) x[p[i]] = {}; x = x[p[i]]; } x[p[p.length - 1]] = v; };
let AvData = null; try { AvData = require('./avatar-data.js'); } catch { AvData = null; }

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

/** api: { env, store, now, rooms, sockets() (the game's WebSocket clients, each with .player), send(p, msg), leave(p), shape, bearer, withSession, body, allowAcct,
         checkProfile (account-server.js), AVATARS (Set of avatar ids) } */
function createAdmin(api) {
  const { store, rooms, send, leave, shape, bearer, withSession, body, allowAcct } = api;
  const checkProfile = api.checkProfile || (v => ({ value: v })), AVATARS = api.AVATARS || new Set(AvData ? AvData.IDS : []);
  const wake = api.wake || (() => 0);       // account-server.js live: the account's open pages, at once
  const Bans = api.bans || null;       // total-ban.js (Google identities and addresses of total bans)
  const env = api.env || process.env, now = api.now || Date.now, sockets = api.sockets || (() => []);
  const { ids: ADMINS, bad } = parseAdmins(env.FZ_ADMINS);
  if (bad) console.warn(`[admin] FZ_ADMINS: ${bad} entry(ies) ignored (an account id is 32 hexadecimal characters)`);
  { let missing = 0; for (const id of ADMINS) if (!store || !store.get(id)) missing++; console.log(`[admin] ${ADMINS.size} admin account(s)${missing ? ', ' + missing + ' not found in the store' : ''}`); }
  /* ---------- the roster: admins named by an owner (the owners themselves come from FZ_ADMINS only) ---------- */
  const ROSTER_FILE = path.join(store.dir, 'admins.json'), ROSTER = new Map();       // id -> { id, by, at }
  if (fs.existsSync(ROSTER_FILE)) {
    try { const o = JSON.parse(fs.readFileSync(ROSTER_FILE, 'utf8')); for (const e of isObj(o) && Array.isArray(o.list) ? o.list : []) if (isObj(e) && ID_RE.test(String(e.id)) && !ADMINS.has(e.id)) ROSTER.set(e.id, { id: e.id, by: ID_RE.test(String(e.by)) ? e.by : null, at: Number(e.at) || 0 }); }
    catch (e) { const aside = ROSTER_FILE + '.damaged-' + Date.now(); try { fs.renameSync(ROSTER_FILE, aside); } catch { /* left */ } console.error('[admin] admins.json unreadable, moved aside:', e.message); }
  }
  console.log(`[admin] roster: ${ROSTER.size} admin(s) named in the panel`);
  let rosterChain = Promise.resolve();
  const saveRoster = () => (rosterChain = rosterChain.then(() => writeAtomic(ROSTER_FILE, JSON.stringify({ v: 1, list: [...ROSTER.values()] }))).catch(e => console.error('[admin] admins.json write failed:', e && e.message)));
  const isOwner = id => typeof id === 'string' && ADMINS.has(id);
  const isAdmin = id => typeof id === 'string' && (ADMINS.has(id) || ROSTER.has(id));
  const LOG = path.join(store.dir, 'admin-log.jsonl');
  const Live = () => (api.live ? api.live() : null), Maint = () => (api.maint ? api.maint() : null);       // [admin-live] server.js modules, may be absent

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
    console.log(`[admin] ${action} ${rec.pseudo} by ${s.rec.pseudo}${details && details.dur ? ' (' + details.dur + ')' : ''}${details && Array.isArray(details.changes) ? ' (' + details.changes.map(c => c.field).join(', ') + ')' : ''}`);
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
    return { id: a.id, pseudo: a.pseudo, created: a.created || null, seen: a.seen || null, ban: b, online: live.has(a.id) ? 1 : 0, ...(isAdmin(a.id) ? { admin: 1 } : null), ...(a.av ? { av: a.av } : null) };
  }
  function view(rec) {
    const t = now(), p = isObj(rec.profile) ? rec.profile : {}, cos = isObj(p.cos) ? p.cos : {}, w = isObj(rec.wallet) ? rec.wallet : null;
    const xp = Number.isFinite(p.xp) ? p.xp : 0;
    const ec = [p.ec, rec.ec, isObj(rec.wallet) ? rec.wallet.ec : undefined].find(v => Number.isFinite(v));       // Éclats: only once the server keeps them (today the balance is local to each device)
    const b = isObj(rec.ban) ? rec.ban : null;
    const live = liveOf().get(rec.id) || [];
    return {
      id: rec.id, pseudo: rec.pseudo, created: rec.created || null, updated: rec.updated || null, seen: rec.seen || null, rev: rec.rev,
      sessions: rec.sessions.filter(x => x.e > t && !(x.r && x.r <= t)).length,
      profile: { level: Math.floor(xp / XP_PER_LEVEL) + 1, xp, cr: Number.isFinite(p.cr) ? p.cr : null, ...(ec !== undefined ? { ec } : null),
        outfits: len(p.outfits), weapons: len(p.weapons), finishes: len(cos.fin), special: len(cos.out), gear: len(p.gxOwned), empty: !rec.profile },
      ban: b ? { until: b.until === null ? null : Number(b.until), reason: String(b.reason || ''), at: b.at || null, by: b.by || null, byPseudo: pseudoOf(b.by), active: b.until === null || b.until > t, ...(b.total ? { total: true, ...(() => { const e = Bans && Bans.ofAcct(rec.id); return { ips: e ? e.iphs.length : 0, skipped: e ? (e.held || []).length : 0, shared: !!(e && e.shared), google: !!(e && e.sh) }; })() } : null) } : null,
      admin: isAdmin(rec.id), owner: isOwner(rec.id), online: live.map(where),
      // editing (admin-ui.js): what is owned, the picture, the wallet, the last device report and the adjustments still on their way
      av: typeof p.av === 'string' ? p.av : null,
      owned: { weapons: arr(p.weapons), outfits: arr(p.outfits), fin: arr(cos.fin), out: arr(cos.out), gx: arr(p.gxOwned), att: arr(p.attOwned), av: arr(p.avOwned) },
      wstats: isObj(p.wstats) ? p.wstats : {},
      wallet: { ec: w && Number.isFinite(w.ec) ? Math.max(0, Math.floor(w.ec)) : 0, bought: w && Array.isArray(w.bought) ? w.bought.slice(-5).map(b => ({ pack: b.pack, ec: b.ec, cents: b.cents, test: !!b.test, at: b.at })) : [], n: w && Array.isArray(w.bought) ? w.bought.length : 0, plus: (() => { try { return w ? require('./plus-server.js').adminView(w, t) : null; } catch { return null; } })() /* [front-plus] FRONT+ status */ },
      rep: isObj(p.rep) ? p.rep : null,
      adj: Array.isArray(rec.adj) ? rec.adj.filter(isObj).slice(-12).reverse().map(a => ({ id: a.id, kind: a.kind, field: a.field, value: a.value, at: a.at || null, ack: a.ack || null })) : [],
      // [front-classement] exclusive grants (pending: « récompense à venir ») and the title shown next to the pseudo
      excl: store.exclList ? store.exclList(rec.id).map(e => ({ id: e.id, kind: e.kind, at: e.at || null, by: e.by || null, ...(e.season ? { season: e.season } : null), ...(e.rank ? { rank: e.rank } : null), ...(e.pending ? { pending: true } : null) })) : [],
      title: store.titleOf ? store.titleOf(rec.id) : null,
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
  async function action(ctx, s, keys, optional) {       // common start of the POST routes: per-account limit, body, exact keys, account id
    if (!allowAcct(s.id)) { ctx.req.resume(); ctx.end(429, { v: 1, err: 'rate_limited' }, { 'Retry-After': '3' }); return null; }
    const b = await body(ctx, 4096); if (b === null) return null;
    const bad = shape(b, keys, optional || []); if (bad) { ctx.end(400, { v: 1, err: 'schema', path: bad }); return null; }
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
  /** Address hashes any admin used in the last 30 days: never put on a total ban list. */
  function adminIps() { const out = new Set(); for (const id of [...ADMINS, ...ROSTER.keys()]) { try { for (const h of store.recentIps(id)) out.add(h); } catch { /* gone */ } } return out; }
  /** Closes the guest sockets (and non-admin account sockets) on these address hashes. -> how many */
  function closeAddresses(iphs, msg) {
    if (!iphs.length || typeof store.ipHash !== 'function') return 0;
    const set = new Set(iphs); let n = 0;
    for (const ws of sockets()) {
      const p = ws && ws.player; if (!p || ws.readyState !== OPEN || (p.acct && isAdmin(p.acct)) || !set.has(store.ipHash(p.ip))) continue;
      n++; try { if (send) send(p, msg); } catch { /* closing anyway */ }
      try { if (leave) leave(p); } catch { /* gone */ }
      try { ws.close(4003, 'banned'); } catch { try { ws.terminate(); } catch { /* gone */ } }
    }
    return n;
  }
  async function ban(ctx, s, extra) {
    const b = await action(ctx, s, ['id', 'dur', 'reason'], ['total', 'shared']); if (!b) return;
    if (typeof b.dur !== 'string' || !own(DUR, b.dur)) return ctx.end(400, { v: 1, err: 'schema', path: 'dur' });
    const reason = cleanReason(b.reason); if (reason === null) return ctx.end(400, { v: 1, err: 'schema', path: 'reason' });
    if (b.total !== undefined && typeof b.total !== 'boolean') return ctx.end(400, { v: 1, err: 'schema', path: 'total' });
    if (b.shared !== undefined && (typeof b.shared !== 'boolean' || (b.shared && b.total !== true))) return ctx.end(400, { v: 1, err: 'schema', path: 'shared' });       // [admin-live] « même box »: a total ban only
    const rec0 = store.get(b.id); if (!rec0) return ctx.end(404, { v: 1, err: 'not_found' });
    if (isAdmin(b.id)) return ctx.end(400, { v: 1, err: 'is_admin' });       // owners never; a named admin: remove the rights first
    const total = b.total === true;
    if (total && !Bans) return ctx.end(503, { v: 1, err: 'total_off' });
    const t = now(), until = DUR[b.dur] === null ? null : t + DUR[b.dur];
    let tb = null, skipped = 0;
    if (total) {
      const mine = store.recentIps(b.id), shared = b.shared === true ? new Set() : adminIps(), keep = mine.filter(h => !shared.has(h)); skipped = mine.length - keep.length;       // shared: the admins' own network too (admin sessions stay allowed)
      const a = Bans.add({ acct: b.id, pseudo: rec0.pseudo, sh: rec0.sub, iphs: keep, skipped, until, reason, at: t, by: s.id, held: mine.filter(h => shared.has(h)), shared: b.shared === true });
      if (!a) return ctx.end(500, { v: 1, err: 'server_error' });
      tb = a.entry; await a.saved;
    } else if (Bans) Bans.removeAcct(b.id);       // a plain ban replaces an older total one
    const r = store.setBan(b.id, { until, reason, by: s.id, at: t, ...(tb ? { total: true, key: tb.key } : null) }); if (!r) return ctx.end(404, { v: 1, err: 'not_found' });
    await r.saved;
    const msg = { t: 'error', code: 'banned', until, reason, ...(tb ? { total: 1, key: tb.key } : null) };
    const kicked = closeAccount(b.id, 4003, 'banned', msg);
    const guests = tb ? closeAddresses(tb.iphs, { t: 'error', code: 'banned', until, reason: '', ipban: 1 }) : 0;
    const pages = wake(b.id, { until, reason, ...(tb ? { total: true, key: tb.key } : null) });       // pages on the menu (no game socket) see the suspension now
    await log(s, 'ban', r.rec, { dur: b.dur, until, reason, kicked, pages, ...(tb ? { total: true, ips: tb.iphs.length, skippedIps: skipped, google: !!tb.sh, guests, ...(tb.shared ? { shared: true } : null) } : null) });
    return ctx.end(200, { v: 1, ban: { until, reason, at: t, ...(tb ? { total: true, ...(tb.shared ? { shared: true } : null) } : null) }, kicked, ...(tb ? { ips: tb.iphs.length, skipped, guests } : null), ...extra });
  }
  async function unban(ctx, s, extra) {
    const b = await action(ctx, s, ['id']); if (!b) return;
    const rec = store.get(b.id); if (!rec) return ctx.end(404, { v: 1, err: 'not_found' });
    const was = !!store.banOf(b.id), prev = isObj(rec.ban) ? { until: rec.ban.until, reason: rec.ban.reason, ...(rec.ban.total ? { total: true } : null) } : null;
    const r = store.setBan(b.id, null); if (!r) return ctx.end(404, { v: 1, err: 'not_found' });
    await r.saved;
    const lifted = Bans ? Bans.removeAcct(b.id) : 0;       // Google identity and addresses released
    if (lifted) await Bans.flush();
    await log(s, 'unban', r.rec, { was, prev, ...(lifted ? { total: true } : null) });
    return ctx.end(200, { v: 1, ok: 1, was, ...extra });
  }
  async function kick(ctx, s, extra) {
    const b = await action(ctx, s, ['id']); if (!b) return;
    const rec = store.get(b.id); if (!rec) return ctx.end(404, { v: 1, err: 'not_found' });
    if (isOwner(b.id) && b.id !== s.id) return ctx.end(400, { v: 1, err: 'is_owner' });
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
      const L = Live(); let live = null; if (L) { try { live = L.info(room); } catch (e) { console.error('[admin] live info', e && e.message); } }
      list.push({ code: room.code, mode: modeOf(room), map: room.map, state: room.state, pub: room.pub ? 1 : 0, match: room.match ? 1 : 0, players, bots, ...(live ? { live } : null) });
    }
    list.sort((a, b) => b.players.length - a.players.length || (a.code < b.code ? -1 : 1));
    let socks = 0; const accts = new Set();
    for (const ws of sockets()) { if (!ws || ws.readyState !== OPEN) continue; socks++; const p = ws.player; if (p && p.acct) accts.add(p.acct); }
    const M = Maint();
    return ctx.end(200, { v: 1, at: now(), rooms: list.slice(0, 200), sockets: socks, accounts: accts.size, ...(M ? { maint: M.view() } : null), ...(Live() ? { al: 1, you: s.id } : null), ...extra });
  }
  async function logView(ctx, s, extra) {
    ctx.req.resume();
    return ctx.end(200, { v: 1, items: (await tail(LOG_LINES)).filter(e => isOwner(s.id) || !/^sales_/.test(String(e.action))), ...extra });       // [ventes] the VENTES tab's lines (URSSAF rates): owners only
  }

  /* ---------- editing ---------- */
  /** One change as sent -> { op } (normalised) or { path } (what is wrong). */
  function norm(o, i, internal) {
    const at = `ops[${i}]`;
    if (!isObj(o)) return { path: at };
    const bad = shape(o, ['kind', 'field', 'value'], internal ? ['ref'] : []); if (bad) return { path: `${at}.${bad}` };
    if (o.ref !== undefined && (o.field !== 'ec' || typeof o.ref !== 'string' || !o.ref || o.ref.length > 220)) return { path: `${at}.ref` };
    const { kind, field } = o; let v = o.value;
    if (typeof field !== 'string' || typeof kind !== 'string') return { path: `${at}.field` };
    if (own(NUMS, field)) {
      const f = NUMS[field];
      if (kind !== 'set' && kind !== 'add') return { path: `${at}.kind` };
      if (!Number.isInteger(v) || (kind === 'set' ? v < f.lo || v > f.hi : Math.abs(v) > f.hi)) return { path: `${at}.value` };
      return { op: { kind, field, value: v, ...(o.ref !== undefined ? { ref: o.ref } : null) } };
    }
    if (own(LISTS, field)) {
      if (kind !== 'add' && kind !== 'del') return { path: `${at}.kind` };
      if (typeof v === 'string') v = [v];
      if (!Array.isArray(v) || !v.length || v.length > MAX_IDS || !v.every(x => typeof x === 'string' && OBJ_ID.test(x) && (!LISTS[field].av || AVATARS.has(x)))) return { path: `${at}.value` };
      return { op: { kind, field, value: [...new Set(v)] } };
    }
    if (own(DEVICE, field)) {
      const f = DEVICE[field];
      if (kind !== 'set') return { path: `${at}.kind` };
      if (f.bool ? typeof v !== 'boolean' : !Number.isInteger(v) || v < f.lo || v > f.hi) return { path: `${at}.value` };
      return { op: { kind, field, value: v } };
    }
    if (field === 'av') {
      if (kind !== 'set') return { path: `${at}.kind` };
      if (v !== null && !(typeof v === 'string' && AVATARS.has(v))) return { path: `${at}.value` };
      return { op: { kind, field, value: v } };
    }
    if (field === 'pseudo') {
      if (kind !== 'set') return { path: `${at}.kind` };
      if (typeof v !== 'string' || v.length > 16) return { path: `${at}.value` };
      return { op: { kind, field, value: v } };
    }
    if (field === 'titles') {       // [front-classement] exclusive titles: kept by the server only (no profile field, no device adjustment)
      if (kind !== 'add' && kind !== 'del') return { path: `${at}.kind` };
      if (typeof v === 'string') v = [v];
      if (!Array.isArray(v) || !v.length || v.length > MAX_IDS || !v.every(x => typeof x === 'string' && EX && EX.kindOf(x) === 'title')) return { path: `${at}.value` };
      return { op: { kind, field, value: [...new Set(v)] } };
    }
    const m = /^wstats\.([A-Za-z0-9][A-Za-z0-9_.-]{0,31})$/.exec(field);
    if (m && !BAD_KEY.has(m[1])) {
      if (kind !== 'set') return { path: `${at}.kind` };
      if (!isObj(v) || Object.keys(v).sort().join() !== 'heads,kills,wins,xp' || !['xp', 'kills', 'heads', 'wins'].every(k => Number.isInteger(v[k]) && v[k] >= 0 && v[k] <= (k === 'xp' ? 1e10 : 1e9))) return { path: `${at}.value` };
      return { op: { kind, field, value: { xp: v.xp, kills: v.kills, heads: v.heads, wins: v.wins } } };
    }
    return { path: `${at}.field` };
  }
  /** Applies normalised changes to a copy of the record's data. -> { err } | { pseudo?, profile?, walletEc?, adj, changes } (nothing saved yet). */
  function applyOps(rec, ops) {
    const p = isObj(rec.profile) ? JSON.parse(JSON.stringify(rec.profile)) : {}, rp = isObj(p.rep) ? p.rep : {};
    const changes = [], adj = [], xAdd = new Set(), xDel = new Set();       // [front-classement] exclusive items given / taken by this batch
    const noteX = (kind, ids) => { for (const id of ids) if (isExcl(id)) { if (kind === 'add') { xAdd.add(id); xDel.delete(id); } else { xDel.add(id); xAdd.delete(id); } } };
    let touched = false, pseudo, walletEc, wallet0 = null;
    const levelOf = xp => Math.floor((Number.isFinite(xp) ? xp : 0) / XP_PER_LEVEL) + 1;
    const fixRemoved = (field, gone) => {       // what a removed item leaves behind in the choices
      const g = new Set(gone);
      if (field === 'weapons') for (const k of Object.keys(SLOT_DEF)) if (g.has(p[k])) p[k] = SLOT_DEF[k];
      if (field === 'outfits' && g.has(p.outfit)) p.outfit = 'desert';
      if (field === 'cos.fin' && isObj(p.cos) && isObj(p.cos.w)) for (const k of Object.keys(p.cos.w)) if (g.has(p.cos.w[k])) delete p.cos.w[k];
      if (field === 'cos.out' && isObj(p.cos) && g.has(p.cos.outfit)) p.cos.outfit = null;
      if (field === 'gxOwned' && isObj(p.gx)) for (const k of Object.keys(p.gx)) if (g.has(p.gx[k])) delete p.gx[k];
      if (field === 'avOwned' && g.has(p.av) && !(AvData && AvData.freeAt(p.av, levelOf(p.xp)))) delete p.av;
    };
    for (const op of ops) {
      const { kind, field, value } = op;
      if (field === 'pseudo') { changes.push({ field, kind, value, before: rec.pseudo, after: value }); pseudo = value; if (isObj(rec.profile)) { p.name = value; touched = true; } continue; }
      if (own(NUMS, field)) {
        const f = NUMS[field];
        if (f.wallet && op.ref) changes.push({ field, kind, value, ref: op.ref, before: null, after: null, device: Number.isInteger(rp.ec) ? rp.ec : null });       // a payment already in the wallet: the devices only
        else if (f.wallet) { if (wallet0 === null) { const w = store.walletOf(rec.id); wallet0 = walletEc = w ? w.ec : 0; } const before = walletEc; walletEc = clampInt(kind === 'set' ? value : before + value, f.lo, f.hi); changes.push({ field, kind, value, before, after: walletEc, device: Number.isInteger(rp.ec) ? rp.ec : null }); }
        else { const before = Number.isInteger(p[field]) ? p[field] : 0, after = clampInt(kind === 'set' ? value : before + value, f.lo, f.hi); p[field] = after; touched = true; changes.push({ field, kind, value, before, after }); }
        adj.push(op); continue;
      }
      if (own(LISTS, field)) {
        const f = LISTS[field], cur = arr(getAt(p, f.path)).filter(x => typeof x === 'string');
        const next = kind === 'add' ? [...new Set([...cur, ...value])] : cur.filter(x => !value.includes(x));
        if (next.length > f.max) return { err: 'schema', path: field };
        setAt(p, f.path, next); touched = true;
        if (kind === 'del') fixRemoved(field, value.filter(x => cur.includes(x)));
        changes.push({ field, kind, value, before: value.filter(x => cur.includes(x)), after: value.filter(x => next.includes(x)), n: [cur.length, next.length] });
        noteX(kind, value);
        adj.push(op); continue;
      }
      if (field === 'titles') {       // [front-classement] the grant list only
        const had = exclIdsOf(rec);
        changes.push({ field, kind, value, before: value.filter(x => had.has(x)), after: kind === 'add' ? value.slice() : [] });
        noteX(kind, value); continue;
      }
      if (own(DEVICE, field)) { changes.push({ field, kind, value, before: own(rp, DEVICE[field].rep) ? rp[DEVICE[field].rep] : null, after: value, device: true }); adj.push(op); continue; }
      if (field === 'av') {
        const before = typeof p.av === 'string' ? p.av : null;
        if (value === null) delete p.av; else p.av = value;
        touched = true; changes.push({ field, kind, value, before, after: value }); adj.push(op);
        if (value !== null && AvData && !AvData.usable(value, levelOf(p.xp), p.avOwned)) {       // a locked picture the admin hands out: it is given too
          const cur = arr(p.avOwned); p.avOwned = [...cur, value];
          changes.push({ field: 'avOwned', kind: 'add', value: [value], before: [], after: [value], n: [cur.length, cur.length + 1] }); adj.push({ kind: 'add', field: 'avOwned', value: [value] });
          noteX('add', [value]);
        }
        continue;
      }
      const wk = field.slice(7);       // wstats.<weapon>
      const before = isObj(p.wstats) && isObj(p.wstats[wk]) ? p.wstats[wk] : null;
      p.wstats = { ...(isObj(p.wstats) ? p.wstats : {}), [wk]: value }; touched = true;
      if (Object.keys(p.wstats).length > 120) return { err: 'schema', path: field };
      changes.push({ field, kind, value, before, after: value }); adj.push(op);
    }
    if (touched && Number.isInteger(p.seenLevel) && p.seenLevel > levelOf(p.xp)) p.seenLevel = levelOf(p.xp);       // XP lowered: level-up rewards show again when earned again
    let profile;
    if (touched) { const c = checkProfile(p); if (c.path) return { err: 'schema', path: c.path }; profile = c.value; }
    return { pseudo, profile, walletEc, adj, changes, excl: { add: [...xAdd], del: [...xDel] } };
  }
  /** [front-classement] The exclusive items an account owns (memory index), or none without the store function. */
  const exclIdsOf = rec => (store.exclOf ? store.exclOf(rec.id) : new Set());
  const newAdjId = () => 'a' + crypto.randomBytes(6).toString('hex');
  /** Tells the account's open game sockets to sync now (a page in its menus pulls at once; older pages ignore the message). */
  function nudge(id) {
    let n = 0;
    for (const ws of sockets()) { const p = ws && ws.player; if (!p || p.acct !== id || ws.readyState !== OPEN) continue; try { if (send) { send(p, { t: 'acct', sync: 1 }); n++; } } catch { /* closing */ } }
    return n;
  }
  /** Validates and applies, then one save. -> { status, j } */
  async function commit(id, rawOps, by, note, internal, extra) {
    if (!Array.isArray(rawOps) || !rawOps.length || rawOps.length > MAX_OPS) return { status: 400, j: { err: 'schema', path: 'ops' } };
    const ops = [];
    for (let i = 0; i < rawOps.length; i++) { const r = norm(rawOps[i], i, internal); if (r.path) return { status: 400, j: { err: 'schema', path: r.path } }; ops.push(r.op); }
    if (ops.filter(o => o.field === 'pseudo').length > 1) return { status: 400, j: { err: 'schema', path: 'pseudo' } };
    const rec = store.get(id); if (!rec) return { status: 404, j: { err: 'not_found' } };
    const a = applyOps(rec, ops); if (a.err) return { status: 400, j: { err: a.err, path: a.path } };
    const ex = extra || {}, xchg = a.excl.add.length + a.excl.del.length > 0;
    if (xchg && !internal && !ex.owner) return { status: 403, j: { err: 'owner_only', path: 'excl' } };       // [front-classement] exclusive items: owners only
    const excl = xchg || (Array.isArray(ex.excl) && ex.excl.length) ? { add: [...(Array.isArray(ex.excl) ? ex.excl : []), ...a.excl.add.map(x => ({ id: x, by }))], del: a.excl.del } : undefined;       // the season's entries first: they carry season, rank, pending
    const u = store.serverUpdate(id, { pseudo: a.pseudo, profile: a.profile, walletEc: a.walletEc, adj: a.adj.map(o => ({ id: newAdjId(), kind: o.kind, field: o.field, value: o.value, ...(o.ref ? { ref: o.ref } : null), by })), ...(excl ? { excl } : null), ...(ex.title !== undefined ? { title: ex.title } : null) });
    if (!u) return { status: 404, j: { err: 'not_found' } };
    if (u.err) return { status: u.err === 'taken' ? 409 : 400, j: { err: 'pseudo', why: u.err } };
    await u.saved;
    if (a.excl.del.length && api.revoked) { try { api.revoked(id, a.excl.del); } catch (e) { console.error('[admin] revoke', e && e.message); } }       // worn in a match right now: back to the default for everyone
    return { status: 200, rec: u.rec, changes: a.changes, nudged: nudge(id), pages: wake(id), note, excl: excl || null };
  }
  async function edit(ctx, s, extra) {
    if (!allowAcct(s.id)) { ctx.req.resume(); return ctx.end(429, { v: 1, err: 'rate_limited' }, { 'Retry-After': '3' }); }
    const b = await body(ctx, 8192); if (b === null) return;
    const bad = shape(b, ['id', 'ops'], ['note']); if (bad) return ctx.end(400, { v: 1, err: 'schema', path: bad });
    if (!idOf(b.id)) return ctx.end(400, { v: 1, err: 'schema', path: 'id' });
    let note = null; if (b.note !== undefined && b.note !== '') { note = cleanReason(b.note); if (note === null) return ctx.end(400, { v: 1, err: 'schema', path: 'note' }); }
    if (isOwner(b.id) && b.id !== s.id) return ctx.end(400, { v: 1, err: 'is_owner' });       // nobody edits an owner but the owner
    const r = await commit(b.id, b.ops, s.id, note, false, { owner: isOwner(s.id) });
    if (r.status !== 200) return ctx.end(r.status, { v: 1, ...r.j });
    await log(s, 'edit', r.rec, { changes: r.changes, note, nudged: r.nudged, pages: r.pages });
    return ctx.end(200, { v: 1, account: view(r.rec), changes: r.changes, pages: r.pages, ...extra });
  }
  /** For other server modules (season rewards, Éclats bought on another device): same fields and checks, logged as 'adjust' by `by` (a label).
      An 'ec' change may carry ref (a payment id already credited to rec.wallet): the wallet is then left alone and a device that credited that
      payment itself (eclats-pay.js 'frontzero.pay') skips it. -> Promise<{ ok: true, changes } | { ok: false, status, err, path?, why? }> */
  async function adjust(id, ops, by = 'server', extra) {
    const x = extra && typeof extra === 'object' ? { excl: Array.isArray(extra.excl) ? extra.excl : undefined, title: extra.title } : null;
    const r = await commit(id, ops, String(by).slice(0, 40), null, true, x);
    if (r.status !== 200) return { ok: false, status: r.status, ...r.j };
    await log({ id: String(by).slice(0, 40), rec: { pseudo: String(by).slice(0, 40) } }, 'adjust', r.rec, { changes: r.changes, nudged: r.nudged, pages: r.pages, ...(r.excl ? { excl: r.excl } : null) });
    return { ok: true, changes: r.changes };
  }
  /** [front-classement] A log line written by a server module (by: a label such as 'front'). */
  function logSys(by, action, rec, details) { const b = String(by || 'server').slice(0, 40); return log({ id: b, rec: { pseudo: b } }, action, rec && rec.id !== undefined ? rec : { id: null, pseudo: null }, details); }

  /* ---------- the roster ---------- */
  function admins(ctx, s, extra) {
    ctx.req.resume();
    const row = (id, owner, e) => { const r = store.get(id); return { id, pseudo: r ? r.pseudo : null, av: r && isObj(r.profile) && typeof r.profile.av === 'string' ? r.profile.av : null, owner: owner ? 1 : 0, by: e ? e.by : null, byPseudo: e ? pseudoOf(e.by) : null, at: e ? e.at : null, ...(r ? null : { missing: 1 }) }; };
    const items = [...[...ADMINS].map(id => row(id, true, null)), ...[...ROSTER.values()].sort((a, b) => a.at - b.at).map(e => row(e.id, false, e))];
    return ctx.end(200, { v: 1, items, owner: isOwner(s.id), you: s.id, ...extra });       // you: the caller's own id (an owner may edit their own account)
  }
  async function promote(ctx, s, extra) {
    const b = await action(ctx, s, ['id']); if (!b) return;
    if (!isOwner(s.id)) return ctx.end(403, { v: 1, err: 'owner_only' });
    const rec = store.get(b.id); if (!rec) return ctx.end(404, { v: 1, err: 'not_found' });
    if (isAdmin(b.id)) return ctx.end(400, { v: 1, err: 'already' });
    if (store.banOf(b.id)) return ctx.end(400, { v: 1, err: 'banned' });
    ROSTER.set(b.id, { id: b.id, by: s.id, at: now() }); await saveRoster();
    const pages = wake(b.id);       // its open pages read /api/me again: the ADMIN button appears
    await log(s, 'promote', rec, { pages });
    return ctx.end(200, { v: 1, ok: 1, pages, ...extra });
  }
  async function demote(ctx, s, extra) {
    const b = await action(ctx, s, ['id']); if (!b) return;
    if (!isOwner(s.id)) return ctx.end(403, { v: 1, err: 'owner_only' });
    if (isOwner(b.id)) return ctx.end(400, { v: 1, err: 'is_owner' });       // never: FZ_ADMINS only
    const rec = store.get(b.id);
    if (!ROSTER.has(b.id)) return ctx.end(rec ? 400 : 404, { v: 1, err: rec ? 'not_admin' : 'not_found' });
    const e = ROSTER.get(b.id); ROSTER.delete(b.id); await saveRoster();
    const pages = wake(b.id);       // its ADMIN button goes; every admin route already refuses it
    await log(s, 'demote', rec || { id: b.id, pseudo: null }, { pages, named: e ? { by: e.by, at: e.at } : null });
    return ctx.end(200, { v: 1, ok: 1, pages, ...extra });
  }

  /* ---------- [admin-live] live control and maintenance ---------- */
  const liveB = new Map();
  function liveAllow(id) { const t = now(); let e = liveB.get(id); if (!e) liveB.set(id, e = { n: 12, at: t }); e.n = Math.min(12, e.n + (t - e.at) / 1000 * 4); e.at = t; if (e.n < 1) return false; e.n -= 1; return true; }
  async function liveCmd(ctx, s, extra) {
    if (!liveAllow(s.id)) { ctx.req.resume(); return ctx.end(429, { v: 1, err: 'rate_limited' }, { 'Retry-After': '1' }); }
    const b = await body(ctx, 2048); if (b === null) return;
    const bad = shape(b, ['op'], ['code', 'id', 'reason', 'text', 'all', 'team', 'at']); if (bad) return ctx.end(400, { v: 1, err: 'schema', path: bad });
    const L = Live(); if (!L) return ctx.end(503, { v: 1, err: 'live_off' });
    const r = L.command(s, b);
    if (r.log) await log(s, r.log.action, r.log.target, r.log.details);
    return ctx.end(r.status, { v: 1, ...r.j, ...extra });
  }
  function maintView(ctx, s, extra) { ctx.req.resume(); const M = Maint(); if (!M) return ctx.end(503, { v: 1, err: 'maint_off' }); return ctx.end(200, { v: 1, maint: M.view(), ...extra }); }
  async function maintCmd(ctx, s, extra) {
    if (!allowAcct(s.id)) { ctx.req.resume(); return ctx.end(429, { v: 1, err: 'rate_limited' }, { 'Retry-After': '3' }); }
    const b = await body(ctx, 2048); if (b === null) return;
    const bad = shape(b, ['op'], ['notice', 'dur', 'msg']); if (bad) return ctx.end(400, { v: 1, err: 'schema', path: bad });
    const M = Maint(); if (!M) return ctx.end(503, { v: 1, err: 'maint_off' });
    const target = { id: null, pseudo: 'Maintenance' };
    if (b.op === 'start') {
      const msg = b.msg === undefined || b.msg === '' ? '' : cleanReason(b.msg); if (msg === null) return ctx.end(400, { v: 1, err: 'schema', path: 'msg' });
      const e = M.start({ notice: b.notice, dur: b.dur, msg, by: s.id, byPseudo: s.rec.pseudo });
      if (e) return ctx.end(e === 'already' ? 409 : 400, e === 'already' ? { v: 1, err: 'already' } : { v: 1, err: 'schema', path: e });
      const v = M.view(); await log(s, 'maint_start', target, { notice: b.notice, dur: b.dur, msg, zeroAt: v.zeroAt, until: v.until, id: v.id });
    } else if (b.op === 'end') {
      const was = M.view(); if (!M.end(s.id)) return ctx.end(409, { v: 1, err: 'not_active' });
      await log(s, 'maint_end', target, { id: was.id, phase: was.phase });
    } else if (b.op === 'extend') {
      const e = M.extend(b.dur); if (e) return ctx.end(e === 'off' ? 409 : 400, e === 'off' ? { v: 1, err: 'not_active' } : { v: 1, err: 'schema', path: 'dur' });
      await log(s, 'maint_extend', target, { dur: b.dur, until: M.view().until });
    } else return ctx.end(400, { v: 1, err: 'schema', path: 'op' });
    return ctx.end(200, { v: 1, maint: M.view(), ...extra });
  }
  /** A log line on behalf of an admin account from another server module (the spectator socket of admin-live.js). */
  function logAs(id, action, rec, details) { return log({ id, rec: { pseudo: pseudoOf(id) } }, action, rec, details); }

  const routes = {
    'POST /api/admin/live': ['adm', gate(liveCmd)], 'GET /api/admin/maint': ['read', gate(maintView)], 'POST /api/admin/maint': ['write', gate(maintCmd)],
    'GET /api/admin/admins': ['read', gate(admins)], 'POST /api/admin/promote': ['write', gate(promote)], 'POST /api/admin/demote': ['write', gate(demote)],
    'GET /api/admin/accounts': ['read', gate(search)], 'GET /api/admin/account': ['read', gate(detail)], 'GET /api/admin/online': ['read', gate(online)], 'GET /api/admin/log': ['read', gate(logView)],
    'POST /api/admin/ban': ['write', gate(ban)], 'POST /api/admin/unban': ['write', gate(unban)], 'POST /api/admin/kick': ['write', gate(kick)],
    'POST /api/admin/edit': ['write', gate(edit)],
  };
  return { isAdmin, isOwner, routes, closeAccount, adjust, logAs, logSys, gate, pseudoOf, count: ADMINS.size, get rosterSize() { return ROSTER.size; } };
}

module.exports = { createAdmin, parseAdmins, cleanReason, DUR, FIELDS };
