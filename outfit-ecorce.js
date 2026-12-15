// outfit-ecorce.js — FRONT ZÉRO: ÉCORCE, a Prestige outfit (the tier above Légendaire, sold for Éclats). Original design: a forest guardian
// in carved bark armour, a soldier's silhouette. A closed helm of carved wood in pieces, a dark seam between them: a front and two back plates
// of the bark relief meeting over the crown under a knot (its grain swirling) from which a crest of twigs rises; a cheek plate each side; a
// face plate whose grain runs from the brow to the chin, parting round the deep sockets (stained dark in every colourway, a slit of sap in
// each); a heavy brow over them. The helm's fissures are floored dark in every colourway (a birch helm reads as bark, never as a white mask).
// A bark gorget that flares from the neck into the shoulders in one piece, the neck wound in dark cloth under the helm; a dark woven undersuit
// (trousers), a leather jerkin with leather sleeves, a cuirass of bark plates laced with braided cord through bronze rings, plain bark bands
// over the belly (a soft relief, its grain running round the body). The bark is a relief in the geometry: long ridges with rounded tops
// between fissures that taper, branch and merge; the fissures' floor is a layer under the relief (near-black in oak and maple, pale in
// birch), so every mark has the relief's own organic outline. In it: sap glowing along a few wandering cracks, moss low in the furrows,
// lichen rosettes (two colours) on the ridge tops, short horizontal lenticels, a branch scar and a peeling curl here and there. Pauldrons of
// overlapping bark shingles with torn edges, a shingle over the top of the shoulder; on the upper arm a stitched leather panel, a bark shingle
// bound with cord, a leather armlet; burl shells over the elbows and knees (irregular domes, swirling grain round small knots) with the very
// weights of the sleeve or trouser under them; bark bracers (cut low at the elbow's fold) bound with cord, a sap crack down each; a sash (the
// side's colour in team modes); a leather belt with carved wooden toggles and a carved buckle with a sap eye; a split tabard of woven fibre
// strips front and back (each strip carried by its thigh: never through the legs) and wrapped shins, in the forest's fibres (moss green, warm
// grey or bast brown); leather boots and gloves. Decorative motifs only: no text, no sign, no brand.
// Head: a closed helm on the shared head (outfit-kit.js headSurf, broad face, its mouth and lips taken out), 1.6 to 2.6 cm off the skull;
// the brow stands out further over the sockets; the knot and the twigs rise over the crown (the tallest twig 4 cm over the knot).
// Animated light: the sap (eyes, cracks, buckle) breathes slowly: one colour per material per frame.
// Public: OUTFIT_SETS, outfitById, prepareOutfits(yieldFn), attachOutfit(soldier, id, {team, lod}), fpArms(id), outfitTriangles, outfitPartStats.
import { BONE as B, SLOT as S, T, lerp, clamp, sstep, blend2, torsoSkin, armSkin, legAnat, armAnat, armFold, armCx, ARM_ROWS, buildSuit, buildGlove, buildBoot, buildBootDetail, buildGloveDetail, faceTo, stitchLine, panel, strapAlong, defineOutfitSet, planeMap, knuckleGuard } from './outfit-kit.js?v=rc10.24';
import { skullPt, outHead, ringPt, hash, breathingLight, prestigeArms, srgb, mixc, setc, tileNoise, HEAD_C, HEAD_R } from './outfit-prestige-lib.js?v=rc10.24';

const TAU = Math.PI * 2;
const LANGS = ['fr', 'en', 'es', 'de', 'pt', 'it'];
const lang = () => { try { return (typeof document !== 'undefined' && document.documentElement && document.documentElement.lang) || 'fr'; } catch { return 'fr'; } };
const pick = a => a[Math.max(0, LANGS.indexOf(lang()))] || a[0];
/** Names in fr, en, es, de, pt, it. */
export const NAMES = ['ÉCORCE', 'BARKWARD', 'CORTEZA', 'BORKE', 'CASCA', 'CORTECCIA'];
/** Éclats, set from the measured detail (rule of the Prestige tier): the same for every colourway of the set. */
export const PRICE = 3900;       // detail index x ÉCLIPSE (2 000), the rule of the Prestige tier: .handoff/prestige-4/ecorce/out/stats.json

// cloth = woven undersuit, cloth2 = woven fibre (tabard, wraps, cords: moss green, warm grey or bast brown) and the second lichen, plate = the floor of the fissures and grooves (dark in
// oak and maple, pale in birch), plate2 = the bark's ridges and the carved wood (helm, scales, burls, toggles, buckle), rubber = leather (and the
// lenticels: dark on birch, small cross-checks on oak), metal = bronze rings, accent = yellow-green lichen and moss, glow = the sap, visor = the
// eye sockets and their stain, the branch scars, the soles, team = the sash and the lacing.
// pattern: the shader's soft blots, in the cloth2 colour on the ridges (crusts of grey lichen); the cloth2 surfaces keep their own colour.
// pbr: roughness, metalness, emission, weave (bark and moss take the cloth path of the shader: no bright worn edges on wood)
const PBR = { cloth: [.9, 0, 0, .85], cloth2: [.86, 0, 0, .9], plate: [.95, 0, 0, .3], plate2: [.8, 0, 0, .28], rubber: [.6, 0, 0, .12], metal: [.27, .9, .05, 0], accent: [.95, 0, 0, .7], glow: [.3, 0, 1.45, 0], visor: [.94, 0, 0, .2], team: [.66, 0, 0, .4] };
const CW = (id, names, pal, pbr = {}) => ({ id, setId: 'ecorce', get name() { return pick(NAMES); }, get colorway() { return pick(names); }, names: NAMES, colorways: names, rarity: 'prestige', price: { eclats: PRICE }, palette: { pbr: { ...PBR, ...pbr }, ...pal } });
export const OUTFIT_SETS = [
  CW('ecorce-chene', ['Chêne', 'Oak', 'Roble', 'Eiche', 'Carvalho', 'Quercia'],
    { cloth: 0x1c1a16, cloth2: 0x3b4529, plate: 0x0d0805, plate2: 0x5f4f3d, rubber: 0x3b2617, metal: 0xc99a50, accent: 0xa2b03a, glow: 0xff8418, visor: 0x0f0a07, team: 0x8a3a1c, rim: 0x6c665a, lift: .035, fpGlove: 0x3b2617,
      pattern: { type: 2, scale: 15, strength: .1, a: 0x2a2722, b: 0x7e8a74, plates: 1 } }),
  CW('ecorce-bouleau', ['Bouleau', 'Birch', 'Abedul', 'Birke', 'Bétula', 'Betulla'],
    { cloth: 0x1a261e, cloth2: 0x625b4f, plate: 0xd0c9bb, plate2: 0xe6e1d4, rubber: 0x2a221c, metal: 0xb0a27c, accent: 0xa9b744, glow: 0x7cff8c, visor: 0x100d0b, team: 0x3e5266, rim: 0x6a706c, lift: .018, fpGlove: 0x2a221c,
      pattern: { type: 2, scale: 15, strength: .08, a: 0x46443e, b: 0x6e7c82, plates: 1 } },
    { plate2: [.78, 0, .2, .25], plate: [.95, 0, .16, .3] }),
  CW('ecorce-erable', ['Érable', 'Maple', 'Arce', 'Ahorn', 'Bordo', 'Acero'],
    { cloth: 0x221612, cloth2: 0x6b5535, plate: 0x1a0804, plate2: 0x80391f, rubber: 0x3e2214, metal: 0xd4a44a, accent: 0xc3b23c, glow: 0xffb02a, visor: 0x120705, team: 0x3e4a26, rim: 0x7a6050, lift: .03, fpGlove: 0x3e2214,
      pattern: { type: 2, scale: 15, strength: .1, a: 0x2c201b, b: 0x80804f, plates: 1 } }),
];
const RIDGE = S.PLATE2, FLOOR = S.PLATE;

// ---------------------------------------------------------------- small helpers
const norm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const W1 = w => () => w;       // one set of weights for a whole rigid piece (it slides over its neighbours instead of stretching)
/** A table [y, ...values] read at y (clamped, linear). */
const tab = T2 => y => { if (y <= T2[0][0]) return T2[0]; for (let i = 0; i < T2.length - 1; i++) { const a = T2[i], b = T2[i + 1]; if (y <= b[0]) { const t = (y - a[0]) / (b[0] - a[0]); return a.map((v, k) => lerp(v, b[k], t)); } } return T2[T2.length - 1]; };
const flat = (x, y, z) => [x, 0, z - .004];
const d3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** Smooth value noise in [0, 1) (bark, moss patches, edges). */
const vnoise = (x, y, s = 0) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g), o = s * 7919; return lerp(lerp(hash(i + o, j), hash(i + 1 + o, j), a), lerp(hash(i + o, j + 1), hash(i + 1 + o, j + 1), a), b); };
/** A ring of wire (bronze) lying on a surface at p with normal n: radius r, wire w. */
function ring(m, p, n, r, w, skin, slot = S.METAL) {
  const M = faceTo(p, n).elements, N = m.keep(0) ? 8 : 6, pts = [];
  for (let i = 0; i <= N; i++) { const a = i / N * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r, y = w * .9; pts.push([M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14]]); }
  m.tube(pts, w, { slot, skin, sides: m.keep(0) ? 4 : 3, n: N + 1, cap: false, crease: 70 });
}
/** Braided cord along a path (the shader's stitch dashes draw the braid's turns). */
const cord = (m, path, r, skin, slot = S.TEAM, o = {}) => { let len = 0; for (let i = 1; i < path.length; i++) len += d3(path[i], path[i - 1]); m.tube(path, r, { slot, skin, sides: m.keep(0) ? 5 : 3, n: Math.max(3, Math.round(len / (m.keep(0) ? .013 : .03))), stitch: m.keep(0) ? 1 : 0, cap: true, crease: 70, ...o }); };

// ---------------------------------------------------------------- the bark: an organic relief in the geometry, smooth layers under it
// The fissure network: the borders of cells stretched along the grain (cellular noise, the distance to the border measured in metres, so a
// fissure across the grain is as fine as one along it); each fissure's width wanders (it narrows, closes, opens again), here and there two
// ridges merge. Ridge tops are rounded, rough a little. Near (LOD0) and mid (LOD1) use the same character at two scales.
const DK = 1.25;       // the relief's depth over the given depth (every plate)
const NET = [[.0175, .05], [.03, .082]];
const _cx = new Float64Array(9), _cy = new Float64Array(9);
/** Distance in metres from (x, y) to the border of its cell (cells sx by sy, jittered). wrapN: the cells repeat every wrapN across. */
function borderDist(x, y, sx, sy, seed, wrapN = 0) {
  const px = x / sx, py = y / sy, ix = Math.floor(px), iy = Math.floor(py); let best = 0, bd = 1e9, k = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++, k++) { const gx = ix + i, gy = iy + j, hx = wrapN ? ((gx % wrapN) + wrapN) % wrapN : gx; _cx[k] = gx + .12 + .76 * hash(hx * 7 + 3, gy * 13 + seed); _cy[k] = gy + .12 + .76 * hash(hx * 11 + 5, gy * 17 + seed * 3); const d = (px - _cx[k]) ** 2 + (py - _cy[k]) ** 2; if (d < bd) { bd = d; best = k; } }
  let m = 1e9;
  for (k = 0; k < 9; k++) { if (k === best) continue; const nx = _cx[k] - _cx[best], ny = _cy[k] - _cy[best], d = (((_cx[k] + _cx[best]) / 2 - px) * nx + ((_cy[k] + _cy[best]) / 2 - py) * ny) / Math.hypot(nx / sx, ny / sy); if (d < m) m = d; }
  return m;
}
/** The relief at (x, y) metres on a plate: 0 on a fissure's floor, 1 on a ridge top. lod 0 near, 1 mid. */
function barkH(x, y, seed, lod, cy = 1) {
  const [sx, sy0] = NET[lod ? 1 : 0], sy = sy0 * cy, k = lod ? .55 : 1;
  const wx = x + .008 / k * (vnoise(x * 36 * k, y * 13 * k, seed + 1) - .5), wy = y + .02 / k * (vnoise(x * 24 * k, y * 10 * k, seed + 2) - .5);
  const d = borderDist(wx, wy, sx, sy, seed), w = (.0003 + .0012 * vnoise(x * 34 * k, y * 9 * k, seed + 3)) / k;
  return sstep(w, w + .0062 / k, d) * (.86 + .14 * vnoise(x * 110 * k, y * 45 * k, seed + 5));
}
// A plate laid on map(u, v, h): u across the grain (u0 .. u1), v along it (lo(u) .. hi(u)). A bevelled border and a skirt round a face that is
// a fine grid of the relief; the relief rises to the ridge level over the last 4.5 mm before the border (a clean rim), or falls to the floor
// in a covered band (under the next shingle). Under the face: the floor layer at 30 % of the depth (it shows where the relief dips below it);
// sap: a channel carved along a wandering path and a ribbon of glow in it; moss: a layer whose height follows o.moss (it fills the furrows,
// the ridge tops stay out of it). On the ridge tops: lichen rosettes, lenticels; scars and curls where asked (the relief is flat under them).
// Every decoration is laid on the face's own triangles (it cannot float or cut in). Returns the plate's thickness at its border (t).
// o: t, depth, seed, skin, out, slot, wrap (closed round u), round, dome, crease, res (grid scale), across (the grain runs along u), edge,
//    coverHi / coverLo (m, a covered band at that end), coverU [m, m] (covered bands at u0 / u1), moss(uN, vN) -> 0..1, sap [[[uN, vN], ...]],
//    plain (a soft relief, no dark floor), floorSlot (the floor's slot), lichen (share of the candidate spots), lent (lenticels), lentL (their length, x), scar [[uN, vN, width]], curl [[uN, vN, length, width]].
function barkPlate(m, map, u0, u1, lo, hi, o = {}) {
  const L = typeof lo === 'function' ? lo : () => lo, Hh = typeof hi === 'function' ? hi : () => hi, lod = m.lod, wrap = !!o.wrap;
  const t = o.t ?? .005, dep = (o.depth ?? .004) * DK * (lod === 0 ? 1 : lod === 1 ? .9 : 0), sk = o.skirt ?? .0014, seed = o.seed ?? 1, dome = o.dome ?? 0, HB = .3, kk = lod ? .55 : 1;
  const vmid = u => (L(u) + Hh(u)) / 2, um = (u0 + u1) / 2;
  let W = 0, Hm = 0;
  { let p = map(u0, vmid(u0), 0); for (let i = 1; i <= 24; i++) { const u = lerp(u0, u1, i / 24), q = map(u, vmid(u), 0); W += d3(p, q); p = q; } }
  { let p = map(um, L(um), 0); for (let i = 1; i <= 24; i++) { const q = map(um, lerp(L(um), Hh(um), i / 24), 0); Hm += d3(p, q); p = q; } }
  const res = o.res ?? 1, nc = Math.max(wrap ? 8 : 2, Math.round(W / ((lod === 0 ? .0053 : lod === 1 ? .021 : .05) * res))), nrw = Math.max(lod === 2 ? 1 : 2, Math.round(Hm / ((lod === 0 ? .0086 : lod === 1 ? .035 : .07) * res)));
  const e = o.edge ?? .0035, eu = wrap ? 0 : Math.min(.2, e / W), ev = Math.min(.2, e / Hm);
  const bc = lod === 2 ? 1 : 2, ends = bc === 2 ? [0, 0] : [0], A = wrap ? [] : [...ends], Bv = [...ends];
  if (wrap) for (let i = 0; i < nc; i++) A.push(i / nc); else { for (let i = 0; i <= nc; i++) A.push(eu + (1 - 2 * eu) * i / nc); A.push(...ends.map(() => 1)); }
  for (let j = 0; j <= nrw; j++) Bv.push(ev + (1 - 2 * ev) * j / nrw); Bv.push(...ends.map(() => 1));
  const NA = A.length, NB = Bv.length, f0 = wrap ? 0 : bc, rc = wrap ? 0 : o.round ?? .3, pw = rc > 0 ? lerp(14, 3.2, rc) : 0;
  /** A point of the plate at (aa, bb) (before the corners are rounded), h over its base, the dome added. */
  const place = (aa, bb, h) => { let a2 = aa, b2 = bb; if (pw) { let x = aa * 2 - 1, y = bb * 2 - 1; const r = Math.max(Math.abs(x), Math.abs(y)); if (r > 1e-6) { const s2 = 1 / Math.pow(Math.abs(x / r) ** pw + Math.abs(y / r) ** pw, 1 / pw); x *= s2; y *= s2; } a2 = (x + 1) / 2; b2 = (y + 1) / 2; } const u = lerp(u0, u1, a2), v = lerp(L(u), Hh(u), b2); return map(u, v, h + dome * Math.sin(Math.PI * a2) * Math.sin(Math.PI * b2)); };
  const nU = aa => wrap ? aa : (aa - eu) / (1 - 2 * eu), nV = bb => (bb - ev) / (1 - 2 * ev);
  // sap paths, densified every 4 mm with a wander across them; scars and curls (the relief is flat under them)
  const veins = lod === 2 ? [] : (o.sap || []).map((pl, vi) => { const P = pl.map(([a, b]) => [(wrap ? a : eu + (1 - 2 * eu) * a) * W, (ev + (1 - 2 * ev) * b) * Hm]), out = []; let s = 0;
    for (let i = 0; i < P.length - 1; i++) { const [ax, ay] = P[i], [bx, by] = P[i + 1], l = Math.hypot(bx - ax, by - ay) || 1, n = Math.max(1, Math.round(l / .004)), nx = -(by - ay) / l, ny = (bx - ax) / l;
      for (let k = 0; k < n; k++, s += l / n) { const f = k / n, wg = .0028 * (vnoise(s * 60, vi * 3.7, seed + 51) - .5) * 2 * Math.min(1, s / .01); out.push([lerp(ax, bx, f) + nx * wg, lerp(ay, by, f) + ny * wg]); } }
    out.push(P[P.length - 1]); return out; });
  const segD = (x, y, P) => { let b = 1e9; for (let i = 0; i < P.length - 1; i++) { const [ax, ay] = P[i], [bx, by] = P[i + 1], dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1e-12, q = clamp(((x - ax) * dx + (y - ay) * dy) / l2, 0, 1), ex = ax + dx * q - x, ey = ay + dy * q - y; b = Math.min(b, ex * ex + ey * ey); } return Math.sqrt(b); };
  const toM = (a, b) => [(wrap ? a : eu + (1 - 2 * eu) * a) * W, (ev + (1 - 2 * ev) * b) * Hm];
  const scars = lod === 2 ? [] : (o.scar || []).map(([a, b, w]) => [...toM(a, b), w]), curls = lod === 0 ? (o.curl || []).map(([a, b, l, w]) => [...toM(a, b), l, w]) : [];
  const flats = [...scars.map(([x, y, w]) => [x, y, w * .72]), ...curls.map(([x, y, l]) => [x, y - l * .4, l * .62])];
  const cHi = o.coverHi || 0, cLo = o.coverLo || 0, cU = o.coverU || [0, 0];
  const hAt = (aa, bb) => {
    if (lod === 2) return 1;
    const x = aa * W, y = bb * Hm; let h = o.across ? barkH(y, x, seed, lod, o.cellY ?? 1) : barkH(x, y, seed, lod, o.cellY ?? 1);
    for (const P of veins) { const d = segD(x, y, P); if (d < .01 / kk) h = Math.min(h, sstep(.0012 / kk, .0052 / kk, d)); }
    for (const f of flats) { const d = Math.hypot(x - f[0], y - f[1]); if (d < f[2] * 1.5) h = Math.max(h, sstep(f[2] * 1.5, f[2], d)); }
    const dT = (1 - ev - bb) * Hm, dB = (bb - ev) * Hm, dL = wrap ? 1 : (aa - eu) * W, dR = wrap ? 1 : (1 - eu - aa) * W;
    h = lerp(1, h, sstep(0, .0045, Math.min(cHi ? 1 : dT, cLo ? 1 : dB, cU[0] ? 1 : dL, cU[1] ? 1 : dR)));
    if (cHi) h *= sstep(cHi * .5, cHi, dT); if (cLo) h *= sstep(cLo * .5, cLo, dB); if (cU[0]) h *= sstep(cU[0] * .5, cU[0], dL); if (cU[1]) h *= sstep(cU[1] * .5, cU[1], dR);
    return h;
  };
  // the face (relief) and its border
  const V = [], AOv = [];
  for (let J = 0; J < NB; J++) for (let I = 0; I < NA; I++) {
    const rk = (i, N) => i >= bc && i <= N - 1 - bc ? 2 : bc === 2 && (i === 0 || i === N - 1) ? 0 : 1, k = Math.min(wrap ? 2 : rk(I, NA), rk(J, NB));
    const h = k === 2 ? hAt(A[I], Bv[J]) : 1;
    V.push(place(A[I], Bv[J], k === 0 ? -sk : k === 1 ? t * .62 : t + dep * h)); AOv.push(k === 2 ? (o.plain ? .74 + .26 * h : lod ? .42 + .58 * h : .32 + .68 * h) : k === 1 ? .7 : .5);
  }
  const F = [], cols = wrap ? NA : NA - 1;
  for (let J = 0; J < NB - 1; J++) for (let I = 0; I < cols; I++) { const I2 = (I + 1) % NA, a = J * NA + I, b = J * NA + I2, c = a + NA, d = b + NA; F.push(a, b, c, b, d, c); }
  let out = o.out; if (!out) { const uc = um, vc = vmid(uc), p0 = map(uc, vc, 0), p1 = map(uc, vc, 1), dd = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]]; out = () => dd; }
  const key = p => Math.round(p[0] * 2e5) + '_' + Math.round(p[1] * 2e5) + '_' + Math.round(p[2] * 2e5), aoM = new Map(); V.forEach((p, i) => aoM.set(key(p), AOv[i]));
  const base = { skin: o.skin ?? 0, crease: o.crease ?? 70, out };
  m.surf(V, F, { ...base, slot: o.slot ?? RIDGE, ao: (x, y, z) => aoM.get(key([x, y, z])) ?? .8 });
  if (lod === 2) return t;
  /** A point on the face's own triangles at (aa, bb), dh along their normal. */
  const onSurf = (aa, bb, dh) => {
    const fi = wrap ? (((aa % 1) + 1) % 1) * nc : (aa - eu) / (1 - 2 * eu) * nc, fj = (bb - ev) / (1 - 2 * ev) * nrw, i0 = clamp(Math.floor(fi), 0, nc - 1), j0 = clamp(Math.floor(fj), 0, nrw - 1), fx = clamp(fi - i0, 0, 1), fy = clamp(fj - j0, 0, 1);
    const I0 = f0 + i0, I1 = wrap ? (I0 + 1) % NA : I0 + 1, J0 = bc + j0, a = V[J0 * NA + I0], b = V[J0 * NA + I1], c = V[(J0 + 1) * NA + I0], d = V[(J0 + 1) * NA + I1];
    const [p, q, r, wp, wq, wr] = fx + fy < 1 ? [a, b, c, 1 - fx - fy, fx, fy] : [b, d, c, 1 - fy, fx + fy - 1, 1 - fx];
    const e1 = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], e2 = [r[0] - p[0], r[1] - p[1], r[2] - p[2]], m0 = place(aa, bb, t), m1 = place(aa, bb, t + .01);
    let n = norm([e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]);
    if (n[0] * (m1[0] - m0[0]) + n[1] * (m1[1] - m0[1]) + n[2] * (m1[2] - m0[2]) < 0) n = [-n[0], -n[1], -n[2]];
    return [p[0] * wp + q[0] * wq + r[0] * wr + n[0] * dh, p[1] * wp + q[1] * wq + r[1] * wr + n[1] * dh, p[2] * wp + q[2] * wq + r[2] * wr + n[2] * dh];
  };
  // smooth layers over the face, under the relief's tops: a grid of cells of about `step`, kept where keep(...) says
  const ins = .0025, la0 = wrap ? 0 : eu + (ins + cU[0] * .5) / W, la1 = wrap ? 1 : 1 - eu - (ins + cU[1] * .5) / W, lb0 = ev + (ins + cLo * .5) / Hm, lb1 = 1 - ev - (ins + cHi * .5) / Hm;
  const layer = (step, hFn, slot, ao, keepCell) => {
    if (lb1 <= lb0 || la1 <= la0) return;
    const nu = Math.max(wrap ? 6 : 1, Math.round((la1 - la0) * W / step)), nv = Math.max(1, Math.round((lb1 - lb0) * Hm / step)), cu = wrap ? nu : nu + 1, LV = [], LF = [], idx = new Int32Array(cu * (nv + 1)).fill(-1);
    const at = (i, j) => { const ii = wrap ? i % nu : i, q = j * cu + ii; if (idx[q] < 0) { const aa = lerp(la0, la1, ii / nu), bb = lerp(lb0, lb1, j / nv); idx[q] = LV.length; LV.push(place(aa, bb, t + dep * hFn(aa, bb))); } return idx[q]; };
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { if (keepCell && !keepCell(lerp(la0, la1, i / nu), lerp(la0, la1, (i + 1) / nu), lerp(lb0, lb1, j / nv), lerp(lb0, lb1, (j + 1) / nv))) continue; const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1); LF.push(a, b, c, b, d, c); }
    if (LF.length) m.surf(LV, LF, { ...base, slot, ao, noEdge: true, crease: 80 });
  };
  if (!o.plain) layer(lod ? .03 : .011, () => HB, o.floorSlot ?? FLOOR, .62);
  if (o.moss) {
    const mf = (aa, bb) => clamp(o.moss(nU(aa), nV(bb)), 0, 1) * sstep(.3, .72, vnoise(aa * W * 40 * kk, bb * Hm * 22 * kk, seed + 41)) * (.6 + .4 * vnoise(aa * W * 110 * kk, bb * Hm * 70 * kk, seed + 42)), lvl = (aa, bb) => Math.min(.66, HB - .2 + 1.05 * mf(aa, bb));
    layer(lod ? .02 : .008, lvl, S.ACCENT, .18, (a0, a1, b0, b1) => Math.max(lvl(a0, b0), lvl(a1, b0), lvl(a0, b1), lvl(a1, b1)) > HB + .02);
  }
  // sap: a ribbon of glow in each carved channel (it dips under the floor at its edges and at its ends)
  for (const P of veins) {
    const xs = lod ? [-.009, 0, .009] : [-.0078, -.0032, 0, .0032, .0078], lv = lod ? [HB - .14, HB + .1, HB - .14] : [HB - .14, HB + .12, HB + .06, HB + .12, HB - .14], pts = lod ? P.filter((_, i) => i % 3 === 0 || i === P.length - 1) : P, LV = [], LF = [];
    pts.forEach((p, i) => { const q = pts[Math.min(i + 1, pts.length - 1)], r = pts[Math.max(i - 1, 0)], dx = q[0] - r[0], dy = q[1] - r[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, tp = Math.min(1, i / 2, (pts.length - 1 - i) / 2);
      xs.forEach((s, c) => { const edge = c === 0 || c === xs.length - 1; LV.push(place((p[0] + nx * s) / W, (p[1] + ny * s) / Hm, t + dep * (edge ? lv[c] : lerp(HB - .1, lv[c], tp)))); }); });
    for (let i = 0; i < pts.length - 1; i++) for (let c = 0; c < xs.length - 1; c++) { const a = i * xs.length + c, b = a + 1, cc = a + xs.length, d = cc + 1; LF.push(a, b, cc, b, d, cc); }
    m.surf(LV, LF, { ...base, slot: S.GLOW, ao: 1, noEdge: true, crease: 80 });
  }
  const inFace = (x, y, r) => (wrap || (x > eu * W + r && x < (1 - eu) * W - r)) && y > ev * Hm + r && y < (1 - ev) * Hm - r;
  // lichen: lobed rosettes on the ridge tops, yellow-green (accent) or grey (cloth2), some with a small one beside them
  if ((o.lichen ?? .5) > 0) {
    const sp = lod ? .032 : .017, LV = [[], []], LF = [[], []];
    const ros = (x, y, R, g, nl, ph) => {
      if (!inFace(x, y, R + .004)) return false;
      let ok = hAt(x / W, y / Hm) > .78; for (let k = 0; k < 6 && ok; k++) { const a = k / 6 * TAU; ok = hAt((x + Math.cos(a) * R * .95) / W, (y + Math.sin(a) * R * .95) / Hm) > .6; } if (!ok) return false;
      const NS = lod ? 10 : 15, rings = lod ? [1] : [.55, 1], Vg = LV[g], n0 = Vg.length;
      Vg.push(onSurf(x / W, y / Hm, .0005 + (lod ? .0006 : .001)));
      for (const rr of rings) for (let k = 0; k < NS; k++) { const a = k / NS * TAU, rad = R * rr * (.68 + .32 * Math.abs(Math.cos(a * nl / 2 + ph)) ** .7) * (.92 + .16 * Math.sin(a * 3 + ph * 2)); Vg.push(onSurf((x + Math.cos(a) * rad) / W, (y + Math.sin(a) * rad) / Hm, rr < 1 ? .0011 : .00045)); }
      for (let k = 0; k < NS; k++) LF[g].push(n0, n0 + 1 + k, n0 + 1 + (k + 1) % NS);
      if (rings.length > 1) for (let k = 0; k < NS; k++) { const a = n0 + 1 + k, b = n0 + 1 + (k + 1) % NS, c = a + NS, d = b + NS; LF[g].push(a, c, b, b, c, d); }
      return true;
    };
    for (let gy = 0; gy * sp < Hm; gy++) for (let gx = 0; gx * sp < W; gx++) {
      const x = (gx + .15 + .7 * hash(gx + 3, gy * 7 + seed)) * sp, y = (gy + .15 + .7 * hash(gx * 5 + 1, gy + seed * 3)) * sp;
      if (hash(gx * 31 + 7, gy * 17 + seed * 5) > (o.lichen ?? .5) * (o.lichenF ? o.lichenF(nU(x / W), nV(y / Hm)) : 1)) continue;
      const R = lod ? .0062 + .003 * hash(gx, gy + 9) : .0036 + .0058 * hash(gx + 2, gy * 3 + seed) ** 1.4, g = hash(gx * 3, gy * 11 + seed) < .6 ? 0 : 1, ph = hash(gx * 9, gy) * TAU;
      if (ros(x, y, R, g, 6 + Math.floor(hash(gx, gy * 5) * 4), ph) && lod === 0 && hash(gx + 40, gy + seed) < .45) { const a = hash(gx + 41, gy) * TAU; ros(x + Math.cos(a) * R * 1.55, y + Math.sin(a) * R * 1.55, R * .5, g, 6, ph + 1); }
    }
    [S.ACCENT, S.CLOTH2].forEach((slot, g) => { if (LF[g].length) m.surf(LV[g], LF[g], { ...base, slot, ao: g ? .85 : .9, noEdge: true, crease: 80 }); });
  }
  // lenticels: short thin horizontal lenses on the ridge tops (near only)
  if (lod === 0 && (o.lent ?? .55) > 0) {
    const sp = .016, LV = [], LF = [];
    for (let gy = 0; gy * sp < Hm; gy++) for (let gx = 0; gx * sp < W; gx++) {
      if (hash(gx * 13 + 1, gy * 29 + seed * 7) > (o.lent ?? .55)) continue;
      const x = (gx + .1 + .8 * hash(gx + 11, gy * 3 + seed)) * sp, y = (gy + .1 + .8 * hash(gx * 3 + 4, gy + seed * 2)) * sp, len = (.007 + .018 * hash(gx + 5, gy + 1) ** 2) * (o.lentL ?? 1), hh = .0006 + .0007 * hash(gx, gy + 3) ** 1.5, tl = .12 * (hash(gx + 8, gy + 8) - .5);
      const along = o.across ? [0, 1] : [1, 0];
      if (!inFace(x, y, len / 2 + .003)) continue;
      let ok = true; for (const f of [-.5, 0, .5]) ok = ok && hAt((x + f * len * along[0]) / W, (y + f * len * along[1] + f * len * tl * along[0]) / Hm) > .72; if (!ok) continue;
      const n0 = LV.length;
      for (let k = 0; k < 5; k++) { const f = k / 4 * 2 - 1, w = hh * Math.sqrt(Math.max(0, 1 - f * f)), px = x + f * len / 2 * along[0] - (along[1] ? 0 : 0), py = y + f * len / 2 * (along[1] + tl * along[0]);
        for (const s of [-1, 0, 1]) LV.push(onSurf((px + s * w * along[1]) / W, (py + s * w * along[0]) / Hm, s ? .00035 : .0005)); }
      for (let k = 0; k < 4; k++) for (let c = 0; c < 2; c++) { const a = n0 + k * 3 + c, b = a + 3; LF.push(a, b, a + 1, b, b + 1, a + 1); }
    }
    if (LF.length) m.surf(LV, LF, { ...base, slot: S.RUBBER, ao: .55, noEdge: true, crease: 80 });
  }
  // branch scars: a dark eye-shaped mark with long thin wings, on flat bark
  for (const [x, y, w] of scars) {
    const sh = [[-1.3, 0], [-.62, .13], [-.3, .33], [0, .48], [.3, .33], [.62, .13], [1.3, 0], [.62, -.15], [.3, -.38], [0, -.56], [-.3, -.38], [-.62, -.15]].map(([a, b], i) => [x + a * w / 2 * (1 + .12 * (hash(i, seed) - .5)), y + b * w / 2 * (1 + .22 * (hash(i + 7, seed) - .5))]);
    m.plate(sh, (px, py, h) => onSurf(px / W, py / Hm, .0003 + h), { t: .0007, bevel: .0003, slot: S.VISOR, skin: base.skin, round: 1, inner: 1, dome: .0003, crease: 60, noEdge: true, out });
  }
  // peeling curls: a strip of bark lifting off the face and rolling outward (near only)
  for (const [x, y, len, wd] of curls) {
    const N = 9, R = len / (1.3 * Math.PI) * 1.2, LV = [], LF = [];
    for (let k = 0; k < N; k++) { const s = k / (N - 1), th = 1.3 * Math.PI * s ** 1.4, al = R * Math.sin(th), lift = R * (1 - Math.cos(th)), ww = wd * (1 - .45 * s) / 2;
      for (const [cx, up] of [[-1, 1], [1, 1], [1, 0], [-1, 0]]) LV.push(onSurf((x + cx * ww) / W, (y - al) / Hm, .0003 + lift + (up ? .0008 : 0))); }
    for (let k = 0; k < N - 1; k++) for (let c = 0; c < 4; c++) { const a = k * 4 + c, b = k * 4 + (c + 1) % 4, a2 = a + 4, b2 = b + 4; LF.push(a, b, a2, b, b2, a2); }
    const c0 = LV.length, tip = (N - 1) * 4; LV.push([0, 1, 2].map(j => (LV[tip][j] + LV[tip + 1][j] + LV[tip + 2][j] + LV[tip + 3][j]) / 4)); for (let c = 0; c < 4; c++) LF.push(c0, tip + c, tip + (c + 1) % 4);
    m.surf(LV, LF, { ...base, slot: RIDGE, ao: .75, crease: 60, out: false, _fix: true });
  }
  return t;
}

/** A burl shell over a joint: an irregular domed outline, its grain swirling in rings round two small knots, the floor colour in the grooves
 *  (a layer under the shell); laid on map(u, y, h) round (uc, yc), radii (ru, ry). o: t, depth, dome, seed, skin, out, slot. */
function burlShell(m, map, uc, yc, ru, ry, o = {}) {
  const lod = m.lod, NA = lod === 0 ? 40 : lod === 1 ? 14 : 8, NR = lod === 0 ? 14 : lod === 1 ? 4 : 2, t = o.t ?? .0035, dep = lod === 2 ? 0 : (o.depth ?? .0014) * (lod ? .8 : 1), dome = o.dome ?? .004, seed = o.seed ?? 3, sk = o.skirt ?? .0012;
  const rim = a => 1 + .26 * (vnoise(Math.cos(a) * 1.6 + 5 + seed, Math.sin(a) * 1.6 + 5, seed) - .5) * 2 + .08 * Math.sin(3 * a + seed) + .05 * Math.sin(5 * a + seed * 2);
  const eyes = [[.32 * Math.cos(seed * 1.7), .36 * Math.sin(seed * 1.7)]];
  const eyeD = (x, y) => Math.min(...eyes.map(([ex, ey]) => Math.hypot(x - ex, y - ey)));
  const grainF = (x, y) => { const r = Math.hypot(x, y), th = Math.atan2(y, x); let ps = x + .18 * (vnoise(x * 1.6 + 3, y * 2.2 + 3, seed) - .5) + .09 * Math.sin(y * 4.4 + seed) + .05 * Math.sin(y * 9 + x * 3 + seed); for (const [ex, ey] of eyes) ps -= .62 * (x - ex) * Math.exp(-((x - ex) ** 2 + ((y - ey) * .8) ** 2) / .05); void r; void th; return ps * 3.4; };
  const prof = r => dome * Math.max(0, 1 - Math.min(1, r) ** 2) ** .7;
  const groove = (x, y, r) => dep ? sstep(-.35, -.9, Math.cos(TAU * grainF(x, y))) * sstep(.95, .75, r) * sstep(.02, .06, eyeD(x, y)) : 0;
  const R = [0]; for (let j = 1; j <= NR; j++) R.push(j / NR * .94); R.push(1, 1.04);
  const NRo = R.length, V = [], ao = new Map(), key = p => Math.round(p[0] * 2e5) + '_' + Math.round(p[1] * 2e5) + '_' + Math.round(p[2] * 2e5);
  for (let j = 0; j < NRo; j++) for (let i = 0; i < NA; i++) {
    const a = i / NA * TAU, rr = R[j], k = rim(a), x = rr * k * Math.cos(a), y = rr * k * Math.sin(a), g = rr < .95 ? groove(x, y, rr) : 0;
    const h = j === NRo - 1 ? -sk : j === NRo - 2 ? t * .55 : t + prof(rr) - dep * g, p = map(uc + x * ru, yc + y * ry, h);
    V.push(p); ao.set(key(p), j >= NRo - 2 ? .62 : .3 + .7 * (1 - g));
    if (j === 0) break;
  }
  const idx = (j, i) => j === 0 ? 0 : 1 + (j - 1) * NA + ((i % NA) + NA) % NA, F = [];
  for (let i = 0; i < NA; i++) F.push(0, idx(1, i + 1), idx(1, i));
  for (let j = 1; j < NRo - 1; j++) for (let i = 0; i < NA; i++) { const a = idx(j, i), b = idx(j, i + 1), c = idx(j + 1, i), d = idx(j + 1, i + 1); F.push(a, c, b, b, c, d); }
  const bs = { skin: o.skin ?? 0, out: o.out };
  m.surf(V, F, { ...bs, slot: o.slot ?? RIDGE, crease: o.crease ?? 60, ao: (x, y, z) => ao.get(key([x, y, z])) ?? .8 });
  if (!dep) return;
  // the floor of the grooves: a smaller, coarser dome 0.55 of the groove depth under the shell
  const na = lod ? 10 : 20, nr = lod ? 2 : 5;
  m.grid(na, nr, (u, v) => { const a = u * TAU, rr = v * .9, k = rim(a), x = rr * k * Math.cos(a), y = rr * k * Math.sin(a); return map(uc + x * ru, yc + y * ry, t + prof(rr) - dep * .55); }, { wrapU: true, ...bs, slot: S.RUBBER, ao: .6, noEdge: true, crease: 80, capA: true });
}

// ---------------------------------------------------------------- the suit's own surfaces (outfit-kit.js buildSuit), to lay pieces on them
const LEGR = (() => { const t = tab([[.13, .052], [.18, .056], [.24, .06], [.28, .063], [.31, .065], [.345, .067], [.4, .07], [.47, .07], [.52, .071], [.57, .074], [.65, .083], [.75, .094], [.79, .098], [.85, .1]]); return y => t(y)[1]; })();
const ARMT = tab(ARM_ROWS.slice().reverse());
/** A point over leg s's trouser (its ring, folds as at this level, relief), a = its angle (0 front, sin a toward +x), h out from it. */
const legSurf = (m, s) => { const f = .55 * (m.lod === 0 ? 1 : m.lod === 1 ? .5 : 0), p = 2 / 2.1; return (a, y, h) => { const r = LEGR(y), sa = Math.sin(a), ca = Math.cos(a), dL = f * (.034 * Math.sin(a * 2 + y * 11 + s) * sstep(.14, .32, y) * (1 - sstep(.72, .95, y)) + .022 * Math.sin(a * 3 - y * 13) * Math.exp(-(((y - .52) / .13) ** 2)) + .026 * Math.sin(a * 3 + y * 14) * (1 - sstep(.17, .3, y))), d = 1 + dL + legAnat(s, a, y), ex = Math.sign(sa) * Math.abs(sa) ** p, ez = Math.sign(ca) * Math.abs(ca) ** p; return [s * .1 + r * d * ex + sa * h, y, (y > .6 ? .004 : 0) - r * 1.04 * d * ez - ca * h]; }; };
/** A point over arm s's sleeve (its ring, fold and relief as at this level), a = its angle (0 front, sin a toward +x), h out from it. */
const armSurf = (m, s) => { const f = .55 * (m.lod === 0 ? 1 : m.lod === 1 ? .5 : 0), fA = armFold(s), p = 2 / 2.05; return (a, y, h) => { const r = ARMT(y)[1], sa = Math.sin(a), ca = Math.cos(a), d = 1 + f * fA(a, y) + armAnat(s, a, y) * (m.lod === 2 ? .6 : 1), ex = Math.sign(sa) * Math.abs(sa) ** p, ez = Math.sign(ca) * Math.abs(ca) ** p; return [armCx(s, y) + r * d * ex + sa * h, y, -r * 1.03 * d * ez - ca * h]; }; };

// ---------------------------------------------------------------- the leather jerkin: [y, rx, rz front, rz back], 1.5 cm over the suit
const TT = [[1.02, .166, .127, .124], [1.06, .164, .124, .121], [1.14, .169, .125, .122], [1.22, .183, .132, .127], [1.3, .196, .139, .133], [1.37, .198, .137, .131], [1.42, .183, .127, .122], [1.455, .155, .111, .105], [1.48, .124, .094, .09], [1.505, .1, .081, .079]];
const ttAt = tab(TT);
const tP = (a, y, off = 0) => { const r = ttAt(y); return ringPt(a, y, r[1] + off, r[2] + off, r[3] + off, .004); };
/** The suit's own torso weights: the ends of the shoulder line keep up to 28 % of the arm's motion (outfit-kit.js buildSuit). */
const shoulderSkin = (x, y) => { const w = .28 * sstep(.13, .19, Math.abs(x)) * sstep(1.38, 1.44, y) * sstep(1.52, 1.47, y), b = torsoSkin(x, y); if (w < .01) return b; const o = []; for (let i = 0; i < b.length; i += 2) o.push(b[i], b[i + 1] * (1 - w)); o.push(x < 0 ? B.UAL : B.UAR, w); return o; };
function jerkin(m) {
  const n = m.seg(48, 12), ys = []; for (let y = 1.028; y < 1.5; y += m.lod === 0 ? .035 : m.lod === 1 ? .08 : .14) ys.push(y); ys.push(1.505);
  m.grid(n, ys.length - 1, (u, v) => tP(u * TAU - Math.PI, ys[Math.round(v * (ys.length - 1))]), { wrapU: true, slot: S.RUBBER, skin: shoulderSkin, crease: 180, out: flat, ao: (x, y) => .7 + .3 * sstep(1.04, 1.15, y) });
}
const CUI = .0042;       // the plates' base over the leather

// ---------------------------------------------------------------- the bark cuirass: chest plates, two belly bands, back plates, the lower back band
const CHEST_HI = a => 1.458 - .018 * (a / .9) ** 2 - .05 * sstep(.62, .9, Math.abs(a));
const tMap = (u, v, h) => tP(u, v, CUI + h);
const mossLow = (k, top = .4) => (uN, vN) => k * sstep(top, 0, vN);
const chestPlates = s => m => {
  {
    // chest plates, a gap down the sternum (laced), the outer top corner cut back for the raised arm; a crack of sap from the lacing down and out
    const a0 = s < 0 ? -.9 : .046, a1 = s < 0 ? -.046 : .9, mir = P => P.map(([a, b]) => [s < 0 ? a : 1 - a, b]);
    barkPlate(m, tMap, a0, a1, 1.264, CHEST_HI, { t: .005, depth: .0044, seed: 3 + s, skin: shoulderSkin, out: flat, moss: mossLow(.4, .28), lichen: .45,
      sap: [mir([[.84, .88], [.72, .62], [.58, .38], [.46, .1]])], scar: s < 0 ? [[.3, .3, .03], [.62, .74, .022]] : [[.7, .52, .028]] });
  }
};
function bellyBands(m) {
  // belly bands round the front, each a little under the plates above (gaps of 8 mm, laced)
  barkPlate(m, tMap, -1.08, 1.08, 1.19, 1.255, { t: .0048, depth: .0022, seed: 7, across: true, cellY: 2.4, plain: true, lent: 0, skin: shoulderSkin, out: flat, moss: mossLow(.32, .38), lichen: .55, scar: [[.22, .55, .022]] });
  barkPlate(m, tMap, -1.05, 1.05, 1.118, 1.182, { t: .0048, depth: .0022, seed: 9, across: true, cellY: 2.4, plain: true, lent: 0, skin: shoulderSkin, out: flat, moss: mossLow(.45, .45), lichen: .55, curl: [[.1, .5, .012, .01]] });
}
const backPlate = s => m => {
  const P = Math.PI;
  {
    const a0 = s < 0 ? P - .95 : P + .045, a1 = s < 0 ? P - .045 : P + .95;
    barkPlate(m, tMap, a0, a1, 1.25, a => 1.452 - .02 * ((a - P) / .95) ** 2 - .045 * sstep(.68, .95, Math.abs(a - P)), { t: .005, depth: .0044, seed: 13 + s, skin: shoulderSkin, out: flat, moss: mossLow(.38, .28), lichen: .5,
      sap: [s < 0 ? [[.76, .9], [.62, .55], [.67, .14]] : [[.28, .86], [.4, .5], [.31, .12]]], scar: s > 0 ? [[.58, .62, .032]] : [[.3, .4, .028]], curl: s > 0 ? [[.2, .24, .014, .011]] : [] });
  }
};
function backBand(m) {
  const P = Math.PI;
  barkPlate(m, tMap, P - 1.06, P + 1.06, 1.118, 1.242, { t: .0048, depth: .0022, seed: 17, across: true, cellY: 2.4, plain: true, lent: 0, skin: shoulderSkin, out: flat, moss: mossLow(.45, .42), lichen: .55, scar: [[.78, .5, .026], [.15, .45, .024]], curl: [[.7, .5, .012, .01]] });
}

// ---------------------------------------------------------------- the gorget: one bark collar from the neck, flaring into the shoulders
// Rings over a reference (the suit's neck above 1.52, the leather jerkin below): its lower edge is low on the chest and the back (over the top of
// the plates), high on the sides (above the deltoid: the arms move freely under it); its top rolls in to the neck under the helm's rim.
const REF = tab([[1.42, .183, .127, .122], [1.455, .155, .111, .105], [1.48, .124, .094, .09], [1.505, .1, .081, .079], [1.52, .08, .07, .068], [1.54, .064, .062, .06], [1.56, .057, .057, .055]]);
const G_TOP = 1.538, gBot = a => lerp(1.5, 1.446, Math.abs(Math.cos(a)) ** 1.15);
const gClear = (a, y) => lerp(.0095, lerp(.0105, .0175, Math.abs(Math.cos(a)) ** 1.5), sstep(1.545, 1.47, y));
const gY = (a, v) => lerp(G_TOP, gBot(a), v);
const gMap = (a, v, h) => { const y = gY(a, v), r = REF(y), c = gClear(a, y) + h; return ringPt(a, y, r[1] + c, r[2] + c, r[3] + c, .004); };
const G_T = .0052, G_D = .0036;
function gorget(m) {
  barkPlate(m, gMap, -Math.PI, Math.PI, 0, 1, { wrap: true, t: G_T, depth: G_D, seed: 21, skin: shoulderSkin, out: flat, lichen: .6, sap: [[[.2, .15], [.23, .5], [.19, .85]], [[.74, .2], [.71, .55], [.75, .86]]], scar: [[.45, .55, .022], [.96, .6, .024]], moss: (uN, vN) => .55 * sstep(.45, 1, vN) });
}
function neck(m) {
  // the top rolls in to the neck under the helm's rim
  const n = m.seg(68, 16), neck = a => ringPt(a, 1.5455, .0625, .0625, .0605, .004);
  m.loft([0, .45, 1].map(t => Array.from({ length: n }, (_, i) => { const a = i / n * TAU - Math.PI, p = gMap(a, 0, -.0014), q = neck(a); return [lerp(p[0], q[0], t), lerp(p[1], q[1], t) + .0035 * Math.sin(Math.PI * t), lerp(p[2], q[2], t)]; })), { slot: RIDGE, skin: shoulderSkin, crease: 70, out: flat, ao: .55 });
  // the neck wound in dark woven cloth from under the roll to under the helm's rim (lower at the sides, where the rim comes down): no bare neck
  const nkR = y => lerp(.0594, .0566, clamp((y - 1.54) / .02, 0, 1)), nr = m.lod === 0 ? 7 : 3, nTop = a => 1.551 + .007 * Math.cos(a) ** 2;
  m.loft(Array.from({ length: nr + 1 }, (_, j) => { const t = j / nr; return Array.from({ length: n }, (_, i) => { const a = i / n * TAU - Math.PI, y = lerp(1.535, nTop(a), t), rr = nkR(y) + .0021 + (m.lod === 0 ? .0007 * Math.abs(Math.sin(t * Math.PI * 2.5)) : 0) - (j === 0 ? .003 : 0); return ringPt(a, y, rr, rr, rr * .97, .004); }); }), { slot: S.CLOTH, skin: shoulderSkin, crease: 70, out: flat, ao: (x, y) => .6 + .25 * sstep(1.536, 1.55, y) });
}

// ---------------------------------------------------------------- lacing: braided cord through bronze rings across the gaps between the plates
const LACE_R = .0017, RING_R = .0062, RING_W = .0014;
/** A point over the torso at angle a, height y, h over the plates' base. */
const lp = (a, y, h) => tP(a, y, CUI + h);
const lnrm = (a, y) => { const p = tP(a, y, 0), q = tP(a, y, .01); return [q[0] - p[0], q[1] - p[1], q[2] - p[2]]; };
function lacing(m) {
  if (!m.keep(1)) return;
  const sk = shoulderSkin, top = .0052 + .0018, P = Math.PI, ringAt = (a, y) => ring(m, lp(a, y, top - .0006), lnrm(a, y), RING_R, RING_W, sk);
  // a spiral lacing down the sternum and down the spine: one cord, each turn from a ring on one side down to the next ring on the other
  for (const c of [0, P]) for (let k = 0; k < 4; k++) {
    const yl = 1.292 + k * .036, yr = yl + .018, aL = c - .095, aR = c + .095;
    cord(m, [lp(aL, yl, top), lp(c - .045, lerp(yl, yr, .3), top - .0012), lp(c, (yl + yr) / 2, .0058), lp(c + .045, lerp(yl, yr, .7), top - .0012), lp(aR, yr, top)], LACE_R, sk);
    if (m.keep(0) || c === 0) { ringAt(aL, yl); ringAt(aR, yr); }
  }
  // short ties across the horizontal gaps: chest plates to the first belly band, the two bands, the back plates to the lower band
  for (const [as, y0, y1] of [[[-.62, -.3, .3, .62], 1.275, 1.244], [[-.82, -.4, .4, .82], 1.202, 1.17], [[P - .62, P - .3, P + .3, P + .62], 1.262, 1.231]]) for (const a of as) {
    cord(m, [lp(a, y0, top), lp(a, lerp(y0, y1, .5), .0062), lp(a, y1, top)], LACE_R, sk);
    if (m.keep(0)) { ringAt(a, y0); ringAt(a, y1); }
  }
}

// ---------------------------------------------------------------- the sash (the side's colour in team modes), the belt, its toggles and buckle
const SASH = [1.046, 1.108];
function sash(m) {
  const n = m.seg(64, 14), nv = m.lod === 0 ? 10 : m.lod === 1 ? 4 : 2;
  // diagonal folds of the cloth, deepest at the knot (left hip)
  const fold = (a, v) => m.lod === 2 ? 0 : .0016 * Math.abs(Math.sin((a * 3.2 + v * 5.5) * (m.lod === 0 ? 2 : 1))) ** .7 * (.5 + .5 * Math.cos(a + 1.35));
  m.grid(n, nv, (u, v) => { const a = u * TAU - Math.PI, y = lerp(SASH[0], SASH[1], v), e = Math.sin(Math.PI * v) ** .35; return tP(a, y, .0018 + .0034 * e + fold(a, v) * e); }, { wrapU: true, slot: S.TEAM, skin: (x, y) => torsoSkin(x, y), crease: 70, out: flat, ao: (x, y) => .8 + .2 * sstep(SASH[0], SASH[0] + .02, y) });
  // the knot on the left hip: two flattened lobes and the band round them
  const ka = -1.32, kc = lp(ka, 1.077, 0), kn = norm(lnrm(ka, 1.077)), kM = faceTo(kc, kn, [0, 1, 0]);
  if (m.keep(1)) for (const sg of [-1, 1]) m.ell([0, .0098, sg * .012], [.014, .0068, .0115], { slot: S.TEAM, skin: W1(torsoSkin(0, 1.077)), m: kM, nu: 12, nv: 7 });
  m.ell([0, .0125, 0], [.0115, .0072, .0098], { slot: S.TEAM, skin: W1(torsoSkin(0, 1.077)), m: kM, nu: 12, nv: 7 });
}
const BELT = [.181, .141, .137], BELT_Y = 1.012, BELT_W = W1(torsoSkin(0, BELT_Y)), BELT_SKIN = BELT_W;       // one set of weights for the whole belt (the jerkin's and the suit's at its middle)
const bR = (a, y, off) => ringPt(a, y, BELT[0] + off, BELT[1] + off, BELT[2] + off, .004);
function belt(m) {
  const n = m.seg(64, 16), P = [[1.037, -.011], [1.0355, .0062], [1.032, .0098], [BELT_Y, .0108], [.9885, .0104], [.9855, .0098], [.9838, .0078]];
  m.loft((m.lod === 2 ? [P[0], P[3], P[6]] : P).map(([y, off]) => Array.from({ length: n }, (_, i) => bR(i / n * TAU - Math.PI, y, off))), { slot: S.RUBBER, skin: BELT_SKIN, crease: m.keep(0) ? 40 : 70, out: flat, ao: .9 });
  // the buckle: a carved wooden disc, a bronze ring inlaid round a sap eye
  const R0 = BELT[1] + .011, bm = (u, v, h) => bR(u / R0, v, .0109 + h), disc = (r, ry, nn) => Array.from({ length: nn }, (_, i) => { const a = i / nn * TAU; return [Math.cos(a) * r, BELT_Y + Math.sin(a) * ry]; });
  m.plate(disc(.03, .026, m.keep(0) ? 22 : 12), bm, { t: .0055, bevel: .0022, slot: RIDGE, skin: BELT_W, round: 0, inner: 1, dome: .0018, crease: 46 });
  m.plate(disc(.009, .0078, 12), (u, v, h) => bm(u, v, .0055 + .0018 + .0002 + h), { t: .0013, bevel: .0005, slot: S.GLOW, skin: BELT_W, round: 0, inner: 0, dome: .0007, crease: 50, noEdge: true });
  if (m.keep(1)) m.tube([...disc(.0205, .0178, 24), disc(.0205, .0178, 24)[0]].map(([u, v]) => bm(u, v, .0055 + .0013)), .0013, { slot: S.METAL, skin: BELT_W, sides: 4, n: 28, cap: false });
  // carved wooden toggles through cord loops on the hips
  if (m.keep(0)) for (const a of [-1.08, -.62, .62, 1.08]) {
    const p = bR(a, .996, .0108), q = bR(a, .996, .03), nn = norm([q[0] - p[0], q[1] - p[1], q[2] - p[2]]), M = faceTo(p, nn, [0, 1, 0]);
    m.revolve([[.0035, -.019], [.0052, -.016], [.0058, -.008], [.0058, .008], [.0052, .016], [.0035, .019]], { sides: m.keep(0) ? 10 : 6, slot: RIDGE, skin: BELT_W, m: M.clone().multiply(T(0, .0062, -.004, 0, 0, Math.PI / 2)), crease: 50, capA: true, capB: true });
    if (m.keep(1)) { const w = (x, y, z) => { const e = M.elements; return [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]]; };
      cord(m, [w(-.004, .0012, .02), w(-.003, .0075, .009), w(0, .0136, -.004), w(.003, .0075, .009), w(.004, .0012, .02)], .0013, BELT_W, S.CLOTH2, { cap: true }); }
  }
}

// ---------------------------------------------------------------- the split tabard: strips of woven fibre front and back, each carried by its thigh
// The waist ring (under the belt) turns into a ring round each thigh; a strip lies on it from the waist to mid-thigh. Its weights are the
// trouser's as the trouser is built: the trouser's rings at 0.85, 0.93 and 0.985 m carry their own weights and the cloth between them follows
// those rings in a straight line, so the strip takes the same weights read along the same straight lines (the smooth curve of the bone blend
// would bend it under the trouser at the hip's fold). The strips keep clear of the crotch and of the side of the hip. A slab with a real
// thickness, weft ridges across it, a leather binding at the hem.
const TW = [.184, .14, .136], TT0 = .985, T93 = .93;
const TS = tab([[.64, .1, .118, .112], [.7, .099, .115, .109], [.76, .095, .114, .108], [.82, .086, .125, .116], [.88, .07, .143, .126], [.93, .045, .166, .133], [.962, .022, .179, .138], [TT0, 0, TW[0], TW[1]]]);
const tHem = u => .7 + (u < .5 ? .0 : -.012) + .012 * Math.sin(u * 23);
function tabPt(s, u, v, off) { return tabPtY(s, u, lerp(TT0, tHem(u), v), off); }
function tabPtY(s, u, y, off) {
  const r = TS(y), t = clamp(r[1] / .1, 0, 1), e = Math.min(.82 * t, Math.asin(clamp((r[1] - .003) / r[2], 0, 1))), g = .035 * sstep(.975, .93, y), b = lerp(-e + g, Math.PI + e - g, u), rz = (Math.cos(b) > 0 ? r[3] : r[3] * .97) + off;
  return [s * (r[1] + (r[2] + off) * Math.sin(b)), y, .004 - rz * Math.cos(b)];
}
const W93 = sstep(.925, .975, .93);
const tabSkin = s => { const TH = s < 0 ? B.THL : B.THR, BW = BELT_W(); return (x, y) => { if (y >= .9845) return BW; const p = y <= .85 ? 0 : y < .9305 ? W93 * Math.max(0, y - .85) / .08 : lerp(W93, 1, (y - .93) / .055); return p <= .001 ? [TH, 1] : p >= .999 ? [B.PEL, 1] : [TH, 1 - p, B.PEL, p]; }; };
const STRIPS = [[.05, .15], [.175, .27], [.73, .825], [.85, .95]];
function tabard(m) {
  const nv = m.lod === 0 ? 18 : m.lod === 1 ? 6 : 3, nu = m.lod === 0 ? 4 : m.lod === 1 ? 2 : 1, th = .0026, base = .0008;
  for (const s of [-1, 1]) for (const [ua, ub] of STRIPS) {
    const tone = [1, .8, .9, .74][STRIPS.findIndex(q => q[0] === ua)] * (s > 0 ? 1 : .96), sk = tabSkin(s), weft = v => m.lod === 0 ? .0007 * Math.abs(Math.sin(v * Math.PI * 9)) ** .6 : 0;
    // section: outer face ua -> ub, inner face back; rounded edges
    const sec = []; for (let i = 0; i <= nu; i++) sec.push([lerp(ua + .004, ub - .004, i / nu), 1]); sec.push([ub, .5]); for (let i = nu; i >= 0; i--) sec.push([lerp(ua + .004, ub - .004, i / nu), 0]); sec.push([ua, .5]);
    const K = sec.length, V = [], Fc = [], Fl = [], hemJ = Math.round(nv * .92);
    for (let j = 0; j <= nv; j++) for (const [u, k] of sec) { const y = j === 0 ? TT0 : lerp(T93, tHem(u), (j - 1) / (nv - 1)), v = (TT0 - y) / (TT0 - .7), sw = .0018 * Math.sin(v * Math.PI * 2 + ua * 9) * v, lift = .0045 * sstep(.3, 0, v) + .0055 * Math.exp(-(((y - .945) / .03) ** 2)); V.push(tabPtY(s, u, y, base + lift + sw + k * (th + (k === 1 ? weft(v) : 0)))); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < K; i++) { const a = j * K + i, b = j * K + (i + 1) % K, c = a + K, d = b + K; (j >= hemJ ? Fl : Fc).push(a, b, c, b, d, c); }
    { const c = V.length; let x = 0, y = 0, z = 0; for (let i = 0; i < K; i++) { const p = V[nv * K + i]; x += p[0]; y += p[1]; z += p[2]; } V.push([x / K, y / K, z / K]); for (let i = 0; i < K; i++) Fl.push(c, nv * K + i, nv * K + (i + 1) % K); }
    const out = (x, y, z) => { const r = TS(y); return [x - s * r[1], 0, z - .004]; };
    m.surf(V, Fc, { slot: S.CLOTH2, skin: sk, crease: 60, out, ao: (x, y) => tone * (.72 + .28 * sstep(.72, .95, y)) });
    m.surf(V, Fl, { slot: S.RUBBER, skin: sk, crease: 60, out });
  }
}

// ---------------------------------------------------------------- shoulders: bark shingles with torn edges, laced together
const shCap = s => (u, v, h) => { const R = .088 + h, c = Math.cos(v), fl = 1 - .1 * sstep(.4, 1, v); return [s * (.2 + R * fl * Math.cos(u) * c + .004), 1.43 + R * Math.sin(v) * .96, R * 1.06 * Math.sin(u) * c]; };
// rows of shingles from the top: [raise, lower edge, upper edge]; each row a little under the one above (its covered top band without relief)
const LAME = [[.026, .36, u => 1.2 - .26 * (u / 1.05) ** 2], [.012, -.04, .46], [.002, -.44, .06]];
// in each row near: front, middle, back (the middle one over the other two: its sides lifted, theirs thin where it covers them)
const SHING = [[-1.05, -.28, 0], [-.42, .42, 1], [.28, 1.05, 2]];
const LT = .004, LD = .003;
/** A torn lower edge: a wander and a tongue or two hanging lower (row r, shingle k, side s). */
const tornLo = (base, r, k, s) => u => base + (r === 2 ? .035 : .055) * (vnoise(u * 7 + k * 2.3, r * 1.7 + s, 61) - .5) * 2 - (r === 2 ? .045 : .11) * Math.exp(-(((u - (k - 1) * .66 - .12 * s) / .12) ** 2)) - (r === 2 ? .02 : .07) * Math.exp(-(((u - (k - 1) * .66 + .3) / .08) ** 2));
/** The pauldron's weights: the arm's, with less of the chest at the top than the sleeve (the shingles move as one: none slides through the next). */
const paulSkin = s => { const U = s < 0 ? B.UAL : B.UAR; return (x, y) => { const c = .3 * sstep(1.4, 1.52, y); return c > .004 ? [U, 1 - c, B.CHE, c] : [U, 1]; }; };
/** The top of the shoulder cap in angles that have no pole there: u front (-) to back (+), v from the neck side (-) over the top to the outside (+). */
const shTop = s => (u, v, h) => { const R = .088 + h, d = [Math.sin(v) * Math.cos(u), Math.cos(v) * Math.cos(u), Math.sin(u)]; return [s * (.2 + R * .9 * d[0] + .004), 1.43 + R * d[1] * .96, R * 1.06 * d[2]]; };
const pauldron = s => m => {
  {
    const cap = shCap(s), ask = paulSkin(s);
    LAME.forEach(([dh, lo, hi], r) => {
      const common = { t: LT, depth: LD, res: 1.12, skin: ask, out: () => [s, .3, 0], skirt: .001, coverHi: r ? .02 : 0, moss: r === 2 ? (uN, vN) => .8 * sstep(.5, 0, vN) : null, lichen: .65, round: .25 };
      if (!m.keep(0)) { barkPlate(m, (u, v, h) => cap(u, v, dh + h), -1.05, 1.05, tornLo(lo, r, 1, s), hi, { ...common, seed: 31 + r + (s > 0 ? 5 : 0) }); return; }
      for (const [ua, ub, k] of SHING) {
        const lift = k === 1 ? u => .0042 * sstep(.27, .4, Math.abs(u)) : () => 0;
        barkPlate(m, (u, v, h) => cap(u, v, dh + lift(u) + h), ua, ub, tornLo(lo, r, k, s), hi, { ...common, seed: 31 + r * 3 + k + (s > 0 ? 9 : 0), coverU: k === 0 ? [0, .014] : k === 2 ? [.014, 0] : [0, 0] });
      }
    });
    // a shingle over the top of the shoulder from the neck side, its outer edge under the top row
    if (m.keep(1)) barkPlate(m, (u, v, h) => shTop(s)(u, v, .0115 + h), -.78, .78, u => -.5 + .04 * (vnoise(u * 5, 7 + s, 63) - .5), .52, { t: LT, depth: LD * .8, seed: 37 + (s > 0 ? 5 : 0), skin: ask, out: () => [0, 1, 0], skirt: .001, coverHi: .02, lichen: .5, round: .45 });
    // the shingles laced together at front and back: a cord down over each row, through a ring on each
    if (m.keep(1)) for (const u of [-.66, .66]) {
      const H0 = LAME[0][0] + LT + LD * DK + .0016, H1 = LAME[1][0] + LT + LD * DK + .0016, H2 = LAME[2][0] + LT + LD * DK + .0016;
      cord(m, [cap(u, .62, H0), cap(u, .42, H0), cap(u, .3, H1 + .001), cap(u, .12, H1), cap(u, -.04, H1), cap(u, -.13, H2 + .001), cap(u, -.26, H2)], LACE_R, ask, S.TEAM, { cap: true });
      if (m.keep(0)) for (const [v, hh] of [[.62, H0 - .0018], [.12, H1 - .0018], [-.26, H2 - .0018]]) { const p = cap(u, v, hh), q = cap(u, v, hh + .01); ring(m, p, [q[0] - p[0], q[1] - p[1], q[2] - p[2]], RING_R, RING_W, ask); }
    }
  }
};

// ---------------------------------------------------------------- arms: a stitched leather panel, a bark shingle bound with cord, the armlet; burl elbows; bracers
const vbR = y => lerp(.0585, .0685, (y - .93) / .17);
/** The bracer's top edge: cut low at the front (the elbow's fold), high behind. */
const BR_HI = u => 1.068 - .042 * sstep(-.1, .85, Math.sin(u));
const vb = (s, u, y, h) => { const R = vbR(y) + h; return [s * .2 + s * R * Math.cos(u), y, -R * 1.05 * Math.sin(u)]; };
const PANEL_Y = [1.322, 1.372], SH_Y = [1.206, 1.27];
function upperArms(m) {
  for (const s of [-1, 1]) {
    const U = s < 0 ? B.UAL : B.UAR, A = armSurf(m, s), ao0 = s * Math.PI / 2, aOut = (px, py, pz) => [px - armCx(s, py), 0, pz];
    // a leather panel over the outside of the upper arm, stitched round (the stitches up close)
    if (m.keep(1)) panel(m, (a, y, h) => A(a, y, .0011 + h), ao0 - 1.25, ao0 + 1.25, PANEL_Y[0], PANEL_Y[1], { t: .0017, nu: m.seg(16, 5), nv: 2, slot: S.RUBBER, skin: U, out: aOut, edge: .12, round: .35, dome: .0005, crease: 48 });
    // armlet: a leather band round the outside of the upper arm (open on the body side: the arm swings past the jerkin), the side's cord over it
    panel(m, (u, y, h) => { const R = .0705 + h; return [s * .2 + s * R * Math.cos(u), y, -R * 1.04 * Math.sin(u)]; }, -1.8, 1.8, 1.284, 1.316, { t: .0034, nu: m.seg(14, 5), nv: 2, slot: S.RUBBER, skin: U, out: aOut, edge: .12, round: .2, dome: .0006, crease: 48 });
    if (m.keep(1)) for (const y of [1.293, 1.307]) cord(m, Array.from({ length: 13 }, (_, i) => { const u = lerp(-1.66, 1.66, i / 12), R = .0705 + .0034 + .0006 + LACE_R * .8; return [s * .2 + s * R * Math.cos(u), y, -R * 1.04 * Math.sin(u)]; }), LACE_R * .9, U, S.TEAM);
    // a bark shingle on the outside of the upper arm under the armlet, bound with two cords
    const st = .0026, sT = .0032, sD = .0024;
    barkPlate(m, (a, y, h) => A(a, y, st + h), Math.min(ao0 - s * .62, ao0 + s * 1.15), Math.max(ao0 - s * .62, ao0 + s * 1.15), u => SH_Y[0] + .008 * (vnoise(u * 9, 1, 71 + s) - .5) * 2 - .011 * Math.exp(-(((u - ao0 - s * .3) / .28) ** 2)) + .006 * sstep(.5, 1.1, Math.abs(u - ao0 - s * .26)), u => SH_Y[1] + .005 * Math.sin(u * 5 + s) + .004 * (vnoise(u * 7, 4, 72 + s) - .5) * 2 - .006 * sstep(.6, 1.1, Math.abs(u - ao0 - s * .26)), { t: sT, depth: sD, seed: 81 + s, skin: armSkinOf(s, m.lod), out: aOut, lichen: .5, round: .8, dome: .001 });
    if (m.keep(1)) for (const y of [1.217, 1.259]) cord(m, Array.from({ length: 13 }, (_, i) => { const a = lerp(ao0 - s * .54, ao0 + s * 1.05, i / 12); return A(a, y + .002 * Math.sin(i * .8 + s), st + sT + sD * DK + LACE_R + .0005); }), LACE_R, armSkinOf(s, m.lod), S.CLOTH2);
    // elbow: a burl shell over the point of the elbow, weighted like the sleeve under it (it bends with the elbow)
    if (m.keep(1)) burlShell(m, (a, y, h) => A(a, y, .0022 + h), Math.PI, 1.16, .62, .042, { t: .0026, depth: .0012, dome: .0042, seed: 23 + s, skin: armSkinOf(s, m.lod), out: aOut });
  }
}
const bracer = s => m => {
  {
    const F = s < 0 ? B.FAL : B.FAR, aOut = (px, py, pz) => [px - s * .2, 0, pz];
    // bark round the forearm (open on the palm side), a crack of sap wandering down its outer face; cord bands at each end
    const bt = .0042, bd = .0032;
    barkPlate(m, (u, y, h) => vb(s, u, y, .0012 + h), -2.72, 2.72, .936, BR_HI, { t: bt, depth: bd, seed: 41 + s, skin: F, out: aOut, lichen: .4, sap: [[[.5, .06], [.53, .36], [.47, .66], [.51, .93]]], scar: [[.3, .55, .02]], moss: (uN, vN) => .55 * sstep(.35, 0, vN) * sstep(.25, .45, Math.abs(uN - .5)) });
    for (const y of m.lod === 2 ? [] : [.956, 0]) cord(m, Array.from({ length: 15 }, (_, i) => { const u = lerp(-2.6, 2.6, i / 14); return vb(s, u, (y || BR_HI(u) - .02) + .0035 * Math.sin(i * .9), .0012 + bt + bd * DK + LACE_R + .0004); }), LACE_R, F, S.CLOTH2);
    if (m.keep(0)) for (const y of [.9565, 0]) for (const u of [-2.62, 2.62]) { const yy = y || BR_HI(u) - .0195, p = vb(s, u, yy, .0012 + bt + .0004), q = vb(s, u, yy, .02); ring(m, p, [q[0] - p[0], q[1] - p[1], q[2] - p[2]], RING_R * .9, RING_W, F); }
  }
};

// ---------------------------------------------------------------- legs: burl knee shells, wrapped shins
const legAt = (s, u, y, r) => [s * .1 + r * Math.sin(u), y, .004 - r * 1.08 * Math.cos(u)];
const W_Y0 = .287, W_Y1 = .438, W_W = .021, W_P = .0232;
const LEG_RINGS = [.13, .18, .24, .28, .31, .345, .4, .47, .52, .57, .65, .75, .79, .85, .93, .985, 1.035];
/** Piecewise-linear share of weight f(y) between the rings ys (the value a face of the suit takes between two of its rings). */
const plShare = (ys, f) => { const K = ys.map(f); return y => { if (y <= ys[0]) return K[0]; for (let i = 1; i < ys.length; i++) if (y <= ys[i]) return lerp(K[i - 1], K[i], (y - ys[i - 1]) / (ys[i] - ys[i - 1])); return K[K.length - 1]; }; };
const legSkinOf = (s, lod = 0) => { const TH = s < 0 ? B.THL : B.THR, SH = s < 0 ? B.SHL : B.SHR, R = lod === 2 ? LEG_RINGS.filter((_, i) => (LEG_RINGS.length - 1 - i) % 2 === 0) : LEG_RINGS, k = plShare(R, y => sstep(.455, .555, y));
  return (x, y) => { const w = k(y); return w <= .001 ? [SH, 1] : w >= .999 ? [TH, 1] : [SH, 1 - w, TH, w]; }; };
const ARM_RINGS = ARM_ROWS.map(r => r[0]).reverse();
const armSkinOf = (s, lod = 0) => { const U = s < 0 ? B.UAL : B.UAR, F = s < 0 ? B.FAL : B.FAR, R0 = ARM_ROWS.filter((_, i) => lod !== 2 || i % 2 === 0 || i === ARM_ROWS.length - 1).map(r => r[0]).reverse(), k = plShare(R0, y => sstep(1.105, 1.205, y));
  return (x, y) => { const w = k(y); return w <= .001 ? [F, 1] : w >= .999 ? [U, 1] : [F, 1 - w, U, w]; }; };
function legs(m) {
  for (const s of [-1, 1]) {
    const SH = s < 0 ? B.SHL : B.SHR, TH = s < 0 ? B.THL : B.THR, x = s * .1, out = (px, py, pz) => [px - x, 0, pz - .004], L = legSurf(m, s);
    // the knee: a burl shell over the trouser with the trouser's own weights (it bends with the knee), a leather lame above it
    if (m.keep(1)) panel(m, (u, y, h) => L(u, y, .0026 + h), -.85, .85, .6, .626, { t: .0036, nu: m.seg(10, 3), nv: 2, slot: S.RUBBER, skin: TH, out, edge: .15, round: .45 });
    burlShell(m, (u, y, h) => L(u, y, .0024 + h), 0, .532, .66, .058, { t: .0026, depth: .0013, dome: .0052, seed: 17 + s, skin: legSkinOf(s, m.lod), out });
    // the shins wrapped in fibre: a band wound from the boot to below the knee, turn by turn (each turn beside the last, never through it)
    const turns = Math.round((W_Y1 - W_Y0) / W_P), N2 = m.lod === 0 ? turns * 13 : m.lod === 1 ? turns * 7 : turns * 4, path = [];
    for (let i = 0; i <= N2; i++) { const t = i / N2, a = t * turns * TAU * s - s * .6, y = lerp(W_Y0, W_Y1, t), R = LEGR(y) * (1 + legAnat(s, a, y)) + .006; path.push(legAt(s, a, y, R)); }
    strapAlong(m, path, W_W, .0024, out, { slot: S.CLOTH2, skin: SH, n: N2 + 1, ao: .85 });
  }
}

// ---------------------------------------------------------------- the carved wooden helm: bark crown and knot, cheek plates, a grained face plate, heavy brow
const H = B.HEA;
const hOff = (lon, lat) => .0165 + .0025 * sstep(.4, 1.3, lat) - .004 * sstep(.95, 1.45, lat) + .01 * sstep(-.6, -.86, lat) * sstep(1.3, 2.4, Math.abs(lon));
/** Carving of the face: deep eye sockets, cheekbones, a slight chin. */
const carve = (lon, lat) => { const fr = Math.max(0, Math.cos(lon)), al = Math.abs(lon); if (!fr) return 0; return fr * (-.0074 * Math.exp(-(((al - .37) / .17) ** 2) - (((lat - .075) / .09) ** 2)) + .003 * Math.exp(-(((al - .66) / .2) ** 2) - (((lat + .17) / .12) ** 2)) + .002 * Math.exp(-((lon / .3) ** 2) - (((lat + .84) / .1) ** 2))); };
/** The shared head's mouth, lips, nose wings and folds (outfit-kit.js faceRelief, broad face): taken out of the helm's face, which is carved
 *  wood (sockets, brow, cheekbones and chin stay), so no mouth or lips show in it. */
const gq = (v, c, w) => Math.exp(-(((v - c) / w) ** 2));
const lipsNose = (lon, lat) => { if (lat > -.05 || lat < -.95 || Math.cos(lon) <= 0) return 0; const al = Math.abs(lon), fr = Math.max(0, Math.cos(lon)), k = Math.min(1, Math.max(0, (-.3 - lat) / .27)), fl = .15 + .15 * k, nz = 1.2, lp = 1.15;
  return fr * (-.0028 * gq(al, fl + .015, .03) * gq(lat, -.43, .12) + .0015 * gq(al, fl + .07, .05) * gq(lat, -.42, .12) + .0042 * nz * gq(lat, -.31, .05) * gq(al, .13 * nz, .055) + .0048 * lp * gq(lat, -.46, .04) * gq(lon, 0, .27)
    - .0012 * gq(lon, 0, .03) * gq(lat, -.42, .035) - .003 * gq(lat, -.528, .022) * gq(lon, 0, .28) + .0058 * lp * gq(lat, -.59, .04) * gq(lon, 0, .24) - .003 * gq(lat, -.665, .04) * gq(lon, 0, .26)); };
const hp0 = (lon, lat, off = 0) => skullPt(lon, lat, hOff(lon, lat) + carve(lon, lat) - lipsNose(lon, lat) + off, 0);
const hLo = lon => lerp(-1.02, -.84, sstep(1.2, 2.4, Math.abs(lon)));
/** Normal of the helm (finite differences), pointing out. */
const hN = (lon, lat) => { const p = hp0(lon, lat), a = hp0(lon + .002, lat), b = hp0(lon, lat + .002), u = [a[0] - p[0], a[1] - p[1], a[2] - p[2]], v = [b[0] - p[0], b[1] - p[1], b[2] - p[2]], n = norm([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]), o = outHead(...p); return n[0] * o[0] + n[1] * o[1] + n[2] * o[2] < 0 ? [-n[0], -n[1], -n[2]] : n; };
/** A map lying on the helm (smooth shell, no grooves): (lon, lat) offset by h along its normal. */
const hm = (lon, lat, h) => { const p = hp0(lon, lat), n = hN(lon, lat); return [p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h]; };
const latOf = y => Math.asin(clamp((y - HEAD_C[1]) / HEAD_R[1], -1, 1));
// grain: grooves down the head that part round the eye sockets (wood grain round a knot): a groove at Lw is pushed away
// from each knot's middle, more near it, nothing far from it (a monotonic push: no groove crosses the next)
const KNOTS = [[-.385, .075, .34, .3, 1.25], [.385, .075, .34, .3, 1.25]];       // lon, lat, spread, height, strength
const grainLon = (Lw, lat) => { let lon = Lw - .05 * Math.sin(lat * 2.6 + 2 * Lw) - .03 * Math.sin(lat * 5.3 + Lw * 5); for (const [lk, bk, sg, rh, a] of KNOTS) { const dx = Lw - lk; lon += a * dx * Math.exp(-((dx / sg) ** 2) - (((lat - bk) / rh) ** 2)); } return lon; };
const grooveD = (lon, lat) => lerp(.0024, .001, Math.max(0, Math.cos(lon)) ** 2 * sstep(.6, .25, lat));
const wl = l => l > Math.PI ? l - TAU : l < -Math.PI ? l + TAU : l;
// The pieces' outlines on the helm (lon, lat): the face plate's half width at a latitude; the front plate's lower edge (under the brow, then
// above the cheek plates); where the crown pieces end under the knot. Between two pieces a seam of 2 to 4 mm shows the dark shell under them.
const FWT = tab([[-.96, .3], [-.72, .42], [-.42, .56], [-.15, .67], [.075, .8], [.235, .9]]), FW = lat => FWT(lat)[1];
const FACE_LO = -.96, FACE_HI = .235, CHEEK_B = 1.3, CROWN_F = 1.32, CROWN_B = 1.38, CROWN_TOP = 1.45, HB0 = .0004;
const crownLo = u => lerp(.262, .274, sstep(.86, 1, Math.abs(u)));
/** A point over the top of the helm: (x, y) on the plane over the crown (x to the right, y forward), h out from the helm. */
const capPt = (x, y, h) => { const lon = Math.atan2(x, y), lat = Math.atan2(1, Math.hypot(x, y)), p = hp0(lon, lat), o = norm(outHead(...p)); return [p[0] + o[0] * h, p[1] + o[1] * h, p[2] + o[2] * h]; };
function helmBase(m) {
  const lod = m.lod;
  // the dark shell under every piece: it shows in the seams between them (each piece reads by its own edge) and on the floor of the face's grain
  m.grid(lod === 0 ? 48 : lod === 1 ? 24 : 12, lod === 0 ? 24 : lod === 1 ? 10 : 5, (u, v) => { const lon = -Math.PI + u * TAU; return hp0(lon, lerp(hLo(lon) + .004, 1.5707, v), -.00095); }, { wrapU: true, skin: H, slot: S.RUBBER, crease: 80, out: outHead, ao: .5, noEdge: true });
  // the lower rim: a carved roll
  m.tube(Array.from({ length: 49 }, (_, i) => { const lon = i / 48 * TAU - Math.PI; return hm(lon, hLo(lon) + .012, -.0006); }), .0038, { slot: RIDGE, skin: H, sides: m.keep(1) ? 6 : 3, n: m.seg(64, 16), cap: false, crease: 80 });
}
const CROWN_O = { floorSlot: S.RUBBER, t: .0025, depth: .0034, skin: H, out: outHead, round: .35, res: .9, lent: .95, lentL: 1.5, coverHi: .04, edge: .003 }, crownMap = (u, v, h) => hm(wl(u), v, HB0 + h);
function helmCrown(m) {
  // two plates of the bark (the chest's fissure network, its grain running up the head) meet over the crown under a knot; lenticels and branch
  // scars on them (dark in every colourway), lichen, a crack of sap each, moss low on the back
  barkPlate(m, crownMap, -CROWN_F, CROWN_F, crownLo, CROWN_TOP, { ...CROWN_O, seed: 41, coverLo: .006, lichen: .45, sap: [[[.36, .1], [.33, .42], [.39, .72]]], scar: [[.72, .5, .022], [.18, .62, .018]] });
}
const BACK_O = { ...CROWN_O, lichen: .5, moss: (uN, vN) => .5 * sstep(.3, 0, vN) }, BACK_G = .024;
const helmBack = s => m => {
  if (s < 0) barkPlate(m, crownMap, CROWN_B, Math.PI - BACK_G, u => hLo(wl(u)) + .055, CROWN_TOP, { ...BACK_O, seed: 43, sap: [[[.7, .2], [.76, .48], [.7, .72]]], scar: [[.4, .45, .024], [.62, .76, .02]], curl: [[.25, .3, .012, .01]] });
  else barkPlate(m, crownMap, Math.PI + BACK_G, TAU - CROWN_B, u => hLo(wl(u)) + .055, CROWN_TOP, { ...BACK_O, seed: 47, scar: [[.62, .4, .022]] });
  if (s < 0) return;
  // the knot at the crown, its grain swirling round it (the bark smooths out round it); the twigs rise from it
  burlShell(m, (x, y, h) => capPt(x, y, .0038 + h), 0, 0, .28, .28, { t: .003, depth: .0016, dome: .0045, seed: 29, skin: H, out: outHead, skirt: .0045 });
};
function helmCheeks(m) {
  // a cheek plate each side, from the face plate's edge back to the ear and down to the jaw: its grain runs back along the jaw
  for (const s of [-1, 1]) barkPlate(m, (u, v, h) => hm(s * v, u, HB0 + .0004 + h), FACE_LO, FACE_HI, u => FW(u) + .05, u => CHEEK_B - .06 * sstep(-.5, -.95, u) + .02 * Math.sin(u * 5 + s), { floorSlot: S.RUBBER, t: .0025, depth: .003, seed: 51 + s, skin: H, out: outHead, round: .55, res: .8, across: true, cellY: .8, lichen: .35, lent: .8, lentL: 1.3, edge: .003, scar: s > 0 ? [[.55, .55, .022]] : [[.35, .45, .02]], moss: (uN) => .35 * sstep(.25, 0, uN) });
}
// the face plate's grain: grooves from the brow to the chin; across the plate (f -1 .. 1) they part round the sockets (wood grain round a knot)
// and close in where the plate narrows to the chin
const gmap = (f, lat) => { const F = FW(lat), a = grainLon(-F, lat), b = grainLon(F, lat); return -F + 2 * F * (grainLon(f * F, lat) - a) / (b - a); };
const FACE_JG = g => .3 * (hash(g, 77) - .5);
function helmFace(m) {
  const lod = m.lod, NG = lod === 0 ? 18 : lod === 1 ? 9 : 0, COL = lod === 0 ? [[0, 0], [.11, -1], [.25, -1], [.36, 0], [.68, .3]] : [[0, 0], [.2, -1], [.4, 0]];
  const fOf = q => -.955 + 1.91 * q / Math.max(1, NG);
  // columns: the rolled edges, then each groove (two lips, the bottom, the land); [f, depth, groove, edge drop]
  const cols = [[-1, 0, 0, 1], [-.985, 0, 0, .5]];
  if (NG) { for (let g = 0; g < NG; g++) for (const [f, d] of COL) cols.push([fOf(g + FACE_JG(g) + f), d, g, 0]); } else for (let i = 0; i <= 8; i++) cols.push([-.955 + 1.91 * i / 8, 0, 0, 0]);
  cols.push([.985, 0, 0, .5], [1, 0, 0, 1]);
  const nv = lod === 0 ? 34 : lod === 1 ? 13 : 6, NC = cols.length, V = [], F = [];
  for (let j = 0; j <= nv; j++) {
    const lat = lerp(FACE_LO, FACE_HI, j / nv), rowE = j === 0 || j === nv ? 1 : j === 1 || j === nv - 1 ? .5 : 0, fade = sstep(.26, .5, FW(lat));
    for (const [f, d, g, e] of cols) {
      const lon = gmap(f, lat), cut = sstep(.4, .6, vnoise(g * 3.1, j / nv * 9 + (g & 1) * .5, 73)) * fade, ee = Math.max(e, rowE);
      V.push(hp0(lon, lat, ee ? -.0016 * ee : d < 0 ? d * grooveD(lon, lat) * (.2 + .8 * cut) * fade : d * .00035));
    }
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < NC - 1; i++) { const a = j * NC + i, b = a + 1, c = a + NC, d = c + 1; F.push(a, b, c, b, d, c); }
  m.surf(V, F, { slot: RIDGE, skin: H, crease: lod === 2 ? 50 : 40, out: outHead, ao: (x, y) => .74 + .26 * sstep(1.56, 1.7, y) });
  // lenticels on the lands (near only): short dark lenses across the grain, none in the sockets' stain
  if (lod === 0) { const LV = [], LF = [];
    for (let k = 0; k < 120 && LF.length < 30 * 24; k++) {
      const g = Math.min(NG - 2, Math.floor(hash(k, 311) * NG)), lat = lerp(-.8, .02, hash(k, 312)), fc = fOf(g + FACE_JG(g) + .68), lon = gmap(fc, lat);
      if (((Math.abs(lon) - EYE[0]) / .4) ** 2 + ((lat - EYE[1]) / .21) ** 2 < 1 || 1 + FACE_JG(g + 1) - FACE_JG(g) < .9 || lat > -.1 && Math.abs(lon) < .14) continue;
      const hh = .0045 + .002 * hash(k, 313), n0 = LV.length;
      for (let i = 0; i < 5; i++) { const fi = i / 2 - 1, w = hh * Math.sqrt(Math.max(0, 1 - fi * fi)), ln = gmap(fc + fi * .17 * 1.91 / NG, lat); for (const sg of [-1, 0, 1]) LV.push(hm(ln, lat + sg * w, sg ? .0005 : .0007)); }
      for (let i = 0; i < 4; i++) for (let c = 0; c < 2; c++) { const a = n0 + i * 3 + c, b = a + 3; LF.push(a, b, a + 1, b, b + 1, a + 1); }
    }
    if (LF.length) m.surf(LV, LF, { slot: S.RUBBER, skin: H, crease: 80, out: outHead, ao: .55, noEdge: true });
  }
}
const BROW_LO = u => .17 + .04 * (Math.abs(u) / .86) ** 2 - .05 * Math.exp(-((u / .1) ** 2)), BROW_HI = u => .29 + .012 * Math.cos(u * 2) - .03 * (Math.abs(u) / .86) ** 3;
const EYE = [.385, .075], BROW_B = .0034;
function helmBrow(m) {
  const lod = m.lod;
  // the heavy brow, its grain along it: a ledge standing well out of the face over the sockets (they sit in its shadow)
  barkPlate(m, (u, v, h) => hm(u, v, BROW_B + h), -.9, .9, u => BROW_LO(u) + .012 * (vnoise(u * 6, 2, 93) - .5), u => BROW_HI(u) + .01 * (vnoise(u * 5, 5, 94) - .5), { floorSlot: S.RUBBER, t: .0048, depth: .0026, res: lod ? 1.4 : .8, across: true, seed: 95, skin: H, out: outHead, dome: .0034, round: .5, lichen: 0, lent: 0, edge: .003, skirt: BROW_B + .001 });
  // eyes: a dark stain filling each socket (in every colourway), a slit of sap deep in it
  for (const s of [-1, 1]) {
    const e0 = [s * EYE[0], EYE[1]], alm = (sx, sy, n, jt) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU, c = Math.cos(a), sn = Math.sin(a), jj = jt ? 1 + jt * (vnoise(c * 1.5 + 3, sn * 1.5 + s * 4, 91) - .5) : 1; return [e0[0] + s * sx * c * (1 + .18 * (s * c > 0 ? 1 : 0)) * jj, e0[1] + sy * sn * (1 - .25 * Math.abs(c)) * jj - .018 * c]; });
    m.plate(alm(.27, .15, lod === 0 ? 20 : 10, .36), (u, v, h) => hm(u, v, .0016 + h), { t: .0009, bevel: .0004, slot: S.VISOR, skin: H, round: 0, inner: lod === 0 ? 2 : 1, dome: .0003, crease: 50, noEdge: true, skirt: .0035 });
    m.plate(alm(.12, .021, 12, 0), (u, v, h) => hm(u, v, .0016 + .0009 + .0005 + .0002 + h), { t: .0008, bevel: .0003, slot: S.GLOW, skin: H, round: 0, inner: 0, dome: .0004, crease: 50, noEdge: true });
  }
  // the crest: twigs rising from the knot and the crown, swept back a little; the two side ones with a tine
  const TW5 = [[0, 1.46, .056, 0], [0, 1.2, .042, 0], [0, .98, .03, 0], [-.6, 1.3, .04, 1], [.6, 1.3, .04, -1]];
  for (const [lon, lat, len, fork] of TW5) {
    const p0 = hm(lon, lat, -.0015), n = hN(lon, lat), back = norm([lon * .2, .25, 1]), up = norm([n[0] + lon * .15, n[1] + .5, n[2]]);
    const side = norm([up[1] * back[2] - up[2] * back[1], up[2] * back[0] - up[0] * back[2], up[0] * back[1] - up[1] * back[0]]), kink = t => (m.keep(0) ? .0022 : 0) * Math.sin(t * 9 + lon * 7) * Math.sin(Math.PI * t);
    const pt = t => { const b = t ** 1.45, k = kink(t); return [p0[0] + up[0] * len * t * .92 + back[0] * len * b * .55 + side[0] * k, p0[1] + up[1] * len * t * .92 + back[1] * len * b * .55 - len * .14 * t * t + side[1] * k, p0[2] + up[2] * len * t * .92 + back[2] * len * b * .55 + side[2] * k]; };
    const path = Array.from({ length: m.keep(0) ? 9 : 4 }, (_, i) => pt(i / (m.keep(0) ? 8 : 3)));
    m.tube(path, t => .0046 * (1 - .8 * t) + .0006 + .0034 * Math.max(0, 1 - t / .16) ** 2 + (m.keep(0) ? .0005 * Math.max(0, Math.sin(t * 23 + lon * 5)) * (1 - t) : 0), { slot: RIDGE, skin: H, sides: m.keep(0) ? 7 : m.keep(1) ? 4 : 3, n: m.seg(16, 4), cap: true, crease: 70 });
    if (fork && m.keep(1)) { const q = pt(.5), sd = norm([fork * .9, .5, .3]); m.tube([q, [q[0] + sd[0] * .012, q[1] + sd[1] * .012, q[2] + sd[2] * .012], [q[0] + sd[0] * .02 + back[0] * .006, q[1] + sd[1] * .02, q[2] + sd[2] * .02 + back[2] * .006]], t => .0022 * (1 - .6 * t) + .0005, { slot: RIDGE, skin: H, sides: 4, n: 5, cap: true }); }
  }
}

// ---------------------------------------------------------------- close range: stitches, the tabard's fringe; boots and gloves
const kitDetail = m => { for (const s of [-1, 1]) { buildGloveDetail(m, s, { slotPalm: S.RUBBER }); buildBootDetail(m, s, { slotLace: S.CLOTH2 }); } };
function detail(m) {
  // the jerkin: stitched seams down the sides
  for (const s of [-1, 1]) stitchLine(m, Array.from({ length: 12 }, (_, i) => tP(s * 1.62, lerp(1.04, 1.4, i / 11), .0012)), { skin: shoulderSkin, n: 40, slot: S.CLOTH2, r: .0008 });
  // the tabard's fringe: the weft ends below the leather binding
  for (const s of [-1, 1]) for (const [ua, ub] of STRIPS) for (let i = 0; i < 6; i++) {
    const u = lerp(ua + .012, ub - .012, i / 5), p = tabPt(s, u, 1, .0018), q = [p[0] + (hash(i, ua * 100 | 0) - .5) * .003, p[1] - .011 - .005 * hash(i + 3, ub * 100 | 0), p[2] - .0012];
    m.tube([[p[0], p[1] + .004, p[2]], p, q], t => .0012 * (1 - .5 * t), { slot: S.CLOTH2, skin: tabSkin(s), sides: 3, n: 3, cap: true });
  }
}
function detail2(m) {
  // the belt: stitched edges; the armlets and the upper-arm panels: stitches
  for (const y of [1.031, .99]) stitchLine(m, Array.from({ length: 49 }, (_, i) => bR(i / 48 * TAU - Math.PI, y, .0108 + .0004)), { skin: BELT_SKIN, n: 140, slot: S.CLOTH2, r: .0007 });
  for (const s of [-1, 1]) {
    const U = s < 0 ? B.UAL : B.UAR, A = armSurf(m, s), ao0 = s * Math.PI / 2;
    for (const y of [1.288, 1.312]) stitchLine(m, Array.from({ length: 13 }, (_, i) => { const u = lerp(-1.7, 1.7, i / 12), R = .0705 + .0034 + .0002; return [s * .2 + s * R * Math.cos(u), y, -R * 1.04 * Math.sin(u)]; }), { skin: U, n: 40, slot: S.CLOTH2, r: .0006 });
    for (const y of [PANEL_Y[0] + .0042, PANEL_Y[1] - .0042]) stitchLine(m, Array.from({ length: 15 }, (_, i) => A(lerp(ao0 - 1.12, ao0 + 1.12, i / 14), y, .0011 + .0017 + .00025)), { skin: U, n: 46, slot: S.CLOTH2, r: .0006 });
  }
}
const DETAIL_PARTS = [kitDetail, detail, detail2];

// ---------------------------------------------------------------- assembly
const PARTS = [
  m => buildSuit(m, { slot: S.RUBBER, slotLegs: S.CLOTH, slotArms: S.RUBBER, folds: .55, blouse: false }),       // the jerkin's leather on the torso and sleeves: woven trousers
  m => { for (const s of [-1, 1]) buildBoot(m, s, { slot: S.RUBBER, slotToe: S.RUBBER, slotRand: S.RUBBER, slotSole: S.VISOR, slotMid: S.RUBBER, slotTongue: S.RUBBER, slotPanel: S.CLOTH2, slotWelt: S.CLOTH2 }); },
  m => { for (const s of [-1, 1]) buildGlove(m, s, { slot: S.RUBBER, slotKnuckle: RIDGE, slotBack: RIDGE, slotCuff: S.RUBBER, cuff: false }); },
  legs, tabard, jerkin, sash, belt, chestPlates(-1), chestPlates(1), bellyBands, backPlate(-1), backPlate(1), backBand, gorget, neck, lacing, pauldron(-1), pauldron(1), upperArms, bracer(-1), bracer(1), helmBase, helmCrown, helmBack(-1), helmBack(1), helmCheeks, helmFace, helmBrow,
];
const NAMES_P = ['suit', 'boots', 'gloves', 'legs', 'tabard', 'jerkin', 'sash', 'belt', 'chestL', 'chestR', 'bellyBands', 'backL', 'backR', 'backBand', 'gorget', 'neck', 'lacing', 'pauldronL', 'pauldronR', 'upperArms', 'bracerL', 'bracerR', 'helmBase', 'helmCrown', 'helmBackL', 'helmBackR', 'helmCheeks', 'helmFace', 'helmBrow'];
const SET = defineOutfitSet(OUTFIT_SETS, PARTS, DETAIL_PARTS, null, NAMES_P);
export const { outfitById, prepareOutfits, outfitTriangles, outfitDetailTriangles, outfitPartStats } = SET;
/** Build steps for the test tools (interpenetration check): the same lists the set is built from. */
export const TOOLING = { parts: PARTS, detailParts: DETAIL_PARTS, names: NAMES_P, detailNames: ['kitdetail', 'detail', 'detail2'], kit: ['suit', 'boots', 'gloves', 'kitdetail'] };

// ---------------------------------------------------------------- the sap breathes: a slow 7 s swell, a faint pulse as it wells up
export const sap = t => { const p = .5 + .5 * Math.sin(t * TAU / 7), w = Math.max(0, Math.sin(t * TAU / 11.3 + .8)) ** 18; return .55 + .38 * p * p + .2 * w; };
const lit = breathingLight(SET, t => ({ [S.GLOW]: sap(t) }), 'ecorce');
export function attachOutfit(soldier, id, opts = {}) { return lit(soldier, id, opts); }

// ---------------------------------------------------------------- first person: bark bracers bound with cord, a crack of sap; leather gloves
const SAP_U = .25;       // where the sap crack runs round the sleeve (its outer face, in view)
function sleevePainter(pal) {
  const rg = srgb(pal.plate2), fl = srgb(pal.plate), cd = srgb(pal.cloth2), mo = srgb(pal.accent), gl = srgb(pal.glow), cl = srgb(pal.cloth), rb = srgb(pal.metal), lt = srgb(pal.rubber), n1 = tileNoise(7, 8), n2 = tileNoise(13, 64), n3 = tileNoise(21, 16), tmp = [0, 0, 0];
  return (u, v, out) => {
    // braided cord bands at the wrist and below the elbow
    const band = (v0, v1) => v > v0 && v < v1;
    if (band(.02, .13) || band(.74, .84)) { const ph = ((u * 10 + v * 52) % 1 + 1) % 1, b = Math.abs(ph - .5) * 2, e = Math.min(Math.abs(v - .02), Math.abs(v - .13), Math.abs(v - .74), Math.abs(v - .84)); setc(out, cd, (.5 + .6 * (1 - b * b)) * (.9 + .2 * n2(u * 2, v * 2))); if (e < .007) setc(out, fl, 1.2); if (Math.abs(u - .1) < .012 && Math.abs(v - .075) < .02) setc(out, rb, 1.1); return; }
    if (v >= .84) { const q = .5 + .5 * Math.abs(Math.sin(u * TAU * 6 + v * 3)); setc(out, cl, (.72 + .28 * q) * (.88 + .18 * n3(u, v)) * 1.3); return; }
    // bark: the same fissure network as the third-person plates (cells stretched along the forearm, wrapping round it), lit rounded ridge tops,
    // the floor colour in the fissures; lichen and lenticels on the tops, moss low in the furrows near the wrist, the sap crack wandering down
    const px = u * .3 + .006 * (n1(u, v * 1.4) - .5), py = v * .14 + .008 * (n3(u, v * 1.2) - .5), d = borderDist(px, py, .025, .045, 9, 12), w = .0006 + .0014 * n2(u * .5, v * .7);
    const h = sstep(w, w + .0045, d) * (.88 + .12 * n2(u * 3, v * 2));
    mixc(fl, rg, .12 + .88 * h, tmp); setc(out, tmp, .62 + .45 * h);
    if (h > .85 && n2(u * 6 + .3, v * 4) > .82) mixc(out, n3(u * 4, v * 3) > .5 ? mo : cd, .85, out);
    else if (h > .9 && n2(u * 9 + .7, v * 11) > .86) mixc(out, lt, .8, out);
    if (h < .5 && v < .34 && n2(u * 2, v * 3) * sstep(.34, .16, v) > .42) mixc(out, mo, .6 * (1 - h), out);
    const su = SAP_U + .018 * Math.sin(v * 9 + 1) + .012 * (n1(.3, v * 2) - .5), du = Math.abs(((u - su) % 1 + 1.5) % 1 - .5);
    if (du < .005) setc(out, gl, 1.25); else if (du < .013) mixc(out, gl, .45 * (1 - (du - .005) / .008), out);
  };
}
function handKit(pal) {
  return (m, s) => {
    // a carved wooden guard over the knuckles
    knuckleGuard(m, (u, v, h) => [u * .045, .064 + v * .024 - .006 * u * u, -.0168 - h], [-.65, -.22, .22, .65], { slot: RIDGE, skin: 0, out: () => [0, 0, -1], t: .003, bump: .003, nu: 26 });
    // the back of the hand: a small bark plate laced on, a crack of sap across it
    const bm = planeMap([0, 0, -.0172], [1, 0, 0], [0, 1, 0], -1), pl = [[-.024, .012], [.024, .012], [.028, .03], [.02, .048], [-.02, .048], [-.028, .03]];
    m.plate(pl, bm, { t: .0034, bevel: .0014, slot: RIDGE, skin: 0, inner: 1, round: 1, dome: .0014 });
    m.plate([[-.0015, .019], [.0012, .024], [.0022, .031], [.001, .038], [-.0012, .043], [-.0022, .036], [-.0016, .027]], (x, y, h) => bm(x, y, .0034 + .0014 * .9 + .0001 + h), { t: .0007, bevel: .0002, slot: S.GLOW, skin: 0, inner: 0, round: 0 });
    for (const y of [.016, .045]) m.tube([bm(-.03, y, .0015), bm(-.018, y + .001, .0052), bm(0, y + .002, .0066), bm(.018, y + .001, .0052), bm(.03, y, .0015)], .0012, { slot: S.CLOTH2, skin: 0, sides: 4, n: 8 });
    // the wrist: the bark bracer's end over the glove's cuff, a braided cord round it, a bronze ring
    m.revolve([[.041, .004], [.0455, -.006], [.0495, -.03], [.0515, -.052], [.0495, -.056]], { sides: 22, slot: RIDGE, skin: 0, m: T(0, 0, .002, 0, 0, 0, 1, 1, .74), crease: 55, capA: false });
    m.revolve([[.0499, -.016], [.0516, -.0185], [.052, -.0215], [.0516, -.0245], [.0499, -.027]], { sides: 22, slot: S.CLOTH2, skin: 0, m: T(0, 0, .002, 0, 0, 0, 1.012, 1, .75), crease: 55 });
    m.revolve([[.0499, -.036], [.0516, -.0385], [.052, -.0415], [.0516, -.0445], [.0499, -.047]], { sides: 22, slot: S.CLOTH2, skin: 0, m: T(0, 0, .002, 0, 0, 0, 1.012, 1, .75), crease: 55 });
    m.tube(Array.from({ length: 13 }, (_, i) => { const a = i / 12 * TAU; return [-.03 + Math.cos(a) * .0055, -.032, -.0405 + Math.sin(a) * .0055]; }), .0011, { slot: S.METAL, skin: 0, sides: 4, n: 14, cap: false });
    void pal; void s;
  };
}
/** First-person sleeves and gloves of a colourway. */
export function fpArms(id) { const def = SET.outfitById(id); return def ? prestigeArms(def.id, def.palette, { paint: sleevePainter(def.palette), kit: handKit(def.palette), wave: sap, glow: 1.6 }) : null; }
void clamp; void mixc; void latOf;
