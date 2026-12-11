// FRONT ZÉRO — server adjustments on this device (used by account-sync.js; no DOM, no network).
// The profile is written by the player's devices and merged by revision (account-sync.js merge3: counters = server + what this device earned since
// its base, owned items = union). A change decided on the server (admin edit; next: season rewards, Éclats bought on another device) would lose
// against that merge: a device offline with MORE credits would add its old surplus back, a removed item would come back through the union.
// So the server also sends the change as an adjustment { id, kind: 'set' | 'add' | 'del', field, value, rev, at } (GET /api/me, 409 of PUT /api/me),
// and each device applies every adjustment it has not seen, exactly once:
//   synced fields (cr, xp, owned lists, av, wstats.<weapon>): to this device's save AND to the base it merges from. The merge then keeps the server's
//     value for that field (this device's change since its base is zero), lower values and removals included, and keeps everything else as before.
//   device-only fields: ec (the Éclats balance of this device), pass.tier / pass.prem (season pass save 'frontzero.pass'), streak (login streak).
// Seen ids: localStorage 'frontzero.adj' (random ids, unique across accounts; kept when signing out). A device signing in to an account for the
// first time only marks the adjustments as seen: the server profile it merges already holds their synced part, and device-only grants (Éclats...)
// are not handed out again to every new device (they reached the devices that were signed in when they were made).
// report(raw): what this device knows of its local-only progress, sent in the profile as `rep` so admins can see it (never trusted by the server).
import * as PS from './pass-season.js?v=rc10.23';
import { attPrice } from './attachments.js?v=rc10.23';
import './avatar-data.js?v=rc10.23';
import './gear-data.js?v=rc10.23';

const SEEN_KEY = 'frontzero.adj', PASS_KEY = 'frontzero.pass', PAY_KEY = 'frontzero.pay', SEEN_MAX = 300;
const SLOT_DEF = { primary: 'ar', secondary: 'p9', gear: 'frag' };       // profile.js SLOT_DEF
const LIST_KIND = { weapons: 'weapon', outfits: 'outfit', 'cos.fin': 'finish', 'cos.out': 'outfit', gxOwned: 'gear' };
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, Math.floor(Number(v) || 0)));
const lockOf = name => fn => (typeof navigator !== 'undefined' && navigator.locks && navigator.locks.request ? navigator.locks.request(name, fn) : Promise.resolve().then(fn));
const inShop = lockOf('frontzero-shop'), inPass = lockOf('frontzero-pass');       // never nested: one, then the other
const AVD = () => globalThis.FZAvatarData || null, GX = () => globalThis.FZGearData || null;
const store = () => (typeof localStorage !== 'undefined' ? localStorage : null);

/* ---------- seen ids ---------- */
export function readSeen() { try { const a = JSON.parse(store().getItem(SEEN_KEY) || '[]'); return new Set(Array.isArray(a) ? a.filter(x => typeof x === 'string') : []); } catch { return new Set(); } }
function markSeen(ids) {
  if (!ids.length) return;
  const all = [...readSeen(), ...ids.filter(x => typeof x === 'string')];
  try { store().setItem(SEEN_KEY, JSON.stringify([...new Set(all)].slice(-SEEN_MAX))); } catch { /* private mode: this page only */ }
}

/* ---------- the device report (rep) ---------- */
/** { ec, pt, pp, sd } from this device's save (raw 'frontzero' object) and pass save. */
export function report(raw, now = Date.now()) {
  const o = isObj(raw) ? raw : {};
  let pt = 0, pp = 0;
  try { const s = PS.seasonAt(now), st = PS.cleanState(store() && store().getItem(PASS_KEY), s, now); pt = PS.tierOf(st.xp | 0, s); pp = st.prem ? 1 : 0; } catch { /* no pass save */ }
  const e = isObj(o.eco) ? o.eco : {}, today = PS.dayNumber(now), last = clamp(e.last, 0, 1e7), day = clamp(e.day, 0, 7);
  const sd = last >= today - 1 && last > 0 ? day : 0;       // boxes collected in the running streak (claimed today or yesterday), else broken
  return { ec: clamp(o.ec, 0, 1e9), pt: clamp(pt, 0, 999), pp, sd };
}
/** The save with its report, for account-sync.js pick(). */
export const withReport = (raw, now) => ({ ...(isObj(raw) ? raw : {}), rep: report(raw, now) });

/* ---------- one adjustment on the pick-shaped base ---------- */
const listAt = (o, field) => (field === 'cos.fin' || field === 'cos.out' ? (isObj(o.cos) ? o.cos[field.slice(4)] : undefined) : o[field]);
function setListAt(o, field, v) { if (field === 'cos.fin' || field === 'cos.out') { if (!isObj(o.cos)) o.cos = { fin: [], out: [], w: {}, outfit: null, tx: [] }; o.cos[field.slice(4)] = v; } else o[field] = v; }
function onBase(b, a) {
  const { kind, field, value } = a;
  if (field === 'cr' || field === 'xp') {
    const hi = field === 'cr' ? 1e9 : 1e10;
    if (kind === 'set') b[field] = clamp(value, 0, hi); else if (Number.isFinite(b[field])) b[field] = clamp(b[field] + value, 0, hi);       // add on a missing base: its delta is zero anyway
    return;
  }
  if (Array.isArray(value) && (LIST_KIND[field] || field === 'attOwned' || field === 'avOwned')) {
    const cur = Array.isArray(listAt(b, field)) ? listAt(b, field) : [];
    setListAt(b, field, kind === 'add' ? [...new Set([...cur, ...value])] : cur.filter(x => !value.includes(x)));
    if (kind === 'del' && field === 'cos.fin' && isObj(b.cos) && isObj(b.cos.w)) for (const k of Object.keys(b.cos.w)) if (value.includes(b.cos.w[k])) delete b.cos.w[k];
    return;
  }
  if (field === 'av') { if (value === null) delete b.av; else b.av = value; return; }
  if (field.startsWith('wstats.')) { b.wstats = { ...(isObj(b.wstats) ? b.wstats : {}), [field.slice(7)]: { ...value } }; }
}

/* ---------- one adjustment on this device ---------- */
/** Inside the shop lock: the profile in memory (then saved once by the caller). */
function onProfile(profile, a, done) {
  const d = profile.data, { kind, field, value } = a;
  if (field === 'cr' || field === 'xp') {
    const hi = field === 'cr' ? 1e9 : 1e10;
    d[field] = clamp(kind === 'set' ? value : d[field] + value, 0, hi);
    if (field === 'xp' && Number.isInteger(d.seenLevel) && d.seenLevel > profile.level) d.seenLevel = profile.level;       // level lowered: its rewards show again when earned again
    return true;
  }
  if (field === 'ec') {
    if (globalThis.FZWallet && globalThis.FZWallet.mode === 'server') { try { globalThis.FZWallet.refresh(); } catch { /* next refresh */ } return true; }       // [paiement-reel] the server wallet holds the balance: the page pulls it (eclats-wallet.js), never adds
    if (typeof a.ref === 'string' && done.has(a.ref)) return false;       // Éclats of a payment this device already credited (eclats-pay.js 'frontzero.pay')
    d.ec = clamp(kind === 'set' ? value : (d.ec | 0) + value, 0, 1e9);
    if (typeof a.ref === 'string') done.add(a.ref);
    return true;
  }
  if (!Array.isArray(value) && (LIST_KIND[field] || field === 'attOwned' || field === 'avOwned')) return false;
  if (LIST_KIND[field]) {
    const on = kind === 'add';
    for (const id of value) {
      if (typeof profile.setOwned === 'function') profile.setOwned(LIST_KIND[field], id, on);
      else { const l = listAt(d, field); if (Array.isArray(l)) { const i = l.indexOf(id); if (on && i < 0) l.push(id); else if (!on && i >= 0) l.splice(i, 1); } }
    }
    if (!on) {       // a removed item leaves its slot
      if (field === 'weapons') for (const k of Object.keys(SLOT_DEF)) { if (!profile.owns('weapon', d[k])) d[k] = SLOT_DEF[k]; }
      if (field === 'outfits' && !profile.owns('outfit', d.outfit)) d.outfit = 'desert';
      if (field === 'cos.fin' && isObj(d.cos) && isObj(d.cos.w)) for (const k of Object.keys(d.cos.w)) { const f = d.cos.w[k]; if (value.includes(f) && !(profile.ownsFin && profile.ownsFin(f))) delete d.cos.w[k]; }
      if (field === 'cos.out' && isObj(d.cos) && value.includes(d.cos.outfit) && !(profile.ownsOutfit && profile.ownsOutfit(d.cos.outfit))) d.cos.outfit = null;
      if (field === 'gxOwned' && isObj(d.gx) && GX()) { const g = { ...d.gx }; let ch = false; for (const s of ['L', 'T', 'M']) if (value.includes(g[s]) && !(profile.gxOwns && profile.gxOwns(g[s]))) { g[s] = null; ch = true; } if (ch) d.gx = GX().cleanLoadout(g); }
    }
    return true;
  }
  if (field === 'attOwned') {
    const cur = Array.isArray(d.attOwned) ? d.attOwned : [];
    d.attOwned = kind === 'add' ? [...new Set([...cur, ...value.filter(i => attPrice(i) > 0)])] : cur.filter(i => !value.includes(i));
    return true;
  }
  if (field === 'avOwned') {
    const cur = Array.isArray(d.avOwned) ? d.avOwned : [], A = AVD();
    d.avOwned = kind === 'add' ? [...new Set([...cur, ...value.filter(i => !A || A.isAvatar(i))])] : cur.filter(i => !value.includes(i));
    if (kind === 'del' && typeof d.av === 'string' && value.includes(d.av) && A && !A.usable(d.av, profile.level, d.avOwned)) delete d.av;
    return true;
  }
  if (field === 'av') { if (value === null) delete d.av; else if (typeof value === 'string') d.av = value; return true; }
  if (field.startsWith('wstats.') && isObj(value)) { if (!isObj(d.wstats)) d.wstats = {}; d.wstats[field.slice(7)] = { xp: value.xp | 0, kills: value.kills | 0, heads: value.heads | 0, wins: value.wins | 0 }; return true; }
  if (field === 'streak') {
    const today = PS.dayNumber(Date.now()), e = isObj(d.eco) ? { ...d.eco } : { last: 0, day: 0, fw: 0, shown: 0, paid: [] }, n = clamp(value, 0, 7);
    if (n === 0) { e.last = 0; e.day = 0; }       // the next claim is box 1
    else if ((e.last | 0) >= today) { e.last = today; e.day = n; }       // claimed today already: today was box n
    else { e.last = today - 1; e.day = n; }       // box n yesterday: the next claim (today) is box n + 1
    d.eco = e;
    return true;
  }
  return false;
}
/** The season pass save (its own lock, like pass.js). */
async function onPass(list, now) {
  if (!list.length) return 0;
  return inPass(() => {
    const s = PS.seasonAt(now), st = PS.cleanState(store() && store().getItem(PASS_KEY), s, now);
    for (const a of list) {
      if (a.field === 'pass.tier') st.xp = PS.xpForTier(clamp(a.value, 1, s.tiers));
      if (a.field === 'pass.prem') { st.prem = a.value === true; if (st.prem && !st.premAt) st.premAt = now; }
    }
    const text = JSON.stringify(st);
    try { store().setItem(PASS_KEY, text); } catch { return 0; }
    try { if (typeof window !== 'undefined' && window.dispatchEvent && typeof StorageEvent === 'function') window.dispatchEvent(new StorageEvent('storage', { key: PASS_KEY, newValue: text })); } catch { /* pass.js re-reads at its next action */ }       // pass.js reloads its state from a storage event
    return list.length;
  });
}

/**
 * Applies the adjustments this device has not seen yet, each exactly once.
 * opts: { list (server adjustments), base (pick-shaped base this device merges from, or null), profile, fresh (first sign-in of this account here: mark only), now }
 * -> { base (a new object with the synced changes, or the same one), applied: [ids], fields: [names] }
 */
export async function settle(opts) {
  const { list, profile } = opts, now = opts.now || Date.now();
  const seen = readSeen(), todo = (Array.isArray(list) ? list : []).filter(a => isObj(a) && typeof a.id === 'string' && !seen.has(a.id) && typeof a.field === 'string' && (a.kind === 'set' || a.kind === 'add' || a.kind === 'del'));
  if (!todo.length) return { base: opts.base, applied: [], fields: [] };
  todo.sort((x, y) => (x.rev | 0) - (y.rev | 0) || (x.at || 0) - (y.at || 0));
  if (opts.fresh || !profile || !profile.data) { markSeen(todo.map(a => a.id)); return { base: opts.base, applied: [], fields: [] }; }
  const base = isObj(opts.base) ? JSON.parse(JSON.stringify(opts.base)) : null, fields = [];
  for (const a of todo) if (base && a.field !== 'ec' && !a.field.startsWith('pass.') && a.field !== 'streak') onBase(base, a);
  // the profile (shop lock: never in the middle of a purchase)
  const prof = todo.filter(a => !a.field.startsWith('pass.'));
  if (prof.length) {
    await inShop(() => {
      try { if (typeof profile.sync === 'function') profile.sync(); } catch { /* re-read is a nicety */ }
      let done = null; try { done = new Set(JSON.parse(store().getItem(PAY_KEY) || '[]')); } catch { done = new Set(); }
      const before = done.size;
      for (const a of prof) { try { if (onProfile(profile, a, done)) fields.push(a.field); } catch (e) { console.warn('[account] adjustment', a.field, e); } }
      if (done.size !== before) { try { store().setItem(PAY_KEY, JSON.stringify([...done].slice(-200))); } catch { /* private mode */ } }
      try { profile.save(); } catch (e) { console.warn('[account] save', e); }
    });
  }
  const pass = todo.filter(a => a.field.startsWith('pass.'));
  if (pass.length) { try { await onPass(pass, now); fields.push(...pass.map(a => a.field)); } catch (e) { console.warn('[account] pass adjustment', e); } }
  markSeen(todo.map(a => a.id));
  return { base: base || opts.base, applied: todo.map(a => a.id), fields };
}
