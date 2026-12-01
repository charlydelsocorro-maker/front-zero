'use strict';
/* FRONT ZÉRO — guests (players without a Google account) for the admins, server side. Required by account-server.js; without this file there
   is no INVITÉS tab and guests play exactly as before (the addresses of a total ban still apply to them).
   Identity: each page makes a random guest id once (guest-link.js, localStorage 'frontzero.gid', 128 random bits) and sends it with create / join /
   quick (m.gid, with the kind of screen m.gp: d desktop, p phone, t tablet). The server keeps only a salted fingerprint of it (account-store.js
   ipHash, 'guest:' prefix), 24 hex characters: the handle `h` the admins see (shortened) and use. The raw id is never stored, logged nor sent back.
   A page signed in to an account: the id is dropped unread.
   Kept per guest, in <data dir>/guests.json (atomic writes): handle, pseudo (and the 5 before), first and last seen, matches played, screen kind,
   the salted hashes of its last 6 addresses (30 days, only for a ban), chat mute, a pseudo forced by an admin, an admin note, the ban (mirror of
   total-ban.js), progress edits waiting for the device. 90 days after the last visit the guest is forgotten, unless a ban still runs; at most
   5000 guests (the least recently seen without a running ban go first).
   Admin routes (owners and named admins: the account routes' origin check, address limits and session gate; writes also the per-admin limit):
     GET  /api/admin/guests?q=&f=all|online|recent|banned&h=  -> {items, total, counts, guest?}   (h: the open card too)
     GET  /api/admin/guest?h=                               -> {guest}
     POST /api/admin/guest/kick   {h}                       -> {kicked}           out of the match now (code 4001); may come back
     POST /api/admin/guest/mute   {h, on}                   -> {mute, live}       chat and emotes dropped, at every visit until lifted
     POST /api/admin/guest/rename {h, name?, reason?, clear?} -> {name, live}     forced pseudo (the old one refused for this guest), shown with the reason
     POST /api/admin/guest/ban    {h, dur, reason, shared?} -> {ban, kicked, ips, skipped, guests}   device mark + address hashes (total-ban.js)
     POST /api/admin/guest/unban  {h}                       -> {ok, was}
     POST /api/admin/guest/note   {h, note}                 -> {ok}
     POST /api/admin/guest/edit   {h, ops}                  -> {edits, sent}      credits, XP, Éclats, items (the progress lives on the device)
     GET  /api/admin/bans                                   -> {items}            every running total ban (accounts and guests) and what it blocks
     POST /api/admin/bans/shared  {id} | {h}                -> {ips, added, guests} « même box »: the addresses an admin used join a running ban
   Shared network (« même box »): a total ban leaves out the addresses an admin used in the last 30 days, unless `shared` is asked (then, or later
   with bans/shared, everyone on that connection is refused except admin sessions: guests, other accounts, Google sign-in and new accounts).
   Edits travel on the game socket: {t:'adm', op:'guest', ops:[{id, kind, field, value, at}]} at once when the guest is connected, else at its next
   create / join / quick. The page applies each id exactly once (account-adjust.js, its seen ids) and answers {t:'gack', ids}: « appliqué ».
   Guests are never ranked and never get exclusive items (front-rank.js, exclusive-data.js): the edit refuses exclusive ids. */
const fs = require('fs'), path = require('path'), crypto = require('crypto');

const H_RE = /^[a-f0-9]{24}$/, GID_RE = /^g[A-Za-z0-9_-]{22}$/, EDIT_ID = /^g[a-f0-9]{12}$/, HEX64 = /^[a-f0-9]{64}$/;
const DAY = 864e5, KEEP = 90 * DAY, IP_KEEP = 30 * DAY, RECENT = 7 * DAY, MAX_GUESTS = 5000, MAX_EDITS = 40, MAX_OPS = 12, MAX_IDS = 50;
const DUR = { '1h': 36e5, '1d': DAY, '7d': 7 * DAY, '30d': 30 * DAY, perm: null };
const PLAT = new Set(['d', 'p', 't']);
const NUMS = { xp: 1e10, cr: 1e9, ec: 1e9 };
const LISTS = new Set(['weapons', 'outfits', 'cos.fin', 'cos.out', 'gxOwned', 'attOwned', 'avOwned']);
const OBJ_ID = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,47}$/;       // the profile schema's item ids
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
let EX = null; try { EX = require('./exclusive-data.js'); } catch { EX = null; }
let AV = null; try { AV = require('./avatar-data.js'); } catch { AV = null; }

const oneLine = (v, max) => (typeof v === 'string' && v.length <= max * 2 ? v.normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : null);
const cleanName = v => { const c = oneLine(v, 32); return c === null ? null : c.replace(/[<>&"'`]/g, '').slice(0, 16).trim(); };       // server.js cleanName rules

function createGuests(api) {
  const { store, sockets = () => [], send = () => {}, leave = () => {}, logAs = () => null, isAdmin = () => false, pseudoOf = () => null } = api;
  const now = api.now || Date.now, Bans = api.bans || null, OPEN = 1;
  const FILE = path.join(store.dir, 'guests.json'), MAXN = Math.max(3, Math.min(MAX_GUESTS, Number((api.env || process.env).FZ_GUESTS_MAX) || MAX_GUESTS));       // FZ_GUESTS_MAX: tests only
  const recs = new Map();

  /* ---------- the file ---------- */
  function load() {
    if (!fs.existsSync(FILE)) return;
    try {
      const o = JSON.parse(fs.readFileSync(FILE, 'utf8'));
      for (const r of (isObj(o) && Array.isArray(o.list) ? o.list : [])) if (isObj(r) && H_RE.test(String(r.h))) recs.set(r.h, fix(r));
    } catch (e) {
      const aside = FILE + '.damaged-' + Date.now(); try { fs.renameSync(FILE, aside); } catch { /* left in place */ }
      console.error('[guests] guests.json unreadable, moved aside to', path.basename(aside), '-', e.message);
    }
  }
  function fix(r) {
    const num = v => (Number.isFinite(v) ? v : 0);
    return {
      h: r.h, name: String(r.name || 'Soldat').slice(0, 16), names: Array.isArray(r.names) ? r.names.filter(x => typeof x === 'string').slice(-5) : [],
      first: num(r.first), last: num(r.last), matches: Math.max(0, num(r.matches) | 0), plat: PLAT.has(r.plat) ? r.plat : null,
      iphs: Array.isArray(r.iphs) ? r.iphs.filter(x => isObj(x) && HEX64.test(String(x.h)) && Number.isFinite(x.at)).slice(-6) : [],
      mute: r.mute === true, forced: isObj(r.forced) && typeof r.forced.name === 'string' ? r.forced : null, blocked: Array.isArray(r.blocked) ? r.blocked.filter(x => typeof x === 'string').slice(-5) : [],
      note: typeof r.note === 'string' ? r.note.slice(0, 500) : '', noteAt: num(r.noteAt) || null, noteBy: typeof r.noteBy === 'string' ? r.noteBy : null,
      ban: isObj(r.ban) ? r.ban : null, edits: Array.isArray(r.edits) ? r.edits.filter(x => isObj(x) && EDIT_ID.test(String(x.id))).slice(-MAX_EDITS) : [],
    };
  }
  load();
  let chain = Promise.resolve(), timer = 0, savedAt = 0;
  function saveNow() {
    clearTimeout(timer); timer = 0; savedAt = now();
    const text = JSON.stringify({ v: 1, list: [...recs.values()] });
    chain = chain.then(() => fs.promises.mkdir(store.dir, { recursive: true, mode: 0o700 })).then(() => api.writeAtomic(FILE, text)).catch(e => console.error('[guests] write failed:', e && e.message));
    return chain;
  }
  const dirty = () => { if (!timer) { timer = setTimeout(saveNow, 4000); if (timer.unref) timer.unref(); } };

  /* ---------- who is who ---------- */
  const handleOf = gid => { const x = typeof store.ipHash === 'function' ? store.ipHash('guest:' + gid) : null; return x ? x.slice(0, 24) : null; };
  const banOf = rec => { const e = Bans && Bans.byGid(rec.h); return e ? { until: e.until, reason: e.reason, at: e.at, by: e.by, key: e.key, ips: e.iphs.length, held: Math.max((e.held || []).length, e.skipped | 0), shared: !!e.shared } : null; };
  /** The open game sockets of this guest. */
  function socketsOf(h) { const out = []; for (const ws of sockets()) { const p = ws && ws.player; if (p && p.gh === h && ws.readyState === OPEN) out.push(p); } return out; }
  function onlineMap() { const m = new Map(); for (const ws of sockets()) { const p = ws && ws.player; if (!p || !p.gh || ws.readyState !== OPEN) continue; const cur = m.get(p.gh); if (!cur || (!cur.room && p.room)) m.set(p.gh, p); } return m; }
  const modeOf = room => (room.mode === 'zone' && room.sq > 1 ? 'zone' + room.sq : room.mode);
  const where = p => (p.room ? { room: p.room.code, mode: modeOf(p.room), map: p.room.map, state: p.room.state, match: p.room.match ? 1 : 0 } : { room: null });
  function noteIp(rec, ip) {
    const x = typeof store.ipHash === 'function' ? store.ipHash(ip) : null; if (!x) return;
    const t = now(); rec.iphs = rec.iphs.filter(e => e.h !== x && t - e.at < IP_KEEP); rec.iphs.push({ h: x, at: t }); rec.iphs = rec.iphs.slice(-6);
  }
  const recentIps = rec => { const t = now(); return rec.iphs.filter(e => t - e.at < IP_KEEP).map(e => e.h); };
  function evict() {       // the least recently seen guest without a running ban
    let worst = null; for (const r of recs.values()) if (!banOf(r) && (!worst || r.last < worst.last)) worst = r;
    if (worst) recs.delete(worst.h);
  }
  function purge() {
    const t = now(); let n = 0;
    for (const r of [...recs.values()]) if (t - r.last > KEEP && !banOf(r)) { recs.delete(r.h); n++; }
    if (n) { console.log(`[guests] upkeep: ${n} guest(s) not seen for 90 days forgotten`); dirty(); }
    return n;
  }
  { const t1 = setTimeout(purge, 120e3), t2 = setInterval(purge, DAY); if (t1.unref) t1.unref(); if (t2.unref) t2.unref(); }
  // matches played, and « last seen » kept fresh while connected (in memory; on disk with the next save, at most once a minute for this alone)
  const tick = setInterval(() => {
    const t = now(); let seen = false, counted = false;
    for (const ws of sockets()) {
      const p = ws && ws.player; if (!p || !p.gh || ws.readyState !== OPEN) continue;
      const rec = recs.get(p.gh); if (!rec) continue;
      rec.last = t; seen = true;
      if (p.room && p.room.match && p.gMatch !== p.room.match) { p.gMatch = p.room.match; rec.matches++; counted = true; }
    }
    if (counted || (seen && t - savedAt > 60e3)) dirty();
  }, 10e3);
  if (tick.unref) tick.unref();

  /* ---------- the game socket ---------- */
  const editOut = e => ({ id: e.id, kind: e.kind, field: e.field, value: e.value, at: e.at });
  /** Sends the edits this guest's device has not confirmed yet to its open sockets. -> how many sockets */
  function deliver(rec) {
    const todo = rec.edits.filter(e => e.st !== 'ok'); if (!todo.length) return 0;
    const ps = socketsOf(rec.h); if (!ps.length) return 0;
    const t = now();
    for (const p of ps) { try { send(p, { t: 'adm', op: 'guest', ops: todo.map(editOut) }); } catch { /* closing */ } }
    for (const e of todo) if (e.st === 'wait') { e.st = 'sent'; e.sentAt = t; }
    dirty();
    return ps.length;
  }
  /** account-server.js onJoinMsg, a create / join / quick without a valid session. tell(msg) answers an error and returns false.
      -> false when the message must go no further (a banned guest; answered here). */
  function onJoin(p, m, tell, ipBan) {
    const gid = m.gid, gp = m.gp;
    delete m.gid; delete m.gp;       // never kept, never relayed
    p.gh = null;
    if (typeof gid !== 'string' || !GID_RE.test(gid)) return true;       // an older page: an anonymous guest, as before
    const h = handleOf(gid); if (!h) return true;
    const e = Bans && Bans.byGid(h);
    if (e) return tell({ t: 'error', code: 'banned', until: e.until, reason: e.reason, total: 1, key: e.key });       // the page marks the device (account-status.js)
    { const ib = ipBan ? ipBan(p.ip) : null; if (ib) return tell({ t: 'error', code: 'banned', until: ib.until, reason: '', ipban: 1 }); }       // an address of a total ban: refused, not recorded
    const t = now();
    let name = typeof m.name === 'string' ? cleanName(m.name) || '' : '';
    let rec = recs.get(h);
    if (!rec) { while (recs.size >= MAXN) { const n = recs.size; evict(); if (recs.size === n) break; } rec = fix({ h, first: t, last: t, name: name || 'Soldat' }); recs.set(h, rec); }
    rec.last = t; if (PLAT.has(gp)) rec.plat = gp;
    noteIp(rec, p.ip);
    let renamed = false;
    if (rec.forced && (!name || rec.blocked.includes(name.toLowerCase()))) { name = rec.forced.name; m.name = name; renamed = true; }       // the refused pseudo comes back as the forced one
    if (name && name !== rec.name) { rec.names = [...rec.names.filter(x => x !== rec.name), rec.name].slice(-5); rec.name = name; }
    p.gh = h;
    if (rec.mute) p.muted = true;       // admin-live.js drop(): chat and emotes
    dirty();
    setTimeout(() => {       // after the room answer: the forced pseudo, then what waits
      if (!p.ws) return;
      if (renamed) { try { send(p, { t: 'adm', op: 'guest', rename: { name: rec.forced.name, reason: rec.forced.reason || '' } }); } catch { /* gone */ } }
      deliver(rec);
    }, 120);
    return true;
  }
  /** {t:'gack', ids}: the guest page applied these edits (or had already). */
  function onAck(p, m) {
    if (!p || !p.gh || !isObj(m) || !Array.isArray(m.ids) || m.ids.length > MAX_EDITS) return;
    const rec = recs.get(p.gh); if (!rec) return;
    const ids = new Set(m.ids.filter(x => typeof x === 'string' && EDIT_ID.test(x))), t = now(); let n = 0;
    for (const e of rec.edits) if (ids.has(e.id) && e.st !== 'ok') { e.st = 'ok'; e.okAt = t; n++; }
    if (n) dirty();
  }
  const handlers = { gack: ['lobby', onAck] };

  /* ---------- views ---------- */
  const pfx = x => String(x || '').slice(0, 8);
  function banView(rec) {
    const b = banOf(rec), last = rec.ban;
    if (b) return { until: b.until, reason: b.reason, at: b.at, by: pseudoOf(b.by) || null, active: true, ips: b.ips, held: b.held, shared: b.shared, mark: true };
    return last ? { until: last.until, reason: last.reason, at: last.at, by: pseudoOf(last.by) || null, active: false, lifted: last.lifted || null } : null;
  }
  function brief(rec, onl) {
    const p = onl && onl.get(rec.h), last = rec.iphs[rec.iphs.length - 1];
    return { h: rec.h, name: rec.name, first: rec.first, last: rec.last, matches: rec.matches, plat: rec.plat, online: p ? where(p) : null,
      ban: banView(rec), mute: rec.mute, forced: !!rec.forced, pend: rec.edits.filter(e => e.st !== 'ok').length, ip: last ? pfx(last.h) : null, note: !!rec.note };
  }
  function view(rec, onl) {
    return { ...brief(rec, onl), names: rec.names.slice(), forced: rec.forced ? { name: rec.forced.name, old: rec.forced.old, reason: rec.forced.reason || '', at: rec.forced.at, by: pseudoOf(rec.forced.by) || null } : null,
      blocked: rec.blocked.slice(), note: rec.note, noteAt: rec.noteAt, noteBy: pseudoOf(rec.noteBy) || null, ips: rec.iphs.map(e => ({ p: pfx(e.h), at: e.at })).reverse(),
      edits: rec.edits.slice().reverse().map(e => ({ id: e.id, kind: e.kind, field: e.field, value: e.value, at: e.at, by: pseudoOf(e.by) || null, st: e.st, sentAt: e.sentAt || null, okAt: e.okAt || null })),
      ranked: false };
  }

  /* ---------- routes ---------- */
  const H = v => (typeof v === 'string' && H_RE.test(v) ? v : null);
  const target = rec => ({ id: 'guest:' + rec.h.slice(0, 8), pseudo: rec.name });
  function list(ctx, s, extra) {
    ctx.req.resume();
    const q = String(ctx.u.searchParams.get('q') || '').trim(), f = String(ctx.u.searchParams.get('f') || 'all');
    if (q.length > 32 || /[\u0000-\u001f]/.test(q)) return ctx.end(400, { v: 1, err: 'schema', path: 'q' });
    if (!['all', 'online', 'recent', 'banned'].includes(f)) return ctx.end(400, { v: 1, err: 'schema', path: 'f' });
    const onl = onlineMap(), t = now(), k = q.toLowerCase(), hex = /^[a-f0-9]{4,24}$/.test(k);
    const all = [...recs.values()];
    const counts = { online: 0, recent: 0, banned: 0, total: all.length };
    for (const r of all) { if (onl.has(r.h)) counts.online++; if (t - r.last < RECENT) counts.recent++; if (banOf(r)) counts.banned++; }
    let items = all.filter(r => (f === 'online' ? onl.has(r.h) : f === 'recent' ? t - r.last < RECENT : f === 'banned' ? !!banOf(r) : true));
    if (q) items = items.filter(r => (hex && r.h.startsWith(k)) || r.name.toLowerCase().includes(k) || r.names.some(x => x.toLowerCase().includes(k)));
    items.sort((a, b) => (onl.has(b.h) ? 1 : 0) - (onl.has(a.h) ? 1 : 0) || b.last - a.last);
    const sel = H(ctx.u.searchParams.get('h')), one = sel ? recs.get(sel) : null;       // the open card in the same answer (one read per refresh)
    return ctx.end(200, { v: 1, q, f, total: items.length, items: items.slice(0, 50).map(r => brief(r, onl)), counts, at: t, ...(sel ? { guest: one ? view(one, onl) : null } : null), ...extra });
  }
  function one(ctx, s, extra) {
    ctx.req.resume();
    const h = H(ctx.u.searchParams.get('h')); if (!h) return ctx.end(400, { v: 1, err: 'schema', path: 'h' });
    const rec = recs.get(h); if (!rec) return ctx.end(404, { v: 1, err: 'not_found' });
    return ctx.end(200, { v: 1, guest: view(rec, onlineMap()), ...extra });
  }
  async function start(ctx, s, keys, optional) {       // a POST: per-admin limit, body, exact keys, a known guest
    if (!api.allowAcct(s.id)) { ctx.req.resume(); ctx.end(429, { v: 1, err: 'rate_limited' }, { 'Retry-After': '3' }); return null; }
    const b = await api.body(ctx, 8192); if (b === null) return null;
    const bad = api.shape(b, keys, optional || []); if (bad) { ctx.end(400, { v: 1, err: 'schema', path: bad }); return null; }
    if (!H(b.h)) { ctx.end(400, { v: 1, err: 'schema', path: 'h' }); return null; }
    const rec = recs.get(b.h); if (!rec) { ctx.end(404, { v: 1, err: 'not_found' }); return null; }
    return { b, rec };
  }
  function closeGuest(h, code, why, msg) {
    let n = 0;
    for (const p of socketsOf(h)) {
      const ws = p.ws; n++;
      try { if (msg) send(p, msg); } catch { /* closing anyway */ }
      try { leave(p); } catch (e) { console.error('[guests] leave', e && e.message); }
      try { ws.close(code, why); } catch { try { ws.terminate(); } catch { /* gone */ } }
      const t = setTimeout(() => { try { if (ws.readyState !== 3) ws.terminate(); } catch { /* gone */ } }, 2000); if (t.unref) t.unref();
    }
    return n;
  }
  async function kick(ctx, s, extra) {
    const r = await start(ctx, s, ['h']); if (!r) return;
    const kicked = closeGuest(r.rec.h, 4001, 'kicked', { t: 'error', code: 'kicked' });
    await logAs(s.id, 'guest_kick', target(r.rec), { kicked });
    return ctx.end(200, { v: 1, kicked, ...extra });
  }
  async function mute(ctx, s, extra) {
    const r = await start(ctx, s, ['h', 'on']); if (!r) return;
    if (typeof r.b.on !== 'boolean') return ctx.end(400, { v: 1, err: 'schema', path: 'on' });
    const on = r.b.on, rec = r.rec; rec.mute = on; dirty();
    let live = 0; for (const p of socketsOf(rec.h)) { p.muted = on; live++; try { send(p, { t: 'adm', op: 'note', k: on ? 'mute' : 'unmute' }); send(p, { t: 'adm', op: 'guest', mute: on ? 1 : 0 }); } catch { /* gone */ } }
    await saveNow(); await logAs(s.id, on ? 'guest_mute' : 'guest_unmute', target(rec), { live });
    return ctx.end(200, { v: 1, mute: on, live, ...extra });
  }
  async function rename(ctx, s, extra) {
    const r = await start(ctx, s, ['h'], ['name', 'reason', 'clear']); if (!r) return;
    const { b, rec } = r;
    if (b.clear !== undefined && b.clear !== true) return ctx.end(400, { v: 1, err: 'schema', path: 'clear' });
    if (b.clear === true) {
      if (b.name !== undefined || b.reason !== undefined) return ctx.end(400, { v: 1, err: 'schema', path: 'clear' });
      const was = rec.forced; rec.forced = null; rec.blocked = []; await saveNow();
      await logAs(s.id, 'guest_unrename', target(rec), { was: was ? was.name : null });
      return ctx.end(200, { v: 1, name: rec.name, cleared: true, ...extra });
    }
    let name = null;
    if (b.name !== undefined) { name = cleanName(b.name); if (!name || name !== String(b.name).trim()) return ctx.end(400, { v: 1, err: 'schema', path: 'name' }); }
    else name = 'Soldat-' + String(1000 + crypto.randomInt(9000));
    if (typeof store.pseudoTaken === 'function' && store.pseudoTaken(name)) return ctx.end(400, { v: 1, err: 'taken' });
    if (name.toLowerCase() === rec.name.toLowerCase()) return ctx.end(400, { v: 1, err: 'same' });
    let reason = '';
    if (b.reason !== undefined) { reason = oneLine(b.reason, 200); if (reason === null || String(b.reason).length > 200) return ctx.end(400, { v: 1, err: 'schema', path: 'reason' }); }
    const t = now(), old = rec.name;
    rec.forced = { name, old, reason, at: t, by: s.id };
    rec.blocked = [...rec.blocked.filter(x => x !== old.toLowerCase()), old.toLowerCase()].slice(-5);
    rec.names = [...rec.names.filter(x => x !== old), old].slice(-5); rec.name = name;
    let live = 0;
    for (const p of socketsOf(rec.h)) {
      live++; p.name = name;
      try { send(p, { t: 'adm', op: 'guest', rename: { name, reason } }); } catch { /* gone */ }
      if (p.room) { try { if (api.sendRoom) api.sendRoom(p.room); if (p.room.match && api.sendScore) api.sendScore(p.room); } catch (e) { console.error('[guests] rename view', e && e.message); } }
    }
    await saveNow(); await logAs(s.id, 'guest_rename', target({ ...rec, name: old }), { from: old, to: name, reason, live });
    return ctx.end(200, { v: 1, name, live, ...extra });
  }
  /** Address hashes an admin used in the last 30 days: never put on a ban list (the owner and a banned guest on the same network). */
  function adminIps() { const out = new Set(); try { for (const a of store.scan()) if (isAdmin(a.id)) for (const x of store.recentIps(a.id)) out.add(x); } catch { /* best effort */ } return out; }
  function closeAddresses(iphs, msg) {
    if (!iphs.length || typeof store.ipHash !== 'function') return 0;
    const set = new Set(iphs); let n = 0;
    for (const ws of sockets()) {
      const p = ws && ws.player; if (!p || ws.readyState !== OPEN || (p.acct && isAdmin(p.acct)) || !set.has(store.ipHash(p.ip))) continue;
      n++; try { send(p, msg); } catch { /* closing anyway */ }
      try { leave(p); } catch { /* gone */ }
      try { ws.close(4003, 'banned'); } catch { try { ws.terminate(); } catch { /* gone */ } }
    }
    return n;
  }
  async function ban(ctx, s, extra) {
    const r = await start(ctx, s, ['h', 'dur', 'reason'], ['shared']); if (!r) return;
    const { b, rec } = r;
    if (b.shared !== undefined && typeof b.shared !== 'boolean') return ctx.end(400, { v: 1, err: 'schema', path: 'shared' });
    if (typeof b.dur !== 'string' || !Object.prototype.hasOwnProperty.call(DUR, b.dur)) return ctx.end(400, { v: 1, err: 'schema', path: 'dur' });
    const reason = oneLine(b.reason, 200); if (!reason || String(b.reason).length > 200) return ctx.end(400, { v: 1, err: 'schema', path: 'reason' });
    if (!Bans) return ctx.end(503, { v: 1, err: 'total_off' });
    const t = now(), until = DUR[b.dur] === null ? null : t + DUR[b.dur];
    const mine = recentIps(rec), shared = b.shared === true ? new Set() : adminIps(), keep = mine.filter(x => !shared.has(x)), skipped = mine.length - keep.length;
    const a = Bans.add({ gid: rec.h, pseudo: rec.name, iphs: keep, skipped, until, reason, at: t, by: s.id, held: mine.filter(x => shared.has(x)), shared: b.shared === true }); if (!a) return ctx.end(500, { v: 1, err: 'server_error' });
    await a.saved;
    rec.ban = { until, reason, at: t, by: s.id }; await saveNow();
    const kicked = closeGuest(rec.h, 4003, 'banned', { t: 'error', code: 'banned', until, reason, total: 1, key: a.entry.key });
    const guests = closeAddresses(keep, { t: 'error', code: 'banned', until, reason: '', ipban: 1 });
    await logAs(s.id, 'guest_ban', target(rec), { dur: b.dur, until, reason, kicked, ips: keep.length, skippedIps: skipped, guests, ...(b.shared ? { shared: true } : null) });
    return ctx.end(200, { v: 1, ban: { until, reason, at: t, ...(b.shared ? { shared: true } : null) }, kicked, ips: keep.length, skipped, guests, ...extra });
  }
  async function unban(ctx, s, extra) {
    const r = await start(ctx, s, ['h']); if (!r) return;
    const rec = r.rec, was = !!banOf(rec);
    const n = Bans ? Bans.removeGid(rec.h) : 0; if (n) await Bans.flush();
    if (rec.ban) rec.ban = { ...rec.ban, lifted: now() };
    await saveNow(); await logAs(s.id, 'guest_unban', target(rec), { was });
    return ctx.end(200, { v: 1, ok: 1, was, ...extra });
  }
  async function note(ctx, s, extra) {
    const r = await start(ctx, s, ['h', 'note']); if (!r) return;
    const v = r.b.note; if (typeof v !== 'string' || v.length > 500) return ctx.end(400, { v: 1, err: 'schema', path: 'note' });
    const c = v.normalize('NFC').replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u2028\u2029]/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
    r.rec.note = c; r.rec.noteAt = now(); r.rec.noteBy = s.id; await saveNow();
    await logAs(s.id, 'guest_note', target(r.rec), { len: c.length });
    return ctx.end(200, { v: 1, ok: 1, ...extra });
  }
  /** One change -> { op } | { path } | { excl } */
  function norm(o, i) {
    const at = `ops[${i}]`;
    if (!isObj(o)) return { path: at };
    const bad = api.shape(o, ['kind', 'field', 'value']); if (bad) return { path: `${at}.${bad}` };
    const { kind, field } = o; let v = o.value;
    if (typeof field !== 'string' || typeof kind !== 'string') return { path: `${at}.field` };
    if (Object.prototype.hasOwnProperty.call(NUMS, field)) {
      if (kind !== 'set' && kind !== 'add') return { path: `${at}.kind` };
      if (!Number.isInteger(v) || (kind === 'set' ? v < 0 || v > NUMS[field] : v === 0 || Math.abs(v) > NUMS[field])) return { path: `${at}.value` };
      return { op: { kind, field, value: v } };
    }
    if (LISTS.has(field)) {
      if (kind !== 'add' && kind !== 'del') return { path: `${at}.kind` };
      if (typeof v === 'string') v = [v];
      if (!Array.isArray(v) || !v.length || v.length > MAX_IDS || !v.every(x => typeof x === 'string' && OBJ_ID.test(x))) return { path: `${at}.value` };
      if (field === 'avOwned' && AV && !v.every(x => AV.isAvatar(x))) return { path: `${at}.value` };
      if (EX && v.some(x => EX.isExclusive(x))) return { excl: true };       // exclusive items are for ranked accounts only
      return { op: { kind, field, value: [...new Set(v)] } };
    }
    return { path: `${at}.field` };
  }
  async function edit(ctx, s, extra) {
    const r = await start(ctx, s, ['h', 'ops']); if (!r) return;
    const { b, rec } = r;
    if (!Array.isArray(b.ops) || !b.ops.length || b.ops.length > MAX_OPS) return ctx.end(400, { v: 1, err: 'schema', path: 'ops' });
    const ops = [];
    for (let i = 0; i < b.ops.length; i++) { const n = norm(b.ops[i], i); if (n.excl) return ctx.end(400, { v: 1, err: 'excl' }); if (n.path) return ctx.end(400, { v: 1, err: 'schema', path: n.path }); ops.push(n.op); }
    const waiting = rec.edits.filter(e => e.st !== 'ok').length; if (waiting + ops.length > MAX_EDITS) return ctx.end(409, { v: 1, err: 'too_many_waiting' });
    const t = now(), made = ops.map(o => ({ id: 'g' + crypto.randomBytes(6).toString('hex'), ...o, at: t, by: s.id, st: 'wait' }));
    rec.edits.push(...made);
    while (rec.edits.length > MAX_EDITS) { const i = rec.edits.findIndex(e => e.st === 'ok'); if (i < 0) break; rec.edits.splice(i, 1); }
    const sent = deliver(rec);
    await saveNow(); await logAs(s.id, 'guest_edit', target(rec), { changes: ops, sent });
    return ctx.end(200, { v: 1, edits: view(rec, onlineMap()).edits, sent, ...extra });
  }
  /* ---------- every total ban, and « même box » later ---------- */
  function bans(ctx, s, extra) {
    ctx.req.resume();
    if (!Bans || !Bans.entries) return ctx.end(200, { v: 1, items: [], ...extra });
    const items = Bans.entries().map(e => {
      const g = e.gid ? recs.get(e.gid) : null;
      return { kind: e.acct ? 'account' : 'guest', ...(e.acct ? { id: e.acct } : { h: e.gid }), pseudo: e.pseudo || (g && g.name) || '?', until: e.until, reason: e.reason, at: e.at, by: pseudoOf(e.by) || null,
        google: !!e.sh, ips: e.iphs.length, held: Math.max(e.held.length, e.skipped | 0), shared: !!e.shared, mark: true };
    });
    return ctx.end(200, { v: 1, items, ...extra });
  }
  async function share(ctx, s, extra) {
    if (!api.allowAcct(s.id)) { ctx.req.resume(); return ctx.end(429, { v: 1, err: 'rate_limited' }, { 'Retry-After': '3' }); }
    const b = await api.body(ctx, 1024); if (b === null) return;
    const acct = b && typeof b.id === 'string' && /^[a-f0-9]{32}$/.test(b.id) ? b.id : null, h = b && H(b.h);
    if (!Bans) return ctx.end(503, { v: 1, err: 'total_off' });
    if (api.shape(b, [], ['id', 'h']) || (!acct === !h)) return ctx.end(400, { v: 1, err: 'schema', path: acct || h ? 'body' : 'id' });
    const rec = h ? recs.get(h) : null;
    const more = acct ? (() => { try { return store.recentIps(acct); } catch { return []; } })() : rec ? recentIps(rec) : [];
    const r = Bans.share(acct ? { acct } : { gid: h }, more); if (!r) return ctx.end(404, { v: 1, err: 'no_total_ban' });
    await r.saved;
    const guests = closeAddresses(r.added, { t: 'error', code: 'banned', until: r.entry.until, reason: '', ipban: 1 });
    const who = acct ? { id: acct, pseudo: r.entry.pseudo || (api.pseudoOf ? api.pseudoOf(acct) : null) || acct.slice(0, 8) } : target(rec || { h, name: r.entry.pseudo || '?' });
    await logAs(s.id, 'ban_shared', who, { ips: r.entry.iphs.length, added: r.added.length, guests, ...(h ? { guest: true } : null) });
    return ctx.end(200, { v: 1, ips: r.entry.iphs.length, added: r.added.length, guests, ...extra });
  }

  const gate = api.gate;
  const routes = {
    'GET /api/admin/guests': ['read', gate(list)], 'GET /api/admin/guest': ['read', gate(one)],
    'POST /api/admin/guest/kick': ['write', gate(kick)], 'POST /api/admin/guest/mute': ['write', gate(mute)], 'POST /api/admin/guest/rename': ['write', gate(rename)],
    'POST /api/admin/guest/ban': ['write', gate(ban)], 'POST /api/admin/guest/unban': ['write', gate(unban)], 'POST /api/admin/guest/note': ['write', gate(note)],
    'POST /api/admin/guest/edit': ['write', gate(edit)],
    'GET /api/admin/bans': ['read', gate(bans)], 'POST /api/admin/bans/shared': ['write', gate(share)],
  };
  console.log(`[guests] ${recs.size} guest(s) known`);
  return { routes, handlers, onJoin, onAck, flush: saveNow, get size() { return recs.size; }, purge,
    hashOf: gid => (typeof gid === 'string' && GID_RE.test(gid) ? handleOf(gid) : null),       // [stats] the same handle for the match statistics (stats-server.js)
    records: () => [...recs.values()].map(r => ({ h: r.h, first: r.first, last: r.last })) };
}

module.exports = { createGuests, GID_RE, H_RE };
