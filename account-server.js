'use strict';
/* FRONT ZÉRO — player accounts, HTTP side (server). Required by server/server.js; without this file the server runs as before.
   Sign-in with Google (auth-google.js) -> our own session token (account-store.js), sent back by the page as "Authorization: Bearer <token>".
   The page and this server are on different sites: no cookies, CORS limited to FZ_ORIGINS (plus same host); anything else -> 403.
   Routes (JSON in and out, "Cache-Control: no-store"):
     POST   /api/auth/google  {credential}                 -> {tok, exp, pseudo, rev}  (known account)   | {need:'pseudo', ticket, exp}  (new)
     POST   /api/auth/pseudo  {ticket, pseudo, profile?}   -> 201 {tok, exp, pseudo, rev}   (creates the account; profile = the guest progress)
     GET    /api/auth/pseudo?p=<pseudo>                    -> {ok} | {ok:false, why}       (availability, for the form)
     POST   /api/auth/logout                               -> {ok}   (ends this session)
     GET    /api/me                                        -> {pseudo, rev, updated, created, profile, adj}
     PUT    /api/me           {base, profile}              -> {rev, updated} | 409 {err:'conflict', rev, profile, adj, pseudo}
     GET    /api/avatars?p=<pseudo>,<pseudo>...            -> {av: {pseudo: avatar id | null}}   (public: the lobby shows the players' pictures; at most 24)
     GET    /api/me/live?rev=<n>&e=<ms>                    -> {wake: 1, rev, e} at once when an adjustment newer than revision n exists, or an
                                                              account event newer than e (admin rights given / taken), else held up to 25 s then
                                                              {wake: 0, rev, e}; a ban answers the held request 403 {err:'banned', until, reason}
     GET    /api/bans/check?key=<key>                      -> {active, until, reason}   (public: a device marked by a total ban asks whether it still runs)
     DELETE /api/account                                   -> {deleted:1}   (record and every session)
     GET    /api/account/export                            -> everything kept about this account, as a JSON file
     POST   /api/contact      {topic, message, reply?}     -> 201 {ok}   (the legal pages' contact form; no account needed)
   Contact messages: <data dir>/contact/<time>-<random>.json, no address kept, deleted after 12 months; read them on the host
   (Render: Shell tab, `ls /var/data/contact`, `cat /var/data/contact/<file>`).
   A rotated session comes back as {session:{tok, exp}} on any authenticated answer.
   Every body is checked against a fixed schema: unknown fields, wrong types, oversized bodies are refused (400 / 413 / 415).
   Rate limits per address (and per account for writes). Env: FZ_GOOGLE_CLIENT_ID (public), FZ_DATA_DIR, FZ_AUTH_TEST_JWKS (tests only),
   FZ_ACCOUNTS_PER_IP (tests only: new accounts per address per day, default 10).
   WebSocket: onJoinMsg(p, m) reads an optional m.acct (session token) on create / join / quick: valid -> the room shows the account
   pseudo instead of the free name; the token is removed from the message at once. A guest whose free name is a registered pseudo is shown
   as "~name". Older clients send no acct and play exactly as before.
   Admin (admin-server.js, env FZ_ADMINS = account ids): /api/admin/* routes, GET /api/me adds admin:true for those accounts only.
   Suspended account (record field ban, set by an admin; ends by itself at ban.until, null = permanent): Google sign-in, pseudo creation and
   every call with its session -> 403 {err:'banned', until, reason}; the session is kept, not rotated, usable again once the ban is over.
   On the game socket, onJoinMsg answers {t:'error', code:'banned', until, reason} itself and returns false: server.js drops the message.
   Adjustments (adj, account-store.js serverUpdate): server-driven changes (admin edits; next: season rewards, Éclats bought on another device) that
   every device applies once at its next sync, even when it lowers a value (account-sync.js). They ride on GET /api/me and on the 409 of PUT /api/me.
   Profile picture: profile.av must be an id of avatar-data.js (the game's own set), avOwned only such ids; anything else is refused (400 schema).
   Live (GET /api/me/live): every signed-in page keeps one request waiting here (a long poll: plain HTTP, no game socket needed, menu, lobby or match).
   An admin edit or a ban answers it at once (wake): the page pulls /api/me and applies the adjustments, or shows the suspension, within a second.
   Ordinary saves of the player's other devices do not wake it (only adjustments do), so two devices never wake each other in a loop. The request's
   rev also acknowledges the adjustments up to it (the device has merged them). In memory only: one server instance (Render), nothing to clean on disk.
   Total ban (total-ban.js, admin-server.js « Bannissement total »): every refusal about that account carries total: 1 and the ban's key, so the page
   marks the device; Google sign-in and account creation with its Google identity are refused; its recent addresses (salted hashes, recorded here
   by noteIp on authenticated calls, sign-in and the game socket) are refused on the API and for online play ({ipban: 1}, no reason, no mark), except
   for admin sessions. The contact form and /api/bans/check stay open.
   [admin-live] Google sign-in from such an address checks the address after the token: only the Google identity of an admin account signs in there
   (« même box »: the owner keeps his network); new accounts are refused there. Guests (guest-admin.js): create / join / quick without a session read
   m.gid (a random device id); a banned guest device is refused with total + key (the page marks it), then the address is checked as before.
   [front-classement] Exclusive items (exclusive-data.js): PUT /api/me and a new account's guest profile lose every exclusive id the account was
   not granted (account-store.js excl): owned lists, worn outfit, worn finishes, picture; stripped, never refused (a device keeps its copy, the
   game server shows the default to others anyway: exclOk). GET /api/me adds excl (granted ids) and title. The season ranking, the front
   identity link, the titles and the admin Front tab are front-rank.js routes (api.front: the living front of server.js).
   [paiement-reel] The Éclats wallet is the server's (wallet-server.js, built by pay-server.js): PUT /api/me and a new account's guest profile lose every
   premium id (sold for Éclats) the wallet does not own, like the exclusive ids; exclOk also hides an unowned premium item online (TEST_UNLOCK_ALL off).
   The export lists the wallet (purchases with their consent, premium items, history). api.payFetch: tests only (a fake Stripe).
   [ventes] ADMIN › VENTES (sales-server.js, owners only): GET /api/admin/sales, POST /api/admin/sales/rate, GET /api/admin/sales/csv; built after
   pay-server.js, whose hooks tell it each new sale and each refund / dispute. */

const crypto = require('crypto'), fs = require('fs'), path = require('path');
const { fromEnv } = require('./auth-google.js');
const { createAccountStore, dataDir, checkPseudo, writeAtomic, PSEUDO_RE } = require('./account-store.js');
let AVATARS = new Set();       // avatar-data.js: the only profile pictures a profile may hold (without the file: none is accepted)
try { AVATARS = new Set(require('./avatar-data.js').IDS); } catch (e) { console.warn('[accounts] avatar list unavailable, profile pictures refused:', e.message); }
let EX = null; try { EX = require('./exclusive-data.js'); } catch (e) { console.warn('[accounts] exclusive items list unavailable:', e.message); }
/** [front-classement] The profile without the exclusive ids this account does not own (has(id) -> owned). A new object; the rest untouched. */
function stripExcl(p, has) {
  if (!EX || !isObjP(p)) return p;
  const bad = id => typeof id === 'string' && EX.isExclusive(id) && !has(id), out = { ...p };
  for (const k of ['outfits', 'avOwned']) if (Array.isArray(out[k])) out[k] = out[k].filter(x => !bad(x));
  for (const k of ['outfit', 'av']) if (bad(out[k])) delete out[k];
  if (isObjP(out.cos)) {
    const c = { ...out.cos };
    for (const k of ['fin', 'out']) if (Array.isArray(c[k])) c[k] = c[k].filter(x => !bad(x));
    if (bad(c.outfit)) c.outfit = null;
    if (isObjP(c.w)) { const w = {}; for (const k of Object.keys(c.w)) if (!bad(c.w[k])) w[k] = c.w[k]; c.w = w; }
    out.cos = c;
  }
  return out;
}
function isObjP(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }

const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
let BanMod = null; try { BanMod = require('./total-ban.js'); } catch (e) { console.warn('[accounts] total bans unavailable:', e.message); }
const sha256 = s => crypto.createHash('sha256').update(s).digest('hex');

/* ---------- the profile schema (what a client may store) ---------- */
const ID = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,47}$/, KEY = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,31}$/, BAD_KEYS = new Set(['__proto__', 'constructor', 'prototype', 'toString', 'valueOf', 'hasOwnProperty']);
const int = (lo, hi) => ({ t: 'int', lo, hi });
const ids = max => ({ t: 'ids', max });
const SCHEMA = {
  cr: int(0, 1e9), xp: int(0, 1e10),
  weapons: ids(200), outfits: ids(200),
  primary: { t: 'id' }, secondary: { t: 'id' }, gear: { t: 'id' }, outfit: { t: 'id' }, cls: { t: 'id' }, name: { t: 'str', max: 16 },
  att: { t: 'map', max: 120, of: ids(8) },
  wstats: { t: 'map', max: 120, of: { t: 'obj', fields: { xp: int(0, 1e10), kills: int(0, 1e9), heads: int(0, 1e9), wins: int(0, 1e9) } } },
  seenLevel: int(1, 1e6),
  nb: int(0, 10),                                                        // [eco2] new-recruit boost: completed boosted matches (x2 credits for the first 10)
  gx: { t: 'obj', fields: { L: { t: 'id' }, T: { t: 'id' }, M: { t: 'id' } } },
  gxOwned: ids(100),
  cos: { t: 'obj', fields: { fin: ids(400), out: ids(200), w: { t: 'map', max: 120, of: { t: 'id' } }, outfit: { t: 'id', nullable: true }, tx: { t: 'strs', max: 24, len: 40 } } },
  attOwned: ids(60),                                                     // accessories bought with credits (profile.js attOwned)
  av: { t: 'id', in: AVATARS }, avOwned: { t: 'ids', max: 64, in: AVATARS },       // profile picture and the locked ones owned (avatar-data.js ids only)
  rep: { t: 'obj', fields: { ec: int(0, 1e9), pt: int(0, 999), pp: int(0, 1), sd: int(0, 7) } },       // what the last device saw of its local-only progress (Éclats, pass tier, officer, login streak): shown to admins, never trusted
};
const PROFILE = { t: 'obj', fields: SCHEMA };
/** -> { value } or { path } (where it went wrong). Builds a fresh object with only known fields. */
function check(spec, v, at) {
  switch (spec.t) {
    case 'int': return Number.isInteger(v) && v >= spec.lo && v <= spec.hi ? { value: v } : { path: at };
    case 'id': if (v === null && spec.nullable) return { value: null }; return typeof v === 'string' && ID.test(v) && (!spec.in || spec.in.has(v)) ? { value: v } : { path: at };
    case 'str': return typeof v === 'string' && v.length <= spec.max && !/[\u0000-\u001f\u007f<>&"'`\\]/.test(v) ? { value: v } : { path: at };
    case 'ids': {
      if (!Array.isArray(v) || v.length > spec.max) return { path: at };
      for (let i = 0; i < v.length; i++) if (typeof v[i] !== 'string' || !ID.test(v[i]) || (spec.in && !spec.in.has(v[i]))) return { path: `${at}[${i}]` };
      return { value: [...new Set(v)] };
    }
    case 'strs': {
      if (!Array.isArray(v) || v.length > spec.max) return { path: at };
      for (let i = 0; i < v.length; i++) if (typeof v[i] !== 'string' || v[i].length > spec.len || /[^\x20-\x7e]/.test(v[i])) return { path: `${at}[${i}]` };
      return { value: v.slice() };
    }
    case 'map': {
      if (!isObj(v)) return { path: at };
      const keys = Object.keys(v); if (keys.length > spec.max) return { path: at };
      const out = {};
      for (const k of keys) { if (!KEY.test(k) || BAD_KEYS.has(k)) return { path: `${at}.${k.slice(0, 40)}` }; const r = check(spec.of, v[k], `${at}.${k}`); if (r.path) return r; out[k] = r.value; }
      return { value: out };
    }
    case 'obj': {
      if (!isObj(v)) return { path: at };
      const out = {};
      for (const k of Object.keys(v)) { if (!own(spec.fields, k)) return { path: `${at}.${k.slice(0, 40)}`, unknown: true }; const r = check(spec.fields[k], v[k], `${at}.${k}`); if (r.path) return r; out[k] = r.value; }
      return { value: out };
    }
    default: return { path: at };
  }
}
const checkProfile = v => check(PROFILE, v, 'profile');
/** A request body: exactly these keys (optional ones may be absent). */
function shape(body, required, optional = []) {
  if (!isObj(body)) return 'body';
  for (const k of Object.keys(body)) if (!required.includes(k) && !optional.includes(k)) return 'unknown:' + k.slice(0, 40);
  for (const k of required) if (!own(body, k)) return 'missing:' + k;
  return null;
}

/* ---------- the module ---------- */
function createAccounts(api = {}) {
  const env = api.env || process.env, ORIGINS = api.ORIGINS || new Set(), TRUST_PROXY = !!api.TRUST_PROXY, now = api.now || Date.now;
  const auth = api.auth || fromEnv(env);
  let store = null;
  try { store = api.store || createAccountStore({ dir: dataDir(env), now }); }
  catch (e) { console.error('[accounts] store unavailable, accounts are off:', e.message); }
  console.log(`[accounts] sign-in: ${auth.mode}${auth.clientId ? ' (' + auth.clientId.slice(0, 12) + '…)' : ''}; store: ${store ? store.dir + ', ' + store.size + ' account(s)' : 'OFF'}`);
  const PER_IP_DAY = Math.max(1, Number(env.FZ_ACCOUNTS_PER_IP) || 10);

  // upkeep: expired sessions, tickets, replayed ID tokens, rate buckets; inactive accounts once a day
  const tickets = new Map(), jtis = new Map(), byIp = new Map(), newPerIp = new Map(), byAcct = new Map();
  const sweep = setInterval(() => {
    const t = now();
    for (const [k, v] of tickets) if (v.exp <= t) tickets.delete(k);
    for (const [k, v] of jtis) if (v <= t) jtis.delete(k);
    for (const [k, v] of byIp) if (t - v.seen > 600e3) byIp.delete(k);
    for (const [k, v] of byAcct) if (t - v.at > 600e3) byAcct.delete(k);
    for (const [k, v] of newPerIp) if (t - v.at > 864e5) newPerIp.delete(k);
  }, 60e3); sweep.unref();
  if (store) { const p = () => store.purge().catch(e => console.error('[accounts] upkeep', e.message)); setTimeout(p, 60e3).unref(); setInterval(p, 864e5).unref(); }
  let Bans = null;       // total bans (total-ban.js): Google identities and addresses, on the data disk
  if (store && BanMod) { try { Bans = BanMod.createBanList({ dir: store.dir, now }); const p = () => Bans.purge(); setInterval(p, 864e5).unref(); console.log(`[accounts] total bans: ${Bans.size} running`); } catch (e) { Bans = null; console.error('[accounts] total bans unavailable:', e.message); } }
  const ipBan = ip => (Bans && store ? Bans.byIph(store.ipHash(ip)) : null);
  /** A request or a socket of an admin account is never refused for its address (the owner may share a network with a banned player). */
  const adminTok = tok => { const pk = tok ? store.peekSession(tok) : null; return !!(pk && Admin && Admin.isAdmin(pk.id)); };

  function bucket(map, key, rate, cap) {
    const t = now(); let e = map.get(key); if (!e) map.set(key, e = {});
    e.seen = t; const b = e.b || (e.b = { n: cap, at: t });
    b.n = Math.min(cap, b.n + (t - b.at) / 1000 * rate); b.at = t;
    if (b.n < 1) return false; b.n -= 1; return true;
  }
  const allow = (ip, kind) => { const [rate, cap] = { auth: [0.1, 6], write: [0.5, 10], read: [1, 12], contact: [1 / 120, 3], live: [0.5, 10], adm: [5, 30], mail: [0.5, 10] }[kind]; return bucket(byIp, kind + '|' + ip, rate, cap); };       // [mails] « mail »: the e-mail routes' own bucket, so they never take a token from the game's reads and writes
  const allowAcct = id => { const t = now(); let e = byAcct.get(id); if (!e) byAcct.set(id, e = { n: 6, at: t }); e.n = Math.min(6, e.n + (t - e.at) / 1000 * 0.5); e.at = t; if (e.n < 1) return false; e.n -= 1; return true; };

  function originOk(req) {
    const origin = req.headers.origin; if (origin === undefined) return { ok: true, allow: null };       // not a browser page: no CORS header needed
    const o = String(origin).toLowerCase().replace(/\/$/, '');
    let same = false; try { same = new URL(o).host === String(req.headers.host || '').toLowerCase(); } catch { /* "null" or garbage */ }
    if (!ORIGINS.size) return { ok: true, allow: String(origin) };       // LAN / local work: any page
    return same || ORIGINS.has(o) ? { ok: true, allow: String(origin) } : { ok: false };
  }
  function readBody(req, max) {
    return new Promise(resolve => {
      const ct = String(req.headers['content-type'] || '');
      if (!/^application\/json(\s*;|$)/i.test(ct)) { req.resume(); return resolve({ code: 415 }); }
      const len = Number(req.headers['content-length']); if (len > max) { req.resume(); return resolve({ code: 413 }); }
      const chunks = []; let size = 0, done = false;
      const finish = r => { if (done) return; done = true; clearTimeout(timer); resolve(r); };
      const timer = setTimeout(() => { finish({ code: 408 }); req.destroy(); }, 8000);
      req.on('data', d => { if (done) return; size += d.length; if (size > max) { finish({ code: 413 }); req.resume(); return; } chunks.push(d); });
      req.on('error', () => finish({ code: 400 }));
      req.on('end', () => { if (done) return; let v; try { v = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { return finish({ code: 400, err: 'bad_json' }); } finish({ body: v }); });
    });
  }
  const bearer = req => { const m = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(String(req.headers.authorization || '')); return m ? m[1] : null; };

  /** -> true when the request was one of ours (answered or being answered). */
  function http(req, res) {
    const url = String(req.url || '');
    if (url.startsWith('/mail/')) { if (!Mail) return false; const mip = (TRUST_PROXY ? String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() : '') || (req.socket && req.socket.remoteAddress) || '?'; return Mail.page(req, res, mip, allow); }       // [mails] the unsubscribe page (a top-level page or a mail app's one-click POST: no Origin check)
    if (!url.startsWith('/api/auth/') && !url.startsWith('/api/me') && !url.startsWith('/api/account') && !url.startsWith('/api/contact') && !url.startsWith('/api/admin/') && !url.startsWith('/api/pay/') && !url.startsWith('/api/avatars') && !url.startsWith('/api/bans/') && !url.startsWith('/api/front/rank') && !url.startsWith('/api/front/link') && !url.startsWith('/api/titles') && !url.startsWith('/api/mail/')) return false;
    let u; try { u = new URL(url, 'http://x'); } catch { return false; }
    const route = u.pathname;
    if (!['/api/auth/google', '/api/auth/pseudo', '/api/auth/logout', '/api/me', '/api/me/live', '/api/me/titles', '/api/account', '/api/account/export', '/api/contact', '/api/avatars', '/api/bans/check', '/api/front/rank', '/api/front/rank/me', '/api/front/link', '/api/titles', '/api/me/mail', '/api/me/mail/google', '/api/mail/info'].includes(route)) {
      if (route !== '/api/me' && !route.startsWith('/api/auth/') && !route.startsWith('/api/account') && !route.startsWith('/api/admin/') && !route.startsWith('/api/pay/')) return false;       // e.g. /api/members or /api/contacts: not ours
    }
    const o = originOk(req);
    const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', Vary: 'Origin' };
    if (o.allow) headers['Access-Control-Allow-Origin'] = o.allow;
    let sent = false;
    const end = (code, obj, extra) => { if (sent) return; sent = true; try { res.writeHead(code, { ...headers, ...(extra || null) }); res.end(obj === undefined ? undefined : JSON.stringify(obj)); } catch { /* client gone */ } };
    if (!o.ok) { end(403, { err: 'origin' }); req.resume(); return true; }
    if (route === '/api/pay/webhook') { if (!Pay) { req.resume(); end(404, { err: 'not_found' }); } else Pay.webhook(req, res); return true; }       // Stripe -> server: raw signed body (pay-server.js)
    if (req.method === 'OPTIONS') { end(204, undefined, { 'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Max-Age': '600' }); return true; }
    const fwd = TRUST_PROXY ? String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() : '';
    const ip = fwd || (req.socket && req.socket.remoteAddress) || '?';
    const routes = {
      'POST /api/auth/google': ['auth', authGoogle], 'POST /api/auth/pseudo': ['auth', createAccount], 'GET /api/auth/pseudo': ['read', pseudoFree],
      'POST /api/auth/logout': ['write', logout], 'GET /api/me': ['read', getMe], 'PUT /api/me': ['write', putMe], 'GET /api/me/live': ['live', live],
      'DELETE /api/account': ['write', del], 'GET /api/account/export': ['read', exportData], 'POST /api/contact': ['contact', contact], 'GET /api/avatars': ['read', avatars], 'GET /api/bans/check': ['read', banCheck],
      ...(Admin ? Admin.routes : null),       // /api/admin/* (admin-server.js)
      ...(Pay ? Pay.routes : null),       // /api/pay/* (pay-server.js: Stripe Checkout, Éclats)
      ...(Rank ? Rank.routes : null),       // [front-classement] /api/front/rank, /api/front/link, titles, /api/admin/front (front-rank.js)
      ...(Guests ? Guests.routes : null),       // [admin-live] /api/admin/guests, /api/admin/guest/*, /api/admin/bans (guest-admin.js)
      ...(Sales ? Sales.routes : null),       // [ventes] /api/admin/sales, /api/admin/sales/rate, /api/admin/sales/csv (sales-server.js, owners only)
      ...(Mail ? Mail.routes : null),       // [mails] /api/mail/info, /api/me/mail, /api/me/mail/google, /api/admin/mail* (mail-server.js)
    };
    const r = routes[req.method + ' ' + route];
    if (!r) { const known = Object.keys(routes).filter(k => k.endsWith(' ' + route)).map(k => k.split(' ')[0]); req.resume(); end(known.length ? 405 : 404, { err: known.length ? 'method' : 'not_found' }, known.length ? { Allow: known.join(', ') + ', OPTIONS' } : null); return true; }
    if (r[1] !== contact && (!store || (r[1] !== pseudoFree && auth.mode === 'off' && (route === '/api/auth/google' || route === '/api/auth/pseudo')))) { req.resume(); end(503, { err: 'accounts_off' }); return true; }
    if (!allow(ip, r[0])) { req.resume(); end(429, { err: 'rate_limited' }, { 'Retry-After': '5' }); return true; }
    if (r[1] !== contact && r[1] !== banCheck && r[1] !== authGoogle) { const e = ipBan(ip); if (e && !adminTok(bearer(req))) { req.resume(); end(403, { v: 1, err: 'banned', until: e.until, reason: '', ipban: 1 }); return true; } }       // an address of a total ban
    Promise.resolve().then(() => r[1]({ req, res, ip, u, end })).catch(e => { console.error('[accounts] route error', route, e && e.message); end(500, { err: 'server_error' }); });
    return true;
  }
  const withSession = (ctx, fn, rotate = true) => {       // rotate: false where the answer cannot carry a new token (export file, deletion)
    const tok = bearer(ctx.req); if (!tok) { ctx.req.resume(); return ctx.end(401, { err: 'auth' }); }
    const pk = store.peekSession(tok), ban = pk ? store.banOf(pk.id) : null;       // suspended: refused before the session is touched (kept, not rotated)
    if (ban) { ctx.req.resume(); return ctx.end(403, banned(ban)); }
    const s = store.useSession(tok, { rotate }); if (!s) { ctx.req.resume(); return ctx.end(401, { err: 'auth' }); }
    try { store.noteIp(s.id, ctx.ip); } catch { /* a nicety */ }
    return fn(s, s.rotated ? { session: s.rotated } : null, tok);
  };
  async function body(ctx, max) {
    const b = await readBody(ctx.req, max);
    if (b.code) { ctx.end(b.code, { err: b.err || ({ 400: 'bad_body', 408: 'timeout', 413: 'too_large', 415: 'json_only' })[b.code] }, b.code === 413 ? { Connection: 'close' } : null); return null; }
    return b.body;
  }
  const banned = ban => ({ v: 1, err: 'banned', until: ban.until, reason: ban.reason, ...(ban.total ? { total: 1, key: ban.key } : null) });       // what a suspended player is told (never who banned); total: the page marks the device
  const banOfSub = sh => { const id = store.findBySub(sh); return id ? store.banOf(id) : null; };

  /* ---------- admin (admin-server.js; FZ_ADMINS). Without the file: no admin, bans already set are still enforced here. ---------- */
  let Admin = null;
  if (store) { try { Admin = require('./admin-server.js').createAdmin({ env, store, now, rooms: api.rooms, sockets: api.sockets, send: api.send, leave: api.leave, shape, bearer, withSession, body, allowAcct, checkProfile, AVATARS, wake: (id, ban) => wake(id, ban), bans: Bans, live: api.live, maint: api.maint, revoked: (id, ids) => revoked(id, ids) }); } catch (e) { Admin = null; console.warn('[accounts] admin tools unavailable:', e.message); } }
  /* ---------- [admin-live] guests (guest-admin.js): the players without an account, for the admins (INVITÉS). Without it: guests as before. ---------- */
  let Guests = null;
  if (store && Admin) { try { Guests = require('./guest-admin.js').createGuests({ env, store, now, bans: Bans, sockets: api.sockets, send: api.send, leave: api.leave, sendRoom: api.sendRoom, sendScore: api.sendScore, gate: Admin.gate, logAs: Admin.logAs, pseudoOf: Admin.pseudoOf, isAdmin: id => Admin.isAdmin(id), body, shape, allowAcct, writeAtomic }); } catch (e) { Guests = null; console.warn('[accounts] guests unavailable:', e.message); } }
  /* ---------- [mails] player e-mails (mail-server.js; FZ_MAIL_PASS). Off or missing: no address kept, no mail, everything else as before. ---------- */
  let Mail = null;
  if (store) { try { Mail = require('./mail-server.js').createMail({ env, store, now, front: api.front, Admin, auth, withSession, body, shape, allowAcct }); } catch (e) { Mail = null; console.warn('[accounts] mails unavailable:', e.message); } }
  /* ---------- payments (pay-server.js; FZ_STRIPE_SECRET). Without the file or the key: no payment, nothing else changes. ---------- */
  let Pay = null;
  if (store) { try { Pay = require('./pay-server.js').createPay({ env, store, now, shape, withSession, body, allowAcct, isAdmin: id => !!(Admin && Admin.isOwner && Admin.isOwner(id)), isStaff: id => !!(Admin && Admin.isAdmin(id)), fetch: api.payFetch, mail: () => Mail /* [mails] */ }); } catch (e) { Pay = null; console.warn('[accounts] payments unavailable:', e.message); } }
  /* ---------- [ventes] ADMIN › VENTES (sales-server.js, owners only): sales, Stripe fees, URSSAF estimate, totals, CSV. Without it: no tab. ---------- */
  let Sales = null;
  if (store && Admin) { try { Sales = require('./sales-server.js').createSales({ env, store, now, Admin, Pay, body, shape, allowAcct, writeAtomic }); } catch (e) { Sales = null; console.warn('[accounts] sales tab unavailable:', e.message); } }
  /* ---------- [front-classement] season ranking, top-3 rewards, titles (front-rank.js; api.front: the living front). Without it: no ranking. ---------- */
  let Rank = null;
  if (store && api.front) { try { Rank = require('./front-rank.js').createRank({ env, store, now, front: api.front, Admin, withSession, body, shape, allowAcct, writeAtomic }); } catch (e) { Rank = null; console.warn('[accounts] front ranking unavailable:', e.message); } }

  /* ---------- routes ---------- */
  async function authGoogle(ctx) {
    const b = await body(ctx, 8192); if (b === null) return;
    const bad = shape(b, ['credential']); if (bad) return ctx.end(400, { err: 'schema', path: bad });
    let claims; try { claims = await auth.verifier.verify(b.credential); } catch (e) { return ctx.end(401, { err: 'bad_token', why: e && e.code ? e.code : 'error' }); }
    if (claims.jti) { if (jtis.has(claims.jti)) return ctx.end(401, { err: 'bad_token', why: 'replay' }); if (jtis.size < 100000) jtis.set(claims.jti, claims.exp * 1000 + 120e3); }
    const sh = store.subHash(claims.sub);
    { const tb = Bans && Bans.bySub(sh); if (tb) return ctx.end(403, banned({ until: tb.until, reason: tb.reason, total: true, key: tb.key })); }       // total ban: this Google identity, even with its account deleted
    { const ban = banOfSub(sh); if (ban) return ctx.end(403, banned(ban)); }       // suspended account: no new session
    { const ib = ipBan(ctx.ip), mine = ib ? store.findBySub(sh) : null; if (ib && !(mine && Admin && Admin.isAdmin(mine))) return ctx.end(403, { v: 1, err: 'banned', until: ib.until, reason: '', ipban: 1 }); }       // [admin-live] an address of a total ban: only an admin's own Google identity signs in there
    const s = store.signIn(sh);
    if (s) { try { store.noteIp(s.rec.id, ctx.ip); } catch { /* a nicety */ } try { if (Mail) Mail.onGoogle(s.rec.id, claims, ctx.req.headers['accept-language']); } catch (e) { console.error('[accounts] mail address:', e && e.message); } /* [mails] the verified Google address, kept only when mails are on */ await s.saved; return ctx.end(200, { v: 1, tok: s.session.tok, exp: s.session.exp, pseudo: s.rec.pseudo, rev: s.rec.rev }); }
    const ticket = crypto.randomBytes(32).toString('base64url'), exp = now() + 10 * 60e3;
    tickets.set(sha256(ticket), { sh, exp, ...(Mail && Mail.capturing && claims.email_verified && claims.email ? { em: claims.email, lg: String(ctx.req.headers['accept-language'] || '').slice(0, 200) } : null) });       // [mails] em: in memory, for the account about to be made (10 min at most)
    return ctx.end(200, { v: 1, need: 'pseudo', ticket, exp });
  }
  function pseudoFree(ctx) {
    const p = ctx.u.searchParams.get('p') || '';
    const why = checkPseudo(p) || (store.pseudoTaken(p) ? 'taken' : null);
    ctx.end(200, why ? { v: 1, ok: false, why } : { v: 1, ok: true });
  }
  async function createAccount(ctx) {
    const b = await body(ctx, 72 * 1024); if (b === null) return;
    const bad = shape(b, ['ticket', 'pseudo'], ['profile']); if (bad) return ctx.end(400, { err: 'schema', path: bad });
    const tk = typeof b.ticket === 'string' && /^[A-Za-z0-9_-]{43}$/.test(b.ticket) ? tickets.get(sha256(b.ticket)) : null;
    if (!tk || tk.exp <= now()) return ctx.end(401, { err: 'ticket' });
    { const tb = Bans && Bans.bySub(tk.sh); if (tb) { tickets.delete(sha256(b.ticket)); return ctx.end(403, banned({ until: tb.until, reason: tb.reason, total: true, key: tb.key })); } }
    { const ban = banOfSub(tk.sh); if (ban) { tickets.delete(sha256(b.ticket)); return ctx.end(403, banned(ban)); } }       // an account made meanwhile (another tab) and suspended since
    const why = checkPseudo(b.pseudo); if (why) return ctx.end(400, { err: 'pseudo', why });
    if (store.pseudoTaken(b.pseudo)) return ctx.end(409, { err: 'pseudo', why: 'taken' });
    let profile = null;
    if (own(b, 'profile') && b.profile !== null) { const c = checkProfile(b.profile); if (c.path) return ctx.end(400, { err: 'schema', path: c.path }); profile = stripExcl(c.value, () => false); }       // a guest owns no exclusive item
    const existing = store.signIn(tk.sh);       // signed up meanwhile (another tab): just sign in
    if (existing) { tickets.delete(sha256(b.ticket)); await existing.saved; return ctx.end(200, { v: 1, tok: existing.session.tok, exp: existing.session.exp, pseudo: existing.rec.pseudo, rev: existing.rec.rev }); }
    const day = newPerIp.get(ctx.ip); if (day && day.n >= PER_IP_DAY && now() - day.at < 864e5) return ctx.end(429, { err: 'too_many_accounts' });
    const gw = Pay && Pay.wallet && (await Pay.wallet.isReady()) ? Pay.wallet.guestWallet(null, profile) : null;       // [paiement-reel] the guest's premium items within its cap, nothing else premium
    if (gw) profile = gw.profile;
    const r = store.create({ sh: tk.sh, pseudo: b.pseudo, profile, ...(gw ? { wallet: gw.wallet } : null) });
    if (gw && r.rec) { try { gw.log(r.rec.id); } catch { /* a log line */ } }
    if (r.err) return ctx.end(r.err === 'taken' ? 409 : 400, { err: 'pseudo', why: r.err });
    tickets.delete(sha256(b.ticket));
    try { store.noteIp(r.rec.id, ctx.ip); } catch { /* a nicety */ }
    if (day && now() - day.at < 864e5) day.n++; else newPerIp.set(ctx.ip, { n: 1, at: now() });
    await r.saved;
    try { if (Mail) Mail.signup(r.rec.id, tk.em || null, tk.lg || ctx.req.headers['accept-language']); } catch (e) { console.error('[accounts] welcome mail:', e && e.message); }       // [mails] address + one welcome mail (never blocks the account)
    return ctx.end(201, { v: 1, tok: r.session.tok, exp: r.session.exp, pseudo: r.rec.pseudo, rev: r.rec.rev });
  }
  function logout(ctx) {
    const tok = bearer(ctx.req); ctx.req.resume();
    if (tok) store.revokeSession(tok);
    ctx.end(200, { v: 1, ok: 1 });
  }
  /** The adjustments as a device sees them (never who made them). */
  const pubAdj = list => (Array.isArray(list) ? list.filter(isObj).map(a => ({ id: a.id, kind: a.kind, field: a.field, value: a.value, rev: a.rev, at: a.at, ...(typeof a.ref === 'string' ? { ref: a.ref } : null) })) : []);
  function getMe(ctx) {
    return withSession(ctx, (s, extra) => { ctx.req.resume(); ctx.end(200, { v: 1, pseudo: s.rec.pseudo, rev: s.rec.rev, updated: s.rec.updated, created: s.rec.created, profile: s.rec.profile, adj: pubAdj(s.rec.adj), ...(store.exclOf ? { excl: [...store.exclOf(s.id)], title: store.titleOf(s.id) } : null), ...(Admin && Admin.isAdmin(s.id) ? { admin: true } : null), ...extra }); });       // admin: only for FZ_ADMINS accounts, absent for everyone else
  }
  /* ---------- live: one waiting request per signed-in page ---------- */
  const waiting = new Map();       // account id -> Set of { end, timer }
  const HOLD = Math.max(1000, Number(env.FZ_LIVE_HOLD_MS) || 25000);       // FZ_LIVE_HOLD_MS: tests only
  const newAdj = (rec, rev) => Array.isArray(rec.adj) && rec.adj.some(a => isObj(a) && Number.isInteger(a.rev) && a.rev > rev);
  const evt = new Map();       // account id -> time of its last account event (wake): admin rights given or taken, a change made by the server
  function live(ctx) {
    return withSession(ctx, (s, extra) => {
      ctx.req.resume();
      const rev = Number(ctx.u.searchParams.get('rev')), eq = ctx.u.searchParams.get('e'), e = eq === null ? null : Number(eq);
      if (!Number.isInteger(rev) || rev < 0) return ctx.end(400, { v: 1, err: 'schema', path: 'rev' });
      const ev = evt.get(s.id) || 0;
      if (newAdj(s.rec, rev) || (Number.isFinite(e) && ev > e)) return ctx.end(200, { v: 1, wake: 1, rev: s.rec.rev, e: ev, ...extra });       // something happened while this page was not waiting
      store.ackAdj(s.id, rev);
      let set = waiting.get(s.id); if (!set) waiting.set(s.id, set = new Set());
      if (set.size >= 8) { const old = set.values().next().value; set.delete(old); clearTimeout(old.timer); old.end(200, { v: 1, wake: 0, rev: s.rec.rev }); }       // at most 8 pages per account
      const w = { end: (code, obj) => { clearTimeout(w.timer); set.delete(w); if (!set.size && waiting.get(s.id) === set) waiting.delete(s.id); ctx.end(code, obj); } };
      w.timer = setTimeout(() => { const r = store.get(s.id); w.end(200, { v: 1, wake: 0, rev: r ? r.rev : s.rec.rev, e: evt.get(s.id) || 0, ...extra }); }, HOLD);
      set.add(w);
      ctx.res.on('close', () => { if (set.has(w)) { clearTimeout(w.timer); set.delete(w); if (!set.size && waiting.get(s.id) === set) waiting.delete(s.id); } });
    }, false);       // never rotated here: the answer may come 25 s later, when another request may already have rotated the session
  }
  /** Answers the account's waiting pages now: an adjustment (wake) or its ban (403). -> how many pages. */
  function wake(id, ban) {
    const t = Math.max(now(), (evt.get(id) || 0) + 1); evt.set(id, t);       // a page between two requests catches it with its next one (e)
    const set = waiting.get(id); if (!set || !set.size) return 0;
    const rec = store.get(id), n = set.size;
    for (const w of [...set]) w.end(ban ? 403 : 200, ban ? banned(ban) : { v: 1, wake: 1, rev: rec ? rec.rev : 0, e: t });
    return n;
  }
  /** Public: does the total ban of this key still run? (a marked device lifts its mark when it does not) */
  function banCheck(ctx) {
    ctx.req.resume();
    const k = String(ctx.u.searchParams.get('key') || '');
    if (!BanMod || !BanMod.KEY_RE.test(k)) return ctx.end(400, { v: 1, err: 'schema', path: 'key' });
    const e = Bans && Bans.byKey(k), on = !!(e && Bans.live(e));
    return ctx.end(200, on ? { v: 1, active: true, until: e.until, reason: e.reason } : { v: 1, active: false });
  }
  const liveSweep = setInterval(() => { for (const [id, set] of waiting) if (!set.size) waiting.delete(id); }, 60e3); liveSweep.unref();
  /** Public: the profile pictures of registered pseudos (the lobby). Unknown names are simply absent (guests). */
  function avatars(ctx) {
    ctx.req.resume();
    const raw = String(ctx.u.searchParams.get('p') || ''), list = raw ? raw.split(',') : [];
    if (!list.length || list.length > 24 || raw.length > 24 * 17 || !list.every(p => PSEUDO_RE.test(p))) return ctx.end(400, { v: 1, err: 'schema', path: 'p' });
    const av = store.avatarsOf([...new Set(list)]);
    for (const k of Object.keys(av)) if (av[k] !== null && !AVATARS.has(av[k])) av[k] = null;
    return ctx.end(200, { v: 1, av });
  }
  function putMe(ctx) {
    return withSession(ctx, async (s, extra) => {
      if (!allowAcct(s.id)) { ctx.req.resume(); return ctx.end(429, { err: 'rate_limited' }, { 'Retry-After': '3' }); }
      const b = await body(ctx, 64 * 1024); if (b === null) return;
      const bad = shape(b, ['base', 'profile']); if (bad) return ctx.end(400, { err: 'schema', path: bad });
      if (!Number.isInteger(b.base) || b.base < 0) return ctx.end(400, { err: 'schema', path: 'base' });
      const c = checkProfile(b.profile); if (c.path) return ctx.end(400, { err: 'schema', path: c.path });
      let p = stripExcl(c.value, x => !!store.hasExcl && store.hasExcl(s.id, x));       // [front-classement] exclusive ids not granted: stripped
      if (Pay && Pay.wallet) p = await Pay.wallet.stripFor(s.id, p);       // [paiement-reel] premium ids the server wallet does not own: stripped (never a refusal)
      const r = store.saveProfile(s.id, p, b.base);
      if (!r) return ctx.end(401, { err: 'auth' });       // deleted meanwhile
      if (r.conflict) return ctx.end(409, { v: 1, err: 'conflict', rev: r.rev, profile: r.profile, adj: pubAdj(r.adj), pseudo: r.pseudo, ...extra });
      await r.saved;
      return ctx.end(200, { v: 1, rev: r.rev, updated: r.updated, ...extra });
    });
  }
  function del(ctx) {
    return withSession(ctx, async s => { ctx.req.resume(); try { if (Pay && Pay.plus && Pay.plus.onDelete) await Pay.plus.onDelete(s.id); } catch (e) { console.error('[accounts] FRONT+ on deletion:', e && e.message); } /* [front-plus] a running FRONT+ subscription ends at Stripe first (never blocks the deletion) */ await store.remove(s.id); ctx.end(200, { v: 1, deleted: 1 }); }, false);
  }
  function exportData(ctx) {
    return withSession(ctx, s => {
      ctx.req.resume();
      const iso = t => (Number.isFinite(t) ? new Date(t).toISOString() : null), rec = s.rec;
      const out = {
        format: 'front-zero-account-export', version: 1, exported_at: iso(now()),
        account: { pseudo: rec.pseudo, created: iso(rec.created), updated: iso(rec.updated), last_seen: iso(rec.seen), revision: rec.rev,
          google_account: { stored_as: 'salted HMAC-SHA256 of the Google account id', value: rec.sub } },
        sessions: rec.sessions.map(x => ({ created: iso(x.c), last_used: iso(x.u), expires: iso(x.r ? Math.min(x.e, x.r) : x.e) })),
        profile: rec.profile,
        recent_addresses: { stored_as: 'salted HMAC-SHA256 of the address, never the address itself; the last 6, kept 30 days; used only to enforce a total ban', count: Array.isArray(rec.ips) ? rec.ips.length : 0 },
        wallet: rec.wallet ? { eclats: rec.wallet.ec || 0, purchases: (rec.wallet.bought || []).map(b => ({ pack: b.pack, eclats: b.ec, cents: b.cents, test: !!b.test, at: iso(b.at), ...(b.cgv ? { cgv_version: b.cgv, consent_at: iso(b.cons) } : null), ...(b.rev ? { taken_back: b.rev.why, taken_back_at: iso(b.rev.at) } : null), ...(b.item ? { item: b.item } : null) /* [passe-799] the commission paid in euros */ })),
          ...(rec.wallet.v === 2 ? { premium_items: (rec.wallet.own || []).slice(), debt: rec.wallet.debt || 0, history: (rec.wallet.led || []).map(l => ({ at: iso(l.at), kind: l.k, change: l.d, balance: l.b, ...(l.i ? { item: l.i } : null) })), consents: (rec.wallet.cons || []).map(c => ({ at: iso(c.at), cgv_version: c.cgv, pack: c.pack })), ...(rec.wallet.plus ? { front_plus: (() => { try { return require('./plus-server.js').exportOf(rec.wallet, now()); } catch { return null; } })() } : null) /* [front-plus] the FRONT+ months */ } : null) } : null,       // [paiement-reel] the server wallet
        bug_reports: (() => { try { const B = api.bugs && api.bugs(); return B && B.exportFor ? B.exportFor(rec.id) : []; } catch { return []; } })(),       // [bugs] bugs-server.js: number, date, category, text, steps, status, reply, screenshot attached
        adjustments: Array.isArray(rec.adj) ? rec.adj.filter(isObj).map(a => ({ kind: a.kind, field: a.field, value: a.value, at: iso(a.at) })) : [],
        not_stored: ['email address', 'name', 'profile picture', 'raw Google account id', 'raw session tokens (only their SHA-256)'],
      };
      { const em = (() => { try { return Mail ? Mail.exportOf(rec.id) : null; } catch { return null; } })(); if (em) { out.email = em; out.not_stored = out.not_stored.filter(x => x !== 'email address'); } }       // [mails] the address and the news consent (mail-server.js)
      ctx.end(200, out, { 'Content-Disposition': `attachment; filename="front-zero-${rec.pseudo}.json"` });
    }, false);
  }

  /* ---------- contact form (legal pages) ---------- */
  const contactDir = path.join(dataDir(env), 'contact'), TOPICS = new Set(['question', 'data', 'report', 'other']);
  let contactDay = { n: 0, at: 0 };
  const clean = (v, max) => String(v).normalize('NFC').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').slice(0, max).trim();
  async function contact(ctx) {
    const b = await body(ctx, 8192); if (b === null) return;
    const bad = shape(b, ['topic', 'message'], ['reply', 'lang']); if (bad) return ctx.end(400, { err: 'schema', path: bad });
    if (!TOPICS.has(b.topic) || typeof b.message !== 'string' || (b.reply !== undefined && typeof b.reply !== 'string') || (b.lang !== undefined && !/^[a-z]{2}$/.test(String(b.lang)))) return ctx.end(400, { err: 'schema', path: 'fields' });
    const message = clean(b.message, 2000), reply = b.reply ? clean(b.reply, 120) : '';
    if (message.length < 5) return ctx.end(400, { err: 'schema', path: 'message' });
    const t = now(); if (t - contactDay.at > 864e5) contactDay = { n: 0, at: t };
    if (contactDay.n >= 300) return ctx.end(429, { err: 'rate_limited' });
    contactDay.n++;
    await fs.promises.mkdir(contactDir, { recursive: true, mode: 0o700 });
    const name = new Date(t).toISOString().replace(/[:.]/g, '-') + '-' + crypto.randomBytes(4).toString('hex') + '.json';
    await writeAtomic(path.join(contactDir, name), JSON.stringify({ at: new Date(t).toISOString(), topic: b.topic, lang: b.lang || null, reply: reply || null, message }, null, 1));
    return ctx.end(201, { v: 1, ok: 1 });
  }
  async function purgeContact() {       // 12 months
    let n = 0; try { for (const f of await fs.promises.readdir(contactDir)) { const p = path.join(contactDir, f); const st = await fs.promises.stat(p); if (now() - st.mtimeMs > 365 * 864e5) { await fs.promises.rm(p, { force: true }); n++; } } } catch { /* no folder yet */ }
    if (n) console.log(`[accounts] upkeep: ${n} contact message(s) older than 12 months removed`);
  }
  { const p = () => purgeContact(); setTimeout(p, 90e3).unref(); setInterval(p, 864e5).unref(); }

  /* ---------- WebSocket: the account pseudo as the display name ---------- */
  /** -> false when the message must go no further: a suspended account (the 'banned' error is sent here, rate limited like any error). */
  function onJoinMsg(p, m) {
    if (!store || !m || typeof m !== 'object') return true;
    const tok = m.acct; if (own(m, 'acct')) delete m.acct;       // never kept, never sent to anyone
    const s = typeof tok === 'string' ? store.peekSession(tok) : null;
    const tell = msg => { if (api.send && (!api.take || api.take(p, 'err'))) api.send(p, msg); return false; };
    if (s) {
      if (own(m, 'gid')) delete m.gid; if (own(m, 'gp')) delete m.gp; p.gh = null;       // [admin-live] the guest id: read only without a valid session (guest-admin.js)
      const ban = store.banOf(s.id);
      if (ban) { p.acct = null; return tell({ t: 'error', code: 'banned', until: ban.until, reason: ban.reason, ...(ban.total ? { total: 1, key: ban.key } : null) }); }
      const ib = Admin && Admin.isAdmin(s.id) ? null : ipBan(p.ip); if (ib) { p.acct = null; return tell({ t: 'error', code: 'banned', until: ib.until, reason: '', ipban: 1 }); }       // an address of a total ban
      try { store.noteIp(s.id, p.ip); } catch { /* a nicety */ }
      p.acct = s.id; m.name = s.pseudo; return true;
    }
    p.acct = null;
    if (Guests) { if (Guests.onJoin(p, m, tell, ipBan) === false) return false; } else { delete m.gid; delete m.gp; }       // [admin-live] a banned guest device, then the address (guest-admin.js; m.gid read and removed there)
    { const ib = ipBan(p.ip); if (ib) return tell({ t: 'error', code: 'banned', until: ib.until, reason: '', ipban: 1 }); }       // guests too
    const n = typeof m.name === 'string' ? m.name.trim() : '';
    if (n && store.pseudoTaken(n)) m.name = '~' + n.slice(0, 15);       // a guest cannot pass for a registered player
    return true;
  }

  /* ---------- [front-classement] exclusive items in the game ---------- */
  /** May this player show this item to the others? Any item that is not exclusive: yes. An exclusive one: only an account (session checked on
      create / join / quick) that was granted it and is not suspended. Memory only (the game loop). */
  function exclOk(p, id) {
    if (!EX || !EX.isExclusive(id)) return !(Pay && Pay.wallet && !Pay.wallet.showOk(p, id));       // [paiement-reel] a premium item: only for an account whose server wallet owns it (wallet-server.js showOk; guests as before)
    return !!(store && p && typeof p.acct === 'string' && store.hasExcl(p.acct, id) && !store.banOf(p.acct));
  }
  /** Items taken back by an admin: a socket of that account wearing one goes back to the default for everyone in its room, now. -> how many */
  function revoked(id, ids) {
    if (!api.sockets || !api.send) return 0;
    const gone = new Set(ids); let n = 0;
    for (const ws of api.sockets()) {
      const p = ws && ws.player; if (!p || p.acct !== id || !p.room) continue;
      const room = p.room, tell = msg => { for (const q of room.players.values()) if (q !== p && !q.bot) { try { api.send(q, msg); } catch { /* closing */ } } };
      if (typeof p.fit === 'string' && gone.has(p.fit)) { p.fit = null; tell({ t: 'fit', id: p.id, o: null }); n++; }
      if (p.fin && typeof p.fin === 'object') { let ch = false; for (const k of Object.keys(p.fin)) if (gone.has(p.fin[k])) { delete p.fin[k]; ch = true; } if (ch) { if (!Object.keys(p.fin).length) p.fin = null; tell({ t: 'fin', id: p.id, w: p.fin || {} }); n++; } }
    }
    return n;
  }

  /** [admin-live] The account of an admin session that may act (valid, not suspended, owner or named admin), else null. Never rotates the session. */
  function adminOf(tok) {
    if (!store || typeof tok !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(tok)) return null;
    const pk = store.peekSession(tok); if (!pk || store.banOf(pk.id) || !(Admin && Admin.isAdmin(pk.id))) return null;
    return pk.id;
  }
  return { http, onJoinMsg, adminOf, exclOk, isExcl: id => !!EX && EX.isExclusive(id), excl: EX, rank: () => Rank, revoked, isOwner: id => !!(Admin && Admin.isOwner && Admin.isOwner(id)), store, mode: auth.mode, checkProfile, isAdmin: id => !!(Admin && Admin.isAdmin(id)), admin: Admin, adjust: (id, ops, by) => (Admin && Admin.adjust ? Admin.adjust(id, ops, by) : null), wake, bans: Bans, handlers: Guests ? Guests.handlers : {}, guests: Guests, sales: Sales, get liveCount() { let n = 0; for (const s of waiting.values()) n += s.size; return n; }, close: async () => { clearInterval(sweep); clearInterval(liveSweep); for (const id of [...waiting.keys()]) wake(id); if (Sales) { try { await Sales.flush(); } catch { /* [ventes] a cache */ } } if (Mail) { try { await Mail.close(); } catch { /* [mails] the queue is saved at exit too */ } } if (store) await store.close(); }, mail: () => Mail };
}

module.exports = createAccounts;
module.exports.checkProfile = checkProfile;
module.exports.SCHEMA = SCHEMA;
module.exports.AVATARS = AVATARS;
