// FRONT ZÉRO — the shop's models (TENUES and REVÊTEMENTS tabs): one card per outfit or finish model (its best picture, « 4 variantes » and their colour
// dots, its highest rarity, its price or « dès X », how many you own, NOUVEAU / EN VITRINE), and the model's page with every variant (picture, name,
// rarity, price, state, and the shop's own actions in the detail on the right), the sets that hold one, a weapon picker for the finishes, RETOUR
// (also Escape, the pad's B and the phone's back gesture) back to the same scroll position. Sort (Rareté / Prix / Nom / Nouveautés) and search.
// The grouping is shop-groups.js (pure data). Loaded by shop-ui.js, which keeps its flat list if this module fails. Prices, the ledger, the weekly
// selection, the pass and exclusive sections are shop-ui.js's, unchanged.
import { notSold, isExclusive } from './cosmetics.js?v=rc10.22';
import { groupOutfits, groupFinishes, groupMelee, groupOf, modelName, variantName, topRarity, swatchOf, norm, matches, sortGroups, coverOf, SORTS, tx } from './shop-groups.js?v=rc10.22';

const CSS = `
.fzg-tools .fzs-chips{gap:8px 10px}
.fzg-search{position:relative;display:flex;align-items:center;flex:1 1 220px;min-width:170px;max-width:380px;height:34px;background:rgba(0,0,0,.32);border:1px solid var(--line2);transition:border-color .12s,box-shadow .12s}
.fzg-search:focus-within{border-color:var(--amber);box-shadow:0 0 0 1px rgba(232,166,40,.32)}
.fzg-search svg{flex:none;width:15px;height:15px;margin:0 7px 0 10px;color:var(--dim)}
.fzg-search input{flex:1;min-width:0;height:100%;padding:0 6px 0 0;background:none;border:0;outline:0;color:var(--white);font:inherit;font-size:16px;letter-spacing:.02em}
.fzg-search input::placeholder{color:var(--dim);opacity:.9}
.fzg-search input::-webkit-search-cancel-button{display:none}
.fzg-clear{flex:none;display:grid;place-items:center;width:34px;height:100%;padding:0;background:none;border:0;border-left:1px solid var(--line);color:var(--dim)!important;font-size:19px!important;line-height:1;cursor:pointer}
.fzg-clear:hover{color:var(--white)!important;background:rgba(255,255,255,.05)}.fzg-clear[hidden]{display:none}
.fzg-grid{grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:14px 12px;padding:5px 5px 0 0}
.fzs-card.fzg-card{cursor:pointer}
.fzg-card.is-stack{box-shadow:4px -4px 0 -1px #12150f,4px -4px 0 0 rgba(201,185,143,.24),8px -8px 0 -2px #0e100c,8px -8px 0 -1px rgba(201,185,143,.12)}
.fzg-card.is-sel{background:#262a1e;border-color:var(--amber);border-left-color:var(--r,var(--amber));box-shadow:inset 0 0 0 1px rgba(232,166,40,.45),4px -4px 0 -1px #12150f,4px -4px 0 0 rgba(232,166,40,.45),8px -8px 0 -2px #0e100c,8px -8px 0 -1px rgba(232,166,40,.2)}
.fzg-hit{position:absolute;inset:0;z-index:3;width:100%;height:100%;margin:0;padding:0;background:none;border:0;cursor:pointer}
.fzg-hit:focus-visible{outline:2px solid var(--amber);outline-offset:2px}
.fzg-card .fzs-pic::after{content:"";position:absolute;left:0;right:0;bottom:0;height:48%;z-index:1;background:linear-gradient(180deg,rgba(10,12,8,0),rgba(10,12,8,.86));pointer-events:none}
.fzg-card .fzs-pic img{transition:transform .25s ease}
.fzg-card:hover .fzs-pic img{transform:scale(1.035)}
.fzg-dots{position:absolute;left:8px;bottom:7px;z-index:4;display:flex;align-items:center;gap:5px;max-width:calc(100% - 16px)}
.fzg-dot{flex:none;width:15px;height:15px;min-width:0!important;min-height:0!important;margin:0;padding:0;border-radius:50%;border:1px solid rgba(244,236,216,.6);background:linear-gradient(135deg,var(--a) 0 52%,var(--b) 52% 100%);box-shadow:0 1px 3px rgba(0,0,0,.6);cursor:pointer;transition:transform .12s,border-color .12s}
.fzg-dot:hover{transform:scale(1.28);border-color:var(--amber)}
.fzg-dot.is-pass{border-color:#9fc0e8;box-shadow:0 0 0 1px rgba(159,192,232,.45)}.fzg-dot.is-excl{border-color:#ff3f5f}
.fzg-dot.is-sel{border:2px solid var(--amber)}
.fzg-more{pointer-events:none;font-size:12.5px;font-weight:800;letter-spacing:.04em;color:var(--sand);text-shadow:0 1px 2px #000}
.fzg-tag{position:absolute;left:0;top:0;z-index:4;pointer-events:none;padding:2px 9px;font-size:12px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#17140a;background:var(--amber)}
.fzg-tag.is-new{background:var(--green);color:#0e1609}
.fzg-own{position:absolute;right:6px;top:6px;z-index:4;pointer-events:none;display:inline-flex;align-items:center;gap:4px;height:22px;padding:0 7px;font-size:13px;font-weight:800;line-height:1;letter-spacing:.03em;font-variant-numeric:tabular-nums;color:var(--dim);background:rgba(10,12,8,.84);border:1px solid var(--line2)}
.fzg-own svg{width:11px;height:11px;flex:none}
.fzg-own.some{color:var(--green);border-color:rgba(143,196,106,.65)}.fzg-own.all{color:#10190a;background:var(--green);border-color:var(--green)}
.fzg-card .fzs-name{font-size:19px;font-weight:800;letter-spacing:.05em;text-transform:uppercase}
.fzg-sub{display:block;font-size:13.5px;color:var(--dim);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fzg-sub b{font-weight:700;color:var(--r,var(--sand))}
.fzg-go{flex:none;display:inline-flex;align-items:center;gap:3px;font-size:12px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:var(--dim);transition:color .12s}
.fzg-go svg{width:8px;height:13px}
.fzg-card:hover .fzg-go,.fzg-card:focus-within .fzg-go{color:var(--amber)}
.fzs-price.fzg-all{color:var(--green)}
.fzg-page{display:flex;flex-direction:column;gap:12px;min-width:0}
.fzg-phead{position:sticky;top:0;z-index:6;display:flex;align-items:center;gap:10px 16px;margin:-14px -18px 0 -22px;padding:12px 18px 11px 22px;background:linear-gradient(180deg,#161a12,#12150f);border-bottom:1px solid var(--line2);box-shadow:0 10px 18px -12px rgba(0,0,0,.9)}
.fzg-back{flex:none;display:inline-flex;align-items:center;gap:7px;min-height:44px;padding:0 18px 0 16px;background:rgba(232,166,40,.1);border:1px solid var(--amber);font-size:16px!important;font-weight:800!important;letter-spacing:.12em;text-transform:uppercase;color:var(--white)!important;cursor:pointer;clip-path:polygon(9px 0,100% 0,100% 100%,9px 100%,0 50%)}
.fzg-back svg{width:8px;height:13px;color:var(--amber)}
.fzg-back:hover{background:rgba(232,166,40,.24)}
.fzg-ptitle{flex:1;min-width:0;display:grid;gap:2px}
.fzg-ptitle small{font-size:12.5px;font-weight:800;letter-spacing:.18em;text-transform:uppercase;color:var(--amber);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fzg-ptitle h3{margin:0;font-size:29px;line-height:1;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--white);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fzg-phead .fzg-own{position:static;height:28px;padding:0 10px;font-size:14px}
.fzg-pmeta{margin-top:4px;display:flex;flex-wrap:wrap;align-items:center;gap:6px 14px;font-size:15px;color:var(--sand)}
.fzg-pmeta .fzs-price{font-size:17px;font-weight:800}
.fzg-strip{display:flex;align-items:center;gap:6px;padding:0 2px}
.fzg-weap{display:grid;gap:6px;min-width:0}
.fzg-weap>span{font-size:12.5px;font-weight:800;letter-spacing:.16em;text-transform:uppercase;color:var(--dim)}
.fzg-wlist{display:flex;gap:6px;min-width:0;overflow-x:auto;padding:0 0 5px;scrollbar-width:thin;scrollbar-color:#3c4133 transparent;scroll-snap-type:x proximity}
.fzg-w{flex:none;display:grid;justify-items:center;align-content:center;gap:1px;width:94px;min-height:58px;padding:3px 4px;background:var(--pan);border:1px solid var(--line);cursor:pointer;scroll-snap-align:start;transition:border-color .12s,background .12s}
.fzg-w img{width:82px;height:34px;object-fit:contain}
.fzg-w b{max-width:100%;font-size:12.5px;font-weight:700;color:var(--dim);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fzg-w:hover{border-color:var(--line2)}.fzg-w[aria-pressed=true]{border-color:var(--amber);background:rgba(232,166,40,.14)}.fzg-w[aria-pressed=true] b{color:var(--white)}
.fzg-vgrid{grid-template-columns:repeat(auto-fill,minmax(200px,1fr))}
@media (min-width:1500px){.fzg-vgrid{grid-template-columns:repeat(auto-fill,minmax(240px,1fr))}}
.fzg-page[data-kind=outfit] .fzg-vgrid .fzs-pic{aspect-ratio:4/3}
.fzg-page[data-kind=outfit] .fzg-vgrid .fzs-pic img{object-position:50% 45%}
.fzg-one .fzs-name{font-size:19px;font-weight:800;letter-spacing:.05em;text-transform:uppercase}
.fzg-sets{display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:9px}
.fzg-set{display:grid;grid-template-columns:116px minmax(0,1fr);align-items:center;gap:10px;min-height:66px;padding:0;text-align:left;background:var(--pan);border:1px solid var(--line);border-left:3px solid var(--r,#6c7264);cursor:pointer;transition:background .12s}
.fzg-set:hover{background:var(--pan2)}
.fzg-set .fzs-pic{height:100%}
.fzg-setinfo{display:grid;gap:1px;min-width:0;padding:6px 10px 6px 0}
.fzg-setinfo>b{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:16px;font-weight:700;line-height:1.1;color:var(--white)}
.fzg-setinfo>small{font-size:13.5px;color:var(--dim)}
.fzg-none{padding:34px 12px}
.fzg-wrl{display:flex;align-items:center;gap:8px;align-self:flex-start;min-height:44px;padding:0 14px;background:transparent;border:1px solid var(--line2);font-size:15px!important;font-weight:700!important;letter-spacing:.08em;text-transform:uppercase;color:var(--sand)!important;cursor:pointer}
.fzg-wrl::after{content:"›";font-size:19px;line-height:1;color:var(--amber)}
.fzg-wrl:hover{border-color:var(--amber);color:var(--white)!important}
.fzg-vlink{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;min-height:44px;padding:4px 12px;background:rgba(232,166,40,.07);border:1px solid rgba(232,166,40,.45);font-size:15.5px!important;font-weight:700!important;letter-spacing:.06em;color:var(--white)!important;text-align:left;cursor:pointer}
.fzg-vlink:hover{background:rgba(232,166,40,.16)}
.fzg-vlink .fzg-strip{flex:none}
.fzg-vlink .fzg-dot{pointer-events:none}
@media (prefers-reduced-motion:reduce){.fzg-card .fzs-pic img,.fzg-dot,.fzg-go{transition:none}.fzg-card:hover .fzs-pic img{transform:none}}
@media (pointer:coarse){.fzg-search{height:44px}.fzg-dot{pointer-events:none}.fzg-w{min-height:62px}}
@media (max-width:1180px){.fzg-grid,.fzg-vgrid{grid-template-columns:repeat(auto-fill,minmax(180px,1fr))}}
@media (max-width:820px){.fzg-search{flex:1 1 100%;max-width:none;height:44px}.fzg-phead{margin:-12px -16px 0;padding:8px 16px 8px}.fzg-ptitle h3{font-size:22px}.fzg-ptitle small{font-size:11.5px;letter-spacing:.14em}
.fzg-phead .fzg-own{height:26px;padding:0 7px;font-size:13px}.fzg-back{padding:0 13px 0 14px;font-size:15px!important}.fzg-card .fzs-name{font-size:17px}.fzg-sets{grid-template-columns:minmax(0,1fr)}.fzg-set{grid-template-columns:112px minmax(0,1fr)}
.fzg-grid,.fzg-vgrid{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px 9px}.fzg-dot{width:13px;height:13px}.fzg-dots{gap:4px;left:6px;bottom:6px}.fzg-own{right:5px;top:5px;height:20px;padding:0 5px;font-size:12px}}
@media (min-width:821px) and (max-height:500px){.fzs-list .fzs-intro{display:none}.fzs-list .fzs-filters{flex-direction:row;flex-wrap:nowrap;align-items:center;gap:10px;margin:0 -18px 10px -22px;padding:0 18px 3px 22px;overflow-x:auto;scrollbar-width:none}.fzs-list .fzs-filters::-webkit-scrollbar{display:none}
.fzs-list .fzs-frow{flex:none}.fzs-list .fzs-chips{flex:none;flex-wrap:nowrap}.fzs-list .fzs-chip{flex:none}.fzs-list .fzs-flabel,.fzs-list .fzs-count{display:none}.fzg-search{flex:none;width:210px;min-width:0}
.fzg-phead{padding-top:6px;padding-bottom:6px}.fzg-ptitle h3{font-size:22px}.fzg-back{min-height:44px}.fzg-w{min-height:52px}.fzg-w img{height:28px}}
/* [boutique-paysage] 10/12: phones in landscape (wider than 820, at most 500 tall): the week's band took 170 of 388 px and left 125 px to the items.
   One compact row (title + clock; the legend and the fair-play line stay in portrait and on computers), purchase buttons on one line. */
@media (min-width:821px) and (max-height:500px){html.fzm-bar.fz2ui .fzs-top.fzs-top,.fzs-top{min-height:0;padding-top:2px;padding-bottom:2px}
.fzs-wband{flex-wrap:nowrap;gap:6px 18px;padding:5px 18px 6px 14px}.fzs-wl{gap:1px;flex:1 1 auto}.fzs-wl small{font-size:11px;letter-spacing:.16em}.fzs-wl h3{font-size:17px}.fzs-wl>p{display:none}
.fzs-wr{gap:2px;justify-items:end}.fzs-wr small{font-size:10.5px}.fzs-clock b{font-size:17px;padding:2px 5px}.fzs-clock i{font-size:12px;margin:0 6px 0 2px}
.fzs-view{max-height:24vh}.fzs-btn{min-height:44px;padding:0 8px;font-size:14px!important;letter-spacing:.04em}.fzs-acts{padding-top:8px}}
`;
const CHEV = '<svg viewBox="0 0 8 13" aria-hidden="true"><path d="M1.5 1.5l5 5-5 5" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>';
const CHEV_L = '<svg viewBox="0 0 8 13" aria-hidden="true"><path d="M6.5 1.5l-5 5 5 5" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>';
const CHECK = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 6.4l2.7 2.7L10.2 3.3" fill="none" stroke="currentColor" stroke-width="2.1"/></svg>';
const LENS = '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="6.8" cy="6.8" r="5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M10.6 10.6l4 4" stroke="currentColor" stroke-width="1.9"/></svg>';
const icon = s => { const t = document.createElement('span'); t.innerHTML = s; return t.firstChild; };
const hex = h => '#' + ((h >>> 0) & 0xffffff).toString(16).padStart(6, '0');
const MAXD = 7;       // colour dots on a model's card (then « +n »)

/** ctx: what shop-ui.js lends (see its call). Returns the hooks shop-ui.js calls; every one is guarded there. */
export function createGroupView(ctx) {
  const { el, T, lang, st, root, listEl, sfx, rarityOf, pickLang } = ctx;
  if (!document.getElementById('fzg-shop-style')) { const s = document.createElement('style'); s.id = 'fzg-shop-style'; s.textContent = ctx.scopeCss(CSS, ':where([data-fid="shop:screen"])', ':where(.fzs[data-fid="shop:screen"])'); document.head.append(s); }
  const X = (k, p) => tx(k, lang(), p);
  const KIND = { outfits: 'outfit', finishes: 'finish', melee: 'melee' }, TAB = { outfit: 'outfits', finish: 'finishes', melee: 'melee' };       // melee: [no-p2w] the slot for melee cosmetics (a 'melee' tab + ctx.melee())
  const S = { sort: 'rarity', q: '', page: null, saved: null, lastTab: st.tab, hist: 0, ignorePops: 0, pushLater: false, alive: true };
  const on = tab => !!KIND[tab];
  const names = kind => (kind === 'outfit' ? { outfit: o => ctx.outfitName(o) } : { finish: f => ctx.finishLabel(f) });
  const rarityFn = kind => (kind === 'outfit' ? ctx.outfitRarity : null);
  const groupsOf = kind => (kind === 'outfit' ? groupOutfits(ctx.outfits()) : kind === 'melee' ? groupMelee(ctx.melee ? ctx.melee() : []) : groupFinishes(ctx.finishes()));
  const sold = x => !notSold(x), excl = x => isExclusive(x);
  const nameOf = g => modelName(g, lang(), names(g.kind)), vname = (g, x) => variantName(g, x, lang(), names(g.kind));
  const quote = (g, x) => ctx.quote(g.kind, x.id);
  const phone = () => { try { return matchMedia('(max-width:820px)').matches; } catch { return false; } };

  /* ---------- what a model says: rarity, owned, price, this week ---------- */
  const weekIds = kind => { const w = ctx.week(), out = new Set(); for (const k of w.keys || []) if (k.startsWith(kind + ':')) out.add(k.slice(kind.length + 1)); return out; };
  function infoOf(g) {
    const w = ctx.week(), fresh = ctx.fresh(), per = {}; let owned = 0, soldN = 0, passN = 0, tag = null, featured = false;
    for (const x of g.items) {
      const k = g.kind + ':' + x.id, q = quote(g, x);
      if (w.featured === k) featured = true;
      if ((w.keys || []).includes(k)) { if (fresh.has(k)) tag = 'new'; else if (!tag) tag = 'week'; }
      if (ctx.mine(q)) owned++;
      if (!sold(x)) { if (!excl(x)) passN++; continue; }
      soldN++; if (ctx.mine(q) || !(q.cost > 0)) continue;
      const c = q.cur === 'eclats' ? 'eclats' : 'credits'; (per[c] = per[c] || []).push(q.cost);
    }
    const curs = ['credits', 'eclats'].filter(c => per[c]), rar = topRarity(g, rarityFn(g.kind));
    return { name: nameOf(g), rar, rank: rarityOf(rar).rank, tag: featured ? 'featured' : tag, shownTag: tag || (featured ? 'week' : null), owned, n: g.items.length, per, curs, soldN, passN,
      price: curs.length ? { cur: curs[0], amount: Math.min(...per[curs[0]]) } : null, varied: curs.length > 1 || curs.some(c => new Set(per[c]).size > 1), mapName: g.items.every(x => x.mapName && x.mapName === g.items[0].mapName) ? g.items[0].mapName : null };       // a map outfit's map (the map finishes span every map: none)
  }
  function priceEl(i) {
    if (!i.curs.length) return el('span', { class: 'fzs-price' + (i.soldN ? ' fzg-all' : ' fzs-pass'), text: i.soldN ? '✓ ' + X('allOwned') : T('store.passMark') });
    const head = X('from', { p: '' }).trim();
    return el('span', { class: 'fzs-price' }, i.varied ? head + ' ' : null, ...i.curs.flatMap((c, k) => [k ? ' · ' : null, ctx.EC.amountEl(c, Math.min(...i.per[c]), lang())]));
  }
  /** [3-couleurs] A Prestige model sold with all its colourways: its mark « 3 coloris inclus » (shop-ui.js bundleTag), or null. */
  const bundleMark = (g, fid) => { if (g.kind !== 'outfit' || typeof ctx.bundleTag !== 'function') return null; for (const x of g.items) { const b = quote(g, x).bundle; if (Array.isArray(b) && b.length > 1) return ctx.bundleTag(b, fid); } return null; };
  const ownBadge = (i, extra) => el('span', { class: `fzg-own${i.owned ? (i.owned >= i.n ? ' all' : ' some') : ''}`, 'data-fid': 'shop:model-owned', title: X('owned', { x: i.owned, n: i.n }), 'aria-label': X('owned', { x: i.owned, n: i.n }) }, i.owned ? icon(CHECK) : null, extra ? X('owned', { x: i.owned, n: i.n }) : `${i.owned}/${i.n}`);
  const coverFor = g => coverOf(g, { featured: (ctx.week().featured || '').startsWith(g.kind + ':') ? ctx.week().featured.slice(g.kind.length + 1) : null, week: weekIds(g.kind), picture: x => ctx.hasPicture(g.kind, x), sold, rarity: rarityFn(g.kind) });
  const dot = (g, x, selId, inert) => { const c = swatchOf(x), pass = !sold(x) && !excl(x);
    return el(inert ? 'i' : 'button', { ...(inert ? {} : { type: 'button', tabindex: '-1', 'data-fid': `${sold(x) ? 'shop:item' : 'shop:dot'}:${g.kind}:${x.id}`, onclick: e => { e.stopPropagation(); openModel(g, x.id); } }),
      class: `fzg-dot${pass ? ' is-pass' : excl(x) ? ' is-excl' : ''}${x.id === selId ? ' is-sel' : ''}`, style: `--a:${hex(c[0])};--b:${hex(c[2])}`, title: vname(g, x), 'aria-label': inert ? null : vname(g, x) }); };

  /* ---------- the model's card ---------- */
  function modelCard(g, i, selId) {
    const tab = TAB[g.kind], cover = coverFor(g), it = ctx.itemOf(tab, cover.id), r = rarityOf(i.rar), selIn = g.items.some(x => x.id === selId);
    const pic = ctx.picture(it);
    if (i.shownTag) pic.append(el('span', { class: 'fzg-tag' + (i.shownTag === 'new' ? ' is-new' : ''), 'data-fid': 'shop:model-tag', text: X(i.shownTag === 'new' ? 'isNew' : 'inWeek') }));
    pic.append(ownBadge(i), el('span', { class: 'fzg-dots' }, g.items.slice(0, MAXD).map(x => dot(g, x, selId)), g.items.length > MAXD ? el('span', { class: 'fzg-more', text: '+' + (g.items.length - MAXD) }) : null));
    const label = `${i.name} · ${X('variants', { n: i.n })} · ${pickLang(r.n, lang())} · ${X('owned', { x: i.owned, n: i.n })}`;
    return el('div', { class: `fzs-card fzg-card is-stack${selIn ? ' is-sel' : ''}`, style: `--r:${r.color}`, 'data-model': g.key },
      el('button', { type: 'button', class: 'fzg-hit', 'data-fid': `shop:model:${g.kind}:${g.key}`, 'aria-label': label, title: X('open', { n: i.n }), onclick: () => openModel(g) }),
      pic,
      el('span', { class: 'fzs-info' }, el('span', { class: 'fzs-name', text: i.name }),
        el('span', { class: 'fzg-sub' }, el('b', { text: pickLang(r.n, lang()) }), ' · ', X('variants', { n: i.n }), i.mapName ? ' · ' + i.mapName : null),
        bundleMark(g, 'shop:model-bundle'),       // [3-couleurs]
        el('span', { class: 'fzs-row' }, priceEl(i), el('span', { class: 'fzg-go', 'aria-hidden': 'true' }, icon(CHEV)))));
  }

  /** The sale section of a grouped tab: one card per model holding a shown item (a model of one variant keeps the shop's own card). */
  function grid(title, items) {
    const kind = KIND[st.tab], vis = new Set(items.map(it => it.id)), selId = st.sel[st.tab];
    const shown = groupsOf(kind).filter(g => g.items.some(x => vis.has(x.id)));
    const infos = new Map(shown.map(g => [g, infoOf(g)])), sorted = sortGroups(shown, S.sort, lang(), g => infos.get(g));
    const box = el('div', { class: 'fzs-grid fzg-grid', 'data-fid': 'shop:models' }, sorted.map(g => { if (g.items.length > 1) return modelCard(g, infos.get(g), selId); const it = ctx.itemOf(st.tab, g.items[0].id), c = it ? ctx.card(it) : null; if (c) c.classList.add('fzg-one'); return c; }).filter(Boolean));
    if (!title) return box;
    return el('section', { class: 'fzs-sec', 'data-fid': 'shop:sec:sale' }, el('h4', { class: 'fzs-sech' }, el('span', { text: title }), el('small', { text: X(sorted.length === 1 ? 'models1' : 'models', { n: sorted.length }) })), box);
  }

  /* ---------- sort and search (kept while the shop is open; the search is cleared on a tab change) ---------- */
  let qTimer = 0, index = { key: '', map: null };
  const input = el('input', { type: 'search', enterkeyhint: 'search', autocomplete: 'off', spellcheck: 'false', 'data-fid': 'shop:search',
    oninput: () => { S.q = input.value; clearBtn.hidden = !S.q; clearTimeout(qTimer); qTimer = setTimeout(() => { if (S.alive) ctx.redrawResults(); }, 110); },
    onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); input.blur(); } } });
  const clearBtn = el('button', { type: 'button', class: 'fzg-clear', hidden: true, 'data-fid': 'shop:search-clear', onclick: () => { setQuery(''); input.focus({ preventScroll: true }); } }, '×');
  const searchBox = el('label', { class: 'fzg-search' }, icon(LENS), input, clearBtn);
  function setQuery(q) { clearTimeout(qTimer); S.q = q; input.value = q; clearBtn.hidden = !q; ctx.redrawResults(); }
  const SORT_LABEL = { rarity: 'sortRarity', price: 'sortPrice', name: 'sortName', new: 'sortNew' };
  function toolbar() {
    input.placeholder = X(phone() ? 'searchShort' : 'search'); input.setAttribute('aria-label', X('search')); clearBtn.setAttribute('aria-label', X('clear')); clearBtn.title = X('clear');
    const seg = el('div', { class: 'fzs-seg', role: 'group', 'aria-label': X('sortLabel') }, SORTS.map(id => el('button', { type: 'button', 'aria-pressed': S.sort === id ? 'true' : 'false', 'data-fid': 'shop:sort:' + id,
      onclick: () => { if (S.sort === id) return; S.sort = id; sfx('ui'); for (const b of seg.children) b.setAttribute('aria-pressed', b.dataset.fid === 'shop:sort:' + id ? 'true' : 'false'); ctx.redrawResults(); } }, X(SORT_LABEL[id]))));
    return el('div', { class: 'fzs-frow fzg-tools' }, el('span', { class: 'fzs-flabel', text: X('sortLabel') }), el('div', { class: 'fzs-chips' }, seg, searchBox));
  }
  /** True when an item (its model's name, its own names, its map) matches the search. */
  function match(it) {
    if (!S.q || !on(st.tab)) return true;
    const kind = KIND[st.tab], key = kind + '|' + lang() + '|' + (kind === 'outfit' ? ctx.outfits().length : ctx.finishes().length);
    if (index.key !== key) {       // each item: its model's name, its own name in the model, its full label, its map
      const m = new Map(), full = y => (kind === 'outfit' ? ctx.outLabel(y) : ctx.finishLabel(y));
      for (const g of groupsOf(kind)) { const t = norm(nameOf(g)); for (const x of g.items) m.set(x.id, t + ' | ' + norm([vname(g, x), full(x), x.mapName || ''].join(' | '))); }
      index = { key, map: m };
    }
    return matches(index.map.get(it.id) || '', S.q);
  }
  const noMatch = () => el('div', { class: 'fzs-empty fzg-none', 'data-fid': 'shop:search-empty' }, el('p', { text: X('noMatch', { q: S.q }) }), el('button', { type: 'button', class: 'fzs-reset', 'data-fid': 'shop:search-reset', onclick: () => { sfx('ui'); setQuery(''); input.focus({ preventScroll: true }); } }, X('clearSearch')));
  const countText = items => {       // « 14 modèles · 41 articles »: the models of the items on sale, then the items
    const vis = new Set(items.filter(it => !it.q.notSold).map(it => it.id)), n = groupsOf(KIND[st.tab]).filter(g => g.items.some(x => vis.has(x.id))).length;
    return `${X(n === 1 ? 'models1' : 'models', { n })} · ${items.length === 1 ? T('store.count1') : T('store.count', { n: items.length })}`;
  };

  /* ---------- the model's page ---------- */
  // the phone's back gesture: a history entry while a model's page is open, only where that gesture exists (touch screens); keyboard, mouse and pad use RETOUR / Escape / B
  const touch = () => { try { return matchMedia('(pointer: coarse)').matches; } catch { return false; } };
  const histPush = () => { try { if (!touch()) return; if (S.ignorePops) { S.pushLater = true; return; } history.pushState({ ...(history.state && typeof history.state === 'object' ? history.state : {}), fzShopModel: 1 }, ''); S.hist = 1; } catch { S.hist = 0; } };
  const histPop = () => { try { if (S.pushLater) { S.pushLater = false; return; } if (S.hist && history.state && history.state.fzShopModel) { S.hist = 0; S.ignorePops++; history.back(); } } catch { /* the page stays closed */ } };
  const onPop = () => {       // the phone's back gesture (or the browser's back) while a model's page is open: back to the models
    if (S.ignorePops) { S.ignorePops--; if (S.pushLater && S.page) { S.pushLater = false; histPush(); } return; }
    if (S.page && S.alive) { S.hist = 0; closeModel(true); }
  };
  addEventListener('popstate', onPop);
  function openModel(g, id) {
    const tab = TAB[g.kind];
    if (g.items.length < 2) { ctx.pick(g.items[0].id); return; }
    const sel = st.sel[tab], worn = g.items.find(x => { try { return ctx.isOn(ctx.itemOf(tab, x.id)); } catch { return false; } });
    const v = id || (g.items.some(x => x.id === sel) ? sel : worn ? worn.id : coverFor(g).id);
    S.saved = { list: listEl.scrollTop, root: root.scrollTop, key: g.key }; S.page = { tab, key: g.key }; S.lastTab = tab; histPush(); sfx('ui');
    const changed = st.sel[tab] !== v; st.sel[tab] = v;
    ctx.drawList(); ctx.drawDetail(); if (changed) ctx.syncPreview();
    listEl.scrollTop = 0;
    if (phone()) { const a = listEl.getBoundingClientRect().top, b = root.getBoundingClientRect().top; root.scrollTop += a - b; }
    (listEl.querySelector(`.fzg-vgrid [data-fid$=":${String(v).replace(/["\\]/g, '')}"]`) || listEl.querySelector('.fzg-back'))?.focus({ preventScroll: true });
  }
  function closeModel(viaPop) {
    if (!S.page) return false;
    const sv = S.saved, key = S.page.key, kind = KIND[S.page.tab]; S.page = null; S.saved = null;
    if (!viaPop) histPop();
    sfx('ui'); ctx.drawList(); ctx.drawDetail();
    if (sv) { listEl.scrollTop = sv.list; root.scrollTop = sv.root; }
    listEl.querySelector(`[data-fid="shop:model:${kind}:${String(key).replace(/["\\]/g, '')}"]`)?.focus({ preventScroll: true });
    return true;
  }
  function weaponPicker() {
    const cur = ctx.target(), first = [ctx.primary(), ctx.secondary()], list = ctx.weapons(), order = [...list.filter(w => first.includes(w.id)), ...list.filter(w => !first.includes(w.id))];
    const strip = el('div', { class: 'fzg-wlist', role: 'group', 'aria-label': X('onWeapon'), 'data-fid': 'shop:model-weapons' }, order.map(w => el('button', { type: 'button', class: 'fzg-w', 'aria-pressed': w.id === cur ? 'true' : 'false', 'data-fid': 'shop:model-weapon:' + w.id, title: w.name,
      onclick: () => { if (ctx.target() === w.id) return; sfx('ui'); ctx.setTarget(w.id); } }, el('img', { alt: '', loading: 'lazy', decoding: 'async', src: ctx.weaponPic(w.id), onerror: e => e.target.remove() }), el('b', { text: w.name }))));
    return el('div', { class: 'fzg-weap' }, el('span', { text: X('onWeapon') }), strip);
  }
  const setRow = s => {
    const it = ctx.itemOf('sets', s.id); if (!it) return null;
    const q = it.q, r = rarityOf(it.rarity);
    return el('button', { type: 'button', class: 'fzg-set', style: `--r:${r.color}`, 'data-fid': 'shop:model-set:' + s.id, title: X('seeSet'), 'aria-label': `${X('seeSet')} · ${it.name}`, onclick: () => { sfx('ui'); ctx.focus({ tab: 'sets', id: s.id }); } }, ctx.picture(it),
      el('span', { class: 'fzg-setinfo' }, el('b', { text: it.name }), el('small', { text: it.sub }),
        el('span', { class: 'fzs-row' }, ctx.mine(q) ? el('span', { class: 'fzs-state own', text: T('store.owned') }) : el('span', { class: 'fzs-price' }, ctx.priceNode(q)), el('span', { class: 'fzg-go', 'aria-hidden': 'true' }, icon(CHEV)))));
  };
  /** Draws the open model's page into the list (true), or false when no page is open on this tab. */
  function drawPage() {
    sync();
    if (!S.page || S.page.tab !== st.tab) return false;
    const kind = KIND[st.tab], g = groupsOf(kind).find(x => x.key === S.page.key);
    if (!g || g.items.length < 2) { S.page = null; histPop(); return false; }
    const i = infoOf(g), r = rarityOf(i.rar), ids = new Set(g.items.map(x => x.id)), top = listEl.scrollTop, wl = listEl.querySelector('.fzg-wlist')?.scrollLeft || 0;
    const items = g.items.slice().sort((a, b) => (sold(b) ? 1 : 0) - (sold(a) ? 1 : 0));       // on sale first, then the pass's and the exclusives (stable: the catalogue's order)
    const cards = items.map(x => { const it = ctx.itemOf(st.tab, x.id); return it ? ctx.card({ ...it, name: vname(g, x) }) : null; }).filter(Boolean);
    const sets = ctx.sets().filter(s => (kind === 'outfit' ? ids.has(s.outfit) : s.finishes.some(f => ids.has(f))));
    const kindWord = X(kind === 'outfit' ? 'kindOutfit' : 'kindFinish');
    const page = el('div', { class: 'fzg-page', 'data-kind': kind, 'data-fid': `shop:model-page:${kind}:${g.key}`, role: 'region', 'aria-label': i.name },
      el('div', { class: 'fzg-phead' },
        el('button', { type: 'button', class: 'fzg-back', 'data-fid': 'shop:model-back', 'aria-label': X('backAria'), onclick: () => closeModel(false) }, icon(CHEV_L), T('store.back')),
        el('div', { class: 'fzg-ptitle' }, el('small', { text: `${kindWord} · ${X('variants', { n: i.n })}` }), el('h3', { text: i.name })),
        ownBadge(i, !phone())),
      el('div', { class: 'fzg-pmeta', 'data-fid': 'shop:model-meta' }, el('span', { class: 'fzs-rar', style: `--r:${r.color}`, text: pickLang(r.n, lang()) }), i.mapName ? el('span', { text: X('mapOf', { m: i.mapName }) }) : null,
        i.soldN ? priceEl(i) : null, bundleMark(g, 'shop:page-bundle'), i.passN ? el('span', { class: 'fzs-pass', text: X('passIn', { n: i.passN }) }) : null),       // [3-couleurs] bundleMark
      kind === 'finish' ? weaponPicker() : null,
      el('section', { class: 'fzs-sec', 'data-fid': 'shop:model-variants' }, el('h4', { class: 'fzs-sech' }, el('span', { text: X('variantsHead') }), el('small', { text: String(cards.length) })), el('div', { class: 'fzs-grid fzg-vgrid' }, cards)),
      sets.length ? el('section', { class: 'fzs-sec', 'data-fid': 'shop:model-sets' }, el('h4', { class: 'fzs-sech' }, el('span', { text: X('setsHead') }), el('small', { text: String(sets.length) })), el('div', { class: 'fzg-sets' }, sets.map(setRow))) : null);
    listEl.replaceChildren(page);
    listEl.scrollTop = top;
    const strip = page.querySelector('.fzg-wlist');
    if (strip) { strip.scrollLeft = wl; const b = strip.querySelector('[aria-pressed=true]'); if (b && (b.offsetLeft < strip.scrollLeft || b.offsetLeft + b.offsetWidth > strip.scrollLeft + strip.clientWidth)) strip.scrollLeft = Math.max(0, b.offsetLeft - 8); }
    return true;
  }
  /** A tab change closes the page and clears the search (the filters reset the same way). */
  function sync() {
    if (st.tab === S.lastTab) return;
    S.lastTab = st.tab;
    if (S.page) { S.page = null; S.saved = null; histPop(); }
    if (S.q) { clearTimeout(qTimer); S.q = ''; input.value = ''; clearBtn.hidden = true; }
  }
  /** Opens the page of an item's model (the season pass, VOIR EN BOUTIQUE, the home tile); a model of one variant shows the grid. */
  function reveal(tab, id, deep = true) {       // deep: opened from another screen (the pass, TENUES): Escape then goes back there, not to the grid
    const kind = KIND[tab]; S.lastTab = tab;
    if (S.q) { S.q = ''; input.value = ''; clearBtn.hidden = true; }
    const g = kind ? groupOf(groupsOf(kind), id) : null;
    if (!g || g.items.length < 2) { if (S.page) { S.page = null; histPop(); } return false; }
    if (!(S.page && S.page.tab === tab && S.page.key === g.key)) { const had = !!S.page; S.page = { tab, key: g.key, deep: !!deep }; S.saved = { list: 0, root: 0, key: g.key }; if (!had && !deep) histPush(); }
    return true;
  }
  /** Escape (keyboard, the pad's B): clears the search being typed, else closes the model's page. False: the shop handles it (closes). */
  function escape() {
    if (document.activeElement === input && input.value) { setQuery(''); return true; }
    if (S.page && S.page.tab === st.tab && !S.page.deep) return closeModel(false);       // a page opened from another screen: Escape closes the shop (back there)
    return false;
  }
  /** In the detail of an item whose model has more variants (and its page is not open): « Voir les 4 variantes ». */
  function variantsLink(it) {
    const kind = it && (it.kind === 'outfit' || it.kind === 'finish') ? it.kind : null; if (!kind) return null;
    const g = groupOf(groupsOf(kind), it.id); if (!g || g.items.length < 2) return null;
    if (S.page && S.page.tab === st.tab && S.page.key === g.key) return null;
    return el('button', { type: 'button', class: 'fzg-vlink', 'data-fid': 'shop:see-variants', onclick: () => { if (st.tab === TAB[kind]) openModel(g, it.id); else { sfx('ui'); ctx.focus({ tab: TAB[kind], id: it.id, inShop: true }); } } },
      el('span', { text: `${nameOf(g)} · ${X('open', { n: g.items.length })}` }), el('span', { class: 'fzg-strip', 'aria-hidden': 'true' }, g.items.slice(0, 5).map(x => dot(g, x, it.id, true)), icon(CHEV)));
  }
  return {
    on, grid, toolbar, match, noMatch, countText, drawPage, reveal, escape, variantsLink,
    query: () => S.q, get page() { return S.page ? { ...S.page } : null }, get sort() { return S.sort; },
    label: k => X(k),
    /** For tests and tools: the models of a tab, { key, name, ids } in the shown order. */
    models(tab = st.tab) { const kind = KIND[tab]; if (!kind) return []; const gs = groupsOf(kind), inf = new Map(gs.map(g => [g, infoOf(g)])); return sortGroups(gs, S.sort, lang(), g => inf.get(g)).map(g => ({ key: g.key, name: inf.get(g).name, ids: g.items.map(x => x.id) })); },
    dispose() { S.alive = false; clearTimeout(qTimer); removeEventListener('popstate', onPop); if (S.page && S.hist) { S.page = null; try { if (history.state && history.state.fzShopModel) history.back(); } catch { /* gone */ } } },
  };
}
