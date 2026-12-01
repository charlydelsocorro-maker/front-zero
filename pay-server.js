'use strict';
/* FRONT ZÉRO — Éclats payments, server side, with Stripe Checkout (a page hosted by Stripe: card, Apple Pay, Google Pay and Link, as enabled in the
   Stripe dashboard). Required by account-server.js. Without this file, or without FZ_STRIPE_SECRET, payment is off and the game runs as before.

   Env:
     FZ_STRIPE_SECRET          sk_test_… (test mode: fake cards, no money) or sk_live_… (real money). Never in the page, never in a log.
     FZ_STRIPE_WEBHOOK_SECRET  whsec_… (optional). Stripe then tells the server itself that a session is paid; the return page confirms anyway.
     FZ_PAY_OPEN=1             every signed-in account may pay. Without it, only FZ_ADMINS accounts may: that is how the test mode is tried on the live site.

   Prices are decided HERE: PACKS mirrors eclats.js (a test checks both tables match) and quote() mirrors eclats-offers.js quote(): base 100 É per euro,
   the pack's standard bonus, +15 bonus points from Friday 18:00 to Sunday 23:59 Paris time, the offered part doubled on the account's first purchase.
   The page only says which pack. The Éclats are credited ONCE per Stripe Checkout Session (its id is kept in the account record), whether the page
   confirms first or the webhook does.

   Routes (served through account-server.js http(): same origin rules, JSON, no-store, rate limits; every route but the webhook needs a session):
     GET  /api/pay/wallet                   -> { v, mode: 'off' | 'test' | 'live', open, first, ec, bought: [{ pack, ec, cents, test, at }] }
     POST /api/pay/checkout { pack, back }  -> { v, url, sid, ec }   url: the Stripe page; back: the page address to come back to (same origin as the caller)
     POST /api/pay/confirm  { sid }         -> { v, sid, pack, ec, dup, test, wallet }   409 { err: 'unpaid' } while Stripe has not confirmed the payment
     POST /api/pay/webhook                  Stripe -> server, signed (Stripe-Signature, HMAC-SHA256): checkout.session.completed / async_payment_succeeded
   Log: <data dir>/pay-log.jsonl, append only: { t, at, acc, sid, pack, ec, cents, test, via: 'confirm' | 'webhook' }. */

const fs = require('fs'), path = require('path'), crypto = require('crypto');

/** Same packs as eclats.js (id, Éclats, price in euro cents, tax included). */
const PACKS = Object.freeze([
  Object.freeze({ id: 'p500', eclats: 500, cents: 499 }),
  Object.freeze({ id: 'p1100', eclats: 1100, cents: 999 }),
  Object.freeze({ id: 'p2800', eclats: 2800, cents: 2499 }),
  Object.freeze({ id: 'p6000', eclats: 6000, cents: 4999 }),
]);
const OFFERS = Object.freeze({ BASE_RATE: 100, WEEKEND_POINTS: 15 });
const SID_RE = /^cs_(test|live)_[A-Za-z0-9]{10,200}$/;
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
function weekendOn(t) {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', weekday: 'short', hour: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(t));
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

/** api: { env, store, now, shape, withSession, body, allowAcct, isAdmin, fetch? } */
function createPay(api) {
  const { env, store, shape, withSession, body, allowAcct } = api, now = api.now || Date.now, fetchFn = api.fetch || globalThis.fetch;
  const isAdmin = api.isAdmin || (() => false);
  const SECRET = String(env.FZ_STRIPE_SECRET || '').trim(), WHSEC = String(env.FZ_STRIPE_WEBHOOK_SECRET || '').trim();
  const mode = /^(sk|rk)_test_/.test(SECRET) ? 'test' : /^(sk|rk)_live_/.test(SECRET) ? 'live' : 'off';
  const OPEN = env.FZ_PAY_OPEN === '1';
  const logFile = store && store.dir ? path.join(store.dir, 'pay-log.jsonl') : null;
  console.log(`[pay] stripe: ${mode}${mode === 'off' ? '' : OPEN ? ', open to every account' : ', admin accounts only'}${WHSEC ? ', webhook on' : ''}`);

  const canPay = id => mode !== 'off' && (OPEN || isAdmin(id));
  const walletOf = id => { const w = store.walletOf(id); return w || { ec: 0, bought: [] }; };
  const brief = w => ({ ec: w.ec || 0, bought: (w.bought || []).slice(-10).map(b => ({ pack: b.pack, ec: b.ec, cents: b.cents, test: !!b.test, at: b.at })) });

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
    if (!!cs.livemode !== (mode === 'live')) return { err: 'mode' };
    const md = isObj(cs.metadata) ? cs.metadata : {}, p = PACKS.find(x => x.id === md.pack), acc = String(cs.client_reference_id || '');
    if (!p || cs.amount_total !== p.cents || String(cs.currency || '').toLowerCase() !== 'eur' || md.acc !== acc) return { err: 'mismatch' };
    const ec = Math.floor(Number(md.ec)); if (!(ec > 0 && ec <= p.eclats * 3)) return { err: 'mismatch' };
    const r = store.payCredit(acc, { sid: cs.id, pack: p.id, ec, cents: p.cents, test: !cs.livemode, at: now() });
    if (!r) return { err: 'account' };
    if (!r.dup) { log({ at: r.entry.at, acc, sid: cs.id, pack: p.id, ec, cents: p.cents, test: !cs.livemode, via }); console.log(`[pay] +${ec} Éclats (${p.id}, ${mode}) via ${via}`); }
    return r;
  }

  /* ---------- routes ---------- */
  const wallet = ctx => withSession(ctx, (s, extra) => {
    ctx.req.resume();
    const w = walletOf(s.id);
    ctx.end(200, { v: 1, mode, open: canPay(s.id), first: !(w.bought || []).length, ...brief(w), ...extra });
  });

  const checkout = ctx => withSession(ctx, async (s, extra) => {
    if (!allowAcct(s.id)) { ctx.req.resume(); return ctx.end(429, { v: 1, err: 'rate_limited', ...extra }, { 'Retry-After': '3' }); }
    const b = await body(ctx, 2048); if (b === null) return;
    const bad = shape(b, ['pack', 'back']); if (bad) return ctx.end(400, { v: 1, err: 'schema', path: bad, ...extra });
    if (!canPay(s.id)) return ctx.end(403, { v: 1, err: 'pay_closed', mode, ...extra });
    const p = PACKS.find(x => x.id === b.pack); if (!p) return ctx.end(400, { v: 1, err: 'schema', path: 'pack', ...extra });
    const origin = String(ctx.req.headers.origin || '');
    let back = null; try { back = typeof b.back === 'string' && b.back.length <= 400 ? new URL(b.back) : null; } catch { back = null; }
    if (!back || !/^https?:$/.test(back.protocol) || !origin || back.origin !== origin) return ctx.end(400, { v: 1, err: 'schema', path: 'back', ...extra });
    back.hash = ''; back.searchParams.delete('pay'); back.searchParams.delete('sid');
    const ret = back.href + (back.search ? '&' : '?');
    const w = walletOf(s.id), first = !(w.bought || []).length, q = quote(p, first, weekendOn(now()));
    const md = { acc: s.id, pack: p.id, ec: q.total, base: q.base, offered: q.offered, first: first ? 1 : 0 };
    const r = await stripe('POST', '/checkout/sessions', {
      mode: 'payment', client_reference_id: s.id, locale: 'auto', submit_type: 'pay',
      line_items: [{ quantity: 1, price_data: { currency: 'eur', unit_amount: p.cents, product_data: { name: `${nf(q.total)} Éclats`, description: `FRONT ZÉRO · ${nf(q.base)} + ${nf(q.offered)} offerts` } } }],
      metadata: md, payment_intent_data: { metadata: md, description: `FRONT ZÉRO ${q.total} Éclats` },
      custom_text: { submit: { message: 'Les Éclats sont livrés tout de suite sur ton compte : en payant, tu demandes cette livraison immédiate et tu renonces à ton droit de rétractation.' } },
      success_url: ret + 'pay=ok&sid={CHECKOUT_SESSION_ID}', cancel_url: ret + 'pay=cancel',
    });
    if (!r.ok || !r.j.url || !SID_RE.test(String(r.j.id || ''))) { console.error('[pay] checkout refused by Stripe:', r.status, hideKeys(r.j && r.j.error && r.j.error.message)); return ctx.end(502, { v: 1, err: 'stripe', ...extra }); }
    ctx.end(200, { v: 1, url: r.j.url, sid: r.j.id, ec: q.total, ...extra });
  });

  const confirm = ctx => withSession(ctx, async (s, extra) => {
    if (!allowAcct(s.id)) { ctx.req.resume(); return ctx.end(429, { v: 1, err: 'rate_limited', ...extra }, { 'Retry-After': '3' }); }
    const b = await body(ctx, 1024); if (b === null) return;
    const bad = shape(b, ['sid']); if (bad) return ctx.end(400, { v: 1, err: 'schema', path: bad, ...extra });
    if (typeof b.sid !== 'string' || !SID_RE.test(b.sid)) return ctx.end(400, { v: 1, err: 'schema', path: 'sid', ...extra });
    if (mode === 'off') return ctx.end(403, { v: 1, err: 'pay_closed', mode, ...extra });
    const r = await stripe('GET', '/checkout/sessions/' + encodeURIComponent(b.sid));
    if (r.status === 404) return ctx.end(404, { v: 1, err: 'not_found', ...extra });
    if (!r.ok) return ctx.end(502, { v: 1, err: 'stripe', ...extra });
    if (String(r.j.client_reference_id || '') !== s.id) return ctx.end(403, { v: 1, err: 'not_yours', ...extra });
    const c = credit(r.j, 'confirm');
    if (c.err === 'unpaid') return ctx.end(409, { v: 1, err: 'unpaid', status: r.j.payment_status || null, ...extra });
    if (c.err) { console.error('[pay] confirm refused:', c.err, b.sid); return ctx.end(409, { v: 1, err: c.err, ...extra }); }
    await c.saved;
    ctx.end(200, { v: 1, sid: b.sid, pack: c.entry.pack, ec: c.entry.ec, dup: !!c.dup, test: !!c.entry.test, wallet: brief(c.wallet), ...extra });
  });

  /** Stripe -> server. Raw body (the signature covers the exact bytes), at most 256 KB. Answers 200 to every verified event, even one it ignores. */
  function webhook(req, res) {
    const done = (code, obj) => { try { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); } catch { /* gone */ } };
    if (req.method !== 'POST') { req.resume(); return done(405, { err: 'method' }); }
    if (!WHSEC || mode === 'off') { req.resume(); return done(503, { err: 'webhook_off' }); }
    const chunks = []; let size = 0, over = false;
    const timer = setTimeout(() => { over = true; req.destroy(); }, 8000);
    req.on('data', d => { if (over) return; size += d.length; if (size > 256 * 1024) { over = true; done(413, { err: 'too_large' }); req.resume(); return; } chunks.push(d); });
    req.on('error', () => { clearTimeout(timer); });
    req.on('end', () => {
      clearTimeout(timer); if (over) return;
      const raw = Buffer.concat(chunks);
      if (!verifySig(raw, req.headers['stripe-signature'], WHSEC, now())) return done(400, { err: 'signature' });
      let ev = null; try { ev = JSON.parse(raw.toString('utf8')); } catch { return done(400, { err: 'bad_json' }); }
      const type = ev && ev.type, cs = ev && ev.data && ev.data.object;
      if (type === 'checkout.session.completed' || type === 'checkout.session.async_payment_succeeded') {
        const c = credit(cs, 'webhook');
        if (c.err && c.err !== 'unpaid') console.error('[pay] webhook credit refused:', c.err, cs && cs.id);
      }
      done(200, { received: true });
    });
  }

  return {
    mode, webhook, quote, weekendOn,
    routes: { 'GET /api/pay/wallet': ['read', wallet], 'POST /api/pay/checkout': ['write', checkout], 'POST /api/pay/confirm': ['write', confirm] },
  };
}

module.exports = { createPay, PACKS, quote, weekendOn, form, verifySig, SID_RE };
