'use strict';
/* FRONT ZÉRO — SABOTAGE, server side (required by server/server.js as ../sabotage-referee.js; lives at the game root like zone-referee.js,
   because a deploy copies only server.js from server/). Without this file the server runs as before, without the mode. [sabotage]
   The rounds themselves are Bombe's (server.js: freeze, live, planted, intermission, side swap) with SABOTAGE's numbers; this module owns
   what SABOTAGE adds: the « solde » of each soldier (inside the match only), the purchases and their window, the kits (what each soldier
   owns, kept by survivors, lost on death), the weapon dropped on death for a teammate, the helmet, and the bots' purchases.
   Messages: client -> server through 'action' ('sab_buy' {id}, 'sab_req'); server -> client 'action' 'sab' (to one player: solde, kit,
   purchase answer, end-of-round line) and 'sab_bots' (to everyone: what the bots carry, so whichever client simulates them equips them).
   The charge (CORRECTIF 1): ONE per round, carried by one Saboteur drawn at the freeze; only he can plant. It falls where he dies (or leaves)
   and the first Saboteur to walk over it carries it. Every change goes to everyone as 'sab_charge' {by} or {by: null, x, y, z}; the round
   messages carry it too (ch), for a page still loading.
   [bombe-eco] Bombe plays all of it too (solde, purchases, kits, one carried bomb), with its own numbers: rulesOf(mode), ecoFor(room), ecoM(m). */
const R = require('./sabotage-rules.js');

module.exports = function createSabotage(api) {
  const { send, all, WEAPONS, addDrops, T } = api;
  const isBot = q => !!q && q.bot === true;
  const other = t => (t === 'A' ? 'B' : 'A');
  const RULES = { freeze: R.TIME.freeze, round: R.TIME.round, fuse: R.TIME.fuse, plant: R.TIME.plant, defuse: R.TIME.defuse, gap: R.TIME.gap, win: R.WIN, half: R.HALF, defuseR: 3.5 };
  /* [bombe-eco] Bombe has the solde too (the « economy » modes): its own numbers (R.MODES.bomb), everything else shared. A Bombe match plays it
     when every human in it announced it (be: 1 at create / join): a room with an older page plays the old Bombe (no solde, every attacker plants). */
  const rulesFor = M => ({ freeze: M.TIME.freeze, round: M.TIME.round, fuse: M.TIME.fuse, plant: M.TIME.plant, defuse: M.TIME.defuse, gap: M.TIME.gap, win: M.WIN, half: M.HALF, defuseR: 3.5 });
  const RULES_OF = { sabotage: RULES, bomb: rulesFor(R.MODES.bomb) };
  /** The round numbers of an economy match (server.js RB). */
  const rulesOf = mode => RULES_OF[mode] || RULES;
  /** Is this match played with the solde? server.js sets m.eco at the start; a match without the flag (tests of this module) is SABOTAGE's. */
  const ecoM = m => !!m && (m.eco === true || (m.eco === undefined && m.mode === 'sabotage'));
  /** At a match start: does this room play with the solde? */
  function ecoFor(room) {
    if (room.mode === 'sabotage') return true;
    if (room.mode !== 'bomb') return false;
    for (const q of room.players.values()) if (!isBot(q) && !q.be) return false;
    return true;
  }
  const numsOf = m => R.of(m && m.mode);
  const blankEarn = () => ({ kill: 0, kills: 0, plant: 0, defuse: 0, win: 0, loss: 0, streak: 0, cap: 0 });
  /** The SABOTAGE state of a soldier (created on first use: a late joiner or a new bot starts with the starting solde). */
  const st = p => p.sab || (p.sab = { cash: R.ECO.start, kit: R.baseKit(), earn: blankEarn(), alive: false, sx: 0, sz: 0, spawnOk: false });
  const view = p => { const s = st(p); return { cash: s.cash, kit: R.cloneKit(s.kit) }; };

  function gain(p, why, n) {
    const s = st(p), [cash, got] = R.credit(s.cash, n);
    s.cash = cash; if (got < n) s.earn.cap = 1;
    if (why === 'kill') { s.earn.kill += got; s.earn.kills++; } else s.earn[why] += got;
    return got;
  }
  function sendMe(room, p, extra) {
    if (isBot(p) || !p.ws) return;
    const s = st(p);
    send(p, { t: 'action', type: 'sab', from: null, data: { op: 'me', cash: s.cash, kit: R.cloneKit(s.kit), open: windowWhy(room, p, Date.now()) ? 0 : 1, ...extra } });
  }
  function sendBots(room) {
    const l = [];
    for (const q of room.players.values()) if (isBot(q)) { const k = st(q).kit; l.push([q.id, k.p, k.s, k.g, k.a, k.h]); }
    all(room, { t: 'action', type: 'sab_bots', from: null, data: { l } });
  }

  /* ---------- the buy window ---------- */
  /** null when this soldier may buy now, otherwise why not: closed | dead | outside. */
  function windowWhy(room, p, now) {
    const m = room.match;
    if (!ecoM(m) || !m.sab) return 'closed';       // [bombe-eco] ecoM: SABOTAGE, or a Bombe match with the solde
    if (p.status !== 'alive' || (p.team !== 'A' && p.team !== 'B')) return 'dead';
    if (m.phase === 'freeze') return null;
    if (m.phase !== 'live' || !m.sab.liveAt || now - m.sab.liveAt >= T(numsOf(m).TIME.buyLive)) return 'closed';
    const s = st(p);
    if (!s.spawnOk) { if (!p.hasPos) return null; s.spawnOk = true; s.sx = p.x; s.sz = p.z; }       // its first position since the round began is its start
    if (!p.hasPos) return null;
    return Math.hypot(p.x - s.sx, p.z - s.sz) <= R.BUY_R ? null : 'outside';
  }
  /** What the round messages add in this mode: buy = ms left to buy (from now; during the freeze, the freeze plus the first seconds of combat). */
  function roundExtra(room) {
    const m = room.match, now = Date.now();
    if (!m || !m.sab) return { sab: 1 };
    let buy = 0; const N = numsOf(m);       // [bombe-eco] the mode's own numbers
    if (m.phase === 'freeze') buy = Math.max(0, m.phaseEnds - now) + T(N.TIME.buyLive);
    else if (m.phase === 'live' && m.sab.liveAt) buy = Math.max(0, m.sab.liveAt + T(N.TIME.buyLive) - now);
    return { sab: 1, buy: Math.round(buy), win: N.WIN, half: N.HALF, ch: chargeView(m) };
  }

  /* ---------- the charge: one per round ---------- */
  const PICK_R = 1.8;
  const r2 = v => Math.round(v * 100) / 100;
  /** {by} while carried, {by: null, x, y, z} on the ground, null once planted (or before the first round). */
  const chargeView = m => (m && m.sabC ? (m.sabC.by ? { by: m.sabC.by } : { by: null, x: m.sabC.x, y: m.sabC.y, z: m.sabC.z }) : null);
  function chargeSay(room) { all(room, { t: 'action', type: 'sab_charge', from: null, data: chargeView(room.match) || { by: null, none: 1 } }); }
  /** Freeze: the charge goes to one living Saboteur, drawn at random (humans and bots alike). */
  function giveCharge(room) {
    const m = room.match, list = [];
    for (const q of room.players.values()) if (q.team === m.attackers && q.status === 'alive') list.push(q);
    m.sabC = list.length ? { by: list[Math.floor(Math.random() * list.length)].id } : null;
  }
  /** Its carrier dies or leaves: the charge falls where he stood (no known place: straight to another Saboteur). */
  function dropCharge(room, p) {
    const m = room.match; if (!m || !m.sabC || m.sabC.by !== p.id) return;
    if (p.hasPos) m.sabC = { by: null, x: r2(p.x), y: r2(p.y), z: r2(p.z) };
    else { let q = null; for (const o of room.players.values()) if (o !== p && o.team === m.attackers && o.status === 'alive') { q = o; break; } m.sabC = q ? { by: q.id } : null; }
    chargeSay(room);
  }
  /** Each server tick of a live round (server.js tickBomb), only while the charge lies on the ground: the nearest Saboteur within 1.8 m takes it. */
  function tick(room) {
    const m = room.match, c = m && m.sabC; if (!c || c.by || m.phase !== 'live') return;
    let best = null, bd = PICK_R * PICK_R;
    for (const q of room.players.values()) {
      if (q.team !== m.attackers || q.status !== 'alive' || !q.hasPos || Math.abs(q.y - c.y) > 2.5) continue;
      const d = (q.x - c.x) * (q.x - c.x) + (q.z - c.z) * (q.z - c.z); if (d <= bd) { bd = d; best = q; }
    }
    if (best) { m.sabC = { by: best.id }; chargeSay(room); }
  }
  /** plant_start: only the carrier plants (the one charge of the round). */
  const mayPlant = (room, p) => !!room.match && !!room.match.sabC && room.match.sabC.by === p.id;
  /** A soldier leaves the match. */
  function left(room, p) { dropCharge(room, p); }

  /* ---------- purchases ---------- */
  const fullMag = id => { const w = WEAPONS[id]; return w ? w.mag : 1; };
  const fullRes = id => { const w = WEAPONS[id]; return w && w.reserve !== undefined ? w.reserve : -1; };
  /** The live body follows a purchase at once (server state), so the next reports and shots are judged against it. */
  function toBody(room, p, id, drop) {
    const s = st(p);
    if (R.isWeapon(id)) {
      let out = null;
      if (p.inv) {
        const i = p.inv.w.findIndex(e => (R.isPistol(id) ? R.isPistol(e.id) : e.id !== 'knife' && !R.isPistol(e.id)));
        const item = { id, a: fullMag(id), r: fullRes(id), att: [] };
        if (i >= 0) { out = p.inv.w[i]; p.inv.w[i] = item; } else p.inv.w.push(item);
      }
      if (drop && p.hasPos && p.status === 'alive' && WEAPONS[drop]) {       // the weapon it replaces stays on the ground for a teammate
        addDrops(room, [{ k: 'w', w: drop, a: out && out.id === drop ? out.a : fullMag(drop), r: out && out.id === drop ? out.r : fullRes(drop), att: [], fin: p.fin && p.fin[drop], tm: p.team }], p.x, p.y, p.z);
      }
      return;
    }
    const g = R.GEAR[id];
    if (g.kind === 'vest' || g.kind === 'helm') { p.armor = s.kit.a; p.maxArmor = R.VEST; }
    else if (g.kind === 'frag') { if (p.inv) p.inv.g = { id: 'frag', a: s.kit.g, r: 0 }; }
    else if (g.kind === 'tac' && p.gx && p.gx.s) {
      p.gx.s.T = { id: s.kit.T.id, n: s.kit.T.n };
      const c = p.gx.s; if (!isBot(p)) send(p, { t: 'gx', op: 'inv', s: { L: { id: c.L.id, n: c.L.n }, T: { id: c.T.id, n: c.T.n }, M: { id: c.M.id, n: c.M.n } } });
    }
  }
  /** One purchase, checked against the window, the price list, the solde and the kit. Returns null or the refusal code. */
  function buy(room, p, id, quiet) {
    const s = st(p), why = windowWhy(room, p, Date.now()) || R.check(s.kit, s.cash, id);
    if (why) { if (!quiet) sendMe(room, p, { no: String(id).slice(0, 12), why }); return why; }
    const r = R.apply(s.kit, id);
    s.cash -= r.cost;
    toBody(room, p, id, r.drop);
    if (!quiet) { sendMe(room, p, { ok: id }); if (isBot(p)) sendBots(room); }
    return null;
  }
  function botsBuy(room) {
    const m = room.match, sum = { A: 0, B: 0 }, n = { A: 0, B: 0 };
    for (const q of room.players.values()) if (q.team === 'A' || q.team === 'B') { sum[q.team] += st(q).cash; n[q.team]++; }
    const N = numsOf(m);       // [bombe-eco] Bombe: swap after 8, first to 9
    const ctx = { round: m.round, pistolRound: m.round === 1 || m.round === N.HALF + 1, lastBeforeSwap: m.round === N.HALF, matchPoint: m.teamScore.A >= N.WIN - 1 || m.teamScore.B >= N.WIN - 1, teamAvg: 0, rnd: Math.random };
    for (const q of room.players.values()) {
      if (!isBot(q) || (q.team !== 'A' && q.team !== 'B') || q.status !== 'alive') continue;
      ctx.teamAvg = n[q.team] ? sum[q.team] / n[q.team] : 0;
      const s = st(q);
      for (const id of R.botPlan(s.kit, s.cash, ctx)) buy(room, q, id, true);
    }
  }

  /* ---------- match and round flow (called by server.js) ---------- */
  function resetSoldier(q) { const s = st(q); s.cash = R.ECO.start; s.kit = R.baseKit(); s.earn = blankEarn(); s.alive = false; s.spawnOk = false; }
  function matchStart(room) {
    room.match.sab = { streak: { A: 0, B: 0 }, liveAt: 0 };
    for (const q of room.players.values()) resetSoldier(q);
  }
  /** Freeze of a new round, before the respawns. swapped: this round starts the second half (everything goes back to the start). */
  function roundStart(room, swapped) {
    const m = room.match, sm = m.sab || (m.sab = { streak: { A: 0, B: 0 }, liveAt: 0 });
    sm.liveAt = 0;
    const reset = m.round === 1 || !!swapped;
    if (reset) { sm.streak.A = 0; sm.streak.B = 0; }
    for (const q of room.players.values()) {
      const s = st(q);
      if (reset) resetSoldier(q);
      else if (!s.alive) s.kit = R.baseKit();       // died last round (or arrived since): back to the free kit
      s.earn = blankEarn(); s.spawnOk = false;
    }
    for (const q of room.players.values()) if (!isBot(q)) sendMe(room, q, { round: m.round, ...(reset && m.round > 1 ? { reset: 1 } : null) });       // before the respawns: the client equips the new life from it
    return reset;
  }
  /** After the respawns of the freeze: the bots buy, every client learns what they carry. */
  function roundReady(room) {
    botsBuy(room);
    sendBots(room);
    giveCharge(room);       // the round message that follows carries it (ch)
  }
  /** Freeze -> combat: where each soldier starts (the spawn area for buying in the first seconds). */
  function live(room) {
    const m = room.match; if (!m.sab) return;
    m.sab.liveAt = Date.now();
    for (const q of room.players.values()) { const s = st(q); s.spawnOk = !!q.hasPos && q.status === 'alive'; s.sx = q.x; s.sz = q.z; }
  }
  /** What a survivor carries into the next round. */
  function keep(q, s) {
    const k = s.kit;
    k.a = Math.max(0, Math.min(R.VEST, Math.round(q.armor || 0)));
    if (q.inv) {
      const main = q.inv.w.find(e => e.id !== 'knife' && !R.isPistol(e.id)), side = q.inv.w.find(e => R.isPistol(e.id));
      k.p = main ? main.id : null; if (side) k.s = side.id;
      k.g = q.inv.g && q.inv.g.id === 'frag' ? Math.max(0, Math.min(k.g, q.inv.g.a | 0)) : 0;
    } else k.g = Math.max(0, k.g - ((q.used && q.used.frag) | 0));
    if (q.gx && q.gx.s && q.gx.s.T) { const t = q.gx.s.T, g = R.GEAR[t.id]; k.T = g && g.kind === 'tac' && t.n > 0 ? { id: t.id, n: Math.min(t.n, g.max) } : null; }
  }
  /** A round is decided (before server.js may end the match): pay, streaks, survivors' kits, the end-of-round line. */
  function roundEnd(room, winner) {
    const m = room.match, sm = m.sab || (m.sab = { streak: { A: 0, B: 0 }, liveAt: 0 }), loser = other(winner);
    sm.streak[winner] = 0; sm.streak[loser]++; m.sabC = null;
    const lb = R.lossBonus(sm.streak[loser]);
    for (const q of room.players.values()) {
      if (q.team !== 'A' && q.team !== 'B') continue;
      const s = st(q);
      s.alive = q.status === 'alive';
      if (s.alive) keep(q, s);
      if (q.team === winner) gain(q, 'win', R.ECO.win); else { gain(q, 'loss', lb); s.earn.streak = sm.streak[loser]; }
      sendMe(room, q, { earn: { ...s.earn }, winner });
    }
  }
  function killed(room, victim, killer, self) {
    dropCharge(room, victim);
    const s = st(victim); s.kit = R.baseKit(); s.alive = false; sendMe(room, victim, null);
    if (!self && killer && killer !== victim && killer.team !== victim.team) { gain(killer, 'kill', R.ECO.kill); sendMe(room, killer, null); }
  }
  function planted(room, q) { room.match.sabC = null; gain(q, 'plant', R.ECO.plant); sendMe(room, q, null); }       // the charge is on the site now: none left to carry
  function defused(room, q) { gain(q, 'defuse', R.ECO.defuse); sendMe(room, q, null); }

  /* ---------- checks called by server.js ---------- */
  /** resetLife: same base health for all, armour only from buying. */
  function life(p) { const s = st(p); p.hp = R.BASE_HP; p.maxHp = R.BASE_HP; p.armor = Math.min(R.VEST, s.kit.a); p.maxArmor = R.VEST; }
  /** A loot-aware client's report: only what the kit owns stays (anything else is refused, never added). */
  function filterInv(p, list) { const k = st(p).kit; return list.filter(e => R.owns(k, e.id)); }
  function filterFrag(p, g) { const k = st(p).kit; if (!g || g.id !== 'frag' || !(k.g > 0)) return null; g.a = Math.min(g.a, k.g); return g.a > 0 ? g : null; }
  /** A shot or a throw: the weapon must be owned (the F-1 bought and not yet thrown). */
  function mayFire(p, id) { const k = st(p).kit; if (id === 'frag') return k.g > ((p.used && p.used.frag) | 0); return R.owns(k, id); }
  /** A head hit on a soldier with a helmet loses half of the headshot bonus. */
  function helmet(target, amount, w, head) { if (!head || !w || !st(target).kit.h) return amount; return R.helmet(amount, w.hs); }
  /** Death: only the main weapon falls, for the dead soldier's team (the bots report no inventory: their kit says what they had). */
  function dropDeath(room, v) {
    const s = st(v), inv = v.inv; v.inv = null;
    if (!v.hasPos || !s.kit.p || !WEAPONS[s.kit.p]) return;
    const e = inv ? inv.w.find(q => q.id === s.kit.p) : null;
    if (inv && !e) return;
    addDrops(room, [{ k: 'w', w: s.kit.p, a: e ? e.a : fullMag(s.kit.p), r: e ? e.r : fullRes(s.kit.p), att: [], fin: v.fin && v.fin[s.kit.p], tm: v.team }], v.x, v.y, v.z);
  }
  const canTake = (p, d) => !d.tm || d.tm === p.team;
  /** A weapon picked up from the ground becomes part of the kit (kept if the soldier survives). */
  function took(room, p, id) {
    const s = st(p);
    if (R.isPistol(id)) s.kit.s = id; else if (id !== 'knife') s.kit.p = id;
    sendMe(room, p, null);
  }
  /** gear-referee.js: the equipment slots of a new life come from the kit, never from the client's own loadout. */
  function gearLoad(p) { const k = st(p).kit; return { L: { id: 'frag', n: 0 }, T: k.T ? { id: k.T.id, n: k.T.n } : { id: 'flash', n: 0 }, M: { id: 'bandage', n: 0 } }; }
  function onAction(room, p, type, d) {
    if (type === 'sab_req') { sendMe(room, p, { round: room.match ? room.match.round : 0 }); return; }
    if (type === 'sab_buy') {
      if (!d || typeof d !== 'object' || typeof d.id !== 'string' || d.id.length > 12) return 'bad';
      buy(room, p, d.id, false);
    }
    return null;
  }
  function joined(room, p) { resetSoldier(p); }

  return { R, RULES, st, view, windowWhy, roundExtra, buy, matchStart, roundStart, roundReady, live, roundEnd, killed, planted, defused, life,
    filterInv, filterFrag, mayFire, helmet, dropDeath, canTake, took, gearLoad, onAction, joined, sendBots, tick, mayPlant, left, chargeView,
    rulesOf, ecoFor, ecoM };       // [bombe-eco]
};
