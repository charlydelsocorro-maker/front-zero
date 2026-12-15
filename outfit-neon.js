// outfit-neon.js — FRONT ZÉRO: LUMIVEINE (setId « neon », v3), a LÉGENDAIRE outfit (owner's choice 15/12: legendary tier, 900 Éclats per colourway; built with the Prestige pipeline). Original design:
// a night-city operative in layered, armoured techwear with the light built into the seams. A close-fitting faceted helmet on the shared head:
// a crown ridge with a lit line, a visor of horizontal light slats under a brow plate, a sculpted jaw rebreather with fine vents and two
// canisters, layered angular side plates with a module and a lit slit, a nape guard, two small fins swept back. A high-collar armoured jacket
// (the collar flares into the shoulders as one piece, its lining takes the side's colour in team modes), open down the front over a ribbed
// inner layer with its zip, the opening's edges rolled and lit; quilted side gussets; plates on bright backings (a bevelled rim) with screws;
// chevron belly bands; a harness (two straps with buckles across the opening, two up the back); an asymmetric chest rig with magnetic plates,
// two pouches and a light bar; a magnetic belt with two pouches at the back; lit channels set in dark grooves. An articulated deck on the left
// forearm with a small lit screen (abstract patterns only), gloves with lit knuckle lines; cargo trousers with armoured thigh plates, knee
// guards with lit chevrons, high-top boots with a lit sole edge.
// [v3] read at distance: brushed-silver plates on the black jacket (graphite on white for Blanc et violet), the inner layer and the harness in
// the accent colour, trousers in their own darker tone; angular lit lines on the chest and back plates, lit bands on the right forearm guard and
// round the calves, a layered left pauldron with lit edges, a raised guard at the back of the collar (a V dip where the helmet's rim swings).
// No insignia, no text, no number, no real brand.
// Head: a closed helmet on the shared head (outfit-kit.js HEAD_C / HEAD_R, a smoothed skull), 1.6 to 2.2 cm off it; the fins are the only
// thing beyond that (2 cm). The soldier's own face is not drawn (closed helmet).
// Animated light: the seams breathe slowly (7.2 s); the second colour answers out of step and flickers once in a while like a neon tube. One
// colour per material and per lit slot per frame (outfit-prestige-lib.js breathingLight): no new program, no allocation per frame.
// Public: OUTFIT_SETS, outfitById, prepareOutfits(yieldFn), attachOutfit(soldier, id, {team, lod}), fpArms(id), outfitTriangles, outfitPartStats.
import { BONE as B, SLOT as S, T, lerp, clamp, sstep, blend2, torsoSkin, armSkin, legAnat, armAnat, armFold, ARM_ROWS, HEAD_C, HEAD_R, buildSuit, buildGlove, buildBoot, buildGloveDetail, buildPouch, buckleAt, faceTo, screw, stitchLine, panel, defineOutfitSet, planeMap, knuckleGuard } from './outfit-kit.js?v=rc10.24';
import { outHead, ringPt, hash, breathingLight, prestigeArms, srgb, mixc, setc, tileNoise } from './outfit-prestige-lib.js?v=rc10.24';

const TAU = Math.PI * 2;
const LANGS = ['fr', 'en', 'es', 'de', 'pt', 'it'];
const lang = () => { try { return (typeof document !== 'undefined' && document.documentElement && document.documentElement.lang) || 'fr'; } catch { return 'fr'; } };
const pick = a => a[Math.max(0, LANGS.indexOf(lang()))] || a[0];
/** Names in fr, en, es, de, pt, it. */
export const NAMES = ['LUMIVEINE', 'LUMIVEIN', 'LUMIVENA', 'LUMIVENE', 'LUMIVEIA', 'LUMIVENA'];       // [v2] « light in the veins » (setId and ids unchanged)
/** The measured detail value (rule of the Prestige tier), kept for the record: the set is sold in the legendary tier (cosmetics.js OUTFIT_ECLATS.legendary). */
export const PRICE = 3500;       // [v3] detail index 1.754 x ÉCLIPSE (2 000) = 3 508 -> 3 500 (v2: 1.68 -> 3 350; v1: 1.40 -> 3 000): .handoff/prestige-4/neon/out/stats.json

// cloth = trousers and undersuit, cloth2 = the jacket's shell and sleeves, plate = the armoured plates (chest, back, thighs, knees, shoulders,
// deck, helmet shell), plate2 = the secondary plates (belly bands, rig plates, tail lames, faceplate, brow, fins), rubber = gloves, boots, the
// rig's laminate, metal = hardware (buckles, screws, vents, rims), accent = the second light (knee chevrons, the rig's indicator, the ear rings,
// part of the deck screen), glow = the first light (visor slats, piping, deck screen, knuckles, sole edges, crown), visor = dark glass, team = the
// collar lining, the arm bands, the inner layer and the harness (the side's colour in team modes)
// cloth2 (jacket, sleeves) stays under .4: above it the kit adds cloth folds whose phase drew a fine dotted line down the jacket's sides
const PBR = { cloth: [.84, 0, 0, .8], cloth2: [.58, 0, 0, .38], plate: [.3, .72, 0, 0], plate2: [.36, .55, 0, 0], rubber: [.62, 0, 0, .12], metal: [.26, .9, .02, 0], accent: [.3, 0, 1.8, 0], glow: [.28, 0, 3.4, 0], visor: [.06, .55, 0, 0], team: [.48, .04, .3, .2] };
const CW = (id, names, pal, pbr = {}) => ({ id, setId: 'neon', get name() { return pick(NAMES); }, get colorway() { return pick(names); }, names: NAMES, colorways: names, rarity: 'legendary', price: { eclats: 900 }, palette: { pbr: { ...PBR, ...pbr }, ...pal } });
export const OUTFIT_SETS = [
  CW('neon-cyan', ['Cyan et magenta', 'Cyan and Magenta', 'Cian y magenta', 'Cyan und Magenta', 'Ciano e magenta', 'Ciano e magenta'],
    { cloth: 0x252d3e, cloth2: 0x1b1d23, plate: 0xb3bcc9, plate2: 0x2e323c, rubber: 0x0f1013, metal: 0x8a919e, accent: 0xff2fd2, glow: 0x2ee6ff, visor: 0x06080c, team: 0x7c2270, rim: 0x5c6a80, lift: .03, fpGlove: 0x17181d,
      pattern: { type: 5, scale: 16, strength: .1, a: 0x202228, b: 0x101114, plates: 0 } }),
  CW('neon-acide', ['Acide', 'Acid', 'Ácido', 'Säure', 'Ácido', 'Acido'],
    { cloth: 0x2b3227, cloth2: 0x24272b, plate: 0xb2b8bb, plate2: 0x33363b, rubber: 0x161719, metal: 0x9aa0a6, accent: 0xe8ff3a, glow: 0x86ff2e, visor: 0x0a0c0a, team: 0x5f7c18, rim: 0x6c7478, lift: .025, fpGlove: 0x1f2022,
      pattern: { type: 5, scale: 16, strength: .12, a: 0x303337, b: 0x222427, plates: 0 } }),
  CW('neon-violet', ['Blanc et violet', 'White and Violet', 'Blanco y violeta', 'Weiß und Violett', 'Branco e violeta', 'Bianco e viola'],
    { cloth: 0x5c5970, cloth2: 0xd3d6dc, plate: 0x3b3e47, plate2: 0x8f949e, rubber: 0x2b2c32, metal: 0xa8aeb8, accent: 0xd07bff, glow: 0x8c42ff, visor: 0x0e0b16, team: 0x6234a8, rim: 0x7a7488, lift: .012, fpGlove: 0x2b2c32,
      pattern: { type: 5, scale: 16, strength: .1, a: 0x8c9099, b: 0xb9bcc3, plates: 0 } },
    { plate: [.38, .05, 0, 0], plate2: [.4, .35, 0, 0], cloth2: [.66, 0, 0, .4], glow: [.28, 0, 3.4, 0], accent: [.3, 0, 1.9, 0] }),
];

// ---------------------------------------------------------------- small helpers
/** A point (x, y, z) through a Matrix4. */
const mat = (M, x, y, z) => { const e = M.elements; return [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]]; };
const norm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const W1 = w => () => w;       // one set of weights for a whole rigid piece: it slides over its neighbours instead of stretching
/** A table [y, ...values] read at y (clamped, linear). */
const tab = T2 => y => { if (y <= T2[0][0]) return T2[0]; for (let i = 0; i < T2.length - 1; i++) { const a = T2[i], b = T2[i + 1]; if (y <= b[0]) { const t = (y - a[0]) / (b[0] - a[0]); return a.map((v, k) => lerp(v, b[k], t)); } } return T2[T2.length - 1]; };
const flat = (x, y, z) => [x, 0, z - .004];
const gq = (v, c, w) => Math.exp(-(((v - c) / w) ** 2));
/** Rounded rectangle outline round (cx, cy), half sizes hw, hh, corner radius r, k points per corner. */
const rrect = (cx, cy, hw, hh, r, k = 3) => { const o = []; r = Math.min(r, hw * .98, hh * .98); for (const [sx, sy, a0] of [[1, 1, 0], [-1, 1, Math.PI / 2], [-1, -1, Math.PI], [1, -1, Math.PI * 1.5]]) for (let i = 0; i <= k; i++) { const a = a0 + i / k * Math.PI / 2; o.push([cx + sx * (hw - r) + r * Math.cos(a), cy + sy * (hh - r) + r * Math.sin(a)]); } return o; };
/** A lit line (piping) along a path laid on a surface: a thin round bead sunk to 30 % of its radius in it (no gap, no coplanar face). */
const LIT_R = [.0019, .0042, 0];
function piping(m, pts, o = {}) {
  const r = (o.r ?? 1) * LIT_R[m.lod]; if (!r) return;
  m.tube(pts, r, { slot: o.slot ?? S.GLOW, skin: o.skin ?? 0, sides: m.keep(0) ? 5 : 3, n: o.n ?? Math.max(4, Math.round(pts.length * (m.keep(0) ? 1.6 : .7))), cap: true, crease: 80 });
}
/** Piecewise linear in y over a table [[y, value]...] sorted by decreasing y. */
const pwY = T2 => y => { if (y >= T2[0][0]) return T2[0][1]; for (let i = 0; i < T2.length - 1; i++) { const a = T2[i], b = T2[i + 1]; if (y >= b[0]) return lerp(a[1], b[1], (a[0] - y) / (a[0] - b[0])); } return T2[T2.length - 1][1]; };
/** Points of a surface map along a polyline in its (u, v) space, resampled to n points, at height h (a bead of radius r: h = r * .7 over it). */
const along = (map, uv, n, h) => { const L = [0]; for (let i = 1; i < uv.length; i++) L.push(L[i - 1] + Math.hypot(uv[i][0] - uv[i - 1][0], uv[i][1] - uv[i - 1][1])); const tot = L[L.length - 1], o = [];
  for (let k = 0; k < n; k++) { const q = tot * k / (n - 1); let i = 1; while (i < uv.length - 1 && L[i] < q) i++; const t = (q - L[i - 1]) / ((L[i] - L[i - 1]) || 1); o.push(map(lerp(uv[i - 1][0], uv[i][0], t), lerp(uv[i - 1][1], uv[i][1], t), h)); } return o; };

// ---------------------------------------------------------------- the jacket: [y, rx, rz front, rz back]; its collar is the same surface (one piece flaring into the shoulders)
const JT = [[1.02, .166, .127, .124], [1.06, .1595, .1245, .1215], [1.14, .1595, .128, .125], [1.22, .171, .135, .13], [1.3, .183, .142, .136], [1.37, .188, .14, .134], [1.42, .179, .13, .125], [1.455, .157, .114, .108], [1.48, .125, .098, .094],
  [1.505, .108, .088, .081], [1.528, .096, .083, .07], [1.55, .09, .08, .064], [1.574, .088, .079, .061]];
const jtAt = tab(JT), COLLAR_TOP = 1.574, COLLAR_Y0 = 1.49;
/** The collar's top edge: scooped at the front (the helmet's chin goes down over it when he looks down), high at the sides, lower at the nape (the
 *  helmet's back rim comes down toward it when he looks up). */
const yTop = a => COLLAR_TOP - .032 * Math.max(0, Math.cos(a)) ** 1.6 - .017 * Math.max(0, -Math.cos(a)) ** 2;
const czAt = y => lerp(.004, 0, sstep(1.48, 1.56, y)), pAt = y => lerp(2.4, 2.05, sstep(1.45, 1.53, y));
/** A point of the jacket: angle a (0 front, + his right), height y, off metres over it. */
const jP = (a, y, off = 0) => { const r = jtAt(y); return ringPt(a, y, r[1] + off, r[2] + off, r[3] + off, czAt(y), pAt(y)); };
/** The suit's own torso weights (the ends of the shoulder line keep up to 28 % of the arm's motion); the collar on the chest and the neck. */
const shoulderSkin = (x, y) => { const w = .28 * sstep(.13, .19, Math.abs(x)) * sstep(1.38, 1.44, y) * sstep(1.52, 1.47, y), b = torsoSkin(x, y); if (w < .01) return b; const o = []; for (let i = 0; i < b.length; i += 2) o.push(b[i], b[i + 1] * (1 - w)); o.push(x < 0 ? B.UAL : B.UAR, w); return o; };
const mixW = (a, b, t) => { if (t <= 0) return a; if (t >= 1) return b; const o = []; for (let i = 0; i < a.length; i += 2) o.push(a[i], a[i + 1] * (1 - t)); for (let i = 0; i < b.length; i += 2) o.push(b[i], b[i + 1] * t); return o; };
/** The jacket: the suit's own weights (the belt has them too: the hem stays under it), the collar on the chest and the neck. */
// the jacket's weights: the suit's torso; its hem goes over to the pelvis below the belly bands (the trouser tops under it are the pelvis's: they stay inside)
const jSkin = (x, y) => y < 1.47 ? (y < 1.065 ? mixW(shoulderSkin(x, y), [B.PEL, 1], .75 * sstep(1.065, 1.03, y)) : shoulderSkin(x, y)) : blend2(B.CHE, B.NEC, y, 1.545, .03);
const jm = (u, v, h) => jP(u, v, .0012 + h);       // a map lying on the jacket (u: angle, v: height)
// [v2] The jacket is open down the front (OPW: half width of the opening, rad, wider at the collar), its two edges rolled and lit; under it the
// inner layer (slate, ribbed) with its zip; quilted side gussets (horizontal baffles, close range only) between the front and back panels.
const OPC = .05, OPW = y => .1 + .05 * sstep(1.3, 1.52, y), OPW_C = .15;
const GUS = [1.22, 1.92];       // the side gussets: |a| between these (rad)
const baffle = (a, y) => { const w = sstep(GUS[0], GUS[0] + .1, Math.abs(a)) * sstep(GUS[1], GUS[1] - .1, Math.abs(a)) * sstep(1.066, 1.08, y) * sstep(1.3, 1.286, y); if (w <= 0) return 0; const f = ((y - 1.066) / .026) % 1; return .0024 * w * Math.sqrt(Math.max(0, Math.sin(Math.PI * f))); };
/** The jacket's rows (fixed heights, then the collar up to its scooped lip) and the angle of column u (0..1) round from one edge of the opening to the other. */
function jacketRows(m) {
  const st = m.lod === 0 ? .007 : m.lod === 1 ? .07 : .14, rows = [];
  for (let y = 1.03; y < COLLAR_Y0 - .004; y += st) rows.push({ y: () => y, ow: OPW(y), body: true });
  for (const f of m.lod === 2 ? [0, 1] : m.lod === 1 ? [0, .5, 1] : [0, .2, .42, .64, .84, 1]) rows.push({ y: a => lerp(COLLAR_Y0, yTop(a), f), ow: OPW_C, body: false });
  return rows;
}
const colA = (u, ow) => OPC + ow + u * (TAU - 2 * ow);
function jacket(m) {
  const rows = jacketRows(m), NR = rows.length - 1, n = m.seg(84, 14);
  m.grid(n, NR, (u, v) => { const r = rows[Math.round(v * NR)], a = colA(u, r.ow), y = r.y(a); return jP(a, y, 0); },
    { slot: S.CLOTH2, skin: jSkin, crease: 180, out: flat, ao: (x, y) => .74 + .26 * sstep(1.04, 1.16, y) });
  // the side gussets: quilted panels in the lighter cloth (horizontal baffles at close range)
  for (const sg of [-1, 1]) panel(m, (u, v, h) => jP(u, v, .0011 + (m.lod === 0 ? baffle(u, v) : 0) + h), sg < 0 ? -GUS[1] : GUS[0] + .03, sg < 0 ? -GUS[0] - .03 : GUS[1], 1.066, u => 1.3 - .07 * sstep(1.75, 1.3, Math.abs(u)),       // lower at the front: the arm's swing
    { t: .0016, nu: m.seg(10, 3), nv: m.seg(44, 3), slot: S.CLOTH, skin: jSkin, out: flat, edge: .06, round: .2, skirt: .0026, crease: m.keep(0) ? 60 : 180 });
  // the collar's rolled lip and its lining (the side's colour in team modes), open at the front like the collar
  const lip = m.lod === 2 ? [[0, 0], [.003, -.004], [-.012, -.0072]] : [[0, 0], [.0032, -.0026], [.0014, -.0056], [-.005, -.0068], [-.018, -.0074]];
  m.grid(n, lip.length - 1, (u, v) => { const a = colA(u, OPW_C), [dy, off] = lip[Math.round(v * (lip.length - 1))]; return jP(a, yTop(a) + dy, off); }, { slot: S.TEAM, skin: jSkin, crease: m.keep(0) ? 70 : 180, out: (x, y, z) => [-x, .3, -z], ao: .8 });
  // the opening's two edges, rolled and lit from the hem to the collar's lip
  const R = LIT_R[m.lod] * 1.4;
  if (R) for (const k of [-1, 1]) {
    const pts = []; for (const r of rows) { const a = OPC + k * r.ow; pts.push(jP(a, r.y(a), -.0011)); }
    const a = OPC + k * OPW_C; pts.push(jP(a, yTop(a) - .0035, -.0035));
    m.tube(pts, R, { slot: S.GLOW, skin: jSkin, sides: m.keep(0) ? 6 : 4, n: m.keep(0) ? 90 : 24, cap: true, crease: 80 });
  }
  // the inner layer in the opening: slate, ribbed, from under the belt to the collar's lip
  const irow = []; for (let y = 1.034; y < COLLAR_Y0 - .002; y += m.lod === 0 ? .005 : m.lod === 1 ? .04 : .12) irow.push(y);
  irow.push(COLLAR_Y0, (COLLAR_Y0 + yTop(OPC)) / 2, yTop(OPC) - .004);
  const rib = y => m.lod || y > COLLAR_Y0 - .004 ? 0 : .0013 * Math.sqrt(Math.max(0, Math.sin(Math.PI * (((y - 1.034) / .02) % 1))));
  m.grid(m.seg(10, 4), irow.length - 1, (u, v) => { const y = irow[Math.round(v * (irow.length - 1))], a = OPC + (u * 2 - 1) * (OPW(Math.min(y, 1.52)) + .07); return jP(a, y, -.0044 + rib(y)); },
    { slot: S.TEAM, skin: jSkin, crease: 180, out: flat, ao: .78 });
  // its zip down the middle
  if (m.keep(1)) m.tube(Array.from({ length: 24 }, (_, i) => { const y = lerp(1.04, yTop(OPC) - .01, i / 23); return jP(OPC, y, -.0044 + .0013 + .0009); }), .0011, { slot: S.METAL, skin: jSkin, sides: 4, n: 40, cap: true, crease: 80 });
}

// ---------------------------------------------------------------- plates on the jacket (each on a bright backing: a bevelled rim), the belly bands
const PT = .0048, BK = .0022;
const cpLo = a => 1.252 + .016 * sstep(.26, .64, Math.abs(a)) + .026 * sstep(.4, .26, Math.abs(a)), cpHi = a => 1.432 - .034 * sstep(.34, .64, Math.abs(a));       // right chest plate
const CP = [.26, .64];
const bpHi = a => 1.378 + .058 * Math.min(1, Math.abs(Math.abs(a) - Math.PI) / .5), BP0 = .085, BP1 = .5, BP_LO = 1.218;       // back plates: a V on top
const BANDS = [[1.066, 1.092], [1.104, 1.13], [1.142, 1.168]], chev = a => .024 * Math.min(1, Math.abs(a - OPC) / .7);       // belly bands: chevrons rising to the sides
const BAND_A = [[-.84, OPC - .1 - .045], [OPC + .1 + .045, .84]];
const LUMB = .5;
/** A plate on a backing: the backing (the metal colour, 3.5 mm wider all round, thin) shows as a bright bevelled rim round the plate. */
function rimmed(m, map, u0, u1, lo, hi, o, du) {
  const L = typeof lo === 'function' ? lo : () => lo, Hh = typeof hi === 'function' ? hi : () => hi, b = m.keep(1);
  if (b) panel(m, map, u0 - du, u1 + du, u => L(u) - .0035, u => Hh(u) + .0035, { ...o, t: BK + .0004, slot: S.METAL, edge: .16, round: o.round, crease: 50 });
  panel(m, (u, v, h) => map(u, v, (b ? BK : 0) + h), u0, u1, lo, hi, o);
}
function plates(m) {
  const ed = m.keep(0) ? 40 : 60;
  rimmed(m, jm, CP[0], CP[1], cpLo, cpHi, { t: PT, nu: m.seg(10, 4), nv: m.seg(8, 3), slot: S.PLATE, skin: jSkin, out: flat, edge: .14, round: .3, crease: ed }, .028);
  for (const sg of [-1, 1]) rimmed(m, jm, sg < 0 ? Math.PI - BP1 : Math.PI + BP0, sg < 0 ? Math.PI - BP0 : Math.PI + BP1, BP_LO, bpHi, { t: PT, nu: m.seg(10, 4), nv: m.seg(9, 3), slot: S.PLATE, skin: jSkin, out: flat, edge: .14, round: .3, crease: ed }, .028);
  rimmed(m, jm, Math.PI - LUMB, Math.PI + LUMB, u => 1.084 + .012 * ((u - Math.PI) / LUMB) ** 2, u => 1.176 - .026 * ((u - Math.PI) / LUMB) ** 2, { t: .004, nu: m.seg(14, 5), nv: m.seg(4, 2), slot: S.PLATE2, skin: jSkin, out: flat, edge: .16, round: .35, crease: ed }, .028);       // lumbar plate
  for (const [y0, y1] of BANDS) for (const [a0, a1] of BAND_A) panel(m, jm, a0, a1, u => y0 + chev(u), u => y1 + chev(u), { t: .0036, nu: m.seg(10, 4), nv: y0 < 1.1 ? m.seg(4, 2) : 2, slot: S.PLATE2, skin: jSkin, out: flat, edge: .18, round: .4, crease: ed });
}
// ---------------------------------------------------------------- the harness: two straps across the open front (side-release buckles), two up the back
const STRAPS = [[1.214, -.14, .245], [1.458, -.175, .285]], BACK_STRAP = .66, SH_H = .0046;
const strapMap = (u, v, h) => jm(u, v, SH_H + h);
function harness(m) {
  const sl = { t: .0024, nu: m.seg(12, 4), nv: 2, slot: S.TEAM, skin: jSkin, out: flat, edge: .22, round: .5, crease: 50, skirt: .0068 };
  for (const [y, a0, a1] of STRAPS) {
    panel(m, strapMap, a0, a1, y - .0105, y + .0105, sl);
    // the buckle on the opening: two halves clipped together, a dark slot between them
    const top = (u, v, h) => strapMap(u, v, .0024 + .0003 + h);
    m.plate(rrect(OPC, y, .078, .0135, .004), top, { t: .0042, bevel: .0014, slot: S.METAL, skin: jSkin, round: 0, inner: 1, crease: 46 });
    if (m.keep(1)) m.plate(rrect(OPC + .01, y, .022, .0072, .002), (u, v, h) => top(u, v, .0042 + .0002 + h), { t: .0008, bevel: .0003, slot: S.RUBBER, skin: jSkin, round: 0, inner: 0, noEdge: true, skirt: .0004, crease: 60 });
  }
  for (const sg of [-1, 1]) {
    const a = Math.PI + sg * BACK_STRAP;
    panel(m, (u, v, h) => jm(u, v, .0012 + h), a - .082, a + .082, 1.082, 1.43, { ...sl, nu: 4, nv: m.seg(50, 6), skirt: .0036, round: 0, edge: .2 });
    // the slider, the anchor at the lower end
    for (const [y, hh] of [[1.27, .012], [1.091, .0085]]) m.plate(rrect(a, y, .106, hh, .004), (u, v, h) => jm(u, v, .0012 + .0024 + .0003 + h), { t: .0032, bevel: .0012, slot: S.METAL, skin: jSkin, round: 0, inner: 1, crease: 46 });
  }
}
// ---------------------------------------------------------------- the light: lit channels in a dark groove (the groove a thin dark strip on the surface)
/** A lit channel along v = vc(u) (horizontal) on map, from u0 to u1. */
function channelH(m, map, u0, u1, vc, o = {}) {
  const R = LIT_R[m.lod] * (o.r ?? 1.5); if (!R) return; const gw = m.lod === 0 ? .0055 : .0075;
  panel(m, map, u0, u1, u => vc(u) - gw, u => vc(u) + gw, { t: .0008, nu: o.nu ?? m.seg(12, 4), nv: 1, slot: S.RUBBER, skin: o.skin, out: o.out ?? flat, edge: 0, round: .9, skirt: .0008, crease: 60, noEdge: true });
  const k = m.keep(0) ? o.n ?? 24 : Math.max(5, Math.round((o.n ?? 24) * .4)), pts = Array.from({ length: k }, (_, i) => { const u = lerp(u0 + (u1 - u0) * .03, u1 - (u1 - u0) * .03, i / (k - 1)); return map(u, vc(u), .0008 + R * .5); });
  m.tube(pts, R, { slot: o.slot ?? S.GLOW, skin: o.skin, sides: m.keep(0) ? 5 : 3, n: k + 4, cap: true, crease: 80 });
}
/** A lit channel along u = uc (vertical) on map, from v0 to v1; du: the groove's half width in u. */
function channelV(m, map, uc, v0, v1, du, o = {}) {
  const R = LIT_R[m.lod] * (o.r ?? 1.5); if (!R) return; const g = du * (m.lod === 0 ? 1 : 1.36);
  panel(m, map, uc - g, uc + g, v0, v1, { t: .0008, nu: 1, nv: o.nv ?? m.seg(10, 3), slot: S.RUBBER, skin: o.skin, out: o.out ?? flat, edge: 0, round: .9, skirt: .0008, crease: 60, noEdge: true });
  const k = m.keep(0) ? o.n ?? 16 : 5, pts = Array.from({ length: k }, (_, i) => map(uc, lerp(v0 + .004, v1 - .004, i / (k - 1)), .0008 + R * .5));
  m.tube(pts, R, { slot: o.slot ?? S.GLOW, skin: o.skin, sides: m.keep(0) ? 5 : 3, n: k + 4, cap: true, crease: 80 });
}
/** The jacket's light: under the chest plate, the right yoke, over the back V, the spine, the gussets' front seams. */
const CIRC_CHEST = [[[.36, 1.3], [.36, 1.335], [.43, 1.37], [.43, 1.4]], [[.49, 1.3], [.49, 1.325], [.54, 1.35], [.54, 1.37]]];
const CIRC_BACK = [[[.18, 1.265], [.18, 1.305], [.27, 1.345], [.27, 1.38]], [[.4, 1.27], [.4, 1.33], [.35, 1.36], [.35, 1.385]]];       // da from the spine
/** [v3] Angular lit lines laid on the chest plate and the back plates (circuit-like, never glyph-like), the raised collar at the back. */
function plateLights(m) {
  if (!m.keep(1)) return;
  const pm = (u, v, h) => jm(u, v, BK + PT + h), R = LIT_R[m.lod] * 1.25;
  for (const L of CIRC_CHEST) piping(m, along(pm, L, m.keep(0) ? 40 : 14, R * .35), { skin: jSkin, n: m.keep(0) ? 60 : 18, r: 1.25 });
  for (const sg of [-1, 1]) for (const L of CIRC_BACK) piping(m, along(pm, L.map(([d, y]) => [Math.PI + sg * d, y]), m.keep(0) ? 40 : 14, R * .35), { skin: jSkin, n: m.keep(0) ? 60 : 18, r: 1.25 });
}
const NCOL = { w: .78, lo: 1.503, rise: .02, off: .0036 };
const ncHi = u => yTop(u) - .012 + NCOL.rise * Math.abs(u - Math.PI) / NCOL.w;       // a V dip at the middle: the helmet's rim swings over it (aim low, slide)
function neckGuard(m) {
  const nm = (u, v, h) => jm(u, v, NCOL.off + h);
  panel(m, nm, Math.PI - NCOL.w, Math.PI + NCOL.w, NCOL.lo, ncHi, { t: .0042, nu: m.seg(14, 5), nv: m.seg(7, 3), slot: S.PLATE, skin: jSkin, out: flat, edge: .12, round: .14, crease: m.keep(0) ? 36 : 50, skirt: .0044 });
  if (m.keep(1)) piping(m, Array.from({ length: 13 }, (_, i) => { const u = lerp(Math.PI - .6, Math.PI + .6, i / 12); return nm(u, ncHi(u) - .009, .0042 + LIT_R[m.lod] * .45); }), { skin: jSkin, n: m.keep(0) ? 26 : 10, r: 1.2 });
}
function jacketLights(m) {
  if (!m.keep(1)) return;
  channelH(m, jm, CP[0] + .02, CP[1] - .02, a => cpLo(a) - .0035 - .0085, { skin: jSkin, n: 26 });
  channelH(m, jm, .32, .7, a => 1.474 - .034 * (a - .32) / .38, { skin: jSkin, n: 18, r: 1.2 });
  for (const sg of [-1, 1]) channelH(m, jm, sg < 0 ? Math.PI - BP1 : Math.PI + BP0 + .01, sg < 0 ? Math.PI - BP0 - .01 : Math.PI + BP1, a => bpHi(a) + .0035 + .0095, { skin: jSkin, n: 18 });
  channelV(m, jm, Math.PI, 1.19, 1.39, .04, { skin: jSkin, n: 18, r: 1.7 });
  for (const sg of [-1, 1]) channelV(m, jm, sg * (GUS[0] - .035), 1.07, 1.15, .042, { skin: jSkin, n: 8, r: 1.2, nv: m.seg(5, 2) });
}

// ---------------------------------------------------------------- the chest rig (left chest): a laminate held by magnetic plates, two pouches, a light bar
const RIG = { a0: -.7, a1: -.15, lo: 1.2, hi: a => 1.405 - .03 * sstep(-.36, -.7, a) };
const RIG_T = .0032;
const MAGS = [[-.6, 1.357, .022, .016], [-.28, 1.366, .02, .014], [-.66, 1.25, .014, .028]];
function rig(m) {
  panel(m, jm, RIG.a0, RIG.a1, RIG.lo, RIG.hi, { t: RIG_T, nu: m.seg(12, 4), nv: m.seg(8, 3), slot: S.RUBBER, skin: jSkin, out: flat, edge: .12, round: .25, crease: m.keep(0) ? 44 : 60 });
  const top = (u, v, h) => jm(u, v, RIG_T + .0003 + h);
  // two magazine pouches (flap in the plate2 colour)
  for (const a of [-.55, -.29]) {
    const y = 1.262, p = top(a, y, .0138), q = top(a, y, .03), n = norm([q[0] - p[0], 0, q[2] - p[2]]);
    buildPouch(m, .038, .074, .024, T(p[0], p[1], p[2], -.08, Math.atan2(n[0], n[2]), 0), { slot: S.CLOTH2, slotFlap: S.PLATE2, slotTab: S.METAL, skin: jSkin, flap: .36 });
  }
  for (const [a, y, hw, hh] of MAGS) {
    const r = .135, ol = rrect(a, y, hw / r, hh, .006);
    m.plate(ol.map(([u, v]) => [u, v]), (u, v, h) => top(u, v, h), { t: .0026, bevel: .0011, slot: S.PLATE2, skin: jSkin, round: 0, inner: 1, crease: 46 });
    if (m.keep(1)) m.plate(rrect(a, y, hw / r * .62, hh * .5, .004).map(([u, v]) => [u, v]), (u, v, h) => top(u, v, .0026 + .0004 + h), { t: .0009, bevel: .0004, slot: S.METAL, skin: jSkin, round: 0, inner: 0, crease: 50, noEdge: true, skirt: .0003 });
  }
  // the light bar along the rig's top edge
  m.plate(rrect(-.3, 1.3935, .11, .0031, .0022), (u, v, h) => top(u, v, .0002 + h), { t: .0012, bevel: .0004, slot: S.ACCENT, skin: jSkin, round: 0, inner: 0, noEdge: true, skirt: .0004, crease: 60 });
  // a lit line along the rig's lower edge
  if (m.keep(1)) channelH(m, jm, RIG.a0 + .05, RIG.a1 - .03, () => RIG.lo - .0085, { skin: jSkin, n: 22, r: 1.2 });
}

// ---------------------------------------------------------------- belt (after DRAGON's: the jacket's hem goes under it), two pouches at the back
const BELT = [.181, .141, .137], BELT_Y = 1.014, BELT_SKIN = (x, y) => mixW(torsoSkin(x, y), [B.PEL, 1], .6);       // mostly the pelvis, like the jacket's hem under it
const bR = (a, y, off) => ringPt(a, y, BELT[0] + off, BELT[1] + off, BELT[2] + off, .004);
const BPOUCH = 1.02;
function belt(m) {
  const n = m.seg(64, 16), P = [[1.047, -.011], [1.0455, .0062], [1.042, .0098], [BELT_Y, .0108], [.9885, .0104], [.9855, .0098], [.9838, .0078]];
  m.loft((m.lod === 2 ? [P[0], P[3], P[6]] : P).map(([y, off]) => Array.from({ length: n }, (_, i) => bR(i / n * TAU - Math.PI, y, off))), { slot: S.RUBBER, skin: BELT_SKIN, crease: m.keep(0) ? 40 : 70, out: flat, ao: .92 });
  // the magnetic buckle: a rounded plate, a lit slot, two clamps
  const R0 = BELT[1] + .011, bm = (u, v, h) => bR(u / R0, v, .0109 + h);
  panel(m, bm, -.034, .034, BELT_Y - .021, BELT_Y + .021, { t: .0042, nu: m.seg(10, 4), nv: m.seg(4, 2), slot: S.PLATE2, skin: BELT_SKIN, edge: .12, round: .5, crease: 46 });
  panel(m, (u, v, h) => bm(u, v, .0042 + .0003 + h), -.021, .021, BELT_Y - .0032, BELT_Y + .0032, { t: .0009, nu: m.seg(8, 3), nv: 1, slot: S.GLOW, skin: BELT_SKIN, edge: .2, round: .8, skirt: .0004, crease: 60, noEdge: true });
  if (m.keep(1)) for (const k of [-1, 1]) m.plate(rrect(k * .041, BELT_Y, .006, .019, .003), bm, { t: .0034, bevel: .0012, slot: S.METAL, skin: BELT_SKIN, round: 0, inner: 1, crease: 46 });
  // two pouches on the back of the belt, over the hips
  for (const sg of [-1, 1]) {
    const a = Math.PI + sg * BPOUCH, d = .026, p = bR(a, BELT_Y + .002, .0108 + d / 2 + .0016), c = bR(a, BELT_Y, 0), nn = norm([p[0] - c[0], 0, p[2] - c[2]]);
    buildPouch(m, .066, .054, d, T(p[0], p[1], p[2], 0, Math.atan2(nn[0], nn[2]), 0), { slot: S.CLOTH2, slotFlap: S.PLATE2, slotTab: S.METAL, skin: BELT_SKIN, flap: .4 });
  }
}

// ---------------------------------------------------------------- shoulders, arm bands, elbows, the forearm deck (left), a slim guard (right)
const sleeveR = (m, s, u, y) => { let i = 1; while (i < ARM_ROWS.length - 1 && ARM_ROWS[i][0] > y) i++; const [y0, r0] = ARM_ROWS[i - 1], [y1, r1] = ARM_ROWS[i], r = lerp(r0, r1, clamp((y - y0) / (y1 - y0), 0, 1)), a = s > 0 ? Math.PI / 2 - u : u - Math.PI / 2;
  return r * (1 + .55 * (m.lod === 0 ? 1 : .5) * armFold(s)(a, y) + armAnat(s, a, y)); };
const shCap = s => (u, v, h) => { const R = .074 + h, c = Math.cos(v), fl = 1 - .1 * sstep(.4, 1, v); return [s * (.2 + R * fl * Math.cos(u) * c + .004), 1.428 + R * Math.sin(v) * .96, R * 1.06 * Math.sin(u) * c]; };
const vbR = y => lerp(.0585, .0685, (y - .93) / .17);
/** The forearm's surface map (u = 0 on the outer side, + toward the front), the deck's housing a little proud on the outer face. */
let VBM = null;       // the mesher being built (the sleeve's folds depend on its level)
const vb = (s, u, y, h) => { const R = sleeveR(VBM, s, u, y) + .0012 + h; return [s * .2 + s * R * Math.cos(u), y, -R * 1.03 * Math.sin(u)]; };
const DECK = { sh: .0052, ho: .0062, u: .66, y0: .968, y1: 1.062 };       // shell, housing thickness, housing half width (rad), housing ends
const SCREEN = { u: .5, y0: .978, y1: 1.05 };
function arms(m) {
  VBM = m;
  for (const s of [-1, 1]) {
    const cap = shCap(s), ask = armSkin(s), F = s < 0 ? B.FAL : B.FAR, U = s < 0 ? B.UAL : B.UAR, out = (px, py, pz) => [px - s * .2, 0, pz];
    // shoulder: two lames (the top one over the lower one), a lit line on the lower lame under the top one's edge
    panel(m, (u, v, h) => cap(u, v, h + .0135), -1, 1, .34, pw([[0, 1.04], [.4, 1.0], [.9, .78], [1, .62]]), { t: .0035, nu: m.seg(14, 5), nv: m.seg(8, 3), slot: S.PLATE, skin: ask, out: () => [s, .3, 0], edge: .1, round: .45, dome: .0012, crease: m.keep(0) ? 40 : 56, skirt: .0012 });
    if (m.keep(1)) panel(m, (u, v, h) => cap(u, v, h + .0085), -1.06, 1.06, -.04, .42, { t: .0035, nu: m.seg(14, 5), nv: m.seg(4, 2), slot: S.PLATE2, skin: ask, out: () => [s, .3, 0], edge: .12, round: .3, dome: .0008, crease: m.keep(0) ? 40 : 56, skirt: .0012 });
    if (m.keep(1)) piping(m, Array.from({ length: 13 }, (_, i) => cap(lerp(-.92, .92, i / 12), .27, .0085 + .0035 + LIT_R[m.lod] * .9)), { skin: ask, n: m.keep(0) ? 26 : 10, r: 1.4 });
    // [v3] the left pauldron: a third, larger angular lame over the top one, its lower edge lit (the right shoulder stays clear for the stock)
    if (s < 0) { const pm = (u, v, h) => cap(u, v, h + .0196), plo = u => .52 + .1 * (u / 1.15) ** 2, phi = u => 1.06 - .26 * (u / 1.15) ** 2;
      panel(m, pm, -1.15, 1.15, plo, phi, { t: .0042, nu: m.seg(14, 5), nv: m.seg(7, 3), slot: S.PLATE, skin: ask, out: () => [s, .3, 0], edge: .1, round: .12, dome: .0008, crease: m.keep(0) ? 34 : 50, skirt: .0022 });
      if (m.keep(1)) piping(m, Array.from({ length: 13 }, (_, i) => { const u = lerp(-1.0, 1.0, i / 12); return pm(u, plo(u) + .035, .0042 + LIT_R[m.lod] * .45); }), { skin: ask, n: m.keep(0) ? 26 : 10, r: 1.4 }); }
    // upper-arm plate on the outer side, under the band; a lit line over the band (a plate above it caught the sleeve's folds: removed)
    { const sm = (u, y, h) => { const R = sleeveR(m, s, u, y) + .0012 + h; return [s * .2 + s * R * Math.cos(u), y, -R * 1.03 * Math.sin(u)]; };
      if (m.keep(1)) panel(m, sm, -.95, .95, u => 1.214 + .01 * (u / .95) ** 2, 1.276, { t: .0032, nu: m.seg(12, 4), nv: m.seg(3, 2), slot: S.PLATE2, skin: ask, out, edge: .12, round: .45, crease: m.keep(0) ? 40 : 56 });
      if (m.keep(1)) piping(m, Array.from({ length: 11 }, (_, i) => sm(lerp(-1.0, 1.0, i / 10), 1.3205, LIT_R[m.lod] * .7)), { skin: ask, n: m.keep(0) ? 22 : 9 }); }
    // arm band (the side's colour), on the sleeve's real surface, open toward the body
    panel(m, (u, y, h) => { const R = sleeveR(m, s, u, y) + .0012 + h; return [s * .2 + s * R * Math.cos(u), y, -R * 1.03 * Math.sin(u)]; }, -1.75, 1.75, 1.292, 1.316, { t: .0032, nu: m.seg(20, 6), nv: 2, slot: S.TEAM, skin: ask, out, edge: .12, round: .2, crease: 48, noEdge: true });
    // elbow cop on the joint's point: half the sleeve's own weights, half rigid between the upper arm and the forearm (it bends less than the cloth)
    if (m.keep(1)) { const el = (u, y, h) => { const R = .063 + h + .007 * Math.max(0, 1 - ((y - 1.157) / .03) ** 2) * Math.max(0, -Math.sin(u)); return [s * .2 + s * R * Math.cos(u), y, -R * 1.04 * Math.sin(u)]; };
      panel(m, el, -2.15, -.95, 1.136, 1.178, { t: .005, nu: m.seg(8, 3), nv: m.seg(5, 2), slot: S.PLATE, skin: (px, py) => mixW(ask(px, py), [U, .5, F, .5], .5), out, edge: .14, round: .55, dome: .0018, crease: m.keep(0) ? 32 : 50 }); }
    if (s < 0) deck(m, s, F, out);
    else {       // the right forearm: a slim guard
      panel(m, (u, y, h) => vb(s, u, y, h), -1.25, 1.25, .952, 1.072, { t: .0042, nu: m.seg(12, 4), nv: m.seg(5, 2), slot: S.PLATE, skin: F, out, edge: .14, round: .45, crease: m.keep(0) ? 34 : 50 });
      if (m.keep(1)) for (const y of [.975, 1.05]) m.plate(rrect(0, y, .55, .0026, .002), (u, v, h) => vb(s, u, v, .0042 + .0004 + h), { t: .0008, bevel: .0003, slot: S.METAL, skin: F, round: 0, inner: 0, noEdge: true, skirt: .0003 });
      // [v3] a wide lit band round the guard
      if (m.keep(1)) panel(m, (u, y, h) => vb(s, u, y, .0042 + .0003 + h), -1.08, 1.08, 1.006, 1.019, { t: .0009, nu: m.seg(12, 4), nv: 1, slot: S.GLOW, skin: F, out, edge: 0, round: .6, skirt: .0005, crease: 60, noEdge: true });
    }
  }
}
/** The left forearm deck: a shell round the outer half, three articulated lames at each end, the housing, its screen and an abstract pattern of lit cells. */
function deck(m, s, F, out) {
  const ed = m.keep(0) ? 32 : 50;
  panel(m, (u, y, h) => vb(s, u, y, h), -1.7, 1.7, .934, 1.092, { t: DECK.sh, nu: m.seg(16, 5), nv: m.seg(7, 3), slot: S.PLATE, skin: F, out, edge: .1, round: .3, crease: ed });
  // the lames: two at the wrist end, one at the elbow end, each over the shell
  for (const [y0, y1] of m.keep(1) ? [[.936, .952], [.95, .966], [1.064, 1.088]] : [[.94, .964], [1.064, 1.088]]) panel(m, (u, y, h) => vb(s, u, y, DECK.sh + .0006 + h), -1.45, 1.45, y0, y1, { t: .0032, nu: m.seg(12, 4), nv: 2, slot: S.PLATE, skin: F, out, edge: .2, round: .25, crease: ed, skirt: .0004 });
  // the housing and its screen
  panel(m, (u, y, h) => vb(s, u, y, DECK.sh + .0003 + h), -DECK.u, DECK.u, DECK.y0, DECK.y1, { t: DECK.ho, nu: m.seg(10, 4), nv: m.seg(8, 3), slot: S.PLATE2, skin: F, out, edge: .12, round: .35, crease: ed, skirt: .0008 });
  const sc = (u, y, h) => vb(s, u, y, DECK.sh + .0003 + DECK.ho + .0002 + h);
  panel(m, sc, -SCREEN.u, SCREEN.u, SCREEN.y0, SCREEN.y1, { t: .0011, nu: m.seg(8, 3), nv: m.seg(6, 2), slot: S.VISOR, skin: F, out, edge: .1, round: .3, crease: 50, skirt: .0005, noEdge: true });
  screenCells(m, (u, y, h) => sc(u, y, .0011 + .0002 + h), F, m.lod);
}
/** The deck screen's pattern (abstract only): a row of bars of different heights, a ring, a few dots; u across (rad), y along the forearm. */
function screenCells(m, map, skin, lod) {
  const cell = (u, y, hu, hh, slot) => m.plate(rrect(u, y, hu, hh, Math.min(hu * .13, hh) * .9, lod === 0 ? 2 : 1), map, { t: .0006, bevel: .0002, slot, skin, round: 0, inner: 0, crease: 60, noEdge: true, skirt: .0004 });
  if (lod === 2) { cell(0, 1.014, .36, .026, S.GLOW); return; }
  const H = [.012, .02, .015, .026, .017, .009, .021];
  for (let i = 0; i < H.length; i++) { const u = lerp(-.38, .1, i / (H.length - 1)); cell(u, 1.044 - H[i] / 2, .028, H[i] / 2, S.GLOW); }
  if (lod === 0) { const c = [.29, 1.03], R = .011; m.tube(Array.from({ length: 15 }, (_, i) => { const a = i / 14 * TAU; return map(c[0] + Math.cos(a) * R / .062, c[1] + Math.sin(a) * R, .0006); }), .00085, { slot: S.ACCENT, skin, sides: 4, n: 20, cap: false, crease: 80 });
    cell(.29, 1.03, .028, .0028, S.ACCENT); for (const [u, y] of [[.2, .99], [.27, .99], [.34, .99], [-.3, .989], [-.2, .989]]) cell(u, y, .028, .0022, y < .99 ? S.GLOW : S.ACCENT); }
  else cell(.29, 1.03, .06, .007, S.ACCENT);
}
/** Lit lines along the knuckles of the kit's glove (third person): one short dash on each knuckle's ridge. */
function knuckles(m) {
  if (!m.keep(1)) return;
  for (const s of [-1, 1]) {
    const x = s * .2, H = s < 0 ? B.HAL : B.HAR, back = (u, v, h) => [x + s * (.0262 + h - .011 * u * u), .818 - v * .019 - .004 * u * u, u * .043 - .006];
    const hg = (u, b) => { const edge = Math.min(1, (1 - Math.abs(u)) * 7) ** .5 * Math.sin(b * Math.PI) ** .6; return (.0022 + .0036 * Math.sin(b * Math.PI)) * edge + .0004; };
    for (const k of m.keep(0) ? [-.73, -.27, .24, .7] : [-.5, .47]) {
      const pts = Array.from({ length: 6 }, (_, i) => { const b = lerp(.3, .7, i / 5); return back(k, b, hg(k, b) + LIT_R[m.lod] * .8); });
      piping(m, pts, { skin: H, n: m.keep(0) ? 8 : 4, r: m.keep(0) ? 1.05 : .8 });
    }
  }
}

// ---------------------------------------------------------------- legs: thigh plates, cargo pockets, knee guards with lit chevrons, high-top boots, lit sole edges
const legAt = (s, u, y, r) => [s * .1 + r * Math.sin(u), y, .004 - r * 1.08 * Math.cos(u)];
const SHIN = tab([[.2, .074], [.25, .077], [.3, .078], [.35, .078], [.4, .077], [.45, .077], [.5, .08]]);
const KNE = tab([[.445, .075], [.5, .078], [.55, .079], [.6, .083], [.645, .09]]);
const LACE_Y = [.18, .204, .228, .252], LACE_A = .36;
/** The high-top's own shaft: radius at angle a (0 = front) and height y; padded at the front of the ankle (room for the trouser when the ankle bends). */
const SHAFT = tab([[.112, .0605], [.124, .0688], [.15, .0702], [.2, .0696], [.24, .0698], [.255, .0714], [.268, .0718]]);
/** Its weights: the foot's at the bottom (inside the foot's upper), the shin's from the laces up (laces and hooks ride on it unbent). */
const shaftSkin = s => (px, py) => blend2(s < 0 ? B.FOL : B.FOR, s < 0 ? B.SHL : B.SHR, py, .165, .025);
const shaftR = (a, y) => SHAFT(y)[1] + .006 * Math.max(0, Math.cos(a)) ** 2 * sstep(.25, .16, y) * sstep(.112, .13, y);
const LEGR = (() => { const t = tab([[.13, .052], [.18, .056], [.24, .06], [.28, .063], [.31, .065], [.345, .067], [.4, .07], [.47, .07], [.52, .071], [.57, .074], [.65, .083], [.75, .094], [.79, .098], [.85, .1]]); return y => t(y)[1]; })();
// the kit's boot last (outfit-kit.js FOOT, footRow, footAt, soleY, footOutline: not exported), copied for the lit sole edge and the vamp's laces
const FOOT = [[.09, .018, .018, .062, .024], [.084, .032, .031, .108, .022], [.06, .043, .041, .138, .021], [.025, .047, .044, .15, .021], [-.015, .048, .043, .138, .023], [-.055, .05, .042, .11, .025], [-.095, .053, .045, .086, .023], [-.13, .053, .047, .07, .022], [-.158, .048, .044, .06, .023], [-.178, .04, .037, .05, .025], [-.192, .026, .024, .038, .028], [-.199, .01, .01, .027, .031]];
const footRow = z => { for (let i = 0; i < FOOT.length - 1; i++) { const a = FOOT[i], b = FOOT[i + 1]; if (z <= a[0] && z >= b[0]) { const t = (a[0] - z) / (a[0] - b[0]); return a.map((v, k) => lerp(v, b[k], t)); } } return z > 0 ? FOOT[0] : FOOT[FOOT.length - 1]; };
const footAt = (r, a, s, off = 0) => { const sn = Math.sin(a), cs = Math.cos(a), hw = (sn * s > 0 ? r[1] : r[2]) + off, up = cs > 0 ? (r[3] + off) * cs ** .82 : -.008 * (-cs); return [s * .1 + hw * Math.sign(sn) * Math.abs(sn) ** .72, r[4] + up, r[0]]; };
const soleY = z => .006 * sstep(.03, .005, z) * sstep(-.085, -.05, z) + .014 * sstep(-.135, -.2, z);
function footOutline(s, off, n) {
  const pts = [...FOOT.map(r => [s * (r[1] + off), r[0]]), ...FOOT.map(r => [-s * (r[2] + off), r[0]]).reverse()], seg = [];
  let L = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], d = Math.hypot(b[0] - a[0], b[1] - a[1]); seg.push(d); L += d; }
  const out = []; let i = 0, acc = 0;
  for (let k = 0; k < n; k++) { const want = k / n * L; while (acc + seg[i] < want) { acc += seg[i]; i = (i + 1) % pts.length; } const t = (want - acc) / seg[i], a = pts[i], b = pts[(i + 1) % pts.length]; out.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t)]); }
  return out;
}
const tr = (s, u, y) => LEGR(y) * (1 + legAnat(s, u, y));
const kr = y => KNE(y)[1] + .004;
const kc = s => (u, y, h) => legAt(s, u, y, kr(y) + h + .015 * Math.max(0, 1 - (u / 1.05) ** 2) * Math.max(0, 1 - ((y - .53) / .06) ** 2) + .004 * Math.max(0, 1 - Math.abs(u) / .35) * Math.max(0, 1 - ((y - .53) / .05) ** 2));
const KG = { t: .0068 };
function legs(m) {
  for (const s of [-1, 1]) {
    const SH = s < 0 ? B.SHL : B.SHR, TH = s < 0 ? B.THL : B.THR, x = s * .1, ksk = (px, py) => blend2(SH, TH, py, .505, .05), out = (px, py, pz) => [px - x, 0, pz];
    // thigh plates: two lames on the front of the thigh, the upper over the lower
    const tm = (u, y, h) => legAt(s, u, y, tr(s, u, y) + .0042 + h);
    rimmed(m, tm, -.78, .78, .662, .752, { t: .0042, nu: m.seg(12, 4), nv: m.seg(6, 2), slot: S.PLATE, skin: TH, out, edge: .12, round: .4, crease: m.keep(0) ? 36 : 54 }, .03);
    panel(m, (u, y, h) => tm(u, y, .0074 + h), -.84, .84, .744, .79, { t: .0042, nu: m.seg(12, 4), nv: m.seg(4, 2), slot: S.PLATE, skin: TH, out, edge: .16, round: .4, crease: m.keep(0) ? 36 : 54, skirt: .0006 });
    // lit lines: under the thigh plate's lower edge, down the front of the shin to the boot's cuff
    if (m.keep(1)) { channelH(m, (u, y, hh) => legAt(s, u, y, tr(s, u, y) + .0004 + hh), -.62, .62, () => .6505, { skin: TH, n: 18, out, nu: m.seg(12, 4) });
      channelV(m, (u, y, hh) => legAt(s, u, y, (1.04 * tr(s, u, y) + .004) / 1.08 + .0004 + hh), 0, .352, .442, .074, { skin: SH, n: 12, out, nv: m.seg(6, 3) }); }
    // cargo pocket on the outer thigh
    { const u = s * 1.38, y = .7, r = tr(s, u, y), p = legAt(s, u, y, r + .012 - .0045), q = legAt(s, u, y, r + .05), n = norm([q[0] - p[0], 0, q[2] - p[2]]);
      buildPouch(m, .07, .096, .024, T(p[0], p[1], p[2], 0, Math.atan2(n[0], n[2]), 0), { slot: S.CLOTH2, slotFlap: S.PLATE2, slotTab: S.METAL, skin: TH, flap: .3 }); }
    // a smaller pocket on the outer shin
    { const u = s * 1.45, y = .345, r = (1.04 * tr(s, u, y) + .004) / 1.08, p = legAt(s, u, y, r + .009 - .0035), q = legAt(s, u, y, r + .05), n = norm([q[0] - p[0], 0, q[2] - p[2]]);
      buildPouch(m, .046, .066, .018, T(p[0], p[1], p[2], 0, Math.atan2(n[0], n[2]), 0), { slot: S.CLOTH2, slotFlap: S.PLATE2, slotTab: S.METAL, skin: SH, flap: .32 }); }
    // knee: a lame above, the guard with its keel, a lame below; two lit chevrons on the guard
    const KC = kc(s);
    if (m.keep(1)) panel(m, (u, y, h) => legAt(s, u, y, LEGR(y) + .0036 + h), -.8, .8, .598, .626, { t: .005, nu: m.seg(8, 3), nv: 2, slot: S.PLATE2, skin: TH, out, edge: .15, round: .45 });
    if (m.keep(1)) panel(m, (u, y, h) => legAt(s, u, y, SHIN(Math.min(y, .47))[1] - .0015 + h), -.8, .8, .452, .476, { t: .005, nu: m.seg(8, 3), nv: 2, slot: S.PLATE2, skin: SH, out, edge: .15, round: .45 });
    panel(m, KC, -.86, .86, .485, .584, { t: KG.t, nu: m.seg(10, 4), nv: m.seg(7, 3), slot: S.PLATE, skin: ksk, out, edge: .12, round: .55, dome: 0, crease: m.keep(0) ? 28 : 48 });
    if (m.keep(1)) for (const [yc, w] of [[.556, .5], [.53, .4]]) piping(m, along(KC, [[-w, yc + .016], [0, yc], [w, yc + .016]], m.keep(0) ? 15 : 7, KG.t + LIT_R[m.lod] * .7), { slot: S.ACCENT, skin: ksk, r: m.keep(0) ? 1.8 : 1.3 });
    // high-top boot: its own shaft from the foot to the cuff (the kit's shaft is wound inward between .2 and .255 m: seen from outside it lets the
    // trouser show), a cuff over the trouser above it, its strap
    { const yb = () => .112, FO = s < 0 ? B.FOL : B.FOR, ys = [0, .06, .14, .25, .45, .7, 1];
      m.grid(m.seg(24, 8), ys.length - 1, (u, v) => { const a = u * TAU, y0 = yb(a), y = lerp(y0, .268, ys[Math.round(v * (ys.length - 1))]), r = shaftR(a, y); return [x + r * Math.sin(a), y, .006 - 1.1 * r * Math.cos(a)]; },
        { wrapU: true, slot: S.RUBBER, skin: shaftSkin(s), crease: 60, out: (px, py, pz) => [px - x, 0, pz - .006] });
      // laces up the front of the shaft: crossed between two rows of hooks (the hooks are in the close-range layer)
      if (m.keep(0)) { const cs = (a, y, h) => { const r = shaftR(a, y) + h; return [x + r * Math.sin(a), y, .006 - 1.1 * r * Math.cos(a)]; }, skL = shaftSkin(s);
        for (let k = 0; k < LACE_Y.length - 1; k++) for (const sg of [-1, 1]) { const a0 = sg * LACE_A, a1 = -sg * LACE_A, y0 = LACE_Y[k], y1 = LACE_Y[k + 1];
          m.tube([0, .25, .5, .75, 1].map(t => cs(lerp(a0, a1, t), lerp(y0, y1, t), .0022 + .0012 * Math.sin(t * Math.PI) + (sg > 0 ? .0008 * Math.sin(t * Math.PI) : 0))), .0013, { slot: S.PLATE2, skin: skL, sides: 4, n: 8, cap: true, crease: 70 }); } }
    }
    m.revolve([[.0702, .34], [.0742, .3365], [.0754, .325], [.0754, .277], [.0746, .266], [.0718, .2625]], { sides: m.seg(20, 8), slot: S.RUBBER, skin: SH, m: T(x, 0, .006, 0, 0, 0, 1, 1, 1.1), crease: 50 });
    if (m.keep(1)) m.revolve([[.0755, .312], [.0774, .3105], [.0774, .2955], [.0755, .294]], { sides: m.seg(20, 8), slot: S.PLATE2, skin: SH, m: T(x, 0, .006, 0, 0, 0, 1, 1, 1.1), crease: 50, noEdge: true });
    if (m.keep(1)) m.revolve([[.0772, .3082], [.0781, .3072], [.0781, .2988], [.0772, .2978]], { sides: m.seg(20, 8), slot: S.GLOW, skin: SH, m: T(x, 0, .006, 0, 0, 0, 1, 1, 1.1), crease: 50, noEdge: true });       // [v3] a lit band round the calf
    // the lit sole edge, on the midsole's bulge
    { const K = m.keep(0) ? 40 : m.keep(1) ? 20 : 12, ring = footOutline(s, .0034, K), FO = s < 0 ? B.FOL : B.FOR;
      piping(m, [...ring, ring[0], ring[1]].map(p => [x + p[0] * 1.034, soleY(p[1]) + .0138, p[1] * 1.01]), { skin: FO, n: K + 2, r: m.keep(0) ? .985 : .72 }); }       // the radius it had before LIT_R grew (.00187 m close up: larger, it met the kit toe cap)
  }
}

// ---------------------------------------------------------------- the helmet: a smoothed skull (no face relief), the shell 1.6-2.2 cm off it
const H = B.HEA;
function skull0(lon, lat, off) {
  const al = Math.abs(lon), c = Math.cos(lat), sl = Math.sin(lat), fr = Math.max(0, Math.cos(lon));
  const jaw = lerp(1, .97, sstep(-.2, -1.0, lat)) * (1 - .07 * gq(lat, .45, .3) * gq(al, 1.3, .4));
  const rel = fr * (.007 * gq(lat, .3, .14) * gq(lon, 0, .7) + .012 * gq(lat, -.86, .16) * gq(lon, 0, .55)) + .021 * gq(lat, -.72, .16) * gq(al, 1.12, .24) + .008 * gq(lat, .15, .42) * gq(al, Math.PI, .75)
    - .004 * gq(lat, .33, .15) * gq(al, 1.2, .18) - .012 * sstep(-.95, -1.25, lat) * (1 - .55 * gq(lon, 0, .45));
  return [HEAD_C[0] + (HEAD_R[0] * jaw + off + rel) * Math.sin(lon) * c, HEAD_C[1] + (HEAD_R[1] + off + rel * .5) * sl, HEAD_C[2] - (HEAD_R[2] + off + rel) * Math.cos(lon) * c];
}
const hOff = (lon, lat) => .0165 + .0025 * sstep(.4, 1.3, lat) - .004 * sstep(.95, 1.45, lat) + .009 * sstep(-.6, -.86, lat) * sstep(1.3, 2.4, Math.abs(lon));
const hp = (lon, lat, off = 0) => skull0(lon, lat, hOff(lon, lat) + off);
const hLo = lon => lerp(-1.0, -.84, sstep(1.2, 2.4, Math.abs(lon)));
/** Normal of the helmet at (lon, lat) (finite differences), pointing out. */
const HR = [HEAD_R[0] + .019, HEAD_R[1] + .019, HEAD_R[2] + .019];
const hN = (lon, lat) => { const p = hp(lon, lat), e = [(p[0] - HEAD_C[0]) / HR[0] ** 2, (p[1] - HEAD_C[1]) / HR[1] ** 2, (p[2] - HEAD_C[2]) / HR[2] ** 2], w = sstep(1.2, 1.42, Math.abs(lat)); if (w > .999) return norm(e);
  const a = hp(lon + .002, lat), b = hp(lon, lat + .002), u = [a[0] - p[0], a[1] - p[1], a[2] - p[2]], v = [b[0] - p[0], b[1] - p[1], b[2] - p[2]]; let n = norm([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]);
  const el = norm(e); if (n[0] * el[0] + n[1] * el[1] + n[2] * el[2] < 0) n = [-n[0], -n[1], -n[2]]; return norm([lerp(n[0], el[0], w), lerp(n[1], el[1], w), lerp(n[2], el[2], w)]); };
/** A map lying on the helmet: (lon, lat) offset by h along its normal. */
const hm = (lon, lat, h) => { const p = hp(lon, lat), n = hN(lon, lat); return [p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h]; };
/** The sagittal band over the crown: d metres across, th the angle from the brow (0) over the top (pi/2) to the back. */
const sag = (d, th) => { const R0 = .105, dir = norm([d / R0, Math.sin(th), -Math.cos(th)]); return [Math.atan2(dir[0], -dir[2]), Math.asin(dir[1])]; };
/** Piecewise linear in |x|. */
const pw = T2 => x => { x = Math.abs(x); if (x <= T2[0][0]) return T2[0][1]; for (let i = 0; i < T2.length - 1; i++) { const a = T2[i], b = T2[i + 1]; if (x <= b[0]) return lerp(a[1], b[1], (x - a[0]) / (b[0] - a[0])); } return T2[T2.length - 1][1]; };
const VIS_U = .96, visLo = pw([[0, -.074], [.42, -.068], [.82, -.035], [.96, .02]]), visHi = pw([[0, .252], [.6, .232], [.9, .175], [.96, .13]]);
const SLATS = [-.03, .03, .09, .15, .21];
/** Half width (rad) of the lit slat at lat c: inside the visor with a margin. */
const slatW = c => { let u = 0; while (u < VIS_U && visLo(u) < c - .02 && Math.min(visHi(u), browLo(u)) > c + .018) u += .01; return u - .06; };
const BROW_U = 1.05, browLo = u => visHi(Math.min(Math.abs(u), VIS_U)) - .024, browHi = pw([[0, .462], [.72, .43], [1.05, .33]]);
const FP_U = .9, fpLo = pw([[0, -.945], [.22, -.93], [.52, -.83], [.78, -.58], [.9, -.3]]), fpHi = pw([[0, -.083], [.42, -.077], [.8, -.052], [.9, -.13]]);
const FP_T = .0055, fpBulge = (lon, lat) => .007 * gq(lon, 0, .5) * gq(lat, -.52, .3);
const fpm = (lon, lat, h) => hm(lon, lat, .0004 + fpBulge(lon, lat) + h);      // the faceplate's base surface
function helm(m) {
  const nu = m.lod === 0 ? 108 : m.lod === 1 ? 34 : 18, nv = m.lod === 0 ? 38 : m.lod === 1 ? 12 : 6;
  const latAt = (lon, v) => v < .55 ? lerp(hLo(lon), .3, v / .55) : lerp(.3, 1.5707, (v - .55) / .45);
  m.grid(nu, nv, (u, v) => { const lon = u * TAU - Math.PI; return hp(lon, latAt(lon, v)); }, { wrapU: true, capB: true, slot: S.PLATE, skin: H, crease: m.lod === 2 ? 50 : 34, out: outHead, ao: (x, y) => .72 + .28 * sstep(1.6, 1.74, y) });
  m.tube(Array.from({ length: 49 }, (_, i) => { const lon = i / 48 * TAU - Math.PI; return hp(lon, hLo(lon) + .012, -.0012); }), .0036, { slot: S.RUBBER, skin: H, sides: m.keep(1) ? 5 : 3, n: m.seg(64, 16), cap: false, crease: 80 });
  // the crown band from the brow to the nape, a lit line down its middle
  if (m.keep(1)) {
    const n = m.seg(40, 12), prof = [[-.016, -.0008], [-.0135, .0022], [-.0056, .0066], [.0056, .0066], [.0135, .0022], [.016, -.0008]], V = [], F = [];
    for (let k = 0; k <= n; k++) { const th = lerp(.4, 2.62, k / n), e = Math.min(1, (2.62 - th) / .08); for (const [d, h] of prof) { const [lo, la] = sag(d, th); V.push(hm(lo, la, .0004 + (h + .0006) * e - .0006)); } }
    for (let k = 0; k < n; k++) for (let j = 0; j < prof.length - 1; j++) { const a = k * prof.length + j, b = a + prof.length; F.push(a, a + 1, b, a + 1, b + 1, b); }
    m.surf(V, F, { slot: S.PLATE2, skin: H, out: outHead, crease: 50 });
    piping(m, Array.from({ length: 16 }, (_, i) => { const [lo, la] = sag(0, lerp(.5, 2.5, i / 15)); return hm(lo, la, .0004 + .0066 + LIT_R[m.lod] * .6); }), { skin: H, n: m.keep(0) ? 30 : 12, r: 1.3 });
  }
}
/** A filter canister's seat on the faceplate (lon +-.58, lat -.66) and its axis: out of the cheek, a little down and forward. */
const canister = s => { const lo = s * .58, la = -.66, p = fpm(lo, la, FP_T - .0015), n = hN(lo, la); return [p, norm([n[0] * .8, n[1] * .8 - .28, n[2] * .8 - .3])]; };
/** A lit strip with round ends laid on a map (u across, v up, in its units): a thin lens, sunk at its rim, proud in its middle. */
function lightStrip(m, map, c, w, hh, nu, skin) {
  const V = [], F = [], rows = [[-1, -.0003], [-.55, .0005], [0, .0008], [.55, .0005], [1, -.0003]];
  for (let i = 0; i <= nu; i++) { const u = -w + 2 * w * i / nu, e = Math.abs(u) - (w - hh), k = e > 0 ? Math.sqrt(Math.max(0, 1 - (e / hh) ** 2)) : 1;
    for (const [f, h] of rows) V.push(map(u, c + f * hh * Math.max(k, .04), h)); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < rows.length - 1; j++) { const a = i * rows.length + j, b = a + rows.length; F.push(a, b, a + 1, b, b + 1, a + 1); }
  m.surf(V, F, { slot: S.GLOW, skin, out: outHead, crease: 80, noEdge: true });
}
/** The face: brow plate, the visor (dark glass, five lit slats), the faceplate with its vents (each a grid laid on the shell: no chord cuts through it). */
function helmFace(m) {
  const ed = m.keep(0) ? 40 : 60;
  panel(m, (u, v, h) => hm(u, v, .0004 + h), -VIS_U, VIS_U, visLo, visHi, { t: .0014, nu: m.seg(26, 8), nv: m.seg(8, 3), slot: S.VISOR, skin: H, out: outHead, edge: .06, round: .3, skirt: .0006, crease: ed, noEdge: true });
  const sl = (u, v, h) => hm(u, v, .0004 + .0014 + .0003 + h);
  if (m.lod === 2) panel(m, sl, -.74, .74, -.045, .225, { t: .0007, nu: 6, nv: 2, slot: S.GLOW, skin: H, out: outHead, round: .3, skirt: .0005, noEdge: true });
  else for (const c of SLATS) lightStrip(m, sl, c, slatW(c), .0124, m.seg(22, 8), H);
  panel(m, (u, v, h) => hm(u, v, .0004 + h), -BROW_U, BROW_U, browLo, browHi, { t: .0046, nu: m.seg(24, 8), nv: m.seg(6, 3), slot: S.PLATE2, skin: H, out: outHead, edge: .08, round: .4, dome: .0008, crease: ed });
  // the faceplate (jaw rebreather): bulges over the mouth, a keel down its middle, a vent grille on each side, a short filter canister low on each cheek
  for (const s of [-1, 1]) { const [p, d] = canister(s);
    m.revolve([[0, -.003], [.0112, -.003], [.0118, -.001], [.0118, .0105], [.0112, .0122], [.0088, .0126], [.0088, .0112], [0, .0112]], { sides: m.seg(18, 8), slot: S.PLATE2, skin: H, m: faceTo(p, d, [0, 1, 0]), crease: 50 });
    if (m.keep(1)) m.revolve([[.0089, .0112], [.0097, .0125], [.0097, .0131], [.0085, .0133]], { sides: m.seg(18, 8), slot: S.METAL, skin: H, m: faceTo(p, d, [0, 1, 0]), crease: 50 }); }
  panel(m, fpm, -FP_U, FP_U, fpLo, fpHi, { t: FP_T, nu: m.seg(24, 8), nv: m.seg(12, 4), slot: S.PLATE2, skin: H, out: outHead, edge: .06, round: .35, crease: ed });
  const ft = (u, v, h) => fpm(u, v, FP_T + h);
  if (m.keep(1)) panel(m, (u, v, h) => ft(u, v, .0002 + h), -.055, .055, u => -.86 + 1.9 * Math.abs(u), -.14, { t: .0022, nu: 2, nv: m.seg(12, 4), slot: S.PLATE, skin: H, out: outHead, edge: .2, round: .15, crease: 50, skirt: .0006 });
  if (m.keep(1)) for (const s of [-1, 1]) {
    panel(m, (u, v, h) => ft(u, v, .0002 + h), s * .34 - .13, s * .34 + .13, -.7, -.44, { t: .0009, nu: m.seg(6, 3), nv: m.seg(6, 3), slot: S.VISOR, skin: H, out: outHead, edge: .12, round: .45, crease: 50, skirt: .0006, noEdge: true });
    if (m.keep(0)) for (let k = 0; k < 5; k++) { const la = -.66 + k * .045; m.tube([ft(s * .24, la, .0016), ft(s * .34, la - .004, .0018), ft(s * .44, la, .0016)], .0011, { slot: S.PLATE, skin: H, sides: 4, n: 6, cap: true, crease: 70 }); }
  }
}
/** Ear modules (a disc, a lit ring) and the two fins swept back from them. */
/** [v2] The sides: a layered, angular side plate, an angular module on it with a lit slit (where v1 had a ringed ear disc), the fin behind it. */
const SIDE = { u0: 1.12, u1: 2.28, lo: u => -.46 + .16 * (Math.abs(u) - 1.12) / 1.16, hi: u => .36 - .26 * (Math.abs(u) - 1.12) / 1.16 };
const MOD = { u0: 1.36, u1: 1.98, lo: u => -.32 + .06 * (Math.abs(u) - 1.36) / .62, hi: u => .12 - .1 * (Math.abs(u) - 1.36) / .62, t: .0065 };
const SIDE_T = .0045, modMap = (u, v, h) => hm(u, v, .0004 + SIDE_T + .0003 + h);
function helmSides(m) {
  for (const s of [-1, 1]) {
    const r = (a, b) => s < 0 ? [-b, -a] : [a, b], [U0, U1] = r(SIDE.u0, SIDE.u1), [M0, M1] = r(MOD.u0, MOD.u1), [L0, L1] = r(1.48, 1.86);
    panel(m, (u, v, h) => hm(u, v, .0004 + h), U0, U1, SIDE.lo, SIDE.hi, { t: SIDE_T, nu: m.seg(10, 4), nv: m.seg(8, 3), slot: S.PLATE2, skin: H, out: outHead, edge: .1, round: .12, crease: 38 });
    panel(m, modMap, M0, M1, MOD.lo, MOD.hi, { t: MOD.t, nu: m.seg(8, 3), nv: m.seg(6, 3), slot: S.PLATE, skin: H, out: outHead, edge: .12, round: .1, crease: 36 });
    const sl = u => -.115 + .03 * (Math.abs(u) - 1.48) / .38;
    panel(m, (u, v, h) => modMap(u, v, MOD.t + .0003 + h), L0, L1, u => sl(u) - .017, u => sl(u) + .017, { t: .001, nu: m.seg(6, 3), nv: 1, slot: S.GLOW, skin: H, out: outHead, edge: .2, round: .8, skirt: .0005, crease: 60, noEdge: true });
    fin(m, s);
  }
  // the nape guard: an angular plate over the back of the helmet, a lit line along its top edge
  const NP = .82, nHi = u => .04 - .14 * Math.abs(u - Math.PI) / NP;
  panel(m, (u, v, h) => hm(u, v, .0004 + h), Math.PI - NP, Math.PI + NP, -.8, nHi, { t: .0042, nu: m.seg(12, 4), nv: m.seg(6, 3), slot: S.PLATE2, skin: H, out: outHead, edge: .1, round: .12, crease: 38 });
  if (m.keep(1)) piping(m, Array.from({ length: 13 }, (_, i) => { const u = lerp(Math.PI - .6, Math.PI + .6, i / 12); return hm(u, nHi(u) - .05, .0004 + .0042 + LIT_R[m.lod] * .85); }), { skin: H, n: m.keep(0) ? 26 : 10, r: 1.2 });
}
/** One fin: a swept blade behind the module, a closed solid (a thin lens in section) whose root goes 3 mm into the shell: no face lies on another. */
function fin(m, s) {
  const A = [s * 2.02, .3], Bp = [s * 2.44, .5], U = norm([s * .8, .5, .32]), BKd = norm([0, .12, 1]), Hh = .025, SW = .03;
  const base = t => hp(lerp(A[0], Bp[0], t), lerp(A[1], Bp[1], t), -.003);
  const b0 = base(0), b1 = base(1), side = norm([b1[0] - b0[0], b1[1] - b0[1], b1[2] - b0[2]]);
  const Nf = norm([side[1] * U[2] - side[2] * U[1], side[2] * U[0] - side[0] * U[2], side[0] * U[1] - side[1] * U[0]]);
  const K = m.keep(0) ? 9 : 4, J = m.keep(0) ? 12 : 6, rings = [];
  for (let k = 0; k <= K; k++) {
    const v = k / K, t0 = .62 * v, t1 = 1 - .14 * v, th = lerp(.0046, .0014, v), ring = [];
    for (let j = 0; j < J; j++) { const q = j / J * TAU, t = lerp(t0, t1, .5 + .5 * Math.cos(q)), b = base(t), o = Math.sin(q) * th / 2;
      ring.push([b[0] + U[0] * Hh * v + BKd[0] * SW * v * v + Nf[0] * o, b[1] + U[1] * Hh * v + BKd[1] * SW * v * v + Nf[1] * o, b[2] + U[2] * Hh * v + BKd[2] * SW * v * v + Nf[2] * o]); }
    rings.push(ring);
  }
  m.loft(rings, { slot: S.PLATE, skin: H, crease: 50, capA: false, capB: true, out: outHead });
}

// ---------------------------------------------------------------- close range: stitches, zipper, screws, vents, the boots' and gloves' own detail
function kitDetail(m) { for (const s of [-1, 1]) { buildGloveDetail(m, s, { slotPalm: S.RUBBER }); vampDetail(m, s); } }
/** The boot's vamp under the high-top shaft (after the kit's buildBootDetail, trimmed): the kit laces its whole upper, but here the shaft covers
 *  the upper half (its own laces and hooks), so only the toe end is laced: eyelets and crossed laces from 1.5 cm below the shaft's front edge to
 *  the toe, a bar at the toe end, the welt's stitching. No buckle or pull tab (the kit's sat on the shaft it hides). */
function vampDetail(m, s) {
  const x = s * .1, FO = s < 0 ? B.FOL : B.FOR, A = .7, Z = [-.094, -.112, -.13];
  const eye = (z, k, off = .0016) => { const p = footAt(footRow(z), k * A, 1, off); return [p[0] - .1 + x, p[1], p[2]]; };
  for (const z of Z) for (const k of [-1, 1]) m.revolve([[.0016, .0014], [.0036, .0016], [.0044, .0006], [.0044, -.0006]], { sides: 8, slot: S.METAL, skin: FO, m: faceTo(eye(z, k), [k * .64, .76, -.1]), crease: 50 });
  const lace = (a, b, zA, zB, steps) => { const pts = []; for (let q = 0; q <= steps; q++) { const t = q / steps, f = footAt(footRow(lerp(zA, zB, t)), lerp(a, b, t), 1, .0042 + .0012 * Math.sin(t * Math.PI)); pts.push([f[0] - .1 + x, f[1], f[2]]); } m.tube(pts, .0026, { slot: S.RUBBER, skin: FO, sides: 5, n: steps + 1, cap: true, crease: 80 }); };
  for (let i = 0; i < Z.length - 1; i++) for (const k of [-1, 1]) lace(k * A, -k * A, Z[i], Z[i + 1], 4);
  lace(-A, A, Z[Z.length - 1], Z[Z.length - 1], 4);
  const rr = footOutline(s, .0058, 36); stitchLine(m, [...rr, rr[0]].map(p => [x + p[0], soleY(p[1]) + .031, p[1]]), { skin: FO, n: 28 });
}
function detail(m) {
  // the zip's pull at the top of the inner layer
  { const p = jP(OPC, 1.5, -.0044 + .0013 + .0022), q = jP(OPC, 1.5, .02), n = [q[0] - p[0], q[1] - p[1], q[2] - p[2]]; m.box([0, .0012, -.006], [.006, .0024, .016], .0012, { slot: S.METAL, skin: W1(jSkin(p[0], p[1])), m: faceTo(p, n, [0, 1, 0]) }); }
  // stitches: over the chest plate, the collar's base seam (open at the front), the gussets' back seams, the straps' edges
  stitchLine(m, along(jm, Array.from({ length: 9 }, (_, i) => { const a = lerp(CP[0] + .01, CP[1] - .01, i / 8); return [a, cpHi(a) + .0035 + .0052]; }), 40, .0006), { skin: jSkin, n: 90, slot: S.RUBBER, r: .0006 });
  stitchLine(m, Array.from({ length: 61 }, (_, i) => jP(lerp(OPC + .2, OPC + TAU - .2, i / 60), 1.497, .0006)), { skin: jSkin, n: 200, slot: S.RUBBER, r: .0006 });
  for (const sg of [-1, 1]) stitchLine(m, Array.from({ length: 8 }, (_, i) => jP(sg * (GUS[1] + .03), lerp(1.06, 1.19, i / 7), .0006)), { skin: jSkin, n: 30, slot: S.RUBBER, r: .0006 });
  for (const [y, a0, a1] of STRAPS) for (const k of [-1, 1]) for (const [u0, u1] of [[a0 + .02, OPC - .09], [OPC + .09, a1 - .02]]) stitchLine(m, along(strapMap, [[u0, y + k * .0078], [u1, y + k * .0078]], 12, .0024 + .0003), { skin: jSkin, n: 30, slot: S.RUBBER, r: .0005 });
  // screws: the chest and back plates' corners
  const sc = (a, y, h, skin) => { const p = jm(a, y, h), q = jm(a, y, h + .02); screw(m, p, [q[0] - p[0], q[1] - p[1], q[2] - p[2]], { r: .0018, h: .001, skin, slot: S.METAL }); };
  for (const [a, y] of [[.33, 1.31], [.58, 1.3], [.31, 1.41], [.57, 1.383]]) sc(a, y, BK + PT - .0002, W1(jSkin(...jm(a, y, 0))));
  for (const sg of [-1, 1]) for (const [da, y] of [[.13, 1.25], [.42, 1.25], [.13, 1.375], [.42, 1.405]]) { const a = Math.PI + sg * da; sc(a, y, BK + PT - .0002, W1(jSkin(...jm(a, y, 0)))); }
}
function detail2(m) {
  VBM = m;
  // the deck: small buttons along the housing's front edge, screws on the shell
  { const s = -1, F = B.FAL; for (let i = 0; i < 3; i++) { const y = lerp(.985, 1.035, i / 2), p = vb(s, DECK.u + .1, y, DECK.sh + .0003 - .0002), q = vb(s, DECK.u + .1, y, .02); screw(m, p, [q[0] - p[0], q[1] - p[1], q[2] - p[2]], { r: .0021, h: .0018, skin: F, slot: S.METAL }); }
    for (const u of [-1.3, 1.3]) for (const y of [.98, 1.05]) { const p = vb(s, u, y, DECK.sh - .0002), q = vb(s, u, y, .02); screw(m, p, [q[0] - p[0], q[1] - p[1], q[2] - p[2]], { r: .0016, h: .0009, skin: F, slot: S.METAL }); } }
  // the helmet: screws on the brow plate and the faceplate, finer slats in the vents
  for (const s of [-1, 1]) { for (const [u, v] of [[.85, .36], [.45, .4]]) screw(m, hm(s * u, v, .0004 + .0046 - .0002), hN(s * u, v), { r: .0015, h: .0009, skin: H, slot: S.METAL });
    for (const [u, v] of [[.66, -.3], [.5, -.75]]) { const p = fpm(s * u, v, FP_T - .0002), q = fpm(s * u, v, FP_T + .02); screw(m, p, [q[0] - p[0], q[1] - p[1], q[2] - p[2]], { r: .0015, h: .0009, skin: H, slot: S.METAL }); } }
  // the knee guards: a screw at each side; the thigh plates: two
  for (const s of [-1, 1]) { const SH = s < 0 ? B.SHL : B.SHR, TH = s < 0 ? B.THL : B.THR, KC = kc(s);
    for (const u of [-.66, .66]) { const p = KC(u, .5, KG.t - .0002), q = KC(u, .5, .03); screw(m, p, [q[0] - p[0], q[1] - p[1], q[2] - p[2]], { r: .0017, h: .001, skin: W1(blend2(SH, TH, .5, .505, .05)), slot: S.METAL }); }
    for (const u of [-.6, .6]) { const tm = (uu, y, h) => legAt(s, uu, y, tr(s, uu, y) + .0042 + h), p = tm(u, .69, BK + .0042 - .0002), q = tm(u, .69, .03); screw(m, p, [q[0] - p[0], q[1] - p[1], q[2] - p[2]], { r: .0017, h: .001, skin: TH, slot: S.METAL }); }
    // the boot cuff's buckle, the trousers' outer seam
    buckleAt(m, [s * .1 + s * .0778, .303, .006], [s, 0, 0], { up: [0, 1, 0], w: .018, d: .02, skin: SH });
    stitchLine(m, Array.from({ length: 14 }, (_, i) => { const y = lerp(.36, .64, i / 13), u = s * Math.PI / 2; return legAt(s, u, y, LEGR(y) * (1 + legAnat(s, u, y)) * 1.025 + .0005); }), { skin: (px, py) => blend2(SH, TH, py, .505, .05), n: 50, slot: S.RUBBER, r: .0006 });
  }
}
function detail3(m) {
  VBM = m;
  const sc = (map, u, v, h, skin, r = .0016) => { const p = map(u, v, h - .0002), q = map(u, v, h + .02); screw(m, p, [q[0] - p[0], q[1] - p[1], q[2] - p[2]], { r, h: .0009, skin, slot: S.METAL }); };
  // the jacket: belly bands, lumbar plate, the right chest plate's lower corners
  for (const [y0, y1] of BANDS) for (const a of [-.74, .74]) sc(jm, a, (y0 + y1) / 2 + chev(a), .003, W1(jSkin(...jm(a, (y0 + y1) / 2 + chev(a), 0))), .0013);
  for (const a of [Math.PI - .38, Math.PI + .38]) for (const y of [1.1, 1.152]) sc(jm, a, y, BK + .004, W1(jSkin(...jm(a, y, 0))));
  // the magnetic plates of the rig: a screw at each end
  for (const [a, y, hw] of MAGS.slice(0, 2)) for (const k of [-1, 1]) sc((u, v, h) => jm(u, v, RIG_T + .0003 + h), a + k * (hw - .006) / .135, y, .0026, W1(jSkin(...jm(a, y, 0))), .0012);
  // shoulders, elbows, the right forearm guard
  for (const s of [-1, 1]) { const cap = shCap(s), ask = armSkin(s), F = s < 0 ? B.FAL : B.FAR;
    for (const u of [-.7, .7]) { sc((uu, v, h) => cap(uu, v, h + .0135), u, .5, .0035, ask, .0014); sc((uu, v, h) => cap(uu, v, h + .0085), u * 1.2, .1, .0035, ask, .0014); }
    const el = (u, y, h) => { const R = .063 + h + .007 * Math.max(0, 1 - ((y - 1.157) / .03) ** 2) * Math.max(0, -Math.sin(u)); return [s * .2 + s * R * Math.cos(u), y, -R * 1.04 * Math.sin(u)]; };
    for (const u of [-1.95, -1.15]) sc(el, u, 1.157, .005, (px, py) => mixW(ask(px, py), [s < 0 ? B.UAL : B.UAR, .5, F, .5], .5), .0013);
    if (s > 0) for (const u of [-1.05, 1.05]) for (const y of [.962, 1.062]) sc((uu, v, h) => vb(s, uu, v, h), u, y, .0042, F, .0013); }
  // thighs (the upper lame), knee lames
  for (const s of [-1, 1]) { const TH = s < 0 ? B.THL : B.THR, SH = s < 0 ? B.SHL : B.SHR, tm = (u, y, h) => legAt(s, u, y, tr(s, u, y) + .0042 + .0074 + h);
    for (const u of [-.62, .62]) { sc(tm, u, .772, .0042, TH, .0014); sc((uu, y, h) => legAt(s, uu, y, LEGR(y) + .0036 + h), u * 1.05, .612, .005, TH, .0013); sc((uu, y, h) => legAt(s, uu, y, SHIN(Math.min(y, .47))[1] - .0015 + h), u * 1.05, .464, .005, SH, .0013); } }
  // the helmet: ear modules, fins' roots, the canisters' grilles
  for (const s of [-1, 1]) { for (const [u, v] of [[1.45, .03], [1.9, -.24]]) screw(m, modMap(s * u, v, MOD.t - .0002), hN(s * u, v), { r: .0013, h: .0008, skin: H, slot: S.METAL });
    const [p, d] = canister(s), M = faceTo(p, d, [0, 1, 0]); for (const r of [.0042, .0068]) m.tube(Array.from({ length: 17 }, (_, i) => { const a = i / 16 * TAU; return mat(M, Math.cos(a) * r, Math.sin(a) * r, .0119); }), .00055, { slot: S.METAL, skin: H, sides: 4, n: 20, cap: false, crease: 80 }); }
  // the high-tops' lace hooks
  for (const s of [-1, 1]) { const x = s * .1, SH = s < 0 ? B.SHL : B.SHR, FO = s < 0 ? B.FOL : B.FOR;
    for (const y of LACE_Y) for (const a of [-LACE_A, LACE_A]) { const r = shaftR(a, y), p = [x + r * Math.sin(a), y, .006 - 1.1 * r * Math.cos(a)], n = [Math.sin(a), 0, -1.1 * Math.cos(a)];
      m.revolve([[.0016, 0], [.0028, .0006], [.0028, .0016], [.0016, .0022]], { sides: 8, slot: S.METAL, skin: W1(shaftSkin(s)(0, y)), m: faceTo(p, n), crease: 50 }); } }
  // seams: the sleeves' outer seams
  for (const s of [-1, 1]) stitchLine(m, Array.from({ length: 10 }, (_, i) => { const y = lerp(1.2, 1.36, i / 9), R = sleeveR(m, s, 0, y) + .0006; return [s * .2 + s * R, y, 0]; }), { skin: armSkin(s), n: 36, slot: S.RUBBER, r: .0006 });
}
const DETAIL_PARTS = [kitDetail, detail, detail2, detail3];

// ---------------------------------------------------------------- assembly
const PARTS = [
  m => buildSuit(m, { slot: S.CLOTH, slotLegs: S.CLOTH, slotArms: S.CLOTH2, folds: .55, blouse: false }),
  m => { for (const s of [-1, 1]) buildBoot(m, s, { slot: S.RUBBER, slotToe: S.PLATE2, slotRand: S.RUBBER, slotSole: S.RUBBER, slotMid: S.RUBBER, slotTongue: S.RUBBER, slotPanel: S.RUBBER }); },
  m => { for (const s of [-1, 1]) buildGlove(m, s, { slot: S.RUBBER, slotKnuckle: S.PLATE, slotBack: S.PLATE2, slotCuff: S.RUBBER, cuff: false }); },
  legs, jacket, plates, plateLights, neckGuard, harness, jacketLights, rig, belt, arms, knuckles, helm, helmFace, helmSides,
];
const NAMES_P = ['suit', 'boots', 'gloves', 'legs', 'jacket', 'plates', 'plateLights', 'neckGuard', 'harness', 'jacketLights', 'rig', 'belt', 'arms', 'knuckles', 'helm', 'helmFace', 'helmSides'];
const SET = defineOutfitSet(OUTFIT_SETS, PARTS, DETAIL_PARTS, null, NAMES_P);
export const { outfitById, prepareOutfits, outfitTriangles, outfitDetailTriangles, outfitPartStats } = SET;
/** Build steps for the test tools (interpenetration check): the same lists the set is built from. */
export const TOOLING = { parts: PARTS, detailParts: DETAIL_PARTS, names: NAMES_P, detailNames: ['kitdetail', 'detail', 'detail2', 'detail3'], kit: ['suit', 'boots', 'gloves', 'kitdetail'] };

// ---------------------------------------------------------------- the light breathes: a slow 7.2 s swell; the second colour answers out of step and, now and then, flickers like a neon tube
export const seam = t => { const p = .5 + .5 * Math.sin(t * TAU / 7.2); return .58 + .42 * p * p; };
export const answer = t => { const p = .5 + .5 * Math.sin(t * TAU / 7.2 + 2.3), f = ((t % 13.7) + 13.7) % 13.7; return (.62 + .38 * p) * (f < .07 || (f > .13 && f < .17) ? .5 : 1); };
const lit = breathingLight(SET, t => ({ [S.GLOW]: seam(t), [S.ACCENT]: answer(t) }), 'neon');
export function attachOutfit(soldier, id, opts = {}) { return lit(soldier, id, opts); }

// ---------------------------------------------------------------- first person: the jacket's sleeve (panel seams, one lit piping); knuckle lights, a cuff, the deck on the left wrist
function sleevePainter(pal) {
  const cl = srgb(pal.cloth2), rb = srgb(pal.rubber), pl = srgb(pal.plate), gl = srgb(pal.glow), n1 = tileNoise(7, 16), n2 = tileNoise(19, 64), tmp = [0, 0, 0];
  return (u, v, out) => {
    if (v < .085) { setc(out, rb, .9 + .14 * n2(u * 2, v * 2)); return; }       // the cuff under the glove's
    // the sleeve: coated fabric, a faint diagonal quilting on the outer half, two panel seams, a lit piping beside one of them
    const q = Math.abs(((u * 10 + v * 6) % 1) - .5) < .03 || Math.abs(((u * 10 - v * 6) % 1 + 1) % 1 - .5) < .03, outer = Math.abs(u - .5) < .22;
    setc(out, cl, (.92 + .14 * n1(u, v)) * (outer && q && v > .2 && v < .78 ? .82 : 1) * 1.35);
    const d1 = Math.abs(u - .27), d2 = Math.abs(u - .73);
    if (d1 < .006 || d2 < .006) { setc(out, out, .62); return; }
    if (d2 > .006 && d2 < .016 && v > .12 && v < .9) { mixc(gl, [1, 1, 1], .12, tmp); setc(out, tmp, .95); return; }
    if (v > .86) { mixc(out, pl, .55, out); }
  };
}
function handKit(pal) {
  return (m, s) => {
    knuckleGuard(m, (u, v, h) => [u * .045, .064 + v * .024 - .006 * u * u, -.0168 - h], [-.65, -.22, .22, .65], { slot: S.PLATE, skin: 0, out: () => [0, 0, -1], t: .003, bump: .003, nu: 26 });
    // a lit dash along each knuckle
    for (const k of [-.65, -.22, .22, .65]) { const hg = b => { const edge = Math.min(1, (1 - Math.abs(k)) * 7) ** .5 * Math.sin(b * Math.PI) ** .6; return (.003 + .003 * Math.sin(b * Math.PI)) * edge + .0004; };
      m.tube(Array.from({ length: 6 }, (_, i) => { const b = lerp(.26, .74, i / 5); return [k * .045, .064 + b * .024 - .006 * k * k, -.0168 - hg(b) - .0008]; }), .0011, { slot: S.GLOW, skin: 0, sides: 5, n: 8, cap: true, crease: 80 }); }
    // the back of the hand: a plate
    m.plate([[-.028, .012], [.028, .012], [.031, .04], [.02, .05], [-.02, .05], [-.031, .04]], planeMap([0, 0, -.0172], [1, 0, 0], [0, 1, 0], -1), { t: .0026, bevel: .0011, slot: S.PLATE2, skin: 0, inner: 1 });
    // the wrist: a cuff (longer on the left, under the deck)
    const prof = s < 0 ? [[.041, .004], [.046, -.006], [.05, -.03], [.0526, -.058], [.051, -.069], [.047, -.0725]] : [[.041, .004], [.0455, -.006], [.0495, -.03], [.0515, -.052], [.0495, -.056]];
    m.revolve(prof, { sides: 24, slot: S.PLATE2, skin: 0, m: T(0, 0, .002, 0, 0, 0, 1, 1, .74), crease: 55, capA: false });
    { const yy = s < 0 ? -.0645 : -.048, rr = (s < 0 ? .0518 : .0507) + .0002; m.tube(Array.from({ length: 33 }, (_, i) => { const a = i / 32 * TAU; return [rr * Math.cos(a), yy, .002 + .74 * rr * Math.sin(a)]; }), .0009, { slot: S.GLOW, skin: 0, sides: 4, n: 40, cap: false, crease: 80 }); }
    if (s > 0) { m.revolve([[.0503, -.018], [.0518, -.0205], [.0518, -.0285], [.0503, -.031]], { sides: 24, slot: S.METAL, skin: 0, m: T(0, 0, .002, 0, 0, 0, 1.005, 1, .745), crease: 55 }); return; }
    // the deck on the left wrist, turned to the side the player sees with the rifle (measured in the game: .handoff/prestige-4/neon/fp.cjs),
    // a lit seam all round the gauntlet's wrist end (seen whatever the weapon):
    // housing, screen, the same abstract pattern of cells
    const Rr = pwY([[.004, .041], [-.006, .046], [-.03, .05], [-.058, .0526], [-.069, .051], [-.0725, .047]]), TH = 4.1;
    const dm = (u, v, h) => { const R = Rr(v), th = TH + u / R, n = norm([-Math.sin(th), 0, -Math.cos(th) / .74]), o = .0003 + h; return [-R * Math.sin(th) + n[0] * o, v, .002 - .74 * R * Math.cos(th) + n[2] * o]; };
    m.plate(rrect(0, -.041, .027, .027, .007), dm, { t: .0048, bevel: .0016, slot: S.PLATE, skin: 0, inner: 1, round: 1 });
    m.plate(rrect(0, -.041, .019, .02, .004), (u, v, h) => dm(u, v, .0048 + .0002 + h), { t: .001, bevel: .0003, slot: S.VISOR, skin: 0, inner: 0, round: 0, skirt: .0004 });
    const cm = (u, v, h) => dm(u, v, .0048 + .0002 + .001 + .0002 + h), H2 = [.007, .012, .009, .015, .01, .006];
    for (let i = 0; i < H2.length; i++) m.plate(rrect(lerp(-.014, .004, i / 5), -.057 + H2[i] / 2, .0014, H2[i] / 2, .0008, 1), cm, { t: .0005, bevel: .0002, slot: S.GLOW, skin: 0, inner: 0, round: 0, skirt: .0003 });
    m.tube(Array.from({ length: 15 }, (_, i) => { const a = i / 14 * TAU; return cm(.011 + Math.cos(a) * .0045, -.03 + Math.sin(a) * .0045, .0005); }), .0006, { slot: S.ACCENT, skin: 0, sides: 4, n: 20, cap: false });
    for (const [u, v] of [[-.012, -.027], [-.006, -.027]]) m.plate(rrect(u, v, .0016, .0012, .0006, 1), cm, { t: .0005, bevel: .0002, slot: S.GLOW, skin: 0, inner: 0, round: 0, skirt: .0003 });
    for (const v of [-.026, -.041, -.056]) { const p = dm(.031, v, -.0005), q = dm(.031, v, .01); m.revolve([[.0004, .0016], [.0017, .0006]], { sides: 6, slot: S.METAL, skin: 0, m: faceTo(p, [q[0] - p[0], q[1] - p[1], q[2] - p[2]]), crease: 40 }); }
  };
}
/** First-person sleeves and gloves of a colourway (the lit parts breathe like the third person's, softer: no bright glow in mid-screen). */
export function fpArms(id) { const def = SET.outfitById(id); return def ? prestigeArms(def.id, def.palette, { paint: sleevePainter(def.palette), kit: handKit(def.palette), wave: seam, glow: .95 }) : null; }
void hash; void clamp; void lerp;
