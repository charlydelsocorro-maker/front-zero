// FRONT ZÉRO — [podium-voir] the viewer of a season podium reward. A click (or Enter / Space) on a reward card under the podium (CLASSEMENT,
// front-rank-ui.js) or on a gift of the season-end announcement opens it over the war room:
//   1st: the champion's outfit worn by a soldier, 2nd: the runner-up camo on a rifle (the weapon of the card's picture) — both live in the shop's
//   3D studio (shop-ui.js buildPreview, in the engine's own WebGL context, the camera moving round by itself; one still shot with reduced motion);
//   3rd: the large Éclats drawing.
// The card's picture (its drawing, then the game's own shot on top) is always under the 3D: no renderer, a lost context, a match loading or a
// preview that fails leave it on screen, never an empty box. One viewer at a time; ✕, Escape or a click outside close it and free the 3D.
// Loaded on demand by front-ui.js (it gives the texts function L and the reward from front-rank-ui.js rewardInfo).

const CSS = `
.fzk-rv{--amber:#f0ae2e;--sand:#e9e1c9;--dim:#a9a28b;--white:#f7f0dc;--cream:#f4ecd8;--hair:rgba(236,226,198,.17);--hair2:rgba(236,226,198,.36);position:fixed;inset:0;z-index:32;display:grid;place-items:center;padding:16px;overflow:auto;overscroll-behavior:contain;color:var(--sand);font-family:'Barlow Condensed','Arial Narrow',Arial,sans-serif;background:radial-gradient(900px 620px at 50% 42%,rgba(242,193,78,.13),transparent 70%),rgba(5,6,5,.9);animation:fzkRvFade .18s ease-out both}
.fzk-rv *{box-sizing:border-box}
.fzk-rvbox{--mc:#f2c14e;position:relative;width:min(900px,100%);display:grid;grid-template-columns:minmax(0,1fr);grid-template-areas:"head" "stage" "info";gap:12px;padding:clamp(12px,1.8vw,22px);border:1px solid color-mix(in srgb,var(--mc) 60%,transparent);background:radial-gradient(520px 240px at 50% 0%,color-mix(in srgb,var(--mc) 14%,transparent),transparent 70%),linear-gradient(170deg,rgba(44,36,16,.95),rgba(12,12,9,.98) 55%);clip-path:polygon(0 0,100% 0,100% calc(100% - 18px),calc(100% - 18px) 100%,0 100%);outline:none;animation:fzkRvIn .22s ease-out both}
.fzk-rvbox.r2{--mc:#cfd7e0}.fzk-rvbox.r3{--mc:#d99a5b}
.fzk-rvbox::before{content:"";position:absolute;left:0;top:0;width:64px;height:3px;background:var(--amber)}
.fzk-rvhead{grid-area:head;display:flex;align-items:center;justify-content:space-between;gap:12px;min-width:0}
.fzk-rvhead .k{display:flex;align-items:center;gap:10px;min-width:0;font-size:14px;font-weight:800;letter-spacing:.24em;text-transform:uppercase;color:var(--amber);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fzk-rvhead .k i{flex:none;font-style:normal;padding:2px 9px;font-size:15px;letter-spacing:.08em;color:#14110a;background:var(--mc)}
.fzk-rvx{flex:none;display:grid;place-items:center;width:44px;height:44px;padding:0;font:inherit;font-size:22px;font-weight:700;line-height:1;color:var(--cream);background:rgba(8,10,7,.6);border:1px solid var(--hair2);cursor:pointer;clip-path:polygon(0 0,100% 0,100% calc(100% - 8px),calc(100% - 8px) 100%,0 100%)}
.fzk-rvx:hover{border-color:var(--amber);color:#fff;background:rgba(240,174,46,.14)}
.fzk-rvx:focus-visible{outline:2px solid var(--amber);outline-offset:-4px}
.fzk-rvstage{grid-area:stage;position:relative;width:100%;aspect-ratio:16/10;max-height:calc(100vh - 270px);max-height:calc(100dvh - 270px);min-height:180px;overflow:hidden;background:#090a08;border:1px solid rgba(255,255,255,.08)}
.fzk-rvpic,.fzk-rvpic>svg,.fzk-rvpic>img,.fzk-rvcv{position:absolute;inset:0;display:block;width:100%;height:100%}
.fzk-rvpic>img,.fzk-rvpic>svg{object-fit:cover}
.fzk-rvcv{opacity:0;transition:opacity .45s ease}
.fzk-rvcv.is-on{opacity:1}
.fzk-rvstage::after{content:"";position:absolute;inset:0;pointer-events:none;box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--mc) 22%,transparent);background:radial-gradient(130% 100% at 50% 45%,transparent 62%,rgba(4,5,3,.38) 100%)}
.fzk-rvinfo{grid-area:info;display:grid;justify-items:start;align-content:start;gap:6px;min-width:0}
.fzk-rvinfo .nm{max-width:100%;font-size:clamp(26px,2.8vw,38px);font-weight:800;line-height:1.02;letter-spacing:.05em;text-transform:uppercase;color:var(--white);overflow-wrap:anywhere}
.fzk-rvinfo .sub{font-size:17px;color:var(--sand);line-height:1.25}
.fzk-rvinfo .tag{font-size:13px;font-weight:800;letter-spacing:.16em;text-transform:uppercase;color:#14110a;background:var(--mc);padding:2px 9px}
.fzk-rvinfo .tag.soon{color:var(--amber);background:none;border:1px dashed var(--amber)}
.fzk-rvinfo .plus{font-size:16px;color:var(--sand);line-height:1.3}
@keyframes fzkRvFade{from{opacity:0}}
@keyframes fzkRvIn{from{opacity:0;transform:translateY(10px)}}
@media (max-width:600px) and (orientation:portrait){.fzk-rv{padding:10px}.fzk-rvbox{padding:12px;gap:10px}.fzk-rvstage{aspect-ratio:4/5;max-height:calc(100vh - 300px);max-height:calc(100dvh - 300px)}.fzk-rvbox.r2 .fzk-rvstage{aspect-ratio:4/3}
 .fzk-rvhead .k{font-size:12.5px;letter-spacing:.16em;gap:8px}.fzk-rvinfo .nm{font-size:26px}.fzk-rvinfo .sub,.fzk-rvinfo .plus{font-size:15.5px}}
@media (orientation:landscape) and (max-height:560px){.fzk-rv{padding:10px}
 .fzk-rvbox{width:min(1000px,100%);grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);grid-template-rows:auto minmax(0,1fr);grid-template-areas:"stage head" "stage info";align-items:start;gap:8px 14px;padding:12px}
 .fzk-rvstage{aspect-ratio:auto;height:calc(100vh - 46px);height:calc(100dvh - 46px);max-height:none;min-height:0}
 .fzk-rvhead .k{font-size:12px;letter-spacing:.16em}.fzk-rvinfo .nm{font-size:24px}.fzk-rvinfo .sub,.fzk-rvinfo .plus{font-size:15px}}
@media (prefers-reduced-motion:reduce){.fzk-rv,.fzk-rvbox{animation:none}.fzk-rvcv{transition:none}}
html.fzx-rm .fzk-rv,html.fzx-rm .fzk-rvbox{animation:none}html.fzx-rm .fzk-rvcv{transition:none}`;

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let cur = null;       // the open viewer (one at a time)

/** Closes the open viewer, if any (its 3D is freed). */
export function closeRewardView() { if (cur) cur.close(); }

/**
 * Opens the viewer. o: { info (front-rank-ui.js rewardInfo), engine, profile, settings, L (texts), sfx(), onClose() }.
 * Returns { close(), stats } or null.
 */
export function openRewardView(o) {
  const info = o && o.info; if (!info) return null;
  closeRewardView();
  if (!document.getElementById('fzk-rv-style')) { const s = document.createElement('style'); s.id = 'fzk-rv-style'; s.textContent = CSS; document.head.append(s); }
  const { engine, settings } = o, L = o.L || (k => k), sfx = () => { try { if (o.sfx) o.sfx(); } catch { /* optional */ } };
  const want3d = !info.soon && (info.kind === 'outfit' || info.kind === 'finish') && !!info.id;
  const back = document.activeElement;

  const root = document.createElement('div');
  root.className = 'fzk-rv'; root.dataset.fid = 'front:rank:viewer';
  root.innerHTML = `<div class="fzk-rvbox r${info.place}" role="dialog" aria-modal="true" aria-label="${esc(info.name)}" tabindex="-1" data-place="${info.place}" data-kind="${esc(info.kind)}">`
    + `<div class="fzk-rvhead"><small class="k"><i>${info.place}</i><span>${esc(L('rv_k', { n: info.n || 1 }))} · ${esc(L('rv_p' + info.place))}</span></small>`
    + `<button type="button" class="fzk-rvx" data-act="rv-close" data-fid="front:rank:viewer:close" aria-label="${esc(L('rv_close'))}" title="${esc(L('rv_close'))}">✕</button></div>`
    + `<div class="fzk-rvstage" data-fid="front:rank:viewer:stage"><span class="fzk-rvpic">${info.art || ''}${info.pic ? `<img src="${esc(info.pic)}" alt="" decoding="async" onerror="this.remove()">` : ''}</span>`
    + (want3d ? `<canvas class="fzk-rvcv" role="img" aria-label="${esc(info.name)}" data-fid="front:rank:viewer:3d"></canvas>` : '') + `</div>`
    + `<div class="fzk-rvinfo"><b class="nm">${esc(info.name)}</b>${info.kind !== 'ec' && info.sub ? `<span class="sub">${esc(info.sub)}</span>` : ''}`
    + `<span class="tag${info.soon ? ' soon' : ''}">${esc(info.tag)}</span>${info.plus ? `<span class="plus">${esc(info.plus)}</span>` : ''}</div></div>`;
  const box = root.firstElementChild, stage = root.querySelector('.fzk-rvstage'), cv = root.querySelector('.fzk-rvcv'), xb = root.querySelector('.fzk-rvx');
  document.body.append(root);

  let dead = false, prev = null, gen = 0, builds = 0, disposes = 0, fails = 0, ps = null, shapeOff = null;
  const offs = [];
  const lowFx = () => { try { return !!(settings && /^(bas|mobile)$/.test(settings.get('graphics.preset'))); } catch { return false; } };
  const renderer = () => { const R = engine && engine.internals && engine.internals.renderer; if (!R || !R.getContext) return null; try { const gl = R.getContext(); return gl && !gl.isContextLost() ? R : null; } catch { return null; } };
  const busy = () => !!(engine && (engine.running || engine.loading || engine.contextLost));

  /** Frees the 3D: the picture underneath shows again. */
  function drop() {
    gen++;
    const p = prev; prev = null;
    if (cv) cv.classList.remove('is-on');
    root.classList.remove('is-3d');
    if (p) { disposes++; try { p.dispose(); } catch (e) { console.warn('[front] reward viewer dispose', e); } }
  }
  async function build() {
    if (dead || prev || !want3d || !cv || busy()) return;
    const R = renderer(); if (!R) return;
    const my = ++gen;
    try {
      const [shop, data, shots] = await Promise.all([import('./shop-ui.js?v=rc10.11'), import('./data.js?v=rc10.11'), import('./preview-shots.js?v=rc10.11')]);
      if (dead || my !== gen || busy() || !renderer()) return;
      ps = shots;
      if (!shapeOff && ps.watchShape) { shapeOff = ps.watchShape(stage, () => (prev ? [cv] : []), () => { if (dead || !prev) return; drop(); build(); }); }       // a phone turned: made again at the new ratio
      ps.fitCanvas(cv, stage, { maxPx: 360000 });
      const W = data.WEAPONS || [], ar = W.find(w => w.id === 'ar') || W[0];       // the rifle of the cards' pictures (outfit-shots/, weapon-shots/)
      if (!ar) return;
      const spec = info.kind === 'finish' ? { type: 'weapon', def: ar, fin: info.id } : { type: 'soldier', outfit: info.id, weaponId: ar.id, fin: null };
      const still = ps.stillWanted(settings);
      const made = await shop.buildPreview(R, cv, spec, { motion: !still, tag: 'podium', fps: 30, fancy: !lowFx() });
      if (!made) { fails++; return; }
      builds++;
      if (dead || my !== gen || busy()) { disposes++; made.dispose(); return; }
      prev = made;
      if (!still && made.obj.shots) { try { made.obj.shots.rest(); made.obj.shots.setPaused(false); } catch { /* the first shot then */ } }       // opens on the whole outfit / weapon, lit (a shot starts from dark), then the loop
      reveal(my);
    } catch (e) { fails++; console.warn('[front] reward 3D unavailable, keeping the picture', e); if (my === gen) drop(); }
  }
  /** The 3D covers the picture only once a lit frame is on its canvas (the studio's first frame is the dark start of a shot; a slow GPU keeps it
      for a while): the middle row no longer the dip's flat (6,7,5). Never lit within 12 s: the 3D goes, the picture stays. */
  function reveal(my) {
    const t0 = performance.now(), ctx = cv.getContext('2d');
    const look = () => {
      if (dead || my !== gen || !prev) return;
      let lit = false;
      try { const w = cv.width, row = ctx.getImageData(0, cv.height >> 1, w, 1).data; let n = 0; for (let i = 0; i < row.length; i += 4) if (Math.abs(row[i] - 6) + Math.abs(row[i + 1] - 7) + Math.abs(row[i + 2] - 5) > 24) n++; lit = n > w * .2; } catch { lit = true; }
      if (lit) { cv.classList.add('is-on'); root.classList.add('is-3d'); return; }
      if (performance.now() - t0 < 12000) requestAnimationFrame(look); else { fails++; drop(); }
    };
    requestAnimationFrame(look);
  }

  /* the engine's context and matches: the 3D steps aside (the picture stays), comes back when the context does */
  const glc = (() => { try { return engine && engine.internals && engine.internals.renderer ? engine.internals.renderer.domElement : null; } catch { return null; } })();
  const onLost = () => drop(), onBack = () => setTimeout(() => { if (!dead) build(); }, 300);
  if (glc) { glc.addEventListener('webglcontextlost', onLost); glc.addEventListener('webglcontextrestored', onBack); offs.push(() => { glc.removeEventListener('webglcontextlost', onLost); glc.removeEventListener('webglcontextrestored', onBack); }); }
  if (engine && typeof engine.on === 'function') for (const ev of ['loading', 'matchStart']) { try { const off = engine.on(ev, () => close()); if (typeof off === 'function') offs.push(off); } catch { /* optional */ } }

  /* closing: ✕, Escape (before the war room and the menu see it), a click outside the box */
  function close() {
    if (dead) return; dead = true;
    drop();
    document.removeEventListener('keydown', onKey, true);
    if (shapeOff) { try { shapeOff(); } catch { /* ignore */ } }
    for (const off of offs) { try { off(); } catch { /* ignore */ } }
    root.remove();
    if (cur === api) cur = null;
    if (o.onClose) { try { o.onClose(); } catch { /* optional */ } }
    else if (back && back.isConnected) { try { back.focus({ preventScroll: true }); } catch { /* optional */ } }
  }
  const onKey = e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); sfx(); close(); }
    else if (e.key === 'Tab') { e.preventDefault(); try { (document.activeElement === xb ? box : xb).focus({ preventScroll: true }); } catch { /* optional */ } }       // the focus stays in the viewer
  };
  document.addEventListener('keydown', onKey, true);
  root.addEventListener('click', e => { if (e.target === root || (e.target.closest && e.target.closest('[data-act="rv-close"]'))) { sfx(); close(); } });

  const api = {
    close,
    get open() { return !dead; },
    /** Test hook: what the viewer shows. mode: '3d' (live preview), 'picture' (the game's shot or the drawing). */
    get stats() { return { open: !dead, place: info.place, kind: info.kind, want3d, mode: prev && cv.classList.contains('is-on') ? '3d' : 'picture', builds, disposes, fails, live: prev && prev.obj && prev.obj.stats ? prev.obj.stats : null, canvas: cv ? [cv.width, cv.height] : null }; },
  };
  cur = api;
  try { if (globalThis.__fz) globalThis.__fz.rewardView = api; } catch { /* dev hook only */ }
  try { box.focus({ preventScroll: true }); } catch { /* optional */ }
  if (want3d) requestAnimationFrame(() => requestAnimationFrame(() => build()));       // the picture is painted first, then the 3D comes over it
  return api;
}
