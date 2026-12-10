// FRONT ZÉRO — the Éclats wallet on this device, for a signed-in account [paiement-reel]. A MIRROR of the server's wallet (wallet-server.js):
// the balance, the premium items owned and the officer's commission come from GET /api/pay/wallet; this module never decides any of them.
// installed by eclats-pay.js (itself loaded by account-status.js for a signed-in player); globalThis.FZWallet is what the rest of the page uses:
//   mode       'server' (the server wallet answers: it is the only authority), 'legacy' (an older server: the local balance as before), 'unknown'
//   buy(o)     an Éclats purchase (shop-ledger.js, pass.js): POST /api/pay/buy, then the items and the new balance land in the save
//   earn(src, data)   pass and FRONT+ Éclats (pass.js, eclats-ui.js): POST /api/pay/earn
//   queue(src, data)  the login streak's day-7 gift (economy.js claims synchronously): kept in localStorage 'frontzero.walletq' and sent when possible
//   refresh()  pulls the wallet again (after a Stripe return, an admin change, a page shown again)
// Applying: inside the shop lock, profile.data.ec = the server's balance; every item the wallet owns is owned here; a premium item (sold for Éclats,
// or an officer-track item without the commission) that the wallet does not own leaves the save, and leaves the slot it was worn in.
// Migration: the first time this device meets the server wallet of an account, it notes its own local balance and premium items (before anything is
// overwritten) and sends them once (POST /api/pay/import): the server takes them within the account's cap, for 30 days after its migration.
// Guests: nothing here runs (no account: the local balance as before).
const ACC_KEY = 'frontzero.account', SAVE_KEY = 'frontzero', PASS_KEY = 'frontzero.pass', SNAP_KEY = 'frontzero.walletimp', Q_KEY = 'frontzero.walletq';
const SHOP_LOCK = 'frontzero-shop', PASS_LOCK = 'frontzero-pass';
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const lockOf = name => fn => (typeof navigator !== 'undefined' && navigator.locks && navigator.locks.request ? navigator.locks.request(name, fn) : Promise.resolve().then(fn));
const inShop = lockOf(SHOP_LOCK), inPass = lockOf(PASS_LOCK);       // never nested: one, then the other
const readJ = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v === null ? d : v; } catch { return d; } };
const writeJ = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode: this page only */ } };
const account = () => { const o = readJ(ACC_KEY, null); return isObj(o) ? o : {}; };
const signedIn = () => !!account().tok;
const rqOf = () => `w${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

let acc = null, profile = null, refreshing = null, PS = null;
const st = { mode: 'unknown', ec: 0, debt: 0, own: new Map(), prem: null, mig: null, plus: null, at: 0, TEST: 0 };
let readyRes = null; const ready = new Promise(r => { readyRes = r; });
const subs = new Set(), emit = () => subs.forEach(f => { try { f(st); } catch (e) { console.warn('[wallet] listener', e); } });

async function syncReady(ms) { const t0 = Date.now(); while (Date.now() - t0 < ms) { const s = acc && acc.sync; if (s && typeof s.call === 'function') return s; await sleep(150); } return null; }
async function pass() { if (!PS) PS = await import('./pass-season.js?v=rc10.19'); return PS; }

function take(j) {
  st.ec = Math.max(0, j.ec | 0); st.debt = Math.max(0, j.debt | 0); st.own = new Map((Array.isArray(j.own) ? j.own : []).filter(o => isObj(o) && typeof o.id === 'string').map(o => [o.id, o.k]));
  if (Array.isArray(j.prem)) st.prem = j.prem; if ('mig' in j) st.mig = j.mig; if ('plus' in j) st.plus = j.plus; if ('TEST' in j) st.TEST = j.TEST;
  st.at = Date.now();
}
/** The premium ids this device holds (its save), from the server's catalogue. */
function localPremium() {
  const raw = readJ(SAVE_KEY, {}), out = [];
  if (!Array.isArray(st.prem)) return out;
  const has = new Set([...(Array.isArray(raw.outfits) ? raw.outfits : []), ...(isObj(raw.cos) && Array.isArray(raw.cos.fin) ? raw.cos.fin : []), ...(isObj(raw.cos) && Array.isArray(raw.cos.out) ? raw.cos.out : [])]);
  for (const [id, k] of st.prem) if (k !== 'set' && k !== 'pass' && has.has(id)) out.push(id);
  return out;
}
/** Once per account on this device: what it held before the server wallet, noted BEFORE anything is overwritten. */
function snapshot(owner) {
  const all = readJ(SNAP_KEY, {}), snaps = isObj(all) ? all : {};
  if (snaps[owner]) return snaps[owner];
  const d = profile && profile.data, raw = readJ(SAVE_KEY, {}), items = localPremium();
  let prem = false; try { const p = readJ(PASS_KEY, {}); prem = !!(p && p.prem === true); } catch { prem = false; }
  const s = { ec: Math.max(0, Math.floor(+(d ? d.ec : raw.ec) || 0)), items, prem, at: Date.now(), done: 0 };
  snaps[owner] = s; writeJ(SNAP_KEY, snaps); return s;
}
async function importOnce(s, owner) {
  const all = readJ(SNAP_KEY, {}), snap = all && all[owner];
  if (!snap || snap.done) return;
  let items = Array.isArray(snap.items) ? snap.items.slice(0, 300) : [];
  if (snap.prem) { try { const P = await pass(); items = ['pass:' + P.seasonAt(Date.now()).id, ...items]; } catch { /* no pass module */ } }
  const r = await s.call('POST', '/api/pay/import', { ec: Math.min(1e9, snap.ec | 0), items, rq: rqOf() });
  if (r.status === 200 && r.j && r.j.ok) { take(r.j); snap.done = Date.now(); snap.got = { ec: r.j.ec_add | 0, items: (r.j.got || []).length, capped: !!r.j.capped }; }
  else if (r.status === 409 || r.status === 400) snap.done = Date.now();       // the window is closed (or nothing to bring): done, never asked again
  else return;       // offline: next time
  all[owner] = snap; writeJ(SNAP_KEY, all);
}

/** The server's wallet into the save (shop lock), then the officer's commission into the pass save (pass lock). */
async function apply() {
  if (!profile || !profile.data || st.mode !== 'server') return;
  let changed = false;
  await inShop(() => {
    try { if (typeof profile.sync === 'function') profile.sync(); } catch { /* a re-read is a nicety */ }
    const d = profile.data, cos = d.cos;
    if (d.ec !== st.ec) { d.ec = st.ec; changed = true; }
    for (const [id, k] of st.own) {
      if (k === 'pass') continue;
      if (k === 'finish' || k === 'melee') { if (!cos.fin.includes(id)) { profile.setOwned(k, id, true); changed = true; } }
      else if (k === 'outfit') { const before = JSON.stringify([d.outfits, cos.out]); profile.setOwned('outfit', id, true); if (JSON.stringify([d.outfits, cos.out]) !== before) changed = true; }
    }
    if (Array.isArray(st.prem)) {
      const raw = readJ(SAVE_KEY, {}), realOut = new Set(Array.isArray(raw.outfits) ? raw.outfits : []);
      for (const [id, k, , req] of st.prem) {
        if (k === 'set' || k === 'pass' || st.own.has(id) || (req && st.own.has(req))) continue;
        const here = k === 'finish' || k === 'melee' ? cos.fin.includes(id) : cos.out.includes(id) || realOut.has(id);
        if (!here) continue;
        profile.setOwned(k, id, false); changed = true;
        for (const w of Object.keys(cos.w)) if (cos.w[w] === id && !(w === 'mel' ? profile.ownsMelee && profile.ownsMelee(id) : profile.ownsFin && profile.ownsFin(id))) delete cos.w[w];
        if (cos.outfit === id && !(profile.ownsOutfit && profile.ownsOutfit(id))) cos.outfit = null;
        if (d.outfit === id && !profile.owns('outfit', id)) d.outfit = 'desert';
      }
    }
    if (changed) { try { profile.save(); } catch (e) { console.warn('[wallet] save', e); } }
  });
  await mirrorPass();
  emit();
}
/** The commission of the running season: owned here exactly when the server wallet owns it. */
async function mirrorPass() {
  let P; try { P = await pass(); } catch { return; }
  await inPass(() => {
    const t = Date.now(), s = P.seasonAt(t), want = st.own.has('pass:' + s.id);
    const text = localStorage.getItem(PASS_KEY), cur = P.cleanState(text, s, t);
    if (cur.prem === want) return;
    cur.prem = want; if (want && !cur.premAt) cur.premAt = t;
    const out = JSON.stringify(cur); writeJ(PASS_KEY, cur);
    try { window.dispatchEvent(new StorageEvent('storage', { key: PASS_KEY, newValue: out })); } catch { /* pass.js re-reads at its next action */ }       // pass.js reloads its state on a storage event
  });
}

/** Pulls the server's wallet. Leaves the state as it was when the server cannot be reached. */
export function refresh() {
  if (!signedIn()) { st.mode = 'unknown'; return Promise.resolve(st); }
  if (refreshing) return refreshing;
  refreshing = (async () => {
    try {
      const s = await syncReady(8000); if (!s) return st;
      const r = await s.call('GET', '/api/pay/wallet' + (st.prem ? '' : '?cat=1'));
      if (r.status === 200 && isObj(r.j) && r.j.srv === 1) {
        const owner = account().owner || '?', first = st.mode !== 'server';
        take(r.j); st.mode = 'server';
        if (first) snapshot(owner);       // before the first apply on this device: what it held locally (the catalogue is known now)
        if (r.j.mig && r.j.mig.imp) await importOnce(s, owner);
        await apply();
        await flush(s);
      } else if (r.status === 200 && isObj(r.j)) { st.mode = 'legacy'; await flush(s); }
      return st;
    } catch (e) { console.warn('[wallet] refresh', e); return st; }
    finally { if (readyRes) { readyRes(); readyRes = null; } }
  })().finally(() => { refreshing = null; });
  return refreshing;
}
/** Waits (at most ms) for the first answer of the server. -> the mode */
export async function whenKnown(ms = 6000) {
  if (st.mode !== 'unknown') return st.mode;
  refresh(); await Promise.race([ready, sleep(ms)]);
  return st.mode;
}

const reasonOf = r => {
  if (!r || r.status === 0) return 'offline';
  if (r.status === 401) return 'auth';
  if (r.status === 429 || r.status === 503) return 'busy_server';
  return (r.j && r.j.err) || 'server';
};
/** An Éclats purchase. o: { kind: 'finish'|'outfit'|'melee'|'set'|'pass', id, cost (the price shown), rq }. -> { ok, ec, got } | { ok: false, reason, missing?, price? } */
export async function buy(o) {
  const s = await syncReady(5000); if (!s) return { ok: false, reason: 'offline' };
  const r = await s.call('POST', '/api/pay/buy', { kind: o.kind, id: o.id, cost: o.cost, rq: o.rq || rqOf() });
  if (r.status === 200 && r.j && r.j.ok) { take(r.j); await apply(); return { ok: true, cost: r.j.cost, cur: 'eclats', ec: st.ec, got: r.j.got || [], repeated: !!r.j.dup }; }
  const reason = reasonOf(r);
  if (r.j && Number.isFinite(r.j.ec) && r.j.ec !== st.ec && st.mode === 'server') { st.ec = r.j.ec; await apply(); }       // the server's balance, whatever the device thought
  if (reason === 'owned') refresh();
  return { ok: false, reason: reason === 'eclats' ? 'eclats' : reason, missing: r.j && r.j.missing, price: r.j && r.j.price, cur: 'eclats' };
}
/** Éclats earned: src 'pass' { season, tier, track } | 'plus' | 'streak' { day }. -> { ok, add, already? } | { ok: false, reason } */
export async function earn(src, data = {}) {
  const s = await syncReady(5000); if (!s) return { ok: false, reason: 'offline' };
  const r = await s.call('POST', '/api/pay/earn', { src, ...data, rq: data.rq || rqOf() });
  if (r.status === 200 && r.j && r.j.ok) { take(r.j); await apply(); return { ok: true, add: r.j.ec_add | 0, already: !!r.j.already, ec: st.ec }; }
  return { ok: false, reason: reasonOf(r) };
}
/** A reward claimed synchronously elsewhere (economy.js login streak): sent now or at the next refresh. A legacy server: credited locally. */
export function queue(src, data = {}) {
  const q = readJ(Q_KEY, []), list = Array.isArray(q) ? q : [];
  list.push({ src, data, rq: rqOf(), at: Date.now() }); writeJ(Q_KEY, list.slice(-20));
  refresh();
}
async function flush(s) {
  const q = readJ(Q_KEY, []); if (!Array.isArray(q) || !q.length) return;
  const left = [];
  for (const it of q) {
    if (!isObj(it) || typeof it.src !== 'string') continue;
    if (Date.now() - (it.at || 0) > 7 * 864e5) continue;       // a week old: dropped
    if (st.mode === 'legacy') { const n = it.src === 'streak' ? 50 : 0; if (n && profile && profile.award) profile.award(0, 0, n); continue; }       // an older server: the local balance, as before
    const r = await s.call('POST', '/api/pay/earn', { src: it.src, ...(isObj(it.data) ? it.data : {}), rq: it.rq });
    if (r.status === 200 && r.j && r.j.ok) { take(r.j); continue; }
    if (r.status === 0 || r.status >= 500 || r.status === 429 || r.status === 401) left.push(it);       // later
  }
  writeJ(Q_KEY, left);
  await apply();
}

export const api = {
  get mode() { return st.mode; }, get on() { return st.mode === 'server' && signedIn(); }, get ec() { return st.ec; }, get debt() { return st.debt; }, get plus() { return st.plus; },
  owns: id => st.own.has(id), ready, refresh, whenKnown, buy, earn, queue, on: fn => { subs.add(fn); return () => subs.delete(fn); },
};
/** deps: { acc, profile }. Called by eclats-pay.js install (a signed-in player). */
export function install(deps = {}) {
  acc = deps.acc || acc; profile = deps.profile || profile;
  globalThis.FZWallet = api;
  if (!install.done) {
    install.done = true;
    try { window.addEventListener('fz:account-adjusted', () => refresh()); } catch { /* no window */ }
    try { document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - st.at > 30e3) refresh(); }); } catch { /* no document */ }
  }
  refresh();
  return api;
}
