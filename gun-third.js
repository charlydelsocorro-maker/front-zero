// gun-third.js — FRONT ZÉRO [armes-3p]: the weapons other players see, built from the first-person models (guns.js builders). Original work.
// Each weapon is built once (per page), from the same primitives as its first-person model, and handed to soldier.js as plain arrays that
// it merges into the soldier's own mesh on the gun bone: no new mesh, no new draw call, no new material. The first-person materials become
// vertex colours plus a metalness / roughness per vertex (read by the soldier's shader). Three levels of detail share the primitives:
//   near: every part, 2 mm detail; mid: the parts over 2.5 cm, 7 mm detail; far: the parts over 4.5 cm, 14 mm (a clean silhouette).
// Space: the soldier's gun space (origin = top of the pistol grip, barrel toward -Z). The first-person grip centre lands where the old
// third-person grip was (0, -.05, .03), at the same scale, so the hold, the aim and the shoulder stay where they were.
import * as THREE from 'three';
import { ConvexHull } from 'three/addons/math/ConvexHull.js';
import { weaponPrims } from './guns.js?v=rc10.13';
import { extraMaterials } from './guns-extra.js?v=rc10.13';
import { attachmentDraw } from './attachments.js?v=rc10.13';
import { ALL_WEAPONS } from './data.js?v=rc10.13';

// first-person materials (guns.js makeMaterials): colour, metalness, roughness. Metals are tamed: a soldier's material has no reflection map
// of its own, and fully metallic faces would go black away from the light.
const MATS = {       // (guns.js makeMaterials, 1 December: keep in step when the first-person colours change)
  steel: [0x575a5e, .94, .52], dark: [0x222428, .72, .8], paint: [0x3a3c34, .26, .8], poly: [0x242527, .03, .97], tan: [0x8f7e5a, .03, .99],
  wood: [0x7a4c2c, .04, .66], brass: [0xc79a48, .95, .5], rubber: [0x151515, 0, 1], red: [0x96241d, .05, .7], nickel: [0xa4a8aa, .95, .4],
  blade: [0xc4c8ca, 1, .3], olive: [0x4c5436, .1, .88], glass: [0x26383a, .3, .12], dot: [0xff2412, 0, .6],
};
let extraDone = false;
function matOf(name) {
  if (!extraDone) { extraDone = true; try { const ex = extraMaterials((color, metalness, roughness) => [color, metalness, roughness], () => null); for (const k in ex) if (!MATS[k]) MATS[k] = ex[k]; } catch (e) { console.warn('[gun-third] materials', e); } }
  return MATS[name] || MATS.paint;
}
const METAL_MAX = .55, ROUGH_MIN = .32;
const SKIP_PARTS = new Set(['held']);       // props the first-person hands bring in during a reload
// the firing hand's fingers reach 5 cm in front of the grip's centre (z .03); the minigun is held by its handle; a grip is slimmed by 18 % at most
const HAND_FRONT = -.022, NO_ROOM = new Set(['mini']), GRIP_DEPTH = .05, GRIP_SLIM = .82;
const NEAR = [.002, 0], MID = [.007, .025], FAR = [.014, .045];       // levels of detail: [cell (m), smallest part kept (m)]
const _c = new THREE.Color();
const cache = new Map();

/** The third-person model of weapon `id` (null if guns.js has no builder for it). Built once. Returns { near, mid, far: { pos, nor, col,
 *  mr (metalness, roughness), idx } for each level, layout: { butt, buttY, muzzle, my, fore, foreY, mag, magY }, pieces: [{ v, c, planes }]
 *  (convex hulls of the solid parts, for the hands), tris: [near, mid, far] }. */
export function thirdPersonGun(id) {
  if (cache.has(id)) return cache.get(id);
  let out = null;
  try { out = build(id); } catch (e) { console.warn('[gun-third] build failed', id, e); out = null; }
  cache.set(id, out); return out;
}
function build(id) {
  const src = weaponPrims(id); if (!src || !src.list.length) return null;
  return finish(id, src);
}
/** Whether weapon `id`'s model is built (or known to have none). */
export const gunReady = id => cache.has(id);
// ------------------------------------------------------------------ built on demand, in idle time: one short job per idle period
// (requestIdleCallback; a timer where there is none). A job stays under about 40 ms: a weapon is two (its first-person builder, then its levels).
const jobs = []; let jobOn = false;
/** Runs fn in a later idle period (after the jobs already queued). */
export function idleJob(fn) { jobs.push(fn); pump(); }
function pump() {
  if (jobOn || !jobs.length) return; jobOn = true;
  const run = () => { jobOn = false; const fn = jobs.shift(); try { if (fn) fn(); } catch (e) { console.warn('[gun-third] idle job', e); } pump(); };
  if (typeof requestIdleCallback === 'function') requestIdleCallback(run, { timeout: 400 }); else setTimeout(run, 30);
}
const waiting = new Map();
/** Builds weapon `id`'s model in two idle jobs, then calls done() (at once if it is built). */
export function prepareGun(id, done) {
  if (cache.has(id)) { if (done) done(); return; }
  let L = waiting.get(id); if (L) { if (done) L.push(done); return; }
  waiting.set(id, L = done ? [done] : []);
  let src = null;
  idleJob(() => { if (!cache.has(id)) try { src = weaponPrims(id); } catch (e) { src = null; console.warn('[gun-third] build failed', id, e); } });
  idleJob(() => {
    if (!cache.has(id)) { let out = null; try { out = src && src.list.length ? finish(id, src) : null; } catch (e) { out = null; console.warn('[gun-third] build failed', id, e); } cache.set(id, out); }
    const cbs = waiting.get(id) || []; waiting.delete(id); for (const cb of cbs) { try { cb(); } catch (e) { console.warn('[gun-third] ready', e); } }
  });
}
function finish(id, src) {
  const g = src.cfg.grip || [-.042, -.088], T = [0, -.05 - g[1], .03 + g[0]];       // first-person grip centre (0, v, -u) -> (0, -.05, .03)
  let seed = 7; for (const ch of id) seed = (seed * 31 + ch.charCodeAt(0)) % 9973;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  // near level: every primitive with its own shared vertices (an extruded part comes unindexed: corners with the same place and normal merged)
  const list = src.list.filter(p => !SKIP_PARTS.has(p.part) && p.geo.attributes.position.count);
  let nv = 0, nt = 0; for (const p of list) { const n = p.geo.attributes.position.count; nv += n; nt += p.geo.index ? p.geo.index.count : n; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), mr = new Float32Array(nv * 2), idx = new Uint32Array(nt), sg = new Uint8Array(nv);
  const prims = [], head = new Map(), next = new Int32Array(nv); let v = 0, t = 0;
  for (const p of list) {
    if (!p.geo.attributes.normal) p.geo.computeVertexNormals();
    const pa = p.geo.attributes.position.array, na = p.geo.attributes.normal.array, n = p.geo.attributes.position.count, ix = p.geo.index ? p.geo.index.array : null;
    const m = matOf(p.mat); _c.set(m[0]); const k = .93 + rnd() * .1, metal = Math.min(METAL_MAX, m[1]), rough = Math.max(ROUGH_MIN, m[2]);
    const v0 = v, t0 = t, map = ix ? null : new Int32Array(n), sight = p.part === 'optic0' ? 1 : 0; head.clear();       // sight: the built-in sight (hidden under a fitted optic)
    let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
    for (let i = 0; i < n; i++) {
      const x = pa[i * 3] + T[0], y = pa[i * 3 + 1] + T[1], z = pa[i * 3 + 2] + T[2];
      let nx = na[i * 3], ny = na[i * 3 + 1], nz = na[i * 3 + 2]; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      if (!ix) {       // the same corner already there?
        const key = ((Math.round(x * 1e4) + 32768) * 65536 + Math.round(y * 1e4) + 32768) * 65536 + Math.round(z * 1e4) + 32768, h = head.get(key);
        let j = h === undefined ? -1 : h;
        while (j >= 0 && nor[j * 3] * nx + nor[j * 3 + 1] * ny + nor[j * 3 + 2] * nz < .9999) j = next[j];
        if (j >= 0) { map[i] = j; continue; }
        next[v] = h === undefined ? -1 : h; head.set(key, v); map[i] = v;
      }
      pos[v * 3] = x; pos[v * 3 + 1] = y; pos[v * 3 + 2] = z; nor[v * 3] = nx; nor[v * 3 + 1] = ny; nor[v * 3 + 2] = nz;
      const edge = Math.abs(nx) > .2 && Math.abs(nx) < .95 ? 1.12 : 1;       // a little light on the bevels, as the first person's edge wear
      col[v * 3] = _c.r * k * edge; col[v * 3 + 1] = _c.g * k * edge; col[v * 3 + 2] = _c.b * k * edge; mr[v * 2] = metal; mr[v * 2 + 1] = rough; sg[v] = sight;
      if (x < x0) x0 = x; if (y < y0) y0 = y; if (z < z0) z0 = z; if (x > x1) x1 = x; if (y > y1) y1 = y; if (z > z1) z1 = z;
      v++;
    }
    if (ix) for (let i = 0; i < ix.length; i++) idx[t++] = v0 + ix[i];
    else for (let i = 0; i < n; i++) idx[t++] = map[i];
    prims.push({ v0, v1: v, t0, t1: t, size: Math.hypot(x1 - x0, y1 - y0, z1 - z0), box: [x0, y0, z0, x1, y1, z1], mat: p.mat, part: p.part, ext: p.geo.type === 'ExtrudeGeometry' });
    p.geo.dispose();
  }
  // room for the firing hand: a wide box, drum or tank hung under the gun just in front of the grip (its parts 'mag' and 'belt') goes forward
  // until the fingers wrapped round the front of the grip are clear of it (a first-person hand hides that corner; a soldier's does not). If
  // that would take it into the support hand (3.5 cm behind the builder's support point, 6.5 behind a vertical grip: the wrist comes from
  // behind it), it is also shortened to the room between the hands.
  let room = 0, mb = null;
  if (!NO_ROOM.has(id)) for (const p of prims) if (p.part === 'mag') { if (!mb) mb = p.box.slice(); else for (let i = 0; i < 3; i++) { mb[i] = Math.min(mb[i], p.box[i]); mb[i + 3] = Math.max(mb[i + 3], p.box[i + 3]); } }
  if (mb && mb[3] - mb[0] > .05 && mb[4] < .012 && (mb[2] + mb[5]) / 2 < -.03 && mb[5] > HAND_FRONT) {
    room = HAND_FRONT - mb[5];
    const sp = src.cfg.support, lim = sp ? -sp[0] + T[2] + (src.cfg.fore ? .065 : .035) : -1e9, k = mb[2] + room < lim ? (HAND_FRONT - lim) / (mb[5] - mb[2]) : 1;       // k: its length kept
    for (const p of prims) if (p.part === 'mag' || p.part === 'belt') {
      for (let i = p.v0; i < p.v1; i++) { pos[i * 3 + 2] = HAND_FRONT - (mb[5] - pos[i * 3 + 2]) * k; if (k !== 1) { const nz = nor[i * 3 + 2] / k, l = Math.hypot(nor[i * 3], nor[i * 3 + 1], nz); nor[i * 3] /= l; nor[i * 3 + 1] /= l; nor[i * 3 + 2] = nz / l; } }
      p.box[2] = HAND_FRONT - (mb[5] - p.box[2]) * k; p.box[5] = HAND_FRONT - (mb[5] - p.box[5]) * k; p.size = Math.hypot(p.box[3] - p.box[0], p.box[4] - p.box[1], p.box[5] - p.box[2]);
    }
    if (k !== 1) room = HAND_FRONT - (mb[5] - (mb[2] + mb[5]) / 2) * k - (mb[2] + mb[5]) / 2;       // (the magazine's middle, for the reload hand)
  }
  // the grip at the soldier's hand: a closed glove holds 5 cm front to back; a deeper grip (the first person's hands are another size) is
  // slimmed about its own axis (with what sits inside it or on it: a pistol's magazine, the grip's base plate), its height and width kept
  const slim = slimGrip(prims, pos, nor, g[2] ?? .3);
  const full = { pos: pos.slice(0, v * 3), nor: nor.slice(0, v * 3), col: col.slice(0, v * 3), mr: mr.slice(0, v * 2), idx: idx.slice(0, t), sight: sg.slice(0, v) };
  // the levels: each part's vertices snapped to a grid (vertex clustering: the triangles that collapse are dropped), small parts left out.
  // Near: 2 mm cells (under a pixel at 2 m: the rounded edges keep a facet or two); mid 7 mm, parts over 2.5 cm; far 14 mm, parts over 4.5 cm.
  const near = cluster(prims, full, NEAR[0], NEAR[1]), mid = cluster(prims, full, MID[0], MID[1]), far = cluster(prims, full, FAR[0], FAR[1]);
  // layout for soldier.js (its WEAP keys), from the model: the butt end, the muzzle anchor, the support point and the magazine of the builder
  let butt = -1e9; for (const p of prims) if (p.size > .03) butt = Math.max(butt, p.box[5]);
  let by = 0, bn = 0; for (let i = 0; i < v; i++) if (pos[i * 3 + 2] > butt - .015) { by += pos[i * 3 + 1]; bn++; }
  const mz = src.anchors.muzzle || [0, 0, -.5], sup = src.cfg.support || src.cfg.cup || null, mag = src.cfg.mag || src.cfg.shell || null;
  const layout = { butt, buttY: bn ? by / bn : 0, muzzle: mz[2] + T[2], my: mz[1] + T[1], rake: g[2] ?? .3 };       // rake: the grip's slant (rad)
  if (sup) { layout.fore = -sup[0] + T[2]; layout.foreY = sup[1] + T[1]; if (src.cfg.fore) layout.vgrip = true; }       // vgrip: the support point is a front vertical grip
  if (mag) { layout.mag = -mag[0] + T[2] + room; layout.magY = mag[1] + T[1]; }
  if (room) layout.room = room; if (slim < 1) layout.slim = slim;
  // where a fitted optic sits (as in first person: where the built-in sight starts, on top of the fixed parts there)
  const ou = src.sightAt ? src.sightAt[0] : OPTIC_U[id];
  // [armes-3p] where an underbarrel part goes, as in first person (guns.js: the support point, then UNDER_DU along the bore), on the underside of
  // the fixed parts there: a vertical or a short grip where this weapon's support arm reaches it (GRIP_DU). Not the angled grip: 1.2 cm
  // ahead of the support point it reaches 3.4 cm behind it, into the support hand; it keeps attachments.js's place, the hand behind it
  if (layout.fore !== undefined) {
    layout.under = {};
    for (const k in UNDER_DU) {
      if (k === 'ag') continue;
      const zu = layout.fore - ((k === 'vg' || k === 'stub') && GRIP_DU[id] !== undefined ? GRIP_DU[id] : UNDER_DU[k]);
      let lo = 1e9;
      for (const p of prims) {       // the lowest point of the section at zu: triangle edges cut there (a long handguard has no vertex in its middle)
        if (FIXED_SKIP.has(p.part) || p.box[2] > zu || p.box[5] < zu) continue;
        for (let j = p.t0; j + 2 < p.t1; j += 3) for (let e = 0; e < 3; e++) { const a = idx[j + e] * 3, b = idx[j + (e + 1) % 3] * 3, za = pos[a + 2] - zu, zb = pos[b + 2] - zu; if ((za > 0) === (zb > 0)) continue; const t = za / (za - zb), x = pos[a] + (pos[b] - pos[a]) * t, y = pos[a + 1] + (pos[b + 1] - pos[a + 1]) * t; if (Math.abs(x) < .03 && y < lo) lo = y; }
      }
      if (lo < 1) layout.under[k] = [zu, lo];
    }
  }
  if (ou !== undefined) { const oz = -ou + T[2]; let top = -1e9; for (const p of prims) { if (FIXED_SKIP.has(p.part)) continue; for (let i = p.v0; i < p.v1; i++) if (Math.abs(pos[i * 3 + 2] - oz) < .012 && Math.abs(pos[i * 3]) < .03 && pos[i * 3 + 1] > top) top = pos[i * 3 + 1]; } if (top > -1) layout.optic = [0, top, oz]; }
  // the solid parts (the hands keep out of them): parts over 1.6 cm and thicker than 1.2 cm (a trigger, its guard, a lever or a sling loop is
  // thin: a finger may go through or beside it). Each has its convex hull (where the grip and the handguard are measured) and a signed
  // distance: an extruded part (a stock, a grip with its finger grooves, a receiver) has its own section, hollows included; any other its hull.
  const pieces = [], sec = { pos: full.pos, idx: full.idx };       // what the pieces read later (their vertices are views of it; the closures below keep only this)
  for (const p of prims) {
    if (p.size < .016 || p.box[3] - p.box[0] < .012 || p.mat === 'glass' || p.mat === 'dot') continue;
    const pv = sec.pos.subarray(p.v0 * 3, p.v1 * 3); let cx = 0, cy = 0, cz = 0; for (let i = 0; i < pv.length; i += 3) { cx += pv[i]; cy += pv[i + 1]; cz += pv[i + 2]; } const nn = pv.length / 3;
    const piece = { v: pv, t: new Uint32Array(0), c: [cx / nn, cy / nn, cz / nn], hull: true, part: p.part, mat: p.mat, box: p.box };
    let planes = null; Object.defineProperty(piece, 'planes', { get() { if (!planes) { const h = hullPlanes(pv); planes = h ? h.planes : []; } return planes; }, set(x) { planes = x; }, enumerable: true });       // built when a hand first comes near it
    if (p.ext) { let f; piece.sd = (x, y, z) => { if (f === undefined) { f = prism(p, sec); piece.prism = !!f; } if (f) return f(x, y, z); let m = -1e9; for (const q of piece.planes) { const d = q[0] * x + q[1] * y + q[2] * z - q[3]; if (d > m) m = d; } return m; }; }
    pieces.push(piece);
  }
  return { near, mid, far, layout, pieces, tris: [near, mid, far].map(l => l.idx.length / 3) };
}
/** The grip (the biggest tall, narrow part round the grip's centre, gun space (0, -.05, .03)) and the parts within it, slimmed across the
 *  grip's axis (rake k, rad) to GRIP_DEPTH where the hand closes (its middle 60 %), by GRIP_SLIM at most (a lever's loop is too thin to be
 *  a grip). Returns the scale applied (1: none). */
function slimGrip(prims, pos, nor, k) {
  const ay = -Math.cos(k), az = Math.sin(k), by = Math.sin(k), bz = Math.cos(k), C = [-.05, .03];       // a: down the grip, b: across it toward the back
  let grip = null, gv = 0;
  for (const p of prims) { const b = p.box, cx = (b[0] + b[3]) / 2, cy = (b[1] + b[4]) / 2, cz = (b[2] + b[5]) / 2, vol = (b[3] - b[0]) * (b[4] - b[1]) * (b[5] - b[2]);
    if (Math.abs(cx) < .02 && cy > -.12 && cy < -.02 && cz > -.03 && cz < .1 && b[4] - b[1] > .045 && b[3] - b[0] < .045 && b[3] - b[0] > .018 && p.part !== 'mag' && vol > gv) { gv = vol; grip = p; } }
  if (!grip) return 1;
  let t0 = 1e9, t1 = -1e9; for (let i = grip.v0; i < grip.v1; i++) { const t = (pos[i * 3 + 1] - C[0]) * ay + (pos[i * 3 + 2] - C[1]) * az; t0 = Math.min(t0, t); t1 = Math.max(t1, t); }
  const m0 = t0 + (t1 - t0) * .2, m1 = t1 - (t1 - t0) * .2; let d0 = 1e9, d1 = -1e9;
  for (let i = grip.v0; i < grip.v1; i++) { const y = pos[i * 3 + 1] - C[0], z = pos[i * 3 + 2] - C[1], t = y * ay + z * az; if (t < m0 || t > m1) continue; const d = y * by + z * bz; d0 = Math.min(d0, d); d1 = Math.max(d1, d); }
  if (!(d1 > d0) || d1 - d0 <= GRIP_DEPTH * 1.03) return 1;
  const sc = Math.max(GRIP_SLIM, GRIP_DEPTH / (d1 - d0)), mid = (d0 + d1) / 2, gb = grip.box;
  for (const p of prims) {
    const b = p.box; if (p !== grip && (b[0] < gb[0] - .002 || b[3] > gb[3] + .002 || b[1] < gb[1] - .002 || b[4] > gb[4] + .002 || b[2] < gb[2] - .002 || b[5] > gb[5] + .002)) continue;
    let y0 = 1e9, z0 = 1e9, y1 = -1e9, z1 = -1e9;
    for (let i = p.v0; i < p.v1; i++) {
      const y = pos[i * 3 + 1] - C[0], z = pos[i * 3 + 2] - C[1], dd = (y * by + z * bz - mid) * (sc - 1); pos[i * 3 + 1] += by * dd; pos[i * 3 + 2] += bz * dd;
      const nb = nor[i * 3 + 1] * by + nor[i * 3 + 2] * bz, f = 1 / sc - 1; let ny = nor[i * 3 + 1] + by * nb * f, nz = nor[i * 3 + 2] + bz * nb * f; const l = Math.hypot(nor[i * 3], ny, nz); nor[i * 3] /= l; nor[i * 3 + 1] = ny / l; nor[i * 3 + 2] = nz / l;
      y0 = Math.min(y0, pos[i * 3 + 1]); y1 = Math.max(y1, pos[i * 3 + 1]); z0 = Math.min(z0, pos[i * 3 + 2]); z1 = Math.max(z1, pos[i * 3 + 2]);
    }
    b[1] = y0; b[4] = y1; b[2] = z0; b[5] = z1; p.size = Math.hypot(b[3] - b[0], b[4] - b[1], b[5] - b[2]);
  }
  return sc;
}
// ------------------------------------------------------------------ accessories: the first-person models (guns.js ATT_MODEL), drawn by attachments.js
const OPTIC_U = { p9: .03, hp: .035, mp: .03, rev: .075, sg: .07, dbs: .05, mini: .05, rl: .2 };       // (guns.js: optic places of the weapons without a shared sight)
const FIXED_SKIP = new Set(['optic0', 'mag', 'held', 'belt', 'bolt', 'handle', 'pin']);       // (guns.js SKIP_PARTS: what a mount is not measured on)
const OPTICS = new Set(['dot', 'mrd', 'holo', 'x2', 'x3', 'x4', 'x6']), MUZZLES = new Set(['sup', 'comp', 'hider']), UNDER = new Set(['vg', 'ag', 'stub', 'hstop', 'bipod']);
const UNDER_DZ = { vg: 0, ag: 0, stub: 0, hstop: -.03, bipod: -.05 };       // along the gun from attachments.js's underbarrel point (models without a support point)
const UNDER_DU = { vg: .03, ag: .012, stub: .03, hstop: .066, bipod: .085 };       // ahead of the support point (guns.js UNDER_DU)
// [armes-3p] a vertical or a short grip, per weapon (metres ahead of the support point; negative: behind it), in place of UNDER_DU's 3 cm
// ahead: on a long rifle the support arm cannot reach that (running least of all), so the grip comes back along the rail, as a shooter
// mounts it, to where the fist holds it idle, aiming and running without touching the magazine or the handguard (the grip itself clear of
// them too). The smg's at 1.5 cm keeps the fist off its own foregrip. Keep guns.js in step (its UNDER_DU and the hand's foreGripPose).
const GRIP_DU = { ar: -.03, car: -.03, akr: -.02, brst: -.02, bat: -.03, asg: -.03, dmr: -.03, hbr: -.03, ssr: -.01, dsg: -.03, hsmg: 0, smg: .015 };
const attCache = new Map(), slotOf = new Map(ALL_WEAPONS.map(d => [d.id, d.slot]));
/** One accessory's first-person model as plain triangles (its own space: mount at the origin, toward -Z), or null. */
function attModel(id) {
  if (attCache.has(id)) return attCache.get(id);
  let out = null;
  try {
    const src = weaponPrims(id, true);
    if (src && src.list.length) {
      const P = [], N = [], C = [];
      for (const p of src.list) {
        const g = p.geo.index ? p.geo.toNonIndexed() : p.geo; if (!g.attributes.normal) g.computeVertexNormals();
        const pa = g.attributes.position.array, na = g.attributes.normal.array, m = matOf(p.mat); _c.set(m[0]);
        for (let i = 0; i < pa.length; i += 3) { P.push(pa[i], pa[i + 1], pa[i + 2]); N.push(na[i], na[i + 1], na[i + 2]); C.push(_c.r, _c.g, _c.b); }
        if (g !== p.geo) g.dispose(); p.geo.dispose();
      }
      out = { p: P, n: N, c: C, pistolS: src.cfg.pistolS || .82 };
    }
  } catch (e) { console.warn('[gun-third] accessory', id, e); out = null; }
  attCache.set(id, out); return out;
}
/** attachments.js hook: optics, muzzle devices and underbarrel parts from the first-person models, on the third-person model; the rest
 *  (laser, long magazine) keeps attachments.js's own shapes. g: attachments.js measureGun(). */
function drawAccessory(o, id, g, wid) {
  if (!OPTICS.has(id) && !MUZZLES.has(id) && !UNDER.has(id)) return false;
  const gun = cache.get(wid); if (!gun || (g && g.box)) return false;       // not built yet, or measured on the old box model: attachments.js's own shapes
  const pistol = slotOf.get(wid) === 1, m = attModel(id === 'mrd' && !pistol ? 'mrd:r' : id); if (!m) return false;
  const L = gun.layout; let x, y, z, s = 1, sz = 1;
  if (OPTICS.has(id)) { const q = L.optic || [0, g.top, g.z]; x = q[0]; y = q[1]; z = q[2]; if (pistol) s = m.pistolS; }
  else if (MUZZLES.has(id)) { x = 0; y = L.my; z = L.muzzle; if (pistol) s = .78; }
  else { const u = L.under && L.under[id]; x = 0; y = (u ? u[1] : g.under) + .002; z = u ? u[0] : g.zMin * .58 + UNDER_DZ[id]; if (id === 'bipod') sz = Math.max(.5, Math.min(1, (z - L.muzzle - .03) / .233)); }       // folded legs end short of the muzzle
  for (let i = 0; i < m.p.length; i += 3) { o.p.push(x + m.p[i] * s, y + m.p[i + 1] * s, z + m.p[i + 2] * s * sz); const nz = m.n[i + 2] / sz, l = Math.hypot(m.n[i], m.n[i + 1], nz) || 1; o.n.push(m.n[i] / l, m.n[i + 1] / l, nz / l); o.c.push(m.c[i], m.c[i + 1], m.c[i + 2]); }
  return true;
}
attachmentDraw.fn = drawAccessory;
/** A lighter copy: parts under minSize left out, the others' vertices snapped to a grid of `cell` (per part, so parts keep their own edges:
 *  each cell at the mean of its vertices), triangles that collapse dropped. Each corner keeps its own normal. */
function cluster(prims, src, cell, minSize) {
  let nv = 0, nt = 0; for (const p of prims) if (p.size >= minSize) { nv += p.v1 - p.v0; nt += p.t1 - p.t0; }
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), C = new Float32Array(nv * 3), MR = new Float32Array(nv * 2), I = new Uint32Array(nt), SG = new Uint8Array(nv);
  const inv = 1 / cell, sp = src.pos, rep = new Int32Array(sp.length / 3), cells = new Map(), outs = new Map(); let sum = new Float64Array(1024), v = 0, t = 0;
  for (const p of prims) {
    if (p.size < minSize) continue;
    cells.clear(); outs.clear(); let nc = 0;
    for (let i = p.v0; i < p.v1; i++) {
      const k = ((Math.round(sp[i * 3] * inv) + 4096) * 8192 + Math.round(sp[i * 3 + 1] * inv) + 4096) * 8192 + Math.round(sp[i * 3 + 2] * inv) + 4096;
      let r = cells.get(k);
      if (r === undefined) { r = nc++; cells.set(k, r); if (r * 4 + 4 > sum.length) { const s2 = new Float64Array(sum.length * 2); s2.set(sum); sum = s2; } sum[r * 4] = sum[r * 4 + 1] = sum[r * 4 + 2] = sum[r * 4 + 3] = 0; }
      sum[r * 4] += sp[i * 3]; sum[r * 4 + 1] += sp[i * 3 + 1]; sum[r * 4 + 2] += sp[i * 3 + 2]; sum[r * 4 + 3]++; rep[i] = r;
    }
    for (let j = p.t0; j + 2 < p.t1; j += 3) {
      const a = src.idx[j], b = src.idx[j + 1], c = src.idx[j + 2]; if (rep[a] === rep[b] || rep[b] === rep[c] || rep[a] === rep[c]) continue;
      for (let q = 0; q < 3; q++) {
        const i = q === 0 ? a : q === 1 ? b : c, r = rep[i], k = r * 262144 + ((Math.round(src.nor[i * 3] * 31) + 32) * 64 + Math.round(src.nor[i * 3 + 1] * 31) + 32) * 64 + Math.round(src.nor[i * 3 + 2] * 31) + 32;       // one corner per cell and normal (a part has one colour and finish)
        let o = outs.get(k);
        if (o === undefined) {
          o = v++; outs.set(k, o); const w = 1 / sum[r * 4 + 3];
          P[o * 3] = sum[r * 4] * w; P[o * 3 + 1] = sum[r * 4 + 1] * w; P[o * 3 + 2] = sum[r * 4 + 2] * w;
          N[o * 3] = src.nor[i * 3]; N[o * 3 + 1] = src.nor[i * 3 + 1]; N[o * 3 + 2] = src.nor[i * 3 + 2];
          C[o * 3] = src.col[i * 3]; C[o * 3 + 1] = src.col[i * 3 + 1]; C[o * 3 + 2] = src.col[i * 3 + 2]; MR[o * 2] = src.mr[i * 2]; MR[o * 2 + 1] = src.mr[i * 2 + 1]; SG[o] = src.sight[i];
        }
        I[t++] = o;
      }
    }
  }
  return { pos: P.slice(0, v * 3), nor: N.slice(0, v * 3), col: C.slice(0, v * 3), mr: MR.slice(0, v * 2), idx: I.slice(0, t), sight: SG.slice(0, v) };
}
/** An extruded part (guns.js Kit.ext: a section in the y-z plane drawn across x, its edges rounded): its signed distance (m, < 0 inside),
 *  from the section's own triangles on its end face, merged into convex pieces (Hertel-Mehlhorn) for the inside test and with its outline for
 *  the depth. null if the part is not such a prism (both end faces at the ends of its box, of the same area). */
function prism(p, L) {
  const P = L.pos, I = L.idx, [x0, y0, z0, x1, y1, z1] = p.box, e = 2e-5, Q = [], at = new Map(), tris = [];
  const pt = i => { let k = at.get(i); if (k === undefined) { k = Q.length / 2; Q.push(P[i * 3 + 2], P[i * 3 + 1]); at.set(i, k); } return k; };
  let a0 = 0, a1 = 0;
  for (let j = p.t0; j + 2 < p.t1; j += 3) {
    const a = I[j], b = I[j + 1], c = I[j + 2], xa = P[a * 3], xb = P[b * 3], xc = P[c * 3];
    const on0 = Math.abs(xa - x0) < e && Math.abs(xb - x0) < e && Math.abs(xc - x0) < e, on1 = Math.abs(xa - x1) < e && Math.abs(xb - x1) < e && Math.abs(xc - x1) < e;
    if (!on0 && !on1) continue;
    const ar = ((P[b * 3 + 2] - P[a * 3 + 2]) * (P[c * 3 + 1] - P[a * 3 + 1]) - (P[b * 3 + 1] - P[a * 3 + 1]) * (P[c * 3 + 2] - P[a * 3 + 2])) / 2;
    if (on1) { a1 += Math.abs(ar); continue; }
    a0 += Math.abs(ar); if (Math.abs(ar) < 1e-10) continue;
    const A = pt(a), B = pt(b), C = pt(c); tris.push(ar > 0 ? [A, B, C] : [A, C, B]);
  }
  if (!tris.length || a0 < 1e-6 || Math.abs(a0 - a1) > .03 * a0) return null;
  // a prism has its vertices in a few layers across x (its two faces and the rounded edges'): a bar drawn along z has flat sides too, but not that
  const xs = new Set(); for (let i = p.v0; i < p.v1; i++) { xs.add(Math.round(P[i * 3] * 1e5)); if (xs.size > 10) return null; }
  // the outline: edges of one triangle only
  const cnt = new Map(); for (const t of tris) for (let k = 0; k < 3; k++) { const u = t[k], w = t[(k + 1) % 3], key = Math.min(u, w) * 65536 + Math.max(u, w); cnt.set(key, (cnt.get(key) || 0) + 1); }
  const S = []; for (const [key, n] of cnt) if (n === 1) { const u = Math.floor(key / 65536), w = key % 65536; S.push(Q[u * 2], Q[u * 2 + 1], Q[w * 2], Q[w * 2 + 1]); }
  // convex pieces: neighbouring triangles merged while the result stays convex
  const cross = (o, a, b) => (Q[a * 2] - Q[o * 2]) * (Q[b * 2 + 1] - Q[o * 2 + 1]) - (Q[a * 2 + 1] - Q[o * 2 + 1]) * (Q[b * 2] - Q[o * 2]);
  const convex = m => { for (let k = 0; k < m.length; k++) if (cross(m[k], m[(k + 1) % m.length], m[(k + 2) % m.length]) < -1e-12) return false; return true; };
  const polys = tris, alive = polys.map(() => true); let changed = true;
  while (changed) {
    changed = false; const em = new Map(), used = new Uint8Array(polys.length);
    polys.forEach((q, i) => { if (alive[i]) for (let k = 0; k < q.length; k++) em.set(q[k] * 65536 + q[(k + 1) % q.length], i); });
    for (let i = 0; i < polys.length; i++) {
      if (!alive[i] || used[i]) continue; const A = polys[i];
      for (let k = 0; k < A.length; k++) {
        const u = A[k], w = A[(k + 1) % A.length], j = em.get(w * 65536 + u); if (j === undefined || j === i || !alive[j] || used[j]) continue;
        const B = polys[j], m = B.indexOf(w); if (B[(m + 1) % B.length] !== u) continue;
        const M = []; for (let s = 0; s < A.length; s++) M.push(A[(k + 1 + s) % A.length]); for (let s = 2; s < B.length; s++) M.push(B[(m + s) % B.length]);
        if (!convex(M)) continue;
        polys[i] = M; alive[j] = false; used[i] = used[j] = 1; changed = true; break;
      }
    }
  }
  const chunks = []; let q0 = 1e9, q1 = -1e9, r0 = 1e9, r1 = -1e9;
  for (let i = 0; i < polys.length; i++) {
    if (!alive[i]) continue; const m = polys[i], pl = [];
    for (let k = 0; k < m.length; k++) { const a = m[k], b = m[(k + 1) % m.length], ez = Q[b * 2] - Q[a * 2], ey = Q[b * 2 + 1] - Q[a * 2 + 1], l = Math.hypot(ez, ey); if (l < 1e-9) continue; const nz = ey / l, ny = -ez / l; pl.push(ny, nz, ny * Q[a * 2 + 1] + nz * Q[a * 2]); }
    chunks.push(new Float64Array(pl));
  }
  for (let k = 0; k < Q.length; k += 2) { q0 = Math.min(q0, Q[k]); q1 = Math.max(q1, Q[k]); r0 = Math.min(r0, Q[k + 1]); r1 = Math.max(r1, Q[k + 1]); }
  const inset = Math.min(.004, Math.max(0, (z1 - z0 - (q1 - q0)) / 2, (y1 - y0 - (r1 - r0)) / 2));       // the end face is the section inset by the rounded edge
  const edge = (y, z) => { let best = 1e9; for (let k = 0; k < S.length; k += 4) { const az = S[k], ay = S[k + 1], bz = S[k + 2] - az, by = S[k + 3] - ay, l2 = bz * bz + by * by, t = l2 > 0 ? Math.max(0, Math.min(1, ((z - az) * bz + (y - ay) * by) / l2)) : 0, d = Math.hypot(z - az - bz * t, y - ay - by * t); if (d < best) best = d; } return best; };
  return (x, y, z) => {
    const ox = Math.max(x0 - x, x - x1), oy = Math.max(y0 - y, y - y1), oz = Math.max(z0 - z, z - z1);
    if (ox > .02 || oy > .02 || oz > .02) return Math.max(ox, oy, oz);
    let inside = false, out = 1e9;
    for (const c of chunks) { let m = -1e9; for (let k = 0; k < c.length; k += 3) { const d = c[k] * y + c[k + 1] * z - c[k + 2]; if (d > m) m = d; } if (m <= 0) { inside = true; break; } if (m < out) out = m; }
    let s2 = out - inset;
    if (inside) s2 = -edge(y, z) - inset;
    if (s2 <= 0 && ox <= 0) return Math.max(s2, ox);
    if (s2 > 0 && ox > 0) return Math.hypot(s2, ox);
    return Math.max(s2, ox);
  };
}
/** Outward planes of the convex hull of a point set: [[nx, ny, nz, d]] with n·p <= d inside. */
function hullPlanes(v) {
  const pts = [], seen = new Set();
  for (let i = 0; i < v.length; i += 3) { const k = Math.round(v[i] * 1e4) + ',' + Math.round(v[i + 1] * 1e4) + ',' + Math.round(v[i + 2] * 1e4); if (seen.has(k)) continue; seen.add(k); pts.push(new THREE.Vector3(v[i], v[i + 1], v[i + 2])); }
  if (pts.length < 4) return null;
  let hull; try { hull = new ConvexHull().setFromPoints(pts); } catch { return null; }
  const planes = [], c = [0, 0, 0]; for (const p of pts) { c[0] += p.x; c[1] += p.y; c[2] += p.z; } c[0] /= pts.length; c[1] /= pts.length; c[2] /= pts.length;
  const key = new Set();
  for (const f of hull.faces) { const n = f.normal, d = n.dot(f.midpoint), k = Math.round(n.x * 2e3) + ',' + Math.round(n.y * 2e3) + ',' + Math.round(n.z * 2e3) + ',' + Math.round(d * 2e4); if (key.has(k)) continue; key.add(k); planes.push([n.x, n.y, n.z, d]); }
  return planes.length ? { planes, c } : null;
}
