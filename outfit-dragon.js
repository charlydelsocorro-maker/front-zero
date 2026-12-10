// outfit-dragon.js — FRONT ZÉRO: DRAGON, a Prestige outfit (the tier above Légendaire, sold for Éclats). Original design: armour of real
// overlapping scales. Rows of keeled scales of several sizes on the chest, the back and the limbs, each one tilted so its tip stands out over the
// root of the scale below; embers glow in the gaps between them and breathe slowly. Belly scutes, a scaled gorget, layered scale pauldrons, a
// spine of dorsal fins, scaled tassets on each thigh, pointed knee and elbow cops with spurs, scaled vambraces and greaves, clawed gauntlets.
// A sculpted horned helm: a short broad muzzle with nostrils and a fanged jaw line, heavy brows over slanted ember eyes, two ribbed horns swept
// back from the temples, a crest of fins over the crown, small scales over the back of the head. No insignia, no text, no real brand.
// Head: a closed helm on the shared head (outfit-kit.js headSurf, broad face), 1.6 to 2.2 cm off the skull; the muzzle, the horns and the crest
// are the only things beyond that.
// Animated light: the embers breathe (6.4 s, a low flicker): one colour per material and per lit slot per frame.
// Public: OUTFIT_SETS, outfitById, prepareOutfits(yieldFn), attachOutfit(soldier, id, {team, lod}), fpArms(id), outfitTriangles, outfitPartStats.
import { BONE as B, SLOT as S, T, lerp, clamp, sstep, blend2, torsoSkin, armSkin, legAnat, armAnat, armFold, ARM_ROWS, buildSuit, buildGlove, buildBoot, buildBootDetail, buildGloveDetail, faceTo, screw, stitchLine, panel, defineOutfitSet, planeMap, knuckleGuard, fingerPath } from './outfit-kit.js?v=rc10.17';
import { skullPt, outHead, ringPt, hash, breathingLight, prestigeArms, srgb, mixc, setc, tileNoise } from './outfit-prestige-lib.js?v=rc10.17';

const TAU = Math.PI * 2, FINGER_R = [.0102, .0105, .0099, .0089];
const LANGS = ['fr', 'en', 'es', 'de', 'pt', 'it'];
const lang = () => { try { return (typeof document !== 'undefined' && document.documentElement && document.documentElement.lang) || 'fr'; } catch { return 'fr'; } };
const pick = a => a[Math.max(0, LANGS.indexOf(lang()))] || a[0];
/** Names in fr, en, es, de, pt, it. */
export const NAMES = ['DRAGON', 'DRAGON', 'DRAGÓN', 'DRACHE', 'DRAGÃO', 'DRAGO'];
/** Éclats, set from the measured detail (rule of the Prestige tier): the same for every colourway of the set. */
export const PRICE = 3300;       // detail index 1.64 x ÉCLIPSE (2 000), the rule of the Prestige tier: .handoff/prestige-3/scripts/out/stats.json

// cloth = undersuit, cloth2 = leather under the tassets and on the flanks, plate = the scales, plate2 = belly scutes, vambrace and greave shells,
// rubber = gloves and boots, metal = the scales' bright edges (their worn rims), accent = horns, claws, fins and spurs, glow = the embers (the
// gaps between the scales, the eyes, the throat), visor = the dark eye sockets and nostrils, team = the armbands and the belt cord
const PBR = { cloth: [.86, 0, 0, .8], cloth2: [.62, 0, 0, .25], plate: [.3, .62, 0, 0], plate2: [.42, .4, 0, 0], rubber: [.55, 0, 0, .12], metal: [.26, .9, .04, 0], accent: [.34, .2, .04, 0], glow: [.3, 0, 1.45, 0], visor: [.12, .4, 0, 0], team: [.5, .04, .12, .2] };
const CW = (id, names, pal, pbr = {}) => ({ id, setId: 'dragon', get name() { return pick(NAMES); }, get colorway() { return pick(names); }, names: NAMES, colorways: names, rarity: 'prestige', price: { eclats: PRICE }, palette: { pbr: { ...PBR, ...pbr }, ...pal } });
export const OUTFIT_SETS = [
  CW('dragon-braise', ['Braise', 'Ember', 'Brasa', 'Glut', 'Brasa', 'Brace'],
    { cloth: 0x1c1514, cloth2: 0x2e1611, plate: 0x8e170e, plate2: 0xc99a4a, rubber: 0x1c1512, metal: 0x1a0705, accent: 0xd4c19c, glow: 0xff3c08, visor: 0x0c0806, team: 0x6a4a3a, rim: 0x8a6a5c, lift: .04, fpGlove: 0x1f1714,
      pattern: { type: 5, scale: 16, strength: .2, a: 0x100d0c, b: 0x1d120e, plates: 0 } },
    { plate: [.28, .38, .02, 0], metal: [.42, .45, 0, 0], plate2: [.34, .7, .03, 0], glow: [.3, 0, 2.0, 0] }),
  CW('dragon-jade', ['Jade et bronze', 'Jade and Bronze', 'Jade y bronce', 'Jade und Bronze', 'Jade e bronze', 'Giada e bronzo'],
    { cloth: 0x18211d, cloth2: 0x3a2a1a, plate: 0x1f6a4c, plate2: 0xa8763a, rubber: 0x221a12, metal: 0xc99a4c, accent: 0xc9b48c, glow: 0x5effb4, visor: 0x0c1410, team: 0x5a6a52, rim: 0x66746c, lift: .025, fpGlove: 0x241c15,
      pattern: { type: 5, scale: 16, strength: .18, a: 0x111814, b: 0x2a1e14, plates: 0 } },
    { plate: [.3, .35, 0, 0], plate2: [.34, .8, .02, 0], glow: [.3, 0, 1.9, 0] }),
  CW('dragon-givre', ['Givre', 'Frost', 'Escarcha', 'Raureif', 'Geada', 'Brina'],
    { cloth: 0x18202a, cloth2: 0x2c3846, plate: 0xc9dced, plate2: 0x2e5684, rubber: 0x1e232b, metal: 0xc8e4ff, accent: 0xd8e4ee, glow: 0x4ab8ff, visor: 0x0c1824, team: 0x6a7684, rim: 0x6a7480, lift: .012, fpGlove: 0x2e343c,
      pattern: { type: 1, scale: 12, strength: .22, a: 0x5a6e82, b: 0x222c38, plates: 0 } },
    { plate: [.28, .3, .02, 0], plate2: [.3, .55, .02, 0], glow: [.3, 0, 2.2, 0] }),
];

// ---------------------------------------------------------------- small helpers
const norm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const W1 = w => () => w;       // one set of weights for a whole rigid piece: it slides over its neighbours instead of stretching
const tab = T2 => y => { if (y <= T2[0][0]) return T2[0]; for (let i = 0; i < T2.length - 1; i++) { const a = T2[i], b = T2[i + 1]; if (y <= b[0]) { const t = (y - a[0]) / (b[0] - a[0]); return a.map((v, k) => lerp(v, b[k], t)); } } return T2[T2.length - 1]; };
const flat = (x, y, z) => [x, 0, z - .004];

// ---------------------------------------------------------------- one scale
// Root up (+.5), tip down (-.54); a keel down its middle; LOD1 a six-sided one.
const SCALE = [[0, .5], [.4, .4], [.5, .1], [.42, -.22], [.2, -.46], [0, -.54], [-.2, -.46], [-.42, -.22], [-.5, .1], [-.4, .4]];
const SCALE_LO = [[0, .5], [.5, .14], [.32, -.38], [0, -.54], [-.32, -.38], [-.5, .14]];
/** A scale on map(u, v, h) (u across, v up): centre (u, v), width W and length L in metres, du / dv metres per map unit; the root flush at
 *  o.lift, the tip raised by o.tilt (it stands over the root of the row below), a keel. o: slot, skin, out, t, keel. */
function scale(m, map, u, v, W, L, du, dv, o) {
  const lift = o.lift ?? .0026, tilt = (o.tilt ?? .0075) * (m.lod === 2 ? .5 : 1), keel = m.lod === 0 ? (o.keel ?? .0011) : 0, dome = o.dome ?? .0009;
  const mp = (uu, vv, h) => { const ly = (vv - v) * dv / L, lx = (uu - u) * du / W, tt = clamp(.5 - ly, 0, 1.05); return map(uu, vv, h + lift + tilt * tt ** 1.4 + keel * Math.max(0, 1 - Math.abs(lx) * 3.2) * Math.sin(Math.PI * Math.min(1, tt))); };
  m.plate((m.lod === 0 ? SCALE : SCALE_LO).map(([x, y]) => [u + x * W / du, v + y * L / dv]), mp, { t: o.t ?? .0016, bevel: .0007, slot: o.slot ?? S.PLATE, skin: o.skin, round: 0, inner: m.lod === 0 ? (o.inner ?? 1) : 0, dome: m.lod === 0 ? dome : 0, crease: 44, out: o.out, skirt: o.skirt ?? .0012 });
}
/** Rows of scales over a region of map: rows [{ v, n, u0, u1, W, L }] from the top down; each row offset by half a scale from the one above. */
function scaleRows(m, map, rows, du, dv, o) {
  rows.forEach((r, j) => { const um = (r.u0 + r.u1) / 2, n = r.wrap ? r.n : Math.max(2, Math.round((r.u1 - r.u0) * du(um, r.v) / r.W)), step = (r.u1 - r.u0) / n;
    for (let i = 0; i < n; i++) { const u = r.u0 + (i + .5 + (j % 2 ? .5 : 0) * (r.wrap ? 1 : 0)) * step, k = r.size ? r.size(u) : 1, w = step * du(u, r.v) * (o.overlap ?? .955), l = r.L * (.92 + .16 * hash(i, j + 3)) * k;
      if (!r.wrap && (j % 2) && i === n - 1) continue;
      const uu = r.wrap ? u : r.u0 + (i + .5 + (j % 2 ? .5 : 0)) * step;
      if (o.skip && o.skip(uu, r.v)) continue;
      scale(m, map, uu, r.v, r.wrap ? r.W : w, l, du(uu, r.v), dv, { ...o, lift: (o.lift ?? .0026) + (o.overlap > 1 && i % 2 ? (o.t ?? .0016) + .0006 : 0), skin: o.skinAt ? W1(o.skinAt(...map(uu, r.v, 0))) : o.skin }); } });
}

// ---------------------------------------------------------------- the fitted tunic under the armour: [y, rx, rz front, rz back], 1.5 cm over the suit
const TT = [[1.02, .166, .127, .124], [1.06, .164, .124, .121], [1.14, .169, .125, .122], [1.22, .183, .132, .127], [1.3, .196, .139, .133], [1.37, .198, .137, .131], [1.42, .183, .127, .122], [1.455, .155, .111, .105], [1.48, .124, .094, .09], [1.505, .1, .081, .079]];
const ttAt = tab(TT);
const tP = (a, y, off = 0) => { const r = ttAt(y); return ringPt(a, y, r[1] + off, r[2] + off, r[3] + off, .004); };
/** The suit's own torso weights: the ends of the shoulder line keep up to 28 % of the arm's motion (outfit-kit.js buildSuit). */
const shoulderSkin = (x, y) => { const w = .28 * sstep(.13, .19, Math.abs(x)) * sstep(1.38, 1.44, y) * sstep(1.52, 1.47, y), b = torsoSkin(x, y); if (w < .01) return b; const o = []; for (let i = 0; i < b.length; i += 2) o.push(b[i], b[i + 1] * (1 - w)); o.push(x < 0 ? B.UAL : B.UAR, w); return o; };
function tunic(m) {
  const n = m.seg(48, 12), ys = []; for (let y = 1.02; y < 1.5; y += m.lod === 0 ? .035 : m.lod === 1 ? .08 : .14) ys.push(y); ys.push(1.505);
  m.grid(n, ys.length - 1, (u, v) => tP(u * TAU - Math.PI, ys[Math.round(v * (ys.length - 1))]), { wrapU: true, slot: S.CLOTH, skin: shoulderSkin, crease: 180, out: flat, ao: (x, y) => .7 + .3 * sstep(1.04, 1.15, y) });
  const nc = m.seg(22, 9);       // the high neck under the helm
  m.loft([[1.498, .1, .083, .006], [1.528, .082, .072, .003], [1.55, .068, .064, .001], [1.567, .062, .058, 0]].map(([y, rx, rz, cz]) => Array.from({ length: nc }, (_, i) => { const a = i / nc * TAU - Math.PI; return [rx * Math.sin(a), y, cz - rz * Math.cos(a)]; })), { slot: S.CLOTH, skin: (x, y) => blend2(B.CHE, B.NEC, y, 1.54, .03), crease: 180, out: (x, y, z) => [x, 0, z - .003], ao: .8 });
}

// ---------------------------------------------------------------- the scaled cuirass: an ember layer, scales on the chest and the back, belly scutes, dorsal fins
// Front: |a| < FR (narrower high up, the raised arms swing there); back: |a - PI| < BK, a free strip down the spine for the fins.
const FRa = y => lerp(.97, .8, sstep(1.28, 1.42, y)), BKa = .98;
const inFront = (a, y) => Math.abs(a) < FRa(y), inBack = a => Math.abs(Math.abs(a) - Math.PI) < BKa;
const EMB = .0011;       // the ember layer over the tunic
const CR_SKIN = (x, y) => torsoSkin(x, y);
/** Half width (radians round the chest) of the ventral band at height y. */
const VW = y => lerp(.6, .3, sstep(1.12, 1.3, y));
function cuirass(m) {
  // the ember layer: front (chest) and back panels, under the scales
  if (m.keep(1)) {
    panel(m, (u, v, h) => tP(u, v, EMB + h), -.84, .84, 1.248, y => 1.45 - .012 * (y / .84) ** 2, { t: .0005, nu: m.seg(18, 6), nv: m.seg(8, 3), slot: S.GLOW, skin: CR_SKIN, out: flat, edge: 0, round: .05, skirt: .0008 });
    panel(m, (u, v, h) => tP(u, v, EMB + h), Math.PI - .93, Math.PI + .93, 1.06, 1.462, { t: .0005, nu: m.seg(20, 6), nv: m.seg(12, 4), slot: S.GLOW, skin: CR_SKIN, out: flat, edge: 0, round: .05, skirt: .0008 });
  }
  const du = (a, y) => { const r = ttAt(y); return lerp(r[1], r[2], Math.abs(Math.cos(a))) * .92; };
  if (m.lod === 0) {
    const fr = [], bk = [];
    for (let j = 0; j < 7; j++) { const y = 1.438 - j * .0285, A = FRa(y), w0 = VW(y) + .025, size = u => 1.12 - .26 * Math.abs(u / A) ** 1.6 - .1 * sstep(1.3, 1.43, y); if (A - w0 > .12) for (const sg of [-1, 1]) fr.push({ v: y, n: 0, u0: sg < 0 ? -A : w0, u1: sg < 0 ? -w0 : A, W: .036, L: .048, size }); }
    for (let j = 0; j < 13; j++) { const y = 1.448 - j * .0305, size = u => 1.15 - .26 * Math.abs((u - Math.PI) / BKa) ** 1.5 - .08 * sstep(1.2, 1.06, y); bk.push({ v: y, n: 0, u0: Math.PI - BKa, u1: Math.PI + BKa, W: .04, L: .052, size }); }
    const OV = { overlap: 1.22, tilt: .0098, keel: .0008, dome: .0006 };
    scaleRows(m, (u, v, h) => tP(u, v, h), fr, du, 1, { slot: S.PLATE, skin: CR_SKIN, out: flat, lift: EMB + .0016, skip: (u, v) => v < 1.215, ...OV });
    scaleRows(m, (u, v, h) => tP(u, v, h), bk, du, 1, { slot: S.PLATE, skin: CR_SKIN, out: flat, lift: EMB + .0016, skip: u => Math.abs(u - Math.PI) < .06, ...OV });
  } else {
    // far: each row a raised band with a stepped lower edge (the rows still read)
    for (const [A0, A1, y0, y1, nr] of [[-.92, .92, 1.215, 1.44, m.lod === 1 ? 6 : 3], [Math.PI - BKa, Math.PI + BKa, 1.06, 1.45, m.lod === 1 ? 9 : 3]]) for (let j = 0; j < nr; j++) {
      const yt = lerp(y1, y0, j / nr), yb = lerp(y1, y0, (j + 1) / nr) - .006, nu = m.seg(36, 10);
      m.grid(nu, 2, (u, v) => { const a = lerp(A0, A1, u), sc = m.lod === 1 ? .004 * Math.abs(Math.sin(u * nu * Math.PI / 2)) : 0; return tP(a, v === 0 ? yt : v === .5 ? lerp(yt, yb, .7) : yb - sc, v === 0 ? EMB + .0012 : EMB + .0012 + .006 * v); }, { slot: S.PLATE, skin: CR_SKIN, crease: 60, out: flat });
    }
  }
  // the ventral band: fourteen plates from the belly to the throat, each under the one above (they telescope as he bends), in a contrasting material
  const BY = Array.from({ length: 15 }, (_, i) => 1.458 - i * .0284);
  for (let k = 0; k < BY.length - 1; k++) {
    const y1 = BY[k], y0 = BY[k + 1], ym = (y0 + y1) / 2, sk = CR_SKIN, w = VW(ym), n = m.seg(16, 5), last = k === BY.length - 2;
    const prof = k === 0 ? [[y1 + .0015, .0024], [y1, .0062], [y1 - .003, .0084]] : [[y1 + .009, .0024], [y1 + .002, .0042], [y1 - .0005, .0044], [y1 - .0042, .0084]];
    prof.push([ym, .0091], [y0 + .003, .0088], [y0, .0087], [y0 - .0004, last ? .0024 : .0064]);
    const rows = (m.lod === 2 ? [prof[0], prof[Math.floor(prof.length / 2)], prof[prof.length - 1]] : prof);
    const V = [], F = [], nn = rows.length; for (let i = 0; i <= n; i++) { const a = lerp(-w, w, i / n), sq = 1 - .45 * (Math.abs(a) / w) ** 6; for (const [y, off] of rows) V.push(tP(a, y, off * sq + .0024 * (1 - sq))); }
    for (let i = 0; i < n; i++) for (let j = 0; j < nn - 1; j++) { const a = i * nn + j, b = a + 1, c = a + nn, d = c + 1; F.push(a, c, b, b, c, d); }
    m.surf(V, F, { slot: S.PLATE2, skin: sk, crease: m.keep(0) ? 42 : 70, out: flat, ao: .92 });
  }
  // dorsal fins down the spine
  for (let i = 0; i < (m.keep(1) ? 7 : 3); i++) { const y = lerp(1.43, 1.1, i / (m.keep(1) ? 6 : 2)), hgt = lerp(.03, .018, i / 6); fin(m, p => tP(Math.PI, y, EMB + .0004), y, hgt, W1(torsoSkin(0, y)), i); }
}
/** A fin standing up from the middle of the back at height y: two plates back to back (no skirt), leaning down, in the sagittal plane. */
function fin(m, at, y, hgt, skin, i) {
  const base = at(), N = [1, 0, 0], up = norm([0, .55, 1]), along = [0, 1, 0];
  const LEAF = [[-1, 0], [1, 0], [.7, .3], [.2, .78], [-.2, 1], [-.45, .7], [-.8, .28]];
  const surf = (u, v) => [base[0], base[1] + u * .016 * (1 - .4 * v) - v * hgt * .3, base[2] + v * hgt * up[2] + u * .002];
  for (const sg of [-1, 1]) m.plate(LEAF, (u, v, h) => { const p = surf(u, v); return [p[0] + sg * N[0] * h, p[1], p[2]]; }, { t: .0017 * (1 - 0), bevel: .0007, slot: S.ACCENT, skin, round: m.keep(0) ? 1 : 0, inner: 1, dome: .0008, skirt: 0, crease: 44 });
  void along; void i;
}

// ---------------------------------------------------------------- belt and gorget
const BELT = [.181, .141, .137], BELT_Y = 1.012, BELT_SKIN = W1([B.PEL, 1]);       // on the hips, with the kilt's top under it
const bR = (a, y, off) => ringPt(a, y, BELT[0] + off, BELT[1] + off, BELT[2] + off, .004);
function belt(m) {
  const n = m.seg(64, 16), P = [[1.037, -.011], [1.0355, .0062], [1.032, .0098], [BELT_Y, .0108], [.9885, .0104], [.9855, .0098], [.9838, .0078]];
  m.loft((m.lod === 2 ? [P[0], P[3], P[6]] : P).map(([y, off]) => Array.from({ length: n }, (_, i) => bR(i / n * TAU - Math.PI, y, off))), { slot: S.RUBBER, skin: BELT_SKIN, crease: m.keep(0) ? 40 : 70, out: flat, ao: .92 });
  m.loft([[1.0158, .0108], [1.0148, .0122], [1.0092, .0122], [1.0082, .0108]].map(([y, off]) => Array.from({ length: n }, (_, i) => bR(i / n * TAU - Math.PI, y, off + .0001))), { slot: S.TEAM, skin: BELT_SKIN, crease: 60, noEdge: true, out: flat });
  // the buckle: a large scale of bright metal with an ember heart
  const R0 = BELT[1] + .011, bm = (u, v, h) => bR(u / R0, v, .0109 + h);
  m.plate(SCALE.map(([x, y]) => [x * .074, 1.014 + y * .07]), bm, { t: .0036, bevel: .0015, slot: S.METAL, skin: BELT_SKIN, round: m.keep(0) ? 1 : 0, inner: 1, dome: 0, crease: 46 });
  m.plate(SCALE.map(([x, y]) => [x * .036, 1.012 + y * .036]), (u, v, h) => bm(u, v, .0036 + .0003 + h), { t: .0018, bevel: .0007, slot: S.PLATE, skin: BELT_SKIN, round: 0, inner: 1, dome: .0008, crease: 46 });
  m.plate(Array.from({ length: 10 }, (_, i) => { const a = i / 10 * TAU; return [Math.cos(a) * .0062, 1.011 + Math.sin(a) * .0085]; }), (u, v, h) => bm(u, v, .0036 + .0003 + .0018 + .0008 + .0003 + h), { t: .0009, bevel: .0003, slot: S.GLOW, skin: BELT_SKIN, round: 0, inner: 0, crease: 50, noEdge: true });
}
function gorget(m) {
  // two rows of small scales round the base of the neck, over the tunic's high neck
  const gm = (a, y, h) => { const rx = lerp(.1, .087, (y - 1.498) / .032), rz = lerp(.083, .077, (y - 1.498) / .032); return [(rx + h) * Math.sin(a), y, .006 - (rz + h) * Math.cos(a)]; };
  if (m.lod === 0) scaleRows(m, gm, [{ v: 1.53, n: 18, u0: -Math.PI, u1: Math.PI, W: .03, L: .03, wrap: true }, { v: 1.511, n: 18, u0: -Math.PI + TAU / 36, u1: Math.PI + TAU / 36, W: .032, L: .032, wrap: true }], () => .09, 1, { slot: S.PLATE, skin: (x, y) => blend2(B.CHE, B.NEC, y, 1.54, .03), out: (x, y, z) => [x, 0, z - .006], lift: .0024, tilt: .005, inner: 0 });
  else m.loft([[1.505, .0012], [1.512, .006], [1.535, .0042], [1.545, .0012]].map(([y, h]) => Array.from({ length: m.seg(24, 8) }, (_, i) => gm(i / m.seg(24, 8) * TAU - Math.PI, y, h))), { slot: S.PLATE, skin: (x, y) => blend2(B.CHE, B.NEC, y, 1.54, .03), crease: 70, out: (x, y, z) => [x, 0, z - .006] });
}

// ---------------------------------------------------------------- tassets: scale rows on a leather half skirt round each thigh (carried by the thigh)
const KW = [.184, .14, .136], KT = .992;
const KS = tab([[.8, .087, .126, .115], [.84, .08, .132, .118], [.88, .07, .145, .122], [.93, .045, .166, .129], [.962, .022, .178, .135], [KT, 0, KW[0], KW[1]]]);
const tHem = u => .82 + (u < .5 ? .035 : .07) * (1 - Math.sin(Math.PI * u)) ** 1.4;
function tasPt(s, u, v, off) { const y = lerp(KT, tHem(u), v), r = KS(y), t = clamp(r[1] / .1, 0, 1), b = lerp(-.55 * t, Math.PI + .55 * t, u); return [s * (r[1] + (r[2] + off) * Math.sin(b)), y, .004 - (r[3] + off) * Math.cos(b)]; }
const tasSkin = s => { const TH = s < 0 ? B.THL : B.THR; return (x, y) => blend2(TH, B.PEL, y, .938, .026); };
function tassets(m) {
  for (const s of [-1, 1]) {
    const sk = tasSkin(s), nu = m.seg(20, 6), nv = m.seg(6, 2);
    for (const [off, sg, ao] of [[0, 1, .8], [-.0014, -1, .4]]) { if (sg < 0 && !m.keep(1)) continue; m.grid(nu, nv, (u, v) => tasPt(s, u, v, off), { slot: S.CLOTH2, skin: sk, crease: 180, ao, out: (x, y, z) => { const r = KS(y); return [sg * (x - s * r[1]), 0, sg * (z - .004)]; } }); }
    // three rows of large scales over the front and the outer side
    const map = (u, v, h) => tasPt(s, u, clamp((KT - v) / (KT - .82), 0, 1.15), h), du = (u, v) => Math.PI * KS(v)[2] * 1.05;
    if (m.lod === 0) scaleRows(m, map, [{ v: .9, n: 0, u0: .03, u1: .62, W: .056, L: .058 }, { v: .865, n: 0, u0: .03, u1: .62, W: .06, L: .062 }, { v: .83, n: 0, u0: .05, u1: .6, W: .064, L: .064 }], du, 1, { slot: S.PLATE, skin: sk, out: (x, y, z) => { const r = KS(y); return [x - s * r[1], 0, z - .004]; }, lift: .003, tilt: .008 });
    else for (let j = 0; j < (m.lod === 1 ? 3 : 2); j++) { const v0 = .3 + .7 * j / (m.lod === 1 ? 3 : 2), v1 = .3 + .7 * (j + 1) / (m.lod === 1 ? 3 : 2); m.grid(nu, 2, (u, v) => tasPt(s, u * .62, lerp(v0, v1 + .05, v), .0012 + .008 * v), { slot: S.PLATE, skin: sk, crease: 60, out: (x, y, z) => { const r = KS(y); return [x - s * r[1], 0, z - .004]; } }); }
  }
}

// ---------------------------------------------------------------- shoulders, arms, vambraces, elbow spurs, claws
/** The sleeve's surface at (u, y) (the kit's arm loft: ARM_ROWS radius, folds .55, relief; u = 0 on the outer side): a wrap on the upper arm
 *  sits on it instead of over a gap. Build time only. */
const sleeveR = (m, s, u, y) => { let i = 1; while (i < ARM_ROWS.length - 1 && ARM_ROWS[i][0] > y) i++; const [y0, r0] = ARM_ROWS[i - 1], [y1, r1] = ARM_ROWS[i], r = lerp(r0, r1, clamp((y - y0) / (y1 - y0), 0, 1)), a = s > 0 ? Math.PI / 2 - u : u - Math.PI / 2;
  return r * (1 + .55 * (m.lod === 0 ? 1 : .5) * armFold(s)(a, y) + armAnat(s, a, y)); };
const shCap = s => (u, v, h) => { const R = .097 + h, c = Math.cos(v), fl = 1 - .1 * sstep(.4, 1, v); return [s * (.2 + R * fl * Math.cos(u) * c + .004), 1.43 + R * Math.sin(v) * .96, R * 1.06 * Math.sin(u) * c]; };
/** A lame whose lower edge is cut into scales (n of them) between u0 and u1, top edge at vt, scale tips at vb. */
const scaleLame = (u0, u1, vt, vb, n) => { const o = [[u0, vt], [u1, vt]]; for (let i = 0; i <= n * 3; i++) { const t = 1 - i / (n * 3), ph = (t * n) % 1; o.push([lerp(u0, u1, t), vb + (vt - vb) * .45 * (1 - Math.sin(ph * Math.PI) ** .8)]); } return o.slice(0, 2).concat(o.slice(3, o.length - 1)); };
const vbR = y => lerp(.0585, .0685, (y - .93) / .17);
const vb = (s, u, y, h) => { const R = vbR(y) + h; return [s * .2 + s * R * Math.cos(u), y, -R * 1.05 * Math.sin(u)]; };
function arms(m) {
  for (const s of [-1, 1]) {
    const cap = shCap(s), ask = armSkin(s), F = s < 0 ? B.FAL : B.FAR, U = s < 0 ? B.UAL : B.UAR;
    // pauldron: four scale-edged lames, each over the one below; spikes along the top
    const L4 = [[[-1.02, .3], [1.02, .3], [.94, .84], [.3, 1.06], [-.3, 1.06], [-.94, .84]], scaleLame(-1.1, 1.1, .36, -.06, 4), scaleLame(-1.14, 1.14, -.02, -.42, 4), scaleLame(-1.16, 1.16, -.38, -.74, 5)];
    L4.forEach((o, i) => { const dh = .0156 - .0046 * i; if (m.lod === 2 && (i === 1 || i === 2)) return;
      m.plate(o, (u, v, h) => cap(u, v, h + dh), { t: .0038, bevel: .0015, slot: i === 0 ? S.PLATE2 : S.PLATE, skin: ask, crease: 46, out: () => [s, .3, 0], dome: .0015, inner: 1, round: i === 0 ? .5 : 0 }); });
    for (let k = 0; k < (m.keep(1) ? 5 : 3); k++) { const kk = m.keep(1) ? k - 2 : (k - 1) * 2, u = kk * .4, v = .74 - .05 * Math.abs(kk), p = cap(u, v, .0156 + .0038), q = cap(u, v, .03), n = norm([q[0] - p[0] + s * .012, q[1] - p[1] + .01, q[2] - p[2]]), hgt = .036 - .006 * Math.abs(kk);
      m.revolve([[.0085, -.0008], [.0068, hgt * .3], [.0042, hgt * .62], [.0018, hgt * .88], [.0002, hgt]], { sides: m.keep(0) ? 8 : 5, slot: S.ACCENT, skin: ask, m: faceTo(p, n, [0, 0, 1]).multiply(T(0, 0, 0, 0, 0, s * -.3)), crease: 30 }); }
    // upper arm: three rows of scales round its outer half
    const ua = (u, y, h) => { const R = .071 + h; return [s * .2 + s * R * Math.cos(u), y, -R * 1.04 * Math.sin(u)]; };
    if (m.lod === 0) scaleRows(m, ua, [{ v: 1.33, n: 0, u0: -1.6, u1: 1.6, W: .036, L: .042 }, { v: 1.302, n: 0, u0: -1.6, u1: 1.6, W: .037, L: .043 }, { v: 1.274, n: 0, u0: -1.6, u1: 1.6, W: .037, L: .043 }], () => .071, 1, { slot: S.PLATE, skinAt: () => [U, 1], out: (x, y, z) => [x - s * .2, 0, z], lift: .0012, tilt: .006, inner: 0 });
    else panel(m, ua, -1.5, 1.5, 1.245, 1.355, { t: .006, nu: m.seg(10, 4), nv: 2, slot: S.PLATE, skin: U, out: (px, py, pz) => [px - s * .2, 0, pz], edge: .1, round: .3 });
    // armband (the side's colour), open over the crook of the elbow (the forearm folds up there)
    panel(m, (u, y, h) => { const R = sleeveR(m, s, u, y) + .0012 + h; return [s * .2 + s * R * Math.cos(u), y, -R * 1.03 * Math.sin(u)]; }, -1.9, .75, 1.215, 1.235, { t: .0034, nu: m.seg(18, 6), nv: 2, slot: S.TEAM, skin: ask, out: (px, py, pz) => [px - s * .2, 0, pz], edge: .12, round: .2, crease: 48, noEdge: true });
    // vambrace: a dark shell, an ember face under three rows of scales, a crest of three fins along the outer side
    panel(m, (u, y, h) => vb(s, u, y, h), -2.9, 2.9, .935, 1.088, { t: .0062, nu: m.seg(18, 6), nv: m.seg(6, 2), slot: S.PLATE2, skin: F, out: (px, py, pz) => [px - s * .2, 0, pz], edge: .1, round: .25, dome: 0, crease: m.keep(0) ? 32 : 50 });
    if (m.keep(1)) panel(m, (u, y, h) => vb(s, u, y, h + .0062 + .0009), -1.95, 1.95, .945, 1.08, { t: .0004, nu: m.seg(18, 6), nv: m.seg(6, 2), slot: S.GLOW, skin: F, out: (px, py, pz) => [px - s * .2, 0, pz], edge: 0, round: .1, skirt: .0004 });
    if (m.lod === 0) scaleRows(m, (u, y, h) => vb(s, u, y, h), [{ v: 1.062, n: 0, u0: -1.85, u1: 1.85, W: .032, L: .036 }, { v: 1.037, n: 0, u0: -1.85, u1: 1.85, W: .032, L: .036 }, { v: 1.012, n: 0, u0: -1.85, u1: 1.85, W: .031, L: .035 }, { v: .987, n: 0, u0: -1.85, u1: 1.85, W: .03, L: .034 }, { v: .963, n: 0, u0: -1.85, u1: 1.85, W: .029, L: .032 }], (u, y) => vbR(y), 1, { slot: S.PLATE, skinAt: () => [F, 1], out: (px, py, pz) => [px - s * .2, 0, pz], lift: .0062 + .0016, tilt: .0055, inner: 0 });
    else if (m.lod === 1) panel(m, (u, y, h) => vb(s, u, y, h + .0066), -1.85, 1.85, .95, 1.075, { t: .004, nu: m.seg(8, 3), nv: 2, slot: S.PLATE, skin: F, out: (px, py, pz) => [px - s * .2, 0, pz], edge: .1, round: .3 });
    // elbow: a pointed cop, a spur behind
    if (m.keep(1)) { const el = (u, y, h) => { const R = .063 + h + .009 * Math.max(0, 1 - ((y - 1.155) / .045) ** 2) * Math.max(0, -Math.sin(u)); return [s * .2 + s * R * Math.cos(u), y, -R * 1.04 * Math.sin(u)]; }, esk = ask;       // weighted like the sleeve under it
      panel(m, el, -2.35, -.8, 1.125, 1.195, { t: .0058, nu: m.seg(8, 3), nv: m.seg(5, 2), slot: S.PLATE, skin: esk, out: (px, py, pz) => [px - s * .2, 0, pz], edge: .14, round: .55, dome: .002, crease: m.keep(0) ? 32 : 50 });
      if (m.keep(1)) { const p = el(-Math.PI / 2, 1.15, .0058 + .0012), M = faceTo(p, [0, -.25, 1], [1, 0, 0]); m.revolve([[.0062, -.0008], [.0048, .008], [.0024, .017], [.0002, .026]], { sides: m.keep(0) ? 7 : 5, slot: S.ACCENT, skin: esk, m: M, crease: 30 }); } }
  }
}
/** Claws on the fingertips of the kit's glove (third person): a hooked talon over each tip and the thumb. */
function claws(m) {
  for (const s of [-1, 1]) { const H = s < 0 ? B.HAL : B.HAR;
    for (let i = 0; i < (m.keep(1) ? 4 : 0); i++) { const f = fingerPath(s, i), n = f.pts.length, tip = f.pts[n - 1], prev = f.pts[n - 2], bk = f.back[n - 1], r = FINGER_R[i], d = norm([tip[0] - prev[0], tip[1] - prev[1], tip[2] - prev[2]]);
      m.tube([[tip[0] - d[0] * .007 + bk[0] * r * .75, tip[1] - d[1] * .007 + bk[1] * r * .75, tip[2]], [tip[0] + d[0] * .005 + bk[0] * r * .85, tip[1] + d[1] * .005 + bk[1] * r * .85, tip[2]], [tip[0] + d[0] * .016 - bk[0] * r * .15, tip[1] + d[1] * .016 - bk[1] * r * .15, tip[2]]], t => r * .92 * (1 - .88 * t), { slot: S.ACCENT, skin: H, sides: m.keep(0) ? 5 : 4, n: m.keep(0) ? 6 : 4, crease: 50 }); }
    // scales on the back of the hand
    if (m.lod === 0 && false) { const x = s * .2, bm = (u, v, h) => [x + s * (.0262 + .0022 + h - .011 * u * u / .0006), .848 + v, u - .006 + 0 * h];
      for (const [v, n] of [[.012, 3], [-.004, 3]]) for (let i = 0; i < n; i++) { const u = lerp(-.016, .016, n > 1 ? i / (n - 1) : .5) + (v < 0 ? .006 : 0); scale(m, (uu, vv, h) => [x + s * (.0262 + .0028 + h), .848 + vv, uu - .006], u, v, .014, .016, 1, 1, { slot: S.PLATE, skin: H, out: () => [s, 0, 0], lift: .0012, tilt: .0035 }); }
      void bm; }
  }
}

// ---------------------------------------------------------------- legs: pointed knee cops with spurs, scaled greaves, ankle wraps
const legAt = (s, u, y, r) => [s * .1 + r * Math.sin(u), y, .004 - r * 1.08 * Math.cos(u)];
const SHIN = tab([[.2, .074], [.25, .077], [.3, .078], [.35, .078], [.4, .077], [.45, .077], [.5, .08]]);
const KNE = tab([[.445, .075], [.5, .078], [.55, .079], [.6, .083], [.645, .09]]);
const LEGR = (() => { const t = tab([[.13, .052], [.18, .056], [.24, .06], [.28, .063], [.31, .065], [.345, .067], [.4, .07], [.47, .07], [.52, .071], [.57, .074], [.65, .083], [.75, .094], [.79, .098], [.85, .1]]); return y => t(y)[1]; })();
function legs(m) {
  for (const s of [-1, 1]) {
    const SH = s < 0 ? B.SHL : B.SHR, TH = s < 0 ? B.THL : B.THR, x = s * .1, ksk = (px, py) => blend2(SH, TH, py, .515, .03), out = (px, py, pz) => [px - x, 0, pz];
    // greave: a dark shell on the shin, an ember strip, rows of scales
    const gv = (u, y, h) => legAt(s, u, y, SHIN(y)[1] + .0045 + h + .004 * Math.max(0, Math.cos(u)) ** 2);
    panel(m, gv, -1.55, 1.55, .29, u => .448 - .022 * (u / 1.55) ** 2, { t: .006, nu: m.seg(14, 5), nv: m.seg(7, 3), slot: S.PLATE2, skin: SH, out, edge: .12, round: .55, dome: 0, crease: m.keep(0) ? 30 : 48 });
    if (m.keep(1)) panel(m, (u, y, h) => gv(u, y, h + .0069), -1.36, 1.36, .3, .43, { t: .0004, nu: m.seg(14, 5), nv: m.seg(7, 3), slot: S.GLOW, skin: SH, out, edge: 0, round: .1, skirt: .0004 });
    if (m.lod === 0) scaleRows(m, gv, [{ v: .42, n: 0, u0: -1.35, u1: 1.35, W: .038, L: .04 }, { v: .394, n: 0, u0: -1.35, u1: 1.35, W: .038, L: .04 }, { v: .368, n: 0, u0: -1.35, u1: 1.35, W: .037, L: .039 }, { v: .342, n: 0, u0: -1.35, u1: 1.35, W: .035, L: .037 }, { v: .317, n: 0, u0: -1.35, u1: 1.35, W: .033, L: .035 }], (u, y) => SHIN(y)[1] + .005, 1, { slot: S.PLATE, skinAt: () => [SH, 1], out, lift: .0062 + .0016, tilt: .0055, inner: 0 });
    else if (m.lod === 1) panel(m, (u, y, h) => gv(u, y, h + .0066), -1.35, 1.35, .31, .43, { t: .004, nu: m.seg(8, 3), nv: 2, slot: S.PLATE, skin: SH, out, edge: .1, round: .3 });
    // scale leggings down the thigh (front and outer side; the back is left free for the calf in a deep crouch), embers between them
    { const u0 = s > 0 ? -.55 : -1.95, u1 = s > 0 ? 1.95 : .55, tr = (u, y) => LEGR(y) * (1 + legAnat(s, u, y)), tm = (u, y, h) => legAt(s, u, y, tr(u, y) + .0036 + h), tsk = (px, py) => blend2(TH, B.PEL, py, .938, .026);
      if (m.keep(1)) panel(m, (u, y, h) => tm(u, y, h - .0018), u0 + .03, u1 - .03, .632, .805, { t: .0004, nu: m.seg(16, 6), nv: m.seg(7, 3), slot: S.GLOW, skin: tsk, out, edge: 0, round: .1, skirt: .0004 });
      if (m.lod === 0) scaleRows(m, tm, Array.from({ length: 6 }, (_, j) => ({ v: .786 - j * .029, n: 0, u0: u0 + .05, u1: u1 - .05, W: .042, L: .046 })), (u, y) => tr(u, y), 1, { slot: S.PLATE, skin: tsk, out, lift: .0008, tilt: .0062, inner: 0 });
      else if (m.lod === 1) panel(m, (u, y, h) => tm(u, y, h + .002), u0 + .05, u1 - .05, .64, .8, { t: .004, nu: m.seg(12, 4), nv: 3, slot: S.PLATE, skin: tsk, out, edge: .1, round: .3 }); }
    // calf straps
    if (m.keep(1)) for (const y of [.315]) m.grid(m.seg(14, 5), 2, (u, v) => { const a = lerp(1.15, TAU - 1.15, u), yy = y + (v - .5) * .014; return legAt(s, a, yy, LEGR(yy) * (1 + legAnat(s, a, yy)) * (1 + .04 * Math.max(0, -Math.cos(a))) + .0026 + .0014 * Math.sin(v * Math.PI)); }, { slot: S.RUBBER, skin: SH, crease: 70, out: (px, py, pz) => [px - x, 0, pz - .004] });
    // knee: a lame on the thigh, the pointed cop with a keel and a spur, a lame on the shin
    const kr = y => KNE(y)[1] + .004, kc = (u, y, h) => legAt(s, u, y, kr(y) + h + .015 * Math.max(0, 1 - (u / 1.05) ** 2) * Math.max(0, 1 - ((y - .53) / .06) ** 2) + .006 * Math.max(0, 1 - Math.abs(u) / .35) * Math.max(0, 1 - ((y - .53) / .05) ** 2));
    if (m.keep(1)) panel(m, (u, y, h) => legAt(s, u, y, LEGR(y) + .0036 + h), -.8, .8, .596, .626, { t: .0055, nu: m.seg(8, 3), nv: 2, slot: S.PLATE, skin: TH, out, edge: .15, round: .45 });
    if (m.keep(1)) panel(m, (u, y, h) => legAt(s, u, y, SHIN(Math.min(y, .47))[1] - .0015 + h), -.8, .8, .452, .476, { t: .0055, nu: m.seg(8, 3), nv: 2, slot: S.PLATE, skin: SH, out, edge: .15, round: .45 });
    panel(m, kc, -.86, .86, .485, .584, { t: .0068, nu: m.seg(10, 4), nv: m.seg(7, 3), slot: S.PLATE, skin: ksk, out, edge: .12, round: .55, dome: 0, crease: m.keep(0) ? 28 : 48 });
    if (m.keep(1)) { const p = kc(0, .515, .0068 + .001), M = faceTo(p, [0, -.55, -1], [1, 0, 0]); m.revolve([[.0068, -.0008], [.005, .007], [.0026, .015], [.0002, .022]], { sides: m.keep(0) ? 7 : 5, slot: S.ACCENT, skin: ksk, m: M, crease: 30 }); }
    // ankle: a scaled wrap over the boot top
    m.revolve([[.0715, .282], [.0752, .278], [.0758, .262], [.0752, .246], [.0715, .242]], { sides: m.seg(18, 8), slot: S.PLATE2, skin: SH, m: T(x, 0, .006, 0, 0, 0, 1, 1, 1.1), crease: 50 });
  }
}

// ---------------------------------------------------------------- the horned helm: shell with a short broad muzzle, brows, eyes, nostrils, fangs, horns, crest, scales
const H = B.HEA, HEAD_Cz = -.012;
const SD = norm([0, -.15, -1]), SN_L = .052;
const snoutF = (lon, lat) => { const v = lat > -.46 ? clamp((.3 - lat) / .76, 0, 1) ** 1.1 * sstep(.3, .1, lat) : clamp((lat + .9) / .44, 0, 1) ** .65; const w = lerp(.58, .36, clamp((.3 - lat) / .76, 0, 1) ** .8), q = Math.abs(lon / w); return q >= 1 ? 0 : v * (1 - q ** 3) ** .5; };
const hp0 = (lon, lat, off = 0) => skullPt(lon, lat, .0165 + .0025 * sstep(.4, 1.3, lat) - .004 * sstep(.95, 1.45, lat) + .01 * sstep(-.6, -.86, lat) * sstep(1.3, 2.4, Math.abs(lon)) + off, 0);
const hp = (lon, lat, off = 0) => { const p = hp0(lon, lat, off), f = snoutF(lon, lat) * SN_L; return [p[0] + SD[0] * f, p[1] + SD[1] * f, p[2] + SD[2] * f]; };
const hLo = lon => lerp(-1.02, -.84, sstep(1.2, 2.4, Math.abs(lon)));
const hN = (lon, lat) => { const p = hp(lon, lat), a = hp(lon + .002, lat), b = hp(lon, lat + .002), u = [a[0] - p[0], a[1] - p[1], a[2] - p[2]], v = [b[0] - p[0], b[1] - p[1], b[2] - p[2]], n = norm([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]), o = outHead(...p); return n[0] * o[0] + n[1] * o[1] + n[2] * o[2] < 0 ? [-n[0], -n[1], -n[2]] : n; };
const hm = (lon, lat, h) => { const p = hp(lon, lat), n = hN(lon, lat); return [p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h]; };
const sag = (d, th) => { const R0 = .105, dir = norm([d / R0, Math.sin(th), -Math.cos(th)]); return [Math.atan2(dir[0], -dir[2]), Math.asin(dir[1])]; };
function helm(m) {
  const nu = m.lod === 0 ? 88 : m.lod === 1 ? 36 : 18, nv = m.lod === 0 ? 32 : m.lod === 1 ? 12 : 6;
  const latAt = (lon, v) => v < .6 ? lerp(hLo(lon), .35, v / .6) : lerp(.35, 1.5707, (v - .6) / .4);
  m.grid(nu, nv, (u, v) => { const lon = u * TAU - Math.PI; return hp(lon, latAt(lon, v)); }, { wrapU: true, capB: true, slot: S.PLATE, skin: H, crease: m.lod === 2 ? 50 : 34, out: outHead, ao: (x, y) => .7 + .3 * sstep(1.6, 1.74, y) });
  m.tube(Array.from({ length: 49 }, (_, i) => { const lon = i / 48 * TAU - Math.PI; return hp(lon, hLo(lon) + .012, -.0012); }), .0036, { slot: S.METAL, skin: H, sides: m.keep(1) ? 5 : 3, n: m.seg(64, 16), cap: false, crease: 80 });
  // heavy brows swept up toward the horns
  for (const s of [-1, 1]) m.plate([[s * .16, .2], [s * .5, .26], [s * .86, .44], [s * .9, .52], [s * .52, .38], [s * .18, .3]], (u, v, h) => hm(u, v, .0004 + h), { t: .0058, bevel: .0022, slot: S.PLATE2, skin: H, round: m.keep(0) ? 1 : 0, inner: 1, dome: .002, crease: 40 });
  // eyes: a dark socket, a slanted ember slit
  for (const s of [-1, 1]) {
    const e = (sx, sy, n) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU, c = Math.cos(a), sn = Math.sin(a); return [s * (.4 + sx * c), .1 + sy * sn * (1 - .3 * Math.abs(c)) + .05 * c]; });
    m.plate(e(.19, .06, m.keep(0) ? 14 : 8), (u, v, h) => hm(u, v, .0003 + h), { t: .0012, bevel: .0005, slot: S.VISOR, skin: H, round: 0, inner: 0, crease: 50, noEdge: true });
    m.plate(e(.15, .028, 10), (u, v, h) => hm(u, v, .0003 + .0012 + .0003 + h), { t: .0008, bevel: .0003, slot: S.GLOW, skin: H, round: 0, inner: 0, crease: 50, noEdge: true });
  }
  // nostrils on the muzzle's tip, the mouth line, fangs along it
  for (const s of [-1, 1]) {
    m.plate(Array.from({ length: 8 }, (_, i) => { const a = i / 8 * TAU; return [s * .08 + Math.cos(a) * .035, -.4 + Math.sin(a) * .022]; }), (u, v, h) => hm(u, v, .0003 + h), { t: .001, bevel: .0004, slot: S.VISOR, skin: H, round: 0, inner: 0, crease: 50, noEdge: true });
    const mouth = t => [s * lerp(.04, .5, t), lerp(-.6, -.5, t * t)];
    if (m.keep(1)) m.tube(Array.from({ length: 9 }, (_, i) => hm(...mouth(i / 8), .0006)), .0013, { slot: S.VISOR, skin: H, sides: 4, n: 14 });
    if (m.keep(1)) for (let k = 0; k < (m.keep(0) ? 5 : 2); k++) { const t = .12 + k * .18, [lo, la] = mouth(t), p = hm(lo, la - .02, .0008), d = hN(lo, la - .02), M = faceTo(p, [d[0] * .4, -1, d[2] * .4], [1, 0, 0]); m.revolve([[.0032, .004], [.0026, -.001], [.0012, -.007], [.0002, -.011 + .002 * (k % 2)]], { sides: 5, slot: S.ACCENT, skin: H, m: M.multiply(T(0, .002, 0)), crease: 30 }); }
  }
  // horns: ribbed, from the temples, swept back and a little up; a boss round each root
  for (const s of [-1, 1]) {
    const r0 = hp(s * .86, .5, -.005), path = [r0, [r0[0] + s * .018, r0[1] + .036, r0[2] + .03], [r0[0] + s * .034, r0[1] + .066, r0[2] + .088], [r0[0] + s * .04, r0[1] + .074, r0[2] + .148], [r0[0] + s * .036, r0[1] + .094, r0[2] + .19]];
    m.tube(path, t => .0158 * (1 - .9 * t ** 1.1) + .0007, { slot: S.ACCENT, skin: H, sides: m.keep(0) ? 10 : m.keep(1) ? 6 : 4, n: m.seg(24, 6), ribs: 11, ribDepth: .09, crease: 60 });
    m.plate(Array.from({ length: m.keep(0) ? 12 : 8 }, (_, i) => { const a = i / (m.keep(0) ? 12 : 8) * TAU; return [s * .86 + Math.cos(a) * .17, .52 + Math.sin(a) * .14]; }), (u, v, h) => hm(u, v, .0003 + h), { t: .0042, bevel: .0016, slot: S.PLATE2, skin: H, round: 0, inner: 1, dome: .0012, crease: 46 });
  }
  // the crest: fins from the brow over the crown
  if (m.keep(1)) for (let i = 0; i < (m.keep(0) ? 6 : 3); i++) { const th = lerp(.62, 2.25, i / (m.keep(0) ? 5 : 2)), [lo, la] = sag(0, th), base = hp(lo, la, .0004), hgt = lerp(.026, .016, i / 5), back = norm([0, Math.cos(th) * .4 + .25, Math.sin(th) * .4 + .9]), up = hN(lo, la);
    const surf = (u, v) => { const k = 1 - .55 * v; return [base[0], base[1] + up[1] * v * hgt + back[1] * (u * .013 * k + v * .012), base[2] + up[2] * v * hgt + back[2] * (u * .013 * k + v * .012)]; };
    const LEAF = [[-1, 0], [1, 0], [.65, .3], [.25, .75], [-.05, 1], [-.4, .62], [-.8, .25]];
    for (const sg of [-1, 1]) m.plate(LEAF, (u, v, h) => { const p = surf(u, v); return [p[0] + sg * h, p[1], p[2]]; }, { t: .0016, bevel: .0006, slot: S.ACCENT, skin: H, round: m.keep(0) ? 1 : 0, inner: 1, dome: .0006, skirt: 0, crease: 44 }); }

}

/** The helm's scales (a build step of their own: they are many). */
// small scales over the crown, the back of the head and the cheeks; two build steps (rows 0-4, then rows 5-8 and the cheeks), each under ~20 ms
const helmScalesA = m => helmScales(m, 0, 5, false), helmScalesB = m => helmScales(m, 5, 9, true);
function helmScales(m, j0, j1, cheeks) {
  if (m.lod === 0) {
    const sc = (lon, la, w, l) => scale(m, (u, v, h) => hm(u, v, h), lon, la, w, l, .09 * Math.cos(la), .105, { slot: S.PLATE, skin: H, out: outHead, lift: .0004, tilt: .004 });
    const hornish = (lon, la) => Math.hypot(Math.abs(lon) - .86, (la - .52) * 1.2) < .3;
    // over the crown (a strip left for the crest) and down the back of the head
    for (let j = j0; j < j1; j++) { const la = 1.22 - j * .2, w = .026 + .004 * Math.min(1, j / 4), span = la > .7 ? Math.PI - .14 : Math.PI - .95, n = Math.max(4, Math.round(2 * span * .1 * Math.cos(la) / (w * .92)));
      for (let i = 0; i < n; i++) { const t = (i + .5 + (j % 2) * .5) / (n + .5), lon = lerp(Math.PI - span, Math.PI + span, t), lo = lon > Math.PI ? lon - TAU : lon; if (la > .7 && Math.abs(lo) < .14) continue; if (hornish(lo, la)) continue; if (la <= .7 && Math.abs(lo) < .95) continue; sc(lo, la, w, w * 1.12); } }
    // the cheeks
    if (cheeks) for (const s of [-1, 1]) for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) sc(s * (.66 + i * .2 + (j % 2) * .1), -.12 - j * .19, .018, .024);
  }
}

// ---------------------------------------------------------------- close range: edges, rivets, stitches, boots and gloves
function kitDetail(m) { for (const s of [-1, 1]) { buildGloveDetail(m, s, { slotPalm: S.RUBBER }); buildBootDetail(m, s, { slotLace: S.RUBBER }); } }
function detail(m) {
  // rivets along the vambraces' and greaves' shells, the belt's stitches
  for (const s of [-1, 1]) { const F = s < 0 ? B.FAL : B.FAR, SH = s < 0 ? B.SHL : B.SHR;
    for (const y of [.31, .415]) for (const u of [-1.12, 1.12]) { const a = legAt(s, u, y, SHIN(y)[1] + .0045 + .006 - .0002 + .004 * Math.max(0, Math.cos(u)) ** 2), b = legAt(s, u, y, 1); screw(m, a, [b[0] - a[0], 0, b[2] - a[2]], { r: .0018, h: .001, skin: SH, slot: S.METAL }); } }
  for (const dv of [.019, -.019]) stitchLine(m, Array.from({ length: 49 }, (_, i) => bR(i / 48 * TAU - Math.PI, BELT_Y + dv * .9, .0108 + .0005)), { skin: BELT_SKIN, n: 140, slot: S.CLOTH2, r: .0007 });
  // the tassets' leather: a stitched edge
  for (const s of [-1, 1]) stitchLine(m, Array.from({ length: 25 }, (_, i) => tasPt(s, i / 24, .97, .0007)), { skin: tasSkin(s), n: 60, slot: S.RUBBER, r: .0007 });
}
const DETAIL_PARTS = [kitDetail, detail];

// ---------------------------------------------------------------- assembly
const PARTS = [
  m => buildSuit(m, { slot: S.CLOTH, slotLegs: S.CLOTH, folds: .55, blouse: false }),
  m => { for (const s of [-1, 1]) buildBoot(m, s, { slot: S.RUBBER, slotToe: S.PLATE2, slotRand: S.RUBBER, slotSole: S.RUBBER, slotMid: S.RUBBER, slotTongue: S.RUBBER, slotPanel: S.RUBBER }); },
  m => { for (const s of [-1, 1]) buildGlove(m, s, { slot: S.RUBBER, slotKnuckle: S.PLATE, slotBack: S.PLATE, slotCuff: S.RUBBER, cuff: false }); },
  legs, tunic, cuirass, belt, tassets, gorget, arms, claws, helm, helmScalesA, helmScalesB,
];
const NAMES_P = ['suit', 'boots', 'gloves', 'legs', 'tunic', 'cuirass', 'belt', 'tassets', 'gorget', 'arms', 'claws', 'helm', 'helmScales', 'helmScales2'];
const SET = defineOutfitSet(OUTFIT_SETS, PARTS, DETAIL_PARTS, null, NAMES_P);
export const { outfitById, prepareOutfits, outfitTriangles, outfitDetailTriangles, outfitPartStats } = SET;
/** Build steps for the test tools (interpenetration check): the same lists the set is built from. */
export const TOOLING = { parts: PARTS, detailParts: DETAIL_PARTS, names: NAMES_P, detailNames: ['kitdetail', 'detail'], kit: ['suit', 'boots', 'gloves', 'kitdetail'] };

// ---------------------------------------------------------------- the embers breathe: a slow 6.4 s swell, a low flicker
export const ember = t => { const p = .5 + .5 * Math.sin(t * TAU / 6.4), f = .95 + .03 * Math.sin(t * 13.7) + .02 * Math.sin(t * 23.3 + 1.1); return (.42 + .58 * p * p) * f; };
/** The scales' bright edges warm up after the embers (0.7 s later), as hot metal does. */
export const rimHeat = t => .82 + .3 * ember(t - .7);
const lit = breathingLight(SET, t => ({ [S.GLOW]: ember(t), [S.METAL]: rimHeat(t) }), 'dragon');
export function attachOutfit(soldier, id, opts = {}) { return lit(soldier, id, opts); }

// ---------------------------------------------------------------- first person: scaled sleeves with ember seams; claws over the knuckles, a scaled cuff
function sleevePainter(pal) {
  const sc = srgb(pal.plate), ed = srgb(pal.metal), em = srgb(pal.glow), cl = srgb(pal.cloth), n2 = tileNoise(13, 64), tmp = [0, 0, 0];
  return (u, v, out) => {
    if (v > .7) { setc(out, cl, .85 + .2 * n2(u, v)); return; }
    // rows of scales: each row offset by half a scale; the root covered by the row above, an ember line in the gaps
    const R = 9, C = 10, row = Math.floor(v * R), fv = v * R - row, fu = (u * C + (row % 2) * .5) % 1, dx = Math.abs(fu - .5) * 2, tipY = .35 + .65 * Math.sqrt(Math.max(0, 1 - dx * dx));
    if (fv > tipY) { const g = (fv - tipY) / (1 - tipY + 1e-3); mixc(em, [0, 0, 0], .25 + .5 * g, tmp); setc(out, tmp, 1); return; }
    const edge = Math.min(fv / .12, (tipY - fv) / .1, (1 - dx) / .12), shade = .72 + .28 * fv / tipY + .12 * (1 - dx);
    mixc(sc, ed, edge < 1 ? .55 * (1 - edge) : 0, tmp); setc(out, tmp, shade * (.9 + .15 * n2(u * 2, v * 2)));
    if (dx < .06 && fv < tipY * .9) setc(out, out, 1.2);       // the keel
  };
}
function handKit(pal) {
  return (m, s) => {
    knuckleGuard(m, (u, v, h) => [u * .045, .064 + v * .024 - .006 * u * u, -.0168 - h], [-.65, -.22, .22, .65], { slot: S.PLATE, skin: 0, out: () => [0, 0, -1], t: .003, bump: .003, nu: 26 });
    // knuckle claws: a hooked talon from each knuckle over the first joint
    const KX = [.0285, .0095, -.0098, -.0285];
    for (let i = 0; i < 4; i++) { const x = KX[i] * s, L = i === 3 ? .019 : .024; m.tube([[x, .076, -.0205], [x, .09, -.0255], [x, .078 + L, -.0235], [x, .08 + L * 1.2, -.0168]], t => .0062 * (1 - .88 * t ** 1.2), { slot: S.ACCENT, skin: 0, sides: 7, n: 9, crease: 50 }); }
    // the back of the hand: two rows of scales over an ember seam
    m.plate([[-.03, .012], [.03, .012], [.032, .05], [-.032, .05]], planeMap([0, 0, -.0172], [1, 0, 0], [0, 1, 0], -1), { t: .0006, bevel: .0002, slot: S.GLOW, skin: 0, inner: 0, round: 0 });
    for (const [y, n] of [[.044, 3], [.026, 4]]) for (let i = 0; i < n; i++) { const x = lerp(-.022, .022, n > 1 ? i / (n - 1) : .5); scale(m, planeMap([0, 0, -.0172], [1, 0, 0], [0, 1, 0], -1), x, y, .017, .021, 1, 1, { slot: S.PLATE, skin: 0, lift: .0008, tilt: .0032 }); }
    // the wrist: a cuff of scale lames
    m.revolve([[.041, .004], [.0455, -.006], [.0495, -.03], [.0515, -.052], [.0495, -.056]], { sides: 22, slot: S.PLATE2, skin: 0, m: T(0, 0, .002, 0, 0, 0, 1, 1, .74), crease: 55, capA: false });
    for (let k = 0; k < 2; k++) m.revolve([[.0498, -.012 - k * .02], [.0532, -.016 - k * .02], [.0532, -.026 - k * .02], [.0505, -.03 - k * .02]], { sides: 22, slot: S.PLATE, skin: 0, m: T(0, 0, .002, 0, 0, 0, 1.01, 1, .75), crease: 45 });
    void pal;
  };
}
/** First-person sleeves and gloves of a colourway. */
export function fpArms(id) { const def = SET.outfitById(id); return def ? prestigeArms(def.id, def.palette, { paint: sleevePainter(def.palette), kit: handKit(def.palette), wave: ember, glow: 1.5 }) : null; }
void hash; void clamp; void outHead;
