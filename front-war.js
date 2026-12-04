'use strict';
/* FRONT ZÉRO — the living front ("Front vivant"), server side. Required by server/server.js as ../front-war.js (guarded: without this
   file, or if it throws at load, the server runs exactly as before and clients simply see no front).
   - Two sides, 'A' (west) and 'B' (east); their names, colours and emblems live in the client (front-factions.js).
   - Every map of the game is a territory of a theatre with fixed adjacency. Server-validated online matches give "front points" to the
     side of each player who announced a signed front identity; points push the control bar of the territory played, thresholds flip
     it, and a side can only push a territory it owns or one adjacent to a territory it owns. Solo offline matches never reach the server.
   - Offensives of 7 days (1-2 objective territories, double points, one special rule), [front-classement] 20-day seasons (season 1: Monday
     23 Nov 2026 00:00 Paris -> Sunday 13 Dec 24:00 Paris, then every 20 days; the season pass keeps its own 8 weeks), an exclusive cosmetic
     for the side that holds more territory at the end, then a reset with a twist. A season has ceil(length / 7 days) offensives (7/7/6 days).
   - Anonymous identity: a random id made by the client, signed here (HMAC, secret FZ_FRONT_SECRET). [front-classement] A Google account
     links ONE identity (st.acct: account id -> identity; link(), or at the end of a match played with the account's session): the season
     ranking of accounts (front-rank.js) reads its points; such an identity only scores in matches its own account plays. At a season end the
     standings of the linked identities are kept in the season's history entry (rank) for front-rank.js, which grants the top 3.
   - Persistence behind front-store.js (memory, json-file, external adapter slot). ON RENDER FREE THE DISK IS WIPED AT EVERY RESTART:
     the front then lives only while the instance is awake (see the dev notes).
   Protocol (additions only; older clients never send these and never receive anything from this module):
     welcome.front = 1
     client -> {t:'fid', id, sig?, side?, sw?}            bind this connection to a front identity (side: first choice or switch)
     server -> {t:'front', op:'me', me}                   identity, side, season contribution, switch rules
     server -> {t:'front', op:'rule', map, rule, obj, dmg} at a match start (and to a late joiner): this match's special rule and damage
     server -> {t:'front', op:'match', ...}               after the match: what it did to the front for this player
   HTTP: GET /api/front (public state, cached 2 s, CORS, rate-limited), POST /api/front/me (text/plain JSON body {id, sig?, side?, sw?}).
   [front-direct] The front is its own online mode (the owner, 2/12): only the FRONT LINE can be played. For a side, a territory is 'attack'
   (enemy or neutral, touching one of its territories, never a capital) or 'defend' (its own, touching the enemy); everything else is locked
   (behind the lines, out of reach, the capitals). A click in the war room sends {t:'fq', map}: the player's side (its signed identity) must be
   able to play that territory, else 'front_locked'; it joins the running front match of that territory that has a seat for its side and started
   recently enough for it to count, or creates one (TDM, the two sides are the two teams, bots fill to 6 v 6, 10 min, starts at once, no lobby,
   no end vote, never listed). An online match on a territory that is not on the player's front line gives no front points (why 'locked').
   Additions: welcome.fq = 1 and op 'me'.fq = 1; client -> {t:'fq', map, name, cls?, bc?}; server -> {t:'front', op:'fx', map, side, rel, code, ...}
   (or an error: front_locked | front_side | front_identity | front_map); GET /api/front: line = 1 and terr[].pl (the sides that can play it). */

const crypto = require('crypto');
const { createStore, memoryStore } = require('./front-store.js');

/* ---------- the theatre: 13 territories, 180° rotational symmetry around Cité Verrière ---------- */
const IDS = ['port', 'valferrade', 'marais', 'vieille-ville', 'depot', 'col-blanc', 'cite', 'sept-vents', 'barrage', 'bunker', 'val-cendre', 'pierrevive', 'noirval'];
const ADJ = {
  port: ['valferrade', 'vieille-ville', 'marais'],
  valferrade: ['port', 'vieille-ville', 'col-blanc'],
  marais: ['port', 'vieille-ville', 'depot'],
  'vieille-ville': ['port', 'valferrade', 'marais', 'col-blanc', 'cite', 'depot'],
  depot: ['marais', 'vieille-ville', 'cite', 'sept-vents'],
  'col-blanc': ['valferrade', 'vieille-ville', 'cite', 'barrage'],
  cite: ['vieille-ville', 'col-blanc', 'barrage', 'bunker', 'sept-vents', 'depot'],
  'sept-vents': ['val-cendre', 'bunker', 'cite', 'depot'],
  barrage: ['pierrevive', 'bunker', 'cite', 'col-blanc'],
  bunker: ['noirval', 'val-cendre', 'pierrevive', 'sept-vents', 'cite', 'barrage'],
  'val-cendre': ['noirval', 'bunker', 'sept-vents'],
  pierrevive: ['noirval', 'bunker', 'barrage'],
  noirval: ['val-cendre', 'bunker', 'pierrevive'],
};
const CAPITAL = { A: 'port', B: 'noirval' };
const START = { A: ['port', 'valferrade', 'marais', 'vieille-ville', 'depot'], B: ['noirval', 'val-cendre', 'pierrevive', 'bunker', 'barrage'] };       // col-blanc, cite, sept-vents start neutral

/* ---------- the numbers ---------- */
const H = 3600e3, DAY = 24 * H, WEEK = 7 * DAY;
const R = {
  flip: 50, hold: 70, contested: 30, recentMs: 6 * H,                  // control bar v: -100 = all A, +100 = all B; flips past ±50
  k0: 3, kExp: 0.85,                                                   // points per control unit: k0 * max(1, activePlayers24h / 2) ^ kExp
  minMatchMs: 120e3, minPresence: 0.5, minPresenceMs: 60e3,           // match length and own presence (both scaled by FZ_TIME_SCALE)
  pts: { part: 10, win: 30, draw: 12, place2: 18, place3: 10, kill: 2, killCap: 20, assist: 1, assistCap: 10, obj: 8, objCap: 6, wave: 4, waveCap: 10, max: 100 },
  botWeight: 0.5, pveWeight: 0.5,                                      // opposition made only of bots (or zombies) counts half
  capHour: 300, capDay: 1500, capIpHour: 900,                          // effective points per identity per hour and day, per address per hour
  objMult: 2, underdogStep: 0.1, underdogMax: 1.5,
  regen: 2, quietMs: 6 * H,                                            // control units per hour back to the owner when nobody attacked for 6 h
  counter: { share: 0.25, everyMs: 12 * H, units: 30 },                // a side that made under 25 % of the last 24 h's points counter-attacks every 12 h
  heat: { perFlip: 40, halfLifeH: 72, d1: 60, d2: 160 },               // war damage: control units moved + flips, half-life 3 days
  switchCooldownMs: 48 * H, switchLockMs: WEEK, newIdsPerIpDay: 6,
  rewardMin: 60, objectives: 2,
  /* [front-direct] the front's own matches: Team deathmatch (no setup sent by a client, joinable at any time, every map), 12 soldiers = 6 v 6
     (the two sides; at most 6 humans per side, bots for the rest), 10 minutes (the 2-minute minimum and the presence rule fit), newcomers only
     during the first 40 % of a match (so they are present for over half of it and count), lockAll: off the front line, no online match counts. */
  fx: { mode: 'tdm', size: 12, side: 6, ms: 600e3, join: 0.4, lockAll: true },
};
const RULE_IDS = ['fog', 'dark', 'respawn', 'ammo'];
const TWISTS = ['revanche', 'brulee', 'inverse'];
const COUNT_REASONS = new Set(['score', 'time', 'rounds', 'survived', 'wiped', 'last', 'draw']);
/* [front-classement] Seasons of 20 days (the owner, 1/12: « saison de 20 jours »). Season 1 started with the season pass on Monday 23 Nov 2026
   00:00 Paris (UTC+1) and ends Sunday 13 Dec 2026 at 24:00 Paris (14 Dec 00:00, so 21 days: three full offensives of 7 days); then a season
   every 20 days (FZ_FRONT_DAYS, 1..60). Tests: FZ_FRONT_START makes a plain chain of FZ_FRONT_DAYS-day seasons from that time.
   The season pass (pass-season.js) keeps its own 8 weeks: the two calendars are no longer aligned. */
const S1_START = Date.UTC(2026, 10, 22, 23, 0, 0), S1_END = Date.UTC(2026, 11, 13, 23, 0, 0), SEASON_DAYS = 20, CAL = 2;
const DEV_SECRET = 'fz-front-dev-secret-not-for-production';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const other = s => (s === 'A' ? 'B' : 'A');
const dirOf = s => (s === 'A' ? -1 : 1);
const r1 = v => Math.round(v * 10) / 10;
const isSide = s => s === 'A' || s === 'B';

/* ---------- pure rules (exported for the tests) ---------- */
/** cfg: { start, days, s1End? } (or the older { start, weeks }). Season 1 = [start, s1End) (s1End defaults to start + days), then `days`-day seasons.
    -> { id, n, start, end, days, offs (offensives: one per started 7 days), weeks (= offs, older clients) } */
function seasonAt(t, cfg) {
  const len = (cfg.days || (cfg.weeks || 8) * 7) * DAY, s1End = cfg.s1End || cfg.start + len;
  let n, start, end;
  if (t < s1End) { n = 1; start = cfg.start; end = s1End; }
  else { const k = Math.floor((t - s1End) / len); n = k + 2; start = s1End + k * len; end = start + len; }
  const offs = Math.max(1, Math.ceil((end - start) / WEEK - 1e-9));
  return { id: 's' + n, n, start, end, days: Math.round((end - start) / DAY * 100) / 100, offs, weeks: offs };
}
/** Season n of the calendar (n >= 1). */
function seasonByN(n, cfg) { const len = (cfg.days || (cfg.weeks || 8) * 7) * DAY, s1End = cfg.s1End || cfg.start + len; return seasonAt(n <= 1 ? cfg.start : s1End + (n - 2) * len, cfg); }
const offsOf = st => st.nOff || st.sWeeks || 1;
const weekIdx = (st, t) => clamp(Math.floor((t - st.sStart) / WEEK), 0, offsOf(st) - 1);
function seededInts(text, n) { const h = crypto.createHash('sha256').update(text).digest(); const out = []; for (let i = 0; i < n; i++) out.push(h.readUInt32BE((i * 4) % 28)); return out; }

function newTerritories(twist, loser) {
  const terr = {};
  const owner = { A: START.A, B: START.B };
  const swap = twist === 'inverse';
  for (const id of IDS) terr[id] = { own: null, v: 0, heat: 0, flips: 0, hitA: 0, hitB: 0, pA: 0, pB: 0, cap: 0 };
  for (const s of ['A', 'B']) {
    const side = swap ? other(s) : s;
    for (const id of owner[s]) { const tr = terr[id]; tr.own = side; tr.v = dirOf(side) * R.hold; }
    const cap = terr[CAPITAL[s]]; cap.own = side; cap.v = dirOf(side) * 100; cap.cap = 1;
  }
  if (twist === 'revanche' && isSide(loser)) { const c = terr.cite; c.own = loser; c.v = dirOf(loser) * 60; }
  if (twist === 'brulee') {
    for (const id of ['col-blanc', 'cite', 'sept-vents']) terr[id].heat = 200;
    for (const id of IDS) { const tr = terr[id]; if (tr.own && !tr.cap) tr.v = dirOf(tr.own) * 55; }
  }
  return terr;
}
function pickTwist(n, winner) {
  if (n <= 1) return 'none';
  const t = TWISTS[(n - 2) % TWISTS.length];
  return t === 'revanche' && !isSide(winner) ? 'brulee' : t;
}
function freshState(t, cfg, prev) {
  const s = seasonAt(t, cfg), last = prev && prev.hist && prev.hist.length ? prev.hist[prev.hist.length - 1] : null;
  const twist = prev ? pickTwist(s.n, last ? last.winner : null) : 'none', loser = last && isSide(last.winner) ? other(last.winner) : null;
  const st = {
    v: 1, rev: 1, cal: CAL, season: s.id, sn: s.n, sStart: s.start, sEnd: s.end, sDays: s.days, nOff: s.offs, sWeeks: s.offs, twist,
    week: -1, wStart: 0, wEnd: 0, off: [], terr: newTerritories(twist, loser),
    tot: { A: 0, B: 0 }, h24: [], hourAt: Math.floor(t / H) * H, pop: 0, ctr: { A: t, B: t },
    players: prev ? prev.players : {}, ev: [], hist: prev ? prev.hist : [],
    acct: prev && prev.acct ? prev.acct : {}, rx: prev && prev.rx ? prev.rx : {}, fame: prev && Array.isArray(prev.fame) ? prev.fame : [],       // [front-classement] links, ranking exclusions, hall of fame: kept across seasons
    ...(prev && prev.lc ? { lc: prev.lc } : null),       // [reset-lancement] the launch calendar (front-launch.js): kept across seasons
  };
  rollWeek(st, t);
  pushEv(st, { t, k: 'season', season: s.id, twist });
  return st;
}
function pushEv(st, e) { st.ev.push(e); if (st.ev.length > 40) st.ev.splice(0, st.ev.length - 40); }
function countOf(st, side) { let n = 0; for (const id of IDS) if (st.terr[id].own === side) n++; return n; }
/** 'own' (defend), 'attack' (owned by the enemy or neutral, and adjacent to one of ours) or null. Capitals are never attacked. */
function relation(st, side, map) {
  const tr = st.terr[map]; if (!tr) return null;
  if (tr.own === side) return 'own';
  if (tr.cap) return null;
  for (const n of ADJ[map]) if (st.terr[n].own === side) return 'attack';
  return null;
}
/** [front-direct] The front line of a side: 'attack' (relation 'attack'), 'defend' (its own territory that the enemy can attack: touching the
    enemy, never a capital) or null (locked). Only these territories can be played (front matches, points). Same rule in front-ui.js (frontLine). */
function playable(st, side, map) {
  if (!isSide(side) || !st.terr[map]) return null;
  const rel = relation(st, side, map);
  if (rel === 'attack') return 'attack';
  return rel === 'own' && relation(st, other(side), map) === 'attack' ? 'defend' : null;
}
const kOf = st => R.k0 * Math.pow(Math.max(1, (st.pop || 0) / 2), R.kExp);
function contested(tr, t) {
  if (tr.cap) return false;
  if (!tr.own) return true;
  const toward = dirOf(tr.own) * tr.v;       // 100 = full hold
  return toward < R.contested || t - (tr.own === 'A' ? tr.hitB : tr.hitA) < R.recentMs || t - (tr.fa || 0) < R.recentMs;       // weak hold, recent attack or fresh conquest
}
const dmgOf = tr => (tr.heat >= R.heat.d2 ? 2 : tr.heat >= R.heat.d1 ? 1 : 0);
function flipCheck(st, map, t, why) {
  const tr = st.terr[map];
  const to = tr.own !== 'A' && tr.v <= -R.flip ? 'A' : tr.own !== 'B' && tr.v >= R.flip ? 'B' : null;
  if (!to) return null;
  const from = tr.own; tr.own = to; tr.flips++; tr.heat += R.heat.perFlip; tr.fa = t;
  pushEv(st, { t, k: 'flip', map, side: to, from, why: why || 'battle' });
  return to;
}
/** Effective points of one side on one map. Returns what happened (mode 'defend' | 'attack' | 'reserve'). */
function applyPoints(st, side, map, pts, t) {
  const out = { mode: 'reserve', units: 0, before: null, after: null, flipped: null, own: null };
  if (!(pts > 0) || !isSide(side)) return out;
  st.tot[side] += pts;
  const hb = st.h24.length && st.h24[st.h24.length - 1].h === st.hourAt ? st.h24[st.h24.length - 1] : (st.h24.push({ h: st.hourAt, A: 0, B: 0 }), st.h24[st.h24.length - 1]);
  hb[side] += pts;
  const rel = relation(st, side, map), tr = st.terr[map];
  if (tr) { out.before = r1(tr.v); out.own = tr.own; out.after = out.before; }
  if (!rel || (tr.cap && rel === 'own')) return out;
  const units = pts / kOf(st);
  tr.v = clamp(tr.v + dirOf(side) * units, -100, 100);
  tr.heat += units; tr['p' + side] += pts;
  if (rel === 'attack') tr['hit' + side] = t;
  out.mode = rel === 'own' ? 'defend' : 'attack'; out.units = r1(units); out.flipped = flipCheck(st, map, t, 'battle');
  out.after = r1(tr.v); out.own = tr.own;
  return out;
}
/** Raw points of one player for one match (before weight, multipliers and caps). */
function matchPoints(x) {
  const P = R.pts;
  let p = P.part;
  if (x.won) p += P.win; else if (x.draw) p += P.draw; else if (x.place === 2) p += P.place2; else if (x.place === 3) p += P.place3;
  p += Math.min(x.kills | 0, P.killCap) * P.kill + Math.min(x.assists | 0, P.assistCap) * P.assist + Math.min(x.obj | 0, P.objCap) * P.obj + Math.min(x.waves | 0, P.waveCap) * P.wave;
  return Math.min(P.max, p);
}
/** Weight of the opposition: 1 against humans only, botWeight against bots only, linear in between. */
const weightOf = (enemies, humanEnemies) => (enemies > 0 ? R.botWeight + (1 - R.botWeight) * Math.min(1, humanEnemies / enemies) : 0);
function underdog(st, side) { const d = countOf(st, other(side)) - countOf(st, side); return d > 0 ? Math.min(R.underdogMax, 1 + R.underdogStep * d) : 1; }

/** [front-classement] The season ranking of the linked identities (accounts): points, then who reached them first (pa: time of the last
    points; older identities: their last counted match). -> [{ acct, fid, side, pts, at, m }] best first, only identities with points. */
function standingsOf(st) {
  const out = [], links = st.acct || {};
  for (const acct of Object.keys(links)) {
    const fid = links[acct], pl = st.players[fid];
    if (!pl || !(pl.pts > 0) || !isSide(pl.s)) continue;
    out.push({ acct, fid, side: pl.s, pts: Math.round(pl.pts), at: Number(pl.pa) || Number(pl.last) || 0, m: pl.m | 0 });
  }
  out.sort((a, b) => b.pts - a.pts || a.at - b.at || (a.acct < b.acct ? -1 : a.acct > b.acct ? 1 : 0));
  return out;
}
/** [front-classement] A state saved by an older version (8-week calendar): its season keeps its number, points, territories, players and
    history, and takes its dates from the 20-day calendar; the running offensive keeps its maps and rules and ends with the new calendar. */
function migrateCal(st, cfg) {
  if (st.cal === CAL) return false;
  const s = seasonByN(st.sn || 1, cfg);
  st.season = s.id; st.sn = s.n; st.sStart = s.start; st.sEnd = s.end; st.sDays = s.days; st.nOff = s.offs; st.sWeeks = s.offs;
  if (Number.isInteger(st.week) && st.week >= 0) { st.week = Math.min(st.week, s.offs - 1); st.wStart = st.sStart + st.week * WEEK; st.wEnd = Math.min(st.sEnd, st.wStart + WEEK); }
  if (!st.acct || typeof st.acct !== 'object') st.acct = {};
  if (!st.rx || typeof st.rx !== 'object') st.rx = {};
  if (!Array.isArray(st.fame)) st.fame = [];
  st.cal = CAL;
  return true;
}

/** Offensive roll, every 7 days from the season start (the last one ends with the season: 7/7/6 days in a 20-day season): 1-2 objective
    territories on the front line, each with a special rule (seeded by season and offensive). */
function rollWeek(st, t) {
  const w = weekIdx(st, t);
  if (w === st.week) return false;
  st.week = w; st.wStart = st.sStart + w * WEEK; st.wEnd = Math.min(st.sEnd, st.wStart + WEEK);
  const cands = IDS.filter(id => !st.terr[id].cap && (relation(st, 'A', id) === 'attack' || relation(st, 'B', id) === 'attack'));
  cands.sort((a, b) => Math.abs(st.terr[a].v) - Math.abs(st.terr[b].v) || st.terr[b].heat - st.terr[a].heat || IDS.indexOf(a) - IDS.indexOf(b));
  const rnd = seededInts(`${st.season}:${w}`, 4), off = [];
  if (cands.length) off.push(cands[0]);
  const rest = cands.slice(1, 6);
  if (rest.length && R.objectives > 1) off.push(rest[rnd[0] % rest.length]);
  const rules = RULE_IDS.slice(), pick = [];
  for (let i = 0; i < off.length; i++) { const j = rnd[1 + i] % rules.length; pick.push(rules.splice(j, 1)[0]); }
  st.off = off.map((map, i) => ({ map, rule: pick[i] }));
  pushEv(st, { t, k: 'week', week: w, off: st.off.map(o => o.map) });
  return true;
}
/** One hour of the war: active population, regeneration of quiet territories, heat decay, counter-attacks of a starved side. */
function hourly(st, t) {
  st.hourAt += H;
  while (st.h24.length && st.h24[0].h <= st.hourAt - DAY) st.h24.shift();
  let pop = 0; for (const id in st.players) if (st.players[id].last >= st.hourAt - DAY) pop++;
  st.pop = pop;
  const decay = Math.pow(0.5, 1 / R.heat.halfLifeH);
  for (const id of IDS) {
    const tr = st.terr[id]; tr.heat *= decay; if (tr.heat < 0.05) tr.heat = 0;
    if (tr.cap) continue;
    if (st.hourAt - Math.max(tr.hitA, tr.hitB) >= R.quietMs) {
      const home = tr.own ? dirOf(tr.own) * 100 : 0, d = home - tr.v;
      tr.v = Math.abs(d) <= R.regen ? home : tr.v + Math.sign(d) * R.regen;
    }
  }
  let sum = { A: 0, B: 0 }; for (const b of st.h24) { sum.A += b.A; sum.B += b.B; }
  const total = sum.A + sum.B;
  for (const s of ['A', 'B']) {
    if (!(total > 0) || sum[s] / total >= R.counter.share || st.hourAt - (st.ctr[s] || 0) < R.counter.everyMs) continue;
    const targets = IDS.filter(id => relation(st, s, id) === 'attack');
    if (!targets.length) continue;
    targets.sort((a, b) => dirOf(s) * st.terr[b].v - dirOf(s) * st.terr[a].v || st.terr[b].heat - st.terr[a].heat || IDS.indexOf(a) - IDS.indexOf(b));
    const map = targets[0], tr = st.terr[map];
    tr.v = clamp(tr.v + dirOf(s) * R.counter.units, -100, 100); tr.heat += R.counter.units; tr['hit' + s] = st.hourAt;
    st.ctr[s] = st.hourAt;
    pushEv(st, { t: st.hourAt, k: 'counter', map, side: s });
    flipCheck(st, map, st.hourAt, 'counter');
  }
}
/** Season end: winner = more territory, then more season points; rewards for its players with enough points for that side; reset with a twist. */
function endSeason(st, t, cfg) {
  const a = countOf(st, 'A'), b = countOf(st, 'B');
  const winner = a > b ? 'A' : b > a ? 'B' : st.tot.A > st.tot.B ? 'A' : st.tot.B > st.tot.A ? 'B' : null;
  const rank = standingsOf(st).slice(0, 200);       // [front-classement] the accounts' final standings, for the top 3 (front-rank.js)
  st.hist.push({ id: st.season, n: st.sn, winner, A: a, B: b, pA: Math.round(st.tot.A), pB: Math.round(st.tot.B), end: st.sEnd, rank });
  if (st.hist.length > 20) st.hist.splice(0, st.hist.length - 20);
  for (const id in st.players) {
    const pl = st.players[id];
    if (winner && pl.ps && (pl.ps[winner] || 0) >= R.rewardMin) (pl.rw = pl.rw || []).push(st.season);
    pl.pts = 0; pl.ps = {}; pl.sw = 0; pl.m = 0; delete pl.pa;
  }
  const next = freshState(Math.max(t, st.sEnd), cfg, st);
  return next;
}
/** Catch up the clock: hours, Monday rolls, season ends (a sleeping free host wakes up late). */
function advance(st, t, cfg) {
  let s = st, guard = 0;
  while (t >= s.sEnd && guard++ < 50) {
    while (s.hourAt + H <= s.sEnd) hourly(s, s.hourAt + H);
    s = endSeason(s, s.sEnd, cfg);
  }
  let steps = 0;
  while (s.hourAt + H <= t) {
    if (steps++ > 24 * 14) { s.hourAt = Math.floor(t / H) * H; break; }       // over two weeks asleep: skip the rest
    hourly(s, s.hourAt + H);
    rollWeek(s, s.hourAt);
  }
  rollWeek(s, t);
  return s;
}
function publicView(st, t) {
  const terr = IDS.map(id => {
    const tr = st.terr[id], o = { id, own: tr.own, v: r1(tr.v), dmg: dmgOf(tr), f: tr.flips };
    if (tr.cap) o.cap = 1;
    if (contested(tr, t)) o.c = 1;
    const att = []; for (const s of ['A', 'B']) if (relation(st, s, id) === 'attack') att.push(s);
    if (att.length) o.att = att;
    const pl = []; for (const s of ['A', 'B']) if (playable(st, s, id)) pl.push(s);       // [front-direct] the sides whose front line it is on
    if (pl.length) o.pl = pl;
    const ob = st.off.find(x => x.map === id); if (ob) o.obj = ob.rule;
    return o;
  });
  const sideStat = s => { let n = 0; for (const id in st.players) { const pl = st.players[id]; if (pl.s === s && pl.pts > 0) n++; } return { terr: countOf(st, s), pts: Math.round(st.tot[s]), n, mult: underdog(st, s) }; };
  return {
    v: 1, t, rev: st.rev,
    season: { id: st.season, n: st.sn, start: st.sStart, end: st.sEnd, days: st.sDays, offs: offsOf(st), weeks: offsOf(st), week: st.week, wStart: st.wStart, wEnd: st.wEnd, twist: st.twist },
    sides: { A: sideStat('A'), B: sideStat('B') }, terr, adj: ADJ, off: st.off, pop: st.pop,
    ev: st.ev.slice(-12), hist: st.hist.slice(-3).map(h => ({ id: h.id, n: h.n, end: h.end, winner: h.winner, A: h.A, B: h.B, ...(Array.isArray(h.pod) ? { pod: h.pod.map(podPublic) } : null) })),       // pod: the season's top 3 once granted (front-rank.js), never an account id
    rules: { flip: R.flip, objMult: R.objMult, botWeight: R.botWeight, cap: R.capHour },
    line: 1, fx: { size: R.fx.size, side: R.fx.side, ms: R.fx.ms },       // [front-direct] terr[].pl is given (absent = nobody's front line); the front matches
  };
}
/** A podium entry as anybody may see it (front-rank.js writes h.pod): rank, pseudo, picture, side, points, title. */
const podPublic = e => ({ r: e.r, p: e.pseudo, av: e.av || null, s: e.side, pts: e.pts, ...(e.ti ? { ti: e.ti } : null), ...(e.gone ? { gone: 1 } : null) });
function meView(st, pl, t) {
  if (!pl) return { side: null };
  const sinceOk = (pl.swAt || pl.at || 0) + R.switchCooldownMs, lock = st.sEnd - R.switchLockMs;
  const canSwitch = (pl.sw | 0) < 1 && t >= sinceOk && t < lock;
  return { side: pl.s, at: pl.at, pts: Math.round(pl.pts || 0), m: pl.m | 0, sw: pl.sw | 0, canSwitch, switchFrom: (pl.sw | 0) < 1 ? sinceOk : null, switchLock: lock,
    share: st.tot[pl.s] > 0 ? Math.round((pl.pts || 0) / st.tot[pl.s] * 1000) / 10 : 0, rw: (pl.rw || []).slice(-8) };
}

/* ---------- identity: a random id from the client, an HMAC from the server ---------- */
const ID_RE = /^[A-Za-z0-9_-]{22}$/, SIG_RE = /^[A-Za-z0-9_-]{22}$/;
function signer(secret) {
  const sign = id => crypto.createHmac('sha256', secret).update('fz-front:v1:' + id).digest('base64url').slice(0, 22);
  const verify = (id, sig) => { if (!ID_RE.test(id) || !SIG_RE.test(sig)) return false; const a = Buffer.from(sign(id)), b = Buffer.from(sig); return a.length === b.length && crypto.timingSafeEqual(a, b); };
  return { sign, verify };
}

/* ---------- the module ---------- */
const EXITS = new Set();       // one exit hook for every instance (the tests make several): a last synchronous save
let exitHooked = false;
function hookExit() { if (exitHooked) return; exitHooked = true; const run = () => { for (const f of EXITS) { try { f(); } catch { /* best effort */ } } }; process.on('exit', run); process.on('SIGTERM', run); process.on('SIGINT', run); }
function createFrontWar(api) {
  hookExit();
  const { rooms, ORIGINS, TRUST_PROXY, send, LIMITS } = api;
  const T = typeof api.T === 'function' ? api.T : (ms => ms);
  const FXOK = typeof api.onCreate === 'function' && typeof api.onJoin === 'function' && typeof api.startMatch === 'function';       // [front-direct] an older server.js passes none of them: no front matches
  const env = process.env;
  /* [front-classement] the front's clock: the real time, plus a shift that only a test server can have (FZ_FRONT_CLOCK_SHIFT, ms, and the
     test-mode season close of front-rank.js, forceClose below). Never set on Render. */
  const baseNow = typeof api.now === 'function' ? api.now : Date.now;
  let shift = Number(env.FZ_FRONT_CLOCK_SHIFT) || 0;
  const now = () => baseNow() + shift;
  const days = clamp(Number(env.FZ_FRONT_DAYS) || (Number(env.FZ_FRONT_WEEKS) ? Number(env.FZ_FRONT_WEEKS) * 7 : SEASON_DAYS), 1, 60);
  const cfg = env.FZ_FRONT_START ? { start: Number(env.FZ_FRONT_START) || S1_START, days } : { start: S1_START, s1End: S1_END, days };
  const calOf = s => (s && s.lc && Number.isFinite(s.lc.start) ? { start: s.lc.start, s1End: s.lc.s1End, days: s.lc.days || days } : cfg);       // [reset-lancement] after the launch reset, seasons count from it
  if (!env.FZ_FRONT_SECRET) console.warn('[front] FZ_FRONT_SECRET is not set: using the development secret (anyone could forge identities). Set it on a public server.');
  const ids = signer(env.FZ_FRONT_SECRET || DEV_SECRET);
  let store;
  try { store = api.store || createStore(); } catch (e) { console.error('[front] store unavailable, keeping the front in memory:', e.message); store = memoryStore(); }
  if (!store.durable || store.kind === 'json-file') console.log(`[front] store: ${store.kind}${store.file ? ' ' + store.file : ''} (on a host whose disk is wiped at restart, the front is lost at restart)`);
  if (LIMITS) LIMITS.front = [1, 4];
  if (Number(env.FZ_FRONT_IDS_PER_IP) > 0) R.newIdsPerIpDay = Number(env.FZ_FRONT_IDS_PER_IP);       // tests from one address only

  let st = freshState(now(), cfg, null), ready = false, dirty = false, saveTimer = 0, saving = false, failAt = 0;
  const waiting = [];
  store.load().then(o => {
    let renamed = false;
    // [pierrevive] the Roquesèche territory became Pierrevive (same place on the front): a front saved before keeps its owner, control,
    // war damage, points and history under the new id, instead of being read as unknown and started again
    if (o && o.terr && o.terr.roqueseche && !o.terr.pierrevive) { o = JSON.parse(JSON.stringify(o).replace(/"roqueseche"/g, '"pierrevive"')); console.log('[front] territory roqueseche renamed pierrevive'); renamed = true; }
    if (o && o.v === 1 && o.terr && o.players && IDS.every(id => o.terr[id])) {
      st = o; st.ev = st.ev || []; st.hist = st.hist || [];
      if (renamed) { dirty = true; if (!saveTimer) saveTimer = setTimeout(flush, 3000); }       // [pierrevive] saved under the new id
      if (migrateCal(st, cfg)) { console.log(`[front] calendar: season ${st.sn} now ends ${new Date(st.sEnd).toISOString()} (${st.sDays} days, ${st.nOff} offensives); points, territories and history kept`); dirty = true; if (!saveTimer) saveTimer = setTimeout(flush, 3000); }
    }
    else if (o) console.warn('[front] saved state not understood, starting a new front');
    reindex();
    ready = true; tick(); for (const f of waiting.splice(0)) { try { f(); } catch (e) { console.error('[front] deferred', e); } }
  }).catch(e => { console.error('[front] load failed, starting a new front:', e.message); ready = true; for (const f of waiting.splice(0)) { try { f(); } catch { /* ignore */ } } });
  const whenReady = f => (ready ? f() : waiting.push(f));

  function touch() { st.rev = (st.rev | 0) + 1; cache.at = 0; dirty = true; if (!saveTimer) saveTimer = setTimeout(flush, 3000); }
  function flush() {
    saveTimer = 0;
    if (!dirty || saving) { if (dirty && !saveTimer) saveTimer = setTimeout(flush, 3000); return; }
    dirty = false; saving = true;
    store.save(st).then(() => { failAt = 0; }, e => { dirty = true; if (!failAt) console.error('[front] save failed (will retry):', e.message); failAt = now(); if (!saveTimer) saveTimer = setTimeout(flush, 15000); })
      .finally(() => { saving = false; });
  }
  EXITS.add(() => { if (dirty || saving) { try { store.flushSync(st); } catch { /* best effort */ } dirty = false; } });

  function tick() {
    if (!ready) return;
    const t = now(), before = st;
    const rev = st.rev, wk = st.week, hour = st.hourAt;
    st = advance(st, t, calOf(st));       // [reset-lancement] calOf
    if (st !== before || st.week !== wk || st.hourAt !== hour || st.rev !== rev) touch();
  }
  const clock = setInterval(() => { try { tick(); } catch (e) { console.error('[front] tick', e); } }, 30000); clock.unref();

  /* ---------- identity and sides ---------- */
  const ipNew = new Map();       // address -> { day, n } new identities recorded today
  const ipHour = new Map();      // address -> { h, p } effective points this hour
  setInterval(() => { const t = now(); for (const [k, v] of ipNew) if (t - v.day > DAY) ipNew.delete(k); for (const [k, v] of ipHour) if (t - v.h > H) ipHour.delete(k); }, 600000).unref();
  /** body {id, sig?, side?, sw?} -> {code?, id, sig, me}. code: bad_id | taken | bad_sig | too_many | no_switch | wait */
  function hello(body, ip) {
    const t = now(), id = body && body.id;
    if (typeof id !== 'string' || !ID_RE.test(id)) return { code: 'bad_id' };
    let sig = body.sig, pl = st.players[id];
    if (sig === undefined || sig === null) {
      if (pl) return { code: 'taken' };       // a known id is only ever used with its signature
      sig = ids.sign(id);
    } else if (typeof sig !== 'string' || !ids.verify(id, sig)) return { code: 'bad_sig' };
    const side = body.side;
    if (isSide(side) && !pl) {       // first choice (or the state was lost and the client still remembers its side)
      const q = ipNew.get(ip) || { day: t, n: 0 }; if (t - q.day > DAY) { q.day = t; q.n = 0; }
      if (q.n >= R.newIdsPerIpDay) return { code: 'too_many', id, sig, me: meView(st, null, t) };
      q.n++; ipNew.set(ip, q);
      pl = st.players[id] = { s: side, at: t, sw: 0, swAt: 0, pts: 0, ps: {}, m: 0, last: 0, rw: [] };
      touch();
    } else if (isSide(side) && pl && side !== pl.s && body.sw === 1) {
      const me = meView(st, pl, t);
      if (!me.canSwitch) return { code: (pl.sw | 0) >= 1 || t >= me.switchLock ? 'no_switch' : 'wait', id, sig, me };
      pl.s = side; pl.sw = (pl.sw | 0) + 1; pl.swAt = t; touch();
    }
    return { id, sig, me: meView(st, pl, t) };
  }

  /* ---------- [front-classement] one front identity per Google account ---------- */
  const ACCT_RE = /^[a-f0-9]{32}$/;
  let byFid = new Map();       // identity -> account (the reverse of st.acct)
  function reindex() {
    byFid = new Map();
    if (!st.acct || typeof st.acct !== 'object') st.acct = {};
    for (const a of Object.keys(st.acct)) { const f = st.acct[a]; if (ACCT_RE.test(a) && typeof f === 'string' && ID_RE.test(f) && !byFid.has(f)) byFid.set(f, a); else delete st.acct[a]; }
  }
  /** The account of a session (checked by account-server.js, never by the page) takes a front identity: the one it already has, else the
      page's own identity when it is valid and nobody else's, else a new one made here (no side yet: the page asks for one).
      body: { id?, sig? } -> { id, sig, me, linked: 1, fresh?: 1 } | { code: 'bad_acct' } */
  function link(acct, body) {
    if (typeof acct !== 'string' || !ACCT_RE.test(acct)) return { code: 'bad_acct' };
    const t = now(), have = st.acct[acct];
    if (have) return { id: have, sig: ids.sign(have), me: { ...meView(st, st.players[have] || null, t), ln: 1 }, linked: 1 };
    let id = body && body.id; const sig = body && body.sig;
    let ok = typeof id === 'string' && ID_RE.test(id) && !byFid.has(id);
    if (ok) ok = sig === undefined || sig === null ? !st.players[id] : typeof sig === 'string' && ids.verify(id, sig);       // an unsigned id only when nobody uses it yet
    let fresh = 0;
    if (!ok) { fresh = 1; do id = crypto.randomBytes(16).toString('base64url'); while (st.players[id] || byFid.has(id)); }
    st.acct[acct] = id; byFid.set(id, acct); touch();
    return { id, sig: ids.sign(id), me: { ...meView(st, st.players[id] || null, t), ln: 1 }, linked: 1, ...(fresh ? { fresh: 1 } : null) };
  }

  /* ---------- WebSocket ---------- */
  function onFid(p, m) {
    whenReady(() => {
      const r = hello({ id: m.id, sig: m.sig, side: m.side, sw: m.sw }, p.ip);
      p.fc = true;
      if (r.id && !r.code) { const pl = st.players[r.id]; p.front = { id: r.id, side: pl ? pl.s : null }; }
      else if (r.code === 'bad_sig' || r.code === 'bad_id' || r.code === 'taken') p.front = null;
      send(p, { t: 'front', op: 'me', ...(r.code ? { code: r.code } : null), id: r.id || null, sig: r.sig || null, me: r.me || { side: null }, ...(FXOK ? { fq: 1 } : null) });       // fq [front-direct]: this server runs front matches
      if (p.room && p.room.match && p.room.match.fr) sendRule(p, p.room);
    });
  }

  /* ---------- matches ---------- */
  function ruleOf(map) { const o = st.off.find(x => x.map === map); return o ? o.rule : null; }
  function sendRule(p, room) {
    const fr = room.match && room.match.fr; if (!fr || !p.fc) return;
    send(p, { t: 'front', op: 'rule', map: room.map, rule: fr.rule, obj: fr.rule ? 1 : 0, dmg: fr.dmg, own: fr.own, mult: fr.rule ? R.objMult : 1 });
    fr.told.add(p.id);
  }
  function onStart(room) {
    try {
      const m = room.match; if (!m) return;
      const tr = st.terr[room.map], t = now();
      m.fr = { at: t, rule: ruleOf(room.map), dmg: tr ? dmgOf(tr) : 0, own: tr ? tr.own : null, seen: new Map(), obj: new Map(), dom: null, bomb: null, def: null, told: new Set() };
      if (ready && tr) m.fr.pl = { A: playable(st, 'A', room.map), B: playable(st, 'B', room.map) };       // [front-direct] the front line when the match began
      if (room.fx && m.mode === R.fx.mode && m.startedAt) { m.endsAt = m.startedAt + T(R.fx.ms); if (api.sendScore) api.sendScore(room); }       // [front-direct] a front match lasts 10 min (the clients' clock follows the score message)
      for (const q of room.players.values()) { if (!q.bot) m.fr.seen.set(q.id, t); sendRule(q, room); }
    } catch (e) { console.error('[front] start', e); }
  }
  const credit = (fr, id) => fr.obj.set(id, (fr.obj.get(id) || 0) + 1);
  /* 4 Hz: late joiners (rule + presence), Domination captures, Bomb plants and defuses (counted here: server.js keeps no per-player tally) */
  setInterval(() => {
    const t = now();
    for (const room of rooms.values()) {
      const m = room.match, fr = m && m.fr; if (!fr) continue;
      try {
        for (const q of room.players.values()) {
          if (q.bot) continue;
          if (!fr.seen.has(q.id)) fr.seen.set(q.id, t);
          if (q.fc && !fr.told.has(q.id)) sendRule(q, room);
        }
        if (m.mode === 'dom' && m.points) {
          if (!fr.dom) fr.dom = m.points.map(c => c.owner);
          m.points.forEach((c, i) => {
            if (c.owner === fr.dom[i]) return;
            fr.dom[i] = c.owner;
            if (c.owner) for (const q of room.players.values()) if (!q.bot && q.team === c.owner && q.status === 'alive' && Math.hypot(q.x - c.x, q.z - c.z) <= c.r + 1.5) credit(fr, q.id);
          });
        } else if (m.mode === 'bomb') {
          if (m.bomb && m.bomb !== fr.bomb) { fr.bomb = m.bomb; if (m.bomb.by) credit(fr, m.bomb.by); }
          if (m.defuseAct) fr.def = { by: m.defuseAct.by, ends: m.defuseAct.ends };
          else if (fr.def) { if (t >= fr.def.ends - 400 && m.phase === 'intermission') credit(fr, fr.def.by); fr.def = null; }
        }
      } catch (e) { console.error('[front] poll', room.code, e); }
    }
  }, 250).unref();

  /** endMatch, before the match is cleared. final = scoreView(room). */
  function onEnd(room, winner, reason, final) {
    try {
      const m = room.match; if (!m) return;
      if (room.fx) room.fx.over = true;       // [front-direct] a front match is played once: no newcomer, no restart (server.js onStart)
      const fr = m.fr || { at: m.startedAt, rule: null, seen: new Map(), obj: new Map() };
      const t = now(), dur = t - (m.startedAt || fr.at), map = room.map, mode = room.mode;
      const players = [...room.players.values()], humans = players.filter(q => !q.bot);
      const zone = mode === 'zone' ? m.zone : null;
      const byKills = (final && Array.isArray(final.players) ? final.players : players).slice().sort((a, b) => (b.kills | 0) - (a.kills | 0));
      const best = new Map();       // front id -> {q, res} : one result per identity, even with two tabs
      for (const q of humans) {
        if (!q.fc || !q.front || !q.front.id) continue;
        const pl = st.players[q.front.id]; if (!pl) continue;
        const side = pl.s, res = { map, mode, side, pts: 0, raw: 0, weight: 0, mult: 1, why: null, rule: fr.rule };
        const owner = byFid.get(q.front.id);       // [front-classement] an account's identity scores only in its account's matches (q.acct: the session checked on join)
        if (owner && q.acct !== owner) res.why = 'account';
        else if (ready && !owner && q.acct && ACCT_RE.test(q.acct) && !st.acct[q.acct]) link(q.acct, { id: q.front.id, sig: ids.sign(q.front.id) });       // the account's first identity, linked by the server
        const present = t - (fr.seen.get(q.id) || t), obj = fr.obj.get(q.id) || 0;
        let enemies = 0, humanEnemies = 0;
        if (mode === 'ffa' || mode === 'zone') {
          const sqd = zone && zone.sq && zone.sq.of ? zone.sq.of.get(q.id) : null;       // Zone Duo / Trio / Quatuor (squad-referee.js): squadmates are not opposition
          for (const o of players) if (o !== q) { if (sqd && sqd.members.includes(o.id)) continue; enemies++; if (!o.bot) humanEnemies++; }
          if (zone && zone.bots) { enemies += zone.bots.size; if (sqd) for (const id of sqd.members) if (zone.bots.has(id)) enemies--; }
        }
        else if (mode === 'zombie') { enemies = 1; }
        else for (const o of players) if (o.team && q.team && o.team !== q.team) { enemies++; if (!o.bot) humanEnemies++; }
        const waves = mode === 'zombie' ? (reason === 'survived' ? m.wave | 0 : Math.max(0, (m.wave | 0) - 1)) : 0;
        if (!COUNT_REASONS.has(reason)) res.why = 'reason';
        else if (dur < T(R.minMatchMs)) res.why = 'short';
        else if (present < Math.max(T(R.minPresenceMs), dur * R.minPresence)) res.why = 'presence';
        else if (mode === 'zombie' ? waves < 2 : !(enemies >= 2 || humanEnemies >= 1)) res.why = 'opposition';
        else if (!((q.score | 0) > 0 || (q.kills | 0) > 0 || obj > 0 || waves > 0)) res.why = 'idle';
        if (!res.why) {
          const won = TEAM(mode) ? winner === q.team : mode === 'zombie' ? reason === 'survived' : winner === q.id || !!(zone && zone.sq && q.team && winner === q.team);       // squad Zone: endMatch's winner is the squad id (squad-referee.js final)
          const draw = !won && (winner === null || winner === undefined) && (reason === 'time' || reason === 'draw') && mode !== 'zombie';
          let place = 0;
          if (mode === 'ffa') place = byKills.findIndex(x => x.id === q.id) + 1;
          else if (zone && Array.isArray(zone.order)) { const o = zone.order.find(x => x.id === q.id); place = o ? o.place : 0; }
          res.raw = matchPoints({ won, draw, place, kills: q.kills, assists: q.assists, obj, waves });
          res.weight = mode === 'zombie' ? R.pveWeight : weightOf(enemies, humanEnemies);
          res.won = won ? 1 : 0; res.bots = humanEnemies < enemies ? 1 : 0;
        }
        const prev = best.get(q.front.id);
        if (!prev || res.raw * res.weight > prev.res.raw * prev.res.weight) best.set(q.front.id, { q, res, pl });
      }
      if (!best.size) return;
      whenReady(() => {
        const plEnd = { A: playable(st, 'A', map), B: playable(st, 'B', map) };       // [front-direct] before any point of this match moves the front
        for (const { q, res, pl } of best.values()) {
          if (res.why !== 'account' && (R.fx.lockAll || room.fx) && !(fr.pl && fr.pl[res.side]) && !plEnd[res.side]) { res.why = 'locked'; res.raw = 0; res.weight = 0; }       // off this side's front line at the start and at the end (the first reason given)
          if (!res.why && st.lc && !(fr.at >= st.lc.at)) { res.why = 'reset'; res.raw = 0; res.weight = 0; }       // [reset-lancement] begun before the launch reset: no point in the new season
          if (!res.why) {
            res.mult = (ruleOf(map) ? R.objMult : 1) * underdog(st, res.side);
            let eff = Math.round(res.raw * res.weight * res.mult);
            // caps: per identity per hour and per day, per address per hour
            const hs = Math.floor(t / H) * H, ds = Math.floor(t / DAY) * DAY;
            if (pl.ch !== hs) { pl.ch = hs; pl.hp = 0; }
            if (pl.cd !== ds) { pl.cd = ds; pl.dp = 0; }
            const ipb = ipHour.get(q.ip) || { h: hs, p: 0 }; if (ipb.h !== hs) { ipb.h = hs; ipb.p = 0; }
            const room1 = Math.max(0, Math.min(R.capHour - pl.hp, R.capDay - pl.dp, R.capIpHour - ipb.p));
            if (eff > room1) { res.capped = 1; eff = room1; }
            pl.hp += eff; pl.dp += eff; ipb.p += eff; ipHour.set(q.ip, ipb);
            res.pts = eff;
            if (eff > 0) {
              Object.assign(res, applyPoints(st, res.side, map, eff, t));
              pl.pts = (pl.pts || 0) + eff; pl.ps = pl.ps || {}; pl.ps[res.side] = (pl.ps[res.side] || 0) + eff; pl.tot = (pl.tot || 0) + eff; pl.pa = t;       // pa: when this score was reached (ranking ties)
            }
            pl.m = (pl.m | 0) + 1; pl.last = t;
            touch();
          }
          const tr = st.terr[map];
          res.terr = tr ? { own: tr.own, v: r1(tr.v), c: contested(tr, t) ? 1 : 0, dmg: dmgOf(tr) } : null;
          send(q, { t: 'front', op: 'match', ...res, me: meView(st, pl, t) });
        }
      });
    } catch (e) { console.error('[front] end', e); }
  }
  const TEAM = mode => mode === 'tdm' || mode === 'dom' || mode === 'bomb';

  /* ---------- [front-direct] the front's own matches ----------
     {t:'fq', map, name, cls?, bc?} (after 'fid' on this socket): the side of the player's identity must be able to play that territory. Then
     the running front match of that territory with a free seat for the side (at most R.fx.side humans each) that began less than R.fx.join of
     its length ago (the newcomer can still be present for over half of it), the fullest first; else a new one: Team deathmatch, private (never
     listed, never picked by quick play), bots on and filling to R.fx.size, the creator on its side's team, started at once (no lobby, no host
     to wait for). The sides are the teams: server.js addToRoom puts a late joiner on p.fxSide, joinErr checks every join (also a join by code).
     No end-of-match vote (mf 0 for its players: room-vote.js runs only when every client has mf): the match ends and the players leave. */
  const FX = R.fx;
  const humansOn = (room, s) => { let k = 0; for (const q of room.players.values()) if (!q.bot && q.team === s) k++; return k; };
  const humansIn = room => { let k = 0; for (const q of room.players.values()) if (!q.bot) k++; return k; };
  function fxOpen(room, side, t) {
    const fx = room.fx, m = room.match;
    if (!fx || fx.over || !m || m.mode !== FX.mode || !m.startedAt) return false;
    if (t - m.startedAt > T(FX.ms) * FX.join) return false;
    return humansOn(room, side) < FX.side && humansIn(room) < (api.MAX_PLAYERS || FX.size);
  }
  /** server.js onJoin, for a room of the front: null (the joiner may enter; p.fxSide = its team) or the error code. */
  function joinErr(room, p) {
    const fx = room && room.fx; if (!fx) return null;
    if (fx.over || !room.match) return 'room_not_found';
    const pl = p && p.front && p.front.id ? st.players[p.front.id] : null;
    if (!pl || !isSide(pl.s)) return 'front_side';
    if (!playable(st, pl.s, fx.map)) return 'front_locked';
    if (humansOn(room, pl.s) >= FX.side) return 'room_full';
    p.fxSide = pl.s;
    return null;
  }
  function fxTell(p, room, side, rel, how) {
    const m = room.match;
    send(p, { t: 'front', op: 'fx', map: room.fx.map, side, rel, code: room.code, how, mode: FX.mode, size: FX.size, per: FX.side, left: m && m.endsAt ? Math.max(0, m.endsAt - Date.now()) : 0, h: { A: humansOn(room, 'A'), B: humansOn(room, 'B') } });
  }
  function onFq(p, m) {
    if (!FXOK) return api.reject ? api.reject(p, 'no_front_play') : undefined;
    const reject = code => { if (api.reject) api.reject(p, code); };       // {t:'error', code}: the war room shows it (the menu ignores the front_* codes)
    whenReady(() => {
      try {
        if (!p.ws) return;       // gone while the front was loading
        if (p.room) return reject('already_in_room');
        const map = typeof m.map === 'string' && Object.hasOwn(st.terr, m.map) ? m.map : null;
        if (!map) return reject('front_map');
        if (!p.fc || !p.front || !p.front.id) return reject('front_identity');
        const pl = st.players[p.front.id]; if (!pl || !isSide(pl.s)) return reject('front_side');
        const side = pl.s, rel = playable(st, side, map);
        if (!rel) return reject('front_locked');
        if (typeof m.cls === 'string' && api.CLASSES && Object.hasOwn(api.CLASSES, m.cls)) p.cls = m.cls;       // the first life already with the player's class (no lobby to send it in)
        const caps = { bc: m.bc === 1 ? 1 : 0, zv: 1, mf: 0 };
        const t = Date.now(); let pick = null, ps = -Infinity;
        for (const room of rooms.values()) {
          if (!room.fx || room.fx.map !== map || !fxOpen(room, side, t)) continue;
          const s = humansIn(room) * 1000 - (t - room.match.startedAt) / 1000;       // the fullest, then the youngest
          if (s > ps) { ps = s; pick = room; }
        }
        p.fxSide = side;
        if (pick) {
          api.onJoin(p, { t: 'join', code: pick.code, name: m.name, ls: 1, ...caps });       // onJoin checks joinErr again, then the late join (team = side, spawn protection)
          if (p.room === pick) fxTell(p, pick, side, rel, 'join');
          return;
        }
        api.onCreate(p, { t: 'create', mode: FX.mode, map, name: m.name, pub: 0, bots: 1, bz: FX.size, ...caps });
        const room = p.room; if (!room || room.fx) return;       // refused by onCreate (rate, maintenance, server full): it answered
        room.fx = { map, at: now(), by: side };
        p.team = side;
        const on = typeof api.online === 'function' ? api.online() : null;
        if (on && on.onConfig) on.onConfig(room);       // the bots move to even the sides around the creator (net-bots.js)
        api.startMatch(room);
        fxTell(p, room, side, rel, 'new');
      } catch (e) { console.error('[front] fq', e); if (api.reject) api.reject(p, 'server_error'); }
    });
  }

  /* ---------- HTTP: GET /api/front, POST /api/front/me ---------- */
  const byIp = new Map();
  function allow(ip, key, rate, cap) {
    const t = Date.now(); let e = byIp.get(ip); if (!e) byIp.set(ip, e = {});
    const b = e[key] || (e[key] = { n: cap, at: t });
    b.n = Math.min(cap, b.n + (t - b.at) / 1000 * rate); b.at = t; e.seen = t;
    if (b.n < 1) return false;
    b.n -= 1; return true;
  }
  setInterval(() => { const t = Date.now(); for (const [ip, e] of byIp) if (t - e.seen > 600000) byIp.delete(ip); }, 60000).unref();
  const cache = { at: 0, body: '' };
  function body() { const t = now(); if (t - cache.at < 2000 && cache.body) return cache.body; cache.at = t; cache.body = JSON.stringify({ ...publicView(st, t), store: store.kind, durable: store.durable ? 1 : 0 }); return cache.body; }
  function corsOrigin(req) {
    const origin = String(req.headers.origin || '');
    if (!ORIGINS || !ORIGINS.size) return '*';
    const o = origin.toLowerCase().replace(/\/$/, '');
    let same = false; try { same = new URL(o).host === String(req.headers.host || '').toLowerCase(); } catch { /* no origin */ }
    return same || ORIGINS.has(o) ? origin : null;
  }
  function http(req, res) {
    const url = String(req.url || '');
    if (!url.startsWith('/api/front')) return false;
    const pathname = url.split(/[?#]/)[0];
    if (pathname !== '/api/front' && pathname !== '/api/front/me') return false;
    const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', Vary: 'Origin' };
    const allowO = corsOrigin(req); if (allowO) headers['Access-Control-Allow-Origin'] = allowO;
    const end = (code, text, extra) => { res.writeHead(code, { ...headers, ...(extra || null) }); res.end(req.method === 'HEAD' ? undefined : text); };
    if (req.method === 'OPTIONS') { res.writeHead(204, { ...headers, 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '600' }); res.end(); return true; }
    const fwd = TRUST_PROXY ? String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() : '';
    const ip = fwd || (req.socket && req.socket.remoteAddress) || '?';
    if (pathname === '/api/front') {
      if (req.method !== 'GET' && req.method !== 'HEAD') { end(405, '{"err":"method"}', { Allow: 'GET, HEAD, OPTIONS' }); return true; }
      if (!allow(ip, 'get', 5, 30)) { end(429, '{"err":"rate_limited"}', { 'Retry-After': '3' }); return true; }       // cached body: generous, several tabs or a household share an address
      if (!ready) { end(503, '{"err":"loading"}', { 'Retry-After': '2' }); return true; }
      end(200, body()); return true;
    }
    if (req.method !== 'POST') { end(405, '{"err":"method"}', { Allow: 'POST, OPTIONS' }); return true; }
    if (!allow(ip, 'me', 2, 12)) { end(429, '{"err":"rate_limited"}', { 'Retry-After': '3' }); return true; }
    let text = '', over = false;
    const timer = setTimeout(() => { over = true; end(408, '{"err":"timeout"}', { Connection: 'close' }); setTimeout(() => req.destroy(), 1000).unref(); }, 5000);
    req.setEncoding('utf8');
    req.on('data', d => {
      if (over) return;
      text += d;
      if (text.length > 2048) { over = true; text = ''; clearTimeout(timer); end(413, '{"err":"too_large"}', { Connection: 'close' }); setTimeout(() => req.destroy(), 2000).unref(); }       // the rest is read and dropped, then the socket closes
    });
    req.on('error', () => { clearTimeout(timer); });
    req.on('end', () => {
      if (over) return; clearTimeout(timer);
      let b; try { b = JSON.parse(text); } catch { return end(400, '{"err":"bad_json"}'); }
      if (!b || typeof b !== 'object' || Array.isArray(b)) return end(400, '{"err":"bad_json"}');
      whenReady(() => { const r = hello(b, ip); end(r.code && !r.id ? 400 : 200, JSON.stringify({ v: 1, ...(r.code ? { code: r.code } : null), id: r.id || null, sig: r.sig || null, me: r.me || { side: null }, t: now() })); });
    });
    return true;
  }

  /* ---------- small hooks ---------- */
  /** killPlayer: respawn delay (faster reinforcements on an objective with that rule; modes without respawn are unchanged). */
  function respawnMs(room, base) { try { const fr = room && room.match && room.match.fr; return fr && fr.rule === 'respawn' ? Math.round(base / 2) : base; } catch { return base; } }
  /** onFin: the exclusive season finish of a side ('s<n>_front_a' / '_b') is shown to the others only for a player who earned it. */
  function finOk(p, id) {
    try {
      const m = /^s(\d{1,3})_front_([ab])$/.exec(typeof id === 'string' ? id : ''); if (!m) return true;
      const pl = p && p.front && st.players[p.front.id], h = st.hist.find(x => x.id === 's' + m[1]);
      return !!pl && !!h && h.winner === m[2].toUpperCase() && (pl.rw || []).includes(h.id);
    } catch { return false; }
  }

  /** [front-classement] Test servers only (front-rank.js checks FZ_FRONT_TEST_CLOSE and that this is not Render): moves the front's clock to just
      after the season end, so the season closes now through the normal path (the shift stays for this process). -> the closed season id */
  function forceClose() {
    if (!ready) return null;
    const id = st.season, ahead = st.sEnd - now() + 1000;
    if (ahead > 0) shift += ahead;
    tick();
    return id;
  }

  return {
    caps: { front: 1, ...(FXOK ? { fq: 1 } : null) }, handlers: { fid: ['front', onFid], ...(FXOK ? { fq: ['join', onFq] } : null) },       // fq [front-direct]
    http, onStart, onEnd, respawnMs, finOk,
    joinErr, playable: (side, map) => playable(st, side, map),       // [front-direct] server.js onJoin; tests
    get state() { return st; }, flushNow: () => (dirty ? store.save(st) : Promise.resolve()), store, tick,
    // [front-classement] for front-rank.js (account side): links, standings, changes to the saved state, the clock
    get ready() { return ready; }, link, standings: () => standingsOf(st), acctOf: fid => byFid.get(fid) || null, fidOf: acct => (st.acct && st.acct[acct]) || null,
    touch, forceClose, now, cfg, sign: id => ids.sign(id), publicView: () => publicView(st, now()),
    /** Test servers only (front-rank.js checks the test flag): points of a side on a map, as a match would bring them. -> what happened */
    testPush(side, map, pts) { if (!ready || !isSide(side) || !st.terr[map] || !(pts > 0)) return null; const r = applyPoints(st, side, map, Math.min(1000, pts), now()); touch(); return r; },
    whenReady,
    /** [reset-lancement] front-launch.js only (the owner's launch reset, after its backup): the fresh season built from this state takes its place. */
    replaceState(next) { if (!ready || !next || next.v !== 1 || !next.terr || !next.players || !IDS.every(id => next.terr[id])) return false; st = next; reindex(); touch(); return true; },
  };
}

module.exports = createFrontWar;
module.exports.core = { IDS, ADJ, CAPITAL, START, R, RULE_IDS, TWISTS, S1_START, S1_END, SEASON_DAYS, CAL, H, DAY, WEEK, seasonAt, seasonByN, migrateCal, standingsOf, freshState, relation, playable, applyPoints, matchPoints, weightOf, underdog, rollWeek, hourly, endSeason, advance, publicView, meView, contested, dmgOf, countOf, kOf, signer, pickTwist };
