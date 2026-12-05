// outfit-prestige-lib.js — FRONT ZÉRO: what the three Prestige outfits share (outfit-aerostier.js, outfit-forge.js, outfit-grand-duc.js).
// - The head: outfit-kit.js headSurf with the broad face, so every hood, cap, mask and helmet sits on the current head at a measured standoff.
// - Their breathing light: one colour per material and per lit slot, written at most every 33 ms (no new program, no allocation per frame).
// - First-person arms: a 256 px sleeve painted per outfit and a hand kit in two groups (the lit parts get their own material whose glow breathes).
// - Small shape helpers (rings, frames on a surface, ragged hems).
// Cosmetic only: nothing here touches hitboxes, speed or stats.
import * as THREE from 'three';
import { Mesher, SLOT, BIND, lerp, sstep, clamp, outfitMaterial, HEAD_C, HEAD_R, HEAD_SHAPES, headSurf, noseRelief } from './outfit-kit.js?v=rc10.12';

const TAU = Math.PI * 2;

// ---------------------------------------------------------------- the skull: the shared head of outfit-kit.js, broad face (no look passes through)
export { HEAD_C, HEAD_R };
/** A point of the soldier's head (lon 0 = face, + toward his right; lat 0 = the eyes, + up), off metres above the broad face. nose: 0 smooths the
 *  nose away (a hard shell over the face), 1 keeps it (a mask or a knitted hood lying on it). */
export function skullPt(lon, lat, off = 0, nose = 1) {
  const S = HEAD_SHAPES[1], p = headSurf(lon, lat, off, S); if (nose !== 1) p[2] += (1 - nose) * noseRelief(lon, lat, S) * Math.cos(lon) * Math.cos(lat); return p;
}
/** Outward direction from the middle of the head (winding of head pieces). */
export const outHead = (x, y, z) => [x - HEAD_C[0], y - HEAD_C[1] + .015, z - HEAD_C[2]];
/** Sizes of the skull as this copy builds it (tests compare them with soldier-body.js helmetFit()). */
export function skullSize() {
  let w = 0, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (let i = 0; i < 64; i++) for (let j = 0; j <= 40; j++) { const p = skullPt(i / 64 * TAU - Math.PI, lerp(-1.3, Math.PI / 2, j / 40)); w = Math.max(w, Math.abs(p[0])); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); z0 = Math.min(z0, p[2]); z1 = Math.max(z1, p[2]); }
  return { headWidth: 2 * w, headHeight: y1 - y0, headDepth: z1 - z0 };
}
/** Largest distance of a head piece from the skull it covers, over a lon/lat grid: fn(lon, lat) -> point. */
export function standoffOf(fn, lon0 = -Math.PI, lon1 = Math.PI, lat0 = -.3, lat1 = 1.5) {
  let mx = 0; for (let i = 0; i <= 48; i++) for (let j = 0; j <= 24; j++) { const lon = lerp(lon0, lon1, i / 48), lat = lerp(lat0, lat1, j / 24), a = skullPt(lon, lat), b = fn(lon, lat); mx = Math.max(mx, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])); } return mx;
}

// ---------------------------------------------------------------- small geometry helpers
/** A plane frame (local X = u, local Y = h along the normal, local Z = v) turned into a surface map. */
export const frameMap = M => { const e = M.elements; return (u, v, h) => [e[0] * u + e[4] * h + e[8] * v + e[12], e[1] * u + e[5] * h + e[9] * v + e[13], e[2] * u + e[6] * h + e[10] * v + e[14]]; };
/** Applies a matrix to a point. */
export const xf = (M, p) => { const e = M.elements; return [e[0] * p[0] + e[4] * p[1] + e[8] * p[2] + e[12], e[1] * p[0] + e[5] * p[1] + e[9] * p[2] + e[13], e[2] * p[0] + e[6] * p[1] + e[10] * p[2] + e[14]]; };
/** Super-ellipse ring point: angle a (0 = front, + toward his right), radii rx / rz (front rzf, back rzb), exponent p (2 = ellipse). */
export const ringPt = (a, y, rx, rzf, rzb, cz = 0, p = 2.4) => { const s = Math.sin(a), c = Math.cos(a), q = 2 / p; return [rx * Math.sign(s) * Math.abs(s) ** q, y, cz - (c > 0 ? rzf : rzb) * Math.sign(c) * Math.abs(c) ** q]; };
/** Hash noise in [0, 1) from integers (stable ragged edges, leaf angles...). */
export const hash = (a, b = 0) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul((b | 0) + 1013, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Key of a point (maps vertices built by a grid back to their cloth coordinates). */
export const pkey = (x, y, z) => Math.round(x * 4e3) + '_' + Math.round(y * 4e3) + '_' + Math.round(z * 4e3);
const spw = (v, p) => Math.sign(v) * Math.abs(v) ** p;
/** Superquadric block (a soft-edged box: packs, cases, housings): centre c, half sizes h, roundness p (2 = ellipsoid, 4 = rounded box),
 *  o: m (placement matrix, applied around c), slot, skin, nu, nv, bulge (the +Z face swells), taper (top narrower), ao, crease. */
export function sqBlock(m, c, h, o = {}) {
  const e = 2 / (o.p ?? 4), nu = m.seg(o.nu ?? 16, 8), nv = m.seg(o.nv ?? 10, 4), tap = o.taper ?? 0, M = o.m ? o.m.elements : null, V = [], F = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i < nu; i++) {
    const th = -Math.PI / 2 + Math.PI * j / nv, ph = TAU * i / nu, ct = Math.cos(th); let y = h[1] * spw(Math.sin(th), e); const k = 1 - tap * (y / h[1]);
    let x = h[0] * k * spw(ct, e) * spw(Math.cos(ph), e), z = h[2] * spw(ct, e) * spw(Math.sin(ph), e);
    if (o.bulge && z > 0) z += o.bulge * h[2] * (1 - (x / h[0]) ** 2) * (1 - (y / h[1]) ** 2);
    if (M) { const a = M[0] * x + M[4] * y + M[8] * z, b = M[1] * x + M[5] * y + M[9] * z, d = M[2] * x + M[6] * y + M[10] * z; x = a; y = b; z = d; }
    V.push([c[0] + x, c[1] + y, c[2] + z]);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * nu + i, b = j * nu + (i + 1) % nu, cc = a + nu, d = b + nu; F.push(a, b, cc, b, d, cc); }
  return m.surf(V, F, { slot: o.slot ?? SLOT.PLATE2, skin: o.skin ?? 0, crease: o.crease ?? 60, out: c, ao: o.ao ?? 1 });
}

// ---------------------------------------------------------------- the breathing light (third person)
/** Wraps a set's attachOutfit so the lit slots of its materials follow wave(t s) -> { slot: factor }: one colour per material and per lit slot,
 *  written at most every 33 ms whatever the number of soldiers (no new program, no allocation per frame). */
export function breathingLight(SET, wave, tag = 'outfit') {
  const tracked = [], slots = [];
  let last = -1;
  const track = mat => {
    const u = mat && mat.userData && mat.userData.fit; if (!u || tracked.some(e => e.mat === mat)) return;
    const e = { mat, col: [], base: [] }; for (const k of slots) { const c = u.uFitCol.value[k]; e.col.push(c); e.base.push(c.clone()); } tracked.push(e);
  };
  const tick = () => {
    const t = typeof performance !== 'undefined' ? performance.now() : Date.now(); if (t - last < 33) return; last = t;
    const w = wave(t / 1000);
    for (let i = 0; i < tracked.length; i++) { const e = tracked[i]; for (let j = 0; j < slots.length; j++) { const k = w[slots[j]] ?? 1, c = e.col[j], b = e.base[j]; c.r = b.r * k; c.g = b.g * k; c.b = b.b * k; } }
  };
  for (const k of Object.keys(wave(0))) slots.push(+k);
  return function attachOutfit(soldier, id, opts = {}) {
    const inst = SET.attachOutfit(soldier, id, opts); if (!inst) return inst;
    try {
      const def = SET.outfitById(id), team = opts.team === 0 || opts.team === 1 ? opts.team : -1;
      track(outfitMaterial(def.id, def.palette, team)); track(outfitMaterial(def.id, def.palette, team, true));
      const up = inst.update; inst.update = dt => { up(dt); tick(); };
    } catch (e) { console.warn('[outfit] ' + tag + ' light', e && e.message); }
    return inst;
  };
}

// ---------------------------------------------------------------- cloth guard: rigged cloth never passes into the gear it hangs over
const _gv = new THREE.Vector3(), _gq = new THREE.Quaternion(), _gp = [0, 0, 0];
/** After each update of an outfit instance, takes every cloth bone into the bind space of a body bone and lets push(p) move it out of the rigid
 *  gear carried there (p: [x, y, z] in bind space, changed in place; push returns true when it moved it). The body capsules of the kit keep the
 *  cloth off the body; this keeps it off packs, pouches and plates. No allocation. Returns the instance. */
export function guardCloth(inst, soldier, bone, push) {
  try {
    const bones = inst.skeleton.bones.slice(soldier.bones.length), P = soldier._dbg.P, Q = soldier._dbg.Q, b = BIND[bone];
    if (!bones.length || !P || !Q) return inst;
    const up = inst.update;
    inst.update = dt => {
      up(dt);
      const p = P[bone], q = Q[bone]; _gq.copy(q).invert();
      for (let i = 0; i < bones.length; i++) {
        const bn = bones[i]; _gv.copy(bn.position).sub(p).applyQuaternion(_gq); _gp[0] = _gv.x + b[0]; _gp[1] = _gv.y + b[1]; _gp[2] = _gv.z + b[2];
        if (push(_gp)) { _gv.set(_gp[0] - b[0], _gp[1] - b[1], _gp[2] - b[2]).applyQuaternion(q).add(p); bn.position.copy(_gv); }
      }
    };
  } catch (e) { console.warn('[outfit] cloth guard', e && e.message); }
  return inst;
}

/** Keeps a cape's cloth from wrapping round to the front of the body (back-pedal, strafe: the new gait throws capes forward): a node in front
 *  of the chest's mid plane and within the shoulders goes out to the side, or, near the middle, back behind the back. p: [x, y, z] in the
 *  chest's bind space (z + behind); hw(y): half width of the torso with the arms; back(y): z of the back's surface. True when it moved p. */
export function keepBehind(p, hw, back) {
  if (p[2] >= -.02 || p[1] < .75 || p[1] > 1.62) return false;
  const w = hw(p[1]), ax = Math.abs(p[0]); if (ax >= w) return false;
  if (ax > .5 * w) p[0] = (p[0] < 0 ? -1 : 1) * w; else p[2] = back(p[1]) + .03;
  return true;
}

/** A push for guardCloth in the pelvis' bind space: keeps cloth nodes between heights y0 and y1 outside an ellipse round the hips (half axes
 *  rx, rz: the belt and what hangs on it) on the back half (the cape follows the chest, the belt the hips: they turn apart when aiming). */
export const offHips = (rx, rz, y0, y1) => p => {
  if (p[1] < y0 || p[1] > y1 || p[2] < -.03) return false;
  const e = (p[0] / rx) ** 2 + (p[2] / rz) ** 2; if (e >= 1 || e < 1e-6) return false;
  const k = 1 / Math.sqrt(e); p[0] *= k; p[2] *= k; return true;
};

// ---------------------------------------------------------------- first-person arms
const fpCache = new Map();
/** First-person sleeves and gloves of a Prestige colourway. o: { paint(u, v, out) (sleeve texel: u round the forearm, v from the wrist (0) to the
 *  elbow (1); writes sRGB 0..1 into out), kit(m, s) (hand kit in the hand space of guns.js: fingers toward +Y, the back of the hand toward -Z, the
 *  forearm toward -Y; slots as on the outfit), wave(t s) -> glow factor, glow (strength of the lit parts) }. Same shader program as the kit's own hand
 *  kits (vertex colours, no fog); the lit group's glow is a uniform written in onBeforeRender, at most every 30 ms. */
export function prestigeArms(key, pal, o) {
  if (fpCache.has(key)) return fpCache.get(key);
  const n = 256, d = new Uint8Array(n * n * 4), px = [0, 0, 0];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { o.paint((x + .5) / n, (y + .5) / n, px); const q = (y * n + x) * 4; d[q] = clamp(px[0] * 255, 0, 255); d[q + 1] = clamp(px[1] * 255, 0, 255); d[q + 2] = clamp(px[2] * 255, 0, 255); d[q + 3] = 255; }
  const map = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 2; map.needsUpdate = true;
  const base = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, metalness: .14, fog: false });
  const glowCol = new THREE.Color(pal.glow), lit = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, metalness: .14, fog: false, emissive: glowCol.clone() });
  let last = -1; const gain = o.glow ?? 1.6;
  lit.onBeforeRender = () => { const t = typeof performance !== 'undefined' ? performance.now() : Date.now(); if (t - last < 30) return; last = t; const k = o.wave(t / 1000) * gain; lit.emissive.setRGB(glowCol.r * k, glowCol.g * k, glowCol.b * k); };
  const kits = {};
  const out = { map, glove: pal.fpGlove ?? pal.rubber, accent: pal.accent, kitMat: [base, lit], handKit: s => kits[s] || (kits[s] = handKitGeo(pal, s, o.kit)) };
  fpCache.set(key, out);
  return out;
}
const SLOT_KEYS = ['cloth', 'cloth2', 'plate', 'plate2', 'rubber', 'metal', 'accent', 'glow', 'visor', 'team'];
function handKitGeo(pal, s, kit) {
  const m = new Mesher(0); kit(m, s);
  const cols = SLOT_KEYS.map(k => new THREE.Color(k === 'team' ? (pal.team ?? pal.accent) : pal[k] ?? pal.plate)), n = m.n, c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const k = cols[m.A[i * 4]] || cols[2], ao = m.A[i * 4] === SLOT.GLOW ? 1 : .5 + .5 * m.A[i * 4 + 1] / 255; c[i * 3] = k.r * ao; c[i * 3 + 1] = k.g * ao; c[i * 3 + 2] = k.b * ao; }
  const lit = [], base = [];
  for (let t = 0; t < m.I.length; t += 3) (m.A[m.I[t] * 4] === SLOT.GLOW ? lit : base).push(m.I[t], m.I[t + 1], m.I[t + 2]);
  const g2 = new THREE.BufferGeometry();
  g2.setAttribute('position', new THREE.BufferAttribute(new Float32Array(m.P), 3)); g2.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(m.N), 3)); g2.setAttribute('color', new THREE.BufferAttribute(c, 3));
  g2.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array([...base, ...lit]) : new Uint16Array([...base, ...lit]), 1));
  g2.addGroup(0, base.length, 0); g2.addGroup(base.length, lit.length, 1);
  g2.computeBoundingSphere();
  return g2;
}
/** Sleeve painting helpers: colours as [r, g, b] in sRGB 0..1. */
export const srgb = hex => { const c = new THREE.Color(hex); c.convertLinearToSRGB(); return [c.r, c.g, c.b]; };
export const mixc = (a, b, t, out = [0, 0, 0]) => { out[0] = lerp(a[0], b[0], t); out[1] = lerp(a[1], b[1], t); out[2] = lerp(a[2], b[2], t); return out; };
export const setc = (out, c, k = 1) => { out[0] = c[0] * k; out[1] = c[1] * k; out[2] = c[2] * k; return out; };
/** Small value noise for sleeve textures, tiling on [0,1]: n cells across. */
export function tileNoise(seed, cells) {
  const L = cells, lat = new Float32Array(L * L); for (let i = 0; i < L * L; i++) lat[i] = hash(i, seed);
  const sm = t => t * t * (3 - 2 * t);
  return (u, v) => { const x = (u - Math.floor(u)) * L, y = (v - Math.floor(v)) * L, i = Math.floor(x), j = Math.floor(y), f = sm(x - i), h = sm(y - j), at = (p, q) => lat[((q % L + L) % L) * L + ((p % L + L) % L)]; return lerp(lerp(at(i, j), at(i + 1, j), f), lerp(at(i, j + 1), at(i + 1, j + 1), f), h); };
}
void TAU;
