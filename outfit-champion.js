// outfit-champion.js — FRONT ZÉRO: CONNÉTABLE, the outfit of the living front's season-1 champion (id front-s1-champion).
// One player wears it: never sold, never in the weekly shop, never dealt to a bot, not unlocked by the test mode (cosmetics.js EXCLUSIVE_IDS,
// shop-ledger.js, bot-outfits-rules.js). Original design: the commander who won the war between VIGIE (teal, west) and FOURNAISE (orange, east),
// both sides' colours worn under his own black and gold. A close helmet with a crest, a lit eye slit, a gold laurel and the two sides' badges on its
// cheeks; a gorget with a jewel; a blackened plastron over a long field coat; layered pauldrons with gold bullion fringe and the two sides' enamel
// badges; a sash half teal, half orange carrying the order of the front; ribbon bars and medals; a long cape (cloth rig) lined half teal, half orange,
// gold-bordered, with campaign map fragments sewn on it; a map case and a wrist map; gauntlets; tall boots with knee plates. No real insignia, no text.
// Animated light: the eye slit and the jewels breathe (one colour per material per frame: no new program, no allocation).
// Public: OUTFIT_SETS, outfitById, prepareOutfits(yieldFn), attachOutfit(soldier, id, {team, lod}), fpArms(id), outfitTriangles, outfitPartStats.
import * as THREE from 'three';
import { BONE as B, BIND, HEAD_C, HEAD_R, SLOT as S, T, lerp, clamp, sstep, blend2, torsoSkin, armSkin, buildSuit, buildGlove, buildBoot, buildPouch, buildGloveDetail, buildBootDetail, mapAt, faceTo, screw, stitchLine, buckleAt, panel, beltRing, strapAlong, makeClothDef, clothSkin, defineOutfitSet, outfitMaterial } from './outfit-kit.js?v=rc10.19';

const TAU = Math.PI * 2;
const LANGS = ['fr', 'en', 'es', 'de', 'pt', 'it'];
const lang = () => { try { return (typeof document !== 'undefined' && document.documentElement && document.documentElement.lang) || 'fr'; } catch { return 'fr'; } };
const pick = a => a[Math.max(0, LANGS.indexOf(lang()))] || a[0];
/** Names in fr, en, es, de, pt, it. The shop and the wardrobe print "<name> <colorway>": both follow the game's language. */
export const NAMES = ['CONNÉTABLE', 'CONSTABLE', 'CONDESTABLE', 'KONNETABEL', 'CONDESTÁVEL', 'CONESTABILE'];
export const COLORWAYS = ['Champion S1', 'Champion S1', 'Campeón T1', 'Champion S1', 'Campeão T1', 'Campione S1'];

// cloth = field coat, cloth2 = cape, trousers and padding, plate = blackened steel, plate2 = map vellum, rubber = polished leather,
// metal = gold (and the gilded wear of every steel edge), accent = FOURNAISE orange, visor = VIGIE teal enamel, glow = the eye slit and the jewels
const pbr = { cloth: [.84, 0, 0, .85], cloth2: [.8, 0, 0, .6], plate: [.3, .58, 0, 0], plate2: [.86, 0, 0, .3], rubber: [.34, .05, 0, .12], metal: [.32, .88, .05, 0], accent: [.46, .1, .14, 0], visor: [.32, .3, .1, 0] };
export const OUTFIT_SETS = [
  { id: 'front-s1-champion', setId: 'front-s1', get name() { return pick(NAMES); }, get colorway() { return pick(COLORWAYS); }, names: NAMES, colorways: COLORWAYS,
    rarity: 'front', exclusive: true, source: 'front', season: 's1', price: null,
    palette: { pbr, cloth: 0x2d3850, cloth2: 0x1b1d23, plate: 0x26282d, plate2: 0x9c8962, rubber: 0x1b1512, metal: 0xcf9733, accent: 0xe6702a, glow: 0xffb04e, visor: 0x2cb796, rim: 0x6f7584, lift: .035, fpKit: 'plain', fpGlove: 0x231b16,
      pattern: { type: 5, scale: 17, strength: .16, a: 0x4c4a43, b: 0x121317 } } },
];

const flat = (x, y, z) => [x, 0, z];
const key = (x, y, z) => Math.round(x * 4e3) + '_' + Math.round(y * 4e3) + '_' + Math.round(z * 4e3);

// ---------------------------------------------------------------- the coat's section: [y, rx, rz front, rz back], a super-ellipse round the suit
const CT = [[.95, .192, .152, .147], [1.02, .182, .142, .138], [1.09, .172, .134, .13], [1.16, .18, .138, .134], [1.24, .194, .146, .14], [1.32, .205, .152, .144], [1.39, .206, .15, .142], [1.44, .188, .136, .13], [1.475, .152, .116, .108], [1.5, .12, .096, .09], [1.525, .1, .084, .08]];
const ctAt = y => { if (y <= CT[0][0]) return CT[0]; for (let i = 0; i < CT.length - 1; i++) { const a = CT[i], b = CT[i + 1]; if (y <= b[0]) { const t = (y - a[0]) / (b[0] - a[0]); return a.map((v, k) => lerp(v, b[k], t)); } } return CT[CT.length - 1]; };
/** A point on the coat: a = angle (0 front, + toward his right), y height, off outward. */
const ctP = (a, y, off = 0) => { const r = ctAt(y), s = Math.sin(a), c = Math.cos(a), p = 2 / 2.4; return [(r[1] + off) * Math.sign(s) * Math.abs(s) ** p, y, -((c > 0 ? r[2] : r[3]) + off) * Math.sign(c) * Math.abs(c) ** p]; };
/** Outline of a panel() laid with these bounds (same rounding), inset a little: gold rims follow it. */
function panelEdge(u0, u1, lo, hi, rc, n, inset = .985) {
  const L = typeof lo === 'function' ? lo : () => lo, H = typeof hi === 'function' ? hi : () => hi, p = rc > 0 ? lerp(14, 3.2, rc) : 40, out = [];
  for (let i = 0; i <= n; i++) {
    const th = i / n * TAU, c = Math.cos(th), s = Math.sin(th), k = inset / Math.pow(Math.abs(c) ** p + Math.abs(s) ** p, 1 / p), u = lerp(u0, u1, (c * k + 1) / 2);
    out.push([u, lerp(L(u), H(u), (s * k + 1) / 2)]);
  }
  return out;
}

// ---------------------------------------------------------------- laurel leaves (gold), on any surface map(u, v, h) in metres
const LEAF = [[-.5, 0], [-.2, .36], [.24, .38], [.5, 0], [.24, -.34], [-.2, -.32]];
function leaf(m, surf, uc, vc, ang, L, W, o = {}) {
  const c = Math.cos(ang), s = Math.sin(ang), pts = m.lod === 0 ? LEAF : [[-.5, 0], [.04, .42], [.5, 0], [.04, -.4]];
  m.plate(pts.map(p => [uc + (p[0] * L) * c - (p[1] * W) * s, vc + (p[0] * L) * s + (p[1] * W) * c]), surf, { t: o.t ?? .0017, bevel: .0008, slot: o.slot ?? S.METAL, skin: o.skin ?? 0, round: 0, crease: 70, inner: 0, out: o.out });
}
/** A sprig: leaves in pairs along a path given in surface units, pointing along it. */
function sprig(m, surf, path, L, W, o = {}) {
  const n = path.length;
  for (let i = 0; i < n; i++) {
    const p = path[i], q = path[Math.min(n - 1, i + 1)], r = path[Math.max(0, i - 1)], ang = Math.atan2(q[1] - r[1], q[0] - r[0]), k = 1 - .35 * i / n;
    for (const side of [-1, 1]) leaf(m, surf, p[0] + Math.cos(ang + side * 1.9) * W * .55, p[1] + Math.sin(ang + side * 1.9) * W * .55, ang + side * .62, L * k, W * k, o);
  }
}
/** A plane frame (faceTo) as a surface map: u along local X, v along local Z, h along the normal. */
const frameMap = M => { const e = M.elements; return (u, v, h) => [e[0] * u + e[4] * h + e[8] * v + e[12], e[1] * u + e[5] * h + e[9] * v + e[13], e[2] * u + e[6] * h + e[10] * v + e[14]]; };
const ngonPts = (n, r, ph = 0) => Array.from({ length: n }, (_, i) => [Math.cos(i / n * TAU + ph) * r, Math.sin(i / n * TAU + ph) * r]);
/** The order of the front: a gold disc, a laurel ring, the two sides' badges interlaced (teal hexagon, orange octagon) and a jewel. */
function order(m, M, R, skin, o = {}) {
  const fm = frameMap(M);
  m.revolve([[.0006, .0042], [R * .78, .0042], [R, .0018], [R * 1.02, -.002], [R * .97, -(o.skirt ?? .002)]], { sides: m.keep(1) ? 18 : 8, slot: S.METAL, skin, m: M, crease: 40 });       // o.skirt: the rim reaches down to the curved surface it sits on
  const hx = (M.elements[0] < 0 ? 1 : -1) * R * .2;       // his left (-x): VIGIE's teal hexagon
  if (m.keep(1)) {
    m.plate(ngonPts(6, R * .48, Math.PI / 6).map(p => [p[0] + hx, p[1]]), fm, { t: .0062, bevel: .0012, slot: S.VISOR, skin, round: 0, inner: 1, crease: 50 });
    m.plate(ngonPts(8, R * .46, Math.PI / 8).map(p => [p[0] - hx, p[1]]), fm, { t: .0068, bevel: .0012, slot: S.ACCENT, skin, round: 0, inner: 1, crease: 50 });
    m.ell([0, 0, 0], [R * .16, R * .16, R * .16], { slot: S.GLOW, skin, nu: 8, nv: 4, m: M.clone().multiply(T(0, .008, 0)) });
  }
  if (m.keep(0) && o.wreath !== false) { const n = 14; for (let i = 0; i < n; i++) { const a = i / n * TAU, side = i < n / 2 ? 1 : -1; leaf(m, (u, v, h) => fm(u, v, h + .0035), Math.cos(a) * R * .9, Math.sin(a) * R * .9, a + Math.PI / 2 * side + .5 * side, R * .42, R * .17, { skin }); } }
}

/** The order of the front PRINTED on a cloth surface surf(u, v, h): gold-thread ring and laurel, VIGIE's teal hexagon and FOURNAISE's orange octagon side by side
 *  (no overlap: one layer, nothing to fight over), every vertex placed through the surface map, 1 mm above it: no thickness, it follows the cloth's folds. */
function printOrder(m, surf, u0, v0, skin) {
  const e = 1e-4, P0 = surf(u0, v0, 0), Pu = surf(u0 + e, v0, 0), Pv = surf(u0, v0 + e, 0);
  const su = Math.hypot(Pu[0] - P0[0], Pu[1] - P0[1], Pu[2] - P0[2]) / e, sv = Math.hypot(Pv[0] - P0[0], Pv[1] - P0[1], Pv[2] - P0[2]) / e, lift = m.lod >= 2 ? .0018 : .001;
  const at = (x, y) => surf(u0 + x / su, v0 - y / sv, lift);       // x: toward his right, y: up, metres on the cloth
  const opt = slot => ({ slot, skin, crease: 180, noEdge: true, ao: 1, out: (cx, cy, cz) => { const q = surf(u0, v0, lift + .05); return [q[0] - P0[0], q[1] - P0[1], q[2] - P0[2]]; } });
  const poly = (pts, slot, K) => {       // a fan with K rings toward the outline, so a wide piece still lies on the curve
    let cx = 0, cy = 0; for (const p of pts) { cx += p[0]; cy += p[1]; } cx /= pts.length; cy /= pts.length;
    const V = [at(cx, cy)], F = [], n = pts.length;
    for (let k = 1; k <= K; k++) for (const p of pts) V.push(at(cx + (p[0] - cx) * k / K, cy + (p[1] - cy) * k / K));
    for (let i = 0; i < n; i++) F.push(0, 1 + i, 1 + (i + 1) % n);
    for (let k = 1; k < K; k++) for (let i = 0; i < n; i++) { const a = 1 + (k - 1) * n + i, b = 1 + (k - 1) * n + (i + 1) % n, c = a + n, d = b + n; F.push(a, c, b, b, c, d); }
    m.surf(V, F, opt(slot));
  };
  const ring = (r0, r1, slot, N) => { const V = [], F = []; for (let i = 0; i < N; i++) { const a = i / N * TAU; V.push(at(Math.cos(a) * r0, Math.sin(a) * r0), at(Math.cos(a) * r1, Math.sin(a) * r1)); } for (let i = 0; i < N; i++) { const a = 2 * i, b = 2 * ((i + 1) % N); F.push(a, b, a + 1, b, b + 1, a + 1); } m.surf(V, F, opt(slot)); };
  ring(.05, .059, S.METAL, m.seg(44, 16));
  poly(ngonPts(6, .0175, Math.PI / 6).map(p => [p[0] - .0195, p[1]]), S.VISOR, m.lod >= 2 ? 1 : 3);       // his left: VIGIE
  poly(ngonPts(8, .0172, Math.PI / 8).map(p => [p[0] + .0195, p[1]]), S.ACCENT, m.lod >= 2 ? 1 : 3);       // his right: FOURNAISE
  if (m.keep(1)) for (let i = 0; i < 16; i++) {       // the laurel: two branches meeting at the bottom, open at the top
    const side = i < 8 ? -1 : 1, k = (i % 8) / 7, a = -Math.PI / 2 + side * lerp(.25, 2.55, k), r = .068, ang = a + side * (Math.PI / 2 + .45), L = .021 * (1 - .25 * k), W = .0085 * (1 - .2 * k);
    poly(LEAF.map(p => [Math.cos(a) * r + (p[0] * L) * Math.cos(ang) - (p[1] * W) * Math.sin(ang), Math.sin(a) * r + (p[0] * L) * Math.sin(ang) + (p[1] * W) * Math.cos(ang)]), S.METAL, 1);
  }
}

// ---------------------------------------------------------------- helmet: a close helm with a crest, an eye slit, a laurel, the two badges
// [cape-casque] fitted to the game's current head (outfit-kit.js HEAD_C / HEAD_R): 18 cm wide for a 14.2 cm head, 1.9 cm off the sides and back,
// 2.2 cm over the crown, the front 1.3 cm deeper; the faceplate sits on the shell, a prow over the nose and mouth (at least 1.5 cm everywhere)
const HC = [HEAD_C[0], HEAD_C[1], HEAD_C[2]], HR = [HEAD_R[0] + .019, HEAD_R[1] + .022, HEAD_R[2] + .019];
const hp = (lon, lat, off = 0) => {
  const ridge = 1 + .028 * Math.exp(-((Math.sin(lon) / .17) ** 2)) * sstep(-.1, .6, lat) * (Math.cos(lon) > 0 ? 1 : .6);
  const k = ridge, c = Math.cos(lat);
  return [HC[0] + (HR[0] * k + off) * Math.sin(lon) * c, HC[1] + (HR[1] + off) * Math.sin(lat), HC[2] - ((HR[2] + .013 * Math.max(0, Math.cos(lon)) + .005 * Math.max(0, -Math.cos(lon))) * k + off) * Math.cos(lon) * c];       // the front a little deeper: 1.5 cm over brow and nose
};
const outH = (x, y, z) => [x - HC[0], y - HC[1] + .02, z - HC[2]];
const shellLo = lon => { const f = Math.exp(-((lon / .95) ** 4)); return lerp(-.6, .19, f); };       // down to the nape at the back and sides, the brow at the front
/** The faceplate's height over the skull: a prow at the mouth and chin, cheeks that flare a little. */
const faceOff = (lon, lat) => .004 + .017 * Math.exp(-((lon / .42) ** 2)) * sstep(.2, -.15, lat) + .008 * Math.exp(-(((Math.abs(lon) - .95) / .32) ** 2)) * sstep(.1, -.5, lat);
const tanMap = (lon0, lat0, lift = 0) => (x, y, h) => hp(lon0 + x / (HR[0] * Math.max(.3, Math.cos(lat0))), lat0 + y / HR[1], lift + h);
function helmet(m) {
  const H = B.HEA, nu = m.seg(34, 12), nv = m.seg(10, 4);
  m.ell([HC[0], HC[1] - .006, HC[2]], [HEAD_R[0] + .007, HEAD_R[1] + .007, HEAD_R[2] + .008], { slot: S.CLOTH2, skin: H, nu: 12, nv: 7, ao: .45 });       // padding: nothing shows through the slit or under the rim
  m.grid(nu, nv, (u, v) => { const lon = u * TAU - Math.PI; return hp(lon, lerp(shellLo(lon), 1.5707, v ** .9)); }, { wrapU: true, capB: true, slot: S.PLATE, skin: H, crease: 40, out: outH, ao: (x, y) => .68 + .32 * sstep(1.64, 1.76, y) });
  if (m.keep(1)) m.tube(Array.from({ length: 41 }, (_, i) => { const lon = i / 40 * TAU - Math.PI; return hp(lon, shellLo(lon) + .012, .0022); }), .0034, { slot: S.METAL, skin: H, sides: m.keep(0) ? 5 : 3, n: m.seg(48, 16), cap: false, up: [0, 1, 0] });      // gold rim
  // faceplate: brow band, then the eye slit (lit), then the bevor down to the chin, with a keel
  const fp = (lon, lat, h) => hp(lon, lat, faceOff(lon, lat) + h);
  panel(m, fp, -1.12, 1.12, .128, u => .215 - .02 * u * u, { t: .007, nu: 12, nv: 2, slot: S.PLATE, skin: H, out: outH, edge: .14, round: .25 });
  panel(m, fp, -1.18, 1.18, u => -.96 + .3 * (u / 1.18) ** 4, u => .062 + .02 * (u / 1.18) ** 2, { t: .008, nu: 14, nv: 7, slot: S.PLATE, skin: H, out: outH, edge: .1, round: .3, dome: .003 });
  m.grid(m.seg(16, 6), 1, (u, v) => hp(lerp(-.98, .98, u), lerp(.05, .14, v), .007), { slot: S.GLOW, skin: H, crease: 180, out: outH });
  if (m.keep(1)) for (const lon of [-.62, -.31, 0, .31, .62]) m.tube([fp(lon, .055, .002), fp(lon, .135, .002)], .0021, { slot: S.METAL, skin: H, sides: 4, n: 2 });       // bars across the slit
  // a peak over the slit, gold-edged
  { const peak = (u, v, h) => { const b = hp(u, .208, faceOff(u, .208) + .007), d = [Math.sin(u), 0, -Math.cos(u)]; return [b[0] + d[0] * v * .032, b[1] - .009 * v + h, b[2] + d[2] * v * .032]; };
    panel(m, peak, -1.0, 1.0, 0, u => 1 - .55 * (u / 1.0) ** 4, { t: .0045, nu: 12, nv: 2, slot: S.PLATE, skin: H, out: () => [0, 1, 0], edge: .1, round: .35 });
    if (m.keep(1)) m.tube(Array.from({ length: 15 }, (_, i) => { const u = lerp(-.98, .98, i / 14); return peak(u, (1 - .55 * u ** 4) * .985, .0024); }), .0028, { slot: S.METAL, skin: H, sides: 4, n: m.seg(18, 8) }); }
  if (m.keep(1)) {
    m.tube(Array.from({ length: 9 }, (_, i) => { const lat = lerp(.03, -.93, i / 8); return fp(0, lat, .0085); }), .0034, { slot: S.METAL, skin: H, sides: 4, n: m.seg(12, 6) });       // keel
    m.tube(Array.from({ length: 15 }, (_, i) => { const u = lerp(-1.1, 1.1, i / 14); return fp(u, .222 - .02 * u * u, .006); }), .0026, { slot: S.METAL, skin: H, sides: 4, n: m.seg(18, 8) });       // gold brow edge
  }
  if (m.keep(0)) for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const lon = s * (.42 + i * .13), lat = -.36 - i * .05; m.plate([[-.0032, -.011], [.0032, -.011], [.0032, .011], [-.0032, .011]], (u, v, h) => fp(lon + u / .11, lat + v / .127, .0098 + h), { t: .0012, bevel: .0005, slot: S.RUBBER, skin: H, round: 0, inner: 1, out: outH }); }       // breathing slots
  // crest: a comb from the brow over the crown, swept back, with a gold edge
  { const n = m.seg(26, 9), rings = [], top = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, a = lerp(.98, 2.78, t), back = a > Math.PI / 2, lon = back ? Math.PI : 0, lat = back ? Math.PI - a : a, b = hp(lon, lat, -.004), nr = [b[0] - HC[0], b[1] - HC[1], b[2] - HC[2]], l = Math.hypot(...nr);
      const N = [nr[0] / l, nr[1] / l, nr[2] / l], hgt = .08 * sstep(0, .2, t) * (1 - .8 * sstep(.36, 1, t)) + .006, th = .014 * (1 - .5 * t) + .003, sw = .028 * t ** 1.5;
      const P = (x, h) => [b[0] + x, b[1] + N[1] * h - sw * h * 4, b[2] + N[2] * h + sw * h * 6];
      rings.push([P(-th / 2, 0), P(-th / 2, hgt * .72), P(-th * .22, hgt), P(th * .22, hgt), P(th / 2, hgt * .72), P(th / 2, 0)]); top.push(P(0, hgt + .0012));
    }
    m.loft(rings, { slot: S.PLATE, skin: H, crease: 55, capA: true, capB: true, out: (x, y, z) => [x, y - HC[1], z - HC[2]] });
    m.tube(top, .0052, { slot: S.METAL, skin: H, sides: m.keep(0) ? 5 : 3, n: m.seg(30, 10) });
    if (m.keep(1)) for (const s of [-1, 1]) m.tube(top.slice(2, -2).map((p, i, A) => { const k = i / (A.length - 1); return [p[0] + s * (.0056 - .002 * k), p[1] - .022 - .006 * Math.sin(k * Math.PI), p[2]]; }), .0018, { slot: S.METAL, skin: H, sides: 3, n: m.seg(20, 8) }); }       // a gold line along each side
  // laurel round the crown, the two branches meeting at the front under the crest
  if (m.keep(1)) for (const s of [-1, 1]) {
    const KX = HR[0] * Math.cos(.46), KY = HR[1], surf = (x, y, h) => hp(x / KX, y / KY, .0045 + h), N = m.keep(0) ? 8 : 4, path = [];
    for (let i = 0; i < N; i++) { const k = i / (N - 1); path.push([s * lerp(2.35, .22, k) * KX, lerp(.41, .5, k) * KY]); }
    m.tube(path.map(p => surf(p[0], p[1], 0)), .0016, { slot: S.METAL, skin: H, sides: 3, n: m.seg(16, 6) });
    sprig(m, surf, path, .027, .0102, { skin: H, out: outH });
  }
  // the order of the front, small, on the brow between the laurel's branches
  { const [p, d] = mapAt(hp, 0, .36, .003); order(m, faceTo(p, d, [0, 1, 0]), .017, H, { wreath: false }); }
  // the two sides' badges on the cheeks: VIGIE's teal hexagon on his left, FOURNAISE's orange octagon on his right
  for (const s of [-1, 1]) {
    const surf = tanMap(s * 1.5, -.05, .0035), n = s < 0 ? 6 : 8;
    m.plate(ngonPts(n, .025, Math.PI / n), surf, { t: .004, bevel: .0016, slot: S.METAL, skin: H, round: 0, inner: 1, out: outH });
    m.plate(ngonPts(n, .019, Math.PI / n), (u, v, h) => surf(u, v, h + .0042), { t: .0035, bevel: .0012, slot: s < 0 ? S.VISOR : S.ACCENT, skin: H, round: 0, inner: m.keep(0) ? 2 : 1, dome: .0015, out: outH });
  }
  // nape guard: two lames
  for (let k = 0; k < 2; k++) panel(m, (u, v, h) => hp(Math.PI + u, v, .006 + k * .006 + .02 * sstep(-.45, -.7, v) + h), -1.05 + k * .1, 1.05 - k * .1, -.72 - k * .1, -.5 - k * .1, { t: .005, nu: 10, nv: 2, slot: k ? S.PLATE : S.PLATE, skin: H, out: outH, edge: .12, round: .4 });
}
function camail(m) {
  const n = m.seg(20, 9), rows = m.seg(3, 2), rings = [];
  for (let j = 0; j <= rows; j++) { const v = j / rows, y = lerp(1.488, 1.6, v), r = lerp(.106, .09, v), ring = []; for (let i = 0; i < n; i++) { const a = i / n * TAU, w = 1 + (m.lod === 2 ? 0 : .025 * Math.sin(a * 6 + v * 3)); ring.push([r * w * Math.sin(a), y, -.004 - r * .94 * w * Math.cos(a)]); } rings.push(ring); }
  m.loft(rings, { slot: S.CLOTH2, skin: (x, y) => blend2(B.NEC, B.HEA, y, 1.585, .02), crease: 180, out: (x, y, z) => [x, 0, z], ao: (x, y) => .55 + .35 * sstep(1.49, 1.56, y) });
}

// ---------------------------------------------------------------- field coat: body, sleeves, four skirts
function coat(m) {
  const n = m.seg(34, 12), rows = [];
  for (let y = .95; y <= 1.52; y += m.lod === 0 ? .03 : m.lod === 1 ? .07 : .13) rows.push(Math.min(y, 1.52));
  if (rows[rows.length - 1] < 1.52) rows.push(1.52);
  m.grid(n, rows.length - 1, (u, v) => { const a = (u - .5) * TAU + Math.PI, y = rows[Math.round(v * (rows.length - 1))], fold = m.lod === 2 ? 0 : .004 * Math.sin(a * 5 + y * 13) * sstep(1.5, 1.4, y); return ctP(a, y, fold); }, { slot: S.CLOTH, skin: torsoSkin, crease: 180, out: flat, ao: (x, y) => .72 + .28 * sstep(.95, 1.1, y) });
  // sleeves over the suit's, rank rings above the gauntlet, the team band under the pauldron
  for (const s of [-1, 1]) {
    const nA = m.seg(13, 6), ry = [1.47, 1.43, 1.36, 1.28, 1.2, 1.155, 1.1, 1.04, .98], R = [.05, .074, .079, .079, .073, .071, .068, .065, .063];
    m.loft(ry.map((y, i) => Array.from({ length: nA }, (_, k) => { const a = k / nA * TAU, r = R[i] + (m.lod === 2 ? 0 : .004 * Math.sin(a * 2 + y * 21) + .003 * Math.sin(a * 3 - y * 30) * sstep(1.25, 1.1, y)); return [s * .2 + s * r * Math.cos(a), y, r * Math.sin(a)]; })), { slot: S.CLOTH, skin: armSkin(s), crease: 180, capA: true, capB: true, out: (x, y, z) => [x - s * .2, 0, z], ao: (x, y) => .76 + .24 * sstep(1.0, 1.3, y) });
    m.revolve([[.0815, .009], [.0845, .006], [.0845, -.006], [.0815, -.009]], { sides: m.keep(1) ? 16 : 8, slot: S.TEAM, skin: s < 0 ? B.UAL : B.UAR, m: T(s * .2, 1.255, 0), crease: 50 });
    for (let k = 0; k < (m.keep(1) ? 3 : 1); k++) m.revolve([[.0712, .0032], [.0734, .0016], [.0734, -.0016], [.0712, -.0032]], { sides: m.keep(1) ? 14 : 7, slot: S.METAL, skin: s < 0 ? B.FAL : B.FAR, m: T(s * .2, 1.012 + k * .017, 0), crease: 50 });
  }
  // skirts: two in front, two behind, hung from the belt and following the thighs; an open seam front and back; gold piping on the front edges
  const tail = (s, u0, u1, front) => {
    const TH = s < 0 ? B.THL : B.THR, sk = (x, y) => { const k = sstep(.99, .86, y) * .8; return k < .01 ? [B.PEL, 1] : [B.PEL, 1 - k, TH, k]; };       // [proprete] the suit's hips under them are the thigh's from 0.92 m
    const pt = (u, v, off) => { const a = lerp(u0, u1, u), w = 1 + .05 * Math.sin(u * 11 + v * 2.2 + s) * v * (m.lod === 2 ? .3 : 1), rx = lerp(.193, .248, v) * w + off, rz = lerp(.152, .198, v) * w + off, y = lerp(.99, .5 + .015 * Math.sin(u * 9) + (front ? .02 : 0), v); return [rx * Math.sin(a), y, .004 - rz * Math.cos(a)]; };
    const nu = m.seg(11, 4), nv = m.seg(8, 3);
    m.grid(nu, nv, (u, v) => pt(u, v, .002), { slot: S.CLOTH, skin: sk, crease: 180, out: flat, ao: (x, y) => .72 + .28 * sstep(.55, .9, y) });
    if (m.keep(1)) m.grid(nu, nv, (u, v) => pt(u, v, -.004), { slot: S.CLOTH2, skin: sk, crease: 180, out: (x, y, z) => [-x, 0, -z], ao: .5 });
    if (front && m.keep(1)) m.tube(Array.from({ length: 9 }, (_, i) => pt(0, i / 8, .004)), .0032, { slot: S.METAL, skin: sk, sides: 4, n: m.seg(12, 5) });
    if (m.keep(0)) m.tube(Array.from({ length: 13 }, (_, i) => pt(i / 12, .985, .0035)), .0022, { slot: S.METAL, skin: sk, sides: 3, n: 16 });       // hem cord
  };
  for (const s of [-1, 1]) { tail(s, s * .2, s * 1.5, true); tail(s, s * 1.66, s * 2.9, false); }
}

// ---------------------------------------------------------------- plastron, gorget, sash, the order, ribbons and medals
const plHi = u => 1.378 - .045 * (u / .6) ** 2;
/** Height of the plastron over the coat at (a, y): the sash and the medallion ride on it. */
const plastronH = (a, y) => (.009 + (.016 + .012 * Math.cos(a * 2.6) * Math.sin(Math.PI * clamp((y - 1.07) / (plHi(a) - 1.07), 0, 1))) * sstep(.66, .56, Math.abs(a)) * sstep(1.055, 1.085, y) * sstep(plHi(a) + .02, plHi(a) - .01, y));
function plastron(m) {
  const map = (u, v, h) => ctP(u, v, h + .009);
  panel(m, map, -.6, .6, 1.07, plHi, { t: .016, nu: 14, nv: 9, slot: S.PLATE, skin: torsoSkin, out: flat, edge: .1, round: .32, dome: .012 });
  if (m.keep(1)) {
    m.tube(panelEdge(-.6, .6, 1.07, plHi, .32, m.keep(0) ? 40 : 20).map(p => map(p[0], p[1], .0168)), .0034, { slot: S.METAL, skin: torsoSkin, sides: m.keep(0) ? 5 : 3, n: m.seg(64, 24), cap: false });
    m.tube(Array.from({ length: 8 }, (_, i) => { const y = lerp(1.085, plHi(0) - .012, i / 7); return map(0, y, .016 + .012 * Math.sin(Math.PI * (y - 1.07) / (plHi(0) - 1.07)) + .0008); }), .0026, { slot: S.PLATE, skin: torsoSkin, sides: 4, n: 10 });      // medial ridge
  }
  // gorget: a crescent at the throat, gold rims and a jewel
  const gm = (u, v, h) => ctP(u, v, h + .021 + .006 * Math.cos(u));
  const gLo = u => 1.452 - .062 * Math.cos(u * Math.PI / 2.24), gHi = u => 1.508 - .016 * Math.cos(u * Math.PI / 2.24);
  panel(m, gm, -1.08, 1.08, gLo, gHi, { t: .008, nu: 14, nv: 4, slot: S.PLATE, skin: torsoSkin, out: flat, edge: .12, round: .3, dome: .004 });
  if (m.keep(1)) m.tube(panelEdge(-1.08, 1.08, gLo, gHi, .3, m.keep(0) ? 44 : 22).map(p => gm(p[0], p[1], .0085)), .003, { slot: S.METAL, skin: torsoSkin, sides: m.keep(0) ? 5 : 3, n: m.seg(56, 22), cap: false });
  { const [p, d] = mapAt(gm, 0, 1.425, .012); m.revolve([[.0006, .006], [.012, .006], [.015, .002], [.015, -.002]], { sides: m.keep(1) ? 12 : 6, slot: S.METAL, skin: torsoSkin, m: faceTo(p, d), crease: 40 }); m.ell([0, 0, 0], [.0085, .0085, .0085], { slot: S.GLOW, skin: torsoSkin, nu: 8, nv: 5, m: faceTo(p, d).multiply(T(0, .006, 0)) }); }
}
/** The sash: from his right shoulder across the plastron to his left hip, round the back. Two strips side by side: teal above, orange below. */
const SASH = [[1.32, 1.47], [1.0, 1.43], [.62, 1.35], [.3, 1.285], [0, 1.225], [-.32, 1.16], [-.62, 1.1], [-.92, 1.055], [-1.25, 1.035], [-1.65, 1.04], [-2.1, 1.08], [-2.6, 1.15], [-3.1, 1.24], [2.7, 1.32], [2.2, 1.4], [1.75, 1.47]];
const sashH = (a, y) => plastronH(a, y) + .011 + .006 * sstep(1.05, 1.0, y);
function sash(m) {
  for (const [dy, slot] of [[.0155, S.VISOR], [-.0155, S.ACCENT]]) {
    const pts = SASH.map(([a, y]) => ctP(a, y + dy, sashH(a, y + dy)));
    strapAlong(m, pts, .032, .0042, (x, y, z) => [x, 0, z], { slot, skin: torsoSkin, closed: true, n: m.seg(56, 20), tension: .45 });
  }
  // the order of the front, on the sash over the plastron
  const [p, d] = mapAt((u, v, h) => ctP(u, v, h), -.04, 1.215, sashH(-.04, 1.215) + .004);
  order(m, faceTo(p, d, [0, 1, 0]), .047, torsoSkin, { skirt: .012 });
}
function decorations(m) {
  // ribbon bars on his left breast, beside the plastron, and two medals hanging under them
  const on = (a, y, h) => ctP(a, y, h);
  const ROWS = [[S.VISOR, S.ACCENT, S.METAL], [S.ACCENT, S.METAL, S.VISOR], [S.PLATE2, S.VISOR, S.ACCENT]];
  for (let r = 0; r < (m.keep(1) ? 3 : 1); r++) for (let c = 0; c < 3; c++) {
    const a = -.7 - c * .12 - r * .02, y = 1.405 - r * .019, [q, d] = mapAt(on, a, y, .006);
    m.box([0, 0, 0], [.026, .005, .013], .0015, { slot: ROWS[r][c], skin: torsoSkin, m: faceTo(q, d, [0, 1, 0]) });
  }
  if (m.keep(1)) for (const [a, kind] of [[-.76, 0], [-.94, 1]]) {
    const [q, d] = mapAt(on, a, 1.335, .006), M = faceTo(q, d, [0, 1, 0]);
    m.box([0, 0, .019], [.014, .004, .026], .0012, { slot: kind ? S.VISOR : S.ACCENT, skin: torsoSkin, m: M });
    const disc = M.clone().multiply(T(0, .003, .046));
    if (kind) m.plate(Array.from({ length: 16 }, (_, i) => { const r = i % 2 ? .0072 : .0145, a2 = i / 16 * TAU + Math.PI / 2; return [Math.cos(a2) * r, Math.sin(a2) * r]; }), frameMap(disc), { t: .0028, bevel: .001, slot: S.METAL, skin: torsoSkin, round: 0, inner: 1 });
    else m.revolve([[.0006, .0024], [.0118, .0024], [.013, 0], [.0118, -.0024], [.0006, -.0024]], { sides: m.keep(0) ? 14 : 8, slot: S.METAL, skin: torsoSkin, m: disc, crease: 50 });
  }
}

// ---------------------------------------------------------------- pauldrons: four lames on gold under-rims, the two badges, bullion fringe
/** The pauldron's surface: u round the arm (0 outward), v latitude; below the equator it keeps its girth so the lower lames stay over the coat sleeve. */
const paulCap = s => (u, v, h) => { const R = .098 + h, c = v < 0 ? lerp(1, Math.cos(v), .22) : Math.cos(v), fl = 1 - .1 * sstep(.4, 1, v); return [s * .2 + s * (R * fl * Math.cos(u) * c + .005), 1.425 + R * Math.sin(v) * .98, R * 1.08 * Math.sin(u) * c]; };
function pauldrons(m) {
  for (const s of [-1, 1]) {
    const x = s * .2, sk = armSkin(s), cap = paulCap(s);
    const LAMES = [[[-1.04, .3], [1.04, .3], [.96, .88], [.36, 1.12], [-.36, 1.12], [-.96, .88]], [[-1.14, -.1], [1.14, -.1], [1.1, .36], [-1.1, .36]], [[-1.18, -.5], [1.18, -.5], [1.16, -.06], [-1.16, -.06]], [[-1.2, -.86], [1.2, -.86], [1.2, -.46], [-1.2, -.46]]];
    LAMES.forEach((o, i) => {
      const dh = -.0035 * i;
      if (m.keep(1) || i === 0) m.plate(o.map(p => [p[0] * 1.03, p[1] + (p[1] < .2 ? -.02 : .02)]), (u, v, h) => cap(u, v, h + dh - .0015), { t: .0072, bevel: .0026, slot: S.METAL, skin: sk, crease: 58, out: () => [s, .3, 0] });       // gold under-rim
      m.plate(o, (u, v, h) => cap(u, v, h + dh), { t: .008, bevel: .003, slot: S.PLATE, skin: sk, crease: 58, out: () => [s, .3 - i * .15, 0], dome: i ? .002 : .004, inner: i ? 1 : 2 });
    });
    // badge on the cap
    const n = s < 0 ? 6 : 8, bm = (u, v, h) => cap(u / .098, .72 + v / .098, h + .0125);
    m.plate(ngonPts(n, .03, Math.PI / n), bm, { t: .0035, bevel: .0014, slot: S.METAL, skin: sk, round: 0, inner: 1, out: () => [s, .6, 0] });
    m.plate(ngonPts(n, .023, Math.PI / n), (u, v, h) => bm(u, v, h + .0036), { t: .0032, bevel: .0012, slot: s < 0 ? S.VISOR : S.ACCENT, skin: sk, round: 0, inner: m.keep(0) ? 2 : 1, dome: .0016, out: () => [s, .6, 0] });
    // bullion fringe under the last lame
    if (m.keep(0)) for (let i = 0; i < 13; i++) {
      const u = lerp(-1.08, 1.08, i / 12), p = cap(u, -.84, -.004), dx = p[0] - x, len = .05 - .006 * Math.abs(u);
      m.tube([[p[0], p[1] + .006, p[2]], [p[0] + dx * .04, p[1] - len * .5, p[2] * 1.02], [p[0] + dx * .09, p[1] - len, p[2] * 1.04]], t => .0047 * (1 - .18 * t), { slot: S.METAL, skin: sk, sides: 5, n: 4, crease: 75, ao: 1 });
      m.ell([p[0] + dx * .09, p[1] - len - .002, p[2] * 1.04], [.0052, .0045, .0052], { slot: S.METAL, skin: sk, nu: 6, nv: 3, ao: 1 });
    }
    else if (m.keep(1)) m.grid(m.seg(16, 6), 1, (a, b) => { const u = lerp(-1.12, 1.12, a), p = cap(u, -.86, -.004); return [p[0] + (p[0] - x) * .06 * b, p[1] - .044 * b, p[2] * (1 + .04 * b)]; }, { slot: S.METAL, skin: sk, crease: 180, out: () => [s, 0, 0] });
  }
}

// ---------------------------------------------------------------- belt, map case, gauntlets, wrist map, boots
function belt(m) {
  beltRing(m, 1.0, .2, .16, { e: 2.4, w: .052, t: .007, sag: .004, cz: 0, slot: S.RUBBER, slotKeeper: S.RUBBER, slotBuckle: S.METAL, skin: B.PEL, keepers: [-1.3, -.62, .62, 1.3, Math.PI], n: 40, bw: .05, bt: .005 });
  { const [q, d] = mapAt((u, v, h) => ctP(u, v, h), -.5, 1.03, .021), M = faceTo(q, d, [0, 1, 0]).multiply(T(0, 0, 0, 0, .28, 0)), e = M.elements, W = p => [e[0] * p[0] + e[4] * p[1] + e[8] * p[2] + e[12], e[1] * p[0] + e[5] * p[1] + e[9] * p[2] + e[13], e[2] * p[0] + e[6] * p[1] + e[10] * p[2] + e[14]];
    m.box([0, 0, 0], [.088, .004, .062], .0015, { slot: S.PLATE2, skin: B.PEL, m: M });       // a folded map tucked behind the belt, front left
    if (m.keep(0)) for (const [z, ph] of [[-.016, 0], [0, 1.2], [.017, 2.4]]) m.tube(Array.from({ length: 6 }, (_, i) => { const x = lerp(-.04, .04, i / 5); return W([x, .0026, z + .005 * Math.sin(x * 90 + ph)]); }), .0008, { slot: S.RUBBER, skin: B.PEL, sides: 3, n: 8, cap: false });
    if (m.keep(1)) m.box([.012, .0028, -.004], [.004, .0012, .05], .0004, { slot: S.ACCENT, skin: B.PEL, m: M }); }
  // map case on the right hip, a rolled map standing out of it
  const a = 1.02, c = ctP(a, .9, .045);
  buildPouch(m, .074, .1, .036, T(c[0], .9, c[2], 0, Math.PI - a, 0), { slot: S.RUBBER, slotFlap: S.RUBBER, slotTab: S.METAL, skin: B.PEL });
  const r0 = ctP(a + .1, .95, .046), r1 = ctP(a + .13, 1.005, .058);
  m.tube([r0, r1], .0115, { slot: S.PLATE2, skin: B.PEL, sides: m.keep(1) ? 10 : 6, n: 2 });
  if (m.keep(1)) for (const t of [.25, .75]) { const p = [lerp(r0[0], r1[0], t), lerp(r0[1], r1[1], t), lerp(r0[2], r1[2], t)]; m.tube([[p[0], p[1] - .003, p[2]], [p[0], p[1] + .003, p[2]]], .0128, { slot: S.ACCENT, skin: B.PEL, sides: 10, n: 1 }); }       // ribbon ties
}
function hands(m) {
  for (const s of [-1, 1]) {
    buildGlove(m, s, { slot: S.RUBBER, slotKnuckle: S.PLATE, slotBack: S.PLATE, slotCuff: S.RUBBER, cuff: false });
    const F = s < 0 ? B.FAL : B.FAR;
    m.revolve([[.05, .905], [.056, .925], [.068, .965], [.0735, .992], [.0705, .996]], { sides: m.keep(0) ? 16 : 8, slot: S.RUBBER, skin: F, m: T(s * .2, 0, 0, 0, 0, 0, 1, 1, 1.04), crease: 50, capA: false });
    if (m.keep(1)) m.revolve([[.0738, .995], [.0752, .99], [.0738, .985]], { sides: 16, slot: S.METAL, skin: F, m: T(s * .2, 0, 0, 0, 0, 0, 1, 1, 1.04), crease: 50 });
  }
  // wrist map on the left forearm: a leather frame, the vellum, the two sides' lines
  const F = B.FAL, M = faceTo([-.2 - .0735, 1.045, .004], [-1, 0, 0], [0, 1, 0]), fm = frameMap(M);
  m.box([0, 0, 0], [.064, .008, .088], .0025, { slot: S.RUBBER, skin: F, m: M });
  m.plate([[-.026, -.037], [.026, -.037], [.027, .036], [-.027, .037]], (u, v, h) => fm(u, v, h + .004), { t: .0012, bevel: .0005, slot: S.PLATE2, skin: F, round: 0, inner: 1 });
  if (m.keep(0)) {
    for (const [k, ph] of [[-.018, 0], [-.004, 1.3], [.011, 2.2]]) m.tube(Array.from({ length: 7 }, (_, i) => { const u = lerp(-.024, .024, i / 6); return fm(u, k + .006 * Math.sin(u * 160 + ph), .0058); }), .0007, { slot: S.RUBBER, skin: F, sides: 3, n: 8, cap: false });
    m.tube(Array.from({ length: 6 }, (_, i) => { const v = lerp(-.034, .034, i / 5); return fm(.004 + .006 * Math.sin(v * 120), v, .006); }), .0012, { slot: S.ACCENT, skin: F, sides: 3, n: 8 });
    m.tube(Array.from({ length: 6 }, (_, i) => { const v = lerp(-.034, .034, i / 5); return fm(-.003 + .006 * Math.sin(v * 120), v, .006); }), .0012, { slot: S.VISOR, skin: F, sides: 3, n: 8 });
  }
}
function legs(m) {
  const n = m.seg(14, 7);
  for (const s of [-1, 1]) {
    const SH = s < 0 ? B.SHL : B.SHR, TH = s < 0 ? B.THL : B.THR, ry = [.485, .455, .4, .33, .27, .22], R = [.086, .083, .081, .077, .075, .075];
    m.loft(ry.map((y, i) => Array.from({ length: n }, (_, k) => { const a = k / n * TAU, rr = R[i] * (1 + (i === 0 ? .04 * Math.max(0, -Math.cos(a)) : 0)); return [s * .1 + rr * Math.sin(a), y + (i === 0 ? .03 * Math.max(0, -Math.cos(a)) : 0), -rr * 1.06 * Math.cos(a) + .004]; })), { slot: S.RUBBER, skin: SH, crease: 180, capA: true, out: (x, y, z) => [x - s * .1, 0, z], ao: (x, y) => .8 + .2 * sstep(.3, .45, y) });       // tall riding boots, the top cut higher in front
    if (m.keep(1)) m.revolve([[.0865, .006], [.0895, .003], [.0895, -.003], [.0865, -.006]], { sides: 14, slot: S.METAL, skin: SH, m: T(s * .1, .3, .004, 0, 0, 0, 1, 1, 1.06), crease: 50 });       // gold band round the shaft
    // knee plate with a fan wing and a gold rim
    const kr = (u, v) => .083 + .016 * Math.max(0, 1 - (u / 1.1) ** 2) * Math.max(0, 1 - ((v - .53) / .075) ** 2), km = (u, v, h) => { const r = kr(u, v) + h; return [s * .1 + r * Math.sin(u), v, -r * Math.cos(u)]; };
    const kSkin = (px, py) => blend2(SH, TH, py, .55, .03);
    panel(m, km, -1.05, 1.05, .47, .6, { t: .009, nu: 9, nv: 4, slot: S.PLATE, skin: kSkin, out: (x, y, z) => [x - s * .1, 0, z], edge: .12, round: .6, dome: .004 });
    panel(m, km, s * .55, s * 1.45, .5, .585, { t: .007, nu: 5, nv: 3, slot: S.PLATE, skin: kSkin, out: (x, y, z) => [x - s * .1, 0, z], edge: .14, round: .7 });
    if (m.keep(1)) m.tube(panelEdge(-1.05, 1.05, .47, .6, .6, 24).map(p => km(p[0], p[1], .0095)), .0022, { slot: S.METAL, skin: kSkin, sides: 3, n: m.seg(30, 12), cap: false });
  }
}

// ---------------------------------------------------------------- the cape (cloth rig: 7 columns x 3 free rows, 21 bones, as ÉCLIPSE's mantle)
const CC = 7, CR = 3, PHI = 1.62;
const capeY0 = phi => 1.508 - .038 * sstep(.6, 1.6, Math.abs(phi));
const capeBack = phi => .076 * sstep(1.0, 1.62, Math.abs(phi));       // the top corners tuck in behind the pauldrons
const capeHem = phi => .44 + .15 * Math.abs(Math.sin(phi)) ** 1.6;
const capePoint = (col, row) => {
  const t = col / (CC - 1), phi = lerp(-PHI, PHI, t), w = row / CR, ease = Math.sin(w * Math.PI / 2);
  const rx = lerp(.236, .335, ease), rz = lerp(.142, .272, ease ** 1.6);
  return [rx * Math.sin(phi), lerp(capeY0(phi), capeHem(phi), w), rz * Math.cos(phi) + .03 + .02 * w + capeBack(phi)];
};
const CAPE = makeClothDef(Array.from({ length: CR + 1 }, (_, r) => Array.from({ length: CC }, (_, c) => capePoint(c, r))));
/** A point of the cape's surface: (u, v) in [0,1]², off outward; pleats start under the shoulders. Returns { p, col, row }. */
function capeAt(m, u, v, off) {
  const col = u * (CC - 1), row = v * CR, p = capePoint(col, row), fold = m.lod === 2 ? .35 : 1;
  const pl = v ** .8 * (1 - .7 * Math.exp(-(((u - .5) / .15) ** 2)) * (1 - sstep(.25, .5, v))) * fold * (.034 * Math.sin(u * 25 + 1.4 * Math.sin(v * 2.1)) + (m.lod === 0 ? .009 * Math.sin(u * 51 + 1.7 + v * 1.9) : 0)) + .004 * sstep(.96, 1, v);
  const phi = lerp(-PHI, PHI, u), nx = Math.sin(phi), nz = Math.cos(phi) * .85, l = Math.hypot(nx, nz) || 1;
  return { p: [p[0] + nx / l * (pl + off), p[1], p[2] + nz / l * (pl + off)], col, row };
}
/** Builds a patch of the cape surface (u0..u1, v0..v1) at offset off, skinned on the cloth bones. */
function capePatch(m, u0, u1, v0, v1, off, nu, nv, o) {
  const V = [], F = [], nd = new Map(), cols = nu + 1;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = capeAt(m, lerp(u0, u1, i / nu), lerp(v0, v1, j / nv), off); V.push(q.p); nd.set(key(...q.p), [q.col, q.row]); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = i + j * cols, b = a + 1, c = a + cols, d = c + 1; F.push(a, b, c, b, d, c); }
  m.surf(V, F, { slot: o.slot, crease: 180, ao: o.ao ?? 1, skin: (x, y, z) => { const c = nd.get(key(x, y, z)); return c ? clothSkin(CAPE, c[0], c[1]) : [B.CHE, 1]; }, out: o.out });
}
/** Skin of a small piece laid on the cape: the cloth bones at its (u, v). */
const capeSkinUV = (u, v) => clothSkin(CAPE, u * (CC - 1), v * CR);
function cape(m) {
  const nu = m.seg(32, 12), nv = m.seg(11, 5);
  const outF = (x, y, z) => [x, 0, z - .03], inF = (x, y, z) => [-x, 0, -(z - .03)];
  capePatch(m, 0, 1, 0, 1, .0035, nu, nv, { slot: S.CLOTH2, out: outF, ao: .92 });
  // lining: VIGIE teal on his left half, FOURNAISE orange on his right half
  capePatch(m, 0, .5, 0, 1, -.0035, Math.ceil(nu / 2), nv, { slot: S.VISOR, out: inF, ao: .62 });
  capePatch(m, .5, 1, 0, 1, -.0035, Math.ceil(nu / 2), nv, { slot: S.ACCENT, out: inF, ao: .62 });
  // gold border: the hem and both front edges
  if (m.keep(1)) {
    capePatch(m, 0, 1, .962, .992, .0068, nu, 1, { slot: S.METAL, out: outF });
    for (const [a, b] of [[0, .014], [.986, 1]]) capePatch(m, a, b, .02, .992, .0068, 1, nv, { slot: S.METAL, out: outF });
  }
  // yoke laid on the shoulders and a stand-up collar at the back of the neck
  const nY = m.seg(26, 10), rowsY = m.seg(4, 2), yoke = (u, v) => { const phi = lerp(-PHI, PHI, u), sw = Math.sin(v * Math.PI / 2), rx = lerp(.118, .238, sw), rz = lerp(.096, .144, sw), y = lerp(1.548, capeY0(phi), v ** 1.4) + .012 * Math.sin(v * Math.PI); return [rx * Math.sin(phi), y, rz * Math.cos(phi) + lerp(.008, .03, v) + capeBack(phi) * v]; };
  m.grid(nY, rowsY, yoke, { slot: S.CLOTH2, skin: B.CHE, crease: 180, out: (x, y, z) => [x * .6, .8, (z - .03) * .6], ao: (x, y) => .74 + .26 * sstep(1.48, 1.54, y) });
  m.grid(m.seg(20, 8), m.seg(3, 1), (u, v) => { const phi = lerp(-1.45, 1.45, u), r = lerp(.124, .142, v), y = lerp(1.535, 1.592 - .03 * Math.abs(Math.sin(phi)) ** 2, v); return [r * Math.sin(phi), y, r * .92 * Math.cos(phi) + .012]; }, { slot: S.CLOTH2, skin: (x, y) => blend2(B.CHE, B.NEC, y, 1.56, .03), crease: 180, out: (x, y, z) => [x, 0, z], ao: .8 });
  if (m.keep(1)) m.tube(Array.from({ length: 13 }, (_, i) => { const phi = lerp(-1.45, 1.45, i / 12); return [.143 * Math.sin(phi), 1.593 - .03 * Math.abs(Math.sin(phi)) ** 2, .143 * .92 * Math.cos(phi) + .012]; }), .003, { slot: S.METAL, skin: (x, y) => blend2(B.CHE, B.NEC, y, 1.56, .03), sides: 4, n: 16 });
  { const PH = 1.05, cl = (u, v, off) => { const phi = lerp(-PH, PH, u), sw = Math.sin(v * Math.PI / 2), rx = lerp(.13, .322, sw), rz = lerp(.106, .252, sw), yb = 1.215 + .1 * Math.abs(Math.sin(phi)) ** 1.5, y = lerp(1.556, yb, v ** 1.15) + .01 * Math.sin(v * Math.PI), f = m.lod === 2 ? 0 : (.007 * Math.sin(phi * 9 + v * 2) + .004 * Math.sin(phi * 17 - v)) * v; return [(rx + f + off) * Math.sin(phi), y, (rz + f + off) * Math.cos(phi) + lerp(.01, .036, v)]; };
    m.grid(m.seg(26, 10), m.seg(6, 2), (u, v) => cl(u, v, 0), { slot: S.CLOTH2, skin: B.CHE, crease: 180, out: (x, y, z) => [x, .3, z - .03], ao: (x, y) => .8 + .2 * sstep(1.2, 1.5, y) });
    if (m.keep(1)) m.grid(m.seg(26, 10), m.seg(4, 2), (u, v) => cl(u, .45 + .55 * v, -.004), { slot: S.CLOTH, skin: B.CHE, crease: 180, out: (x, y, z) => [-x, 0, -(z - .03)], ao: .45 });
    if (m.keep(1)) m.tube(Array.from({ length: 21 }, (_, i) => cl(i / 20, .985, .0035)), .0042, { slot: S.METAL, skin: B.CHE, sides: m.keep(0) ? 5 : 3, n: m.seg(36, 14) });
    printOrder(m, (u, v, h) => cl(u, v, h), .5, .5, B.CHE); }       // embroidered flat on the cloth (no raised token)
  // clasps where the cape meets the pauldrons
  for (const s of [-1, 1]) { const p = capePoint(s < 0 ? 0 : CC - 1, 0), M = faceTo([p[0] + s * .002, p[1] - .004, p[2] - .01], [s * .5, .3, -.8]); m.revolve([[.0006, .0055], [.014, .0055], [.017, .002], [.017, -.002]], { sides: m.keep(1) ? 14 : 7, slot: S.METAL, skin: B.CHE, m: M, crease: 40 }); if (m.keep(1)) m.ell([0, .006, 0], [.006, .004, .006], { slot: S.GLOW, skin: B.CHE, nu: 8, nv: 4, m: M }); }
  // the campaign map, embroidered in gold thread on the lower cape: contour lines, a teal river, the orange front line in short stitches
  // [proprete] the thread follows the cloth between its points (skin blended along the nearest segment, not the nearest point's) and enough points that
  // its straight spans never dip under the pleats' ripples
  const nd = (u, v) => [u, v], line = (pts, r, slot, n) => { const P = pts.map(([u, v]) => capeAt(m, u, v, .0064).p); m.tube(P, r, { slot, sides: 3, n: n ?? pts.length * 2, cap: false, crease: 80, skin: (x, y, z) => { let bi = 0, bt = 0, bd = 1e9; for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2], tt = clamp(((x - a[0]) * ex + (y - a[1]) * ey + (z - a[2]) * ez) / (ex * ex + ey * ey + ez * ez || 1), 0, 1), d = (a[0] + ex * tt - x) ** 2 + (a[1] + ey * tt - y) ** 2 + (a[2] + ez * tt - z) ** 2; if (d < bd) { bd = d; bi = i; bt = tt; } } const j = Math.min(bi + 1, pts.length - 1); return capeSkinUV(lerp(pts[bi][0], pts[j][0], bt), lerp(pts[bi][1], pts[j][1], bt)); } }); };
  if (m.keep(1)) {
    const lines = m.keep(0) ? [[.66, 0], [.72, 1.1], [.78, 2.3], [.84, .7], [.9, 1.9]] : [[.72, 1.1], [.84, .7]], K = m.keep(0) ? 48 : 10;
    for (const [v0, ph] of lines) line(Array.from({ length: K + 1 }, (_, i) => { const u = lerp(.06, .94, i / K); return nd(u, v0 + .025 * Math.sin(u * 13 + ph) + .015 * Math.sin(u * 29 + ph * 2)); }), .0017, S.METAL, m.keep(0) ? 96 : 22);
  }
  if (m.keep(0)) {
    line(Array.from({ length: 12 }, (_, i) => { const v = lerp(.6, .955, i / 11); return nd(.3 + .05 * Math.sin(v * 17), v); }), .0022, S.VISOR, 30);
    for (let i = 0; i < 9; i++) { const v = lerp(.6, .95, i / 8), u = .64 + .04 * Math.sin(v * 13); line([nd(u, v), nd(u + .006, v + .022)], .0026, S.ACCENT, 3); }
  }
}

// ---------------------------------------------------------------- close range (within 4.5 m, the two nearest): rivets, stitches, buckles, gloves, boots
function detail(m) {
  for (const s of [-1, 1]) {
    const x = s * .2, sk = armSkin(s), cap = paulCap(s);
    for (const v of [.3, -.08, -.48, -.84]) for (const u of [-.95, .95]) { const [q, d] = mapAt(cap, u, v + .05, .0082 - .0035 * [.3, -.08, -.48, -.84].indexOf(v)); screw(m, q, d, { r: .0028, skin: sk, slot: S.METAL }); }
    buckleAt(m, [s * .1, .43, -.088], [0, 0, -1], { skin: s < 0 ? B.SHL : B.SHR, w: .018, d: .014, t: .0026, slot: S.METAL });
    for (let k = 0; k < 3; k++) { const p = [x + s * .062, 1.06 + k * .018, -.034]; screw(m, p, [s * .7, 0, -.7], { r: .0032, skin: s < 0 ? B.FAL : B.FAR, slot: S.METAL }); }       // cuff buttons
  }
  for (const [u, v] of [[-.46, 1.1], [.46, 1.1], [-.5, 1.3], [.5, 1.3]]) { const [q, d] = mapAt((a, y, h) => ctP(a, y, h), u, v, plastronH(u, v) + .0015); screw(m, q, d, { r: .0034, skin: torsoSkin, slot: S.METAL }); }
  stitchLine(m, panelEdge(-.6, .6, 1.07, plHi, .32, 48, .9).map(p => ctP(p[0], p[1], .009 + .0168)), { skin: torsoSkin, n: 120, slot: S.METAL, r: .0011 });
  for (const s of [-1, 1]) for (const k of [0, 1]) { const [q, d] = mapAt((a, y, h) => hp(a, y, h), s * (1.2 + k * .38), -.36 + k * .1, .007); screw(m, q, d, { r: .0026, skin: B.HEA, slot: S.METAL }); }
}
function detailFine(m) {
  for (const dy of [.032, -.032]) stitchLine(m, SASH.slice(0, 10).map(([a, y]) => ctP(a, y + dy, sashH(a, y + dy) + .0028)), { skin: torsoSkin, n: 60, slot: S.METAL, r: .0012 });
  const gm = (u, v, h) => ctP(u, v, h + .021 + .006 * Math.cos(u));
  for (const s of [-1, 1]) sprig(m, (x, y, h) => gm(x / .15, y, h + .009), Array.from({ length: 4 }, (_, i) => [s * (.026 + i * .024), 1.43 + i * .011]), .02, .0075, { skin: torsoSkin, out: flat });
}
const DETAIL_PARTS = [detail, detailFine,
  m => { for (const s of [-1, 1]) buildGloveDetail(m, s, { slotPalm: S.RUBBER }); },
  m => { for (const s of [-1, 1]) buildBootDetail(m, s, { slotLace: S.RUBBER }); },
];

// ---------------------------------------------------------------- assembly
const PARTS = [
  m => buildSuit(m, { slot: S.CLOTH2, slotLegs: S.CLOTH2, folds: .9, blouse: false }),
  m => { for (const s of [-1, 1]) buildBoot(m, s, { slot: S.RUBBER, slotToe: S.RUBBER, slotRand: S.RUBBER, slotSole: S.CLOTH2, slotMid: S.RUBBER, slotTongue: S.RUBBER, slotPanel: S.RUBBER }); },
  hands, legs, coat, belt, plastron, sash, decorations, pauldrons, camail, helmet, cape,
];
const SET = defineOutfitSet(OUTFIT_SETS, PARTS, DETAIL_PARTS, CAPE, ['suit', 'boots', 'hands', 'legs', 'coat', 'belt', 'plastron', 'sash', 'medals', 'pauldrons', 'camail', 'helmet', 'cape']);
export const { outfitById, prepareOutfits, fpArms, outfitTriangles, outfitDetailTriangles, outfitPartStats } = SET;

// ---------------------------------------------------------------- the breathing light: the glow slot of this outfit's materials, once per frame
const pulsing = [];
let lastPulse = -1;
function track(mat) { const u = mat && mat.userData && mat.userData.fit; if (!u || pulsing.some(e => e.mat === mat)) return; const col = u.uFitCol.value[7]; pulsing.push({ mat, col, base: col.clone() }); }
function pulse() {
  const t = typeof performance !== 'undefined' ? performance.now() : Date.now(); if (t - lastPulse < 33) return; lastPulse = t;
  const k = .7 + .3 * (.5 + .5 * Math.sin(t * .0021)) * (.92 + .08 * Math.sin(t * .0137));
  for (let i = 0; i < pulsing.length; i++) { const e = pulsing[i]; e.col.r = e.base.r * k; e.col.g = e.base.g * k; e.col.b = e.base.b * k; }
}
// ---------------------------------------------------------------- [cape-casque] the cape stays outside the body, the coat skirts and the belt gear
// The kit's cloth colliders fit a bare suit; this coat, its skirts and its belt reach further out. After each cloth step the cape's 21 bones are pushed
// out of capsules round the seat and back, the thighs, the shins and the arms (smaller ones on a dead body, so the cape lies on it), then their
// orientation is rebuilt from the corrected grid exactly as the kit builds it. Root-local space, like the soldier's pose (sol._dbg.P). No allocation.
// [bone A, dy A, bone B, dy B, radius alive, radius dead]; dy shifts an end down the body (alive only)
const BODY_CAPS = [[B.PEL, -.3, B.CHE, 0, .25, .175], [B.THL, .05, B.SHL, 0, .235, .15], [B.THR, .05, B.SHR, 0, .235, .15], [B.SHL, 0, B.FOL, .06, .12, .09], [B.SHR, 0, B.FOR, .06, .12, .09],
  [B.UAL, 0, B.FAL, 0, .105, .08], [B.UAR, 0, B.FAR, 0, .105, .08], [B.FAL, 0, B.HAL, 0, .085, .07], [B.FAR, 0, B.HAR, 0, .085, .07]];
const GRID = new Float32Array(3 * CC * (CR + 1)), _v = new THREE.Vector3(), _va = new THREE.Vector3(), _vb = new THREE.Vector3(), _vc = new THREE.Vector3(), _mA = new THREE.Matrix4(), _mB = new THREE.Matrix4();
export const capeStats = { clamps: 0, frames: 0 };
function clampCape(sol, cb) {
  if (globalThis.FZCapeClampOff === true) return;       // dev and tests only (A/B measures)
  const P = sol._dbg && sol._dbg.P, Q = sol._dbg && sol._dbg.Q; if (!P || !Q || cb.length !== CC * CR) return;
  const dead = !!sol.dead, pc = P[B.CHE], qc = Q[B.CHE], bc = BIND[B.CHE], bind = CAPE.bind;
  for (let c = 0; c < CC; c++) { const i = 3 * c; _v.set(bind[i] - bc[0], bind[i + 1] - bc[1], bind[i + 2] - bc[2]).applyQuaternion(qc).add(pc); GRID[i] = _v.x; GRID[i + 1] = _v.y; GRID[i + 2] = _v.z; }
  let moved = 0;
  for (let r = 1; r <= CR; r++) for (let c = 0; c < CC; c++) {
    const p = cb[(r - 1) * CC + c].position, i = 3 * (r * CC + c); let x = p.x, y = p.y, z = p.z;
    for (let pass = 0; pass < 2; pass++) for (let k = 0; k < BODY_CAPS.length; k++) {
      const s = BODY_CAPS[k], A = P[s[0]], E = P[s[2]], rr = dead ? s[5] : s[4], ax = A.x, ay = A.y + (dead ? 0 : s[1]), az = A.z, ex = E.x - ax, ey = E.y + (dead ? 0 : s[3]) - ay, ez = E.z - az;
      let t = ((x - ax) * ex + (y - ay) * ey + (z - az) * ez) / (ex * ex + ey * ey + ez * ez + 1e-9); t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = ax + ex * t, qy = ay + ey * t, qz = az + ez * t, dx = x - qx, dy = y - qy, dz = z - qz, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < rr * rr) { moved++; if (d2 > 1e-10) { const f = rr / Math.sqrt(d2); x = qx + dx * f; y = qy + dy * f; z = qz + dz * f; } else z = qz + rr; }
    }
    GRID[i] = x; GRID[i + 1] = y; GRID[i + 2] = z;
  }
  capeStats.frames++; if (!moved) return; capeStats.clamps++;
  for (let r = 1; r <= CR; r++) for (let c = 0; c < CC; c++) {
    const b = cb[(r - 1) * CC + c], i = 3 * (r * CC + c); b.position.set(GRID[i], GRID[i + 1], GRID[i + 2]);
    const d0 = 3 * ((r - 1) * CC + c), d1 = 3 * (Math.min(r + 1, CR) * CC + c), u0 = 3 * (r * CC + Math.max(c - 1, 0)), u1 = 3 * (r * CC + Math.min(c + 1, CC - 1));
    _va.set(GRID[d1] - GRID[d0], GRID[d1 + 1] - GRID[d0 + 1], GRID[d1 + 2] - GRID[d0 + 2]).normalize();
    _vb.set(GRID[u1] - GRID[u0], GRID[u1 + 1] - GRID[u0 + 1], GRID[u1 + 2] - GRID[u0 + 2]); _vb.addScaledVector(_va, -_vb.dot(_va));
    const l = _vb.length(); if (l < 1e-5) continue; _vb.multiplyScalar(1 / l); _vc.crossVectors(_va, _vb);
    _mA.makeBasis(_va, _vb, _vc); _mB.fromArray(CAPE.tb, (r - 1) * CC * 16 + c * 16); _mA.multiply(_mB); b.quaternion.setFromRotationMatrix(_mA);
  }
}
/** Puts the outfit on a soldier (see createSoldier opts.outfit). Returns the instance, or null for an unknown id. */
export function attachOutfit(soldier, id, opts = {}) {
  const inst = SET.attachOutfit(soldier, id, opts); if (!inst) return inst;
  try {
    const def = SET.outfitById(id), team = opts.team === 0 || opts.team === 1 ? opts.team : -1;
    track(outfitMaterial(def.id, def.palette, team)); track(outfitMaterial(def.id, def.palette, team, true));
    const cb = inst.skeleton ? inst.skeleton.bones.filter(bn => /^cloth[0-9]+_[0-9]+$/.test(bn.name)) : [];
    const up = inst.update; inst.update = dt => { up(dt); clampCape(soldier, cb); pulse(); };
    clampCape(soldier, cb);
  } catch (e) { console.warn('[outfit] champion light', e && e.message); }
  return inst;
}
