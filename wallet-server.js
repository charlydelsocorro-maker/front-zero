'use strict';
/* FRONT ZÉRO — the Éclats wallet, server side [paiement-reel]. Built by pay-server.js (createPay); its routes join /api/pay/* there.
   For a signed-in account the SERVER is the only authority over:
     - the Éclats balance (rec.wallet.ec): Stripe purchases (pay-server.js credit), the season pass and login-streak rewards (POST /api/pay/earn,
       amounts read from the page's own tables: pass-season.js REWARDS, economy.js LOGIN_EC), FRONT+ daily claims (only once a subscription exists
       on the server: none is sold yet, nothing here starts one), admin edits and season rewards (account-store.js serverUpdate -> hooks);
       [front-plus] FRONT+ is sold now (plus-server.js, Stripe subscription): it plugs in with usePlus (the view of w.plus, the daily claim only on a
       login day of a PAID month, its monthly camos as premium ids) and changes the wallet through plusTx (400 É per paid month, refunds);
     - every Éclats purchase (POST /api/pay/buy): the price is computed HERE with the page's own tables and functions (cosmetics.js outfitPrice,
       buildSets, setQuote, melee-skins.js, data.js OUTFITS, pass-season.js) plus wallet-outfits.js (the outfit modules' declarations, which need
       three.js and cannot load here: generated from the page by .handoff/paiement-reel/gen-outfits.cjs, compared by a browser test). The page
       sends the price it showed: a different price is refused (409 price), never charged. The item is given once, the balance debited in the same
       synchronous step, and a replayed request id (rq) gets the first answer back (dup: true), never a second debit;
     - the premium items owned (rec.wallet.own): PUT /api/me and a new account's guest profile lose every premium id the wallet does not own
       (stripFor), and online (account-server.js exclOk) an account shows a premium item to the others only if it owns it, once data.js
       TEST_UNLOCK_ALL is false (while it is true every cosmetic is everybody's for testing: nothing is hidden).
   Premium = sold for Éclats (epic, legendary and Prestige finishes, outfits, melee looks; the sets in Éclats; the season pass officer's commission,
   owned as 'pass:<season>'), plus the officer-track finishes and colourways of a season, which need that commission.
   The client NEVER raises its balance: the synced profile has no balance field (account-server.js SCHEMA; rep.ec is only a report), and the page
   mirrors GET /api/pay/wallet (eclats-wallet.js). Guests keep their local Éclats exactly as before (no account: no wallet, no real money).
   Credits (earned by playing) are not touched here.

   MIGRATION, once per account, at its first wallet touch (an /api/pay route, PUT /api/me, an admin edit, a payment):
     old account  cap = S + 2 000, S = rec.wallet.ec before (Éclats the server credited: purchases, admin grants). It keeps the premium items its
                  stored profile holds (and the commission when its last device report says so), then a balance = the last device report rep.ec,
                  all within the cap (items first). Admin accounts (FZ_ADMINS, named admins): no cap.
     new account  (created from a guest's progress): its guest premium items within 600 É (pass free track and streak gifts: what a guest earns).
     then, for 30 days, POST /api/pay/import { ec, items } lets a device bring what it holds locally (another device's balance, an item bought offline),
     always within the same cap: the total ever imported never exceeds it. Every step is logged (wallet-log.jsonl) with what was refused (dropped).
   Refunds and chargebacks (pay-server.js webhook): the Éclats of that payment are taken back (from the balance, the rest as a debt paid first by
   the next credits); a dispute won gives them back. Items already bought stay owned.
   [passe-799] The commission can also be bought for euros (pay-server.js, Stripe Checkout, owner 2/12/2026: « 800 éclats ou 7.99€ »): grantPaid gives
   'pass:<season>' once per Checkout Session (a bought entry with item, ec 0). Its refund or chargeback takes the commission back (with it the
   officer-track items, which need it) and the Éclats its officer track paid (balance, then debt); a dispute won gives both back. A commission paid
   for while already owned is logged (k: 'pay', already: true) for the owner to refund by hand; its refund then takes nothing.
   [3-couleurs] A PRESTIGE outfit is one item with all its colourways (owner, 5/12/2026; cosmetics.js bundleIds over wallet-outfits.js): buying any of
   its colourways grants them all at the outfit's one price, and a purchase while any of them is owned is refused « owned » (nothing charged). The
   accounts that owned one colourway before get the others free at their next wallet touch (ensure -> fillBundles, idempotent): ledger k 'gift', d 0,
   i 'bundle:<set>'; wallet-log.jsonl k 'bundle'. An import never counts a colourway of an outfit already owned in the cap; an admin who takes one
   colourway takes the outfit (all its colourways). Epic and legendary outfits: one colourway per purchase, as before.
   Record (rec.wallet, v: 2): { v, ec, bought: [{ sid, pack, ec, cents, test, at, pi?, cgv?, cons?, rev?, item?, had? }], own: [ids], led: [{ at, k, d, b, r?, i? }]
   (last 120), rq: [{ q, at, r }] (last 48), earn: { key: at }, cons: [{ sid, at, cgv, pack }] (last 20), debt, mig, plus? }.
   Log: <data dir>/wallet-log.jsonl, append only, one line per change: { t, at, acc, k, ... } (never in pay-log.jsonl: stats-server.js counts that
   one as purchases). */

const fs = require('fs'), path = require('path'), { pathToFileURL } = require('url');

const CAP = Object.freeze({ EARN_OLD: 2000, GUEST: 600, IMPORT_DAYS: 30 });
const LED_MAX = 120, RQ_MAX = 48, CONS_MAX = 20, STREAK_GAP = 7, DAY = 864e5;
const RQ_RE = /^[A-Za-z0-9_-]{6,64}$/, ITEM_RE = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,47}$/;
const KINDS = new Set(['finish', 'outfit', 'melee', 'set', 'pass']);
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const int = v => Math.max(0, Math.min(1e9, Math.floor(Number(v) || 0)));
const sleep = ms => new Promise(r => { const t = setTimeout(r, ms); if (t.unref) t.unref(); });

/** api: { store, now?, isAdmin?(id) } */
function createWallet(api) {
  const { store } = api, now = api.now || Date.now, isAdmin = api.isAdmin || (() => false);
  const logFile = store && store.dir ? path.join(store.dir, 'wallet-log.jsonl') : null;
  let C = null;
  const ready = load().then(c => { C = c; console.log(`[wallet] server wallet on: ${c.item.size} premium items, ${c.sets.size} sets, ${c.raw.length} module outfits (${c.gen || 'no date'})${c.TEST ? ', TEST_UNLOCK_ALL: nothing hidden online' : ''}`); return true; },
    e => { console.error('[wallet] price tables unavailable, the server wallet is OFF (the page keeps its local balance):', e && e.message); return false; });
  const isReady = async (ms = 5000) => (C ? true : Promise.race([ready, sleep(ms).then(() => false)]));

  /* ---------- the tables (the page's own modules) ---------- */
  async function load() {
    const imp = f => import(pathToFileURL(path.join(__dirname, f)).href);
    const [COS, MEL, DATA, PS, ECO, OF] = await Promise.all(['cosmetics.js', 'melee-skins.js', 'data.js', 'pass-season.js', 'economy.js', 'eclats-offers.js'].map(imp));
    let RAW = { list: [] }; try { RAW = require('./wallet-outfits.js'); } catch (e) { console.error('[wallet] wallet-outfits.js missing: the module outfits are not sold here', e.message); }
    const raw = (Array.isArray(RAW.list) ? RAW.list : []).filter(o => isObj(o) && typeof o.id === 'string');
    const outfitOf = id => DATA.OUTFITS.find(o => o.id === id) || raw.find(o => o.id === id) || null;
    const item = new Map(), kind = new Map(), passReq = new Map();
    for (const f of COS.FINISHES) { kind.set(f.id, 'finish'); if (!COS.notSold(f) && COS.currencyOf(f.price) === 'eclats') item.set(f.id, { k: 'finish', price: COS.eclatsOf(f.price) }); }
    for (const m of MEL.MELEE_SKINS) { kind.set(m.id, 'melee'); if (COS.currencyOf(m.price) === 'eclats') item.set(m.id, { k: 'melee', price: COS.eclatsOf(m.price) }); }
    for (const o of [...DATA.OUTFITS, ...raw]) {
      if (kind.has(o.id)) continue; kind.set(o.id, 'outfit');
      if (COS.notSold(o)) continue;
      const p = COS.outfitPrice(o); if (COS.currencyOf(p) === 'eclats') item.set(o.id, { k: 'outfit', price: COS.eclatsOf(p), base: DATA.OUTFITS.includes(o) });
    }
    const sets = new Map(COS.buildSets(DATA.OUTFITS, raw).map(s => [s.id, s]));
    /* [3-couleurs] a Prestige colourway -> every colourway of its outfit (sold together, cosmetics.js bundleIds). Empty with an older cosmetics.js. */
    const bundle = new Map();
    if (typeof COS.bundleIds === 'function') for (const o of raw) { const ids = item.has(o.id) ? (COS.bundleIds(o, raw) || []).filter(x => item.has(x)) : []; if (ids.length > 1) bundle.set(o.id, ids); }
    for (const s of PS.SEASONS) {
      const ec = PS.eclatsOf(s.premium && s.premium.price);
      if (ec > 0) { item.set('pass:' + s.id, { k: 'pass', price: ec, season: s.id }); kind.set('pass:' + s.id, 'pass'); }
      for (const r of (PS.REWARDS[s.id] || {}).premium || []) if ((r.kind === 'fin' || r.kind === 'fit') && r.id) { passReq.set(r.id, 'pass:' + s.id); if (!kind.has(r.id)) kind.set(r.id, r.kind === 'fin' ? 'finish' : 'outfit'); }
    }
    return { COS, MEL, DATA, PS, ECO, OF, raw, outfitOf, item, kind, sets, passReq, bundle, TEST: DATA.TEST_UNLOCK_ALL === true, gen: RAW.gen || null };
  }
  /** [3-couleurs] The colourways sold with this id (itself included), or null (not a Prestige colourway). */
  const sibsOf = id => (C && C.bundle && typeof id === 'string' ? C.bundle.get(id) || null : null);
  /** The wallet entry an id needs to be owned: itself (sold for Éclats), the commission (officer-track item), or null (not premium). */
  const need = id => (!C || typeof id !== 'string' ? null : C.item.has(id) ? id : C.passReq.get(id) || (PX && PX.isCamo(id) ? id : null));       // [front-plus] a FRONT+ monthly camo: owned only once granted
  /* [front-plus] plus-server.js (the FRONT+ subscription) plugs in here: its view of w.plus, the daily claim, its camo ids. null: the old behaviour. */
  let PX = null;
  const isPremium = id => !!need(id);

  /* ---------- the record ---------- */
  function norm(rec) {
    if (!isObj(rec.wallet)) rec.wallet = { ec: 0, bought: [] };
    const w = rec.wallet;
    w.ec = int(w.ec); if (!Array.isArray(w.bought)) w.bought = [];
    if (w.v === 2) {
      if (!Array.isArray(w.own)) w.own = []; if (!Array.isArray(w.led)) w.led = []; if (!Array.isArray(w.rq)) w.rq = []; if (!Array.isArray(w.cons)) w.cons = [];
      if (!isObj(w.earn)) w.earn = {}; w.debt = int(w.debt);
    }
    return w;
  }
  function led(w, k, d, extra) { w.led.push({ at: now(), k, d, b: w.ec, ...(extra || null) }); if (w.led.length > LED_MAX) w.led = w.led.slice(-LED_MAX); }
  /** A credit: a debt (refund, chargeback) is paid first. -> what reached the balance. */
  function add(w, n) { const v = int(n), pay = Math.min(w.debt | 0, v); w.debt = (w.debt | 0) - pay; w.ec = Math.min(1e9, w.ec + v - pay); return v - pay; }
  function log(entry) {
    if (!logFile) return;
    const at = Number.isFinite(entry.at) ? entry.at : now();
    fs.appendFile(logFile, JSON.stringify({ t: new Date(at).toISOString(), ...entry, at }) + '\n', e => { if (e) console.error('[wallet] log', e.message); });
  }
  const profIds = p => (isObj(p) ? [...(Array.isArray(p.outfits) ? p.outfits : []), ...(isObj(p.cos) && Array.isArray(p.cos.fin) ? p.cos.fin : []), ...(isObj(p.cos) && Array.isArray(p.cos.out) ? p.cos.out : [])].filter(x => typeof x === 'string') : []);
  const seasonNow = () => C.PS.seasonAt(now());
  /** Items within the migration cap, in the order given (the commission first). m: the migration record (val grows). */
  function importItems(w, m, ids) {
    const got = [];
    for (const id of [...new Set(ids)]) {
      const it = C.item.get(id); if (!it || w.own.includes(id)) continue;
      const sib = sibsOf(id); if (sib && sib.some(x => w.own.includes(x))) continue;       // [3-couleurs] its Prestige outfit is owned already: this colourway comes with it (fillBundles), never counted in the cap
      if (m.cap !== null && m.val + m.ec + it.price > m.cap) { if (!m.dropped.includes(id) && m.dropped.length < 200) m.dropped.push(id); continue; }
      w.own.push(id); m.val += it.price; got.push(id); if (m.items.length < 300) m.items.push(id);
    }
    return got;
  }
  /** [3-couleurs] Every Prestige outfit this wallet owns in part gets its other colourways, free, once: the ledger (k 'gift', d 0, i 'bundle:<set>')
      and wallet-log.jsonl (k 'bundle') say so. Idempotent: a complete outfit gives nothing. Run at every wallet touch (ensure), after an import or an
      admin change, so the accounts that bought one colourway before 5/12/2026 get the others the first time they come back. -> the ids given */
  function fillBundles(w, rec, why) {
    if (!C || !C.bundle || !C.bundle.size || !Array.isArray(w.own)) return [];
    const own = new Set(w.own), given = [], seen = new Set();
    for (const id of w.own.slice()) {
      const ids = C.bundle.get(id); if (!ids || seen.has(ids[0])) continue; seen.add(ids[0]);
      const miss = ids.filter(x => !own.has(x)); if (!miss.length) continue;
      for (const x of miss) { w.own.push(x); own.add(x); given.push(x); }
      const o = C.raw.find(x => x.id === id);
      led(w, 'gift', 0, { r: '3-couleurs', i: 'bundle:' + String(o && o.setId || id).slice(0, 40) });
    }
    if (given.length && rec) log({ acc: rec.id, k: 'bundle', why: why || null, given, ec: 0, b: w.ec });       // rec null: the caller logs it (a new account's id is not known yet)
    return given;
  }
  /** Brings an account to the server wallet (once). opts.rep: the device report of the PUT that triggered it (fresher than the stored one). -> changed */
  function ensure(rec, opts) {
    if (!C) return false;
    const w = norm(rec); if (w.v === 2) return fillBundles(w, rec, 'touch').length > 0;       // [3-couleurs] an account that owned one Prestige colourway gets the others
    const t = now(), p = isObj(rec.profile) ? rec.profile : {}, rep = isObj(opts && opts.rep) ? opts.rep : isObj(p.rep) ? p.rep : null;
    const S = w.ec, admin = !!isAdmin(rec.id);
    w.v = 2; w.own = []; w.led = []; w.rq = []; w.cons = []; w.earn = {}; w.debt = 0;
    const m = { at: t, kind: 'old', cap: admin ? null : S + CAP.EARN_OLD, S, claim: rep ? int(rep.ec) : null, pp: rep ? rep.pp === 1 : false, val: 0, ec: 0, items: [], dropped: [], imp: 0 };
    const cand = profIds(p); if (m.pp) cand.unshift('pass:' + seasonNow().id);
    importItems(w, m, cand);
    const bal = m.cap === null ? int(m.claim) : Math.min(int(m.claim), Math.max(0, m.cap - m.val)); w.ec = bal; m.ec = bal;
    w.mig = m; led(w, 'mig', bal, { r: 'S' + S });
    fillBundles(w, rec, 'mig');       // [3-couleurs] a Prestige colourway kept: its other colourways with it, free
    if (isObj(rec.profile)) rec.profile = strip(w, rec.profile);       // the stored profile agrees with the wallet at once (GET /api/me)
    log({ at: t, acc: rec.id, k: 'mig', kind: 'old', S, cap: m.cap, claim: m.claim, ec: bal, items: m.items, val: m.val, dropped: m.dropped, admin });
    if (m.dropped.length || (m.claim !== null && bal < m.claim)) console.warn(`[wallet] migration capped for ${rec.id}: ${m.dropped.length} item(s) and ${int(m.claim) - bal} Éclats over ${m.cap} (wallet-log.jsonl)`);
    return true;
  }
  /** A new account made from a guest's progress: its wallet (guest items within 600 É) and its profile without anything else premium. */
  function guestWallet(id, profile) {
    if (!C) return null;
    const t = now(), w = { v: 2, ec: 0, bought: [], own: [], led: [], rq: [], cons: [], earn: {}, debt: 0 };
    const m = { at: t, kind: 'guest', cap: CAP.GUEST, S: 0, claim: null, pp: false, val: 0, ec: 0, items: [], dropped: [], imp: 0 };
    importItems(w, m, profIds(profile)); w.mig = m; led(w, 'mig', 0, { r: 'guest' });
    const gift = fillBundles(w, null, 'guest');       // [3-couleurs] logged with the account id below
    return { wallet: w, profile: profile ? strip(w, profile) : profile, log: accId => { log({ at: t, acc: accId || id, k: 'mig', kind: 'guest', cap: m.cap, items: m.items, val: m.val, dropped: m.dropped }); if (gift.length) log({ at: t, acc: accId || id, k: 'bundle', why: 'guest', given: gift, ec: 0, b: 0 }); } };
  }
  /** The profile without the premium ids this wallet does not own. Worn items too, unless TEST_UNLOCK_ALL (then wearing is free for testing). */
  function strip(w, p) {
    if (!isObj(p)) return p;
    const own = new Set(w.own), ok = id => { const n = need(id); return !n || own.has(n); }, out = { ...p };
    if (Array.isArray(out.outfits)) out.outfits = out.outfits.filter(ok);
    if (!C.TEST && typeof out.outfit === 'string' && !ok(out.outfit)) out.outfit = 'desert';
    if (isObj(out.cos)) {
      const c = { ...out.cos };
      for (const k of ['fin', 'out']) if (Array.isArray(c[k])) c[k] = c[k].filter(ok);
      if (!C.TEST) { if (typeof c.outfit === 'string' && !ok(c.outfit)) c.outfit = null; if (isObj(c.w)) { const ww = {}; for (const k of Object.keys(c.w)) if (ok(c.w[k])) ww[k] = c.w[k]; c.w = ww; } }
      out.cos = c;
    }
    return out;
  }

  /* ---------- what the page sees ---------- */
  const ownView = w => w.own.map(id => ({ id, k: C.kind.get(id) || 'finish' }));
  const importOpen = w => !!w.mig && now() - w.mig.at < CAP.IMPORT_DAYS * DAY && (w.mig.cap === null || w.mig.val + w.mig.ec < w.mig.cap);
  const migView = w => (w.mig ? { at: w.mig.at, kind: w.mig.kind, imp: importOpen(w) ? 1 : 0 } : null);
  const catalogue = () => [...[...C.item].map(([id, v]) => [id, v.k, v.price]), ...[...C.passReq].map(([id, req]) => [id, C.kind.get(id), 0, req]), ...(PX ? PX.camoIds().map(id => [id, 'finish', 0, id]) : [])];       // [front-plus] the FRONT+ camos: never sold, owned once granted
  function plusView(w) {
    if (!isObj(w.plus)) return null;
    const P = C.OF.OFFERS.PLUS, today = C.PS.dayNumber(now()), day = today - w.plus.start + 1;
    return { day: Math.min(P.days, Math.max(1, day)), active: day >= 1 && day <= P.days, claims: w.plus.claims | 0, got: w.plus.got | 0, today: today <= (w.plus.last | 0) ? 1 : 0 };
  }
  function brief(w) { return { srv: 1, ec: w.ec, debt: w.debt | 0, own: ownView(w), mig: migView(w), plus: PX ? PX.view(w) : plusView(w) }; }       // [front-plus] plus-server.js view when it is there
  /** GET /api/pay/wallet (its server part). Migrates on the first call. -> { srv: 0 } while the tables are not loaded. */
  async function view(id, opts = {}) {
    if (!(await isReady())) return { srv: 0 };
    const r = store.walletTx(id, rec => ({ dirty: ensure(rec) })); if (!r) return { srv: 0 };
    if (r.saved) await r.saved;
    const rec = store.get(id); if (!rec) return { srv: 0 };
    return { ...brief(norm(rec)), ...(opts.cat ? { prem: catalogue(), TEST: C.TEST ? 1 : 0 } : null) };
  }

  /* ---------- one transaction: synchronous between reading the record and changing it (one Node thread: no other request runs in between) ---------- */
  async function tx(id, fn) {
    if (!(await isReady())) return { code: 503, j: { err: 'wallet_loading' } };
    let out = null;
    const r = store.walletTx(id, rec => { const d0 = ensure(rec); const w = rec.wallet; const res = fn(w, rec); out = res.out; return { dirty: d0 || !!res.dirty }; });
    if (!r) return { code: 401, j: { err: 'auth' } };
    if (r.saved) await r.saved;
    if (out && out.code === 200) { const rec = store.get(id); if (rec) out.j = { ...out.j, ...brief(rec.wallet) }; }
    return out;
  }
  function remember(w, rq, res) { if (!rq) return; w.rq.push({ q: rq, at: now(), r: res }); if (w.rq.length > RQ_MAX) w.rq = w.rq.slice(-RQ_MAX); }
  const replay = (w, rq) => { const old = rq ? w.rq.find(x => x.q === rq) : null; return old ? { out: { code: old.r.ok ? 200 : 409, j: { ...old.r, dup: true } } } : null; };

  /** What an Éclats purchase costs and gives, from the server's tables. -> { err } | { price, grant: [ids], label } */
  function priceOf(w, rec, kind, id) {
    const own = new Set(w.own), p = isObj(rec.profile) ? rec.profile : {}, mine = new Set(profIds(p));
    if (kind === 'set') {
      const set = C.sets.get(id); if (!set) return { err: 'unknown' };
      const has = x => (C.item.has(x) ? own.has(x) : own.has(x) || mine.has(x));
      const q = C.COS.setQuote(set, has, has, C.outfitOf);
      if (q.cur !== 'eclats') return { err: 'not_eclats' };
      if (q.complete) return { err: 'owned' };
      return { price: q.pay, grant: [...(q.missing.outfit ? [q.missing.outfit] : []), ...q.missing.finishes] };
    }
    const it = C.item.get(kind === 'pass' ? 'pass:' + id : id);
    if (!it) return { err: C.kind.has(id) ? 'not_eclats' : 'unknown' };
    if (it.k !== kind) return { err: 'unknown' };
    if (kind === 'pass') { const s = C.PS.seasonById(id); if (!s || C.PS.seasonPhase(s, now()) !== 'live') return { err: 'season' }; }
    const key = kind === 'pass' ? 'pass:' + id : id;
    if (own.has(key)) return { err: 'owned' };
    const sib = kind === 'outfit' ? sibsOf(key) : null;       // [3-couleurs] a Prestige colourway: the outfit with ALL its colourways, at its one price; never twice
    if (sib) return sib.some(x => own.has(x)) ? { err: 'owned' } : { price: it.price, grant: sib.slice() };
    return { price: it.price, grant: [key] };
  }
  /** POST /api/pay/buy { kind, id, cost, rq } */
  function buy(accId, b) {
    return tx(accId, (w, rec) => {
      const again = replay(w, b.rq); if (again) return again;
      const q = priceOf(w, rec, b.kind, b.id);
      if (q.err) { const res = { ok: false, err: q.err }; return { out: { code: q.err === 'unknown' ? 404 : 409, j: { ...res, ec: w.ec } } }; }
      if (b.cost !== q.price) return { out: { code: 409, j: { ok: false, err: 'price', price: q.price, ec: w.ec } } };       // never more (nor less) than the page showed
      if (w.ec < q.price) return { out: { code: 409, j: { ok: false, err: 'eclats', missing: q.price - w.ec, ec: w.ec } } };
      w.ec -= q.price; for (const g of q.grant) if (!w.own.includes(g)) w.own.push(g);
      led(w, 'buy', -q.price, { r: b.rq, i: b.kind === 'set' ? 'set:' + b.id : b.kind === 'pass' ? 'pass:' + b.id : b.id });
      const res = { ok: true, kind: b.kind, id: b.id, cost: q.price, got: q.grant };
      remember(w, b.rq, res);
      log({ acc: rec.id, k: 'buy', kind: b.kind, id: b.id, cost: q.price, got: q.grant, b: w.ec, rq: b.rq });
      return { dirty: true, out: { code: 200, j: res } };
    });
  }
  /** POST /api/pay/earn { src: 'pass', season, tier, track } | { src: 'streak', day } | { src: 'plus' }, with rq */
  function earn(accId, b) {
    return tx(accId, (w, rec) => {
      const again = replay(w, b.rq); if (again) return again;
      const no = (err, code = 409) => ({ out: { code, j: { ok: false, err, ec: w.ec } } });
      let key = null, amount = 0;
      if (b.src === 'pass') {
        const s = C.PS.seasonById(b.season); if (!s) return no('unknown', 404);
        if (C.PS.seasonPhase(s, now()) === 'soon') return no('season');
        const r = C.PS.rewardAt(s, b.tier, b.track); if (!r || r.kind !== 'ec') return no('unknown', 404);
        if (b.track === 'premium' && !w.own.includes('pass:' + s.id)) return no('locked');
        key = `pass:${s.id}:${b.track}:${b.tier}`; amount = r.ec;
      } else if (b.src === 'streak') {
        const today = C.PS.dayNumber(now()), day = b.day;
        if (!Number.isInteger(day) || Math.abs(day - today) > 2) return no('day');
        amount = C.ECO.ECO.LOGIN_EC[6] | 0; if (!amount) return no('unknown', 404);
        key = 'streak:' + day;
        if (!w.earn[key] && Object.keys(w.earn).some(k => k.startsWith('streak:') && day - Number(k.slice(7)) < STREAK_GAP && Number(k.slice(7)) - day < STREAK_GAP)) return no('streak');       // one day-7 gift per 7 days
      } else if (b.src === 'plus' && PX) {       // [front-plus] only on a login day of a PAID FRONT+ month (plus-server.js claim)
        const g = PX.claim(w); if (g.err) return no(g.err);
        key = g.key; amount = g.amount;
      } else if (b.src === 'plus') {
        if (!isObj(w.plus)) return no('no_plus');
        const P = C.OF.OFFERS.PLUS, today = C.PS.dayNumber(now()), day = today - w.plus.start + 1;
        if (!(day >= 1 && day <= P.days) || (w.plus.claims | 0) >= P.days) return no('plus_over');
        if (today <= (w.plus.last | 0)) return no('claimed');
        key = 'plus:' + today; amount = P.daily;
        w.plus.last = today; w.plus.claims = (w.plus.claims | 0) + 1; w.plus.got = (w.plus.got | 0) + amount;
      } else return no('schema', 400);
      if (w.earn[key]) { const res = { ok: true, src: b.src, key, ec_add: 0, already: true }; return { out: { code: 200, j: res } }; }       // once per reward, whatever the device
      w.earn[key] = now(); pruneEarn(w);
      const got = add(w, amount);
      led(w, 'earn', amount, { r: key });
      const res = { ok: true, src: b.src, key, ec_add: amount, paid: got };
      remember(w, b.rq, res);
      log({ acc: rec.id, k: 'earn', src: b.src, key, ec: amount, b: w.ec, rq: b.rq });
      return { dirty: true, out: { code: 200, j: res } };
    });
  }
  function pruneEarn(w) {
    const keep = {}, keys = Object.keys(w.earn);
    const seasons = new Set(C.PS.SEASONS.map(s => s.id));
    const streak = keys.filter(k => k.startsWith('streak:')).sort((a, b) => Number(b.slice(7)) - Number(a.slice(7))).slice(0, 12);
    const plus = keys.filter(k => k.startsWith('plus:')).sort((a, b) => Number(b.slice(5)) - Number(a.slice(5))).slice(0, 40);
    for (const k of keys) if ((k.startsWith('pass:') && seasons.has(k.split(':')[1])) || streak.includes(k) || plus.includes(k)) keep[k] = w.earn[k];
    w.earn = keep;
  }
  /** POST /api/pay/import { ec, items }: a device's local balance and items, within the account's migration cap, for 30 days. */
  function importLocal(accId, b) {
    return tx(accId, (w, rec) => {
      const again = replay(w, b.rq); if (again) return again;
      if (!importOpen(w)) return { out: { code: 409, j: { ok: false, err: 'import_closed', ec: w.ec } } };
      const m = w.mig, got = importItems(w, m, (b.items || []).filter(x => typeof x === 'string'));
      const want = m.cap === null ? int(b.ec) : Math.min(int(b.ec), Math.max(0, m.cap - m.val)), extra = Math.max(0, want - m.ec);
      if (extra) { add(w, extra); m.ec += extra; }
      m.imp = (m.imp | 0) + 1;
      if (got.length || extra) led(w, 'imp', extra, { r: b.rq, i: got.length ? got.length + ' item(s)' : undefined });
      fillBundles(w, rec, 'import');       // [3-couleurs] an imported Prestige colourway brings its others, free (before « dropped » is read)
      const dropped = (b.items || []).filter(x => typeof x === 'string' && isPremium(x) && C.item.has(x) && !w.own.includes(x));
      const res = { ok: true, ec_add: extra, got, capped: dropped.length > 0 || want < int(b.ec) };
      remember(w, b.rq, res);
      log({ acc: rec.id, k: 'import', claim: int(b.ec), ec: extra, items: got, dropped, cap: m.cap, total: m.val + m.ec, rq: b.rq });
      return { dirty: true, out: { code: 200, j: res } };
    });
  }

  /* ---------- payments (pay-server.js) ---------- */
  /** Credits one paid Checkout Session once (the same answer shape as account-store.js payCredit). -> { dup, entry, wallet, saved } | null */
  function credit(accId, e) {
    if (!C) return store.payCredit(accId, e);       // tables not loaded: the record keeps the old shape (migrated later, this credit counted in S)
    let out = null;
    const r = store.walletTx(accId, rec => {
      const d0 = ensure(rec), w = rec.wallet;
      const had = w.bought.find(x => x && x.sid === e.sid); if (had) { out = { dup: true, entry: had, wallet: w }; return { dirty: d0 }; }
      const cons = w.cons.find(c => c && c.sid === e.sid);
      const entry = { sid: String(e.sid).slice(0, 220), pack: String(e.pack || '').slice(0, 12), ec: int(e.ec), cents: int(e.cents), test: !!e.test, at: Number(e.at) || now(),
        ...(typeof e.pi === 'string' && /^pi_[A-Za-z0-9]{6,120}$/.test(e.pi) ? { pi: e.pi } : null), ...(cons ? { cgv: cons.cgv, cons: cons.at } : null) };
      w.bought.push(entry); const paid = add(w, entry.ec);
      led(w, 'pay', entry.ec, { r: entry.sid.slice(0, 40) });
      log({ acc: rec.id, k: 'pay', sid: entry.sid, pack: entry.pack, ec: entry.ec, paid, cents: entry.cents, test: entry.test, cgv: entry.cgv || null, via: e.via || null, b: w.ec });
      out = { dup: false, entry, wallet: w }; return { dirty: true };
    });
    if (!r) return null;
    out.saved = r.saved || Promise.resolve();
    return out;
  }
  /** The buyer's consent, recorded with the Checkout Session it was given for. c: { sid, at, cgv, pack } */
  function consent(accId, c) {
    if (!C) { log({ acc: accId, k: 'consent', ...c }); return null; }
    const r = store.walletTx(accId, rec => { ensure(rec); const w = rec.wallet; w.cons.push({ sid: c.sid, at: c.at, cgv: c.cgv, pack: c.pack }); if (w.cons.length > CONS_MAX) w.cons = w.cons.slice(-CONS_MAX); return { dirty: true }; });
    log({ acc: accId, k: 'consent', sid: c.sid, at: c.at, cgv: c.cgv, pack: c.pack });
    return r;
  }
  /* ---------- [passe-799] the officer's commission bought in euros (pay-server.js) ---------- */
  /** The commission of this moment's season, as sold in euros: { season, item, cents, ec, live } | null (no euro price, tables not loaded). */
  function passOffer() {
    if (!C) return null;
    const s = C.PS.seasonAt(now()), price = s.premium && s.premium.price, cents = typeof C.PS.centsOf === 'function' ? C.PS.centsOf(price) : 0;
    if (!(cents >= 100 && cents <= 100000)) return null;
    return { season: s.id, item: 'pass:' + s.id, cents, ec: C.PS.eclatsOf(price), live: C.PS.seasonPhase(s, now()) === 'live' };
  }
  /** The euro price (cents) of a season's commission, 0 when it is not sold in euros. */
  const passCents = id => { if (!C || typeof C.PS.centsOf !== 'function') return 0; const s = C.PS.seasonById(id); return s ? C.PS.centsOf(s.premium && s.premium.price) : 0; };
  /** Does this account's wallet own this id (migrated first)? -> true | false | null (no account, tables not loaded) */
  async function ownsItem(accId, item) {
    if (!(await isReady())) return null;
    let has = false;
    const r = store.walletTx(accId, rec => { const d0 = ensure(rec); has = rec.wallet.own.includes(item); return { dirty: d0 }; });
    if (!r) return null;
    if (r.saved) await r.saved;
    return has;
  }
  /** A paid Checkout Session of the commission: 'pass:<season>' given once per session id. e: { sid, item, cents, test, at, pi?, via }.
      -> { dup, entry, wallet, saved, already } | null (no account or tables not loaded: the caller asks Stripe to send it again) */
  function grantPaid(accId, e) {
    if (!C) return null;
    let out = null;
    const r = store.walletTx(accId, rec => {
      const d0 = ensure(rec), w = rec.wallet;
      const had = w.bought.find(x => x && x.sid === e.sid); if (had) { out = { dup: true, entry: had, wallet: w }; return { dirty: d0 }; }
      const item = String(e.item), already = w.own.includes(item), cons = w.cons.find(c => c && c.sid === e.sid);
      const entry = { sid: String(e.sid).slice(0, 220), pack: item.slice(0, 12), item, ec: 0, cents: int(e.cents), test: !!e.test, at: Number(e.at) || now(),
        ...(typeof e.pi === 'string' && /^pi_[A-Za-z0-9]{6,120}$/.test(e.pi) ? { pi: e.pi } : null), ...(cons ? { cgv: cons.cgv, cons: cons.at } : null), ...(already ? { had: 1 } : null) };
      w.bought.push(entry); if (!already) w.own.push(item);
      led(w, 'pay', 0, { r: entry.sid.slice(0, 40), i: item });
      log({ acc: rec.id, k: 'pay', sid: entry.sid, item, ec: 0, cents: entry.cents, test: entry.test, cgv: entry.cgv || null, via: e.via || null, b: w.ec, ...(already ? { already: true } : null) });
      if (already) console.warn(`[wallet] ${item} paid in euros by an account that already had it (${rec.id}): refund that payment by hand in Stripe (wallet-log.jsonl, already: true)`);
      out = { dup: false, entry, wallet: w, already }; return { dirty: true };
    });
    if (!r) return null;
    out.saved = r.saved || Promise.resolve();
    return out;
  }
  /** A refund or a chargeback: the Éclats of that payment taken back once (why: 'refund' | 'dispute'); back: a dispute won gives them back.
      find: { pi?, sid?, pack?, ec? }. -> { ok, dup?, taken?, debt? } | { err } */
  function reverse(accId, find, why, back) {
    if (!C) return { err: 'off' };
    let out = { err: 'not_found' };
    const r = store.walletTx(accId, rec => {
      const d0 = ensure(rec), w = rec.wallet;
      const match = x => isObj(x) && ((find.pi && x.pi === find.pi) || (find.sid && x.sid === find.sid));
      const open = x => (back ? x.rev && x.rev.why === 'dispute' && !x.rev.back : !x.rev);
      let entry = w.bought.find(match);
      if (!entry && find.item) entry = [...w.bought].reverse().find(x => isObj(x) && x.item === find.item && open(x));       // [passe-799] the commission paid in euros
      if (!entry && find.pack && find.ec && !find.item) entry = [...w.bought].reverse().find(x => isObj(x) && !x.item && x.pack === find.pack && x.ec === int(find.ec) && open(x));
      if (!entry) return { dirty: d0 };
      if (entry.item) return passReverse(rec, w, entry, why, back, d0);       // [passe-799]
      if (back) {
        if (!entry.rev || entry.rev.why !== 'dispute' || entry.rev.back) { out = { ok: true, dup: true }; return { dirty: d0 }; }
        const paid = add(w, entry.ec); entry.rev.back = now(); led(w, 'unrev', entry.ec, { r: entry.sid.slice(0, 40) });
        log({ acc: rec.id, k: 'unreverse', sid: entry.sid, ec: entry.ec, paid, b: w.ec, debt: w.debt });
        out = { ok: true, given: entry.ec }; return { dirty: true };
      }
      if (entry.rev) { out = { ok: true, dup: true }; return { dirty: d0 }; }
      const take = entry.ec, fromBal = Math.min(w.ec, take);
      w.ec -= fromBal; w.debt = (w.debt | 0) + (take - fromBal); entry.rev = { at: now(), why };
      led(w, 'rev', -take, { r: entry.sid.slice(0, 40) });
      log({ acc: rec.id, k: 'reverse', why, sid: entry.sid, ec: take, fromBal, debt: w.debt, b: w.ec });
      out = { ok: true, taken: take, debt: w.debt }; return { dirty: true };
    });
    /** [passe-799] A refunded or disputed commission (entry.item 'pass:<season>'): the commission leaves the wallet (its officer-track items need it),
        with the Éclats its officer track paid (balance first, the rest as a debt); a dispute won gives both back. Bought while already owned (had):
        nothing to take. */
    function passReverse(rec, w, entry, why2, back2, d0) {
      if (back2) {
        if (!entry.rev || entry.rev.why !== 'dispute' || entry.rev.back) { out = { ok: true, dup: true }; return { dirty: d0 }; }
        entry.rev.back = now();
        const ec = int(entry.rev.ec), paid = ec ? add(w, ec) : 0;
        if (!entry.had && !w.own.includes(entry.item)) w.own.push(entry.item);
        led(w, 'unrev', ec, { r: entry.sid.slice(0, 40), i: entry.item });
        log({ acc: rec.id, k: 'unreverse', sid: entry.sid, item: entry.item, ec, paid, b: w.ec, debt: w.debt });
        out = { ok: true, given: ec, item: entry.item }; return { dirty: true };
      }
      if (entry.rev) { out = { ok: true, dup: true }; return { dirty: d0 }; }
      let take = 0;
      if (!entry.had) {
        w.own = w.own.filter(x => x !== entry.item);
        const sid = entry.item.slice(5), s = C.PS.seasonById(sid), pre = `pass:${sid}:premium:`;
        for (const k of Object.keys(w.earn)) if (k.startsWith(pre)) { const rw = s && C.PS.rewardAt(s, Number(k.slice(pre.length)), 'premium'); if (rw && rw.kind === 'ec') take += int(rw.ec); }
      }
      const fromBal = Math.min(w.ec, take);
      w.ec -= fromBal; w.debt = (w.debt | 0) + (take - fromBal); entry.rev = { at: now(), why: why2, ec: take };
      led(w, 'rev', -take, { r: entry.sid.slice(0, 40), i: entry.item });
      log({ acc: rec.id, k: 'reverse', why: why2, sid: entry.sid, item: entry.item, removed: !entry.had, ec: take, fromBal, debt: w.debt, b: w.ec });
      out = { ok: true, taken: take, debt: w.debt, item: entry.item, removed: !entry.had }; return { dirty: true };
    }
    if (!r) return { err: 'account' };
    out.saved = r.saved || Promise.resolve();
    return out;
  }

  /* ---------- hooks for account-store.js (serverUpdate, walletOf, saveProfile) and account-server.js ---------- */
  const hooks = {
    ensure: (rec, opts) => ensure(rec, opts),
    /** Admin edit of the balance (set or add, already computed): through the ledger. -> true when handled. */
    adminEc(rec, value) { if (!C) return false; ensure(rec); const w = rec.wallet, v = int(value), d = v - w.ec; w.ec = v; led(w, 'adm', d); log({ acc: rec.id, k: 'admin_ec', d, b: v }); return true; },
    /** After a server-driven change (admin edit, season reward): premium items given or taken, the commission (pass.prem), follow into the wallet. */
    afterUpdate(rec, before, u) {
      if (!C || !isObj(rec.wallet) || rec.wallet.v !== 2) return;
      const w = rec.wallet, given = [], taken = [];
      if (u.profile !== undefined) {
        const a = new Set(profIds(before).filter(x => C.item.has(x))), b = new Set(profIds(u.profile).filter(x => C.item.has(x)));
        for (const x of b) if (!a.has(x) && !w.own.includes(x)) { w.own.push(x); given.push(x); }
        for (const x of a) if (!b.has(x) && w.own.includes(x)) { for (const y of sibsOf(x) || [x]) if (w.own.includes(y)) { w.own = w.own.filter(z => z !== y); taken.push(y); } }       // [3-couleurs] a Prestige colourway taken: the outfit (all its colourways) goes
      }
      for (const a of Array.isArray(u.adj) ? u.adj : []) if (isObj(a) && a.field === 'pass.prem') {
        const k = 'pass:' + seasonNow().id;
        if (a.value === true && !w.own.includes(k)) { w.own.push(k); given.push(k); } else if (a.value !== true && w.own.includes(k)) { w.own = w.own.filter(y => y !== k); taken.push(k); }
      }
      if (given.length || taken.length) log({ acc: rec.id, k: 'admin_items', given, taken });
      fillBundles(w, rec, 'admin');       // [3-couleurs] a Prestige colourway given: its others with it
    },
  };
  if (store && typeof store.setWalletHooks === 'function') store.setWalletHooks(hooks);

  /** PUT /api/me and a new account: the profile without premium ids the wallet does not own. Migrates first. -> the profile to store */
  async function stripFor(accId, profile) {
    if (!(await isReady())) return profile;       // tables missing: the old behaviour (logged at start)
    let out = profile;
    const r = store.walletTx(accId, rec => { const d0 = ensure(rec, { rep: isObj(profile) ? profile.rep : null }); out = strip(rec.wallet, profile); return { dirty: d0 }; });
    if (r && r.saved) await r.saved;
    return out;
  }
  /** Online (memory only, the game loop): may this player show this item to the others? A premium id only for an account that owns it. */
  function showOk(p, id) {
    if (!C || C.TEST) return true;
    const n = need(id); if (!n) return true;
    if (!p || typeof p.acct !== 'string') return true;       // a guest: local progress, as before (no account, no wallet)
    const o = typeof store.ownsPremium === 'function' ? store.ownsPremium(p.acct, n) : null;
    if (o === false) { const sib = sibsOf(n); if (sib && sib.some(x => x !== n && store.ownsPremium(p.acct, x) === true)) return true; }       // [3-couleurs] another colourway of the same Prestige outfit is owned (not touched since 5/12)
    return o === null ? true : o;       // null: not migrated yet (an old page): as before
  }

  /* ---------- routes (joined to pay-server.js routes; rate: 24 then 2/s per account) ---------- */
  const buckets = new Map();
  const allowW = id => { const t = now(); let e = buckets.get(id); if (!e) buckets.set(id, e = { n: 24, at: t }); e.n = Math.min(24, e.n + (t - e.at) / 1000 * 2); e.at = t; if (e.n < 1) return false; e.n -= 1; return true; };
  const sweep = setInterval(() => { const t = now(); for (const [k, v] of buckets) if (t - v.at > 600e3) buckets.delete(k); }, 60e3); if (sweep.unref) sweep.unref();
  function routes(r) {
    const { withSession, body, shape } = r;
    const run = (max, req, opt, check, fn) => ctx => withSession(ctx, async (s, extra) => {
      if (!allowW(s.id)) { ctx.req.resume(); return ctx.end(429, { v: 1, err: 'rate_limited', ...extra }, { 'Retry-After': '2' }); }
      const b = await body(ctx, max); if (b === null) return;
      const bad = shape(b, req, opt) || check(b); if (bad) return ctx.end(400, { v: 1, err: 'schema', path: bad, ...extra });
      const o = await fn(s.id, b);
      ctx.end(o.code, { v: 1, ...o.j, ...extra });
    });
    const rqOk = b => (typeof b.rq === 'string' && RQ_RE.test(b.rq) ? null : 'rq');
    return {
      'POST /api/pay/buy': ['write', run(1024, ['kind', 'id', 'cost', 'rq'], [], b => rqOk(b) || (KINDS.has(b.kind) ? null : 'kind') || (typeof b.id === 'string' && ITEM_RE.test(b.id) ? null : 'id') || (Number.isInteger(b.cost) && b.cost > 0 && b.cost <= 1e6 ? null : 'cost'), buy)],
      'POST /api/pay/earn': ['write', run(1024, ['src', 'rq'], ['season', 'tier', 'track', 'day'], b => rqOk(b) || (['pass', 'streak', 'plus'].includes(b.src) ? null : 'src')
        || (b.src === 'pass' && !(typeof b.season === 'string' && /^s\d{1,3}$/.test(b.season) && Number.isInteger(b.tier) && b.tier >= 1 && b.tier <= 999 && ['free', 'premium'].includes(b.track)) ? 'pass' : null)
        || (b.src === 'streak' && !Number.isInteger(b.day) ? 'day' : null), earn)],
      'POST /api/pay/import': ['write', run(16384, ['ec', 'items', 'rq'], [], b => rqOk(b) || (Number.isInteger(b.ec) && b.ec >= 0 && b.ec <= 1e9 ? null : 'ec') || (Array.isArray(b.items) && b.items.length <= 300 && b.items.every(x => typeof x === 'string' && ITEM_RE.test(x)) ? null : 'items'), importLocal)],
    };
  }

  return {
    ready, isReady, view, buy, earn, importLocal, credit, consent, reverse, stripFor, showOk, isPremium, routes, guestWallet, hooks, CAP,
    passOffer, passCents, ownsItem, grantPaid,       // [passe-799] the commission in euros (pay-server.js)
    get on() { return !!C; }, get tables() { return C; },
    /** [front-plus] plus-server.js plugs its view, daily claim and camo ids in: x = { view(w), claim(w) -> { key, amount } | { err }, isCamo(id), camoIds() }. */
    usePlus(x) { PX = x && typeof x.view === 'function' && typeof x.claim === 'function' && typeof x.isCamo === 'function' && typeof x.camoIds === 'function' ? x : null; },
    /** [front-plus] One synchronous change of an account's wallet for plus-server.js (migrated first), with the ledger's own tools.
        fn({ rec, w, add(n) -> paid, led(k, d, extra), log(entry) }) -> { dirty, out }. -> { out, saved } | null (no account, tables not loaded). */
    plusTx(accId, fn) {
      if (!C) return null;
      let out = null;
      const r = store.walletTx(accId, rec => { const d0 = ensure(rec), w = rec.wallet; const res = fn({ rec, w, add: n => add(w, n), led: (k, d, x) => led(w, k, d, x), log }) || {}; out = res.out; return { dirty: d0 || !!res.dirty }; });
      if (!r) return null;
      return { out, saved: r.saved || Promise.resolve() };
    },
    /** For a future subscription (Stripe Billing) only: starts a FRONT+ month on the server. Not reachable from any route today. [front-plus] superseded by plus-server.js (kept for older tests). */
    startPlus(accId) { if (!C) return null; return store.walletTx(accId, rec => { ensure(rec); const w = rec.wallet; w.plus = { start: C.PS.dayNumber(now()), last: 0, claims: 0, got: 0 }; add(w, C.OF.OFFERS.PLUS.instant); led(w, 'earn', C.OF.OFFERS.PLUS.instant, { r: 'plus:start' }); log({ acc: rec.id, k: 'plus_start' }); return { dirty: true }; }); },
  };
}

module.exports = { createWallet, CAP };
