'use strict';
/* FRONT ZÉRO — map notes (admin map inspector), server side. Required by server/server.js (at the game root like admin-live.js); without it: no notes.
   An owner or a named admin walks a map in the inspector and drops notes (« À CORRIGER », « À AJOUTER », « À ENLEVER », « À DÉPLACER »): tags, text,
   a JPEG of the view, the camera pose, the aimed point and object. Stored in <data dir>/mapnotes/<id>.json + <id>.jpg; at most 500 notes and 60 MB of
   pictures (the oldest closed notes give their room first; otherwise 507 full).
   Admin routes (session of an owner or a named admin, checked through account-server.js adminOf; same origin rule as the account routes):
     POST   /api/admin/mapnotes                 {map, mode, rel, kind, tags, text, pose, aim, vp, device, img}  -> 201 {note}
     GET    /api/admin/mapnotes?map=&status=    -> {items, total, counts: {map: {todo, doing, fixed, refused}}}
     GET    /api/admin/mapnotes/img?id=         -> {img: data URL}
     PATCH  /api/admin/mapnotes                 {id, status, reply?}  -> {note}    status: todo | doing | fixed | refused
     DELETE /api/admin/mapnotes?id=             -> {ok}
     GET    /api/admin/mapnotes/key             -> {set, at, owner}       POST /api/admin/mapnotes/key {op:'new'|'revoke'} (owners only) -> {key} once
   Read-only feed for the developer, with the key in the X-FZ-Notes-Key header (never in the address; the key is stored hashed):
     GET /api/mapnotes/feed?since=<ms>   -> {items}        GET /api/mapnotes/img/<id>   -> image/jpeg
   Rate limits per address (reads 2/s burst 20, writes 0.5/s burst 10, feed 1/s burst 10) and per admin (30 notes / 10 min). Bodies <= 400 KB. */
const fs = require('fs'), path = require('path'), crypto = require('crypto');

const KINDS = new Set(['fix', 'add', 'remove', 'move']);
const TAGS = new Set(['collision', 'float', 'hole', 'block', 'texture', 'light', 'empty', 'other']);
const STATUSES = new Set(['todo', 'doing', 'fixed', 'refused']);
const MAX_NOTES = 500, MAX_BYTES = 60 * 1024 * 1024, MAX_BODY = 400 * 1024, MAX_IMG = 250 * 1024;
const ID_RE = /^n[a-z0-9]{6,12}-[a-f0-9]{6}$/, MAP_RE = /^[a-z0-9-]{1,24}$/;
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const num = (v, lo, hi) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
const r3 = v => Math.round(v * 1000) / 1000;
const clean = (v, max) => (typeof v === 'string' ? v.normalize('NFC').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').slice(0, max).trim() : '');
const sha = s => crypto.createHash('sha256').update(s).digest('hex');

module.exports = function createMapNotes(api) {
  const { dir, writeAtomic, accounts, ORIGINS, TRUST_PROXY } = api;
  const now = api.now || Date.now;
  const MAXN = Math.max(1, Math.min(MAX_NOTES, Number((api.env || process.env).FZ_MAPNOTES_MAX) || MAX_NOTES));       // FZ_MAPNOTES_MAX: tests only
  const DIR = path.join(dir, 'mapnotes'), KEY_FILE = path.join(DIR, 'key.json');
  fs.mkdirSync(DIR, { recursive: true, mode: 0o700 });
  const notes = new Map();
  let bytes = 0;
  for (const f of fs.readdirSync(DIR)) {
    if (!/^n.*\.json$/.test(f)) continue;
    try { const n = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')); if (isObj(n) && ID_RE.test(n.id)) { notes.set(n.id, n); bytes += n.imgBytes || 0; } } catch (e) { console.error('[mapnotes] unreadable', f, e.message); }
  }
  let key = null; try { const k = JSON.parse(fs.readFileSync(KEY_FILE, 'utf8')); if (isObj(k) && /^[a-f0-9]{64}$/.test(k.h)) key = k; } catch { /* none yet */ }
  console.log(`[mapnotes] ${notes.size} note(s), ${(bytes / 1048576).toFixed(1)} MB of pictures${key ? ', read key set' : ''}`);

  /* ---------- limits ---------- */
  const buckets = new Map();
  function take(k, rate, cap) { const t = now(); let b = buckets.get(k); if (!b) buckets.set(k, b = { n: cap, at: t }); b.n = Math.min(cap, b.n + (t - b.at) / 1000 * rate); b.at = t; if (b.n < 1) return false; b.n -= 1; return true; }
  setInterval(() => { const t = now(); for (const [k, b] of buckets) if (t - b.at > 600e3) buckets.delete(k); }, 60e3).unref();

  /* ---------- storage ---------- */
  const save = n => writeAtomic(path.join(DIR, n.id + '.json'), JSON.stringify(n));
  async function remove(id) {
    const n = notes.get(id); if (!n) return false;
    notes.delete(id); bytes -= n.imgBytes || 0;
    for (const ext of ['.json', '.jpg']) { try { await fs.promises.rm(path.join(DIR, id + ext), { force: true }); } catch { /* gone */ } }
    return true;
  }
  /** Room for one more note of `size` bytes: the oldest closed notes go first. -> true when it fits. */
  async function makeRoom(size) {
    if (notes.size < MAXN && bytes + size <= MAX_BYTES) return true;
    const closed = [...notes.values()].filter(n => n.status === 'fixed' || n.status === 'refused').sort((a, b) => (a.updated || a.at) - (b.updated || b.at));
    for (const n of closed) { await remove(n.id); if (notes.size < MAXN && bytes + size <= MAX_BYTES) return true; }
    return false;
  }
  const view = n => { const { imgBytes, ...rest } = n; return { ...rest, img: !!imgBytes }; };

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

  function validNote(b) {
    const bad = p => ({ path: p });
    if (!isObj(b)) return bad('body');
    const allowed = ['map', 'mode', 'rel', 'kind', 'tags', 'text', 'pose', 'aim', 'vp', 'device', 'img'];
    for (const k of Object.keys(b)) if (!allowed.includes(k)) return bad('unknown:' + k.slice(0, 20));
    if (typeof b.map !== 'string' || !MAP_RE.test(b.map)) return bad('map');
    if (!KINDS.has(b.kind)) return bad('kind');
    if (!Array.isArray(b.tags) || b.tags.length > 8 || !b.tags.every(t => TAGS.has(t))) return bad('tags');
    if (b.text !== undefined && (typeof b.text !== 'string' || b.text.length > 1000)) return bad('text');
    const p = b.pose; if (!isObj(p) || !num(p.x, -5000, 5000) || !num(p.y, -500, 2000) || !num(p.z, -5000, 5000) || !num(p.yaw, -100, 100) || !num(p.pitch, -2, 2) || !num(p.fov, 10, 140)) return bad('pose');
    const a = b.aim; if (a !== undefined && a !== null && (!isObj(a) || !num(a.x, -5000, 5000) || !num(a.y, -500, 2000) || !num(a.z, -5000, 5000) || !num(a.dist, 0, 5000))) return bad('aim');
    if (typeof b.img !== 'string' || !b.img.startsWith('data:image/jpeg;base64,')) return bad('img');
    const jpg = Buffer.from(b.img.slice(23), 'base64'); if (jpg.length < 100 || jpg.length > MAX_IMG || jpg[0] !== 0xff || jpg[1] !== 0xd8) return bad('img');
    const vp = isObj(b.vp) && num(b.vp.w, 100, 10000) && num(b.vp.h, 100, 10000) ? { w: Math.round(b.vp.w), h: Math.round(b.vp.h) } : null;
    return { jpg, n: {
      map: b.map, mode: clean(b.mode, 16) || 'all', rel: clean(b.rel, 40), kind: b.kind, tags: [...new Set(b.tags)], text: clean(b.text || '', 1000),
      pose: { x: r3(p.x), y: r3(p.y), z: r3(p.z), yaw: r3(p.yaw), pitch: r3(p.pitch), fov: r3(p.fov) },
      aim: a ? { x: r3(a.x), y: r3(a.y), z: r3(a.z), dist: r3(a.dist), ...(num(a.nx, -1.01, 1.01) && num(a.ny, -1.01, 1.01) && num(a.nz, -1.01, 1.01) ? { nx: r3(a.nx), ny: r3(a.ny), nz: r3(a.nz) } : null), obj: clean(a.obj, 120), mat: clean(a.mat, 80) } : null,
      vp, device: ['desktop', 'phone', 'tablet'].includes(b.device) ? b.device : 'desktop',
    } };
  }

  async function adminRoute(ctx, acct) {
    const { req, u, end } = ctx, m = req.method, route = u.pathname, A = accounts();
    const pseudo = (() => { try { const r = A && A.store && A.store.get(acct); return r ? r.pseudo : null; } catch { return null; } })();
    if (route === '/api/admin/mapnotes/key') {
      const owner = !!(A && A.isOwner && A.isOwner(acct));
      if (m === 'GET') { req.resume(); return end(200, { v: 1, set: !!key, at: key ? key.at : null, owner }); }
      if (m !== 'POST') return end(405, { err: 'method' });
      if (!owner) { req.resume(); return end(403, { v: 1, err: 'owner_only' }); }
      if (!take('w|' + ctx.ip, 0.5, 10)) { req.resume(); return end(429, { err: 'rate_limited' }); }
      const r = await readBody(req); if (r.code) return end(r.code, { err: 'body' });
      if (!isObj(r.body) || !['new', 'revoke'].includes(r.body.op)) return end(400, { v: 1, err: 'schema', path: 'op' });
      if (r.body.op === 'revoke') { key = null; try { await fs.promises.rm(KEY_FILE, { force: true }); } catch { /* gone */ } console.log('[mapnotes] read key revoked'); return end(200, { v: 1, ok: 1, set: false }); }
      const k = 'fzn_' + crypto.randomBytes(24).toString('base64url');
      key = { h: sha(k), at: now(), by: acct }; await writeAtomic(KEY_FILE, JSON.stringify(key));
      console.log('[mapnotes] new read key made');
      return end(200, { v: 1, key: k, at: key.at });
    }
    if (route === '/api/admin/mapnotes/img') {
      if (m !== 'GET') return end(405, { err: 'method' });
      req.resume(); const id = u.searchParams.get('id'), n = typeof id === 'string' && ID_RE.test(id) ? notes.get(id) : null;       // the panel reads it as a data URL (its calls are JSON)
      if (!n) return end(404, { v: 1, err: 'not_found' });
      try { const buf = await fs.promises.readFile(path.join(DIR, id + '.jpg')); return end(200, { v: 1, id, img: 'data:image/jpeg;base64,' + buf.toString('base64') }); } catch { return end(404, { v: 1, err: 'not_found' }); }
    }
    if (route !== '/api/admin/mapnotes') return end(404, { err: 'not_found' });
    if (m === 'GET') {
      req.resume();
      const map = u.searchParams.get('map'), status = u.searchParams.get('status');
      if ((map && !MAP_RE.test(map)) || (status && !STATUSES.has(status))) return end(400, { v: 1, err: 'schema', path: 'query' });
      const all = [...notes.values()], counts = {};
      for (const n of all) { const c = counts[n.map] || (counts[n.map] = { todo: 0, doing: 0, fixed: 0, refused: 0 }); c[n.status]++; }
      const items = all.filter(n => (!map || n.map === map) && (!status || n.status === status)).sort((a, b) => b.at - a.at).map(view);
      return end(200, { v: 1, items: items.slice(0, 300), total: items.length, counts, max: MAXN, bytes });
    }
    if (m === 'POST') {
      if (!take('w|' + ctx.ip, 0.5, 10) || !take('n|' + acct, 30 / 600, 30)) { req.resume(); return end(429, { v: 1, err: 'rate_limited' }); }
      const r = await readBody(req); if (r.code) return end(r.code, { v: 1, err: ({ 400: 'bad_json', 408: 'timeout', 413: 'too_large', 415: 'json_only' })[r.code] });
      const v = validNote(r.body); if (v.path) return end(400, { v: 1, err: 'schema', path: v.path });
      if (!(await makeRoom(v.jpg.length))) return end(507, { v: 1, err: 'full' });
      const t = now(), id = 'n' + t.toString(36) + '-' + crypto.randomBytes(3).toString('hex');
      const n = { id, at: t, updated: t, author: { id: acct, pseudo }, status: 'todo', history: [{ status: 'todo', at: t, by: pseudo }], reply: '', ...v.n, imgBytes: v.jpg.length };
      await writeAtomic(path.join(DIR, id + '.jpg'), v.jpg); await save(n);
      notes.set(id, n); bytes += v.jpg.length;
      console.log(`[mapnotes] note ${id} on ${n.map} (${n.kind}) by ${pseudo}`);
      return end(201, { v: 1, note: view(n) });
    }
    if (m === 'PATCH') {
      if (!take('w|' + ctx.ip, 0.5, 10)) { req.resume(); return end(429, { v: 1, err: 'rate_limited' }); }
      const r = await readBody(req); if (r.code) return end(r.code, { v: 1, err: 'body' });
      const b = r.body; if (!isObj(b) || Object.keys(b).some(k => !['id', 'status', 'reply'].includes(k))) return end(400, { v: 1, err: 'schema', path: 'body' });
      const n = typeof b.id === 'string' && ID_RE.test(b.id) ? notes.get(b.id) : null; if (!n) return end(404, { v: 1, err: 'not_found' });
      if (!STATUSES.has(b.status)) return end(400, { v: 1, err: 'schema', path: 'status' });
      if (b.reply !== undefined && (typeof b.reply !== 'string' || b.reply.length > 1000)) return end(400, { v: 1, err: 'schema', path: 'reply' });
      const t = now(); n.status = b.status; if (b.reply !== undefined) n.reply = clean(b.reply, 1000); n.updated = t;
      n.history = [...(n.history || []), { status: b.status, at: t, by: pseudo, ...(b.reply ? { reply: clean(b.reply, 1000) } : null) }].slice(-20);
      await save(n);
      return end(200, { v: 1, note: view(n) });
    }
    if (m === 'DELETE') {
      req.resume();
      if (!take('w|' + ctx.ip, 0.5, 10)) return end(429, { v: 1, err: 'rate_limited' });
      const id = u.searchParams.get('id'); if (!id || !ID_RE.test(id) || !notes.has(id)) return end(404, { v: 1, err: 'not_found' });
      await remove(id); console.log(`[mapnotes] note ${id} deleted by ${pseudo}`);
      return end(200, { v: 1, ok: 1 });
    }
    return end(405, { err: 'method' });
  }
  function sendImg(ctx, id) {
    const n = typeof id === 'string' && ID_RE.test(id) ? notes.get(id) : null;
    if (!n) return ctx.end(404, { err: 'not_found' });
    fs.readFile(path.join(DIR, id + '.jpg'), (e, buf) => {
      if (e) return ctx.end(404, { err: 'not_found' });
      try { ctx.res.writeHead(200, { ...ctx.headers, 'Content-Type': 'image/jpeg', 'Content-Length': buf.length }); ctx.res.end(buf); } catch { /* gone */ }
    });
  }
  function feedRoute(ctx) {
    const { req, u, end } = ctx; req.resume();
    if (!take('f|' + ctx.ip, 1, 10)) return end(429, { err: 'rate_limited' });
    const k = String(req.headers['x-fz-notes-key'] || '');
    if (!key || !/^fzn_[A-Za-z0-9_-]{32}$/.test(k) || !crypto.timingSafeEqual(Buffer.from(sha(k)), Buffer.from(key.h))) return end(403, { err: 'forbidden' });
    if (req.method !== 'GET') return end(405, { err: 'method' });
    if (u.pathname === '/api/mapnotes/feed') {
      const since = Number(u.searchParams.get('since')) || 0;
      return end(200, { v: 1, at: now(), items: [...notes.values()].filter(n => (n.updated || n.at) > since).sort((a, b) => a.at - b.at).map(view) });
    }
    const m = /^\/api\/mapnotes\/img\/(n[a-z0-9-]+)$/.exec(u.pathname);
    if (m) return sendImg(ctx, m[1]);
    return end(404, { err: 'not_found' });
  }

  /** server.js: -> true when the request was ours. */
  function http(req, res) {
    const url = String(req.url || '');
    if (!url.startsWith('/api/admin/mapnotes') && !url.startsWith('/api/mapnotes/')) return false;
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
    if (u.pathname.startsWith('/api/mapnotes/')) { feedRoute(ctx); return true; }
    if (!take((req.method === 'GET' ? 'r|' : 'x|') + ip, req.method === 'GET' ? 2 : 2, req.method === 'GET' ? 20 : 20)) { req.resume(); end(429, { err: 'rate_limited' }); return true; }
    const A = accounts(), acct = A && typeof A.adminOf === 'function' ? A.adminOf(bearer(req)) : null;
    if (!acct) { req.resume(); end(403, { v: 1, err: 'forbidden' }); return true; }
    Promise.resolve().then(() => adminRoute(ctx, acct)).catch(e => { console.error('[mapnotes] route', e && e.message); end(500, { err: 'server_error' }); });
    return true;
  }
  return { http, get size() { return notes.size; }, get bytes() { return bytes; } };
};
