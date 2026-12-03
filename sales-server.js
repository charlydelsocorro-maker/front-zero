'use strict';
/* FRONT ZÉRO — [ventes] ADMIN › VENTES, server side: every sale paid in euros (Éclats packs, the officer's commission), its Stripe fee, an URSSAF
   estimate, the owner's « portefeuille » (totals for today, this month, this year, since the start) and a CSV for the accountant.
   Required by account-server.js after pay-server.js; without this file there is no tab and nothing else changes.
   OWNERS ONLY (FZ_ADMINS): a named admin gets 403 owner_only, anyone else the admin gate's 403 forbidden. Nothing sent by a page is trusted:
   every figure is computed here.
   Read, never written: <data dir>/pay-log.jsonl (one line per sale: { t, at, acc, sid, pack, item?, ec, cents, test, via }), <data dir>/wallet-log.jsonl
   (refunds and disputes: k 'reverse' { why: 'refund' | 'dispute', sid }, k 'unreverse' { sid } = a dispute won) and the accounts' wallets
   (rec.wallet.bought[].pi: the PaymentIntent of a sale). Both logs are read incrementally (only the bytes added since the last read).
   [front-plus] A paid FRONT+ month is a sale too: its pay-log line has the invoice id as sid (in_…, pack 'plus'), its refund / dispute lines in
   wallet-log are k 'plus_reverse' / 'plus_unreverse' { inv }, its PaymentIntent is in rec.wallet.plus.per[] (or comes with hooks.sale).
   Written here (atomic): <data dir>/sales-fees.json, a cache: per sale { pi, ch, fee, real, pm, refunded, refAt, chk, next, fails, gone }, the facts the
   signed webhook gave per payment (ev: refunds, disputes with their fee) and the key's permission state (perm); <data dir>/sales-settings.json: the
   URSSAF rates the owner sets in the tab ({ v, urssaf: % | null, vl: %, at, by }), each change logged in admin-log.jsonl (action 'sales_rate';
   admin-server.js shows those lines to owners only).
   Stripe fees. The real fee is in the charge's balance transaction: GET /v1/payment_intents/:pi?expand[]=latest_charge.balance_transaction. The live
   key is RESTRICTED (Checkout Sessions write, PaymentIntents read, Charges and Refunds read): balance transactions need one more read permission.
   Without it Stripe answers 403: the state is kept (perm.bt 'missing', with the permission Stripe names in its answer, e.g. rak_…), ONE warning is
   printed, balance transactions are asked again at most once a day (one probe), and the fee is ESTIMATED with FEE_ESTIMATE (the card's country,
   read from the charge, which the key allows, picks the line). Asked on confirmation (pay-server.js hooks.sale, a few seconds after the payment)
   and lazily for older sales when the tab is opened (one serial queue, failures backed off, a 404 never asked again).
   Refunds: Stripe keeps the original fee (counted as lost). Disputes: the dispute fee comes in the webhook event (dispute.balance_transactions);
   without it the tab says « frais de litige : voir Stripe ». A lost dispute counts like a refund (the money went back to the buyer).
   URSSAF (an estimate): (amount paid − refunds − lost disputes) × (rate + versement libératoire): micro-entrepreneurs declare the gross turnover, so
   Stripe fees are not deducted. No rate is assumed: until the owner sets one, the tab asks for it and the URSSAF figures are null.
   Periods (Paris time): a sale counts on its date; a refund or a lost dispute on the day it happened (when known, else the sale's day).
   Test-mode sales (test: true) never count in the totals; the tab can list them greyed (?test=1). Lookups only for sales of the key's own mode.
   Routes (account-server.js http(): origin check, JSON, no-store, rate limits; admin gate: an admin session that is not suspended; then owner):
     GET  /api/admin/sales?page=1&test=0|1   -> { mode, rate, perm, est, totals: { day, month, year, all }, months, items, page, pages, total, pending }
     POST /api/admin/sales/rate { urssaf: % | null, vl: % }   -> { rate, changed }   0 < urssaf <= 50 (or null), 0 <= vl <= 50, two decimals at most
     GET  /api/admin/sales/csv?test=0|1      -> { name, csv }   one line per sale, oldest first, French headers, ';' separator, decimal comma
   Amounts are euro cents (integers). */

const fs = require('fs'), path = require('path');

const DAY = 864e5, PER_PAGE = 25, LAZY_MAX = 40, MAX_SALES = 500000, CHUNK = 4 * 1024 * 1024;
/** [ventes] Stripe's public prices in France (stripe.com/fr/pricing, as of 3/12/2026: check them there, they change): percentage + fixed part in cents,
    by where the card comes from. Used ONLY when the real fee cannot be read; always shown « estimé ». The card's country is known once the charge has
    been read (Charges: read, which the key has); unknown -> standard EEA card. Premium EEA cards cost a little more and cannot be told apart. */
const FEE_ESTIMATE = Object.freeze({ eea: Object.freeze({ pct: 1.5, fixed: 25 }), uk: Object.freeze({ pct: 2.5, fixed: 25 }), intl: Object.freeze({ pct: 3.25, fixed: 25 }) });
const EEA = new Set('AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO GP MQ GF RE YT MF'.split(' '));
const SID_RE = /^cs_(test|live)_[A-Za-z0-9]{10,200}$|^in_[A-Za-z0-9]{6,200}$/, CS_RE = /^cs_(test|live)_/, ACC_RE = /^[a-f0-9]{32}$/, PI_RE = /^pi_[A-Za-z0-9]{6,120}$/, CH_RE = /^(ch|py)_[A-Za-z0-9]{6,120}$/;
const TXN_RE = /^txn_[A-Za-z0-9]{6,120}$/, DP_RE = /^(dp|du)_[A-Za-z0-9]{6,120}$/, PASS_RE = /^pass:s(\d{1,3})$/, PACK_RE = /^p(\d{1,6})$/;
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const int = v => (Number.isInteger(v) ? v : 0);
const sleep = ms => new Promise(r => { const t = setTimeout(r, ms); if (t.unref) t.unref(); });
const fmtKey = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' });
const dayKey = t => fmtKey.format(new Date(t));       // YYYY-MM-DD, Paris time
const fmtDate = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', day: '2-digit', month: '2-digit', year: 'numeric' });
const fmtTime = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const nf = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const BRAND = { visa: 'Visa', mastercard: 'Mastercard', amex: 'American Express', cartes_bancaires: 'CB', discover: 'Discover', diners: 'Diners', jcb: 'JCB', unionpay: 'UnionPay', eftpos_au: 'eftpos', interac: 'Interac' };
const WALLET = { apple_pay: 'Apple Pay', google_pay: 'Google Pay', samsung_pay: 'Samsung Pay', link: 'Link', masterpass: 'Masterpass', visa_checkout: 'Visa Checkout', amex_express_checkout: 'Amex Express Checkout' };
const PMTYPE = { link: 'Link', paypal: 'PayPal', bancontact: 'Bancontact', ideal: 'iDEAL', eps: 'EPS', giropay: 'giropay', sofort: 'Sofort', sepa_debit: 'Prélèvement SEPA', klarna: 'Klarna', revolut_pay: 'Revolut Pay', amazon_pay: 'Amazon Pay', p24: 'Przelewy24' };
const STATUS = { paid: 'payée', refunded: 'remboursée', partial: 'remboursée en partie', dispute_open: 'litige ouvert', dispute_won: 'litige gagné', dispute_lost: 'litige perdu' };

/** charge.payment_method_details -> { t, brand?, country?, wallet? } (a few short checked strings) | null */
function pmOf(d) {
  if (!isObj(d) || typeof d.type !== 'string' || !/^[a-z0-9_]{2,40}$/.test(d.type)) return null;
  const o = { t: d.type }, c = isObj(d.card) ? d.card : null;
  if (c) {
    if (typeof c.brand === 'string' && /^[a-z0-9_]{2,30}$/.test(c.brand)) o.brand = c.brand;
    if (typeof c.country === 'string' && /^[A-Z]{2}$/.test(c.country)) o.country = c.country;
    if (isObj(c.wallet) && typeof c.wallet.type === 'string' && /^[a-z0-9_]{2,30}$/.test(c.wallet.type)) o.wallet = c.wallet.type;
  }
  if (!o.country && isObj(d[d.type]) && typeof d[d.type].country === 'string' && /^[A-Z]{2}$/.test(d[d.type].country)) o.country = d[d.type].country;
  return o;
}
/** -> « Carte Visa (FR) », « Apple Pay · Visa (FR) », « Link », « PayPal »… | null */
function pmText(pm) {
  if (!isObj(pm)) return null;
  const where = pm.country ? ` (${pm.country})` : '';
  if (pm.t === 'card') { const b = pm.brand ? BRAND[pm.brand] || pm.brand : ''; return pm.wallet ? `${WALLET[pm.wallet] || pm.wallet}${b ? ' · ' + b : ''}${where}` : `Carte${b ? ' ' + b : ''}${where}`; }
  return (PMTYPE[pm.t] || pm.t.replace(/_/g, ' ')) + where;
}
/** The fee Stripe would take on this amount (cents), by the card's country. -> { fee, zone } */
function estimate(cents, country) {
  const zone = !country || EEA.has(country) ? 'eea' : country === 'GB' ? 'uk' : 'intl', p = FEE_ESTIMATE[zone];
  return { fee: Math.round(cents * p.pct / 100 + p.fixed), zone };
}
/** What was sold: « Pack 1 100 Éclats (1 265 reçus) » or « Brevet d’officier S1 ». */
function itemText(s) {
  const m = PASS_RE.exec(s.item || s.pack || ''); if (m) return `Brevet d’officier S${m[1]}`;
  if (s.pack === 'plus') return 'FRONT+ (1 mois)';       // [front-plus] a paid month of the subscription (pay-log sid: its invoice id)
  const p = PACK_RE.exec(s.pack || ''); if (!p) return `${nf(s.ec)} Éclats`;
  return `Pack ${nf(Number(p[1]))} Éclats` + (s.ec && s.ec !== Number(p[1]) ? ` (${nf(s.ec)} reçus)` : '');
}
/** A Stripe answer that says the key lacks a permission. -> { need: 'rak_…' | null } | null */
function permErr(r) {
  if (!r || r.ok) return null;
  const e = isObj(r.j) && isObj(r.j.error) ? r.j.error : {}, msg = String(e.message || '');
  if (r.status !== 403 && e.type !== 'permission_error' && !/required permissions?/i.test(msg)) return null;
  const m = /\b(rak_[a-z0-9_]{3,60})\b/.exec(msg);       // the permission Stripe names (never any part of a key: rk_/sk_ never match rak_)
  return { need: m ? m[1] : null };
}
const pctOk = (v, lo, hi) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi && Math.abs(v * 100 - Math.round(v * 100)) < 1e-6;
const euros = c => (c < 0 ? '-' : '') + String(Math.floor(Math.abs(c) / 100)) + ',' + String(Math.abs(c) % 100).padStart(2, '0');       // 499 -> 4,99 (CSV)
const csvCell = v => { let s = v === null || v === undefined ? '' : String(v); if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(,\d+)?$/.test(s)) s = "'" + s; return /[;"\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };

/** api: { env?, store, now?, Admin (admin-server.js: gate, isOwner, pseudoOf, logAs), Pay (pay-server.js: mode, hooks, stripeGet) | null, body, shape, allowAcct, writeAtomic } */
function createSales(api) {
  const { store, Admin, body, shape, allowAcct, writeAtomic } = api, now = api.now || Date.now, Pay = api.Pay || null;
  if (!store || !store.dir || !Admin || typeof Admin.gate !== 'function') throw new Error('store and admin tools needed');
  const dir = store.dir, PAY_LOG = path.join(dir, 'pay-log.jsonl'), WALLET_LOG = path.join(dir, 'wallet-log.jsonl');
  const CACHE = path.join(dir, 'sales-fees.json'), SETTINGS = path.join(dir, 'sales-settings.json');
  const mode = () => (Pay && Pay.mode) || 'off';
  const canAsk = () => !!(Pay && typeof Pay.stripeGet === 'function') && mode() !== 'off';

  /* ---------- files ---------- */
  const readJson = f => {
    try { return JSON.parse(fs.readFileSync(f, 'utf8')); }
    catch (e) { if (fs.existsSync(f)) { try { fs.renameSync(f, f + '.damaged-' + Date.now()); } catch { /* left */ } console.error('[sales]', path.basename(f), 'unreadable, moved aside'); } return null; }
  };
  const cache = { v: 1, sales: {}, ev: {}, perm: { bt: 'unknown', need: null, at: 0 } };
  { const o = readJson(CACHE); if (isObj(o)) { if (isObj(o.sales)) for (const [k, v] of Object.entries(o.sales)) if (SID_RE.test(k) && isObj(v)) cache.sales[k] = v; if (isObj(o.ev)) for (const [k, v] of Object.entries(o.ev)) if ((PI_RE.test(k) || CH_RE.test(k)) && isObj(v)) cache.ev[k] = v; if (isObj(o.perm) && ['ok', 'missing', 'unknown'].includes(o.perm.bt)) cache.perm = { bt: o.perm.bt, need: typeof o.perm.need === 'string' && /^rak_[a-z0-9_]{3,60}$/.test(o.perm.need) ? o.perm.need : null, at: Number(o.perm.at) || 0 }; } }
  let rate = { urssaf: null, vl: 0, at: null, by: null };
  { const o = readJson(SETTINGS); if (isObj(o)) rate = { urssaf: o.urssaf === null || pctOk(o.urssaf, 0.01, 50) ? o.urssaf : null, vl: pctOk(o.vl, 0, 50) ? o.vl : 0, at: Number(o.at) || null, by: typeof o.by === 'string' && ACC_RE.test(o.by) ? o.by : null }; }
  let chain = Promise.resolve(), saveT = 0;
  function saveNow() { clearTimeout(saveT); saveT = 0; const text = JSON.stringify(cache); chain = chain.then(() => writeAtomic(CACHE, text)).catch(e => console.error('[sales] sales-fees.json write failed:', e && e.message)); return chain; }
  const dirty = () => { if (!saveT) { saveT = setTimeout(saveNow, 1000); if (saveT.unref) saveT.unref(); } };

  /* ---------- the logs, read incrementally ---------- */
  const sales = new Map(), revs = new Map();       // sid -> sale ; sid -> { refund, dispute, won } (times)
  /** One append-only file: reads the bytes added since last time; a file that got shorter was replaced: read again from the start (reset). */
  function tailer(file, onLine, reset, pre) {
    let off = 0, rest = '';
    return async function read() {
      let st; try { st = await fs.promises.stat(file); } catch { return; }
      if (st.size < off) { off = 0; rest = ''; reset(); }
      if (st.size === off) return;
      const fh = await fs.promises.open(file, 'r');
      try {
        while (off < st.size) {
          const n = Math.min(CHUNK, st.size - off), buf = Buffer.alloc(n), { bytesRead } = await fh.read(buf, 0, n, off);
          if (!bytesRead) break;
          off += bytesRead;
          const lines = (rest + buf.toString('utf8', 0, bytesRead)).split('\n'); rest = lines.pop();
          for (const l of lines) { if (!l || (pre && !pre(l))) continue; let o; try { o = JSON.parse(l); } catch { continue; } if (isObj(o)) onLine(o); }
        }
      } finally { await fh.close(); }
    };
  }
  const readPay = tailer(PAY_LOG, o => {
    const sid = String(o.sid || ''), at = Number(o.at);
    if (!SID_RE.test(sid) || sales.has(sid) || sales.size >= MAX_SALES || !ACC_RE.test(String(o.acc || '')) || !Number.isFinite(at) || !(Number.isInteger(o.cents) && o.cents > 0 && o.cents <= 1e6)) return;
    const item = typeof o.item === 'string' && PASS_RE.test(o.item) ? o.item : typeof o.pack === 'string' && PASS_RE.test(o.pack) ? o.pack : null;
    sales.set(sid, { sid, at, acc: o.acc, pack: typeof o.pack === 'string' ? o.pack.slice(0, 24) : '', item, ec: Math.max(0, int(o.ec)), cents: o.cents, test: o.test === true || sid.startsWith('cs_test_') });
  }, () => sales.clear());
  const readWallet = tailer(WALLET_LOG, o => {
    const sid = String(o.k === 'plus_reverse' || o.k === 'plus_unreverse' ? o.inv || '' : o.sid || ''), at = Number(o.at); if (!SID_RE.test(sid) || !Number.isFinite(at)) return;       // [front-plus] a month: its invoice id
    const r = revs.get(sid) || {};
    if ((o.k === 'reverse' || o.k === 'plus_reverse') && (o.why === 'refund' || o.why === 'dispute')) { if (!r[o.why]) r[o.why] = at; }
    else if (o.k === 'unreverse' || o.k === 'plus_unreverse') r.won = at;
    else return;
    revs.set(sid, r);
  }, () => revs.clear(), l => l.includes('"k":"reverse"') || l.includes('"k":"unreverse"') || l.includes('"k":"plus_reverse"') || l.includes('"k":"plus_unreverse"'));
  let reading = null;
  const refresh = () => (reading = (reading || Promise.resolve()).then(() => readPay()).then(() => readWallet()).catch(e => console.error('[sales] log read failed:', e && e.message)));

  /* ---------- Stripe lookups (fees, payment method, refunds) ---------- */
  const entry = sid => cache.sales[sid] || (cache.sales[sid] = {});
  function piOfWallet(s) {       // the PaymentIntent kept with the purchase in the account's wallet (read only: no migration from here)
    const rec = store.get(s.acc), w = rec && isObj(rec.wallet) ? rec.wallet : null;
    const b = !w ? null : CS_RE.test(s.sid) ? (Array.isArray(w.bought) ? w.bought.find(x => isObj(x) && x.sid === s.sid) : null)
      : isObj(w.plus) && Array.isArray(w.plus.per) ? w.plus.per.find(x => isObj(x) && x.inv === s.sid) : null;       // [front-plus] a month: rec.wallet.plus.per[].pi
    return b && typeof b.pi === 'string' && PI_RE.test(b.pi) ? b.pi : null;
  }
  const btDue = () => cache.perm.bt !== 'missing' || now() - (cache.perm.at || 0) >= DAY;
  let lastWarn = 0;
  function warnSoft(text) { const t = now(); if (t - lastWarn < 600e3) return; lastWarn = t; console.warn('[sales]', text); }
  function noteMissing(need) {
    const was = cache.perm.bt, wasNeed = cache.perm.need;
    cache.perm = { bt: 'missing', need: need || cache.perm.need || null, at: now() }; dirty();
    if (was !== 'missing' || cache.perm.need !== wasNeed) console.warn(`[sales] Stripe fees are ESTIMATED: the key may not read balance transactions${cache.perm.need ? ' (Stripe asks for ' + cache.perm.need + ')' : ''}; asked again in 24 h`);
  }
  function noteOk() {
    if (cache.perm.bt === 'ok') return;
    const was = cache.perm.bt; cache.perm = { bt: 'ok', need: null, at: now() }; dirty();
    if (was === 'missing') { console.log('[sales] Stripe fees: the key reads balance transactions now, real fees'); for (const s of sales.values()) { const c = cache.sales[s.sid]; if (c && !c.real && !c.gone && s.test === (mode() === 'test')) enqueue(s.sid); } }
  }
  function fail(c, r) {
    c.fails = (c.fails | 0) + 1; c.next = now() + Math.min(DAY, 600e3 * 2 ** Math.min(8, c.fails - 1)); dirty();
    warnSoft(`Stripe lookup failed (${r ? r.status : 'no answer'}), tried again later`);
  }
  const get = p => Pay.stripeGet(p);
  const X = 'expand%5B%5D=';
  async function lookup(sid) {
    const s = sales.get(sid); if (!s || !canAsk() || s.test !== (mode() === 'test')) return;
    const c = entry(sid);
    if (c.gone) return;
    let pi = c.pi || piOfWallet(s);
    if (!pi && !CS_RE.test(sid)) { c.chk = now(); c.next = now() + DAY; dirty(); return; }       // [front-plus] a month without a known PaymentIntent: estimated (asked again tomorrow)
    if (!pi) {
      const r = await get('/checkout/sessions/' + sid);
      if (r.status === 404) { c.gone = 1; dirty(); return; }
      if (!r.ok) return fail(c, r);
      const p = r.j.payment_intent; pi = typeof p === 'string' ? p : isObj(p) && typeof p.id === 'string' ? p.id : null;
      if (!pi || !PI_RE.test(pi)) return fail(c, r);
    }
    c.pi = pi;
    const wantBt = !c.real && btDue();
    if (wantBt && cache.perm.bt === 'missing') { cache.perm.at = now(); dirty(); }       // the daily probe is used now, whatever Stripe answers
    let r = await get(`/payment_intents/${pi}?${X}latest_charge${wantBt ? '.balance_transaction' : ''}`);
    const denied = wantBt ? permErr(r) : null;
    if (denied) { noteMissing(denied.need); r = await get(`/payment_intents/${pi}?${X}latest_charge`); }
    if (r.status === 404) { c.gone = 1; dirty(); return; }
    if (!r.ok) { if (permErr(r)) { c.fails = (c.fails | 0) + 1; c.next = now() + DAY; dirty(); warnSoft('the key may not read this payment (PaymentIntents / Charges: read?)'); return; } return fail(c, r); }
    const ch = r.j.latest_charge;
    let waiting = !isObj(ch);       // no charge yet (a payment still being processed): later
    if (isObj(ch)) {
      if (typeof ch.id === 'string' && CH_RE.test(ch.id)) c.ch = ch.id;
      const pm = pmOf(ch.payment_method_details); if (pm) c.pm = pm;
      if (Number.isInteger(ch.amount_refunded) && ch.amount_refunded > (c.refunded | 0)) { c.refunded = Math.min(s.cents, ch.amount_refunded); if (!c.refAt) c.refAt = now(); }
      if (wantBt && !denied) {
        let bt = ch.balance_transaction;
        if (typeof bt === 'string' && TXN_RE.test(bt)) {       // not expanded: asked directly
          const b = await get('/balance_transactions/' + bt), d2 = permErr(b);
          if (d2) { noteMissing(d2.need); bt = null; } else bt = b.ok ? b.j : null;
        }
        if (isObj(bt) && Number.isInteger(bt.fee) && bt.fee >= 0) { c.fee = bt.fee; c.real = 1; if (Number.isInteger(bt.net)) c.btNet = bt.net; noteOk(); }
        else if (bt === null && cache.perm.bt !== 'missing') waiting = true;       // not settled yet
      }
    }
    c.chk = now(); c.fails = 0; delete c.next;
    if (waiting) { c.tries = (c.tries | 0) + 1; c.next = now() + (c.tries < 24 ? 3600e3 : DAY); }
    dirty();
  }
  const queue = [], queued = new Set(); let running = false;
  function enqueue(sid) { if (queued.has(sid) || !canAsk()) return; queued.add(sid); queue.push(sid); pump(); }
  async function pump() {
    if (running) return; running = true;
    try {
      while (queue.length) {
        const sid = queue.shift();
        try { await lookup(sid); } catch (e) { warnSoft('lookup error: ' + (e && e.message)); }
        queued.delete(sid);
        if (queue.length) await sleep(150);
      }
    } finally { running = false; }
  }
  const pending = () => queue.length + (running ? 1 : 0);
  /** Older sales, when the tab is read: never looked up, or a real fee that may be readable now (one probe a day while the permission is missing). */
  function lazy() {
    if (!canAsk()) return;
    const mine = [...sales.values()].filter(s => s.test === (mode() === 'test')).sort((a, b) => b.at - a.at);
    const ready = s => { const c = cache.sales[s.sid]; return !(c && (c.gone || (c.next && c.next > now()))); };
    let n = 0;
    for (const s of mine) { if (n >= LAZY_MAX) break; const c = cache.sales[s.sid]; if ((!c || !c.chk) && ready(s)) { enqueue(s.sid); n++; } }
    if (cache.perm.bt === 'missing') { if (btDue()) { const probe = mine.find(s => { const c = cache.sales[s.sid]; return c && c.chk && !c.real && ready(s); }); if (probe) enqueue(probe.sid); } }
    else for (const s of mine) { if (n >= LAZY_MAX) break; const c = cache.sales[s.sid]; if (c && c.chk && !c.real && ready(s)) { enqueue(s.sid); n++; } }
  }

  /* ---------- pay-server.js hooks: a new sale, and the refund / dispute facts of a verified webhook event (same mode) ---------- */
  function onSale(e) {
    if (!isObj(e) || !SID_RE.test(String(e.sid || ''))) return;
    if (typeof e.pi === 'string' && PI_RE.test(e.pi)) { entry(e.sid).pi = e.pi; dirty(); }
    const t = setTimeout(() => { refresh().then(() => enqueue(e.sid)); }, 3000); if (t.unref) t.unref();       // the balance transaction exists once the charge has succeeded
  }
  function onEvent(type, o) {
    if (!isObj(o)) return;
    const key = typeof o.payment_intent === 'string' && PI_RE.test(o.payment_intent) ? o.payment_intent : null;
    const chId = type === 'charge.refunded' ? o.id : o.charge;
    const k = key || (typeof chId === 'string' && CH_RE.test(chId) ? chId : null); if (!k) return;
    const e = cache.ev[k] || (cache.ev[k] = {});
    if (typeof chId === 'string' && CH_RE.test(chId)) e.ch = chId;
    if (type === 'charge.refunded') {
      if (Number.isInteger(o.amount_refunded) && o.amount_refunded > (e.ref | 0)) { e.ref = o.amount_refunded; e.refAt = now(); }
      if (o.refunded === true) e.full = 1;
    } else if (type === 'charge.dispute.created' || type === 'charge.dispute.closed') {
      const d = e.disp || {};
      if (typeof o.id === 'string' && DP_RE.test(o.id)) d.id = o.id;
      if (typeof o.status === 'string' && /^[a-z_]{2,40}$/.test(o.status)) d.st = o.status;
      if (Number.isInteger(o.amount) && o.amount > 0) d.amt = o.amount;
      if (!d.at) d.at = Number.isFinite(o.created) ? o.created * 1000 : now();
      if (type === 'charge.dispute.closed') d.end = now();
      if (Array.isArray(o.balance_transactions)) { const fees = o.balance_transactions.filter(b => isObj(b) && Number.isInteger(b.fee)); if (fees.length) d.fee = fees.reduce((a, b) => a + b.fee, 0); }
      e.disp = d;
    } else return;
    dirty();
  }
  if (Pay && isObj(Pay.hooks)) { Pay.hooks.sale = onSale; Pay.hooks.event = onEvent; }

  /* ---------- the figures ---------- */
  function row(s) {
    const c = cache.sales[s.sid] || {}, pi = c.pi || piOfWallet(s), ev = (pi && cache.ev[pi]) || (c.ch && cache.ev[c.ch]) || null, w = revs.get(s.sid) || {};
    let refunded = Math.max(c.refunded | 0, ev ? ev.ref | 0 : 0, w.refund || (ev && ev.full) ? s.cents : 0); refunded = Math.min(s.cents, refunded);
    const refAt = refunded ? (ev && ev.refAt) || w.refund || c.refAt || s.at : null;
    let disp = null;
    if (ev && isObj(ev.disp)) { const d = ev.disp; disp = { st: d.st === 'lost' ? 'lost' : d.st === 'won' || d.st === 'warning_closed' || (w.won && d.st !== 'lost') ? 'won' : 'open', at: Number(d.at) || s.at, end: Number(d.end) || null, amt: int(d.amt) || s.cents, fee: Number.isInteger(d.fee) ? d.fee : null }; }
    else if (w.dispute) disp = { st: w.won ? 'won' : 'open', at: w.dispute, end: w.won || null, amt: s.cents, fee: null };
    const lost = disp && disp.st === 'lost' ? Math.max(0, Math.min(s.cents - refunded, disp.amt)) : 0, lostAt = lost ? disp.end || disp.at : null;
    const est = c.real ? null : estimate(s.cents, c.pm && c.pm.country), fee = c.real ? c.fee : est.fee;
    const dispFee = disp ? disp.fee : 0;       // null: unknown (« voir Stripe »)
    const kept = s.cents - refunded - lost;
    const st = disp ? 'dispute_' + disp.st : refunded >= s.cents ? 'refunded' : refunded > 0 ? 'partial' : 'paid';
    const u = rate.urssaf === null ? null : Math.round(Math.max(0, kept) * rate.urssaf / 100), v = rate.urssaf === null ? null : Math.round(Math.max(0, kept) * rate.vl / 100);
    return { sid: s.sid, pi: pi || null, at: s.at, acc: s.acc, pseudo: Admin.pseudoOf ? Admin.pseudoOf(s.acc) : null, item: itemText(s), pass: !!s.item, cents: s.cents, test: s.test,
      refunded, refAt, lost, lostAt, fee, real: !!c.real, zone: est ? est.zone : null, feeLost: kept <= 0, disp, dispFee, kept, urssaf: u, vl: v,
      net: kept - fee - (dispFee || 0) - (u || 0) - (v || 0), st, stText: STATUS[st], pm: pmText(c.pm), looked: !!c.chk };
  }
  const blank = () => ({ gross: 0, refunds: 0, lostDisp: 0, net: 0, fees: 0, feesLost: 0, dispFees: 0, dispUnknown: 0, est: 0, urssaf: null, vl: null, gain: 0, n: 0, avg: null, open: 0 });
  function sum(rows, inP) {
    const T = blank();
    for (const r of rows) {
      if (r.test) continue;
      if (inP(r.at)) { T.gross += r.cents; T.n++; T.fees += r.fee; if (r.feeLost) T.feesLost += r.fee; if (!r.real) T.est++; }
      if (r.refunded && inP(r.refAt)) T.refunds += r.refunded;
      if (r.lost && inP(r.lostAt)) { T.refunds += r.lost; T.lostDisp += r.lost; }
      if (r.disp && inP(r.disp.at)) { if (r.dispFee === null) T.dispUnknown++; else { T.fees += r.dispFee; T.feesLost += r.dispFee; T.dispFees += r.dispFee; } }
      if (r.disp && r.disp.st === 'open' && inP(r.disp.at)) T.open += r.disp.amt;
    }
    T.net = T.gross - T.refunds;
    if (rate.urssaf !== null) { T.urssaf = Math.round(Math.max(0, T.net) * rate.urssaf / 100); T.vl = Math.round(Math.max(0, T.net) * rate.vl / 100); }
    T.gain = T.net - T.fees - (T.urssaf || 0) - (T.vl || 0);
    T.avg = T.n ? Math.round(T.gross / T.n) : null;
    return T;
  }
  function figures(includeTest) {
    const all = [...sales.values()].sort((a, b) => b.at - a.at).map(row);
    const k = dayKey(now()), m = k.slice(0, 7), y = k.slice(0, 4);
    const totals = { day: sum(all, t => dayKey(t) === k), month: sum(all, t => dayKey(t).slice(0, 7) === m), year: sum(all, t => dayKey(t).slice(0, 4) === y), all: sum(all, () => true) };
    const months = []; { let yy = +y, mm = +m.slice(5, 7); for (let i = 0; i < 12; i++) { const key = `${yy}-${String(mm).padStart(2, '0')}`; const T = sum(all, t => dayKey(t).slice(0, 7) === key); months.unshift({ m: key, gross: T.gross, net: T.net, gain: T.gain, fees: T.fees, n: T.n }); if (--mm < 1) { mm = 12; yy--; } } }
    return { list: includeTest ? all : all.filter(r => !r.test), totals, months, periods: { day: k, month: m, year: y }, tests: all.filter(r => r.test).length };
  }
  const rateView = () => ({ urssaf: rate.urssaf, vl: rate.vl, at: rate.at, byPseudo: rate.by && Admin.pseudoOf ? Admin.pseudoOf(rate.by) : null });
  const permView = () => ({ bt: canAsk() ? cache.perm.bt : 'off', need: cache.perm.need, at: cache.perm.at || null, next: cache.perm.bt === 'missing' ? (cache.perm.at || 0) + DAY : null });

  /* ---------- routes ---------- */
  const owner = fn => (ctx, s, extra) => { if (!Admin.isOwner(s.id)) { ctx.req.resume(); return ctx.end(403, { v: 1, err: 'owner_only' }); } return fn(ctx, s, extra); };
  const flag = v => (v === null || v === '0' ? false : v === '1' ? true : undefined);
  async function view(ctx, s, extra) {
    ctx.req.resume();
    const q = ctx.u.searchParams, pg = q.get('page'), test = flag(q.get('test'));
    const page = pg === null ? 1 : /^\d{1,5}$/.test(pg) ? Number(pg) : 0;
    if (!page || test === undefined) return ctx.end(400, { v: 1, err: 'schema', path: !page ? 'page' : 'test' });
    await refresh();
    lazy();
    const f = figures(test), pages = Math.max(1, Math.ceil(f.list.length / PER_PAGE)), p = Math.min(page, pages);
    const items = f.list.slice((p - 1) * PER_PAGE, p * PER_PAGE).map(r => ({ ...r, date: fmtDate.format(new Date(r.at)), time: fmtTime.format(new Date(r.at)) }));
    return ctx.end(200, { v: 1, at: now(), mode: mode(), rate: rateView(), perm: permView(), est: FEE_ESTIMATE, totals: f.totals, months: f.months, periods: f.periods, tests: f.tests,
      items, page: p, pages, total: f.list.length, perPage: PER_PAGE, pending: pending(), ...extra });
  }
  async function setRate(ctx, s, extra) {
    if (!allowAcct(s.id)) { ctx.req.resume(); return ctx.end(429, { v: 1, err: 'rate_limited' }, { 'Retry-After': '3' }); }
    const b = await body(ctx, 512); if (b === null) return;
    const bad = shape(b, ['urssaf', 'vl']); if (bad) return ctx.end(400, { v: 1, err: 'schema', path: bad });
    if (!(b.urssaf === null || (pctOk(b.urssaf, 0, 50) && b.urssaf > 0))) return ctx.end(400, { v: 1, err: 'schema', path: 'urssaf' });
    if (!pctOk(b.vl, 0, 50)) return ctx.end(400, { v: 1, err: 'schema', path: 'vl' });
    const before = { urssaf: rate.urssaf, vl: rate.vl }, changed = before.urssaf !== b.urssaf || before.vl !== b.vl;
    if (changed) {
      const next = { urssaf: b.urssaf, vl: b.vl, at: now(), by: s.id };
      try { await writeAtomic(SETTINGS, JSON.stringify({ v: 1, ...next })); } catch (e) { console.error('[sales] sales-settings.json write failed:', e && e.message); return ctx.end(500, { v: 1, err: 'server_error' }); }
      rate = next;
      await Admin.logAs(s.id, 'sales_rate', { id: null, pseudo: 'Ventes' }, { urssaf: [before.urssaf, b.urssaf], vl: [before.vl, b.vl] });
    }
    return ctx.end(200, { v: 1, rate: rateView(), changed, ...extra });
  }
  const HEAD = ['Date', 'Heure (Paris)', 'Joueur', 'Identifiant du compte', 'Article', 'Montant payé (€)', 'Remboursé ou repris (€)', 'Statut', 'Moyen de paiement',
    'Frais Stripe (€)', 'Frais Stripe réels ou estimés', 'Frais de litige (€)', 'CA net (€)', 'URSSAF estimée (€)', 'Versement libératoire estimé (€)', 'Gain net estimé (€)', 'Mode', 'Session Stripe', 'Paiement Stripe'];
  async function csv(ctx, s, extra) {
    ctx.req.resume();
    const test = flag(ctx.u.searchParams.get('test')); if (test === undefined) return ctx.end(400, { v: 1, err: 'schema', path: 'test' });
    await refresh();
    const f = figures(test), lines = [HEAD.join(';')];
    for (const r of f.list.slice().reverse()) {
      const d = new Date(r.at);
      lines.push([fmtDate.format(d), fmtTime.format(d), r.pseudo || 'compte supprimé', r.acc, r.item, euros(r.cents), euros(r.refunded + r.lost), r.stText, r.pm || '',
        euros(r.fee), r.real ? 'réels' : 'estimés', r.disp ? (r.dispFee === null ? 'voir Stripe' : euros(r.dispFee)) : '', euros(r.kept),
        r.urssaf === null ? '' : euros(r.urssaf), r.vl === null ? '' : euros(r.vl), euros(r.net), r.test ? 'test' : 'réel', r.sid, r.pi || ''].map(csvCell).join(';'));
    }
    return ctx.end(200, { v: 1, name: `ventes-front-zero-${dayKey(now())}${test ? '-avec-tests' : ''}.csv`, csv: lines.join('\r\n') + '\r\n', rows: f.list.length, ...extra });
  }

  refresh();       // the logs are read once at start, then on each view
  return {
    routes: { 'GET /api/admin/sales': ['read', Admin.gate(owner(view))], 'POST /api/admin/sales/rate': ['write', Admin.gate(owner(setRate))], 'GET /api/admin/sales/csv': ['read', Admin.gate(owner(csv))] },
    onSale, onEvent, flush: () => (saveT ? saveNow() : chain), idle: async () => { while (pending()) await sleep(50); return saveT ? saveNow() : chain; },
  };
}

module.exports = { createSales, FEE_ESTIMATE, estimate, pmText, itemText, permErr, csvCell };
