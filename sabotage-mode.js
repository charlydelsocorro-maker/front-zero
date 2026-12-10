// FRONT ZÉRO — SABOTAGE, browser side (loaded by modes.js; without it the mode plays as a Bombe match). [sabotage]
// The rounds are Bombe's (modes.js bombOnline: sites, plant, defuse, clock, score), with SABOTAGE's own words and numbers.
// This module adds the solde, the field armoury (sabotage-ui.js) and the kit: what the server says this soldier owns (E.setKit).
// The server decides everything (prices, window, solde, kit): this side only shows it and asks ('sab_req', 'sab_buy').
// Per frame: nothing. The open buy screen has its own 4 Hz timer, gone as soon as it closes.
// The charge (CORRECTIF 1): one per round, one carrier (the server draws him). The sites read « SITE A » / « SITE B »; the Saboteurs see who
// carries it (a gold word on his name, their objective line) or where it fell (a marker); only the carrier gets the plant prompt.
// CORRECTIF 2: the charge is a thing (sabotage-charge.js): on the ground where it fell (blinking light) and on its carrier's back, for everyone.
// The Saboteurs also get it on their minimap (the marker's pack icon, a badge on the carrier); the carrier gets « TU PORTES LA CHARGE ».
// [bombe-eco] Bombe uses this module too (sabotageOnline(c, H, 'bomb')): same solde, armoury and carried pack, Bombe's numbers and words.
import './sabotage-rules.js?v=rc10.21';
import './gear-data.js?v=rc10.21';
import { WEAPONS, byId } from './data.js?v=rc10.21';
import { createSabUI } from './sabotage-ui.js?v=rc10.21';
import { createChargeThings } from './sabotage-charge.js?v=rc10.21';

const R = globalThis.FZSabotage;
/** Bombe's words this mode replaces with its own (TEXT keys of sabotage-rules.js). */
const WORDS = {
  'mode.bomb': 'mode', 'bomb.attackers': 'att', 'bomb.defenders': 'def', 'bomb.plant': 'plant', 'l.defend': 'defend', 'l.protect': 'protect',
  'bomb.defuse': 'defuse', 'bomb.holdPlant': 'holdPlant', 'bomb.planting': 'planting', 'bomb.planted': 'planted', 'bomb.holdDefuse': 'holdDefuse',
  'bomb.defusing': 'defusing', 'bomb.defused': 'defused', 'bomb.exploded': 'exploded', 'l.allyPlanting': 'allyPlanting', 'l.statPlants': 'statPlants', 'l.swap': 'swap',
};
const NO_DATA = {};
const WHY_TEXT = { cash: 'noCash', owned: 'owned', full: 'full', slot: 'slotTaken', outside: 'buyOutside', closed: 'buyClosed', dead: 'buyClosed' };

function langOf(E) {
  let l = null;
  try { l = E.i18n && E.i18n.lang; } catch { l = null; }
  if (!l) { try { l = E.settings && E.settings.get && E.settings.get('language'); } catch { l = null; } }
  if (!l && typeof document !== 'undefined' && document.documentElement) l = document.documentElement.lang;
  return R.LANGS.includes(l) ? l : 'fr';
}
/** The mode's own words over Bombe's: same keys, so bombOnline needs no change for them. */
function sabWords(c) {
  const raw = c.t, E = c.E, max = R.WIN * 2 - 1;
  c.t = (key, params) => {
    const k = WORDS[key];
    if (k) return R.t(k, langOf(E), params);
    if (key === 'round.number') return R.t('roundOf', langOf(E), { n: params && params.n, max });
    return raw(key, params);
  };
  return raw;
}

/** Offline (never offered by the menus: every match is online): Bombe's solo rounds, with this mode's words. */
export function sabotageOffline(c, H) { sabWords(c); return H.bombOffline(c); }

/** [bombe-eco] mode 'bomb': Bombe played with the solde, the purchases and one carried bomb (modes.js bombEcoOnline). Bombe keeps its own
    words (no sabWords: Attaquants, Défenseurs, « bombe ») and numbers (R.MODES.bomb); everything else here is the same code as SABOTAGE. */
export function sabotageOnline(c, H, mode) {
  const MODE = mode === 'bomb' ? 'bomb' : 'sabotage', N = R.of(MODE);       // [bombe-eco]
  const E = c.E, P = E.player, rawT = MODE === 'bomb' ? c.t : sabWords(c);
  const impl = H.bombOnline(c, { matchPoint: N.WIN - 1, siteText: id => L('site', { s: id }), noPlant: () => noPlant(), floorText: () => L('wrongFloor') });       // [sabotage] siteText, noPlant: CORRECTIF 1; [bombe-eco] N, floorText
  const B = impl.base, S = impl.state;
  const L = (k, p) => R.t(k, langOf(E), p, MODE);       // [bombe-eco] MODE: Bombe's own words first
  const M = { cash: R.ECO.start, kit: R.baseKit(), phase: '', round: 0, buyEnd: 0, sx: 0, sz: 0, spawnSet: false, want: false, timer: 0, chipT: 0, keyOn: false };
  const attacking = () => B.team() === S.att;
  const side = () => L(attacking() ? 'attShort' : 'defShort');
  const weaponName = id => { const w = byId(WEAPONS, id); return w ? w.name : id; };
  const gearName = id => (id === 'frag' ? weaponName('frag') : globalThis.FZGearData ? globalThis.FZGearData.nameOf(id, langOf(E)) : id);
  const nameOf = id => (R.isWeapon(id) || id === 'frag' ? weaponName(id) : id === 'vest' || id === 'vesthelm' ? L(id) : gearName(id));

  /* ---------- the buy window, as this screen sees it (the server checks again) ---------- */
  function why() {
    if (c.ended || !P.alive || (P.team !== 0 && P.team !== 1)) return 'dead';
    if (M.phase === 'freeze') return null;
    if (M.phase !== 'live' || performance.now() >= M.buyEnd) return 'closed';
    if (M.spawnSet) { const dx = P.pos.x - M.sx, dz = P.pos.z - M.sz; if (dx * dx + dz * dz > R.BUY_R * R.BUY_R) return 'outside'; }
    return null;
  }
  const leftS = () => Math.max(0, Math.ceil((M.buyEnd - performance.now()) / 1000));
  const view = { get cash() { return M.cash; }, get kit() { return M.kit; }, get att() { return attacking(); }, leftS, why };
  const canAsk = () => !c.ended && P.alive && (M.phase === 'freeze' || (M.phase === 'live' && performance.now() < M.buyEnd));

  const ui = createSabUI({
    lang: () => langOf(E), keyLabel: 'B', mode: MODE,       // [bombe-eco] mode: the screens in Bombe's words
    touch: () => document.documentElement.classList.contains('fzin-touch'),
    weaponName, gearName, catName: k => rawT('weaponCat.' + k),
    onBuy: id => buy(id), onClose: () => closeBuy(), onOpenAsk: () => openBuy(false),
  });

  function chip() { ui.chip({ cash: M.cash, att: attacking(), canAsk: canAsk() }); }
  function applyKit() {
    const k = M.kit;
    E.setKit({ p: k.p, s: k.s, g: k.g, a: k.a, hp: R.BASE_HP, maxArmor: R.VEST, label: side() });
  }

  /* ---------- open, close, buy ---------- */
  function startTimer() { if (!M.timer) M.timer = setInterval(tick, 250); }
  function stopTimer() { if (M.timer) { clearInterval(M.timer); M.timer = 0; } }
  function tick() {
    if (c.ended) { closeBuy(true); M.want = false; stopTimer(); return; }
    if (M.want && !ui.isOpen()) {
      const ld = document.getElementById('loading');       // the loading screen still fading out: open once it is gone
      if (M.phase !== 'freeze') M.want = false;
      else if (P.alive && !E.paused && !(ld && !ld.hidden)) { M.want = false; openBuy(true); }
    }
    if (ui.isOpen()) { const w = why(); if (w && w !== 'outside') closeBuy(); else ui.tick(); }
    if (!ui.isOpen() && !M.want) stopTimer();
  }
  function openBuy(auto) {
    if (c.ended || ui.isOpen()) return;
    const w = why();
    if (w) { if (!auto) c.msg(L(WHY_TEXT[w] || 'buyClosed'), 'bad'); return; }
    if (E.paused) return;
    ui.open(view); E.holdInput(true); startTimer();
  }
  function closeBuy(keepFree) {
    if (!ui.isOpen()) return;
    ui.close(); E.holdInput(false, !!keepFree || c.ended);
    if (!M.want) stopTimer();       // closed: no timer left running
  }
  function buy(id) {
    const w = R.check(M.kit, M.cash, id);
    if (w) { ui.say(L(WHY_TEXT[w] || 'refused'), 'bad'); return; }       // same check as the server's: no message sent for a refusal it would give
    B.send('sab_buy', { id });
  }

  /* ---------- what the server says ---------- */
  function onMe(d) {
    if (!d || d.op !== 'me') return;
    if (typeof d.cash === 'number') M.cash = d.cash;
    if (d.kit) { M.kit = R.cloneKit(d.kit); applyKit(); }
    if (d.ok) {
      ui.say(L('bought', { name: nameOf(d.ok) }), 'ok'); ui.flash(d.ok);
      try { if (E.audio && E.audio.reload) E.audio.reload('magIn', R.isWeapon(d.ok) ? d.ok : P.weaponId); } catch { /* optional */ }
    }
    if (d.no) { const text = L(WHY_TEXT[d.why] || 'refused'); if (ui.isOpen()) ui.say(text, 'bad'); else c.msg(text, 'bad'); }
    if (d.earn) ui.earnLine(d.earn, M.cash);
    if (d.reset) c.msg(L('reset', { n: R.money(R.ECO.start) }), 'info');
    ui.refresh(view); chip();
  }
  function onRound(r) {
    if (!r) return;
    const prev = M.phase;
    M.phase = r.phase || ''; M.round = r.round || M.round;
    if (typeof r.buy === 'number') M.buyEnd = performance.now() + r.buy;
    if (E.kit) E.kit.label = side();       // the vitals show the side (it changes at the swap)
    if (M.phase === 'freeze') {
      M.spawnSet = false;
      c.objective(L('prep'));
      if (M.round === N.HALF) c.msg(L('lastRound'), 'info');       // [bombe-eco] N: Bombe swaps after 8
      M.want = true; startTimer();
    } else if (M.phase === 'live') {
      if (prev !== 'live' || !M.spawnSet) { M.sx = P.pos.x; M.sz = P.pos.z; M.spawnSet = true; }
      closeBuy();
      clearTimeout(M.chipT); M.chipT = setTimeout(chip, Math.max(0, M.buyEnd - performance.now()) + 60);       // the « B · ACHATS » button goes when buying ends
    } else { M.want = false; closeBuy(); }
    ui.refresh(view); chip();
    if ('ch' in r) {       // [sabotage] the charge of this round (CORRECTIF 1)
      CH.fell = null; chargeSet(r.ch);
      if (M.phase === 'freeze' && prev !== 'freeze' && attacking() && CH.by) E.hud.feed(CH.by === B.me ? L('gotMe') : L('gotAlly', { name: B.name(CH.by) }));
    }
  }

  /* ---------- the charge: one per round, one carrier ---------- */
  const CH = { on: false, by: null, down: false, x: 0, y: 0, z: 0, tagged: null, icon: null, iv: 0, fell: null };       // fell: who carried it when it fell (his body may lie on it)
  let TH = null;       // the charge in the world (sabotage-charge.js); null if it could not be built: the match goes on without it
  /** ch from the server: {by} carried, {by: null, x, y, z} on the ground, null (none: planted, round over). */
  function chargeSet(ch) {
    CH.on = !!ch && (!!ch.by || typeof ch.x === 'number'); CH.by = CH.on && ch.by ? ch.by : null; CH.down = CH.on && !CH.by;
    if (CH.down) { CH.x = ch.x; CH.y = ch.y || 0; CH.z = ch.z; }
    chargeThing();
    chargeView();
  }
  /** The charge in the world, the same for both sides: on the ground, or on its carrier's back (none on mine: I see it on my HUD). */
  function chargeThing() {
    if (!TH) return;
    try {
      if (CH.down) { if (!TH.down || TH.at.x !== CH.x || TH.at.z !== CH.z) TH.drop(CH.x, CH.y, CH.z, CH.fell && CH.fell !== B.me ? B.actor(CH.fell) : null); } else TH.lift();
      const a = CH.by && CH.by !== B.me ? B.actor(CH.by) : null; if (TH.worn !== a) TH.wear(a);
    } catch (e) { console.warn('[sabotage] charge', e); }
    // a carrier whose soldier is not there yet (late join, replaced actor): look again twice a second while someone carries it, never per frame
    const want = !!CH.by && CH.by !== B.me;
    if (want && !CH.iv) CH.iv = setInterval(() => { if (!c.ended) { chargeThing(); chargeIcons(); } }, 500);
    else if (!want && CH.iv) { clearInterval(CH.iv); CH.iv = 0; }
  }
  /** Minimap badges, for the Saboteurs only: on the carrier's dot, or on my own arrow. And my « TU PORTES LA CHARGE » badge. */
  function chargeIcons() {
    const att = attacking(), who = att && CH.by && CH.by !== B.me ? B.actor(CH.by) : null;
    if (CH.icon && CH.icon !== who) { CH.icon.mmIcon = null; CH.icon = null; }
    if (who && CH.icon !== who) { who.mmIcon = 'charge'; CH.icon = who; }
    const mine = att && !!CH.by && CH.by === B.me;
    P.mmIcon = mine ? 'charge' : null;
    ui.carry(mine ? L('carryBadge') : null);
  }
  function chargeView() {
    const att = attacking(), who = att && CH.by && CH.by !== B.me ? B.actor(CH.by) : null;
    if (E.tagNote) { if (CH.tagged && CH.tagged !== who) { E.tagNote(CH.tagged, null); CH.tagged = null; } if (who && CH.tagged !== who) { E.tagNote(who, L('tagCharge')); CH.tagged = who; } }
    c.marker('sab_charge', att && CH.down && M.phase === 'live' ? { x: CH.x, y: CH.y + 0.3, z: CH.z, label: '◆', text: L('chargeMk'), color: '#e8a628', icon: 'charge' } : null);       // [sabotage] icon: the minimap draws a pack (CORRECTIF 2)
    chargeIcons();
    if (att && M.phase === 'live' && S.phase === 'live' && CH.on) c.objective(CH.by === B.me ? L('carryKey', { key: c.key }) : CH.by ? L('carryAlly', { name: B.name(CH.by) }) : L('chargeDown'));       // [bombe-eco] carryKey: the carrier knows the key from the start
  }
  /** bombOnline asks, on a site: null lets this soldier plant; otherwise what the prompt says instead. [bombe-eco] who carries it, or that it lies on the ground. */
  function noPlant() { return CH.on && CH.by !== B.me ? (CH.by ? L('noChargeBy', { name: B.name(CH.by) }) : L('chargeDown')) : null; }
  function onCharge(d) {
    const was = CH.by, wasDown = CH.down; CH.fell = was; chargeSet(d);
    if (!attacking() || !CH.on || M.phase !== 'live') return;
    if (CH.by && wasDown) E.hud.feed(CH.by === B.me ? L('pickMe') : L('pickAlly', { name: B.name(CH.by) }));       // [sabotage] picked up from the ground: a feed line for the whole side (CORRECTIF 2)
    if (CH.by === B.me && was !== B.me) c.msg(L('gotMe'), 'good');
    else if (CH.by && CH.by !== was && !wasDown) E.hud.feed(L('gotAlly', { name: B.name(CH.by) }));
    else if (CH.down) c.msg(L('dropped'), 'bad');
  }

  /* ---------- keys: B opens / closes; while open, 1-7 then 1-n, Backspace, Escape ---------- */
  const typing = e => { const el = e.target; return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable); };
  const swallow = e => { e.preventDefault(); e.stopImmediatePropagation(); };
  function onKey(e) {
    if (c.ended || !E.running || typing(e)) return;
    if (ui.isOpen()) {
      if (e.code === 'KeyB' || e.code === 'Escape') { swallow(e); if (!e.repeat) closeBuy(); return; }
      if (!e.repeat && ui.key(e.code)) { swallow(e); return; }
      if (/^(?:Digit|Numpad)\d$/.test(e.code)) swallow(e);       // never a weapon change under the screen
      return;
    }
    if (e.code === 'KeyB' && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey && !E.paused) { swallow(e); openBuy(false); }
  }

  return {
    state: S, base: B, sab: M, charge: CH, get things() { return TH; },
    start() {
      ui.mount();
      // [bombe-eco] the mode's prompts (plant, defuse, who carries it, wrong floor) stand out from the pickup lines: a class on the prompt line,
      // changed only when the text changes (bombOnline asks every frame with the same text)
      const rawPrompt = c.prompt; let lastP = null, pEl = null;
      c.prompt = s => { rawPrompt(s); if (s === lastP) return; lastP = s; if (!pEl || !pEl.isConnected) pEl = document.querySelector('#hud [data-h="prompt"]'); if (pEl) pEl.classList.toggle('sab-act', !!s); };
      M.unPrompt = () => { c.prompt = rawPrompt; if (pEl) pEl.classList.remove('sab-act'); };
      try { TH = createChargeThings(E); } catch (e) { TH = null; console.warn('[sabotage] charge model', e); }       // [sabotage] CORRECTIF 2: in the scene before the load's warm-up
      E.setKit({ p: null, s: 'p9', g: 0, a: 0, hp: R.BASE_HP, maxArmor: R.VEST, label: '' });       // the free kit until the server's answer
      impl.start();
      c.netOn('action', a => { if (c.ended || !a) return; if (a.type === 'sab') onMe(a.data); else if (a.type === 'sab_charge') onCharge(a.data); });       // [sabotage] sab_charge: CORRECTIF 1
      c.netOn('round', r => { if (!c.ended) onRound(r); });
      c.netOn('end', () => { M.want = false; closeBuy(true); stopTimer(); ui.hideEarn(); });
      addEventListener('keydown', onKey, true); M.keyOn = true;
      B.send('sab_req', NO_DATA);       // messages sent while this client loaded the map are gone: ask for the solde and the kit
      chip();
    },
    update(dt) { impl.update(dt); },
    stop() {
      if (M.keyOn) { removeEventListener('keydown', onKey, true); M.keyOn = false; }
      stopTimer(); clearTimeout(M.chipT);
      if (ui.isOpen()) { ui.close(); E.holdInput(false, true); }
      if (CH.tagged && E.tagNote) { E.tagNote(CH.tagged, null); CH.tagged = null; }       // [sabotage] CORRECTIF 1
      if (CH.iv) { clearInterval(CH.iv); CH.iv = 0; }       // [sabotage] CORRECTIF 2: the charge's things go with the match
      if (CH.icon) { CH.icon.mmIcon = null; CH.icon = null; } P.mmIcon = null;
      if (TH) { try { TH.dispose(); } catch { /* gone with the scene */ } TH = null; }
      if (M.unPrompt) { M.unPrompt(); M.unPrompt = null; }       // [bombe-eco]
      ui.unmount();
      if (impl.stop) impl.stop();
    },
  };
}
