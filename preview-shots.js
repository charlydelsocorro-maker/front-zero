// FRONT ZÉRO — cinematic shots for every equipment preview (shop, outfits, arsenal, home tile) [vitrine]
// One camera director per preview: a slow eased move (start close on a detail, dolly back on a diagonal while orbiting a few degrees),
// a short dip to dark, then a cut to another angle; 4 angles per kind of subject, looped. The mouse no longer turns anything.
// Reduced motion (system or game setting), the lowest preset or a slow machine: one still, well-framed shot; "next angle" cuts to
// the next still. No shader, no WebGL object here: the previews (shop-ui.js createStudio, guns.js createWeaponPreview) place their camera
// with aim() and darken the dip on their 2D canvas.
// A pose: az = azimuth around the subject (0 = the view the preview always showed: the soldier's front, the weapon's right side;
// + = towards the soldier's left hand side of the picture / the weapon's muzzle), el = elevation, d = distance as a fraction of the full
// framing distance, tx / ty / tz = look-at point in half-sizes of the subject from its centre.

const S = (az, el, d, tx = 0, ty = 0, tz = 0) => ({ az, el, d, tx, ty, tz });
export const SHOTS = {
  // weapon: muzzle towards +x (right of the picture), right side towards the camera at az 0
  weapon: { hero: S(.14, .12, .95), list: [
    { dur: 8, from: S(.4, .24, .32, .06, .22), to: S(.64, .14, .62, .02, .05) },        // receiver detail, dolly back up and to the side
    { dur: 7.5, from: S(1.02, -.05, .42, .6, .05), to: S(.8, .04, .62, .36, 0) },      // from the muzzle, along the barrel
    { dur: 7.5, from: S(-2.6, -.1, .46, -.3, -.12), to: S(-2.28, .05, .64, -.1, 0) },  // the other side, low, from behind the stock
    { dur: 9, from: S(-.24, .16, .9), to: S(.14, .08, .78) },                            // the whole weapon, slow push in
  ] },
  // soldier on the pedestal: ty in half-heights of the framed 2.55 m (helmet about .7, chest .42, knees -.24)
  soldier: { hero: S(.55, .12, 1), list: [
    { dur: 8.5, from: S(.62, .03, .3, 0, .42), to: S(.92, .12, .66, 0, .2) },          // chest and plate carrier, dolly back
    { dur: 7, from: S(-.95, .1, .25, 0, .68), to: S(-.72, .05, .34, 0, .62) },         // helmet, three-quarter profile
    { dur: 7.5, from: S(2.45, -.03, .5, 0, .26), to: S(2.15, .1, .7, 0, .15) },        // the back: pack, straps
    { dur: 9, from: S(.22, -.06, .86, 0, .07), to: S(.5, .04, .76, 0, .07) },          // full figure, low and slow push in
  ] },
  // a piece of equipment (grenade, kit...) in the plain studio
  object: { hero: S(.55, .2, .95), list: [
    { dur: 8, from: S(.8, .38, .42, 0, .12), to: S(1.1, .26, .7) },
    { dur: 7, from: S(-.7, .04, .5, 0, -.05), to: S(-.37, .16, .72) },
    { dur: 7, from: S(2.75, .55, .55), to: S(2.35, .36, .78) },
    { dur: 8, from: S(.03, .24, 1.0), to: S(.41, .18, .9) },
  ] },
};
/** The framing the previews had before the shots: the capture scripts (.handoff/shop/capture-*.cjs) turn from it with rotate(). */
export const BASE = { weapon: S(0, .1, 1), soldier: S(.55, .12, 1), object: S(.55, .06, 1) };
const FADE_IN = .5, FADE_OUT = .32;
const ease = u => .22 * u + .78 * (.5 - .5 * Math.cos(Math.PI * u));       // eased, but the camera never quite stops
const smooth = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

/** The director of one preview. opts.still: one still shot (reduced motion...). */
export function createShots(kind, opts = {}) {
  const set = SHOTS[kind] || SHOTS.object, list = set.list, subs = [];
  let i = 0, t = 0, still = !!opts.still, paused = false, extra = null, stillPose = null;
  const out = { az: 0, el: 0, d: 1, tx: 0, ty: 0, tz: 0, fade: 1 };
  const cur = () => extra || list[i];
  const put = (a, b, k) => { for (const n of ['az', 'el', 'd', 'tx', 'ty', 'tz']) out[n] = a[n] + (b[n] - a[n]) * k; };
  const info = () => ({ index: extra ? -1 : i, count: list.length, dur: cur().dur, t, still, paused });
  const emit = () => { const x = info(); for (const f of subs) { try { f(x); } catch { /* a listener never stops the camera */ } } };
  const cut = n => { extra = null; i = (n + list.length) % list.length; t = 0; stillPose = still ? list[i].to : null; emit(); };
  return {
    kind,
    /** Advances the camera; true when the picture changed. */
    step(dt) {
      if (still || paused) return false;
      t += dt; const s = cur();
      if (t >= s.dur) { if (extra) { extra = null; t = 0; emit(); } else cut(i + 1); }
      return true;
    },
    /** The pose now (one object, reused). */
    pose() {
      if (still) { put(stillPose || set.hero, stillPose || set.hero, 0); out.fade = 1; return out; }
      const s = cur(), u = Math.min(1, t / s.dur);
      put(s.from, s.to, ease(u));
      out.fade = Math.min(smooth(t / FADE_IN), smooth((s.dur - t) / FADE_OUT));
      return out;
    },
    next() { cut(extra ? i : i + 1); },
    prev() { cut(i - 1); },
    /** A one-off shot (e.g. the accessory just mounted), then the loop goes on. */
    show(shot) { if (!shot) return; extra = shot; t = 0; if (still) stillPose = shot.to; emit(); },
    /** Paused on the full view (the last shot, most of the way in): a new item while the player keeps the shots paused. */
    rest() { extra = null; i = list.length - 1; t = list[i].dur * .72; paused = true; emit(); },
    setPaused(on) { on = !!on; if (on === paused) return; paused = on; if (on) { const s = cur(); t = Math.max(Math.min(t, s.dur - FADE_OUT), Math.min(FADE_IN, s.dur / 2)); } emit(); },
    setStill(on) { on = !!on; if (on === still) return; still = on; stillPose = null; emit(); },
    /** The former drag, kept for the capture scripts: a still from the former framing, turned (subject yaw +dx = camera azimuth -dx). */
    turn(dx, dy) { const b = stillPose && stillPose.manual ? stillPose : { ...(BASE[kind] || BASE.object), manual: true }; b.az -= dx; b.el = Math.max(-.6, Math.min(.8, b.el + dy)); still = true; extra = null; stillPose = b; },
    get paused() { return paused; },
    get still() { return still; },
    get info() { return info(); },
    onShot(fn) { subs.push(fn); return () => { const k = subs.indexOf(fn); if (k >= 0) subs.splice(k, 1); }; },
  };
}

/** Places a perspective camera on a pose: target = centre + offsets x half-sizes, distance = D x pose.d. Returns the distance. */
export function aim(cam, p, c, half, D) {
  const tx = c.x + p.tx * half.x, ty = c.y + p.ty * half.y, tz = c.z + p.tz * half.z, r = D * p.d, ce = Math.cos(p.el);
  cam.position.set(tx + r * Math.sin(p.az) * ce, ty + r * Math.sin(p.el), tz + r * Math.cos(p.az) * ce);
  cam.lookAt(tx, ty, tz);
  return r;
}
/** The dip between two shots, drawn over the copied picture (no shader). */
export function dip(ctx2d, fade, w, h) {
  if (fade >= .999) return;
  ctx2d.fillStyle = `rgba(6,7,5,${(1 - Math.max(0, fade)).toFixed(3)})`; ctx2d.fillRect(0, 0, w, h);
}
/** Copy of the preview's picture without stalling the page (WebGL2): readPixels into a buffer behind a fence, collected on a later frame
    when the GPU is done. start() right after the last draw into the target (still bound); poll(out) true once copied. null without WebGL2. */
export function createReadback(renderer, w, h) {
  const gl = renderer.getContext();
  if (typeof WebGL2RenderingContext === 'undefined' || !(gl instanceof WebGL2RenderingContext)) return null;
  const buf = gl.createBuffer(); if (!buf) return null;
  let sync = null, sized = false;       // COPY usage: the browser's READ shadow copies are not wanted (one copy a frame, read once the fence is passed)
  return {
    start() { gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buf); if (!sized) { sized = true; gl.bufferData(gl.PIXEL_PACK_BUFFER, w * h * 4, gl.STREAM_COPY); } gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); if (sync) gl.deleteSync(sync); sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); },
    get pending() { return !!sync; },
    poll(out) {
      if (!sync || gl.isContextLost()) return false;
      const st = gl.clientWaitSync(sync, 0, 0); if (st === gl.TIMEOUT_EXPIRED || st === gl.WAIT_FAILED) return false;
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buf); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, out); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.deleteSync(sync); sync = null; return true;       // read first, then free the fence (the browser ties its fast copy to it)
    },
    dispose() { if (gl.isContextLost()) return; if (sync) gl.deleteSync(sync); sync = null; gl.deleteBuffer(buf); },
  };
}
/** Reduced motion asked by the system or by the game setting. */
export function stillWanted(settings) {
  try { if (settings && settings.get && settings.get('gameplay.reducedMotion')) return true; } catch { /* no settings */ }
  try { if (document.documentElement.classList.contains('fzx-rm')) return true; } catch { /* no DOM */ }
  try { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); } catch { return false; }
}

/* ---------- [menus-0112] the picture keeps the shape of its box (player, 01/12: « les vidéos sont étirées ») ----------
   A preview's camera and render targets take the canvas's width / height when they are made, and the page shows the canvas at its box's size:
   the canvas must have the box's own ratio (a fixed 640 px cap on the width squashed a 1030×140 tile 1.6 times). The size is chosen inside a
   pixel budget (the GPU → page copy), never past the device pixel ratio. */
export function fitSize(box, opts = {}) {
  const b = box.getBoundingClientRect(), bw = Math.max(1, b.width || opts.w || 360), bh = Math.max(1, b.height || opts.h || 150);
  const dpr = Math.min((typeof window !== 'undefined' && window.devicePixelRatio) || 1, 1.5), maxPx = opts.maxPx || 260000;
  let s = Math.min(dpr, Math.sqrt(maxPx / (bw * bh)));
  if (bw * s < (opts.minW || 160)) s = Math.min(dpr, (opts.minW || 160) / bw);
  return { w: Math.max(2, Math.round(bw * s)), h: Math.max(2, Math.round(bh * s)), ratio: bw / bh };
}
/** Sizes the canvas to its box's ratio (see fitSize). Returns { w, h, ratio }. */
export function fitCanvas(canvas, box, opts) {
  const f = fitSize(box, opts);
  if (canvas.width !== f.w || canvas.height !== f.h) { canvas.width = f.w; canvas.height = f.h; }
  return f;
}
/** Watches a preview's box: when its shape drifts from the canvas's by more than tol (2 %), or its size changes a lot (35 %), calls rebuild()
    once the resizing has settled. canvases(): the live canvases to compare. Returns stop(). */
export function watchShape(box, canvases, rebuild, opts = {}) {
  if (typeof ResizeObserver !== 'function') return () => {};
  const tol = opts.tol || 0.02; let t = 0;
  const check = () => {
    const b = box.getBoundingClientRect(); if (!b.width || !b.height || !box.isConnected) return;
    const f = fitSize(box, opts), r = b.width / b.height;
    if (canvases().some(c => c && c.width && c.height && (Math.abs(c.width / c.height / r - 1) > tol || Math.abs(c.width / f.w - 1) > 0.35))) rebuild();
  };
  const ro = new ResizeObserver(() => { clearTimeout(t); t = setTimeout(check, opts.wait || 220); });
  ro.observe(box);
  return () => { clearTimeout(t); ro.disconnect(); };
}

/* ---------- one 3D studio at a time: every preview registers while it lives; the home tile steps aside for any other ---------- */
const live = new Map(), watchers = new Set();
let queued = false;
const notify = () => { if (queued) return; queued = true; queueMicrotask(() => { queued = false; for (const f of watchers) { try { f(); } catch { /* ignore */ } } }); };
export const studios = {
  add(p, tag) { live.set(p, tag || 'preview'); notify(); },
  remove(p) { if (live.delete(p)) notify(); },
  /** How many live previews do not carry this tag. */
  others(tag) { let n = 0; for (const x of live.values()) if (x !== tag) n++; return n; },
  get size() { return live.size; },
  on(fn) { watchers.add(fn); return () => watchers.delete(fn); },
};

/* ---------- controls over a preview: pause / play, next angle, and a small timeline of the shots ----------
   get() = the live preview (with .shots) or null. Click or tap on the picture = next angle; keyboard on the focused picture:
   ← → angle, space pause. Returns { sync(info) } to give to the preview (opts.onShot). */
const CSS = `.fzv-ctl{position:absolute;right:10px;top:10px;z-index:3;display:flex;gap:6px}
.fzv-ctl button{display:grid;place-items:center;width:40px;height:40px;padding:0;color:#f4ecd8;background:rgba(12,14,10,.72);border:1px solid rgba(236,226,198,.3);clip-path:polygon(0 0,100% 0,100% calc(100% - 7px),calc(100% - 7px) 100%,0 100%);cursor:pointer}
.fzv-ctl button:hover{border-color:#e8a628;color:#fff}.fzv-ctl button:focus-visible{outline:2px solid #e8a628;outline-offset:-3px}
.fzv-ctl button svg{display:block;width:16px;height:16px;fill:currentColor}
.fzv-seg{position:absolute;left:32px;top:16px;z-index:3;display:flex;gap:5px;pointer-events:none}
.fzv-seg i{position:relative;display:block;width:22px;height:3px;overflow:hidden;background:rgba(244,236,216,.22)}
.fzv-seg i.done{background:rgba(244,236,216,.55)}
.fzv-seg i.on::after{content:"";position:absolute;inset:0;background:#e8a628;transform-origin:0 50%;transform:scaleX(0);animation:fzvFill var(--d,8s) linear forwards}
.fzv-seg.is-paused i.on::after{animation-play-state:paused}.fzv-seg.is-still{display:none}
@keyframes fzvFill{to{transform:scaleX(1)}}
.fzv-vig{position:absolute;inset:0;z-index:2;pointer-events:none;background:radial-gradient(120% 95% at 50% 46%,transparent 58%,rgba(4,5,3,.42) 100%)}
@media (pointer:coarse){.fzv-ctl button{width:44px;height:44px}}
@media (prefers-reduced-motion:reduce){.fzv-seg i.on::after{animation:none;transform:scaleX(1)}}`;
const ICON = { pause: '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="2" width="3.6" height="12"/><rect x="9.4" y="2" width="3.6" height="12"/></svg>',
  play: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2l10 6-10 6z"/></svg>',
  next: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 2l8 6-8 6z"/><rect x="11.4" y="2" width="2.8" height="12"/></svg>' };
export function attachShotControls(view, canvas, get, T, opts = {}) {
  if (!document.getElementById('fzv-style')) { const s = document.createElement('style'); s.id = 'fzv-style'; s.textContent = CSS; document.head.append(s); }
  const mk = (fid, key, icon, fn) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.fid = fid; b.innerHTML = ICON[icon]; b.title = T(key); b.setAttribute('aria-label', T(key)); b.addEventListener('click', e => { e.stopPropagation(); fn(b); }); return b; };
  const shots = () => { const p = get(); return p && p.shots ? p.shots : null; };
  let paused = false;
  const pauseBtn = mk((opts.fid || 'shot') + ':pause', 'store.shotPause', 'pause', () => { paused = !paused; const s = shots(); if (s) s.setPaused(paused); look(); });
  const nextBtn = mk((opts.fid || 'shot') + ':next', 'store.shotNext', 'next', () => { const s = shots(); if (s) s.next(); });
  const ctl = document.createElement('div'); ctl.className = 'fzv-ctl'; ctl.append(pauseBtn, nextBtn);
  const seg = document.createElement('div'); seg.className = 'fzv-seg'; seg.setAttribute('aria-hidden', 'true');
  const vig = document.createElement('div'); vig.className = 'fzv-vig';
  view.append(vig, seg, ctl);
  canvas.style.touchAction = 'pan-y'; canvas.style.cursor = 'pointer';
  canvas.addEventListener('click', () => { const s = shots(); if (s) s.next(); });
  canvas.addEventListener('keydown', e => {
    const s = shots(); if (!s) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); s.next(); } else if (e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); s.prev(); } else if (e.key === ' ') { e.preventDefault(); e.stopPropagation(); pauseBtn.click(); }
  });
  function look() {
    const s = shots(), still = !s || s.still;
    pauseBtn.hidden = still; pauseBtn.innerHTML = ICON[paused ? 'play' : 'pause'];
    const k = paused ? 'store.shotPlay' : 'store.shotPause'; pauseBtn.title = T(k); pauseBtn.setAttribute('aria-label', T(k)); pauseBtn.setAttribute('aria-pressed', paused ? 'true' : 'false');
    seg.classList.toggle('is-paused', paused); seg.classList.toggle('is-still', still);
  }
  let shown = -2;
  function sync(x) {
    if (!x) return;
    if (x.count !== seg.childElementCount) { seg.replaceChildren(...Array.from({ length: x.count }, () => document.createElement('i'))); shown = -2; }
    if (x.index !== shown || x.t === 0) {       // a new shot: its bar fills again (pause and play only hold it)
      shown = x.index;
      [...seg.children].forEach((n, k) => { n.className = k < x.index ? 'done' : ''; });
      const on = x.index >= 0 ? seg.children[x.index] : null;
      if (on) { on.style.setProperty('--d', x.dur.toFixed(2) + 's'); void on.offsetWidth; on.className = 'on'; }
    }
    look();
  }
  look();
  return { sync, get paused() { return paused; }, set paused(v) { paused = !!v; look(); } };
}
