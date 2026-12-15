// outfit-scarabee.js — FRONT ZÉRO: CÉTOINE (set id 'scarabee'), a Prestige outfit (the tier above Légendaire, sold for Éclats). Original design: an
// insect-like exo-armour of a few LARGE smooth shells, glossy as lacquer, whose colour turns with the viewing angle (green to gold, violet to blue,
// black to gold). A closed carapace helm with a compound-eye visor of small hexagonal facets, two mandible cheek guards and one short swept-back
// horn; a mantle that rises round the neck and flares over the shoulders in one piece; a segmented thorax plate; two closed elytra meeting along the
// spine; a ribbed abdomen of telescoping hoops round the waist; layered shell pauldrons; segmented forearm shells with short rounded spines; ribbed
// joint membranes at the elbows and knees; thigh and shin shells; gloves with chitin finger plates; boots with a segmented shell over the foot.
// No insignia, no text, no real brand.
// Iridescence: the shared outfit shader (outfit-kit.js) adds `rim` x fresnel^3 x .4 to every surface. Here `rim` is a THREE.Color brighter than 1
// (copied as is by outfitMaterial): the lacquer keeps its own hue where it faces the viewer and turns to the rim's hue toward its edges, so the
// colour moves over every curved shell as the viewer moves round it. No new program, nothing per frame.
// Head: a closed helm on the shared head (outfit-kit.js headSurf, broad face), 1.75 to 2.1 cm off the skull; the horn, the mandibles and the eyes'
// facets are the only things beyond that.
// Animated light: the eyes (lit between their dark facets) and the thin seam lines breathe (7 s): one colour per material and per lit slot, at most every 33 ms.
// Public: OUTFIT_SETS, outfitById, prepareOutfits(yieldFn), attachOutfit(soldier, id, {team, lod}), fpArms(id), outfitTriangles, outfitPartStats.
import * as THREE from 'three';
import { BONE as B, SLOT as S, T, lerp, clamp, sstep, blend2, torsoSkin, suitTorsoSkin, armSkin, legSkin, legAnat, legJoin, armAnat, armFold, armCx, ARM_ROWS, buildSuit, buildGlove, buildBoot, faceTo, panel, defineOutfitSet, planeMap, fingerPath, knuckleGuard, Mesher } from './outfit-kit.js?v=rc10.24';
import { skullPt, outHead, ringPt, hash, breathingLight, srgb, mixc, setc, tileNoise } from './outfit-prestige-lib.js?v=rc10.24';

const TAU = Math.PI * 2, FINGER_R = [.0102, .0105, .0099, .0089];
const LANGS = ['fr', 'en', 'es', 'de', 'pt', 'it'];
const lang = () => { try { return (typeof document !== 'undefined' && document.documentElement && document.documentElement.lang) || 'fr'; } catch { return 'fr'; } };
const pick = a => a[Math.max(0, LANGS.indexOf(lang()))] || a[0];
/** Names in fr, en, es, de, pt, it (the rose chafer: « scarabée » and « scarab » are already skin names in other games). */
export const NAMES = ['CÉTOINE', 'CETONIA', 'CETONIA', 'CETONIA', 'CETÔNIA', 'CETONIA'];
/** Éclats, set from the measured detail (rule of the Prestige tier): the same for every colourway of the set. */
export const PRICE = 3050;       // detail index 1.533 x ÉCLIPSE (2 000), the rule of the Prestige tier: .handoff/prestige-4/scarabee/out/price.json (under DRAGON and CHACAL D'OR, whose index is higher)
// (the shop sells every Prestige outfit for at most cosmetics.js PRESTIGE_MAX)

// cloth = the undersuit (fine ribbing), cloth2 = the joint membranes, plate = the iridescent shells, plate2 = the second shells (abdomen hoops,
// forearm and foot segments, eyes' rims), rubber = gloves and boots, metal = gold edges and wear, accent = horn, mandibles and spines,
// glow = the eyes' lit ground between the facets and the seam lines, visor = the eyes' dark glossy facets, team = the cords round the upper
// arms and the waist
const PBR = { cloth: [.58, .12, 0, .45], cloth2: [.42, .18, 0, .25], plate: [.22, .86, 0, 0], plate2: [.24, .8, 0, 0], rubber: [.44, .12, 0, .12], metal: [.24, .92, .05, 0], accent: [.22, .8, .03, 0], glow: [.3, 0, .95, 0], visor: [.08, .6, 0, 0], team: [.45, .05, .25, .2] };
/** The lacquer's hue at grazing angles (linear RGB times a gain; see the header). */
const IRI = (r, g, b, k) => new THREE.Color(r * k, g * k, b * k);
const CW = (id, names, pal, pbr = {}) => ({ id, setId: 'scarabee', get name() { return pick(NAMES); }, get colorway() { return pick(names); }, names: NAMES, colorways: names, rarity: 'prestige', price: { eclats: PRICE }, palette: { pbr: { ...PBR, ...pbr }, ...pal } });
// iri: the rim's hue as a plain colour (first-person painting); fpGlove: the first-person fingers (dark chitin)
export const OUTFIT_SETS = [
  CW('scarabee-emeraude', ['Émeraude', 'Emerald', 'Esmeralda', 'Smaragd', 'Esmeralda', 'Smeraldo'],
    { cloth: 0x0a0d0b, cloth2: 0x173a30, plate: 0x127034, plate2: 0x0e4a40, rubber: 0x0c100d, metal: 0xc8952f, accent: 0xb88a32, glow: 0xffb13a, visor: 0x050806, team: 0x6b7a4a, rim: IRI(1, .62, .12, .85), lift: .002, fpGlove: 0x10241a, iri: 0xe0aa3a }),
  CW('scarabee-amethyste', ['Améthyste', 'Amethyst', 'Amatista', 'Amethyst', 'Ametista', 'Ametista'],
    { cloth: 0x0e0b14, cloth2: 0x2a2152, plate: 0x5a2aa6, plate2: 0x2c48b0, rubber: 0x110e18, metal: 0xb5cff5, accent: 0x93ade0, glow: 0xbfe6ff, visor: 0x06050a, team: 0x6a6a8a, rim: IRI(.14, .45, 1, .9), lift: .002, fpGlove: 0x1a1430, iri: 0x4c8cf0 }),
  CW('scarabee-onyx', ['Onyx doré', 'Gilded Onyx', 'Ónice dorado', 'Goldonyx', 'Ônix dourado', 'Onice dorato'],
    { cloth: 0x0a0908, cloth2: 0x3a2a14, plate: 0x141110, plate2: 0x6a4618, rubber: 0x0e0c0b, metal: 0xd8a646, accent: 0xc39139, glow: 0xff9c30, visor: 0x040303, team: 0x6a5a40, rim: IRI(1, .68, .26, .62), lift: .002, fpGlove: 0x15110e, iri: 0xd8a24a },
    { plate: [.16, .82, 0, 0], plate2: [.2, .78, 0, 0] }),
];

// ---------------------------------------------------------------- small helpers
const norm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const tab = T2 => y => { if (y <= T2[0][0]) return T2[0]; for (let i = 0; i < T2.length - 1; i++) { const a = T2[i], b = T2[i + 1]; if (y <= b[0]) { const t = (y - a[0]) / (b[0] - a[0]); return a.map((v, k) => lerp(v, b[k], t)); } } return T2[T2.length - 1]; };
const flat = (x, y, z) => [x, 0, z - .004];
/** Profile helper: off at t (0..1) through rows [[t, off], ...] (linear). */
const profAt = (P, t) => { if (t <= P[0][0]) return P[0][1]; for (let i = 0; i < P.length - 1; i++) if (t <= P[i + 1][0]) return lerp(P[i][1], P[i + 1][1], (t - P[i][0]) / (P[i + 1][0] - P[i][0])); return P[P.length - 1][1]; };

// ---------------------------------------------------------------- the undersuit's torso: a finely ribbed tunic 1.5 cm over the kit's suit (the shells sit on it)
const TT = [[1.02, .166, .127, .124], [1.06, .164, .124, .121], [1.14, .169, .125, .122], [1.22, .183, .132, .127], [1.3, .196, .139, .133], [1.37, .198, .137, .131], [1.42, .183, .127, .122], [1.455, .155, .111, .105], [1.48, .124, .094, .09], [1.505, .1, .081, .079]];
const ttAt = tab(TT);
/** [crosse] a shallow pocket on the right shoulder, where the butt of a long gun rests (everything on the torso follows it). */
const pocket = (a, y) => a > 0 ? .0105 * Math.exp(-(((a - 1.2) / .38) ** 2) - (((y - 1.484) / .03) ** 2)) : 0;
const tP = (a, y, off = 0) => { const r = ttAt(y), d = off - pocket(a, y); return ringPt(a, y, r[1] + d, r[2] + d, r[3] + d, .004); };
const TSKIN = suitTorsoSkin;       // the suit's own torso weights (the ends of the shoulder line follow the arm a little)
function tunic(m) {
  const n = m.seg(36, 12), ys = [], st = m.lod === 0 ? .0075 : m.lod === 1 ? .08 : .14; for (let y = 1.035; y < 1.5; y += st) ys.push(y); ys.push(1.505);
  // near: fine ribs (every 9 mm, 0.8 mm high)
  m.grid(n, ys.length - 1, (u, v) => { const j = Math.round(v * (ys.length - 1)); return tP(u * TAU - Math.PI, ys[j], j === ys.length - 1 ? -.0006 : m.lod === 0 && j % 2 ? .0008 : 0); }, { wrapU: true, slot: S.CLOTH, skin: TSKIN, crease: m.lod === 0 ? 60 : 180, out: flat, ao: (x, y) => .7 + .3 * sstep(1.04, 1.15, y) });
}

// ---------------------------------------------------------------- the mantle: ONE surface from the top of the neck (under the helm's rim) flaring over the shoulders
// A ribbed collar round the neck turns, without a seam or an overlap, into the lacquered flare (two colours on one welded surface: nothing nested at
// the base of the neck). It carries the suit's own weights all the way (the neck turns it as it turns the suit's neck).
const NECK = tab([[1.498, .1, .083, .006], [1.528, .082, .072, .003], [1.55, .068, .064, .001], [1.567, .062, .058, 0]]);
const pocketN = (a, y) => a > 0 ? .0085 * Math.exp(-(((a - 1.35) / .4) ** 2)) * sstep(1.548, 1.505, y) : 0;       // [crosse] the pocket, on the collar's base
const nkP = (a, y, off) => { const r = NECK(y), o = off - pocketN(a, y); return [(r[1] + o) * Math.sin(a), y, r[3] - (r[2] + o) * Math.cos(a)]; };
const MAN_Y0 = 1.494;
/** Height of the mantle's outer edge at angle a (0 front, + his right): over the upper chest, the shoulders, the top of the back. */
// over the sides of the neck the flare draws in to a narrow lip at the collar's base: the tops of the shoulders stay free for the arms and for the
// butt of a long gun ([crosse]); in front and behind it flares as a shield
const manEdge = a => { const c = Math.cos(a), q = Math.abs(a), sk = sstep(.85, 1.2, q) * sstep(2.05, 1.7, q); return lerp(1.458 + .028 * Math.sin(a) ** 2 - .018 * Math.max(0, c) ** 1.2 - .028 * Math.max(0, c) ** 7 - .026 * Math.max(0, -c) ** 1.4, 1.501, sk); };
const manOff = (r, a = 0) => .0052 - (a > 0 ? .0036 * Math.exp(-(((a - 1.35) / .4) ** 2)) * sstep(.8, 0, r) : 0) + .0046 * sstep(0, 1, r) + .0016 * Math.sin(Math.PI * Math.min(1, r) * .85) + .0075 * Math.max(0, -Math.cos(a)) ** 1.5 * sstep(.3, 1, r);
// the collar: rows down the neck, ribs every 7.5 mm; the flare: rows from the base of the neck to the outer edge, then rolled under
const COL_ROWS = [1.562, 1.5582, 1.5545, 1.5507, 1.547, 1.5432, 1.5395, 1.5357, 1.532, 1.5282, 1.5245, 1.5207, 1.517, 1.5132, 1.51];
const COL_LO = [1.562, 1.547, 1.532, 1.517, 1.51];
/** The collar's weights: the suit's, and toward its top it follows the head half way (the helm's rim moves with the head: the two never meet). */
const colSkin = (x, y) => { const b = torsoSkin(x, y), h = .4 * sstep(1.52, 1.562, y); if (h < .01) return b; const o = []; for (let i = 0; i < b.length; i += 2) o.push(b[i], b[i + 1] * (1 - h)); o.push(B.HEA, h); return o; };
const FLR_ROWS = [['n', 1.51, 0], ['t', 0, 0], ['t', .1, 0], ['t', .22, 0], ['t', .36, 0], ['t', .5, 0], ['t', .64, 0], ['t', .78, 0], ['t', .9, 0], ['t', .97, 0], ['t', 1, -.0006], ['t', 1.014, -.003], ['t', 1.006, -.0056]];
const FLR_LO = [0, 1, 3, 5, 7, 10, 11, 12];
const colOff = (y, lod) => .0048 - .0024 * sstep(1.535, 1.562, y) + (lod === 0 ? .0024 * Math.abs(Math.sin(Math.PI * (y - 1.51) / .0075)) ** .8 : .0006);
const manPt = (row, a, h = 0) => { const [k, q, dh] = row; return k === 'n' ? nkP(a, q, .0048 + h) : tP(a, lerp(MAN_Y0, manEdge(a), q), manOff(Math.min(q, 1), a) + dh + h); };
function mantle(m) {
  const n = m.seg(64, 16), cr = m.lod === 0 ? COL_ROWS : COL_LO, fr = m.lod === 0 ? FLR_ROWS : FLR_LO.map(i => FLR_ROWS[i]);
  m.grid(n, cr.length - 1, (u, v) => { const y = cr[Math.round(v * (cr.length - 1))]; return nkP(u * TAU - Math.PI, y, y <= 1.5101 ? .0048 : colOff(y, m.lod)); }, { wrapU: true, slot: S.PLATE2, skin: colSkin, crease: m.lod === 0 ? 55 : 180, out: (x, y, z) => [x, 0, z - .003], ao: .85, noEdge: true });
  m.grid(n, fr.length - 1, (u, v) => manPt(fr[Math.round(v * (fr.length - 1))], u * TAU - Math.PI), { wrapU: true, slot: S.PLATE, skin: TSKIN, crease: m.lod === 2 ? 60 : 50, out: (x, y, z) => [x, y > 1.505 ? .2 : 0, z - .004], ao: (x, y) => .82 + .18 * sstep(1.47, 1.5, y) });
  // a gold rim round the collar's top (under the helm's rim); a lit line round the flare, part way out
  if (m.keep(1)) m.tube(Array.from({ length: 49 }, (_, i) => nkP(i / 48 * TAU - Math.PI, 1.5595, .0048 - .003 + .0017)), .0017, { slot: S.METAL, skin: colSkin, sides: m.keep(0) ? 5 : 3, n: m.seg(64, 16), cap: false, crease: 70 });
  if (m.keep(1)) m.tube(Array.from({ length: 97 }, (_, i) => { const a = i / 96 * TAU - Math.PI; return tP(a, lerp(MAN_Y0, manEdge(a), .955), manOff(.955, a) - .0002); }), .0012, { slot: S.METAL, skin: TSKIN, sides: m.keep(0) ? 5 : 3, n: m.seg(96, 24), cap: false, crease: 70 });
}

// ---------------------------------------------------------------- the thorax plate: three large overlapping shells on the chest (each under the one above)
// Each shell is no wider than the one above it (its top is always hidden), the first one under the mantle; high up they stay narrow (raised arms swing there).
const THX = [{ yt: 1.456, yb: 1.302, A: .85, keel: .0024 }, { yt: 1.318, yb: 1.226, A: .84, keel: .0016 }, { yt: 1.242, yb: 1.17, A: .8, keel: .001 }];
// rows across a shell: t (0 its top, hidden under the shell above or the mantle .. 1 its lower edge, then rolled under) and the height over the tunic
const THX_P = [[0, .0022], [.14, .0029], [.3, .0062], [.52, .0094], [.8, .0104], [.95, .0103], [1, .0091], [1.014, .0064]];
const THX_P1 = [[0, .0022], [.3, .0062], [.8, .0104], [1, .0091], [1.014, .0064]];
const thxC = a => .017 * (a / .85) ** 2;       // top and lower edges curve up toward the sides (the same curve for the three)
/** A point of chest shell k at angle a and row t, h over it. */
function thxPt(k, a, t, h = 0) {
  const P = THX[k], c = thxC(a), y = lerp(P.yt + c, P.yb + c, t), q = Math.min(1, Math.abs(a) / .95);
  return tP(a, y, profAt(THX_P, t) + .0026 * Math.cos(q * Math.PI / 2) ** 1.5 + P.keel * Math.exp(-((a / .07) ** 2)) * sstep(0, .3, t) + h);
}
/** Row t of shell k at height y and angle a. */
const thxT = (k, a, y) => (THX[k].yt + thxC(a) - y) / (THX[k].yt - THX[k].yb);
function thorax(m) {
  THX.forEach((P, k) => {
    const A = P.A, n = m.seg(44, 10), rows = m.lod === 0 ? THX_P : THX_P1, V = [], F = [], nr = rows.length;
    for (let i = 0; i <= n; i++) { const a = lerp(-A, A, i / n); for (const [t] of rows) V.push(thxPt(k, a, t)); }
    for (let i = 0; i < n; i++) for (let j = 0; j < nr - 1; j++) { const a = i * nr + j, b = a + 1, c = a + nr, d = c + 1; F.push(a, c, b, b, c, d); }
    m.surf(V, F, { slot: S.PLATE, skin: torsoSkin, crease: m.lod === 2 ? 70 : 42, out: flat, ao: .95 });
    // the side edges: a wall down toward the tunic (a shell has a thickness at its sides too)
    for (const sg of [-1, 1]) { const a = sg * A, W = [], WF = [];
      for (const [t] of rows) W.push(thxPt(k, a, t), thxPt(k, a, t, -.0035));
      for (let j = 0; j < nr - 1; j++) { const a0 = j * 2; WF.push(a0, a0 + 1, a0 + 2, a0 + 1, a0 + 3, a0 + 2); }
      m.surf(W, WF, { slot: S.PLATE, skin: torsoSkin, crease: 50, out: (x) => [sg * Math.abs(x) + sg * .01, 0, 0], ao: .8 }); }
    if (m.keep(1)) m.tube(Array.from({ length: 25 }, (_, i) => thxPt(k, lerp(-A * .94, A * .94, i / 24), .93, .00018)), .0009, { slot: S.METAL, skin: torsoSkin, sides: m.keep(0) ? 5 : 3, n: m.seg(28, 10), cap: true, crease: 70, noEdge: true });
    // the lit seam just under its lower edge, lying on the shell (or the first hoop) below
    if (m.keep(1)) { const pts = []; for (let i = 0; i <= 24; i++) { const a = lerp(-A * .96, A * .96, i / 24), y = P.yb + thxC(a) - .0042;
      pts.push(k < 2 ? thxPt(k + 1, a, thxT(k + 1, a, y), .0009) : tP(a, y, hoopOff(0, y) + .0009)); }
      m.tube(pts, .00085, { slot: S.GLOW, skin: torsoSkin, sides: 4, n: m.seg(28, 10), cap: true, crease: 70 }); }
  });
}

// ---------------------------------------------------------------- the abdomen: five ribbed hoops round the waist, each under the one above (they telescope as he bends)
const HOOPS = [[1.188, 1.148], [1.158, 1.118], [1.128, 1.088], [1.098, 1.064], [1.074, 1.05]];
const HOOP_P = [[0, .002], [.16, .0026], [.42, .0062], [.7, .0068], [.9, .0068], [.97, .0064], [1, .0056], [1.02, .0042]];
/** Height over the tunic of hoop k at height y (its own profile; ribs: two fine grooves round its middle). The last one, short, keeps its top
 *  tucked flat under the hoop above. */
const hoopOff = (k, y, ribs = false) => { const [y1, y0] = HOOPS[k], t = (y1 - y) / (y1 - y0), last = k === HOOPS.length - 1; let o = last && t < .3 ? .002 : profAt(HOOP_P, last ? (t - .3) / .7 : t); if (ribs) o -= .0007 * (Math.exp(-(((t - .55) / .045) ** 2)) + Math.exp(-(((t - .76) / .045) ** 2))); return o; };
const hoopSkin = (x, y) => TSKIN(x, y);
function abdomen(m) {
  HOOPS.forEach(([y1, y0], k) => {
    const n = m.seg(48, 14), ts = m.lod === 0 ? [0, .16, .3, .42, .5, .55, .6, .68, .76, .82, .9, .97, 1, 1.02] : m.lod === 1 ? [0, .42, .9, 1, 1.02] : [0, .5, 1.02];
    const last = k === HOOPS.length - 1;
    m.grid(n, ts.length - 1, (u, v) => { const a = u * TAU - Math.PI, t = ts[Math.round(v * (ts.length - 1))], y = lerp(y1, y0, t); return tP(a, y, hoopOff(k, y, m.lod === 0) + (last ? .0006 : 0)); }, { wrapU: true, slot: last ? S.PLATE : S.PLATE2, skin: hoopSkin, crease: m.lod === 0 ? 38 : 60, out: flat, ao: .92 });
  });
  // the waist cord (the side's colour) in a groove of the last hoop
  if (m.keep(1)) m.tube(Array.from({ length: 65 }, (_, i) => { const a = i / 64 * TAU - Math.PI, y = 1.057; return tP(a, y, hoopOff(4, y) + .0006 - .0002); }), .0018, { slot: S.TEAM, skin: hoopSkin, sides: m.keep(0) ? 5 : 3, n: m.seg(72, 20), cap: false, crease: 70 });
}

// ---------------------------------------------------------------- the elytra: two closed shells on the back meeting along the spine (they never open)
const EG = .011;       // half the gap at the spine (radians): a lit seam lies between them
const EA = y => lerp(.97, .9, sstep(1.36, 1.44, y));       // how far round the back each one reaches
const eTop = u => 1.444 + .02 * u * u, eBot = u => 1.128 + .072 * u ** 2.2;
const eBase = y => lerp(.0125, .0048, sstep(1.17, 1.24, y));       // raised low down, where they pass over the hoops
/** One dome over both: highest along the spine, rolling down to the outer edges and to the tips. */
const eDome = (u, v) => .016 * Math.max(0, 1 - (u / 1.1) ** 2.2) ** .75 * sstep(0, .32, v) ** .8 * sstep(1, .84, v);
const STRIAE = [.3, .55, .78];
/** Elytron s (-1 his left, +1 his right): u 0 at the spine .. 1 at its outer edge, y height, h over it; grooves: the fine striae (near only). */
const eMap = (s, grooves) => (u, y, h) => { const a = s * (Math.PI - (EG + u * (EA(y) - EG))), v = clamp((y - eBot(u)) / (eTop(u) - eBot(u)), 0, 1);
  let off = eBase(y) + eDome(u, v); if (grooves) for (const g of STRIAE) off -= .0008 * Math.exp(-(((u - g) / .028) ** 2)) * sstep(.06, .24, v) * sstep(.97, .84, v);
  return tP(a, y, off + h); };
function elytra(m) {
  for (const s of [-1, 1]) {
    panel(m, eMap(s, m.lod === 0), 0, 1, eBot, eTop, { t: .0036, nu: m.seg(m.lod === 0 ? 44 : 36, 8), nv: m.seg(m.lod === 0 ? 26 : 22, 6), slot: S.PLATE, skin: torsoSkin, out: flat, edge: .04, round: .5, dome: 0, skirt: .003, crease: m.lod === 0 ? 40 : 55, ao: .96 });
    // a raised margin along the outer edge, in the second lacquer
    if (m.keep(1)) m.tube(Array.from({ length: 21 }, (_, i) => { const y = lerp(eBot(.93) + .022, eTop(.93) - .014, i / 20); return eMap(s, false)(.935, y, .0036 + .0003); }), .0011, { slot: S.PLATE2, skin: torsoSkin, sides: 4, n: m.seg(30, 10), cap: true, crease: 70 });
  }
  // the scutellum: a small lacquered triangle at the top of the suture, just under the mantle's edge (a beetle's mark)
  { const eo = y => eBase(y) + eDome(0, clamp((y - eBot(0)) / (eTop(0) - eBot(0)), 0, 1)) + .0036;
    panel(m, (u, y, h) => tP(Math.PI + u * .075 * sstep(1.364, 1.426, y) ** .8, y, eo(y) + .0005 + h), -1, 1, 1.364, 1.426, { t: .0024, nu: m.seg(6, 3), nv: m.seg(8, 3), slot: S.PLATE2, skin: torsoSkin, out: flat, edge: .12, round: .3, dome: .0008, crease: 48 }); }
  // the lit seam along the spine, in the narrow gap between them, a little under their top surface
  if (m.keep(1)) m.tube(Array.from({ length: 25 }, (_, i) => { const y = lerp(eBot(0) + .03, eTop(0) - .012, i / 24), v = (y - eBot(0)) / (eTop(0) - eBot(0)); return tP(Math.PI, y, eBase(y) + eDome(0, v) + .0024); }), .0011, { slot: S.GLOW, skin: torsoSkin, sides: 5, n: m.seg(36, 12), cap: true, crease: 70 });
}

// ---------------------------------------------------------------- shoulders: three layered shell lames; upper-arm shell and the side's band; elbow membrane
const shCap = s => (u, v, h) => { const R = .097 + h, c = Math.cos(v), fl = 1 - .1 * sstep(.4, 1, v); return [s * (.2 + R * fl * Math.cos(u) * c + .004), 1.43 + R * Math.sin(v) * .96, R * 1.06 * Math.sin(u) * c]; };
// three lames, each under the one above: u round the shoulder (0 its outer side), lower and upper edges, height over the cap, thickness, dome
const LAMES = [
  { u: 1.04, lo: u => .34 + .05 * (u / 1.04) ** 2, hi: u => 1.24 - .44 * (u / 1.04) ** 2, dh: .0205, t: .0048, dome: .003 },
  { u: 1.1, lo: u => .02 - .075 * Math.max(0, 1 - (u / 1.1) ** 2) ** .8, hi: () => .42, dh: .0104, t: .0042, dome: .0022 },
  { u: 1.16, lo: u => -.33 - .1 * Math.max(0, 1 - (u / 1.16) ** 2) ** .8, hi: () => .06, dh: .0062, t: .0038, dome: .0018 },
];
/** The sleeve's surface at (u, y) (the kit's arm loft: ARM_ROWS radius, folds .55, relief; u = 0 on the outer side). Build time only. */
const ARM_ROWS2 = ARM_ROWS.filter((_, i, A) => i % 2 === 0 || i === A.length - 1);
function sleeveRing(m, s, R, y, a, h) {
  const fo = SUIT_FOLDS * (m.lod === 0 ? 1 : m.lod === 1 ? .5 : 0), d = 1 + fo * armFold(s)(a, y) + armAnat(s, a, y) * (m.lod === 2 ? .6 : 1), sn = Math.sin(a), cs = Math.cos(a), p = 2 / 2.05;
  return [armCx(s, y) + (R * d + h) * Math.sign(sn) * Math.abs(sn) ** p, y, -(R * 1.03 * d + h) * Math.sign(cs) * Math.abs(cs) ** p];
}
/** A map on the sleeve's own surface (outfit-kit.js buildSuit: the arm loft, its rows, folds, relief and centre line): u round the arm (0 its outer side, + toward the front), y, h over it (+ lift). */
const onSleeve = (m, s, lift) => (u, y, h) => { const rows = m.lod === 2 ? ARM_ROWS2 : ARM_ROWS, a = s > 0 ? Math.PI / 2 - u : u - Math.PI / 2; let i = 0; while (i < rows.length - 2 && rows[i + 1][0] > y) i++;
  const [y0, r0] = rows[i], [y1, r1] = rows[i + 1], t = clamp((y0 - y) / (y0 - y1), 0, 1), A = sleeveRing(m, s, r0, y0, a, lift + h), Bq = sleeveRing(m, s, r1, y1, a, lift + h); return [lerp(A[0], Bq[0], t), y, lerp(A[2], Bq[2], t)]; };
function shoulders(m) {
  for (const s of [-1, 1]) {
    const cap = shCap(s), ask0 = armSkin(s), ask = (x, y) => ask0(x, Math.min(y, 1.468)), U = s < 0 ? B.UAL : B.UAR, aout = (px, py, pz) => [px - s * .2, 0, pz];
    // the lames: smooth lacquer, a low keel down the top one, a gold margin along each lower edge
    LAMES.forEach((L, i) => { if (m.lod === 2 && i === 1) return;
      const keel = i === 0 ? u => .0022 * Math.exp(-((u / .1) ** 2)) : () => 0;
      panel(m, (u, v, h) => cap(u, v, h + L.dh + keel(u) * sstep(.36, .5, v)), -L.u, L.u, L.lo, L.hi, { t: L.t, nu: m.seg(18, 6), nv: m.seg(i === 0 ? 12 : 6, 3), slot: i === 1 ? S.PLATE2 : S.PLATE, skin: ask, out: () => [s, .3, 0], edge: .1, round: .55, dome: L.dome, crease: m.keep(0) ? 38 : 52, noEdge: true });
      if (m.keep(1)) m.tube(Array.from({ length: 17 }, (_, k) => { const u = lerp(-L.u * .9, L.u * .9, k / 16); const v = L.lo(u) + .035, aa = (u + L.u) / (2 * L.u), bb = (v - L.lo(u)) / (L.hi(u) - L.lo(u)); return cap(u, v, L.dh + L.t + L.dome * Math.sin(Math.PI * aa) * Math.sin(Math.PI * bb) + (i === 2 ? -.0003 : .0002)); }), .001, { slot: S.METAL, skin: ask, sides: m.keep(0) ? 5 : 3, n: m.seg(16, 6), cap: true, crease: 70 });
    });
    // upper arm: a shell over the outer half (pointed toward the elbow), the side's band under it (open over the crook of the elbow)
    shell(m, onSleeve(m, s, .0034), -2.0, 1.5, u => 1.263 - .013 * Math.max(0, 1 - (u / 1.5) ** 2) ** 1.3 + .022 * sstep(.45, 1.5, u), u => 1.356 + .006 * Math.max(0, 1 - (u / 1.5) ** 2), { t: .0046, nu: m.seg(16, 5), nv: m.seg(6, 2), slot: S.PLATE, skin: U, out: aout, edge: .12, round: .45, dome: .0022, crease: m.keep(0) ? 40 : 55, gold: .06, noEdge: true });
    // the side's colour: two fine cords round the upper arm (open on its inner side, against the body)
    if (m.keep(1)) for (const y of [1.231, 1.245]) m.tube(Array.from({ length: 21 }, (_, i) => onSleeve(m, s, .0013)(lerp(-2.1, .5, i / 20), y, .0004)), .0015, { slot: S.TEAM, skin: ask, sides: m.keep(0) ? 5 : 3, n: m.seg(28, 10), cap: true, crease: 70, noEdge: true });
    // elbow membrane: fine ribs round the back and the outer side of the joint, weighted like the sleeve under it (open over the crook)
    { const rib = y => .0012 + .0017 * Math.abs(Math.sin(Math.PI * (y - 1.118) / .0128)) ** .7, ys = m.lod === 0 ? 30 : m.lod === 1 ? 10 : 4, nu = m.seg(20, 6);
      m.grid(nu, ys, (u, v) => { const a = lerp(-2.55, .25, u), y = lerp(1.118, 1.18, v); return onSleeve(m, s, m.lod === 0 ? rib(y) : .002)(a, y, 0); }, { slot: S.CLOTH2, skin: ask, crease: m.lod === 0 ? 50 : 70, out: aout, ao: .85 }); }
    // elbow shell: a lens on the point of the elbow, over the membrane and weighted like it (it bends with the joint)
    { const w = u => (u + 1.45) / .82, ec = (u, y, h) => onSleeve(m, s, .0038 + .0062 * Math.max(0, 1 - w(u) ** 2) * Math.max(0, 1 - ((y - 1.16) / .05) ** 2) + .0014 * Math.exp(-(((u + 1.45) / .1) ** 2)))(u, y, h);
      shell(m, ec, -2.27, -.63, u => 1.121 + .02 * w(u) ** 2, u => 1.201 - .022 * w(u) ** 2, { t: .0042, nu: m.seg(12, 4), nv: m.seg(8, 3), slot: S.PLATE, skin: ask, out: aout, edge: .12, round: .7, dome: .0014, crease: m.keep(0) ? 32 : 48, gold: .07, noEdge: true }); }
  }
}

// ---------------------------------------------------------------- forearms: three overlapping shells (each under the one above), short rounded spines, lit seams
const vbR = y => lerp(.0585, .0685, (y - .93) / .17);
const vb = (s, u, y, h) => { const R = vbR(y) + h; return [s * .2 + s * R * Math.cos(u), y, -R * 1.05 * Math.sin(u)]; };
const FSEG = [[1.104, 1.034], [1.046, .982], [.994, .932]];
const FSEG_P = [[0, .0016], [.15, .0022], [.4, .0068], [.8, .0086], [.95, .0085], [1, .0074], [1.02, .005]];
const FU = [[-2.4, 1.0], [-2.5, 1.15], [-2.5, 2.3]];       // how far round each shell reaches, behind and in front (the first one stays clear of the crook of the elbow)
const fOff = (k, t, u) => profAt(FSEG_P, t) * (1 - .6 * (u / (u < 0 ? -FU[k][0] : FU[k][1])) ** 10) + .0009 * Math.max(0, Math.cos(u)) ** 6 * sstep(.2, .5, t);       // a low keel down the outer side
/** A short spine with a rounded tip, standing at p along n. */
function spine(m, p, n, len, r0, skin, slot = S.ACCENT) {
  const k = m.keep(0), P = k ? [[r0, -.0008], [r0 * .82, len * .22], [r0 * .58, len * .5], [r0 * .4, len * .74], [r0 * .33, len * .86], [r0 * .22, len * .95], [0, len]] : [[r0, -.0008], [r0 * .5, len * .55], [0, len]];
  m.revolve(P, { sides: k ? 8 : 5, slot, skin, m: faceTo(p, n, [0, 1, 0]), crease: 55 });
}
/** The shells' edges come to a point down the outer ridge (a chevron toward the wrist). */
const fCh = u => .0095 * Math.max(0, Math.cos(u)) ** 1.6;
function forearms(m) {
  for (const s of [-1, 1]) {
    const F = s < 0 ? B.FAL : B.FAR, ask = armSkin(s), out = (px, py, pz) => [px - s * .2, 0, pz];
    FSEG.forEach(([y1, y0], k) => {
      const ts = m.lod === 0 ? [0, .15, .28, .4, .6, .8, .95, 1, 1.02] : [0, .4, .9, 1, 1.02], nu = m.seg(24, 8), yAt = (t, a) => lerp(y1, y0, t) - fCh(a);
      m.grid(nu, ts.length - 1, (u, v) => { const a = lerp(FU[k][0], FU[k][1], u), t = ts[Math.round(v * (ts.length - 1))]; return vb(s, a, yAt(t, a), fOff(k, t, a)); }, { slot: k === 1 ? S.PLATE2 : S.PLATE, skin: k === 0 ? (x, y) => blend2(F, s < 0 ? B.UAL : B.UAR, y, 1.142, .04) : F, crease: m.lod === 0 ? 40 : 60, out, ao: .95 });
      // the open edges along the palm side: walls down to the sleeve
      for (const sg of [-1, 1]) { const W = [], WF = [], a = sg < 0 ? FU[k][0] : FU[k][1]; ts.forEach(t => { const y = yAt(t, a); W.push(vb(s, a, y, fOff(k, t, a)), vb(s, a, y, fOff(k, t, a) - .003)); }); for (let j = 0; j < ts.length - 1; j++) { const q = j * 2; WF.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } m.surf(W, WF, { slot: k === 1 ? S.PLATE2 : S.PLATE, skin: F, crease: 50, out: (px, py, pz) => { const c = vb(s, a, py, 0); return [c[0] - s * .2, 0, c[2]]; } }); }
      if (m.keep(1)) m.tube(Array.from({ length: 21 }, (_, i) => { const a = lerp(FU[k][0] + .2, FU[k][1] - .2, i / 20); return vb(s, a, yAt(.9, a), fOff(k, .9, a) + .00018); }), .0009, { slot: S.METAL, skin: k === 0 ? (x, y) => blend2(F, s < 0 ? B.UAL : B.UAR, y, 1.142, .04) : F, sides: m.keep(0) ? 5 : 3, n: m.seg(22, 8), cap: true, crease: 70, noEdge: true });
      // a short spine on the outer ridge near the lower edge (pointing out and toward the wrist), two on the first shell
      if (m.keep(1)) for (const u of k === 0 ? [-.34, .34] : [0]) { const y = yAt(.72, u), p = vb(s, u, y, fOff(k, .72, u) - .0004), q = vb(s, u, y, fOff(k, .72, u) + .01); spine(m, p, norm([q[0] - p[0], q[1] - p[1] - .0075, q[2] - p[2]]), .0112, .0036, F); }
      // the lit seam under its lower edge
      if (m.keep(1) && k < 2) { const k2 = k + 1, t2 = (FSEG[k2][0] - y0 + .0036) / (FSEG[k2][0] - FSEG[k2][1]);
        m.tube(Array.from({ length: 21 }, (_, i) => { const a = lerp(Math.max(FU[k][0], FU[k2][0]) + .15, Math.min(FU[k][1], FU[k2][1]) - .15, i / 20); return vb(s, a, y0 - fCh(a) - .0036, fOff(k2, t2, a) + .00085); }), .00085, { slot: S.GLOW, skin: F, sides: 4, n: m.seg(22, 8), cap: true, crease: 70 }); }
    });
  }
}

// ---------------------------------------------------------------- hands: the kit's glove, chitin plates on every finger, a domed shell on the back of the hand
function hands(m) {
  for (const s of [-1, 1]) {
    const H = s < 0 ? B.HAL : B.HAR, x = s * .2;
    // knuckles: one moulded shell across them (the kit's map), then a plate on each phalanx
    if (m.keep(1)) knuckleGuard(m, (u, v, h) => [x + s * (.0262 + h - .011 * u * u), .818 - v * .019 - .004 * u * u, u * .043 - .006], [-.73, -.27, .24, .7], { slot: S.PLATE, skin: H, out: () => [s, 0, 0], nu: m.keep(0) ? 20 : 8, bump: .0036, t: .0026, noEdge: true });
    // the fingers: a chitin shell round each phalanx (the glove's own finger path; a little gap at every knuckle; the last one closes over the tip)
    if (m.keep(1)) for (let i = 0; i < 4; i++) { const f = fingerPath(s, i), r = FINGER_R[i], P = f.pts, at = (a, t) => P[Math.floor(a)].map((x, k) => lerp(x, P[Math.min(P.length - 1, Math.floor(a) + 1)][k], a - Math.floor(a) + t * 0));
      const segs = m.keep(0) ? [[1.25, 2.85, 1.13, S.PLATE], [3.15, 4.85, 1.1, S.PLATE2], [5.15, 7, 1.08, S.PLATE]] : [[1.25, 2.85, 1.13, S.PLATE]];
      for (const [a0, a1, k, sl] of segs) { const pts = []; for (let q = 0; q <= 4; q++) pts.push(at(lerp(a0, a1, q / 4), 0));
        m.tube(pts, t => r * k * (1 - .1 * t) * (a1 >= 7 ? Math.sqrt(Math.max(.02, 1 - Math.max(0, (t - .7) / .3) ** 2)) : 1), { slot: sl, skin: H, sides: m.keep(0) ? 7 : 5, n: m.keep(0) ? 5 : 3, crease: 60, cap: true, tension: .3, noEdge: true }); } }
    // back of the hand: a domed shell, a lit seam round its lower edge
    const bm = planeMap([x + s * .0272, .848, -.004], [0, 0, 1], [0, 1, 0], s < 0 ? 1 : -1);
    m.plate([[-.026, -.016], [.026, -.016], [.031, .006], [.022, .022], [0, .027], [-.022, .022], [-.031, .006]], (u, v, h) => bm(u, v, h + .0062 * (1 - (u / .034) ** 2) + .0015), { t: .0028, bevel: .0012, slot: S.PLATE, skin: H, dome: .0018, inner: m.keep(0) ? 2 : 1, crease: 50, round: m.keep(0) ? 1 : 0, noEdge: true });
  }
}

// ---------------------------------------------------------------- legs: thigh shells, ribbed knee membranes, domed knee shells, two shin shells, an ankle membrane
// The trouser's own surface (outfit-kit.js buildSuit: the leg loft, its rows, its folds at this set's .45, legAnat, the join at the crotch), so that
// everything on the leg lies at a known height over the real cloth: u round the leg (0 front, + toward +x), h over it.
const LEG_ROWS = [[1.035, .0775], [.985, .082], [.93, .096], [.85, .1], [.79, .098], [.75, .094], [.65, .083], [.57, .074], [.52, .071], [.47, .07], [.4, .07], [.345, .067], [.31, .065], [.28, .063], [.24, .06], [.18, .056], [.13, .052]];
const LEG_ROWS2 = LEG_ROWS.filter((_, i) => i % 2 === 0), SUIT_FOLDS = .45;
function trouserRing(s, R, y, a, h, fo) {
  const k = sstep(.9, 1.03, y), c = s * lerp(.1, .079, k), cz = y > .6 ? .004 : 0, rz = R * 1.04 * (1 + .42 * k);
  const dL = fo * (.034 * Math.sin(a * 2 + y * 11 + s) * sstep(.14, .32, y) * (1 - sstep(.72, .95, y)) + .022 * Math.sin(a * 3 - y * 13) * Math.exp(-(((y - .52) / .13) ** 2)) + .026 * Math.sin(a * 3 + y * 14) * (1 - sstep(.17, .3, y)));
  const dC = fo * (.014 * Math.sin(a * 4 + y * 30 + s) * Math.exp(-(((y - .87) / .045) ** 2)) * Math.max(0, -s * Math.sin(a)) + .009 * Math.sin(a * 3 - y * 26 + s) * Math.exp(-(((y - .98) / .04) ** 2)));
  const d = 1 + dL + dC + legAnat(s, a, y), sn = Math.sin(a), cs = Math.cos(a), p = 2 / 2.1;
  return legJoin([c + (R * d + h) * Math.sign(sn) * Math.abs(sn) ** p, y, cz - (rz * d + h) * Math.sign(cs) * Math.abs(cs) ** p], s, c, R, sstep(.78, .85, y));
}
/** A point h over the trouser of leg s at (u, y), between the loft's rows as the loft itself is (LOD: the same rows and folds as the suit's). */
function trouser(m, s, u, y, h = 0) {
  const rows = m.lod === 2 ? LEG_ROWS2 : LEG_ROWS, fo = SUIT_FOLDS * (m.lod === 0 ? 1 : m.lod === 1 ? .5 : 0);
  let i = 0; while (i < rows.length - 2 && rows[i + 1][0] > y) i++;
  const [y0, r0] = rows[i], [y1, r1] = rows[i + 1], t = clamp((y0 - y) / (y0 - y1), 0, 1), A = trouserRing(s, r0, y0, u, h, fo), Bq = trouserRing(s, r1, y1, u, h, fo);
  return [lerp(A[0], Bq[0], t), y, lerp(A[2], Bq[2], t)];
}
// the shin shells: top, bottom (at the sides; the lower edge comes to a point down the front), base height (the upper one over the lower)
const SHSEG = [[.456, .374, .0047], [.388, .292, .0028]];
const shLo = (k, u) => SHSEG[k][1] - (k ? .009 : .013) * Math.max(0, 1 - (u / 1.45) ** 2) ** 1.2;
/** A panel (outfit-kit.js) with a gold wire along its lower edge (o.gold: how far in from that edge, a fraction of its height, past the bevel). */
function shell(m, map, u0, u1, lo, hi, o) {
  panel(m, map, u0, u1, lo, hi, o);
  if (!o.gold || !m.keep(1)) return;
  const L = typeof lo === 'function' ? lo : () => lo, Hf = typeof hi === 'function' ? hi : () => hi, e = m.lod === 0 ? (o.edge ?? .1) : 0, bb = e + o.gold, cut = e + .08, wr = o.wire ?? .0009, pts = [];
  for (let i = 0; i < 17; i++) { const aa = lerp(cut, 1 - cut, i / 16), u = lerp(u0, u1, aa), v = lerp(L(u), Hf(u), bb); pts.push(map(u, v, (o.t ?? .01) + (o.dome || 0) * Math.sin(Math.PI * aa) * Math.sin(Math.PI * bb) + wr * .2)); }
  m.tube(pts, wr, { slot: S.METAL, skin: o.skin, sides: m.keep(0) ? 5 : 3, n: m.seg(18, 6), cap: true, crease: 70, noEdge: true });
}
function legs(m) {
  for (const s of [-1, 1]) {
    const SH = s < 0 ? B.SHL : B.SHR, TH = s < 0 ? B.THL : B.THR, x = s * .1, out = (px, py, pz) => [px - x, 0, pz], ksk = (px, py) => blend2(SH, TH, py, .515, .03), tr = (u, y, h) => trouser(m, s, u, y, h);
    // thigh shell: a long leaf over the front and the outer side, rising over the hip, its lower end a rounded point above the knee
    // (the back and the inner side are left free: the calf and the other thigh in a deep crouch)
    { const u0 = s > 0 ? -.7 : -1.95, u1 = s > 0 ? 1.95 : .7, uc = (u0 + u1) / 2, hw = (u1 - u0) / 2, ut = s * .22, w = u => (u - uc) / hw;
      const keel = u => .0016 * Math.exp(-(((u - ut) / .14) ** 2)), tm = (u, y, h) => tr(u, y, .0038 + keel(u) * sstep(.64, .7, y) + h), tsk = (px, py) => blend2(TH, B.PEL, py, .938, .026);
      const lo = u => .628 + .062 * Math.min(1, Math.abs(u - ut) / (hw * 1.05)) ** 1.25, hi = u => .826 + .018 * sstep(-.7, 1, s * w(u)) - .01 * w(u) ** 2;
      shell(m, tm, u0, u1, lo, hi, { t: .0052, nu: m.seg(22, 7), nv: m.seg(12, 4), slot: S.PLATE, skin: tsk, out, edge: .08, round: .55, dome: .0045, crease: m.keep(0) ? 36 : 52, gold: .05, noEdge: true });
      // under its lower edge on the outer side, a second shell in the second lacquer (a narrow gap between the two)
      { const ua = s > 0 ? .95 : -2.3, ub = s > 0 ? 2.3 : -.95, c = (ua + ub) / 2, h2 = (ub - ua) / 2;
        shell(m, (u, y, h) => tr(u, y, .0026 + h), ua, ub, u => .6 + .02 * ((u - c) / h2) ** 2, u => lo(u) - .009, { t: .0046, nu: m.seg(14, 5), nv: m.seg(6, 2), slot: S.PLATE2, skin: tsk, out, edge: .1, round: .5, dome: .003, crease: m.keep(0) ? 36 : 50, gold: .1, noEdge: true }); } }
    // the hip: a segmented shell over its outer side and back (clear of the creases in front and behind): ONE surface cut in three lames by two
    // grooves, each lame standing a step over the one under it (separate lames parted and caught on each other where the hip folds), its lower
    // edge dipping toward the outside, its front and back edges flaring off the hip. It moves with the cloth under it (the trouser's own weights),
    // 5 mm off it (1 cm at the edges, where the hip folds under it), its weights a softer blend of the thigh and the pelvis than the cloth's
    // (it rides over the fold instead of following it into the crease); rows bunched at the grooves.
    { const lsk = (x, y) => blend2(s < 0 ? B.THL : B.THR, B.PEL, y, .95, .06), ua = s > 0 ? 1.78 : -2.45, ub = s > 0 ? 2.45 : -1.78, c = (ua + ub) / 2, h2 = (ub - ua) / 2, dip = u => Math.max(0, 1 - ((u - c) / h2) ** 2);
      const tf = u => s * (u - c) / h2, hi = u => 1.0, lo = u => hi(u) - .152 * (1 - .3 * Math.abs(tf(u)) ** 4) * (.82 + .18 * dip(u)), wv = v => v - .0451 * Math.sin(6 * Math.PI * v);   // a scale: its lower edge rounded
      const hipOff = (u, v) => { let o = .005 + .005 * (1 - dip(u)) ** 1.5; for (const g of [1 / 3, 2 / 3]) o += .0012 * sstep(g - .012, g + .012, v) - .0011 * Math.exp(-(((v - g) / .016) ** 2)); return o; };
      const hipMap = (u, y, h) => { const L = lo(u), Hh = hi(u), v = wv(clamp((y - L) / (Hh - L), 0, 1)); return tr(u, L + v * (Hh - L), hipOff(u, v) + h); };
      shell(m, hipMap, ua, ub, lo, hi, { t: .0036, nu: m.seg(16, 5), nv: m.seg(18, 6), slot: S.PLATE, skin: lsk, out, edge: .035, round: .45, dome: .002, crease: m.keep(0) ? 36 : 50, noEdge: true });
      // the back of the thigh, beside the outer shells: a band of fine lacquered ribs in the second lacquer (the inner side stays free)
      if (m.lod < 2) { const ba = s > 0 ? 2.02 : -2.95, bb = s > 0 ? 2.95 : -2.02, rib = y => .0012 + .0014 * Math.abs(Math.sin(Math.PI * (y - .7) / .0112)) ** .7;
        m.grid(m.seg(10, 4), m.lod === 0 ? 24 : 5, (u, v) => { const a = lerp(ba, bb, u), y = lerp(.7, .842, v); return tr(a, y, m.lod === 0 ? rib(y) : .0022); }, { slot: S.PLATE2, skin: lsk, crease: m.lod === 0 ? 50 : 70, out, ao: .85 }); } }
    // knee membrane: fine ribs round the front and sides (open behind the knee), weighted like the trouser under it
    { const rib = y => .0014 + .0017 * Math.abs(Math.sin(Math.PI * (y - .462) / .016)) ** .7, ys = m.lod === 0 ? 24 : m.lod === 1 ? 8 : 4, nu = m.seg(18, 6);
      m.grid(nu, ys, (u, v) => { const a = lerp(-1.6, 1.6, u), y = lerp(.456, .584, v); return tr(a, y, m.lod === 0 ? rib(y) : .0024); }, { slot: S.CLOTH2, skin: (px, py) => blend2(SH, TH, py, .505, .05), crease: m.lod === 0 ? 50 : 70, out, ao: .85 }); }
    // knee shell: a lens-shaped dome on the knee with a low keel, weighted between the shin and the thigh (it bends with the knee)
    const kc = (u, y, h) => tr(u, y, .0064 + h + .011 * Math.max(0, 1 - (u / 1.0) ** 2) * Math.max(0, 1 - ((y - .53) / .066) ** 2) + .0018 * Math.exp(-((u / .12) ** 2)));
    shell(m, kc, -.95, .95, u => .478 + .024 * (u / .95) ** 2, u => .598 - .03 * (u / .95) ** 2, { t: .0058, nu: m.seg(14, 5), nv: m.seg(10, 3), slot: S.PLATE, skin: ksk, out, edge: .12, round: .7, dome: .0016, crease: m.keep(0) ? 30 : 48, gold: .06, noEdge: true });
    // shin: two shells (the upper over the lower), pointed down the front; a lit seam under the upper one; three short rounded spines down its outer side
    const SU0 = s > 0 ? -1.6 : -2.2, SU1 = s > 0 ? 2.2 : 1.6;
    SHSEG.forEach(([y1, , b], k) => {
      const gv = (u, y, h) => tr(u, y, .0036 + b + h + .0045 * Math.max(0, Math.cos(u)) ** 2);
      shell(m, gv, SU0, SU1, u => shLo(k, u), k === 0 ? (u => y1 + .006 * Math.max(0, 1 - (u / 1.45) ** 2)) : y1, { t: .0052, nu: m.seg(18, 6), nv: m.seg(9, 3), slot: k ? S.PLATE2 : S.PLATE, skin: SH, out, edge: .1, round: .5, dome: .0022, crease: m.keep(0) ? 32 : 48, gold: .07, noEdge: true });
      if (m.keep(1) && k === 1) m.tube(Array.from({ length: 17 }, (_, i) => { const u = lerp(SU0 + .15, SU1 - .15, i / 16), y = shLo(0, u) - .0035; return gv(u, y, .0052 + .0012); }), .0009, { slot: S.GLOW, skin: SH, sides: 4, n: m.seg(28, 8), cap: true, crease: 70 });
      if (m.keep(1) && k === 0) for (const y of [.444, .421, .398]) { const u = s * 1.08, p = gv(u, y, .0052 + .0006 - .0012), q = gv(u, y, .0052 + .012); spine(m, p, norm([q[0] - p[0], q[1] - p[1] - .006, q[2] - p[2]]), .0085, .003, SH); }
    });
    // the calf: a ribbed membrane round the back, between the shin shells' edges
    if (m.lod < 2) { const ca = s > 0 ? 2.32 : -4.56, cb = s > 0 ? 4.56 : -2.32, rib = y => .0012 + .0014 * Math.abs(Math.sin(Math.PI * (y - .3) / .0112)) ** .7;
      m.grid(m.seg(16, 5), m.lod === 0 ? 18 : 4, (u, v) => { const a = lerp(ca, cb, u), y = lerp(.3, .385, v); return tr(a, y, m.lod === 0 ? rib(y) : .0022); }, { slot: S.CLOTH2, skin: SH, crease: m.lod === 0 ? 50 : 70, out, ao: .85 }); }
    // ankle: a ribbed membrane over the boot's top
    m.revolve(m.keep(0) ? [[.0712, .284], [.0745, .279], [.0752, .273], [.0738, .268], [.0752, .262], [.0738, .257], [.0752, .251], [.0745, .245], [.0712, .241]] : [[.0712, .284], [.0752, .273], [.0752, .251], [.0712, .241]], { sides: m.seg(20, 8), slot: S.CLOTH2, skin: SH, m: T(x, 0, .006, 0, 0, 0, 1, 1, 1.1), crease: 50 });
  }
}

// ---------------------------------------------------------------- feet: three overlapping shells over the top of the boot (the toe cap is the fourth)
// the kit's last (outfit-kit.js buildBoot), copied: z, outer half-width, inner half-width, height of the upper, height of its base
const FOOT = [[.09, .018, .018, .062, .024], [.084, .032, .031, .108, .022], [.06, .043, .041, .138, .021], [.025, .047, .044, .15, .021], [-.015, .048, .043, .138, .023], [-.055, .05, .042, .11, .025], [-.095, .053, .045, .086, .023], [-.13, .053, .047, .07, .022], [-.158, .048, .044, .06, .023], [-.178, .04, .037, .05, .025], [-.192, .026, .024, .038, .028], [-.199, .01, .01, .027, .031]];
const footRow = z => { for (let i = 0; i < FOOT.length - 1; i++) { const a = FOOT[i], b = FOOT[i + 1]; if (z <= a[0] && z >= b[0]) { const t = (a[0] - z) / (a[0] - b[0]); return a.map((v, k) => lerp(v, b[k], t)); } } return z > 0 ? FOOT[0] : FOOT[FOOT.length - 1]; };
const footAt = (r, a, s, off = 0) => { const sn = Math.sin(a), cs = Math.cos(a), hw = (sn * s > 0 ? r[1] : r[2]) + off, up = cs > 0 ? (r[3] + off) * cs ** .82 : -.008 * (-cs); return [s * .1 + hw * Math.sign(sn) * Math.abs(sn) ** .72, r[4] + up, r[0]]; };
const TARS = [[-.084, -.117], [-.108, -.141], [-.132, -.166]];
const TARS_P = [[0, .0012], [.18, .0018], [.45, .0048], [.85, .006], [1, .0054], [1.03, .0034]];
function feet(m) {
  for (const s of [-1, 1]) {
    const FO = s < 0 ? B.FOL : B.FOR;
    TARS.forEach(([z0, z1], k) => {
      const ts = m.lod === 0 ? [0, .18, .3, .45, .65, .85, 1, 1.03] : [0, .45, 1, 1.03], nu = m.seg(16, 6);
      m.grid(nu, ts.length - 1, (u, v) => { const t = ts[Math.round(v * (ts.length - 1))], z = lerp(z0, z1, Math.min(t, 1)) - (t > 1 ? .0015 : 0), a = lerp(-1.18, 1.18, u); return footAt(footRow(z), a, s, profAt(TARS_P, t) * (1 - .5 * (Math.abs(a) / 1.18) ** 8) + .0026); }, { slot: k === 1 ? S.PLATE2 : S.PLATE, skin: FO, crease: m.lod === 0 ? 40 : 60, out: () => [0, 1, -.3], ao: .95 });
    });
  }
}

// ---------------------------------------------------------------- the carapace helm: a smooth skull shell; over the brow and the crown a pronotum (the
// beetle's shield) that comes forward over the brow, the horn rising from it; under its front edge a narrow band of faceted eyes; segmented mandible plates
const H = B.HEA;
/** The shell over the skull (no nose: a hard shell), a little higher over the crown, flared over the nape; a low keel down the middle. */
const keelK = (lon, lat) => { const d = Math.sin(lon) * Math.cos(lat) * .085; return .0026 * Math.exp(-((d / .009) ** 2)) * (Math.cos(lon) > 0 ? sstep(.34, .6, lat) : sstep(-.4, .2, lat)); };
const hp = (lon, lat, off = 0) => skullPt(lon, lat, .0175 + .002 * sstep(.4, 1.3, lat) - .003 * sstep(.95, 1.45, lat) + .009 * sstep(-.6, -.86, lat) * sstep(1.3, 2.4, Math.abs(lon)) + keelK(lon, lat) + off, 0);
const hLo = lon => lerp(-1.02, -.84, sstep(1.2, 2.4, Math.abs(lon)));
/** Normal of the helm at (lon, lat), pointing out. */
const hN = (lon, lat) => { const p = hp(lon, lat), a = hp(lon + .002, lat), b = hp(lon, lat + .002), u = [a[0] - p[0], a[1] - p[1], a[2] - p[2]], v = [b[0] - p[0], b[1] - p[1], b[2] - p[2]], n = norm([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]), o = outHead(...p); return n[0] * o[0] + n[1] * o[1] + n[2] * o[2] < 0 ? [-n[0], -n[1], -n[2]] : n; };
/** A map lying on the helm: (lon, lat) offset by h along its normal. */
const hm = (lon, lat, h) => { const p = hp(lon, lat), n = hN(lon, lat); return [p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h]; };
// the eye band: across the face from temple to temple, its middle line rising toward the temples, narrower there (lon u, lat v)
const BU = 1.36, bandC = u => .05 + .1 * (u / BU) ** 2, bandH = u => .1 - .036 * (u / BU) ** 2;
/** Where (u, v) lies in the band: 0 on its middle line, 1 on its outline (a long rounded box). */
const bandIn = (u, v) => { const x = u / BU, y = (v - bandC(u)) / bandH(u); return (Math.abs(x) ** 2.6 + Math.abs(y) ** 2.6) ** (1 / 2.6); };
/** The band's own surface (and the face plates'): the helm's, smoothed (over the eye sockets of the head under it the helm's offset surface puckers), sampled once on a
 *  lon/lat grid (lon -1.56..1.56 every .024, lat -.92..0.32 every .012, a gaussian of .08 x .06 rad), read back bilinearly: (u, v) offset h along its normal.
 *  The face plates lie on it too (no feature of the face under them shows through). */
const bm = (() => { const L0 = -1.56, A0 = -.92, DL = .024, DA = .012, NL = 131, NA = 104; let Q = null, N = null;
  const build = () => { const P = new Float64Array(NL * NA * 3); for (let j = 0; j < NA; j++) for (let i = 0; i < NL; i++) P.set(hp(L0 + i * DL, A0 + j * DA), (j * NL + i) * 3);
    const pass = (src, alongI, sg) => { const out = new Float64Array(src.length), R = Math.ceil(2 * sg), w = Array.from({ length: 2 * R + 1 }, (_, k) => Math.exp(-(((k - R) / sg) ** 2) / 2)), ws = w.reduce((a, b) => a + b);
      for (let j = 0; j < NA; j++) for (let i = 0; i < NL; i++) { let x = 0, y = 0, z = 0; for (let k = -R; k <= R; k++) { const o = (alongI ? j * NL + clamp(i + k, 0, NL - 1) : clamp(j + k, 0, NA - 1) * NL + i) * 3, q = w[k + R]; x += src[o] * q; y += src[o + 1] * q; z += src[o + 2] * q; }
        const o = (j * NL + i) * 3; out[o] = x / ws; out[o + 1] = y / ws; out[o + 2] = z / ws; } return out; };
    Q = pass(pass(P, true, 3.33), false, 5); N = new Float64Array(Q.length);
    const g = (i, j) => { const o = (clamp(j, 0, NA - 1) * NL + clamp(i, 0, NL - 1)) * 3; return [Q[o], Q[o + 1], Q[o + 2]]; };
    for (let j = 0; j < NA; j++) for (let i = 0; i < NL; i++) { const a = g(i + 1, j), b = g(i - 1, j), c = g(i, j + 1), d = g(i, j - 1), u = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], v = [c[0] - d[0], c[1] - d[1], c[2] - d[2]], p = g(i, j), oo = outHead(...p);
      let n = norm([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]); if (n[0] * oo[0] + n[1] * oo[1] + n[2] * oo[2] < 0) n = [-n[0], -n[1], -n[2]]; N.set(n, (j * NL + i) * 3); } };
  return (u, v, h) => { if (!Q) build(); const fi = (u - L0) / DL, fj = (v - A0) / DA, i = clamp(Math.floor(fi), 0, NL - 2), j = clamp(Math.floor(fj), 0, NA - 2), a = fi - i, b = fj - j, r = [0, 0, 0], n = [0, 0, 0];
    for (const [di, dj, w] of [[0, 0, (1 - a) * (1 - b)], [1, 0, a * (1 - b)], [0, 1, (1 - a) * b], [1, 1, a * b]]) { const o = ((j + dj) * NL + i + di) * 3; for (let k = 0; k < 3; k++) { r[k] += Q[o + k] * w; n[k] += N[o + k] * w; } }
    const nn = norm(n); return [r[0] + nn[0] * h, r[1] + nn[1] * h, r[2] + nn[2] * h]; }; })();
/** Height of the band's ground over the helm: a low dome along it. */
const bandTop = (u, v) => .0006 + .0014 + .0022 * Math.max(0, 1 - (u / BU) ** 2) ** .5 * Math.max(0, 1 - ((v - bandC(u)) / bandH(u)) ** 2) ** .8;
// the pronotum: from just over the band's top (down to a blunt point in the middle) back to the crown; thicker toward its front edge, a lip over the eyes
const PU = 1.62, P_T = .0028, P_D = .002;
const pLo = u => bandC(u) + bandH(u) - .012 - .035 * Math.exp(-((u / .2) ** 2)), pHi = u => 1.26 - .24 * (u / PU) ** 2;
const pThick = (u, v) => 1 + 2.1 * sstep(pLo(u) + .22, pLo(u), v);
const pMap = (u, v, h) => hm(u, v, .001 + h * pThick(u, v));
/** Height of the pronotum's top face over the helm at (u, v). */
const pFace = (u, v) => { const aa = (u + PU) / (2 * PU), bb = clamp((v - pLo(u)) / (pHi(u) - pLo(u)), 0, 1); return .001 + (P_T + P_D * Math.sin(Math.PI * aa) * Math.sin(Math.PI * bb)) * pThick(u, v); };
function helm(m) {
  const nu = m.lod === 0 ? 72 : m.lod === 1 ? 32 : 16, nv = m.lod === 0 ? 28 : m.lod === 1 ? 11 : 6;
  const latAt = (lon, v) => v < .55 ? lerp(hLo(lon), .3, v / .55) : lerp(.3, 1.5707, (v - .55) / .45);
  m.grid(nu, nv, (u, v) => { const lon = u * TAU - Math.PI; return hp(lon, latAt(lon, v)); }, { wrapU: true, capB: true, slot: S.PLATE, skin: H, crease: m.lod === 2 ? 50 : 34, out: outHead, ao: (x, y) => .72 + .28 * sstep(1.6, 1.74, y) });
  // the lower rim, a rolled gold edge
  m.tube(Array.from({ length: 49 }, (_, i) => { const lon = i / 48 * TAU - Math.PI; return hp(lon, hLo(lon) + .012, -.0012); }), .0034, { slot: S.METAL, skin: H, sides: m.keep(1) ? 5 : 3, n: m.seg(64, 16), cap: false, crease: 80 });
  // the pronotum: one shield over the brow and the crown, in the second lacquer; its front edge a thick lip over the eyes, a gold line along it
  shell(m, pMap, -PU, PU, pLo, pHi, { t: P_T, nu: m.seg(28, 8), nv: m.seg(14, 5), slot: S.PLATE2, skin: H, out: outHead, edge: .07, round: .4, dome: P_D, crease: m.keep(0) ? 34 : 50, gold: .07, noEdge: true });
  // the back of the head: an occipital plate in the second lacquer, a gold line along its lower edge
  { const w = u => ((u - Math.PI) / .85) ** 2;
    shell(m, (u, v, h) => hm(u, v, .0008 + h), Math.PI - .85, Math.PI + .85, u => -.58 + .16 * Math.sqrt(w(u)), u => .52 - .32 * w(u), { t: .0026, nu: m.seg(16, 5), nv: m.seg(8, 3), slot: S.PLATE2, skin: H, out: outHead, edge: .08, round: .5, dome: .0018, crease: m.keep(0) ? 34 : 50, gold: .1, noEdge: true }); }
  // the face: two chitin plates over the lower face on the smoothed surface (the relief of the face under them never shows; the face's relief
  // stands at most 2.2 mm over that surface, they lie 2.4 mm over it): the clypeus, wide under the eye band, a gold line along its lower edge,
  // and under it the labrum, narrower, a rounded tip over the chin; a low keel down the middle of both. Inside the mandibles' curve.
  { const cMap = (u, v, h) => bm(u, v, .0024 + h + .0012 * Math.exp(-((u / .07) ** 2)));
    shell(m, cMap, -.62, .62, u => -.38 + .12 * (u / .62) ** 2, u => bandC(u) - bandH(u) - .012, { t: .003, nu: m.seg(18, 6), nv: m.seg(9, 3), slot: S.PLATE2, skin: H, out: outHead, edge: .1, round: .5, dome: .0016, crease: m.keep(0) ? 34 : 50, gold: .12, noEdge: true });
    shell(m, cMap, -.42, .42, u => -.72 + .3 * (u / .42) ** 2, u => -.4 + .12 * (u / .62) ** 2, { t: .0028, nu: m.seg(14, 5), nv: m.seg(9, 3), slot: S.PLATE, skin: H, out: outHead, edge: .12, round: .55, dome: .0014, crease: m.keep(0) ? 34 : 50, noEdge: true }); }
  // the horn: rising from the pronotum's top, swept back over the crown, a rounded tip; a gold edge along its front
  { const b0 = hm(0, .6, pFace(0, .6) - .004), path = [b0, [0, b0[1] + .026, b0[2] + .006], [0, b0[1] + .05, b0[2] + .026], [0, b0[1] + .064, b0[2] + .055], [0, b0[1] + .068, b0[2] + .08]];
    const r = t => t < .88 ? lerp(.0142, .0036, (t / .88) ** 1.05) : .0036 * Math.sqrt(Math.max(0, 1 - ((t - .88) / .12) ** 2)) + .0002;
    m.tube(path, r, { slot: S.PLATE, skin: H, sides: m.keep(0) ? 14 : m.keep(1) ? 8 : 5, n: m.seg(28, 7), flat: .62, up: [0, 1, 0], crease: 70 });
    if (m.keep(1)) m.tube(path.map((p, i, A) => { const t = i / (A.length - 1), rr = r(t * .96), q = A[Math.min(A.length - 1, i + 1)], o = A[Math.max(0, i - 1)], d = norm([0, q[1] - o[1], q[2] - o[2]]); return [0, p[1] + d[2] * rr * .96, p[2] - d[1] * rr * .96]; }), t => .0017 * (1 - .7 * t), { slot: S.ACCENT, skin: H, sides: 5, n: m.seg(20, 6), crease: 60, cap: true }); }
}
/** The eye band's ground (lit, it breathes) and the wall round it into the helm. One build step. */
function eyeBase(m) {
  const nu = m.seg(40, 10), nv = m.seg(6, 2), V = [], F = [];
  const uv = (i, j) => { const x = i / nu * 2 - 1, y = j / nv * 2 - 1, r = Math.max(Math.abs(x), Math.abs(y)), q = r > 1e-6 ? r / ((Math.abs(x / r) ** 2.6 + Math.abs(y / r) ** 2.6) ** (1 / 2.6)) : 0, k = r > 1e-6 ? q / r : 1, u = x * k * BU * .999; return [u, bandC(u) + y * k * bandH(u) * .999]; };
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const [u, v] = uv(i, j), r = Math.max(Math.abs(i / nu * 2 - 1), Math.abs(j / nv * 2 - 1)); V.push(bm(u, v, bandTop(u, v) * (r > .97 ? .55 : 1))); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; F.push(a, b, c, b, d, c); }
  m.surf(V, F, { slot: S.GLOW, skin: H, crease: 60, out: outHead });
  const ring = []; for (let i = 0; i < nu; i++) ring.push([i, 0]); for (let j = 0; j < nv; j++) ring.push([nu, j]); for (let i = nu; i > 0; i--) ring.push([i, nv]); for (let j = nv; j > 0; j--) ring.push([0, j]);
  const W = [], WF = []; ring.forEach(p => { const [u, v] = uv(p[0], p[1]); W.push(bm(u, v, bandTop(u, v) * .55), hm(u, v, -.0015)); });
  for (let i = 0; i < ring.length; i++) { const a = i * 2, b = ((i + 1) % ring.length) * 2; WF.push(a, a + 1, b, a + 1, b + 1, b); }
  m.surf(W, WF, { slot: S.PLATE2, skin: H, crease: 50, out: outHead, ao: .8 });
}
/** The band's facets, dark and glossy, close together (thin lit lines between them): s -1 its left half, +1 its right half (they mirror each
 *  other; the middle facet of a row is the right half's); none under the pronotum. The rows follow the band's middle line (it rises toward the
 *  temples, so the facets fill the band to its ends and run along the pronotum's lip): worked in the facets' own flat space (X = lon R, Y = lat RA,
 *  metres; the smoothed band runs about 1.35 x longer per unit of lat than of lon), each row offset square to the middle line, each facet turned
 *  with it. A facet is skipped when it would touch one already placed (a regular neighbour sits 1.73 r away; two can only touch under 1.86 r k). */
const eyeFacets = s => m => {
  if (m.lod === 2) return;
  const r = m.lod === 0 ? .003 : .006, R = .094, RA = R * 1.35, k = m.lod === 0 ? .87 : .84, half = Math.sqrt(3) * r / 2, dC = u => .2 * u / (BU * BU);
  const L = [0]; { let lo = 0, acc = 0; const h = .0005; while (lo < BU) { acc += Math.hypot(R * h, RA * (bandC(lo + h) - bandC(lo))); lo += h; if (acc >= half) { L.push(lo); acc -= half; } } }   // lon at every half step along the middle line
  let prev = [], placed = [];
  for (let j = -4; j <= 4; j++) {
    prev = placed.length ? placed : prev; placed = [];
    for (let i = (j & 1) ? 1 : s < 0 ? 2 : 0; i < L.length; i += 2) {
      const l0 = L[i], th = Math.atan2(RA * dC(l0), R), X = l0 * R - Math.sin(th) * j * 1.5 * r, Y = bandC(l0) * RA + Math.cos(th) * j * 1.5 * r, q = X / R, la = Y / RA, lo = s * q;
      if (q > BU || bandIn(lo, la) > .96 || la + 1.2 * r / RA > pLo(lo) - .003) continue;
      const c = [X, Y], near = p => Math.hypot(p[0] - X, p[1] - Y) < 1.93 * r * k; if (placed.some(near) || prev.some(near)) continue; placed.push(c);
      const cl = Math.cos(la), o = Array.from({ length: 6 }, (_, n) => { const a = Math.PI / 6 + n / 6 * TAU + th; return [s * (q + Math.cos(a) * r * k / (R * cl)), la + Math.sin(a) * r * k / RA]; });
      if (s < 0) o.reverse();
      m.plate(o, (u, v, h) => bm(u, v, bandTop(u, v) + .0002 + h), { t: m.lod === 0 ? .001 : .0008, bevel: .00035, slot: S.VISOR, skin: H, round: 0, inner: 0, dome: m.lod === 0 ? .0008 : 0, crease: 50, noEdge: true, skirt: .0003 });
    }
  }
};
/** The mandibles: on each cheek three chitin plates in a curved row, from in front of the ear along the jaw to near the chin, the last one turned in
 *  (they never meet). Each plate is a blade, thick on its outer side, its ends cut square; a narrow gap between plates. */
function mandibles(m) {
  for (const s of [-1, 1]) {
    const C = [[1.5, -.24], [1.33, -.44], [1.08, -.61], [.78, -.73], [.52, -.79], [.33, -.74]].map(([lo, la]) => [s * lo, la]);
    const cl = t => { const f = t * (C.length - 1), i = Math.min(C.length - 2, Math.floor(f)), q = f - i, P0 = C[Math.max(0, i - 1)], P1 = C[i], P2 = C[i + 1], P3 = C[Math.min(C.length - 1, i + 2)], cr = (a, b, c, d) => .5 * (2 * b + (-a + c) * q + (2 * a - 5 * b + 4 * c - d) * q * q + (-a + 3 * b - 3 * c + d) * q * q * q); return [cr(P0[0], P1[0], P2[0], P3[0]), cr(P0[1], P1[1], P2[1], P3[1])]; };
    const env = t => Math.sin(Math.PI * Math.min(1, t * 1.04 + .02)) ** .45, hw = t => .105 * env(t) * (1 - .5 * t), nw = m.lod === 0 ? 8 : 4;
    for (const [t0, t1, slot] of [[0, .31, S.ACCENT], [.345, .655, S.PLATE2], [.69, 1, S.ACCENT]]) {
      const nt = m.seg(10, 3), ts = [t0, ...Array.from({ length: nt - 1 }, (_, i) => lerp(t0 + .012, t1 - .012, i / (nt - 2))), t1], V = [], F = [];
      ts.forEach((t, i) => { const end = i === 0 || i === ts.length - 1, p = cl(t), q = cl(Math.min(1, t + .01)), p0 = cl(Math.max(0, t - .01)), d = norm([q[0] - p0[0], q[1] - p0[1], 0]), nrm = [-d[1], d[0]], w = Math.max(hw(t), .012);
        for (let j = 0; j <= nw; j++) { const c = j / nw * 2 - 1, edge = end || Math.abs(c) > .999, prof = edge ? -.0012 : .0008 + .0062 * Math.sqrt(1 - c * c) * env(t) ** .5 * (.75 + .25 * (1 - c) / 2); V.push(hm(p[0] + nrm[0] * c * w, p[1] + nrm[1] * c * w, prof)); } });
      for (let i = 0; i < ts.length - 1; i++) for (let j = 0; j < nw; j++) { const a = i * (nw + 1) + j, b = a + 1, c = a + nw + 1, d = c + 1; F.push(a, c, b, b, c, d); }
      m.surf(V, F, { slot, skin: H, crease: m.lod === 0 ? 40 : 60, out: outHead, ao: .9 });
    }
  }
}

// ---------------------------------------------------------------- close range: spiracles, gold hairlines in the striae
function detail(m) {
  // spiracles: a small lit pore on each side of the first four hoops
  for (let k = 0; k < 4; k++) for (const sg of [-1, 1]) { const [y1, y0] = HOOPS[k], y = lerp(y1, y0, .62), a = sg * 1.72;
    m.plate(Array.from({ length: 8 }, (_, i) => { const q = i / 8 * TAU; return [a + Math.cos(q) * .045, y + Math.sin(q) * .0042]; }), (u, v, h) => tP(u, v, hoopOff(k, v) + .0002 + h), { t: .0008, bevel: .0003, slot: S.GLOW, skin: torsoSkin, round: 0, inner: 0, crease: 50, noEdge: true, skirt: .0004 }); }
  // a gold hairline along the bottom of each stria
  for (const s of [-1, 1]) { const E = eMap(s, true); for (const g of STRIAE) m.tube(Array.from({ length: 17 }, (_, i) => E(g, lerp(eBot(g) + .03, eTop(g) - .045, i / 16), .0036)), .0009, { slot: S.METAL, skin: torsoSkin, sides: 4, n: 40, cap: true, crease: 80 }); }
}
const DETAIL_PARTS = [detail];

// ---------------------------------------------------------------- assembly
const PARTS = [
  m => { buildSuit(m, { slot: S.CLOTH, slotLegs: S.CLOTH, folds: .45, blouse: false }); tunic(m); },
  m => { for (const s of [-1, 1]) buildBoot(m, s, { slot: S.RUBBER, slotToe: S.PLATE, slotRand: S.RUBBER, slotSole: S.RUBBER, slotMid: S.RUBBER, slotTongue: S.RUBBER, slotPanel: S.RUBBER }); },
  m => { for (const s of [-1, 1]) buildGlove(m, s, { slot: S.RUBBER, slotKnuckle: S.PLATE, slotBack: S.PLATE, slotCuff: S.CLOTH2, cuff: false, guard: false }); },
  legs, feet, abdomen, thorax, elytra, mantle, shoulders, forearms, hands, helm, eyeBase, eyeFacets(-1), eyeFacets(1), mandibles,
];
const NAMES_P = ['suit', 'boots', 'gloves', 'legs', 'feet', 'abdomen', 'thorax', 'elytra', 'mantle', 'shoulders', 'forearms', 'hands', 'helm', 'eyes', 'facetsL', 'facetsR', 'mandibles'];
const SET = defineOutfitSet(OUTFIT_SETS, PARTS, DETAIL_PARTS, null, NAMES_P);
export const { outfitById, prepareOutfits, outfitTriangles, outfitDetailTriangles, outfitPartStats } = SET;
/** Build steps for the test tools (interpenetration check): the same lists the set is built from. */
export const TOOLING = { parts: PARTS, detailParts: DETAIL_PARTS, names: NAMES_P, detailNames: ['detail'], kit: ['suit', 'boots', 'gloves'] };

// ---------------------------------------------------------------- the eyes and the seams breathe: a slow 7 s swell, a faint shimmer
export const breathe = t => { const p = .5 + .5 * Math.sin(t * TAU / 7), f = 1 + .025 * Math.sin(t * 9.3) + .015 * Math.sin(t * 15.1 + .7); return (.5 + .5 * p * p) * f; };
const lit = breathingLight(SET, t => ({ [S.GLOW]: breathe(t) }), 'scarabee');
export function attachOutfit(soldier, id, opts = {}) { return lit(soldier, id, opts); }

// ---------------------------------------------------------------- first person: segmented forearm shells painted on the sleeve; chitin plates, a cuff with spines
// The shells' colour turns as the player turns: the vertex colours carry the fresnel turn of the lacquer (its edges in the rim's hue), and the shell
// material's own colour slides between the two hues with the direction the camera looks (written at most every 30 ms, no allocation).
function sleevePainter(pal) {
  const sh = srgb(pal.plate), s2 = srgb(pal.plate2), ir = srgb(pal.iri), gd = srgb(pal.metal), mb = srgb(pal.cloth2), cl = srgb(pal.cloth), gl = srgb(pal.glow), n2 = tileNoise(13, 64), tmp = [0, 0, 0], tmp2 = [0, 0, 0];
  const SEG = [[0, .3], [.27, .58], [.55, .84]];       // v from the wrist (0) to the elbow (1): three shells, the one nearer the elbow over the next
  // the hue's path from the lacquer to the rim's colour, through a saturated middle (not a grey-olive blend)
  const ramp = base => { const mid = mixc(base, ir, .5, [0, 0, 0]), g = (mid[0] + mid[1] + mid[2]) / 3; for (let i = 0; i < 3; i++) mid[i] = clamp(g + (mid[i] - g) * 1.6, 0, 1); return (f, o) => f < .5 ? mixc(base, mid, f * 2, o) : mixc(mid, ir, f * 2 - 1, o); };
  const R1 = ramp(sh), R2 = ramp(s2);       // u: .75 is the back of the forearm (guns.js: the ring's -Z), the side the hand's back is on
  return (u, v, out) => {
    let k = -1; for (let i = SEG.length - 1; i >= 0; i--) if (v >= SEG[i][0] && v < SEG[i][1]) { k = i; break; }
    if (k < 0) {       // the elbow: a ribbed membrane
      const rib = Math.abs(Math.sin((v - .84) * 90)) ** .6; setc(out, mixc(mb, cl, .4, tmp), (.5 + .6 * rib) * (.92 + .12 * n2(u * 3, v * 3))); return;
    }
    const [a0, a1] = SEG[k], t = (v - a0) / (a1 - a0), du = Math.abs(((u - .75 + 1.5) % 1) - .5), face = Math.cos(Math.min(1, du / .3) * Math.PI / 2);       // face: 1 along the top of the forearm, 0 on its sides
    // the gap under the next shell's edge: shadow, and the lit seam in it
    if (k < SEG.length - 1 && v > SEG[k + 1][0] - .017) { const g = (v - (SEG[k + 1][0] - .017)) / .017; if (g > .25 && g < .7) setc(out, gl, 1.05); else setc(out, cl, .5); return; }
    // the lacquer: its own hue on the near part of each shell, turning to the rim's hue where the shell curves away under the next one
    (k === 1 ? R2 : R1)(clamp(.62 * sstep(.38, 1, t) ** 1.2 + .18 * (1 - face), 0, 1), tmp);
    let lum = .58 + .5 * face ** 1.5 + .55 * Math.exp(-(((du - .07) / .035) ** 2)) * sstep(.12, .3, t) * sstep(.97, .72, t);       // a long highlight streak down the top
    lum *= (1 - .42 * sstep(.8, 1, t)) * (.94 + .1 * n2(u * 2, v * 2));       // its far end goes under the next shell, in shadow
    setc(out, tmp, lum);
    if (t < .075) mixc(out, gd, .82 * (1 - t / .075) ** .5, out);       // a gold rim along its lower edge
    // a short spine on the top near the lower edge (painted; the cuff carries real ones)
    const su = (((u - .75 + 1.5) % 1) - .5) / .028, sv = (t - .09) / .16; if (sv > 0 && sv < 1 && Math.abs(su) < 1 - sv) setc(out, mixc(gd, [1, 1, 1], .2 * (1 - sv), tmp2), .75 + .35 * (1 - Math.abs(su)));
  };
}
function handKit(pal) {
  return (m, s) => {
    // the back of the hand: a domed shell, its lower edge lit
    const bm = planeMap([0, 0, -.0172], [1, 0, 0], [0, 1, 0], -1), pl = [[-.028, .008], [.028, .008], [.033, .03], [.027, .054], [.0, .061], [-.027, .054], [-.033, .03]];
    m.plate(pl, (x, y, h) => bm(x, y, h + .0012), { t: .0034, bevel: .0015, slot: S.PLATE, skin: 0, inner: 2, round: 1, dome: .0028 });
    m.plate(Array.from({ length: 14 }, (_, i) => { const a = Math.PI + i / 13 * Math.PI; return [Math.cos(a) * .026, .0145 + Math.sin(a) * .006 + .006]; }).concat([[.024, .016], [-.024, .016]]), (x, y, h) => bm(x, y, h), { t: .0009, bevel: .0003, slot: S.GLOW, skin: 0, inner: 0, round: 0 });
    // knuckles: four small domed chitin plates in a row
    const KX = [.0285, .0095, -.0098, -.0285];
    for (let i = 0; i < 4; i++) { const xk = KX[i] * s, w = i === 3 ? .0078 : .0088, y0 = i === 1 ? .074 : i === 3 ? .066 : .071;
      m.plate([[-w, -.008], [w, -.008], [w * 1.08, .004], [w * .7, .0115], [-w * .7, .0115], [-w * 1.08, .004]].map(([a, b]) => [xk + a, y0 + b]), (x, y, h) => [x, y, -.0182 - h - .0025 * (1 - ((x - xk) / (w * 1.1)) ** 2)], { t: .0026, bevel: .0011, slot: i % 2 ? S.PLATE2 : S.PLATE, skin: 0, inner: 1, round: 1, dome: .0012, out: () => [0, 0, -1] }); }
    // the wrist: a shell cuff over the glove's cuff, two short spines on the back of the wrist, a lit line round its lower edge
    m.revolve([[.041, .004], [.0458, -.006], [.0496, -.03], [.0516, -.052], [.0498, -.057]], { sides: 24, slot: S.PLATE2, skin: 0, m: T(0, 0, .002, 0, 0, 0, 1, 1, .74), crease: 55, capA: false });
    m.revolve([[.0498, -.0118], [.0528, -.0148], [.0531, -.0262], [.0507, -.0292]], { sides: 24, slot: S.PLATE, skin: 0, m: T(0, 0, .002, 0, 0, 0, 1.012, 1, .75), crease: 50 });
    m.revolve([[.0517, -.0506], [.0523, -.0512], [.0523, -.0532], [.0517, -.0538]], { sides: 24, slot: S.GLOW, skin: 0, m: T(0, 0, .002, 0, 0, 0, 1, 1, .74), crease: 50 });
    for (const [dx, y] of [[-.011, -.036], [.011, -.04]]) { const p = [dx, y, .002 - .74 * Math.sqrt(Math.max(0, .0515 ** 2 - dx * dx)) + .0004]; spine(m, p, norm([0, -.55, -1]), .011, .0034, 0, S.ACCENT); }
    void pal;
  };
}
const FP = new Map(), SLOTK = ['cloth', 'cloth2', 'plate', 'plate2', 'rubber', 'metal', 'accent', 'glow', 'visor', 'team'];
/** prestigeArms of outfit-prestige-lib.js, copied with a third group: the shells (their colour turns with the view). Same program as the other kits. */
function scarabArms(key, pal, o) {
  if (FP.has(key)) return FP.get(key);
  const n = 256, d = new Uint8Array(n * n * 4), px = [0, 0, 0];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { o.paint((x + .5) / n, (y + .5) / n, px); const q = (y * n + x) * 4; d[q] = clamp(px[0] * 255, 0, 255); d[q + 1] = clamp(px[1] * 255, 0, 255); d[q + 2] = clamp(px[2] * 255, 0, 255); d[q + 3] = 255; }
  const map = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 2; map.needsUpdate = true;
  const base = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .2, fog: false });
  const shell = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .22, metalness: .45, fog: false });
  const glowCol = new THREE.Color(pal.glow), lit2 = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, metalness: .14, fog: false, emissive: glowCol.clone() });
  const iri = new THREE.Color(pal.iri), gain = o.glow ?? 1.5; let lastL = -1, lastS = -1;
  lit2.onBeforeRender = () => { const t = typeof performance !== 'undefined' ? performance.now() : Date.now(); if (t - lastL < 30) return; lastL = t; const k = o.wave(t / 1000) * gain; lit2.emissive.setRGB(glowCol.r * k, glowCol.g * k, glowCol.b * k); };
  shell.onBeforeRender = (r, sc, cam) => { const t = typeof performance !== 'undefined' ? performance.now() : Date.now(); if (t - lastS < 30 || !cam) return; lastS = t;
    const e = cam.matrixWorld.elements, fx = -e[8], fy = -e[9], fz = -e[10], k = clamp(.5 + .5 * Math.sin(Math.atan2(fx, fz) * 2 + fy * 2.4), 0, 1);       // where the player looks: the lacquer's hue slides
    shell.color.setRGB(lerp(1, .84 + .16 * iri.r, k), lerp(1, .84 + .16 * iri.g, k), lerp(1, .84 + .16 * iri.b, k)); shell.emissive.setRGB(iri.r * .05 * k, iri.g * .05 * k, iri.b * .05 * k); };
  const kits = {};
  const out = { map, glove: pal.fpGlove ?? pal.rubber, accent: pal.accent, kitMat: [base, shell, lit2], handKit: s => kits[s] || (kits[s] = kitGeo(pal, s, o.kit)) };
  FP.set(key, out);
  return out;
}
function kitGeo(pal, s, kit) {
  const m = new Mesher(0); kit(m, s);
  const cols = SLOTK.map(k => new THREE.Color(k === 'team' ? (pal.team ?? pal.accent) : pal[k] ?? pal.plate)), iri = new THREE.Color(pal.iri), nv = m.n, c = new Float32Array(nv * 3), tmp = new THREE.Color();
  for (let i = 0; i < nv; i++) { const sl = m.A[i * 4], k = cols[sl] || cols[2], ao = sl === S.GLOW ? 1 : .5 + .5 * m.A[i * 4 + 1] / 255;
    tmp.copy(k); if (sl === S.PLATE || sl === S.PLATE2) { const face = clamp(-m.N[i * 3 + 2], 0, 1); tmp.lerp(iri, .8 * (1 - face) ** 1.6); }       // the fresnel turn, baked: the back of the hand faces the eye
    c[i * 3] = tmp.r * ao; c[i * 3 + 1] = tmp.g * ao; c[i * 3 + 2] = tmp.b * ao; }
  const grp = [[], [], []];
  for (let t = 0; t < m.I.length; t += 3) { const sl = m.A[m.I[t] * 4]; grp[sl === S.GLOW ? 2 : sl === S.PLATE || sl === S.PLATE2 || sl === S.ACCENT ? 1 : 0].push(m.I[t], m.I[t + 1], m.I[t + 2]); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(m.P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(m.N), 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const all = [...grp[0], ...grp[1], ...grp[2]]; g.setIndex(new THREE.BufferAttribute(nv > 65535 ? new Uint32Array(all) : new Uint16Array(all), 1));
  g.addGroup(0, grp[0].length, 0); g.addGroup(grp[0].length, grp[1].length, 1); g.addGroup(grp[0].length + grp[1].length, grp[2].length, 2);
  g.computeBoundingSphere();
  return g;
}
/** First-person sleeves and gloves of a colourway. */
export function fpArms(id) { const def = SET.outfitById(id); return def ? scarabArms(def.id, def.palette, { paint: sleevePainter(def.palette), kit: handKit(def.palette), wave: breathe, glow: 1.4 }) : null; }
void hash; void T;
