// [eco2] SECOND ECONOMY PASS: NO credit is earned during a match. The modes only count performance points (matchPay scale, c.earned -> result.perf);
// payout.js turns them into credits ONCE at the end (participation, victory, performance, session streak, first win, new-recruit boost, solo x0.5).
// KILL_K / matchPay still scale those points; END_K / endPay are no longer used. Login streak and first win were cut by about 40 %.
// [eco] FRONT ZÉRO — economy: how many credits a match pays, and the daily reasons to come back (login streak, first win of the day,
// contracts that pay credits). Pure logic, no DOM. Shop prices live in cosmetics.js and are NOT touched here.
//
// WHERE THE MATCH PAY IS APPLIED (one place for every mode, offline and online, Zone and squads included):
//   modes.js  c.reward(n)  -> kills, streaks, objectives, online score gains: n × KILL_K
//   modes.js  c.finish()   -> the end bonus (win / draw / loss): bonus × END_K
//   game.js   endMatch()   -> the first win of the day (+FIRST_WIN), added to result.credits before profile.award
//   pass.js   settle()     -> credits of the contracts completed by the match (CONTRACT_CR in pass-season.js)
//   daily-ui.js            -> the 7-day login card on the home hub (claimLogin below)
//
// STATE: profile.data.eco = { last, day, fw, shown, paid[] }, saved in the 'frontzero' local save. It is NOT in account-sync's schema
// (pick()), so it stays on the device and the server is untouched. Consequence, accepted: signed in on two devices, each device can claim
// the daily login and the first win once a day (the credits themselves merge with the account as any other earning).
//   last  = day number (local calendar, same dayNumber() as pass-season.js) of the last login claim
//   day   = which box (1..7) that claim was
//   fw    = day number of the last first-win bonus
//   shown = day number the login card was last opened by itself (once a day)
//   paid  = keys of the contracts already paid in credits (a clock moved back never pays one twice)
// A clock moved BACK never grants twice: a claim needs today > last (and today > fw). The latest date ever recorded wins.
import { dayNumber } from './pass-season.js?v=rc10.14';

export const ECO = Object.freeze({
  KILL_K: 0.3,                      // was ×3 in modes.js (players asked for faster unlocks); now a third of the base amounts
  END_K: 1,                         // end bonuses (win / draw / loss) as written in each mode
  FIRST_WIN: 150,                   // [eco2] first won match of the local day (was 200); paid at the end of the match, see payout.js
  LOGIN: Object.freeze([60, 90, 120, 150, 180, 240, 480]),       // [eco2] day 1..7 (was 100..800, -40 %), then the cycle restarts
  LOGIN_EC: Object.freeze([0, 0, 0, 0, 0, 0, 50]),                 // [eclats] day 7 also gives a few Éclats (low amount, local balance, see eclats.js)
});
/** Credits of an in-match reward (kill, headshot, streak, objective, score gain). */
export const matchPay = n => Math.round((+n || 0) * ECO.KILL_K);
/** Credits of the end bonus of a mode. */
export const endPay = n => Math.round((+n || 0) * ECO.END_K);

const KEY = 'frontzero';
const int = v => (Number.isFinite(+v) ? Math.max(0, Math.floor(+v)) : 0);
const blank = () => ({ last: 0, day: 0, fw: 0, shown: 0, paid: [], sess: { n: 0, t: 0, live: 0, cur: '', done: '' } });       // [eco2] sess: the session streak (payout.js)
function clean(o) {
  const r = blank(); if (!o || typeof o !== 'object') return r;
  r.last = int(o.last); r.day = Math.min(7, int(o.day)); r.fw = int(o.fw); r.shown = int(o.shown);
  r.paid = Array.isArray(o.paid) ? o.paid.filter(k => typeof k === 'string' && k.length <= 40).slice(-60) : [];
  { const q = o.sess && typeof o.sess === 'object' ? o.sess : {}; r.sess = { n: Math.min(50, int(q.n)), t: int(q.t), live: q.live ? 1 : 0, cur: typeof q.cur === 'string' ? q.cur.slice(0, 40) : '', done: typeof q.done === 'string' ? q.done.slice(0, 40) : '' }; }       // [eco2]
  return r;
}
/** The state of this profile, brought up to date with what another tab may have saved meanwhile (the later date wins). */
export function state(profile) {
  const d = profile.data, mine = clean(d.eco);
  let other = null; try { const raw = JSON.parse(localStorage.getItem(KEY) || 'null'); if (raw && raw.eco) other = clean(raw.eco); } catch { /* no storage */ }
  if (other) {
    if (other.last > mine.last || (other.last === mine.last && other.day > mine.day)) { mine.last = other.last; mine.day = other.day; }
    mine.fw = Math.max(mine.fw, other.fw); mine.shown = Math.max(mine.shown, other.shown);
    for (const k of other.paid) if (!mine.paid.includes(k)) mine.paid.push(k);
    mine.paid = mine.paid.slice(-60);
    if (other.sess.t > mine.sess.t) mine.sess = other.sess;       // [eco2] the most recent match of either tab
  }
  d.eco = mine; return mine;
}

/* ---------- login streak ---------- */
/** What the card shows. today = local day number. */
export function loginStatus(profile, now = Date.now()) {
  const e = state(profile), today = dayNumber(now), claimed = today <= e.last;       // today <= last: claimed already, or the clock went back
  const next = e.last > 0 && today === e.last + 1 ? (e.day % 7) + 1 : 1;
  const done = claimed ? e.day : next - 1;       // boxes already collected (a missed day: none)
  const tomorrow = (e.day % 7) + 1;
  return { today, claimed, day: claimed ? e.day : next, done, reward: ECO.LOGIN[(claimed ? tomorrow : next) - 1], todayReward: ECO.LOGIN[(claimed ? e.day : next) - 1] || 0,
    tomorrow, tomorrowReward: ECO.LOGIN[tomorrow - 1], list: ECO.LOGIN, shownToday: e.shown >= today, streak: claimed ? e.day : done };
}
/** Takes today's login reward. Returns { ok, day, credits, eclats } or { ok: false }. */
export function claimLogin(profile, now = Date.now()) {
  const s = loginStatus(profile, now); if (s.claimed) return { ok: false, reason: 'claimed' };
  const e = state(profile); e.last = s.today; e.day = s.day; e.shown = Math.max(e.shown, s.today);
  // [paiement-reel] signed in: the day-7 Éclats go to the server wallet (eclats-wallet.js queue: sent now or at the next connection; the server pays
  // at most one per 7 days). A guest: the local balance, as before.
  const ec = ECO.LOGIN_EC[s.day - 1] | 0; let signed = false; try { const a = JSON.parse(localStorage.getItem('frontzero.account') || 'null'); signed = !!(a && a.tok); } catch { signed = false; }
  profile.award(ECO.LOGIN[s.day - 1], 0, signed ? 0 : ec);       // award() saves the profile, eco included; the claim is once a day (e.last), so the Éclats are too
  if (signed && ec > 0) { try { if (globalThis.FZWallet && globalThis.FZWallet.queue) globalThis.FZWallet.queue('streak', { day: s.today }); else { const q0 = JSON.parse(localStorage.getItem('frontzero.walletq') || '[]'), q = Array.isArray(q0) ? q0 : []; q.push({ src: 'streak', data: { day: s.today }, rq: 'w' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10), at: Date.now() }); localStorage.setItem('frontzero.walletq', JSON.stringify(q)); } } catch (e) { console.warn('[eco] streak Éclats', e); } }
  return { ok: true, day: s.day, credits: ECO.LOGIN[s.day - 1], eclats: ec };
}
/** The card opened by itself today: do not do it again. */
export function markShown(profile, now = Date.now()) { const e = state(profile), t = dayNumber(now); if (e.shown < t) { e.shown = t; profile.save(); } }

/* ---------- first win of the day ---------- */
/** Called when a match ends. Returns the bonus (0 if none) and records it; the caller adds it to the match credits, which profile.award saves. */
export function takeFirstWin(profile, won, now = Date.now()) {
  if (won !== true) return 0;
  const e = state(profile), today = dayNumber(now); if (today <= e.fw) return 0;
  e.fw = today; return ECO.FIRST_WIN;
}

/* ---------- contracts that pay credits ---------- */
/** Credits to pay for contracts just completed (each entry { key, cr }). Records the keys so none is paid twice, and returns the total. */
export function takeContractCredits(profile, done) {
  const e = state(profile); let total = 0;
  for (const c of done || []) {
    const cr = int(c && c.cr), key = c && c.key; if (!cr || typeof key !== 'string' || e.paid.includes(key)) continue;
    e.paid.push(key); total += cr;
  }
  e.paid = e.paid.slice(-60); return total;
}
