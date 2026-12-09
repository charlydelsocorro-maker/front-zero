// FRONT ZÉRO — what the shop adds to the profile: finishes, cosmetic outfits, equipment ownership, and purchases that debit exactly once.
// Every purchase runs inside a lock shared by all tabs, re-reads the save, checks, debits and writes in one step. A double click and a second tab cannot pay twice.
// Prices are structures ({credits}). There is no payment code here and there must never be any without a server that verifies purchases.
// [no-p2w] NO PAY-TO-WIN: the shop never sells a weapon or equipment (every weapon is free; equipment and accessories are free at their level or bought
// earlier with CREDITS in ARSENAL, profile.gxBuy / attBuy). Only cosmetics are sold here. quote() says notSold / free for a weapon or a piece of equipment
// and purchase() refuses them first.
import { TEST_UNLOCK_ALL, WEAPONS, WEAPON_LEVELS, OUTFITS } from './data.js?v=rc10.14';
import { cleanCos, finishById, isFinish, creditsOf, amountOf, currencyOf, outfitPrice, setQuote, notSold, PASS_ID, isExclusiveId, bundleIds } from './cosmetics.js?v=rc10.14';       // [3-couleurs] bundleIds: a Prestige outfit's colourways, sold together
import { isMelee, meleeById } from './melee-skins.js?v=rc10.14';       // [armes-1p] melee cosmetics: owned ids in cos.fin, the worn one in cos.w.mel (look only, the knife's stats)

const LOCK = 'frontzero-shop';
const inLock = fn => (typeof navigator !== 'undefined' && navigator.locks && navigator.locks.request ? navigator.locks.request(LOCK, fn) : Promise.resolve().then(fn));
/** [paiement-reel] Who decides an Éclats purchase: the server wallet (eclats-wallet.js, signed in), null (a guest, credits, an older server: this
    ledger), or 'offline' (signed in but the server has not answered yet). Waits a few seconds for the wallet module of a signed-in page. */
async function walletFor(cur) {
  if (cur !== 'eclats') return null;
  let tok = null; try { const a = JSON.parse(localStorage.getItem('frontzero.account') || 'null'); tok = a && a.tok; } catch { tok = null; }
  if (!tok) return null;
  for (let i = 0; i < 25 && !globalThis.FZWallet; i++) await new Promise(r => setTimeout(r, 200));
  const W = globalThis.FZWallet; if (!W) return 'offline';
  const mode = W.mode === 'unknown' && W.whenKnown ? await W.whenKnown(6000) : W.mode;
  return mode === 'server' ? W : mode === 'legacy' ? null : 'offline';
}

/** ctx: { key, data, real, save, level(), test? , gear() (the equipment table or null), extraOutfits() } */
export function attachLedger(p, ctx) {
  const d = ctx.data, real = ctx.real, TEST = ctx.test ?? TEST_UNLOCK_ALL;
  const gearItem = id => { const g = ctx.gear && ctx.gear(); return g && Object.hasOwn(g.ITEMS, id) ? g.ITEMS[id] : null; };
  const extra = () => (ctx.extraOutfits ? ctx.extraOutfits() : []) || [];
  const outfitOf = id => OUTFITS.find(o => o.id === id) || extra().find(o => o.id === id) || null;
  const isBase = id => OUTFITS.some(o => o.id === id);

  /** Brings this tab up to date with the save (another tab may have spent or earned since). */
  let seenRaw = null; try { seenRaw = localStorage.getItem(ctx.key); } catch { /* no storage */ }
  p.on(() => { try { seenRaw = localStorage.getItem(ctx.key); } catch { /* no storage */ } });       // our own writes are not news
  function sync() {
    let raw, text; try { text = localStorage.getItem(ctx.key); if (text === seenRaw) return; seenRaw = text; raw = JSON.parse(text || 'null'); } catch { return; }
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return;
    if (Number.isFinite(raw.cr)) d.cr = Math.max(0, Math.floor(raw.cr));
    if (Number.isFinite(raw.ec)) d.ec = Math.max(0, Math.min(1e9, Math.floor(raw.ec)));       // [eclats] local balance, same rule as the credits
    if (Number.isFinite(raw.xp)) d.xp = Math.max(d.xp, Math.floor(raw.xp));
    for (const k of ['weapons', 'outfits']) if (Array.isArray(raw[k])) for (const id of raw[k]) {
      if (!(k === 'weapons' ? WEAPONS : OUTFITS).some(x => x.id === id)) continue;
      if (!real[k].includes(id)) real[k].push(id); if (!d[k].includes(id)) d[k].push(id);
    }
    if (Array.isArray(raw.gxOwned) && Array.isArray(d.gxOwned)) for (const id of raw.gxOwned) if (gearItem(id) && !d.gxOwned.includes(id)) d.gxOwned.push(id);
    const c = cleanCos(raw.cos), m = d.cos;
    for (const k of ['fin', 'out', 'tx']) for (const id of c[k]) if (!m[k].includes(id)) m[k].push(id);
    m.w = c.w; m.outfit = c.outfit;
    m.tx = m.tx.slice(-24);
  }
  if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('storage', e => { if (e.key === ctx.key && e.newValue) { try { sync(); ctx.emit(); } catch { /* the next purchase re-reads it */ } } });

  /* ---------- ownership ---------- */
  // [champion-s1] an exclusive reward is never unlocked by the test mode: only the player who really owns it (granted) can wear or apply it
  const freeTest = id => TEST && !isExclusiveId(id);
  /* [3-couleurs] a Prestige outfit is one item with all its colourways (cosmetics.js bundleIds): owning one colourway owns them all (a save that
     bought one before 5/12/2026 included, guest or not), a purchase grants them all, and none is sold again. Cached per outfit list. */
  let bc = { src: null, n: -1, map: null };
  const sibsOf = id => {
    if (typeof id !== 'string' || isBase(id)) return null;
    const list = extra(); if (bc.src !== list || bc.n !== list.length) bc = { src: list, n: list.length, map: new Map() };
    if (bc.map.has(id)) return bc.map.get(id);
    const o = outfitOf(id), ids = o ? bundleIds(o, list) : null, v = ids && ids.length > 1 ? ids : null;
    if (o) bc.map.set(id, v);       // an id whose module is not loaded yet is asked again later
    return v;
  };
  const outHas = id => { if (d.cos.out.includes(id)) return true; const s = sibsOf(id); return !!s && s.some(x => d.cos.out.includes(x)); };
  const ownsFin = id => isFinish(id) && (freeTest(id) || d.cos.fin.includes(id));
  const ownsOutfit = id => (isBase(id) ? p.owns('outfit', id) : !!outfitOf(id) && (freeTest(id) || outHas(id)));
  const ownsMelee = id => isMelee(id) && (freeTest(id) || d.cos.fin.includes(id));       // [armes-1p]
  const ownsGear = id => { const it = gearItem(id); return !!it && it.live === true && (TEST || it.price === 0 || ctx.level() >= (it.level || 1) || (d.gxOwned || []).includes(id)); };       // [no-p2w] earned at its level, or bought earlier with credits (ARSENAL)
  const levelNeed = (kind, id) => {
    if (kind === 'weapon') return 1;       // [no-p2w] every weapon from the start
    if (kind === 'gear') return gearItem(id)?.level || 1;
    if (kind === 'finish') return finishById(id)?.level || 1;
    if (kind === 'outfit') return outfitOf(id)?.level || 1;
    return 1;
  };
  const levelOkFor = (kind, id) => TEST || ctx.level() >= levelNeed(kind, id);
  // rc8: what the player really owns (bought, earned, given at start, free), TEST_UNLOCK_ALL aside: the shop's « Possédé » label and filter
  const realList = k => (real && Array.isArray(real[k]) ? real[k] : []);
  const realOut = id => (isBase(id) ? realList('outfits').includes(id) : outHas(id)), realFin = id => d.cos.fin.includes(id);       // [3-couleurs] outHas
  const mineOf = (kind, id, set) => {
    if (kind === 'weapon') return WEAPONS.some(w => w.id === id);       // [no-p2w] everyone's
    if (kind === 'gear') { const it = gearItem(id); return !!it && it.live === true && (it.price === 0 || ctx.level() >= (it.level || 1) || (d.gxOwned || []).includes(id)); }
    if (kind === 'finish') return isFinish(id) && realFin(id);
    if (kind === 'melee') return isMelee(id) && d.cos.fin.includes(id);       // [armes-1p]
    if (kind === 'outfit') return !!outfitOf(id) && realOut(id);
    return kind === 'set' && !!set && setQuote(set, realOut, realFin, outfitOf).complete;
  };

  /** What buying this costs right now and whether it can be bought. */
  function quote(kind, id, set) {
    let cost = 0, owned = false, known = true, setInfo = null, ns = false, passTier = null, cur = 'credits';       // [eclats] cur: the currency of the price
    if (kind === 'weapon') { const w = WEAPONS.find(x => x.id === id); known = !!w; cost = 0; owned = !!w; ns = true; }       // [no-p2w] free for everyone, never sold
    else if (kind === 'gear') { const it = gearItem(id); known = !!it && it.live === true; cost = 0; owned = ownsGear(id); ns = true; }       // [no-p2w] never sold here (free at its level, or bought early in ARSENAL)
    else if (kind === 'finish') { const f = finishById(id); known = !!f; cost = amountOf(f?.price); cur = currencyOf(f?.price); owned = ownsFin(id); ns = notSold(f); passTier = f && Number.isInteger(f.passTier) ? f.passTier : null; }
    else if (kind === 'outfit') { const o = outfitOf(id); known = !!o; cost = amountOf(outfitPrice(o)); cur = currencyOf(outfitPrice(o)); owned = ownsOutfit(id); ns = notSold(o); passTier = o && Number.isInteger(o.passTier) ? o.passTier : null; }       // a pass colourway is never sold
    else if (kind === 'melee') { const m = meleeById(id); known = !!m; cost = amountOf(m?.price); cur = currencyOf(m?.price); owned = ownsMelee(id); ns = !m; }       // [armes-1p] a look for the base knife
    else if (kind === 'set') { known = !!set; if (set) { setInfo = TEST ? setQuote(set, () => false, () => false, outfitOf) : setQuote(set, ownsOutfit, ownsFin, outfitOf); cost = setInfo.pay; cur = setInfo.cur; owned = TEST || setInfo.complete; } }       // in test mode the real price is shown
    else known = false;
    const lvlNeed = kind === 'set' && set ? Math.max(levelNeed('outfit', set.outfit), ...set.finishes.map(f => levelNeed('finish', f))) : levelNeed(kind, id);
    const levelOk = TEST || ctx.level() >= lvlNeed, missing = Math.max(0, cost - (cur === 'eclats' ? d.ec : d.cr));
    const free = kind === 'weapon' || kind === 'gear';       // [no-p2w]
    return { kind, id, known, cost, cur, free, price: cur === 'eclats' ? { credits: 0, eclats: cost } : { credits: cost }, owned, mine: TEST ? mineOf(kind, id, set) : owned, levelOk, level: lvlNeed, missing, can: known && !ns && !owned && levelOk && missing === 0 && !TEST, test: TEST, set: setInfo, notSold: ns, passTier, exclusive: isExclusiveId(id), bundle: kind === 'outfit' ? sibsOf(id) : null };       // [3-couleurs] bundle: the colourways one purchase gives (null: this one alone)
  }
  function grant(kind, id, set) {
    if (kind === 'finish' || kind === 'melee') { if (!d.cos.fin.includes(id)) d.cos.fin.push(id); }       // [armes-1p] melee cosmetics share the finishes' list (synced the same way)
    else if (kind === 'outfit') {
      if (isBase(id)) { if (!d.outfits.includes(id)) d.outfits.push(id); if (!real.outfits.includes(id)) real.outfits.push(id); }
      else for (const x of [id, ...(sibsOf(id) || [])]) if (!d.cos.out.includes(x)) d.cos.out.push(x);       // [3-couleurs] a Prestige outfit: every colourway
    } else if (kind === 'set') { const q = setQuote(set, ownsOutfit, ownsFin, outfitOf); if (q.missing.outfit) grant('outfit', q.missing.outfit); for (const f of q.missing.finishes) grant('finish', f); }
  }

  let busy = false, seq = 0;
  Object.assign(p, {
    sync, quote, ownsFin, ownsOutfit, ownsGear, levelNeed, levelOkFor, outfitOf,
    /** [3-couleurs] The colourways sold with this outfit in one purchase (itself included), or null (sold alone). */
    bundleOf: id => sibsOf(id),
    /** Gives an item without credits: the season pass's rewards. kind 'finish' | 'outfit'; source is a label ('pass'). Same lock as purchases,
        after re-reading the save, then saved. A finish may be a season id not registered yet (PASS_ID): it stays inert until registered.
        Resolves { ok, already?, reason? }. Owned items stay owned when TEST_UNLOCK_ALL is turned off. */
    async grant(kind, id, source) {
      if (kind !== 'finish' && kind !== 'outfit') return { ok: false, reason: 'kind' };
      if (kind === 'finish' ? !(isFinish(id) || (typeof id === 'string' && PASS_ID.test(id))) : !(typeof id === 'string' && /^[a-z0-9][a-z0-9_-]{1,39}$/.test(id))) return { ok: false, reason: 'unknown' };
      return inLock(() => {
        sync();
        if (kind === 'finish') { if (d.cos.fin.includes(id)) return { ok: true, already: true }; d.cos.fin.push(id); }
        else if (isBase(id)) { if (real.outfits.includes(id)) return { ok: true, already: true }; real.outfits.push(id); if (!d.outfits.includes(id)) d.outfits.push(id); }
        else { if (d.cos.out.includes(id)) return { ok: true, already: true }; d.cos.out.push(id); }
        ctx.save(); return { ok: true, source: typeof source === 'string' ? source.slice(0, 12) : null };
      });
    },
    /** [eclats] Adds Éclats to the LOCAL balance (pass rewards, login streak, dev grant). Same lock and re-read as a purchase. Resolves the new balance.
        The real wallet will be server-side; nothing here ever debits or credits a real payment. source: a short label for the logs. */
    async awardEclats(n, source) {
      const amount = Math.max(0, Math.floor(+n || 0)); if (!amount) return d.ec;
      return inLock(() => { sync(); d.ec = Math.min(1e9, d.ec + amount); ctx.save(); return d.ec; });
    },
    /** [admin-2] Server adjustments (account-adjust.js): owns, or no longer owns, an item at once, no credits involved. kind 'weapon' | 'outfit' |
        'finish' | 'gear'. The caller holds the shop lock, has called sync() and saves. In the test mode everything stays usable: only what is
        really owned (the save) changes. -> true when the kind is known. */
    setOwned(kind, id, on) {
      if (typeof id !== 'string') return false;
      const put = (list, yes) => { if (!Array.isArray(list)) return; const i = list.indexOf(id); if (yes && i < 0) list.push(id); else if (!yes && i >= 0) list.splice(i, 1); };
      if (kind === 'weapon') { put(real.weapons, on); return true; }       // [no-p2w] the record only: every weapon stays usable
      if (kind === 'outfit') { if (isBase(id)) { put(real.outfits, on); if (!TEST || on) put(d.outfits, on); } else put(d.cos.out, on); return true; }
      if (kind === 'finish' || kind === 'melee') { put(d.cos.fin, on); return true; }
      if (kind === 'gear') { if (!Array.isArray(d.gxOwned)) d.gxOwned = []; put(d.gxOwned, on); return true; }
      return false;
    },
    newToken: () => `${Date.now().toString(36)}-${(++seq).toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    /** One purchase. token: unique for this confirmation, so replaying it never pays twice. Resolves { ok, reason, cost, missing, cr }.
        [paiement-reel] An Éclats item for a signed-in account is bought on the SERVER (eclats-wallet.js -> POST /api/pay/buy, token = its request id):
        the server checks the price, the balance and ownership, debits once; the save then mirrors it. reason 'offline' when the server cannot be
        reached, 'price' when the server's price differs from the one shown. Guests, and an older server without a wallet: the local purchase below. */
    async purchase({ kind, id, set, token }) {
      if (kind === 'weapon' || kind === 'gear') return { ok: false, reason: 'free' };       // [no-p2w] nothing that changes a fight is ever sold
      if (busy) return { ok: false, reason: 'busy' };
      if (TEST) return { ok: false, reason: 'test' };
      const W = await walletFor(quote(kind, id, set).cur);
      if (W === 'offline') return { ok: false, reason: 'offline' };
      if (W) {
        busy = true;
        try {
          sync(); const q = quote(kind, id, set);
          if (!q.known) return { ok: false, reason: 'unknown' };
          if (q.notSold) return { ok: false, reason: 'notSold' };
          if (q.owned) return { ok: false, reason: 'owned' };
          if (!q.levelOk) return { ok: false, reason: 'level', level: q.level };
          if (q.missing > 0) return { ok: false, reason: 'eclats', missing: q.missing, cur: 'eclats' };
          const r = await W.buy({ kind, id: kind === 'set' ? set.id : id, cost: q.cost, rq: token || p.newToken() });
          return r.ok ? { ok: true, cost: r.cost, cur: 'eclats', cr: d.cr, ec: d.ec, repeated: r.repeated } : r;
        } finally { busy = false; }
      }
      busy = true;
      try {
        return await inLock(() => {
          sync();
          if (token && d.cos.tx.includes(token)) return { ok: true, repeated: true, cost: 0, cr: d.cr };
          const q = quote(kind, id, set);
          if (!q.known) return { ok: false, reason: 'unknown' };
          if (q.notSold) return { ok: false, reason: 'notSold' };
          if (q.owned) return { ok: false, reason: 'owned' };
          if (!q.levelOk) return { ok: false, reason: 'level', level: q.level };
          if (q.missing > 0) return { ok: false, reason: q.cur === 'eclats' ? 'eclats' : 'credits', missing: q.missing, cur: q.cur };
          if (q.cur === 'eclats') d.ec -= q.cost; else d.cr -= q.cost;
          grant(kind, id, set);
          if (token) { d.cos.tx.push(token); d.cos.tx = d.cos.tx.slice(-24); }
          ctx.save();
          return { ok: true, cost: q.cost, cur: q.cur, cr: d.cr, ec: d.ec };
        });
      } finally { busy = false; }
    },
    /* ---------- finishes ---------- */
    /** The finish really shown on this weapon: equipped, and still owned. */
    finOf(wid) { const f = d.cos.w[wid]; return f && ownsFin(f) ? f : null; },
    finishMap() { const out = {}; for (const k of Object.keys(d.cos.w)) { const f = p.finOf(k); if (f) out[k] = f; } return out; },
    /** id = null goes back to the factory look. */
    equipFin(wid, id) {
      if (!WEAPONS.some(w => w.id === wid)) return false;
      if (id === null) { sync(); delete d.cos.w[wid]; ctx.save(); return true; }
      if (!ownsFin(id)) return false;
      sync(); d.cos.w[wid] = id; ctx.save(); return true;
    },
    /* ---------- [armes-1p] melee cosmetics: the look of the base knife (melee-skins.js) ---------- */
    ownsMelee,
    /** The melee cosmetic really shown on the knife: worn, and still owned; null = the base knife. */
    meleeOf() { const id = d.cos.w.mel; return id && ownsMelee(id) ? id : null; },
    /** id = null goes back to the base knife. */
    equipMelee(id) {
      if (id === null) { sync(); delete d.cos.w.mel; ctx.save(); return true; }
      if (!ownsMelee(id)) return false;
      sync(); d.cos.w.mel = id; ctx.save(); return true;
    },
    /* ---------- outfits that are not in data.js (ÉCLIPSE) ---------- */
    /** The outfit worn: a special one when it is equipped and owned, otherwise null (data.outfit then applies). */
    specialOutfit() {
      const id = d.cos.outfit; if (!id || isBase(id)) return null;
      const o = outfitOf(id); if (o) return ownsOutfit(id) ? o : null;
      return freeTest(id) || d.cos.out.includes(id) ? { id } : null;      // its module is not loaded yet after a page reload: the id is enough, the game validates it
    },
    wearOutfit(id) {
      if (!ownsOutfit(id)) return false;
      sync();
      if (!isBase(id) && !d.cos.out.includes(id) && outHas(id)) for (const x of sibsOf(id) || []) if (!d.cos.out.includes(x)) d.cos.out.push(x);       // [3-couleurs] owned through another colourway: written in the save (worn after a reload, before the modules load)
      if (isBase(id)) { d.cos.outfit = null; d.outfit = id; } else d.cos.outfit = id;
      ctx.save(); return true;
    },
    outfitWorn(id) { const s = p.specialOutfit(); return s ? s.id === id : d.outfit === id; },
  });
  return p;
}
