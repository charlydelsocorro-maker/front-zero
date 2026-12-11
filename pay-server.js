'use strict';
/* FRONT ZÉRO — Éclats payments, server side, with Stripe Checkout (a page hosted by Stripe: card, Apple Pay, Google Pay and Link, as enabled in the
   Stripe dashboard). Required by account-server.js. Without this file, or without FZ_STRIPE_SECRET, payment is off and the game runs as before.

   Env:
     FZ_STRIPE_SECRET          sk_test_… (test mode: fake cards, no money) or sk_live_… (real money). Never in the page, never in a log.
     FZ_STRIPE_WEBHOOK_SECRET  whsec_… of the webhook endpoint of THAT mode (Stripe gives one secret per endpoint, test and live are separate).
                               With it, Stripe tells the server itself that a session is paid (the primary confirmation); the return page confirms too.
     FZ_PAY_OPEN=1             every signed-in account may pay. Without it, only FZ_ADMINS accounts may: that is how the test mode is tried on the live site.

   Prices are decided HERE: PACKS mirrors eclats.js (a test checks both tables match) and quote() mirrors eclats-offers.js quote(): base 100 É per euro,
   the pack's standard bonus, +15 bonus points from Friday 18:00 to Sunday 23:59 Paris time, the offered part doubled on the account's first purchase.
   The page only says which pack. The Éclats are credited ONCE per Stripe Checkout Session (its id is kept in the account record), whether the page
   confirms first or the webhook does.
   [paiement-reel] Real money:
     - Consent: POST /api/pay/checkout needs consent: true and cgv: the CGV version in force (CGV_VERSION, the one cgv.html shows): the buyer ticked
       « J'accepte les CGV et je demande l'accès immédiat aux Éclats ; je renonce ainsi à mon droit de rétractation » (art. L221-28 13° du Code de la
       consommation). Without it: 400 consent; an older version: 409 cgv. The consent (time, version) is recorded with the Checkout Session: in its
       metadata (cgv, consent_at, also on the PaymentIntent), in the account's wallet (cons, then on the purchase entry) and in wallet-log.jsonl.
     - Test and live never mix: the key's mode decides the server's mode; a session id of the other mode (cs_test_ on a live server or cs_live_ on a
       test server) is refused before any call to Stripe (409 mode), and a session or event whose livemode differs is never credited. Each mode has
       its own webhook endpoint and secret, so a test event cannot even pass the signature of the live endpoint.
     - The wallet itself (balance, Éclats purchases, premium items, migration) is wallet-server.js: the server is its only authority.
     - Refunds and chargebacks (webhook charge.refunded with the whole amount refunded, charge.dispute.created): the Éclats of that payment are taken
       back once; a dispute closed as won (charge.dispute.closed, status won) gives them back. A partial refund is only logged (handled by hand).
   [passe-799] The season pass officer's commission is sold in euros too (owner 2/12/2026: « 800 éclats ou 7.99€ »): POST /api/pay/checkout { pack: 'pass' }
     is the same path as a pack (signed-in account, FZ_PAY_OPEN or admin, CGV consent + waiver, same return and confirmation). The price is read from
     pass-season.js (premium.price.real.eur of this moment's season: 7,99 € -> 799 cents) by the server wallet's tables; refused while the season is not
     live (409 season), when the account already owns the commission (409 owned) or without the server wallet (503 wallet_loading). The session's
     metadata: { acc, pack: 'pass', item: 'pass:<season>', season, cents, ec: 0, cgv, consent_at }; it expires after 35 minutes. Once Stripe confirms
     (webhook, or the return page), wallet-server.js grantPaid gives 'pass:<season>' ONCE per session; pay-log.jsonl gets { pack: item, item, ec: 0, cents }.
     A refund or chargeback takes the commission back with the Éclats its officer track paid (wallet-server.js passReverse); the webhook events are the
     same five. The first-purchase bonus of the packs is not used up by the commission.

   Routes (served through account-server.js http(): same origin rules, JSON, no-store, rate limits; every route but the webhook needs a session):
     GET  /api/pay/wallet[?cat=1]           -> { v, mode: 'off' | 'test' | 'live', open, first, ec, bought: [{ pack, ec, cents, test, at, item? }], cgv,
                                                 srv: 1, debt, own: [{ id, k }], mig, plus, prem? (cat=1: the premium catalogue),
                                                 pass: { season, item, cents, ec, live, owned } | null ([passe-799] the commission in euros) }   srv: 0 = no server wallet
     POST /api/pay/checkout { pack, back, consent, cgv } -> { v, url, sid, ec, item? }   pack: a pack id, or 'pass' [passe-799]; url: the Stripe page; back: the page address to come back to (same origin as the caller)
     POST /api/pay/confirm  { sid }         -> { v, sid, pack, ec, dup, test, wallet, item? }   409 { err: 'unpaid' } while Stripe has not confirmed the payment
     POST /api/pay/buy | earn | import      wallet-server.js
     POST /api/pay/webhook                  Stripe -> server, signed (Stripe-Signature, HMAC-SHA256): checkout.session.completed / async_payment_succeeded,
                                            charge.refunded, charge.dispute.created, charge.dispute.closed
   Log: <data dir>/pay-log.jsonl, append only: { t, at, acc, sid, pack, ec, cents, test, via: 'confirm' | 'webhook' } (one line = one purchase:
   stats-server.js counts them). Consents, refunds and every wallet change: <data dir>/wallet-log.jsonl (wallet-server.js).
   [ventes] ADMIN › VENTES (sales-server.js) listens through hooks: hooks.sale({ acc, sid, pi, at, cents, test }) once per new sale (it then reads the
   Stripe fee), hooks.event(type, obj) for each verified refund / dispute event of this server's mode (before any other check). stripeGet(path): GET
   only, on /payment_intents, /charges, /balance_transactions and /checkout/sessions/<id> (with one expand[]), for that module.
   [front-plus] FRONT+ (4,99 € a month, Stripe subscription): plus-server.js, built here after the wallet with this file's Stripe caller. Its routes
   (/api/pay/plus/*) join these; the webhook hands it invoice.*, customer.subscription.* and Checkout Sessions in subscription mode; a refund or
   dispute of a charge without pack metadata is offered to it first (a FRONT+ month's payment). CGV_VERSION 2026-12-03 adds its article. */

const fs = require('fs'), path = require('path'), crypto = require('crypto');

/** Same packs as eclats.js (id, Éclats, price in euro cents, tax included). */
const PACKS = Object.freeze([
  Object.freeze({ id: 'p500', eclats: 500, cents: 499 }),
  Object.freeze({ id: 'p1100', eclats: 1100, cents: 999 }),
  Object.freeze({ id: 'p2800', eclats: 2800, cents: 2499 }),
  Object.freeze({ id: 'p6000', eclats: 6000, cents: 4999 }),
]);
const OFFERS = Object.freeze({ BASE_RATE: 100, WEEKEND_POINTS: 15 });
/** [paiement-reel] The version of the CGV in force (cgv.html shows the same date). A new version: change both; older pages are then asked to reload. */
const CGV_VERSION = '2026-12-03';       // [front-plus] 3/12: the FRONT+ subscription (article 6 bis)
const SID_RE = /^cs_(test|live)_[A-Za-z0-9]{10,200}$/;
const ACC_RE = /^[a-f0-9]{32}$/, PI_RE = /^pi_[A-Za-z0-9]{6,120}$/, CH_RE = /^ch_[A-Za-z0-9]{6,120}$|^py_[A-Za-z0-9]{6,120}$/;
const STRIPE_API = 'https://api.stripe.com/v1';
/** Stripe error texts can quote a (masked) key: never let any part of a key reach the logs. */
const hideKeys = m => String(m || '').replace(/(?:sk|rk|pk)_(?:test|live)_[A-Za-z0-9*]+/g, '[key]').replace(/whsec_[A-Za-z0-9*]+/g, '[key]');
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const nf = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');       // 1200 -> 1 200 (a plain space)

/** What a pack gives (same rules as eclats-offers.js quote). */
function quote(p, first, weekend) {
  const base = Math.round(p.cents / 100) * OFFERS.BASE_RATE, stdPct = base ? Math.max(0, p.eclats - base) / base * 100 : 0;
  let offered = Math.round(base * (stdPct + (weekend ? OFFERS.WEEKEND_POINTS : 0)) / 100);
  if (first && offered > 0) offered *= 2;
  return { base, offered, total: base + offered };
}
/** Friday 18:00 -> Sunday 23:59:59, Paris time. */
const WEEKEND_FMT = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', weekday: 'short', hour: '2-digit', hourCycle: 'h23' });       // [fuite-intl] 11/12: made once (see mail-server.js parisHour)
function weekendOn(t) {
  const parts = WEEKEND_FMT.formatToParts(new Date(t));
  const wd = (parts.find(x => x.type === 'weekday') || {}).value, h = Number((parts.find(x => x.type === 'hour') || {}).value);
  return (wd === 'Fri' && h >= 18) || wd === 'Sat' || wd === 'Sun';
}
/** { a: { b: 1 }, l: [{ x: 2 }] } -> a[b]=1&l[0][x]=2 (Stripe's form encoding). */
function form(obj) {
  const out = new URLSearchParams();
  const walk = (v, k) => {
    if (v === undefined || v === null) return;
    if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${k}[${i}]`));
    else if (isObj(v)) for (const n of Object.keys(v)) walk(v[n], k ? `${k}[${n}]` : n);
    else out.append(k, String(v));
  };
  walk(obj, '');
  return out.toString();
}
/** Checks a Stripe-Signature header against the raw body. tolerance in seconds. */
function verifySig(raw, header, secret, nowMs, tolerance = 300) {
  if (typeof header !== 'string' || !secret) return false;
  let t = null; const v1 = [];
  for (const kv of header.split(',')) { const i = kv.indexOf('='); if (i < 1) continue; const k = kv.slice(0, i).trim(), v = kv.slice(i + 1).trim(); if (k === 't') t = Number(v); else if (k === 'v1') v1.push(v); }
  if (!Number.isFinite(t) || !v1.length || Math.abs(nowMs / 1000 - t) > tolerance) return false;
  const want = Buffer.from(crypto.createHmac('sha256', secret).update(`${t}.`).update(raw).digest('hex'));
  return v1.some(s => { const got = Buffer.from(s); return got.length === want.length && crypto.timingSafeEqual(got, want); });
}
/** The mode a key belongs to: 'test' | 'live' | 'off'. */
const modeOf = key => (/^(sk|rk)_test_/.test(key) ? 'test' : /^(sk|rk)_live_/.test(key) ? 'live' : 'off');

/** api: { env, store, now, shape, withSession, body, allowAcct, isAdmin, isStaff?, fetch?, mail? ([mails] () => mail-server.js or null) } */
function createPay(api) {
  const { env, store, shape, withSession, body, allowAcct } = api, now = api.now || Date.now, fetchFn = api.fetch || globalThis.fetch;
  const isAdmin = api.isAdmin || (() => false);
  const SECRET = String(env.FZ_STRIPE_SECRET || '').trim(), WHSEC = String(env.FZ_STRIPE_WEBHOOK_SECRET || '').trim();
  const mode = modeOf(SECRET);
  const OPEN = env.FZ_PAY_OPEN === '1';
  const logFile = store && store.dir ? path.join(store.dir, 'pay-log.jsonl') : null;
  console.log(`[pay] stripe: ${mode}${mode === 'off' ? '' : OPEN ? ', open to every account' : ', admin accounts only'}${WHSEC ? ', webhook on' : ''}`);
  if (mode === 'live' && !WHSEC) console.warn('[pay] LIVE without FZ_STRIPE_WEBHOOK_SECRET: payments are confirmed only when the buyer comes back to the page');
  /* [paiement-reel] the server wallet (wallet-server.js): balance, Éclats purchases, premium items. Without the file: the old wallet (credits only). */
  let W = null;
  try { W = require('./wallet-server.js').createWallet({ store, now, isAdmin: api.isStaff || isAdmin }); } catch (e) { W = null; console.error('[pay] server wallet unavailable:', e.message); }

  const canPay = id => mode !== 'off' && (OPEN || isAdmin(id));
  const walletOf = id => { const w = store.walletOf(id); return w || { ec: 0, bought: [] }; };
  const brief = w => ({ ec: w.ec || 0, bought: (w.bought || []).slice(-10).map(b => ({ pack: b.pack, ec: b.ec, cents: b.cents, test: !!b.test, at: b.at, ...(b.rev ? { rev: b.rev.why } : null), ...(b.item ? { item: b.item } : null) })) });
  /** [passe-799] The packs bought (the commission paid in euros does not use up the first-purchase bonus). */
  const packsOf = w => (w.bought || []).filter(b => b && !b.item);
  /* [ventes] ADMIN › VENTES (sales-server.js) sets these: a failure there never touches a payment */
  const hooks = { sale: null, event: null };
  const tell = (k, ...a) => { const f = hooks[k]; if (typeof f !== 'function') return; try { f(...a); } catch (e) { console.error('[pay] sales hook', k, e && e.message); } };
  /** [mails] A service mail (mail-server.js): never blocks nor breaks a payment. */
  const mail = (kind, data) => { try { const M = typeof api.mail === 'function' ? api.mail() : null; if (M && M.on) M.event(kind, data); } catch (e) { console.error('[pay] mail', kind, e && e.message); } };
  const refSeed = (pi, id) => (typeof pi === 'string' && pi ? pi : id);       // [mails] the order reference comes from the PaymentIntent (the refund knows only it)
  const refOf = s => { try { return require('./mail-server.js').refOf(s); } catch { return ''; } };       // [mails] the order reference shown in the mails
  /* [front-plus] FRONT+, the monthly subscription (plus-server.js): its routes, its webhook events, its refunds. Without the file: FRONT+ « Bientôt disponible ». */
  let Plus = null;
  if (W) { try { Plus = require('./plus-server.js').createPlus({ env, store, now, W, stripe, mode, canPay, CGV_VERSION, shape, withSession, body, allowAcct, payLog: log, tell, hideKeys, probeDelay: api.plusProbeDelay, mail }); } catch (e) { Plus = null; console.error('[pay] FRONT+ unavailable:', e.message); } }       // [mails] passes mail() to FRONT+

  async function stripe(method, p, params) {
    if (mode === 'off' || typeof fetchFn !== 'function') return { ok: false, status: 0, j: { error: { message: 'payment off' } } };
    try {
      const r = await fetchFn(STRIPE_API + p, {
        method, signal: AbortSignal.timeout(15000),
        headers: { Authorization: 'Bearer ' + SECRET, ...(params ? { 'Content-Type': 'application/x-www-form-urlencoded' } : null) },
        body: params ? form(params) : undefined,
      });
      let j = null; try { j = await r.json(); } catch { j = null; }
      return { ok: r.ok, status: r.status, j: j || {} };
    } catch (e) { return { ok: false, status: 0, j: { error: { message: e && e.message } } }; }
  }
  function log(entry) {
    if (!logFile) return;
    fs.appendFile(logFile, JSON.stringify({ t: new Date(entry.at).toISOString(), ...entry }) + '\n', e => { if (e) console.error('[pay] log', e.message); });
  }
  /** Credits a paid Checkout Session once. -> { dup, entry, wallet } or { err }. */
  function credit(cs, via) {
    if (!isObj(cs) || !SID_RE.test(String(cs.id || ''))) return { err: 'session' };
    if (cs.status !== 'complete' || cs.payment_status !== 'paid') return { err: 'unpaid' };
    if (!!cs.livemode !== (mode === 'live') || SID_RE.exec(cs.id)[1] !== mode) return { err: 'mode' };       // [paiement-reel] a test session never credits on a live server, nor the reverse
    if (isObj(cs.metadata) && cs.metadata.pack === 'pass') return grantPass(cs, via);       // [passe-799] the officer's commission
    const md = isObj(cs.metadata) ? cs.metadata : {}, p = PACKS.find(x => x.id === md.pack), acc = String(cs.client_reference_id || '');
    if (!p || cs.amount_total !== p.cents || String(cs.currency || '').toLowerCase() !== 'eur' || md.acc !== acc) return { err: 'mismatch' };
    const ec = Math.floor(Number(md.ec)); if (!(ec > 0 && ec <= p.eclats * 3)) return { err: 'mismatch' };
    const e = { sid: cs.id, pack: p.id, ec, cents: p.cents, test: !cs.livemode, at: now(), pi: typeof cs.payment_intent === 'string' ? cs.payment_intent : undefined, via };
    const r = W ? W.credit(acc, e) : store.payCredit(acc, e);
    if (!r) return { err: 'account' };
    if (!r.dup) { log({ at: r.entry.at, acc, sid: cs.id, pack: p.id, ec, cents: p.cents, test: !cs.livemode, via }); console.log(`[pay] +${ec} Éclats (${p.id}, ${mode}) via ${via}`); tell('sale', { acc, sid: cs.id, pi: e.pi, at: r.entry.at, cents: p.cents, test: !cs.livemode }); }       // [ventes]
    if (!r.dup) mail('order', { acc, key: cs.id, email: isObj(cs.customer_details) ? cs.customer_details.email : null, item: 'pack', ec, base: Math.floor(Number(md.base)) || ec, offered: Math.max(0, Math.floor(Number(md.offered)) || 0), first: String(md.first) === '1', cents: p.cents, at: r.entry.at, ref: refOf(refSeed(e.pi, cs.id)), sref: e.pi || cs.id, cgv: md.cgv || CGV_VERSION, consentAt: Date.parse(md.consent_at) || r.entry.at });       // [mails]
    return r;
  }
  /** [passe-799] A paid session of the commission (checked like a pack: paid, same mode, same account, amount and currency). -> as credit() */
  function grantPass(cs, via) {
    const md = cs.metadata, acc = String(cs.client_reference_id || ''), season = String(md.season || ''), item = 'pass:' + season, cents = Math.floor(Number(md.cents));
    if (!/^s\d{1,3}$/.test(season) || md.item !== item || md.acc !== acc || !ACC_RE.test(acc) || !(cents >= 100) || cs.amount_total !== cents || String(cs.currency || '').toLowerCase() !== 'eur') return { err: 'mismatch' };
    if (!W || !W.on) return { err: 'wallet_loading' };       // the commission lives in the server wallet only: Stripe sends the event again later
    if (!(W.passCents(season) > 0)) return { err: 'mismatch' };       // a season that is not sold in euros
    const r = W.grantPaid(acc, { sid: cs.id, item, cents, test: !cs.livemode, at: now(), pi: typeof cs.payment_intent === 'string' ? cs.payment_intent : undefined, via });
    if (!r) return { err: 'account' };
    if (!r.dup) { log({ at: r.entry.at, acc, sid: cs.id, pack: item, item, ec: 0, cents, test: !cs.livemode, via }); console.log(`[pay] ${item} paid in euros (${mode}) via ${via}${r.already ? ': ALREADY OWNED, refund this payment by hand in Stripe' : ''}`); tell('sale', { acc, sid: cs.id, pi: typeof cs.payment_intent === 'string' ? cs.payment_intent : undefined, at: r.entry.at, cents, test: !cs.livemode }); }       // [ventes]
    if (!r.dup && !r.already) { const pi = typeof cs.payment_intent === 'string' ? cs.payment_intent : ''; mail('order', { acc, key: cs.id, email: isObj(cs.customer_details) ? cs.customer_details.email : null, item: 'pass', seasonId: season, cents, at: r.entry.at, ref: refOf(refSeed(pi, cs.id)), sref: pi || cs.id, cgv: md.cgv || CGV_VERSION, consentAt: Date.parse(md.consent_at) || r.entry.at }); }       // [mails] (already owned: refunded by hand, no « obtained » mail)
    return r;
  }

  /* ---------- routes ---------- */
  const wallet = ctx => withSession(ctx, async (s, extra) => {
    ctx.req.resume();
    const v = W ? await W.view(s.id, { cat: ctx.u && ctx.u.searchParams.get('cat') === '1' }) : { srv: 0 };       // [paiement-reel] migrates the account on its first call
    const w = walletOf(s.id);
    const po = W && v.srv === 1 ? W.passOffer() : null;       // [passe-799] the commission in euros: its price, whether this account owns it
    const pass = po ? { ...po, owned: (v.own || []).some(o => o && o.id === po.item) } : null;
    ctx.end(200, { v: 1, mode, open: canPay(s.id), first: !packsOf(w).length, ...brief(w), cgv: CGV_VERSION, ...v, pass, ...extra });
  });

  const checkout = ctx => withSession(ctx, async (s, extra) => {
    if (!allowAcct(s.id)) { ctx.req.resume(); return ctx.end(429, { v: 1, err: 'rate_limited', ...extra }, { 'Retry-After': '3' }); }
    const b = await body(ctx, 2048); if (b === null) return;
    const bad = shape(b, ['pack', 'back'], ['consent', 'cgv']); if (bad) return ctx.end(400, { v: 1, err: 'schema', path: bad, ...extra });
    if (!canPay(s.id)) return ctx.end(403, { v: 1, err: 'pay_closed', mode, ...extra });
    const isPass = b.pack === 'pass';       // [passe-799] the officer's commission, same path as a pack
    const p = isPass ? null : PACKS.find(x => x.id === b.pack); if (!isPass && !p) return ctx.end(400, { v: 1, err: 'schema', path: 'pack', ...extra });
    const origin = String(ctx.req.headers.origin || '');
    let back = null; try { back = typeof b.back === 'string' && b.back.length <= 400 ? new URL(b.back) : null; } catch { back = null; }
    if (!back || !/^https?:$/.test(back.protocol) || !origin || back.origin !== origin) return ctx.end(400, { v: 1, err: 'schema', path: 'back', ...extra });
    if (b.consent !== true) return ctx.end(400, { v: 1, err: 'consent', cgv: CGV_VERSION, ...extra });       // [paiement-reel] the box was not ticked: no payment page
    if (b.cgv !== CGV_VERSION) return ctx.end(409, { v: 1, err: 'cgv', cgv: CGV_VERSION, ...extra });       // the page showed older CGV: it reloads them first
    back.hash = ''; back.searchParams.delete('pay'); back.searchParams.delete('sid'); back.searchParams.delete('pk');       // [passe-799] pk=pass: the return of a commission payment
    const ret = back.href + (back.search ? '&' : '?');
    if (isPass) return checkoutPass(ctx, s, extra, ret);       // [passe-799]
    const w = walletOf(s.id), first = !packsOf(w).length, q = quote(p, first, weekendOn(now()));
    const consentAt = now();
    const md = { acc: s.id, pack: p.id, ec: q.total, base: q.base, offered: q.offered, first: first ? 1 : 0, cgv: CGV_VERSION, consent_at: new Date(consentAt).toISOString() };
    const r = await stripe('POST', '/checkout/sessions', {
      mode: 'payment', client_reference_id: s.id, locale: 'auto', submit_type: 'pay',
      line_items: [{ quantity: 1, price_data: { currency: 'eur', unit_amount: p.cents, product_data: { name: `${nf(q.total)} Éclats`, description: `FRONT ZÉRO · ${nf(q.base)} + ${nf(q.offered)} offerts` } } }],
      metadata: md, payment_intent_data: { metadata: md, description: `FRONT ZÉRO ${q.total} Éclats` },
      custom_text: { submit: { message: 'Les Éclats sont livrés tout de suite sur ton compte : en payant, tu demandes cette livraison immédiate et tu renonces à ton droit de rétractation.' } },
      success_url: ret + 'pay=ok&sid={CHECKOUT_SESSION_ID}', cancel_url: ret + 'pay=cancel',
    });
    if (!r.ok || !r.j.url || !SID_RE.test(String(r.j.id || ''))) { console.error('[pay] checkout refused by Stripe:', r.status, hideKeys(r.j && r.j.error && r.j.error.message)); return ctx.end(502, { v: 1, err: 'stripe', ...extra }); }
    if (W) { const c = W.consent(s.id, { sid: r.j.id, at: consentAt, cgv: CGV_VERSION, pack: p.id }); if (c && c.saved) await c.saved; }       // [paiement-reel] the consent, kept with this session
    ctx.end(200, { v: 1, url: r.j.url, sid: r.j.id, ec: q.total, ...extra });
  });
  /** [passe-799] The commission's Stripe page (consent and CGV version already checked by checkout). Price from pass-season.js through the wallet tables. */
  async function checkoutPass(ctx, s, extra, ret) {
    if (!W || !(await W.isReady())) return ctx.end(503, { v: 1, err: 'wallet_loading', ...extra });
    const o = W.passOffer(); if (!o) return ctx.end(400, { v: 1, err: 'schema', path: 'pack', ...extra });       // this season is not sold in euros
    if (!o.live) return ctx.end(409, { v: 1, err: 'season', ...extra });
    const has = await W.ownsItem(s.id, o.item);
    if (has === null) return ctx.end(503, { v: 1, err: 'wallet_loading', ...extra });
    if (has) return ctx.end(409, { v: 1, err: 'owned', item: o.item, ...extra });       // already held (bought with Éclats, in euros, or given): never sold twice
    const S = W.tables && W.tables.PS ? W.tables.PS.seasonById(o.season) : null, name = S ? `Saison ${S.num} « ${W.tables.PS.pick(S.name, 'fr')} »` : o.season;
    const consentAt = now();
    const md = { acc: s.id, pack: 'pass', item: o.item, season: o.season, cents: o.cents, ec: 0, cgv: CGV_VERSION, consent_at: new Date(consentAt).toISOString() };
    const r = await stripe('POST', '/checkout/sessions', {
      mode: 'payment', client_reference_id: s.id, locale: 'auto', submit_type: 'pay', expires_at: Math.floor(now() / 1000) + 35 * 60,
      line_items: [{ quantity: 1, price_data: { currency: 'eur', unit_amount: o.cents, product_data: { name: 'Brevet d’officier · passe de saison', description: `FRONT ZÉRO · ${name} : la piste Officier de la saison` } } }],
      metadata: md, payment_intent_data: { metadata: md, description: `FRONT ZÉRO brevet d’officier ${o.season}` },
      custom_text: { submit: { message: 'Le brevet d’officier est activé tout de suite sur ton compte : en payant, tu demandes cet accès immédiat et tu renonces à ton droit de rétractation.' } },
      success_url: ret + 'pay=ok&pk=pass&sid={CHECKOUT_SESSION_ID}', cancel_url: ret + 'pay=cancel',
    });
    if (!r.ok || !r.j.url || !SID_RE.test(String(r.j.id || ''))) { console.error('[pay] commission checkout refused by Stripe:', r.status, hideKeys(r.j && r.j.error && r.j.error.message)); return ctx.end(502, { v: 1, err: 'stripe', ...extra }); }
    const c = W.consent(s.id, { sid: r.j.id, at: consentAt, cgv: CGV_VERSION, pack: o.item }); if (c && c.saved) await c.saved;       // the consent, kept with this session
    ctx.end(200, { v: 1, url: r.j.url, sid: r.j.id, ec: 0, item: o.item, cents: o.cents, ...extra });
  }

  const confirm = ctx => withSession(ctx, async (s, extra) => {
    if (!allowAcct(s.id)) { ctx.req.resume(); return ctx.end(429, { v: 1, err: 'rate_limited', ...extra }, { 'Retry-After': '3' }); }
    const b = await body(ctx, 1024); if (b === null) return;
    const bad = shape(b, ['sid']); if (bad) return ctx.end(400, { v: 1, err: 'schema', path: bad, ...extra });
    if (typeof b.sid !== 'string' || !SID_RE.test(b.sid)) return ctx.end(400, { v: 1, err: 'schema', path: 'sid', ...extra });
    if (mode === 'off') return ctx.end(403, { v: 1, err: 'pay_closed', mode, ...extra });
    if (SID_RE.exec(b.sid)[1] !== mode) return ctx.end(409, { v: 1, err: 'mode', mode, ...extra });       // [paiement-reel] a session of the other mode: never asked, never credited
    if (W) await W.isReady();
    const r = await stripe('GET', '/checkout/sessions/' + encodeURIComponent(b.sid));
    if (r.status === 404) return ctx.end(404, { v: 1, err: 'not_found', ...extra });
    if (!r.ok) return ctx.end(502, { v: 1, err: 'stripe', ...extra });
    if (String(r.j.client_reference_id || '') !== s.id) return ctx.end(403, { v: 1, err: 'not_yours', ...extra });
    const c = credit(r.j, 'confirm');
    if (c.err === 'unpaid') return ctx.end(409, { v: 1, err: 'unpaid', status: r.j.payment_status || null, ...extra });
    if (c.err === 'wallet_loading') return ctx.end(503, { v: 1, err: 'wallet_loading', ...extra });       // [passe-799] the commission waits for the wallet tables
    if (c.err) { console.error('[pay] confirm refused:', c.err, b.sid); return ctx.end(409, { v: 1, err: c.err, ...extra }); }
    await c.saved;
    ctx.end(200, { v: 1, sid: b.sid, pack: c.entry.pack, ec: c.entry.ec, dup: !!c.dup, test: !!c.entry.test, wallet: brief(c.wallet), ...(c.entry.item ? { item: c.entry.item } : null), ...extra });
  });

  /* ---------- [paiement-reel] refunds and chargebacks ---------- */
  /** The account and pack of a payment: the object's own metadata, else its PaymentIntent's (asked to Stripe). -> { acc, md } | null | { retry } */
  async function ownerOf(obj) {
    const md0 = isObj(obj.metadata) ? obj.metadata : {};
    if (typeof md0.acc === 'string' && ACC_RE.test(md0.acc)) return { acc: md0.acc, md: md0, pi: typeof obj.payment_intent === 'string' ? obj.payment_intent : null };
    let pi = typeof obj.payment_intent === 'string' ? obj.payment_intent : null;
    if (!pi && typeof obj.charge === 'string' && CH_RE.test(obj.charge)) { const c = await stripe('GET', '/charges/' + encodeURIComponent(obj.charge)); if (!c.ok) return c.status === 404 ? null : { retry: true }; pi = typeof c.j.payment_intent === 'string' ? c.j.payment_intent : null; }
    if (!pi || !PI_RE.test(pi)) return null;
    const r = await stripe('GET', '/payment_intents/' + encodeURIComponent(pi));
    if (!r.ok) return r.status === 404 ? null : { retry: true };
    const md = isObj(r.j.metadata) ? r.j.metadata : {};
    return typeof md.acc === 'string' && ACC_RE.test(md.acc) ? { acc: md.acc, md, pi } : null;
  }
  /** -> HTTP code for Stripe: 200 (done or nothing to do), 500 (Stripe unreachable: it will send the event again). */
  async function reversal(type, obj) {
    if (!W || !isObj(obj)) return 200;
    if (!!obj.livemode !== (mode === 'live')) return 200;
    tell('event', type, obj);       // [ventes] refunds (partial ones too) and disputes, for ADMIN › VENTES
    if (type === 'charge.refunded' && !obj.refunded) { console.warn('[pay] partial refund, Éclats left as they are (handle by hand):', obj.id, obj.amount_refunded, '/', obj.amount); return 200; }
    if (type === 'charge.dispute.closed' && obj.status !== 'won') return 200;
    if (Plus && !(isObj(obj.metadata) && ACC_RE.test(String(obj.metadata.acc || '')))) { const pr = await Plus.reversal(type, obj); if (pr !== null) return pr; }       // [front-plus] a FRONT+ month's payment (it carries no pack metadata)
    const o = await ownerOf(obj); if (!o) { console.warn('[pay] refund or dispute of an unknown payment:', type, obj.id); return 200; }
    if (o.retry) return 500;
    const why = type === 'charge.refunded' ? 'refund' : 'dispute', back = type === 'charge.dispute.closed';
    const item = o.md.pack === 'pass' && typeof o.md.item === 'string' && /^pass:s\d{1,3}$/.test(o.md.item) ? o.md.item : undefined;       // [passe-799] the commission paid in euros
    const r = W.reverse(o.acc, { pi: o.pi, pack: o.md.pack, ec: o.md.ec, item }, why, back);
    if (r && r.saved) await r.saved;
    if (r && r.ok && !r.dup) console.log(`[pay] ${item ? (back ? 'dispute won: commission given back' : why + ': commission taken back') : back ? 'dispute won: Éclats given back' : why + ': Éclats taken back'} (${item || o.md.pack || '?'}, ${mode})`);
    else if (r && r.err) console.warn('[pay]', why, 'not applied:', r.err, obj.id);
    if (r && r.ok && !r.dup && why === 'refund') mail('refund', { acc: o.acc, key: o.pi, email: (isObj(obj.billing_details) && obj.billing_details.email) || obj.receipt_email || null, what: item ? 'pass' : 'pack', ec: Math.floor(Number(o.md.ec)) || 0, base: Math.floor(Number(o.md.base)) || 0, cents: Math.floor(Number(obj.amount_refunded)) || 0, at: now(), taken: Math.floor(Number(r.taken)) || 0, debt: Math.floor(Number(r.debt)) || 0, ref: refOf(o.pi), sref: o.pi });       // [mails] refunds only (a dispute is the bank's business)
    return 200;
  }

  /** Stripe -> server. Raw body (the signature covers the exact bytes), at most 256 KB. Answers 200 to every verified event, even one it ignores. */
  function webhook(req, res) {
    const done = (code, obj) => { try { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); } catch { /* gone */ } };
    if (req.method !== 'POST') { req.resume(); return done(405, { err: 'method' }); }
    if (!WHSEC || mode === 'off') { req.resume(); return done(503, { err: 'webhook_off' }); }
    const chunks = []; let size = 0, over = false;
    const timer = setTimeout(() => { over = true; req.destroy(); }, 8000);
    req.on('data', d => { if (over) return; size += d.length; if (size > 256 * 1024) { over = true; done(413, { err: 'too_large' }); req.resume(); return; } chunks.push(d); });
    req.on('error', () => { clearTimeout(timer); });
    req.on('end', async () => {
      clearTimeout(timer); if (over) return;
      const raw = Buffer.concat(chunks);
      if (!verifySig(raw, req.headers['stripe-signature'], WHSEC, now())) return done(400, { err: 'signature' });
      let ev = null; try { ev = JSON.parse(raw.toString('utf8')); } catch { return done(400, { err: 'bad_json' }); }
      const type = ev && ev.type, obj = ev && ev.data && ev.data.object;
      try {
        if (isObj(ev) && ev.livemode !== undefined && !!ev.livemode !== (mode === 'live')) { console.warn('[pay] webhook event of the other mode ignored:', type); return done(200, { received: true }); }       // [paiement-reel]
        if (Plus && Plus.handles(type, obj)) {       // [front-plus] invoice.*, customer.subscription.*, a Checkout Session in subscription mode
          const code = await Plus.event(ev);
          if (code !== 200) return done(code, { err: 'retry' });
        } else if (type === 'checkout.session.completed' || type === 'checkout.session.async_payment_succeeded') {
          if (W) await W.isReady();
          const c = credit(obj, 'webhook');
          if (c.err === 'wallet_loading') return done(500, { err: 'retry' });       // [passe-799] the commission needs the wallet tables: Stripe sends it again
          if (c.err && c.err !== 'unpaid') console.error('[pay] webhook credit refused:', c.err, obj && obj.id);
          if (c.saved) await c.saved;
        } else if (type === 'charge.refunded' || type === 'charge.dispute.created' || type === 'charge.dispute.closed') {
          if (W) await W.isReady();
          const code = await reversal(type, obj);
          if (code !== 200) return done(code, { err: 'retry' });
        }
      } catch (e) { console.error('[pay] webhook', type, e && e.message); return done(500, { err: 'server' }); }
      done(200, { received: true });
    });
  }

  return {
    mode, webhook, quote, weekendOn, wallet: W, CGV_VERSION,
    hooks, stripeGet: p => (typeof p === 'string' && /^\/(payment_intents|charges|balance_transactions|checkout\/sessions)\/[A-Za-z0-9_]{6,220}(\?expand%5B%5D=[a-z_.]{3,60})?$/.test(p) ? stripe('GET', p) : Promise.resolve({ ok: false, status: 0, j: {} })),       // [ventes]
    routes: { 'GET /api/pay/wallet': ['read', wallet], 'POST /api/pay/checkout': ['write', checkout], 'POST /api/pay/confirm': ['write', confirm], ...(W ? W.routes({ withSession, body, shape }) : null), ...(Plus ? Plus.routes : null) },       // [front-plus] /api/pay/plus/*
    plus: Plus,       // [front-plus]
  };
}

module.exports = { createPay, PACKS, quote, weekendOn, form, verifySig, SID_RE, CGV_VERSION, modeOf };
