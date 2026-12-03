'use strict';
/* FRONT ZÉRO — season ranking of the living front, its top-3 rewards, the hall of fame and the titles (server). Created by account-server.js
   (guarded: without this file, or without front-war.js, there is no ranking and everything else runs as before).
   Who is ranked: Google accounts only. A signed-in page links its anonymous front identity to its account here (POST /api/front/link, the
   session checked by account-server.js, never anything the page claims); front-war.js keeps one identity per account (st.acct) and also links
   it itself at the end of a match played with the account's session. Points = the identity's season points (pl.pts, already capped per hour,
   day and address); ties: whoever reached the score first. A banned account (normal or total ban) is left out while the ban runs; an admin
   can take a cheater out of the ranking (st.rx, kept across seasons) and put him back.
   Season close (front-war.js endSeason keeps the final standings in the season's history entry): the podium is chosen ONCE among the eligible
   accounts (saved before anything is given), then each place is granted through Admin.adjust (exactly once per device; the server wallet for the
   Éclats) with its grant entries in the same account write (account-store.js excl), so a restart in the middle never gives twice:
     1st  front-s<n>-champion (outfit) + title champion-s<n> + picture laurier
     2nd  fin-front-s<n>-vice (finish for every weapon) + title vice-champion-s<n> + laurier
     3rd  2 000 Éclats + title podium-s<n> + laurier
   An item of a season that has not shipped yet (exclusive-data.js SEASONS) is granted as « récompense à venir » (pending) and given when a
   later version ships it (convertPending, at start and every 6 hours). Every grant is logged in admin-log.jsonl (front_podium, front_reward,
   adjust). The hall of fame (every season's top 3, pseudo and picture as they were) lives in the front state (st.fame) and in
   <data dir>/front-fame.json.
   Routes (through account-server.js http(): origin check, JSON, "Cache-Control: no-store", rate limits; sessions are never rotated here):
     GET  /api/front/rank                 public  { season, now, total, top: [{ r, p, av, s, pts, ti? }] (100), items, fame }
     GET  /api/front/rank/me              session { linked, side, pts, rank, total, why?, title, titles, pend, last? }
     POST /api/front/link   { id?, sig? } session { id, sig, me, linked: 1, fresh?: 1 }   this page's identity, or the account's own
     GET  /api/me/titles                  session { title, titles: [ids], pend: [ids] }
     POST /api/me/titles    { title }     session { title }   a granted title, or null for none
     GET  /api/titles?p=<pseudo>,...      public  { ti: { pseudo: title id | null } }   (lobby, scoreboard; at most 24)
     GET  /api/admin/front                admin   ranking with every account (banned and excluded marked), podium preview, exclusions, fame
     POST /api/admin/front/exclude { id, reason } | /restore { id }     admin, logged front_exclude / front_restore
     POST /api/admin/front/close           admin, TEST SERVERS ONLY (FZ_FRONT_TEST_CLOSE=1 and not on Render): closes the season now
     POST /api/admin/front/test-push { side, map, pts }   same test servers only: a side's points on a map (flips a territory for a test)
     GET | POST /api/admin/front/launch                     [reset-lancement] the owner's « Remise à zéro pour le lancement » (front-launch.js) */

const fs = require('fs'), path = require('path');
let EX = null; try { EX = require('./exclusive-data.js'); } catch (e) { console.warn('[front-rank] exclusive-data.js unavailable:', e.message); }
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const ACCT_RE = /^[a-f0-9]{32}$/, PSEUDO_RE = /^[A-Za-z0-9_-]{3,16}$/;

function createRank(api) {
  const { store, Admin, withSession, body, shape, allowAcct } = api;
  const env = api.env || process.env, now = api.now || Date.now, writeAtomic = api.writeAtomic;
  const front = typeof api.front === 'function' ? api.front : () => null;
  const F = () => { try { const f = front(); return f && f.ready && f.link ? f : null; } catch { return null; } };
  const TEST_CLOSE = env.FZ_FRONT_TEST_CLOSE === '1' && !env.RENDER && !env.RENDER_SERVICE_ID && !env.RENDER_EXTERNAL_URL;       // never on Render
  if (env.FZ_FRONT_TEST_CLOSE === '1') console.warn(`[front-rank] test season close ${TEST_CLOSE ? 'ON (test server)' : 'refused: this looks like Render'}`);
  const log = (action, rec, details) => (Admin && Admin.logSys ? Admin.logSys('front', action, rec, details) : Promise.resolve());

  /* ---------- hall of fame: st.fame, mirrored on the data disk ---------- */
  const FAME_FILE = path.join(store.dir, 'front-fame.json');
  let fameFile = [];
  try { if (fs.existsSync(FAME_FILE)) { const o = JSON.parse(fs.readFileSync(FAME_FILE, 'utf8')); if (isObj(o) && Array.isArray(o.list)) fameFile = o.list.filter(isObj); } } catch (e) { console.error('[front-rank] front-fame.json unreadable, kept aside:', e.message); try { fs.renameSync(FAME_FILE, FAME_FILE + '.damaged-' + Date.now()); } catch { /* left */ } }
  let fameChain = Promise.resolve();
  function fameList() {       // st.fame and the file, by season id (the state wins; the file brings back what a lost state forgot)
    const f = F(), map = new Map();
    for (const e of fameFile) if (e && typeof e.id === 'string') map.set(e.id, e);
    if (f && Array.isArray(f.state.fame)) for (const e of f.state.fame) if (e && typeof e.id === 'string') map.set(e.id, e);
    return [...map.values()].sort((a, b) => (a.n | 0) - (b.n | 0));
  }
  function addFame(h) {
    const f = F(); if (!f) return;
    const e = { id: h.id, n: h.n, end: h.end, winner: h.winner || null, pod: (h.pod || []).map(x => ({ r: x.r, acct: x.acct, pseudo: x.pseudo, av: x.av || null, side: x.side, pts: x.pts, ti: x.ti || null, ...(x.gone ? { gone: 1 } : null) })) };
    if (!Array.isArray(f.state.fame)) f.state.fame = [];
    const i = f.state.fame.findIndex(x => x && x.id === e.id); if (i >= 0) f.state.fame[i] = e; else f.state.fame.push(e);
    fameFile = fameList(); f.touch();
    if (writeAtomic) fameChain = fameChain.then(() => writeAtomic(FAME_FILE, JSON.stringify({ v: 1, list: fameFile }))).catch(e2 => console.error('[front-rank] front-fame.json write failed:', e2 && e2.message));
  }
  const famePublic = () => fameList().map(e => ({ id: e.id, n: e.n, end: e.end, winner: e.winner, pod: (e.pod || []).map(x => ({ r: x.r, p: x.pseudo, av: x.av || null, s: x.side, pts: x.pts, ...(x.ti ? { ti: x.ti } : null) })) }));

  /* ---------- the ranking ---------- */
  /** Why an account is not ranked right now, or null. */
  function outWhy(acct, st) {
    const m = store.metaOf ? store.metaOf(acct) : null;
    if (!m) return 'gone';
    if (m.ban) return 'banned';
    if (st && st.rx && st.rx[acct]) return 'excluded';
    return null;
  }
  let cache = { key: '', at: 0, list: [] };
  /** The eligible accounts, best first: [{ r, acct, fid, side, pts, at, m }] (recomputed at most every 5 s, or when the front changed). */
  function ranking() {
    const f = F(); if (!f) return [];
    const st = f.state, key = st.season + '|' + st.rev, t = Date.now();
    if (cache.key === key && t - cache.at < 5000) return cache.list;
    const list = []; for (const e of f.standings()) if (!outWhy(e.acct, st)) list.push({ ...e, r: list.length + 1 });
    cache = { key, at: t, list };
    return list;
  }
  const seasonOf = f => { const st = f.state; return { id: st.season, n: st.sn, start: st.sStart, end: st.sEnd, days: st.sDays }; };
  function itemsOf(n) { if (!EX) return null; const s = EX.season(n); return { n, outfit: s.outfit, finish: s.finish, titles: s.titles, avatar: s.avatar, ec: s.ec }; }
  let pubCache = { key: '', at: 0, text: '' };
  function pubRank(ctx) {
    ctx.req.resume();
    const f = F(); if (!f) return ctx.end(503, { v: 1, err: 'front_off' }, { 'Retry-After': '5' });
    const list = ranking(), t = Date.now(), key = f.state.season + '|' + f.state.rev + '|' + list.length;
    if (pubCache.key !== key || t - pubCache.at > 5000) {
      const top = list.slice(0, 100).map(e => { const m = store.metaOf(e.acct) || {}; return { r: e.r, p: m.pseudo || '?', av: m.av || null, s: e.side, pts: e.pts, ...(m.ti ? { ti: m.ti } : null) }; });
      pubCache = { key, at: t, obj: { v: 1, season: seasonOf(f), now: f.now(), total: list.length, top, items: itemsOf(f.state.sn), fame: famePublic(), ...(TEST_CLOSE ? { test: 1 } : null) } };
    }
    return ctx.end(200, { ...pubCache.obj, now: f.now() });
  }
  /** This account's place: { linked, side, pts, rank, total, why? } */
  function meOf(acct, f) {
    const fid = f.fidOf(acct); if (!fid) return { linked: false, rank: null, total: ranking().length };
    const pl = f.state.players[fid] || null, list = ranking(), i = list.findIndex(e => e.acct === acct), why = outWhy(acct, f.state);
    return { linked: true, side: pl ? pl.s : null, pts: pl ? Math.round(pl.pts || 0) : 0, m: pl ? pl.m | 0 : 0, rank: i >= 0 ? i + 1 : null, total: list.length, ...(why ? { why } : !pl || !(pl.pts > 0) ? { why: 'nopts' } : null) };
  }
  function titlesOf(acct) {
    const list = store.exclList ? store.exclList(acct) : [];
    return { title: store.titleOf ? store.titleOf(acct) : null, titles: list.filter(e => e.kind === 'title' && !e.pending).map(e => e.id), pend: list.filter(e => e.pending).map(e => e.id), excl: list.filter(e => !e.pending).map(e => e.id) };
  }
  /** The last podium this account reached (hall of fame): { id, n, r, end } | null */
  function lastPodium(acct) { const l = fameList(); for (let i = l.length - 1; i >= 0; i--) { const x = (l[i].pod || []).find(p => p.acct === acct); if (x) return { id: l[i].id, n: l[i].n, r: x.r, end: l[i].end }; } return null; }
  function meRank(ctx) {
    return withSession(ctx, s => {
      ctx.req.resume();
      const f = F(); if (!f) return ctx.end(503, { v: 1, err: 'front_off' });
      return ctx.end(200, { v: 1, ...meOf(s.id, f), ...titlesOf(s.id), last: lastPodium(s.id), season: seasonOf(f), now: f.now() });
    }, false);
  }
  function linkRoute(ctx) {
    return withSession(ctx, async s => {
      if (allowAcct && !allowAcct(s.id)) { ctx.req.resume(); return ctx.end(429, { v: 1, err: 'rate_limited' }, { 'Retry-After': '3' }); }
      const b = await body(ctx, 2048); if (b === null) return;
      const bad = shape(b, [], ['id', 'sig']); if (bad) return ctx.end(400, { v: 1, err: 'schema', path: bad });
      if ((b.id !== undefined && typeof b.id !== 'string') || (b.sig !== undefined && b.sig !== null && typeof b.sig !== 'string')) return ctx.end(400, { v: 1, err: 'schema', path: 'id' });
      const f = F(); if (!f) return ctx.end(503, { v: 1, err: 'front_off' });
      const r = f.link(s.id, b); if (r.code) return ctx.end(400, { v: 1, err: r.code });
      cache.at = 0;
      return ctx.end(200, { v: 1, ...r, rank: meOf(s.id, f) });
    }, false);
  }
  /* ---------- titles ---------- */
  function myTitles(ctx) { return withSession(ctx, s => { ctx.req.resume(); return ctx.end(200, { v: 1, ...titlesOf(s.id) }); }, false); }
  function setTitle(ctx) {
    return withSession(ctx, async s => {
      if (allowAcct && !allowAcct(s.id)) { ctx.req.resume(); return ctx.end(429, { v: 1, err: 'rate_limited' }, { 'Retry-After': '3' }); }
      const b = await body(ctx, 512); if (b === null) return;
      const bad = shape(b, ['title']); if (bad) return ctx.end(400, { v: 1, err: 'schema', path: bad });
      if (b.title !== null && (typeof b.title !== 'string' || !EX || EX.kindOf(b.title) !== 'title')) return ctx.end(400, { v: 1, err: 'schema', path: 'title' });
      const r = store.setTitle(s.id, b.title); if (!r) return ctx.end(401, { v: 1, err: 'auth' });
      if (r.err) return ctx.end(403, { v: 1, err: r.err });
      await r.saved; cache.at = 0; pubCache.at = 0;
      return ctx.end(200, { v: 1, title: store.titleOf(s.id) });
    }, false);
  }
  function pubTitles(ctx) {
    ctx.req.resume();
    const raw = String(ctx.u.searchParams.get('p') || ''), list = raw ? raw.split(',') : [];
    if (!list.length || list.length > 24 || raw.length > 24 * 17 || !list.every(p => PSEUDO_RE.test(p))) return ctx.end(400, { v: 1, err: 'schema', path: 'p' });
    return ctx.end(200, { v: 1, ti: store.titlesOf ? store.titlesOf([...new Set(list)]) : {} });
  }

  /* ---------- season close: podium, rewards, hall of fame ---------- */
  /** Gives place e of season h (once: the title of that place in the account's grants means it is done). -> { ok, items, title } | { gone } | { ok: false } */
  async function grant(h, e) {
    if (!EX || !Admin || !Admin.adjust) return { ok: false };
    const rec = store.get(e.acct); if (!rec) return { gone: true, items: [] };
    const ti = EX.titleOf(h.n, e.r), rw = EX.rewards(h.n, e.r);
    if (store.exclList(e.acct).some(x => x.id === ti)) return { ok: true, items: rw, title: ti, already: true };
    const ops = [], excl = [];
    for (const x of rw) {
      if (x.kind === 'ec') { ops.push({ kind: 'add', field: 'ec', value: x.value }); continue; }
      excl.push({ id: x.id, season: h.n, rank: e.r, by: 'front', ...(x.pending ? { pending: true } : null) });
      if (x.pending || x.kind === 'title') continue;
      ops.push({ kind: 'add', field: x.kind === 'outfit' ? 'cos.out' : x.kind === 'finish' ? 'cos.fin' : 'avOwned', value: [x.id] });
    }
    const r = await Admin.adjust(e.acct, ops, 'front', { excl, ...(store.titleOf(e.acct) ? null : { title: ti }) });       // a first title is shown at once
    if (!r.ok) { console.error('[front-rank] grant failed', h.id, e.r, r.err, r.path || ''); return { ok: false }; }
    await log('front_reward', rec, { season: h.id, rank: e.r, pts: e.pts, items: rw.map(x => (x.kind === 'ec' ? { kind: 'ec', value: x.value } : { kind: x.kind, id: x.id, ...(x.pending ? { pending: true } : null) })) });
    console.log(`[front-rank] ${h.id}: place ${e.r} granted to ${rec.pseudo}${rw.some(x => x.pending) ? ' (part pending: récompense à venir)' : ''}`);
    return { ok: true, items: rw, title: ti };
  }
  async function closeSeasons() {
    const f = F(); if (!f) return 0;
    const st = f.state; let done = 0;
    for (const h of st.hist) {
      if (!isObj(h) || !Array.isArray(h.rank) || h.done) continue;
      if (!Array.isArray(h.pod)) {       // the podium is chosen once and saved before anything is given
        const pod = [], skip = [];
        for (const e of h.rank) {
          if (pod.length >= 3) break;
          const why = outWhy(e.acct, st); if (why) { skip.push({ acct: e.acct, pts: e.pts, why }); continue; }
          const m = store.metaOf(e.acct);
          pod.push({ r: pod.length + 1, acct: e.acct, pseudo: m.pseudo, av: m.av || null, side: e.side, pts: e.pts });
        }
        h.pod = pod; if (skip.length) h.skip = skip;
        f.touch(); try { await f.flushNow(); } catch (e) { console.error('[front-rank] podium save', e && e.message); }
        await log('front_podium', { id: null, pseudo: h.id }, { season: h.id, winner: h.winner, pod: pod.map(x => ({ r: x.r, acct: x.acct, pseudo: x.pseudo, pts: x.pts })), skipped: skip });
        console.log(`[front-rank] ${h.id} closed: ${pod.map(x => x.r + '. ' + x.pseudo + ' (' + x.pts + ')').join(', ') || 'nobody ranked'}`);
      }
      for (const e of h.pod) {
        if (e.done) continue;
        const r = await grant(h, e);
        if (!r.ok && !r.gone) return done;       // the next tick tries again
        e.done = 1; e.ti = r.title || null; if (r.gone) e.gone = 1; f.touch();
      }
      h.done = 1; h.rank = h.rank.slice(0, 10); f.touch();
      addFame(h); done++; cache.at = 0; pubCache.at = 0;
    }
    return done;
  }
  /** Pending rewards (« récompense à venir ») of the podiums whose item has shipped since: given now. */
  async function convertPending() {
    if (!EX || !Admin || !Admin.adjust || hold) return 0;
    let n = 0;
    for (const fm of fameList()) for (const x of fm.pod || []) {
      if (!x.acct || !store.get(x.acct)) continue;
      const due = store.exclList(x.acct).filter(e => e.pending && EX.shipped(e.id));
      if (!due.length) continue;
      if (hold) return n;       // [reset-lancement] the launch reset started meanwhile
      const ops = due.map(e => ({ kind: 'add', field: e.kind === 'outfit' ? 'cos.out' : 'cos.fin', value: [e.id] }));
      const r = await Admin.adjust(x.acct, ops, 'front', { excl: due.map(e => ({ id: e.id, season: e.season, rank: e.rank, by: 'front' })) });
      if (r.ok) { n++; await log('front_reward_shipped', { id: x.acct, pseudo: x.pseudo }, { season: fm.id, items: due.map(e => e.id) }); }
    }
    return n;
  }
  let closing = null, hold = false;       // hold [reset-lancement]: no season close and no pending grant while the launch reset runs (front-launch.js)
  function closeTick() {
    if (hold) return Promise.resolve(0);
    if (!closing) closing = closeSeasons().catch(e => { console.error('[front-rank] close', e); return 0; }).finally(() => { closing = null; });
    return closing;
  }
  const timer = setInterval(closeTick, 20000); timer.unref();
  { let tries = 0; const first = () => { if (F()) { closeTick().then(() => convertPending()).catch(e => console.error('[front-rank] pending', e)); } else if (++tries < 60) setTimeout(first, 2000).unref(); }; setTimeout(first, 1500).unref(); }
  setInterval(() => { convertPending().catch(e => console.error('[front-rank] pending', e)); }, 6 * 36e5).unref();

  /* ---------- admin ---------- */
  function adminView(ctx, s, extra) {
    ctx.req.resume();
    const f = F(); if (!f) return ctx.end(503, { v: 1, err: 'front_off' });
    const st = f.state, all = f.standings(), elig = ranking();
    const rows = all.slice(0, 150).map(e => { const m = store.metaOf(e.acct) || {}, why = outWhy(e.acct, st), x = st.rx && st.rx[e.acct]; return { acct: e.acct, pseudo: m.pseudo || null, av: m.av || null, side: e.side, pts: e.pts, at: e.at, m: e.m, r: why ? null : (elig.find(q => q.acct === e.acct) || {}).r || null, ...(why ? { why } : null), ...(x ? { rx: { at: x.at, by: x.by, byPseudo: Admin && Admin.pseudoOf ? Admin.pseudoOf(x.by) : null, reason: x.reason || '' } } : null), ...(m.ti ? { ti: m.ti } : null) }; });
    const podium = elig.slice(0, 3).map(e => { const m = store.metaOf(e.acct) || {}; return { r: e.r, acct: e.acct, pseudo: m.pseudo, pts: e.pts, side: e.side, items: EX ? EX.rewards(st.sn, e.r) : [] }; });
    const rx = Object.keys(st.rx || {}).map(a => ({ acct: a, pseudo: store.metaOf(a) ? store.metaOf(a).pseudo : null, at: st.rx[a].at, by: st.rx[a].by, byPseudo: Admin && Admin.pseudoOf ? Admin.pseudoOf(st.rx[a].by) : null, reason: st.rx[a].reason || '' }));
    const open = st.hist.filter(h => isObj(h) && Array.isArray(h.rank) && !h.done).map(h => h.id);
    return ctx.end(200, { v: 1, season: { ...seasonOf(f), now: f.now() }, test: TEST_CLOSE ? 1 : 0, total: elig.length, linked: Object.keys(st.acct || {}).length, rows, podium, rx, open, items: itemsOf(st.sn), fame: fameList(), ...(Launch ? { launch: Launch.brief() } : null), ...extra });       // launch [reset-lancement]
  }
  async function adminAct(ctx, s, keys) {
    if (allowAcct && !allowAcct(s.id)) { ctx.req.resume(); ctx.end(429, { v: 1, err: 'rate_limited' }, { 'Retry-After': '3' }); return null; }
    const b = await body(ctx, 2048); if (b === null) return null;
    const bad = shape(b, keys[0], keys[1] || []); if (bad) { ctx.end(400, { v: 1, err: 'schema', path: bad }); return null; }
    if (b.id !== undefined && !(typeof b.id === 'string' && ACCT_RE.test(b.id))) { ctx.end(400, { v: 1, err: 'schema', path: 'id' }); return null; }
    const f = F(); if (!f) { ctx.end(503, { v: 1, err: 'front_off' }); return null; }
    return { b, f };
  }
  async function exclude(ctx, s, extra) {
    const a = await adminAct(ctx, s, [['id'], ['reason']]); if (!a) return;
    const { b, f } = a, rec = store.get(b.id); if (!rec) return ctx.end(404, { v: 1, err: 'not_found' });
    const reason = b.reason === undefined ? '' : typeof b.reason === 'string' ? b.reason.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 200) : null;
    if (reason === null) return ctx.end(400, { v: 1, err: 'schema', path: 'reason' });
    if (!f.state.rx) f.state.rx = {};
    const was = !!f.state.rx[b.id];
    f.state.rx[b.id] = { at: now(), by: s.id, reason }; f.touch(); cache.at = 0; pubCache.at = 0;
    await log('front_exclude', rec, { reason, was, season: f.state.season, by: s.rec.pseudo });
    return ctx.end(200, { v: 1, ok: 1, was, ...extra });
  }
  async function restore(ctx, s, extra) {
    const a = await adminAct(ctx, s, [['id']]); if (!a) return;
    const { b, f } = a, rec = store.get(b.id) || { id: b.id, pseudo: null };
    const was = !!(f.state.rx && f.state.rx[b.id]);
    if (!was) return ctx.end(400, { v: 1, err: 'not_excluded' });
    delete f.state.rx[b.id]; f.touch(); cache.at = 0; pubCache.at = 0;
    await log('front_restore', rec, { season: f.state.season, by: s.rec.pseudo });
    return ctx.end(200, { v: 1, ok: 1, ...extra });
  }
  async function closeNow(ctx, s, extra) {
    const a = await adminAct(ctx, s, [[]]); if (!a) return;
    if (!TEST_CLOSE) return ctx.end(403, { v: 1, err: 'test_only' });
    const id = a.f.forceClose(); if (!id) return ctx.end(503, { v: 1, err: 'front_off' });
    await log('front_test_close', { id: null, pseudo: id }, { season: id, by: s.rec.pseudo });
    await closeTick();
    const h = a.f.state.hist.find(x => x && x.id === id);
    return ctx.end(200, { v: 1, ok: 1, closed: id, pod: h && h.pod ? h.pod.map(x => ({ r: x.r, pseudo: x.pseudo, pts: x.pts, done: !!x.done })) : [], season: seasonOf(a.f), ...extra });
  }

  /** Test servers only: a side's points on a map (the live home map test flips a territory without playing a match). */
  async function testPush(ctx, s, extra) {
    const a = await adminAct(ctx, s, [['side', 'map', 'pts']]); if (!a) return;
    if (!TEST_CLOSE) return ctx.end(403, { v: 1, err: 'test_only' });
    const r = a.f.testPush(a.b.side, a.b.map, Number(a.b.pts)); if (!r) return ctx.end(400, { v: 1, err: 'schema' });
    await log('front_test_push', { id: null, pseudo: String(a.b.map).slice(0, 20) }, { side: a.b.side, pts: a.b.pts, flipped: r.flipped || null });
    return ctx.end(200, { v: 1, ok: 1, ...r, ...extra });
  }
  const gate = Admin && Admin.gate ? Admin.gate : null;
  /* [reset-lancement] the owner's « Remise à zéro pour le lancement » (front-launch.js: backup, fresh season 1, ranking and hall of fame emptied).
     Without that file: no such action, everything else as before. */
  let Launch = null;
  if (gate) {
    try {
      Launch = require('./front-launch.js').createLaunch({ store, Admin, F, body, shape, allowAcct, gate, fameFile: FAME_FILE, fameList, ranking,
        busy: () => !!closing, hold: on => { hold = !!on; }, clear: () => { cache.at = 0; pubCache.at = 0; },
        resetFame: list => { fameFile = Array.isArray(list) ? list.filter(isObj) : []; const text = JSON.stringify({ v: 1, list: fameFile }); const p = fameChain.then(() => (writeAtomic ? writeAtomic(FAME_FILE, text) : undefined)); fameChain = p.catch(e => console.error('[front-rank] front-fame.json write failed:', e && e.message)); return p; } });
    } catch (e) { Launch = null; console.warn('[front-rank] launch reset unavailable:', e.message); }
  }
  const routes = {
    'GET /api/front/rank': ['read', pubRank], 'GET /api/front/rank/me': ['read', meRank], 'POST /api/front/link': ['write', linkRoute],
    'GET /api/me/titles': ['read', myTitles], 'POST /api/me/titles': ['write', setTitle], 'GET /api/titles': ['read', pubTitles],
    ...(gate ? { 'GET /api/admin/front': ['read', gate(adminView)], 'POST /api/admin/front/exclude': ['write', gate(exclude)], 'POST /api/admin/front/restore': ['write', gate(restore)], 'POST /api/admin/front/close': ['write', gate(closeNow)], 'POST /api/admin/front/test-push': ['write', gate(testPush)] } : null),
    ...(Launch ? Launch.routes : null),       // [reset-lancement] GET | POST /api/admin/front/launch
  };
  return { routes, ranking, closeTick, convertPending, fame: fameList, testClose: TEST_CLOSE, close: () => clearInterval(timer) };
}

module.exports = { createRank };
