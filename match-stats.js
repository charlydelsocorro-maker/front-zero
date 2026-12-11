// FRONT ZÉRO — anonymous match statistics, client (loaded by account-status.js; the admins read them in ADMIN › STATS, stats-server.js).
// Sent at the END of a match only, never during one: one small POST /api/stats/match with the mode, online or solo, the length, the payout
// (its total and its lines: participation, victory, performance, session streak, first win, new-recruit boost, solo rate), the streak index,
// the boost index, the player's level, won / lost, and whether the player left before the end. The engine's 'payout' event gives the payout
// (payout.js through game.js); nothing is sent for the map inspector or an admin watching a match.
// A purchase in the shop (credits or Éclats, done on this device) sends POST /api/stats/buy {kind, id, rarity, cur, price}: it is seen as the
// balance going down while an item arrives in the profile (an admin change or a merge from another device is not a purchase and is skipped).
// Who: the account session (Authorization header) or this device's random guest id (guest-link.js), which the server keeps only as a salted
// fingerprint. No address, no device detail. Old servers answer 404: nothing breaks, nothing is retried.
import { guestId } from './guest-link.js?v=rc10.22';
import { FINISHES } from './cosmetics.js?v=rc10.22';
import { OUTFITS } from './data.js?v=rc10.22';

const ACC_KEY = 'frontzero.account', PASS_KEY = 'frontzero.pass';
const PARTS = ['part', 'win', 'draw', 'perf', 'streak', 'first', 'boost', 'solo'];
const RAR = new Set(['common', 'uncommon', 'rare', 'epic', 'legendary', 'prestige', 'front']);
const tok = () => { try { const o = JSON.parse(localStorage.getItem(ACC_KEY) || 'null'); return o && typeof o.tok === 'string' && /^[A-Za-z0-9_-]{43}$/.test(o.tok) ? o.tok : null; } catch { return null; } };
const prem = () => { try { return !!(JSON.parse(localStorage.getItem(PASS_KEY) || 'null') || {}).prem; } catch { return false; } };
const rarityOf = id => {
  const f = FINISHES.find(x => x.id === id); if (f && RAR.has(f.rarity)) return f.rarity;
  const s = Array.isArray(globalThis.FZOutfitSets) ? globalThis.FZOutfitSets.find(x => x.id === id) : null; if (s && RAR.has(s.rarity)) return s.rarity;
  const o = OUTFITS.find(x => x.id === id); if (o && RAR.has(o.r)) return o.r;
  return null;
};

export function install({ profile, base, engine } = {}) {
  const E = () => engine || globalThis.FZGame || null;
  function send(p, body) {
    const b = typeof base === 'function' ? base() : base; if (!b) return;
    const t = tok();
    try { fetch(b + p, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(t ? { Authorization: 'Bearer ' + t } : null) }, body: JSON.stringify(t ? body : { ...body, gid: guestId() }), keepalive: true, credentials: 'omit', cache: 'no-store' }).catch(() => {}); } catch { /* offline */ }
  }

  /* ---------- end of match ---------- */
  let t0 = 0;
  function onPayout(ev) {
    if (!ev || typeof ev !== 'object') return;
    const g = E(); if (g && g.inspector && g.inspector.on) { t0 = 0; return; }       // the map inspector is not a match
    const parts = {};
    for (const l of Array.isArray(ev.parts) ? ev.parts : []) if (l && PARTS.includes(l.k) && Number.isFinite(l.v)) parts[l.k] = (parts[l.k] | 0) + Math.round(l.v);
    const left = ev.left === true, sum = Object.values(parts).reduce((s, v) => s + v, 0), total = left ? 0 : Math.max(0, Math.round(+ev.total || 0));
    if (!left && Math.max(0, sum) !== total) parts.part = (parts.part | 0) + total - Math.max(0, sum);       // the lines always add up to what was paid
    const mode = String(ev.mode || 'other').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 16) || 'other';
    const dur = t0 ? Math.max(0, Math.min(14400, Math.round((Date.now() - t0) / 1000))) : 0;
    t0 = 0;
    send('/api/stats/match', { mode, online: ev.online === true, dur, total, parts: left ? {} : parts, n: Math.max(0, Math.min(1000, ev.streak | 0)), boost: Math.max(0, Math.min(100, ev.boost | 0)),
      lvl: Math.max(1, Math.min(10000, (profile && profile.level) | 0 || 1)), won: ev.won === true ? true : ev.won === false ? false : null, left });
  }
  let offs = [];
  const hook = () => { const g = E(); if (!g || typeof g.on !== 'function') return false; offs = [g.on('matchStart', () => { t0 = Date.now(); }), g.on('payout', onPayout)]; return true; };
  if (!hook()) { let n = 0; const iv = setInterval(() => { if (hook() || ++n > 60) clearInterval(iv); }, 500); }

  /* ---------- shop purchases (local today: seen as the balance going down while an item arrives) ---------- */
  const LISTS = [['weapon', d => d.weapons], ['outfit', d => d.outfits], ['gear', d => d.gxOwned], ['att', d => d.attOwned], ['av', d => d.avOwned], ['finish', d => d.cos && d.cos.fin], ['special', d => d.cos && d.cos.out]];
  const snap = () => { const d = (profile && profile.data) || {}; return { cr: d.cr | 0, ec: d.ec | 0, prem: prem(), lists: LISTS.map(([k, f]) => [k, new Set(Array.isArray(f(d)) ? f(d) : [])]) }; };
  let prev = profile ? snap() : null, pending = null, quietUntil = 0;
  const quiet = () => { quietUntil = Date.now() + 1500; if (pending) { clearTimeout(pending.t); pending = null; } };       // an admin change or a sync merge: not a purchase
  for (const ev of ['fz:account-adjusted', 'fz:guest-adjusted']) { try { window.addEventListener(ev, quiet); } catch { /* no window */ } }
  if (profile && typeof profile.on === 'function') profile.on(() => {
    const cur = snap(), dcr = prev.cr - cur.cr, dec = prev.ec - cur.ec;
    if ((dcr > 0 || dec > 0) && Date.now() > quietUntil) {
      let kind = 'other', id = null;
      for (let i = 0; i < LISTS.length && !id; i++) { for (const x of cur.lists[i][1]) if (!prev.lists[i][1].has(x)) { kind = cur.lists[i][0]; id = x; break; } }
      if (!id && cur.prem && !prev.prem) kind = 'pass';
      const ev = { kind, id: typeof id === 'string' && /^[A-Za-z0-9][A-Za-z0-9_.-]{0,47}$/.test(id) ? id : null, rarity: id ? rarityOf(id) : null, cur: dcr > 0 ? 'cr' : 'ec', price: dcr > 0 ? dcr : dec };
      if (pending) clearTimeout(pending.t);
      pending = { ev, t: setTimeout(() => { const e = pending && pending.ev; pending = null; if (e && Date.now() > quietUntil) send('/api/stats/buy', e); }, 400) };       // an adjustment event right after cancels it
    }
    prev = cur;
  });
  return { onPayout, destroy() { for (const f of offs) { try { f(); } catch { /* gone */ } } } };
}
