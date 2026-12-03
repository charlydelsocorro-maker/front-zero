// FRONT ZÉRO — [visites] site visit statistics, client (loaded by main.js at boot; the admins read them in ADMIN › VISITES, visits-server.js).
// First-party audience measurement: the beacons go to the game's own server (the one the page already plays on), never to a third party.
// No cookie, nothing written to the browser's storage: the visit id is a random number kept in this page's memory and forgotten when it closes.
// 1. Once per page load: POST /api/visit {e:'v'} with the path, the referrer HOST only (never the full address), utm_source / utm_medium /
//    utm_campaign and the short ?s= code of the address, the device type (phone, tablet, computer), a screen width range, the language, the time
//    zone (an approximate country), installed app or not, signed in at load or not, navigator.webdriver (robots), and new or returning: whether
//    this browser ALREADY had the game's own data when the page opened (main.js reads it before the boot writes anything; nothing is added for it).
//    The server reads the user agent itself (system, browser, in-app browser of TikTok, Instagram...; robots) and never keeps it.
// 2. Steps of the same visit, each sent once: solo match started, online room created or joined, signed in or account made, account made, shop
//    opened (or the Éclats screen), payment page opened (POST /api/pay/... checkout seen leaving the page). A light heartbeat every 60 s while the
//    tab is visible (« en ce moment », 4 hours at most), and on hiding or leaving the page one navigator.sendBeacon with the visible time.
// Only to a server that counts visits: its /api/ answers carry « Server-Timing: fzv » (visits-server.js), seen here on a request the page makes
// anyway (the maintenance poll of server-notice.js at boot), so a static test server or an older release never gets a beacon (no console line).
// One try: if the first beacon gets no 204 (server unreachable, refused), nothing more is sent, never retried. Never throws, never
// waits on anything at boot. « Do Not Track » or « Global Privacy Control » on: nothing is sent at all.
const BITS = { solo: 1, online: 2, acct: 4, new: 8, shop: 16, pay: 32 };
const T_MAX = 4 * 3600, HB_MS = 60e3, HB_MAX = 240, WAIT_MS = 15 * 60e3;
const HOST_RE = /^(?=.{1,100}$)[a-z0-9_](?:[a-z0-9_-]*[a-z0-9_])?(?:\.[a-z0-9_](?:[a-z0-9_-]*[a-z0-9_])?)*$/;
const httpBase = url => String(url || '').replace(/^ws(s?):/i, 'http$1:').replace(/\/ws\/?$/, '');
const call = f => { try { return typeof f === 'function' ? f() : f; } catch { return null; } };
let api = null;

function randomId() {
  try { const b = new Uint8Array(12); crypto.getRandomValues(b); return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_'); } catch { /* very old browser */ }
  let s = ''; for (let i = 0; i < 16; i++) s += 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'[Math.floor(Math.random() * 64)]; return s;
}
const ownerNow = () => { try { const o = JSON.parse(localStorage.getItem('frontzero.account') || 'null'); return o && typeof o.tok === 'string' && o.tok ? String(o.owner || o.pseudo || '?') : ''; } catch { return ''; } };       // read only
const clean = (v, max) => { const s = String(v || '').toLowerCase().trim().replace(/\s+/g, '-').replace(/[^a-z0-9._+-]/g, '').slice(0, max); return s || undefined; };

function facts(seen) {
  const q = new URLSearchParams(location.search), ua = navigator.userAgent || '', tp = navigator.maxTouchPoints || 0;
  const self = location.hostname.toLowerCase().replace(/^www\./, '');
  let r = '';
  try { if (document.referrer) { const h = new URL(document.referrer).hostname.toLowerCase().replace(/^www\./, ''); r = !h ? '' : h === self ? 'self' : HOST_RE.test(h) ? h : ''; } } catch { r = ''; }
  const uad = navigator.userAgentData && typeof navigator.userAgentData.mobile === 'boolean' ? navigator.userAgentData.mobile : null;
  let d = 'computer';
  if (/iPad|Tablet|PlayBook|Silk|Kindle/i.test(ua) || (/Macintosh/.test(ua) && tp > 1) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) d = 'tablet';
  else if (uad || /Mobi|iPhone|iPod|Android.*Mobile|Windows Phone/i.test(ua)) d = 'phone';
  let sw = 0; try { sw = d === 'computer' ? screen.width : Math.min(screen.width, screen.height); } catch { sw = innerWidth; }
  const w = sw < 400 ? 0 : sw < 768 ? 1 : sw < 1024 ? 2 : sw < 1366 ? 3 : sw < 1920 ? 4 : 5;
  let l = String(navigator.language || '').split('-').slice(0, 2).join('-'); if (!/^[a-z]{2,3}(?:-[a-z0-9]{2,8})?$/i.test(l)) l = undefined;
  let z; try { z = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { z = undefined; }
  if (!(typeof z === 'string' && z.length <= 40 && /^(?:UTC|GMT|[A-Za-z_]{2,20}(?:\/[A-Za-z0-9_+-]{1,30}){1,2})$/.test(z))) z = undefined;
  let a = false; try { a = matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true; } catch { /* no */ }
  const code = String(q.get('s') || '').toLowerCase();
  const p = (location.pathname.replace(/index\.html$/, '') || '/').slice(0, 64);
  return { p: /^\/[A-Za-z0-9._~/-]{0,63}$/.test(p) ? p : '/', r, us: clean(q.get('utm_source'), 40), um: clean(q.get('utm_medium'), 40), uc: clean(q.get('utm_campaign'), 40),
    s: /^[a-z0-9_-]{1,16}$/.test(code) ? code : undefined, d, w, l, z, a, ret: typeof seen === 'boolean' ? seen : null, in: !!ownerNow(), wd: navigator.webdriver === true };
}

/** deps: { seen: did this browser already have the game's data (read before the boot wrote anything), net, engine (objects or getters) } */
export function install(deps = {}) {
  if (api) return api;
  const noop = { step() {}, stop() {}, get state() { return { on: false }; } };
  try {
    if (location.protocol !== 'https:' && location.protocol !== 'http:') return (api = noop);
    if (navigator.globalPrivacyControl === true || navigator.doNotTrack === '1' || window.doNotTrack === '1') return (api = noop);       // the visitor said no: nothing is sent
  } catch { return (api = noop); }
  const id = randomId(), owner0 = ownerNow();
  let on = true, ready = false, sent = false, st = 0, hbN = 0, hbT = 0, vis = 0, since = 0, made = false, startT = 0;
  const offs = [];
  const url = () => { const n = call(deps.net); return (httpBase(n && n.url) || location.origin) + '/api/visit'; };
  const origin = () => { try { return new URL(url()).origin; } catch { return ''; } };
  const marked = e => { try { const s = e && e.serverTiming; return !!(s && s.length) && String(e.name || '').startsWith(origin() + '/api/') && Array.from(s).some(x => x && x.name === 'fzv'); } catch { return false; } };       // this server counts visits
  let armed = false, began = false, waitT = 0;
  const seconds = () => Math.max(0, Math.min(T_MAX, Math.round((vis + (since ? performance.now() - since : 0)) / 1000)));
  function post(body) {
    try {
      return fetch(url(), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify(body), keepalive: true, credentials: 'omit', cache: 'no-store', mode: 'cors', referrerPolicy: 'no-referrer' })
        .then(r => r.status === 204, () => false);
    } catch { return Promise.resolve(false); }
  }
  const update = e => { if (on && ready) post({ e, v: id, t: seconds(), st }); };
  function step(name) {
    const bit = BITS[name]; if (!on || !bit || (st & bit)) return;
    st |= bit; update('s');
  }
  function checkAcct() { const o = ownerNow(); if (o && o !== owner0) { step('acct'); if (made) step('new'); } }
  /* ---------- what the page does (observed, nothing changed) ---------- */
  function onEntries(list) {
    for (const e of list) {
      if (!armed && marked(e)) arm();
      const name = String(e && e.name || ''); if (name.indexOf('/api/') < 0) continue;
      let u; try { u = new URL(name); } catch { continue; }
      const okSt = !(e.responseStatus >= 400);       // unknown (0): counted
      if ((u.pathname === '/api/pay/checkout' || u.pathname === '/api/pay/plus/checkout') && okSt) step('pay');
      else if (u.pathname === '/api/auth/pseudo' && !u.search && okSt) { made = true; if (e.responseStatus === 201) { step('acct'); step('new'); } setTimeout(checkAcct, 1500); }       // POST: an account is made
      else if (u.pathname === '/api/auth/google') { setTimeout(checkAcct, 1500); setTimeout(checkAcct, 6000); }
    }
  }
  let po = null, mo = null;
  try { po = new PerformanceObserver(l => { try { onEntries(l.getEntries()); } catch { /* observing only */ } }); po.observe({ type: 'resource', buffered: false }); } catch { po = null; }
  const SCREENS = new Set(['shop:screen', 'eclats:screen']);
  const onAdded = recs => { for (const r of recs) for (const n of r.addedNodes) if (n.nodeType === 1 && n.dataset && SCREENS.has(n.dataset.fid)) step('shop'); };
  try { mo = new MutationObserver(recs => { try { onAdded(recs); } catch { /* observing only */ } }); mo.observe(document.body, { childList: true }); } catch { mo = null; }
  function hook() {
    try {
      const eng = call(deps.engine);
      if (eng && typeof eng.on === 'function') offs.push(eng.on('matchStart', cfg => { if (!cfg || cfg.inspect || cfg.watch || (cfg.room && cfg.room.watch === 1)) return; step(cfg.online ? 'online' : 'solo'); }));
      const n = call(deps.net);
      if (n && typeof n.on === 'function') offs.push(n.on('room', m => { if (m && m.code) step('online'); }));
    } catch { /* the steps are a bonus */ }
  }
  /* ---------- leaving, hiding, coming back ---------- */
  function final() {       // sent as soon as the first beacon left (a very short visit is measured even if its answer is still on the way)
    if (!on || !sent) return;
    try { if (po) onEntries(po.takeRecords()); } catch { /* none */ }
    try { if (mo) onAdded(mo.takeRecords()); } catch { /* none */ }
    checkAcct();
    const body = JSON.stringify({ e: 'x', v: id, t: seconds(), st });
    try { if (navigator.sendBeacon && navigator.sendBeacon(url(), body)) return; } catch { /* fall back */ }
    post(JSON.parse(body));
  }
  const onVis = () => {
    if (document.visibilityState === 'visible') { if (!since) since = performance.now(); return; }
    if (since) { vis += performance.now() - since; since = 0; }
    final();
  };
  const onHide = () => { if (since) { vis += performance.now() - since; since = 0; } final(); };
  const onShow = e => { if (e && e.persisted && document.visibilityState === 'visible' && !since) since = performance.now(); };       // back from the page cache: the same visit goes on
  function stop() {
    on = false; clearInterval(hbT); clearTimeout(waitT);
    try { if (po) po.disconnect(); } catch { /* gone */ } try { if (mo) mo.disconnect(); } catch { /* gone */ }
    for (const f of offs) { try { if (typeof f === 'function') f(); } catch { /* gone */ } }
    try { document.removeEventListener('visibilitychange', onVis); removeEventListener('pagehide', onHide); removeEventListener('pageshow', onShow); } catch { /* gone */ }
  }
  function start() {
    if (!on || began) return; began = true;
    if (document.visibilityState === 'visible') since = performance.now();
    startT = Date.now();
    try { if (performance.getEntriesByType('resource').some(marked)) armed = true; } catch { /* none yet */ }
    if (armed) go(); else waitT = setTimeout(() => { if (!sent) stop(); }, WAIT_MS);       // no counting server seen in 15 minutes: the observers go
  }
  function arm() { armed = true; if (began) go(); }
  function go() {
    if (!on || sent || !began) return;
    clearTimeout(waitT);
    let body; try { body = { e: 'v', v: id, ...facts(deps.seen) }; } catch { stop(); return; }
    for (const k of Object.keys(body)) if (body[k] === undefined) delete body[k];
    sent = true;
    post(body).then(ok => {
      if (!ok) { stop(); return; }       // unreachable, an old server or refused: one try, nothing more
      ready = true;
      if (st) update('s');       // steps reached while the first beacon was on its way
      hbT = setInterval(() => { if (!on || document.visibilityState !== 'visible') return; checkAcct(); if (++hbN > HB_MAX) { clearInterval(hbT); return; } update('h'); }, HB_MS);
    }, () => stop());
  }
  try {
    document.addEventListener('visibilitychange', onVis); addEventListener('pagehide', onHide); addEventListener('pageshow', onShow);
    hook();
    if (document.prerendering) document.addEventListener('prerenderingchange', start, { once: true });       // a prerendered page is not a visit until it is shown
    else start();
  } catch { stop(); }
  api = { step, stop, get state() { return { on, ready, steps: st, seconds: seconds(), since: startT }; } };
  return api;
}
