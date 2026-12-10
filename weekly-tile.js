// FRONT ZÉRO — home tile « Sortie de la semaine » (JOUER hub) [vitrine]
// This week's featured items, drawn from the shop's own rotation (renewed every Monday): the featured finish on the player's weapon and the
// week's outfit on its pedestal, alternating shot by shot with the cinematic camera (preview-shots.js). Name, rarity, price; a click opens the
// shop on that item. Cost rules: nothing loads before the menu is up and idle; one small offscreen view per subject in the game's own WebGL
// context (no second context); drawing stops while the tile is off screen, the tab hidden or paused; the 3D is released when another preview
// opens (one 3D studio at a time), when a match loads, when the context is lost, or 12 s after the hub was left. Reduced motion: still shots.
import { studios, stillWanted, fitCanvas, watchShape } from './preview-shots.js?v=rc10.17';
import { WEAPONS } from './data.js?v=rc10.17';
import { rarityOf, finishName, pickLang } from './cosmetics.js?v=rc10.17';
import * as EC from './eclats.js?v=rc10.17';       // [eclats] the week's epic and legendary items are priced in Éclats

const CSS = `
/* the hub's second row: equipment | this tile | the Front band (the band keeps its two-row form, its map narrower below 1560 px) */
@media (min-width:1181px){.fzm .fzh-row2.has-week{grid-template-columns:minmax(0,.86fr) minmax(0,1fr) minmax(0,1.95fr)}
 .fzm .fzh-row2.has-week .fzh-gearbox{grid-template-columns:56px minmax(0,1fr);row-gap:8px;padding:12px 14px}.fzm .fzh-row2.has-week .fzh-gearbox :is(canvas,img){width:56px;height:56px}.fzm .fzh-row2.has-week .fzh-gearbtn{grid-column:1/-1;min-height:40px}}
@media (min-width:1181px) and (max-width:1560px){.fzm .fzh-row2.has-week .fzh-front .fzw-band{grid-template-columns:minmax(92px,116px) minmax(0,1fr)}}
@media (min-width:1561px){.fzm .fzh-row2.has-week .fzh-front .fzw-band{grid-template-columns:minmax(150px,210px) minmax(0,1fr)}.fzm .fzh-row2.has-week .fzh-front .fzw-bright{grid-column:2;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 14px;padding:0 20px 14px}.fzm .fzh-row2.has-week .fzh-front .fzw-me{text-align:left}.fzm .fzh-row2.has-week .fzh-front .fzw-bmid{padding-bottom:6px}.fzm .fzh-row2.has-week .fzh-front .fzw-tug-side svg{display:none}.fzm .fzh-row2.has-week .fzh-front .fzw-bmap{grid-row:1/3}}
@media (min-width:761px) and (max-width:1180px){.fzm .fzh-row2.has-week{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.fzm .fzh-row2.has-week>.fzh-front{grid-column:1/-1}}
.fzm .fzh-week{position:relative;isolation:isolate;min-width:0;min-height:132px;overflow:hidden;border:1px solid var(--hair,var(--line));background:#0b0d09;clip-path:polygon(0 0,100% 0,100% calc(100% - 14px),calc(100% - 14px) 100%,0 100%)}
.fzm .fzh-week::before{content:"";position:absolute;left:0;top:0;z-index:4;width:22px;height:2px;background:var(--amber);pointer-events:none}
.fzm .fzh-week:hover{border-color:var(--hair2,var(--line-2))}
.fzm .fzh-wview{position:absolute;inset:0;z-index:0;pointer-events:none}
.fzm .fzh-wview>*{position:absolute;inset:0;width:100%;height:100%;display:block}
.fzm .fzh-wpic{object-fit:cover;object-position:78% 40%;opacity:.85;transition:opacity .4s}
.fzm .fzh-wcv{opacity:0;transition:opacity .45s ease;object-fit:cover}
.fzm .fzh-wcv.is-on{opacity:1}
.fzm .fzh-week.is-3d .fzh-wpic{opacity:0}
.fzm .fzh-wview::after{content:"";position:absolute;inset:0;background:linear-gradient(0deg,rgba(9,11,7,.9) 0%,rgba(9,11,7,.55) 36%,transparent 64%),linear-gradient(90deg,rgba(9,11,7,.72) 0%,rgba(9,11,7,.3) 36%,transparent 58%),linear-gradient(180deg,rgba(9,11,7,.55) 0%,transparent 26%)}
.fzm .fzh-wmain{position:relative;z-index:2;display:flex;flex-direction:column;justify-content:flex-end;align-items:flex-start;gap:3px;width:100%;height:100%;min-height:inherit;padding:12px 16px 13px;text-align:left;color:var(--white);background:none;border:0;cursor:pointer}
.fzm .fzh-wmain:focus-visible{outline:2px solid var(--amber);outline-offset:-4px}
.fzm .fzh-wk{position:absolute;left:16px;top:12px;font-size:13px;font-weight:700;letter-spacing:.22em;text-transform:uppercase;color:var(--amber);text-shadow:0 1px 4px rgba(0,0,0,.8)}
.fzm .fzh-wname{max-width:100%;overflow:hidden;font-size:22px;font-weight:800;line-height:1.02;letter-spacing:.03em;text-transform:uppercase;text-overflow:ellipsis;white-space:nowrap;text-shadow:0 2px 10px rgba(0,0,0,.7)}
.fzm .fzh-wmeta{display:flex;align-items:center;gap:7px;font-size:14px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--sand)}
.fzm .fzh-wmeta i{display:inline-block;width:8px;height:8px;background:var(--r,#9aa39a);box-shadow:0 0 8px var(--r,#9aa39a);transform:rotate(45deg)}
.fzm .fzh-wmeta b{color:var(--r,#9aa39a);font-weight:800}
.fzm .fzh-wrow{display:flex;align-items:baseline;gap:12px;margin-top:3px}
.fzm .fzh-wprice{font-size:18px;font-weight:800;letter-spacing:.04em;color:var(--white)}
.fzm .fzh-wgo{display:inline-flex;align-items:center;gap:7px;font-size:13px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:var(--amber)}
.fzm .fzh-wgo::after{content:"";width:6px;height:6px;border-right:2px solid currentColor;border-top:2px solid currentColor;transform:rotate(45deg)}
.fzm .fzh-wmain:hover .fzh-wgo{color:var(--amber-2,#ffd27a)}
.fzm .fzh-wtxt{display:contents}
.fzm .fzh-week.is-swap .fzh-wtxt>*{animation:fzhWIn .38s ease both}
@keyframes fzhWIn{from{opacity:0;transform:translateY(5px)}}
.fzm .fzh-wctl{position:absolute;right:8px;top:8px;z-index:3;display:flex;align-items:center;gap:4px}
.fzm .fzh-wctl button{display:grid;place-items:center;width:28px;height:28px;padding:0;color:var(--white);background:rgba(9,11,7,.62);border:1px solid rgba(236,226,198,.22);cursor:pointer}
.fzm .fzh-wctl button:hover{border-color:var(--amber)}
.fzm .fzh-wctl button:focus-visible{outline:2px solid var(--amber);outline-offset:1px}
.fzm .fzh-wctl svg{width:12px;height:12px;fill:currentColor}
.fzm .fzh-wdot i{display:block;width:8px;height:8px;border:1.5px solid var(--sand);transform:rotate(45deg)}
.fzm .fzh-wdot[aria-pressed=true] i{background:var(--amber);border-color:var(--amber)}
.fzm .fzh-wleft{position:absolute;right:10px;bottom:9px;padding:1px 7px;text-align:right;background:rgba(9,11,7,.66);z-index:2;display:none;font-size:13px;font-weight:600;letter-spacing:.06em;color:var(--dim);text-shadow:0 1px 4px rgba(0,0,0,.9);pointer-events:none}
.fzm .fzh-week.is-empty .fzh-wname{width:9em;height:.9em;background:linear-gradient(90deg,rgba(255,255,255,.06),rgba(255,255,255,.13),rgba(255,255,255,.06));background-size:200% 100%;animation:fzhWSk 1.4s linear infinite}
@keyframes fzhWSk{to{background-position:-200% 0}}
@media (min-width:1181px) and (max-width:1599px){.fzm .fzh-wgo span{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}}
@media (min-width:1600px){.fzm .fzh-wleft{display:block}.fzm .fzh-wname{font-size:25px}}
@media (max-width:1180px){.fzm .fzh-week{min-height:168px}.fzm .fzh-wleft{display:block;top:44px;bottom:auto}.fzm .fzh-wname{font-size:24px}}
@media (max-width:760px){.fzm .fzh-week{min-height:176px}.fzm .fzh-wname{max-width:70%;white-space:normal;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2}.fzm .fzh-wctl button{width:32px;height:32px}.fzm .fzh-wleft{bottom:auto;top:16px;left:16px;right:auto;display:none}}
@media (prefers-reduced-motion:reduce){.fzm .fzh-wcv,.fzm .fzh-wpic{transition:none}.fzm .fzh-week.is-swap .fzh-wtxt>*,.fzm .fzh-week.is-empty .fzh-wname{animation:none}}
html.fzx-rm .fzm .fzh-wcv,html.fzx-rm .fzm .fzh-wpic{transition:none}
html.fzx-rm .fzm .fzh-week.is-swap .fzh-wtxt>*,html.fzx-rm .fzm .fzh-week.is-empty .fzh-wname{animation:none}`;
const ICON = { pause: '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="2" width="3.6" height="12"/><rect x="9.4" y="2" width="3.6" height="12"/></svg>', play: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2l10 6-10 6z"/></svg>' };
const SHIFT = .2;       // the subject drawn a fifth of the width right of centre: the text keeps the left side

function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) { if (v === null || v === undefined || v === false) continue; if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v); }
  for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) e.append(c);
  return e;
}
const idle = ms => new Promise(r => { const go = () => (typeof requestIdleCallback === 'function' ? requestIdleCallback(() => r(), { timeout: 1500 }) : setTimeout(r, 0)); setTimeout(go, ms); });

/** deps: { engine, profile, i18n, settings, openStore(focus), outfitName(o) }. Returns { node(), stats, dispose() }: node() is the same element every time. */
export function createWeeklyTile(deps) {
  const { engine, profile, i18n, settings } = deps;
  if (!document.getElementById('fzh-week-style')) { const s = document.createElement('style'); s.id = 'fzh-week-style'; s.textContent = CSS; document.head.append(s); }
  const T = (k, p) => (i18n && i18n.t ? i18n.t(k, p) : k), lang = () => (i18n && i18n.lang) || 'fr';
  const num = n => Number(n).toLocaleString(lang()).replace(/[  ]/g, ' ');
  const lowFx = () => { try { return /^(bas|mobile)$/.test(settings.get('graphics.preset')); } catch { return false; } };

  /* ---------- DOM (kept across the menu's renders) ---------- */
  const pic = h('img', { class: 'fzh-wpic', alt: '', decoding: 'async' }), cvs = [h('canvas', { class: 'fzh-wcv' }), h('canvas', { class: 'fzh-wcv' })];
  const kick = h('span', { class: 'fzh-wk', text: T('hub.weekK') }), name = h('b', { class: 'fzh-wname' }), meta = h('span', { class: 'fzh-wmeta' }), price = h('span', { class: 'fzh-wprice' });
  const txt = h('span', { class: 'fzh-wtxt' }, name, meta, h('span', { class: 'fzh-wrow' }, price, h('span', { class: 'fzh-wgo' }, h('span', { text: T('hub.weekGo') }))));
  const main = h('button', { type: 'button', class: 'fzh-wmain', 'data-fid': 'hub:week', 'aria-label': T('hub.weekK'), onclick: open }, kick, txt);
  const pauseB = h('button', { type: 'button', 'data-fid': 'hub:week:pause', onclick: () => { paused = !paused; subs.forEach(s => { if (s) s.obj.shots.setPaused(paused); }); look(); apply(); } });
  const dots = h('span', { class: 'fzh-wdots', style: 'display:contents' });
  const left = h('span', { class: 'fzh-wleft' });
  const view = h('div', { class: 'fzh-wview', 'aria-hidden': 'true' }, pic, cvs[0], cvs[1]);
  const root = h('section', { class: 'fzh-week is-empty', 'aria-label': T('hub.weekK'), 'data-fid': 'hub:weekbox' }, view, main, h('div', { class: 'fzh-wctl' }, dots, pauseB), left);

  let items = [], pictures = new Set(), week = null, sel = 0, paused = false, still = stillWanted(settings), loading = null, building = false, gen = 0, gone = 0, seen = false, timer = 0, dead = false;
  const subs = [null, null];       // { obj, dispose, last } per subject
  let visible = false;
  const io = typeof IntersectionObserver === 'function' ? new IntersectionObserver(es => { for (const e of es) visible = e.isIntersecting; apply(); }, { threshold: .15 }) : null;
  if (io) io.observe(root); else visible = true;

  function open() {
    const it = items[sel]; if (!it) { if (deps.openStore) deps.openStore({ tab: 'weekly' }); return; }
    if (deps.sfx) { try { deps.sfx('ui'); } catch { /* optional */ } }
    if (deps.openStore) deps.openStore({ tab: 'weekly', id: it.key });
  }
  const label = it => {
    if (it.kind === 'finish') return finishName(it.def, lang());
    const o = it.def; if (o.colorway) { const k = 'outfit.' + o.id, t = T(k); return t !== k ? t : `${o.name} ${o.colorway}`; }
    return deps.outfitName ? deps.outfitName(o) : o.name;
  };
  const pictureOf = it => (it.kind === 'finish' ? (!it.def.source || it.def.picture ? new URL(`weapon-shots/fin-${encodeURIComponent(it.id)}.webp`, import.meta.url).href : '')
    : pictures.has(it.id) ? new URL(`outfit-shots/${encodeURIComponent(it.id)}.webp`, import.meta.url).href : '');
  function caption(swap) {
    const it = items[sel]; if (!it) return;
    const r = rarityOf(it.rarity), rn = pickLang(r.n, lang()), kind = T(it.kind === 'finish' ? 'hub.kindFin' : 'hub.kindFit');
    let q = null; try { q = profile.quote(it.kind, it.id); } catch { q = null; }
    const mine = q ? (q.mine === undefined ? q.owned && !q.test : !!q.mine) : false, pr = mine ? T('store.owned') : q && q.cost > 0 ? EC.amountText(q.cur, q.cost, lang()) : '';
    root.style.setProperty('--r', r.color);
    name.textContent = label(it); meta.replaceChildren(h('i'), h('b', { text: rn }), h('span', { text: '· ' + kind })); if (!mine && q && q.cost > 0 && q.cur === 'eclats') price.replaceChildren(EC.amountEl('eclats', q.cost, lang())); else price.textContent = pr;
    main.setAttribute('aria-label', T('hub.weekAria', { name: label(it), kind, rarity: rn, price: pr || '—' }));
    if (swap) { root.classList.remove('is-swap'); void root.offsetWidth; root.classList.add('is-swap'); }
    if (!root.classList.contains('is-3d')) { const u = pictureOf(it); if (u) { if (pic.getAttribute('src') !== u) pic.src = u; pic.hidden = false; } else pic.hidden = true; }
    [...dots.children].forEach((b, k) => b.setAttribute('aria-pressed', k === sel ? 'true' : 'false'));
    if (week) { const ms = Math.max(0, week.end - Date.now()), hh = Math.floor(ms / 36e5); left.textContent = hh >= 24 ? T('hub.weekLeft', { d: Math.floor(hh / 24) }) : T('hub.weekLeftH', { h: Math.max(1, hh) }); }
  }
  function look() {
    pauseB.hidden = still || !subs[sel];
    pauseB.innerHTML = ICON[paused ? 'play' : 'pause']; const k = paused ? 'store.shotPlay' : 'store.shotPause'; pauseB.title = T(k); pauseB.setAttribute('aria-label', T(k)); pauseB.setAttribute('aria-pressed', paused ? 'true' : 'false');
  }
  function select(k, swap = true) {
    if (k === sel || !items[k]) return;
    sel = k; cvs.forEach((c, j) => c.classList.toggle('is-on', j === k && !!subs[j]));
    if (paused && subs[k]) subs[k].obj.shots.rest();       // held: the other item on its full view, not on the dark start of a shot
    root.classList.toggle('is-3d', !!subs[k]);
    caption(swap); look(); apply();
  }
  function onShot(k, info) {
    const s = subs[k]; if (!s) return;
    if (info.index === s.last || info.index < 0) return; s.last = info.index;
    if (k !== sel || paused || still || !subs[1 - k]) return;
    s.obj.halt(); select(1 - k);       // a cut: the other subject takes the next shot (its picture starts from the dip)
  }

  /* ---------- data, then 3D ---------- */
  async function load() {
    const shop = await import('./shop-ui.js?v=rc10.17'); if (dead) return null;
    const wk = await shop.weeklyShowcase(); if (dead) return null;
    week = wk.week; pictures = wk.pictures || new Set();
    const f = wk.items[0], other = f ? wk.items.find(x => x !== f && x.kind !== f.kind) : null;
    items = [f, other].filter(Boolean);
    dots.replaceChildren(...(items.length > 1 ? items.map((it, k) => h('button', { type: 'button', class: 'fzh-wdot', 'data-fid': `hub:week:dot${k}`, 'aria-label': label(it), title: label(it), 'aria-pressed': k === sel ? 'true' : 'false', onclick: () => { if (subs[sel]) subs[sel].obj.halt(); select(k); } }, h('i')) ) : []));
    root.classList.remove('is-empty'); caption(false); look();
    return shop;
  }
  const busy = () => !!(engine && (engine.running || engine.loading || engine.contextLost));
  const covered = () => !!document.querySelector('.fzs[data-fid="shop:screen"],.fzp[data-fid="pass:screen"],.fza[data-fid="att:screen"]');       // shop, pass or arsenal over the menu: the tile steps aside (no rebuild between two items of the shop)
  const canRun = () => root.isConnected && !document.hidden && !busy() && !covered() && studios.others('tile') === 0 && root.offsetParent !== null;
  async function build(shop) {
    if (building || subs[0] || !items.length || !canRun() || !visible) return;
    const R = engine && engine.internals && engine.internals.renderer; if (!R || !R.getContext || R.getContext().isContextLost()) return;
    building = true; const my = ++gen;
    try {
      for (let k = 0; k < items.length; k++) {
        if (k) await idle(900);       // the second subject's shaders link after the first is on screen
        if (my !== gen || dead || !canRun()) break;
        const it = items[k], cv = cvs[k];
        fitCanvas(cv, view);       // [menus-0112] the tile's own shape (a 640 px cap on the width used to squash wide tiles): the camera takes this ratio
        const prim = WEAPONS.find(w => w.id === profile.data.primary && w.slot < 2) || WEAPONS.find(w => w.id === 'ar') || WEAPONS[0];
        const spec = it.kind === 'finish' ? { type: 'weapon', def: profile.armed ? profile.armed(prim) : prim, fin: it.id }
          : { type: 'soldier', outfit: it.id, weaponId: prim.id, fin: profile.finOf ? profile.finOf(prim.id) : null };
        const made = await shop.buildPreview(R, cv, spec, { motion: !still, shiftX: SHIFT, tag: 'tile', fps: 30, fancy: !lowFx(), onShot: info => onShot(k, info) });
        if (!made) break;
        if (my !== gen || dead) { made.dispose(); break; }
        subs[k] = { obj: made.obj, dispose: made.dispose, last: 0 };
        if (paused) made.obj.shots.rest();
        if (k === sel) { cv.classList.add('is-on'); root.classList.add('is-3d'); } else made.obj.halt();
        look(); apply();
      }
    } catch (e) { console.warn('[tile] 3D preview unavailable, keeping the picture', e); drop(); }
    finally { building = false; }
  }
  function drop() {
    gen++;
    for (let k = 0; k < 2; k++) { const s = subs[k]; subs[k] = null; if (s) { try { s.dispose(); } catch (e) { console.warn('[tile] dispose', e); } } cvs[k].classList.remove('is-on'); }
    root.classList.remove('is-3d'); if (items[sel]) caption(false); look();
  }
  /** The one rule: draw only what is seen; free the GPU when another preview, a match or a lost context needs it, or long after the hub was left. */
  function apply() {
    if (dead) return;
    if (!root.isConnected) { if (!gone) gone = performance.now(); } else gone = 0;
    const have = subs.some(Boolean);
    if (have && (busy() || covered() || studios.others('tile') > 0 || (gone && performance.now() - gone > 12000))) { drop(); return; }
    const run = have && canRun() && visible;       // paused: the loop runs but the camera holds (nothing is drawn while nothing changes)
    subs.forEach((s, k) => { if (!s) return; if (run && k === sel) s.obj.resume(); else s.obj.halt(); });
    if (!have && !building && loading && canRun() && visible) loading.then(shop => { if (shop) build(shop); });
    if ((have || building) && !timer) timer = setInterval(apply, 1000);
    else if (!have && !building && timer) { clearInterval(timer); timer = 0; }
  }
  const offs = [studios.on(apply), watchShape(view, () => cvs.filter((c, k) => !!subs[k]), () => { if (subs.some(Boolean) || building) { drop(); apply(); } })];       // [menus-0112] the tile changed shape (window, fixed home): its 3D is made again at the new ratio
  const onVis = () => apply(); document.addEventListener('visibilitychange', onVis);
  if (engine && engine.on) { for (const ev of ['loading', 'matchStart', 'contextLost', 'contextRestored']) { try { const off = engine.on(ev, () => apply()); if (typeof off === 'function') offs.push(off); } catch { /* optional */ } } }
  try { if (settings && settings.on) { const off = settings.on('change', () => { const s = stillWanted(settings); if (s !== still) { still = s; drop(); apply(); } }); if (typeof off === 'function') offs.push(off); } } catch { /* optional */ }

  const api = {
    /** The tile (the same element on every render of the hub). Data and 3D start once the menu is idle. */
    node() {
      try { if (globalThis.__fz && !globalThis.__fz.weekTile) globalThis.__fz.weekTile = api; } catch { /* dev hook only */ }
      if (!seen) { seen = true; loading = idle(700).then(load).catch(e => { console.warn('[tile] weekly', e); root.classList.remove('is-empty'); return null; }); loading.then(() => idle(400)).then(() => apply()); }
      else queueMicrotask(apply);
      if (items[sel]) caption(false);
      return root;
    },
    get stats() { return { items: items.map(x => x.key), sel, visible, paused, still, live: subs.map(s => (s ? s.obj.stats : null)), building, connected: root.isConnected,
      shape: subs.map((s, k) => (s ? { canvas: [cvs[k].width, cvs[k].height], aspect: typeof s.obj.aspect === 'number' ? s.obj.aspect : cvs[k].width / cvs[k].height } : null)) }; },       // [menus-0112] the weapon preview (guns.js) sets its camera from the canvas when made
    /** Test hook: shows subject k now. */
    show(k) { if (subs[sel]) subs[sel].obj.halt(); select(k); },
    dispose() { dead = true; drop(); if (timer) clearInterval(timer); timer = 0; if (io) io.disconnect(); document.removeEventListener('visibilitychange', onVis); for (const off of offs) { try { off(); } catch { /* ignore */ } } },
  };
  return api;
}
