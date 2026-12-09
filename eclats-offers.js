// FRONT ZÉRO — offers of the « Obtenir des Éclats » screen: every number is COMPUTED here from the packs table, nothing is typed twice. Pure logic, no DOM, no payment.
// STEP 1: real payment is NOT connected. Nothing here charges anybody. The state (purchase history, FRONT+ subscription) is LOCAL, stored in profile.data.ecx next to the
// balance (profile.data.ec); like the balance it is NOT in the account sync and will move to the server with the real wallet. Fixed amounts, no random draw anywhere.
//
// RULES
//   base      = round(price in euros) × 100 É  (4,99 € -> 500, 9,99 € -> 1 000, 24,99 € -> 2 500, 49,99 € -> 5 000)
//   bonus     = pack.eclats - base  (offered É), bonus % = bonus / base. Standard total = pack.eclats.
//   weekend   = Friday 18:00 -> Sunday 23:59:59 local time: +15 points on every pack's bonus % (so +15 % of the base on top).
//   first     = FIRST pack purchase only (ecx.bought is empty): the whole offered part (standard bonus + weekend points) is doubled.
//   total     = base + offered, offered = round(base × (bonus % + weekend points) / 100) × (first ? 2 : 1).
//   best      = the pack with the highest standard É per euro (computed, never typed).
//   FRONT+    = 4,99 € per month: 400 É at activation, then 20 É to claim on each local calendar day, for 30 days (one claim per day, missed days are lost).
//               Owner decision 1/12/2026: up to 1 000 É a month (about 2× the 4,99 pack for a daily player); a player who stops at once gets 400, less than the pack.
import { PACKS } from './eclats.js?v=rc10.14';
import { dayNumber } from './pass-season.js?v=rc10.14';

export const OFFERS = Object.freeze({
  BASE_RATE: 100,                     // É per euro, before any bonus
  WEEKEND_POINTS: 15,                 // +15 points of bonus on every pack during the weekend window
  WEEKEND_START: Object.freeze({ day: 5, hour: 18 }),     // Friday 18:00 local
  PLUS: Object.freeze({ cents: 499, instant: 400, daily: 20, days: 30 }),
});
export const plusMax = () => OFFERS.PLUS.instant + OFFERS.PLUS.daily * OFFERS.PLUS.days;       // 1 000

const int = v => (Number.isFinite(+v) ? Math.max(0, Math.floor(+v)) : 0);
export const baseOf = p => Math.round(p.cents / 100) * OFFERS.BASE_RATE;
export const euros = p => p.cents / 100;

/* ---------- weekend window (local time) ---------- */
/** { on, ends, next }: on = inside the window now; ends = ms timestamp of its end (Monday 00:00 local) when on; next = ms timestamp of the next start (Friday 18:00 local) when off. */
export function weekend(now = Date.now()) {
  const d = new Date(now), dow = d.getDay(), y = d.getFullYear(), m = d.getMonth(), n = d.getDate();
  const on = (dow === OFFERS.WEEKEND_START.day && d.getHours() >= OFFERS.WEEKEND_START.hour) || dow === 6 || dow === 0;
  if (on) return { on: true, ends: new Date(y, m, n + (dow === 0 ? 1 : 8 - dow), 0, 0, 0, 0).getTime(), next: 0 };
  return { on: false, ends: 0, next: new Date(y, m, n + ((OFFERS.WEEKEND_START.day - dow + 7) % 7), OFFERS.WEEKEND_START.hour, 0, 0, 0).getTime() };
}
/** Milliseconds -> { d, h, m, s } (never negative). */
export function parts(ms) { const t = Math.max(0, Math.floor(ms / 1000)); return { d: Math.floor(t / 86400), h: Math.floor(t % 86400 / 3600), m: Math.floor(t % 3600 / 60), s: t % 60 }; }

/* ---------- local state: profile.data.ecx = { bought: [{ id, t, total }], plus: { start, last, claims, got } | null } ---------- */
function clean(o) {
  const r = { bought: [], plus: null }; if (!o || typeof o !== 'object') return r;
  if (Array.isArray(o.bought)) r.bought = o.bought.filter(b => b && typeof b.id === 'string').slice(-40).map(b => ({ id: b.id.slice(0, 12), t: int(b.t), total: int(b.total) }));
  const p = o.plus; if (p && typeof p === 'object' && int(p.start) > 0) r.plus = { start: int(p.start), last: int(p.last), claims: Math.min(OFFERS.PLUS.days, int(p.claims)), got: int(p.got) };
  return r;
}
export function state(profile) { const d = profile.data; d.ecx = clean(d.ecx); return d.ecx; }
export const isFirst = profile => state(profile).bought.length === 0;

/* ---------- the quote of one pack ---------- */
/** What a pack gives RIGHT NOW. ctx: { first, weekend } booleans. Returns { base, std, bonusPts, weekendPts, offered, total, pct, doubled, perEuro, stdPerEuro }. */
export function quote(p, ctx = {}) {
  const base = baseOf(p), std = p.eclats, stdBonus = Math.max(0, std - base), stdPct = base ? stdBonus / base * 100 : 0;
  const weekendPts = ctx.weekend ? OFFERS.WEEKEND_POINTS : 0, pts = stdPct + weekendPts;
  let offered = Math.round(base * pts / 100); const single = offered;
  const doubled = !!ctx.first && single > 0; if (doubled) offered *= 2;
  const total = base + offered;
  return { base, std, stdBonus, stdPct: Math.round(stdPct), weekendPts, offered, single, total, doubled, pct: base ? Math.round(offered / base * 100) : 0,
    perEuro: Math.round(total / euros(p)), stdPerEuro: std / euros(p), extra: total - std };
}
/** Id of the pack with the best standard value per euro (ties: the bigger pack). Computed from the table. */
export const bestId = (packs = PACKS) => packs.reduce((b, p) => (!b || p.eclats / euros(p) >= b.eclats / euros(b) ? p : b), null).id;
/** The pack sold at the subscription's price, for the comparison (null if none). */
export const samePricePack = (packs = PACKS) => packs.find(p => p.cents === OFFERS.PLUS.cents) || null;
/** « 3× »: how many times the subscription's best month beats the pack at the same price (rounded down, never flattering). */
export function plusRatio(packs = PACKS) { const p = samePricePack(packs); return p ? Math.max(1, Math.floor(plusMax() / p.eclats)) : 0; }

/* ---------- purchase history (LOCAL) ---------- */
/** Records a pack purchase and credits what the quote said. Reached ONLY from the dev hook (__fz.devBuyPack) until real payment exists: the buy buttons are disabled. */
export function applyPurchase(profile, packId, now = Date.now()) {
  const p = PACKS.find(x => x.id === packId); if (!p) return { ok: false, reason: 'unknown' };
  const s = state(profile), q = quote(p, { first: s.bought.length === 0, weekend: weekend(now).on });
  s.bought.push({ id: p.id, t: now, total: q.total }); s.bought = s.bought.slice(-40);
  profile.award(0, 0, q.total);       // saves the profile, ecx included
  return { ok: true, total: q.total, offered: q.offered, first: q.doubled };
}

/* ---------- FRONT+ ---------- */
/** { active, today, start, day (1..30 of the period), left, claims, canClaim, claimedToday, ended, got, max }. */
export function plusStatus(profile, now = Date.now()) {
  const pl = state(profile).plus, today = dayNumber(now), P = OFFERS.PLUS;
  if (!pl) return { active: false, ended: false, canClaim: false, claimedToday: false, claims: 0, got: 0, day: 0, left: 0, max: plusMax() };
  const day = today - pl.start + 1, within = day >= 1 && day <= P.days, claimedToday = today <= pl.last;       // a clock moved back never pays twice
  return { active: within, ended: day > P.days, day: Math.min(P.days, Math.max(1, day)), left: Math.max(0, P.days - Math.max(0, day)), claims: pl.claims, got: pl.got, today,
    claimedToday, canClaim: within && !claimedToday && pl.claims < P.days, max: plusMax() };
}
/** Starts a FRONT+ month: 500 É at once. Refused while a month is running. Real subscription: server side later; today only __fz.devFrontPlus() reaches it. */
export function activatePlus(profile, now = Date.now()) {
  const st = plusStatus(profile, now); if (st.active) return { ok: false, reason: 'active' };
  const s = state(profile); s.plus = { start: dayNumber(now), last: 0, claims: 0, got: OFFERS.PLUS.instant };
  profile.award(0, 0, OFFERS.PLUS.instant);
  return { ok: true, eclats: OFFERS.PLUS.instant };
}
/** The daily 40 É: once per local calendar day, for 30 days from the start. */
export function claimPlus(profile, now = Date.now()) {
  const st = plusStatus(profile, now); if (!st.canClaim) return { ok: false, reason: st.active ? 'claimed' : 'inactive' };
  const s = state(profile); s.plus.last = st.today; s.plus.claims += 1; s.plus.got += OFFERS.PLUS.daily;
  profile.award(0, 0, OFFERS.PLUS.daily);
  return { ok: true, eclats: OFFERS.PLUS.daily, claims: s.plus.claims };
}
