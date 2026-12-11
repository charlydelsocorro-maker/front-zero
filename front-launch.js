'use strict';
/* FRONT ZÉRO — [reset-lancement] « Remise à zéro pour le lancement » of the living front (the owner, 2/12/2026: « tu reset le classement pour le
   vrai lancement du jeu »). Created by front-rank.js (guarded: without this file there is no such action and everything else runs as before).
   During the tests the front (front-war.js, state on the data disk) and its season ranking (front-rank.js) collected test points; on the day the
   game really opens (the day payments open) the owner clicks this ONCE in Admin › Front.
   Routes (account-server.js http(): origin check, JSON only, "Cache-Control: no-store", 'read' / 'write' buckets; front-rank.js gate: an admin's
   live session, checked here on the server, never what a page says):
     GET  /api/admin/front/launch                          any admin: what the reset would do now (counts, the new season's dates, the
                                                            exclusive items of the test seasons), owner flag, the last reset if any
     POST /api/admin/front/launch { rid, word, items? }    OWNERS only (FZ_ADMINS; 403 owner_only for a named admin): word must be LANCEMENT;
                                                            rid: the page's request id (the same id never resets twice: 200 again); items:
                                                            also take back the test seasons' podium items. Own limit: 4, then 1 per 15 s.
     -> 200 { ok, backup (folder name), season, done } | 400 word | 409 busy (season rewards being given, or another reset running) |
        500 backup_failed (nothing changed) | 503 front_off
   What it does, in this order:
     1. backup in <data dir>/backup-prelancement-<time>/ (a new folder, never overwritten, files opened with 'wx'): front-state.json (the state
        as in memory at the click), the state file as it was on the disk, front-fame.json, objets-exclusifs-front.json (the front's grants on
        the accounts), manifest.json (sizes, SHA-256) and LISEZMOI.txt (how to restore). Read back and compared before going on.
     2. a fresh season 1 (front-war.js freshState): starts now, ends at the first midnight in Paris 20 days later (FZ_FRONT_DAYS), then a
        season every 20 days from there (st.lc, read by front-war.js calOf); the 13 territories as at a season start; every identity's season
        points, matches and side switch to 0; the test seasons' history (with any podium not given yet) and the hall of fame (st.fame and
        front-fame.json) emptied; the side rewards of the test seasons (pl.rw: their ids s1.. come back with the new seasons) put aside in pl.rwt.
        Kept: the identities and their side, the account links (st.acct), the ranking exclusions (st.rx). Bans live on the accounts (untouched).
     3. matches already running give no point to the new season (front-war.js onEnd: why 'reset').
     4. items: true only: the exclusive items of the test seasons' podiums (grants by 'front' made before the first launch reset: outfit,
        finish, titles, picture) taken back through Admin.adjust (the devices follow at their next sync). Éclats already given stay. Without it,
        nothing on any account changes (levels, credits, Éclats, items, titles).
     5. admin-log.jsonl: front_launch_reset (who, when, backup path, before / after).
   Restore (only if the reset was a mistake): copy the backup's front-state.json to <data dir>/front-restaurer.json and restart the server: at
   start the front takes that state (its season, points, territories, hall of fame), the file is renamed front-restaurer.json.fait-<time>
   (never read twice) and front_launch_restore is logged. The running server never writes that file name. */

const fs = require('fs'), fsp = fs.promises, path = require('path'), crypto = require('crypto');
let core = null; try { core = require('./front-war.js').core; } catch (e) { core = null; console.warn('[front-launch] front-war.js unavailable:', e.message); }
let EX = null; try { EX = require('./exclusive-data.js'); } catch { EX = null; }
const WORD = 'LANCEMENT', RID_RE = /^[A-Za-z0-9_-]{8,64}$/, DAY = 864e5;
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const sha = d => crypto.createHash('sha256').update(d).digest('hex');
const stamp = t => new Date(t).toISOString().replace(/[:.]/g, '-');
let PARIS_FULL = null, PARIS_PARTS = null;       // [fuite-intl] 11/12: formatters made once (see mail-server.js parisHour)
const paris = t => { try { return (PARIS_FULL || (PARIS_FULL = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'full', timeStyle: 'short' }))).format(new Date(t)); } catch { return new Date(t).toISOString(); } };

/** The first midnight in Paris at or after t (t itself without time zone data). */
function parisMidnight(t) {
  try {
    const fmt = PARIS_PARTS || (PARIS_PARTS = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }));
    const parts = x => { const o = {}; for (const p of fmt.formatToParts(new Date(x))) if (p.type !== 'literal') o[p.type] = Number(p.value); return o; };
    const p = parts(t);
    if (p.hour === 0 && p.minute === 0 && p.second === 0 && t % 1000 === 0) return t;
    for (const off of [1, 2]) { const c = Date.UTC(p.year, p.month - 1, p.day + 1) - off * 36e5, q = parts(c); if (q.hour === 0 && q.minute === 0) return c; }       // CET, then CEST
  } catch { /* no time zone data */ }
  return t;
}
/** A new file, never over an existing one (flag wx), synced. -> { name, bytes, sha256 } */
async function writeNew(file, data) {
  const fh = await fsp.open(file, 'wx', 0o600);
  try { await fh.writeFile(data); await fh.sync(); } finally { await fh.close(); }
  return { name: path.basename(file), bytes: Buffer.byteLength(data), sha256: sha(data) };
}
/** A new folder (base, else base-2, base-3...): an existing backup is never touched. */
async function newDir(base) {
  for (let i = 0; i < 50; i++) { const d = i ? `${base}-${i + 1}` : base; try { await fsp.mkdir(d, { mode: 0o700 }); return d; } catch (e) { if (e.code !== 'EEXIST') throw e; } }
  throw new Error('no free backup folder name');
}

/** api: { store, Admin, F (the ready front or null), body, shape, allowAcct, gate, fameFile, fameList(), ranking(), busy(), hold(on), clear(),
           resetFame(list) -> Promise } (front-rank.js) */
function createLaunch(api) {
  const { store, Admin, F, body, shape, allowAcct, gate } = api;
  if (!store || !Admin || !gate || typeof F !== 'function') throw new Error('front-launch needs the account store, the admin tools and the front');
  const RESTORE = path.join(store.dir, 'front-restaurer.json');
  const startOwn = id => (core && core.START.A.includes(id) ? 'A' : core && core.START.B.includes(id) ? 'B' : null);
  const seasonOf = f => { const st = f.state; return { id: st.season, n: st.sn, start: st.sStart, end: st.sEnd, days: st.sDays }; };
  const doneOf = lc => (lc ? { at: lc.real || null, by: lc.byPseudo || null, dir: lc.dir || null, n: lc.n | 0, items: !!lc.items } : null);
  const cutoffOf = lc => (lc && Number.isFinite(lc.first) ? lc.first : Infinity);       // test seasons = before the first launch reset

  /** What the reset would empty, now. */
  function counts(f) {
    const st = f.state; let ids = 0, pts = 0, rw = 0;
    for (const k of Object.keys(st.players || {})) { const pl = st.players[k]; if (!isObj(pl)) continue; if (pl.pts > 0) { ids++; pts += pl.pts; } if (Array.isArray(pl.rw) && pl.rw.length) rw++; }
    const hist = (st.hist || []).filter(isObj);
    let ranked = 0; try { ranked = api.ranking ? api.ranking().length : 0; } catch { ranked = 0; }
    const moved = core ? core.IDS.filter(id => st.terr[id] && st.terr[id].own !== startOwn(id)).length : 0;
    return { ids, pts: Math.round(pts), ranked, linked: Object.keys(st.acct || {}).length, players: Object.keys(st.players || {}).length, moved,
      fame: api.fameList ? api.fameList().length : 0, hist: hist.length, pending: hist.filter(h => Array.isArray(h.rank) && !h.done).length, rx: Object.keys(st.rx || {}).length, rw };
  }
  /** The exclusive items the front gave (season podiums) before `cutoff`: [{ acct, pseudo, items: [{ id, kind, season, rank, at, pending? }] }] */
  function frontGrants(cutoff) {
    const f = F(), ids = new Set();
    for (const a of store.scan()) { const ex = store.exclOf ? store.exclOf(a.id) : null; if (ex && ex.size) ids.add(a.id); }
    const pods = [...(api.fameList ? api.fameList() : []), ...(f ? (f.state.hist || []).filter(isObj) : [])];
    for (const fm of pods) for (const x of Array.isArray(fm.pod) ? fm.pod : []) if (x && typeof x.acct === 'string') ids.add(x.acct);       // pending grants are not in exclOf
    const out = [];
    for (const id of ids) {
      const m = store.metaOf(id); if (!m) continue;
      const items = store.exclList(id).filter(e => e.by === 'front' && Number.isInteger(e.season) && !(Number(e.at) >= cutoff))
        .map(e => ({ id: e.id, kind: EX ? EX.kindOf(e.id) : e.kind, season: e.season, rank: e.rank || null, at: e.at || null, ...(e.pending ? { pending: true } : null) }));
      if (items.length) out.push({ acct: id, pseudo: m.pseudo, items });
    }
    return out.sort((a, b) => String(a.pseudo).localeCompare(String(b.pseudo)));
  }
  /** The next season 1 if the reset happened at front time t. */
  function nextOf(f, t) {
    const days = (f.cfg && f.cfg.days) || 20, end = parisMidnight(t + days * DAY);
    const s = core ? core.seasonAt(t, { start: t, s1End: end, days }) : null;
    return { n: 1, start: t, end, days: s ? s.days : Math.round((end - t) / DAY * 100) / 100, offs: s ? s.offs : 3, len: days };
  }

  /* ---------- GET /api/admin/front/launch ---------- */
  function view(ctx, s, extra) {
    ctx.req.resume();
    const f = F(); if (!f) return ctx.end(503, { v: 1, err: 'front_off' });
    const t = f.now(), lc = f.state.lc || null, g = frontGrants(cutoffOf(lc));
    return ctx.end(200, { v: 1, word: WORD, owner: !!(Admin.isOwner && Admin.isOwner(s.id)), busy: !!(api.busy() || running), now: t, season: seasonOf(f), next: nextOf(f, t), counts: counts(f),
      grants: { accounts: g.length, items: g.reduce((n, x) => n + x.items.length, 0), list: g.slice(0, 40).map(x => ({ p: x.pseudo, items: x.items.map(i => ({ id: i.id, s: i.season, r: i.rank, ...(i.pending ? { pending: true } : null) })) })) },
      done: doneOf(lc), dir: 'backup-prelancement-…', ...extra });
  }

  /* ---------- POST /api/admin/front/launch ---------- */
  const tries = new Map();       // per admin: 4, then one every 15 s
  function slow(id) { const t = Date.now(); let e = tries.get(id); if (!e) tries.set(id, e = { n: 4, at: t }); e.n = Math.min(4, e.n + (t - e.at) / 15000); e.at = t; if (e.n < 1) return false; e.n -= 1; return true; }
  let running = null;       // { rid, p }: one reset at a time
  async function launch(ctx, s, extra) {
    if (!slow(s.id) || (allowAcct && !allowAcct(s.id))) { ctx.req.resume(); return ctx.end(429, { v: 1, err: 'rate_limited' }, { 'Retry-After': '20' }); }
    const b = await body(ctx, 1024); if (b === null) return;
    const bad = shape(b, ['rid', 'word'], ['items']); if (bad) return ctx.end(400, { v: 1, err: 'schema', path: bad });
    if (typeof b.rid !== 'string' || !RID_RE.test(b.rid)) return ctx.end(400, { v: 1, err: 'schema', path: 'rid' });
    if (b.items !== undefined && typeof b.items !== 'boolean') return ctx.end(400, { v: 1, err: 'schema', path: 'items' });
    if (!(Admin.isOwner && Admin.isOwner(s.id))) return ctx.end(403, { v: 1, err: 'owner_only' });
    if (typeof b.word !== 'string' || b.word.trim().toUpperCase() !== WORD) return ctx.end(400, { v: 1, err: 'word' });
    const f = F(); if (!f) return ctx.end(503, { v: 1, err: 'front_off' });
    if (!core || typeof f.replaceState !== 'function') return ctx.end(503, { v: 1, err: 'front_old' });
    const lc0 = f.state.lc;
    if (lc0 && Array.isArray(lc0.rids) && lc0.rids.includes(b.rid)) return ctx.end(200, { v: 1, ok: 1, again: 1, backup: lc0.dir || null, season: seasonOf(f), done: doneOf(lc0), ...extra });       // this request was done already: nothing again
    if (running) {
      if (running.rid !== b.rid) return ctx.end(409, { v: 1, err: 'busy', why: 'reset' });
      const r = await running.p; return ctx.end(r.status, { ...r.j, again: 1, ...extra });
    }
    if (api.busy()) return ctx.end(409, { v: 1, err: 'busy', why: 'rewards' });       // front-rank.js is giving a season's rewards right now
    const run = { rid: b.rid, p: null }; running = run;
    run.p = reset(f, s, b).catch(e => { console.error('[front-launch] reset failed', e); return { status: 500, j: { v: 1, err: 'server_error' } }; });
    try { const r = await run.p; return ctx.end(r.status, { ...r.j, ...extra }); } finally { if (running === run) running = null; }
  }

  async function backup(snap, f, s, b, before, grants, real) {
    const dir = await newDir(path.join(store.dir, 'backup-prelancement-' + stamp(real)));
    const files = [];
    files.push(await writeNew(path.join(dir, 'front-state.json'), snap));
    const disk = f.store && typeof f.store.file === 'string' ? f.store.file : null;
    if (disk) for (const [src, dst] of [[disk, 'front-state.disque.json'], [disk + '.bak', 'front-state.disque.json.bak']]) { let buf = null; try { buf = await fsp.readFile(src); } catch { buf = null; } if (buf) files.push(await writeNew(path.join(dir, dst), buf)); }
    let fame = null; try { fame = await fsp.readFile(api.fameFile); } catch { fame = null; }
    if (fame) files.push(await writeNew(path.join(dir, 'front-fame.json'), fame));
    files.push(await writeNew(path.join(dir, 'objets-exclusifs-front.json'), JSON.stringify({ v: 1, at: new Date(real).toISOString(), note: 'Objets exclusifs donnés par le front (podiums des saisons de test), compte par compte, au moment de la sauvegarde.', list: grants }, null, 1)));
    if ((await fsp.readFile(path.join(dir, 'front-state.json'), 'utf8')) !== snap) throw new Error('front-state.json read back differs');       // checked before anything changes
    const man = { v: 1, at: new Date(real).toISOString(), by: s.id, byPseudo: s.rec.pseudo, rid: b.rid, items: !!b.items, season: before, stateFile: disk, fameFile: api.fameFile, files };
    files.push(await writeNew(path.join(dir, 'manifest.json'), JSON.stringify(man, null, 1)));
    const C = before;
    const txt = [
      'FRONT ZÉRO — sauvegarde faite juste avant la remise à zéro pour le lancement',
      '',
      `Faite le ${paris(real)} (heure de Paris) par ${s.rec.pseudo} (compte ${s.id}), demande ${b.rid}.`,
      `Saison sauvegardée : saison ${C.n} (${C.season}), du ${paris(C.start)} au ${paris(C.end)}.`,
      `${C.ids} identité(s) avec des points (${C.pts} points), ${C.ranked} compte(s) classé(s), ${C.fame} saison(s) au tableau d'honneur, ${C.hist} saison(s) dans l'historique, ${C.rx} exclusion(s) du classement.`,
      `Objets exclusifs donnés par le front pendant les tests : ${grants.reduce((n, g) => n + g.items.length, 0)} sur ${grants.length} compte(s)${b.items ? ' (retirés des comptes par cette remise à zéro)' : ' (laissés sur les comptes)'}.`,
      '',
      'Fichiers :',
      '- front-state.json : l\'état complet du front au moment du clic (territoires, points, identités, liens aux comptes, historique, tableau d\'honneur, exclusions).',
      '- front-state.disque.json (et .bak) : le fichier du front tel qu\'il était sur le disque (il peut avoir quelques secondes de retard).',
      '- front-fame.json : le tableau d\'honneur tel qu\'il était (absent s\'il n\'y en avait pas).',
      '- objets-exclusifs-front.json : les objets exclusifs donnés par le front, compte par compte.',
      '- manifest.json : la liste des fichiers, leur taille et leur empreinte SHA-256.',
      '',
      'Revenir en arrière (seulement si la remise à zéro était une erreur) :',
      '1. Dans le dossier de données du serveur (sur Render : onglet Shell du service), copier le fichier front-state.json de ce dossier',
      '   sous le nom front-restaurer.json, à côté de front-state.json :',
      `     cp ${path.basename(dir)}/front-state.json front-restaurer.json`,
      '2. Redémarrer le serveur (sur Render : Manual Deploy › Restart service).',
      '   Au démarrage, le front reprend cet état (saison, points, territoires, tableau d\'honneur) ; le fichier est renommé',
      '   front-restaurer.json.fait-<date> et la ligne front_launch_restore est écrite dans le journal admin.',
      '   Les points gagnés entre la remise à zéro et la restauration sont perdus.',
      '3. Les objets exclusifs retirés (si la case était cochée) ne reviennent pas seuls : les redonner depuis la fiche',
      '   du compte (Admin › Comptes › Donner), d\'après objets-exclusifs-front.json.',
      '',
      'Ne jamais modifier ni supprimer ce dossier : aucune remise à zéro ne l\'écrase (chaque fois un nouveau dossier).',
      '',
    ].join('\n');
    files.push(await writeNew(path.join(dir, 'LISEZMOI.txt'), txt));
    return { dir, name: path.basename(dir), files };
  }

  /** Takes back the test seasons' podium items (owners asked for it). -> { accounts, removed, failed } */
  async function takeBack(grants) {
    const out = { accounts: 0, removed: 0, failed: [] };
    for (const g of grants) {
      const by = { 'cos.out': [], 'cos.fin': [], avOwned: [], titles: [] };
      for (const it of g.items) { const k = it.kind; const field = k === 'outfit' ? 'cos.out' : k === 'finish' ? 'cos.fin' : k === 'avatar' ? 'avOwned' : k === 'title' ? 'titles' : null; if (field) by[field].push(it.id); }
      const ops = Object.keys(by).filter(k => by[k].length).map(k => ({ kind: 'del', field: k, value: [...new Set(by[k])] }));
      if (!ops.length) continue;
      let r; try { r = await Admin.adjust(g.acct, ops, 'lancement'); } catch (e) { r = { ok: false, err: e && e.message }; }
      if (r && r.ok) { out.accounts++; out.removed += g.items.length; } else out.failed.push({ acct: g.acct, pseudo: g.pseudo, err: (r && r.err) || 'error' });
    }
    return out;
  }

  async function reset(f, s, b) {
    api.hold(true);       // no season close, no pending grant while this runs (front-rank.js)
    try {
      const real = Date.now(), st0 = f.state, lc0 = st0.lc || null;
      const snap = JSON.stringify(st0);       // one consistent picture of the front at the click
      const grants = frontGrants(cutoffOf(lc0));
      const before = { season: st0.season, n: st0.sn, start: st0.sStart, end: st0.sEnd, ...counts(f) };
      let bk;
      try { bk = await backup(snap, f, s, b, before, grants, real); }
      catch (e) { console.error('[front-launch] backup failed, nothing changed:', e && e.message); return { status: 500, j: { v: 1, err: 'backup_failed' } }; }
      // the fresh season, from the state as it is now (a match may have ended during the backup: test points too)
      const cur = f.state, t = f.now(), nx = nextOf(f, t);
      const players = JSON.parse(JSON.stringify(cur.players || {}));
      let rwn = 0;
      for (const k of Object.keys(players)) {
        const pl = players[k]; if (!isObj(pl)) { delete players[k]; continue; }
        pl.pts = 0; pl.ps = {}; pl.sw = 0; pl.m = 0; delete pl.pa; delete pl.ch; delete pl.hp; delete pl.cd; delete pl.dp;
        if (Array.isArray(pl.rw) && pl.rw.length) { pl.rwt = [...(Array.isArray(pl.rwt) ? pl.rwt : []), ...pl.rw].slice(-20); pl.rw = []; rwn++; }
      }
      const lc = { start: t, s1End: nx.end, days: nx.len, at: t, real, first: lc0 && Number.isFinite(lc0.first) ? lc0.first : real, n: ((lc0 && lc0.n) | 0) + 1,
        rid: b.rid, rids: [...(lc0 && Array.isArray(lc0.rids) ? lc0.rids : []), b.rid].slice(-20), by: s.id, byPseudo: s.rec.pseudo, dir: bk.name, items: !!b.items };
      const next = core.freshState(t, { start: lc.start, s1End: lc.s1End, days: lc.days }, { players, hist: [], acct: { ...(cur.acct || {}) }, rx: JSON.parse(JSON.stringify(cur.rx || {})), fame: [], lc });
      next.lc = lc; next.rev = (cur.rev | 0) + 1;
      if (!f.replaceState(next)) return { status: 503, j: { v: 1, err: 'front_off', backup: bk.name } };
      let saved = true; try { await f.flushNow(); } catch (e) { saved = false; console.error('[front-launch] save after the reset failed (front-war.js retries):', e && e.message); }
      let fameOk = true; try { await api.resetFame([]); } catch (e) { fameOk = false; console.error('[front-launch] front-fame.json:', e && e.message); }
      api.clear();
      const items = b.items ? await takeBack(grants) : null;
      const after = { season: next.season, n: next.sn, start: next.sStart, end: next.sEnd };
      await Admin.logAs(s.id, 'front_launch_reset', { id: null, pseudo: 'Front' }, { season: before.season, rid: b.rid, backup: bk.dir, files: bk.files.map(x => x.name), before, after,
        kept: { rx: Object.keys(next.rx || {}).length, links: Object.keys(next.acct || {}).length, ids: Object.keys(players).length }, rw: rwn, items, saved, fame: fameOk, n: lc.n });
      console.log(`[front-launch] launch reset by ${s.rec.pseudo}: ${before.season} (${before.ids} identities with points, ${before.ranked} ranked) -> season 1 until ${new Date(after.end).toISOString()}; backup ${bk.dir}`);
      return { status: 200, j: { v: 1, ok: 1, backup: bk.name, season: seasonOf(f), before: { season: before.season, ids: before.ids, ranked: before.ranked, fame: before.fame }, items, saved, done: doneOf(lc) } };
    } finally { api.hold(false); }
  }

  /* ---------- restore at start: <data dir>/front-restaurer.json (a backup's front-state.json, put there by the owner) ---------- */
  function restoreAtStart() {
    if (!fs.existsSync(RESTORE)) return;
    let tries2 = 0;
    const go = async () => {
      const f = F(); if (!f) { if (++tries2 < 120) setTimeout(go, 500).unref(); else console.error('[front-launch] front-restaurer.json: the front never got ready, file left as it is'); return; }
      let o = null;
      try { o = JSON.parse(fs.readFileSync(RESTORE, 'utf8')); } catch (e) { console.error('[front-launch] front-restaurer.json unreadable, left as it is:', e.message); return; }
      if (!core || !isObj(o) || o.v !== 1 || !isObj(o.terr) || !isObj(o.players) || !core.IDS.every(id => isObj(o.terr[id])) || typeof f.replaceState !== 'function') { console.error('[front-launch] front-restaurer.json is not a front state, left as it is'); return; }
      api.hold(true);
      try {
        const was = { season: f.state.season, end: f.state.sEnd, lc: f.state.lc ? f.state.lc.n | 0 : 0 };
        if (!Array.isArray(o.ev)) o.ev = []; if (!Array.isArray(o.hist)) o.hist = [];
        o.rev = Math.max(o.rev | 0, f.state.rev | 0) + 1;
        if (!f.replaceState(o)) { console.error('[front-launch] front-restaurer.json refused by the front, left as it is'); return; }
        try { await f.flushNow(); } catch (e) { console.error('[front-launch] save after the restore:', e && e.message); }
        try { await api.resetFame(Array.isArray(o.fame) ? o.fame.filter(isObj) : []); } catch (e) { console.error('[front-launch] front-fame.json:', e && e.message); }
        api.clear();
        const done = RESTORE + '.fait-' + stamp(Date.now());
        try { fs.renameSync(RESTORE, done); } catch (e) { console.error('[front-launch] could not rename front-restaurer.json (it would be read again at the next start):', e.message); }
        await (Admin.logSys ? Admin.logSys('front', 'front_launch_restore', { id: null, pseudo: 'Front' }, { season: o.season, file: path.basename(done), was }) : null);
        console.log(`[front-launch] front restored from front-restaurer.json: ${o.season} (${Object.keys(o.players).length} identities); was ${was.season}`);
      } finally { api.hold(false); }
    };
    setTimeout(go, 300).unref();
  }
  restoreAtStart();

  return {
    routes: { 'GET /api/admin/front/launch': ['read', gate(view)], 'POST /api/admin/front/launch': ['write', gate(launch)] },
    brief: () => { const f = F(); return f && f.state.lc ? doneOf(f.state.lc) : null; },
    parisMidnight,
  };
}

module.exports = { createLaunch, parisMidnight, WORD };
