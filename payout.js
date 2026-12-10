// [eco2] FRONT ZÉRO - the end-of-match payout. NO credit is earned during a match: the modes only count performance points (c.earned, in
// the old matchPay scale); this module turns them into credits ONCE, when the match ends, with an itemised breakdown for the results screen.
//
//   participation   PART      played to the end (a leaver never gets here: no endMatch, no pay)
//   victory         WIN       (draw: DRAW)
//   performance     perf x PERF_K, capped at PERF_CAP (kills, headshots, streaks, objectives, assists/score online, revives)
//   session streak  +10 % per match of the session, from match 2, up to +50 % (match 6), on the three lines above
//   first win       FIRST_WIN once per local day (economy.js), not multiplied by the streak
//   new recruit     the first BOOST_N (10) matches of a new profile pay x2 (profile.data.nb, synced with the account), applied before the solo rate
//   solo / bots     x SOLO_K on the whole payout when the match is offline (nobody farms the game alone)
//
// SESSION STREAK: profile.data.eco.sess = { n, t, live, cur, done }.  n = matches paid in a row, t = when the last one ended.
//   beginMatch  : a break longer than GAP_MS since t resets n; live=1 (a match is on); cur = this match's token
//   settleMatch : n+1, t=now, live=0, done=cur  (done === cur: this match was already paid, nothing more)
//   leaveMatch  : the player quit before the end: n=0 (the match paid 0 because endMatch never ran)
//   closing the tab / losing the connection mid-match leaves live=1: the next beginMatch sees it and resets the streak.
// No grace for a short disconnect: the netcode has no way back into a running match (no rejoin), so there is nothing to come back to.
// Pure logic, no DOM. Credits stay local (profile.js); this changes nothing in the account sync.
import { ECO, state, takeFirstWin } from './economy.js?v=rc10.17';

export const PAY = Object.freeze({
  PART: 40, WIN: 75, DRAW: 25,
  PERF_K: 0.45, PERF_CAP: 150,
  STREAK_STEP: 10, STREAK_MAX: 50, GAP_MS: 10 * 60 * 1000,
  SOLO_K: 0.5,
  BOOST_N: 10, BOOST_K: 2,       // new-recruit boost: the first 10 completed matches pay x2 (a solo boosted match therefore pays x1)
});

/** Streak bonus (percent) of the n-th match of a session: 1 -> 0, 2 -> 10 ... 6 and more -> 50. */
export const streakPct = n => Math.min(PAY.STREAK_MAX, Math.max(0, (Math.floor(+n) || 0) - 1) * PAY.STREAK_STEP);

/**
 * The payout of one match. Input { left, won (true | false | null), perf (points counted by the mode), online, firstWin (the daily bonus is available), n (match number in the session, 1 = none) }.
 * Output { total, lines: [{ k, v }] (their sum is total), n, pct, mult, ... }.  A leaver gets nothing.
 */
export function computePayout(i = {}) {
  const n = Math.max(1, Math.floor(+i.n) || 1), pct = streakPct(n), mult = i.online ? 1 : PAY.SOLO_K;
  const out = { left: !!i.left, won: i.won === true ? true : i.won === false ? false : null, online: !!i.online, n, pct: 0, mult, part: 0, win: 0, perf: 0, streak: 0, firstWin: 0, boost: 0, boostN: 0, solo: 0, total: 0, lines: [] };
  if (i.left) return out;
  out.part = PAY.PART;
  out.win = out.won === true ? PAY.WIN : out.won === null ? PAY.DRAW : 0;
  out.perf = Math.max(0, Math.min(PAY.PERF_CAP, Math.round((Math.max(0, +i.perf || 0)) * PAY.PERF_K)));
  const base = out.part + out.win + out.perf;
  out.pct = pct; out.streak = Math.round(base * pct / 100);
  out.firstWin = out.won === true && i.firstWin ? ECO.FIRST_WIN : 0;
  const sub = base + out.streak + out.firstWin;
  out.boostN = Math.max(0, Math.min(PAY.BOOST_N, Math.floor(+i.boost) || 0));
  out.boost = out.boostN > 0 ? sub * (PAY.BOOST_K - 1) : 0;
  const raw = sub + out.boost;
  out.solo = mult < 1 ? -Math.floor(raw * (1 - mult) + 1e-9) : 0;       // negative line: what the offline rate takes off
  out.total = Math.max(0, raw + out.solo);
  out.lines.push({ k: 'part', v: out.part });
  if (out.win > 0) out.lines.push({ k: out.won === true ? 'win' : 'draw', v: out.win });
  if (out.perf > 0) out.lines.push({ k: 'perf', v: out.perf });
  if (out.streak > 0) out.lines.push({ k: 'streak', v: out.streak, pct });
  if (out.firstWin > 0) out.lines.push({ k: 'first', v: out.firstWin });
  if (out.boost > 0) out.lines.push({ k: 'boost', v: out.boost, n: out.boostN, of: PAY.BOOST_N });
  if (out.solo < 0) out.lines.push({ k: 'solo', v: out.solo });
  return out;
}

/* ---------- session streak state ---------- */
const sess = profile => state(profile).sess;
/** A match starts: a break of more than 10 minutes (or a match that never ended) resets the streak. */
export function beginMatch(profile, now = Date.now(), token) {
  const s = sess(profile);
  if (s.live || (s.t && now - s.t > PAY.GAP_MS)) { s.n = 0; s.t = 0; }
  s.live = 1; s.cur = String(token || now).slice(0, 40);
  profile.save();
}
/** The player left before the end: no pay (endMatch never ran) and the streak is gone. */
export function leaveMatch(profile) {
  const s = sess(profile); if (!s.live && !s.n) return;
  s.n = 0; s.t = 0; s.live = 0; profile.save();
}
/** The match ended: returns its payout (computed once; a second call for the same match pays 0). The caller adds payout.total to the profile. */
export function settleMatch(profile, r, o = {}) {
  const now = o.now || Date.now(), online = !!o.online;
  if (!r || r.error || (sess(profile).cur && sess(profile).done === sess(profile).cur)) return { ...computePayout({ left: true, online }), dup: true };
  const fw = takeFirstWin(profile, r.won === true, now) > 0;       // (state() rebuilds profile.data.eco: take `s` after it)
  const s = sess(profile), n = s.live ? s.n + 1 : 1;
  const nb = Math.max(0, Math.floor(+profile.data.nb) || 0), boost = nb < PAY.BOOST_N ? nb + 1 : 0;
  const pay = computePayout({ won: r.won, perf: r.perf, online, firstWin: fw, n, boost });
  if (boost) profile.data.nb = boost;       // saved by the caller's profile.award; counted only here, so a leaver never uses one
  s.n = n; s.t = now; s.live = 0; s.done = s.cur;
  return pay;
}
/** What the next match would add: { n (matches done), nextPct, until (ms timestamp: the streak holds if the next match starts before), active }. */
/** Matches of the new-recruit boost left for this profile (0 when finished or a veteran). */
export const boostLeft = profile => Math.max(0, PAY.BOOST_N - (Math.floor(+profile.data.nb) || 0));
export function streakInfo(profile, now = Date.now()) {
  const s = sess(profile), alive = s.n > 0 && !s.live && s.t > 0 && now - s.t <= PAY.GAP_MS;
  const n = alive ? s.n : 0;
  return { n, nextPct: streakPct(n + 1), until: alive ? s.t + PAY.GAP_MS : 0, active: alive };
}
