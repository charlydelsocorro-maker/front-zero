/* FRONT ZÉRO — first-person weapons. Fully procedural, original fictional designs.
   Gun space: u = forward (world -Z), v = up (+Y), x = right (+X). Bore is near v = 0. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { registerExtraGuns, extraMaterials, MOULD } from './guns-extra.js?v=rc10.16';
import { createSkinner } from './weapon-skins.js?v=rc10.16';
import { ATTACHMENTS, slotsOf } from './attachments.js?v=rc10.16';       // which weapons take the long magazine, the slot of each accessory
import { createShots, aim, dip, studios, createReadback } from './preview-shots.js?v=rc10.16';       // [vitrine] cinematic camera of the arsenal / shop preview
import { registerMeleeGuns, meleeMats, meleeGlow, disposeMeleeMats } from './guns-melee.js?v=rc10.16';       // [armes-1p] melee cosmetics: models only (the weapon stays 'knife')
import { meleeBuilder, MELEE_BASE } from './melee-skins.js?v=rc10.16';
import { FINGER_FIT } from './guns-fit.js?v=rc10.16';       // [armes-1p] measured finger curls that keep the fingers on the grip and the handguard, not in them

/* ---------- math ---------- */
const sat = t => t < 0 ? 0 : t > 1 ? 1 : t;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const mix = (a, b, t) => a + (b - a) * t;
const seg = (a, b, t) => { const k = sat((t - a) / (b - a)); return k * k * (3 - 2 * k); };
const V = (u, v, x = 0) => new THREE.Vector3(x, v, -u);
const mj = k => k <= 0 ? 0 : k >= 1 ? 1 : k * k * k * (k * (6 * k - 15) + 10);      // minimum-jerk reach: zero velocity and acceleration at both ends

class Spring {
  constructor(k, damp) { this.k = k; this.c = 2 * damp * Math.sqrt(k); this.x = 0; this.v = 0; }
  step(dt, target = 0) {
    /* fixed small sub-steps: the same response at 30, 60 and 144 fps */
    const n = dt > 0 ? Math.min(16, Math.ceil(dt * 240)) : 0, h = n ? dt / n : 0;
    for (let i = 0; i < n; i++) { this.v += (-this.k * (this.x - target) - this.c * this.v) * h; this.x += this.v * h; }
    if (!Number.isFinite(this.x) || !Number.isFinite(this.v)) { this.x = target; this.v = 0; }
    return this.x;
  }
  reset() { this.x = 0; this.v = 0; }
}

/* ---------- procedural textures (typed arrays only, no DOM) ---------- */
let seed = 7;
const R = () => { seed = (seed * 16807) % 2147483647; return (seed & 0xfffff) / 0xfffff; };
function dataTex(d, n, srgb, wrap = true) {
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
function grainTexture() {
  const n = 128, d = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) { const v = 196 + R() * 56; d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255; }
  for (let s = 0; s < 70; s++) {
    let x = R() * n, y = R() * n; const a = R() * 6.28, l = 6 + R() * 26, v = R() < .5 ? 130 : 255;
    for (let j = 0; j < l; j++) {
      const q = (((y | 0) + n) % n) * n + (((x | 0) + n) % n);
      d[q * 4] = d[q * 4 + 1] = d[q * 4 + 2] = v; x += Math.cos(a); y += Math.sin(a);
    }
  }
  return dataTex(d, n, false);
}
/* [armes-1p] wood: long, fine grain running along the weapon (UVs follow the bore), a few pores, no wide regular bands */
function woodTexture() {
  const n = 256, d = new Uint8Array(n * n * 4), p1 = R() * 6.28, p2 = R() * 6.28;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const X = x / n * 6.2832, Y = y / n * 6.2832, warp = Math.sin(X + p1) * .3 + Math.sin(X * 2 + Y + p2) * .12;
    const g = Math.sin(Y * 5 + warp * 2.4) * .4 + Math.sin(Y * 13 + warp * 3.3 + p1) * .22 + Math.sin(Y * 37 + warp * 6) * .12;
    const v = 196 + g * 20 + (R() - .5) * 8, q = (y * n + x) * 4;
    d[q] = clamp(v * 1.04, 0, 255); d[q + 1] = clamp(v * .93, 0, 255); d[q + 2] = clamp(v * .83, 0, 255); d[q + 3] = 255;
  }
  for (let i = 0; i < 700; i++) {       // pores: short dark dashes along the grain
    let x = R() * n | 0; const y = R() * n | 0, l = 3 + R() * 10 | 0, k = .8 + R() * .1;
    for (let j = 0; j < l; j++, x = (x + 1) % n) { const q = (y * n + x) * 4; d[q] *= k; d[q + 1] *= k; d[q + 2] *= k; }
  }
  return dataTex(d, n, true);
}
/* [armes-1p] roughness detail of each surface (three reads the G channel; value / 255 scales the material's roughness). Tileable, one per kind:
   brushed = machined or brushed metal (streaks along the bore), parker = phosphate (granular), stipple = moulded polymer, paint = baked
   coating (faint orange peel), rubber = coarse. Same shader program as before: only the texture changes. */
function surfTexture(kind) {
  const n = 128, f = new Float32Array(n * n), at = (x, y) => ((y + n) % n) * n + ((x + n) % n);
  const blur = (a, k) => { for (let pass = 0; pass < k; pass++) { const b = a.slice(); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) a[at(x, y)] = (b[at(x, y)] * 2 + b[at(x + 1, y)] + b[at(x - 1, y)] + b[at(x, y + 1)] + b[at(x, y - 1)]) / 6; } };
  if (kind === 'brushed') {
    const row = new Float32Array(n); let a = 0; for (let y = 0; y < n * 2; y++) { a = a * .6 + (R() - .5) * 50; row[y % n] = a; }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) f[at(x, y)] = 200 + row[y] * .55 + (R() - .5) * 14;
    for (let s = 0; s < 34; s++) { let x = R() * n, y = R() * n; const l = 12 + R() * 70, sl = (R() - .5) * .08, v = R() < .55 ? 150 : 246; for (let j = 0; j < l; j++) { f[at(x | 0, y | 0)] = v; x += 1; y += sl; } }
  } else if (kind === 'parker') {
    for (let i = 0; i < n * n; i++) f[i] = (R() - .5) * 120; blur(f, 1);
    for (let i = 0; i < n * n; i++) f[i] = 206 + f[i] * .9 + (R() - .5) * 26;
  } else if (kind === 'stipple') {
    for (let i = 0; i < n * n; i++) f[i] = 228 + (R() - .5) * 14;
    for (let cy = 0; cy < n; cy += 4) for (let cx = 0; cx < n; cx += 4) { const ox = cx + 1 + R() * 2, oy = cy + 1 + R() * 2; for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) { const r = Math.hypot(x + (ox % 1), y + (oy % 1)); if (r < 1.5) f[at((ox | 0) + x, (oy | 0) + y)] = 176 + r * 22; } }
  } else if (kind === 'paint') {
    for (let i = 0; i < n * n; i++) f[i] = (R() - .5) * 140; blur(f, 3);
    for (let i = 0; i < n * n; i++) f[i] = 206 + f[i] * .6 + (R() - .5) * 8;
  } else {
    for (let i = 0; i < n * n; i++) f[i] = (R() - .5) * 60; blur(f, 1);
    for (let i = 0; i < n * n; i++) f[i] = 236 + f[i] * .5 + (R() < .03 ? -40 : 0);
  }
  const d = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { const c = clamp(f[i], 0, 255); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = c; d[i * 4 + 3] = 255; }
  return dataTex(d, n, false);
}
function envTexture() {
  const w = 64, h = 32, d = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const t = y / (h - 1), q = (y * w + x) * 4;
    const sky = seg(.42, .92, t), band = Math.exp(-Math.pow((t - .62) * 9, 2));
    const pan = Math.pow(Math.max(0, Math.cos((x / w) * Math.PI * 4 + .6)), 6) * seg(.5, .75, t);
    d[q] = clamp(44 + sky * 118 + band * 62 + pan * 90, 0, 255);
    d[q + 1] = clamp(40 + sky * 126 + band * 58 + pan * 90, 0, 255);
    d[q + 2] = clamp(34 + sky * 136 + band * 50 + pan * 86, 0, 255);
    d[q + 3] = 255;
  }
  const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat);
  t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}
function flashTexture() {
  const n = 64, d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const X = (x + .5) / n * 2 - 1, Y = (y + .5) / n * 2 - 1, r = Math.hypot(X, Y), a = Math.atan2(Y, X);
    const spikes = .46 + .54 * Math.pow(Math.abs(Math.cos(a * 3.5 + .4)), 5);
    const v = Math.pow(sat(1 - r / spikes), 1.7) + Math.pow(sat(1 - r * 3.4), 2);
    const q = (y * n + x) * 4, c = clamp(v * 255, 0, 255);
    d[q] = c; d[q + 1] = c * .92; d[q + 2] = c * .72; d[q + 3] = c;
  }
  return dataTex(d, n, true, false);
}
const camoCache = new Map();
function camoTexture(c) {
  const key = c.join('_'); if (camoCache.has(key)) return camoCache.get(key);
  const n = 128, d = new Uint8Array(n * n * 4), rgb = h => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
  const cols = c.map(rgb), id = new Uint8Array(n * n);
  seed = 4242 + (c[0] & 0xffff);
  for (let b = 0; b < 46; b++) {
    const cx = R() * n, cy = R() * n, rx = 7 + R() * 17, ry = 4 + R() * 10, a = R() * 3.14, ca = Math.cos(a), sa = Math.sin(a), l = b % 2 ? 1 : 2, m = Math.ceil(Math.max(rx, ry));
    for (let y = -m; y <= m; y++) for (let x = -m; x <= m; x++) {
      const px = x * ca + y * sa, py = -x * sa + y * ca;
      if (px * px / (rx * rx) + py * py / (ry * ry) < 1) id[((cy + y + n * 2 | 0) % n) * n + ((cx + x + n * 2 | 0) % n)] = l;
    }
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const k = cols[id[y * n + x]], w = ((x + y) % 2 ? .93 : 1.03) - R() * .07, q = (y * n + x) * 4;
    d[q] = clamp(k[0] * w, 0, 255); d[q + 1] = clamp(k[1] * w, 0, 255); d[q + 2] = clamp(k[2] * w, 0, 255); d[q + 3] = 255;
  }
  const t = dataTex(d, n, true); t.repeat.set(2, 3); camoCache.set(key, t); return t;
}

/* ---------- materials (one shared set) ---------- */
function makeMaterials() {
  const env = envTexture(), grain = grainTexture(), wood = woodTexture();
  const std = (color, metalness, roughness, extra) => new THREE.MeshStandardMaterial({ color, metalness, roughness, roughnessMap: grain, envMap: env, envMapIntensity: .95, vertexColors: true, fog: false, ...extra });
  // [armes-1p] each surface reads differently: machined / brushed steel, parkerized parts, baked paint, stippled polymer, oiled wood, rubber (roughness maps only: same program)
  const brushed = surfTexture('brushed'), parker = surfTexture('parker'), stip = surfTexture('stipple'), coat = surfTexture('paint'), rub = surfTexture('rubber');
  return {
    steel: std(0x575a5e, .94, .52, { roughnessMap: brushed }), dark: std(0x222428, .72, .8, { roughnessMap: parker }), paint: std(0x3a3c34, .26, .8, { roughnessMap: coat }),
    poly: std(0x242527, .03, .97, { roughnessMap: stip }), tan: std(0x8f7e5a, .03, .99, { roughnessMap: stip }), wood: std(0x7a4c2c, .04, .66, { map: wood, roughnessMap: coat }),
    brass: std(0xc79a48, .95, .5, { roughnessMap: brushed }), rubber: std(0x151515, 0, 1, { roughnessMap: rub }), red: std(0x96241d, .05, .7, { roughnessMap: coat }),
    nickel: std(0xa4a8aa, .95, .4, { roughnessMap: brushed }), blade: std(0xc4c8ca, 1, .3, { roughnessMap: brushed }), olive: std(0x4c5436, .1, .88, { roughnessMap: coat }),
    glass: new THREE.MeshStandardMaterial({ color: 0x5a7f78, metalness: .2, roughness: .08, transparent: true, opacity: .2, envMap: env, depthWrite: false, fog: false }),
    dot: new THREE.MeshBasicMaterial({ color: 0xff2412, toneMapped: false, fog: false }),
    glove: new THREE.MeshStandardMaterial({ color: 0x2a2620, roughness: .88, metalness: 0, roughnessMap: grain, envMap: env, envMapIntensity: .5, fog: false }),
    gloveTrim: std(0x1a1814, 0, .92, { envMapIntensity: .5 }),       // [poignet] the glove's wrist strap: the glove's colour, darker (set with it in doEquip)
    sleeve: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .95, metalness: 0, envMap: env, envMapIntensity: .35, fog: false }),
    ...extraMaterials(std, dataTex),
  };
}

/* ---------- geometry kit ---------- */
function outline(path, pts, r) {
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
    const la = Math.hypot(a[0] - p[0], a[1] - p[1]) || 1, lb = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1;
    const ra = Math.min(r, la * .45), rb = Math.min(r, lb * .45);
    const ax = p[0] + (a[0] - p[0]) / la * ra, ay = p[1] + (a[1] - p[1]) / la * ra;
    const bx = p[0] + (b[0] - p[0]) / lb * rb, by = p[1] + (b[1] - p[1]) / lb * rb;
    if (i === 0) path.moveTo(ax, ay); else path.lineTo(ax, ay);
    path.quadraticCurveTo(p[0], p[1], bx, by);
  }
  path.closePath();
  return path;
}
function slots(u0, u1, v0, v1, n, lean = .004) {
  const out = [], step = (u1 - u0) / n, w = step * .58;
  for (let i = 0; i < n; i++) { const a = u0 + step * (i + .21); out.push([[a + lean, v1], [a, v0], [a + w, v0], [a + w + lean, v1]]); }
  return out;
}
/* [armes-1p] edge-wear strength [base, random] by material: parkerized and painted edges rub through bright, polymer only scuffs */
const WEAR = { steel: [1.3, .28], nickel: [1.22, .2], blade: [1.2, .16], brass: [1.18, .14], dark: [1.62, .34], paint: [1.46, .3], olive: [1.42, .28], red: [1.3, .2],
  tan: [1.16, .12], poly: [1.24, .14], wood: [1.14, .1], walnut: [1.16, .1], rubber: [1.06, .06], def: [1.3, .2] };
class Kit {
  constructor(mats) { this.m = mats; this.root = new THREE.Group(); this.parts = {}; this.buf = new Map(); this.cur = 'body'; this.part('body'); this.anchors = {}; }
  part(name, pivot = null) {
    if (!this.parts[name]) {
      const g = new THREE.Group(); g.name = name; g.userData.pivot = pivot ? V(pivot[0], pivot[1], pivot[2] || 0) : new THREE.Vector3();
      g.position.copy(g.userData.pivot); g.userData.base = g.position.clone(); this.root.add(g); this.parts[name] = g;
    }
    this.cur = name; return this;
  }
  add(mat, geo, wear = false) {
    const key = this.cur + '|' + mat; if (!this.buf.has(key)) this.buf.set(key, []);
    geo.userData.wear = wear; this.buf.get(key).push(geo); return this;
  }
  ext(mat, pts, w, o = {}) {
    const b = o.b ?? Math.min(.0026, Math.max(.0008, w * .07)), s = outline(new THREE.Shape(), pts, o.r ?? .003);       // [armes-1p] wide parts get a rounder machined edge (was .0011 everywhere)
    if (o.holes) for (const h of o.holes) s.holes.push(outline(new THREE.Path(), h, o.hr ?? .0015));
    const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(.0004, w - 2 * b), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: b >= .0015 ? 2 : 1, curveSegments: o.cs ?? 3, steps: 1 });
    g.translate(0, 0, -(w - 2 * b) / 2); g.rotateY(Math.PI / 2); g.translate(o.x || 0, 0, 0);
    return this.add(mat, g, true);
  }
  cyl(mat, u0, u1, v, r0, r1 = r0, x = 0, seg_ = 14) {
    const g = new THREE.CylinderGeometry(r1, r0, Math.abs(u1 - u0), seg_, 1); g.rotateX(-Math.PI / 2); g.translate(x, v, -(u0 + u1) / 2); return this.add(mat, g);
  }
  tube(mat, u0, u1, v, ro, ri, x = 0, seg_ = 20) {
    const s = new THREE.Shape(); s.absarc(0, 0, ro, 0, Math.PI * 2, false); const h = new THREE.Path(); h.absarc(0, 0, ri, 0, Math.PI * 2, true); s.holes.push(h);
    const g = new THREE.ExtrudeGeometry(s, { depth: Math.abs(u1 - u0), bevelEnabled: false, curveSegments: seg_ }); g.translate(x, v, -Math.max(u0, u1)); return this.add(mat, g);
  }
  box(mat, u, v, lu, hv, wx, x = 0) { const g = new THREE.BoxGeometry(wx, hv, lu); g.translate(x, v, -u); return this.add(mat, g); }
  pin(mat, u, v, r, w, x = 0) { const g = new THREE.CylinderGeometry(r, r, w, 8); g.rotateZ(Math.PI / 2); g.translate(x, v, -u); return this.add(mat, g); }
  disc(mat, u, v, r, x = 0) { const g = new THREE.CircleGeometry(r, 18); g.translate(x, v, -u); return this.add(mat, g); }
  /* [armes-1p] a real cross-rail: dovetailed base, chamfered teeth with the cross-slots between them (same height and spacing as before, so
     every optic and accessory still seats exactly as it did) */
  rail(u0, u1, v, w = .021, mat = 'dark') {
    const h = w / 2, poly = (pts, a, b) => { const s = new THREE.Shape(); pts.forEach((p, i) => (i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1]))); const g = new THREE.ExtrudeGeometry(s, { depth: b - a, bevelEnabled: false, curveSegments: 1 }); g.translate(0, 0, -b); this.add(mat, g, true); return g; };
    poly([[-h * .82, v - .005], [h * .82, v - .005], [h * .82, v - .0034], [h, v - .0019], [h, v - .0007], [h * .9, v], [-h * .9, v], [-h, v - .0007], [-h, v - .0019], [-h * .82, v - .0034]], u0, u1);
    const T = [[-h, v - .0004], [h, v - .0004], [h, v + .0019], [h * .84, v + .0033], [-h * .84, v + .0033], [-h, v + .0019]];
    for (let u = u0 + .004; u < u1 - .002; u += .0098) fp(poly(T, u - .0026, u + .0026));
    return this;
  }
  anchor(name, u, v, x = 0) { const o = new THREE.Object3D(); o.position.copy(V(u, v, x)); this.root.add(o); this.anchors[name] = o; return o; }
  /* the built-in sight goes in its own part ('optic0'), so a mounted optic can replace it */
  sightBegin(u, v) { if (this.noStock) return; this.sightFrom = this.cur; this.sightAt = [u, v]; this.part('optic0'); }
  sightEnd() { if (!this.noStock) this.cur = this.sightFrom; }
  build() {
    for (const [key, list] of this.buf) {
      const [pn, mn] = key.split('|'), part = this.parts[pn], piv = part.userData.pivot, geos = [], WR = WEAR[mn] || WEAR.def;
      for (const src of list) {
        const g = src.index ? src.toNonIndexed() : src, wear = src.userData.wear;
        for (const a of Object.keys(g.attributes)) if (a !== 'position' && a !== 'normal' && a !== 'uv') g.deleteAttribute(a);
        const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, C = new Float32Array(P.count * 3);
        for (let i = 0; i < P.count; i++) {
          const nx = Math.abs(N.getX(i)), ny = Math.abs(N.getY(i)), nz = Math.abs(N.getZ(i));
          if (nx >= ny && nx >= nz) U.setXY(i, P.getZ(i) * 9, P.getY(i) * 9);
          else if (ny >= nz) U.setXY(i, P.getZ(i) * 9, P.getX(i) * 9);
          else U.setXY(i, P.getX(i) * 9, P.getY(i) * 9);
          /* [armes-1p] edge wear on the chamfers of every bevelled part (the normal leans between two axes), lighter or stronger by surface;
             faces turned down are a little darker (what light reaches under a receiver or a handguard), faces turned up catch the light */
          const a = Math.max(nx, ny, nz), b = nx + ny + nz - a - Math.min(nx, ny, nz), edge = wear && a < .97 && b > .2;
          const sy = N.getY(i), shade = sy < -.55 ? .84 : sy > .8 ? 1.04 : 1;
          const c = (edge ? WR[0] + R() * WR[1] : .94 + R() * .08) * shade; C[i * 3] = C[i * 3 + 1] = C[i * 3 + 2] = c;
        }
        g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.translate(-piv.x, -piv.y, -piv.z); geos.push(g);
      }
      const merged = mergeGeometries(geos, false); for (const g of geos) g.dispose();
      const mesh = new THREE.Mesh(merged, this.m[mn]); mesh.frustumCulled = false; mesh.renderOrder = mn === 'glass' ? 3 : 1; part.add(mesh);
    }
    this.buf.clear();
    this.root.traverse(o => { o.frustumCulled = false; });
    return this;
  }
}

/* ---------- [armes-1p] detail kit ----------
   Small machined parts made from plain geometry through k.add / k.ext, so any Kit reader (weaponPrims) gets them like the rest.
   Parts too small to matter beyond arm's length carry geo.userData.fpOnly = true: a third-person pipeline may skip them. */
const fp = g => { g.userData.fpOnly = true; return g; };
/** a profile in the (x, v) plane run along the bore from u0 to u1 (rails, ribs, bridges, slide flats) */
function runU(k, mat, pts, u0, u1, o = {}) {
  const b = o.b ?? 0, s = outline(new THREE.Shape(), pts, o.r ?? .0006);
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(.0003, u1 - u0 - 2 * b), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 1, curveSegments: o.cs ?? 2, steps: 1 });
  g.translate(o.x || 0, 0, -(u1 - b)); if (o.fp) fp(g); return k.add(mat, g, o.wear ?? true);
}
/** a cylinder across the weapon (axis x), centred on x: pins, buttons, hubs */
function xcyl(k, mat, u, v, x, r, len, seg = 12, small = true) { const g = new THREE.CylinderGeometry(r, r, len, seg); g.rotateZ(Math.PI / 2); g.translate(x, v, -u); if (small) fp(g); return k.add(mat, g); }
/** screw head on a side face (s = +1 faces right, -1 left): slotted, or hex socket */
function screw(k, u, v, x, r = .0026, s = Math.sign(x) || 1, o = {}) {
  const h = o.h ?? .0011, hd = new THREE.CylinderGeometry(r * .94, r, h, o.seg ?? 12); hd.rotateZ(-s * Math.PI / 2); hd.translate(x + s * h / 2, v, -u); k.add(o.mat || 'steel', fp(hd));
  if (o.hex) xcyl(k, 'rubber', u, v, x + s * (h + .0001), r * .48, .0004, 6);
  else { const sl = new THREE.BoxGeometry(.0005, r * .36, r * 1.7); sl.rotateX(o.a ?? .5); sl.translate(x + s * (h + .00005), v, -u); k.add('rubber', fp(sl)); }
}
/** screw head on a top face, hex socket */
function screwUp(k, u, v, x, r = .0023, mat = 'steel') {
  const hd = new THREE.CylinderGeometry(r * .94, r, .001, 12); hd.translate(x, v + .0005, -u); k.add(mat, fp(hd));
  const c = new THREE.CylinderGeometry(r * .48, r * .48, .0004, 6); c.translate(x, v + .0011, -u); k.add('rubber', fp(c));
}
/** pin through a part of width w: a steel rod a hair wider, so a head shows on both faces */
function pinX(k, u, v, w, r = .0026) { xcyl(k, 'steel', u, v, 0, r, w + .0012, 10); }
/** knurled wheel or knob: a star section along an axis ('u' bore, 'v' up, 'x' across), n ridges */
function knurl(k, mat, u, v, x, r, len, n = 24, d = .0007, axis = 'v', hole = 0) {       // hole: inner radius of a ring (an eyepiece, a collar the eye looks through)
  const s = new THREE.Shape(); for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * Math.PI * 2, rr = i % 2 ? r - d : r; if (i) s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); else s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  if (hole > 0) { const h = new THREE.Path(), m = Math.max(16, n); for (let i = 0; i <= m; i++) { const a = -i / m * Math.PI * 2; if (i) h.lineTo(Math.cos(a) * hole, Math.sin(a) * hole); else h.moveTo(hole, 0); } s.holes.push(h); }       // straight segments: with curveSegments 1 an arc would collapse to a line
  const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false, curveSegments: 1 }); g.translate(0, 0, -len / 2);
  if (axis === 'v') g.rotateX(-Math.PI / 2); else if (axis === 'x') g.rotateY(Math.PI / 2);
  g.translate(x, v, -u); return k.add(mat, fp(g));
}
/** coil spring along the bore: R coil radius, r wire radius */
function coil(k, mat, u0, u1, v, R, r, turns, x = 0) {
  const N = Math.max(12, Math.round(turns * 10)), pts = [];
  for (let i = 0; i <= N; i++) { const t = i / N, a = t * turns * Math.PI * 2; pts.push(new THREE.Vector3(x + Math.cos(a) * R, v + Math.sin(a) * R, -(u0 + (u1 - u0) * t))); }
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), N, r, 5, false); return k.add(mat, fp(g));
}
/** side sling loop: a plate and a hanging ring (s = -1 left, 1 right) */
function slingLoop(k, u, v, x, s = -1, mat = 'dark') {
  k.box(mat, u, v, .018, .009, .003, x + s * .0015);
  const t = new THREE.TorusGeometry(.0078, .0017, 6, 16, Math.PI * 1.25); t.rotateZ(-Math.PI * .125 - Math.PI / 2); t.rotateY(Math.PI / 2); t.translate(x + s * .0038, v - .002, -u); k.add('steel', fp(t));
}
/** QD sling socket on a side face: raised ring, dark hole, the plunger */
function qd(k, u, v, x, s = Math.sign(x) || 1) {
  const t = new THREE.TorusGeometry(.0052, .0014, 6, 16); t.rotateY(Math.PI / 2); t.translate(x + s * .0006, v, -u); k.add('steel', fp(t));
  xcyl(k, 'rubber', u, v, x + s * .0002, .0042, .0008, 14); xcyl(k, 'steel', u, v + .0024, x + s * .0006, .0011, .0012, 8);
}
/** fire selector: a hub and a lever (s = -1 left side; s = 1 the short ambidextrous one), with two engraved marks */
function selector(k, u, v, x, s = -1, ang = -.35) {
  xcyl(k, 'steel', u, v, x + s * .001, .0046, .002, 14);
  const L = s < 0 ? .015 : .009, c = Math.cos(ang), sn = Math.sin(ang);
  const pts = [[-.002, -.0026], [L, -.0017], [L + .0022, 0], [L, .0017], [-.002, .0026]].map(p => [u + p[0] * c - p[1] * sn, v + p[0] * sn + p[1] * c]);
  k.ext('steel', pts, .0016, { x: x + s * .0028, r: .0012, b: .0004 });
  if (s < 0) { k.box('nickel', u + .011, v + .006, .0016, .0016, .0004, x + s * .0002); k.box('red', u + .002, v + .011, .0016, .0016, .0004, x + s * .0002); }
}
/** magazine release: a round button in a raised fence (right side) */
function magButton(k, u, v, x, r = .0042) {
  xcyl(k, 'dark', u, v, x + .0012, r, .0024, 16);
  for (const dv of [-1, 1]) k.box('dark', u, v + dv * (r + .0016), r * 2.6, .0018, .0022, x + .0011);
}
/** a frame round an opening on a side face (ejection port, windows) */
function frameX(k, mat, u0, u1, v0, v1, x, t = .0016, o = {}) {
  const P = [[u0 - t, v0 - t], [u1 + t, v0 - t], [u1 + t, v1 + t], [u0 - t, v1 + t]], H = [[u0, v0], [u0, v1], [u1, v1], [u1, v0]];
  k.ext(mat, P, o.w ?? .0012, { x, holes: [H], r: o.r ?? .0016, hr: .0008, b: .0003 });
}
/** rubberised panel on both faces of a grip: the grip outline drawn smaller about its centre, a hair proud */
function gripPanels(k, pts, w, mat = 'rubber', sh = .86) {
  let cu = 0, cv = 0; for (const p of pts) { cu += p[0]; cv += p[1]; } cu /= pts.length; cv /= pts.length;
  const inner = pts.map(p => [cu + (p[0] - cu) * sh, cv + (p[1] - cv) * sh]);
  for (const s of [-1, 1]) k.ext(mat, inner, .0012, { x: s * (w / 2 + .0002), r: .005, b: .0003 });
}

/* shared small assemblies */
/* [armes-1p] trigger group: a real guard loop with a rear tang, a curved trigger shoe with its pivot, and (o.w = receiver width) the pins
   through the receiver, the selector on the left, the magazine button on the right. o.kind: 'rifle' (default when o.w is given), 'pistol', 'none' */
function triggerGroup(k, u, v, frame = 'poly', o = {}) {
  k.ext(frame, [[u + .036, v], [u + .036, v - .006], [u + .026, v - .029], [u - .024, v - .031], [u - .03, v - .024], [u - .024, v - .021], [u + .018, v - .022], [u + .028, v - .004]], .010, { r: .004, b: .0007 });
  k.ext('steel', [[u + .0035, v + .002], [u + .0085, v - .006], [u + .0082, v - .0135], [u + .0058, v - .0195], [u + .0012, v - .0215], [u - .0004, v - .0202], [u + .0024, v - .0145], [u + .0028, v - .0075], [u - .0024, v + .002]], .0058, { r: .0016, b: .0004 });
  for (let i = 0; i < 3; i++) k.box('dark', u + .0076 - i * .0007, v - .0085 - i * .0035, .0007, .0012, .0062);
  screw(k, u - .026, v - .0265, -.005, .0018, -1, { hex: true }); screw(k, u - .026, v - .0265, .005, .0018, 1, { hex: true });
  if (o.w && o.kind === 'pistol') {       // slide stop with a serrated pad above the trigger, magazine release behind the guard (left side)
    const x = -o.w / 2;
    k.ext('steel', [[u - .02, v + .0148], [u + .018, v + .0148], [u + .021, v + .0122], [u + .018, v + .0088], [u + .008, v + .0082], [u - .02, v + .0104]], .0016, { x: x - .0008, r: .0012, b: .0003 });
    for (let i = 0; i < 4; i++) k.box('dark', u - .014 + i * .0026, v + .0118, .0008, .003, .0004, x - .0017);
    xcyl(k, 'dark', u - .026, v - .004, x - .0006, .0034, .0024, 14); xcyl(k, 'steel', u + .013, v + .012, -x + .0004, .0022, .001, 10);
  } else if (o.w) {
    pinX(k, u + .005, v + .007, o.w, .0022); pinX(k, u - .022, v + .008, o.w, .0022);
    if (o.kind !== 'none') { const sv = o.sv ?? .016; selector(k, u - .024, v + sv, -o.w / 2, -1); selector(k, u - .024, v + sv, o.w / 2, 1); }
    if (o.mag !== false) magButton(k, u + (o.mu ?? .029), v + (o.mv ?? .011), o.w / 2);
  }
}
function reflex(k, u, v, base = 'dark') {
  k.sightBegin(u, v);
  k.ext(base, [[u - .034, v], [u + .036, v], [u + .03, v + .012], [u + .018, v + .016], [u - .022, v + .016], [u - .03, v + .012]], .03, { r: .004 });
  k.box('dark', u, v + .003, .05, .006, .036);
  k.pin('steel', u + .018, v + .003, .0025, .04); k.pin('steel', u - .018, v + .003, .0025, .04);
  k.tube('dark', u - .018, u + .022, v + .034, .0225, .0195, 0, 22);
  k.box('dark', u + .002, v + .016, .03, .008, .024);
  k.cyl('dark', u - .006, u + .014, v + .059, .005, .005, .0, 10);
  k.cyl('steel', u - .004, u + .006, v + .034, .0045, .0045, .0255, 10);
  k.disc('glass', u + .012, v + .034, .0196);
  k.disc('dot', u + .011, v + .034, .00085);
  k.anchor('sight', u + .011, v + .034);
  // [armes-1p] knurled caps on the battery tube and the windage knob, a lip on the hood, brightness buttons, the mount's throw lever and screw
  knurl(k, 'dark', u - .0075, v + .059, 0, .0054, .003, 18, .0005, 'u'); knurl(k, 'dark', u + .0155, v + .059, 0, .0054, .003, 18, .0005, 'u');
  knurl(k, 'dark', u + .001, v + .034, .0272, .0052, .0036, 16, .0005, 'x'); k.box('nickel', u + .001, v + .0392, .0006, .0012, .0004, .0291);
  k.tube('dark', u + .0205, u + .0235, v + .034, .0236, .0196, 0, 22);
  for (const du of [-.026, -.017]) k.box('rubber', u + du, v + .0125, .006, .004, .0012, -.0155);
  k.ext('steel', [[u - .02, v + .001], [u + .006, v + .0002], [u + .009, v + .004], [u + .006, v + .0062], [u - .02, v + .0056]], .0022, { x: -.0195, r: .0016, b: .0004 });
  xcyl(k, 'steel', u - .018, v + .003, -.0195, .0032, .004, 12); screw(k, u + .018, v + .003, .0186, .0024, 1, { hex: true });
  k.sightEnd();
}
/* [armes-1p] muzzle brake with real side ports: a threaded collar, three baffles joined by a top and a bottom bridge, the bore seen through */
function brake(k, u, r = .0125, len = .058, v = 0) {
  const p0 = u + len * .3, n = 3, step = (u + len - p0) / n;
  k.cyl('dark', u, p0, v, r, r, 0, 14);
  for (const s of [-1, 1]) runU(k, 'dark', [[s * r * .985, v - r * .45], [s * r * 1.02, v - r * .45], [s * r * 1.02, v + r * .45], [s * r * .985, v + r * .45]], u + .003, p0 - .003, { fp: true });       // wrench flats
  for (let i = 0; i < n; i++) { const a = p0 + step * i + step * .48; k.tube('dark', a, a + step * .52, v, r, r * .52, 0, 14); }
  for (const s of [-1, 1]) runU(k, 'dark', [[-r * .58, v + s * r * .74], [r * .58, v + s * r * .74], [r * .5, v + s * r * .99], [-r * .5, v + s * r * .99]], p0, u + len, { r: .0008 });
  k.tube('rubber', p0, u + len, v, r * .54, r * .44, 0, 12);
  k.tube('steel', u + len, u + len + .003, v, r, r * .5, 0, 14);
}

/* ---------- 1. Sentinelle P9: angular compact service pistol ---------- */
function buildP9(k) {
  k.ext('poly', [[-.071, -.012], [.101, -.012], [.101, -.021], [.066, -.027], [.036, -.029], [-.004, -.031], [-.03, -.03], [-.071, -.027]], .0275);
  k.ext('poly', [[-.075, -.023], [-.006, -.028], [-.009, -.044], [-.018, -.052], [-.011, -.061], [-.021, -.07], [-.015, -.08], [-.026, -.09], [-.022, -.102], [-.032, -.124], [-.083, -.122], [-.089, -.083], [-.082, -.046]], .0295, { r: .004 });
  gripPanels(k, [[-.072, -.036], [-.017, -.037], [-.021, -.07], [-.03, -.112], [-.077, -.112], [-.081, -.08]], .0295, 'rubber', 1);       // [armes-1p] stippled panels
  triggerGroup(k, .021, -.027);
  k.box('dark', .079, -.026, .036, .004, .018); for (let i = 0; i < 3; i++) k.box('rubber', .068 + i * .011, -.0262, .0036, .0044, .0184);
  k.pin('steel', .034, -.019, .003, .029); k.pin('steel', -.046, -.018, .0028, .029);
  k.box('steel', -.012, -.016, .018, .006, .0295, .0);
  // [armes-1p] controls on the left: slide stop with its serrated pad, magazine release, takedown lever; the guide rod's tip under the muzzle
  k.ext('steel', [[.0, -.0128], [.04, -.0128], [.043, -.0152], [.04, -.0188], [.03, -.0194], [.0, -.0172]], .0016, { x: -.0146, r: .0012, b: .0003 });
  for (let i = 0; i < 4; i++) k.box('dark', .006 + i * .0026, -.0166, .0008, .003, .0004, -.0155);
  xcyl(k, 'dark', -.0045, -.0318, -.0148, .0036, .0024, 14); k.box('dark', .052, -.0168, .008, .0034, .0016, -.0146);
  k.cyl('steel', .104, .1136, -.0058, .0032, .0032, 0, 10);
  k.part('slide');
  frameX(k, 'dark', -.004, .04, .0045, .0225, .0133, .0012); k.ext('dark', [[-.013, .011], [-.004, .011], [-.004, .0145], [-.013, .0145]], .001, { x: .0134, r: .0006, b: .0002 });
  for (const x of [-.0066, .0066]) k.box('nickel', -.0637, .0302, .0004, .0016, .0016, x);
  k.ext('steel', [[-.076, -.012], [.106, -.012], [.112, -.006], [.112, .014], [.102, .0235], [-.058, .0255], [-.076, .018]], .0262, { r: .003 });
  k.box('rubber', .018, .0135, .044, .018, .004, .0118);
  k.box('dark', .019, .004, .040, .002, .0275);
  for (let i = 0; i < 8; i++) k.box('dark', -.067 + i * .0058, .004, .0024, .029, .0272);
  for (let i = 0; i < 4; i++) k.box('dark', .086 + i * .0055, .004, .0022, .022, .0272);
  k.box('dark', .095, .0285, .009, .007, .004); k.box('dot', .0912, .0325, .0012, .0022, .0022);
  k.box('dark', -.058, .029, .011, .0075, .0065, -.0065); k.box('dark', -.058, .029, .011, .0075, .0065, .0065);
  k.box('dark', -.058, .0245, .012, .003, .022);
  k.cyl('dark', .104, .1135, .001, .0072, .0072, 0, 12); k.cyl('rubber', .1125, .1137, .001, .0048, .0048, 0, 10);
  k.anchor('sight', .0912, .0325);
  k.part('mag');
  k.ext('steel', [[-.012, -.03], [-.06, -.03], [-.08, -.124], [-.034, -.127]], .019, { r: .002 });
  k.ext('poly', [[-.03, -.123], [-.087, -.12], [-.09, -.132], [-.031, -.135]], .029, { r: .003 });
  k.anchor('muzzle', .114, .001); k.anchor('eject', .018, .018, .012);
  return { grip: [-.05, -.075, .24], support: [-.052, -.094], mag: [-.058, -.112], rack: [-.055, .014] };
}

/* ---------- 2. Faucon AR-7: angular carbine with faceted monolithic upper ---------- */
function buildAR(k) {
  const h = slots(.135, .385, .002, .019, 10);
  k.ext('paint', [[-.132, -.012], [.112, -.012], [.122, -.004], [.122, .026], [.112, .031], [-.102, .031], [-.132, .023]], .041, { r: .004 });
  k.ext('paint', [[-.126, -.012], [.114, -.012], [.106, -.044], [.062, -.051], [.046, -.04], [-.03, -.04], [-.056, -.056], [-.102, -.05], [-.126, -.031]], .036, { r: .004 });
  k.ext('dark', [[.112, -.012], [.112, -.036], [.066, -.044], [.056, -.034], [.056, -.012]], .0375, { r: .002, b: .0005 });
  k.ext('paint', [[.108, -.017], [.41, -.017], [.418, -.009], [.418, .023], [.41, .03], [.108, .03]], .043, { holes: h, r: .004 });
  k.ext('dark', [[.13, -.017], [.40, -.017], [.40, -.024], [.13, -.024]], .03, { r: .002 });
  for (let i = 0; i < 7; i++) k.box('rubber', .165 + i * .034, -.0265, .018, .004, .03);
  k.rail(-.126, .405, .037);
  k.cyl('steel', .10, .49, .004, .0088, .0078);
  k.cyl('steel', .392, .432, .004, .0138, .0138, 0, 10); k.box('dark', .412, .0185, .018, .016, .018);
  k.cyl('steel', .12, .40, .019, .0035, .0035, 0, 6);
  brake(k, .486);
  k.ext('poly', [[-.056, -.04], [-.012, -.04], [-.004, -.052], [-.014, -.062], [-.009, -.072], [-.02, -.084], [-.015, -.096], [-.028, -.128], [-.036, -.14], [-.08, -.136], [-.082, -.122], [-.066, -.07]], .032, { r: .004 });
  gripPanels(k, [[-.05, -.054], [-.022, -.054], [-.024, -.09], [-.036, -.124], [-.074, -.124], [-.07, -.08]], .032, 'rubber', 1);
  k.ext('rubber', [[-.034, -.134], [-.08, -.13], [-.082, -.138], [-.036, -.142]], .033, { r: .002, b: .0003 });
  triggerGroup(k, .015, -.04, 'poly', { w: .036 });
  k.box('rubber', .004, .012, .058, .022, .002, .0208);
  k.pin('steel', -.094, -.024, .0034, .037); k.pin('steel', .097, -.03, .0034, .037);
  k.box('steel', -.04, -.024, .022, .007, .0375);
  // [armes-1p] upper: framed ejection port with its open dust cover, brass deflector, forward assist; lower: bolt catch; gas block screws; handguard screws and QD
  frameX(k, 'dark', -.025, .033, .001, .023, .0212, .0016);
  runU(k, 'paint', [[.0212, .0002], [.0228, .0002], [.03, -.0122], [.0286, -.0128]], -.024, .032, { r: .0004, fp: true });
  k.ext('paint', [[-.044, .006], [-.03, .006], [-.027, .022], [-.034, .028], [-.044, .028]], .005, { x: .022, r: .002, b: .0006 });
  xcyl(k, 'paint', -.06, .016, .025, .0062, .008, 16, false); knurl(k, 'dark', -.06, .016, .0302, .0058, .0028, 14, .0006, 'x');
  k.ext('steel', [[.03, -.016], [.05, -.0165], [.053, -.0215], [.048, -.026], [.033, -.024]], .0018, { x: -.0189, r: .0014, b: .0004 }); xcyl(k, 'steel', .036, -.019, -.0192, .0022, .0016, 10);
  screwUp(k, .405, .0265, 0, .0022); screwUp(k, .419, .0265, 0, .0022);
  for (const s of [-1, 1]) { screw(k, .125, .006, s * .0215, .0022, s, { hex: true }); screw(k, .4, .006, s * .0215, .0022, s, { hex: true }); }
  qd(k, .372, .0, -.0215, -1);
  k.cyl('dark', -.31, -.13, .006, .0145, .0145);
  knurl(k, 'dark', -.137, .006, 0, .0172, .006, 8, .0028, 'u');
  k.ext('tan', [[-.15, .025], [-.145, -.002], [-.195, -.026], [-.262, -.07], [-.328, -.082], [-.335, .036], [-.27, .04], [-.24, .012], [-.18, .012]], .036, { r: .006, holes: [[[-.21, -.008], [-.25, -.036], [-.292, -.05], [-.296, .01], [-.25, .004]]], hr: .005 });
  k.ext('dark', [[-.162, -.0105], [-.19, -.0242], [-.191, -.0284], [-.164, -.0148]], .006, { r: .0012, b: .0004 });
  for (const s of [-1, 1]) qd(k, -.318, -.064, s * .018, s);
  k.ext('rubber', [[-.333, .038], [-.345, .042], [-.348, -.083], [-.33, -.084]], .04, { r: .004 });
  for (let i = 0; i < 7; i++) { const pv = .03 - i * .0165; k.box('dark', -.345 - (.042 - pv) / .125 * .003 - .0003, pv, .0016, .0022, .0405); }       // ribs on the pad's face
  reflex(k, .025, .0405);
  k.part('mag', [.05, -.04]);
  k.ext('poly', [[.094, -.03], [.036, -.03], [.024, -.09], [.002, -.156], [.056, -.172], [.074, -.116], [.088, -.07]], .024, { r: .005 });
  for (let i = 0; i < 5; i++) { const t = i / 4; k.ext('dark', [[mix(.09, .072, t), mix(-.058, -.118, t)], [mix(.031, .012, t), mix(-.058, -.123, t)], [mix(.03, .011, t), mix(-.062, -.127, t)], [mix(.089, .071, t), mix(-.062, -.122, t)]], .0245, { r: .001, b: 0 }); }
  k.ext('dark', [[.06, -.168], [-.002, -.152], [-.004, -.163], [.058, -.181]], .029, { r: .003 });
  k.box('brass', .064, -.031, .05, .006, .010);
  k.part('bolt');
  k.box('steel', .004, .012, .05, .017, .004, .0202); k.box('dark', .018, .012, .012, .012, .0044, .0204);
  k.part('handle');
  k.box('dark', -.128, .028, .032, .008, .022); k.box('steel', -.145, .028, .008, .009, .044);
  k.anchor('muzzle', .55, .004); k.anchor('eject', .004, .014, .02);
  return { grip: [-.042, -.088, .3], support: [.27, -.022], mag: [.04, -.122], charge: [-.14, .03], handle: .074 };
}

/* ---------- 3. Vipère K-4: compact tube-receiver SMG with skeleton stock ---------- */
function buildSMG(k) {
  k.ext('paint', [[-.102, -.018], [.128, -.018], [.138, -.008], [.138, .026], [.122, .032], [-.09, .032], [-.104, .022]], .037, { r: .006 });
  k.ext('poly', [[-.088, -.018], [.128, -.018], [.122, -.038], [.06, -.042], [.052, -.034], [-.03, -.034], [-.05, -.046], [-.088, -.04]], .034, { r: .004 });
  k.ext('poly', [[.128, -.018], [.262, -.018], [.268, -.008], [.268, .026], [.258, .032], [.128, .032]], .039, { holes: slots(.146, .252, .004, .021, 6), r: .004 });
  k.rail(-.09, .262, .038);
  k.rail(.15, .258, -.022, .018);
  k.cyl('steel', .12, .325, .007, .0075);
  muz(k, .264, .007, .0125, .06, 'comp');       // [armes-1p] a ported compensator (was a plain sleeve with painted rings)
  k.ext('poly', [[-.05, -.034], [-.01, -.034], [-.002, -.048], [-.012, -.06], [-.006, -.07], [-.016, -.082], [-.012, -.094], [-.024, -.122], [-.032, -.132], [-.072, -.128], [-.074, -.116], [-.06, -.066]], .031, { r: .004 });
  gripPanels(k, [[-.046, -.048], [-.018, -.048], [-.02, -.09], [-.03, -.118], [-.066, -.118], [-.064, -.08]], .031, 'rubber', 1);
  triggerGroup(k, .018, -.034, 'poly', { w: .034 });
  k.box('rubber', .012, .014, .05, .019, .002, .019);
  frameX(k, 'dark', -.013, .037, .0045, .0235, .0192, .0015);
  k.ext('dark', [[-.1, .018], [-.1, -.012], [-.116, -.012], [-.116, .018]], .03, { r: .002 });
  k.ext('steel', [[-.112, .018], [-.27, .012], [-.276, -.058], [-.262, -.06], [-.258, -.003], [-.112, .004]], .012, { x: .012, r: .004 });
  k.ext('steel', [[-.112, .018], [-.27, .012], [-.276, -.058], [-.262, -.06], [-.258, -.003], [-.112, .004]], .012, { x: -.012, r: .004 });
  k.ext('rubber', [[-.268, .016], [-.286, .018], [-.288, -.064], [-.27, -.064]], .038, { r: .004 });
  k.pin('steel', -.112, .011, .004, .042);
  for (const s of [-1, 1]) { screw(k, -.272, .006, s * .0182, .0017, s, { hex: true }); screw(k, -.278, -.054, s * .0182, .0017, s, { hex: true }); }
  k.ext('steel', [[-.104, .02], [-.098, .02], [-.098, .029], [-.104, .031]], .012, { r: .0015, b: .0004 });       // stock hinge latch
  for (const s of [-1, 1]) screw(k, .2, .012, s * .0195, .002, s, { hex: true });
  qd(k, .24, .004, -.0195, -1);
  // foregrip
  k.ext('poly', [[.205, -.024], [.176, -.024], [.168, -.044], [.172, -.098], [.18, -.108], [.206, -.108], [.214, -.098], [.212, -.04]], .03, { r: .005 });
  for (let i = 0; i < 6; i++) k.box('rubber', .191, -.052 - i * .009, .046, .0035, .031);
  k.ext('rubber', [[.208, -.106], [.172, -.106], [.17, -.112], [.21, -.112]], .032, { r: .002, b: .0003 });
  reflex(k, .03, .0415);
  k.part('mag', [.09, -.034]);
  k.ext('steel', [[.116, -.026], [.067, -.026], [.06, -.2], [.108, -.203]], .021, { r: .003 });
  for (let i = 0; i < 6; i++) { const rv = -.058 - i * .023, bu = .067 - (-.026 - rv) / .174 * .007 + .001, fu = .116 - (-.026 - rv) / .177 * .008 - .001; k.ext('dark', [[bu, rv - .0012], [fu, rv - .0012], [fu, rv + .0012], [bu, rv + .0012]], .0218, { r: .0006, b: .0002 }); }
  for (let i = 0; i < 3; i++) xcyl(k, 'rubber', .071 - i * .002, -.09 - i * .03, -.0106, .0017, .0006, 10);
  k.ext('poly', [[.056, -.198], [.112, -.2], [.114, -.214], [.054, -.212]], .027, { r: .003 });
  k.cyl('brass', .076, .1, -.027, .0042, .0042, 0, 10); k.cyl('brass', .1, .108, -.027, .0042, .0018, 0, 10);
  for (const s of [-1, 1]) k.box('steel', .088, -.0285, .034, .0014, .0012, s * .0098);
  k.part('bolt');
  k.ext('steel', [[-.01, .0072], [.034, .0072], [.034, .0213], [-.01, .0213]], .004, { x: .0175, r: .002, b: .0004 }); k.box('dark', .03, .021, .012, .008, .03, .018); k.box('dark', .028, .0175, .006, .0022, .0044, .0182);
  k.part('handle');
  k.ext('steel', [[.087, .013], [.101, .013], [.1, .021], [.088, .021]], .03, { x: -.031, r: .002, b: .0004 });
  knurl(k, 'dark', .094, .017, -.05, .0058, .009, 16, .0006, 'x'); xcyl(k, 'dark', .094, .017, -.0552, .005, .0012, 16);
  k.anchor('muzzle', .328, .007); k.anchor('eject', .012, .015, .02);
  return { grip: [-.037, -.082, .3], support: [.19, -.071], fore: true, mag: [.086, -.13], charge: [.094, .018], handle: .056, sideCharge: true };
}

/* ---------- 4. Marteau 12: steel receiver, wood furniture, tube magazine ---------- */
function buildSG(k) {
  k.ext('steel', [[-.13, -.04], [.1, -.04], [.112, -.024], [.112, .017], [.094, .026], [-.092, .029], [-.13, .012]], .044, { r: .005 });
  k.box('dark', .008, .007, .074, .024, .002, .0224);
  k.box('dark', .018, -.039, .1, .004, .026);
  triggerGroup(k, -.012, -.04, 'dark', { w: .044, kind: 'none', mag: false });
  // [armes-1p] port frame, cross-bolt safety behind the trigger, action release, the shell elevator in the loading port, mount screws on top, engraved panel lines
  frameX(k, 'dark', -.029, .045, -.005, .019, .0226, .0016);
  xcyl(k, 'steel', -.044, -.033, 0, .0031, .0476, 14, false); xcyl(k, 'red', -.044, -.033, .0239, .0026, .0006, 14);
  k.ext('steel', [[-.03, -.031], [-.018, -.031], [-.016, -.036], [-.03, -.036]], .0018, { x: -.0228, r: .0012, b: .0004 });
  k.box('steel', .018, -.036, .08, .002, .018); for (const u of [.0, .036]) xcyl(k, 'steel', u, -.034, 0, .0018, .0262, 8);
  for (const u of [-.06, -.03, .02, .05]) screwUp(k, u, .0265 + (.094 - u) / .186 * .003, 0, .0022);
  for (const s of [-1, 1]) k.ext('dark', [[-.112, -.03], [.086, -.03], [.086, -.0285], [-.112, -.0285]], .0006, { x: s * .0222, r: .0003, b: 0 });
  xcyl(k, 'steel', -.08, -.018, 0, .0042, .0458, 14, false); xcyl(k, 'steel', .074, -.022, 0, .0042, .0458, 14, false);
  k.pin('steel', -.08, -.018, .0035, .046); k.pin('steel', .074, -.022, .0035, .046);
  k.cyl('steel', .10, .62, .009, .0118, .0108, 0, 16);
  k.cyl('dark', .10, .535, -.0205, .0132, .0132, 0, 14);
  k.cyl('steel', .535, .55, -.0205, .0142, .0142, 0, 14); k.box('dark', .526, -.005, .015, .025, .012);
  k.box('dark', .36, .0225, .47, .0028, .008);
  for (let i = 0; i < 16; i++) k.box('rubber', .14 + i * .029, .0225, .014, .0032, .0084);
  k.cyl('dark', .612, .632, .009, .0128, .0128, 0, 16);
  k.cyl('brass', .603, .608, .0265, .0022, .0022, 0, 8); k.box('steel', .605, .0225, .014, .005, .004);
  k.box('dot', .603, .0288, .002, .0028, .0028);
  k.box('dark', -.061, .0205, .042, .006, .026);
  for (const x of [-.0125, .0125]) k.ext('dark', [[-.078, .03], [-.044, .03], [-.05, .041], [-.056, .046], [-.07, .046]], .005, { r: .002, b: .0006, x });
  // ghost-ring rear sight, centred on the bead line
  k.tube('dark', -.066, -.058, .0288, .0088, .0052, 0, 16);
  // [visée] the comb drops below the line of sight like a field stock (5 cm at the heel); it rose to the sight line under the eye, a full-width wedge when aiming
  k.ext('wood', [[-.128, .026], [-.128, -.036], [-.095, -.044], [-.075, -.052], [-.085, -.074], [-.102, -.112], [-.145, -.116], [-.152, -.094], [-.156, -.06], [-.25, -.092], [-.395, -.118], [-.402, -.022], [-.33, -.018], [-.24, -.008], [-.175, .01]], .04, { r: .007 });
  for (let i = 0; i < 6; i++) k.box('dark', -.104 - i * .002, -.078 - i * .0062, .03, .0018, .0405);
  k.ext('rubber', [[-.401, -.02], [-.416, -.016], [-.42, -.12], [-.397, -.121]], .043, { r: .005 });
  // [armes-1p] knurled magazine cap with its sling swivel, a barrel band, the stock's swivel stud and the pad's ribs
  knurl(k, 'steel', .5425, -.0205, 0, .0146, .015, 22, .0008, 'u'); k.cyl('steel', .55, .556, -.0205, .0118, .0088, 0, 14);
  { const t = new THREE.TorusGeometry(.0085, .0017, 6, 16); t.rotateY(Math.PI / 2); t.translate(0, -.044, -.546); k.add('steel', fp(t)); k.box('steel', .546, -.035, .006, .006, .004); }
  { const st = new THREE.CylinderGeometry(.0026, .0028, .006, 10); st.translate(0, -.1075, .33); k.add('steel', fp(st)); const t = new THREE.TorusGeometry(.0085, .0018, 6, 16); t.rotateY(Math.PI / 2); t.translate(0, -.1185, .33); k.add('steel', fp(t)); }
  for (let i = 0; i < 8; i++) { const pv = -.024 - i * .0124; k.box('dark', -.416 - (-.016 - pv) / .104 * .004 - .0003, pv, .0016, .0022, .0435); }
  k.anchor('sight', .603, .0288);
  k.part('pump');
  { // [armes-1p] a round forend turned on the magazine tube, with nine real grooves for the fingers (was a slab with painted bands)
    const prof = [[0, .0168], [.003, .0206], [.01, .0234]];
    for (let i = 0; i < 9; i++) { const c = .031 + i * .017; prof.push([c - .0034, .0234], [c - .0022, .0213], [c + .0022, .0213], [c + .0034, .0234]); }
    prof.push([.182, .0234], [.189, .0206], [.192, .0168]);
    const g = new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(p[1], p[0])), 26); g.rotateX(-Math.PI / 2); g.scale(1.06, .94, 1); g.translate(0, -.0245, -.204); k.add('wood', g);
    k.tube('dark', .2035, .2045, -.0245, .0172, .0136, 0, 18);
  }
  k.box('steel', .19, -.012, .03, .006, .006, .0145); k.box('steel', .19, -.012, .03, .006, .006, -.0145);
  k.part('bolt');
  k.box('steel', .01, .008, .05, .018, .004, .0214);
  k.anchor('muzzle', .634, .009); k.anchor('eject', .012, .012, .023);
  return { grip: [-.118, -.078, 0], support: [.30, -.025], wide: true, shell: [.03, -.052] };       // [poignet v2] rake .34 -> 0: aiming, the hand sits just under the eye; its cuff and sleeve rose into the near plane
}

/* ---------- 5. Titan M-60R: belt-fed with top cover, finned shroud and box ---------- */
function buildLMG(k) {
  k.ext('paint', [[-.16, -.046], [.15, -.046], [.168, -.028], [.168, .021], [.15, .029], [-.14, .029], [-.16, .016]], .058, { r: .006 });
  k.box('dark', .03, .004, .15, .024, .002, .0294);
  for (let i = 0; i < 5; i++) k.pin('steel', -.12 + i * .058, -.033, .003, .06);
  k.ext('dark', [[.168, -.024], [.60, -.024], [.61, -.012], [.61, .028], [.60, .036], [.168, .036]], .05, { holes: [...slots(.19, .59, .004, .024, 13, .0)], r: .004 });
  k.cyl('steel', .16, .68, .006, .0125, .0108, 0, 16);
  for (let i = 0; i < 20; i++) k.cyl('dark', .205 + i * .019, .212 + i * .019, .006, .0172, .0172, 0, 12);
  k.rail(.17, .60, .042);
  k.rail(.2, .46, -.028, .02);
  k.cyl('steel', .602, .645, .006, .0168, .0168, 0, 12); k.box('dark', .625, .03, .018, .03, .012);
  brake(k, .672, .0155, .07);
  // carry handle
  k.ext('poly', [[.13, .02], [.17, .062], [.25, .062], [.286, .03], [.272, .03], [.244, .052], [.178, .052], [.146, .02]], .016, { r: .006, x: -.04 }); k.box('dark', .2, .02, .03, .012, .03, -.03);
  k.ext('poly', [[-.057, -.046], [-.012, -.046], [-.003, -.058], [-.014, -.068], [-.008, -.078], [-.02, -.09], [-.016, -.102], [-.03, -.134], [-.038, -.145], [-.082, -.142], [-.085, -.128], [-.068, -.08]], .033, { r: .004 });
  gripPanels(k, [[-.052, -.06], [-.024, -.06], [-.026, -.1], [-.038, -.132], [-.076, -.132], [-.07, -.086]], .033, 'rubber', 1);
  triggerGroup(k, .016, -.046, 'dark', { w: .058, mag: false });
  k.ext('paint', [[-.16, .018], [-.16, -.044], [-.215, -.058], [-.31, -.08], [-.405, -.09], [-.412, .036], [-.33, .036], [-.23, .022]], .044, { r: .007, holes: [[[-.235, -.008], [-.275, -.042], [-.34, -.056], [-.344, .012], [-.27, .006]]], hr: .005 });
  k.ext('rubber', [[-.41, .038], [-.426, .04], [-.43, -.094], [-.408, -.094]], .046, { r: .004 });
  for (let i = 0; i < 8; i++) { const pv = .03 - i * .016; k.box('dark', -.426 - (.04 - pv) / .134 * .004 - .0003, pv, .0016, .0022, .0465); }
  for (const s of [-1, 1]) { qd(k, -.39, -.07, s * .022, s); screw(k, -.15, -.03, s * .022, .0024, s, { hex: true }); }
  // [armes-1p] receiver: framed port, rivet rows, the barrel's carrying latch; folded bipod with its collars; carry handle bolts
  frameX(k, 'dark', .001, .059, -.008, .016, .0296, .0018);
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) xcyl(k, 'steel', -.13 + i * .05, .0215, s * .0292, .0019, .0008, 10);
  k.ext('steel', [[.15, -.02], [.168, -.02], [.168, .012], [.158, .016], [.15, .01]], .004, { x: .031, r: .0015, b: .0004 }); xcyl(k, 'steel', .159, -.004, .0335, .0034, .002, 14);
  bipod(k, .34, .58, -.043, .016);
  for (const du of [-.008, .008]) screw(k, .2 + du, .02, -.045, .0024, -1, { hex: true });
  // fixed optic forward of the feed cover
  reflex(k, .215, .0475);
  k.part('cover', [-.11, .03]);
  k.ext('paint', [[-.13, .029], [.128, .029], [.14, .036], [.132, .05], [.04, .056], [-.086, .056], [-.13, .044]], .056, { r: .005 });
  for (let i = 0; i < 6; i++) k.ext('dark', [[-.086 + i * .036, .0515], [-.074 + i * .036, .0515], [-.074 + i * .036, .0552], [-.086 + i * .036, .0552]], .046, { r: .0006, b: .0003 });
  k.box('steel', .133, .037, .012, .01, .03); k.pin('steel', -.112, .036, .0052, .06);
  for (const s of [-1, 1]) k.ext('steel', [[.112, .036], [.134, .036], [.136, .046], [.114, .046]], .003, { x: s * .0186, r: .001, b: .0003 });       // latch ears
  k.ext('dark', [[-.08, .0555], [-.062, .0555], [-.064, .0595], [-.078, .0595]], .014, { r: .0012, b: .0004 });       // the folded rear sight, lying flat on the cover (clear of the aimed view)
  // [armes-1p] the ammunition box hangs in front of the trigger guard (it swallowed the trigger and the front of the grip): box +9 cm, the feed
  // tray +4.5 cm (still under the cover), the belt +6 cm (it leaves the box's top); the reload reaches the box at cfg.mag
  const bu = .09, tu = .045, lu = .06;
  k.part('tray');
  k.box('steel', .04 + tu, .029, .082, .004, .05);
  for (const s of [-1, 1]) k.ext('steel', [[.006 + tu, .031], [.074 + tu, .031], [.074 + tu, .0345], [.006 + tu, .0345]], .003, { x: s * .012, r: .0008, b: .0003 });       // belt guides
  coil(k, 'steel', .016 + tu, .064 + tu, .032, .0022, .0005, 7, -.019);
  k.part('mag', [.05 + bu, -.05]);
  k.ext('tan', [[.122 + bu, -.048], [-.02 + bu, -.048], [-.03 + bu, -.17], [.122 + bu, -.17]], .092, { r: .007, x: -.016 });
  k.box('dark', .05 + bu, -.051, .15, .006, .094, -.016);
  k.box('dark', .05 + bu, -.11, .004, .116, .094, -.016);
  k.box('steel', -.03 + bu, -.105, .008, .03, .03, -.016);
  k.box('rubber', .052 + bu, -.14, .08, .014, .002, .0305);
  for (const du of [-.05, .05]) for (const s of [-1, 1]) k.ext('dark', [[.05 + bu + du - .008, -.053], [.05 + bu + du + .008, -.053], [.05 + bu + du + .006, -.064], [.05 + bu + du - .006, -.064]], .0024, { x: -.016 + s * .0472, r: .001, b: .0003 });       // latches
  k.ext('dark', [[.03 + bu, -.17], [.07 + bu, -.17], [.066 + bu, -.176], [.034 + bu, -.176]], .03, { x: -.016, r: .002, b: .0004 });
  k.part('belt', [.05 + lu, -.05]);
  for (let i = 0; i < 9; i++) {
    const t = i / 8, a = t * 1.36, x = -.056 + Math.sin(a) * .052, v = -.043 + (1 - Math.cos(a)) * .052 + t * .03;
    k.cyl('brass', .012 + lu, .054 + lu, v, .0058, .0052, x, 8); k.cyl('brass', .054 + lu, .064 + lu, v, .0052, .0032, x, 8); k.cyl('steel', .064 + lu, .074 + lu, v, .0032, .0008, x, 6);
    k.cyl('dark', .0145 + lu, .0215 + lu, v, .0067, .0067, x, 10); k.cyl('dark', .0425 + lu, .0495 + lu, v, .0067, .0067, x, 10);       // link loops round the case
    k.box('dark', .032 + lu, v - .0058 * Math.cos(a), .022, .0016, .004, x + .0058 * Math.sin(a));       // link spine
  }
  k.part('bolt');
  k.ext('steel', [[.003, -.0045], [.057, -.0045], [.057, .0125], [.003, .0125]], .004, { x: .0292, r: .002, b: .0004 }); k.box('dark', .05, .004, .008, .008, .0044, .0294);
  k.part('handle');
  k.ext('steel', [[.085, -.0065], [.103, -.0065], [.102, .0025], [.086, .0025]], .044, { x: .05, r: .002, b: .0004 });
  knurl(k, 'dark', .094, -.002, .0755, .007, .01, 16, .0007, 'x'); xcyl(k, 'dark', .094, -.002, .0815, .006, .0012, 16);
  k.anchor('muzzle', .748, .006); k.anchor('eject', .03, .002, .03);
  return { grip: [-.046, -.094, .3], support: [.36, -.034], mag: [.14, -.16], charge: [.094, -.002], cover: [.11, .058], handle: .082, sideCharge: true };
}

/* ---------- 6. Longue-Vue L3: tan chassis bolt rifle with long optic ---------- */
function buildSR(k) {
  k.ext('steel', [[-.112, -.016], [.13, -.016], [.142, -.008], [.142, .02], [.13, .027], [-.098, .027], [-.112, .018]], .036, { r: .005 });
  k.ext('tan', [[-.14, -.014], [.36, -.014], [.372, -.026], [.366, -.052], [.09, -.052], [.066, -.06], [.04, -.05], [-.04, -.05], [-.066, -.076], [-.078, -.082], [-.11, -.075], [-.135, -.05]], .048, { r: .006, holes: slots(.17, .35, -.043, -.021, 8) });
  k.box('rubber', .258, -.056, .17, .006, .03);
  k.ext('tan', [[-.05, -.05], [-.012, -.05], [-.004, -.064], [-.012, -.075], [-.008, -.086], [-.018, -.097], [-.014, -.108], [-.028, -.134], [-.034, -.146], [-.078, -.142], [-.08, -.128], [-.064, -.08]], .033, { r: .005 });
  gripPanels(k, [[-.046, -.062], [-.018, -.064], [-.02, -.104], [-.032, -.132], [-.072, -.132], [-.068, -.086]], .033, 'rubber', 1);
  triggerGroup(k, .022, -.05, 'dark', { w: .048, kind: 'none', mag: false });
  k.ext('steel', [[.052, -.052], [.068, -.052], [.07, -.057], [.064, -.06], [.052, -.057]], .012, { r: .0015, b: .0004 });       // [armes-1p] magazine release paddle
  k.ext('tan', [[-.135, .006], [-.135, -.052], [-.205, -.07], [-.32, -.096], [-.43, -.105], [-.436, .012], [-.38, .018], [-.32, .03], [-.25, .036], [-.2, .015]], .042, { r: .008, holes: [[[-.235, -.012], [-.27, -.054], [-.345, -.07], [-.35, .004], [-.29, .012]]], hr: .006 });
  k.ext('rubber', [[-.435, .015], [-.452, .018], [-.456, -.11], [-.433, -.11]], .046, { r: .005 });
  for (let i = 0; i < 8; i++) { const pv = .008 - i * .015; k.box('dark', -.452 - (.018 - pv) / .128 * .004 - .0003, pv, .0016, .0022, .0465); }
  k.ext('poly', [[-.262, .036], [-.326, .03], [-.326, .046], [-.262, .052]], .03, { r: .004 });
  xcyl(k, 'dark', -.318, .02, -.0185, .0062, .006, 16); knurl(k, 'dark', -.318, .02, -.0228, .0068, .0028, 14, .0007, 'x');       // cheek riser lock (behind the eye: never in the aimed view)
  for (const s of [-1, 1]) { qd(k, -.405, -.085, s * .021, s); qd(k, .33, -.036, s * .024, s); screw(k, -.12, -.03, s * .024, .0024, s, { hex: true }); screw(k, .1, -.03, s * .024, .0024, s, { hex: true }); }
  { const st = new THREE.CylinderGeometry(.0026, .0028, .006, 10); st.translate(0, -.055, -.356); k.add('steel', fp(st)); }
  k.cyl('steel', .125, .86, .004, .0122, .0078, 0, 16);
  for (const a of [0, 1, 2]) k.box('dark', .46, .004 + (a - 1) * .0058, .4, .0012, .0232);
  brake(k, .85, .0138, .08, .004);
  k.box('dark', .03, .026, .23, .004, .02);
  k.rail(-.08, .13, .034, .022);
  k.ext('steel', [[-.104, .012], [-.092, .012], [-.09, .018], [-.104, .019]], .003, { x: -.0195, r: .001, b: .0003 });       // bolt release
  // optic: the shared long scope (upright and side turrets, parallax, magnification and diopter rings, rings with cap screws)
  const sv = .084;
  scopeLong(k, 0, sv, 1, .0355);
  k.part('mag', [.05, -.05]);
  k.ext('dark', [[.095, -.05], [.012, -.05], [.012, -.102], [.095, -.106]], .026, { r: .004 });
  k.ext('poly', [[.098, -.1], [.008, -.096], [.006, -.112], [.1, -.116]], .033, { r: .003 });
  for (let i = 0; i < 2; i++) k.ext('dark', [[.016, -.064 - i * .014], [.091, -.064 - i * .014], [.091, -.0665 - i * .014], [.016, -.0665 - i * .014]], .0268, { r: .0006, b: .0002 });
  k.part('bolt', [.0, .006]);
  k.cyl('steel', -.11, .06, 0, .0102, .0102, 0, 14);
  for (let i = 0; i < 3; i++) k.box('dark', -.04 + i * .025, .0104, .012, .0012, .0064);
  k.cyl('dark', -.125, -.11, 0, .0128, .0128, 0, 14);
  knurl(k, 'dark', -.118, 0, 0, .0132, .006, 20, .0006, 'u'); k.cyl('red', -.1285, -.125, .0, .0026, .0026, 0, 10);       // shroud ring and the cocking indicator
  k.ext('steel', [[-.1, -.006], [-.088, -.006], [-.092, -.022], [-.102, -.022]], .007, { r: .001, x: .022 });
  k.box('steel', -.097, -.002, .009, .008, .03, .018);
  const ball = new THREE.SphereGeometry(.0095, 12, 10); ball.translate(.038, -.03, .097); k.add('poly', ball);
  const stem = new THREE.CylinderGeometry(.0034, .0034, .036, 8); stem.rotateZ(.82); stem.translate(.026, -.016, .097); k.add('steel', stem);
  k.anchor('muzzle', .935, .004); k.anchor('eject', .012, .018, .019);
  return { grip: [-.04, -.1, .3], support: [.29, -.05], mag: [.05, -.108], boltKnob: [-.097, -.03, .038] };
}

const BUILDERS = { p9: buildP9, ar: buildAR, smg: buildSMG, sg: buildSG, lmg: buildLMG, sr: buildSR };

/* per-weapon handling: hip offset, ADS eye distance, recoil impulses, action travel, effects */
const FEEL = {
  p9: { hip: [.14, -.135, -.43], eye: .44, kz: .36, kp: 1.25, ky: .22, kr: .42, travel: .036, cycle: .1, flash: .17, casing: .62, smoke: .55, weight: 1.15 },
  ar: { hip: [.15, -.15, -.43], eye: .21, kz: .30, kp: .50, ky: .16, kr: .2, travel: .05, cycle: .075, flash: .3, casing: .85, smoke: .7, weight: 1 },
  smg: { hip: [.15, -.145, -.41], eye: .2, kz: .22, kp: .36, ky: .17, kr: .17, travel: .042, cycle: .055, flash: .2, casing: .68, smoke: .45, weight: .9 },
  sg: { hip: [.15, -.15, -.41], eye: .74, kz: .95, kp: 1.9, ky: .3, kr: .55, travel: .105, cycle: .1, flash: .46, casing: 1.5, smoke: 1.5, weight: 1.15, manual: { dur: .52, delay: .08 } },
  lmg: { hip: [.16, -.155, -.42], eye: .36, kz: .34, kp: .46, ky: .2, kr: .22, travel: .06, cycle: .08, flash: .38, casing: 1, smoke: .95, weight: 1.45 },
  sr: { hip: [.15, -.15, -.4], eye: .12, kz: 1.05, kp: 1.75, ky: .24, kr: .4, travel: .105, cycle: .1, flash: .42, casing: 1.2, smoke: 1.3, weight: 1.35, manual: { dur: 1, delay: .16 } },
};
const RIG_SCALE = .82;

/* ---------- hand poses ---------- */
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _bm = new THREE.Matrix4();
function poseFrom(p, xa, ya, f) {
  _x.copy(xa).normalize(); _y.copy(ya).addScaledVector(_x, -ya.dot(_x)).normalize(); _z.crossVectors(_x, _y);
  _bm.makeBasis(_x, _y, _z);
  return { p: p.clone(), q: new THREE.Quaternion().setFromRotationMatrix(_bm), f: new Float32Array(f) };
}
function gripPose(u, v, t) {
  const c = Math.cos(t), s = Math.sin(t), X = new THREE.Vector3(0, c, -s), Y = new THREE.Vector3(-.05, -s, -c);
  const p = V(u, v, .027).addScaledVector(Y, -.068);
  return poseFrom(p, X, Y, [.42, 1.2, 1.25, 1.28, .92]);
}
function supportPose(u, v, spread = .62, curl = 1.02, drop = .021) {
  const ca = Math.cos(spread), sa = Math.sin(spread), Y = new THREE.Vector3(ca, .12, -sa), X = new THREE.Vector3(sa, 0, ca);
  const p = V(u, v - drop, 0).addScaledVector(Y, -.066);
  return poseFrom(p, X, Y, [curl, curl * 1.05, curl * 1.08, curl * 1.1, .55]);
}
function foreGripPose(u, v) {
  const X = new THREE.Vector3(0, 1, -.1), Y = new THREE.Vector3(.86, 0, -.5);
  const p = V(u, v, -.026).addScaledVector(Y, -.064);
  return poseFrom(p, X.negate(), Y, [1.18, 1.22, 1.25, 1.25, .9]);
}
function topPose(u, v, x = 0) {
  const Y = new THREE.Vector3(.35, -.08, -1), X = new THREE.Vector3(-1, 0, -.35);
  const p = new THREE.Vector3(x, v + .03, -u).addScaledVector(Y.clone().normalize(), -.078);
  return poseFrom(p, X, Y, [.82, .95, 1, 1, .7]);
}
function pouchPose(ref) {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(.7, .35, -.5)).multiply(ref.q);
  return { p: new THREE.Vector3(-.31, -.44, .03), q, f: new Float32Array([.85, .9, .95, .95, .6]) };
}

/* ---------- reload / action scripts ----------
   lh / rh tracks: keyed poses, travelled with a minimum-jerk reach on a curved path (see samplePose).
   attach: [t0, t1] the magazine rides rigidly in the left hand. drop: [t0, t1] the old one is let go at t0 and falls,
   the hand is empty until it reaches the pouch at t1. Stage times in ev sit on the visible contact. */
const magSwap = (P, tReach, tOut, tP0, tP1, tIn, tTap) => [
  [tReach, P.mag], [tOut, P.mag], [tOut + .042, P.magLow], [tP0, P.pouch], [tP1, P.pouch],
  [tIn - .04, P.magLow], [tIn, P.mag], [tTap - .022, P.magTap], [tTap, P.mag],
];
function magReload(w, empty) {
  const P = w.poses, h = w.cfg.handle || .07;
  if (!empty) return {
    ev: [[.2, 'magOut'], [.41, 'pouch'], [.66, 'magIn'], [.73, 'magTap']], attach: [.2, .66], tilt: [.07, .12, .34],
    lh: [[0, P.rest], ...magSwap(P, .13, .2, .41, .44, .66, .73), [.92, P.rest], [1, P.rest]],
    run(a, t) { a.magSeat = seg(.62, .67, t) * (1 - seg(.67, .74, t)); },
  };
  return {
    ev: [[.13, 'magOut'], [.285, 'pouch'], [.49, 'magIn'], [.55, 'magTap'], [.71, 'boltBack'], [.8, 'boltForward']], attach: [.13, .49], drop: [.18, .285], tilt: [.08, .14, .38],
    lh: [[0, P.rest], ...magSwap(P, .08, .13, .285, .305, .49, .55), [.63, P.charge], [.8, P.charge], [.94, P.rest], [1, P.rest]],
    run(a, t) {
      a.magSeat = seg(.45, .495, t) * (1 - seg(.495, .55, t));
      const pull = seg(.66, .72, t) * (1 - seg(.8, .825, t));
      a.handle = pull; a.bolt = seg(0, .05, t) * (1 - seg(.8, .83, t)); a.lhZ = pull * h;
    },
  };
}
function pistolReload(w, empty) {
  const P = w.poses;
  if (!empty) return {
    ev: [[.2, 'magOut'], [.41, 'pouch'], [.68, 'magIn'], [.75, 'magTap']], attach: [.2, .68], tilt: [.16, .14, -.3],
    lh: [[0, P.rest], ...magSwap(P, .14, .2, .41, .44, .68, .75), [.92, P.rest], [1, P.rest]],
    run(a, t) { a.magSeat = seg(.64, .69, t) * (1 - seg(.69, .76, t)); },
  };
  return {
    ev: [[.14, 'magOut'], [.29, 'pouch'], [.5, 'magIn'], [.56, 'magTap'], [.72, 'slideBack'], [.81, 'slideForward']], attach: [.14, .5], drop: [.19, .29], tilt: [.17, .15, -.32],
    lh: [[0, P.rest], ...magSwap(P, .09, .14, .29, .31, .5, .56), [.65, P.charge], [.8, P.charge], [.94, P.rest], [1, P.rest]],
    run(a, t) {
      a.magSeat = seg(.46, .505, t) * (1 - seg(.505, .56, t));
      const rack = seg(.68, .73, t);
      a.slide = (.86 * seg(0, .05, t) + .14 * rack) * (1 - seg(.805, .83, t));
      a.lhZ = rack * (1 - seg(.8, .83, t)) * .022;
    },
  };
}
function shotgunReload(w, empty) {
  const P = w.poses, n = empty ? 4 : 2, start = .07, end = empty ? .72 : .9, step = (end - start) / n;
  const ev = [], lh = [[0, P.rest]], ports = new Float32Array(n), near = shiftPose(P.port, -.035, -.022);
  for (let i = 0; i < n; i++) {
    const a = start + step * i;
    lh.push([a + step * .2, P.pouch], [a + step * .3, P.pouch], [a + step * .65, near], [a + step * .76, P.port], [a + step * .85, P.port]);
    ports[i] = a + step * .76; ev.push([a + step * .2, 'pouch'], [ports[i], 'shell']);       // shell time unchanged: the engine credits one round on it
  }
  if (empty) {
    lh.push([.79, P.rest], [1, P.rest]); ev.push([.84, 'pump'], [.86, '$eject0']);
  } else lh.push([.97, P.rest], [1, P.rest]);
  return {
    ev, lh, attach: null, tilt: [.06, .1, .45],
    run(a, t) {
      a.heldShell = 0;
      for (let i = 0; i < n; i++) {
        const s = start + step * i, p = ports[i];
        if (t >= s + step * .26 && t < p) a.heldShell = 1;
        a.lhZ += -.02 * seg(p - step * .07, p, t) * (1 - seg(p, p + step * .14, t));       // the thumb pushes the shell home
      }
      if (empty) a.pump = seg(.8, .86, t) * (1 - seg(.88, .95, t));
    },
  };
}
function lmgReload(w) {
  const P = w.poses, h = w.cfg.handle, over = shiftPose(P.charge, 0, .07, -.075);
  return {
    ev: [[.09, 'boltBack'], [.31, 'magOut'], [.445, 'pouch'], [.6, 'magIn'], [.65, 'magTap'], [.91, 'boltForward']], attach: [.31, .6], tilt: [.06, .1, .3],
    lh: [[0, P.rest], [.034, over], [.06, P.charge], [.11, P.charge], [.17, P.coverHand], [.24, P.coverHand], ...magSwap(P, .28, .31, .445, .465, .6, .65), [.72, P.coverHand], [.84, P.coverHand], [.88, P.charge], [.925, P.charge], [.95, over], [.985, P.rest], [1, P.rest]],
    run(a, t) {
      const pull = seg(.07, .1, t) * (1 - seg(.13, .16, t)) + seg(.88, .905, t) * (1 - seg(.91, .94, t));
      a.handle = pull; a.lhZ = pull * h; a.bolt = Math.max(pull, seg(.08, .1, t) * (1 - seg(.905, .925, t)));
      a.cover = seg(.17, .25, t) * (1 - seg(.76, .85, t));
      a.beltAttach = t > .31 && t < .66 ? 1 : 0;
      a.magSeat = seg(.57, .605, t) * (1 - seg(.605, .66, t));
    },
  };
}
function sniperReload(w, empty) {
  const P = w.poses;
  const bolt = (a, t, b0, b1, f0, f1) => {
    const up = seg(b0, b0 + .05, t) * (1 - seg(f1 - .03, f1, t)), back = seg(b0 + .05, b1, t) * (1 - seg(f0, f1 - .03, t));
    a.boltRot = up; a.bolt = back; a.rhZ = back;
  };
  if (!empty) return {
    ev: [[.22, 'magOut'], [.42, 'pouch'], [.68, 'magIn'], [.75, 'magTap']], attach: [.22, .68], tilt: [.07, .12, .34],
    lh: [[0, P.rest], ...magSwap(P, .14, .22, .42, .45, .68, .75), [.92, P.rest], [1, P.rest]],
    run(a, t) { a.magSeat = seg(.64, .69, t) * (1 - seg(.69, .76, t)); },
  };
  return {
    ev: [[.12, 'boltBack'], [.27, 'magOut'], [.4, 'pouch'], [.58, 'magIn'], [.635, 'magTap'], [.79, 'boltForward']], attach: [.27, .58], drop: [.325, .4], tilt: [.07, .12, .32],
    lh: [[0, P.rest], ...magSwap(P, .19, .27, .4, .42, .58, .635), [.82, P.rest], [1, P.rest]],
    rh: [[0, P.grip], [.07, P.boltHand], [.84, P.boltHand], [.95, P.grip], [1, P.grip]],
    run(a, t) { bolt(a, t, .07, .15, .7, .85); a.magSeat = seg(.54, .585, t) * (1 - seg(.585, .65, t)); },
  };
}
function pumpCycle(w) {
  const P = w.poses;
  return { ev: [[.3, 'pump'], [.38, '$eject0']], lh: [[0, P.rest], [1, P.rest]], attach: null, tilt: [.03, .03, .08], run(a, t) { a.pump = seg(.08, .36, t) * (1 - seg(.5, .86, t)); } };
}
function boltCycle(w) {
  const P = w.poses;
  return {
    ev: [[.34, 'boltBack'], [.42, '$eject0'], [.68, 'boltForward']], lh: [[0, P.rest], [1, P.rest]], attach: null, tilt: [.03, .05, .14],
    rh: [[0, P.grip], [.14, P.boltHand], [.82, P.boltHand], [.97, P.grip], [1, P.grip]],
    run(a, t) {
      const up = seg(.15, .24, t) * (1 - seg(.72, .82, t)), back = seg(.24, .4, t) * (1 - seg(.54, .72, t));
      a.boltRot = up; a.bolt = back; a.rhZ = back;
    },
  };
}

/* ====================================================================
   ARSENAL — shared sub-assemblies, then the nineteen newer weapons.
   Every design is an original fictional archetype. A builder returns its
   handling config; optional keys: cup, fore, poses(defaults), post(w, mats),
   scripts(w), animate(w, anim, dt, script, t, time), onFire(w), spin, boltTurn.
   ==================================================================== */
const rel = (pts, u, v) => pts.map(p => [u + p[0], v + p[1]]);
const rot2 = (pts, cu, cv, a) => { const c = Math.cos(a), s = Math.sin(a); return pts.map(p => [cu + p[0] * c - p[1] * s, cv + p[0] * s + p[1] * c]); };

function recv(k, mat, u0, u1, v0, v1, w, ch = .01) {
  k.ext(mat, [[u0, v0], [u1 - ch, v0], [u1, v0 + ch * .8], [u1, v1 - ch * .5], [u1 - ch, v1], [u0 + ch * 2, v1], [u0, v1 - ch * .9]], w, { r: .004 });
}
function lower(k, mat, u0, u1, v, w, d = .028, mw0 = .058) {
  k.ext(mat, [[u0 + .006, v], [u1 - .004, v], [u1 - .01, v - d + .002], [mw0 + .008, v - d - .008], [mw0 - .008, v - d + .003], [-.03, v - d + .003], [-.056, v - d - .012], [-.1, v - d - .006], [u0 + .006, v - .018]], w, { r: .004 });
}
function hguard(k, mat, u0, u1, v0, v1, w, n = 0, lean = .004) {
  const h = v1 - v0;
  k.ext(mat, [[u0, v0], [u1 - .008, v0], [u1, v0 + .008], [u1, v1 - .007], [u1 - .008, v1], [u0, v1]], w, { r: .004, holes: n ? slots(u0 + .02, u1 - .014, v0 + h * .42, v1 - h * .2, n, lean) : undefined });
}
/* [armes-1p] pistol grip: the moulded body, rubberised side panels, the front-strap finger grooves (wood: fine checkering lines instead) */
function pgrip(k, u, v, mat = 'poly', w = .032) {
  const pts = rel([[0, 0], [.044, 0], [.052, -.012], [.042, -.022], [.047, -.032], [.036, -.044], [.041, -.056], [.028, -.088], [.02, -.1], [-.024, -.096], [-.026, -.082], [-.01, -.03]], u, v);
  k.ext(mat, pts, w, { r: .004 });
  if (mat === 'wood' || mat === 'walnut') { for (let i = 0; i < 9; i++) k.box('dark', u + .016 - i * .0028, v - .016 - i * .0082, .028, .0011, w + .0004); }
  else { gripPanels(k, rel([[.008, -.014], [.034, -.016], [.032, -.05], [.024, -.086], [-.016, -.088], [-.016, -.05], [-.004, -.018]], u, v), w, 'rubber', 1); screw(k, u + .01, v - .07, -w / 2 - .0012, .0019, -1, { hex: true }); }
  k.ext(mat === 'poly' ? 'rubber' : 'dark', rel([[-.022, -.094], [.021, -.098], [.019, -.103], [-.02, -.1]], u, v), w + .001, { r: .002, b: .0003 });       // base cap
  return [u + .014, v - .048, .3];
}
/* [armes-1p] telescoping stock on a buffer tube: castle nut, sling end plate with a QD socket, the stock's latch lever, QD cups at the butt, a ribbed pad */
function stockTele(k, u, v, mat = 'poly') {
  k.cyl('dark', u - .18, u, v, .0145, .0145);
  knurl(k, 'dark', u - .007, v, 0, .0172, .006, 8, .0028, 'u');
  k.ext('dark', rel([[-.014, .016], [-.011, .016], [-.011, -.03], [-.014, -.03]], u, v), .03, { r: .002, b: .0004 }); qd(k, u - .0125, v - .022, -.0152, -1);
  k.ext(mat, rel([[-.02, .019], [-.015, -.008], [-.065, -.032], [-.132, -.076], [-.198, -.088], [-.205, .03], [-.14, .034], [-.11, .006], [-.05, .006]], u, v), .036, { r: .006, holes: [rel([[-.08, -.014], [-.12, -.042], [-.162, -.056], [-.166, .004], [-.12, -.002]], u, v)], hr: .005 });
  k.ext('dark', rel([[-.028, -.0138], [-.058, -.0278], [-.059, -.0318], [-.03, -.0182]], u, v), .006, { r: .0012, b: .0004 });       // latch lever under the front
  for (const s of [-1, 1]) qd(k, u - .186, v - .07, s * .0182, s);
  k.ext('rubber', rel([[-.203, .032], [-.215, .036], [-.218, -.089], [-.2, -.09]], u, v), .04, { r: .004 });
  for (let i = 0; i < 7; i++) { const pv = .024 - i * .016; k.box('dark', u - .215 - (.036 - pv) / .125 * .003 - .0003, v + pv, .0016, .0022, .0405); }
}
/* [armes-1p] fixed stock: sling swivel stud at the toe, a spacer line before the pad, a seam round the cheek riser with its locking knob */
function stockSolid(k, u, v, mat, len = .27, drop = .07, o = {}) {
  const w = o.w || .042;
  const holes = o.hole ? [rel([[-len * .3, -.012], [-len * .46, -drop * .55 - .012], [-len * .84, -drop * .8 - .012], [-len * .86, .006], [-len * .5, .004]], u, v)] : undefined;
  k.ext(mat, rel([[0, .012], [0, -.05], [-.06, -.062], [-len * .6, -drop - .014], [-len, -drop - .026], [-len - .006, .028], [-len * .68, .03], [-len * .3, .016]], u, v), w, { r: .007, holes, hr: .005 });
  k.ext('dark', rel([[-len - .003, .029], [-len - .006, .029], [-len - .006, -drop - .027], [-len - .003, -drop - .027]], u, v), w + .002, { r: .001, b: .0003 });
  k.ext('rubber', rel([[-len - .004, .03], [-len - .02, .033], [-len - .024, -drop - .03], [-len - .002, -drop - .03]], u, v), w + .004, { r: .004 });
  { const su = u - len * .78, sb = v - drop - .0194, st = new THREE.CylinderGeometry(.0026, .0028, .006, 10); st.translate(0, sb - .002, -su); k.add('steel', fp(st)); const t = new THREE.TorusGeometry(.0085, .0018, 6, 16); t.rotateY(Math.PI / 2); t.translate(0, sb - .0135, -su); k.add('steel', fp(t)); }       // sling swivel under the toe
  if (o.cheek) {
    k.ext('poly', rel([[-len * .3, .028], [-len * .72, .026], [-len * .72, .044], [-len * .3, .048]], u, v), w * .72, { r: .004 });
    k.ext('dark', rel([[-len * .3, .0272], [-len * .72, .0252], [-len * .72, .0284], [-len * .3, .0304]], u, v), w * .74, { r: .001, b: .0002 });
    xcyl(k, 'dark', u - len * .51, v + .036, -w * .36 - .003, .0062, .006, 16); knurl(k, 'dark', u - len * .51, v + .036, -w * .36 - .0072, .0068, .0028, 14, .0007, 'x');
  }
}
function stockWire(k, u, v, len = .16) {
  const p = rel([[0, .008], [-len, .002], [-len - .006, -.068], [-len + .008, -.07], [-len + .012, -.013], [0, -.006]], u, v);
  k.ext('steel', p, .012, { x: .012, r: .004 }); k.ext('steel', p, .012, { x: -.012, r: .004 });
  k.ext('rubber', rel([[-len + .002, .006], [-len - .016, .008], [-len - .018, -.074], [-len, -.074]], u, v), .038, { r: .004 });
  k.pin('steel', u - .004, v + .001, .004, .042);
  for (const s of [-1, 1]) { screw(k, u - len - .003, v - .004, s * .0192, .0018, s, { hex: true }); screw(k, u - len - .002, v - .064, s * .0192, .0018, s, { hex: true }); }
}
/* [armes-1p] detachable box magazine as the 'mag' part; returns the hand reference point. Stiffening ribs, witness holes on the left,
   a baseplate with its front lip and retaining screw, the top round (bullet and case) */
function boxMag(k, u, v, o = {}) {
  const len = o.len || .13, d = o.d || .055, w = o.w || .024, rake = o.rake || 0, curve = o.curve || 0, mat = o.mat || 'steel', n = curve ? 5 : 1, ribs = o.ribs ?? 3;
  const cu = t => u + rake * t + curve * t * t, F = [], B = [];
  for (let i = 0; i <= n; i++) { const t = i / n; F.push([cu(t) + d / 2, v + .01 - t * (len + .01)]); B.push([cu(t) - d / 2, v + .01 - t * (len + .01)]); }
  k.part('mag', [u, v]);
  k.ext(mat, [...F, ...B.reverse()], w, { r: .003 });
  const slope = t => Math.atan2(rake + 2 * curve * t, len);
  for (let i = 1; i <= ribs; i++) { const t = i / (ribs + 1), cx = cu(t), cv = v - t * len, a = slope(t), h = d * .45; k.ext('dark', [[cx - h, cv - .0014 - a * h], [cx + h, cv - .0014 + a * h], [cx + h, cv + .0014 + a * h], [cx - h, cv + .0014 - a * h]], w + .0008, { r: .0008, b: .0003 }); }
  if (mat !== 'poly') for (let i = 0; i < 3; i++) { const t = .3 + i * .22; xcyl(k, 'rubber', cu(t) - d / 2 + .006, v - t * len, -w / 2 - .0001, .0018, .0006, 10); }
  else k.ext('rubber', [[cu(.62) - d * .38, v - .62 * len + .012], [cu(.62) + d * .38, v - .62 * len + .012], [cu(.86) + d * .38, v - .86 * len], [cu(.86) - d * .38, v - .86 * len]], w + .0012, { r: .003, b: .0003 });
  const bu = cu(1), bv = v - len;
  k.ext(o.base || 'dark', [[bu - d / 2 - .0035, bv + .0025], [bu + d / 2 + .006, bv + .0025], [bu + d / 2 + .007, bv - .003], [bu + d / 2 + .003, bv - .0085], [bu - d / 2 - .002, bv - .0085], [bu - d / 2 - .005, bv - .003]], w + .005, { r: .002, b: .0005 });
  screw(k, bu - d * .25, bv - .003, -(w + .005) / 2, .0016, -1, { hex: true });
  const cv0 = v + .0085, c0 = cu(0) + d * .1 - d * .3, c1 = cu(0) + d * .1 + d * .2;
  if (o.shell) { k.cyl('red', c0 + .006, c1 + d * .1, cv0, w * .21, w * .21, 0, 10); k.cyl('brass', c0, c0 + .006, cv0, w * .22, w * .22, 0, 10); }
  else { k.cyl('brass', c0, c1, cv0, w * .2, w * .2, 0, 10); k.cyl('brass', c1, c1 + d * .12, cv0, w * .2, w * .07, 0, 10); }
  for (const s of [-1, 1]) k.box('steel', cu(0) - d * .05, v + .0055, d * .7, .0016, .0012, s * (w / 2 - .0006));       // feed lips
  return [cu(.8), v - len * .8];
}
/* [armes-1p] ejection port on the right (a framed opening, the bolt carrier inside with its extractor), the charging handle:
   o.side = [u, v] (a knurled knob on the left side) or o.rear = [u, v] (a T-handle with its latch); o.cover: a hinged dust cover, open */
function action(k, u, v, w, o = {}) {
  k.part('body'); k.box('rubber', u, v, .058, .022, .002, w / 2 + .0003);
  frameX(k, 'dark', u - .029, u + .029, v - .011, v + .011, w / 2 + .0005, .0018);
  if (o.cover) runU(k, 'paint', [[w / 2 + .0006, v - .0118], [w / 2 + .0024, v - .0118], [w / 2 + .0094, v - .0262], [w / 2 + .0078, v - .027]], u - .028, u + .028, { r: .0004, fp: true });
  k.part('bolt');
  k.ext('steel', [[u - .025, v - .0085], [u + .025, v - .0085], [u + .025, v + .0085], [u - .025, v + .0085]], .004, { x: w / 2 - .0003, r: .002, b: .0004 });
  k.box('dark', u + .014, v, .012, .012, .0044, w / 2 - .0001); k.box('dark', u + .021, v + .0055, .007, .0024, .0046, w / 2 - .0001);
  for (let i = 0; i < 4; i++) k.box('dark', u - .02 + i * .0032, v - .002, .0012, .01, .0045, w / 2 - .0001);
  k.part('handle');
  if (o.side) {
    const hu = o.side[0], hv = o.side[1], x0 = -w / 2;
    k.ext('steel', [[hu - .007, hv - .004], [hu + .007, hv - .004], [hu + .006, hv + .004], [hu - .006, hv + .004]], .024, { x: x0 - .012, r: .002, b: .0004 });
    knurl(k, 'dark', hu, hv, x0 - .0275, .0062, .009, 16, .0006, 'x'); xcyl(k, 'dark', hu, hv, x0 - .0325, .0055, .0012, 16);
  } else if (o.rear) {
    const ru = o.rear[0], rv = o.rear[1];
    k.box('dark', ru + .012, rv - .002, .032, .008, .022);
    k.ext('steel', [[ru - .009, rv - .0065], [ru - .001, rv - .0065], [ru + .002, rv - .002], [ru - .001, rv + .0025], [ru - .009, rv + .0025]], .044, { r: .0015, b: .0004 });
    k.ext('dark', [[ru - .006, rv + .0025], [ru + .008, rv + .0025], [ru + .006, rv + .0055], [ru - .004, rv + .0055]], .006, { x: -.016, r: .001, b: .0003 });
  }
  k.part('body');
}
/* [armes-1p] muzzle devices with real openings: 'hider' = birdcage (collar and five prongs, slots open), 'comp' = top ports cut through, 'brake' = side ports */
function muz(k, u, v, r, len, kind = 'brake') {
  if (kind === 'hider') {
    const c1 = u + len * .34;
    k.cyl('dark', u, c1, v, r, r, 0, 14); knurl(k, 'dark', u + len * .12, v, 0, r * 1.02, len * .12, 10, r * .06, 'u');
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + Math.PI / 2, g = new THREE.BoxGeometry(r * .5, r * .3, u + len - c1); g.rotateZ(a - Math.PI / 2); g.translate(Math.cos(a) * r * .84, v + Math.sin(a) * r * .84, -(c1 + u + len) / 2); k.add('dark', g); }
    k.tube('rubber', c1, u + len - .001, v, r * .62, r * .5, 0, 12); k.tube('dark', u + len - .004, u + len, v, r, r * .72, 0, 14);
  } else if (kind === 'comp') {
    const n = 3, p0 = u + len * .3, step = (u + len - p0) / n, C = [], H = r * .45;
    for (let i = 0; i <= 18; i++) { const a = Math.PI * (.5 + .2) + i / 18 * Math.PI * 1.6; C.push([Math.cos(a) * r, v + Math.sin(a) * r]); }
    C.push([Math.cos(Math.PI * .3) * r * .55, v + H], [Math.cos(Math.PI * .7) * r * .55, v + H]);
    k.cyl('dark', u, p0, v, r, r, 0, 14);
    for (let i = 0; i < n; i++) { const a = p0 + step * i; runU(k, 'dark', C, a, a + step * .55, { r: .0004 }); k.cyl('dark', a + step * .55, a + step, v, r, r, 0, 14); k.box('rubber', a + step * .275, v + H - .0004, step * .55, .0008, r * 1.05); }
    k.tube('rubber', u + len - .002, u + len + .0004, v, r * .5, r * .4, 0, 12);
  } else brake(k, u, r, len, v);
}
/* [armes-1p] rear sight (ghost ring with protective wings and a windage drum, or an open notch) and a protected front post; the sight line sits at height v */
function irons(k, ur, uf, v, rear = 'ring') {
  k.sightBegin(ur, v - .018);
  if (rear === 'ring') {
    k.box('dark', ur, v - .013, .016, .01, .02); k.tube('dark', ur - .004, ur + .004, v, .0098, .0064, 0, 16);
    for (const x of [-.0108, .0108]) k.ext('dark', [[ur - .006, v - .018], [ur + .006, v - .018], [ur + .004, v + .009], [ur - .004, v + .009]], .0022, { x, r: .0012, b: .0003 });
    knurl(k, 'dark', ur, v - .013, .0122, .0042, .003, 14, .0005, 'x'); k.box('nickel', ur, v - .0085, .0006, .0012, .0004, .0138);
  } else { k.box('dark', ur, v - .0075, .014, .005, .02); for (const x of [-.0062, .0062]) k.box('dark', ur, v - .001, .01, .009, .0052, x); k.box('nickel', ur - .0072, v - .0032, .0004, .0016, .0016); screw(k, ur, v - .0075, .0102, .0016, 1); }
  k.box('dark', uf, v - .015, .016, .014, .012); k.box('dark', uf, v - .0045, .004, .012, .0026);
  k.box('nickel', uf - .0021, v + .0008, .0004, .0016, .0016);
  for (const x of [-.0088, .0088]) k.ext('dark', [[uf - .007, v - .009], [uf + .007, v - .009], [uf + .004, v + .009], [uf - .004, v + .009]], .0022, { x, r: .001, b: .0003 });
  screw(k, uf, v - .017, .0062, .0016, 1, { hex: true });
  k.anchor('sight', uf, v);
  k.sightEnd();
}
/* boxy open sight with a ring reticle */
function holo(k, u, v) {
  k.sightBegin(u, v);
  k.box('dark', u, v + .006, .062, .012, .032); k.pin('steel', u - .018, v + .004, .0026, .04); k.pin('steel', u + .018, v + .004, .0026, .04);
  for (const x of [-.0165, .0165]) k.ext('dark', [[u + .004, v + .012], [u + .032, v + .012], [u + .032, v + .05], [u + .012, v + .05]], .003, { x, r: .003, b: .0006 });
  k.box('dark', u + .022, v + .0515, .022, .0032, .036);
  k.box('dark', u - .014, v + .017, .03, .011, .028);
  k.box('glass', u + .02, v + .031, .0008, .037, .03);
  k.tube('dot', u + .0188, u + .0192, v + .031, .0044, .0037, 0, 20); k.disc('dot', u + .0186, v + .031, .0007);
  k.anchor('sight', u + .0186, v + .031);
  // [armes-1p] control buttons on the back, the battery cap on the right, hood screws, the mount's thumb nut
  for (const x of [-.0075, 0, .0075]) k.box('rubber', u - .0292, v + .0175, .0016, .0055, .0055, x);
  knurl(k, 'dark', u - .012, v + .017, .0178, .0062, .0034, 16, .0005, 'x');
  for (const s of [-1, 1]) screw(k, u + .026, v + .046, s * .018, .0015, s, { hex: true });
  knurl(k, 'dark', u - .004, v + .004, -.0198, .0055, .004, 12, .0008, 'x');
  k.sightEnd();
}
/* compact hollow prism optic: the shooter looks straight through the tube */
function prism(k, u, v, L = .05, ro = .029) {
  k.sightBegin(u, v);
  const ri = ro - .0034, c = v + ro + .013;
  k.box('dark', u, v + .005, L * .8, .01, .03); k.pin('steel', u - L * .25, v + .004, .0028, .038); k.pin('steel', u + L * .25, v + .004, .0028, .038);
  k.box('dark', u, v + .0135, L * .5, .011, .016);
  k.tube('dark', u - L / 2, u + L / 2, c, ro, ri, 0, 26);
  k.tube('rubber', u - L / 2 - .011, u - L / 2, c, ro + .0022, ri, 0, 26);
  k.tube('dark', u + L / 2, u + L / 2 + .012, c, ro + .003, ri + .0008, 0, 26);
  k.box('dark', u + .004, c + ro + .003, .02, .01, .02); k.box('dark', u + .004, c, .02, .02, .01, ro + .004);
  k.box('rubber', u, c - ri * .56, .0005, ri * .88, .0007); k.box('rubber', u, c, .0005, .0007, ri * .7, -ri * .62); k.box('rubber', u, c, .0005, .0007, ri * .7, ri * .62);
  k.disc('dot', u - .0004, c, .00095);
  k.disc('glass', u + L / 2, c, ri);
  k.anchor('sight', u, c);
  // [armes-1p] knurled turret caps, a ribbed eyepiece ring, the mount's thumb screw
  knurl(k, 'dark', u + .004, c + ro + .0105, 0, .0082, .005, 18, .0006, 'v'); knurl(k, 'dark', u + .004, c, ro + .0115, .0082, .005, 18, .0006, 'x');
  k.box('nickel', u + .004, c + ro + .0132, .0006, .0004, .006); k.box('nickel', u + .004, c + .0056, .0006, .006, .0004, ro + .0141);
  knurl(k, 'rubber', u - L / 2 - .0055, c, 0, ro + .0034, .006, 30, .0008, 'u', ri);       // a ring: the eye looks through it
  knurl(k, 'dark', u - L * .25, v + .004, -.0215, .0055, .004, 12, .0008, 'x');
  k.sightEnd();
}
/* [armes-1p] long telescopic sight; the anchor is the ocular (the scope overlay replaces the model when aimed). Upright elevation turret and
   sideways windage turret, knurled with a cap and an index line; parallax knob on the left; magnification ring with its throw lever; diopter ring;
   rings with cap screws; the objective set inside a dark bezel */
function scopeLong(k, u, v, s = 1, bot = null) {
  const r = .0152 * s, tu = u + .06 * s, b0 = bot ?? v - r - .0275;       // bot: the height the ring bases reach down to (the rail's teeth)
  k.cyl('dark', u - .09 * s, u + .22 * s, v, r, r, 0, 20);
  k.cyl('dark', u + .22 * s, u + .30 * s, v, r, .0268 * s, 0, 20); k.cyl('dark', u + .30 * s, u + .36 * s, v, .0268 * s, .0268 * s, 0, 20);
  k.cyl('dark', u - .15 * s, u - .09 * s, v, .0208 * s, .0165 * s, 0, 20); k.cyl('rubber', u - .158 * s, u - .15 * s, v, .0212 * s, .0212 * s, 0, 20);
  k.tube('rubber', u + .34 * s, u + .358 * s, v, .0262 * s, .0232 * s, 0, 24); k.disc('glass', u + .346 * s, v, .0234 * s);
  k.tube('dark', u + .356 * s, u + .362 * s, v, .0272 * s, .0244 * s, 0, 24);
  k.box('dark', tu, v + r + .003, .024, .008, .024); knurl(k, 'dark', tu, v + r + .0115, 0, .0122 * Math.min(1, s), .01, 28, .0008, 'v');
  { const c = new THREE.CylinderGeometry(.0108 * Math.min(1, s), .0118 * Math.min(1, s), .002, 24); c.translate(0, v + r + .0175, -tu); k.add('steel', c); }
  k.box('nickel', tu + .0124 * Math.min(1, s), v + r + .0115, .0006, .006, .0012);
  k.box('dark', tu, v, .024, .024, (r + .003) * 2); knurl(k, 'dark', tu, v, r + .0085, .0118 * Math.min(1, s), .01, 28, .0008, 'x');
  { const c = new THREE.CylinderGeometry(.0105 * Math.min(1, s), .0114 * Math.min(1, s), .002, 24); c.rotateZ(-Math.PI / 2); c.translate(r + .0145, v, -tu); k.add('steel', c); }
  knurl(k, 'dark', tu, v, -r - .0062, .0088 * Math.min(1, s), .008, 22, .0007, 'x');
  knurl(k, 'rubber', u - .112 * s, v, 0, .0182 * s, .016 * s, 36, .0009, 'u');
  k.ext('dark', [[u - .116 * s, v + .0175 * s], [u - .108 * s, v + .0175 * s], [u - .106 * s, v + .028 * s], [u - .114 * s, v + .029 * s]], .004, { r: .0012, b: .0003 });
  knurl(k, 'dark', u - .14 * s, v, 0, .0216 * s, .01 * s, 40, .0008, 'u');
  for (const a of [-.04 * s, .13 * s]) {
    const top = v - r * .6; k.tube('steel', u + a - .012, u + a + .012, v, r + .0033, r, 0, 18); k.box('dark', u + a, (top + b0 + .006) / 2, .024, top - b0 - .006, .018); k.box('dark', u + a, b0 + .0035, .03, .007, .03);
    for (const du of [-.007, .007]) for (const x of [-1, 1]) screw(k, u + a + du, v + r * .55, x * (r + .0034), .0017, x, { hex: true });
    screw(k, u + a, b0 + .0035, .0152, .0022, 1, { hex: true });
  }
  k.anchor('sight', u - .158 * s, v);
}
/* [armes-1p] folded bipod: legs with their extension collars and lock buttons, rubber feet, the clamp with its screw */
function bipod(k, u0, u1, v, x = .017) {
  for (const s of [-x, x]) {
    k.cyl('steel', u0, u1, v, .0048, .0042, s, 8); k.box('rubber', u0, v, .022, .012, .012, s);
    knurl(k, 'dark', (u0 + u1) / 2 + .02, v, s, .0058, .008, 10, .0006, 'u'); xcyl(k, 'steel', (u0 + u1) / 2 + .03, v + .0045, s, .0016, .0028, 8);
  }
  k.box('dark', u1 + .002, v + .008, .024, .02, x * 2 + .014); screw(k, u1 + .002, v + .008, x + .007, .0024, 1, { hex: true });
}
/* hand-held ammunition item ('held' part, built in left-hand space: Y runs along the fingers) */
function heldRounds(k, n, R, r, len, tipMat = 'steel') {
  k.part('held');
  const cy = .078, cz = .022 + R + r;
  for (let i = 0; i < n; i++) {
    const a = i * Math.PI * 2 / n, x = n > 1 ? Math.cos(a) * R : 0, z = cz + (n > 1 ? Math.sin(a) * R : 0);
    const g = new THREE.CylinderGeometry(r, r, len, 10); g.translate(x, cy, z); k.add('brass', g);
    const tip = new THREE.CylinderGeometry(r * .32, r * .94, len * .5, 10); tip.translate(x, cy + len * .75, z); k.add(tipMat, tip);
  }
  if (n > 1) { const kb = new THREE.CylinderGeometry(R * .95, R * .95, .014, 12); kb.translate(0, cy - len * .5 - .007, cz); k.add('dark', kb); }
  k.part('body');
}

/* ---------- extra hand poses ---------- */
function cupPose(u, v) {
  const Y = new THREE.Vector3(.12, -.34, -.93).normalize(), Z = new THREE.Vector3(.96, 0, -.28).normalize(), X = new THREE.Vector3().crossVectors(Y, Z);
  return poseFrom(V(u, v, -.04).addScaledVector(Y, -.052), X, Y, [1.05, 1.1, 1.12, 1.1, .12]);
}
/* left hand beside a point: palm facing right, fingers forward, thumb up */
function sidePose(u, v, x, f = [.5, .55, .6, .6, .3]) {
  const Y = new THREE.Vector3(.12, .08, -1).normalize(), Z = new THREE.Vector3(1, .1, .12).normalize(), X = new THREE.Vector3().crossVectors(Y, Z);
  return poseFrom(V(u, v, x).addScaledVector(Z, -.022).addScaledVector(Y, -.078), X, Y, f);
}
function awayPose(ref) { return { p: new THREE.Vector3(-.36, -.62, .12), q: ref.q.clone(), f: new Float32Array([.7, .8, .85, .85, .5]) }; }
function shiftPose(ref, du, dv = 0, dx = 0) { return { p: ref.p.clone().add(V(du, dv, dx)), q: ref.q.clone(), f: new Float32Array(ref.f) }; }
const swing2 = (c, p, th) => [p[0] + (c[0] - p[0]) * Math.cos(th) - (c[1] - p[1]) * Math.sin(th), p[1] + (c[0] - p[0]) * Math.sin(th) + (c[1] - p[1]) * Math.cos(th)];   // [x, v] about a bore-parallel axis
function nest(w, child, parent) {
  const c = w.parts[child], p = w.parts[parent];
  c.position.sub(p.userData.pivot); p.add(c); c.userData.base = c.position.clone();
}

/* ---------- 7. Colosse H-50: slab-sided heavy pistol, bright slide over a dark frame ---------- */
function buildHP(k) {
  k.ext('dark', [[-.082, -.014], [.118, -.014], [.118, -.03], [.07, -.036], [0, -.038], [-.082, -.032]], .031);
  k.ext('poly', [[-.088, -.026], [-.006, -.034], [-.012, -.052], [-.02, -.078], [-.03, -.11], [-.04, -.146], [-.1, -.142], [-.104, -.09], [-.094, -.05]], .033, { r: .005 });
  for (const x of [-.0172, .0172]) k.ext('rubber', [[-.08, -.052], [-.03, -.056], [-.05, -.134], [-.094, -.13]], .002, { x, r: .006, b: .0004 });
  triggerGroup(k, .026, -.034, 'dark', { w: .031, kind: 'pistol' });
  k.box('dark', .09, -.033, .04, .004, .02);
  k.pin('steel', .04, -.022, .0032, .033); k.pin('steel', -.05, -.022, .003, .033);
  k.ext('steel', [[-.097, .012], [-.084, .014], [-.084, -.008], [-.092, -.01]], .008, { r: .002 });
  k.part('slide');
  k.ext('nickel', [[-.086, -.014], [.132, -.014], [.14, -.006], [.14, .014], [.124, .036], [-.066, .038], [-.086, .028]], .03, { r: .003 });
  k.box('dark', .03, .0395, .17, .004, .012);
  for (let i = 0; i < 6; i++) k.box('rubber', -.03 + i * .026, .0405, .013, .0035, .0124);
  k.box('rubber', .012, .02, .05, .02, .004, .0135);
  for (let i = 0; i < 9; i++) k.box('dark', -.077 + i * .006, .008, .0025, .034, .0303);
  k.cyl('dark', .13, .146, .006, .0098, .0098, 0, 14); k.cyl('rubber', .1452, .1466, .006, .0062, .0062, 0, 12);
  k.box('dark', .121, .045, .012, .01, .0045); k.box('dot', .1147, .0485, .0012, .0024, .0024);
  for (const x of [-.007, .007]) k.box('dark', -.064, .0445, .012, .009, .007, x);
  k.box('dark', -.064, .0395, .013, .003, .024);
  k.anchor('sight', .1147, .0485);
  k.part('mag');
  k.ext('steel', [[-.014, -.036], [-.068, -.036], [-.094, -.144], [-.042, -.148]], .02, { r: .002 });
  k.ext('dark', [[-.038, -.144], [-.1, -.14], [-.104, -.154], [-.04, -.158]], .031, { r: .003 });
  k.part('body'); k.anchor('muzzle', .148, .006); k.anchor('eject', .012, .028, .013);
  return { grip: [-.058, -.088, .26], cup: [-.06, -.072], mag: [-.068, -.132], rack: [-.062, .024], scripts: w => ({ tac: pistolReload(w, false), empty: pistolReload(w, true) }) };
}

/* ---------- 8. Verdict .44: six-shot revolver, swing-out cylinder, wood grip ---------- */
function buildREV(k) {
  const cv = .0015, bv = .013, pv = [.03, -.022, -.012];
  k.ext('paint', [[-.07, .012], [-.05, .03], [.066, .03], [.066, -.024], [.03, -.024], [.02, -.034], [-.03, -.03], [-.06, -.012]], .018, { r: .004, holes: [[[-.002, -.0195], [-.002, .0225], [.06, .0225], [.06, -.0195]]], hr: .002 });
  k.ext('paint', [[.064, -.012], [.21, -.012], [.214, -.004], [.214, .026], [.064, .026]], .021, { r: .004 });
  k.cyl('steel', .212, .2168, bv, .0085, .0085, 0, 14); k.cyl('rubber', .2164, .2174, bv, .0056, .0056, 0, 12);
  k.box('dark', .132, .0285, .15, .005, .009); for (let i = 0; i < 5; i++) k.box('rubber', .078 + i * .027, .0283, .014, .0052, .0094);
  k.ext('dark', [[.176, .03], [.208, .03], [.204, .044], [.196, .044]], .004, { r: .001, b: .0004 });
  k.box('dot', .1955, .0425, .0012, .003, .0026);
  for (const x of [-.006, .006]) k.box('dark', -.042, .0375, .014, .012, .005, x);
  k.box('dark', -.042, .0325, .016, .004, .018);
  k.anchor('sight', .1955, .0425);
  triggerGroup(k, .01, -.03, 'paint', { w: .018, kind: 'none', mag: false });
  k.ext('wood', [[-.064, .01], [-.03, -.018], [-.018, -.034], [-.028, -.062], [-.036, -.094], [-.044, -.122], [-.098, -.118], [-.1, -.08], [-.09, -.03]], .03, { r: .008 });
  k.pin('brass', -.062, -.07, .005, .0308);
  // [armes-1p] checkered grip panels, sideplate screws, the cylinder latch with its grooves, a front-sight insert
  for (const x of [-1, 1]) for (let i = 0; i < 7; i++) k.box('dark', -.064 + i * .0013, -.034 - i * .0115, .028, .0009, .0004, x * .0152);
  for (const [u, v] of [[-.04, .018], [.035, .02], [-.024, -.016]]) screw(k, u, v, -.009, .0021, -1);
  k.ext('steel', [[-.016, .0], [-.004, .0], [-.003, .006], [-.016, .006]], .002, { x: -.0098, r: .0015, b: .0004 }); for (let i = 0; i < 4; i++) k.box('dark', -.0135 + i * .0025, .003, .0008, .005, .0004, -.011);
  k.box('red', .1955, .0405, .0016, .0028, .0042);
  k.part('hammer', [-.066, .008]);
  k.ext('steel', [[-.064, .004], [-.056, .03], [-.064, .037], [-.084, .035], [-.074, .026], [-.076, .006]], .008, { r: .002 });
  for (let i = 0; i < 4; i++) k.box('dark', -.071 - i * .0028, .0355 + i * .0004, .0009, .0012, .0084);       // spur checkering
  k.part('crane', pv);
  k.box('paint', .062, -.016, .01, .014, .012, -.005); k.cyl('steel', .0, .064, pv[1], .003, .003, pv[2], 8);
  k.part('drum', [.029, cv]);
  { // [armes-1p] a real fluted cylinder: six concave flutes cut along the front two thirds, a plain band at the rear, chamber mouths in front
    const R = .0195, d = .0192, rn = .0052, phi = Math.acos((R * R + d * d - rn * rn) / (2 * R * d)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), sh = new THREE.Shape();
    for (let i = 0; i < 6; i++) {
      const b = i * Math.PI / 3 + Math.PI / 6, nb = b + Math.PI / 3;
      for (let j = 0; j <= 8; j++) { const a = b + phi + (nb - phi - b - phi) * j / 8, p = [Math.cos(a) * R, cv + Math.sin(a) * R]; if (i === 0 && j === 0) sh.moveTo(p[0], p[1]); else sh.lineTo(p[0], p[1]); }
      const cx = Math.cos(nb) * d, cy = Math.sin(nb) * d, mid = nb + Math.PI, d1 = wrap(Math.atan2(Math.sin(nb - phi) * R - cy, Math.cos(nb - phi) * R - cx) - mid), d2 = wrap(Math.atan2(Math.sin(nb + phi) * R - cy, Math.cos(nb + phi) * R - cx) - mid);
      for (let j = 1; j < 8; j++) { const a = mid + d1 + (d2 - d1) * j / 8; sh.lineTo(cx + Math.cos(a) * rn, cv + cy + Math.sin(a) * rn); }
    }
    const g = new THREE.ExtrudeGeometry(sh, { depth: .034, bevelEnabled: true, bevelThickness: .0008, bevelSize: .0008, bevelOffset: -.0008, bevelSegments: 1, curveSegments: 1, steps: 1 }); g.translate(0, 0, -.0576); k.add('steel', g, true);
    k.cyl('steel', .0, .0232, cv, .0195, .0195, 0, 30); k.cyl('steel', .0, .0012, cv, .0186, .0195, 0, 30);
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; k.disc('rubber', .0585, cv + Math.cos(a) * .0115, .0044, Math.sin(a) * .0115); k.disc('brass', -.0003, cv + Math.cos(a) * .0115, .0052, Math.sin(a) * .0115); k.disc('rubber', -.0006, cv + Math.cos(a) * .0115, .0016, Math.sin(a) * .0115); }
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + Math.PI / 6; k.box('dark', .0035, cv + Math.cos(a) * .0192, .0034, .0016, .0016, Math.sin(a) * .0192); }       // cylinder stop notches
  }
  k.part('ejector', [.029, cv]);
  k.cyl('steel', .058, .104, cv, .0028, .0028, 0, 8); k.cyl('steel', .1, .107, cv, .0044, .0044, 0, 8); k.cyl('steel', -.0014, .0002, cv, .006, .006, 0, 6);
  heldRounds(k, 6, .0115, .0048, .03);
  k.anchor('muzzle', .219, bv); k.anchor('eject', .0, cv, -.03);
  const oc = swing2([0, cv], [pv[2], pv[1]], 1.4);       // cylinder centre when swung out
  k.anchor('drop', -.02, oc[1], oc[0]);
  return {
    grip: [-.066, -.07, .3], cup: [-.068, -.054], mag: [-.07, -.1],
    poses: P => ({ crane: sidePose(.03, cv - .006, -.036), rod: sidePose(.12, oc[1] + .004, oc[0] - .016, [.2, .25, .3, .3, .2]), load: sidePose(-.05, oc[1] + .004, oc[0] - .034, [.75, .8, .85, .85, .5]) }),
    post(w) { nest(w, 'drum', 'crane'); nest(w, 'ejector', 'crane'); },
    scripts: w => { const s = revolverReload(w); return { tac: s, empty: s }; },
    onFire(w) { w.st.rotT += Math.PI / 3; w.st.cock = 1; },
    animate(w, a, dt) {
      const P = w.parts, st = w.st;
      st.rot += (st.rotT - st.rot) * Math.min(1, dt * 26); st.cock = Math.max(0, st.cock - dt * 9);
      P.crane.rotation.z = a.cyl * 1.4; P.drum.rotation.z = st.rot + a.cyl * .6;
      P.ejector.position.z = P.ejector.userData.base.z + a.rod * .024;
      P.hammer.rotation.x = Math.sin(st.cock * Math.PI) * .7;
    },
  };
}
function revolverReload(w) {
  const P = w.poses;
  return {
    ev: [[.11, 'cylOpen'], [.26, 'cylEject'], [.265, '$drop'], [.275, '$drop'], [.285, '$drop'], [.295, '$drop'], [.305, '$drop'], [.315, '$drop'], [.46, 'pouch'], [.66, 'cylLoad'], [.85, 'cylClose']],
    attach: null, tilt: [0, .12, .5],
    lh: [[0, P.rest], [.07, P.crane], [.13, P.crane], [.21, P.rod], [.33, P.rod], [.42, P.pouch], [.5, P.pouch], [.63, P.load], [.71, P.load], [.79, P.crane], [.87, P.crane], [.96, P.rest], [1, P.rest]],
    run(a, t) {
      a.cyl = seg(.09, .16, t) * (1 - seg(.82, .88, t));
      a.rod = seg(.23, .265, t) * (1 - seg(.29, .34, t)); a.lhZ = a.rod * .024 + seg(.63, .665, t) * (1 - seg(.67, .72, t)) * -.02;
      a.rigRX = .5 * seg(.14, .22, t) * (1 - seg(.33, .43, t)) - .26 * seg(.46, .58, t) * (1 - seg(.74, .84, t));
      a.held = t > .49 && t < .665 ? 1 : 0;
    },
  };
}

/* ---------- 9. Guêpe MP-3: machine pistol with ported barrel and a long stick magazine ---------- */
function buildMP(k) {
  k.ext('poly', [[-.071, -.012], [.108, -.012], [.108, -.03], [.06, -.03], [.036, -.029], [-.004, -.031], [-.03, -.03], [-.071, -.027]], .0285);
  k.ext('poly', [[-.075, -.023], [-.006, -.028], [-.009, -.044], [-.018, -.052], [-.011, -.061], [-.021, -.07], [-.015, -.08], [-.026, -.09], [-.022, -.102], [-.032, -.124], [-.083, -.122], [-.089, -.083], [-.082, -.046]], .0305, { r: .004 });
  for (let i = 0; i < 7; i++) { const a = -.09 + i * .0095; k.box('rubber', -.047 + i * .0007 + a * .08, a, .056, .0034, .0313); }
  triggerGroup(k, .021, -.027, 'poly', { w: .0285, kind: 'pistol' });
  k.ext('poly', [[.06, -.03], [.106, -.03], [.102, -.05], [.07, -.055]], .024, { r: .004 });
  k.pin('steel', .034, -.019, .003, .03); k.pin('steel', -.046, -.018, .0028, .03);
  k.box('red', -.03, -.008, .008, .004, .0295);
  k.cyl('steel', .1, .15, .002, .0066, .0066, 0, 12);
  k.ext('dark', [[.134, -.012], [.176, -.012], [.18, -.006], [.18, .018], [.176, .022], [.134, .022]], .024, { r: .003 });
  for (let i = 0; i < 3; i++) k.box('rubber', .146 + i * .011, .0215, .005, .004, .014);
  k.cyl('rubber', .1795, .1806, .002, .0048, .0048, 0, 10);
  k.part('slide');
  k.ext('dark', [[-.076, -.012], [.106, -.012], [.112, -.006], [.112, .014], [.102, .0235], [-.058, .0255], [-.076, .018]], .0272, { r: .003 });
  k.box('rubber', .018, .0135, .044, .018, .004, .0122);
  for (let i = 0; i < 8; i++) k.box('steel', -.067 + i * .0058, .004, .0024, .029, .0276);
  k.box('rubber', .068, .0245, .05, .003, .012);
  k.box('dark', .095, .0285, .009, .007, .004); k.box('dot', .0912, .0325, .0012, .0022, .0022);
  for (const x of [-.0065, .0065]) k.box('dark', -.058, .029, .011, .0075, .0065, x);
  k.box('dark', -.058, .0245, .012, .003, .022);
  k.anchor('sight', .0912, .0325);
  k.part('mag');
  k.ext('steel', [[-.012, -.03], [-.06, -.03], [-.094, -.19], [-.048, -.194]], .019, { r: .002 });
  for (let i = 0; i < 4; i++) k.box('dark', -.064 - i * .0045, -.132 - i * .014, .044, .0028, .0196);
  k.ext('poly', [[-.044, -.19], [-.1, -.186], [-.103, -.199], [-.045, -.203]], .029, { r: .003 });
  k.part('body'); k.anchor('muzzle', .183, .002); k.anchor('eject', .018, .018, .012);
  return { grip: [-.05, -.075, .24], cup: [-.052, -.06], mag: [-.076, -.172], rack: [-.055, .014], scripts: w => ({ tac: pistolReload(w, false), empty: pistolReload(w, true) }) };
}

/* ---------- 10. Lame K-1: fighting knife ---------- */
function buildKNIFE(k) {
  const C = [-.03, -.072], T = .5, L = pts => rot2(pts, C[0], C[1], Math.PI / 2 - T);
  k.ext('poly', L([[-.058, -.0125], [.05, -.014], [.056, 0], [.05, .014], [-.058, .0125], [-.066, 0]]), .024, { r: .005 });
  for (let i = 0; i < 6; i++) { const a = -.04 + i * .015; k.ext('rubber', L([[a, -.0145], [a + .006, -.0145], [a + .006, .0145], [a, .0145]]), .0246, { r: .001, b: 0 }); }
  k.ext('steel', L([[-.066, -.011], [-.08, -.008], [-.08, .008], [-.066, .011]]), .02, { r: .003 });
  k.ext('steel', L([[.05, -.027], [.06, -.027], [.06, .021], [.05, .021]]), .03, { r: .003 });
  k.ext('blade', L([[.06, -.017], [.19, -.015], [.238, .007], [.2, .014], [.06, .014]]), .0042, { r: .0012, b: .0016 });
  k.ext('dark', L([[.072, .002], [.178, .003], [.178, .008], [.072, .008]]), .0046, { r: .001, b: 0 });
  for (let i = 0; i < 5; i++) { const a = .068 + i * .009; k.ext('dark', L([[a, .0125], [a + .004, .0125], [a + .004, .0145], [a, .0145]]), .0046, { r: .0004, b: 0 }); }
  const tip = L([[.238, .007]])[0];
  k.anchor('muzzle', tip[0], tip[1]); k.anchor('sight', tip[0], tip[1]); k.anchor('eject', C[0], C[1]);
  return {
    grip: [C[0], C[1], T], oneHand: true,
    poses: P => ({ rest: awayPose(P.rest) }),
    scripts: w => ({ act: [knifeSlash(w, 1), knifeStab(w)] }),
  };
}
function knifeSlash(w, dir) {
  const P = w.poses;
  return {
    ev: [[.14, 'swing']], attach: null, tilt: [0, 0, 0], lh: [[0, P.rest], [1, P.rest]],
    run(a, t) {
      const wind = seg(0, .16, t) * (1 - seg(.16, .3, t)), k = seg(.16, .4, t) * (1 - seg(.56, 1, t));
      a.rigX = dir * (wind * .08 - k * .36); a.rigY = wind * .05 - k * .04; a.rigZ = wind * .03 - k * .1;
      a.rigRY = dir * (-wind * .3 + k * .55); a.rigRZ = dir * (-wind * .25 + k * .85); a.rigRX = -k * .5;
    },
  };
}
function knifeStab(w) {
  const P = w.poses;
  return {
    ev: [[.16, 'stab']], attach: null, tilt: [0, 0, 0], lh: [[0, P.rest], [1, P.rest]],
    run(a, t) {
      const wind = seg(0, .16, t) * (1 - seg(.16, .28, t)), k = seg(.16, .32, t) * (1 - seg(.5, 1, t));
      a.rigX = -k * .12; a.rigY = wind * .02 + k * .06; a.rigZ = wind * .09 - k * .3;
      a.rigRX = wind * .2 - k * 1.0; a.rigRZ = -k * .3; a.rigRY = k * .18;
    },
  };
}

/* ---------- 11. Lynx MK-4: generic modern carbine, slim free-float guard, open ring sight ---------- */
function buildCAR(k) {
  recv(k, 'paint', -.13, .118, -.012, .03, .04);
  lower(k, 'dark', -.13, .118, -.012, .035);
  k.ext('dark', [[.114, -.012], [.114, -.04], [.07, -.048], [.058, -.036], [.058, -.012]], .0385, { r: .002, b: .0005 });
  hguard(k, 'dark', .112, .372, -.019, .028, .039, 7);
  k.rail(-.126, .368, .034);
  k.cyl('steel', .1, .43, .004, .0085, .0076);
  k.cyl('dark', .336, .362, .004, .0125, .0125, 0, 10); k.cyl('steel', .12, .35, .0185, .0032, .0032, 0, 6);
  muz(k, .425, .004, .0118, .05, 'hider');
  k.ext('poly', [[.196, -.019], [.25, -.019], [.244, -.036], [.222, -.04], [.203, -.03]], .028, { r: .004 });
  const grip = pgrip(k, -.056, -.04);
  triggerGroup(k, .015, -.04, 'poly', { w: .035 });
  k.pin('steel', -.094, -.024, .0034, .036); k.pin('steel', .097, -.03, .0034, .036);
  k.box('steel', -.04, -.024, .022, .007, .0365);
  stockTele(k, -.128, .006);
  k.box('dark', .336, .0415, .03, .008, .018);
  holo(k, .02, .0375);
  action(k, .006, .012, .04, { rear: [-.14, .03] });
  const mag = boxMag(k, .086, -.04, { len: .15, d: .056, w: .023, curve: .03, mat: 'steel', ribs: 4 });
  k.part('body'); k.anchor('muzzle', .478, .004); k.anchor('eject', .006, .014, .02);
  return { grip, support: [.255, -.024], mag, charge: [-.14, .03], handle: .074 };
}

/* ---------- 12. Kodiak R-47: stamped steel and wood, curved magazine, hooded post ---------- */
function buildAKR(k) {
  k.ext('steel', [[-.14, -.032], [.112, -.032], [.12, -.024], [.12, .016], [-.12, .016], [-.14, .006]], .038, { r: .004 });
  k.ext('dark', [[-.122, .016], [.07, .016], [.088, .026], [.07, .036], [-.1, .037], [-.122, .028]], .036, { r: .006 });
  for (let i = 0; i < 4; i++) k.box('rubber', -.08 + i * .036, .0372, .006, .002, .03);
  k.pin('steel', -.1, -.012, .003, .04); k.pin('steel', .02, -.02, .003, .04); k.pin('steel', .09, -.016, .003, .04);
  k.ext('wood', [[.12, -.034], [.3, -.028], [.31, -.018], [.31, .004], [.12, .004]], .046, { r: .007 });
  k.ext('wood', [[.142, .012], [.29, .012], [.29, .034], [.142, .036]], .032, { r: .009 });
  k.cyl('steel', .1, .5, 0, .0086, .008, 0, 14);
  k.cyl('steel', .29, .37, .026, .0072, .0072, 0, 10);
  k.ext('dark', [[.356, -.012], [.386, -.012], [.386, .036], [.37, .036], [.356, .02]], .022, { r: .003 });
  k.cyl('steel', .31, .47, -.016, .0026, .0026, 0, 6);
  k.cyl('dark', .498, .536, 0, .011, .011, 0, 12); k.ext('dark', [[.53, -.011], [.548, -.011], [.538, .011], [.53, .011]], .02, { r: .002 });
  k.box('dark', .448, .016, .02, .032, .014);
  k.box('dark', .104, .0235, .034, .013, .026);
  irons(k, .112, .448, .0445, 'notch');
  const grip = pgrip(k, -.058, -.032, 'wood', .03);
  triggerGroup(k, .012, -.032, 'dark', { w: .038, mag: false });
  k.ext('wood', [[-.14, .012], [-.14, -.03], [-.2, -.044], [-.3, -.078], [-.4, -.092], [-.404, .0], [-.33, .008], [-.2, .014]], .04, { r: .008 });
  k.ext('steel', [[-.402, .002], [-.412, .004], [-.414, -.096], [-.4, -.096]], .042, { r: .003 });
  action(k, .0, .0, .038, { side: [.07, .004] });
  const mag = boxMag(k, .07, -.042, { len: .17, d: .062, w: .025, curve: .085, mat: 'steel', ribs: 5 });
  k.part('body'); k.anchor('muzzle', .55, 0); k.anchor('eject', .0, .004, .02);
  return { grip, support: [.22, -.03], mag, charge: [.07, .006], handle: .07, sideCharge: true };
}

/* ---------- 13. Trident B3: bullpup burst rifle, magazine behind the grip, bridge optic ---------- */
function buildBRST(k) {
  k.ext('paint', [[-.33, -.076], [-.33, .028], [-.3, .04], [.1, .04], [.21, .024], [.228, .006], [.228, -.022], [.07, -.03], [.046, -.042], [-.03, -.042], [-.062, -.05], [-.2, -.05], [-.225, -.078]], .046, { r: .007, holes: [[[.118, -.016], [.118, .004], [.2, .004], [.2, -.012]]], hr: .004 });
  k.ext('rubber', [[-.328, .03], [-.344, .034], [-.348, -.08], [-.327, -.08]], .05, { r: .004 });
  for (let i = 0; i < 6; i++) k.box('rubber', -.3 + i * .014, -.012, .006, .05, .0468);
  k.ext('dark', [[-.21, -.05], [-.104, -.05], [-.104, -.064], [-.21, -.068]], .04, { r: .003 });
  k.cyl('steel', .2, .33, .004, .0086, .0078); muz(k, .325, .004, .012, .046, 'hider');
  k.ext('poly', [[.07, -.03], [.2, -.022], [.2, -.046], [.09, -.054]], .04, { r: .008 });
  k.rail(-.12, .12, .044);
  const grip = pgrip(k, -.058, -.042); triggerGroup(k, .014, -.042, 'paint', { w: .046, mag: false });
  k.pin('steel', -.26, .0, .0036, .048); k.pin('steel', -.09, -.03, .0034, .048); k.pin('steel', .16, .012, .0034, .048);
  prism(k, .0, .0475);
  action(k, -.15, .012, .046, { side: [.12, .02] });
  const mag = boxMag(k, -.156, -.058, { len: .14, d: .058, w: .024, rake: -.02, curve: .012, mat: 'poly', base: 'rubber', ribs: 4 });
  k.part('body'); k.anchor('muzzle', .374, .004); k.anchor('eject', -.15, .014, .024);
  return { grip, support: [.15, -.036], mag, charge: [.12, .022], handle: .06, sideCharge: true };
}

/* ---------- 14. Sentence BR-8: full-power battle rifle, ribbed guard, straight magazine ---------- */
function buildBAT(k) {
  recv(k, 'paint', -.14, .14, -.014, .032, .044);
  lower(k, 'dark', -.14, .14, -.014, .04, .03, .05);
  k.ext('poly', [[.14, -.03], [.4, -.024], [.41, -.016], [.41, .022], [.4, .028], [.14, .03]], .05, { r: .008 });
  for (let i = 0; i < 9; i++) k.box('rubber', .165 + i * .026, .0, .009, .05, .0508);
  k.rail(-.13, .14, .036);
  k.cyl('steel', .12, .58, .004, .0108, .0092, 0, 16);
  k.cyl('dark', .41, .45, .004, .015, .015, 0, 12); k.box('dark', .43, .022, .02, .02, .014);
  k.cyl('steel', .15, .42, .021, .004, .004, 0, 6);
  muz(k, .575, .004, .0128, .07, 'hider');
  const grip = pgrip(k, -.056, -.044); triggerGroup(k, .014, -.044, 'poly', { w: .04 });
  k.pin('steel', -.1, -.026, .0036, .041); k.pin('steel', .11, -.03, .0036, .041);
  k.box('steel', -.04, -.026, .022, .007, .0415);
  stockSolid(k, -.14, .004, 'paint', .28, .06, { hole: true, w: .04 });
  prism(k, -.01, .0395);
  action(k, .01, .012, .044, { side: [.1, .02] });
  const mag = boxMag(k, .09, -.044, { len: .12, d: .068, w: .028, rake: -.008, mat: 'steel', ribs: 2 });
  k.part('body'); k.anchor('muzzle', .65, .004); k.anchor('eject', .01, .014, .022);
  return { grip, support: [.29, -.03], mag, charge: [.1, .022], handle: .07, sideCharge: true };
}

/* ---------- 15. Frelon M-9: compact SMG with the magazine inside the grip ---------- */
function buildPDW(k) {
  recv(k, 'paint', -.1, .17, -.02, .034, .04);
  k.ext('poly', [[-.062, -.02], [-.004, -.02], [.002, -.126], [-.052, -.132]], .034, { r: .005 });
  for (let i = 0; i < 9; i++) k.box('rubber', -.028 - i * .0006, -.036 - i * .0098, .054, .0034, .0346);
  triggerGroup(k, .03, -.02, 'poly', { w: .04, mag: false });
  k.ext('poly', [[.066, -.02], [.168, -.02], [.16, -.046], [.132, -.056], [.08, -.05]], .034, { r: .006 });
  for (let i = 0; i < 4; i++) k.box('rubber', .092 + i * .018, -.036, .007, .024, .0346);
  k.cyl('steel', .15, .262, .008, .0072, .0072);
  k.tube('dark', .17, .245, .008, .0155, .0108, 0, 16);
  for (let i = 0; i < 4; i++) k.cyl('rubber', .182 + i * .015, .188 + i * .015, .008, .0158, .0158, 0, 14);
  k.rail(-.09, .165, .04);
  k.pin('steel', -.08, -.004, .0034, .042); k.pin('steel', .13, -.006, .0034, .042);
  stockWire(k, -.1, .018, .17);
  reflex(k, .03, .0435);
  action(k, .05, .012, .04, {});
  k.part('handle'); k.box('steel', .1, .026, .016, .01, .012, -.024); k.box('dark', .1, .026, .01, .016, .01, -.034);
  k.part('mag', [-.03, -.02]);
  k.ext('steel', [[-.008, -.014], [-.05, -.014], [-.046, -.215], [-.004, -.212]], .02, { r: .003 });
  for (let i = 0; i < 4; i++) k.box('dark', -.026, -.14 - i * .018, .042, .0028, .0206);
  k.ext('poly', [[.0, -.21], [-.05, -.213], [-.05, -.226], [.0, -.223]], .028, { r: .003 });
  k.part('body'); k.anchor('muzzle', .265, .008); k.anchor('eject', .05, .014, .02);
  return { grip: [-.03, -.074, .06], support: [.118, -.05], mag: [-.027, -.19], charge: [.1, .026], handle: .05, sideCharge: true };
}

/* ---------- 16. Mastiff 45: heavy slow-firing SMG, wood furniture, finned barrel ---------- */
function buildHSMG(k) {
  recv(k, 'paint', -.115, .14, -.03, .036, .044);
  k.ext('dark', [[.05, -.03], [.122, -.03], [.118, -.052], [.054, -.052]], .034, { r: .003 });
  k.cyl('steel', .12, .31, .006, .0108, .0098, 0, 16);
  for (let i = 0; i < 9; i++) k.cyl('dark', .148 + i * .0125, .1535 + i * .0125, .006, .0172, .0172, 0, 14);
  muz(k, .3, .006, .0138, .044, 'comp');
  k.ext('wood', [[.14, -.032], [.262, -.028], [.268, -.02], [.268, -.006], [.14, -.004]], .044, { r: .007 });
  for (let i = 0; i < 3; i++) k.box('dark', .17 + i * .03, -.018, .004, .024, .0445);
  const grip = pgrip(k, -.058, -.03, 'wood', .031); triggerGroup(k, .012, -.03, 'dark', { w: .044 });
  k.pin('steel', -.09, -.012, .0036, .046); k.pin('steel', .1, -.014, .0036, .046);
  k.ext('wood', [[-.115, .02], [-.115, -.028], [-.17, -.046], [-.26, -.082], [-.33, -.094], [-.336, .0], [-.27, .008], [-.17, .015]], .04, { r: .008 });
  k.ext('steel', [[-.334, .002], [-.344, .004], [-.346, -.098], [-.332, -.098]], .042, { r: .003 });
  k.box('dark', .008, .04, .21, .005, .014);
  irons(k, -.07, .29, .0555, 'ring');
  k.box('dark', .29, .026, .016, .026, .012);
  action(k, .02, .014, .044, { side: [.07, .02] });
  const mag = boxMag(k, .086, -.04, { len: .2, d: .04, w: .022, mat: 'steel', ribs: 5 });
  k.part('body'); k.anchor('muzzle', .346, .006); k.anchor('eject', .02, .016, .022);
  return { grip, support: [.2, -.03], mag, charge: [.07, .022], handle: .06, sideCharge: true };
}

/* ---------- 17. Ouragan A-12: box-fed automatic shotgun ---------- */
function buildASG(k) {
  recv(k, 'paint', -.13, .15, -.036, .036, .05, .012);
  k.ext('dark', [[.024, -.036], [.13, -.036], [.126, -.058], [.028, -.058]], .044, { r: .003 });
  hguard(k, 'poly', .15, .41, -.04, .028, .054, 6, 0);
  for (let i = 0; i < 6; i++) k.box('rubber', .18 + i * .036, -.038, .016, .005, .04);
  k.rail(-.12, .4, .04);
  k.cyl('steel', .13, .57, .006, .0128, .0118, 0, 16);
  k.cyl('dark', .15, .44, -.02, .0105, .0105, 0, 12); k.cyl('steel', .44, .452, -.02, .0118, .0118, 0, 12); k.box('dark', .446, -.006, .014, .03, .014);
  k.tube('dark', .556, .612, .006, .0168, .0118, 0, 16);
  for (let i = 0; i < 4; i++) k.box('rubber', .604, .006 + (i < 2 ? .0145 : -.0145), .018, .006, .008, (i % 2 ? .0 : .0));
  const grip = pgrip(k, -.058, -.036); triggerGroup(k, -.004, -.036, 'dark', { w: .05 });
  k.pin('steel', -.1, -.012, .0038, .052); k.pin('steel', .12, -.016, .0038, .052);
  stockSolid(k, -.13, .008, 'poly', .26, .064, { hole: true });
  irons(k, -.08, .39, .066, 'ring');
  action(k, .02, .012, .05, { side: [.09, .018] });
  const mag = boxMag(k, .078, -.046, { len: .14, d: .078, w: .036, rake: -.01, mat: 'poly', base: 'rubber', ribs: 3, shell: true });
  k.part('body'); k.anchor('muzzle', .616, .006); k.anchor('eject', .02, .014, .026);
  return { grip, support: [.28, -.044], mag, charge: [.09, .02], handle: .07, sideCharge: true, wide: true };
}

/* ---------- 18. Jumelle 2C: short side-by-side, break action, wood stock ---------- */
function buildDBS(k) {
  const hinge = [.058, -.02], bv = .01;
  k.ext('steel', [[-.095, -.028], [.052, -.03], [.062, -.022], [.062, -.008], [.002, -.008], [.002, .0235], [-.05, .0245], [-.095, .008]], .052, { r: .004 });
  k.ext('steel', [[-.078, .019], [-.02, .0245], [-.022, .0285], [-.074, .025]], .01, { r: .002 });
  for (const x of [-.0262, .0262]) k.ext('dark', [[-.08, -.018], [-.01, -.02], [-.014, .018], [-.06, .022]], .0008, { x, r: .008, b: 0 });
  triggerGroup(k, -.036, -.03, 'steel', { w: .052, kind: 'none', mag: false });
  k.ext('steel', [[-.018, -.028], [-.013, -.036], [-.016, -.048], [-.021, -.049], [-.02, -.038], [-.025, -.028]], .006, { r: .002, b: .0004, x: .008 });
  k.ext('wood', [[-.09, .018], [-.09, -.03], [-.064, -.04], [-.05, -.05], [-.06, -.072], [-.077, -.11], [-.12, -.114], [-.127, -.092], [-.131, -.058], [-.225, -.09], [-.36, -.116], [-.366, -.03], [-.29, -.022], [-.2, -.006], [-.13, .01]], .042, { r: .007 });       // [visée] the comb drops below the line of sight (it was level with it: a wedge under the eye when aiming)
  for (let i = 0; i < 6; i++) k.box('dark', -.08 - i * .002, -.072 - i * .0062, .03, .0018, .0425);
  k.ext('rubber', [[-.364, -.028], [-.378, -.024], [-.382, -.12], [-.36, -.12]], .045, { r: .005 });
  k.part('barrels', hinge);
  for (const x of [-.0128, .0128]) { k.cyl('steel', .002, .44, bv, .0125, .0118, x, 16); k.cyl('rubber', .4396, .4406, bv, .0098, .0098, x, 12); }
  k.box('dark', .22, bv + .0122, .43, .004, .008); k.box('steel', .22, bv - .011, .43, .006, .008);
  k.box('steel', .4275, bv + .0165, .008, .006, .003); k.cyl('brass', .424, .431, bv + .021, .0024, .0024, 0, 8);
  k.ext('wood', [[.068, -.03], [.24, -.024], [.25, -.014], [.25, .0], [.068, .0]], .05, { r: .007 });
  for (let i = 0; i < 4; i++) k.box('dark', .11 + i * .03, -.016, .003, .022, .0505);
  k.box('steel', .045, -.012, .05, .014, .03);
  k.part('rims', hinge);
  for (const x of [-.0128, .0128]) { k.disc('brass', .0014, bv, .0108, x); k.disc('steel', .001, bv, .003, x); }
  k.part('body');
  k.anchor('sight', .4275, bv + .0215); k.anchor('muzzle', .446, bv); k.anchor('eject', -.01, .04, 0);
  return {
    grip: [-.093, -.076, .14], support: [.16, -.03], wide: true, shell: [-.02, .03],       // [poignet v2] rake .34 -> .14: aiming, the hand sits just under the eye and its cuff reached the near plane
    poses: P => ({ port: sidePose(-.06, .05, -.03, [.7, .75, .8, .8, .5]) }),
    post(w) { nest(w, 'rims', 'barrels'); },
    scripts: w => ({ tac: breakReload(w, false), empty: breakReload(w, true) }),
    animate(w, a) { w.parts.barrels.rotation.x = -a.brk * .52; w.parts.rims.visible = a.rod < .5; },
  };
}
function breakReload(w, empty) {
  const P = w.poses, n = empty ? 2 : 1, s0 = .2, s1 = .82, step = (s1 - s0) / n, ports = new Float32Array(n), near = shiftPose(P.port, -.05, .03);
  const ev = [[.08, 'breakOpen'], [.13, '$eject0']], lh = [[0, P.rest], [.14, P.rest]];
  if (empty) ev.push([.15, '$eject0']);
  for (let i = 0; i < n; i++) {
    const a = s0 + step * i;
    lh.push([a + step * .2, P.pouch], [a + step * .3, P.pouch], [a + step * .64, near], [a + step * .76, P.port], [a + step * .85, P.port]);
    ports[i] = a + step * .76; ev.push([a + step * .2, 'pouch'], [ports[i], 'shell']);
  }
  lh.push([.9, P.rest], [1, P.rest]); ev.push([.92, 'breakClose']);
  return {
    ev, lh, attach: null, tilt: [.1, .12, .4],
    run(a, t) {
      a.brk = seg(.04, .12, t) * (1 - seg(.88, .94, t));
      a.lhY = -a.brk * .05 * (1 - seg(.14, .2, t) * (1 - seg(.86, .9, t)));       // the support hand rides the barrels down, then lets go
      a.heldShell = 0; a.rod = t > .13 && t < ports[n - 1] ? 1 : 0;        // rod = chambers shown empty
      for (let i = 0; i < n; i++) {
        const s = s0 + step * i, p = ports[i];
        if (t >= s + step * .26 && t < p) a.heldShell = 1;
        a.lhZ += -.02 * seg(p - step * .06, p, t) * (1 - seg(p, p + step * .12, t));
      }
    },
  };
}

/* ---------- 19. Cyclone G-6: six-barrel rotary gun carried at the hip ---------- */
function buildMINI(k) {
  const R = .03;
  k.ext('paint', [[-.13, -.05], [.1, -.05], [.12, -.04], [.12, .05], [.1, .06], [-.1, .06], [-.13, .04]], .09, { r: .01 });
  k.cyl('dark', .12, .2, 0, .056, .05, 0, 22); k.cyl('steel', .2, .214, 0, .05, .05, 0, 22);
  for (let i = 0; i < 6; i++) k.pin('steel', -.1 + i * .04, .04, .0032, .093);
  k.box('dark', -.02, .0, .16, .05, .002, .0452); k.box('dark', -.02, .0, .16, .05, .002, -.0452);
  k.ext('dark', [[-.13, .04], [-.13, -.04], [-.16, -.036], [-.16, .036]], .07, { r: .006 });
  const grip = pgrip(k, -.1, -.05, 'poly', .034); triggerGroup(k, -.03, -.05, 'dark');
  for (const x of [-.03, .03]) k.ext('dark', [[.03, .058], [.072, .058], [.064, .096], [.04, .096]], .007, { x, r: .003 });
  k.pin('dark', .052, .092, .009, .068);
  // side carrying grip for the support hand
  for (const u of [-.02, .11]) k.box('dark', u, .012, .014, .016, .05, -.066);
  k.cyl('rubber', -.03, .12, .012, .0125, .0125, -.092, 12);
  k.ext('dark', [[-.03, -.05], [.07, -.05], [.07, -.074], [-.03, -.074]], .06, { x: .02, r: .004 });
  k.part('mag', [.02, -.072]);
  k.ext('tan', [[-.06, -.072], [.1, -.072], [.1, -.19], [-.06, -.19]], .11, { r: .008 });
  k.box('dark', .02, -.075, .164, .008, .112); k.box('dark', .02, -.132, .006, .12, .112); k.box('steel', -.062, -.12, .008, .03, .03);
  k.box('rubber', .02, -.15, .09, .016, .002, .0555);
  k.part('barrels', [0, 0]);
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3, v = Math.cos(a) * R, x = Math.sin(a) * R;
    k.cyl('steel', .2, .72, v, .0084, .0076, x, 10); k.cyl('rubber', .7196, .7206, v, .0054, .0054, x, 8);
  }
  for (const u of [.3, .47, .64]) k.cyl('dark', u, u + .014, 0, .0435, .0435, 0, 18);
  k.cyl('dark', .7, .716, 0, .0445, .0445, 0, 18); k.cyl('steel', .2, .7, 0, .009, .009, 0, 8);
  k.part('body');
  k.anchor('muzzle', .726, R); k.anchor('eject', .06, -.045, .052); k.anchor('sight', .051, .12);
  return {
    grip, support: [.045, .012], mag: [.02, -.17], spin: 22,
    poses: P => {
      const X = new THREE.Vector3(0, .1, -1), Y = new THREE.Vector3(.3, .95, 0).normalize();
      return { rest: poseFrom(V(.045, .012, -.118).addScaledVector(Y, -.064), X, Y, [1.2, 1.24, 1.26, 1.26, .9]), charge: topPose(.0, .04, .03) };
    },
    scripts: w => { const s = miniReload(w); return { tac: s, empty: s }; },
  };
}
function miniReload(w) {
  const P = w.poses;
  return {
    ev: [[.14, 'magOut'], [.31, 'pouch'], [.6, 'magIn'], [.66, 'magTap'], [.8, 'boltForward']], attach: [.14, .6], tilt: [.16, .16, .5],
    lh: [[0, P.rest], ...magSwap(P, .08, .14, .31, .34, .6, .66), [.75, P.charge], [.83, P.charge], [.94, P.rest], [1, P.rest]],
    run(a, t) { a.magSeat = seg(.56, .605, t) * (1 - seg(.605, .66, t)); a.lhY = -.012 * seg(.78, .8, t) * (1 - seg(.8, .84, t)); a.rigY = .05 * seg(0, .1, t) * (1 - seg(.9, 1, t)); },
  };
}

/* ---------- 20. Éclair DM-9: semi-automatic marksman rifle with a prism optic ---------- */
function buildDMR(k) {
  recv(k, 'paint', -.135, .13, -.013, .031, .042);
  lower(k, 'dark', -.135, .13, -.013, .037, .029, .054);
  hguard(k, 'paint', .125, .47, -.02, .029, .042, 11);
  k.rail(-.125, .465, .035);
  k.cyl('steel', .11, .7, .004, .0098, .0086, 0, 16);
  k.cyl('dark', .45, .482, .004, .0135, .0135, 0, 10); k.cyl('steel', .14, .46, .019, .0034, .0034, 0, 6);
  k.cyl('dark', .69, .79, .004, .0155, .0155, 0, 16); k.cyl('steel', .79, .796, .004, .0155, .009, 0, 16);
  for (let i = 0; i < 5; i++) k.cyl('rubber', .704 + i * .017, .709 + i * .017, .004, .0158, .0158, 0, 14);
  bipod(k, .2, .44, -.031);
  const grip = pgrip(k, -.056, -.043); triggerGroup(k, .015, -.043, 'poly', { w: .037 });
  k.pin('steel', -.096, -.025, .0034, .039); k.pin('steel', .1, -.03, .0034, .039);
  stockSolid(k, -.135, .004, 'poly', .29, .06, { hole: true, cheek: true, w: .038 });
  k.cyl('dark', -.2, -.135, .008, .016, .016);
  prism(k, -.005, .0385, .056, .03);
  action(k, .008, .012, .042, { side: [.09, .02] });
  const mag = boxMag(k, .09, -.043, { len: .1, d: .064, w: .026, rake: -.006, curve: .012, mat: 'poly', base: 'rubber', ribs: 2 });
  k.part('body'); k.anchor('muzzle', .8, .004); k.anchor('eject', .008, .014, .021);
  return { grip, support: [.3, -.032], mag, charge: [.09, .022], handle: .07, sideCharge: true };
}

/* ---------- 21. Goliath .50: heavy bolt-action anti-materiel rifle ---------- */
function buildHSR(k) {
  k.ext('steel', [[-.14, -.02], [.17, -.02], [.182, -.01], [.182, .026], [.17, .035], [-.12, .035], [-.14, .024]], .046, { r: .006 });
  k.ext('paint', [[-.165, -.018], [.4, -.018], [.414, -.03], [.406, -.06], [.11, -.06], [.08, -.07], [.05, -.058], [-.04, -.058], [-.068, -.082], [-.12, -.082], [-.165, -.05]], .052, { r: .006, holes: slots(.2, .39, -.05, -.028, 7) });
  k.box('rubber', .29, -.064, .19, .006, .034);
  const grip = pgrip(k, -.058, -.058, 'poly', .034); triggerGroup(k, .02, -.058, 'dark', { w: .052, kind: 'none', mag: false });
  k.ext('paint', [[-.165, .008], [-.165, -.052], [-.24, -.07], [-.36, -.1], [-.47, -.108], [-.476, .014], [-.42, .02], [-.35, .034], [-.27, .038], [-.22, .016]], .046, { r: .008, holes: [[[-.25, -.012], [-.29, -.056], [-.38, -.074], [-.386, .004], [-.31, .012]]], hr: .006 });
  k.ext('rubber', [[-.474, .017], [-.494, .02], [-.498, -.114], [-.472, -.114]], .05, { r: .005 });
  k.ext('poly', [[-.28, .038], [-.36, .032], [-.36, .05], [-.28, .056]], .032, { r: .004 });
  k.cyl('steel', -.43, -.39, -.12, .008, .008, 0, 8); k.box('rubber', -.41, -.132, .03, .012, .03);
  k.cyl('steel', .17, 1.0, .006, .0165, .0118, 0, 18);
  for (const a of [0, 1, 2]) k.box('dark', .55, .006 + (a - 1) * .0075, .5, .0014, .0305);
  bigBrake(k, .99, 1.108, .006, .032, -.026, .026);       // [armes-1p] two chambers with real side windows (was a block with painted ports)
  k.box('dark', .03, .0345, .28, .004, .022);
  k.rail(-.1, .17, .042, .024);
  bipod(k, .42, .7, -.036, .02);
  k.ext('dark', [[.385, -.03], [.42, -.03], [.42, -.006], [.385, -.006]], .05, { r: .004 });
  scopeLong(k, .02, .098, 1.16, .0445);
  // [armes-1p] the magazine in front of the trigger guard (the guard was inside it, 1 cm from the grip): +7 cm; the reload reaches it at cfg.mag
  const mu = .07;
  k.part('mag', [.062 + mu, -.06]);
  k.ext('dark', [[.13 + mu, -.058], [-.004 + mu, -.058], [-.004 + mu, -.13], [.13 + mu, -.136]], .032, { r: .004 });
  for (let i = 0; i < 2; i++) k.box('rubber', .063 + mu, -.085 - i * .022, .13, .003, .0326);
  k.ext('poly', [[.134 + mu, -.13], [-.008 + mu, -.125], [-.01 + mu, -.142], [.136 + mu, -.148]], .038, { r: .003 });
  k.part('bolt', [0, .008]);
  k.cyl('steel', -.13, .09, .002, .0128, .0128, 0, 16);
  for (let i = 0; i < 4; i++) k.box('dark', -.06 + i * .03, .0152, .014, .0014, .008);
  k.cyl('dark', -.15, -.13, .002, .016, .016, 0, 16);
  k.box('steel', -.112, -.002, .011, .01, .036, .022);
  const ball = new THREE.SphereGeometry(.0115, 12, 10); ball.translate(.047, -.034, .112); k.add('poly', ball);
  const stem = new THREE.CylinderGeometry(.004, .004, .042, 8); stem.rotateZ(.82); stem.translate(.032, -.018, .112); k.add('steel', stem);
  k.part('body'); k.anchor('muzzle', 1.115, .006); k.anchor('eject', .014, .024, .024);
  return { grip, support: [.3, -.058], mag: [.132, -.128], boltKnob: [-.112, -.034, .047], boltTurn: true,
    scripts: w => ({ tac: sniperReload(w, false), empty: sniperReload(w, true), cycle: boltCycle(w) }) };
}

/* ---------- 22. Bélier RL-4: shoulder-fired launcher, the warhead rides in the muzzle ---------- */
function buildRL(k) {
  const tv = .09;
  k.cyl('paint', -.5, .3, tv, .043, .043, 0, 22);
  k.tube('paint', .3, .47, tv, .043, .0372, 0, 24); k.tube('dark', .44, .476, tv, .0485, .0372, 0, 24);
  k.cyl('dark', -.6, -.5, tv, .064, .043, 0, 22); k.tube('dark', -.612, -.6, tv, .066, .05, 0, 22);
  for (const u of [-.44, -.06, .25]) k.cyl('dark', u, u + .018, tv, .0456, .0456, 0, 22);
  k.cyl('poly', -.36, -.1, tv, .0468, .0468, 0, 22); for (let i = 0; i < 6; i++) k.cyl('rubber', -.34 + i * .04, -.325 + i * .04, tv, .0474, .0474, 0, 22);
  k.ext('rubber', [[-.31, tv - .04], [-.14, tv - .04], [-.15, tv - .072], [-.3, tv - .072]], .05, { r: .008 });
  k.ext('dark', [[-.09, tv - .038], [.06, tv - .038], [.06, 0], [-.066, 0], [-.09, .02]], .034, { r: .004 });
  const grip = pgrip(k, -.058, 0); triggerGroup(k, .014, 0, 'dark', { w: .034, kind: 'none', mag: false });
  k.ext('poly', [[.226, tv - .04], [.196, tv - .04], [.188, .02], [.192, -.05], [.2, -.06], [.226, -.06], [.234, -.05], [.232, .03]], .03, { r: .005 });
  for (let i = 0; i < 6; i++) k.box('rubber', .211, .006 - i * .0095, .046, .0035, .031);
  // side sight: rear ring and front post on a left-hand bracket
  const sx = -.066, sv = tv + .058;
  k.box('dark', -.03, tv + .012, .03, .012, .05, -.04); k.box('dark', -.03, sv - .024, .012, .03, .008, sx);
  k.tube('dark', -.034, -.026, sv, .0125, .0082, sx, 16);
  k.box('dark', .2, tv + .012, .03, .012, .05, -.04); k.box('dark', .2, sv - .016, .01, .04, .0035, sx);
  for (const d of [-.01, .01]) k.box('dark', .2, sv - .006, .008, .03, .0024, sx + d);
  k.anchor('sight', .2, sv, sx);
  // [armes-1p] venturi with its cooling flutes, tube bands with bolts, a stencilled label band, sling loops, the sight bracket's screws and range drum
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, g = new THREE.BoxGeometry(.0034, .004, .094); g.translate(0, .0545, 0); g.rotateX(-.2); g.rotateZ(a); g.translate(0, tv, .552); k.add('dark', g); }
  for (const u of [-.44, -.06, .25]) for (const s of [-1, 1]) screw(k, u + .009, tv, s * .0458, .0024, s, { hex: true });
  { const g = new THREE.CylinderGeometry(.0433, .0433, .07, 22, 1, true, Math.PI * .62, Math.PI * .5); g.rotateX(-Math.PI / 2); g.translate(0, tv, -.15); k.add('tan', g); }       // stencilled label panel on the left
  for (const u of [-.46, .23]) slingLoop(k, u, tv - .01, -.043, -1);
  for (const u of [-.03, .2]) { screw(k, u - .008, tv + .012, -.065, .002, -1, { hex: true }); screw(k, u + .008, tv + .012, -.065, .002, -1, { hex: true }); }
  knurl(k, 'dark', -.03, sv - .03, sx - .007, .0068, .004, 16, .0007, 'x');
  k.part('mag', [.4, tv]);
  k.cyl('olive', .25, .472, tv, .035, .035, 0, 16);
  k.cyl('olive', .47, .53, tv, .036, .046, 0, 18); k.cyl('olive', .53, .58, tv, .046, .046, 0, 18); k.cyl('olive', .58, .665, tv, .046, .013, 0, 18);
  k.cyl('brass', .548, .556, tv, .0468, .0468, 0, 18); k.cyl('steel', .665, .69, tv, .013, .006, 0, 10);
  for (const u of [.536, .572]) k.cyl('dark', u, u + .0025, tv, .0464, .0464, 0, 18);
  knurl(k, 'steel', .672, tv, 0, .0106, .006, 12, .0008, 'u');
  k.part('body'); k.anchor('muzzle', .48, tv); k.anchor('eject', -.6, tv);
  return {
    grip, support: [.211, -.004], fore: true, mag: [.56, tv - .03],
    poses: P => ({ magOut: shiftPose(P.mag, .2) }),
    scripts: w => { const s = rocketReload(w); return { tac: s, empty: s }; },
    onFire(w) { w.st.loaded = false; },
    animate(w, a, dt, script, t) { w.parts.mag.visible = w.st.loaded || !!(script && script.attach && t >= script.attach[0]); },
  };
}
function rocketReload(w) {
  const P = w.poses;
  return {
    ev: [[.2, 'pouch'], [.64, 'rocketIn'], [.8, 'rocketLock']], attach: [.3, .665], tilt: [-.12, .42, .26],
    lh: [[0, P.rest], [.14, P.pouch], [.3, P.pouch], [.5, P.magOut], [.55, P.magOut], [.665, P.mag], [.72, P.mag], [.8, P.mag], [.92, P.rest], [1, P.rest]],
    run(a, t) {
      const e = seg(0, .14, t) * (1 - seg(.82, 1, t));
      a.rigZ = .17 * e; a.rigX = -.06 * e; a.rigY = -.03 * e;
      a.magSeat = seg(.76, .8, t) * (1 - seg(.8, .86, t)) * -2;
      if (t >= .665) w.st.loaded = true;
    },
  };
}

/* ---------- 23. Mortier GL-6: six-shot revolving grenade launcher ---------- */
function buildGL(k) {
  const dv = -.034, pv = [.09, -.08, -.04];
  k.ext('paint', [[-.11, -.03], [-.02, -.03], [-.01, -.09], [.022, -.09], [.022, .045], [-.085, .045], [-.11, .03]], .05, { r: .005 });
  k.box('dark', .11, .0475, .25, .008, .026); k.rail(-.09, .23, .0555, .021);
  k.ext('paint', [[.165, -.09], [.2, -.09], [.21, -.03], [.21, .045], [.165, .045]], .05, { r: .005 });
  k.tube('steel', .2, .38, 0, .0275, .0212, 0, 24); k.tube('dark', .366, .39, 0, .031, .0212, 0, 24);
  for (let i = 0; i < 3; i++) k.tube('dark', .236 + i * .036, .246 + i * .036, 0, .0296, .027, 0, 24);
  k.ext('poly', [[.21, -.028], [.33, -.028], [.33, -.044], [.22, -.05]], .04, { r: .007 });
  const grip = pgrip(k, -.076, -.03); triggerGroup(k, -.006, -.03, 'dark', { w: .05, kind: 'none', mag: false });
  k.pin('steel', -.06, .0, .0036, .052); k.pin('steel', .188, -.07, .0036, .052);
  stockWire(k, -.108, .028, .2);
  reflex(k, .03, .059);
  k.part('crane', pv);
  k.cyl('steel', .02, .166, pv[1], .005, .005, pv[2], 8); k.box('paint', .162, -.06, .008, .05, .012, -.022);
  k.part('drum', [.09, dv]);
  k.cyl('dark', .026, .158, dv, .054, .054, 0, 30); k.cyl('steel', .02, .164, dv, .008, .008, 0, 10);
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3, b = a + Math.PI / 6;
    k.cyl('paint', .07, .1584, dv + Math.cos(b) * .0535, .011, .011, Math.sin(b) * .0535, 10);
    k.disc('brass', .0256, dv + Math.cos(a) * .034, .0192, Math.sin(a) * .034); k.disc('rubber', .0252, dv + Math.cos(a) * .034, .0046, Math.sin(a) * .034);
  }
  heldRounds(k, 1, 0, .0188, .046, 'olive');
  k.anchor('muzzle', .392, 0); k.anchor('eject', .09, dv, -.06);
  const oc = swing2([0, dv], [pv[2], pv[1]], 1.5);
  return {
    grip, support: [.27, -.036], mag: [.09, dv - .06],
    poses: P => ({ crane: sidePose(.09, dv, -.08), load: sidePose(-.03, oc[1] + .03, oc[0] - .04, [.75, .8, .85, .85, .5]) }),
    post(w) { nest(w, 'drum', 'crane'); },
    scripts: w => ({ tac: glReload(w), empty: glReload(w) }),
    onFire(w) { w.st.rotT += Math.PI / 3; },
    animate(w, a, dt) {
      const st = w.st; st.rot += (st.rotT - st.rot) * Math.min(1, dt * 18);
      w.parts.crane.rotation.z = a.cyl * 1.5; w.parts.drum.rotation.z = st.rot + a.rod;
    },
  };
}
function glReload(w) {
  const P = w.poses, n = 3, s0 = .27, s1 = .84, step = (s1 - s0) / n, ins = new Float32Array(n);
  const ev = [[.11, 'cylOpen']], lh = [[0, P.rest], [.06, P.crane], [.15, P.crane]];
  for (let i = 0; i < n; i++) {
    const a = s0 + step * i;
    lh.push([a + step * .16, P.pouch], [a + step * .24, P.pouch], [a + step * .6, P.load], [a + step * .76, P.load]);
    ins[i] = a + step * .66; ev.push([a + step * .16, 'pouch'], [ins[i], 'grenadeIn']);
  }
  lh.push([.88, P.crane], [.94, P.crane], [.985, P.rest], [1, P.rest]); ev.push([.92, 'cylClose']);
  return {
    ev, lh, attach: null, tilt: [.05, .12, .42],
    run(a, t) {
      a.cyl = seg(.09, .17, t) * (1 - seg(.88, .94, t));
      a.held = 0; a.rod = 0;
      for (let i = 0; i < n; i++) {
        if (t > s0 + step * (i + .2) && t < ins[i]) a.held = 1;
        a.lhZ += -.022 * seg(ins[i] - step * .06, ins[i], t) * (1 - seg(ins[i], ins[i] + step * .14, t));
        a.rod += seg(ins[i] + step * .1, ins[i] + step * .3, t) * Math.PI / 3 * 2;      // the open drum is turned to the next pair of chambers
      }
    },
  };
}

/* ---------- 24. Silence X-1: compound crossbow with a prism optic ---------- */
const XB = { piv: [.425, .017, .045], tip: [.21, .11], bolt: .0185, rest: .3, latch: .03 };
function buildXBOW(k) {
  k.ext('paint', [[-.1, .01], [.42, .01], [.44, 0], [.44, -.022], [.1, -.03], [.07, -.046], [-.03, -.042], [-.06, -.052], [-.1, -.042]], .034, { r: .005 });
  k.box('dark', .2, .0125, .47, .005, .016); k.box('rubber', .21, .0152, .4, .0008, .005);
  stockSolid(k, -.1, .0, 'paint', .26, .06, { hole: true, cheek: true, w: .036 });
  const grip = pgrip(k, -.076, -.042); triggerGroup(k, -.006, -.042, 'dark', { w: .034, kind: 'none', mag: false });
  k.ext('poly', [[.12, -.03], [.31, -.022], [.31, -.046], [.14, -.054]], .042, { r: .008 });
  for (let i = 0; i < 5; i++) k.box('rubber', .16 + i * .03, -.04, .01, .02, .0425);
  k.box('steel', .004, .022, .05, .016, .03); k.box('dark', .03, .026, .006, .01, .034);
  for (const x of [-.016, .016]) k.ext('dark', [[-.06, .012], [.06, .012], [.046, .05], [-.046, .05]], .004, { x, r: .003, b: .0006 });
  k.box('dark', .0, .0505, .1, .004, .036);
  prism(k, .0, .0525);
  k.ext('steel', [[.4, -.024], [.452, -.024], [.452, .034], [.4, .034]], .1, { r: .006 });
  k.tube('steel', .452, .458, -.002, .042, .036, 0, 18);
  for (const s of [-1, 1]) {
    k.part(s < 0 ? 'limbL' : 'limbR', [XB.piv[0], XB.piv[1], s * XB.piv[2]]);
    /* [armes-1p] split limbs: two tapered plates with rounded tips (was one box), a pocket at the root, an eccentric cam with its cable groove */
    const len = Math.hypot(XB.tip[0], XB.tip[1]), toLimb = g => { g.rotateY(s > 0 ? -Math.atan2(XB.tip[1], XB.tip[0]) : Math.PI + Math.atan2(XB.tip[1], XB.tip[0])); g.translate(s * XB.piv[2], XB.piv[1], -XB.piv[0]); return g; };
    for (const dy of [-.0088, .0088]) {
      const sh = outline(new THREE.Shape(), [[-.004, -.0056], [len * .55, -.005], [len - .002, -.0034], [len - .002, .0034], [len * .55, .005], [-.004, .0056]], .0025);
      const g = new THREE.ExtrudeGeometry(sh, { depth: .0108, bevelEnabled: true, bevelThickness: .0009, bevelSize: .0009, bevelOffset: -.0009, bevelSegments: 2, curveSegments: 3, steps: 1 });
      g.rotateX(Math.PI / 2); g.translate(0, dy + .0054, 0); k.add('dark', toLimb(g), true);
    }
    { const g = new THREE.BoxGeometry(.034, .034, .02); g.translate(.006, 0, 0); k.add('paint', toLimb(g), true); }
    const cx = s * (XB.piv[2] + XB.tip[0]), cz = -XB.piv[0] + XB.tip[1];
    const cam = new THREE.CylinderGeometry(.017, .017, .012, 22); cam.translate(cx, XB.piv[1], cz); k.add('steel', cam);
    const gr = new THREE.TorusGeometry(.0172, .0016, 5, 24); gr.rotateX(Math.PI / 2); gr.translate(cx, XB.piv[1], cz); k.add('rubber', gr);
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + .4, h = new THREE.CylinderGeometry(.0034, .0034, .0124, 10); h.translate(cx + Math.cos(a) * .009, XB.piv[1], cz + Math.sin(a) * .009); k.add('dark', fp(h)); }
    const hub = new THREE.CylinderGeometry(.006, .006, .016, 10); hub.translate(cx, XB.piv[1], cz); k.add('dark', hub);
  }
  k.part('body');
  { const t = new THREE.TorusGeometry(.04, .0038, 6, 22, Math.PI); t.rotateX(-Math.PI / 2); t.translate(0, -.008, -.456); k.add('dark', t); }       // [armes-1p] cocking stirrup
  for (const s of [-1, 1]) { screw(k, .43, .0, s * .05, .0028, s, { hex: true }); screw(k, .43, -.017, s * .05, .0028, s, { hex: true }); }
  k.part('mag', [.2, XB.bolt]);
  k.cyl('dark', .04, .43, XB.bolt, .0036, .0036, 0, 8); k.cyl('steel', .43, .478, XB.bolt, .0095, .0006, 0, 4); k.cyl('brass', .034, .042, XB.bolt, .0042, .0042, 0, 8);
  k.ext('red', [[.046, XB.bolt], [.058, XB.bolt + .012], [.092, XB.bolt + .012], [.104, XB.bolt]], .0012, { r: .001, b: 0 });
  for (const x of [-.0068, .0068]) k.box('red', .075, XB.bolt - .003, .05, .001, .011, x);
  k.part('body'); k.anchor('muzzle', .48, XB.bolt); k.anchor('eject', 0, .03);
  return {
    grip, support: [.22, -.036], mag: [.2, XB.bolt],
    poses: P => { const top = topPose(.2, XB.bolt - .012); return { mag: top, pouch: pouchPose(top), string: topPose(XB.rest - .01, XB.bolt - .014) }; },
    post(w, mats) {
      const g = new THREE.BoxGeometry(1, 1, 1); w.strings = [];
      for (let i = 0; i < 2; i++) { const m = new THREE.Mesh(g, mats.rubber); m.frustumCulled = false; m.renderOrder = 1; w.root.add(m); w.strings.push(m); }
    },
    scripts: w => { const s = xbowReload(w); return { tac: s, empty: s }; },
    onFire(w) { w.st.loaded = false; w.st.drawn = false; w.st.snap = 1; },
    animate(w, a, dt, script, t, time) {
      const st = w.st, P = w.parts; st.snap = Math.max(0, st.snap - dt * 5);
      const d = Math.max(st.drawn ? 1 : 0, a.draw), wob = Math.sin(time * 95) * st.snap * .012;
      P.mag.visible = st.loaded || !!(script && script.attach && t >= script.attach[0]);
      const nu = mix(XB.rest, XB.latch, d) + wob;
      for (let i = 0; i < 2; i++) {
        const s = i ? 1 : -1, th = -s * d * .2, c = Math.cos(th), sn = Math.sin(th), rx = s * XB.tip[0], rz = XB.tip[1];
        (i ? P.limbR : P.limbL).rotation.y = th;
        _v.set(s * XB.piv[2] + rx * c + rz * sn, XB.piv[1], -XB.piv[0] - rx * sn + rz * c); _v2.set(0, XB.bolt, -nu);
        const m = w.strings[i], len = _v.distanceTo(_v2) || .001;
        m.position.addVectors(_v, _v2).multiplyScalar(.5); m.scale.set(.0028, .0028, len);
        _s.subVectors(_v2, _v).divideScalar(len); m.quaternion.setFromUnitVectors(_fwdZ, _s);
      }
    },
  };
}
const _fwdZ = new THREE.Vector3(0, 0, 1), _el = new THREE.Vector3(), _qi = new THREE.Quaternion();
function xbowReload(w) {
  const P = w.poses, pull = XB.rest - XB.latch - .01;
  return {
    ev: [[.15, 'stringDraw'], [.44, 'stringLatch'], [.585, 'pouch'], [.76, 'boltPlace']], attach: [.6, .765], tilt: [.1, .1, .26],
    lh: [[0, P.rest], [.1, P.string], [.46, P.string], [.585, P.pouch], [.605, P.pouch], [.75, P.mag], [.8, P.mag], [.94, P.rest], [1, P.rest]],
    run(a, t) {
      a.draw = seg(.15, .43, t);
      if (t < .5) a.lhZ = a.draw * pull * (1 - seg(.45, .5, t));
      if (t >= .44) w.st.drawn = true;
      if (t >= .765) w.st.loaded = true;
      a.rigRX = -.16 * seg(.1, .2, t) * (1 - seg(.44, .54, t));
    },
  };
}

/* ---------- 25. Grenade F-1: hand grenade, pin pulled and thrown on fire() ---------- */
function buildFRAG(k) {
  const c = [-.03, -.068], X = -.006;
  { // [armes-1p] a turned body (egg profile) with a raised equator and a bottom plug, the fuze's knurled collar and cap, a curved spoon with its hinge ears
    const prof = [[0, .0], [.003, .0108], [.008, .0186], [.016, .0252], [.026, .0296], [.036, .0312], [.0455, .0304], [.0465, .0318], [.0495, .0318], [.0505, .0302], [.06, .0288], [.07, .0256], [.078, .0212], [.0835, .0158], [.086, .011], [.086, .0]];
    const body = new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(p[1], p[0])), 28); body.translate(X, c[1] - .036, -c[0]); k.add('paint', body);
    for (let i = 0; i < 4; i++) { const ring = new THREE.TorusGeometry([.0296, .031, .0298, .0262][i], .0009, 5, 28); ring.rotateX(Math.PI / 2); ring.translate(X, c[1] - .036 + [.026, .038, .058, .07][i], -c[0]); k.add('dark', fp(ring)); }
    const plug = new THREE.CylinderGeometry(.0068, .0072, .003, 16); plug.translate(X, c[1] - .0365, -c[0]); k.add('dark', plug);
  }
  const neck = new THREE.CylinderGeometry(.011, .0125, .024, 16); neck.translate(X, c[1] + .044, -c[0]); k.add('steel', neck);
  knurl(k, 'steel', c[0], c[1] + .051, X, .0128, .006, 20, .0008, 'v');
  const cap = new THREE.CylinderGeometry(.0128, .0135, .008, 16); cap.translate(X, c[1] + .058, -c[0]); k.add('dark', cap);
  k.ext('steel', [[c[0] - .008, c[1] + .06], [c[0] + .014, c[1] + .064], [c[0] + .03, c[1] + .052], [c[0] + .04, c[1] + .034], [c[0] + .043, c[1] - .024], [c[0] + .038, c[1] - .024], [c[0] + .034, c[1] + .03], [c[0] + .026, c[1] + .048], [c[0] + .012, c[1] + .057], [c[0] - .008, c[1] + .054]], .013, { x: X, r: .002, b: .0005 });
  for (const s of [-1, 1]) k.ext('steel', [[c[0] - .01, c[1] + .046], [c[0] + .002, c[1] + .046], [c[0] + .002, c[1] + .062], [c[0] - .01, c[1] + .062]], .0012, { x: X + s * .0137, r: .002, b: .0003 });
  k.part('pin', [c[0], c[1] + .05, X]);
  const ringP = new THREE.TorusGeometry(.012, .0017, 6, 20); ringP.translate(X - .028, c[1] + .05, -c[0]); k.add('steel', ringP);
  k.pin('steel', c[0], c[1] + .05, .0015, .034, X - .006);
  for (const dv of [-.0018, .0018]) { const leg = new THREE.CylinderGeometry(.0008, .0008, .008, 6); leg.rotateZ(Math.PI / 2 - dv * 40); leg.translate(X + .015, c[1] + .05 + dv, -c[0]); k.add('steel', fp(leg)); }       // split pin's spread legs
  k.part('body');
  k.anchor('muzzle', c[0], c[1] + .06); k.anchor('sight', c[0], c[1] + .06); k.anchor('eject', c[0], c[1]);
  return {
    grip: [c[0], c[1], .12], oneHand: true,
    poses: P => { P.grip.f.set([.72, .82, .88, .92, .45]); return { rest: awayPose(P.rest), pin: sidePose(c[0] + .02, c[1] + .05, X - .05, [.9, 1, 1.05, 1.05, .2]), pinOut: sidePose(c[0], c[1] + .03, X - .2, [1, 1.1, 1.15, 1.15, .3]) }; },
    scripts: w => ({ act: [fragThrow(w)], tac: fragReady(w), empty: fragReady(w) }),
    animate(w, a, dt, script) {
      const st = w.st; w.parts.body.visible = st.loaded; w.parts.pin.visible = st.loaded && !st.pinOut;
      if (!st.loaded && a.rigY > -.42) a.rigY = -.42;
    },
  };
}
function fragThrow(w) {
  const P = w.poses;
  return {
    ev: [[.2, 'pinPull'], [.56, 'throw']], attach: null, tilt: [0, 0, 0], lhShow: t => t < .48,
    lh: [[0, P.rest], [.13, P.pin], [.2, P.pin], [.3, P.pinOut], [.5, P.rest], [1, P.rest]],
    run(a, t) {
      const up = seg(0, .14, t), wind = seg(.3, .5, t), go = seg(.5, .62, t), drop = seg(.62, .9, t);
      if (t < .01) w.st.pinOut = false; else if (t >= .2) w.st.pinOut = true;
      a.rigY = up * .05 + wind * .1 - go * .22 - drop * .35; a.rigZ = wind * .15 - go * .45; a.rigX = wind * .05 - go * .12;
      a.rigRX = wind * .7 - go * 1.5;
      if (t >= .56) w.st.loaded = false;
    },
  };
}
function fragReady(w) {
  const P = w.poses;
  return {
    ev: [], attach: null, tilt: [0, 0, 0], lh: [[0, P.rest], [1, P.rest]],
    run(a, t) { if (t >= .3) { w.st.loaded = true; w.st.pinOut = false; } a.rigY = -.42 * (1 - seg(.3, .85, t)); },
  };
}

Object.assign(BUILDERS, { hp: buildHP, rev: buildREV, mp: buildMP, knife: buildKNIFE, car: buildCAR, akr: buildAKR, brst: buildBRST, bat: buildBAT, pdw: buildPDW, hsmg: buildHSMG, asg: buildASG, dbs: buildDBS, mini: buildMINI, dmr: buildDMR, hsr: buildHSR, rl: buildRL, gl: buildGL, xbow: buildXBOW, frag: buildFRAG });
/* extra FEEL keys: rot (hip rotation), aim (explicit aimed position), noAim, act (scripted fire action), hull (shotgun hulls) */
Object.assign(FEEL, {
  hp: { hip: [.14, -.14, -.45], eye: .47, kz: .6, kp: 2.1, ky: .3, kr: .6, travel: .042, cycle: .12, flash: .26, casing: .82, smoke: .9, weight: 1.3 },
  rev: { hip: [.14, -.138, -.45], eye: .5, kz: .7, kp: 2.5, ky: .32, kr: .7, travel: 0, cycle: .2, flash: .3, casing: 0, dropSize: .78, smoke: 1.1, weight: 1.3 },
  mp: { hip: [.14, -.135, -.43], eye: .44, kz: .24, kp: .7, ky: .26, kr: .3, travel: .034, cycle: .05, flash: .17, casing: .6, smoke: .4, weight: 1.05 },
  knife: { hip: [.2, -.15, -.34], rot: [.1, .32, .42], eye: .4, kz: 0, kp: 0, ky: 0, kr: 0, travel: 0, cycle: .1, flash: 0, casing: 0, smoke: 0, weight: .8, noAim: true, act: { dur: .44 } },
  car: { hip: [.15, -.15, -.42], eye: .2, kz: .28, kp: .46, ky: .16, kr: .2, travel: .05, cycle: .065, flash: .28, casing: .85, smoke: .65, weight: .95 },
  akr: { hip: [.15, -.152, -.43], eye: .53, kz: .42, kp: .72, ky: .22, kr: .27, travel: .055, cycle: .09, flash: .36, casing: .95, smoke: .9, weight: 1.1 },
  brst: { hip: [.15, -.155, -.4], eye: .1, kz: .26, kp: .42, ky: .13, kr: .17, travel: .05, cycle: .055, flash: .26, casing: .85, smoke: .6, weight: 1 },
  bat: { hip: [.15, -.152, -.42], eye: .32, kz: .55, kp: .95, ky: .22, kr: .3, travel: .06, cycle: .1, flash: .4, casing: 1.05, smoke: 1, weight: 1.2 },
  pdw: { hip: [.15, -.14, -.4], eye: .2, kz: .18, kp: .3, ky: .16, kr: .16, travel: .04, cycle: .05, flash: .18, casing: .62, smoke: .4, weight: .85 },
  hsmg: { hip: [.15, -.148, -.41], eye: .43, kz: .32, kp: .55, ky: .2, kr: .22, travel: .046, cycle: .085, flash: .26, casing: .8, smoke: .6, weight: 1 },
  asg: { hip: [.15, -.152, -.41], eye: .5, kz: .8, kp: 1.5, ky: .32, kr: .5, travel: .07, cycle: .14, flash: .46, casing: 1.5, hull: true, smoke: 1.4, weight: 1.25 },
  dbs: { hip: [.15, -.15, -.42], eye: .6, kz: 1.1, kp: 2.3, ky: .36, kr: .7, travel: 0, cycle: .15, flash: .52, casing: 0, dropSize: 1.5, hull: true, smoke: 1.7, weight: 1.05 },
  mini: { hip: [.17, -.2, -.33], aim: [.1, -.17, -.3], eye: .3, kz: .1, kp: .12, ky: .14, kr: .1, travel: 0, cycle: .04, flash: .34, casing: .85, smoke: .5, weight: 1.9 },
  dmr: { hip: [.15, -.15, -.41], eye: .32, kz: .6, kp: 1.05, ky: .2, kr: .3, travel: .06, cycle: .11, flash: .36, casing: 1.05, smoke: 1, weight: 1.25 },
  hsr: { hip: [.16, -.155, -.4], eye: .12, kz: 1.5, kp: 2.4, ky: .3, kr: .5, travel: .12, cycle: .1, flash: .62, casing: 1.9, smoke: 2, weight: 1.7, manual: { dur: 1.3, delay: .22 } },
  rl: { hip: [.23, -.215, -.3], eye: .34, kz: .9, kp: 1.2, ky: .3, kr: .5, travel: 0, cycle: .2, flash: .7, casing: 0, smoke: 2.4, weight: 1.6 },
  gl: { hip: [.15, -.16, -.4], eye: .22, kz: .8, kp: 1.3, ky: .25, kr: .4, travel: 0, cycle: .15, flash: .22, casing: 0, smoke: 1.3, weight: 1.3 },
  xbow: { hip: [.15, -.15, -.38], eye: .32, kz: .25, kp: .3, ky: .1, kr: .12, travel: 0, cycle: .2, flash: 0, casing: 0, smoke: 0, weight: 1.1 },
  frag: { hip: [.19, -.14, -.34], rot: [0, .16, .16], eye: .4, kz: 0, kp: 0, ky: 0, kr: 0, travel: 0, cycle: .1, flash: 0, casing: 0, smoke: 0, weight: .8, noAim: true, act: { dur: .7 } },
});
/* second wave of the arsenal: models and clips in guns-extra.js */
registerExtraGuns({ THREE, BUILDERS, FEEL, outline, seg, mix, rel, rot2, triggerGroup, irons, holo, reflex, prism, scopeLong, action, shiftPose, sidePose, awayPose, supportPose, magReload, pistolReload, lmgReload, sniperReload, boltCycle, breakReload, nest, D: { fp, runU, xcyl, screw, screwUp, pinX, knurl, coil, slingLoop, qd, selector, magButton, frameX, gripPanels, brake, muz, bipod } });       // D: [armes-1p] the detail kit
/* [armes-1p] melee cosmetics (guns-melee.js): 'mel:<model>' builders and feels; a failure leaves the base knife */
try { registerMeleeGuns({ THREE, BUILDERS, FEEL, rot2, seg, awayPose, MOULD, D: { fp, knurl, xcyl } }); } catch (e) { console.warn('[guns] melee cosmetics', e); }

/* ---------- [armes-1p] first-person finishing details ----------
   Run by buildWeapon after a weapon's builder, so they exist in the first-person model (and the arsenal / shop pictures) only: the third-person
   pipeline (weaponPrims) builds from BUILDERS alone and never carries them. Each adds to the part its piece belongs to (a slide's detail rides the slide). */
/* pistol slide: a framed port, the extractor, two white dots on the rear sight, the recoil-spring guide rod's tip under the muzzle */
function slideKit(k, o) {
  k.part('slide');
  frameX(k, 'dark', o.port[0], o.port[1], o.port[2], o.port[3], o.hw + .0002, .0012);
  k.ext('dark', [[o.port[0] - .009, o.port[2] + .002], [o.port[0] - .001, o.port[2] + .002], [o.port[0] - .001, o.port[2] + .0055], [o.port[0] - .009, o.port[2] + .0055]], .001, { x: o.hw + .0003, r: .0006, b: .0002 });
  for (const x of [-o.dx, o.dx]) k.box('nickel', o.rs[0], o.rs[1], .0004, .0016, .0016, x);
  k.part('body');
  if (o.rod) k.cyl('steel', o.rod[0], o.rod[1], o.rod[2], .0031, .0031, 0, 10);
}
const DETAIL = {
  hp: k => slideKit(k, { port: [-.013, .037, .01, .03], hw: .015, rs: [-.0707, .0465], dx: .007, rod: [.136, .1418, -.006] }),
  mp: k => slideKit(k, { port: [-.004, .04, .0045, .0225], hw: .0136, rs: [-.0637, .0302], dx: .0065 }),
  bp: k => slideKit(k, { port: [-.004, .04, .0055, .0215], hw: .0134, rs: [-.0637, .0322], dx: .0065 }),
  p22: k => slideKit(k, { port: [-.006, .03, .004, .016], hw: .0108, rs: [-.0592, .0275], dx: .005 }),
  lsp: k => slideKit(k, { port: [-.007, .043, .0055, .0195], hw: .0125, rs: [-.0667, .031], dx: .007 }),
  /* AR-pattern rifles: forward assist, brass deflector, bolt catch, gas block screws, a QD socket at the handguard's tip */
  car: k => { xcyl(k, 'paint', -.06, .016, .024, .0058, .008, 16, false); knurl(k, 'dark', -.06, .016, .0292, .0054, .0026, 14, .0006, 'x'); k.ext('paint', [[-.044, .004], [-.032, .004], [-.029, .02], [-.036, .026], [-.044, .026]], .005, { x: .0215, r: .002, b: .0006 });
    k.ext('steel', [[.03, -.016], [.05, -.0165], [.053, -.0215], [.048, -.026], [.033, -.024]], .0018, { x: -.0184, r: .0014, b: .0004 }); screwUp(k, .33, .0455, 0, .002); screwUp(k, .342, .0455, 0, .002); qd(k, .35, .0, -.0197, -1); },
  bat: k => { k.ext('steel', [[.03, -.018], [.05, -.0185], [.053, -.0235], [.048, -.028], [.033, -.026]], .0018, { x: -.0208, r: .0014, b: .0004 }); qd(k, .39, -.002, -.0252, -1); for (const s of [-1, 1]) screw(k, .15, .012, s * .0252, .0022, s, { hex: true }); screwUp(k, .424, .032, 0, .002); },
  dmr: k => { k.ext('steel', [[.03, -.016], [.05, -.0165], [.053, -.0215], [.048, -.026], [.033, -.024]], .0018, { x: -.0192, r: .0014, b: .0004 }); qd(k, .44, .0, -.021, -1); for (const s of [-1, 1]) screw(k, .14, .004, s * .021, .0022, s, { hex: true }); screwUp(k, .46, .0175, 0, .002); },
  /* stamped rifle: rivets on the receiver, the magazine catch paddle in front of the guard, the cover's latch button */
  akr: k => { for (const [u, v] of [[-.11, -.02], [-.06, -.024], [.03, -.024], [.06, -.022], [-.12, .004]]) for (const s of [-1, 1]) xcyl(k, 'steel', u, v, s * .0191, .0017, .0008, 10);
    k.ext('steel', [[.05, -.03], [.062, -.03], [.064, -.038], [.058, -.041], [.05, -.038]], .012, { r: .0015, b: .0004 }); xcyl(k, 'steel', -.126, .022, 0, .0034, .03, 12, false); },
  brst: k => { for (const s of [-1, 1]) { qd(k, -.3, -.04, s * .023, s); screw(k, .05, .03, s * .023, .0022, s, { hex: true }); screw(k, -.2, .02, s * .023, .0022, s, { hex: true }); } },
  pdw: k => { for (const s of [-1, 1]) screw(k, .12, .02, s * .02, .002, s, { hex: true }); qd(k, -.09, .01, -.02, -1); },
  hsmg: k => { slingLoop(k, .245, -.026, -.022, -1); slingLoop(k, -.3, -.06, -.02, -1); for (const s of [-1, 1]) screw(k, .2, -.018, s * .0222, .002, s); },
  asg: k => { qd(k, .38, -.02, -.027, -1); for (const s of [-1, 1]) { screw(k, .17, .0, s * .027, .0024, s, { hex: true }); screw(k, .39, .0, s * .027, .0024, s, { hex: true }); } },
  /* break-action: the top lever with its thumb spur, the tang safety, hinge pin heads */
  dbs: k => { k.ext('steel', [[-.07, .0245], [-.038, .0245], [-.03, .0285], [-.036, .0315], [-.072, .029]], .012, { r: .002, b: .0005 }); k.ext('steel', [[-.03, .0285], [-.018, .032], [-.02, .036], [-.034, .033]], .016, { r: .002, b: .0005 });
    k.ext('steel', [[-.088, .012], [-.078, .019], [-.081, .022], [-.09, .016]], .006, { r: .001, b: .0003 }); xcyl(k, 'steel', .058, -.02, 0, .0052, .0536, 16, false); },
  sawn: k => { k.ext('steel', [[-.06, .0255], [-.03, .0255], [-.024, .029], [-.03, .032], [-.062, .03]], .012, { r: .002, b: .0005 }); xcyl(k, 'steel', .05, -.018, 0, .0052, .0516, 16, false); },
  flare: k => { k.ext('steel', [[-.05, .029], [-.026, .029], [-.022, .033], [-.028, .036], [-.052, .034]], .01, { r: .002, b: .0005 }); xcyl(k, 'steel', .048, -.016, 0, .0048, .0376, 16, false); },
  /* big rifle: a real two-chamber brake, its side windows open (was a block with painted ports) */
  /* lever guns: the loading gate's spring cover, the lever's latch, the saddle-ring stud */
  lsg: k => { k.ext('steel', [[.006, -.006], [.038, -.006], [.038, .013], [.006, .013]], .0012, { x: .0228, r: .002, b: .0003 }); screw(k, .03, .0, .0236, .0018, 1); screw(k, -.06, .0, .0236, .0024, 1); screw(k, -.06, .0, -.0236, .0024, -1); },
  lsr: k => { k.ext('steel', [[.004, -.004], [.034, -.004], [.034, .011], [.004, .011]], .0012, { x: .0188, r: .002, b: .0003 }); screw(k, .028, .0, .0195, .0018, 1); screw(k, -.06, .0, .0195, .0022, 1); screw(k, -.06, .0, -.0195, .0022, -1); },
  /* grenade launcher: a folding ladder sight on the barrel, the crane's latch */
  gl: k => { k.ext('dark', [[.3, .0305], [.316, .0305], [.316, .036], [.3, .036]], .016, { r: .0015, b: .0004 }); for (const x of [-.0066, .0066]) k.ext('dark', [[.302, .036], [.306, .036], [.33, .062], [.326, .064]], .0018, { x, r: .0008, b: .0002 }); for (let i = 0; i < 4; i++) k.box('nickel', .312 + i * .0045, .043 + i * .0048, .0012, .0006, .011);
    k.ext('steel', [[.15, -.06], [.164, -.06], [.164, -.05], [.15, -.05]], .004, { x: -.027, r: .0015, b: .0004 }); },
  /* rotary gun: knurled motor cap at the back, screws on the barrel clamps */
  mini: k => { knurl(k, 'dark', -.168, .0, 0, .028, .012, 30, .0012, 'u'); for (const u of [.3, .47, .64]) for (const s of [-1, 1]) screw(k, u + .007, .0, s * .0436, .002, s, { hex: true }); },
  /* the other blades and tools: a honed bevel along each edge, rivets through the scales, a wedge in the haft, an end cap */
  mach: k => { const L = pts => rot2(pts, -.03, -.072, Math.PI / 2 - .46); k.ext('nickel', L([[.062, -.0176], [.2, -.0254], [.32, -.0314], [.4, -.0176], [.432, .012], [.424, .0112], [.394, -.0142], [.32, -.0262], [.2, -.0204], [.062, -.0128]]), .0044, { r: .0005, b: .0003 });
    for (const s of [-.04, .01]) { const q = L([[s, 0]])[0]; k.pin('steel', q[0], q[1], .0024, .0262); } },
  axe: k => { const L = pts => rot2(pts, -.03, -.072, Math.PI / 2 - .5); k.ext('nickel', L([[.236, -.112], [.288, -.124], [.372, -.112], [.402, -.066], [.396, -.064], [.368, -.106], [.288, -.117], [.24, -.107]]), .0062, { r: .0008, b: .0005 });
    k.ext('dark', L([[.33, -.006], [.338, -.006], [.338, .008], [.33, .008]]), .02, { r: .001, b: .0004 }); const q = L([[.31, .004]])[0]; k.pin('steel', q[0], q[1], .0026, .0316); },
  crow: k => { const L = pts => rot2(pts, -.03, -.072, Math.PI / 2 - .42); k.ext('rubber', L([[-.092, -.0128], [-.08, -.0136], [-.08, .0136], [-.092, .0128], [-.096, 0]]), .0262, { r: .003, b: .0008 }); },
  bow: k => { for (let i = 0; i < 3; i++) k.box('brass', .41, .052 + i * .005, .0012, .0012, .006, -.012 - i * .001); k.ext('steel', [[.35, .004], [.366, .004], [.368, .007], [.35, .0075]], .002, { x: -.007, r: .0008, b: .0002 }); },
  flame: k => { for (const s of [-1, 1]) screw(k, .2, .02, s * .0186, .002, s, { hex: true }); qd(k, -.2, -.03, -.02, -1); },
  /* the base knife: a lanyard hole through the pommel and its ring, the grind line along the edge */
  knife: k => { const C = [-.03, -.072], L = pts => rot2(pts, C[0], C[1], Math.PI / 2 - .5); k.ext('nickel', L([[.064, -.0128], [.188, -.0118], [.214, -.004], [.188, -.0094], [.064, -.0105]]), .0046, { r: .0005, b: .0003 });
    const q = L([[-.073, 0]])[0], t = new THREE.TorusGeometry(.0058, .0012, 6, 16); t.rotateY(Math.PI / 2); t.translate(0, q[1], -q[0]); k.add('steel', fp(t)); },
};
/* [armes-1p] the big rifle's brake: two chambers with open side windows, top and bottom plates, a bore down the middle */
function bigBrake(k, u0, u1, v, hw, h0, h1) {
  const L = u1 - u0, seg = [[0, .2], [.38, .56], [.78, 1]];
  for (const [a, b] of seg) runU(k, 'dark', [[-hw, v + h0], [hw, v + h0], [hw, v + h1], [-hw, v + h1]], u0 + L * a, u0 + L * b, { r: .004, b: .001 });
  for (const s of [-1, 1]) runU(k, 'dark', [[-hw * .8, s > 0 ? v + h1 - .006 : v + h0], [hw * .8, s > 0 ? v + h1 - .006 : v + h0], [hw * .8, s > 0 ? v + h1 : v + h0 + .006], [-hw * .8, s > 0 ? v + h1 : v + h0 + .006]], u0, u1, { r: .002 });
  k.tube('rubber', u0, u1, v, .0098, .0082, 0, 14);
}

/* ---------- weapon assembly ---------- */
function buildWeapon(def, mats) {
  const k = new Kit(mats); seed = 1000 + def.id.charCodeAt(0) * 17;
  const cfg = BUILDERS[def.id](k); if (DETAIL[def.id]) { try { DETAIL[def.id](k); } catch (e) { console.warn('[guns] detail', def.id, e); } } k.part('body'); k.build();       // [armes-1p] first-person finishing details
  const a = k.anchors, sightP = a.sight.position;
  const poses = {}; poses.grip = gripPose(cfg.grip[0], cfg.grip[1], cfg.grip[2]);
  if (def.id === 'p9') {
    // support hand cups the left side of the grip, fingers wrap over the firing hand, thumb forward
    const Y = new THREE.Vector3(.12, -.34, -.93).normalize(), Z = new THREE.Vector3(.96, 0, -.28).normalize(), X = new THREE.Vector3().crossVectors(Y, Z);
    poses.rest = poseFrom(V(-.052, -.06, -.04).addScaledVector(Y, -.052), X, Y, [1.05, 1.1, 1.12, 1.1, .12]);
  } else if (cfg.cup) poses.rest = cupPose(cfg.cup[0], cfg.cup[1]);
  else if (cfg.fore) poses.rest = foreGripPose(cfg.support[0], cfg.support[1]);
  else { const sp = cfg.support || cfg.grip; poses.rest = supportPose(sp[0], sp[1], .62, cfg.wide ? .88 : 1.02, cfg.wide ? .03 : .021); }
  const mref = cfg.mag || cfg.shell || cfg.grip, mu = mref[0], mv = mref[1];
  poses.mag = supportPose(mu, mv - .012, .34, 1.08, .02);
  poses.pouch = pouchPose(poses.mag);
  if (cfg.rack) poses.charge = topPose(cfg.rack[0], cfg.rack[1]);
  else if (cfg.sideCharge) { poses.charge = topPose(cfg.charge[0], cfg.charge[1], def.id === 'lmg' ? .074 : -.05); }
  else if (cfg.charge) poses.charge = topPose(cfg.charge[0], cfg.charge[1]);
  if (cfg.cover) poses.coverHand = topPose(cfg.cover[0], cfg.cover[1]);
  if (def.id === 'sg') { poses.port = supportPose(cfg.shell[0], cfg.shell[1] + .004, .22, .72, .012); }
  if (cfg.boltKnob) {
    const X = new THREE.Vector3(.1, .95, .25), Y = new THREE.Vector3(-.74, -.12, -.66);
    poses.boltHand = poseFrom(V(cfg.boltKnob[0] - .062, cfg.boltKnob[1] - .012, cfg.boltKnob[2] + .058), X, Y, [.92, 1.02, 1.1, 1.12, .9]);
  }
  if (cfg.poses) Object.assign(poses, cfg.poses(poses));
  { const fit = !globalThis.FZ_NO_FIT && FINGER_FIT[def.id]; if (fit) { if (fit.g && poses.grip) poses.grip.f.set(fit.g); if (fit.r && poses.rest) poses.rest.f.set(fit.r); if (fit.ro && poses.rest) poses.rest.p.add(V(-fit.ro[2], fit.ro[1], fit.ro[0])); } }       // [armes-1p] guns-fit.js (ro: rig-space offset of the support hand)
  poses.magLow = shiftPose(poses.mag, 0, -.05); poses.magTap = shiftPose(poses.mag, 0, -.016);
  const w = { def, k, root: k.root, parts: k.parts, anchors: a, cfg, poses, feel: FEEL[def.id], sight: sightP.clone(), scripts: {}, st: { loaded: true, drawn: true, n: 0, rot: 0, rotT: 0, cock: 0, snap: 0 } };
  if (k.parts.optic0 && k.sightFrom && k.sightFrom !== 'body' && k.parts[k.sightFrom]) nest(w, 'optic0', k.sightFrom);       // a sight on a moving cover keeps moving with it
  if (cfg.post) cfg.post(w, mats);
  if (cfg.scripts) Object.assign(w.scripts, cfg.scripts(w));
  else if (def.id === 'p9') { w.scripts.tac = pistolReload(w, false); w.scripts.empty = pistolReload(w, true); }
  else if (def.id === 'sg') { w.scripts.tac = shotgunReload(w, false); w.scripts.empty = shotgunReload(w, true); w.scripts.cycle = pumpCycle(w); }
  else if (def.id === 'lmg') { w.scripts.tac = lmgReload(w); w.scripts.empty = w.scripts.tac; }
  else if (def.id === 'sr') { w.scripts.tac = sniperReload(w, false); w.scripts.empty = sniperReload(w, true); w.scripts.cycle = boltCycle(w); }
  else { w.scripts.tac = magReload(w, false); w.scripts.empty = magReload(w, true); }
  for (const key in w.scripts) { const v = w.scripts[key]; for (const sc of Array.isArray(v) ? v : [v]) sc.ev.sort((p, q) => p[0] - q[0]); }
  if (w.parts.mag && (w.scripts.empty && w.scripts.empty.drop)) { w.dropMag = w.parts.mag.clone(true); w.dropMag.visible = false; w.root.add(w.dropMag); }      // prebuilt: same geometry and materials, nothing compiles at first use
  return w;
}
/* [armes-3p] the third-person models (gun-third.js) are built from these same builders: each primitive with its part and material name, in the
   model's own space (construction pose), plus the builder's layout and anchors. att: an accessory model (ATT_MODEL) instead of a weapon. */
export function weaponPrims(id, att = false) {
  const B = att ? ATT_MODEL[id] : BUILDERS[id]; if (!B) return null;
  const k = new Kit({}); seed = 1000 + id.charCodeAt(0) * 17; const cfg = B(k) || {}, list = [];
  for (const [key, geos] of k.buf) { const [part, mat] = key.split('|'); for (const g of geos) list.push({ part, mat, geo: g }); }
  k.buf.clear(); const anchors = {}; for (const n in k.anchors) anchors[n] = k.anchors[n].position.toArray();
  return { list, cfg, anchors, sightAt: k.sightAt || null };
}

/* ---------- attachments: one model per accessory (origin = its mount point), shared by every weapon ---------- */
/* a ring facing the shooter (a sight window): centre (u, v), outer size w x h, wall t, depth d along the bore */
function frame(k, mat, u, v, w, h, t, d, r = .003) {
  const s = outline(new THREE.Shape(), [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], r);
  s.holes.push(outline(new THREE.Path(), [[-w / 2 + t, -h / 2 + t], [-w / 2 + t, h / 2 - t], [w / 2 - t, h / 2 - t], [w / 2 - t, -h / 2 + t]], Math.max(.0005, r - t * .6)));
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 4 }); g.translate(0, v, -u - d / 2); return k.add(mat, g);
}
/* turret knobs: upright (from v up by h) and sideways (from x outward by len, sign of x) */
function knob(k, mat, u, v, r, h) { const g = new THREE.CylinderGeometry(r, r, h, 14); g.translate(0, v + h / 2, -u); return k.add(mat, g); }
function sideKnob(k, mat, u, v, r, len, x) { const g = new THREE.CylinderGeometry(r, r, len, 14); g.rotateZ(Math.PI / 2); g.translate(x + Math.sign(x || 1) * len / 2, v, -u); return k.add(mat, g); }
function microDot(k, v) {
  k.box('dark', .002, v + .003, .038, .006, .022); k.pin('steel', -.009, v + .003, .0022, .026);
  k.ext('dark', [[-.019, v + .006], [.017, v + .006], [.017, v + .0118], [-.003, v + .0126], [-.01, v + .0196], [-.019, v + .0196]], .021, { r: .003 });
  k.box('steel', -.0145, v + .0142, .006, .004, .005, .0105);
  frame(k, 'dark', .0135, v + .0205, .024, .0205, .0024, .006, .004);
  k.box('glass', .0142, v + .0205, .0006, .0158, .0194);
  k.disc('dot', .0126, v + .0205, .00062);
  k.anchor('sight', .0126, v + .0205);
  return { pistolS: 1 };
}
const ATT_MODEL = {
  dot: k => { reflex(k, 0, 0); return {}; },
  /* micro dot: low open emitter, a single hoop window; low enough to sit on a pistol slide. On a long gun it rides a riser ('mrd:r'):
     at its pistol height the eye would sit low behind the receiver, with the stock in the view */
  mrd: k => microDot(k, 0),
  'mrd:r': k => { k.ext('dark', [[-.026, 0], [.026, 0], [.022, .015], [-.022, .015]], .028, { r: .003 }); k.box('steel', 0, .007, .012, .004, .029); microDot(k, .015); return { eyeR: [.17, .22] }; },
  holo: k => { holo(k, 0, 0); return {}; },
  /* compact x2: a short wide tube, rubber eyecup, T reticle on the front glass; the eye comes close, so the tube frames the view */
  x2: k => {
    const c = .037, ru = .0215;
    k.box('dark', 0, .005, .048, .01, .03); for (const u of [-.013, .013]) k.pin('steel', u, .004, .0026, .038);
    k.ext('dark', [[-.016, .009], [.016, .009], [.012, c - .014], [-.012, c - .014]], .018, { r: .003 });
    k.tube('dark', -.012, .015, c, .0238, .0212, 0, 28);
    k.tube('dark', .015, .024, c, .0258, .0226, 0, 28);
    k.tube('rubber', -.021, -.012, c, .0232, .0216, 0, 28);
    knob(k, 'dark', .002, c + .022, .0068, .008); knob(k, 'steel', .002, c + .03, .0056, .003);
    sideKnob(k, 'dark', .002, c, .0062, .007, .0255);
    k.disc('dot', ru, c, .00034);
    for (const s of [-1, 1]) k.box('dot', ru, c, .0003, .00042, .0075, s * .0078);
    k.box('dot', ru, c - .0095, .0003, .0105, .0011);
    k.disc('glass', .0232, c, .0224);
    k.anchor('sight', ru, c);
    return { eye: .095 };
  },
  /* x3 prism: boxy housing, objective and eyepiece; aimed, the scope overlay takes over */
  x3: k => {
    const c = .041;
    k.box('dark', 0, .005, .064, .01, .03); for (const u of [-.02, .02]) k.pin('steel', u, .004, .0026, .038);
    k.ext('dark', [[-.03, .009], [.033, .009], [.037, .018], [.037, c + .02], [.028, c + .026], [-.022, c + .026], [-.03, c + .018]], .036, { r: .004 });
    k.rail(-.016, .024, c + .0285, .016);
    k.cyl('dark', .037, .052, c, .0172, .019, 0, 24); k.tube('dark', .052, .06, c, .0198, .0165, 0, 24); k.disc('glass', .058, c, .0166);
    k.cyl('dark', -.04, -.03, c, .0148, .0158, 0, 22); k.tube('rubber', -.052, -.04, c, .0165, .0122, 0, 22); k.disc('glass', -.041, c, .0124);
    sideKnob(k, 'dark', .004, c + .004, .0085, .008, -.018); sideKnob(k, 'steel', .004, c + .004, .006, .003, -.026);
    k.anchor('sight', -.052, c);
    return { eye: .2 };
  },
  x4: k => { scopeLong(k, 0, .038, .6, 0); return {}; },
  /* x6: long olive scope, big bell and sunshade, three turrets, two rings */
  x6: k => {
    const c = .05, r = .0158;
    for (const u of [-.045, .12]) { k.tube('dark', u - .011, u + .011, c, r + .0034, r, 0, 20); k.box('dark', u, c - r - .013, .022, .028, .016); k.box('dark', u, .005, .03, .01, .03); k.pin('steel', u, .004, .0026, .038); }
    k.cyl('olive', -.11, .2, c, r, r, 0, 22);
    k.cyl('olive', .2, .26, c, r, .028, 0, 22); k.cyl('olive', .26, .31, c, .028, .028, 0, 22); k.cyl('dark', .31, .345, c, .0284, .0284, 0, 22);
    k.disc('glass', .343, c, .026);
    k.cyl('olive', -.165, -.11, c, .0215, .017, 0, 22); k.cyl('rubber', -.175, -.165, c, .0222, .0222, 0, 22); k.cyl('dark', -.137, -.13, c, .0222, .0222, 0, 22);
    knob(k, 'dark', .04, c + r - .002, .011, .015); knob(k, 'steel', .04, c + r + .013, .0095, .004);
    sideKnob(k, 'dark', .04, c, .011, .014, r - .002); sideKnob(k, 'dark', .04, c, .0095, .012, -(r - .002));
    k.anchor('sight', -.175, c);
    return { eye: .2 };
  },
  sup: k => { k.cyl('steel', -.006, .014, 0, .0115, .0115, 0, 12); k.cyl('dark', .012, .136, 0, .0185, .0185, 0, 16); k.cyl('steel', .136, .142, 0, .0185, .011, 0, 16); for (const u of [.03, .118]) k.cyl('rubber', u, u + .004, 0, .0192, .0192, 0, 16); return { len: .142 }; },
  comp: k => { muz(k, 0, 0, .0135, .056, 'comp'); return { len: .056 }; },
  hider: k => { muz(k, 0, 0, .0125, .05, 'hider'); return { len: .05 }; },
  /* long magazine of a tube-fed shotgun: the tube continued under the barrel, a new end cap and a barrel clamp (box magazines are lengthened in place: buildLongMag) */
  extTube: k => { k.cyl('dark', 0, .052, 0, .0132, .0132, 0, 16); k.cyl('steel', .052, .062, 0, .0142, .0118, 0, 16); k.box('dark', .036, .0145, .014, .03, .012); return {}; },
  vg: k => { k.box('dark', 0, -.005, .056, .01, .024); k.ext('poly', [[-.017, -.009], [.017, -.009], [.015, -.086], [-.015, -.086]], .026, { r: .004 }); k.box('rubber', 0, -.089, .036, .007, .03); return {}; },
  ag: k => { k.box('dark', -.008, -.004, .076, .008, .024); k.ext('poly', [[-.046, -.007], [.03, -.007], [.034, -.018], [-.018, -.052], [-.046, -.05]], .026, { r: .005 }); return {}; },
  /* short stubby grip: half a vertical grip, finger ridges, flared rubber cap */
  stub: k => {
    k.box('dark', 0, -.004, .042, .008, .024);
    k.ext('poly', [[-.0145, -.007], [.0145, -.007], [.0132, -.041], [-.0132, -.041]], .027, { r: .005 });
    for (let i = 0; i < 3; i++) k.box('rubber', 0, -.016 - i * .0085, .029, .0028, .0282);
    k.ext('rubber', [[-.0165, -.0405], [.0165, -.0405], [.0175, -.047], [-.0175, -.047]], .031, { r: .003 });
    return {};
  },
  /* handstop: a low ramp the support hand rests against, steep face forward */
  hstop: k => {
    k.box('dark', 0, -.003, .034, .006, .022);
    k.ext('poly', [[-.02, -.005], [.012, -.005], [.012, -.019], [.006, -.025], [.0, -.025], [-.02, -.01]], .022, { r: .003 });
    k.box('rubber', -.004, -.017, .016, .0025, .0226);
    return {};
  },
  /* folded bipod: clamp and hinge, legs folded forward along the barrel, rubber feet */
  bipod: k => {
    k.box('dark', 0, -.005, .032, .01, .026); k.box('dark', .006, -.016, .026, .014, .038); k.pin('steel', .006, -.019, .0032, .046);
    for (const x of [-.0135, .0135]) {
      k.cyl('steel', .012, .17, -.025, .0048, .0044, x, 10); k.cyl('steel', .17, .215, -.025, .0037, .0037, x, 8);
      k.box('dark', .03, -.025, .012, .0115, .0115, x); k.box('dark', .168, -.025, .006, .0106, .0106, x); k.box('rubber', .224, -.025, .018, .0125, .0115, x);
    }
    return {};
  },
  laser: k => { k.box('dark', 0, 0, .062, .022, .017); k.box('steel', -.012, 0, .014, .024, .019); k.cyl('steel', .031, .037, .003, .0052, .0052, 0, 10); k.disc('dot', .0375, .003, .003); return { emit: [.04, .003] }; },
};
const OPTICS = new Set(['dot', 'mrd', 'holo', 'x2', 'x3', 'x4', 'x6']), MUZZLES = new Set(['sup', 'comp', 'hider']), UNDER = new Set(['vg', 'ag', 'stub', 'hstop', 'bipod']);
/* where each underbarrel item sits ahead of the support point, along the bore */
const UNDER_DU = { vg: .03, ag: .012, stub: .03, hstop: .066, bipod: .085 };
/* [poignet v2] vertical and short grips sit where this weapon's support arm reaches them (metres ahead of the support point; else UNDER_DU):
   a copy of GRIP_DU in gun-third.js (third person), keep the two the same */
const GRIP_DU = { ar: -.03, car: -.03, akr: -.02, brst: -.02, bat: -.03, asg: -.03, dmr: -.03, hbr: -.03, ssr: -.01, dsg: -.03, hsmg: 0, smg: .015 };
const underDu = (wid, id) => (id === 'vg' || id === 'stub') && GRIP_DU[wid] !== undefined ? GRIP_DU[wid] : UNDER_DU[id];
/* tube-fed weapons that take the long magazine: [u of the tube's front end, v of its axis] */
const TUBE_FP = { sg: [.55, -.0205] };
/* where an optic sits on the weapons whose sight is not one of the shared assemblies */
const OPTIC_U = { p9: .03, hp: .035, mp: .03, rev: .075, sg: .07, dbs: .05, mini: .05, rl: .2 };
const SKIP_PARTS = new Set(['optic0', 'mag', 'held', 'belt', 'bolt', 'handle', 'pin']);
/* exact cross-section of the weapon's fixed parts at distance u along the bore: long faces have no vertex in the middle, so triangle edges are cut instead */
function sectionAt(w, u, fn) {
  const z0 = -u;
  for (const name of Object.keys(w.parts)) {
    if (SKIP_PARTS.has(name)) continue;
    const part = w.parts[name], py = part.position.y, pz = part.position.z, px = part.position.x;
    for (const c of part.children) {
      if (!c.isMesh) continue;
      const P = c.geometry.attributes.position.array;
      for (let t = 0; t + 8 < P.length; t += 9) for (let e = 0; e < 3; e++) {
        const a = t + e * 3, b = t + (e + 1) % 3 * 3, za = P[a + 2] + pz - z0, zb = P[b + 2] + pz - z0;
        if ((za > 0) === (zb > 0)) continue;
        const k = za / (za - zb); fn(P[a] + (P[b] - P[a]) * k + px, P[a + 1] + (P[b + 1] - P[a + 1]) * k + py);
      }
    }
  }
}
function measureMount(w) {
  const sg = w.k.sightAt, x0 = w.def.id === 'rl' ? w.sight.x : 0, ou = sg ? sg[0] : (OPTIC_U[w.def.id] ?? -w.sight.z), su = (w.cfg.support || w.cfg.grip)[0];
  let top = -1, bottom = 1, half = .008, rtop = -1, rbot = 1;
  const ru = su + .035;
  for (const d of [-.016, 0, .016]) sectionAt(w, ou + d, (x, y) => { if (Math.abs(x - x0) < .03 && y > top && y < .2) top = y; });       // a wide flat top has its only edges at its sides
  sectionAt(w, su, (x, y) => { if (Math.abs(x) < .03 && y < bottom && y > -.09) bottom = y; });
  // further forward (handstop, bipod) the underside may be higher (end of the handguard, bare barrel): measured there too
  const underAt = {}; for (const id of ['hstop', 'bipod', 'vg', 'stub', 'ag']) { let b = 1; sectionAt(w, su + underDu(w.def.id, id), (x, y) => { if (Math.abs(x) < .03 && y < b && y > -.09) b = y; }); underAt[id] = b < 1 ? b : null; }       // [poignet v2] the grips too (they moved)
  sectionAt(w, ru, (x, y) => { if (y > -.05 && y < .08) { const ax = Math.abs(x); if (ax > half && ax < .05) half = ax; if (y > rtop) rtop = y; if (y < rbot) rbot = y; } });
  if (top < 0) top = sg ? sg[1] : w.sight.y - .03;
  const mp = w.parts.mag; let mag = null;
  if (mp) {
    let y0 = Infinity, x0m = Infinity, x1m = -Infinity, z0 = Infinity, z1 = -Infinity;
    const each = fn => { for (const c of mp.children) { if (!c.isMesh) continue; const P = c.geometry.attributes.position; for (let i = 0; i < P.count; i++) fn(P.getX(i), P.getY(i), P.getZ(i)); } };
    each((x, y) => { if (y < y0) y0 = y; });
    each((x, y, z) => { if (y < y0 + .012) { if (x < x0m) x0m = x; if (x > x1m) x1m = x; if (z < z0) z0 = z; if (z > z1) z1 = z; } });
    if (y0 < Infinity) mag = { x: (x0m + x1m) / 2, y: y0, z: (z0 + z1) / 2, sx: Math.max(.012, x1m - x0m), sz: Math.max(.02, z1 - z0) };
  }
  return {
    sight: w.sight.clone(), muzzle: w.anchors.muzzle.position.clone(), rest: w.poses.rest ? { p: w.poses.rest.p.clone(), q: w.poses.rest.q.clone(), f: new Float32Array(w.poses.rest.f) } : null,
    opticU: ou, opticV: top, opticX: x0, su, sv: (w.cfg.support || w.cfg.grip)[1], under: bottom, underAt, railU: ru, railX: half, railV: rtop > rbot ? (rtop + rbot) / 2 : .01, mag,
  };
}
/* The long magazine: the weapon's own magazine, made longer. Same materials, so the weapon finish covers it. Built once per weapon,
   before any finish, hidden until mounted; it lives in the mag part (and in the falling copy), so every reload carries it exactly like
   the normal one. Two cases:
   - a magazine hanging under the receiver: everything below the magwell is stretched by about a third along its own centre line, so a
     curved one keeps its curve (a longer arc), a raked one its rake, and the baseplate comes down a little thicker;
   - a magazine inside a pistol grip: the part under the grip slides out as a sleeve, the baseplate under it, thicker. */
function buildLongMag(w) {
  const mp = w.parts.mag; if (!mp || !(slotsOf(w.def.id).mag || []).includes('ext')) return null;
  const src = mp.children.filter(c => c.isMesh); if (!src.length) return null;
  let y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const m of src) { const P = m.geometry.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i), z = P.getZ(i); if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; } }
  const H = y1 - y0, pv = mp.userData.pivot, yb = y0 + .013;       // every magazine of the game ends in a baseplate about 12 mm thick
  const mid = y => {       // middle of the magazine's cross-section at height y (triangle edges cut at y)
    let a = Infinity, b = -Infinity;
    for (const m of src) { const P = m.geometry.attributes.position.array; for (let t = 0; t + 8 < P.length; t += 9) for (let e = 0; e < 3; e++) { const i = t + e * 3, j = t + (e + 1) % 3 * 3, ya = P[i + 1] - y, yc = P[j + 1] - y; if ((ya > 0) === (yc > 0)) continue; const z = P[i + 2] + (P[j + 2] - P[i + 2]) * ya / (ya - yc); if (z < a) a = z; if (z > b) b = z; } }
    return a <= b ? (a + b) / 2 : null;
  };
  // lowest point of the weapon's fixed parts at the magazine (magwell, grip frame), in the mag part's space
  let well = Infinity; sectionAt(w, -(pv.z + (z0 + z1) / 2), (x, y) => { if (Math.abs(x) < .045 && y < well && y > -.3) well = y; });
  const yr = (well < Infinity ? well - pv.y : y1) - .004, below = yr - y0;
  let move, L;
  if (below >= H * .4) {       // hanging magazine: stretch along its centre line
    const s = 1 + Math.max(.3, .022 / below), N = 14, hs = [], zs = [];
    for (let i = 0; i <= N; i++) { const y = yr - (yr - y0 - .0006) * i / N, z = mid(y); hs.push(y); zs.push(z); }
    for (let i = 1; i <= N; i++) if (zs[i] === null) zs[i] = zs[i - 1]; for (let i = N - 1; i >= 0; i--) if (zs[i] === null) zs[i] = zs[i + 1];
    const zr = zs[0] ?? 0, zcAt = y => { if (y >= hs[0]) return zs[0]; for (let i = 1; i <= N; i++) if (y >= hs[i]) { const k = (hs[i - 1] - y) / (hs[i - 1] - hs[i]); return zs[i - 1] + (zs[i] - zs[i - 1]) * k; } return zs[N]; };
    L = (s - 1) * below;
    move = (y, z) => (y >= yr ? null : [yr - s * (yr - y), z + (s - 1) * ((zcAt(y) ?? zr) - zr)]);
  } else {       // magazine in the grip: the lower end slides out along the magazine's own axis
    const ya = yb + .005, yc = yb + Math.min(.04, H * .3), za = mid(ya), zc = mid(yc);
    let dz = 0, dy = -1;
    if (za !== null && zc !== null) { const l = Math.hypot(za - zc, ya - yc); if (l > 1e-4) { dz = (za - zc) / l; dy = (ya - yc) / l; } }
    if (dy > -.5) { dz = 0; dy = -1; }
    L = clamp(H * .3, .022, .05); const top = clamp(yr, yb + .008, yb + Math.max(.012, H * .45));
    move = (y, z) => { if (y >= top) return null; const k = y <= yb ? L + (yb - y) * .4 : L * (top - y) / (top - yb); return [y + dy * k, z + dz * k]; };
  }
  const geos = src.map(m => {
    const g = m.geometry.clone(), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) { const r = move(P.getY(i), P.getZ(i)); if (r) { P.setY(i, r[0]); P.setZ(i, r[1]); } }
    P.needsUpdate = true; g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  });
  const make = (parent, list) => {
    const g = new THREE.Group(); g.name = 'longMag'; g.userData.att = 'ext'; g.visible = false;
    list.forEach((m, i) => { const o = new THREE.Mesh(geos[i], m.material); o.frustumCulled = false; o.renderOrder = m.renderOrder; o.position.copy(m.position); o.quaternion.copy(m.quaternion); g.add(o); });
    parent.add(g); return g;
  };
  const a = make(mp, src), dsrc = w.dropMag ? w.dropMag.children.filter(c => c.isMesh) : [], b = w.dropMag && dsrc.length === src.length ? make(w.dropMag, dsrc) : null;
  return {
    group: a, len: L, mode: below >= H * .4 ? 'stretch' : 'sleeve',
    set(on) { a.visible = on; for (const m of src) m.visible = !on; if (b) { b.visible = on; for (const m of dsrc) m.visible = !on; } },
  };
}

/* accessories: geometry is built once per accessory and shared; a weapon only holds light clones */
function attachmentFitter(mats) {
  const attLib = new Map(), NO_ATT = [];
  const attModel = id => {
    let e = attLib.get(id); if (e) return e;
    const k = new Kit(mats); k.noStock = true; const o = ATT_MODEL[id](k); k.build();
    e = { root: k.root, len: o.len || 0, emit: o.emit || null, eyeR: o.eyeR || (o.eye ? [o.eye, o.eye] : null), pistolS: o.pistolS || .82, sight: k.anchors.sight ? k.anchors.sight.position.clone() : null };
    attLib.set(id, e); return e;
  };
  const place = (nw, id, parent, x, y, z) => { const o = attModel(id).root.clone(true); o.visible = true; o.userData.att = id; o.position.set(x, y, z); parent.add(o); nw.attObjs.push(o); return o; };       // [vitrine] att: the preview's close shot finds it
  const fitAttachments = (nw, def) => {
    const list = def.att || NO_ATT, key = def.attKey || '';
    if (!nw.mount) { nw.mount = measureMount(nw); try { nw.longMag = buildLongMag(nw); } catch (e) { nw.longMag = null; console.warn('[guns] long magazine', e); } }       // measured the first time the weapon is built, in the loader: mounting in a match only places clones
    if ((nw.attKey || '') === key) return;
    const M = nw.mount, P = nw.parts;
    for (const o of nw.attObjs || NO_ATT) o.removeFromParent();
    nw.attObjs = []; nw.attKey = key; nw.laserObj = null; nw.hasOptic = false; nw.opticEyeR = null; nw.sight.copy(M.sight); nw.anchors.muzzle.position.copy(M.muzzle);
    if (P.optic0) P.optic0.visible = true;
    if (nw.longMag) nw.longMag.set(false);
    if (M.rest) { nw.poses.rest.p.copy(M.rest.p); nw.poses.rest.q.copy(M.rest.q); nw.poses.rest.f.set(M.rest.f); }
    const small = nw.def.slot === 1 ? .78 : 1;
    for (const id of list) {
      if (id === 'ext') {
        if (nw.longMag) nw.longMag.set(true);
        else if (TUBE_FP[nw.def.id]) place(nw, 'extTube', nw.root, 0, TUBE_FP[nw.def.id][1], -TUBE_FP[nw.def.id][0]);
        continue;
      }
      const mid = id === 'mrd' && nw.def.slot !== 1 ? 'mrd:r' : id;       // the micro dot rides a riser on long guns
      if (!ATT_MODEL[mid]) continue;
      const A = attModel(mid);
      if (OPTICS.has(id)) {
        const host = nw.def.slot === 1 && P.slide ? P.slide : P.optic0 && P.optic0.parent !== nw.root ? P.optic0.parent : nw.root, pv = host === nw.root ? _v.set(0, 0, 0) : _v.copy(host.position);
        const s = nw.def.slot === 1 ? A.pistolS : 1, o = place(nw, mid, host, M.opticX - pv.x, M.opticV - pv.y, -M.opticU - pv.z); o.scale.setScalar(s); o.userData.att = id;
        nw.sight.set(M.opticX, M.opticV + A.sight.y * s, -(M.opticU + A.sight.z * -s)); nw.hasOptic = true; nw.opticEyeR = A.eyeR;
        if (P.optic0) P.optic0.visible = false;
      } else if (MUZZLES.has(id)) {
        const o = place(nw, id, nw.root, M.muzzle.x, M.muzzle.y, M.muzzle.z); o.scale.setScalar(small);
        nw.anchors.muzzle.position.z = M.muzzle.z - A.len * small;
      } else if (UNDER.has(id)) {
        const du = underDu(nw.def.id, id), vy = (M.underAt && M.underAt[id]) ?? M.under;
        const o = place(nw, id, nw.root, 0, vy + .002, -(M.su + du));
        if (id === 'bipod') o.scale.z = clamp((-M.muzzle.z - M.su - du - .03) / .233, .5, 1);       // folded legs end short of the muzzle
        // the support hand takes a vertical or short grip; it stays on the handguard behind an angled grip, a handstop or a folded bipod
        if ((id === 'vg' || id === 'stub') && nw.poses.rest) { const g = foreGripPose(M.su + du, vy - (id === 'vg' ? .045 : .03)); nw.poses.rest.p.copy(g.p); nw.poses.rest.q.copy(g.q); nw.poses.rest.f.set(g.f); }       // [poignet v2] where the grip is (GRIP_DU)
        // [poignet v2] behind an angled grip the support hand slides back until its fingertips (the palm's axis, 19 cm from the wrist) clear the
        // grip's ramp, 4.6 cm behind its mount (it reached 3.4 cm behind the support point, into the hand); third person keeps the hand behind it too
        if (id === 'ag' && nw.poses.rest) { const R = nw.poses.rest, tipU = -(R.p.z + _v2.set(0, .19, 0).applyQuaternion(R.q).z), back = tipU - (M.su + du - .046) + .004; if (back > 0) R.p.z += back; }
      } else if (id === 'laser') {
        const o = place(nw, id, nw.root, M.railX + .0085, M.railV, -M.railU);
        const e = new THREE.Object3D(); e.position.copy(V(A.emit[0], A.emit[1])); o.add(e); nw.laserObj = e;
      }
    }
  };
  return { attModel, fitAttachments, lib: attLib };
}

/* ---------- arsenal preview ----------
   The real weapon model, drawn with the game's own WebGL context into an offscreen target and copied to a 2D canvas:
   no second context exists. Everything it allocates (materials, textures, geometry, targets, programs) is released by dispose().
   [vitrine] The camera follows cinematic shots (preview-shots.js): the weapon stays still, right side to the camera, muzzle to the right.
   opts: { motion: false = one still shot, shiftX: subject drawn right of centre (home tile), onShot(info), tag (one studio at a time) } */
const ATT_VIEW = { optic: [.5, .42], muzzle: [.98, .06], mag: [.34, -.34], under: [.46, -.3], rail: [.36, .04] };
const ATT_SLOT_OF = Object.fromEntries(Object.entries(ATTACHMENTS).map(([k, a]) => [k, a.slot]));
export function createWeaponPreview(renderer, canvas, baseDef, opts = {}) {
  const gl = renderer.getContext(); if (!gl || gl.isContextLost()) throw new Error('no WebGL context');
  const ctx2d = canvas.getContext('2d', { alpha: false }), W = canvas.width, H = canvas.height;
  const mats = makeMaterials(), fitter = attachmentFitter(mats), skin = createSkinner(mats), scene = new THREE.Scene(), pivot = new THREE.Group(); scene.add(pivot);
  scene.add(new THREE.HemisphereLight(0xcfdcec, 0x5b4d3a, 1.25));
  const key = new THREE.DirectionalLight(0xffe2bd, 2.9); key.position.set(1.4, 2.6, 3); scene.add(key);
  const rim = new THREE.DirectionalLight(0xb9cfff, 1.1); rim.position.set(-2.4, 1.2, -2.2); scene.add(rim);
  const cam = new THREE.PerspectiveCamera(22, W / H, .05, 12);
  if (opts.shiftX) cam.setViewOffset(W, H, -opts.shiftX * W, 0, W, H);
  pivot.rotation.set(0, -Math.PI / 2, 0);       // right side to the camera, muzzle to the right: only the camera moves
  const melId = opts.melee && baseDef && baseDef.id === MELEE_BASE ? meleeBuilder(opts.melee) : null;       // [armes-1p] a melee cosmetic shown on the base knife
  const w = buildWeapon(melId && BUILDERS[melId] ? { ...baseDef, id: melId } : baseDef, melId && BUILDERS[melId] ? meleeMats(mats, opts.melee) : mats); pivot.add(w.root); w.attObjs = [];
  for (const n of ['held']) if (w.parts[n]) w.parts[n].visible = false;
  if (w.cfg.animate) { const rest = {}; for (const key of [...IN_KEYS, 'lhZ', 'rhZ', 'beltAttach', 'heldShell', 'shellPush', 'held', 'lhY']) rest[key] = 0; w.cfg.animate(w, rest, 0, null, 0, 0); }       // string, drum and rounds in their ready pose
  if (Number.isFinite(baseDef.col)) mats.paint.color.setHex(baseDef.col).lerp(new THREE.Color(0x55564c), .18);
  const half = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
  const hdr = new THREE.WebGLRenderTarget(W, H, { type: half ? THREE.HalfFloatType : THREE.UnsignedByteType, samples: 4 }), ldr = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false });
  const blitMat = new THREE.ShaderMaterial({
    uniforms: { t: { value: hdr.texture } }, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: 'varying vec2 vUv;void main(){vUv=vec2(uv.x,1.-uv.y);gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: 'uniform sampler2D t;varying vec2 vUv;vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}void main(){vec4 c=texture2D(t,vUv);vec2 p=vUv-.5;float r=dot(p,p);vec3 bg=mix(vec3(.105,.115,.095),vec3(.018,.02,.02),clamp(r*3.,0.,1.));vec3 col=aces(c.rgb*1.05)+bg*(1.-clamp(c.a,0.,1.));gl_FragColor=vec4(pow(col,vec3(1./2.2)),1.);}',
  });
  const blitScene = new THREE.Scene(), blitCam = new THREE.Camera(), blitGeo = new THREE.PlaneGeometry(2, 2), blit = new THREE.Mesh(blitGeo, blitMat); blit.frustumCulled = false; blitScene.add(blit);
  const pixels = new Uint8ClampedArray(W * H * 4), image = new ImageData(pixels, W, H), _clear = new THREE.Color(), box = new THREE.Box3(), tmpB = new THREE.Box3(), size = new THREE.Vector3(), mid = new THREE.Vector3();
  const shots = createShots('weapon', { still: opts.motion === false }), C0 = new THREE.Vector3(), HALF = new THREE.Vector3(.5, .1, .1);
  let alive = true, dirty = true, raf = 0, last = 0, frames = 0, spent = 0, avg = 0, autoOn = !shots.still, ready = false, halted = false, D = 1, long = 1;
  shots.onShot(() => { dirty = true; }); if (opts.onShot) shots.onShot(opts.onShot);
  const rb = createReadback(renderer, W, H), frameMs = 1000 / (opts.fps || 30);       // the running shots copy their picture without stalling the page
  let pend = false, pendFade = 1;
  const collect = () => { if (!pend || !rb.poll(pixels)) return; pend = false; ctx2d.putImageData(image, 0, 0); dip(ctx2d, pendFade, W, H); };
  const frameIt = () => {
    box.makeEmpty(); w.root.updateWorldMatrix(true, true);
    w.root.traverse(o => { if (!o.isMesh) return; for (let p = o; p && p !== w.root; p = p.parent) if (!p.visible) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); tmpB.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld); box.union(tmpB); });
    if (box.isEmpty()) return;
    pivot.worldToLocal(box.getCenter(mid)); box.getSize(size); w.root.position.sub(mid); w.root.updateWorldMatrix(true, true);
    long = Math.max(size.x, size.z); const vf = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    D = Math.max(long / (2 * vf * cam.aspect), size.y / (2 * vf)) * 1.14 + long * .08; HALF.set(Math.max(.01, size.x / 2), Math.max(.01, size.y / 2), Math.max(.01, size.z / 2));
  };
  const draw = (async = false) => {
    const prev = renderer.getRenderTarget(), ac = renderer.autoClear, ca = renderer.getClearAlpha(); renderer.getClearColor(_clear);
    const p = shots.pose(), later = async && !!rb;
    try {
      const r = aim(cam, p, C0, HALF, D); cam.near = Math.max(.01, r - long * 1.2); cam.far = r + long * 1.2 + .5; cam.updateProjectionMatrix();
      renderer.autoClear = true; renderer.setClearColor(0x000000, 0);
      renderer.setRenderTarget(hdr); renderer.render(scene, cam);
      renderer.setRenderTarget(ldr); renderer.render(blitScene, blitCam);
      if (later) rb.start(); else renderer.readRenderTargetPixels(ldr, 0, 0, W, H, pixels);
    } finally { renderer.setRenderTarget(prev); renderer.autoClear = ac; renderer.setClearColor(_clear, ca); }
    if (later) { pend = true; pendFade = p.fade; return; }
    pend = false; ctx2d.putImageData(image, 0, 0); dip(ctx2d, p.fade, W, H);
  };
  const tick = now => {
    if (!alive || halted) return; raf = requestAnimationFrame(tick); if (pend && !gl.isContextLost()) { const t1 = performance.now(); collect(); spent += performance.now() - t1; }
    if (!ready || document.hidden || now - last < frameMs - 1) return;
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    if (autoOn && shots.step(dt)) dirty = true;
    if (!dirty || pend || gl.isContextLost()) return; dirty = false;       // a copy still on its way: this frame waits for the GPU
    const t0 = performance.now(); draw(!shots.still); spent += performance.now() - t0;
    if (++frames === 24) { avg = spent / frames; if (avg > 22) { autoOn = false; shots.setStill(true); } frames = 0; spent = 0; }       // a slow machine keeps the preview, on one still shot
  };
  let compiling = null;       // three's compileAsync polls each material's program: freeing one before it is linked throws in its timer (shop-ui.js createStudio has the same wait)
  const api = {
    shots,
    get stats() { return { avg: +avg.toFixed(2), W, H, autoOn, ready, halted, shot: shots.info }; },
    /** Resolves true when the shaders are linked and the first image is on the canvas. */
    async start(def) {
      api.setDef(def);
      const prev = renderer.getRenderTarget(); let wait;
      try { renderer.setRenderTarget(hdr); wait = renderer.compileAsync ? renderer.compileAsync(scene, cam) : null; renderer.setRenderTarget(ldr); renderer.compile(blitScene, blitCam); } finally { renderer.setRenderTarget(prev); }
      if (wait) { compiling = Promise.resolve(wait).catch(() => {}); await Promise.race([compiling, new Promise(r => setTimeout(r, 6000))]); }
      if (!alive || gl.isContextLost()) return false;
      draw(); ready = true; last = performance.now(); if (!halted) raf = requestAnimationFrame(tick); if (opts.onShot) opts.onShot(shots.info); return true;
    },
    setDef(def) { if (!alive) return; fitter.fitAttachments(w, def); frameIt(); dirty = true; },
    /** Weapon finish (weapon-skins.js), null = factory look. */
    setFinish(id) { if (!alive) return; skin.apply(w, id); dirty = true; },
    /** A close shot on a mounted accessory (the arsenal shows what was just fitted), then the loop goes on. */
    showAtt(id) {
      if (!alive) return false;
      const o = id === 'ext' && w.longMag && w.longMag.group.visible ? w.longMag.group : (w.attObjs || []).find(x => x.userData && x.userData.att === id && x.parent); if (!o) return false;
      tmpB.setFromObject(o); if (tmpB.isEmpty()) return false;
      const c = tmpB.getCenter(new THREE.Vector3()), s = tmpB.getSize(new THREE.Vector3()), v = ATT_VIEW[ATT_SLOT_OF[id]] || [.4, .15];
      const tx = c.x / HALF.x, ty = c.y / HALF.y, tz = c.z / HALF.z, dd = Math.max(.22, Math.min(.7, (Math.max(s.x, s.y, s.z) * 4.2 + .12) / D));
      shots.show({ dur: 6, from: { az: v[0] - .16, el: v[1] + .06, d: dd * .85, tx, ty, tz }, to: { az: v[0] + .1, el: v[1], d: dd * 1.3, tx: tx * .6, ty: ty * .6, tz: tz * .6 } });
      dirty = true; return true;
    },
    /** Former drag, kept for the capture scripts: a still shot turned from the former framing. */
    rotate(dx, dy) { shots.turn(dx, dy); dirty = true; },
    /** Stops drawing (the picture stays) / draws again: the home tile holds the subject it does not show. */
    halt() { halted = true; cancelAnimationFrame(raf); },
    resume() { if (!halted) return; halted = false; if (alive && ready) { last = performance.now(); raf = requestAnimationFrame(tick); } },
    dispose() {
      if (!alive) return; alive = false; cancelAnimationFrame(raf); studios.remove(api); if (rb) rb.dispose();
      if (compiling) { const c = compiling; compiling = null; Promise.race([c, new Promise(r => setTimeout(r, 8000))]).then(api.dispose2); return; }       // freed once the compile has settled (8 s at most)
      api.dispose2();
    },
    dispose2() {
      skin.dispose(); disposeMeleeMats(mats);
      const geos = new Set(), collect = root => root.traverse(o => { if (o.isMesh) geos.add(o.geometry); });
      collect(w.root); for (const e of fitter.lib.values()) collect(e.root); geos.add(blitGeo); for (const g of geos) g.dispose();
      const tex = new Set(); for (const m of Object.values(mats)) { for (const k of ['map', 'roughnessMap', 'envMap']) if (m[k]) tex.add(m[k]); m.dispose(); }
      for (const t of tex) t.dispose(); blitMat.dispose(); hdr.dispose(); ldr.dispose(); key.dispose(); rim.dispose();
    },
  };
  studios.add(api, opts.tag);
  return api;
}

/* ---------- arms ---------- */
const FINGERS = [[.0285, .082, .0102, .043, .029, .023, .05], [.0095, .087, .0108, .047, .031, .024, .012], [-.0098, .084, .0102, .043, .029, .023, -.03], [-.0285, .075, .0092, .034, .024, .02, -.085]];
function handGeometry(s) {
  const pts = [[-.032, .004], [.032, .004], [.041, .036], [.04, .08], [.024, .095], [-.024, .095], [-.039, .08], [-.04, .034]].map(p => [p[0] * s, p[1]]);
  const sh = outline(new THREE.Shape(), pts, .012);
  const palm = new THREE.ExtrudeGeometry(sh, { depth: .022, bevelEnabled: true, bevelThickness: .005, bevelSize: .004, bevelOffset: -.004, bevelSegments: 2, curveSegments: 4 });
  palm.translate(0, 0, -.011);
  const list = [palm];
  list.push(ringGeometry(CUFF, 22).toNonIndexed());       // [poignet] the glove's cuff: leaves the palm, flares a little, rolled lip (was a plain cylinder and a box strap)
  const pad = new THREE.SphereGeometry(.024, 10, 8); pad.scale(.95, 1.25, .62); pad.translate(s * .021, .034, .012); list.push(pad);
  const heel = new THREE.SphereGeometry(.023, 10, 8); heel.scale(1.05, .9, .58); heel.translate(-s * .017, .028, .012); list.push(heel);
  for (let i = 0; i < 4; i++) { const kn = new THREE.BoxGeometry(.017, .018, .008); kn.translate(s * FINGERS[i][0], FINGERS[i][1] - .006, -.016); list.push(kn); }
  const bar = new THREE.BoxGeometry(.066, .024, .005); bar.translate(0, .052, -.017); list.push(bar);
  const g = mergeGeometries(list.map(x => x.index ? x.toNonIndexed() : x), false);
  return g;
}
function fingerGeometry() {
  const g = new THREE.CapsuleGeometry(.5, 1, 3, 8); g.translate(0, 1, 0); g.scale(1, .5, 1); return g;
}
/* [poignet] the wrist, glove over sleeve. The glove's cuff belongs to the hand: from inside the palm it flares a little to a rolled lip, with an
   elastic strap and its buckle. The sleeve's end sits inside the cuff, concentric with it and rigid with the hand (a rolled hem, then the fabric
   gathers past the lip), so nothing between them can open or cross whatever the pose; only past the outfits' gauntlets (y < WRIST.rigid) does
   the sleeve bend toward the elbow, on a smooth curve (poseSleeve, every frame, no allocation). The rig's wrists bend 40 to 105 degrees.
   Rows [r, y, k]: ellipse half-widths r (across the palm, x) and r * k (z), centred on z = WRIST.zc, hand space (fingers +y, back of hand -z). */
const WRIST = { zc: .002, hem: -.006, lip: -.0505, rimY: -.0508, rimR: .0408, k: .76, rigid: -.074 };
const CUFF = [[.03, .022, .55], [.0325, .01, .58], [.0345, 0, .63], [.0362, -.01, .68], [.0378, -.02, .72], [.0393, -.03, .74], [.0412, -.04, .755], [.0428, -.0455, .76],
  [.0442, -.0478, .76], [.0447, -.0496, .76], [.0442, -.0512, .76], [.0428, -.0522, .76], [.0414, -.052, .76], [WRIST.rimR, WRIST.rimY, .76], [.0404, -.046, .76], [.0399, -.04, .755]];
const cuffAt = y => { for (let i = 1; i < 8; i++) if (CUFF[i][1] <= y) { const a = CUFF[i - 1], b = CUFF[i], t = (a[1] - y) / (a[1] - b[1]); return [a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t]; } return [CUFF[7][0], CUFF[7][2]]; };
/* the sleeve inside the cuff: hem (lining, fold, outside), then under the cuff with 0.8 mm to spare at the lip, the gather, the end of the rigid part */
const SLEEVE_RIGID = [[.0322, -.014, .62], [.0326, -.0075, .62], [.0337, -.0058, .63], [.0348, -.0075, .64], [.0352, -.014, .66], [.0366, -.024, .7], [.0381, -.034, .72], [.0395, -.045, .745],
  [.0405, -.0505, .758], [.041, -.0545, .76], [.0418, -.0585, .765], [.0423, -.063, .77], [.0421, -.068, .775], [.0426, WRIST.rigid, .78]];
/* the bent part: rows at these fractions of the curve to the elbow; radius from the old sleeve's profile (fractions of the forearm) */
const SLEEVE_FLEX = Array.from({ length: 15 }, (_, i) => ((i + 1) / 15) ** 1.6), SL_BEND = .075;       // rows close together at the bend, the bend's radius
const SLEEVE_OLD = [[0, .046], [.05, .048], [.1, .052], [.16, .05], [.24, .056], [.32, .054], [.42, .061], [.52, .059], [.66, .067], [.82, .07], [1, .074]];
const sleeveOld = f => { for (let i = 1; i < SLEEVE_OLD.length; i++) if (SLEEVE_OLD[i][0] >= f) { const a = SLEEVE_OLD[i - 1], b = SLEEVE_OLD[i]; return a[1] + (b[1] - a[1]) * (f - a[0]) / (b[0] - a[0]); } return .074; };
const SL_N = 20, SL_C = SL_N + 1, SL_R = SLEEVE_RIGID.length + SLEEVE_FLEX.length;
const SL_COS = Float32Array.from({ length: SL_C }, (_, j) => Math.cos(j / SL_N * Math.PI * 2)), SL_SIN = Float32Array.from({ length: SL_C }, (_, j) => Math.sin(j / SL_N * Math.PI * 2));
/** normals of a ring mesh (rows x cols, the last column repeats the first) from its positions: across the ring x along the profile */
function ringNormals(P, N, rows, cols) {
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    const jl = j === 0 ? cols - 2 : j - 1, jr = j === cols - 1 ? 1 : j + 1, i0 = i > 0 ? i - 1 : i, i1 = i < rows - 1 ? i + 1 : i;
    const a = (i * cols + jl) * 3, b = (i * cols + jr) * 3, c = (i0 * cols + j) * 3, d = (i1 * cols + j) * 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[d] - P[c], vy = P[d + 1] - P[c + 1], vz = P[d + 2] - P[c + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.sqrt(nx * nx + ny * ny + nz * nz);
    const o = (i * cols + j) * 3; if (l > 1e-12) { N[o] = nx / l; N[o + 1] = ny / l; N[o + 2] = nz / l; }
  }
}
/** a ring mesh from rows [r, y, k] (hand space): static geometry with uv (u round, v along) */
function ringGeometry(rows, n, zc = WRIST.zc) {
  const C = n + 1, R = rows.length, P = new Float32Array(R * C * 3), Nn = new Float32Array(R * C * 3), U = new Float32Array(R * C * 2), I = [];
  for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) { const a = j / n * Math.PI * 2, [r, y, k] = rows[i], o = i * C + j; P[o * 3] = Math.cos(a) * r; P[o * 3 + 1] = y; P[o * 3 + 2] = zc + Math.sin(a) * r * k; U[o * 2] = j / n; U[o * 2 + 1] = i / (R - 1); }
  ringNormals(P, Nn, R, C);
  for (let i = 0; i < R - 1; i++) for (let j = 0; j < n; j++) { const a = i * C + j, b = a + 1, c = a + C, d = c + 1; I.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Nn, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(I);
  return g;
}
/** the glove's wrist strap (elastic band round the cuff, its tab on the back of the wrist) and the buckle, rigid with the hand */
function wristStrapGeometry() {
  const y0 = -.0195, y1 = -.0335, rows = [[0, y0], [.0018, y0 - .0009], [.0024, y0 - .003], [.0024, y1 + .003], [.0018, y1 + .0009], [0, y1]].map(([h, y]) => { const [r, k] = cuffAt(y); return [r + .0003 + h, y, k]; });
  const band = ringGeometry(rows, 22), ym = (y0 + y1) / 2, [rm, km] = cuffAt(ym), zb = WRIST.zc - (rm + .0024) * km;       // the band's back, on the back of the wrist
  const sh = new THREE.Shape(); outline(sh, [[-.004, -.0055], [.017, -.0055], [.021, 0], [.017, .0055], [-.004, .0055]], .002);
  const tab = new THREE.ExtrudeGeometry(sh, { depth: .0012, bevelEnabled: true, bevelThickness: .0005, bevelSize: .0005, bevelOffset: -.0005, bevelSegments: 1, curveSegments: 3 });
  const zs = x => WRIST.zc - (rm + .0024) * km * Math.sqrt(Math.max(0, 1 - (x / (rm + .0024)) ** 2));       // the band's back at x: the tab follows its curve, flat on it, rounded end toward +x
  { const T = tab.attributes.position; for (let i = 0; i < T.count; i++) T.setXYZ(i, T.getX(i), ym + T.getY(i), T.getZ(i) - .0017 + zs(T.getX(i))); tab.computeVertexNormals(); }
  const flat = g => { const n = g.attributes.position.count; g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3)); return g.index ? g.toNonIndexed() : g; };
  const strap = mergeGeometries([flat(band), flat(tab)], false);
  // the buckle: a rounded frame of round bar where the tab starts, its centre bar
  const pts = [], zk = zs(-.006) - .0021; void zb;
  for (const [cx, cy, a0] of [[.0028, .0042, 0], [-.0028, .0042, Math.PI / 2], [-.0028, -.0042, Math.PI], [.0028, -.0042, Math.PI * 1.5]]) for (let i = 0; i <= 3; i++) { const a = a0 + i / 3 * Math.PI / 2; pts.push(new THREE.Vector3(cx + .0018 * Math.cos(a) - .006, ym + cy + .0018 * Math.sin(a), zk)); }
  const buckle = mergeGeometries([new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 24, .0009, 6, true), new THREE.CylinderGeometry(.0008, .0008, .0118, 6).translate(-.006, ym, zk)].map(flat), false);
  return { strap, buckle };
}
/** the sleeve: SL_R rows of SL_C points, positions written by poseSleeve in rig space; uv fixed (v = 0 at the cuff's lip, 1 at the elbow) */
function sleeveGeometry() {
  const P = new Float32Array(SL_R * SL_C * 3), Nn = new Float32Array(SL_R * SL_C * 3), U = new Float32Array(SL_R * SL_C * 2), I = [], nr = SLEEVE_RIGID.length, vr = (WRIST.lip - WRIST.rigid) / .5;
  for (let i = 0; i < SL_R; i++) for (let j = 0; j < SL_C; j++) { const o = i * SL_C + j; U[o * 2] = j / SL_N; U[o * 2 + 1] = i < nr ? (WRIST.lip - SLEEVE_RIGID[i][1]) / .5 : vr + (1 - vr) * SLEEVE_FLEX[i - nr]; }
  for (let i = 0; i < SL_R - 1; i++) for (let j = 0; j < SL_N; j++) { const a = i * SL_C + j, b = a + 1, c = a + SL_C, d = c + 1; I.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(Nn, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(I);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 10);
  return g;
}

/* ---------- module-level scratch (no per-frame allocation) ---------- */
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _m3 = new THREE.Matrix4(), _s = new THREE.Vector3(), _c = new THREE.Color();
const _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _el2 = new THREE.Vector3();
/* stage -> reaction of the whole weapon [up, pitch, roll, back], applied to the recoil springs */
const IMPACT = {
  magOut: [-1.4, -1.1, .9, .2], magIn: [3.6, 2.6, -1.5, 1.2], magTap: [1.5, 1.1, -.5, .5], pouch: [0, 0, 0, 0],
  boltBack: [.3, .8, .5, 1.6], boltForward: [-.7, -1.3, .6, -1.6], slideBack: [.2, .9, .4, 1.4], slideForward: [-.6, -1.5, .5, -1.5],
  pump: [.3, .6, .3, 1], shell: [.7, .5, -.3, .5], cylOpen: [.2, .3, 1.1, 0], cylEject: [.6, 1, 0, 0], cylLoad: [.8, .5, -.4, .4], cylClose: [.6, -.5, -1.4, 0],
  breakOpen: [-1.2, -1.6, .4, .2], breakClose: [2.4, 2.2, -.6, .4], rocketIn: [1, 1, -.4, 1.6], rocketLock: [1.2, .7, -.5, .4],
  grenadeIn: [.8, .6, -.3, .5], stringDraw: [0, -.6, 0, .6], stringLatch: [.6, .8, -.3, .3], boltPlace: [.5, .4, -.2, .2],
};
const HOLSTER = .13;
/* inertial blending channels: any interrupted motion glides from what was on screen to the new target */
const IN_KEYS = ['slide', 'bolt', 'boltRot', 'pump', 'cover', 'handle', 'magSeat', 'cyl', 'rod', 'brk', 'draw', 'rigX', 'rigY', 'rigZ', 'rigRX', 'rigRY', 'rigRZ'];
const IN_RIG = 0, IN_HL = 6, IN_HR = 9, IN_FL = 12, IN_FR = 17, IN_MAG = 22, IN_ANIM = 25, IN_N = IN_ANIM + IN_KEYS.length, IN_W = 26;
const _e = new THREE.Euler(), _right = new THREE.Vector3(), _fwd = new THREE.Vector3(), _camUp = new THREE.Vector3();

/* ---------- view model ---------- */
export function createViewModel(camera, scene) {
  const mats = makeMaterials();
  const group = new THREE.Group(); group.name = 'viewmodel'; camera.add(group);
  const rig = new THREE.Group(); rig.scale.setScalar(RIG_SCALE); group.add(rig);
  const weapons = new Map();
  let w = null;

  /* arms */
  const mkHand = s => {
    const g = new THREE.Group(); rig.add(g);
    const palm = new THREE.Mesh(handGeometry(s), mats.glove); palm.frustumCulled = false; g.add(palm);
    const sl = new THREE.Mesh(sleeveGeometry(), mats.sleeve); sl.frustumCulled = false; rig.add(sl);
    Object.assign(sl.userData, { rows: SL_R, cols: SL_C, flex: SLEEVE_RIGID.length - 1, tan: new Float32Array(SL_R * 3) });       // [poignet] read by the wrist check
    const ws = wristStrapGeometry(), strap = new THREE.Mesh(ws.strap, mats.gloveTrim), buckle = new THREE.Mesh(ws.buckle, mats.steel);       // [poignet] hidden under an outfit's hand kit
    for (const m of [strap, buckle]) { m.frustumCulled = false; m.userData.wrist = true; g.add(m); }
    return { s, g, sl, strap, buckle, p: new THREE.Vector3(), q: new THREE.Quaternion(), f: new Float32Array(5) };
  };
  const handR = mkHand(1), handL = mkHand(-1);
  const elbowR = new THREE.Vector3(.2, -.42, .36), elbowL = new THREE.Vector3(-.34, -.42, .22);
  const fingers = new THREE.InstancedMesh(fingerGeometry(), mats.glove, 28);
  fingers.frustumCulled = false; fingers.instanceMatrix.setUsage(THREE.DynamicDrawUsage); rig.add(fingers);
  const heldShell = new THREE.Group(); handL.g.add(heldShell); heldShell.position.set(0, .1, .03); heldShell.rotation.x = .6;
  { const a = new THREE.CylinderGeometry(.0105, .0105, .054, 10), b = new THREE.CylinderGeometry(.0112, .0112, .014, 10); b.translate(0, -.03, 0);
    const m1 = new THREE.Mesh(a, new THREE.MeshStandardMaterial({ color: 0x96241d, roughness: .55, fog: false })), m2 = new THREE.Mesh(b, new THREE.MeshStandardMaterial({ color: 0xc79a48, metalness: .9, roughness: .4, envMap: mats.brass.envMap, fog: false }));
    m1.frustumCulled = m2.frustumCulled = false; heldShell.add(m1, m2); heldShell.visible = false; }

  /* hand grenade held in the left hand: prebuilt with the shared materials, so the first throw compiles and allocates nothing */
  const nadeKit = new Kit({ ...mats, paint: mats.olive }); BUILDERS.frag(nadeKit); nadeKit.build();
  const nade = nadeKit.root, nadePin = nadeKit.parts.pin, nadePinBase = nadePin.userData.base.clone(), nadeWorld = new THREE.Vector3();
  nade.position.set(.006, .15, .024); nade.visible = false; handL.g.add(nade);
  const gkey = (t, px, py, pz, yx, yy, yz, zx, zy, zz, f, hold = false) => {
    const Y = new THREE.Vector3(yx, yy, yz).normalize(), Z = new THREE.Vector3(zx, zy, zz).normalize(), X = new THREE.Vector3().crossVectors(Y, Z);
    const k = poseFrom(new THREE.Vector3(px, py, pz), X, Y, f); k.t = t; k.hold = hold; k.m = new THREE.Vector3(); return k;
  };
  /* key frames in camera space (seconds after the key press): reach down, grab, bring up, pin, wind up, release at .5, follow through, back */
  const GK = [
    gkey(0, -.2, -.24, -.42, .4, .1, -.9, .9, .1, .4, [.8, .85, .9, .9, .5], true),
    gkey(.15, -.3, -.42, -.22, .12, -.75, -.65, .92, -.12, .36, [.3, .32, .35, .35, .25], true),
    gkey(.185, -.3, -.43, -.22, .12, -.75, -.65, .92, -.12, .36, [.95, 1, 1.02, 1.02, .75], true),
    gkey(.3, -.17, -.17, -.37, .34, .72, -.6, .88, -.42, .2, [.95, 1, 1.02, 1.02, .75], true),
    gkey(.355, -.21, -.15, -.37, .34, .72, -.6, .88, -.42, .2, [.95, 1, 1.02, 1.02, .8]),
    gkey(.45, -.25, -.03, -.3, .12, .9, .42, .2, .4, -.9, [.95, 1, 1.02, 1.02, .8]),
    gkey(.5, -.13, .02, -.47, .12, .42, -.9, .1, -.9, -.42, [.7, .72, .75, .75, .5]),
    gkey(.62, -.02, -.21, -.43, .35, -.5, -.8, .4, -.8, .42, [.25, .28, .3, .3, .2]),
    gkey(.8, -.17, -.28, -.42, .45, .08, -.88, .88, .1, .45, [.6, .65, .7, .7, .4]),
    gkey(.95, -.2, -.24, -.42, .4, .1, -.9, .9, .1, .4, [.8, .85, .9, .9, .5], true),
  ];
  for (let i = 1; i < GK.length - 1; i++) if (!GK[i].hold) GK[i].m.subVectors(GK[i + 1].p, GK[i - 1].p).divideScalar(GK[i + 1].t - GK[i - 1].t);
  const NADE_EV = [[.16, 'grenadeGrab'], [.32, 'pinPull'], [.5, 'throw'], [.515, 'spoon']], NADE_END = .95;
  const gren = { active: false, t: 0, ev: 0, cb: null, thrown: false, keys: GK, evs: NADE_EV, end: NADE_END, x: null };       // x: an equipment gesture (engine-gear.js) played on the same hand path
  const tmpNade = { p: new THREE.Vector3(), q: new THREE.Quaternion(), f: new Float32Array(5) };
  const sampleNade = (T, out) => {
    const K = gren.keys; let i = 0; while (i < K.length - 2 && T >= K[i + 1].t) i++;
    const a = K[i], b = K[i + 1], h = b.t - a.t, r = sat((T - a.t) / h), r2 = r * r, r3 = r2 * r;
    const h00 = 2 * r3 - 3 * r2 + 1, h10 = (r3 - 2 * r2 + r) * h, h01 = 3 * r2 - 2 * r3, h11 = (r3 - r2) * h;
    out.p.set(h00 * a.p.x + h10 * a.m.x + h01 * b.p.x + h11 * b.m.x, h00 * a.p.y + h10 * a.m.y + h01 * b.p.y + h11 * b.m.y, h00 * a.p.z + h10 * a.m.z + h01 * b.p.z + h11 * b.m.z);
    const k = r2 * (3 - 2 * r); out.q.slerpQuaternions(a.q, b.q, k);
    for (let j = 0; j < 5; j++) out.f[j] = mix(a.f[j], b.f[j], k);
  };
  const stopNade = done => {
    gren.active = false; gren.cb = null; nade.visible = false; inMark = true;
    const x = gren.x; if (x) { gren.x = null; gren.keys = GK; gren.evs = NADE_EV; gren.end = NADE_END; if (x.prop) x.prop.visible = false; if (x.onEnd) { try { x.onEnd(done === true); } catch (e) { console.warn('[viewmodel] gesture', e); } } }
  };

  /* muzzle flash + light */
  const flashTex = flashTexture();
  const flashMat = new THREE.MeshBasicMaterial({ map: flashTex, color: 0xffd9a0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, toneMapped: false, forceSinglePass: true });
  const flashGeo = (() => {
    const a = new THREE.PlaneGeometry(1, 1), b = new THREE.PlaneGeometry(1.7, .62), c = new THREE.PlaneGeometry(1.7, .62);
    b.rotateY(Math.PI / 2); b.translate(0, 0, -.72); c.rotateY(Math.PI / 2); c.rotateZ(Math.PI / 2); c.translate(0, 0, -.72);
    return mergeGeometries([a, b, c], false);
  })();
  const flash = new THREE.Mesh(flashGeo, flashMat); flash.frustumCulled = false; flash.visible = false; flash.renderOrder = 6;
  const light = new THREE.PointLight(0xffc27a, 0, 8, 2); rig.add(light);
  let flashT = 0, flashSize = .3;

  /* casings (world-space, pooled) */
  const CASES = 36;
  const caseGeo = (() => {
    const b = new THREE.CylinderGeometry(.0052, .0058, .026, 8), n = new THREE.CylinderGeometry(.0034, .0052, .007, 8); n.translate(0, .0165, 0);
    return mergeGeometries([b.toNonIndexed(), n.toNonIndexed()], false);
  })();
  const caseMat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: .85, roughness: .38, envMap: mats.brass.envMap, fog: false });
  const cases = new THREE.InstancedMesh(caseGeo, caseMat, CASES);
  cases.frustumCulled = false; cases.instanceMatrix.setUsage(THREE.DynamicDrawUsage); cases.count = CASES;
  _m.makeScale(0, 0, 0); _c.setHex(0xc79a48);
  for (let i = 0; i < CASES; i++) { cases.setMatrixAt(i, _m); cases.setColorAt(i, _c); }
  scene.add(cases);
  const cP = new Float32Array(CASES * 3), cV = new Float32Array(CASES * 3), cR = new Float32Array(CASES * 3), cW = new Float32Array(CASES * 3), cL = new Float32Array(CASES), cS = new Float32Array(CASES), cF = new Float32Array(CASES);
  let cNext = 0, casesLive = false;

  /* smoke (world-space, one Points draw) */
  const SMOKE = 56;
  const sPos = new Float32Array(SMOKE * 3), sData = new Float32Array(SMOKE * 2), sV = new Float32Array(SMOKE * 3), sL = new Float32Array(SMOKE), sM = new Float32Array(SMOKE), sB = new Float32Array(SMOKE);
  const smokeGeo = new THREE.BufferGeometry();
  smokeGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3).setUsage(THREE.DynamicDrawUsage));
  smokeGeo.setAttribute('aData', new THREE.BufferAttribute(sData, 2).setUsage(THREE.DynamicDrawUsage));
  const smokeMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uH: { value: 800 } },
    vertexShader: 'attribute vec2 aData;varying float vA;uniform float uH;void main(){vA=aData.y;vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=aData.y>0.?clamp(aData.x*uH*projectionMatrix[1][1]/max(.05,-mv.z),1.,220.):0.;}',
    fragmentShader: 'varying float vA;void main(){vec2 p=gl_PointCoord-.5;float r=dot(p,p)*4.;if(r>1.)discard;float n=.82+.18*sin(gl_PointCoord.x*17.+gl_PointCoord.y*11.);float a=pow(1.-r,1.6)*vA*n;gl_FragColor=vec4(vec3(.62,.61,.58),a);}',
  });
  const smoke = new THREE.Points(smokeGeo, smokeMat); smoke.frustumCulled = false; smoke.renderOrder = 5; scene.add(smoke);
  let sNext = 0, smokeLive = false;

  /* springs */
  const sp = {
    z: new Spring(150, .62), y: new Spring(170, .66), pitch: new Spring(135, .56), yaw: new Spring(150, .6), roll: new Spring(130, .55),
    swayX: new Spring(70, .72), swayY: new Spring(70, .72), swayR: new Spring(55, .7), tilt: new Spring(60, .8), land: new Spring(95, .48), block: new Spring(110, .86), dead: new Spring(34, .9),
    moveX: new Spring(48, .8), moveY: new Spring(55, .7),       // [mouvement] inertia of the weapon against strafes and jumps
  };
  let landPulse = 0, landF = 0;       // [mouvement] the landing kick is a 50 ms push, not an instant velocity change (smooth at any frame rate)
  const anim = { slide: 0, bolt: 0, boltRot: 0, pump: 0, cover: 0, handle: 0, lhZ: 0, rhZ: 0, magSeat: 0, beltAttach: 0, heldShell: 0, shellPush: 0,
    cyl: 0, rod: 0, brk: 0, draw: 0, held: 0, lhY: 0, rigX: 0, rigY: 0, rigZ: 0, rigRX: 0, rigRY: 0, rigRZ: 0 };
  const clearAnim = () => { for (const key in anim) anim[key] = 0; };
  const tmpPose = { p: new THREE.Vector3(), q: new THREE.Quaternion(), f: new Float32Array(5) };
  const action = { s: null, t: 0, dur: 1, idx: 0, kind: '' };
  let time = Math.random() * 10, bob = 0, bobAmt = 0, wasGrounded = true, cyc = 1, raise = 1, lastSign = 1, trigger = 0, sprintK = 0, sleeveK = 0;
  let spinT = 0, spinV = 0, spinKick = 0;

  /* inertial blending */
  const inX = new Float32Array(IN_N), inV = new Float32Array(IN_N), inLast = new Float32Array(IN_N), inLastV = new Float32Array(IN_N);
  const qOffL = new THREE.Quaternion(), qOffR = new THREE.Quaternion(), qOffM = new THREE.Quaternion(), qLastL = new THREE.Quaternion(), qLastR = new THREE.Quaternion(), qLastM = new THREE.Quaternion();
  let inMark = false, inFresh = true, inNow = false, inDt = 0, inE = 1, qW = 0, qWv = 0;
  const ch = (i, cur) => {
    if (inFresh) { inX[i] = inV[i] = inLastV[i] = 0; inLast[i] = cur; return cur; }
    if (inNow) { inX[i] = inLast[i] - cur; inV[i] = inLastV[i] * .6; }
    let out = cur;
    if (inX[i] !== 0 || inV[i] !== 0) {
      const j = (inV[i] + IN_W * inX[i]) * inDt, nx = (inX[i] + j) * inE; inV[i] = (inV[i] - IN_W * j) * inE; inX[i] = nx;
      if (Math.abs(nx) < 1e-5 && Math.abs(inV[i]) < 1e-4) inX[i] = inV[i] = 0;
      out = cur + inX[i];
    }
    if (inDt > 0) inLastV[i] = clamp((out - inLast[i]) / inDt, -12, 12);
    inLast[i] = out; return out;
  };
  const chQ = (q, off, last) => {
    if (inFresh) { off.identity(); last.copy(q); return; }
    if (inNow) off.copy(last).multiply(_q2.copy(q).invert());
    if (qW > 0) { _q3.identity().slerp(off, qW); q.premultiply(_q3); }
    last.copy(q);
  };
  const chHand = (h, ip, ifg, off, last) => {
    h.p.x = ch(ip, h.p.x); h.p.y = ch(ip + 1, h.p.y); h.p.z = ch(ip + 2, h.p.z);
    for (let j = 0; j < 5; j++) h.f[j] = ch(ifg + j, h.f[j]);
    chQ(h.q, off, last);
  };

  /* weapon swap: holster, then draw from the same low pose */
  const pend = { def: null, outfit: null, t: 0, reload: false, rd: 0, re: false }; let drawDue = false;

  /* dropped magazine */
  const dropV = new THREE.Vector3(), dropW = new THREE.Vector3(); let dropT = 0, dropOwner = null, magGone = false;

  /* ---------- helpers ---------- */
  const samplePose = (stops, t, out, side = -1) => {
    let i = 0; while (i < stops.length - 2 && t >= stops[i + 1][0]) i++;
    const a = stops[i], b = stops[i + 1], A = a[1], B = b[1], span = b[0] - a[0], r = span > 0 ? sat((t - a[0]) / span) : 1;
    if (A === B) { out.p.copy(A.p); out.q.copy(A.q); for (let j = 0; j < 5; j++) out.f[j] = A.f[j]; return; }
    const kp = mj(r), kq = mj(sat(r * 1.16 - .12)), kf = mj(sat(r * 1.3 - .3));     // the wrist turns a little after the arm leaves, the fingers close last
    out.p.lerpVectors(A.p, B.p, kp); out.q.slerpQuaternions(A.q, B.q, kq);
    const d = A.p.distanceTo(B.p), arc = Math.sin(kp * Math.PI);
    if (d > .02) {
      /* curved path, out to the hand's own side: from under the gun to over it, it must go around the receiver */
      const across = (A.p.y + .012) * (B.p.y + .012) < 0;
      out.p.x += side * arc * Math.max(d * .2, across ? .16 : 0); out.p.z += arc * d * .1;
    }
    const open = d > .05 ? arc * .3 : 0;
    for (let j = 0; j < 5; j++) out.f[j] = mix(A.f[j], B.f[j], kf) * (1 - open);
  };
  const setHand = (h, src) => { h.p.copy(src.p); h.q.copy(src.q); for (let j = 0; j < 5; j++) h.f[j] = src.f[j]; };
  const writeFinger = (idx, M, r, L) => { _m3.makeScale(r * 2, L * 1.26, r * 2); _m2.multiplyMatrices(M, _m3); fingers.setMatrixAt(idx, _m2); };
  const poseFingers = (h, base, trig) => {
    h.g.position.copy(h.p); h.g.quaternion.copy(h.q); h.g.updateMatrix();
    let idx = base; const W = h.g.matrix, s = h.s;
    for (let i = 0; i < 4; i++) {
      const F = FINGERS[i], c = h.f[i] + (i === 0 ? trig : 0);
      _m.makeTranslation(F[0] * s, F[1], .002); _m.premultiply(W);
      _m3.makeRotationZ(-F[6] * s); _m.multiply(_m3);
      for (let j = 0; j < 3; j++) {
        _m3.makeRotationX(c * (j === 0 ? .92 : j === 1 ? 1.12 : .78)); _m.multiply(_m3);
        const L = F[3 + j]; writeFinger(idx++, _m, F[2] * (1 - j * .07), L);
        _m3.makeTranslation(0, L, 0); _m.multiply(_m3);
      }
    }
    const t = h.f[4];
    _m.makeTranslation(s * .032, .03, .014); _m.premultiply(W);
    _m3.makeRotationZ(-s * (.86 - t * .28)); _m.multiply(_m3);
    _m3.makeRotationX(.45 + t * .55); _m.multiply(_m3);
    writeFinger(idx++, _m, .0118, .04); _m3.makeTranslation(0, .04, 0); _m.multiply(_m3);
    _m3.makeRotationX(t * .62); _m.multiply(_m3); _m3.makeRotationZ(s * t * .2); _m.multiply(_m3);
    writeFinger(idx++, _m, .0105, .032);
  };
  /* [poignet v2] the forearm follows the hand: from the wrist joint it leaves along the hand's own axis turned toward the old elbow point (low,
     behind: the body), but by ARMS.max at most, so the wrist stays in a natural range (it was bent 40 to 105 degrees: the hand pointed forward,
     the forearm rose from below). If it would come into view (its end, or where it passes the eye) it turns further, up to ARMS.hard. No allocation. */
  const ARMS = { len: .62, max: 25 * Math.PI / 180, hard: 34 * Math.PI / 180, r: .05, rn: .038 };       // r, rn: the sleeve's half width at its end and where it passes the eye (camera space, with a margin)       // max: the relaxed bend; hard: as far as it goes to keep the forearm out of view       // r: the sleeve's half width near the elbow, camera space, with a margin
  const ARM_S = { w: new THREE.Vector3(), a: new THREE.Vector3(), d: new THREE.Vector3(), f: new THREE.Vector3(), e: new THREE.Vector3(), c: new THREE.Vector3(), c0: new THREE.Vector3() };
  /* whether a forearm from the wrist (A.c0, camera space) to its end (A.c) stays out of view: its end off screen or behind the eye, and where it passes
     close to the eye (just beyond the near plane) it is off screen too (else the near plane would cut it in view) */
  const armHidden = (tv, th) => {
    const A = ARM_S, z0 = -A.c0.z, z1 = -A.c.z, zn = (camera.near || .05) + .03;
    const off = (x, y, z, r = ARMS.r) => Math.abs(x) > z * th + r || Math.abs(y) > z * tv + r;
    if (z0 > zn && z1 < zn) { const k = (z0 - zn) / (z0 - z1); if (!off(A.c0.x + (A.c.x - A.c0.x) * k, A.c0.y + (A.c.y - A.c0.y) * k, zn, ARMS.rn)) return 2; }       // 2: the near plane would cut it in view
    return z1 > zn && !off(A.c.x, A.c.y, z1) ? 1 : 0;       // 1: its end on screen
  };
  const armElbow = (h, anchor) => {
    const A = ARM_S, tv = Math.tan((camera.fov || 84) * Math.PI / 360), th = tv * (camera.aspect || 16 / 9);
    A.w.set(0, -.012, WRIST.zc).applyQuaternion(h.q).add(h.p); A.a.set(0, -1, 0).applyQuaternion(h.q); A.d.subVectors(anchor, A.w).normalize();
    A.c0.copy(A.w).multiplyScalar(RIG_SCALE).applyQuaternion(rig.quaternion).add(rig.position);
    const phi = Math.acos(clamp(A.a.dot(A.d), -1, 1)), sp = Math.sin(phi);
    const tEnd = phi > 1e-4 ? Math.min(1, ARMS.hard / phi) : 1;
    for (let t = phi > 1e-4 ? Math.min(1, ARMS.max / phi) : 1, v = 0; ; t = Math.min(v === 2 ? 1 : tEnd, t + .03)) {       // past ARMS.hard only to keep the near plane from cutting it in view
      if (sp > 1e-5) A.f.copy(A.a).multiplyScalar(Math.sin((1 - t) * phi) / sp).addScaledVector(A.d, Math.sin(t * phi) / sp); else A.f.copy(A.d);
      A.e.copy(A.w).addScaledVector(A.f, ARMS.len);
      A.c.copy(A.e).multiplyScalar(RIG_SCALE).applyQuaternion(rig.quaternion).add(rig.position);       // camera space
      v = armHidden(tv, th); if (!v || t >= 1 || (t >= tEnd && v !== 2)) break;
    }
    return A.e;
  };
  /* [poignet] the sleeve: its rigid rows follow the hand (inside the glove's cuff); then it bends on an arc of radius SL_BEND (larger than the
     sleeve, so the inside of the bend never folds) that leaves along the hand's axis, and goes straight on to the elbow (the arc's end is where the
     line from the elbow touches the circle). Each row of the bent part is the hand's ring turned by the shortest rotation onto the tangent there.
     Rig space, written in place (no allocation). */
  const SLP = { a: new THREE.Vector3(), x: new THREE.Vector3(), z: new THREE.Vector3(), p0: new THREE.Vector3(), n: new THREE.Vector3(), w: new THREE.Vector3(), q0: new THREE.Vector3(), t0: new THREE.Vector3(), c: new THREE.Vector3(), t: new THREE.Vector3(), q: new THREE.Quaternion(), rx: new THREE.Vector3(), rz: new THREE.Vector3() };
  const ringAt = (P, i, c, X, Z, rx, rz) => { for (let j = 0; j < SL_C; j++) { const o = (i * SL_C + j) * 3, cs = SL_COS[j] * rx, sn = SL_SIN[j] * rz; P[o] = c.x + X.x * cs + Z.x * sn; P[o + 1] = c.y + X.y * cs + Z.y * sn; P[o + 2] = c.z + X.z * cs + Z.z * sn; } };
  const poseSleeve = (h, elbow) => {
    const S = SLP, geo = h.sl.geometry, P = geo.attributes.position.array, tan = h.sl.userData.tan, nr = SLEEVE_RIGID.length, rho = SL_BEND;
    S.a.set(0, -1, 0).applyQuaternion(h.q); S.x.set(1, 0, 0).applyQuaternion(h.q); S.z.set(0, 0, 1).applyQuaternion(h.q);
    for (let i = 0; i < nr; i++) {
      const R = SLEEVE_RIGID[i]; S.c.copy(h.p).addScaledVector(S.a, -R[1]).addScaledVector(S.z, WRIST.zc); ringAt(P, i, S.c, S.x, S.z, R[0], R[0] * R[2]);
      tan[i * 3] = S.a.x; tan[i * 3 + 1] = S.a.y; tan[i * 3 + 2] = S.a.z;
    }
    S.p0.copy(h.p).addScaledVector(S.a, -WRIST.rigid).addScaledVector(S.z, WRIST.zc);
    // the plane of the bend: the hand's axis a and n, toward the elbow; the elbow at (ex, ey) in it
    S.w.subVectors(elbow, S.p0); const ex = S.w.dot(S.a); S.n.copy(S.w).addScaledVector(S.a, -ex); let ey = S.n.length();
    if (ey > 1e-6) S.n.divideScalar(ey); else { S.n.copy(S.x); ey = 0; }
    // the arc's end angle phi: the line from there to the elbow is tangent to the circle (centre (0, rho)); a straight sleeve if the elbow is inside it
    const Rr = Math.hypot(ey - rho, ex); let phi = 0;
    if (Rr > rho * 1.001) { phi = Math.acos(clamp(-rho / Rr, -1, 1)) - Math.atan2(ex, ey - rho); while (phi < 0) phi += Math.PI * 2; while (phi > Math.PI * 2) phi -= Math.PI * 2; if (phi > Math.PI * 1.2) phi = 0; }
    S.q0.copy(S.p0).addScaledVector(S.a, rho * Math.sin(phi)).addScaledVector(S.n, rho * (1 - Math.cos(phi)));
    S.t0.copy(S.a).multiplyScalar(Math.cos(phi)).addScaledVector(S.n, Math.sin(phi));
    const La = rho * phi, Ll = Math.max(.001, S.w.subVectors(elbow, S.q0).dot(S.t0)), Lt = La + Ll;
    for (let i = nr; i < SL_R; i++) {
      const s = SLEEVE_FLEX[i - nr] * Lt;
      if (s < La) { const ps = s / rho, cs = Math.cos(ps), sn = Math.sin(ps); S.c.copy(S.p0).addScaledVector(S.a, rho * sn).addScaledVector(S.n, rho * (1 - cs)); S.t.copy(S.a).multiplyScalar(cs).addScaledVector(S.n, sn); }
      else { S.c.copy(S.q0).addScaledVector(S.t0, s - La); S.t.copy(S.t0); }
      S.q.setFromUnitVectors(S.a, S.t); S.rx.copy(S.x).applyQuaternion(S.q); S.rz.copy(S.z).applyQuaternion(S.q);
      const r = .0426 + s * .07 + (sleeveOld((s + .05) / (Lt + .05)) - .0426 - s * .07) * seg(0, .085, s), k2 = .78 + .08 * seg(0, .1, s);
      ringAt(P, i, S.c, S.rx, S.rz, r, r * k2); tan[i * 3] = S.t.x; tan[i * 3 + 1] = S.t.y; tan[i * 3 + 2] = S.t.z;
    }
    ringNormals(P, geo.attributes.normal.array, SL_R, SL_C);
    geo.attributes.position.needsUpdate = true; geo.attributes.normal.needsUpdate = true;
  };
  const spawnCasing = (kind) => {
    if (!w) return;
    const i = cNext; cNext = (cNext + 1) % CASES;
    const src = kind === 1 && w.anchors.drop ? w.anchors.drop : w.anchors.eject;
    src.updateWorldMatrix(true, false); _v.setFromMatrixPosition(src.matrixWorld);
    const e = camera.matrixWorld.elements;
    _right.set(e[0], e[1], e[2]); _camUp.set(e[4], e[5], e[6]); _fwd.set(-e[8], -e[9], -e[10]);
    const j = () => (Math.random() - .5);
    cP[i * 3] = _v.x; cP[i * 3 + 1] = _v.y; cP[i * 3 + 2] = _v.z;
    const r = kind === 1 ? j() * .5 : 1.9 + j() * .8, u = kind === 1 ? -.3 + j() * .4 : 1.5 + j() * .7, b = kind === 1 ? -.5 + j() * .4 : -.35 + j() * .5;
    cV[i * 3] = _right.x * r + _camUp.x * u + _fwd.x * b; cV[i * 3 + 1] = _right.y * r + _camUp.y * u + _fwd.y * b; cV[i * 3 + 2] = _right.z * r + _camUp.z * u + _fwd.z * b;
    cR[i * 3] = Math.random() * 6; cR[i * 3 + 1] = Math.random() * 6; cR[i * 3 + 2] = Math.random() * 6;
    cW[i * 3] = 9 + j() * 16; cW[i * 3 + 1] = j() * 22; cW[i * 3 + 2] = 14 + j() * 16;
    const hull = w.def.id === 'sg' || !!w.feel.hull;
    cL[i] = 1.5; cS[i] = (w.feel.casing || w.feel.dropSize || 1) * (hull ? 1.25 : 1); cF[i] = camera.getWorldPosition(_v2).y - 1.5;
    _c.setHex(hull ? 0xa22b22 : 0xd4a44f); cases.setColorAt(i, _c); cases.instanceColor.needsUpdate = true;
    casesLive = true;
  };
  const puff = (n, size) => {
    if (!w) return;
    w.anchors.muzzle.updateWorldMatrix(true, false); _v.setFromMatrixPosition(w.anchors.muzzle.matrixWorld);
    const e = camera.matrixWorld.elements; _fwd.set(-e[8], -e[9], -e[10]);
    for (let c = 0; c < n; c++) {
      const i = sNext; sNext = (sNext + 1) % SMOKE;
      sPos[i * 3] = _v.x + (Math.random() - .5) * .03; sPos[i * 3 + 1] = _v.y + (Math.random() - .5) * .03; sPos[i * 3 + 2] = _v.z + (Math.random() - .5) * .03;
      const f = .35 + Math.random() * .85;
      sV[i * 3] = _fwd.x * f + (Math.random() - .5) * .34; sV[i * 3 + 1] = _fwd.y * f + .18 + Math.random() * .3; sV[i * 3 + 2] = _fwd.z * f + (Math.random() - .5) * .34;
      sM[i] = .75 + Math.random() * .75; sL[i] = sM[i]; sB[i] = size * (.05 + Math.random() * .05);
      sData[i * 2] = sB[i]; sData[i * 2 + 1] = .001;
    }
    smokeLive = true;
  };
  const startAction = (script, dur, delay, kind) => {
    action.s = script; action.t = -delay; action.dur = Math.max(.15, dur); action.idx = 0; action.kind = kind;
    vm.reloading = kind === 'reload'; inMark = true;
  };
  const endAction = () => { action.s = null; action.kind = ''; vm.reloading = false; inMark = true; };
  const emit = (name) => {
    if (name.charCodeAt(0) === 36) { if (!gren.active) spawnCasing(name === '$drop' ? 1 : 0); return; }
    const im = IMPACT[name];
    if (im && w) { const k = 1 / w.feel.weight; sp.y.v += im[0] * k; sp.pitch.v += im[1] * k; sp.roll.v += im[2] * k; sp.z.v += im[3] * k; }
    if (gren.active && name !== 'shell' && name !== 'grenadeGrab' && name !== 'pinPull' && name !== 'throw' && name !== 'spoon' && name !== 'draw' && name !== 'holster') return;      // the left hand is busy: no magazine sounds under the throw
    if (typeof vm.onSound === 'function') vm.onSound(name);
  };
  const { attModel, fitAttachments } = attachmentFitter(mats);
  const skin = createSkinner(mats); let finMap = null, melSkin = null;        // weapon finishes: shared finished materials, chosen by material role
  /* premium outfit: knuckle guards, back plate and wrist strap on both hands. Purely visual: a failure leaves the plain glove. */
  const setHandKit = fp => { try { for (const h of [handR, handL]) { if (fp && !h.kit) { h.kit = new THREE.Mesh(fp.handKit(h.s), fp.kitMat); h.kit.frustumCulled = false; h.g.add(h.kit); } if (h.kit) { h.kit.visible = !!fp; if (fp) { h.kit.geometry = fp.handKit(h.s); h.kit.material = fp.kitMat; } } h.strap.visible = h.buckle.visible = !(h.kit && h.kit.visible); } } catch (e) { console.warn('[outfit] hand kit', e); } };       // [poignet] a kit brings its own wrist
  const doEquip = (def, outfit) => {
    const mk = def.id === MELEE_BASE && melSkin ? meleeBuilder(melSkin) : null, cos = !!(mk && BUILDERS[mk]);       // [armes-1p] a melee cosmetic: its own model, the base knife's def (stats, name, timing)
    const known = cos ? { ...def, id: mk } : BUILDERS[def.id] ? def : { ...def, id: def.slot === 1 ? 'p9' : 'ar' }, wkey = cos ? mk + '|' + melSkin : known.id;
    let nw = weapons.get(wkey);
    if (!nw) { nw = buildWeapon(known, cos ? meleeMats(mats, melSkin) : mats); nw.root.visible = false; nw.root.matrixWorldAutoUpdate = false; rig.add(nw.root); weapons.set(wkey, nw); nw.glowMat = cos ? meleeGlow(mats, melSkin) : null; }
    if (w && w !== nw) { w.root.visible = false; w.root.matrixWorldAutoUpdate = false; }       // a hidden weapon is not walked by updateMatrixWorld every frame
    nw.root.matrixWorldAutoUpdate = true; nw.root.updateMatrixWorld(true);
    if (dropOwner) { dropOwner.dropMag.visible = false; dropOwner = null; dropT = 0; }
    if (w && w.parts.mag && magGone) w.parts.mag.visible = true;
    magGone = false;
    fitAttachments(nw, def);
    try { skin.apply(nw, finMap && !cos ? finMap[def.id] : null); } catch (e) { console.warn('[guns] finish', e); }       // a cosmetic keeps its own colourway
    w = nw; w.def = def; w.root.visible = true;
    if (Number.isFinite(def.col)) mats.paint.color.setHex(def.col).lerp(_c.setHex(0x55564c), .18);
    if (outfit && outfit.fp) {       // premium outfit: its own sleeves and gloves (outfit-kit.js)
      mats.sleeve.map = outfit.fp.map; mats.sleeve.needsUpdate = true; mats.glove.color.setHex(outfit.fp.glove);
    } else if (outfit && outfit.c) {
      mats.sleeve.map = camoTexture(outfit.c); mats.sleeve.needsUpdate = true;
      mats.glove.color.setHex(0x26231e).lerp(_c.setHex(outfit.c[1]), .14);
    } else if (!mats.sleeve.map) { mats.sleeve.map = camoTexture([0x59633e, 0x3a4429, 0x7b7650]); mats.sleeve.needsUpdate = true; }
    setHandKit(outfit && outfit.fp);
    mats.gloveTrim.color.copy(mats.glove.color).multiplyScalar(.6);       // [poignet] the wrist strap follows the glove
    w.anchors.muzzle.add(flash); flash.visible = false; flashSize = w.feel.flash * (def.flashK ?? 1); flashT = 0; flashMat.opacity = 0;
    w.anchors.muzzle.getWorldPosition(_v); light.position.copy(w.anchors.muzzle.position);
    action.s = null; action.kind = ''; vm.reloading = false; vm.scoped = false; heldShell.visible = false; clearAnim();
    for (const key in sp) if (key !== 'dead') sp[key].reset();
    raise = 1; cyc = 1; sprintK = 0; sleeveK = 0; setHand(handR, w.poses.grip); setHand(handL, w.poses.rest); inFresh = true; inMark = false; qW = 0; qWv = 0;
  };
  const finishSwap = () => {
    const d = pend.def, o = pend.outfit, again = pend.reload, rd = pend.rd, re = pend.re;
    pend.def = null; pend.reload = false; doEquip(d, o); emit('draw');
    if (again) vm.reload(rd, re);
  };

  /* ---------- public API ---------- */
  const vm = {
    group, reloading: false, scoped: false, onSound: () => {},
    /** Which scope overlay the aimed view shows: 'x3' | 'x4' | 'x6' for a mounted optic, '' for a built-in scope (classic cross). */
    get scopeKind() { return w && w.def && typeof w.def.scope === 'string' ? w.def.scope : ''; },
    /** Builds a weapon's viewmodel without equipping it (no animation, no visibility change): used to spread the build of every weapon over idle time. Returns true if it built one. */
    prebuild(def) {
      if (!def) return false; const known = BUILDERS[def.id] ? def : { ...def, id: def.slot === 1 ? 'p9' : 'ar' };
      if (weapons.has(known.id)) return false;
      const nw = buildWeapon(known, mats); nw.root.visible = false; nw.root.matrixWorldAutoUpdate = false; rig.add(nw.root); weapons.set(known.id, nw); return true;
    },
    equip(def, outfit) {
      if (!def) return;
      pend.def = null; pend.reload = false;       // a throw in progress survives a weapon change (loot pickup): only cancelGrenade() or death stops it
      doEquip(def, outfit);
    },
    /* in-match weapon change: the current weapon is lowered first, the new one comes up from the same pose */
    switchTo(def, outfit) {
      if (!def) return;
      if (!w || !group.visible) { vm.equip(def, outfit); drawDue = true; return; }
      if (action.s) endAction();
      const was = !!pend.def;
      pend.def = def; pend.outfit = outfit; pend.reload = false;
      if (!was) { pend.t = 0; inMark = true; emit('holster'); }
    },
    fire() {
      if (!w) return;
      const f = w.feel, sign = (lastSign = -lastSign), rk = w.def.recK ?? 1;
      sp.z.v += f.kz * 9 * (.9 + Math.random() * .2) * rk;
      sp.y.v += f.kz * 1.3 * rk;
      sp.pitch.v += f.kp * 8 * (.9 + Math.random() * .25) * rk;
      sp.yaw.v += f.ky * 8 * (sign * .6 + (Math.random() - .5) * .9) * rk;
      sp.roll.v += f.kr * 8 * (sign * .55 + (Math.random() - .5) * .9) * rk;
      cyc = 0; trigger = 1;
      if (flashSize > 0) {
        flash.visible = true; flashT = 1; flash.rotation.z = Math.random() * 6.28;
        const sc = flashSize * 1.75 * (.82 + Math.random() * .4); flash.scale.set(sc, sc, sc * (1.05 + Math.random() * .4));
        flashMat.opacity = 1; light.intensity = 3.2 + flashSize * 11;
      }
      if (f.smoke > 0 && (w.def.flashK ?? 1) > 0) puff(f.smoke > 1 ? 4 : 2, f.smoke);
      if (w.cfg.onFire) w.cfg.onFire(w);
      if (w.cfg.spin) spinKick = 1;
      if (w.scripts.act) { if (!vm.reloading) startAction(w.scripts.act[w.st.n++ % w.scripts.act.length], f.act.dur, 0, 'cycle'); }
      else if (f.manual) { if (!vm.reloading) startAction(w.scripts.cycle, f.manual.dur, f.manual.delay, 'cycle'); }
      else if (f.casing > 0) spawnCasing(0);
    },
    reload(duration, empty) {
      if (!w) return;
      if (pend.def) { pend.reload = true; pend.rd = Math.max(.25, (Number.isFinite(duration) ? duration : pend.def.reload || 1.5) - (pend.def.id === 'sg' ? 0 : HOLSTER - pend.t)); pend.re = empty; return; }
      const rs = empty ? w.scripts.empty : w.scripts.tac; if (!rs) return;
      startAction(rs, Number.isFinite(duration) ? duration : w.def.reload || 1.5, 0, 'reload');
    },
    cancelReload() { pend.reload = false; if (vm.reloading) { heldShell.visible = false; endAction(); } },
    /* G: full throw gesture. onRelease(handWorldPos) is called once, on the 'throw' stage, unless death or a reset cancels it first. */
    throwGrenade(onRelease) {
      if (gren.active || !w) return false;
      gren.active = true; gren.t = 0; gren.ev = 0; gren.cb = onRelease || null; gren.thrown = false;
      nade.visible = false; nadePin.position.copy(nadePinBase); nadePin.rotation.set(0, 0, 0); nadePin.visible = true; inMark = true;
      return true;
    },
    cancelGrenade() { if (gren.active) stopNade(); },
    /* equipment gesture on the grenade's hand path. s = {keys (from gestureTrack) or null for the throw path, ev [[t, name]], end, prop, onEvent(name), onFrame(T), onEnd(finished), elbow(T, v) optional} */
    playGesture(s) {
      if (gren.active || !w) return false;
      gren.active = true; gren.t = 0; gren.ev = 0; gren.cb = null; gren.thrown = false; gren.x = s; gren.keys = s.keys || GK; gren.evs = s.ev || NADE_EV; gren.end = s.end || NADE_END;
      nade.visible = false; inMark = true; return true;
    },
    /* a track from plain arrays: [t, px, py, pz, yx, yy, yz, zx, zy, zz, [5 fingers], hold] in camera space */
    gestureTrack(list) { const K = list.map(a => gkey(...a)); for (let i = 1; i < K.length - 1; i++) if (!K[i].hold) K[i].m.subVectors(K[i + 1].p, K[i - 1].p).divideScalar(K[i + 1].t - K[i - 1].t); return K; },
    /* parents an equipment model to the left hand, hidden, at the grenade's grip point */
    mountProp(o) { o.visible = false; handL.g.add(o); return o; },
    get gestureOn() { return !!gren.x; },
    get grenadeBusy() { return gren.active; },
    /* true from the key press until the grenade has left the hand */
    get throwPending() { return gren.active && !gren.thrown; },
    get grenadeTime() { return gren.active ? gren.t : -1; },
    /* read-only snapshot for the animation tests */
    debugState(o) {
      o.lp = handL.p; o.lq = handL.q; o.rp = handR.p; o.rq = handR.q; o.rigP = rig.position; o.rigQ = rig.quaternion;
      o.mag = w && w.parts.mag ? w.parts.mag : null; o.nade = nade; o.w = w; o.script = action.s; o.t = action.s ? action.t / action.dur : 0; o.kind = action.kind; return o;
    },
    /* optional: 0..1 barrel spin for rotary guns (the barrels also spin up by themselves while firing) */
    spin(amount) { spinT = sat(Number.isFinite(amount) ? amount : 0); },
    /* optional: rounds left in the current weapon, so single-shot visuals (rocket, bolt, grenade) match the ammo count */
    setAmmo(n) { if (w && !pend.def) { w.st.loaded = n > 0; if (n > 0) w.st.drawn = true; } },
    /* bow: 0..1 how far the string is drawn */
    setPull(k) { if (w) w.st.pull = sat(Number.isFinite(k) ? k : 0); },
    /* world position of the mounted laser's emitter; false when this weapon has none */
    laserPoint(target) {
      if (!w || !w.laserObj || !group.visible) return false;
      w.laserObj.updateWorldMatrix(true, false); target.setFromMatrixPosition(w.laserObj.matrixWorld); return true;
    },
    /* builds every accessory model now, so mounting one in a match creates no geometry */
    /** { weaponId: finishId } of the local player; read on every equip. */
    setFinishes(map) { finMap = map || null; },
    /** [armes-1p] the melee cosmetic shown on the base knife (melee-skins.js id), null = the base knife. Read on every equip: call it before. */
    setMelee(id) { melSkin = id && meleeBuilder(id) ? id : null; },
    get meleeSkin() { return melSkin; },
    attachmentIds() { return Object.keys(ATT_MODEL); },
    prebuildAttachment(id) { attModel(id); },
    muzzle(target) {
      if (!w) return camera.getWorldPosition(target);
      w.anchors.muzzle.updateWorldMatrix(true, false);
      return target.setFromMatrixPosition(w.anchors.muzzle.matrixWorld);
    },
    update(dtIn, st) {
      if (!w) return;
      const dt = clamp(Number.isFinite(dtIn) ? dtIn : 0, 0, .05);
      let hol = 0;
      if (drawDue) { drawDue = false; emit('draw'); }
      if (pend.def) { pend.t += dt; hol = mj(sat(pend.t / HOLSTER)); if (pend.t >= HOLSTER) finishSwap(); }
      const f = w.feel, ads = f.noAim ? 0 : sat(st?.ads ?? 0), a = ads * ads * (3 - 2 * ads);
      const speed = Number.isFinite(st?.speed) ? st.speed : 0, grounded = st?.grounded !== false, sliding = !!st?.sliding, blocked = sat(st?.blocked ?? 0), dead = !!st?.dead;
      const yawD = Number.isFinite(st?.yawDelta) ? st.yawDelta : 0, pitchD = Number.isFinite(st?.pitchDelta) ? st.pitchDelta : 0;
      /* [mouvement] optional, from game.js: stride phase and envelope of the camera's footfalls, lateral / vertical speed, effect intensity, landing strength */
      const gaitIn = Number.isFinite(st?.gait), fxv = .4 + .6 * sat(Number.isFinite(st?.fx) ? st.fx : 1), sideV = Number.isFinite(st?.side) ? st.side : 0, vyV = Number.isFinite(st?.vy) ? st.vy : 0, impact = Number.isFinite(st?.impact) ? st.impact : -1;
      time += dt;
      if (dead && gren.active) stopNade();

      /* inertial blending for this frame */
      inNow = inMark; inMark = false; inDt = dt; inE = Math.exp(-IN_W * dt);
      if (inNow && !inFresh) { qW = 1; qWv = 0; }
      if (qW > 0) { const j = (qWv + IN_W * qW) * dt; qW = (qW + j) * inE; qWv = (qWv - IN_W * j) * inE; if (qW < .0005) qW = qWv = 0; }

      /* action timeline */
      clearAnim();
      let script = action.s;
      if (script) {
        action.t += dt;
        const n = action.t / action.dur;
        while (action.idx < script.ev.length && n >= script.ev[action.idx][0]) emit(script.ev[action.idx++][1]);
        if (n >= 1) {
          while (action.idx < script.ev.length) emit(script.ev[action.idx++][1]);
          endAction(); script = null; inNow = true; if (!inFresh) { qW = 1; qWv = 0; }
        } else if (action.s === script) script.run(anim, sat(n));
        else script = action.s;
      }
      const t = script ? sat(action.t / action.dur) : 0;
      for (let i = 0; i < IN_KEYS.length; i++) { const key = IN_KEYS[i]; anim[key] = ch(IN_ANIM + i, anim[key]); }

      /* hands */
      if (script) samplePose(script.lh, t, tmpPose, -1); else { tmpPose.p.copy(w.poses.rest.p); tmpPose.q.copy(w.poses.rest.q); tmpPose.f.set(w.poses.rest.f); }
      setHand(handL, tmpPose);
      if (script && script.rh) samplePose(script.rh, t, tmpPose, 1); else { tmpPose.p.copy(w.poses.grip.p); tmpPose.q.copy(w.poses.grip.q); tmpPose.f.set(w.poses.grip.f); }
      setHand(handR, tmpPose);

      /* mechanical parts */
      const P = w.parts;
      cyc = Math.min(1, cyc + dt / f.cycle);
      const blow = cyc < 1 ? Math.sin(Math.min(1, cyc * 1.05) * Math.PI) : 0;
      if (P.slide) P.slide.position.z = P.slide.userData.base.z + Math.max(blow, anim.slide) * f.travel;
      if (P.bolt) {
        const manualBolt = f.manual ? 0 : blow;
        P.bolt.position.z = P.bolt.userData.base.z + Math.max(manualBolt, anim.bolt) * f.travel;
        if (w.def.id === 'sr' || w.cfg.boltTurn) P.bolt.rotation.z = anim.boltRot * 1.2;
      }
      if (P.handle) P.handle.position.z = P.handle.userData.base.z + anim.handle * (w.cfg.handle || .06);
      if (P.pump) { const o = anim.pump * f.travel; P.pump.position.z = P.pump.userData.base.z + o; if (!script || !script.rh) handL.p.z += o; if (P.bolt && w.def.id === 'sg') P.bolt.position.z = P.bolt.userData.base.z + o * .86; }
      if (P.cover) P.cover.rotation.x = -anim.cover * 1.22;
      if (anim.lhZ) handL.p.z += anim.lhZ;
      if (anim.lhY) handL.p.y += anim.lhY;
      if (anim.rhZ) { handR.p.z += anim.rhZ * f.travel; if (anim.boltRot) handR.p.y += anim.boltRot * .012; }
      if (w.cfg.pullLen && w.st.pull) handR.p.z += w.st.pull * w.cfg.pullLen;       // bow: the right hand holds the string
      chHand(handL, IN_HL, IN_FL, qOffL, qLastL); chHand(handR, IN_HR, IN_FR, qOffR, qLastR);
      if (P.mag) {
        const b = P.mag.userData.base, carried = !!(script && script.attach && !gren.active && t >= script.attach[0] && t <= script.attach[1]);
        if (carried) {       // rigid in the hand: the magazine turns with the wrist and meets the magwell exactly at the seat pose
          _q2.copy(w.poses.mag.q).invert(); _q3.multiplyQuaternions(handL.q, _q2);
          _v.copy(b).sub(w.poses.mag.p).applyQuaternion(_q3).add(handL.p); P.mag.quaternion.copy(_q3);
        } else { _v.copy(b); P.mag.quaternion.identity(); }
        _v.y += anim.magSeat * .004;
        P.mag.position.set(ch(IN_MAG, _v.x), ch(IN_MAG + 1, _v.y), ch(IN_MAG + 2, _v.z));
        chQ(P.mag.quaternion, qOffM, qLastM);
        const gone = !!(script && script.drop && !gren.active && t >= script.drop[0] && t < script.drop[1]);
        if (gone && !magGone && w.dropMag) {
          const d = w.dropMag; d.position.copy(P.mag.position); d.quaternion.copy(P.mag.quaternion); d.visible = true;
          dropV.set(-.22, -.75, .12); dropW.set(3.6, .9, -2.8); dropT = .6; dropOwner = w;
        }
        if (gone !== magGone) { magGone = gone; P.mag.visible = !gone; }
      }
      if (dropT > 0 && dropOwner) {
        const d = dropOwner.dropMag; dropT -= dt; dropV.y -= 5.2 * dt; d.position.addScaledVector(dropV, dt);
        _e.set(dropW.x * dt, dropW.y * dt, dropW.z * dt); _q.setFromEuler(_e); d.quaternion.multiply(_q);
        if (dropT <= 0) { d.visible = false; dropOwner = null; }
      }
      if (P.belt) {
        const b = P.belt.userData.base, m = P.mag;
        if (anim.beltAttach) { P.belt.position.set(b.x + m.position.x - m.userData.base.x, b.y + m.position.y - m.userData.base.y, b.z + m.position.z - m.userData.base.z); P.belt.quaternion.copy(m.quaternion); }
        else { P.belt.position.copy(b); P.belt.rotation.set(blow * .018, 0, blow * .03); P.belt.position.y += blow * .0016; }
      }
      heldShell.visible = anim.heldShell > 0 && !gren.active;
      if (P.held) { const on = anim.held > 0 && !gren.active; P.held.visible = on; if (on) { P.held.position.copy(handL.p); P.held.quaternion.copy(handL.q); } }
      spinKick = Math.max(0, spinKick - dt * 3);
      const spinGoal = Math.max(spinT, spinKick > 0 ? 1 : 0);
      spinV += (spinGoal - spinV) * (1 - Math.exp(-dt * (spinGoal > spinV ? 7 : 1.8)));
      if (w.cfg.spin && P.barrels) P.barrels.rotation.z = (P.barrels.rotation.z + spinV * w.cfg.spin * dt) % (Math.PI * 2);
      if (w.cfg.animate) w.cfg.animate(w, anim, dt, script, t, time);
      if (w.glowMat) w.glowMat.emissiveIntensity = 1.15 + .4 * Math.sin(time * 2.1) + .15 * Math.sin(time * 5.3);       // [armes-1p] the Prestige blade's slow pulse

      /* fingers */
      trigger = Math.max(0, trigger - dt * 14);
      poseFingers(handR, 0, trigger * .24);
      poseFingers(handL, 14, 0);
      fingers.instanceMatrix.needsUpdate = true;
      poseSleeve(handR, armElbow(handR, elbowR)); poseSleeve(handL, armElbow(handL, elbowL));       // [poignet v2] elbowR / elbowL: where the forearm is pulled
      const hideL = !!w.cfg.oneHand && !gren.active && !(script && script.lhShow && script.lhShow(t));
      if (handL.g.visible === hideL) handL.g.visible = handL.sl.visible = !hideL;
      if (hideL) { _m.makeScale(0, 0, 0); for (let i = 14; i < 28; i++) fingers.setMatrixAt(i, _m); }

      /* springs */
      const rate = dt > 0 ? 1 / Math.max(dt, 1 / 240) : 0, weight = f.weight;
      const yr = clamp(yawD * rate, -7, 7), pr = clamp(pitchD * rate, -7, 7);
      sp.swayX.step(dt, -yr * .0135 / weight * fxv); sp.swayY.step(dt, -pr * .0115 / weight * fxv); sp.swayR.step(dt, yr * .022 * fxv);
      sp.z.step(dt); sp.y.step(dt); sp.pitch.step(dt); sp.yaw.step(dt); sp.roll.step(dt);
      if (grounded && !wasGrounded) { if (impact >= 0) { landPulse = .05; landF = -(.35 + 1.35 * impact) * fxv / .05; } else sp.land.v -= clamp(.9 + speed * .05, .9, 1.5); }       // [mouvement] scaled by the fall speed when the game gives it
      wasGrounded = grounded;
      if (landPulse > 0) { const la = Math.min(dt, landPulse); sp.land.step(la, landF / sp.land.k); landPulse -= la; if (dt > la) sp.land.step(dt - la); } else sp.land.step(dt);
      sp.tilt.step(dt, sliding ? 1 : 0); sp.block.step(dt, blocked); sp.dead.step(dt, dead ? 1 : 0);
      sp.moveX.step(dt, -clamp(sideV / 7.5, -1.3, 1.3) * .011 * fxv); sp.moveY.step(dt, grounded ? 0 : clamp(-vyV * .0028, -.022, .022) * fxv);       // [mouvement] lags behind a strafe; low on the way up, high on the way down

      /* locomotion */
      const moving = grounded && !sliding ? (gaitIn ? clamp((st.gaitA || 0) * 1.15, 0, 1.7) : clamp(speed / 6.5, 0, 1.45)) : 0;
      bobAmt += (moving - bobAmt) * (1 - Math.exp(-dt * 9));
      if (gaitIn) bob = st.gait + 1.2208; else bob += dt * (3.2 + speed * 1.28);       // [mouvement] one dip per footfall of the camera, 0.35 rad behind it (was its own clock, out of step)
      const free = 1 - a, bAmt = bobAmt * fxv * (1 - a * .96), sb = Math.sin(bob), bx = Math.cos(bob) * .0105 * bAmt, by = -(gaitIn ? sb * sb : Math.abs(sb)) * .0125 * bAmt, br = Math.cos(bob) * .018 * bAmt;       // sin² instead of |sin|: no bounce at the top of each step
      sprintK += (seg(7.5, 11, speed) * (grounded ? 1 : .4) - sprintK) * (1 - Math.exp(-dt * 12));
      const sprint = sprintK * free;
      const br1 = Math.sin(time * 1.35), br2 = Math.sin(time * .73 + 1.1);
      const recoilK = mix(1, .46, a);
      raise = Math.max(0, raise - dt / .42); const up = pend.def ? hol : raise * raise * (3 - 2 * raise);
      let reloadAmt = 0;
      if (script) {
        if (action.kind === 'reload') reloadAmt = mj(t / .13) * (1 - mj((t - .86) / .14)) - Math.sin(Math.PI * sat(t / .09)) * .13 - Math.sin(Math.PI * sat((t - .91) / .09)) * .07;      // small anticipation, then a settle past the rest pose
        else reloadAmt = mj(t / .16) * (1 - mj((t - .82) / .18));
      }
      const tilt = script ? script.tilt : null;

      /* hip -> ADS */
      const S = RIG_SCALE, sg = w.sight;
      const fixedAim = f.aim && !w.hasOptic, eye = w.hasOptic ? (w.opticEyeR ? clamp(f.eye, w.opticEyeR[0], w.opticEyeR[1]) : clamp(f.eye, .3, .44)) : f.eye;       // the eye stays behind a mounted optic, at a distance where it fills a sensible part of the screen (the x2 brings it close: its tube frames the view)
      const ax = fixedAim ? f.aim[0] : -S * sg.x, ay = fixedAim ? f.aim[1] : -S * sg.y, az = fixedAim ? f.aim[2] : -eye - S * sg.z;
      let x = mix(f.hip[0], ax, a), y = mix(f.hip[1], ay, a) - Math.sin(a * Math.PI) * .012, z = mix(f.hip[2], az, a);
      const bodyX = x, bodyY = y, bodyZ = z;
      x += (sp.swayX.x + bx) * (1 - a * .88) + sp.tilt.x * -.028 * free - sprint * .045;
      y += (sp.swayY.x + by) * (1 - a * .88) + (br1 * .0017) * free + sp.land.x * .04 * (1 - a * .6) + sp.y.x * .018 * recoilK - sprint * .03;
      z += sp.z.x * .082 * recoilK + sprint * .022;
      let rx = sp.pitch.x * .105 * recoilK + sp.swayY.x * -1.4 * (1 - a * .9) + br2 * .0046 * free + sp.land.x * -.05 * (1 - a * .7) - sprint * .16;
      let ry = sp.yaw.x * .07 * recoilK + sp.swayX.x * 1.6 * (1 - a * .9) + sprint * .34;
      let rz = sp.roll.x * .09 * recoilK + sp.swayR.x * (1 - a * .9) + br * (1 - a * .9) + sp.tilt.x * .34 * free - a * (1 - a) * .22 + sprint * .1;
      x += sp.moveX.x * (1 - a * .9); y += sp.moveY.x * (1 - a * .8); rz -= sp.moveX.x * 3.2 * (1 - a * .9);       // [mouvement] strafe right: the weapon trails left and cants; jumps lift / drop it a little
      if (tilt) { rx += tilt[0] * reloadAmt; ry += tilt[1] * reloadAmt; rz += tilt[2] * reloadAmt; y -= reloadAmt * .02; x -= reloadAmt * .03 * free; }
      if (f.rot) { rx += f.rot[0] * free; ry += f.rot[1] * free; rz += f.rot[2] * free; }
      x += anim.rigX; y += anim.rigY; z += anim.rigZ; rx += anim.rigRX; ry += anim.rigRY; rz += anim.rigRZ;
      /* grenade: the weapon dips aside while the left hand works, and follows the throw */
      if (gren.active) {
        const T = gren.t + dt, k = mj(T / .17) * (1 - mj((T - (gren.end - .35)) / .33)), sw = gren.x && gren.keys !== GK ? 0 : Math.sin(Math.PI * sat((T - .4) / .26));
        x += k * .05 + sw * .012; y -= k * .075; z += k * .035 - sw * .02; rx -= k * .24; ry -= k * .34; rz -= k * .44 - sw * .09;
      }
      /* wall block, raise, death */
      const bk = sat(sp.block.x);
      y -= bk * .075; z += bk * .15; x += bk * .03; rx -= bk * .82; ry += bk * .18;
      y -= up * .3; rx -= up * 1.05; rz -= up * .3;
      const dd = sat(sp.dead.x);
      y -= dd * .55; rx -= dd * 1.1; rz += dd * .35;
      if (vm.pose) { const q = vm.pose; x += q[0]; y += q[1]; z += q[2]; rx += q[3]; ry += q[4]; rz += q[5]; }       // hud-motion.js: inspect and idle breathing
      x = ch(IN_RIG, x); y = ch(IN_RIG + 1, y); z = ch(IN_RIG + 2, z); rx = ch(IN_RIG + 3, rx); ry = ch(IN_RIG + 4, ry); rz = ch(IN_RIG + 5, rz);
      rig.position.set(x, y, z);
      _e.set(rx, ry, rz, 'YXZ'); rig.quaternion.setFromEuler(_e);
      if (anim.rigX !== 0 || anim.rigY !== 0 || anim.rigZ !== 0 || anim.rigRX !== 0 || anim.rigRY !== 0 || anim.rigRZ !== 0) {
        /* scripted rig motion (slash, throw, tilt): the elbows stay where the resting rig holds them, so the arm bends instead of travelling with the weapon */
        _e.set(rx - anim.rigRX, ry - anim.rigRY, rz - anim.rigRZ, 'YXZ'); _q.setFromEuler(_e); _qi.copy(rig.quaternion).invert();
        _el.copy(elbowR).multiplyScalar(S).applyQuaternion(_q); _el.x -= anim.rigX; _el.y -= anim.rigY; _el.z -= anim.rigZ; _el.applyQuaternion(_qi).divideScalar(S); poseSleeve(handR, armElbow(handR, _el));
        _el.copy(elbowL).multiplyScalar(S).applyQuaternion(_q); _el.x -= anim.rigX; _el.y -= anim.rigY; _el.z -= anim.rigZ; _el.applyQuaternion(_qi).divideScalar(S); poseSleeve(handL, armElbow(handL, _el));
      }
      /* during a reload the elbows stay with the body while the weapon tilts: the arms bend, and the sleeve ends never swing into view */
      sleeveK += ((script && action.kind === 'reload' ? 1 : 0) - sleeveK) * (1 - Math.exp(-dt * 16));
      if (sleeveK > .002) {
        _qi.copy(rig.quaternion).invert();
        _el2.copy(elbowR).multiplyScalar(S); _el2.x += bodyX; _el2.y += bodyY; _el2.z += bodyZ; _el2.sub(rig.position).applyQuaternion(_qi).divideScalar(S); _el.copy(elbowR).lerp(_el2, sleeveK); poseSleeve(handR, armElbow(handR, _el));
        _el2.copy(elbowL).multiplyScalar(S); _el2.x += bodyX; _el2.y += bodyY; _el2.z += bodyZ; _el2.sub(rig.position).applyQuaternion(_qi).divideScalar(S); _el.copy(elbowL).lerp(_el2, sleeveK); poseSleeve(handL, armElbow(handL, _el));
      }
      inFresh = false; inNow = false;

      /* grenade gesture: the left hand follows a path in camera space, whatever the weapon is doing */
      if (gren.active) {
        gren.t += dt; const T = gren.t;
        const k = mj(T / .1) * (1 - mj((T - (gren.end - .21)) / .21));
        sampleNade(T, tmpNade);
        _el2.copy(tmpNade.p); if (!(gren.x && gren.x.elbow && gren.x.elbow(T, _el2))) { _el2.copy(tmpNade.p); _el2.x -= .3; _el2.y -= .42; _el2.z += .23; }       // s.elbow(T, v): the gesture's own elbow (camera space, v holds the wrist), false = this default
        _qi.copy(rig.quaternion).invert();
        tmpNade.p.sub(rig.position).applyQuaternion(_qi).divideScalar(S); tmpNade.q.premultiply(_qi);
        handL.p.lerp(tmpNade.p, k); handL.q.slerp(tmpNade.q, k);
        for (let j = 0; j < 5; j++) handL.f[j] = mix(handL.f[j], tmpNade.f[j], k);
        inLast[IN_HL] = handL.p.x; inLast[IN_HL + 1] = handL.p.y; inLast[IN_HL + 2] = handL.p.z; inLastV[IN_HL] = inLastV[IN_HL + 1] = inLastV[IN_HL + 2] = 0;
        for (let j = 0; j < 5; j++) { inLast[IN_FL + j] = handL.f[j]; inLastV[IN_FL + j] = 0; }
        qLastL.copy(handL.q);
        if (!handL.g.visible) handL.g.visible = handL.sl.visible = true;
        poseFingers(handL, 14, 0); fingers.instanceMatrix.needsUpdate = true;
        _el2.sub(rig.position).applyQuaternion(_qi).divideScalar(S); _el.copy(armElbow(handL, elbowL)).lerp(armElbow(handL, _el2), k); poseSleeve(handL, _el);       // [poignet v2] the gesture's elbow pulls the forearm too
        if (gren.x) {
          const x = gren.x; if (x.onFrame) { try { x.onFrame(T); } catch (e) { console.warn('[viewmodel] gesture', e); } }
          while (gren.active && gren.x === x && gren.ev < gren.evs.length && T >= gren.evs[gren.ev][0]) { const name = gren.evs[gren.ev++][1]; if (name === 'throw') gren.thrown = true; if (x.onEvent) { try { x.onEvent(name); } catch (e) { console.warn('[viewmodel] gesture', e); } } }
          if (gren.active && gren.x === x && T >= gren.end) stopNade(true);
        } else if (!gren.thrown) {
          nade.visible = T >= NADE_EV[0][0];
          const pull = sat((T - .31) / .07);
          nadePin.position.copy(nadePinBase); nadePin.position.x -= mj(pull) * .05;
          if (T > .37) { const d = T - .37; nadePin.position.y -= d * d * 2.6; nadePin.position.x -= d * .05; nadePin.rotation.z = d * 9; nadePin.visible = T < .5; }
        }
        while (gren.active && !gren.x && gren.ev < NADE_EV.length && T >= NADE_EV[gren.ev][0]) {
          const name = NADE_EV[gren.ev++][1];
          if (name === 'throw') {
            nade.updateWorldMatrix(true, false); nadeWorld.setFromMatrixPosition(nade.matrixWorld);
            gren.thrown = true; nade.visible = false; nadePin.visible = false;
            const cb = gren.cb; gren.cb = null; if (cb) { try { cb(nadeWorld); } catch (e) { console.error('[viewmodel] throw', e); } }
          }
          emit(name);
        }
        if (gren.active && !gren.x && T >= NADE_END) stopNade();
      }

      /* flash */
      if (flashT > 0) {
        flashT = Math.max(0, flashT - dt / .05);
        flashMat.opacity = flashT * flashT;
        light.intensity *= Math.max(0, 1 - dt * 34);
        if (flashT <= 0) { flash.visible = false; light.intensity = 0; }
      } else if (light.intensity !== 0) light.intensity = 0;

      /* scope state */
      vm.scoped = !!w.def.scope && ads >= .92 && !vm.reloading && !dead && blocked < .5 && !gren.active;
      group.visible = !vm.scoped && dd < .95;
    },
    tick(dtIn) {
      const dt = clamp(Number.isFinite(dtIn) ? dtIn : 0, 0, .05);
      if (casesLive) {
        let live = false;
        for (let i = 0; i < CASES; i++) {
          if (cL[i] <= 0) continue;
          cL[i] -= dt;
          if (cL[i] <= 0) { _m.makeScale(0, 0, 0); cases.setMatrixAt(i, _m); continue; }
          live = true; const q = i * 3;
          cV[q + 1] -= 9.81 * dt;
          const d = Math.exp(-.45 * dt); cV[q] *= d; cV[q + 2] *= d;
          cP[q] += cV[q] * dt; cP[q + 1] += cV[q + 1] * dt; cP[q + 2] += cV[q + 2] * dt;
          cR[q] += cW[q] * dt; cR[q + 1] += cW[q + 1] * dt; cR[q + 2] += cW[q + 2] * dt;
          if (cP[q + 1] < cF[i]) {
            cP[q + 1] = cF[i]; cV[q + 1] = Math.abs(cV[q + 1]) * .36; cV[q] *= .55; cV[q + 2] *= .55;
            cW[q] *= .5; cW[q + 1] *= .5; cW[q + 2] *= .5;
            if (cV[q + 1] < .25) { cV[q + 1] = 0; cW[q] = cW[q + 1] = cW[q + 2] = 0; }
          }
          const fade = cL[i] < .2 ? cL[i] / .2 : 1, sc = cS[i] * fade;
          _e.set(cR[q], cR[q + 1], cR[q + 2], 'XYZ'); _q.setFromEuler(_e); _v.set(cP[q], cP[q + 1], cP[q + 2]); _s.set(sc, sc, sc);
          _m.compose(_v, _q, _s); cases.setMatrixAt(i, _m);
        }
        cases.instanceMatrix.needsUpdate = true; casesLive = live;
      }
      if (smokeLive) {
        let live = false;
        for (let i = 0; i < SMOKE; i++) {
          if (sL[i] <= 0) continue;
          sL[i] -= dt; const q = i * 3;
          if (sL[i] <= 0) { sData[i * 2 + 1] = 0; continue; }
          live = true;
          const d = Math.exp(-2.5 * dt); sV[q] *= d; sV[q + 1] = sV[q + 1] * d + .24 * dt; sV[q + 2] *= d;
          sPos[q] += sV[q] * dt; sPos[q + 1] += sV[q + 1] * dt; sPos[q + 2] += sV[q + 2] * dt;
          const k = 1 - sL[i] / sM[i];
          sData[i * 2] = sB[i] * (1 + k * 3.4); sData[i * 2 + 1] = .2 * Math.min(1, k * 8) * (1 - k) * (1 - k);
        }
        smokeGeo.attributes.position.needsUpdate = true; smokeGeo.attributes.aData.needsUpdate = true; smokeLive = live;
      }
    },
  };
  return vm;
}
