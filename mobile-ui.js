// FRONT ZÉRO — the v2 menus at phone sizes (360x740 to 430x932 portrait, and landscape for the installed app).
// Style only, all inside media queries (narrow screens, short screens, coarse pointers): the desktop menus are untouched.
// Installed by input-hub.js. Touch targets of at least 44 px on a coarse pointer, one scrollable row of top tabs instead of three
// wrapped rows, a compact rank chip, and the active tab kept in view after each redraw of the menu.
const CSS = `
/* ---------- safe areas (page is viewport-fit=cover: it draws under the notch, the Dynamic Island and the home indicator) ---------- */
:root{--sai-t:env(safe-area-inset-top,0px);--sai-r:env(safe-area-inset-right,0px);--sai-b:env(safe-area-inset-bottom,0px);--sai-l:env(safe-area-inset-left,0px)}
/* [ecran-paysage] 11/12: a phone on its side has nothing at the top (the notch or the Dynamic Island is on a side), but the installed app on the
   owner's iPhone still reported a ~54 px top inset there (an empty black band above the menu, his screenshot). In landscape the top inset is 0.
   html:root beats the plain :root of engine-hud.js whatever the order of the two style sheets. */
@media (max-height:500px) and (orientation:landscape){html:root{--sai-t:0px}}
@supports (height:100dvh){html,body{height:100dvh}}
#menu .fzm{box-sizing:border-box;padding:var(--sai-t) var(--sai-r) var(--sai-b) var(--sai-l)}
#fzmt-bar{top:calc(76px + var(--sai-t))!important}#fzmt-adm{top:calc(132px + var(--sai-t))!important}
#fzmt-chip{left:calc(12px + var(--sai-l))!important;bottom:calc(12px + var(--sai-b))!important}
.fzf-note{top:calc(18px + var(--sai-t))!important}
html:root.fzin-touch #hud [data-h="feed"]{top:var(--ftc-feed-top,44px)!important;right:var(--ftc-feed-r,12px)!important;max-width:var(--ftc-feed-w,40vw)!important;translate:none!important}
html:root.fzin-touch #hud [data-h="feed"] :is(b,span){max-width:calc(var(--ftc-feed-w,40vw) * .42)!important}
html:root.fzin-touch.fz2 #hud :is([data-h="vit"],[data-h="wp"]){scale:calc(var(--ftc-hs,.6) * var(--sai-hk,1))!important}
#fzlive{top:calc(12px + var(--sai-t))!important;right:calc(12px + var(--sai-r))!important;bottom:calc(12px + var(--sai-b))!important}
/* ---------- top bar ---------- */
@media (max-width:600px){
 .fzm-top{gap:6px 10px!important;padding-bottom:0!important}
 .fzm-nav{flex-wrap:nowrap!important;overflow-x:auto;overflow-y:hidden;scrollbar-width:none;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain;margin:0 calc(var(--pad,16px) * -1);padding:0 var(--pad,16px);
  -webkit-mask:linear-gradient(90deg,transparent 0,#000 14px,#000 calc(100% - 22px),transparent);mask:linear-gradient(90deg,transparent 0,#000 14px,#000 calc(100% - 22px),transparent)}
 .fzm-nav::-webkit-scrollbar{display:none}
 .fzm-tab{flex:0 0 auto!important;min-height:46px!important;padding:0 13px!important}
}
@media (max-width:520px){
 /* rank chip: the level hexagon alone (name and XP are on the profile screens); credits a little smaller: the logo keeps its room */
 .fzm-top .fzm-rank{flex:0 0 50px!important;width:50px;min-height:50px;padding:0!important;gap:0!important}
 .fzm-top .fzm-rank>:not(.fz2-emb){display:none!important}
 html.fz2ui .fzm-top .fzm-rank .fz2-emb{left:6px}
 html.fz2ui .fzm-cr{height:46px!important;padding:0 10px 0 10px!important}
 html.fz2ui .fzm-cr b{font-size:22px!important}
 .fzm-logo{font-size:21px!important}
 .fzm-id{gap:8px!important}
}
@media (max-width:380px){html.fz2ui .fzm-logo::before{width:24px;height:24px}.fzm-logo{font-size:19px!important;gap:8px!important}}
/* ---------- touch targets (finger, not mouse) ---------- */
@media (pointer:coarse){
 .fzm :is(.fzm-tab,.fzm-btn,.fzm-link,.fzm-seg button,.fzm-opt,.fzm-select,.fzm-input),
 .fzs :is(.fzs-tab,.fzs-key,.fzs-mini,.fzs-reset,.fzs-radio span,.fzs-ctl select,.fzs-dialog button),
 :is(.fzp,.fzw,.fzo,.fzf,#fz-flow,[data-fid="shop:screen"]) :is(button,select,[role=tab]){min-height:44px}
 .fzm :is(.fzm-link){display:inline-flex;align-items:center;min-width:44px}
 .fzm input[type=range],.fzs input[type=range]{min-height:44px}
 .fzs .fzs-switch{min-height:44px}
 .fzm [data-fid="play:bots-"],.fzm [data-fid="play:bots+"],[data-fid^="online:bz"],[data-fid^="lobby:bz"]{min-width:44px!important;min-height:44px!important}
 [data-fid="front:later"],[data-fid^="online:rvis"],[data-fid="pass:end-open"]{min-height:44px!important}       /* known small ones: their own rules are more specific */
}
/* ---------- landscape phone (installed app opens in landscape): short screens ---------- */
@media (max-height:500px) and (orientation:landscape){
 /* one row: logo, scrolling tabs, credits (the rank chip is on the profile screens) */
 .fzm-top{min-height:52px!important;flex-wrap:nowrap!important;padding-top:0!important;gap:10px!important}
 html.fz2ui .fzm-top{min-height:52px!important}
 .fzm-top .fzm-rank{display:none!important}
 .fzm-id{flex:none!important}
 .fzm-nav{order:0!important;flex:1 1 auto!important;flex-wrap:nowrap!important;overflow-x:auto;overflow-y:hidden;scrollbar-width:none;align-self:stretch;
  -webkit-mask:linear-gradient(90deg,transparent 0,#000 12px,#000 calc(100% - 20px),transparent);mask:linear-gradient(90deg,transparent 0,#000 12px,#000 calc(100% - 20px),transparent)}
 .fzm-nav::-webkit-scrollbar{display:none}
 .fzm-tab{flex:0 0 auto!important;padding:0 11px!important;font-size:15px!important;min-height:46px!important}
 html.fz2ui .fzm-cr{height:44px!important}
 .fzm-logo{font-size:20px!important;flex:none}
 .fzm-cta{min-height:50px!important;font-size:22px!important}
 .fzm-cta-wrap{padding-top:6px!important;padding-bottom:calc(6px + var(--sai-b))!important}       /* [plein-ecran] sticks to the page's bottom edge, now under the home indicator: its button stays above it */
 .fzs-head{padding:8px 16px 6px!important}.fzs-title{font-size:22px!important}
}
/* ---------- [plein-ecran] 10/12 landscape phone (installed app): the menu runs edge to edge ----------
   It used to be inset as a whole by the safe areas: the bar and the page stopped 47 to 62 px from the sides (two black bands, where the
   Dynamic Island sits) and the page stopped above the home indicator, its content cut there. Now the bar and the page reach the screen's
   edges and only what they hold keeps clear of the safe areas (the page's padding: content scrolls under the home indicator and ends above it).
   Upright phones: the block further down; above 1180 px wide (tablets, desktops) nothing changes. */
@media (max-width:1180px) and (max-height:500px) and (orientation:landscape){
 #menu .fzm{padding:var(--sai-t) 0 0}
 #menu .fzm-top{padding-left:calc(var(--pad,16px) + var(--sai-l));padding-right:calc(var(--pad,16px) + var(--sai-r))}
 #menu .fzm-main{padding:0 var(--sai-r) var(--sai-b) var(--sai-l)}
 /* a page with a JOUER bar stuck to its bottom (play screen, mode picker): the page reaches the screen's edge, the bar's background with it,
    and the bar keeps its button above the home indicator (a sticky bar stops at the page's padding: on the page it would float above a strip) */
 #menu .fzm-main:has(.fzm-cta-wrap,.fzpp-bar){padding-bottom:0}
 #menu .fzm-main:has(.fzm-cta-wrap)::after{content:"";display:block;height:var(--sai-b)}       /* the friends page goes on below its bar: its end still clears the indicator (the mode picker ends with its bar) */
 #menu .fzm .fzpp-bar{padding-bottom:calc(6px + var(--sai-b))}
 /* the bar gives its tabs room: the account chip is its picture (the account panel has the words), smaller balances */
 #menu .fzm-top .fzacc-chip{width:44px;height:44px;padding:0;justify-content:center;gap:0;position:relative}
 #menu .fzm-top .fzacc-chip>span{display:none!important}
 #menu .fzm-top .fzacc-chip svg.fzacc-ph{display:block}
 #menu .fzm-top .fzacc-chip i{position:absolute;right:5px;top:5px}
 #menu .fzm-top .fzacc-chip svg{width:22px;height:22px}
 #menu .fzm-top .fzacc-chip .fzacc-avi{width:32px;height:32px;margin:0}
 #menu .fzm-top .fzacc-chip .fzacc-avi svg{width:32px!important;height:32px!important}
 html.fz2ui #menu .fzm-top .fzm-cr{padding:0 9px 0 10px}
 #menu .fzm-top .fzm-cr b{font-size:21px}
 #menu .fzm-top .fzm-cr span{font-size:15px}
 #menu .fzm-top .fzm-id{gap:8px!important}
 #menu .fzm-top .fzm-ec .fz-ec{font-size:19px}
 #menu .fzm-top .fzm-ec-plus{min-width:44px;height:40px}
 /* ADMIN (admins only): in the bar, an icon (the home has no room for it) */
 #menu .fzm-top .fzadm-btn.is-top{display:flex;width:44px;height:44px;padding:0;justify-content:center}
 #menu .fzm-top .fzadm-btn.is-top span{display:none}
 #menu .fzm-top .fzadm-btn.is-top svg{width:22px;height:22px}
 #menu .fzm .fzadm-btn.is-hub{display:none}
 /* the full screens drawn by other modules under the bar (shop, pass, Éclats, attachments, the Front): their background to the edges, their
    content clear of the Dynamic Island and the home indicator (none of them had padding of its own: 0 where there is no safe area) */
 html :is([data-fid="shop:screen"],[data-fid="pass:screen"],[data-fid="eclats:screen"],[data-fid="att:screen"],#fz-front,#fz-front-pick){padding:0 var(--sai-r) var(--sai-b) var(--sai-l)}
 html #fzacc-panel{padding:16px max(16px,var(--sai-r)) max(16px,var(--sai-b)) max(16px,var(--sai-l))}
 html #fzacc-panel .fzacc-box{max-height:100%}
}
/* [plein-ecran] phones on their side (iPhone SE to Pro Max): the logo is its diamond, still a way home, and the tabs get its room (four in sight instead of two).
   [onglets-promax] 11/12: was up to 900 px wide; on the owner's 16 Pro Max (956 px) « FRONT ZÉRO » beside the diamond cut PASSE to « PAS » (his screenshot). */
@media (max-width:1180px) and (max-height:500px) and (orientation:landscape){
 #menu .fzm-top .fzm-logo{position:relative;justify-content:center;min-width:44px;min-height:44px}
 #menu .fzm-top .fzm-logo-btn{position:absolute;inset:0;overflow:hidden;font-size:0;color:transparent}
}
@media (max-width:700px) and (max-height:500px) and (orientation:landscape){#menu .fzm-top .fzm-tab{padding:0 9px!important}}
/* ---------- [plein-ecran] 10/12 phone upright (the installed app does not always keep landscape): the home fits one screen too ----------
   The bar took three rows (logo and account, then rank and balances, then the tabs: 163 px) under a strip of page left bare by the status bar.
   Now: one row (the balances and the account; the logo as its diamond where there is room) and the tabs, the bar's background up under the
   status bar, the page down to the screen's bottom edge (its content stops above the home indicator). Only up to 520 px wide in portrait:
   tablets keep their layout. */
@media (max-width:520px) and (orientation:portrait){
 #menu .fzm{padding:0}
 #menu .fzm-top{gap:0 8px!important;padding-top:var(--sai-t)!important}
 #menu .fzm-main{padding-bottom:var(--sai-b)}
 #menu .fzm-top .fzm-logo{order:0;position:relative;flex:none;justify-content:center;min-width:44px;min-height:52px}
 #menu .fzm-top .fzm-logo-btn{position:absolute;inset:0;overflow:hidden;font-size:0;color:transparent}
 #menu .fzm-top .fzm-id{order:1;flex:1 1 0;min-width:0;min-height:52px;align-items:center}
 #menu .fzm-top .fzm-acct{position:static;margin-left:auto}
 #menu .fzm-top #fzin-fs.in-top{position:static;margin-left:0}
 #menu .fzm-top .fzadm-btn.is-top{position:static;display:flex;flex:none;width:44px;height:44px;padding:0;justify-content:center}
 #menu .fzm-top .fzadm-btn.is-top span{display:none}
 #menu .fzm-top .fzadm-btn.is-top svg{width:22px;height:22px}
 #menu .fzm-top .fzm-ec-plus{min-width:44px;height:44px}       /* the Éclats « + »: finger-sized (it was 36 px) */
 #menu .fzm-top .fzm-nav{order:3;flex:1 0 calc(100% + 2 * var(--pad,16px))!important}       /* its own row, always (it bleeds to the edges: with 100% it could share the first row when the logo gives way) */
 /* the full screens under the bar end at the screen's bottom edge: their last buttons stay above the home indicator */
 html :is([data-fid="shop:screen"],[data-fid="pass:screen"],[data-fid="eclats:screen"],[data-fid="att:screen"],#fz-front,#fz-front-pick){padding-bottom:var(--sai-b)}
 /* the JOUER bars stuck to the page's bottom (play screen, mode picker): as in landscape, the bar reaches the edge, its button above the indicator */
 #menu .fzm-main:has(.fzm-cta-wrap,.fzpp-bar){padding-bottom:0}
 #menu .fzm-main:has(.fzm-cta-wrap)::after{content:"";display:block;height:var(--sai-b)}       /* the friends page goes on below its bar: its end still clears the indicator (the mode picker ends with its bar) */
 #menu .fzm .fzm-cta-wrap{padding-bottom:calc(12px + var(--sai-b))}
 #menu .fzm .fzpp-bar{padding-bottom:calc(8px + var(--sai-b))}
}
/* [plein-ecran] the row's room goes to the balances (measured: 1 274 280 credits and 12 500 Éclats need 280 px): no level badge upright (the profile
   screens show it, as in landscape); the logo only from 420 px wide and when no full-screen or ADMIN button shares the row (the JOUER tab is the
   way home); for admins under 420 px, the browser tab's full-screen button gives way (the installed app has none). Past that, the row wraps
   rather than pushing a button off the screen. */
@media (max-width:520px) and (orientation:portrait){
 #menu .fzm-top .fzm-rank{display:none!important}
 #menu .fzm-top .fzm-id{flex-wrap:wrap;row-gap:0}
 #menu .fzm-top:has(.fzadm-btn.is-top,#fzin-fs.in-top:not([hidden])) .fzm-logo{display:none}
}
@media (max-width:419px) and (orientation:portrait){
 #menu .fzm-top .fzm-logo{display:none}
 #menu .fzm-top:has(.fzadm-btn.is-top) #fzin-fs.in-top{display:none}
}
`;

export function installMobileUi(ctx) {
  if (document.getElementById('fzmob-style')) return;
  installViewportFit();
  const st = document.createElement('style'); st.id = 'fzmob-style'; st.textContent = CSS; document.head.appendChild(st);
  // the menu draws its top bar again on each change: keep the current tab in view on a narrow screen
  const menuRoot = (ctx && ctx.menuRoot) || document.getElementById('menu'); if (!menuRoot) return;
  const narrow = matchMedia('(max-width:600px), (max-height:500px) and (orientation:landscape)');
  let queued = false, lastNav = null;
  const keep = () => {
    queued = false; if (!narrow.matches) return;
    const nav = menuRoot.querySelector('.fzm-nav'); if (!nav || nav === lastNav) return;      // only a freshly drawn bar: never fight the player's own scrolling
    lastNav = nav; const cur = nav.querySelector('[aria-current="page"]'); if (!cur) return;
    // [plein-ecran] the tab's place inside the row (offsetLeft counted from the top bar, not from the row: JOUER was scrolled out of sight, « PAS » cut)
    const a = cur.getBoundingClientRect().left - nav.getBoundingClientRect().left + nav.scrollLeft, b = a + cur.offsetWidth, l = nav.scrollLeft, w = nav.clientWidth;
    if (a < l + 16) nav.scrollLeft = Math.max(0, a - 24); else if (b > l + w - 24) nav.scrollLeft = b - w + 32;
  };
  new MutationObserver(() => { if (!queued && narrow.matches) { queued = true; requestAnimationFrame(keep); } }).observe(menuRoot, { childList: true, subtree: true });
}

/* The page fills the screen in the installed app: after a rotation iOS reports the new size late, so the engine and the touch layer are told again
   (a resize event) once the viewport has settled, and whenever the visual viewport changes. */
function installViewportFit() {
  let timers = [], last = '';
  const settle = () => { const k = innerWidth + 'x' + innerHeight; if (k === last) return; last = k; try { window.dispatchEvent(new Event('resize')); } catch { /* old browser */ } };
  const later = () => { timers.forEach(clearTimeout); timers = [60, 250, 700].map(ms => setTimeout(settle, ms)); };
  last = innerWidth + 'x' + innerHeight;
  window.addEventListener('orientationchange', later);
  try { if (window.visualViewport) window.visualViewport.addEventListener('resize', later); } catch { /* old browser */ }
  /* The kill feed never reaches a touch button: it sits under the scores, left of the right-hand button column (input-touch.js draws the buttons). */
  let q = 0;
  const feedRoom = () => {
    q = 0; panelFit();
    try {
      const hudEl = document.getElementById('hud'), ftc = document.getElementById('ftc'); if (!hudEl || !document.documentElement.classList.contains('fzin-touch')) return;
      const doc = document.documentElement, vw = innerWidth, sr = hudEl.querySelector('[data-h="sR"]'), srr = sr && sr.getBoundingClientRect();
      const sai = parseFloat(getComputedStyle(doc).getPropertyValue('--sai-r')) || 0;
      const fe = hudEl.querySelector('[data-h="feed"]'), row = fe && fe.firstElementChild ? fe.firstElementChild.getBoundingClientRect().height : 0, rh = row > 8 ? row : 24;
      const mid = hudEl.querySelector('[data-h="mid"]'), mr = mid && mid.getBoundingClientRect(), midOk = !!(mr && mr.height > 4);
      const btns = ftc && !ftc.hidden ? [...ftc.querySelectorAll('.ftc-b')].filter(b => b.dataset.id !== 'interact' && !b.hidden).map(b => b.getBoundingClientRect()).filter(r => r.width > 4) : [];
      const plan = top0 => {
        const bottom = top0 + 5 * rh + 4 * 3; let minL = vw - sai - 12;
        for (const r of btns) { if ((r.left + r.right) / 2 < vw * 0.5 || r.bottom <= top0 || r.top >= bottom) continue; minL = Math.min(minL, r.left); }
        const left = midOk && mr.bottom > top0 && mr.top < bottom ? mr.right + 8 : 0;
        return { top: top0, minL, w: Math.round(minL - 10 - left) };
      };
      const top1 = srr && srr.height > 4 ? Math.ceil(srr.bottom + 6) : 44;
      let pl = plan(top1); if (pl.w < 150 && midOk) { const alt = plan(Math.max(top1, Math.ceil(mr.bottom + 6))); if (alt.w > pl.w) pl = alt; }
      const top = pl.top, minL = pl.minL, left = minL - 10 - pl.w;
      doc.style.setProperty('--ftc-feed-top', top + 'px'); doc.style.setProperty('--ftc-feed-r', Math.round(vw - minL + 10) + 'px'); doc.style.setProperty('--ftc-feed-w', Math.max(80, pl.w) + 'px');
    } catch { /* cosmetic */ }
  };
  /* the vitals and weapon panels (centred pair) shrink a little, down to 70 %, when a touch button would touch them (notch on both sides, short screen) */
  const panelFit = () => {
    try {
      const hudEl = document.getElementById('hud'), ftc = document.getElementById('ftc'), doc = document.documentElement; if (!hudEl || !doc.classList.contains('fzin-touch')) return;
      const hs = parseFloat(getComputedStyle(doc).getPropertyValue('--ftc-hs')) || 0.6;
      const btns = ftc && !ftc.hidden ? [...ftc.querySelectorAll('.ftc-b,.ftc-ring')].filter(b => b.dataset.id !== 'interact' && !b.hidden).map(b => b.getBoundingClientRect()).filter(r => r.width > 4) : [];
      let k = 1;
      for (const which of ['wp', 'vit']) {
        const e = hudEl.querySelector('[data-h="' + which + '"]'); if (!e || !e.offsetWidth) continue;
        const r = e.getBoundingClientRect(), W = e.offsetWidth, Hh = e.offsetHeight, bottom = r.bottom, top = bottom - Hh * hs;
        for (const b of btns) {
          if (b.bottom <= top || b.top >= bottom) continue;
          if (which === 'wp' && b.left > r.left) k = Math.min(k, (b.left - 6 - r.left) / (W * hs));
          if (which === 'vit' && b.right < r.right) k = Math.min(k, (r.right - b.right - 6) / (W * hs));
        }
      }
      k = Math.max(0.7, Math.min(1, k)); doc.style.setProperty('--sai-hk', k.toFixed(3));
    } catch { /* cosmetic */ }
  };
  const ask = () => { if (!q) q = requestAnimationFrame(feedRoom); };
  window.addEventListener('resize', ask);
  /* cheap triggers only: a new kill line, the touch layer shown or hidden (nothing observes per-frame style writes) */
  const hook = () => {
    const f = document.querySelector('#hud [data-h="feed"]'), t = document.getElementById('ftc');
    if (f && !f._saiObs) { f._saiObs = true; new MutationObserver(ask).observe(f, { childList: true }); }
    if (t && !t._saiObs) { t._saiObs = true; new MutationObserver(ask).observe(t, { attributes: true, attributeFilter: ['hidden'] }); }
    return !!(f && t);
  };
  if (!hook()) { const w = new MutationObserver(() => { if (hook()) w.disconnect(); }); w.observe(document.body, { childList: true }); }
  ask();
}
