'use strict';
/* FRONT ZÉRO — match statistics for the admins (ADMIN › STATS), server side. Required by server/server.js (at the game root like mapnotes-server.js);
   without it: no statistics, nothing else changes.
   What the pages send (match-stats.js), end of match only, never during one:
     POST /api/stats/match  {mode, online, dur, total, parts, n, boost, lvl, won, left, gid?}   -> 204
       parts: {part, win, draw, perf, streak, first, boost, solo} (credits of each line of the payout; solo is negative), n: the session streak index,
       boost: the new-recruit match index (0 = none), lvl: the player's level, left: the player quit before the end (paid 0).
     POST /api/stats/buy    {kind, id, rarity, cur, price, gid?}                                   -> 204   a purchase in the shop (credits or Éclats)
   Who: the account of the session (Authorization: Bearer, read only, never rotated) or the guest handle (guest-admin.js: a salted fingerprint of the
   page's random guest id). No address, no device detail is stored: the address only feeds the in-memory rate limits.
   Kept in <data dir>/stats/ (atomic writes): days.json (one aggregate per day, Paris time), players.json (per player: first / last seen, active days,
   matches, first purchase), raw-YYYY-MM-DD.jsonl (the events themselves, the last 14 days only). Everything older than 90 days is removed daily.
   Admin view (owners and named admins: account-server.js adminOf):
     GET /api/admin/stats?days=7|30|90  -> activity, retention (D1 / D7 / D30 by first-seen day: accounts + guests stores + these players),
                                         economy (credits per player-day, per match by mode, payout parts, first purchase, spent vs earned, leavers),
                                         money (Éclats bought: pay-log.jsonl; FRONT+ when it exists)
   Rate limits: per address 1 event / 4 s (burst 12), per player 1 match / 20 s (burst 6) and 1 purchase / s (burst 10); admin reads 2/s (burst 20). */
const fs = require('fs'), path = require('path');

const DAY = 864e5, KEEP = 90, MAX_BODY = 2048, MAX_PLAYERS = 100000;
const PARTS = ['part', 'win', 'draw', 'perf', 'streak', 'first', 'boost', 'solo'];
const KINDS = new Set(['weapon', 'outfit', 'special', 'finish', 'gear', 'att', 'av', 'pass', 'plus', 'other']);
const MODE_RE = /^[a-z0-9_-]{1,16}$/, ID_RE = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,47}$/, RAR_RE = /^[a-z]{1,12}$/, GID_RE = /^g[A-Za-z0-9_-]{22}$/;
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const fmtDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' });
const dayKey = t => fmtDay.format(new Date(t));       // YYYY-MM-DD, Paris time
const dayNum = k => Math.round(Date.UTC(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10)) / DAY);
const keyOf = n => new Date(n * DAY).toISOString().slice(0, 10);

module.exports = function createStats(api) {
  const { dir, writeAtomic, accounts, ORIGINS, TRUST_PROXY } = api;
  const now = api.now || Date.now, env = api.env || process.env;
  const RAW_DAYS = Math.max(1, Math.min(KEEP, Number(env.FZ_STATS_RAW_DAYS) || 14));
  const D = path.join(dir, 'stats'), DAYS_FILE = path.join(D, 'days.json'), PL_FILE = path.join(D, 'players.json');
  fs.mkdirSync(D, { recursive: true, mode: 0o700 });
  const readJson = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { if (fs.existsSync(f)) { const aside = f + '.damaged-' + Date.now(); try { fs.renameSync(f, aside); } catch { /* kept */ } console.error('[stats]', path.basename(f), 'unreadable, moved aside'); } return null; } };
  const days = new Map(), players = new Map();
  { const o = readJson(DAYS_FILE); if (isObj(o) && isObj(o.days)) for (const [k, v] of Object.entries(o.days)) if (/^\d{4}-\d{2}-\d{2}$/.test(k) && isObj(v)) days.set(k, fixDay(v)); }
  { const o = readJson(PL_FILE); if (isObj(o) && isObj(o.p)) for (const [k, v] of Object.entries(o.p)) if (/^[ag]:[a-f0-9]{24,32}$/.test(k) && isObj(v)) players.set(k, { f: +v.f || 0, l: +v.l || 0, d: Array.isArray(v.d) ? v.d.filter(Number.isInteger) : [], m: v.m | 0, b: Number.isFinite(v.b) ? v.b : null, mb: Number.isInteger(v.mb) ? v.mb : null }); }
  function fixDay(v) {
    const o = { m: v.m | 0, left: v.left | 0, dur: +v.dur || 0, cr: +v.cr || 0, online: v.online | 0, solo: v.solo | 0, boosted: v.boosted | 0, parts: {}, modes: {}, buys: v.buys | 0, spentCr: +v.spentCr || 0, spentEc: +v.spentEc || 0, rar: {}, kinds: {} };
    for (const p of PARTS) o.parts[p] = isObj(v.parts) ? +v.parts[p] || 0 : 0;
    if (isObj(v.modes)) for (const [k, x] of Object.entries(v.modes)) if (MODE_RE.test(k) && isObj(x)) o.modes[k] = { m: x.m | 0, cr: +x.cr || 0, dur: +x.dur || 0 };
    if (isObj(v.rar)) for (const [k, x] of Object.entries(v.rar)) if (RAR_RE.test(k)) o.rar[k] = x | 0;
    if (isObj(v.kinds)) for (const [k, x] of Object.entries(v.kinds)) if (KINDS.has(k)) o.kinds[k] = x | 0;
    return o;
  }
  const dayOf = t => { const k = dayKey(t); let d = days.get(k); if (!d) days.set(k, d = fixDay({})); return d; };
  console.log(`[stats] ${days.size} day(s), ${players.size} player(s)`);

  /* ---------- storage ---------- */
  let chain = Promise.resolve(), timer = 0;
  function saveNow() {
    clearTimeout(timer); timer = 0;
    const a = JSON.stringify({ v: 1, days: Object.fromEntries(days) }), b = JSON.stringify({ v: 1, p: Object.fromEntries(players) });
    chain = chain.then(() => writeAtomic(DAYS_FILE, a)).then(() => writeAtomic(PL_FILE, b)).catch(e => console.error('[stats] write failed:', e && e.message));
    return chain;
  }
  const dirty = () => { if (!timer) { timer = setTimeout(saveNow, 5000); if (timer.unref) timer.unref(); } };
  function raw(t, o) {       // the last RAW_DAYS days of events, one file per day
    const line = JSON.stringify({ t, ...o }) + '\n';
    chain = chain.then(() => fs.promises.appendFile(path.join(D, 'raw-' + dayKey(t) + '.jsonl'), line, { mode: 0o600 })).catch(e => console.error('[stats] raw', e && e.message));
  }
  function purge() {
    const today = dayNum(dayKey(now())), oldest = today - KEEP + 1; let n = 0;
    for (const k of [...days.keys()]) if (dayNum(k) < oldest) { days.delete(k); n++; }
    for (const [k, p] of [...players]) { if (p.l && p.l < now() - KEEP * DAY) { players.delete(k); n++; continue; } const before = p.d.length; p.d = p.d.filter(x => x >= oldest); if (p.d.length !== before) n++; }
    try { for (const f of fs.readdirSync(D)) { const m = /^raw-(\d{4}-\d{2}-\d{2})\.jsonl$/.exec(f); if (m && dayNum(m[1]) <= today - RAW_DAYS) { fs.rmSync(path.join(D, f), { force: true }); n++; } } } catch { /* none */ }
    if (n) dirty();
    return n;
  }
  { const t1 = setTimeout(purge, 60e3), t2 = setInterval(purge, DAY); if (t1.unref) t1.unref(); if (t2.unref) t2.unref(); }

  /* ---------- who ---------- */
  const bearer = req => { const m = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(String(req.headers.authorization || '')); return m ? m[1] : null; };
  function who(req, b) {
    const A = accounts && accounts(); if (!A) return null;
    const tok = bearer(req);
    if (tok && A.store && A.store.peekSession) { const s = A.store.peekSession(tok); if (s && s.id) return 'a:' + s.id; }       // read only: the session is neither touched nor rotated
    if (typeof b.gid === 'string' && GID_RE.test(b.gid) && A.guests && A.guests.hashOf) { const h = A.guests.hashOf(b.gid); if (h) return 'g:' + h; }
    return null;
  }
  function player(k, t) {
    let p = players.get(k);
    if (!p) { if (players.size >= MAX_PLAYERS) return null; players.set(k, p = { f: t, l: t, d: [], m: 0, b: null, mb: null }); }
    p.l = Math.max(p.l, t); const dn = dayNum(dayKey(t)); if (!p.d.includes(dn)) p.d.push(dn);
    return p;
  }

  /* ---------- limits ---------- */
  const buckets = new Map();
  function take(k, rate, cap) { const t = now(); let b = buckets.get(k); if (!b) buckets.set(k, b = { n: cap, at: t }); b.n = Math.min(cap, b.n + (t - b.at) / 1000 * rate); b.at = t; if (b.n < 1) return false; b.n -= 1; return true; }
  { const sw = setInterval(() => { const t = now(); for (const [k, b] of buckets) if (t - b.at > 600e3) buckets.delete(k); }, 60e3); if (sw.unref) sw.unref(); }

  /* ---------- events ---------- */
  function validMatch(b) {
    const keys = ['mode', 'online', 'dur', 'total', 'parts', 'n', 'boost', 'lvl', 'won', 'left', 'gid'];
    for (const k of Object.keys(b)) if (!keys.includes(k)) return 'unknown:' + k.slice(0, 20);
    if (typeof b.mode !== 'string' || !MODE_RE.test(b.mode)) return 'mode';
    if (typeof b.online !== 'boolean') return 'online';
    if (typeof b.left !== 'boolean') return 'left';
    if (!int(b.dur, 0, 4 * 3600)) return 'dur';
    if (!int(b.total, 0, 100000)) return 'total';
    if (b.left && b.total !== 0) return 'total';
    if (!isObj(b.parts)) return 'parts';
    for (const k of Object.keys(b.parts)) if (!PARTS.includes(k) || !int(b.parts[k], k === 'solo' ? -100000 : 0, 100000)) return 'parts.' + k.slice(0, 12);
    const sum = PARTS.reduce((s, k) => s + (b.parts[k] | 0), 0); if (Math.max(0, sum) !== b.total) return 'parts';       // the lines add up to the payout
    if (!int(b.n, 0, 1000) || !int(b.boost, 0, 100) || !int(b.lvl, 1, 10000)) return 'n';
    if (!(b.won === true || b.won === false || b.won === null)) return 'won';
    return null;
  }
  function onMatch(b, k, t) {
    const d = dayOf(t), p = player(k, t); if (!p) return;
    if (b.left) d.left++;
    else {
      d.m++; d.dur += b.dur; d.cr += b.total; if (b.online) d.online++; else d.solo++; if (b.boost > 0) d.boosted++;
      for (const x of PARTS) d.parts[x] += b.parts[x] | 0;
      const md = d.modes[b.mode] || (d.modes[b.mode] = { m: 0, cr: 0, dur: 0 }); md.m++; md.cr += b.total; md.dur += b.dur;
      p.m++;
    }
    raw(t, { e: 'match', k, mode: b.mode, online: b.online, dur: b.dur, total: b.total, parts: b.parts, n: b.n, boost: b.boost, lvl: b.lvl, won: b.won, left: b.left });
    dirty();
  }
  function validBuy(b) {
    const keys = ['kind', 'id', 'rarity', 'cur', 'price', 'gid'];
    for (const k of Object.keys(b)) if (!keys.includes(k)) return 'unknown:' + k.slice(0, 20);
    if (!KINDS.has(b.kind)) return 'kind';
    if (b.id !== null && (typeof b.id !== 'string' || !ID_RE.test(b.id))) return 'id';
    if (b.rarity !== null && (typeof b.rarity !== 'string' || !RAR_RE.test(b.rarity))) return 'rarity';
    if (b.cur !== 'cr' && b.cur !== 'ec') return 'cur';
    if (!int(b.price, 1, 10000000)) return 'price';
    return null;
  }
  function onBuy(b, k, t) {
    const d = dayOf(t), p = player(k, t); if (!p) return;
    d.buys++; if (b.cur === 'cr') d.spentCr += b.price; else d.spentEc += b.price;
    const r = b.rarity || 'none'; d.rar[r] = (d.rar[r] | 0) + 1; d.kinds[b.kind] = (d.kinds[b.kind] | 0) + 1;
    if (p.b === null) { p.b = t; p.mb = p.m; }
    raw(t, { e: 'buy', k, kind: b.kind, id: b.id, rarity: b.rarity, cur: b.cur, price: b.price });
    dirty();
  }

  /* ---------- the admin view ---------- */
  const avg = (a, n) => (n ? a / n : 0), r1 = v => Math.round(v * 10) / 10, med = a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), i = s.length >> 1; return s.length % 2 ? s[i] : (s[i - 1] + s[i]) / 2; };
  function payLog(from) {       // Éclats bought (pay-server.js log), from this day on
    const out = [], f = path.join(dir, 'pay-log.jsonl');
    try { for (const l of fs.readFileSync(f, 'utf8').split('\n')) { if (!l.trim()) continue; try { const e = JSON.parse(l); if (isObj(e) && Number.isFinite(e.at) && e.at >= from) out.push(e); } catch { /* damaged line */ } } } catch { /* no purchase yet */ }
    return out;
  }
  function view(n) {
    const t = now(), today = dayNum(dayKey(t)), first = today - n + 1, list = [];
    for (let i = first; i <= today; i++) list.push(keyOf(i));
    // activity
    const act = new Map(list.map(k => [k, { a: 0, g: 0 }]));
    for (const [k, p] of players) for (const dn of p.d) { if (dn < first) continue; const e = act.get(keyOf(dn)); if (e) e[k[0]]++; }
    const daily = list.map(k => { const d = days.get(k) || fixDay({}), a = act.get(k); const pl = a.a + a.g;
      return { d: k, players: pl, acc: a.a, guests: a.g, matches: d.m, left: d.left, avgDur: Math.round(avg(d.dur, d.m)), perPlayer: r1(avg(d.m, pl)), cr: d.cr, spentCr: d.spentCr, spentEc: d.spentEc, buys: d.buys }; });
    const sum = f => daily.reduce((s, x) => s + f(x), 0);
    const tot = list.reduce((o, k) => { const d = days.get(k); if (!d) return o; o.m += d.m; o.left += d.left; o.dur += d.dur; o.cr += d.cr; o.online += d.online; o.solo += d.solo; o.boosted += d.boosted; o.buys += d.buys; o.spentCr += d.spentCr; o.spentEc += d.spentEc;
      for (const p of PARTS) o.parts[p] += d.parts[p]; for (const [m, x] of Object.entries(d.modes)) { const y = o.modes[m] || (o.modes[m] = { m: 0, cr: 0, dur: 0 }); y.m += x.m; y.cr += x.cr; y.dur += x.dur; }
      for (const [r, x] of Object.entries(d.rar)) o.rar[r] = (o.rar[r] | 0) + x; for (const [r, x] of Object.entries(d.kinds)) o.kinds[r] = (o.kinds[r] | 0) + x; return o; },
      { m: 0, left: 0, dur: 0, cr: 0, online: 0, solo: 0, boosted: 0, buys: 0, spentCr: 0, spentEc: 0, parts: Object.fromEntries(PARTS.map(p => [p, 0])), modes: {}, rar: {}, kinds: {} });
    const playerDays = sum(x => x.players), uniq = new Set(); for (const [k, p] of players) if (p.d.some(x => x >= first)) uniq.add(k);
    const pos = PARTS.filter(p => p !== 'solo').reduce((s, p) => s + tot.parts[p], 0);
    // retention: first-seen day by player, from the guest store, the account store and these players; « came back k days later or more »
    const firstSeen = new Map();
    const meet = (k, f, l) => { if (!(f > 0)) return; const e = firstSeen.get(k); if (!e) firstSeen.set(k, { f, l: Math.max(f, l || f) }); else { e.f = Math.min(e.f, f); e.l = Math.max(e.l, l || 0); } };
    const A = accounts && accounts();
    try { if (A && A.guests && A.guests.records) for (const r of A.guests.records()) meet('g:' + r.h, r.first, r.last); } catch { /* optional */ }
    try { if (A && A.store && A.store.scan) for (const a of A.store.scan()) meet('a:' + a.id, a.created, a.seen); } catch { /* optional */ }
    for (const [k, p] of players) meet(k, p.f, p.l);
    const cohorts = list.map(k => ({ d: k, n: 0, d1: 0, d7: 0, d30: 0 })), byDay = new Map(cohorts.map(c => [c.d, c]));
    for (const e of firstSeen.values()) {
      const c = byDay.get(dayKey(e.f)); if (!c) continue;
      c.n++; const back = e.l - e.f;
      if (back >= DAY) c.d1++; if (back >= 7 * DAY) c.d7++; if (back >= 30 * DAY) c.d30++;
    }
    const ripe = (c, k) => dayNum(c.d) + k <= today;       // the cohort is old enough to be counted for Dk
    const ret = k => { let n = 0, r = 0; for (const c of cohorts) if (ripe(c, k)) { n += c.n; r += c['d' + k]; } return n ? { n, rate: r1(100 * r / n) } : null; };
    for (const c of cohorts) for (const k of [1, 7, 30]) if (!ripe(c, k)) c['d' + k] = null;
    // first purchase of the new players of the period
    const fb = []; for (const p of players.values()) if (dayNum(dayKey(p.f)) >= first && p.b !== null) fb.push({ h: (p.b - p.f) / 3600e3, m: p.mb | 0 });
    const newPlayers = [...players.values()].filter(p => dayNum(dayKey(p.f)) >= first).length;
    // money
    const pays = payLog(first * DAY - 2 * 3600e3).filter(e => list.includes(dayKey(e.at)));
    const money = { buys: pays.length, ec: pays.reduce((s, e) => s + (e.ec | 0), 0), cents: pays.reduce((s, e) => s + (e.cents | 0), 0), test: pays.filter(e => e.test).length,
      daily: list.map(k => { const ps = pays.filter(e => dayKey(e.at) === k); return { d: k, buys: ps.length, ec: ps.reduce((s, e) => s + (e.ec | 0), 0), cents: ps.reduce((s, e) => s + (e.cents | 0), 0) }; }),
      plus: tot.kinds.plus ? { n: tot.kinds.plus } : null };
    return {
      days: n, from: list[0], to: list[list.length - 1], at: t,
      activity: { daily, players: uniq.size, playerDays, matches: tot.m, avgDur: Math.round(avg(tot.dur, tot.m)), perPlayerDay: r1(avg(tot.m, playerDays)), online: tot.online, solo: tot.solo },
      retention: { cohorts, d1: ret(1), d7: ret(7), d30: ret(30), def: 'came back at least k days after the first visit' },
      economy: {
        crPerPlayerDay: Math.round(avg(tot.cr, playerDays)), crPerMatch: Math.round(avg(tot.cr, tot.m)),
        modes: Object.entries(tot.modes).map(([m, x]) => ({ mode: m, matches: x.m, avg: Math.round(avg(x.cr, x.m)), avgDur: Math.round(avg(x.dur, x.m)) })).sort((a, b) => b.matches - a.matches),
        parts: Object.fromEntries(PARTS.map(p => [p, tot.parts[p]])), share: Object.fromEntries(PARTS.filter(p => p !== 'solo').map(p => [p, pos ? r1(100 * tot.parts[p] / pos) : 0])),
        firstBuy: { newPlayers, buyers: fb.length, medianH: fb.length ? r1(med(fb.map(x => x.h))) : null, avgH: fb.length ? r1(avg(fb.reduce((s, x) => s + x.h, 0), fb.length)) : null, medianMatches: fb.length ? med(fb.map(x => x.m)) : null },
        earned: tot.cr, spentCr: tot.spentCr, spentEc: tot.spentEc, buys: tot.buys, spentShare: tot.cr ? r1(100 * tot.spentCr / tot.cr) : null, rarity: tot.rar, kinds: tot.kinds,
        leavers: { left: tot.left, finished: tot.m, rate: tot.left + tot.m ? r1(100 * tot.left / (tot.left + tot.m)) : null },
        boosted: tot.boosted,
      },
      money,
    };
  }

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
      const tm = setTimeout(() => { if (!done) { done = true; res({ code: 408 }); req.destroy(); } }, 8000);
      req.on('data', d => { if (done) return; size += d.length; if (size > MAX_BODY) { done = true; clearTimeout(tm); req.resume(); return res({ code: 413 }); } chunks.push(d); });
      req.on('end', () => { if (done) return; done = true; clearTimeout(tm); try { res({ body: JSON.parse(Buffer.concat(chunks).toString('utf8')) }); } catch { res({ code: 400 }); } });
      req.on('error', () => { if (!done) { done = true; clearTimeout(tm); res({ code: 400 }); } });
    });
  }
  function http(req, res) {
    const url = String(req.url || '');
    if (!url.startsWith('/api/stats/') && !url.startsWith('/api/admin/stats')) return false;
    let u; try { u = new URL(url, 'http://x'); } catch { return false; }
    if (u.pathname !== '/api/stats/match' && u.pathname !== '/api/stats/buy' && u.pathname !== '/api/admin/stats') return false;
    const c = cors(req);
    const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', ...c.h };
    let sent = false;
    const end = (code, obj) => { if (sent) return; sent = true; try { res.writeHead(code, { ...headers, ...(obj === undefined ? null : { 'Content-Type': 'application/json; charset=utf-8' }) }); res.end(obj === undefined ? undefined : JSON.stringify(obj)); } catch { /* gone */ } };
    if (!c.ok) { req.resume(); end(403, { v: 1, err: 'origin' }); return true; }
    if (req.method === 'OPTIONS') { sent = true; res.writeHead(204, { ...headers, 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Max-Age': '600' }); res.end(); return true; }
    const fwd = TRUST_PROXY ? String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() : '';
    const ip = fwd || (req.socket && req.socket.remoteAddress) || '?';
    if (u.pathname === '/api/admin/stats') {
      if (req.method !== 'GET') { req.resume(); end(405, { v: 1, err: 'method' }); return true; }
      req.resume();
      if (!take('r|' + ip, 2, 20)) { end(429, { v: 1, err: 'rate_limited' }); return true; }
      const A = accounts && accounts(), acct = A && typeof A.adminOf === 'function' ? A.adminOf(bearer(req)) : null;
      if (!acct) { end(403, { v: 1, err: 'forbidden' }); return true; }
      const n = Number(u.searchParams.get('days') || 7); if (![7, 30, 90].includes(n)) { end(400, { v: 1, err: 'schema', path: 'days' }); return true; }
      try { end(200, { v: 1, ...view(n) }); } catch (e) { console.error('[stats] view', e && e.message); end(500, { v: 1, err: 'server_error' }); }
      return true;
    }
    if (req.method !== 'POST') { req.resume(); end(405, { v: 1, err: 'method' }); return true; }
    if (!take('i|' + ip, 0.25, 12)) { req.resume(); end(429, { v: 1, err: 'rate_limited' }); return true; }
    readBody(req).then(r => {
      if (r.code) return end(r.code, { v: 1, err: ({ 400: 'bad_body', 408: 'timeout', 413: 'too_large', 415: 'json_only' })[r.code] });
      const b = r.body; if (!isObj(b)) return end(400, { v: 1, err: 'schema', path: 'body' });
      const isMatch = u.pathname === '/api/stats/match', bad = isMatch ? validMatch(b) : validBuy(b);
      if (bad) return end(400, { v: 1, err: 'schema', path: bad });
      const k = who(req, b); if (!k) return end(204);       // nobody known (an old page): nothing kept
      if (!(isMatch ? take('m|' + k, 1 / 20, 6) : take('b|' + k, 1, 10))) return end(429, { v: 1, err: 'rate_limited' });
      const t = now(); if (isMatch) onMatch(b, k, t); else onBuy(b, k, t);
      return end(204);
    }).catch(e => { console.error('[stats] event', e && e.message); end(500, { v: 1, err: 'server_error' }); });
    return true;
  }
  return { http, view, purge, flush: saveNow, get days() { return days.size; }, get players() { return players.size; } };
};
module.exports.dayKey = dayKey;
