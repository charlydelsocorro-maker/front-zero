// outfit-orbite.js — FRONT ZÉRO: ORBITE, a Prestige outfit (the tier above Légendaire, sold for Éclats). [prestige-4] Original design: an orbital
// assault trooper in an armoured spacewalk suit made for combat. A fitted pressure helmet on the shared head (a wraparound mirrored visor under a
// slim hinged sun-shield frame, two small lit lamps at the temples, a recessed comm module at the jaw); a ribbed neck seal rising from the neck
// ring bearing, which flares down over the shoulders as one hard yoke; a quilted thermal suit (stitched channels, convoluted bellows at the
// elbows and knees: one surface, so nothing can pass through them); a composite chest plate and a chest control unit (recessed dials, guarded
// toggles, small lit indicators); two corrugated hoses from the life-support pack over the shoulders to the unit; a slim pack close to the back
// with a manoeuvring thruster at each corner (a lit ring in each bell); domed shoulder bearings, hard forearm shells (a lit status strip) and shin
// shells, a waist bearing ring, gauntlet-cuff gloves with grip pads, boots on thick ribbed soles. Patches embroidered flat on the sleeves
// (orbit ring, chevrons, stars): decorative motifs only, no text, no flag, no agency mark, no real brand.
// Head: a closed helmet on the shared head (outfit-kit.js headSurf, broad face) 1.5 to 1.9 cm off the skull; under the jaw it closes onto a rim
// round the neck seal. Animated light: lamps, thruster rings, indicators and the status strips breathe slowly (one colour per material per frame).
// Team modes: the sleeve bands and the thigh stripes take the side's colour (slot `team`).
// Public: OUTFIT_SETS, outfitById, prepareOutfits(yieldFn), attachOutfit(soldier, id, {team, lod}), fpArms(id), outfitTriangles, outfitPartStats.
import { BONE as B, SLOT as S, T, lerp, clamp, sstep, blend2, armSkin, legSkin, torsoAnat, armAnat, legAnat, armFold, armCx, ARM_ROWS, legJoin, suitTorsoSkin, buildGlove, buildBoot, buildBootDetail, buildGloveDetail, faceTo, screw, stitchLine, panel, defineOutfitSet, planeMap, knuckleGuard, HEAD_C, HEAD_R, HEAD_SHAPES, faceRelief } from './outfit-kit.js?v=rc10.24';
import { outHead, breathingLight, prestigeArms, srgb, mixc, setc, tileNoise } from './outfit-prestige-lib.js?v=rc10.24';

const TAU = Math.PI * 2;
const LANGS = ['fr', 'en', 'es', 'de', 'pt', 'it'];
const lang = () => { try { return (typeof document !== 'undefined' && document.documentElement && document.documentElement.lang) || 'fr'; } catch { return 'fr'; } };
const pick = a => a[Math.max(0, LANGS.indexOf(lang()))] || a[0];
/** Names in fr, en, es, de, pt, it: ORBITE everywhere (the translations "Orbit", "Órbita" are already skin names in other games: checked 14/12/2026). */
export const NAMES = ['ORBITE', 'ORBITE', 'ORBITE', 'ORBITE', 'ORBITE', 'ORBITE'];
/** Éclats, set from the measured detail (rule of the Prestige tier): the same for every colourway of the set. */
export const PRICE = 3700;       // detail index x ÉCLIPSE (2 000), the rule of the Prestige tier: .handoff/prestige-4/orbite/scripts/out/stats.json

// cloth = the quilted thermal suit, cloth2 = the patches' twill, plate = the hard shells (helmet, yoke, chest plate, pack, shells), plate2 = the
// second composite (frames, the chest unit, the waist ring, pads), rubber = gloves, boots, bellows, hoses, seals, recesses, metal = bearings,
// couplings, nozzles, screws, accent = the colourway's stripes, glow = the lights, visor = the mirrored visor, team = sleeve bands, thigh stripes
const PBR = { cloth: [.86, 0, 0, .85], cloth2: [.8, 0, 0, .7], plate: [.34, .06, 0, 0], plate2: [.44, .12, 0, 0], rubber: [.66, 0, 0, .16], metal: [.3, .88, 0, 0], accent: [.42, .04, .05, 0], glow: [.3, 0, 3.4, 0], visor: [.07, .86, .03, 0], team: [.5, .04, .22, .2] };
const CW = (id, names, pal, pbr = {}) => ({ id, setId: 'orbite', get name() { return pick(NAMES); }, get colorway() { return pick(names); }, names: NAMES, colorways: names, rarity: 'prestige', price: { eclats: PRICE }, palette: { pbr: { ...PBR, ...pbr }, ...pal } });
export const OUTFIT_SETS = [
  CW('orbite-lunaire', ['Blanc lunaire', 'Lunar White', 'Blanco lunar', 'Mondweiß', 'Branco lunar', 'Bianco lunare'],
    { cloth: 0x979ca4, cloth2: 0x2c3a52, plate: 0xf4f3ee, plate2: 0x8e959e, rubber: 0x3b3f45, metal: 0xc8a04a, accent: 0xf2661c, glow: 0x46ceff, visor: 0xd9a03a, team: 0xf2661c, rim: 0x737a84, lift: .012, fpGlove: 0x3b3f45,
      pattern: { type: 5, scale: 16, strength: .1, a: 0x8a8f97, b: 0x222c3e, plates: 0 } }),
  CW('orbite-secours', ['Orange de secours', 'Rescue Orange', 'Naranja de rescate', 'Rettungsorange', 'Laranja de resgate', 'Arancio soccorso'],
    { cloth: 0xd2521c, cloth2: 0xe4e2da, plate: 0xecebe6, plate2: 0x8f959d, rubber: 0x303338, metal: 0x4b5058, accent: 0x23293a, glow: 0xffb438, visor: 0xc6ccd4, team: 0xf3f2ee, rim: 0x7a7470, lift: .014, fpGlove: 0x303338,
      pattern: { type: 5, scale: 16, strength: .1, a: 0x9c3a12, b: 0x1c1e21, plates: 0 } }, { visor: [.05, .95, .03, 0] }),
  CW('orbite-nuit', ['Nuit orbitale', 'Orbital Night', 'Noche orbital', 'Orbitale Nacht', 'Noite orbital', 'Notte orbitale'],
    { cloth: 0x353a44, cloth2: 0x15171b, plate: 0x1b1d21, plate2: 0x5f656f, rubber: 0x121316, metal: 0xc4cad2, accent: 0xe6ebf0, glow: 0xf2f6ff, visor: 0x14336e, team: 0x8c96a4, rim: 0x6c7480, lift: .03, fpGlove: 0x17181b,
      pattern: { type: 5, scale: 16, strength: .1, a: 0x1f2125, b: 0x0f1013, plates: 0 } }, { plate: [.3, .2, 0, 0], visor: [.06, .9, .05, 0] }),
];

// ---------------------------------------------------------------- small helpers
const norm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const spw = (v, p) => Math.sign(v) * Math.abs(v) ** p;
const W1 = w => () => w;       // one set of weights for a whole rigid piece
/** A table [y, ...values] (y ascending) read at y (clamped, linear). */
const tab = T2 => y => { if (y <= T2[0][0]) return T2[0]; for (let i = 0; i < T2.length - 1; i++) { const a = T2[i], b = T2[i + 1]; if (y <= b[0]) { const t = (y - a[0]) / (b[0] - a[0]); return a.map((v, k) => lerp(v, b[k], t)); } } return T2[T2.length - 1]; };
/** Two lists of weights [bone, w, ...] mixed: (1 - k) a + k b. */
function mixW(a, b, k) { if (k <= 0) return a; if (k >= 1) return b; const m = new Map(); for (let i = 0; i < a.length; i += 2) m.set(a[i], (m.get(a[i]) || 0) + a[i + 1] * (1 - k)); for (let i = 0; i < b.length; i += 2) m.set(b[i], (m.get(b[i]) || 0) + b[i + 1] * k); const o = []; for (const [bn, w] of m) if (w > 1e-4) o.push(bn, w); return o; }
/** Wraps an angle to [-PI, PI]. */
const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
/** Rows of a loft: the given heights plus, in each zone [y0, y1, n pillows / ribs, rows per pillow], evenly spaced rows (a groove on every
 *  boundary); merged, sorted (ascending), rows closer than 1.5 mm to a zone row dropped. */
function rowsOf(base, zones) {
  const z = []; for (const [y0, y1, n, k] of zones) { if (!k) continue; for (let i = 0; i <= n * k; i++) z.push(lerp(y0, y1, i / (n * k))); }
  const out = [...z]; for (const y of base) if (!z.some(q => Math.abs(q - y) < .0015)) out.push(y);
  return out.sort((a, b) => a - b).filter((y, i, a) => i === 0 || y - a[i - 1] > 1e-6);
}
/** Pillow profile 0 (channel) .. 1 (crest) over a zone of n pillows: flat-topped, a narrow stitched channel between. */
const pillow = (y, y0, y1, n) => (y <= y0 || y >= y1 ? 0 : Math.abs(Math.sin(Math.PI * n * (y - y0) / (y1 - y0))) ** .55);
/** Convolution profile 0 (groove) .. 1 (ridge) over a zone of n ribs: round ridges, tight grooves. */
const ribAt = (y, y0, y1, n) => (y <= y0 || y >= y1 ? 0 : Math.abs(Math.sin(Math.PI * n * (y - y0) / (y1 - y0))) ** .8);

// ---------------------------------------------------------------- the thermal suit: torso (outfit-kit.js buildSuit's rows), quilted
// the kit's rows up to the neck ring: the suit closes under the bearing (the neck seal rises from the bearing, nothing of the suit inside it)
const TORSO = [[.84, .066, .056, 0], [.875, .098, .076, .004], [.92, .126, .09, .005], [.97, .146, .103, .005], [1.03, .158, .117, 0], [1.09, .15, .111, 0], [1.16, .156, .113, 0], [1.24, .17, .12, 0], [1.32, .182, .125, 0], [1.39, .184, .124, .002], [1.435, .17, .112, .006], [1.465, .138, .094, .006], [1.495, .088, .073, .003], [1.512, .07, .064, .002]];
const tRow = tab(TORSO);
/** Lower edge of the yoke on the torso (a: 0 front, + his right): low on the chest and the back, over the trapezius at the sides. */
const yokeY = a => { const A = Math.abs(wrapA(a)); return A < Math.PI / 2 ? lerp(1.392, 1.478, sstep(.3, 1.12, A)) : lerp(1.426, 1.478, sstep(.3, 1.12, Math.PI - A)); };
const QT0 = 1.068, QT1 = 1.472, QTN = 11;       // torso quilting: from the waist ring to under the yoke, 11 rows of pillows
const tFold = (a, y) => .3 * (.012 * Math.sin(a * 3 + y * 11) + .008 * Math.sin(a * 7 - y * 17) * sstep(1.0, 1.15, y));
/** Torso quilting (relative to the radius): box pillows, 12 across the girth, fading out under the yoke's edge and into the waist ring. */
function tQuilt(a, y) {
  if (y <= QT0 || y >= QT1) return 0;
  const fade = sstep(QT0, QT0 + .012, y) * sstep(yokeY(a) - .004, yokeY(a) - .02, y);
  if (fade <= 0) return 0;
  const pa = Math.abs(Math.sin(a * 6)) ** .55;
  return .027 * fade * pillow(y, QT0, QT1, QTN) * (.4 + .6 * pa);
}
const tDisp = (a, y, q) => torsoAnat(a, y) + tFold(a, y) + (q ? tQuilt(a, y) * q : 0);
/** A point of the suit's torso at angle a, height y, `off` m over it; q = 1 with the quilting, 0 the base under it (pieces lie on the base). */
function tPt0(a, y, off = 0, q = 1) { const r = tRow(y), d = 1 + tDisp(a, y, q), s = Math.sin(a), c = Math.cos(a); return [(r[1] * d + off) * spw(s, .8), y, r[3] - (r[2] * d + off) * spw(c, .8)]; }
/* [crosse] a trough for the long gun's stock over the right shoulder was tried (v2): the stock's skeleton frame is 12 cm tall at the butt and lies
   over the trapezius beside the neck ring, so lowering the shoulder there put more of the suit inside the frame (55 vertices instead of 45): removed. */
const tPt = tPt0;
/** The angle whose torso point at height y, off over the base, has this x (front or back half). */
function aAtX(x, y, off, back) { const r = tRow(y), d = 1 + torsoAnat(back ? Math.PI : 0, y), sn = clamp(Math.abs(x) / (r[1] * d + off), 0, 1) ** 1.25, a = Math.asin(sn); return Math.sign(x) * (back ? Math.PI - a : a); }

// ---------------------------------------------------------------- the sleeve: ARM_ROWS (descending in the kit) read upward; quilting, the elbow bellows
const ARMR = tab([...ARM_ROWS].reverse());
const EL0 = 1.098, EL1 = 1.212, ELN = 5;            // the elbow's convolutions
const UQ0 = 1.282, UQ1 = 1.372, UQN = 3;            // the upper arm's quilting (the band and a smooth patch panel under and on it)
const FQ0 = .944, FQ1 = 1.086, FQN = 5;             // the forearm's quilting (under the shell, seen on the palm side)
const PATCH_Y = 1.325;
/** The glove cuff's rows (outfit-kit.js buildGlove): the sleeve and the gauntlet's cuff have rows at the same heights over the wrist, so all three
 *  take the same weights row by row and bend together (the wrist blend runs from .883 to .907). */
const WRIST_ROWS = [.9, .909, .9155, .9192];
/** The patch panel on the outer side of the upper arm: 1 inside (no quilting there), 0 outside. */
const patchMask = (s, a, y) => 1 - sstep(.6, 1, ((y - PATCH_Y) / .043) ** 2 + (wrapA(a - s * Math.PI / 2) / .78) ** 2);
function armQuilt(s, a, y) {
  if (y > UQ0 && y < UQ1) return .05 * pillow(y, UQ0, UQ1, UQN) * (1 - patchMask(s, a, y));
  if (y > FQ0 && y < FQ1) return .03 * pillow(y, FQ0, FQ1, FQN);
  return 0;
}
/** Elbow bellows (relative): round convolutions, deep at the point of the elbow, shallower in the crook (front). */
const armBel = (a, y) => ribAt(y, EL0, EL1, ELN) * (.1 - .05 * Math.max(0, Math.cos(a)) ** 2);
const belMaskA = y => sstep(EL0 - .022, EL0, y) * sstep(EL1 + .022, EL1, y);
const armDisp = (s, a, y, q) => armAnat(s, a, y) + .35 * armFold(s)(a, y) * (1 - belMaskA(y)) + (q ? (armQuilt(s, a, y) + armBel(a, y)) * q : 0);
/** A point of the sleeve of arm s at angle a (0 front, sin(a) toward +x), height y, off over it; q as for the torso. */
function armPt(s, a, y, off = 0, q = 1) { const r = ARMR(y)[1], d = 1 + armDisp(s, a, y, q); return [armCx(s, y) + (r * d + off) * spw(Math.sin(a), 2 / 2.05), y, -(r * 1.03 * d + off) * spw(Math.cos(a), 2 / 2.05)]; }

// ---------------------------------------------------------------- the trouser legs: the kit's rows; quilted thighs, the knee bellows, quilted calves
const LEGR = tab([[1.035, .0775], [.985, .082], [.93, .096], [.85, .1], [.79, .098], [.75, .094], [.65, .083], [.57, .074], [.52, .071], [.47, .07], [.4, .07], [.345, .067], [.31, .065], [.28, .063], [.24, .06], [.18, .056], [.13, .052]].reverse());
const KN0 = .448, KN1 = .588, KNN = 5;              // the knee's convolutions
const LQ0 = .618, LQ1 = .898, LQN = 8;              // the thigh's quilting
const CQ0 = .292, CQ1 = .432, CQN = 4;              // the calf's quilting (back)
const STRIPE = .17;                                 // half width (rad) of the stripe panel on the outer thigh
const stripeMask = (s, a) => 1 - sstep(STRIPE, STRIPE + .14, Math.abs(wrapA(a - s * Math.PI / 2)));
function legQuilt(s, a, y) {
  if (y > LQ0 && y < LQ1) return .039 * pillow(y, LQ0, LQ1, LQN) * (1 - stripeMask(s, a));
  if (y > CQ0 && y < CQ1) return .04 * pillow(y, CQ0, CQ1, CQN) * Math.max(0, -Math.cos(a)) ** 1.5;
  return 0;
}
const kneeBel = (a, y) => ribAt(y, KN0, KN1, KNN) * (.085 - .045 * Math.max(0, -Math.cos(a)) ** 2);
const belMaskL = y => sstep(KN0 - .03, KN0, y) * sstep(KN1 + .03, KN1, y);
const legFold = (s, a, y) => .3 * (.034 * Math.sin(a * 2 + y * 11 + s) * sstep(.14, .32, y) * (1 - sstep(.72, .95, y)) + .022 * Math.sin(a * 3 - y * 13) * Math.exp(-(((y - .52) / .13) ** 2)) * (1 - belMaskL(y)) + .026 * Math.sin(a * 3 + y * 14) * (1 - sstep(.17, .3, y)))
  + .4 * (.014 * Math.sin(a * 4 + y * 30 + s) * Math.exp(-(((y - .87) / .045) ** 2)) * Math.max(0, -s * Math.sin(a)) + .009 * Math.sin(a * 3 - y * 26 + s) * Math.exp(-(((y - .98) / .04) ** 2)));
const legDisp = (s, a, y, q) => legAnat(s, a, y) + legFold(s, a, y) + (q ? (legQuilt(s, a, y) + kneeBel(a, y)) * q : 0);
/** The trouser leg's weights: the kit's, the top (hidden in the torso, under the waist ring) taking the suit's waist weights so the leg's top, the
 *  torso and the waist ring move together. */
const legSkinO = s => { const L = legSkin(s); return (x, y, z) => (y <= .992 ? L(x, y, z) : mixW(L(x, y, z), suitTorsoSkin(x, y), sstep(.992, 1.03, y))); };
/** A point of trouser leg s (a: 0 front, sin(a) toward +x), off over it; q as for the torso. One garment through the crotch (outfit-kit.js legJoin). */
function legPt(s, a, y, off = 0, q = 1) {
  const r = LEGR(y)[1], k = sstep(.9, 1.03, y), c = s * lerp(.1, .079, k), d = 1 + legDisp(s, a, y, q), p = 2 / 2.1, cz = .004 * sstep(.57, .65, y);
  return legJoin([c + (r * d + off) * spw(Math.sin(a), p), y, cz - (r * 1.04 * (1 + .42 * k) * d + off) * spw(Math.cos(a), p)], s, c, r, sstep(.78, .85, y));
}

/** The suit: torso, sleeves and trouser legs in one quilted garment (its own surfaces replace outfit-kit.js buildSuit: the bellows are the suit's
 *  own convolutions, so nothing lies over the folding joints). */
function suit(m) {
  const L = m.lod, k = L === 0 ? 4 : L === 1 ? 2 : 0;
  // torso
  const nT = L === 0 ? 48 : L === 1 ? 24 : 12, tq = L === 2 ? 0 : L === 1 ? .7 : 1;
  const ty = L === 2 ? TORSO.filter((_, i) => i % 2 === 0 || i === TORSO.length - 1).map(r => r[0]) : rowsOf(TORSO.map(r => r[0]), [[QT0, QT1, QTN, k]]);
  m.loft(ty.map(y => Array.from({ length: nT }, (_, i) => tPt(i / nT * TAU, y, 0, tq))), { slot: S.CLOTH, skin: suitTorsoSkin, crease: 180, capA: true, capB: true, out: (x, y, z) => [x, y > 1.5 ? .4 : y < .86 ? -.4 : 0, z], ao: (x, y) => .72 + .28 * sstep(.86, 1.0, y) });
}
function suitArms(m) {
  const L = m.lod, k = L === 0 ? 4 : L === 1 ? 2 : 0;
  // sleeves: upper arm, the elbow's bellows, forearm (three surfaces meeting in a groove: one sleeve)
  const nA = L === 0 ? 20 : L === 1 ? 12 : 7, aq = L === 2 ? 0 : 1, AB = [...ARM_ROWS.map(r => r[0]), ...(L === 2 ? [] : WRIST_ROWS)];
  for (const s of [-1, 1]) {
    const ring = y => Array.from({ length: nA }, (_, i) => armPt(s, i / nA * TAU, y, 0, aq));
    const all = L === 2 ? AB.filter((_, i) => i % 2 === 0 || i === AB.length - 1).concat([EL0, EL1]).sort((a, b) => a - b) : rowsOf(AB, [[UQ0, UQ1, UQN, k], [FQ0, FQ1, FQN, k], [EL0, EL1, ELN, L === 0 ? 4 : 2]]);
    const seg = (lo, hi) => all.filter(y => y >= lo - 1e-6 && y <= hi + 1e-6);
    const o = { skin: armSkin(s), crease: 180, out: (x, y, z) => [x - s * .2, y > 1.47 ? .4 : y < .88 ? -.4 : 0, z], ao: (x, y) => .78 + .22 * sstep(1.0, 1.25, y) };
    m.loft(seg(EL1, 1.49).map(ring), { ...o, slot: S.CLOTH, capB: true });
    m.loft(seg(EL0, EL1).map(ring), { ...o, slot: S.RUBBER });
    m.loft(seg(.875, EL0).map(ring), { ...o, slot: S.CLOTH, capA: true });
  }
}
function suitLegs(m) {
  const L = m.lod, k = L === 0 ? 4 : L === 1 ? 2 : 0, aq = L === 2 ? 0 : 1;
  // trouser legs: thigh, the knee's bellows, shin and calf
  const nL = L === 0 ? 24 : L === 1 ? 14 : 8, LB = [1.035, .985, .93, .85, .79, .75, .65, .57, .52, .47, .4, .345, .31, .28, .24, .18, .13];
  for (const s of [-1, 1]) {
    const ring = y => Array.from({ length: nL }, (_, i) => legPt(s, i / nL * TAU, y, 0, aq));
    const all = L === 2 ? LB.filter((_, i) => i % 2 === 0).concat([KN0, KN1]).sort((a, b) => a - b) : rowsOf(LB, [[LQ0, LQ1, LQN, k], [CQ0, CQ1, CQN, k], [KN0, KN1, KNN, L === 0 ? 4 : 2]]);
    const seg = (lo, hi) => all.filter(y => y >= lo - 1e-6 && y <= hi + 1e-6);
    const o = { skin: legSkinO(s), crease: 180, out: (x, y, z) => [x - s * .1, y > .95 ? .3 : y < .14 ? -.3 : 0, z], ao: (x, y) => .68 + .32 * sstep(.68, .9, y) * (1 - .3 * sstep(.2, .1, y)) + .12 * sstep(.2, .55, y) };
    m.loft(seg(KN1, 1.035).map(ring), { ...o, slot: S.CLOTH, capB: true });
    m.loft(seg(KN0, KN1).map(ring), { ...o, slot: S.RUBBER });
    m.loft(seg(.13, KN0).map(ring), { ...o, slot: S.CLOTH, capA: true });
  }
}

// ---------------------------------------------------------------- the neck: a ribbed seal from inside the helmet down to the neck ring bearing,
// which flares out over the shoulders as one hard yoke (one piece: the seal and the yoke meet edge to edge on the bearing's inner lip)
const NK_E = .8, NK_Z = -.001;
/** A ring round the neck: radius R (x), R * .9 (z), the suit's own section. */
const nRing = (a, y, R) => [R * spw(Math.sin(a), NK_E), y, NK_Z - R * .9 * spw(Math.cos(a), NK_E)];
const BD = -.009;                      // the bearing seated low on the suit's neckline (the yoke stays close to the shoulders, under a rifle's stock)
const NS0 = 1.537 + BD, NS1 = 1.602;   // the seal, from the bearing's lip to inside the helmet
const NSR = y => .071 + .0042 * ribAt(y, NS0 + .002, 1.588, 5) - .006 * sstep(1.588, NS1, y);
const noNeck = w => { const o = []; let ne = 0; for (let i = 0; i < w.length; i += 2) if (w[i] === B.NEC) ne += w[i + 1]; else o.push(w[i], w[i + 1]); if (ne > 0) { let k = -1; for (let i = 0; i < o.length; i += 2) if (o[i] === B.CHE) k = i; if (k >= 0) o[k + 1] += ne; else o.push(B.CHE, ne); } return o; };
/** The yoke's weights: the suit's (the arm's share at the ends of the shoulder line), the neck's share given to the chest (a hard ring). */
const yokeSkin = (x, y) => noNeck(suitTorsoSkin(x, y));
/** The seal's weights: the chest at its foot, the head at its top, a smooth blend between (it bends as the head turns). The neck bone is left out:
 *  in the ragdoll it turns on its own, far from the chest and the head. */
const sealSkin = (x, y) => blend2(B.CHE, B.HEA, y, 1.568, .026);
function neckSeal(m) {
  const n = m.seg(40, 12), ys = []; const N = m.lod === 0 ? 34 : m.lod === 1 ? 14 : 5; for (let i = 0; i <= N; i++) ys.push(lerp(NS0, NS1, i / N));
  m.loft(ys.map(y => Array.from({ length: n }, (_, i) => nRing(i / n * TAU, y, NSR(y)))), { slot: S.RUBBER, skin: sealSkin, crease: 180, out: (x, y, z) => [x, 0, z - NK_Z], ao: (x, y) => .55 + .45 * sstep(1.6, 1.54, y) });
}
/** Yoke rows: t 0 at the bearing .. 1 at its edge on the torso; [y, R] on the bearing, then a flare that leaves it outward and lands on the torso. */
const BEARING = [[NS0 - BD, NSR(NS0)], [1.5385, .079], [1.5385, .088], [1.537, .0935], [1.533, .0958], [1.5275, .0962], [1.5245, .0948], [1.5215, .0962], [1.5155, .0962], [1.5115, .0952], [1.5085, .0925]].map(([y, r]) => [y + BD, r]);
const YK_OFF = .0062;
function yokePt(a, t) {
  if (t < 0) { const k = BEARING[Math.round((t + 1) * (BEARING.length - 1))]; return nRing(a, k[0], k[1]); }
  const P0 = nRing(a, 1.507 + BD, .0915), yE = yokeY(a), e = 1 - (1 - t) ** 1.7, y = lerp(1.507 + BD, yE, t ** 1.25), P1 = tPt0(a, yE, YK_OFF, 0);
  const P = [lerp(P0[0], P1[0], e), y, lerp(P0[2], P1[2], e)], Tq = tPt0(a, y, YK_OFF, 0);       // never under the torso's own offset surface
  const rp = Math.hypot(P[0], P[2] - NK_Z), rt = Math.hypot(Tq[0], Tq[2] - NK_Z);
  return rp < rt ? Tq : P;
}
function yoke(m) {
  const n = m.seg(64, 16), nf = m.lod === 0 ? 14 : m.lod === 1 ? 7 : 4, rows = [];
  const nb = BEARING.length - 1; if (m.lod === 2) rows.push(-1, -1 + 2 / nb, -1 + 4 / nb, -1 + 9 / nb, 0); else for (let i = 0; i <= nb; i++) rows.push(-1 + i / nb);
  for (let i = 1; i <= nf; i++) rows.push(i / nf);
  const ring = t => Array.from({ length: n }, (_, i) => yokePt(i / n * TAU, t));
  const R = rows.map(ring);
  // the edge rolls down onto the suit (a rounded lip, no paper edge)
  for (const [dy, off] of m.lod === 2 ? [[-.005, .0016]] : [[-.0026, .0054], [-.0044, .0036], [-.0054, .0014]]) R.push(Array.from({ length: n }, (_, i) => { const a = i / n * TAU; return tPt(a, yokeY(a) + dy, off, 0); }));
  m.loft(R, { slot: S.PLATE, skin: yokeSkin, crease: 70, out: (x, y, z) => [x, y > 1.53 ? .6 : .2, z - NK_Z], ao: (x, y) => .82 + .18 * sstep(1.4, 1.5, y) });
}

// ---------------------------------------------------------------- the chest plate, the chest control unit
const CR = .176;       // metres per radian of the torso at the chest (plates are drawn in metres)
const CP_OFF = .0088, CP_T = .0058;
const cMap = (u, v, h) => tPt(u / CR, v, CP_OFF + h, 0);
const cpTop = u => yokeY(u / CR) - .0062, cpBot = u => 1.214 + .036 * (u / .128) ** 2;
function cpOutline() {
  const o = [], N = 14;
  for (let i = 0; i <= N; i++) { const u = lerp(-.12, .12, i / N); o.push([u, cpBot(u)]); }
  o.push([.128, cpBot(.128) + .04], [.128, cpTop(.128) - .01]);
  for (let i = N; i >= 0; i--) { const u = lerp(-.118, .118, i / N); o.push([u, cpTop(u)]); }
  o.push([-.128, cpTop(-.128) - .01], [-.128, cpBot(-.128) + .04]);
  return o;
}
const CP_SKIN = suitTorsoSkin;       // the suit's own weights at every vertex: the plate follows the cloth under it (nothing passes through it)
const UNIT = { c: [0, 1.268], h: [.066, .043, .0125] };
const unitFront = () => tPt(0, UNIT.c[1], CP_OFF + CP_T + .0016 + 2 * UNIT.h[2], 0)[2];
function chest(m) {
  m.plate(cpOutline(), cMap, { t: CP_T, bevel: .0022, slot: S.PLATE, skin: CP_SKIN, round: m.keep(0) ? 1 : 0, inner: 2, dome: .0016, crease: 44 });
  const top = CP_T + .0016 + .0003, on = (u, v, h) => cMap(u, v, top + h);
  // the colourway's stripe under the upper edge, two raised ribs either side of the unit
  if (m.keep(1)) panel(m, (u, v, h) => on(u, v, h), -.1, .1, u => cpTop(u) - .019, u => cpTop(u) - .011, { t: .0012, nu: m.seg(20, 6), nv: 2, slot: S.ACCENT, skin: CP_SKIN, edge: .2, round: .3, crease: 50, noEdge: true, out: () => [0, 0, -1] });
  if (m.keep(1)) for (const s of [-1, 1]) {
    panel(m, on, s < 0 ? -.112 : .082, s < 0 ? -.082 : .112, 1.255, 1.335, { t: .002, nu: m.seg(5, 3), nv: m.seg(8, 3), slot: S.PLATE2, skin: CP_SKIN, edge: .2, round: .5, dome: .0008, crease: 50, out: () => [0, 0, -1] });
    // a purge valve on each rib: a bright collar, the body, a ribbed cap in the colourway's colour
    const p = on(s * .097, 1.302, .002 + .0008 - .0004), q = on(s * .097, 1.302, .03), d = sub(q, p), M = faceTo(p, d);
    m.revolve([[.0001, .0042], [.0074, .0042], [.0088, .0028], [.0092, 0], [.0094, -.001]], { sides: m.seg(18, 8), slot: S.METAL, skin: CP_SKIN, m: M, crease: 50 });
    m.revolve([[.0062, .0041], [.0063, .0092]], { sides: m.seg(14, 6), slot: S.PLATE2, skin: CP_SKIN, m: M, crease: 50 });
    m.revolve(m.keep(0) ? [[.0066, .009], [.0071, .0093], [.0071, .0132], [.0064, .0139], [.0001, .014]] : [[.0068, .009], [.0068, .0136], [.0001, .014]], { sides: m.seg(16, 6), slot: S.ACCENT, skin: CP_SKIN, m: M, crease: 50 });
  }
  // the chest control unit: a rounded housing, a raised bezel on its face
  const [cx, cy] = UNIT.c, zF = unitFront(), zc = zF + UNIT.h[2] - .0008, uw = suitTorsoSkin;
  sqBlockLocal(m, [cx, cy, zc], UNIT.h, { p: 4.5, nu: m.seg(24, 10), nv: m.seg(12, 6), slot: S.PLATE2, skin: uw, bulge: -.0 });
  if (m.keep(1)) { const fm = planeMap([0, 0, zF - .0008 - .0002], [1, 0, 0], [0, 1, 0], -1);
    m.plate([[-.056, 1.233], [.056, 1.233], [.06, 1.238], [.06, 1.298], [.056, 1.303], [-.056, 1.303], [-.06, 1.298], [-.06, 1.238]], fm, { t: .0018, bevel: .0008, slot: S.PLATE, skin: uw, round: 0, inner: 1, crease: 50 });
    // the dark recess of the panel, the two dial wells
    m.plate([[-.051, 1.239], [.051, 1.239], [.054, 1.243], [.054, 1.293], [.051, 1.297], [-.051, 1.297], [-.054, 1.293], [-.054, 1.243]], (u, v, h) => fm(u, v, .0018 + .0003 + h), { t: .0006, bevel: .0002, slot: S.RUBBER, skin: uw, round: 0, inner: 0, crease: 50, noEdge: true });
  }
}
/** sqBlock of outfit-prestige-lib.js with a dome on its back face turned toward -Z (a housing on the chest): copied so the unit's face is flat. */
function sqBlockLocal(m, c, h, o = {}) {
  const e = 2 / (o.p ?? 4), nu = o.nu ?? 16, nv = o.nv ?? 10, V = [], F = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i < nu; i++) {
    const th = -Math.PI / 2 + Math.PI * j / nv, ph = TAU * i / nu, ct = Math.cos(th);
    V.push([c[0] + h[0] * spw(ct, e) * spw(Math.cos(ph), e), c[1] + h[1] * spw(Math.sin(th), e), c[2] + h[2] * spw(ct, e) * spw(Math.sin(ph), e)]);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * nu + i, b = j * nu + (i + 1) % nu, cc = a + nu, d = b + nu; F.push(a, b, cc, b, d, cc); }
  return m.surf(V, F, { slot: o.slot ?? S.PLATE2, skin: o.skin ?? 0, crease: o.crease ?? 60, out: c, ao: o.ao ?? 1 });
}

// ---------------------------------------------------------------- the hoses: from the chest unit up into the yoke's front, from the yoke's back
// into the pack's top (they run inside the hard yoke over the shoulders: nothing lies on the shoulder where a rifle's stock rests)
const HOSE_R = .0084;
/** A point on the chest, (x, y), lifted `lift` m over the suit's base surface. */
const onBody = (x, y, back, lift) => tPt(aAtX(x, y, lift, back), y, lift, 0);
/** The yoke's surface at (x, y), front or back, and its outward normal there. */
function yokeAt(x, y, back) {
  const a = aAtX(x, y, YK_OFF, back), tt = a2 => clamp((1.507 + BD - y) / (1.507 + BD - yokeY(a2)), 0, 1) ** .8, t = tt(a), p = yokePt(a, t);
  const pa = yokePt(a + .01, t), pt = yokePt(a, Math.min(1, t + .02)), n = norm(cross(sub(pa, p), sub(pt, p)));
  const o = [p[0], .25, p[2] - NK_Z]; return { p, n: n[0] * o[0] + n[1] * o[1] + n[2] * o[2] < 0 ? [-n[0], -n[1], -n[2]] : n };
}
/** The four hose ports: on the yoke's front and back (an elbow fitting turned down along the body), on the pack's top. */
const PORT = s => {
  const f = yokeAt(s * .074, 1.43, false), b = yokeAt(s * .086, 1.452, true), down = [0, -1, 0];
  const fd = norm([f.n[0] * .75 + down[0] * .66, f.n[1] * .75 + down[1] * .66, f.n[2] * .75 + down[2] * .66]), bd = norm([b.n[0] * .7 + down[0] * .72, b.n[1] * .7 + down[1] * .72, b.n[2] * .7 + down[2] * .72]);
  const pk = pkP(s * .36, .99, .05);
  return { f: f.p, fd, b: b.p, bd, pk };
};
const along = (p, d, k) => [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k];
function hosePaths(s) {
  const zF = unitFront(), P = PORT(s);
  const front = [[s * .044, 1.306, zF + .011], [s * .046, 1.322, zF + .005], onBody(s * .05, 1.35, false, .0272), onBody(s * .058, 1.378, false, .0285), along(P.f, P.fd, .032), along(P.f, P.fd, .011)];
  const back = [along(P.b, P.bd, .011), along(P.b, P.bd, .026), [P.pk[0] * 1.02, P.pk[1] + .016, P.pk[2] + .002], [P.pk[0], P.pk[1] + .004, P.pk[2]]];
  return { front, back, P };
}
/** An elbow fitting at p along d: a boss seated in the surface, a bright collar, the hose goes in. */
function fitting(m, p, d, skin, big) {
  const M = faceTo(p, d), k = big ? 1.15 : 1;
  m.revolve([[.0128 * k, -.004], [.0134 * k, -.0005], [.0126 * k, .0022], [.0112, .0034], [.0104, .0034]], { sides: m.seg(16, 8), slot: S.PLATE2, skin, m: M, crease: 50 });
  if (m.keep(1)) m.revolve([[.0104, .0034], [.0113, .0042], [.0113, .0108], [.0104, .0118], [.0094, .0118]], { sides: m.seg(14, 8), slot: S.METAL, skin, m: M, crease: 50 });
}
function hoses(m) {
  for (const s of [-1, 1]) {
    const { front, back, P } = hosePaths(s), o = { slot: S.RUBBER, skin: yokeSkin, sides: m.seg(10, 5), ribDepth: .16, cap: false, crease: 75 };
    m.tube(front, HOSE_R, { ...o, n: m.seg(26, 8), ribs: 18 });
    m.tube(back, HOSE_R, { ...o, n: m.seg(12, 4), ribs: 7 });
    fitting(m, P.f, P.fd, yokeSkin, true); fitting(m, P.b, P.bd, yokeSkin, true); fitting(m, P.pk, [0, 1, 0], PK_SKIN, false);
    // the unit's own inlet collar
    if (m.keep(1)) m.revolve([[.0098, -.002], [.0112, 0], [.0112, .009], [.0102, .011], [.0094, .011]], { sides: 12, slot: S.METAL, skin: yokeSkin, m: faceTo(front[0], sub(front[1], front[0])), crease: 50 });
  }
}

// ---------------------------------------------------------------- the life-support pack: a slim curved shell close to the back, four thrusters
const PK = { yc: 1.272, H: .292, W: .246, D: .054, gap: .0135 };
/** z of the back of the suit at (x, y) (superellipse of the torso, quilting margin included). */
const backZ = (x, y) => { const r = tRow(y), d = 1 + torsoAnat(Math.PI, y) + .006, rx = r[1] * d, u = clamp(Math.abs(x) / rx, 0, .999); return r[3] + r[2] * d * (1 - u ** 2.5) ** .4; };
/** Unit superquadric (x0, y0, z0) of the pack mapped onto the back: x0 across, y0 up, z0 -1 against the back .. +1 its outer face. */
const pkP = (x0, y0, z0) => { const X = x0 * PK.W / 2 * (1 - .07 * y0), Y = PK.yc + y0 * PK.H / 2, D = PK.D * (1 - .32 * x0 * x0) * (1 - .12 * Math.max(0, y0)); return [X, Y, backZ(X, Y) + PK.gap + (z0 + 1) / 2 * D]; };
/** On the outer face: X, Y in metres, h over it. */
const pkFace = (X, Y, h) => { const x0 = X / (PK.W / 2), y0 = (Y - PK.yc) / (PK.H / 2), D = PK.D * (1 - .32 * x0 * x0) * (1 - .12 * Math.max(0, y0)); return [X, Y, backZ(X, Y) + PK.gap + D + h]; };
const PK_SKIN = suitTorsoSkin;       // the back's own weights: the pack stays on the back when the spine bends and twists
function pack(m) {
  const e = .5, nu = m.seg(40, 12), nv = m.seg(20, 8), V = [], F = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i < nu; i++) {
    const th = -Math.PI / 2 + Math.PI * j / nv, ph = TAU * i / nu, ct = Math.cos(th);
    V.push(pkP(spw(ct, e) * spw(Math.cos(ph), e), spw(Math.sin(th), e), spw(ct, e) * spw(Math.sin(ph), e)));
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * nu + i, b = j * nu + (i + 1) % nu, c = a + nu, d = b + nu; F.push(a, b, c, b, d, c); }
  m.surf(V, F, { slot: S.PLATE, skin: PK_SKIN, crease: 60, out: [0, PK.yc, .17], ao: (x, y, z) => .7 + .3 * sstep(.15, .2, z) });
  // the raised spine panel and the side panels (the colourway's stripe on each)
  panel(m, (u, v, h) => pkFace(u, v, .0004 + h), -.034, .034, 1.15, 1.395, { t: .0034, nu: m.seg(6, 3), nv: m.seg(14, 4), slot: S.PLATE2, skin: PK_SKIN, edge: .15, round: .55, dome: .0012, crease: 46, out: () => [0, 0, 1] });
  if (m.keep(1)) for (const s of [-1, 1]) {
    panel(m, (u, v, h) => pkFace(u, v, .0004 + h), s < 0 ? -.098 : .072, s < 0 ? -.072 : .098, 1.17, 1.37, { t: .0022, nu: m.seg(5, 3), nv: m.seg(12, 4), slot: S.PLATE2, skin: PK_SKIN, edge: .18, round: .5, crease: 50, out: () => [0, 0, 1] });
    panel(m, (u, v, h) => pkFace(u, v, .0004 + .0022 + .0003 + h), s < 0 ? -.091 : .083, s < 0 ? -.083 : .091, 1.19, 1.35, { t: .0008, nu: 2, nv: m.seg(10, 3), slot: S.GLOW, skin: PK_SKIN, edge: .2, round: .3, crease: 50, noEdge: true, out: () => [0, 0, 1] });
  }
  // the top: a low carry handle, two hose ports
  if (m.keep(1)) { const a = pkP(-.32, .93, .35), b = pkP(.32, .93, .35); m.tube([a, [a[0] * .6, a[1] + .016, a[2] + .004], [0, a[1] + .02, a[2] + .005], [b[0] * .6, b[1] + .016, b[2] + .004], b], .0042, { slot: S.RUBBER, skin: PK_SKIN, sides: 6, n: m.seg(14, 6), cap: true }); }
  // a small lit indicator under the spine panel
  { const p = pkFace(0, 1.138, .0004); m.revolve([[.0001, .0028], [.0046, .0026], [.0058, .0012], [.0062, -.001]], { sides: m.seg(12, 6), slot: S.METAL, skin: PK_SKIN, m: faceTo(p, [0, 0, 1]), crease: 50 });
    m.revolve([[.0001, .0034], [.0034, .003], [.004, .0024]], { sides: m.seg(10, 5), slot: S.GLOW, skin: PK_SKIN, m: faceTo(p, [0, 0, 1]), crease: 50 }); }
}
/** The four manoeuvring thrusters: a boss on each corner of the pack, a gimbal ring, the bell (dark inside), a lit ring in its lip. */
const THR = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sy]) => { const p = pkP(sx * .86, sy * .8, .25), d = norm([sx * .62, sy * .42, .66]); return { p, d }; });
function thrusters(m) {
  for (const { p, d } of THR) {
    const M = faceTo(p, d).multiply(T(0, 0, 0, 0, 0, 0, 1.2, 1.2, 1.2));
    m.revolve([[.0125, -.012], [.0128, -.004], [.0118, .002], [.0098, .004], [.0085, .004]], { sides: m.seg(16, 6), slot: S.PLATE2, skin: PK_SKIN, m: M, crease: 50, capA: true });
    if (m.keep(1)) m.revolve([[.0098, .0035], [.0108, .0045], [.0108, .0068], [.0098, .0078]], { sides: m.seg(16, 6), slot: S.METAL, skin: PK_SKIN, m: M, crease: 50 });
    // the bell: outer wall, lip, inner wall (one surface)
    const ns = m.seg(18, 6);
    if (m.lod === 2) m.revolve([[.0062, .006], [.0142, .0262], [.0136, .029]], { sides: ns, slot: S.RUBBER, skin: PK_SKIN, m: M, crease: 60 });
    else { m.revolve([[.0062, .006], [.0074, .0075], [.0112, .0172]], { sides: ns, slot: S.RUBBER, skin: PK_SKIN, m: M, crease: 60 });       // a dark heat-resistant bell
      m.revolve([[.0112, .0172], [.0122, .0198], [.0138, .0244]], { sides: ns, slot: S.GLOW, skin: PK_SKIN, m: M, crease: 60 });       // its flared collar lit
      m.revolve([[.0138, .0244], [.0142, .0262], [.0146, .0282], [.0136, .029]], { sides: ns, slot: S.METAL, skin: PK_SKIN, m: M, crease: 60 }); }       // its bright lip
    // inside: a dark throat, the lit ring just inside the lip
    m.revolve([[.0136, .029], [.0128, .027]], { sides: ns, slot: S.RUBBER, skin: PK_SKIN, m: M, crease: 70 });
    m.revolve([[.0128, .027], [.0119, .0236]], { sides: ns, slot: S.GLOW, skin: PK_SKIN, m: M, crease: 70 });
    m.revolve(m.lod === 2 ? [[.0119, .0236], [.0042, .0094]] : [[.0119, .0236], [.0104, .0196], [.0066, .0098], [.0042, .0094]], { sides: ns, slot: S.RUBBER, skin: PK_SKIN, m: M, crease: 60 });
  }
}

// ---------------------------------------------------------------- the waist bearing ring (on the hips)
const WR = [.172, .127, .124];
const wR = (a, y, off) => { const s = Math.sin(a), c = Math.cos(a); return [(WR[0] + off) * spw(s, .83), y, .004 - (c > 0 ? WR[1] : WR[2]) * spw(c, .83) - off * spw(c, .83)]; };
const WR_SKIN = suitTorsoSkin;       // the suit's weights: the ring rides on the cloth of the waist
/** A tether ring at the hip, flat on the waist ring: a base plate, a D-shaped loop lying on it (it does not hang). */
function dRing(m, a) {
  const on = (u, y, h) => wR(u, y, .0084 + h), sk = WR_SKIN;
  panel(m, on, a - .055, a + .055, 1.02, 1.056, { t: .0034, nu: m.seg(5, 3), nv: m.seg(4, 2), slot: S.PLATE, skin: sk, edge: .2, round: .5, dome: .0006, crease: 46, out: (x, y, z) => [x, 0, z - .004] });
  if (m.keep(1)) { const loop = []; for (let i = 0; i <= 14; i++) { const t = i / 14, ang = Math.PI * t; loop.push(on(a + .036 * Math.cos(ang), 1.038 - .022 * Math.sin(ang), .0034 + .0006 + .0016)); }
    loop.push(loop[0]); m.tube(loop, .0016, { slot: S.METAL, skin: sk, sides: 6, n: m.seg(24, 10), cap: false, crease: 70 }); }
}
function waist(m) {
  const n = m.seg(64, 16), P = [[1.062, -.006], [1.0605, .0042], [1.057, .0072], [1.051, .0078], [1.0475, .0072], [1.0445, .0078], [1.026, .0084], [1.0165, .0078], [1.0135, .0064], [1.0125, .0026]];
  m.loft((m.lod === 2 ? [P[0], P[3], P[6], P[9]] : P).map(([y, off]) => Array.from({ length: n }, (_, i) => wR(i / n * TAU, y, off))), { slot: S.PLATE2, skin: WR_SKIN, crease: m.keep(0) ? 40 : 70, out: (x, y, z) => [x, 0, z - .004], ao: .92 });
  // latches at the sides and the front: small blocks with the colourway's tab
  for (const a of [-1.02, 1.02]) dRing(m, a);
  if (m.keep(1)) for (const a of [-1.55, 1.55, -.42, .42]) {
    const u0 = a - .07, u1 = a + .07;
    panel(m, (u, y, h) => wR(u, y, .0084 + h), u0, u1, 1.018, 1.056, { t: .0042, nu: m.seg(5, 3), nv: m.seg(4, 2), slot: S.PLATE, skin: WR_SKIN, edge: .2, round: .5, dome: .0008, crease: 46, out: (x, y, z) => [x, 0, z - .004] });
    { const p = wR(a, 1.037, .0084 + .0042 + .0008), n = norm(sub(wR(a, 1.037, .03), p));
      m.revolve([[.0001, .0016], [.0034, .0014], [.0046, .0006], [.0048, -.0004]], { sides: m.seg(14, 8), slot: S.ACCENT, skin: WR_SKIN, m: faceTo(p, n), crease: 50 }); }
  }
}

// ---------------------------------------------------------------- shoulders, forearm shells, gauntlet cuffs
/** The shoulder bearing's dome over the deltoid (as the other Prestige shoulder guards: the arm's weights, the top shared with the chest). */
const shCap = s => (u, v, h) => { const R = .088 + h, c = Math.cos(v), fl = 1 - .08 * sstep(.4, 1, v); return [s * (.2 + R * fl * Math.cos(u) * c + .004), 1.432 + R * Math.sin(v) * .96, R * 1.06 * Math.sin(u) * c]; };
const SH_OFF = .0112;
const FS_OFF = .0052;
/** A slot outline with round ends, from y0 to y1, half-width r (counter-clockwise). */
const capsule = (cx, y0, y1, r, n) => { const P = []; for (let i = 0; i <= n; i++) { const a = Math.PI + Math.PI * i / n; P.push([cx + r * Math.cos(a), y0 + r + r * Math.sin(a)]); } for (let i = 0; i <= n; i++) { const a = Math.PI * i / n; P.push([cx + r * Math.cos(a), y1 - r + r * Math.sin(a)]); } return P; };
function arms(m) {
  for (const s of [-1, 1]) {
    const cap = shCap(s), ask = armSkin(s), F = s < 0 ? B.FAL : B.FAR;
    // the dome: from the front of the shoulder over the deltoid to its back, down its outer face
    panel(m, (u, v, h) => cap(u, v, SH_OFF + h), -1.12, 1.12, v => -.56 + .2 * (v / 1.12) ** 2, v => 1.1 - .18 * (v / 1.12) ** 2, { t: .005, nu: m.seg(18, 6), nv: m.seg(14, 5), slot: S.PLATE, skin: ask, edge: .07, round: .55, dome: .0015, crease: 40, out: () => [s, .2, 0] });
    // the colourway's double stripe swept back across the shell, from the front low to the back high (no ring, no hub: a plate, not a disc)
    { const lo = u => -.56 + .2 * (u / 1.12) ** 2, hi = u => 1.1 - .18 * (u / 1.12) ** 2;
      const onShell = (u, v, h) => cap(u, v, SH_OFF + .005 + .0015 * Math.sin(Math.PI * (u + 1.12) / 2.24) * Math.sin(Math.PI * (v - lo(u)) / (hi(u) - lo(u))) + h);
      const A0 = [-.86, -.08], A1 = [.8, .82], d = norm([A1[0] - A0[0], A1[1] - A0[1], 0]), q = [-d[1], d[0]];
      const band = (o0, o1, slot, n) => m.grid(1, n, (w, t) => { const o = lerp(o0, o1, w); return onShell(lerp(A0[0], A1[0], t) + q[0] * o, lerp(A0[1], A1[1], t) + q[1] * o, .0004); }, { slot, skin: ask, crease: 180, noEdge: true, out: () => [s, .2, 0] });
      band(-.055, .055, S.ACCENT, m.seg(24, 8)); if (m.keep(1)) band(.1, .128, S.ACCENT, m.seg(24, 8));
      // a lower lame stepped over the dome's edge, in the second composite
      panel(m, (u, v, h) => onShell(u, v, h), -1.02, 1.02, u => lo(u) + .012, u => lo(u) + .25, { t: .003, nu: m.seg(16, 6), nv: m.seg(4, 2), slot: S.PLATE2, skin: ask, edge: .15, round: .3, dome: .0006, crease: 40, out: () => [s, .2, 0] }); }
    // the forearm shell: one hard piece over the outer side, open on the palm side; a lit status strip in a dark slot
    const fs = (u, y, h) => armPt(s, u, y, FS_OFF + h, 0), uc = s * Math.PI / 2, out = (px, py, pz) => [px - armCx(s, py), 0, pz];
    panel(m, fs, uc - 1.95, uc + 1.95, .938, 1.083, { t: .0046, nu: m.seg(20, 6), nv: m.seg(8, 3), slot: S.PLATE, skin: F, out, edge: .09, round: .3, dome: .0014, crease: 38 });
    if (m.keep(1)) { const top = .0046 + .0014 + .0003, sm = (x, y, h) => fs(uc - s * .62 + x / .052, y, top + h);
      m.plate(capsule(0, .996, 1.048, .0052, 6), sm, { t: .0012, bevel: .0004, slot: S.RUBBER, skin: F, round: 0, inner: 1, crease: 50 });
      m.plate(capsule(0, 1.0005, 1.0435, .0024, 5), (x, y, h) => sm(x, y, .0012 + .0002 + h), { t: .0006, bevel: .0002, slot: S.GLOW, skin: F, round: 0, inner: 0, crease: 50, noEdge: true });
      // a raised rib along the shell's back edge
      panel(m, (u, y, h) => fs(u, y, .0046 + .0014 * .5 + h), uc + s * 1.2 - .07, uc + s * 1.2 + .07, .95, 1.07, { t: .0018, nu: 3, nv: m.seg(8, 3), slot: S.PLATE2, skin: F, out, edge: .2, round: .5, crease: 50 });
    }
    // the gauntlet's cuff: on the forearm, above the wrist's bend (.883 .. .907), flared over the glove's cuff, its lip just under the shell; the
    // colourway's band is a part of its wall
    const cm = T(s * .2, .885, 0, 0, 0, 0, 1, 1, 1.04), CUF = [[.0535, .9042], [.0552, .904], [.0566, .9078], [.0576, .915], [.0584, .919], [.0593, .9235], [.0609, .93], [.0615, .9345], [.0607, .9374], [.0581, .9382], [.0547, .9363]].map(([r, y]) => [r, y - .885]);
    const co = { sides: m.seg(20, 8), skin: F, m: cm, crease: 55 };
    if (m.keep(1)) { m.revolve(CUF.slice(0, 4), { ...co, slot: S.PLATE2 }); m.revolve(CUF.slice(3, 6), { ...co, slot: S.ACCENT }); m.revolve(CUF.slice(5), { ...co, slot: S.PLATE2 }); }
    else m.revolve(CUF, { ...co, slot: S.PLATE2 });
  }
}

// ---------------------------------------------------------------- legs: shin shells, ankle bearings, thick ribbed soles
const SS_OFF = .0058;
const FOOT = [[.09, .018, .018, .062, .024], [.084, .032, .031, .108, .022], [.06, .043, .041, .138, .021], [.025, .047, .044, .15, .021], [-.015, .048, .043, .138, .023], [-.055, .05, .042, .11, .025], [-.095, .053, .045, .086, .023], [-.13, .053, .047, .07, .022], [-.158, .048, .044, .06, .023], [-.178, .04, .037, .05, .025], [-.192, .026, .024, .038, .028], [-.199, .01, .01, .027, .031]];
const soleY = z => .006 * sstep(.03, .005, z) * sstep(-.085, -.05, z) + .014 * sstep(-.135, -.2, z);
/** Closed outline of the boot's last at its base (outfit-kit.js footOutline), resampled to n points. */
function footOutline(s, off, n) {
  const pts = [...FOOT.map(r => [s * (r[1] + off), r[0]]), ...FOOT.map(r => [-s * (r[2] + off), r[0]]).reverse()], seg = [];
  let L = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], d = Math.hypot(b[0] - a[0], b[1] - a[1]); seg.push(d); L += d; }
  const out = []; let i = 0, acc = 0;
  for (let k = 0; k < n; k++) { const want = k / n * L; while (acc + seg[i] < want) { acc += seg[i]; i = (i + 1) % pts.length; } const t = (want - acc) / seg[i], a = pts[i], b = pts[(i + 1) % pts.length]; out.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t)]); }
  return out;
}
/** The outline offset along its own normal (the kit's offsets widen it in x only: the toe and the heel would stay on the last's ends). */
function footRing(s, off, n) {
  const P = footOutline(s, 0, n), c = P.reduce((q, p) => [q[0] + p[0] / n, q[1] + p[1] / n], [0, 0]);
  return P.map((p, i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n]; let nx = b[1] - a[1], nz = -(b[0] - a[0]); const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; if (nx * (p[0] - c[0]) + nz * (p[1] - c[1]) < 0) { nx = -nx; nz = -nz; } return [p[0] + nx * off, p[1] + nz * off]; });
}
/** The thigh pocket of leg s: its surface, its face (the panel's own dome), its extent. */
function pocketOf(s) {
  const lk = legSkinO(s), POF = .0046, PT = .0046, PD = .0022, pk = (u, y, h) => legPt(s, u, y, POF + h, 0), u0 = s < 0 ? -(Math.PI / 2 + .8) : Math.PI / 2 + .2, u1 = s < 0 ? -(Math.PI / 2 + .2) : Math.PI / 2 + .8, Y0 = .68, Y1 = .8;
  const face = (u, y, h) => pk(u, y, PT + PD * Math.sin(Math.PI * (u - u0) / (u1 - u0)) * Math.sin(Math.PI * (y - Y0) / (Y1 - Y0)) + h);
  return { lk, pk, face, u0, u1, Y0, Y1, PT, PD };
}
function legs(m) {
  for (const s of [-1, 1]) {
    const SH = s < 0 ? B.SHL : B.SHR, FO = s < 0 ? B.FOL : B.FOR, x = s * .1, out = (px, py, pz) => [px - x, 0, pz];
    // shin shell: a hard shell over the front of the shin, a raised keel, the colourway's stripe down it
    const ss = (u, y, h) => legPt(s, u, y, SS_OFF + h, 0);
    panel(m, ss, -1.32, 1.32, .292, u => .436 - .016 * (u / 1.32) ** 2, { t: .0052, nu: m.seg(16, 6), nv: m.seg(8, 3), slot: S.PLATE, skin: SH, out, edge: .1, round: .5, dome: .0016, crease: 36 });
    if (m.keep(1)) { const top = .0052 + .0016 + .0002;
      panel(m, (u, y, h) => ss(u, y, top + h), -.1, .1, .31, .418, { t: .0022, nu: 3, nv: m.seg(8, 3), slot: S.PLATE2, skin: SH, out, edge: .2, round: .5, dome: .0008, crease: 50 });
      for (const k of [-1, 1]) panel(m, (u, y, h) => ss(u, y, top - .0006 + h), k * .2 - .028, k * .2 + .028, .318, .41, { t: .0008, nu: 2, nv: m.seg(6, 3), slot: S.ACCENT, skin: SH, out, edge: .2, round: .3, crease: 50, noEdge: true }); }
    // a bellows pocket on the outer back of the thigh (a tool holster on the right): the suit's cloth, a flap, two snaps, the colourway's pull tab
    if (m.keep(1)) {
      const { lk, pk, face, u0, u1, Y0, Y1, PT, PD } = pocketOf(s);
      panel(m, pk, u0, u1, Y0, Y1, { t: PT, nu: m.seg(10, 4), nv: m.seg(10, 4), slot: S.CLOTH, skin: lk, out, edge: .14, round: .4, dome: PD, crease: 46, skirt: .0042 });
      // on the pocket's face (its own dome): the flap, two snaps, the colourway's pull tab
      panel(m, (u, y, h) => face(u, y, .0003 + h), u0 + .1, u1 - .1, .741, .7705, { t: .0022, nu: m.seg(10, 4), nv: m.seg(4, 2), slot: S.CLOTH, skin: lk, out, edge: .2, round: .3, dome: .0005, crease: 46, skirt: .0012 });
      const um = (u0 + u1) / 2;
      panel(m, (u, y, h) => face(u, y, .0003 + h), um - .06, um + .06, .728, .743, { t: .0012, nu: 3, nv: 2, slot: S.ACCENT, skin: lk, out, edge: .2, round: .92, crease: 50, skirt: .001 });
      for (const k of [-1, 1]) { const uu = um + k * .19, p = face(uu, .7555, .0003 + .0022 + .0004), q = face(uu, .7555, .03); m.revolve([[.0001, .0021], [.0028, .0019], [.0039, .0009], [.0041, -.0008]], { sides: m.seg(12, 6), slot: S.METAL, skin: lk, m: faceTo(p, sub(q, p)), crease: 50 }); }
      // the right one holds a tool: its rubber grip out of the top, a bright end cap
      if (s > 0) { const g0 = face(um + .12, .785, -.003), g1 = pk(um + .14, .812, .0085), g2 = pk(um + .15, .834, .0085);
        m.tube([g0, g1, g2], .0056, { slot: S.RUBBER, skin: lk, sides: m.seg(8, 5), n: m.seg(8, 4), cap: false });
        const d = norm(sub(g2, g1)); m.revolve([[.0058, -.001], [.0064, .0008], [.0062, .0042], [.0046, .0058], [.0001, .006]], { sides: m.seg(10, 6), slot: S.METAL, skin: lk, m: faceTo(g2, d), crease: 50 }); }
    }
    // the ankle bearing over the boot's top
    m.revolve([[.0712, .284], [.0752, .2805], [.0762, .272], [.0752, .2635], [.0762, .2555], [.0752, .2475], [.0712, .2435]], { sides: m.seg(20, 8), slot: S.PLATE2, skin: SH, m: T(x, 0, .006, 0, 0, 0, 1, 1, 1.1), crease: 50 });
    // the thick ribbed sole: a wall round the base of the boot over the kit's sole, rand and welt, rolled in at the top
    const K = m.lod === 0 ? 52 : m.lod === 1 ? 26 : 13, rings = [[-.0012, .0098, 1], [.0035, .0104, 1], [.024, .0104, 1], [.0275, .0097, 0], [.0292, .0079, 0], [.0296, .006, 0], [.0284, .0046, 0]];
    const ol = rings.map(([, off]) => footRing(s, off, K));
    m.grid(K, rings.length - 1, (u, v) => { const j = Math.round(v * (rings.length - 1)), i = Math.round(u * K) % K, [dy, , rib] = rings[j], p = ol[j][i], g = rib && m.lod === 0 && i % 2 ? .985 : 1, c = [x, -.05]; return [x + (p[0]) * g, soleY(p[1]) + dy, c[1] + (p[1] - c[1]) * (rib && m.lod === 0 && i % 2 ? .992 : 1)]; }, { wrapU: true, slot: S.PLATE2, skin: FO, crease: 50, out: (px, py, pz) => [px - x, .1, pz + .05] });
    void FO;
  }
}

// ---------------------------------------------------------------- the helmet: a fitted shell on the shared head, closed onto a rim under the jaw
const HEA = B.HEA, S1 = HEAD_SHAPES[1];
/** The face's relief under a hard shell: the broad face's relief (outfit-kit.js faceRelief) taken at its highest over a window and smoothed: the
 *  shell passes over brow, cheeks, lips and chin in one smooth curve (no dip at the eyes, no lump on the visor). Built once, at the first build step that needs it (a 72 x 48 table). */
let RELIEF_T = null;
const RELIEF = (lon, lat) => (RELIEF_T || (RELIEF_T = reliefTable()))(lon, lat);
function reliefTable() {
  const NU = 72, NV = 48, L0 = -1.5, L1 = 1.62, at = (i, j) => [i / NU * TAU - Math.PI, lerp(L0, L1, j / (NV - 1))];
  let R = new Float32Array(NU * NV); for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const [lo, la] = at(i, j); R[j * NU + i] = faceRelief(lo, la, S1); }
  const pass = (src, ri, rj, f) => { const o = new Float32Array(NU * NV); for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { let v = f === 'max' ? -1 : 0, n = 0; for (let b = -rj; b <= rj; b++) { const jj = Math.min(NV - 1, Math.max(0, j + b)); for (let a = -ri; a <= ri; a++) { const x = src[jj * NU + (i + a + NU) % NU]; if (f === 'max') v = Math.max(v, x); else { v += x; n++; } } } o[j * NU + i] = f === 'max' ? v : v / n; } return o; };
  R = pass(R, 3, 3, 'max'); for (let k = 0; k < 3; k++) R = pass(R, 2, 2, 'avg');
  return (lon, lat) => { const u = (wrapA(lon) + Math.PI) / TAU * NU, v = clamp((lat - L0) / (L1 - L0) * (NV - 1), 0, NV - 1.001), i0 = Math.floor(u), j0 = Math.floor(v), fu = u - i0, fv = v - j0, a = (i0 % NU + NU) % NU, b = (a + 1) % NU;
    return lerp(lerp(R[j0 * NU + a], R[j0 * NU + b], fu), lerp(R[(j0 + 1) * NU + a], R[(j0 + 1) * NU + b], fu), fv); };
}
/** Standoff of the shell over the broad skull: 1.5 cm on the sides and the back, 1.75 cm over the crown, a little more over the brow. */
const hOff = (lon, lat) => .015 - .0042 * sstep(1.06, 1.62, Math.abs(wrapA(lon))) * (1 - .6 * sstep(.6, 1.2, lat)) + .0025 * sstep(.45, 1.25, lat) + .001 * Math.max(0, Math.cos(lon)) * sstep(.5, .05, lat);
const gq = (v, c, w) => Math.exp(-(((v - c) / w) ** 2));
/** The shell's surface: outfit-kit.js headSurf (broad face) with the smoothed relief and no nose, off m over it. */
function hSk(lon, lat, off = 0) {
  const al = Math.abs(lon), c = Math.cos(lat), sl = Math.sin(lat), jaw = lerp(1, S1.jaw, sstep(-.2, -1.0, lat)) * (1 - .07 * gq(lat, .45, .3) * gq(al, 1.3, .4)), rel = RELIEF(lon, lat), o = hOff(lon, lat) + off;
  return [HEAD_C[0] + (HEAD_R[0] * jaw + o + rel) * Math.sin(lon) * c, HEAD_C[1] + (HEAD_R[1] + o + rel * .5) * sl, HEAD_C[2] - (HEAD_R[2] + o + rel) * Math.cos(lon) * c];
}
const RIM_Y = lon => lerp(1.563, 1.581, sstep(.6, 2.6, Math.abs(lon)));
const rimPt = (lon, off = 0) => { const c = Math.cos(lon), s = Math.sin(lon), rz = c > 0 ? .1 : .088; return [(.086 + off) * spw(s, .9), RIM_Y(lon), -.012 - (rz + off) * spw(c, .9)]; };
const JAW = lon => lerp(-.6, -.42, sstep(.9, 2.6, Math.abs(lon)));
const VJ = .2;
/** The shell at (lon, v): v 0 on the rim .. VJ at the jaw line (a ruled band closing under the chin) .. 1 at the crown. */
function hP(lon, v, off = 0) {
  if (v >= VJ) return hSk(lon, lerp(JAW(lon), Math.PI / 2, (v - VJ) / (1 - VJ)), off);
  const t = v / VJ, e = t * t * (3 - 2 * t), R = rimPt(lon, off), J = hSk(lon, JAW(lon), off);
  return [lerp(R[0], J[0], e), lerp(R[1], J[1], t), lerp(R[2], J[2], e)];
}
/** Normal of the skull part of the shell at (lon, lat), outward; hm: a point at (lon, lat) h m over the shell along it. */
const hN = (lon, lat) => { const p = hSk(lon, lat), a = hSk(lon + .002, lat), b = hSk(lon, lat + .002), n = norm(cross(sub(a, p), sub(b, p))), o = outHead(...p); return n[0] * o[0] + n[1] * o[1] + n[2] * o[2] < 0 ? [-n[0], -n[1], -n[2]] : n; };
const hm = (lon, lat, h) => { const p = hSk(lon, lat), n = hN(lon, lat); return [p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h]; };
/** A point over the crown along the midline: d m to his right, th from the brow (0) over the top (PI/2) to the nape (PI). */
const sag = (d, th) => { const R0 = .105, dir = norm([d / R0, Math.sin(th), -Math.cos(th)]); return [Math.atan2(dir[0], -dir[2]), Math.asin(dir[1])]; };
// the visor's window: lon +-VLON, from latB to latT
const VLON = 1.16, latT = lon => .37 - .1 * (lon / VLON) ** 2, latB = lon => -.35 + .17 * (lon / VLON) ** 2;
function helmet(m) {
  const nu = m.lod === 0 ? 96 : m.lod === 1 ? 36 : 18, nv = m.lod === 0 ? 40 : m.lod === 1 ? 13 : 7;
  m.grid(nu, nv, (u, v) => hP(u * TAU - Math.PI, v), { wrapU: true, capB: true, slot: S.PLATE, skin: HEA, crease: m.lod === 2 ? 50 : 36, out: outHead, ao: (x, y) => .74 + .26 * sstep(1.58, 1.7, y) });
  // the rim: a rolled seal round the neck, and the dark liner inside it (no view into the shell from below)
  m.tube(Array.from({ length: 49 }, (_, i) => { const lon = i / 48 * TAU - Math.PI; return rimPt(lon, -.0016); }), .0036, { slot: S.RUBBER, skin: HEA, sides: m.keep(1) ? 6 : 4, n: m.seg(64, 16), cap: false, crease: 80 });
  m.grid(m.seg(48, 12), 2, (u, v) => { const lon = u * TAU - Math.PI, R = rimPt(lon, -.0025), k = [.0, .55, 1][Math.round(v * 2)]; return [R[0] * lerp(1, .93, k), R[1] + .024 * k, lerp(R[2], -.012 + (R[2] + .012) * .9, k)]; }, { wrapU: true, slot: S.RUBBER, skin: HEA, crease: 180, out: (x, y, z) => [-x, 0, -(z + .012)], ao: .35 });
  // the crest: a low ridge from the sun shield over the crown to the nape; a seam band round the back (the colourway's stripe)
  if (m.keep(1)) {
    panel(m, (u, v, h) => { const [lo, la] = sag(u, v); return hm(lo, la, .0013 + h); }, -.0105, .0105, .5, 2.72, { t: .0026, nu: 3, nv: m.seg(24, 8), slot: S.PLATE2, skin: HEA, out: outHead, edge: .2, round: .25, dome: .0008, crease: 50, skirt: .0018 });
    panel(m, (u, v, h) => hm(u, v, .0009 + h), 1.95, TAU - 1.95, -.08, -.045, { t: .0012, nu: m.seg(40, 12), nv: 2, slot: S.ACCENT, skin: HEA, out: outHead, edge: .02, round: 0, crease: 50, noEdge: true, skirt: .0006 });
  }
}
/** The visor window's outline (lon, lat): the rounded rectangle the visor panel draws (outfit-kit.js panel, round .32). */
function visorOutline(n) {
  const p = lerp(14, 3.2, .32), o = [];
  for (let i = 0; i < n; i++) { const t = i / n * 4, side = Math.floor(t), f = t - side; let x, y; if (side === 0) { x = -1 + 2 * f; y = -1; } else if (side === 1) { x = 1; y = -1 + 2 * f; } else if (side === 2) { x = 1 - 2 * f; y = 1; } else { x = -1; y = 1 - 2 * f; }
    const s = 1 / (Math.abs(x) ** p + Math.abs(y) ** p) ** (1 / p); x *= s; y *= s; const lon = lerp(-VLON, VLON, (x + 1) / 2); o.push([lon, lerp(latB(lon), latT(lon), (y + 1) / 2)]); }
  return o;
}
function helmetFace(m) {
  // the visor: a convex mirrored panel set into the shell
  const vmap = (lon, lat, h) => hSk(lon, lat, .0011 + .003 * Math.cos(lon / VLON * Math.PI / 2) ** 2 * Math.cos((lat - .01) / .5) + h);
  panel(m, vmap, -VLON, VLON, latB, latT, { t: .0028, nu: m.seg(30, 10), nv: m.seg(12, 4), slot: S.VISOR, skin: HEA, out: outHead, edge: .05, round: .32, crease: 40, skirt: .0018 });
  // its seal: a rubber bead round the window
  const vo = visorOutline(m.keep(0) ? 96 : 40);
  m.tube([...vo, vo[0], vo[1]].map(([lo, la]) => hSk(lo, la, .0019)), .0026, { slot: S.RUBBER, skin: HEA, sides: m.keep(1) ? 6 : 4, n: m.seg(100, 24), cap: false, crease: 80 });
  // the hinged sun-shield frame: a slim band over the visor's top edge, two arms down to the hinges at the temples
  const fh = .0062;
  panel(m, (u, v, h) => hSk(u, v, fh + h), -1.22, 1.22, u => latT(Math.max(-VLON, Math.min(VLON, u))) - .028, u => latT(Math.max(-VLON, Math.min(VLON, u))) + .036, { t: .0026, nu: m.seg(26, 8), nv: m.seg(4, 2), slot: S.PLATE2, skin: HEA, out: outHead, edge: .12, round: .35, dome: .0006, crease: 46, skirt: .0045 });
  for (const s of [-1, 1]) {
    panel(m, (u, v, h) => hSk(u, v, fh + h), s < 0 ? -1.36 : 1.2, s < 0 ? -1.2 : 1.36, .02, u => latT(VLON) + .02 - .1 * Math.abs(Math.abs(u) - 1.2), { t: .0024, nu: m.seg(4, 2), nv: m.seg(6, 3), slot: S.PLATE2, skin: HEA, out: outHead, edge: .15, round: .5, crease: 46, skirt: .0045 });
    // the hinge: a disc and a pin
    const hp = hm(s * 1.3, .055, fh + .0024), hn = hN(s * 1.3, .055);
    m.revolve([[.0001, .0042], [.0085, .0036], [.0108, .0018], [.0112, -.002]], { sides: m.seg(16, 6), slot: S.METAL, skin: HEA, m: faceTo(hp, hn), crease: 50 });
    // the lamp: a small housing on a bracket at the temple, its lens forward (lit)
    const lp = hm(s * 1.38, .46, .0105), ld = norm([s * .12, .05, -1]);
    m.revolve([[.0001, -.0165], [.0062, -.0162], [.0084, -.0125], [.0088, .006], [.0094, .0082]], { sides: m.seg(16, 6), slot: S.PLATE2, skin: HEA, m: faceTo(lp, ld), crease: 50 });
    m.revolve([[.0094, .0082], [.0096, .0098], [.0094, .0112], [.0082, .0118]], { sides: m.seg(16, 6), slot: S.GLOW, skin: HEA, m: faceTo(lp, ld), crease: 50 });       // the lamp's lit rim, seen from the side
    m.revolve([[.0001, .0124], [.0052, .0121], [.0074, .0113], [.0082, .0104]], { sides: m.seg(16, 6), slot: S.GLOW, skin: HEA, m: faceTo(lp, ld), crease: 60 });
    if (m.keep(1)) { const b0 = hm(s * 1.38, .46, .0006), b1 = [lp[0] - ld[0] * .004, lp[1] - ld[1] * .004, lp[2] - ld[2] * .004]; m.tube([b0, [lerp(b0[0], b1[0], .5), lerp(b0[1], b1[1], .5) - .001, lerp(b0[2], b1[2], .5)], b1], .0042, { slot: S.PLATE2, skin: HEA, sides: 5, n: 3, flat: .55, cap: true }); }
  }
  // the comm module, recessed at the left jaw: a frame, a dark well, a grille, a short antenna stub behind it
  { const cm = (u, v, h) => hm(-1.02 + u / .085, -.5 + v / .1, h), fr = [[-.016, -.012], [.016, -.012], [.02, -.007], [.02, .007], [.016, .012], [-.016, .012], [-.02, .007], [-.02, -.007]];
    m.plate(fr, cm, { t: .0032, bevel: .0012, slot: S.PLATE2, skin: HEA, round: m.keep(0) ? 1 : 0, inner: 1, crease: 46 });
    m.plate(fr.map(([x, y]) => [x * .72, y * .62]), (u, v, h) => cm(u, v, .0032 * .45 + h), { t: .0006, bevel: .0002, slot: S.RUBBER, skin: HEA, round: 0, inner: 0, crease: 50, noEdge: true });
    if (m.keep(1)) { const a = hm(-1.02 - .024 / .085, -.5 + .006 / .1, .0018), b = hm(-1.02 - .032 / .085, -.5 + .03 / .1, .0042); m.tube([a, b], .0016, { slot: S.METAL, skin: HEA, sides: 5, n: 2, cap: true }); } }
}

// ---------------------------------------------------------------- embroidered prints: patches, sleeve bands, thigh stripes (flat on the cloth)
/** Flat embroidery on a cloth surface surf(u, v, h) round (u0, v0): poly(points in metres on the cloth, x toward +u, y toward +v), each layer
 *  `lift` m over the cloth (the surface's own function: it follows the fabric), no thickness. */
function embroider(m, surf, u0, v0, skin, outward) {
  const e = 1e-4, P0 = surf(u0, v0, 0), Pu = surf(u0 + e, v0, 0), Pv = surf(u0, v0 + e, 0);
  const su = Math.hypot(Pu[0] - P0[0], Pu[1] - P0[1], Pu[2] - P0[2]) / e, sv = Math.hypot(Pv[0] - P0[0], Pv[1] - P0[1], Pv[2] - P0[2]) / e;
  const at = (x, y, lift) => surf(u0 + x / su, v0 + y / sv, lift);
  const opt = slot => ({ slot, skin, crease: 180, noEdge: true, ao: 1, out: () => outward });
  return {
    poly(pts, slot, lift, K = 2) { let cx = 0, cy = 0; for (const p of pts) { cx += p[0]; cy += p[1]; } cx /= pts.length; cy /= pts.length; const V = [at(cx, cy, lift)], F = [], n = pts.length;
      for (let k = 1; k <= K; k++) for (const p of pts) V.push(at(cx + (p[0] - cx) * k / K, cy + (p[1] - cy) * k / K, lift));
      for (let i = 0; i < n; i++) F.push(0, 1 + i, 1 + (i + 1) % n);
      for (let k = 1; k < K; k++) for (let i = 0; i < n; i++) { const a = 1 + (k - 1) * n + i, b = 1 + (k - 1) * n + (i + 1) % n, c = a + n, d = b + n; F.push(a, c, b, b, c, d); }
      m.surf(V, F, opt(slot)); },
    ring(cx, cy, rx0, ry0, rx1, ry1, slot, lift, N, rot = 0) { const V = [], F = [], cr = Math.cos(rot), sr = Math.sin(rot); for (let i = 0; i < N; i++) { const a = i / N * TAU; for (const [rx, ry] of [[rx0, ry0], [rx1, ry1]]) { const x = Math.cos(a) * rx, y = Math.sin(a) * ry; V.push(at(cx + x * cr - y * sr, cy + x * sr + y * cr, lift)); } }
      for (let i = 0; i < N; i++) { const a = 2 * i, b = 2 * ((i + 1) % N); F.push(a, b, a + 1, b, b + 1, a + 1); } m.surf(V, F, opt(slot)); },
    strip(path, w, slot, lift) { const V = [], F = []; for (let i = 0; i < path.length; i++) { const p = path[i], q = path[Math.min(i + 1, path.length - 1)], o = path[Math.max(i - 1, 0)], dx = q[0] - o[0], dy = q[1] - o[1], l = Math.hypot(dx, dy) || 1; V.push(at(p[0] - dy / l * w / 2, p[1] + dx / l * w / 2, lift), at(p[0] + dy / l * w / 2, p[1] - dx / l * w / 2, lift)); }
      for (let i = 0; i < path.length - 1; i++) { const a = 2 * i; F.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } m.surf(V, F, opt(slot)); },
  };
}
const star4 = (cx, cy, r, k = .32) => Array.from({ length: 8 }, (_, i) => { const a = i / 8 * TAU + Math.PI / 2, rr = i % 2 ? r * k : r; return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]; });
const L1 = .001, L2 = .00145, L3 = .0019, L4 = .00235;       // embroidery layers: base twill, border, motifs, small motifs (0.45 mm apart)
function prints(m) {
  const K = m.lod === 2 ? 1 : 2;
  for (const s of [-1, 1]) {
    const ask = armSkin(s), uc = s * Math.PI / 2, sleeve = (u, y, h) => armPt(s, u, y, h, 1), outw = [s, 0, 0];
    // the side's band round the upper arm (open under the arm)
    { const V = [], F = [], n = m.seg(26, 8); for (let i = 0; i <= n; i++) { const u = uc + s * lerp(-2.05, 2.05, i / n); for (const y of [1.258, 1.2745]) V.push(sleeve(u, y, L1)); }
      for (let i = 0; i < n; i++) { const a = 2 * i; F.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } m.surf(V, F, { slot: S.TEAM, skin: ask, crease: 180, noEdge: true, out: (x, y, z) => [x - s * .2, 0, z] }); }
    // the patch on the smooth panel of the upper arm
    const E = embroider(m, sleeve, uc, PATCH_Y, ask, outw), x = s;        // x: toward his front on the right arm, his back on the left (u grows with a)
    if (s < 0) {
      // left: a ringed planet: a round patch, a bright border, the planet and its tilted ring, three stars
      E.poly(Array.from({ length: m.seg(28, 10) }, (_, i) => { const a = i / m.seg(28, 10) * TAU; return [Math.cos(a) * .0232, Math.sin(a) * .0232]; }), S.CLOTH2, L1, K);
      E.ring(0, 0, .0226, .0226, .0252, .0252, S.ACCENT, L2, m.seg(32, 10));
      if (m.keep(1)) { ringedPlanet(E, m, .0084, .0182, .0056, .0017, .36, S.METAL, S.PLATE, L3, .00045);
        for (const [cx, cy, r] of [[-.0115, .0128, .0036], [.009, .0158, .0024], [.0095, -.0145, .0028]]) E.poly(star4(cx, cy, r), S.METAL, L3, 1); }
    } else {
      // right: a shield: a pointed patch, a bright border, two chevrons, a star over them
      const sh = [[-.0195, .0215], [.0195, .0215], [.0205, -.006], [0, -.0262], [-.0205, -.006]], sh2 = sh.map(([px, py]) => [px * 1.12, py * 1.1 + .0002]);
      E.poly(sh, S.CLOTH2, L1, K);
      { const loop = sh.concat([sh[0], sh[1]]), loop2 = sh2.concat([sh2[0], sh2[1]]); E.strip(loop.map((p, i) => [(p[0] + loop2[i][0]) / 2, (p[1] + loop2[i][1]) / 2]), .0024, S.ACCENT, L2); }
      if (m.keep(1)) { for (const [y0, w] of [[-.0128, .0052], [-.0035, .0052]]) E.strip([[-.0138 * x, y0 - .006], [0, y0 + .0045], [.0138 * x, y0 - .006]].map(([px, py]) => [px, py]), w, S.ACCENT, L3);
        E.poly(star4(0, .0115, .0068, .4), S.METAL, L3, 1); }
    }
    // the stripe panel down the outer thigh: the side's colour between two thin colourway lines
    const TH = s < 0 ? B.THL : B.THR, thigh = (u, y, h) => legPt(s, u, y, h, 1), tc = s * Math.PI / 2, lsk = legSkin(s);
    const band = (a0, a1, slot, lift) => m.grid(m.seg(3, 1), m.seg(22, 6), (u, v) => thigh(tc + lerp(a0, a1, u), lerp(.632, .872, v), lift), { slot, skin: lsk, crease: 180, noEdge: true, out: (px, py, pz) => [px - s * .1, 0, pz] });
    band(-.12, .12, S.TEAM, L1);
    if (m.keep(1)) { band(-.158, -.136, S.ACCENT, L1); band(.136, .158, S.ACCENT, L1); }
    void TH;
  }
}

// ---------------------------------------------------------------- close range: stitches in the channels, the unit's controls, screws, grilles
const kitDetail = m => { for (const s of [-1, 1]) { buildGloveDetail(m, s, { slotPalm: S.PLATE2, strap: false }); buildBootDetail(m, s, { slotLace: S.RUBBER }); } };
/** Stitches down the middle of every quilting channel that shows (the thread lies in the groove). */
function detailStitches(m) {
  // torso: the horizontal channels where no plate covers them (the sides, the belly, under the pack)
  for (let k = 1; k < QTN; k++) {
    const y = lerp(QT0, QT1, k / QTN), seg = [];
    const shows = a => { const A = Math.abs(wrapA(a)); return y < yokeY(a) - .02 && !(A < .74 && y > 1.205) && !(A > Math.PI - .78 && y > 1.12 && y < 1.43) && !(A > 1.0 && A < 2.15 && y > 1.17); };
    for (let i = 0; i <= 64; i++) { const a = i / 64 * TAU - Math.PI; if (shows(a)) seg.push(tPt(a, y, .0004, 1)); else if (seg.length) { if (seg.length > 3) stitchLine(m, seg.slice(), { skin: suitTorsoSkin, n: seg.length, slot: S.CLOTH, r: .0007 }); seg.length = 0; } }
    if (seg.length > 3) stitchLine(m, seg, { skin: suitTorsoSkin, n: seg.length, slot: S.CLOTH, r: .0007 });
  }
  // thighs: the horizontal channels, broken by the stripe panel
  for (const s of [-1, 1]) for (let k = 1; k < LQN; k++) {
    const y = lerp(LQ0, LQ1, k / LQN), w = y > .8 ? 1.25 : .85;       // round the thigh from the stripe to the inner thigh, both ways
    const pocket = y > .655 && y < .81;       // the thigh plate covers the front (.08 .. .9 rad), the pocket the outer back
    for (const [a0, a1] of pocket ? [[Math.PI / 2 + .88, 1.5 * Math.PI - w], [1.5 * Math.PI + w, 2 * Math.PI + .03], [2 * Math.PI + .95, 2.5 * Math.PI - .36]] : [[Math.PI / 2 + .36, 1.5 * Math.PI - w], [1.5 * Math.PI + w, 2.5 * Math.PI - .36]]) { const n = Math.max(3, Math.round((a1 - a0) * 6)), pts = []; for (let i = 0; i <= n; i++) pts.push(legPt(s, s * lerp(a0, a1, i / n), y, .0004, 1)); stitchLine(m, pts, { skin: legSkinO(s), n: n + 2, slot: S.CLOTH, r: .0007 }); }
  }
  // upper arms: round the channels, broken by the patch panel and under the arm
  for (const s of [-1, 1]) for (let k = 1; k < UQN; k++) {
    const y = lerp(UQ0, UQ1, k / UQN);
    for (const [a0, a1] of [[Math.PI / 2 + .86, Math.PI / 2 + 1.6], [Math.PI / 2 - 1.6, Math.PI / 2 - .86]]) { const pts = []; for (let i = 0; i <= 8; i++) pts.push(armPt(s, s * lerp(a0, a1, i / 8), y, .0004, 1)); stitchLine(m, pts, { skin: armSkin(s), n: 9, slot: S.CLOTH, r: .00065 }); }
  }
}
function detailChest(m) {
  const zF = unitFront() - .0008, uw = suitTorsoSkin, face = .0018 + .0003 + .0006;
  const at = (x, y, h) => [x, y, zF - .0002 - face - h];
  // two dial wells: a bright bezel, a dark face, a pointer knob
  for (const [x, y] of [[-.032, 1.268], [.032, 1.268]]) {
    m.revolve([[.0108, 0], [.0122, .0012], [.0122, .0026], [.0104, .003], [.0094, .0016]], { sides: 22, slot: S.METAL, skin: uw, m: faceTo(at(x, y, 0), [0, 0, -1]), crease: 50 });
    m.revolve([[.0001, .0006], [.0094, .0006]], { sides: 22, slot: S.RUBBER, skin: uw, m: faceTo(at(x, y, 0), [0, 0, -1]), crease: 50 });
    m.revolve([[.0001, .0062], [.0034, .0058], [.0042, .0036], [.0042, .0006]], { sides: 12, slot: S.PLATE, skin: uw, m: faceTo(at(x, y, 0), [0, 0, -1]), crease: 50 });
    m.box([x, y + .0052, at(x, y, .0066)[2]], [.0012, .0048, .0012], .0004, { slot: S.ACCENT, skin: uw });
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; m.box([x + Math.cos(a) * .0082, y + Math.sin(a) * .0082, at(x, y, .0009)[2]], [.0009, .0009, .0008], .0002, { slot: S.METAL, skin: uw }); }
  }
  // three guarded toggles between the dials
  for (const k of [-1, 0, 1]) { const x = k * .0105, y = 1.282, b = at(x, y, 0);
    m.revolve([[.0001, .0012], [.0028, .0012], [.0034, 0]], { sides: 10, slot: S.METAL, skin: uw, m: faceTo(b, [0, 0, -1]), crease: 50 });
    m.tube([at(x, y, .001), at(x, y + .0035, .0085)], .0011, { slot: S.METAL, skin: uw, sides: 6, n: 2, cap: true });
    m.ell(at(x, y + .0038, .009), [.0016, .0016, .0016], { slot: S.ACCENT, skin: uw, nu: 7, nv: 4 }); }
  m.tube([at(-.019, 1.276, .0004), at(-.019, 1.292, .011), at(.019, 1.292, .011), at(.019, 1.276, .0004)], .0011, { slot: S.PLATE, skin: uw, sides: 5, n: 10, cap: true, tension: .2 });
  // a row of four small lit indicators in bezels, a dark readout window
  for (let i = 0; i < 4; i++) { const x = -.0225 + i * .015, p = at(x, 1.247, 0);
    m.revolve([[.0034, 0], [.0044, .0008], [.0044, .0016], [.0034, .0018]], { sides: 12, slot: S.METAL, skin: uw, m: faceTo(p, [0, 0, -1]), crease: 50 });
    m.ell(at(x, 1.247, .0008), [.0031, .0031, .0017], { slot: S.GLOW, skin: uw, nu: 10, nv: 4, v1: .5 }); }
  m.plate(capsule(0, -.0125, .0125, .003, 5).map(([x, y]) => [y, x]).reverse(), planeMap(at(0, 1.258, .0003), [1, 0, 0], [0, 1, 0], -1), { t: .0006, bevel: .0002, slot: S.GLOW, skin: uw, round: 0, inner: 0, crease: 50, noEdge: true });
  // the chest plate's screws and the hose couplings' clamps
  for (const [u, v] of [[-.108, 1.238], [.108, 1.238], [-.11, 1.352], [.11, 1.352]]) { const p = cMap(u, v, CP_T + .0012), q = cMap(u, v, CP_T + .02); screw(m, p, sub(q, p), { r: .0024, h: .0011, skin: CP_SKIN, slot: S.METAL }); }
  for (const [x, y] of [[-.062, 1.24], [.062, 1.24], [-.062, 1.296], [.062, 1.296]]) screw(m, [x, y, zF + .0008 + .0004], [0, 0, -1], { r: .0018, h: .0009, skin: uw, slot: S.METAL });
}
function detailPack(m) {
  // fine cooling ribs either side of the spine panel, screws on the panels, a grille over each thruster boss
  for (const s of [-1, 1]) for (let k = 0; k < 9; k++) { const y = 1.178 + k * .0215; m.tube([pkFace(s * .041, y, .0007), pkFace(s * .066, y, .0007)], .0011, { slot: S.PLATE2, skin: PK_SKIN, sides: 4, n: 4, cap: true }); }
  for (const s of [-1, 1]) for (const y of [1.178, 1.362]) { const p = pkFace(s * .085, y, .0004 + .0022), q = pkFace(s * .085, y, .02); screw(m, p, sub(q, p), { r: .0019, h: .0009, skin: PK_SKIN, slot: S.METAL }); }
  for (const y of [1.163, 1.38]) for (const s of [-1, 1]) { const p = pkFace(s * .022, y, .0004 + .0034), q = pkFace(s * .022, y, .02); screw(m, p, sub(q, p), { r: .0017, h: .0008, skin: PK_SKIN, slot: S.METAL }); }
  for (const { p, d } of THR) { const M = faceTo(p, d).multiply(T(0, 0, 0, 0, 0, 0, 1.2, 1.2, 1.2)); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; m.box([Math.cos(a) * .0112, -.0045, Math.sin(a) * .0112], [.0022, .006, .0022], .0006, { slot: S.METAL, skin: PK_SKIN, m: M }); } }
}
function detailHelmet(m) {
  // screws on the hinges and round the comm module, the comm module's grille
  for (const s of [-1, 1]) {
    for (const [lo, la] of [[1.28, .2]]) { const p = hm(s * lo, la, .0062 + .0024 - .0003); screw(m, p, hN(s * lo, la), { r: .0017, h: .0009, skin: HEA, slot: S.METAL }); }
  }
  for (const [u, v] of [[-.016, -.012], [.016, -.012], [-.016, .012], [.016, .012]]) { const lo = -1.02 + u / .085, la = -.5 + v / .1; screw(m, hm(lo, la, .0032 - .0002), hN(lo, la), { r: .0013, h: .0007, skin: HEA, slot: S.METAL }); }
  for (let k = 0; k < 4; k++) { const lo = -1.02 + (-.009 + k * .006) / .085; m.tube([hm(lo, -.5 - .005 / .1, .0018), hm(lo, -.5 + .005 / .1, .0018)], .0009, { slot: S.RUBBER, skin: HEA, sides: 4, n: 3, cap: true }); }
}
function detailLimbs(m) {
  for (const s of [-1, 1]) {
    const F = s < 0 ? B.FAL : B.FAR, SH = s < 0 ? B.SHL : B.SHR, uc = s * Math.PI / 2;
    // forearm shell: four screws; shin shell: four screws
    for (const [du, y] of [[-1.5, .95], [1.5, .95], [-1.5, 1.07], [1.5, 1.07]]) { const p = armPt(s, uc + du, y, FS_OFF + .0046 - .0002, 0), q = armPt(s, uc + du, y, FS_OFF + .02, 0); screw(m, p, sub(q, p), { r: .0017, h: .0008, skin: F, slot: S.METAL }); }
    for (const [u, y] of [[-1.05, .305], [1.05, .305], [-1.0, .42], [1.0, .42]]) { const p = legPt(s, u, y, SS_OFF + .0052 - .0002, 0), q = legPt(s, u, y, SS_OFF + .02, 0); screw(m, p, sub(q, p), { r: .0019, h: .0009, skin: SH, slot: S.METAL }); }
    // grip ribs across the palm pad
    const x = s * .2, pm = planeMap([x - s * .0265, .84, -.004], [0, 0, 1], [0, 1, 0], s < 0 ? -1 : 1);
    for (let k = 0; k < 4; k++) { const y = -.02 + k * .012; m.tube([pm(-.026, y, .0034), pm(.026, y, .0034)], .0009, { slot: S.RUBBER, skin: s < 0 ? B.HAL : B.HAR, sides: 4, n: 4, cap: true }); }
  }
  // v2 fasteners: two on each abdominal plate, four on each thigh plate, two more on each shin shell
  for (const [v0, v1, w] of ABS) for (const k of [-1, 1]) { const u = k * (w - .016), v = (v0 + v1) / 2, p = cMap(u, v, .0042 + .0004), q = cMap(u, v, .03); screw(m, p, sub(q, p), { r: .0019, h: .0009, skin: CP_SKIN, slot: S.METAL }); }
  for (const s of [-1, 1]) { const tp = TPL(s), lk = legSkinO(s), ks = legSkin(s), SH = s < 0 ? B.SHL : B.SHR;
    for (const [fu, y] of [[.16, .69], [.84, .69], [.16, .78], [.84, .78]]) { const u = lerp(tp.u0, tp.u1, fu), p = legPt(s, u, y, .0046 + .0046 + .0008, 0), q = legPt(s, u, y, .03, 0); screw(m, p, sub(q, p), { r: .0019, h: .0009, skin: lk, slot: S.METAL }); }
    for (const k of [-1, 1]) { const p = legPt(s, k * .62, .366, SS_OFF + .0052 + .0012, 0), q = legPt(s, k * .62, .366, .03, 0); screw(m, p, sub(q, p), { r: .0017, h: .0008, skin: SH, slot: S.METAL }); } }
  // the pockets' stitching (sides and bottom, the flap covers the top)
  for (const s of [-1, 1]) { const { lk, face, u0, u1 } = pocketOf(s), a = u0 + .13, b = u1 - .13, pts = [];
    for (let i = 0; i <= 6; i++) pts.push(face(a, lerp(.738, .703, i / 6), .0007));
    for (let i = 1; i <= 10; i++) pts.push(face(lerp(a, b, i / 10), .703, .0007));
    for (let i = 1; i <= 6; i++) pts.push(face(b, lerp(.703, .738, i / 6), .0007));
    stitchLine(m, pts, { skin: lk, n: 34, slot: S.CLOTH, r: .0007 }); }
  // screws round the neck ring bearing, on the yoke; on the waist ring's latches
  for (let i = 0; i < 10; i++) { const a = (i + .5) / 10 * TAU, t = .16, p = yokePt(a, t), pa = yokePt(a + .01, t), pt = yokePt(a, t + .03), n0 = norm(cross(sub(pa, p), sub(pt, p))), o = [p[0], .3, p[2] - NK_Z], n = n0[0] * o[0] + n0[1] * o[1] + n0[2] * o[2] < 0 ? [-n0[0], -n0[1], -n0[2]] : n0;
    screw(m, along(p, n, -.0002), n, { r: .0019, h: .0009, skin: yokeSkin, slot: S.METAL }); }
  for (const a of [-1.55, 1.55, -.42, .42]) for (const k of [-1, 1]) { const p = wR(a + k * .03, 1.0235, .0084 + .0042 + .0006), q = wR(a + k * .03, 1.0235, .03); screw(m, p, sub(q, p), { r: .0016, h: .0008, skin: WR_SKIN, slot: S.METAL }); }
  // the bearing's bright lip on the neck ring
  m.tube(Array.from({ length: 65 }, (_, i) => nRing(i / 64 * TAU, 1.5385 + BD, .0835)), .0013, { slot: S.METAL, skin: yokeSkin, sides: 5, n: 96, cap: false, crease: 70 });
}
const DETAIL_PARTS = [kitDetail, detailStitches, detailChest, detailPack, detailHelmet, detailLimbs];

// ---------------------------------------------------------------- v2: armour over the suit (segmented abdominal plates, thigh plates, knee cops),
// bright trims on the hard pieces' edges, dark panel lines, the colourway's piping where the suit meets the hard pieces and the bellows
const ABS = [[1.166, 1.204, .104], [1.12, 1.158, .098], [1.074, 1.112, .09]];
const TPL = s => ({ u0: s < 0 ? -.9 : .08, u1: s < 0 ? -.08 : .9, Y0: .664, Y1: .8 });
const DOME_LO = u => -.56 + .2 * (u / 1.12) ** 2, DOME_HI = u => 1.1 - .18 * (u / 1.12) ** 2;
/** The face (with its dome) of a panel drawn with panel(): h over it. */
const faceOf = (map, u0, u1, lo, hi, t, dome) => { const L = typeof lo === 'function' ? lo : () => lo, H = typeof hi === 'function' ? hi : () => hi;
  return (u, v, h) => map(u, v, t + dome * Math.sin(Math.PI * clamp((u - u0) / (u1 - u0), 0, 1)) * Math.sin(Math.PI * clamp((v - L(u)) / (H(u) - L(u)), 0, 1)) + h); };
/** A rolled trim along a panel's rounded outline (the same outline panel() draws), on its bevel. */
function rimPanel(m, map, u0, u1, lo, hi, o) {
  const L = typeof lo === 'function' ? lo : () => lo, H = typeof hi === 'function' ? hi : () => hi, rc = o.round ?? .35, pw = rc > 0 ? lerp(14, 3.2, rc) : 0, N = o.n ?? m.seg(56, 24), pts = [];
  for (let i = 0; i <= N; i++) { const th = i / N * TAU; let x = Math.cos(th), y = Math.sin(th);
    if (pw) { x = Math.sign(x) * Math.abs(x) ** (2 / pw); y = Math.sign(y) * Math.abs(y) ** (2 / pw); } else { const r = Math.max(Math.abs(x), Math.abs(y)); x /= r; y /= r; }
    const u = lerp(u0, u1, (x + 1) / 2), v = lerp(L(u), H(u), (y + 1) / 2); pts.push(map(u, v, o.h)); }
  m.tube(pts, o.r, { slot: o.slot ?? S.METAL, skin: o.skin, sides: m.keep(0) ? 6 : 4, n: N, cap: false, crease: 70 });
}
const groove = (m, pts, skin) => m.tube(pts, .00075, { slot: S.RUBBER, skin, sides: 4, n: pts.length + 2, cap: true });
function armour(m) {
  // segmented abdominal plates between the chest plate and the waist ring
  for (const [v0, v1, w] of ABS) panel(m, cMap, -w, w, v0, v1, { t: .0042, nu: m.seg(14, 4), nv: m.seg(4, 2), slot: S.PLATE, skin: CP_SKIN, edge: .12, round: .45, dome: .0012, crease: 44, out: () => [0, 0, -1] });
  for (const s of [-1, 1]) {
    const x = s * .1, out = (px, py, pz) => [px - x, 0, pz];
    // a thigh plate over the front of each thigh
    const tp = TPL(s);
    panel(m, (u, y, h) => legPt(s, u, y, .0046 + h, 0), tp.u0, tp.u1, tp.Y0, tp.Y1, { t: .0046, nu: m.seg(12, 4), nv: m.seg(10, 4), slot: S.PLATE, skin: legSkinO(s), out, edge: .1, round: .45, dome: .0018, crease: 40 });
    // (a knee cop, then a knee guard on the shin's top, were tried: in the slide the bellows fold over the front of the knee and through any plate
    // there, so the knee keeps its bellows only)
  }
}
function trims(m) {
  if (!m.keep(1)) return;
  // the chest plate's edge
  { const o = cpOutline(); o.push(o[0]); m.tube(o.map(([u, v]) => cMap(u, v, CP_T * .72)), .0026, { slot: S.METAL, skin: CP_SKIN, sides: m.keep(0) ? 6 : 4, n: m.seg(96, 40), cap: false, crease: 70, tension: .25 }); }
  for (const [v0, v1, w] of ABS) rimPanel(m, cMap, -w, w, v0, v1, { round: .45, h: .0042 * .7, r: .0021, skin: CP_SKIN });
  for (const s of [-1, 1]) {
    const ask = armSkin(s), F = s < 0 ? B.FAL : B.FAR, SH = s < 0 ? B.SHL : B.SHR, cap = shCap(s), uc = s * Math.PI / 2, lk = legSkinO(s), ks = legSkin(s);
    // the shoulder guard: its dome and its lame
    rimPanel(m, (u, v, h) => cap(u, v, SH_OFF + h), -1.12, 1.12, DOME_LO, DOME_HI, { round: .55, h: .005 * .7, r: .0025, skin: ask });
    const onShell = faceOf((u, v, h) => cap(u, v, SH_OFF + h), -1.12, 1.12, DOME_LO, DOME_HI, .005, .0015);
    rimPanel(m, onShell, -1.02, 1.02, u => DOME_LO(u) + .012, u => DOME_LO(u) + .25, { round: .3, h: .003 * .7, r: .002, skin: ask });
    // the forearm shell, the shin shell, the thigh plate, the knee cop
    rimPanel(m, (u, y, h) => armPt(s, u, y, FS_OFF + h, 0), uc - 1.95, uc + 1.95, .938, 1.083, { round: .3, h: .0046 * .7, r: .002, skin: F });
    const ss = (u, y, h) => legPt(s, u, y, SS_OFF + h, 0), sHi = u => .436 - .016 * (u / 1.32) ** 2;
    rimPanel(m, ss, -1.32, 1.32, .292, sHi, { round: .5, h: .0052 * .7, r: .0023, skin: SH });
    const tp = TPL(s), tm = (u, y, h) => legPt(s, u, y, .0046 + h, 0), ksh = s < 0 ? B.SHL : B.SHR;
    rimPanel(m, tm, tp.u0, tp.u1, tp.Y0, tp.Y1, { round: .45, h: .0046 * .7, r: .0023, skin: lk });
    // dark panel lines: across the shin shell (either side of the keel), the thigh plate, the knee cop
    const sF = faceOf(ss, -1.32, 1.32, .292, sHi, .0052, .0016), tF = faceOf(tm, tp.u0, tp.u1, tp.Y0, tp.Y1, .0046, .0018);
    for (const k of [-1, 1]) groove(m, Array.from({ length: 9 }, (_, i) => sF(k * lerp(.17, 1.12, i / 8), .366, .0001)), SH);
    groove(m, Array.from({ length: 11 }, (_, i) => tF(lerp(tp.u0 + .1, tp.u1 - .1, i / 10), .733, .0001)), lk);
    if (m.keep(0)) groove(m, Array.from({ length: 7 }, (_, i) => tF(lerp(tp.u0, tp.u1, s < 0 ? .38 : .62), lerp(.678, .728, i / 6), .0001)), lk);
    void ks; void ksh;
  }
}
function piping(m) {
  if (!m.keep(1)) return;
  // a bead of the colourway's colour on the yoke's rolled edge, over the chest and over the back (under the shoulder guards it would only hide)
  for (const [a0, a1] of [[-.95, .95], [Math.PI - .95, Math.PI + .95]]) m.tube(Array.from({ length: 41 }, (_, i) => { const a = lerp(a0, a1, i / 40); return tPt(a, yokeY(a) - .0034, .0055, 0); }), .002, { slot: S.ACCENT, skin: yokeSkin, sides: 5, n: m.seg(64, 24), cap: true, crease: 70 });
  for (const s of [-1, 1]) {
    // at the ends of the elbow's bellows (open in the crook of the elbow) and of the knee's (open behind the knee)
    for (const y of [EL1 + .005, EL0 - .005]) m.tube(Array.from({ length: 33 }, (_, i) => armPt(s, s * lerp(.95, TAU - .95, i / 32), y, .0012, 1)), .0014, { slot: S.ACCENT, skin: armSkin(s), sides: 5, n: m.seg(48, 20), cap: true, crease: 70 });
    for (const y of [KN1 + .006, KN0 - .006]) m.tube(Array.from({ length: 33 }, (_, i) => legPt(s, lerp(-2.05, 2.05, i / 32), y, .0012, 1)), .0015, { slot: S.ACCENT, skin: legSkinO(s), sides: 5, n: m.seg(48, 20), cap: true, crease: 70 });
  }
}

// ---------------------------------------------------------------- painted marks on the helmet and the pack (joint restraint cables were tried and
// removed: over a bent joint they stood off the bellows like a loose wire)
/** A ringed planet: the ring (rx, ry, width w, tilted by rot), the planet over it, the ring's near half again over the planet. */
function ringedPlanet(E, m, R, rx, ry, w, rot, slotRing, slotPlanet, l0, dl) {
  const n = m.seg(32, 12), cr = Math.cos(rot), sr = Math.sin(rot), at = a => { const x = Math.cos(a) * rx, y = Math.sin(a) * ry; return [x * cr - y * sr, x * sr + y * cr]; };
  E.ring(0, 0, rx - w / 2, ry - w / 2 * ry / rx, rx + w / 2, ry + w / 2 * ry / rx, slotRing, l0, n, rot);
  E.poly(Array.from({ length: m.seg(18, 10) }, (_, i) => { const a = i / m.seg(18, 10) * TAU; return [Math.cos(a) * R, Math.sin(a) * R]; }), slotPlanet, l0 + dl, 1);
  E.strip(Array.from({ length: m.seg(17, 9) }, (_, i) => at(Math.PI + Math.PI * i / (m.seg(17, 9) - 1))), w, slotRing, l0 + 2 * dl);
}
function marks(m) {
  // the helmet: a ringed planet and a star, painted on each side behind the lamps
  for (const s of [-1, 1]) {
    const E = embroider(m, (lo, la, h) => hm(lo, la, h), s * 2.06, .27, HEA, [s, .2, .4]);
    ringedPlanet(E, m, .0072, .0158, .0048, .0016, s * .32, S.ACCENT, S.PLATE2, L1, .00045);
    if (m.keep(0)) E.poly(star4(-s * .0128, .0112, .0034, .36), S.ACCENT, L1, 1);
  }
  // the pack's spine panel: the same mark, larger, on its upper part
  const PU0 = -.034, PU1 = .034, PV0 = 1.15, PV1 = 1.395, face = (u, v, h) => pkFace(u, v, .0004 + .0034 + .0012 * Math.sin(Math.PI * (u - PU0) / (PU1 - PU0)) * Math.sin(Math.PI * (v - PV0) / (PV1 - PV0)) + h);
  const E = embroider(m, face, 0, 1.352, PK_SKIN, [0, 0, 1]);
  ringedPlanet(E, m, .0105, .0225, .0068, .0022, .3, S.ACCENT, S.PLATE2, L1 * .6, .00045);
  if (m.keep(0)) for (const [x, y, r] of [[-.019, .0145, .0034], [.0175, -.0155, .0028]]) E.poly(star4(x, y, r, .36), S.METAL, L1 * .6, 1);
}

// ---------------------------------------------------------------- assembly
const PARTS = [
  suit, suitArms, suitLegs,
  m => { for (const s of [-1, 1]) buildBoot(m, s, { slot: S.RUBBER, slotToe: S.PLATE2, slotRand: S.RUBBER, slotSole: S.RUBBER, slotMid: S.PLATE2, slotTongue: S.RUBBER, slotPanel: S.RUBBER, slotWelt: S.RUBBER }); },
  m => { for (const s of [-1, 1]) buildGlove(m, s, { slot: S.RUBBER, slotKnuckle: S.PLATE2, slotBack: S.PLATE, slotCuff: S.RUBBER, cuff: false }); },
  legs, waist, neckSeal, yoke, chest, hoses, pack, thrusters, arms, helmet, helmetFace, prints, marks, armour, trims, piping,
];
const NAMES_P = ['suit', 'suitArms', 'suitLegs', 'boots', 'gloves', 'legs', 'waist', 'neckSeal', 'yoke', 'chest', 'hoses', 'pack', 'thrusters', 'arms', 'helmet', 'helmetFace', 'prints', 'marks', 'armour', 'trims', 'piping'];
const SET = defineOutfitSet(OUTFIT_SETS, PARTS, DETAIL_PARTS, null, NAMES_P);
export const { outfitById, prepareOutfits, outfitTriangles, outfitDetailTriangles, outfitPartStats } = SET;
/** Build steps for the test tools (interpenetration check): the same lists the set is built from. */
export const TOOLING = { parts: PARTS, detailParts: DETAIL_PARTS, names: NAMES_P, detailNames: ['kitdetail', 'stitches', 'detailChest', 'detailPack', 'detailHelmet', 'detailLimbs'], kit: ['suit', 'suitArms', 'suitLegs', 'boots', 'gloves', 'kitdetail'] };

// ---------------------------------------------------------------- the lights breathe: a slow 5.6 s swell, a faint shimmer
export const shine = t => { const p = .5 + .5 * Math.sin(t * TAU / 5.6); return .68 + .28 * p * p + .04 * Math.sin(t * TAU / 1.3); };
const lit = breathingLight(SET, t => ({ [S.GLOW]: shine(t) }), 'orbite');
export function attachOutfit(soldier, id, opts = {}) { return lit(soldier, id, opts); }

// ---------------------------------------------------------------- first person: the forearm shell over the quilted sleeve; the gauntlet's cuff, a lit status strip, grip pads
function sleevePainter(pal) {
  const sh = srgb(pal.plate), p2 = srgb(pal.plate2), rb = srgb(pal.rubber), cl = srgb(pal.cloth), ac = srgb(pal.accent), mt = srgb(pal.metal), gl = srgb(pal.glow), n1 = tileNoise(7, 16), n2 = tileNoise(19, 64);
  const SCREWS = [[.08, .1], [.08, .56], [.42, .1], [.42, .56]];
  return (u, v, out) => {
    if (v < .045) { setc(out, rb, .9 + .1 * n2(u, v)); return; }
    if (v < .62) {
      // the shell: open on the palm side (u .62 .. .88), bevelled ends, a panel line, the colourway's stripe and the raised rib
      const open = u > .64 && u < .86;
      if (!open) {
        const e = Math.min(v - .045, .62 - v, Math.abs(u - .64), Math.abs(u - .86));
        let k = (.9 + .1 * n2(u * 2, v * 2)) * (1 + .07 * Math.cos((u - .25) * TAU));
        if (e < .012) k *= .72; else if (e < .026) k *= 1.1;
        setc(out, sh, k);
        if (Math.abs(v - .33) < .004) mixc(out, rb, .65, out);
        if (u > .3 && u < .36 && v > .1 && v < .56) mixc(out, ac, .85, out);
        if (Math.abs(u - .5) < .02 && v > .08 && v < .58) setc(out, p2, .95);
        // a recessed slot with the status lights (painted here; the lit ring is on the gauntlet's cuff), four screws
        { const d = Math.hypot((u - .18) * 1.6, v - clamp(v, .2, .42)); if (d < .052) setc(out, rb, d > .044 ? .95 : .7); if (d < .024) setc(out, gl, 1.12 - .5 * (v - .2)); }
        for (const [su, sv] of SCREWS) { const d = Math.hypot((u - su) * 1.6, v - sv); if (d < .016) setc(out, mt, d < .007 ? .7 : 1.05); }
        return;
      }
    }
    // the quilted sleeve, and above the shell the elbow's convolutions
    if (v > .78) { const r = Math.abs(Math.sin((v - .78) / .22 * Math.PI * 3)) ** .8; setc(out, rb, .55 + .55 * r); return; }
    const q = Math.abs(Math.sin(v * Math.PI * 9)) ** .55; setc(out, cl, (.66 + .34 * q) * (.9 + .14 * n1(u, v)));
    if (q < .2 && Math.abs(((u * 40) % 1) - .5) < .25) mixc(out, cl, .5, out);
  };
}
function handKit(pal) {
  return (m, s) => {
    // rubber grip pads over the knuckles, a hard plate on the back of the hand with a small ringed planet
    knuckleGuard(m, (u, v, h) => [u * .045, .064 + v * .024 - .006 * u * u, -.0168 - h], [-.65, -.22, .22, .65], { slot: S.RUBBER, skin: 0, out: () => [0, 0, -1], t: .0032, bump: .0034, nu: 26 });
    const bm = planeMap([0, 0, -.0172], [1, 0, 0], [0, 1, 0], -1), pl = [[-.027, .01], [.027, .01], [.032, .032], [.025, .05], [-.025, .05], [-.032, .032]];
    m.plate(pl, bm, { t: .0032, bevel: .0013, slot: S.PLATE, skin: 0, inner: 1, round: 1, dome: .0012 });
    { const E = embroider(m, (x, y, h) => bm(x, y, .0032 + .0012 + h), 0, .031, 0, [0, 0, -1]); ringedPlanet(E, m, .0056, .0128, .0041, .0014, .4, S.ACCENT, S.PLATE2, .0003, .00045); }
    // the gauntlet's cuff over the wrist, the colourway's band, the lit status strip in a dark slot on its back
    m.revolve([[.043, .004], [.0498, -.003], [.0538, -.024], [.0552, -.044], [.053, -.055], [.049, -.0585]], { sides: 24, slot: S.PLATE2, skin: 0, m: T(0, -.002, 0, 0, 0, 0, 1, 1, .76), crease: 45 });
    m.revolve([[.0541, -.0262], [.0551, -.0272], [.0556, -.0332], [.0546, -.0342]], { sides: 24, slot: S.ACCENT, skin: 0, m: T(0, -.002, 0, 0, 0, 0, 1.006, 1, .765), crease: 55 });
    const back = (x, y, h) => [x, y, -.76 * Math.sqrt(Math.max(0, .0556 ** 2 - x * x)) - .0004 - h];
    { const sl = capsule(0, -.009, .009, .0042, 6).map(([x, y]) => [y, x - .0439]), li = capsule(0, -.0068, .0068, .0018, 5).map(([x, y]) => [y, x - .0439]);       // lying across the cuff
      m.plate(sl.reverse(), back, { t: .001, bevel: .0003, slot: S.RUBBER, skin: 0, inner: 1, round: 0 });
      m.plate(li.reverse(), (x, y, h) => back(x, y, .001 + .0002 + h), { t: .0005, bevel: .0002, slot: S.GLOW, skin: 0, inner: 0, round: 0 }); }
    for (const k of [-1, 1]) m.box([k * .03, -.016, -.76 * Math.sqrt(.054 * .054 - .0009) - .0012], [.005, .005, .0035], .0014, { slot: S.METAL, skin: 0 });
    // a ring of lit status lights round the cuff, under the band (seen whatever way the wrist turns)
    for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * TAU, c = Math.cos(a), sn = Math.sin(a), p = [.0553 * c, -.0462, .0553 * sn * .76], n = norm([c, 0, sn / .76]);
      m.revolve([[.0001, .0009], [.0019, .0008], [.0029, .0001], [.003, -.0005]], { sides: 10, slot: S.GLOW, skin: 0, m: faceTo(p, n), crease: 50 }); }
    void pal; void s;
  };
}
/** First-person sleeves and gloves of a colourway. */
export function fpArms(id) { const def = SET.outfitById(id); return def ? prestigeArms(def.id, def.palette, { paint: sleevePainter(def.palette), kit: handKit(def.palette), wave: shine, glow: 1.5 }) : null; }
