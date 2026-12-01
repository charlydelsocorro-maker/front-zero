'use strict';
/* FRONT ZÉRO — bug reports (« SIGNALER UN BUG »), server side. Required by server/server.js (at the game root like mapnotes-server.js); without it: no reports.
   Any player, guest or signed in, sends one report: a category, a description, optional steps, optional JPEG of the game screen, and the context the
   page showed the player before sending (version, map and mode, screen, device, browser, graphics quality, FPS, ping, language, the last console errors).
   Stored in <data dir>/bugs/<id>.json + <id>.jpg. At most 2 000 reports and 200 MB (the oldest « corrigé » / « refusé » ones give their room first;
   otherwise 507 full). Reports are dropped 90 days after they were sent. The address is kept only as a salted HMAC (account-store.js ipHash, else our
   own salt) to count the sends of one address, and is erased from the report after 25 hours.
   Player routes (open to guests; same origin rule as the account routes; the session, when sent, ties the report to the account):
     POST /api/bug        {cat, text, steps?, img?, ctx}   -> 201 {ok, no, as?}      5 per hour and 20 per day, per address and per account
     GET  /api/bug/mine                                    -> {items: [{no, cat, status, at, updated, reply}]}   (signed in: « Mes signalements »)
   Admin routes (owner or named admin, account-server.js adminOf; 403 otherwise):
     GET    /api/admin/bugs?status=&cat=&since=&until=     -> {items, total, counts: {new, doing, fixed, refused}, max, bytes}   (?count=1: the counters only)
     GET    /api/admin/bugs/detail?id=                     -> {item}    (with the context, the console errors and the history)
     GET    /api/admin/bugs/img?id=                        -> {img: data URL}
     PATCH  /api/admin/bugs        {id, status, reply?}    -> {item}    status: new | doing | fixed | refused
     DELETE /api/admin/bugs?id=                            -> {ok}
   Read-only feed for the developer: the SAME read key as the map notes (mapnotes/key.json, sha-256 only; no second key), header X-FZ-Notes-Key only:
     GET /api/bugs/feed?since=<ms> -> {items}        GET /api/bugs/img/<id> -> image/jpeg
   Bodies <= 400 KB, picture <= 200 KB (JPEG checked). Env FZ_BUGS_MAX, FZ_BUGS_MB: tests only. */
const fs = require('fs'), path = require('path'), crypto = require('crypto');

const CATS = new Set(['display', 'map', 'game', 'net', 'shop', 'account', 'other']);
const STATUSES = new Set(['new', 'doing', 'fixed', 'refused']);
const MAX_REPORTS = 2000, MAX_BYTES = 200 * 1024 * 1024, MAX_BODY = 400 * 1024, MAX_IMG = 200 * 1024, KEEP_MS = 90 * 864e5, IPH_MS = 25 * 36e5;
const PER_HOUR = 5, PER_DAY = 20;
const ID_RE = /^b[a-z0-9]{6,12}-[a-f0-9]{6}$/;
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const num = (v, lo, hi) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
const clean = (v, max) => (typeof v === 'string' ? v.normalize('NFC').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').slice(0, max).trim() : '');
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
/** A console message without what could carry a secret: addresses lose their query and fragment, long token-like runs go. */
const scrub = s => clean(String(s), 240).replace(/https?:\/\/[^\s"'<>)]+/gi, m => { try { const u = new URL(m); return u.origin + u.pathname; } catch { return '[url]'; } })
  .replace(/Bearer\s+\S+/gi, 'Bearer [x]').replace(/[A-Za-z0-9_\-+/=]{32,}/g, '[x]');

module.exports = function createBugs(api) {
  const { dir, writeAtomic, accounts, ORIGINS, TRUST_PROXY } = api;
  const now = api.now || Date.now, env = api.env || process.env;
  const MAXN = Math.max(1, Math.min(MAX_REPORTS, Number(env.FZ_BUGS_MAX) || MAX_REPORTS));
  const MAXB = Math.max(1, Math.min(MAX_BYTES, (Number(env.FZ_BUGS_MB) || 0) * 1048576 || MAX_BYTES));
  const DIR = path.join(dir, 'bugs'), COUNTER = path.join(DIR, 'counter.json'), SALT_FILE = path.join(DIR, 'salt.key'), NOTES_KEY = path.join(dir, 'mapnotes', 'key.json');
  fs.mkdirSync(DIR, { recursive: true, mode: 0o700 });
  const reports = new Map();
  let bytes = 0, counter = 0;
  const sizeOf = r => (r.imgBytes || 0) + (r.jsonBytes || 2000);
  for (const f of fs.readdirSync(DIR)) {
    if (!/^b.*\.json$/.test(f)) continue;
    try { const r = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')); if (isObj(r) && ID_RE.test(r.id)) { reports.set(r.id, r); bytes += sizeOf(r); counter = Math.max(counter, Number(r.no) || 0); } } catch (e) { console.error('[bugs] unreadable', f, e.message); }
  }
  try { const c = JSON.parse(fs.readFileSync(COUNTER, 'utf8')); if (isObj(c) && Number.isInteger(c.n)) counter = Math.max(counter, c.n); } catch { /* none yet */ }
  let ownSalt = null; try { ownSalt = fs.readFileSync(SALT_FILE, 'utf8').trim(); } catch { /* made when needed */ }
  /** The address as a salted HMAC (never the address): the account store's salt when there is one, else our own file. */
  function iph(ip) {
    const A = accounts(); try { const h = A && A.store && A.store.ipHash && A.store.ipHash(ip); if (h) return h; } catch { /* own salt */ }
    if (!ownSalt) { ownSalt = crypto.randomBytes(32).toString('hex'); fs.writeFileSync(SALT_FILE, ownSalt + '\n', { mode: 0o600 }); }
    return crypto.createHmac('sha256', Buffer.from(ownSalt, 'hex')).update('bugip:' + String(ip || '')).digest('hex');
  }
  console.log(`[bugs] ${reports.size} report(s), ${(bytes / 1048576).toFixed(1)} MB`);

  /* ---------- limits ---------- */
  const buckets = new Map();
  function take(k, rate, cap) { const t = now(); let b = buckets.get(k); if (!b) buckets.set(k, b = { n: cap, at: t }); b.n = Math.min(cap, b.n + (t - b.at) / 1000 * rate); b.at = t; if (b.n < 1) return false; b.n -= 1; return true; }
  setInterval(() => { const t = now(); for (const [k, b] of buckets) if (t - b.at > 600e3) buckets.delete(k); }, 60e3).unref();
  /** Sends of one address or one account in the last hour / day, counted from the stored reports (so a restart forgets nothing). -> seconds to wait, or 0 */
  function wait(field, value) {
    if (!value) return 0;
    const t = now(), at = [];
    for (const r of reports.values()) if (r[field] === value && t - r.at < 864e5) at.push(r.at);
    at.sort((a, b) => a - b);
    const hour = at.filter(x => t - x < 36e5);
    if (hour.length >= PER_HOUR) return Math.max(1, Math.ceil((hour[hour.length - PER_HOUR] + 36e5 - t) / 1000));
    if (at.length >= PER_DAY) return Math.max(1, Math.ceil((at[at.length - PER_DAY] + 864e5 - t) / 1000));
    return 0;
  }

  /* ---------- storage ---------- */
  const save = r => writeAtomic(path.join(DIR, r.id + '.json'), JSON.stringify(r));
  async function remove(id) {
    const r = reports.get(id); if (!r) return false;
    reports.delete(id); bytes -= sizeOf(r);
    for (const ext of ['.json', '.jpg']) { try { await fs.promises.rm(path.join(DIR, id + ext), { force: true }); } catch { /* gone */ } }
    return true;
  }
  async function makeRoom(size) {
    if (reports.size < MAXN && bytes + size <= MAXB) return true;
    const closed = [...reports.values()].filter(r => r.status === 'fixed' || r.status === 'refused').sort((a, b) => (a.updated || a.at) - (b.updated || b.at));
    for (const r of closed) { await remove(r.id); if (reports.size < MAXN && bytes + size <= MAXB) return true; }
    return false;
  }
  /** 90-day retention; the address hash goes after 25 h; a report of a deleted account loses its author. */
  async function sweep() {
    const t = now(), A = accounts(); let gone = 0, strip = 0, anon = 0;
    for (const r of [...reports.values()]) {
      if (t - r.at > KEEP_MS) { await remove(r.id); gone++; continue; }
      let ch = false;
      if (r.iph && t - r.at > IPH_MS) { delete r.iph; ch = true; strip++; }
      if (r.author && r.author.id && A && A.store && A.store.metaOf && !A.store.metaOf(r.author.id)) { r.author = null; r.anon = true; ch = true; anon++; }
      if (ch) { try { await save(r); } catch { /* next time */ } }
    }
    if (gone || strip || anon) console.log(`[bugs] sweep: ${gone} dropped (90 days), ${strip} address hash(es) erased, ${anon} detached from a deleted account`);
  }
  sweep().catch(e => console.error('[bugs] sweep', e && e.message));
  setInterval(() => sweep().catch(e => console.error('[bugs] sweep', e && e.message)), 36e5).unref();
  const view = (r, full) => {
    const { imgBytes, jsonBytes, iph: _h, errors, steps, ctx, history, ...rest } = r;
    return { ...rest, img: !!imgBytes, ...(full ? { steps, ctx, errors, history } : { steps: steps ? steps.slice(0, 160) : '' }) };
  };
  const mine = r => ({ no: r.no, cat: r.cat, status: r.status, at: r.at, updated: r.updated, reply: r.reply || '' });

  /* ---------- HTTP ---------- */
  function cors(req) {
    const origin = req.headers.origin; if (!origin) return { ok: true, h: {} };
    const o = String(origin).toLowerCase().replace(/\/$/, ''); let same = false;
    try { same = new URL(o).host === String(req.headers.host || '').toLowerCase(); } catch { /* none */ }
    if (!ORIGINS || !ORIGINS.size || same || ORIGINS.has(o)) return { ok: true, h: { 'Access-Control-Allow-Origin': String(origin), Vary: 'Origin' } };
    return { ok: false, h: {} };
  }
  function readBody(req) {
    return new Promise(res => {
      if (!/^application\/json/i.test(String(req.headers['content-type'] || ''))) { req.resume(); return res({ code: 415 }); }
      if (Number(req.headers['content-length']) > MAX_BODY) { req.resume(); return res({ code: 413 }); }
      const chunks = []; let size = 0, done = false;
      const t = setTimeout(() => { if (!done) { done = true; res({ code: 408 }); req.destroy(); } }, 15000);
      req.on('data', d => { if (done) return; size += d.length; if (size > MAX_BODY) { done = true; clearTimeout(t); req.resume(); return res({ code: 413 }); } chunks.push(d); });
      req.on('end', () => { if (done) return; done = true; clearTimeout(t); try { res({ body: JSON.parse(Buffer.concat(chunks).toString('utf8')) }); } catch { res({ code: 400 }); } });
      req.on('error', () => { if (!done) { done = true; clearTimeout(t); res({ code: 400 }); } });
    });
  }
  const bearer = req => { const m = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(String(req.headers.authorization || '')); return m ? m[1] : null; };
  const BODY_ERR = { 400: 'bad_json', 408: 'timeout', 413: 'too_large', 415: 'json_only' };

  const CTX_KEYS = ['rel', 'map', 'mode', 'inMatch', 'vp', 'dpr', 'device', 'browser', 'gfx', 'fps', 'ping', 'lang', 'screen'];
  function validReport(b) {
    const bad = p => ({ path: p });
    if (!isObj(b)) return bad('body');
    for (const k of Object.keys(b)) if (!['cat', 'text', 'steps', 'img', 'ctx'].includes(k)) return bad('unknown:' + k.slice(0, 20));
    if (typeof b.cat !== 'string' || !CATS.has(b.cat)) return bad('cat');
    if (typeof b.text !== 'string') return bad('text');
    const text = clean(b.text, 2000); if (b.text.length > 2000 || text.length < 10) return bad('text');
    if (b.steps !== undefined && (typeof b.steps !== 'string' || b.steps.length > 1000)) return bad('steps');
    const c = b.ctx === undefined ? {} : b.ctx; if (!isObj(c)) return bad('ctx');
    for (const k of Object.keys(c)) if (![...CTX_KEYS, 'errors'].includes(k)) return bad('ctx.' + k.slice(0, 20));
    for (const k of ['rel', 'map', 'mode', 'browser', 'gfx', 'lang', 'screen']) if (c[k] !== undefined && typeof c[k] !== 'string') return bad('ctx.' + k);
    for (const [k, lo, hi] of [['fps', 0, 1000], ['ping', 0, 60000], ['dpr', 0.1, 10]]) if (c[k] !== undefined && c[k] !== null && !num(c[k], lo, hi)) return bad('ctx.' + k);
    if (c.inMatch !== undefined && typeof c.inMatch !== 'boolean') return bad('ctx.inMatch');
    if (c.vp !== undefined && (!isObj(c.vp) || !num(c.vp.w, 1, 20000) || !num(c.vp.h, 1, 20000))) return bad('ctx.vp');
    if (c.errors !== undefined && (!Array.isArray(c.errors) || c.errors.length > 20 || !c.errors.every(e => typeof e === 'string' && e.length <= 600))) return bad('ctx.errors');
    let jpg = null;
    if (b.img !== undefined && b.img !== null) {
      if (typeof b.img !== 'string' || !b.img.startsWith('data:image/jpeg;base64,')) return bad('img');
      jpg = Buffer.from(b.img.slice(23), 'base64'); if (jpg.length < 100 || jpg.length > MAX_IMG || jpg[0] !== 0xff || jpg[1] !== 0xd8) return bad('img');
    }
    return { jpg, r: {
      cat: b.cat, text, steps: clean(b.steps || '', 1000),
      ctx: {
        rel: clean(c.rel, 40) || 'dev', map: clean(c.map, 24), mode: clean(c.mode, 16), inMatch: !!c.inMatch,
        vp: c.vp ? { w: Math.round(c.vp.w), h: Math.round(c.vp.h) } : null, dpr: num(c.dpr, 0.1, 10) ? Math.round(c.dpr * 100) / 100 : null,
        device: ['desktop', 'phone', 'tablet'].includes(c.device) ? c.device : 'desktop', browser: clean(c.browser, 30), gfx: clean(c.gfx, 20),
        fps: num(c.fps, 0, 1000) ? Math.round(c.fps) : null, ping: num(c.ping, 0, 60000) ? Math.round(c.ping) : null, lang: clean(c.lang, 5), screen: clean(c.screen, 20),
      },
      errors: (c.errors || []).map(e => scrub(e)).filter(Boolean).slice(-20),
    } };
  }

  async function postBug(ctx) {
    const { req, end } = ctx;
    if (!take('b|' + ctx.ip, 0.5, 6)) { req.resume(); return end(429, { v: 1, err: 'rate_limited' }); }
    const A = accounts(), tok = bearer(req);
    let acct = null, pseudo = null;
    if (tok && A && A.store) { try { const pk = A.store.peekSession(tok); if (pk && !A.store.banOf(pk.id)) { acct = pk.id; const m = A.store.metaOf(acct); pseudo = m ? m.pseudo : null; } } catch { /* a guest */ } }
    const h = iph(ctx.ip);
    const w = Math.max(wait('iph', h), acct ? wait('acctId', acct) : 0);
    if (w) { req.resume(); return end(429, { v: 1, err: 'rate_limited', retry: w }); }
    const r = await readBody(req); if (r.code) return end(r.code, { v: 1, err: BODY_ERR[r.code] });
    const v = validReport(r.body); if (v.path) return end(400, { v: 1, err: 'schema', path: v.path });
    const jbytes = JSON.stringify(v.r).length + 600;
    if (!(await makeRoom((v.jpg ? v.jpg.length : 0) + jbytes))) return end(507, { v: 1, err: 'full' });
    const t = now(), id = 'b' + t.toString(36) + '-' + crypto.randomBytes(3).toString('hex'), no = ++counter;
    const rec = { id, no, at: t, updated: t, status: 'new', ...v.r, author: acct ? { id: acct, pseudo } : null, acctId: acct || undefined, iph: h, reply: '', history: [{ status: 'new', at: t }], imgBytes: v.jpg ? v.jpg.length : 0, jsonBytes: jbytes };
    if (v.jpg) await writeAtomic(path.join(DIR, id + '.jpg'), v.jpg);
    await save(rec); try { await writeAtomic(COUNTER, JSON.stringify({ n: counter })); } catch { /* the reports themselves hold the number */ }
    reports.set(id, rec); bytes += sizeOf(rec);
    console.log(`[bugs] report ${no} (${rec.cat})${acct ? ' by an account' : ''}`);
    return end(201, { v: 1, ok: 1, no, ...(acct ? { as: pseudo || '' } : null) });
  }
  function mineRoute(ctx) {
    const { req, end } = ctx; req.resume();
    const A = accounts(), tok = bearer(req); let pk = null;
    try { pk = tok && A && A.store ? A.store.peekSession(tok) : null; } catch { /* none */ }
    if (!pk) return end(401, { v: 1, err: 'auth' });
    const items = [...reports.values()].filter(r => r.author && r.author.id === pk.id).sort((a, b) => b.at - a.at).slice(0, 30).map(mine);
    return end(200, { v: 1, items });
  }

  async function adminRoute(ctx, acct) {
    const { req, u, end } = ctx, m = req.method, route = u.pathname, A = accounts();
    const pseudo = (() => { try { const r = A && A.store && A.store.get(acct); return r ? r.pseudo : null; } catch { return null; } })();
    if (route === '/api/admin/bugs/img') {
      if (m !== 'GET') return end(405, { err: 'method' });
      req.resume(); const id = u.searchParams.get('id'), r = typeof id === 'string' && ID_RE.test(id) ? reports.get(id) : null;
      if (!r || !r.imgBytes) return end(404, { v: 1, err: 'not_found' });
      try { const buf = await fs.promises.readFile(path.join(DIR, id + '.jpg')); return end(200, { v: 1, id, img: 'data:image/jpeg;base64,' + buf.toString('base64') }); } catch { return end(404, { v: 1, err: 'not_found' }); }
    }
    if (route === '/api/admin/bugs/detail') {
      if (m !== 'GET') return end(405, { err: 'method' });
      req.resume(); const id = u.searchParams.get('id'), r = typeof id === 'string' && ID_RE.test(id) ? reports.get(id) : null;
      return r ? end(200, { v: 1, item: view(r, true) }) : end(404, { v: 1, err: 'not_found' });
    }
    if (route !== '/api/admin/bugs') return end(404, { err: 'not_found' });
    if (m === 'GET') {
      req.resume();
      const status = u.searchParams.get('status'), cat = u.searchParams.get('cat'), since = Number(u.searchParams.get('since')) || 0, until = Number(u.searchParams.get('until')) || 0;
      if ((status && !STATUSES.has(status)) || (cat && !CATS.has(cat))) return end(400, { v: 1, err: 'schema', path: 'query' });
      const all = [...reports.values()], counts = { new: 0, doing: 0, fixed: 0, refused: 0 };
      for (const r of all) counts[r.status]++;
      if (u.searchParams.get('count')) return end(200, { v: 1, counts, max: MAXN, bytes });       // the tab badge: the counters only
      const items = all.filter(r => (!status || r.status === status) && (!cat || r.cat === cat) && (!since || r.at >= since) && (!until || r.at <= until)).sort((a, b) => b.at - a.at).map(r => view(r));
      return end(200, { v: 1, items: items.slice(0, 300), total: items.length, counts, max: MAXN, bytes });
    }
    if (m === 'PATCH') {
      if (!take('w|' + ctx.ip, 0.5, 10)) { req.resume(); return end(429, { v: 1, err: 'rate_limited' }); }
      const r = await readBody(req); if (r.code) return end(r.code, { v: 1, err: 'body' });
      const b = r.body; if (!isObj(b) || Object.keys(b).some(k => !['id', 'status', 'reply'].includes(k))) return end(400, { v: 1, err: 'schema', path: 'body' });
      const n = typeof b.id === 'string' && ID_RE.test(b.id) ? reports.get(b.id) : null; if (!n) return end(404, { v: 1, err: 'not_found' });
      if (!STATUSES.has(b.status)) return end(400, { v: 1, err: 'schema', path: 'status' });
      if (b.reply !== undefined && (typeof b.reply !== 'string' || b.reply.length > 1000)) return end(400, { v: 1, err: 'schema', path: 'reply' });
      const t = now(); n.status = b.status; if (b.reply !== undefined) n.reply = clean(b.reply, 1000); n.updated = t;
      n.history = [...(n.history || []), { status: b.status, at: t, by: pseudo, ...(b.reply ? { reply: clean(b.reply, 1000) } : null) }].slice(-20);
      await save(n);
      return end(200, { v: 1, item: view(n, true) });
    }
    if (m === 'DELETE') {
      req.resume();
      if (!take('w|' + ctx.ip, 0.5, 10)) return end(429, { v: 1, err: 'rate_limited' });
      const id = u.searchParams.get('id'); if (!id || !ID_RE.test(id) || !reports.has(id)) return end(404, { v: 1, err: 'not_found' });
      await remove(id); console.log(`[bugs] report ${id} deleted by ${pseudo}`);
      return end(200, { v: 1, ok: 1 });
    }
    return end(405, { err: 'method' });
  }

  /** The read key is the map notes' one: its hash is read from mapnotes/key.json at each call, so a revoked or renewed key counts at once. */
  function keyHash() { try { const k = JSON.parse(fs.readFileSync(NOTES_KEY, 'utf8')); return isObj(k) && /^[a-f0-9]{64}$/.test(k.h) ? k.h : null; } catch { return null; } }
  function sendImg(ctx, id) {
    const r = typeof id === 'string' && ID_RE.test(id) ? reports.get(id) : null;
    if (!r || !r.imgBytes) return ctx.end(404, { err: 'not_found' });
    fs.readFile(path.join(DIR, id + '.jpg'), (e, buf) => {
      if (e) return ctx.end(404, { err: 'not_found' });
      try { ctx.res.writeHead(200, { ...ctx.headers, 'Content-Type': 'image/jpeg', 'Content-Length': buf.length }); ctx.res.end(buf); } catch { /* gone */ }
    });
  }
  function feedRoute(ctx) {
    const { req, u, end } = ctx; req.resume();
    if (!take('f|' + ctx.ip, 1, 10)) return end(429, { err: 'rate_limited' });
    const k = String(req.headers['x-fz-notes-key'] || ''), want = keyHash();
    if (!want || !/^fzn_[A-Za-z0-9_-]{32}$/.test(k) || !crypto.timingSafeEqual(Buffer.from(sha(k)), Buffer.from(want))) return end(403, { err: 'forbidden' });
    if (req.method !== 'GET') return end(405, { err: 'method' });
    if (u.pathname === '/api/bugs/feed') {
      const since = Number(u.searchParams.get('since')) || 0;
      return end(200, { v: 1, at: now(), items: [...reports.values()].filter(r => (r.updated || r.at) > since).sort((a, b) => a.at - b.at).map(r => view(r, true)) });
    }
    const m = /^\/api\/bugs\/img\/(b[a-z0-9-]+)$/.exec(u.pathname);
    if (m) return sendImg(ctx, m[1]);
    return end(404, { err: 'not_found' });
  }

  /** server.js: -> true when the request was ours. */
  function http(req, res) {
    const url = String(req.url || '');
    if (!url.startsWith('/api/admin/bugs') && !url.startsWith('/api/bugs/') && !/^\/api\/bug(\?|$|\/mine)/.test(url)) return false;
    let u; try { u = new URL(url, 'http://x'); } catch { return false; }
    const c = cors(req);
    const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', ...c.h };
    let sent = false;
    const end = (code, obj) => { if (sent) return; sent = true; try { res.writeHead(code, { ...headers, 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(obj)); } catch { /* gone */ } };
    if (!c.ok) { req.resume(); end(403, { err: 'origin' }); return true; }
    if (req.method === 'OPTIONS') { sent = true; res.writeHead(204, { ...headers, 'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE', 'Access-Control-Allow-Headers': 'Authorization, Content-Type, X-FZ-Notes-Key', 'Access-Control-Max-Age': '600' }); res.end(); return true; }
    const fwd = TRUST_PROXY ? String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() : '';
    const ip = fwd || (req.socket && req.socket.remoteAddress) || '?';
    const ctx = { req, res, u, end, ip, headers };
    const fail = e => { console.error('[bugs] route', e && e.message); end(500, { err: 'server_error' }); };
    if (u.pathname.startsWith('/api/bugs/')) { feedRoute(ctx); return true; }
    if (u.pathname === '/api/bug') { if (req.method !== 'POST') { req.resume(); end(405, { err: 'method' }); return true; } Promise.resolve().then(() => postBug(ctx)).catch(fail); return true; }
    if (u.pathname === '/api/bug/mine') {
      if (req.method !== 'GET') { req.resume(); end(405, { err: 'method' }); return true; }
      if (!take('r|' + ip, 1, 12)) { req.resume(); end(429, { err: 'rate_limited' }); return true; }
      mineRoute(ctx); return true;
    }
    if (!take((req.method === 'GET' ? 'r|' : 'x|') + ip, 2, 20)) { req.resume(); end(429, { err: 'rate_limited' }); return true; }
    const A = accounts(), acct = A && typeof A.adminOf === 'function' ? A.adminOf(bearer(req)) : null;
    if (!acct) { req.resume(); end(403, { v: 1, err: 'forbidden' }); return true; }
    Promise.resolve().then(() => adminRoute(ctx, acct)).catch(fail);
    return true;
  }
  /** Account export (right of access): this account's reports, without picture bytes. */
  const exportFor = id => [...reports.values()].filter(r => r.author && r.author.id === id).sort((a, b) => a.at - b.at).map(r => ({ number: r.no, date: new Date(r.at).toISOString(), category: r.cat, text: r.text, steps: r.steps || '', status: r.status, reply: r.reply || '', screenshot_attached: !!r.imgBytes }));
  return { http, sweep, exportFor, get size() { return reports.size; }, get bytes() { return bytes; } };
};
