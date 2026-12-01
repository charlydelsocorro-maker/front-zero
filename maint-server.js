'use strict';
/* FRONT ZÉRO — maintenance / update mode, server side (required by server/server.js; at the game root like room-vote.js). Without it: no
   maintenance mode, nothing else changes.
   Phases: 'off' -> 'notice' (a countdown to zero: banner on every page, no new room, match, quick play or front match; admins excepted)
   -> 'on' at zero (the running matches end with their results, every page shows « Mise à jour en cours — terminé dans … ») -> 'off' by hand
   or by itself at the planned end; then every open page reloads onto the new version (release tag below).
   The state lives in <data dir>/maintenance.json (atomic write): a restart (Render deploy) keeps it; a notice whose zero passed while the
   server was down resumes as 'on', an 'on' whose planned end passed ends at start-up.
   Release tag (rel): env FZ_RELEASE, else the ?v= tag of the published index.html next to the server (the build tags every module
   address with it), else ''. The pages compare it with their own module tag.
   Public HTTP (no account needed; CORS like /api/rooms):
     GET /api/maint                -> { v:1, phase, id, zeroAt, until, msg, now, rel, endedAt? }
     GET /api/maint/live?k=<key>   -> the same at once when the state key (id:phase) differs from k, else held up to 25 s (long poll)
   Game socket: welcome carries mt (that state) when not 'off' and rel; every change is pushed as {t:'maint', ...state}.
   Admin routes (admin-server.js): start {notice: 0|2|5|10 min, dur: 1..480 min, msg?}, end, extend {dur}. Logged in admin-log.jsonl there. */
const fs = require('fs'), path = require('path'), crypto = require('crypto');

const NOTICES = new Set([0, 2, 5, 10]);
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);

function releaseTag(env, root) {
  const e = String(env.FZ_RELEASE || '').trim();
  if (/^[A-Za-z0-9._-]{1,40}$/.test(e)) return e;
  try { const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8'); const m = /\.js\?v=([A-Za-z0-9._-]{1,40})"/.exec(html); if (m) return m[1]; } catch { /* no page here */ }
  return '';
}

module.exports = function createMaint(api) {
  const env = api.env || process.env, now = api.now || Date.now;
  const { dir, writeAtomic } = api;
  const FILE = path.join(dir, 'maintenance.json');
  const HOLD = Math.max(500, Number(env.FZ_MAINT_HOLD_MS) || 25000);       // FZ_MAINT_HOLD_MS: tests only
  const MIN = 60e3 * Math.min(1, Math.max(0.001, Number(env.FZ_MAINT_SCALE) || 1));       // FZ_MAINT_SCALE: tests only (a 2 min notice in a few seconds); never on Render
  const REL = releaseTag(env, api.root || path.resolve(__dirname));
  let st = { v: 1, phase: 'off', id: '', zeroAt: 0, until: 0, msg: '', by: null, byPseudo: null, startedAt: 0, endedAt: 0, endedId: '' };
  try {
    if (fs.existsSync(FILE)) {
      const o = JSON.parse(fs.readFileSync(FILE, 'utf8'));
      if (isObj(o) && ['off', 'notice', 'on'].includes(o.phase)) st = { ...st, ...o, v: 1 };
    }
  } catch (e) { const aside = FILE + '.damaged-' + Date.now(); try { fs.renameSync(FILE, aside); } catch { /* left */ } console.error('[maint] maintenance.json unreadable, moved aside:', e.message); }
  let chain = Promise.resolve();
  const save = () => (chain = chain.then(() => fs.promises.mkdir(dir, { recursive: true, mode: 0o700 })).then(() => writeAtomic(FILE, JSON.stringify(st))).catch(e => console.error('[maint] save failed:', e && e.message)));
  const key = () => (st.phase === 'off' ? 'off:' + (st.endedId || '') : st.id + ':' + st.phase);
  function view() {
    const t = now();
    return { v: 1, phase: st.phase, id: st.phase === 'off' ? st.endedId || '' : st.id, zeroAt: st.zeroAt || 0, until: st.until || 0, msg: st.msg || '', now: t, rel: REL, ...(st.phase === 'off' && st.endedAt ? { endedAt: st.endedAt } : null), k: key() };
  }

  /* ---------- the waiting pages (long poll) ---------- */
  const waiting = new Set(), perIp = new Map();
  function wakeAll() { const v = view(); for (const w of [...waiting]) w.end(200, v); }
  function changed(extra) {
    save(); wakeAll();
    const msg = { t: 'maint', ...view(), ...(extra || null) };
    if (api.broadcast) { try { api.broadcast(msg); } catch (e) { console.error('[maint] broadcast', e && e.message); } }
  }

  /* ---------- phases ---------- */
  function goOn(why) {
    st.phase = 'on'; changed();
    console.log(`[maint] update in progress (${why}), until ${new Date(st.until).toISOString()}`);
    if (api.onZero) { try { api.onZero(); } catch (e) { console.error('[maint] zero', e); } }
  }
  function end(why, by) {
    if (st.phase === 'off') return false;
    st.endedId = st.id; st.endedAt = now(); st.phase = 'off'; st.endBy = by || null; st.endWhy = why;
    changed({ reload: 1 });
    console.log(`[maint] ended (${why})`);
    if (api.onEnd) { try { api.onEnd(why); } catch (e) { console.error('[maint] end', e); } }
    return true;
  }
  /** -> null | error code */
  function start(o) {
    if (st.phase !== 'off') return 'already';
    const notice = Number(o.notice), dur = Number(o.dur);
    if (!NOTICES.has(notice)) return 'notice';
    if (!Number.isInteger(dur) || dur < 1 || dur > 480) return 'dur';
    const t = now();
    st = { ...st, phase: notice ? 'notice' : 'on', id: 'm' + crypto.randomBytes(5).toString('hex'), startedAt: t, zeroAt: t + notice * MIN, until: t + notice * MIN + dur * MIN, msg: typeof o.msg === 'string' ? o.msg : '', by: o.by || null, byPseudo: o.byPseudo || null, endedAt: 0 };
    if (notice) { changed(); console.log(`[maint] notice: update in ${notice} min`); }
    else goOn('now');
    return null;
  }
  function extend(dur) {
    if (st.phase === 'off') return 'off';
    if (!Number.isInteger(dur) || dur < 1 || dur > 480) return 'dur';
    st.until = Math.max(now(), st.zeroAt) + dur * MIN; changed(); return null;
  }
  // a restart in the middle: the notice ran out while the server was down, or the planned end passed
  if (st.phase === 'notice' && now() >= st.zeroAt) { st.phase = 'on'; save(); }
  if (st.phase === 'on' && st.until && now() >= st.until) end('auto', null);
  if (st.phase !== 'off') console.log(`[maint] resumed after a restart: ${st.phase}, zero ${new Date(st.zeroAt).toISOString()}, until ${new Date(st.until).toISOString()}`);
  console.log(`[maint] release tag: ${REL || '(none)'}`);
  const timer = setInterval(() => {
    const t = now();
    if (st.phase === 'notice' && t >= st.zeroAt) goOn('countdown');
    else if (st.phase === 'on' && st.until && t >= st.until) end('auto', null);
  }, 250); if (timer.unref) timer.unref();

  /* ---------- HTTP ---------- */
  function cors(req) {
    const origin = req.headers.origin; if (!origin) return {};
    const o = String(origin).toLowerCase().replace(/\/$/, ''), O = api.ORIGINS || new Set();
    let same = false; try { same = new URL(o).host === String(req.headers.host || '').toLowerCase(); } catch { /* none */ }
    if (!O.size) return { 'Access-Control-Allow-Origin': '*' };
    return same || O.has(o) ? { 'Access-Control-Allow-Origin': String(origin), Vary: 'Origin' } : {};
  }
  function http(req, res) {
    const url = String(req.url || '');
    if (!url.startsWith('/api/maint')) return false;
    let u; try { u = new URL(url, 'http://x'); } catch { return false; }
    if (u.pathname !== '/api/maint' && u.pathname !== '/api/maint/live') return false;
    const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...cors(req) };
    let done = false;
    const endRes = (code, obj) => { if (done) return; done = true; try { res.writeHead(code, headers); res.end(JSON.stringify(obj)); } catch { /* gone */ } };
    if (req.method === 'OPTIONS') { done = true; res.writeHead(204, { ...headers, 'Access-Control-Allow-Methods': 'GET', 'Access-Control-Max-Age': '600' }); res.end(); return true; }
    if (req.method !== 'GET') { endRes(405, { err: 'method' }); req.resume(); return true; }
    req.resume();
    const fwd = api.TRUST_PROXY ? String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() : '';
    const ip = fwd || (req.socket && req.socket.remoteAddress) || '?';
    if (u.pathname === '/api/maint') { endRes(200, view()); return true; }
    const k = String(u.searchParams.get('k') || '').slice(0, 40);
    if (k !== key()) { endRes(200, view()); return true; }
    const n = perIp.get(ip) || 0;
    if (n >= 6 || waiting.size >= 4000) { endRes(200, view()); return true; }       // too many held for this address: answer now, the page waits on its side
    perIp.set(ip, n + 1);
    const w = { end: (code, obj) => { clearTimeout(w.t); if (waiting.delete(w)) { const m = (perIp.get(ip) || 1) - 1; if (m <= 0) perIp.delete(ip); else perIp.set(ip, m); } endRes(code, obj); } };
    w.t = setTimeout(() => w.end(200, view()), HOLD);
    waiting.add(w);
    res.on('close', () => { if (waiting.has(w)) w.end(200, view()); });
    return true;
  }

  return {
    http, view, start, end: by => end('manual', by), extend, phase: () => st.phase, rel: REL,
    /** Is a new room, join, quick play or match start refused for this socket? Admins test during maintenance. */
    blocks(isAdminSock) { return st.phase !== 'off' && !isAdminSock; },
    welcome() { return st.phase !== 'off' ? { mt: view(), rel: REL } : { rel: REL }; },
    get state() { return { ...st }; },
    close() { clearInterval(timer); for (const w of [...waiting]) w.end(200, view()); },
  };
};
module.exports.releaseTag = releaseTag;
