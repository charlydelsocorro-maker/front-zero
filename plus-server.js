'use strict';
/* FRONT ZÉRO — FRONT+, the monthly subscription (4,99 € a month), server side [front-plus]. Built by pay-server.js (createPay) right after the server
   wallet (wallet-server.js), with pay-server's own Stripe caller; its routes join /api/pay/*. Without this file, or without a Stripe key with the right
   permissions, FRONT+ stays « Bientôt disponible » and nothing else changes (packs and the officer's commission are never touched).

   What a paid month gives (owner, 1/12 and 3/12/2026; amounts from eclats-offers.js OFFERS.PLUS): 400 Éclats at once at EACH paid month (first
   payment and every renewal), then +20 Éclats to claim on each login day (Paris calendar day) of that paid month, for 30 days, missed days lost
   (up to 1 000 É a month); the month's exclusive camo (plus-camo.js: a weapon finish, owned in the server wallet); the « FRONT+ » badge next to the
   pseudo (GET /api/pay/plus/who for the others, the wallet view for oneself); +10 % XP (the page applies it to match XP only: XP lives on the
   device's synced profile, never credits, Éclats or gameplay numbers).
   Rules: one FRONT+ per account (a second checkout is refused; a second subscription that would still get paid is cancelled at once and logged for a
   refund by hand); cancelling keeps the paid month (Stripe cancel_at_period_end), no refund of a started month (waiver ticked before Stripe); daily
   Éclats only on a login day INSIDE a paid month; a refund or chargeback of a month's payment takes back that month's Éclats (400 + the daily ones
   already claimed: balance first, the rest as a debt paid by the next credits, like packs) and its camo, and stops its daily claims; a dispute won
   gives them back; FRONT+ Éclats are not giftable for 14 days (the game has no Éclats gift at all today: lockedEc() is there for the day it does).

   Stripe (no object made in the dashboard): Checkout in subscription mode with an inline price (price_data: EUR 499, recurring monthly, product
   « FRONT+ »); subscription_data.metadata = { acc, pack: 'plus', ... } so every subscription and invoice names its account. The KEY needs, besides
   what packs use: Subscriptions (write) for « Résilier » / « Réactiver » and the safety net, Invoices (read) to read a paid month. Probed at start
   and every 30 minutes (no side effect: an update of a subscription that does not exist, a list of one invoice); while one is missing FRONT+ is
   available: false and ONE line says which ([plus] ...). The WEBHOOK needs: invoice.paid, invoice.payment_failed, customer.subscription.updated,
   customer.subscription.deleted (plus the five pack events, of which checkout.session.completed and charge.* also serve FRONT+). Safety nets when an
   event is missing: the return page confirms the first month itself (POST /api/pay/plus/confirm), and every 10 minutes a subscription whose period
   ended more than 2 hours ago is read again from Stripe (renewal paid -> granted; cancelled -> ended).
   Old or repeated events are no-ops: a month is granted once per invoice id; subscription changes older than the last one applied are ignored; a
   cancelled subscription never comes back.

   Record (rec.wallet.plus, saved with the account): { start, last, claims, got (the daily window of the paid month in use, Paris day numbers),
     sub, cus, st (Stripe status, 'canceled' once ended), end (current period end, ms), cancel (true: ends at `end`), seen (time of the last change
     applied), test, n (months paid), win (invoice of the window), cs (first Checkout Session), fail? { at, inv },
     per: [{ inv, at, from, to, ec, d (daily Éclats claimed in it), cents, test, pi?, ch?, camo, via, rev? { at, why, ec, camo, back? } }] (last 40) }.
   Index: <data dir>/plus-index.json { v, sub: { id: acc }, cus: {...}, pay: { in_/pi_/ch_ id: acc }, acc: { acc: { sub, st, end, until, cancel, ll } } }
   (which account a Stripe object belongs to, and who shows the badge: memory, no account file read on a lookup).
   Logs: wallet-log.jsonl (k plus_pay, plus_reverse, plus_unreverse, plus_sub, plus_cancel, plus_resume, plus_failed, plus_second), pay-log.jsonl
   one line per paid month { sid: <invoice id>, pack: 'plus', item: 'plus', ec: 400, cents } (stats-server.js counts it as a sale).

   Routes:
     POST /api/pay/plus/checkout { back, consent, cgv } -> { v, url, sid }   409 plus_active | plus_off | cgv, 400 consent, 403 pay_closed, 503 wallet_loading
     POST /api/pay/plus/confirm  { sid }  -> { v, plus, ec }   409 unpaid while Stripe has not confirmed the first payment
     POST /api/pay/plus/cancel   {}       -> { v, ok, plus }   Stripe: cancel at the end of the paid month (« Résilier FRONT+ »)
     POST /api/pay/plus/resume   {}       -> { v, ok, plus }   before that end: undone (« Réactiver »)
     GET  /api/pay/plus/who?p=a,b         -> { v, pl: { pseudo: 1 } }   public, the active subscribers among those pseudos (badge)
   The wallet answers (GET /api/pay/wallet and every /api/pay/* wallet change) carry plus: view(w) (see view below). */

const fs = require('fs'), path = require('path');
const CAMO = require('./plus-camo.js');
let writeAtomic = null; try { ({ writeAtomic } = require('./account-store.js')); } catch { writeAtomic = null; }

const ACC_RE = /^[a-f0-9]{32}$/, SUB_RE = /^sub_[A-Za-z0-9]{6,120}$/, CUS_RE = /^cus_[A-Za-z0-9]{6,120}$/, IN_RE = /^in_[A-Za-z0-9]{6,120}$/;
const PI_RE = /^pi_[A-Za-z0-9]{6,120}$/, CH_RE = /^(ch|py)_[A-Za-z0-9]{6,120}$/, CS_RE = /^cs_(test|live)_[A-Za-z0-9]{10,200}$/;
const DAY = 864e5, GRACE = 36 * 36e5, LOCK = 14 * DAY, PER_MAX = 40, XP_PCT = 10;
const PROBE_RETRY = 30 * 60e3, PROBE_OK = 6 * 36e5, SWEEP = 10 * 60e3, SYNC_GAP = 60 * 60e3, LATE = 2 * 36e5, PEND = 25 * 60e3;
const DEF = Object.freeze({ cents: 499, instant: 400, daily: 20, days: 30 });
const RUNNING = new Set(['active', 'trialing', 'past_due', 'unpaid', 'incomplete']);
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const int = v => Math.max(0, Math.min(9e15, Math.floor(Number(v) || 0)));       // amounts and times (ms)
const idOf = v => (typeof v === 'string' ? v : isObj(v) && typeof v.id === 'string' ? v.id : '');
const PARIS = (() => { try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }); } catch { return null; } })();
/** Paris calendar day number of a moment (days since 1970-01-01): « a login day » is a day of the French calendar. */
function parisDay(t) {
  if (!PARIS) return Math.floor(t / DAY);
  const p = PARIS.formatToParts(new Date(t)), g = k => Number((p.find(x => x.type === k) || {}).value);
  return Math.round(Date.UTC(g('year'), g('month') - 1, g('day')) / DAY);
}

/* ---------- the record: pure functions on w.plus (also used by the admin page and the data export) ---------- */
const live = e => isObj(e) && (!e.rev || !!e.rev.back);
const pers = p => (isObj(p) && Array.isArray(p.per) ? p.per.filter(isObj) : []);
/** End of the last paid month that was not taken back (ms), 0 when none. */
const untilOf = p => pers(p).filter(live).reduce((m, e) => Math.max(m, int(e.to)), 0);
/** What the index keeps of a record (enough to know whether it shows FRONT+). ll: the latest month is not taken back. */
function summary(p) {
  const list = pers(p), last = list.reduce((a, e) => (!a || int(e.to) >= int(a.to) ? e : a), null);
  return { sub: p && p.sub || null, st: p && p.st || null, end: int(p && p.end), until: untilOf(p), cancel: !!(p && p.cancel), ll: last && live(last) ? 1 : 0 };
}
/** Active (badge, XP, « Actif »): inside a paid month, or a running renewal Stripe has not confirmed yet (36 h, not when cancelled or taken back). */
function activeOf(s, t) {
  if (!s || !s.until) return false;
  if (t < s.until) return true;
  return (s.st === 'active' || s.st === 'trialing') && !s.cancel && s.ll === 1 && t < s.until + GRACE;
}
/** FRONT+ Éclats received in the last 14 days (not giftable yet). */
const lockedEc = (w, t) => pers(w && w.plus).filter(e => live(e) && t >= int(e.at) && t - int(e.at) < LOCK).reduce((n, e) => n + int(e.ec) + int(e.d), 0);
/** The admin page and the export: a plain summary of an account's FRONT+. */
function adminView(w, t = Date.now()) {
  const p = isObj(w) && isObj(w.plus) ? w.plus : null; if (!p || (!p.sub && !pers(p).length)) return null;
  const s = summary(p);
  return { active: activeOf(s, t), st: p.st || null, sub: p.sub || null, cus: p.cus || null, until: s.until || null, end: int(p.end) || null, cancel: !!p.cancel, months: int(p.n), test: !!p.test,
    fail: isObj(p.fail) ? { at: int(p.fail.at), inv: String(p.fail.inv || '') } : null,
    per: pers(p).slice(-12).map(e => ({ inv: e.inv, at: int(e.at), from: int(e.from), to: int(e.to), ec: int(e.ec), daily: int(e.d), cents: int(e.cents), camo: e.camo || null, ...(e.rev ? { rev: e.rev.why, revAt: int(e.rev.at), back: !!e.rev.back } : null) })) };
}

/** The data export (account-server.js): the same summary, dates as ISO strings. */
function exportOf(w, t = Date.now()) {
  const v = adminView(w, t); if (!v) return null;
  const iso = x => (x ? new Date(x).toISOString() : null);
  return { active: v.active, status: v.st, subscription: v.sub, customer: v.cus, paid_until: iso(v.until), cancel_at_period_end: v.cancel, months: v.months, test: v.test,
    months_paid: v.per.map(e => ({ invoice: e.inv, paid_at: iso(e.at), from: iso(e.from), to: iso(e.to), eclats: e.ec, daily_eclats: e.daily, cents: e.cents, camo: e.camo, ...(e.rev ? { taken_back: e.rev, taken_back_at: iso(e.revAt), given_back: e.back } : null) })) };
}

/* ---------- Stripe objects ---------- */
const metaOf = o => (isObj(o) && isObj(o.metadata) ? o.metadata : {});
/** The subscription of an invoice, whatever the API version (subscription; parent.subscription_details.subscription; a line's). */
function subOf(inv) {
  if (!isObj(inv)) return '';
  let s = idOf(inv.subscription); if (SUB_RE.test(s)) return s;
  const pd = isObj(inv.parent) && isObj(inv.parent.subscription_details) ? inv.parent.subscription_details : null;
  s = pd ? idOf(pd.subscription) : ''; if (SUB_RE.test(s)) return s;
  for (const l of linesOf(inv)) { s = idOf(l.subscription) || (isObj(l.parent) && isObj(l.parent.subscription_item_details) ? idOf(l.parent.subscription_item_details.subscription) : ''); if (SUB_RE.test(s)) return s; }
  return '';
}
const linesOf = inv => (isObj(inv) && isObj(inv.lines) && Array.isArray(inv.lines.data) ? inv.lines.data.filter(isObj) : []);
/** The subscription's metadata as an invoice carries it (subscription_details, parent.subscription_details, or its subscription line). */
function invMeta(inv) {
  const c = [isObj(inv.subscription_details) ? inv.subscription_details.metadata : null, isObj(inv.parent) && isObj(inv.parent.subscription_details) ? inv.parent.subscription_details.metadata : null, ...linesOf(inv).map(l => l.metadata)];
  return c.find(m => isObj(m) && m.pack === 'plus' && ACC_RE.test(String(m.acc || ''))) || null;
}
/** The month an invoice pays: its subscription line's period (s -> ms). Falls back to 30 days from t. */
function periodOf(inv, t) {
  let from = 0, to = 0;
  for (const l of linesOf(inv)) if (isObj(l.period) && Number.isFinite(l.period.start) && Number.isFinite(l.period.end)) { const a = l.period.start * 1000, b = l.period.end * 1000; if (b > a) { from = from ? Math.min(from, a) : a; to = Math.max(to, b); } }
  if (!(to > from && to - from <= 45 * DAY)) { from = t; to = t + 30 * DAY; }
  return { from, to };
}
/** The payment of an invoice (older API: payment_intent, charge; newer: payments.data[].payment). */
function payIds(inv) {
  let pi = idOf(inv.payment_intent), ch = idOf(inv.charge);
  const pl = isObj(inv.payments) && Array.isArray(inv.payments.data) ? inv.payments.data : [];
  for (const x of pl) { const pm = isObj(x) && isObj(x.payment) ? x.payment : null; if (!pm) continue; if (!pi) pi = idOf(pm.payment_intent); if (!ch) ch = idOf(pm.charge); }
  return { pi: PI_RE.test(pi) ? pi : null, ch: CH_RE.test(ch) ? ch : null };
}
/** current_period_end of a subscription (older API: on the subscription; newer: on its items), ms. */
function subEnd(sub) {
  if (Number.isFinite(sub.current_period_end)) return sub.current_period_end * 1000;
  const it = isObj(sub.items) && Array.isArray(sub.items.data) ? sub.items.data : [];
  const e = it.map(x => (isObj(x) && Number.isFinite(x.current_period_end) ? x.current_period_end : 0)).reduce((a, b) => Math.max(a, b), 0);
  return e ? e * 1000 : 0;
}

/** api: { env, store, now, W (server wallet), stripe(method, path, params), mode, canPay(id), CGV_VERSION, shape, withSession, body, allowAcct, payLog(entry), tell(k, ...), hideKeys, mail?(kind, data) [mails] } */
function createPlus(api) {
  const { env, store, W, stripe, mode, canPay, CGV_VERSION, shape, withSession, body, allowAcct } = api;
  const now = api.now || Date.now, payLog = api.payLog || (() => {}), tell = api.tell || (() => {}), hideKeys = api.hideKeys || (s => String(s || ''));
  const mail = (kind, data) => { try { if (typeof api.mail === 'function') api.mail(kind, data); } catch (e) { console.error('[plus] mail', kind, e && e.message); } };       // [mails] pay-server.js -> mail-server.js; never blocks FRONT+
  const refOf = s => { try { return require('./mail-server.js').refOf(s); } catch { return ''; } };       // [mails] the order reference shown in the mails
  const SWITCH_OFF = String(env.FZ_PLUS || '').trim() === '0';       // the owner's switch: FZ_PLUS=0 keeps FRONT+ « Bientôt disponible »
  const conf = () => { const o = W && W.tables && W.tables.OF && W.tables.OF.OFFERS && W.tables.OF.OFFERS.PLUS; return isObj(o) && o.cents > 0 ? o : DEF; };
  const wlog = (entry) => { const f = store && store.dir ? path.join(store.dir, 'wallet-log.jsonl') : null; if (!f) return; const at = Number.isFinite(entry.at) ? entry.at : now(); fs.appendFile(f, JSON.stringify({ t: new Date(at).toISOString(), ...entry, at }) + '\n', e => { if (e) console.error('[plus] log', e.message); }); };

  /* ---------- the index (plus-index.json) ---------- */
  const idxFile = store && store.dir ? path.join(store.dir, 'plus-index.json') : null;
  let idx = { v: 1, sub: {}, cus: {}, pay: {}, acc: {} };
  if (idxFile && fs.existsSync(idxFile)) {
    try { const j = JSON.parse(fs.readFileSync(idxFile, 'utf8')); if (isObj(j) && j.v === 1) for (const k of ['sub', 'cus', 'pay', 'acc']) if (isObj(j[k])) idx[k] = j[k]; }
    catch (e) { try { fs.renameSync(idxFile, idxFile + '.damaged-' + Date.now()); } catch { /* left */ } console.error('[plus] plus-index.json unreadable, moved aside (the subscriptions still name their account)'); }
  }
  let saveT = null, chain = Promise.resolve();
  function saveIdx() {
    if (!idxFile || saveT) return;
    saveT = setTimeout(() => { saveT = null; const text = JSON.stringify(idx); chain = chain.then(() => (writeAtomic ? writeAtomic(idxFile, text) : fs.promises.writeFile(idxFile, text))).catch(e => console.error('[plus] index write', e.message)); }, 150);
    if (saveT.unref) saveT.unref();
  }
  function link(acc, ids) {
    if (!ACC_RE.test(String(acc || ''))) return;
    let ch = false; const put = (k, id) => { if (id && idx[k][id] !== acc) { idx[k][id] = acc; ch = true; } };
    if (SUB_RE.test(ids.sub || '')) put('sub', ids.sub); if (CUS_RE.test(ids.cus || '')) put('cus', ids.cus);
    for (const id of [ids.inv, ids.pi, ids.ch]) if (id && (IN_RE.test(id) || PI_RE.test(id) || CH_RE.test(id))) put('pay', id);
    if (ch) saveIdx();
  }
  function noteAcc(acc, p) { if (!ACC_RE.test(String(acc || '')) || !isObj(p)) return; idx.acc[acc] = summary(p); whoCache.at = 0; saveIdx(); }

  /* ---------- availability: the key's permissions, probed without side effect ---------- */
  let avail = { ok: false, why: SWITCH_OFF ? 'switch' : mode === 'off' ? 'off' : 'probing', at: 0 };
  let probing = null, probeT = null;
  const WHY = {
    off: 'no Stripe key (payments off)', switch: 'FZ_PLUS=0', key: 'the Stripe key is refused (401)',
    subs: 'the Stripe key lacks « Subscriptions: Write » (add it to the restricted key: Stripe > Developers > API keys)',
    invoices: 'the Stripe key lacks « Invoices: Read » (add it to the restricted key: Stripe > Developers > API keys)', net: 'Stripe could not be reached', wallet: 'the server wallet is not loaded',
  };
  async function probe() {
    if (SWITCH_OFF || mode === 'off') return avail;
    if (probing) return probing;
    probing = (async () => {
      let why = null;
      if (!W || !(await W.isReady(8000))) why = 'wallet';
      if (!why) { const r = await stripe('POST', '/subscriptions/sub_FZprobe0000000000000000'); why = r.status === 404 ? null : r.status === 401 ? 'key' : r.status === 403 ? 'subs' : 'net'; }
      if (!why) { const r = await stripe('GET', '/invoices?limit=1'); why = r.ok ? null : r.status === 401 ? 'key' : r.status === 403 ? 'invoices' : 'net'; }
      const was = avail;
      if (why === 'net' && was.ok) { avail = { ...was, at: now() }; return avail; }       // a passing network fault never closes a working FRONT+
      avail = { ok: !why, why: why || null, at: now() };
      if (avail.ok && !was.ok) console.log(`[plus] FRONT+ available (${mode}): Subscriptions write and Invoices read OK`);
      else if (!avail.ok && (was.ok || was.why !== why)) console.warn(`[plus] FRONT+ stays « Bientôt disponible »: ${WHY[why] || why}; packs are not affected; checked again every 30 minutes`);
      return avail;
    })().finally(() => { probing = null; });
    return probing;
  }
  function scheduleProbe(ms) { clearTimeout(probeT); probeT = setTimeout(() => { probe().then(a => scheduleProbe(a.ok ? PROBE_OK : PROBE_RETRY), () => scheduleProbe(PROBE_RETRY)); }, ms); if (probeT.unref) probeT.unref(); }
  if (!SWITCH_OFF && mode !== 'off') scheduleProbe(api.probeDelay != null ? api.probeDelay : 1500);
  else console.log(`[plus] FRONT+ off: ${WHY[avail.why]}`);

  /* ---------- the wallet's view, the daily claim (wallet-server.js usePlus) ---------- */
  function view(w) {
    const t = now(), P = conf(), p = isObj(w) && isObj(w.plus) ? w.plus : null;
    const base = { available: !!avail.ok, cents: P.cents, instant: P.instant, daily: P.daily, days: P.days, xp: XP_PCT };
    if (!p || (!p.sub && !pers(p).length)) return { ...base, sub: 0, active: false, canClaim: false, todayClaimed: false, daysLeft: 0 };
    const s = summary(p), active = activeOf(s, t), today = parisDay(t), cur = pers(p).find(e => e.inv === p.win) || null;
    if (ACC_RE.test(String(p.acc || '')) && avail.ok && SUB_RE.test(String(p.sub || '')) && RUNNING.has(p.st) && int(p.end) > 0 && t - int(p.end) > LATE && t - (synced.get(p.acc) || 0) > SYNC_GAP) { const a = p.acc; synced.set(a, t); setImmediate(() => { syncAcc(a, p.sub).catch(e => console.error('[plus] sync', e && e.message)); }); }       // the period ended and no renewal or end came: read it again from Stripe (answer seen at the next refresh)
    const inWin = !!cur && live(cur) && t < s.until && today >= int(p.start) && today < int(p.start) + P.days;
    const todayClaimed = today <= int(p.last), canClaim = inWin && int(p.claims) < P.days && !todayClaimed;
    const lastLive = pers(p).filter(live).slice(-1)[0] || null;
    return { ...base, sub: 1, active, until: s.until || 0, end: int(p.end), cancel: !!p.cancel, st: p.st || null, ended: p.st === 'canceled' || (!active && !!s.until && t >= s.until),
      todayClaimed, canClaim, inWin, daysLeft: inWin ? Math.max(0, int(p.start) + P.days - today - (todayClaimed ? 1 : 0)) : 0, day: inWin ? today - int(p.start) + 1 : 0,
      claims: inWin ? int(p.claims) : 0, got: cur && live(cur) ? int(cur.d) : 0, n: int(p.n), camo: lastLive ? lastLive.camo || null : null, lock: lockedEc(w, t), fail: isObj(p.fail) && p.st === 'past_due' ? 1 : 0,
      hist: pers(p).slice(-6).map(e => ({ at: int(e.at), to: int(e.to), cents: int(e.cents), ec: int(e.ec), d: int(e.d), test: !!e.test, camo: e.camo || null, ...(e.rev && !e.rev.back ? { rev: String(e.rev.why || '') } : null) })) };       // the account panel's « Mes achats »
  }
  function claim(w) {
    const p = isObj(w.plus) ? w.plus : null; if (!p || !pers(p).length) return { err: 'no_plus' };
    const t = now(), P = conf(), today = parisDay(t), cur = pers(p).find(e => e.inv === p.win);
    if (!cur || !live(cur) || !(t < untilOf(p))) return { err: 'plus_over' };       // outside a paid month (ended, unpaid renewal, taken back)
    if (!(today >= int(p.start) && today < int(p.start) + P.days) || int(p.claims) >= P.days) return { err: 'plus_over' };
    if (today <= int(p.last)) return { err: 'claimed' };
    p.last = today; p.claims = int(p.claims) + 1; p.got = int(p.got) + P.daily; cur.d = int(cur.d) + P.daily;
    return { key: 'plus:' + today, amount: P.daily };
  }
  const isCamo = id => CAMO.isCamo(id);
  const camoIds = () => CAMO.ids(now());
  if (W && typeof W.usePlus === 'function') W.usePlus({ view, claim, isCamo, camoIds });

  /* ---------- changes of the record (through the wallet's transaction: ledger, debt, log) ---------- */
  const normP = w => { if (!isObj(w.plus)) w.plus = {}; const p = w.plus; if (!Array.isArray(p.per)) p.per = []; return p; };
  /** A paid month (once per invoice). -> { out: { ok, entry } | { dup } | { second }, saved } | null */
  function grant(acc, inv, via, ids) {
    const t = now(), P = conf();
    return W.plusTx(acc, ({ rec, w, add, led, log }) => {
      const p = normP(w), subId = ids.sub;
      if (p.per.some(e => e.inv === inv.id)) return { out: { dup: true } };
      if (p.sub && subId && p.sub !== subId) {
        if (p.st !== 'canceled' && (activeOf(summary(p), t) || (RUNNING.has(p.st) && !(p.cancel && t >= int(p.end))))) return { out: { second: true } };
        p.sub = subId; p.st = 'active'; p.cancel = false; p.seen = 0; delete p.fail;       // a new subscription after the old one ended
      }
      const { from, to } = periodOf(inv, t), camo = CAMO.idAt(from || t), pay = payIds(inv);
      const e = { inv: inv.id, at: t, from, to, ec: P.instant, d: 0, cents: int(inv.amount_paid), test: !inv.livemode, ...(pay.pi ? { pi: pay.pi } : null), ...(pay.ch ? { ch: pay.ch } : null), camo, via };
      p.per.push(e); if (p.per.length > PER_MAX) p.per = p.per.slice(-PER_MAX);
      p.acc = rec.id; p.n = int(p.n) + 1; if (subId) p.sub = subId; if (ids.cus) p.cus = ids.cus; p.test = !inv.livemode;
      if (!p.st || p.st === 'incomplete' || p.st === 'past_due' || p.st === 'unpaid') p.st = 'active';
      if (p.st === 'active') delete p.fail;
      p.end = Math.max(int(p.end), to);
      p.start = parisDay(t); p.claims = 0; p.got = 0; p.win = inv.id;       // the 30 daily claims of THIS month (the day already claimed stays claimed)
      const paid = add(P.instant);
      if (!w.own.includes(camo)) w.own.push(camo);
      led('plus', P.instant, { r: String(inv.id).slice(0, 40), i: camo });
      log({ acc: rec.id, k: 'plus_pay', inv: inv.id, sub: p.sub, ec: P.instant, paid, cents: e.cents, test: e.test, camo, from, to, via, b: w.ec });
      return { dirty: true, out: { ok: true, entry: e, p } };
    });
  }
  /** A refund / chargeback of a month (why 'refund' | 'dispute'), or a dispute won (back). find: { inv, pi, ch }. */
  function revoke(acc, find, why, back) {
    const t = now();
    return W.plusTx(acc, ({ rec, w, add, led, log }) => {
      const p = isObj(w.plus) ? w.plus : null;
      const e = pers(p).find(x => (find.inv && x.inv === find.inv) || (find.pi && x.pi === find.pi) || (find.ch && x.ch === find.ch));
      if (!e) return { out: { err: 'not_found' } };
      if (back) {
        if (!e.rev || e.rev.why !== 'dispute' || e.rev.back) return { out: { ok: true, dup: true } };
        e.rev.back = t; const n = int(e.rev.ec), paid = n ? add(n) : 0;
        if (e.rev.camo && e.camo && !w.own.includes(e.camo)) w.own.push(e.camo);
        led('unrev', n, { r: String(e.inv).slice(0, 40), i: e.camo });
        log({ acc: rec.id, k: 'plus_unreverse', inv: e.inv, ec: n, paid, camo: e.rev.camo ? e.camo : null, b: w.ec, debt: w.debt });
        return { dirty: true, out: { ok: true, given: n, p } };
      }
      if (e.rev) return { out: { ok: true, dup: true } };
      const take = int(e.ec) + int(e.d), fromBal = Math.min(w.ec, take);
      w.ec -= fromBal; w.debt = int(w.debt) + (take - fromBal);
      const camoGone = !!e.camo && !pers(p).some(x => x !== e && live(x) && x.camo === e.camo);
      if (camoGone) w.own = w.own.filter(x => x !== e.camo);
      e.rev = { at: t, why, ec: take, camo: camoGone };
      led('rev', -take, { r: String(e.inv).slice(0, 40), i: e.camo });
      log({ acc: rec.id, k: 'plus_reverse', why, inv: e.inv, ec: take, fromBal, debt: w.debt, camo: camoGone ? e.camo : null, b: w.ec });
      return { dirty: true, out: { ok: true, taken: take, debt: w.debt, p } };
    });
  }
  /** A subscription's state (event or a fresh read): status, cancel at period end, period end. at: time of that state. */
  function applySub(acc, sub, at, deleted) {
    const r = W.plusTx(acc, ({ rec, w, log }) => {
      const p = normP(w), t = now();
      if (p.sub && p.sub !== sub.id) {
        if (p.st !== 'canceled' && (activeOf(summary(p), t) || (RUNNING.has(p.st) && !(p.cancel && t >= int(p.end))))) return { out: deleted || sub.status === 'canceled' ? { old: true } : { second: true } };
        if (deleted || sub.status === 'canceled' || sub.status === 'incomplete_expired') return { out: { old: true } };       // an old one ending: nothing to do
        p.sub = sub.id; p.seen = 0; p.cancel = false; delete p.fail;
      }
      if (p.seen && at + 2000 < p.seen) return { out: { old: true } };
      if (p.st === 'canceled' && p.sub === sub.id && !deleted && sub.status !== 'canceled') return { out: { old: true } };       // a cancelled subscription never comes back
      const st = deleted ? 'canceled' : String(sub.status || '').slice(0, 24) || p.st || null, cancel = !deleted && (!!sub.cancel_at_period_end || !!sub.cancel_at), end = subEnd(sub) || int(p.end);
      const changed = p.sub !== sub.id || p.st !== st || !!p.cancel !== cancel || int(p.end) !== end;
      const was = { sub: p.sub, st: p.st, cancel: !!p.cancel };       // [mails] the state before, for the cancellation / end mails
      p.acc = rec.id; p.sub = sub.id; const cus = idOf(sub.customer); if (CUS_RE.test(cus)) p.cus = cus;
      p.st = st; p.cancel = cancel; p.end = end; p.seen = Math.max(int(p.seen), at); p.test = !sub.livemode;
      if (st === 'active') delete p.fail;
      if (deleted) p.endedAt = at;
      if (changed) log({ acc: rec.id, k: 'plus_sub', sub: sub.id, st, cancel, end, at });
      return { dirty: true, out: { ok: true, changed, p, was } };
    });
    mailSub(acc, r);       // [mails]
    return r;
  }
  /** [mails] Cancellation confirmed, subscription ended: one mail each (mail-server.js keys: subscription + end date / subscription). */
  function mailSub(acc, r) {
    const o = r && r.out; if (!o || !o.ok || !o.changed || !o.was || !o.p) return;
    const p = o.p, was = o.was; if (!p.sub || was.sub !== p.sub) return;
    if (p.st === 'canceled' && was.st !== 'canceled' && ['active', 'past_due', 'unpaid', 'trialing'].includes(was.st)) mail('plus_end', { acc, key: p.sub, end: int(p.endedAt) || now() });
    else if (p.cancel && !was.cancel && p.st !== 'canceled' && int(p.end) > now()) mail('plus_cancel', { acc, key: p.sub + ':' + int(p.end), end: int(p.end) });
  }

  /* ---------- whose is it ---------- */
  /** -> { acc } | null (not a FRONT+ subscription) | { retry } */
  async function accOfSub(subId, hint) {
    if (!SUB_RE.test(subId || '')) return null;
    if (idx.sub[subId]) return { acc: idx.sub[subId] };
    const r = await stripe('GET', '/subscriptions/' + encodeURIComponent(subId));
    if (r.status === 404) return null;
    if (!r.ok) return r.status === 403 ? (hint ? { acc: hint } : null) : { retry: true };
    const md = metaOf(r.j);
    if (md.pack === 'plus' && ACC_RE.test(String(md.acc || ''))) { link(md.acc, { sub: subId, cus: idOf(r.j.customer) }); return { acc: md.acc }; }
    return null;
  }
  async function accOfInvoice(inv, subId, hint) {
    const md = invMeta(inv); if (md) return { acc: md.acc };
    if (idx.sub[subId]) return { acc: idx.sub[subId] };
    return accOfSub(subId, hint);
  }

  /* ---------- Stripe -> server ---------- */
  const handles = (type, obj) => typeof type === 'string' && (type.startsWith('invoice.') || type.startsWith('customer.subscription.') || ((type === 'checkout.session.completed' || type === 'checkout.session.async_payment_succeeded') && isObj(obj) && obj.mode === 'subscription'));
  const second = new Set();
  /** A second subscription for an account that has one running: cancelled at once at Stripe, logged for a refund by hand. */
  async function cancelSecond(acc, subId, invId) {
    if (second.has(subId)) return; second.add(subId);
    const r = await stripe('DELETE', '/subscriptions/' + encodeURIComponent(subId));
    console.warn(`[plus] a SECOND FRONT+ subscription for one account (${acc}): ${r.ok || r.status === 404 ? 'cancelled at once' : 'could NOT be cancelled (' + r.status + '), cancel it in Stripe'}; refund its payment by hand${invId ? ' (invoice ' + invId + ')' : ''}`);
    wlog({ acc, k: 'plus_second', sub: subId, inv: invId || null, cancelled: !!(r.ok || r.status === 404) });
  }
  /** The account is being deleted (account-server.js DELETE /api/account): its running subscription ends at Stripe NOW (no further payment; the
      month started is not refunded, CGV). Never blocks the deletion: a failure is one clear line for a cancellation by hand. -> 'none' | 'ended' | 'failed' */
  async function onDelete(acc) {
    const p = plusOf(acc); if (!p || !SUB_RE.test(String(p.sub || '')) || p.st === 'canceled') return 'none';
    const subId = p.sub, r = await stripe('DELETE', '/subscriptions/' + encodeURIComponent(subId));
    const ok = r.ok || r.status === 404;
    if (ok) console.log(`[plus] account deleted: its FRONT+ subscription ended at Stripe (${mode})`);
    else console.error(`[plus] account deleted but its FRONT+ subscription ${subId} could NOT be ended (${r.status}): cancel it by hand in Stripe`);
    wlog({ acc, k: 'plus_delete', sub: subId, ended: ok });
    delete idx.acc[acc]; whoCache.at = 0; saveIdx();
    return ok ? 'ended' : 'failed';
  }
  /** A paid invoice -> 200 | 500 (Stripe or the wallet not ready: Stripe sends it again). */
  async function onInvoicePaid(inv, via, hint) {
    if (!isObj(inv) || !IN_RE.test(String(inv.id || ''))) return 200;
    if (inv.status && inv.status !== 'paid') return 200;
    if (!!inv.livemode !== (mode === 'live')) return 200;
    const subId = subOf(inv); if (!subId) return 200;       // not a subscription's invoice
    const who = await accOfInvoice(inv, subId, hint);
    if (!who) return 200; if (who.retry) return 500;
    const P = conf();
    if (String(inv.currency || '').toLowerCase() !== 'eur' || !(int(inv.amount_paid) >= P.cents)) { console.warn('[plus] a paid FRONT+ invoice below the price, nothing given (see it by hand):', inv.id, inv.amount_paid, inv.currency); return 200; }
    if (!store.get(who.acc)) { console.warn('[plus] a paid FRONT+ invoice for an account that no longer exists:', inv.id); return 200; }
    const cus = idOf(inv.customer), r = grant(who.acc, inv, via, { sub: subId, cus: CUS_RE.test(cus) ? cus : null });
    if (!r) return 500;
    await r.saved;
    if (r.out.second) { await cancelSecond(who.acc, subId, inv.id); return 200; }
    const pay = payIds(inv); link(who.acc, { sub: subId, cus, inv: inv.id, ...pay });
    if (r.out.ok) {
      noteAcc(who.acc, r.out.p);
      const e = r.out.entry;
      payLog({ at: e.at, acc: who.acc, sid: inv.id, pack: 'plus', item: 'plus', ec: e.ec, cents: e.cents, test: e.test, via });
      tell('sale', { acc: who.acc, sid: inv.id, pi: pay.pi || undefined, at: e.at, cents: e.cents, test: e.test });       // [ventes] (an invoice id: its tab lists Checkout Sessions only today)
      console.log(`[plus] +${e.ec} Éclats and ${e.camo}: a FRONT+ month paid (${mode}) via ${via}`);
      { const p = r.out.p || {}, md = invMeta(inv) || {}, first = inv.billing_reason ? inv.billing_reason === 'subscription_create' : !(Array.isArray(p.per) && p.per.length > 1);       // [mails] activated / renewed
        mail(first ? 'plus_on' : 'plus_renew', { acc: who.acc, key: inv.id, email: typeof inv.customer_email === 'string' ? inv.customer_email : null, cents: e.cents, at: e.at, from: e.from, to: e.to, next: !p.cancel && int(p.end) > e.at ? int(p.end) : 0, camoId: e.camo, ref: refOf(inv.id), sref: pay.pi || inv.id, cgv: md.cgv || CGV_VERSION, consentAt: Date.parse(md.consent_at) || e.at }); }
    }
    return 200;
  }
  /** A completed Checkout Session in subscription mode: links the subscription to its account, grants the first month when its invoice is paid. */
  async function onSession(cs, via) {
    if (!isObj(cs) || cs.mode !== 'subscription') return 200;
    const md = metaOf(cs), acc = String(cs.client_reference_id || '');
    if (md.pack !== 'plus' || md.acc !== acc || !ACC_RE.test(acc)) { console.warn('[plus] a subscription Checkout Session that is not FRONT+ (ignored):', cs.id); return 200; }
    if (!!cs.livemode !== (mode === 'live') || (CS_RE.test(String(cs.id || '')) && CS_RE.exec(cs.id)[1] !== mode)) return 200;
    if (cs.status !== 'complete') return 200;
    const subId = idOf(cs.subscription), cus = idOf(cs.customer);
    link(acc, { sub: subId, cus });
    const r0 = W.plusTx(acc, ({ w }) => { const p = normP(w); if (!p.cs) { p.cs = String(cs.id).slice(0, 220); return { dirty: true }; } return {}; }); if (r0) await r0.saved;
    if (isObj(cs.subscription) && SUB_RE.test(subId)) { const a = applySub(acc, cs.subscription, now(), false); if (a) { await a.saved; if (a.out && a.out.second) await cancelSecond(acc, subId, idOf(cs.invoice)); else if (a.out && a.out.p) noteAcc(acc, a.out.p); } }
    if (cs.payment_status !== 'paid') return 200;
    let inv = isObj(cs.invoice) ? cs.invoice : null; const invId = idOf(cs.invoice);
    if (!inv && IN_RE.test(invId)) { const g = await stripe('GET', '/invoices/' + encodeURIComponent(invId)); if (g.ok) inv = g.j; else if (g.status !== 404 && g.status !== 403) return 500; }
    return inv ? onInvoicePaid(inv, via, acc) : 200;       // without Invoices read: invoice.paid will grant it
  }
  async function onSubEvent(sub, at, deleted) {
    if (!isObj(sub) || !SUB_RE.test(String(sub.id || ''))) return 200;
    if (sub.livemode !== undefined && !!sub.livemode !== (mode === 'live')) return 200;
    const md = metaOf(sub);
    let acc = md.pack === 'plus' && ACC_RE.test(String(md.acc || '')) ? md.acc : idx.sub[sub.id] || null;
    if (!acc) return 200;       // not FRONT+
    if (!store.get(acc)) return 200;
    link(acc, { sub: sub.id, cus: idOf(sub.customer) });
    const r = applySub(acc, sub, at, deleted); if (!r) return 500;
    await r.saved;
    if (r.out.second) { await cancelSecond(acc, sub.id, null); return 200; }
    if (r.out.p) noteAcc(acc, r.out.p);
    if (r.out.changed) console.log(`[plus] subscription ${deleted ? 'ended' : r.out.p.cancel ? 'set to end at its period end' : 'state: ' + r.out.p.st} (${mode})`);
    return 200;
  }
  async function onInvoiceFailed(inv, at) {
    if (!isObj(inv) || !IN_RE.test(String(inv.id || ''))) return 200;
    if (!!inv.livemode !== (mode === 'live')) return 200;
    const subId = subOf(inv); if (!subId) return 200;
    const who = await accOfInvoice(inv, subId, null); if (!who) return 200; if (who.retry) return 500;
    const r = W.plusTx(who.acc, ({ rec, w, log }) => {
      const p = normP(w); if (p.sub && p.sub !== subId) return {};
      if (p.seen && at + 2000 < p.seen) return {};
      if (p.st === 'canceled') return {};
      p.sub = subId; p.st = 'past_due'; p.fail = { at, inv: inv.id }; p.seen = Math.max(int(p.seen), at);
      log({ acc: rec.id, k: 'plus_failed', inv: inv.id, sub: subId });
      return { dirty: true, out: { p } };
    });
    if (!r) return 500; await r.saved;
    if (r.out && r.out.p) noteAcc(who.acc, r.out.p);
    console.warn(`[plus] a FRONT+ renewal payment failed (${mode}): no Éclats until Stripe gets paid (it retries)`);
    return 200;
  }
  /** One verified webhook event (pay-server.js checked its signature and mode). -> HTTP code for Stripe. */
  async function event(ev) {
    const type = ev && ev.type, obj = ev && ev.data && ev.data.object, at = Number.isFinite(ev && ev.created) ? ev.created * 1000 : now();
    if (!W || !(await W.isReady())) return 500;
    if (type === 'checkout.session.completed' || type === 'checkout.session.async_payment_succeeded') return onSession(obj, 'webhook');
    if (type === 'invoice.paid' || type === 'invoice.payment_succeeded') return onInvoicePaid(obj, 'webhook', null);
    if (type === 'invoice.payment_failed') return onInvoiceFailed(obj, at);
    if (type === 'customer.subscription.deleted') return onSubEvent(obj, at, true);
    if (type === 'customer.subscription.updated' || type === 'customer.subscription.created' || type === 'customer.subscription.resumed' || type === 'customer.subscription.paused') return onSubEvent(obj, at, false);
    return 200;
  }
  /** A refund or a dispute (pay-server.js reversal, for a charge that carries no pack metadata). -> 200 | 500 | null (not a FRONT+ payment). */
  async function reversal(type, obj) {
    if (!isObj(obj)) return null;
    const why = type === 'charge.refunded' ? 'refund' : 'dispute', back = type === 'charge.dispute.closed';
    const pi = PI_RE.test(idOf(obj.payment_intent)) ? idOf(obj.payment_intent) : null, ch = type === 'charge.refunded' ? (CH_RE.test(String(obj.id || '')) ? obj.id : null) : CH_RE.test(idOf(obj.charge)) ? idOf(obj.charge) : null;
    let inv = IN_RE.test(idOf(obj.invoice)) ? idOf(obj.invoice) : null;
    let acc = (pi && idx.pay[pi]) || (ch && idx.pay[ch]) || (inv && idx.pay[inv]) || null;
    if (!acc) {
      if (!inv && pi) {
        const r = await stripe('GET', '/payment_intents/' + encodeURIComponent(pi));
        if (!r.ok) return r.status === 404 || r.status === 403 ? null : 500;
        if (ACC_RE.test(String(metaOf(r.j).acc || ''))) return null;       // a pack or the commission: pay-server.js
        if (IN_RE.test(idOf(r.j.invoice))) inv = idOf(r.j.invoice);
        else {
          const q = await stripe('GET', '/invoice_payments?limit=1&payment%5Btype%5D=payment_intent&payment%5Bpayment_intent%5D=' + encodeURIComponent(pi));
          if (q.ok && Array.isArray(q.j.data) && q.j.data[0] && IN_RE.test(idOf(q.j.data[0].invoice))) inv = idOf(q.j.data[0].invoice);
          else if (!q.ok && q.status >= 500) return 500;
        }
      }
      if (!inv) return null;
      if (idx.pay[inv]) acc = idx.pay[inv];
      else {
        const g = await stripe('GET', '/invoices/' + encodeURIComponent(inv));
        if (!g.ok) return g.status === 404 || g.status === 403 ? null : 500;
        const subId = subOf(g.j); if (!subId) return null;
        const who = await accOfInvoice(g.j, subId, null); if (!who) return null; if (who.retry) return 500;
        acc = who.acc;
      }
    }
    if (!acc || !store.get(acc)) return null;
    const r = revoke(acc, { inv, pi, ch }, why, back); if (!r) return 500;
    await r.saved;
    if (r.out.err) { console.warn('[plus]', why, 'of a FRONT+ payment that gave nothing (no month found):', obj.id); return 200; }
    if (r.out.p) noteAcc(acc, r.out.p);
    if (!r.out.dup) console.log(`[plus] ${back ? 'dispute won: a FRONT+ month given back' : why + ': a FRONT+ month taken back (' + r.out.taken + ' Éclats and its camo)'} (${mode})${why === 'dispute' && !back ? '; consider cancelling that subscription in Stripe' : ''}`);
    if (!r.out.dup && why === 'refund' && !back) {       // [mails] refunds only (a dispute is the bank's business)
      const ent = r.out.p && Array.isArray(r.out.p.per) ? r.out.p.per.find(x => isObj(x) && ((inv && x.inv === inv) || (pi && x.pi === pi) || (ch && x.ch === ch))) : null, invId = inv || (ent && ent.inv) || null;
      mail('refund', { acc, key: invId || pi || ch, email: (isObj(obj.billing_details) && obj.billing_details.email) || obj.receipt_email || null, what: 'plus', cents: int(obj.amount_refunded), at: now(), taken: int(r.out.taken), debt: int(r.out.debt), ref: refOf(invId || pi || ch), sref: pi || invId || ch });
    }
    return 200;
  }

  /* ---------- safety net: a subscription whose period ended is read again (renewal or end missed by the webhook) ---------- */
  const synced = new Map();
  async function syncAcc(acc, subId) {
    const s = { sub: subId || (idx.acc[acc] || {}).sub }; if (!SUB_RE.test(String(s.sub || ''))) return;
    synced.set(acc, now());
    const r = await stripe('GET', '/subscriptions/' + encodeURIComponent(s.sub) + '?expand%5B%5D=latest_invoice');
    if (r.status === 404) { const a = applySub(acc, { id: s.sub, status: 'canceled', livemode: mode === 'live' }, now(), true); if (a) { await a.saved; if (a.out && a.out.p) noteAcc(acc, a.out.p); } return; }
    if (!r.ok || !isObj(r.j)) return;
    const done = r.j.status === 'canceled' || r.j.status === 'incomplete_expired';
    const a = applySub(acc, r.j, now(), done); if (a) { await a.saved; if (a.out && a.out.p) noteAcc(acc, a.out.p); }
    const li = r.j.latest_invoice; if (isObj(li) && li.status === 'paid') await onInvoicePaid(li, 'sync', acc);
  }
  async function sweep() {
    if (!avail.ok || !W || !W.on) return;
    const t = now();
    for (const [acc, s] of Object.entries(idx.acc)) {
      if (!isObj(s) || s.st === 'canceled' || !RUNNING.has(s.st) || !(s.end > 0) || t - s.end < LATE) continue;
      if (t - (synced.get(acc) || 0) < SYNC_GAP) continue;
      try { await syncAcc(acc); } catch (e) { console.error('[plus] sync', e && e.message); }
    }
  }
  const sweepT = setInterval(() => { sweep().catch(() => {}); }, SWEEP); if (sweepT.unref) sweepT.unref();

  /* ---------- routes ---------- */
  const pend = new Map();       // acc -> { sid, url, at }: a click again within 25 minutes gets the same Stripe page (never two subscriptions from a double click)
  function recOf(id) { const rec = store.get(id); return rec && isObj(rec.wallet) && rec.wallet.v === 2 ? rec : null; }
  const plusOf = id => { const rec = recOf(id); return rec && isObj(rec.wallet.plus) ? rec.wallet.plus : null; };
  /** The account's view, migrated first (wallet view). */
  async function viewOf(id) { const v = W ? await W.view(id) : { srv: 0 }; return { plus: v.plus || view({}), ec: v.ec, srv: v.srv }; }

  const checkout = ctx => withSession(ctx, async (s, extra) => {
    if (!allowAcct(s.id)) { ctx.req.resume(); return ctx.end(429, { v: 1, err: 'rate_limited', ...extra }, { 'Retry-After': '3' }); }
    const b = await body(ctx, 2048); if (b === null) return;
    const bad = shape(b, ['back'], ['consent', 'cgv']); if (bad) return ctx.end(400, { v: 1, err: 'schema', path: bad, ...extra });
    if (!canPay(s.id)) return ctx.end(403, { v: 1, err: 'pay_closed', mode, ...extra });
    if (!avail.ok) return ctx.end(409, { v: 1, err: 'plus_off', ...extra });
    const origin = String(ctx.req.headers.origin || '');
    let back = null; try { back = typeof b.back === 'string' && b.back.length <= 400 ? new URL(b.back) : null; } catch { back = null; }
    if (!back || !/^https?:$/.test(back.protocol) || !origin || back.origin !== origin) return ctx.end(400, { v: 1, err: 'schema', path: 'back', ...extra });
    if (b.consent !== true) return ctx.end(400, { v: 1, err: 'consent', cgv: CGV_VERSION, ...extra });       // the box was not ticked: no payment page
    if (b.cgv !== CGV_VERSION) return ctx.end(409, { v: 1, err: 'cgv', cgv: CGV_VERSION, ...extra });
    if (!W || !(await W.isReady())) return ctx.end(503, { v: 1, err: 'wallet_loading', ...extra });
    await W.view(s.id);       // migrated first
    const p = plusOf(s.id), t = now();
    if (p && p.st !== 'canceled' && (activeOf(summary(p), t) || (p.sub && RUNNING.has(p.st) && !(p.cancel && t >= int(p.end))))) return ctx.end(409, { v: 1, err: 'plus_active', cancel: !!p.cancel, ...extra });       // one FRONT+ per account (« Réactiver » for a cancelled one)
    const old = pend.get(s.id); if (old && t - old.at < PEND) return ctx.end(200, { v: 1, url: old.url, sid: old.sid, again: true, ...extra });
    back.hash = ''; back.searchParams.delete('pay'); back.searchParams.delete('sid'); back.searchParams.delete('pk');
    const ret = back.href + (back.search ? '&' : '?'), P = conf(), consentAt = t;
    const md = { acc: s.id, pack: 'plus', item: 'plus', cents: P.cents, ec: P.instant, cgv: CGV_VERSION, consent_at: new Date(consentAt).toISOString() };
    const r = await stripe('POST', '/checkout/sessions', {
      mode: 'subscription', client_reference_id: s.id, locale: 'auto', expires_at: Math.floor(t / 1000) + 31 * 60,
      line_items: [{ quantity: 1, price_data: { currency: 'eur', unit_amount: P.cents, recurring: { interval: 'month', interval_count: 1 }, product_data: { name: 'FRONT+', description: `FRONT ZÉRO · abonnement mensuel : ${P.instant} Éclats à chaque mois payé, +${P.daily} Éclats par jour de connexion pendant ${P.days} jours, le camouflage du mois, le badge FRONT+ et +10 % d’XP` } } }],
      metadata: md, subscription_data: { metadata: md, description: 'FRONT ZÉRO · FRONT+' },
      custom_text: { submit: { message: `Abonnement de ${(P.cents / 100).toFixed(2).replace('.', ',')} € par mois, renouvelé automatiquement chaque mois jusqu’à ta résiliation. Tu peux résilier à tout moment depuis le jeu (Mon compte › Résilier FRONT+) : le mois en cours reste actif jusqu’à sa fin et n’est pas remboursé. Le contenu de chaque mois est livré tout de suite : en payant, tu demandes cette livraison immédiate et tu renonces à ton droit de rétractation.` } },
      success_url: ret + 'pay=ok&pk=plus&sid={CHECKOUT_SESSION_ID}', cancel_url: ret + 'pay=cancel',
    });
    if (!r.ok || !r.j.url || !CS_RE.test(String(r.j.id || ''))) { console.error('[plus] checkout refused by Stripe:', r.status, hideKeys(r.j && r.j.error && r.j.error.message)); if (r.status === 403) probe().catch(() => {}); return ctx.end(502, { v: 1, err: 'stripe', ...extra }); }
    const c = W.consent(s.id, { sid: r.j.id, at: consentAt, cgv: CGV_VERSION, pack: 'plus' }); if (c && c.saved) await c.saved;       // the consent (with the subscription wording), kept with this session
    pend.set(s.id, { sid: r.j.id, url: r.j.url, at: t });
    ctx.end(200, { v: 1, url: r.j.url, sid: r.j.id, ...extra });
  });

  const confirm = ctx => withSession(ctx, async (s, extra) => {
    if (!allowAcct(s.id)) { ctx.req.resume(); return ctx.end(429, { v: 1, err: 'rate_limited', ...extra }, { 'Retry-After': '3' }); }
    const b = await body(ctx, 1024); if (b === null) return;
    const bad = shape(b, ['sid']); if (bad) return ctx.end(400, { v: 1, err: 'schema', path: bad, ...extra });
    if (typeof b.sid !== 'string' || !CS_RE.test(b.sid)) return ctx.end(400, { v: 1, err: 'schema', path: 'sid', ...extra });
    if (mode === 'off') return ctx.end(403, { v: 1, err: 'pay_closed', mode, ...extra });
    if (CS_RE.exec(b.sid)[1] !== mode) return ctx.end(409, { v: 1, err: 'mode', mode, ...extra });
    if (!W || !(await W.isReady())) return ctx.end(503, { v: 1, err: 'wallet_loading', ...extra });
    const r = await stripe('GET', '/checkout/sessions/' + encodeURIComponent(b.sid) + '?expand%5B%5D=invoice&expand%5B%5D=subscription');
    if (r.status === 404) return ctx.end(404, { v: 1, err: 'not_found', ...extra });
    if (!r.ok) return ctx.end(502, { v: 1, err: 'stripe', ...extra });
    if (String(r.j.client_reference_id || '') !== s.id) return ctx.end(403, { v: 1, err: 'not_yours', ...extra });
    if (r.j.mode !== 'subscription' || metaOf(r.j).pack !== 'plus') return ctx.end(409, { v: 1, err: 'mismatch', ...extra });
    if (r.j.status !== 'complete' || r.j.payment_status !== 'paid') return ctx.end(409, { v: 1, err: 'unpaid', status: r.j.payment_status || null, ...extra });
    const code = await onSession(r.j, 'confirm');
    if (code !== 200) return ctx.end(503, { v: 1, err: 'retry', ...extra });
    pend.delete(s.id);
    const v = await viewOf(s.id);
    ctx.end(200, { v: 1, plus: v.plus, ec: v.ec, ...extra });
  });

  /** « Résilier FRONT+ » (on: true) / « Réactiver » (on: false): Stripe cancel_at_period_end, the paid month stays. */
  const setCancel = on => ctx => withSession(ctx, async (s, extra) => {
    if (!allowAcct(s.id)) { ctx.req.resume(); return ctx.end(429, { v: 1, err: 'rate_limited', ...extra }, { 'Retry-After': '3' }); }
    const b = await body(ctx, 256); if (b === null) return;
    const bad = shape(b, [], []); if (bad) return ctx.end(400, { v: 1, err: 'schema', path: bad, ...extra });
    if (!W || !(await W.isReady())) return ctx.end(503, { v: 1, err: 'wallet_loading', ...extra });
    await W.view(s.id);
    const p = plusOf(s.id), t = now();
    if (!p || !SUB_RE.test(String(p.sub || '')) || p.st === 'canceled') return ctx.end(409, { v: 1, err: 'no_sub', ...extra });
    if (!on && !(p.cancel && t < int(p.end))) { const v = await viewOf(s.id); return ctx.end(p.cancel ? 409 : 200, { v: 1, ok: !p.cancel, err: p.cancel ? 'ended' : undefined, already: !p.cancel, plus: v.plus, ...extra }); }
    if (on && p.cancel) { const v = await viewOf(s.id); return ctx.end(200, { v: 1, ok: true, already: true, plus: v.plus, ...extra }); }
    const r = await stripe('POST', '/subscriptions/' + encodeURIComponent(p.sub), { cancel_at_period_end: on ? 'true' : 'false' });
    if (!r.ok || !isObj(r.j) || r.j.id !== p.sub) {
      console.error(`[plus] ${on ? 'cancel' : 'resume'} refused by Stripe:`, r.status, hideKeys(r.j && r.j.error && r.j.error.message));
      if (r.status === 404) { const a = applySub(s.id, { id: p.sub, status: 'canceled', livemode: mode === 'live' }, now(), true); if (a) await a.saved; }
      return ctx.end(502, { v: 1, err: 'stripe', ...extra });
    }
    const a = applySub(s.id, r.j, now(), r.j.status === 'canceled'); if (a) { await a.saved; if (a.out && a.out.p) noteAcc(s.id, a.out.p); }
    wlog({ acc: s.id, k: on ? 'plus_cancel' : 'plus_resume', sub: p.sub, end: subEnd(r.j) || int(p.end), by: 'player' });
    console.log(`[plus] FRONT+ ${on ? 'cancelled by the player (active until its period end)' : 'resumed by the player'} (${mode})`);
    const v = await viewOf(s.id);
    ctx.end(200, { v: 1, ok: true, plus: v.plus, ...extra });
  });

  /* who shows the badge (public, memory only) */
  const PSEUDO_RE = /^[A-Za-z0-9_-]{3,16}$/;
  const whoCache = { at: 0, set: new Set() };
  function activeNames() {
    const t = now(); if (t - whoCache.at < 30e3) return whoCache.set;
    const set = new Set();
    for (const [acc, s] of Object.entries(idx.acc)) { if (!activeOf(s, t)) continue; const m = store.metaOf ? store.metaOf(acc) : null; if (m && m.pseudo && !m.ban) set.add(String(m.pseudo).toLowerCase()); }
    whoCache.at = t; whoCache.set = set; return set;
  }
  const who = ctx => {
    ctx.req.resume();
    const raw = String(ctx.u.searchParams.get('p') || ''), list = raw ? raw.split(',') : [];
    if (!list.length || list.length > 24 || raw.length > 24 * 17 || !list.every(p => PSEUDO_RE.test(p))) return ctx.end(400, { v: 1, err: 'schema', path: 'p' });
    const set = activeNames(), pl = {}; for (const n of new Set(list)) if (set.has(n.toLowerCase())) pl[n] = 1;
    return ctx.end(200, { v: 1, pl });
  };

  const routes = {
    'POST /api/pay/plus/checkout': ['write', checkout], 'POST /api/pay/plus/confirm': ['write', confirm],
    'POST /api/pay/plus/cancel': ['write', setCancel(true)], 'POST /api/pay/plus/resume': ['write', setCancel(false)],
    'GET /api/pay/plus/who': ['read', who],
  };
  return {
    routes, handles, event, reversal, view, claim, probe, sweep, syncAcc, onDelete, get available() { return !!avail.ok; }, get why() { return avail.why; },
    index: () => idx, flush: () => chain, parisDay,
  };
}

module.exports = { createPlus, adminView, exportOf, summary, activeOf, untilOf, lockedEc, parisDay, subOf, periodOf, payIds, subEnd, XP_PCT };
