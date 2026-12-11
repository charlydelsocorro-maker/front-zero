// FRONT ZÉRO — TENUES (rc8): the real wardrobe. Every outfit the game has: the 6 base camos, ÉCLIPSE and the standalone sets, the map outfits
// (4 colourways each) and the season-pass colourways (the zombie-only MUTANT is not an outfit and never listed), grouped by set, each card with its
// outfit-shots/ picture (no live model per card), one large 3D preview: the shop's studio (pedestal, neon, tilted spotlight, cinematic shots: preview-shots.js),
// created while the screen is open and disposed when it is left. Wearing goes through the profile like the shop (profile.wearOutfit; online the
// server checks the id). Not owned: its price and VOIR EN BOUTIQUE, which opens the shop on it. Loaded by menu.js on the first visit of TENUES.
import { OUTFITS } from './data.js?v=rc10.22';
import { rarityOf, outfitRarity, notSold, pickLang, isExclusive, exclusiveLabel, EXCLUSIVE_TEXT } from './cosmetics.js?v=rc10.22';
/* [champion-s1] an exclusive reward of the living front: a lock and « Exclusif — récompense du Front vivant, saison N » until owned; never « Voir en boutique » */
const LOCK_SVG = '<svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M3.2 5.2V3.9a2.8 2.8 0 0 1 5.6 0v1.3" fill="none" stroke="currentColor" stroke-width="1.4"/><rect x="2" y="5.2" width="8" height="5.6" rx="1" fill="currentColor"/></svg>';
const lockEl = () => { const s = document.createElement('span'); s.innerHTML = LOCK_SVG; return s.firstChild; };
import * as EC from './eclats.js?v=rc10.22';       // [eclats] epic and legendary outfits are priced in Éclats
import { fitCanvas, watchShape } from './preview-shots.js?v=rc10.22';       // [menus-0112] the preview keeps its box's shape

const LANGS = ['fr', 'en', 'es', 'de', 'pt', 'it'];
const TX = {       // fr, en, es, de, pt, it
  baseGroup: ['Camouflages de base', 'Base camouflages', 'Camuflajes básicos', 'Basis-Tarnmuster', 'Camuflagens base', 'Mimetiche di base'],
  base: ['Camouflage de base', 'Base camouflage', 'Camuflaje básico', 'Basis-Tarnmuster', 'Camuflagem base', 'Mimetica di base'],
  fOwned: ['Acquises', 'Owned', 'Adquiridos', 'Im Besitz', 'Adquiridas', 'Acquisite'],
  fPass: ['Passe', 'Pass', 'Pase', 'Pass', 'Passe', 'Pass'],
  worn: ['Portée', 'Worn', 'Puesto', 'Getragen', 'Vestida', 'Indossata'],
  owned: ['Acquise', 'Owned', 'Adquirido', 'Im Besitz', 'Adquirida', 'Acquisita'],
  seeShop: ['Voir en boutique', 'See in the shop', 'Ver en la tienda', 'Im Shop ansehen', 'Ver na loja', 'Vedi nel negozio'],
  mapOf: ['Carte : {m}', 'Map: {m}', 'Mapa: {m}', 'Karte: {m}', 'Mapa: {m}', 'Mappa: {m}'],
  map: ['Carte', 'Map', 'Mapa', 'Karte', 'Mapa', 'Mappa'],
  passOnly: ['Récompense du passe de saison : elle ne se vend pas.', 'Season pass reward: it is not sold.', 'Recompensa del pase de temporada: no se vende.', 'Belohnung des Saison-Pass: nicht käuflich.', 'Recompensa do passe de temporada: não se vende.', 'Ricompensa del pass stagionale: non si vende.'],
  count: ['{n} tenues', '{n} outfits', '{n} atuendos', '{n} Outfits', '{n} fardas', '{n} tenute'],
  count1: ['1 tenue', '1 outfit', '1 atuendo', '1 Outfit', '1 farda', '1 tenuta'],
  loading: ['Ouverture de la garde-robe…', 'Opening the wardrobe…', 'Abriendo el vestuario…', 'Garderobe wird geöffnet…', 'A abrir o guarda-roupa…', 'Apertura del guardaroba…'],
  empty: ['Aucune tenue ici pour l’instant.', 'No outfit here yet.', 'Ningún atuendo aquí por ahora.', 'Hier noch kein Outfit.', 'Nenhuma farda aqui por agora.', 'Nessuna tenuta qui per ora.'],
};

const CSS = `
.fzm .fzr{max-width:1760px}
.fzm .fzr-grid{display:grid;grid-template-columns:minmax(340px,.95fr) minmax(0,1.6fr);gap:clamp(14px,1.6vw,26px);align-items:start;margin-top:6px}
.fzm .fzr-side{position:sticky;top:0;display:grid;gap:12px;min-width:0}
.fzm .fzr-view{position:relative;width:100%;aspect-ratio:16/11;max-height:58vh;overflow:hidden;border:1px solid var(--hair2,var(--line-2));background:radial-gradient(90% 80% at 50% 42%,#1f231c,#0c0e0a);clip-path:polygon(0 0,100% 0,100% calc(100% - 14px),calc(100% - 14px) 100%,0 100%)}
.fzm .fzr-view>img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.9}
.fzm .fzr-view canvas{position:absolute;inset:0;width:100%;height:100%;display:block;object-fit:cover;cursor:grab;opacity:0;transition:opacity .16s}
.fzm .fzr-view canvas.is-on{opacity:1}
.fzm .fzr-view canvas:active{cursor:grabbing}
.fzm .fzr-view canvas:focus-visible{outline:2px solid var(--amber);outline-offset:-3px}
.fzm .fzr-hint{position:absolute;left:10px;bottom:12px;z-index:2;padding:2px 8px;font-size:14px;font-weight:600;letter-spacing:.06em;color:var(--sand);background:rgba(8,10,7,.66);pointer-events:none}
.fzm .fzr-det{display:grid;gap:8px;padding:14px 16px 16px;border:1px solid var(--hair,var(--line));background:linear-gradient(180deg,rgba(28,32,26,.94),rgba(13,15,12,.92));clip-path:polygon(0 0,100% 0,100% calc(100% - 12px),calc(100% - 12px) 100%,0 100%)}
.fzm .fzr-rar{justify-self:start;padding:1px 8px;font-size:13px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:var(--r,#cfc8b0);border:1px solid var(--r,#cfc8b0)}
.fzm .fzr-det h3{font-size:clamp(26px,2vw,34px);font-weight:800;letter-spacing:.03em;line-height:1;text-transform:uppercase;color:var(--white)}
.fzm .fzr-det p{font-size:17px;line-height:1.25;color:var(--dim)}
.fzm .fzr-det p.fzr-bundle{padding:6px 10px;font-size:16px;font-weight:600;color:#dcefff;border-left:3px solid #8fd0ff;background:linear-gradient(90deg,rgba(143,208,255,.14),rgba(143,208,255,0))}
.fzm .fzr-acts{display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px;margin-top:4px}
.fzm .fzr-price{font-size:24px;font-weight:800;color:var(--amber);font-variant-numeric:tabular-nums}
.fzm .fzr-filters{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px}
.fzm .fzr-chip{min-height:40px;padding:4px 14px;font-size:16px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--dim);border:1px solid var(--line-2);background:rgba(0,0,0,.25);clip-path:polygon(0 0,100% 0,100% calc(100% - 7px),calc(100% - 7px) 100%,0 100%)}
.fzm .fzr-chip[aria-pressed=true]{color:var(--ink);background:var(--amber);border-color:var(--amber)}
.fzm .fzr-chip:hover{color:var(--white)}
.fzm .fzr-chip[aria-pressed=true]:hover{color:var(--ink)}
.fzm .fzr-group{margin-bottom:16px}
.fzm .fzr-gh{display:flex;align-items:baseline;flex-wrap:wrap;gap:4px 12px;margin-bottom:8px}
.fzm .fzr-gh b{font-size:20px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:var(--white)}
.fzm .fzr-gh span{font-size:15px;font-weight:600;letter-spacing:.08em;color:var(--amber)}
.fzm .fzr-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(132px,1fr));gap:8px}
.fzm .fzr-card{position:relative;display:flex;flex-direction:column;min-width:0;text-align:left;border:1px solid var(--hair,var(--line));background:#12150f;clip-path:polygon(0 0,100% 0,100% calc(100% - 9px),calc(100% - 9px) 100%,0 100%);box-shadow:inset 0 -3px 0 var(--r,transparent);transition:border-color .12s,transform .12s}
.fzm .fzr-card:hover{border-color:var(--hair2,var(--line-2))}
.fzm .fzr-card[aria-pressed=true]{border-color:var(--amber);box-shadow:inset 0 0 0 1px var(--amber),inset 0 -3px 0 var(--r,transparent)}
.fzm .fzr-pic{position:relative;display:block;width:100%;aspect-ratio:4/3;overflow:hidden;background:#0d0f0b}       /* a button does not stretch its flex items */
.fzm .fzr-info{width:100%}
.fzm .fzr-pic img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:46% 40%}
.fzm .fzr-sw{position:absolute;inset:0;display:flex}
.fzm .fzr-sw i{flex:1}
.fzm .fzr-tag{position:absolute;left:5px;top:5px;z-index:1;padding:0 5px;font-size:11px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#e9f0ff;background:rgba(30,60,90,.85)}
.fzm .fzr-tag.is-pass{background:rgba(232,105,44,.9);color:#17140a}
.fzm .fzr-tag.is-excl{display:inline-flex;align-items:center;gap:3px;color:#fff3d2;background:linear-gradient(90deg,#ff3f5f,#a8183a);box-shadow:inset 0 -1px 0 #e8bf5a}
.fzm .fzr-card.is-locked .fzr-pic img{filter:saturate(.7) brightness(.72)}
.fzm .fzr-st.is-excl{display:inline-flex;align-items:center;gap:4px;color:#ff8a9c}
.fzm .fzr-excl{display:flex;gap:8px;align-items:flex-start;color:#ffb3bf}
.fzm .fzr-excl svg{flex:none;margin-top:4px}
.fzm .fzr-on{position:absolute;right:5px;top:5px;z-index:1;padding:0 6px;font-size:11px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#17140a;background:var(--amber)}
.fzm .fzr-info{display:grid;gap:1px;padding:6px 8px 8px}
.fzm .fzr-name{overflow:hidden;font-size:17px;font-weight:700;line-height:1.1;text-overflow:ellipsis;white-space:nowrap;color:var(--white)}
.fzm .fzr-st{font-size:13px;font-weight:700;letter-spacing:.06em;color:var(--dim)}
.fzm .fzr-st.is-own{color:var(--green)}
.fzm .fzr-st.is-buy{color:var(--amber)}
.fzm .fzr-load{padding:30px;font-size:20px;color:var(--dim)}.fzm .fzr-load p{margin:0 0 14px}
.fzm .fzr-mrow{display:grid;grid-template-columns:112px minmax(0,1fr) auto auto 14px;align-items:center;gap:12px;width:100%;min-height:60px;padding:0 14px 0 0;text-align:left;border:1px solid var(--hair,var(--line));border-left:3px solid var(--r,var(--line-2));background:linear-gradient(90deg,#151912,#10130d);clip-path:polygon(0 0,100% 0,100% calc(100% - 9px),calc(100% - 9px) 100%,0 100%);cursor:pointer;transition:border-color .12s,background .12s}
.fzm .fzr-mrow:hover{border-color:var(--hair2,var(--line-2));background:linear-gradient(90deg,#1b2016,#12150f)}
.fzm .fzr-mrow[aria-expanded=true]{border-color:rgba(232,166,40,.55);border-left-color:var(--r,var(--amber));background:linear-gradient(90deg,rgba(232,166,40,.12),#12150f 70%)}
.fzm .fzr-mpic{position:relative;display:block;width:112px;height:58px;overflow:hidden;background:#0d0f0b}
.fzm .fzr-mpic img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:46% 40%}
.fzm .fzr-minfo{display:grid;gap:1px;min-width:0}
.fzm .fzr-minfo b{overflow:hidden;font-size:19px;font-weight:800;letter-spacing:.08em;line-height:1.1;text-transform:uppercase;text-overflow:ellipsis;white-space:nowrap;color:var(--white)}
.fzm .fzr-minfo small{overflow:hidden;font-size:14px;font-weight:600;letter-spacing:.04em;text-overflow:ellipsis;white-space:nowrap;color:var(--dim)}
.fzm .fzr-minfo small i{font-style:normal;color:var(--r,var(--sand))}
.fzm .fzr-mdots{display:flex;gap:4px}
.fzm .fzr-mdots i{width:13px;height:13px;border-radius:50%;border:1px solid rgba(244,236,216,.55);background:linear-gradient(135deg,var(--a) 0 52%,var(--b) 52% 100%)}
.fzm .fzr-mown{min-width:44px;padding:2px 7px;font-size:14px;font-weight:800;font-variant-numeric:tabular-nums;text-align:center;color:var(--dim);border:1px solid var(--line-2)}
.fzm .fzr-mown.some{color:var(--green);border-color:rgba(143,196,106,.6)}.fzm .fzr-mown.all{color:#10190a;background:var(--green);border-color:var(--green)}
.fzm .fzr-mrow svg{width:14px;height:9px;color:var(--dim);transition:transform .15s}
.fzm .fzr-mrow[aria-expanded=true] svg{transform:rotate(180deg);color:var(--amber)}
.fzm .fzr-group.is-model{margin-bottom:8px}
.fzm .fzr-cards[hidden]{display:none}
.fzm .fzr-group.is-model>.fzr-cards{margin:8px 0 14px 14px}
@media (pointer:coarse){.fzm .fzr-chip{min-height:44px}}
@media (max-width:620px){.fzm .fzr-mrow{grid-template-columns:84px minmax(0,1fr) auto 14px;gap:9px}.fzm .fzr-mpic{width:84px;height:52px}.fzm .fzr-mdots{display:none}.fzm .fzr-minfo b{font-size:17px}.fzm .fzr-group.is-model>.fzr-cards{margin-left:0}}
@media (max-width:1180px){.fzm .fzr-grid{grid-template-columns:minmax(0,1fr)}.fzm .fzr-side{position:static}.fzm .fzr-view{aspect-ratio:16/11;max-height:52vh}}
@media (max-width:520px){.fzm .fzr-cards{grid-template-columns:repeat(2,minmax(0,1fr))}.fzm .fzr-view{aspect-ratio:4/3}}`;

export function createWardrobe(deps) {
  const { engine, profile, i18n, settings, openStore, onChange } = deps, sfx = deps.sfx || (() => {}), outfitName = deps.outfitName || (o => (o ? o.name : ''));
  if (!document.getElementById('fzr-style')) { const s = document.createElement('style'); s.id = 'fzr-style'; s.textContent = CSS; document.head.append(s); }
  const li = () => Math.max(0, LANGS.indexOf((i18n && i18n.lang) || 'fr')), lang = () => (i18n && i18n.lang) || 'fr';
  const L = (k, p) => { let s = (TX[k] && (TX[k][li()] || TX[k][0])) || k; if (p) s = s.replace(/\{(\w+)\}/g, (m, x) => (x in p ? String(p[x]) : m)); return s; };
  const T = (k, p) => (i18n ? i18n.t(k, p) : k);
  const num = n => { try { return Number(n).toLocaleString(lang()); } catch { return String(n); } };
  const el = (tag, props, ...kids) => { const n = document.createElement(tag); if (props) for (const k of Object.keys(props)) { const v = props[k]; if (v === null || v === undefined || v === false) continue; if (k === 'class') n.className = v; else if (k === 'text') n.textContent = v; else if (k === 'style') n.style.cssText = v; else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v === true ? '' : v); } for (const c of kids.flat(Infinity)) if (c !== null && c !== undefined && c !== false) n.append(c); return n; };
  const hex = h => '#' + ((h >>> 0) & 0xffffff).toString(16).padStart(6, '0');
  const shotUrl = id => new URL(`outfit-shots/${encodeURIComponent(id)}.webp`, import.meta.url).href;
  const glCanvas = engine && engine.internals && engine.internals.renderer ? engine.internals.renderer.domElement : null;

  const st = { filter: 'all', sel: null, open: new Set(), opened: false };       // [shop-groups] open: the models whose variants are shown (the worn one at first)
  let M = null, specials = [], setList = [], shots = new Set(), ready = false, loading = null, shown = false;

  /* ---------- the persistent screen (the menu redraws itself often: this element and its canvas are kept) ---------- */
  const root = el('div', { class: 'fzm-wrap fzr', 'data-fid': 'wardrobe' });
  const head = el('div', null, el('h2', { class: 'fzm-title', text: T('nav.outfits') }), el('p', { class: 'fzm-note', text: T('shop.outfitsNote') }));
  const canvas = el('canvas', { role: 'img', tabindex: '0', 'aria-label': T('store.preview'), 'data-fid': 'wardrobe:preview' }), fallback = el('img', { alt: '' });
  const hint = el('span', { class: 'fzr-hint' }), viewBox = el('div', { class: 'fzr-view' }, fallback, canvas, hint);
  const detail = el('div', { class: 'fzr-det', 'data-fid': 'wardrobe:detail' }), list = el('div', { class: 'fzr-list' });
  root.append(head, el('div', { class: 'fzr-grid' }, el('div', { class: 'fzr-side' }, viewBox, detail), list));

  /* ---------- the catalogue ---------- */
  const all = () => [...OUTFITS, ...specials];
  const byId = id => all().find(o => o.id === id) || null;
  const label = o => (o.colorway ? (T('outfit.' + o.id) !== 'outfit.' + o.id ? T('outfit.' + o.id) : `${o.name} ${o.colorway}`) : outfitName(o));
  const short = o => (o.colorway || outfitName(o));
  const isPass = o => !isExclusive(o) && (notSold(o) || o.source === 'pass');
  const mine = q => (q.mine === undefined ? q.owned && !q.test : !!q.mine);       // really owned (the TEST_UNLOCK_ALL unlocks aside), as the shop's « Possédé »
  const FILTERS = [['all', () => T('store.all'), () => true], ['owned', () => L('fOwned'), o => mine(profile.quote('outfit', o.id))],['maps', () => T('store.fMaps'), o => typeof o.map === 'string'], ['pass', () => L('fPass'), isPass]];
  function groups() {
    const f = FILTERS.find(x => x[0] === st.filter) || FILTERS[0];
    if (M && M.groups) {       // [shop-groups] the shop's models (shop-groups.js: the set id, the base camos as one): same key, same names; standalone sets before the map sets as before
      const G = M.groups, gs = G.groupOutfits(all()).map(g => ({ id: g.key, g, name: G.modelName(g, lang(), { outfit: outfitName }), mapName: g.items.every(o => o.mapName && o.mapName === g.items[0].mapName) ? g.items[0].mapName : null, map: g.items.some(o => typeof o.map === 'string'), items: g.items.filter(f[2]) }));
      return gs.filter(g => g.items.length).sort((a, b) => (a.id === 'base' ? -1 : b.id === 'base' ? 1 : a.map - b.map));
    }
    const out = [{ id: 'base', name: L('baseGroup'), items: OUTFITS.filter(f[2]) }];
    const sets = setList.slice().sort((a, b) => (!!a.map - !!b.map));       // the standalone sets first, then the map sets
    for (const s of sets) { const items = specials.filter(o => o.setId === s.id).filter(f[2]); if (items.length) out.push({ id: s.id, name: s.name, mapName: items[0].mapName || null, items }); }
    return out.filter(g => g.items.length);
  }
  const worn = () => { try { const s = profile.specialOutfit && profile.specialOutfit(); return s ? s.id : profile.data.outfit; } catch { return profile.data.outfit; } };

  /* ---------- drawing ---------- */
  function state(o) {
    const q = profile.quote('outfit', o.id), on = profile.outfitWorn(o.id);
    if (on) return { cls: 'is-own', text: L('worn'), q, on };
    if (mine(q)) return { cls: 'is-own', text: L('owned'), q, on };
    if (isExclusive(o)) return { cls: 'is-excl', text: pickLang(EXCLUSIVE_TEXT.mark, lang()), q, on, locked: true };
    if (q.notSold) return { cls: '', text: T('store.passItem', { n: q.passTier ?? '—' }), q, on };
    return { cls: 'is-buy', text: EC.amountText(q.cur, q.cost, lang()), q, on };
  }
  function card(o) {
    const s = state(o), r = rarityOf(outfitRarity(o)), pic = el('span', { class: 'fzr-pic' });
    const cols = Array.isArray(o.c) ? o.c : o.palette ? [o.palette.cloth, o.palette.cloth2 ?? o.palette.plate, o.palette.accent ?? o.palette.plate] : [0x444444, 0x333333, 0x222222];
    pic.append(el('span', { class: 'fzr-sw', 'aria-hidden': 'true' }, cols.filter(c => c !== undefined).map(c => el('i', { style: `background:${hex(c)}` }))));
    if (shots.has(o.id)) pic.append(el('img', { alt: '', loading: 'lazy', decoding: 'async', src: shotUrl(o.id), onerror: e => e.target.remove() }));
    if (isExclusive(o)) pic.append(el('span', { class: 'fzr-tag is-excl', 'data-fid': 'wardrobe:exclusive' }, s.locked ? lockEl() : null, pickLang(EXCLUSIVE_TEXT.mark, lang())));
    else if (isPass(o)) pic.append(el('span', { class: 'fzr-tag is-pass', text: L('fPass') })); else if (typeof o.map === 'string') pic.append(el('span', { class: 'fzr-tag', text: L('map') }));
    if (s.on) pic.append(el('span', { class: 'fzr-on', text: L('worn') }));
    return el('button', { type: 'button', class: 'fzr-card' + (st.sel === o.id ? ' is-primary' : '') + (s.locked ? ' is-locked' : ''), style:`--r:${r.color}`, 'aria-pressed': st.sel === o.id ? 'true' : 'false', 'data-fid': 'fit:' + o.id, 'aria-label': `${label(o)} · ${pickLang(r.n, lang())} · ${s.text}`, onclick: () => pick(o.id) },
      pic, el('span', { class: 'fzr-info' }, el('span', { class: 'fzr-name', text: short(o) }), el('span', { class: 'fzr-st ' + s.cls }, s.cls === 'is-buy' ? EC.amountEl(s.q.cur, s.q.cost, lang()) : s.locked ? [lockEl(), s.text] : s.text)));
  }
  /* [shop-groups] one row per model (its picture, « 4 variantes », its colour dots, how many you own); picking it shows its variants below it.
     The variants of a closed model stay in the page, hidden (their pictures are not fetched). A filter other than « Tout » shows every variant it keeps. */
  const keyOf = id => { const o = byId(id); return !o || !M || !M.groups ? null : M.groups.outfitKey(o); };
  function modelRow(g, open) {
    const G = M.groups, cover = G.coverOf(g.g, { picture: o => shots.has(o.id), sold: o => !notSold(o), rarity: outfitRarity }), r = rarityOf(G.topRarity(g.g, outfitRarity));
    const owned = g.g.items.filter(o => mine(profile.quote('outfit', o.id))).length, n = g.g.items.length, hexOf = c => hex(c);
    return el('button', { type: 'button', class: 'fzr-mrow', style: `--r:${r.color}`, 'aria-expanded': open ? 'true' : 'false', 'data-fid': 'wardrobe:model:' + g.id, onclick: () => toggle(g) },
      el('span', { class: 'fzr-mpic', 'aria-hidden': 'true' }, cover && shots.has(cover.id) ? el('img', { alt: '', loading: 'lazy', decoding: 'async', src: shotUrl(cover.id), onerror: e => e.target.remove() }) : null),
      el('span', { class: 'fzr-minfo' }, el('b', { text: g.name }), el('small', null, el('i', { text: pickLang(r.n, lang()) }), ' · ', G.tx(n === 1 ? 'variants1' : 'variants', lang(), { n }), g.mapName ? ' · ' + g.mapName : null)),
      el('span', { class: 'fzr-mdots', 'aria-hidden': 'true' }, g.g.items.slice(0, 6).map(o => { const c = G.swatchOf(o); return el('i', { style: `--a:${hexOf(c[0])};--b:${hexOf(c[2])}` }); })),
      el('span', { class: `fzr-mown${owned ? (owned >= n ? ' all' : ' some') : ''}`, title: G.tx('owned', lang(), { x: owned, n }), text: `${owned}/${n}` }),
      el('span', { 'aria-hidden': 'true' }, (() => { const t = document.createElement('span'); t.innerHTML = '<svg viewBox="0 0 14 9"><path d="M1.5 1.5l5.5 5.5 5.5-5.5" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>'; return t.firstChild; })()));
  }
  function toggle(g) {
    sfx('ui');
    if (st.open.has(g.id)) { st.open.delete(g.id); drawList(); return; }
    st.open.add(g.id); drawList();
    if (!g.g.items.some(o => o.id === st.sel)) { const w = g.g.items.find(o => profile.outfitWorn(o.id)) || M.groups.coverOf(g.g, { picture: o => shots.has(o.id), sold: o => !notSold(o), rarity: outfitRarity }); if (w) pick(w.id); }       // the model's look in the 3D preview
  }
  function drawList() {
    const top = list.scrollTop, gs = groups(), n = gs.reduce((a, g) => a + g.items.length, 0), models = !!(M && M.groups), all1 = st.filter !== 'all';
    if (models && !st.opened && st.sel) { const k = keyOf(st.sel); if (k) { st.open.add(k); st.opened = true; } }
    list.replaceChildren(
      el('div', { class: 'fzr-filters', role: 'group' }, FILTERS.map(f => el('button', { type: 'button', class: 'fzr-chip', 'aria-pressed': st.filter === f[0] ? 'true' : 'false', 'data-fid': 'wardrobe:filter:' + f[0], onclick: () => { if (st.filter !== f[0]) { st.filter = f[0]; sfx('ui'); drawList(); } } }, f[1]())),
        el('span', { class: 'fzr-st', style: 'align-self:center;margin-left:6px', text: n === 1 ? L('count1') : L('count', { n }) })),
      ...(gs.length ? gs : [null]).map(g => !g ? el('div', { class: 'fzr-load', 'data-fid': 'wardrobe:empty' }, el('p', { text: L('empty') }), st.filter !== 'all' ? el('button', { type: 'button', class: 'fzr-chip', 'data-fid': 'wardrobe:showall', onclick: () => { st.filter = 'all'; sfx('ui'); drawList(); } }, T('store.showAll')) : null)
        : models ? (open => el('section', { class: 'fzr-group is-model', 'data-fid': 'wardrobe:set:' + g.id }, modelRow(g, open), el('div', { class: 'fzr-cards', hidden: !open }, g.items.map(card))))(all1 || st.open.has(g.id))
        : el('section', { class: 'fzr-group', 'data-fid': 'wardrobe:set:' + g.id }, el('div', { class: 'fzr-gh' }, el('b', { text: g.name }), g.mapName ? el('span', { text: L('mapOf', { m: g.mapName }) }) : null), el('div', { class: 'fzr-cards' }, g.items.map(card)))));
    list.scrollTop = top;
  }
  function drawDetail() {
    const o = byId(st.sel); if (!o) { detail.replaceChildren(); return; }
    const s = state(o), r = rarityOf(outfitRarity(o)), acts = [];
    if (s.q.owned) acts.push(s.on ? el('button', { type: 'button', class: 'fzm-btn fzm-btn--on', disabled: true, 'data-fid': 'wardrobe:wear' }, L('worn')) : el('button', { type: 'button', class: 'fzm-btn fzm-btn--primary', 'data-fid': 'wardrobe:wear', onclick: wear }, T('store.wear')));
    else if (!isExclusive(o)) {       // [champion-s1] an exclusive is never offered in the shop
      if (!s.q.notSold) acts.push(el('span', { class: 'fzr-price', 'data-fid': 'wardrobe:price' }, EC.amountEl(s.q.cur, s.q.cost, lang())));
      acts.push(el('button', { type: 'button', class: 'fzm-btn', 'data-fid': 'wardrobe:shop', onclick: () => { sfx('ui'); if (openStore) openStore(o.id); } }, L('seeShop')));
    }
    detail.replaceChildren(...[       // replaceChildren would print a null
      el('span', { class: 'fzr-rar', style: `--r:${r.color}`, text: pickLang(r.n, lang()) }),
      el('h3', { text: label(o) }),
      el('p', { text: o.colorway ? (typeof o.map === 'string' ? L('mapOf', { m: o.mapName || o.map }) : o.name) : L('base') }),
      isExclusive(o) ? el('p', { class: 'fzr-excl', 'data-fid': 'wardrobe:exclusive-label' }, s.q.owned ? null : lockEl(), el('span', { text: exclusiveLabel(o, lang()) + (s.q.owned ? '' : '. ' + pickLang(EXCLUSIVE_TEXT.locked, lang())) })) : s.q.notSold && !s.q.owned ? el('p', { text: L('passOnly') }) : null,
      s.q.test && s.q.cost > 0 && !s.q.notSold && !mine(s.q) ? el('p', { text: `${T('store.testMark')} · ${T('store.testPrice')}` }) : null,
      Array.isArray(s.q.bundle) && s.q.bundle.length > 1 ? el('p', { class: 'fzr-bundle', 'data-fid': 'wardrobe:bundle', text: T(mine(s.q) ? 'store.bundleOwned' : 'store.bundleWhat', { n: s.q.bundle.length }) }) : null,       // [3-couleurs] a Prestige outfit: one purchase, every colourway
      el('div', { class: 'fzr-acts' }, acts)].filter(Boolean));
  }
  function wear() {
    const o = byId(st.sel); if (!o) return;
    if (profile.wearOutfit(o.id)) { sfx('ui'); try { if (onChange) onChange(); } catch (e) { console.warn('[wardrobe] change', e); } draw(); const b = detail.querySelector('[data-fid="wardrobe:wear"]'); if (b) b.focus({ preventScroll: true }); }
  }
  function pick(id) {
    if (st.sel === id) return; st.sel = id; sfx('ui');
    { const k = keyOf(id); if (k && !st.open.has(k)) { st.open.add(k); drawList(); } }       // [shop-groups] its model opens
    for (const b of list.querySelectorAll('.fzr-card[aria-pressed=true]')) { b.setAttribute('aria-pressed', 'false'); b.classList.remove('is-primary'); }
    const b = list.querySelector(`[data-fid="fit:${String(id).replace(/["\\]/g, '')}"]`); if (b) { b.setAttribute('aria-pressed', 'true'); b.classList.add('is-primary'); }       // (this module's CSS string hides the global CSS object)
    drawDetail(); preview();
  }
  function draw() { drawList(); drawDetail(); hint.textContent = M && M.shop.zoomHint ? M.shop.zoomHint(T) : T('store.shotHint'); }

  /* ---------- the 3D preview: the shop's studio, one at a time, only while the screen is shown ---------- */
  let cur = null, curKey = '', tok = 0, previewTimer = 0, ctl = null;       // ctl: [vitrine] the shots' controls (pause / play, next angle)
  const lowFx = () => { try { return /^(bas|mobile)$/.test(settings.get('graphics.preset')); } catch { return false; } };
  const stillFx = () => { try { return !!settings.get('gameplay.reducedMotion') || matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
  const paletteOf = o => { if (!o) return undefined; if (Array.isArray(o.c)) return o.c; const p = o.palette || {}; return [p.cloth ?? 0x4c5238, p.cloth2 ?? 0x2a2e22, p.plate ?? 0x7c7a5c]; };
  function drop() { const p = cur; cur = null; curKey = ''; if (p) { try { p.s.dispose(); } catch (e) { console.warn('[wardrobe] studio', e); } if (p.sol) { const sol = p.sol; (p.s.settled || Promise.resolve()).then(() => { try { sol.dispose(); } catch { /* gone */ } }); } } canvas.classList.remove('is-on'); }       // the soldier is freed once its shaders are linked (three's compileAsync)
  const sizeCanvas = () => fitCanvas(canvas, viewBox, { maxPx: 330000 });       // [menus-0112] the view's own ratio: never stretched
  watchShape(viewBox, () => (cur ? [canvas] : []), () => { if (!shown || !cur) return; tok++; drop(); preview(); });       // the view changed shape: made again at the new ratio (the observer lives with the view)
  function preview() { clearTimeout(previewTimer); previewTimer = setTimeout(applyPreview, 90); }
  async function applyPreview() {
    if (!shown || !ready || !glCanvas || (engine && (engine.running || engine.loading))) return;
    const o = byId(st.sel); if (!o) return;
    fallback.src = shots.has(o.id) ? shotUrl(o.id) : '';
    if (o.id === curKey && cur) return;
    const my = ++tok; drop(); curKey = o.id;
    try {
      sizeCanvas(); const R = engine.internals.renderer, { createStudio, ringColorOf } = M.shop;
      const s = createStudio(R, canvas, { stage: true, fancy: !lowFx(), motion: !lowFx() && !stillFx(), ring: ringColorOf(outfitRarity(o)), onShot: ctl ? ctl.sync : null, tag: 'wardrobe' }), p = { s }; cur = p; if (ctl && ctl.paused) s.shots.rest();
      if (o.colorway && M.fits.prepareOutfits) { await M.fits.prepareOutfits(() => new Promise(r => setTimeout(r, 0)), [o.id]); if (my !== tok) { if (cur === p) drop(); return; } }
      const sol = M.soldier.createSoldier(s.pivot, { palette: paletteOf(o), weaponId: profile.data.primary, outfit: o.colorway ? o.id : undefined, outfitLod: 0 }); p.sol = sol;
      try { M.skins.soldierFinish(sol, profile.finOf ? profile.finOf(profile.data.primary) : null); } catch { /* plain weapon */ }
      const pose = { vx: 0, vz: 0, yaw: 0, aimPitch: -.08, grounded: true, crouch: 0, y: 0 }; sol.update(1 / 60, pose);
      s.frame(2.55, .8, 1.1); s.onTick(dt => sol.update(dt, pose));
      if (!(await s.start()) || my !== tok) { if (cur === p) drop(); return; }
      canvas.classList.add('is-on');
    } catch (e) { console.warn('[wardrobe] 3D preview unavailable, keeping the picture', e); if (my === tok) drop(); }
  }
  if (glCanvas) { glCanvas.addEventListener('webglcontextlost', () => { tok++; drop(); }); glCanvas.addEventListener('webglcontextrestored', () => { if (shown) preview(); }); }
  async function load() {
    const [fits, shop, soldier, skins, groups] = await Promise.all([import('./outfits.js?v=rc10.22'), import('./shop-ui.js?v=rc10.22'), import('./soldier.js?v=rc10.22'), import('./weapon-skins.js?v=rc10.22'), import('./shop-groups.js?v=rc10.22').catch(e => { console.warn('[wardrobe] models unavailable', e); return null; })]);
    M = { fits, shop, soldier, skins, groups };       // groups: [shop-groups] the shop's models (null: the rows of before)
    if (!soldier.outfitHook.attach && fits.attachOutfit) soldier.outfitHook.attach = fits.attachOutfit;
    // season-pass colourways register when the menu is idle: wait until the registry stops growing (2 s at most)
    let n = -1; for (let t = 0; t < 10 && n !== fits.OUTFIT_SETS.length; t++) { n = fits.OUTFIT_SETS.length; await new Promise(r => setTimeout(r, 200)); }
    specials = fits.OUTFIT_SETS; setList = fits.setOf ? fits.setOf() : [];
    if (!globalThis.FZOutfitSets) globalThis.FZOutfitSets = specials;       // the profile reads it to know what it may wear
    try { const r = await fetch(new URL('outfit-shots/index.json', import.meta.url)); const j = r.ok ? await r.json() : null; shots = new Set(j && Array.isArray(j.ids) ? j.ids : []); } catch { shots = new Set(); }
    ctl = shop.attachZoom(viewBox, canvas, () => (cur ? cur.s : null), T, { fid: 'fit:shot' });       // [vitrine] the shots' controls (the drag and the zoom are gone)
    ready = true;
  }
  return {
    /** The screen (the same element every time). Starts the preview when it is on screen. */
    view() {
      shown = true;
      root.classList.remove('fzm-enter', 'fza-fwd', 'fza-back');       // the menu adds them back when the screen is entered (motion)
      if (!ready) {
        if (!loading) loading = load().then(() => { if (!st.sel) st.sel = worn(); draw(); preview(); }).catch(e => { console.warn('[wardrobe]', e); list.replaceChildren(el('p', { class: 'fzr-load', text: L('empty') })); });
        if (!list.childElementCount) list.append(el('p', { class: 'fzr-load', text: L('loading') }));
        return root;
      }
      if (!st.sel || !byId(st.sel)) st.sel = worn();
      draw(); preview();
      return root;
    },
    /** Leaves the screen: the studio is disposed (nothing kept on the GPU), the pictures stay. */
    leave() { shown = false; clearTimeout(previewTimer); tok++; drop(); },
    select(id) { if (byId(id) || (!ready && typeof id === 'string')) { st.sel = id; const k = keyOf(id); if (k) st.open.add(k); if (shown && ready) { draw(); preview(); } } },       // [shop-groups] before the load too (« Voir dans la garde-robe »): kept, its model opened
    get stats() { return { ready, shown, sel: st.sel, studio: !!cur, studioStats: cur ? cur.s.stats : null, items: all().length, shots: shots.size }; },
  };
}
