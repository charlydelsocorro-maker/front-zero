// outfit-aerostier.js — FRONT ZÉRO: AÉROSTIER, a Prestige outfit (the tier above Légendaire, sold for Éclats). Original design: a high-altitude
// aeronaut and parachutist. A weathered leather flight jacket with a knitted waistband and cuffs, a storm flap with snaps, slanted zip pockets,
// shoulder straps and elbow patches under a deep shearling collar with tufts; flared breeches with knee patches tucked into tall laced jump boots
// (a knife on the right boot); a full parachute harness (lift webs, chest strap, leg loops, adjusters, D-rings) with its main pack on the back
// (closing flaps, cones and pins, opening bands, a ripcord in its housing) and a reserve pack on the belly; a leather flight cap with earphone
// cups, goggles with brass cups, an oxygen mask with its ribbed hose to a chest regulator (gauge and flow blinker), a silk scarf whose two tails
// fly from the pack (cloth rig, 16 bones); leather gauntlets with an altimeter and a compass on the wrists. No insignia, no text, no real brand.
// Face: the soldier's own face (outfit-kit.js REFIT face) shows between the cap's brow and the mask; the goggles are pushed up on the cap, the
// earphones cover the ears; every head piece sits on the shared head (outfit-kit.js headSurf, broad face) at 4 mm or more over the skin.
// Animated light: the luminous dials and the oxygen blinker breathe with the wearer (one colour per material per frame, as CONNÉTABLE).
// Public: OUTFIT_SETS, outfitById, prepareOutfits(yieldFn), attachOutfit(soldier, id, {team, lod}), fpArms(id), outfitTriangles, outfitPartStats.
import { BONE as B, SLOT as S, T, lerp, clamp, sstep, blend2, torsoSkin, armSkin, legSkin, legJoin, buildSuit, buildGlove, buildBoot, buildPouch, buildHose, mapAt, faceTo, screw, stitchLine, buckleAt, panel, strapAlong, carabiner, coilCable, makeClothDef, clothSkin, defineOutfitSet, planeMap, REFIT } from './outfit-kit.js?v=rc10.11';
import { skullPt, outHead, HEAD_C, frameMap, ringPt, hash, pkey, sqBlock, breathingLight, guardCloth, keepBehind, prestigeArms, srgb, mixc, setc, tileNoise } from './outfit-prestige-lib.js?v=rc10.11';

const TAU = Math.PI * 2;
const LANGS = ['fr', 'en', 'es', 'de', 'pt', 'it'];
const lang = () => { try { return (typeof document !== 'undefined' && document.documentElement && document.documentElement.lang) || 'fr'; } catch { return 'fr'; } };
const pick = a => a[Math.max(0, LANGS.indexOf(lang()))] || a[0];
/** Names in fr, en, es, de, pt, it. The shop and the wardrobe print "<name> <colorway>": both follow the game's language. */
export const NAMES = ['AÉROSTIER', 'AERONAUT', 'AEROSTERO', 'LUFTSCHIFFER', 'AEROSTEIRO', 'AEROSTIERE'];
/** Éclats, set from the measured detail (see the notes of the Prestige tier): the same for every colourway of the set. */
export const PRICE = 3300;       // detail index 1.66 x ÉCLIPSE (2 000): .handoff/premium/scripts/out/stats.json

// cloth = breeches and balaclava (wool), cloth2 = shearling, plate = jacket leather, plate2 = canvas and webbing, rubber = mask, hoses, boots and
// gloves, metal = brass, accent = signal red (ripcord handles, valve ring, scarf stripes), glow = luminous dial paint, visor = goggle lenses,
// team = the silk scarf and the armbands (the side's colour in team modes)
const PBR = { cloth: [.9, 0, 0, .9], cloth2: [.95, 0, 0, 1], plate: [.4, .06, 0, 0], plate2: [.86, 0, 0, .7], rubber: [.38, .04, 0, .1], metal: [.24, .94, .06, 0], accent: [.42, .05, .1, 0], glow: [.3, 0, 2.2, 0], visor: [.06, .6, .05, 0], team: [.3, .04, .05, .18] };
const CW = (id, names, pal) => ({ id, setId: 'aerostier', get name() { return pick(NAMES); }, get colorway() { return pick(names); }, names: NAMES, colorways: names, rarity: 'prestige', price: { eclats: PRICE }, palette: { pbr: PBR, ...pal } });
export const OUTFIT_SETS = [
  CW('aerostier-cuir', ['Cuir fauve', 'Tan Leather', 'Cuero leonado', 'Lohfarbenes Leder', 'Couro fulvo', 'Cuoio fulvo'],
    { cloth: 0x6a6446, cloth2: 0xb9a783, plate: 0x5b3521, plate2: 0x5a5b3b, rubber: 0x211a14, metal: 0xb4873a, accent: 0xb0261c, glow: 0xc8f07a, visor: 0x4a300f, team: 0x8a2a22, rim: 0x6d6a62, lift: .02, fpGlove: 0x2c2118,
      pattern: { type: 5, scale: 15, strength: .26, a: 0x3a2f22, b: 0x24201a, plates: 1 } }),
  CW('aerostier-nuit', ['Saut de nuit', 'Night Drop', 'Salto nocturno', 'Nachtsprung', 'Salto noturno', 'Lancio notturno'],
    { cloth: 0x2f302b, cloth2: 0x7a756c, plate: 0x1f1d1c, plate2: 0x2f342a, rubber: 0x141312, metal: 0x8f7447, accent: 0x9c1e18, glow: 0x9cf0e4, visor: 0x101519, team: 0x5f7590, rim: 0x707580, lift: .045, fpGlove: 0x181614,
      pattern: { type: 5, scale: 15, strength: .2, a: 0x3c3b36, b: 0x151515, plates: 1 } }),
  CW('aerostier-givre', ['Givre d’altitude', 'Altitude Frost', 'Escarcha de altura', 'Höhenreif', 'Geada de altitude', 'Brina d’alta quota'],
    { cloth: 0x5d646a, cloth2: 0xe2e0da, plate: 0x47525d, plate2: 0x7c8286, rubber: 0x1d2226, metal: 0x9ca5ad, accent: 0xd2602a, glow: 0x8fe8ff, visor: 0x18303c, team: 0x2e5a86, rim: 0x5a646e, lift: .012, fpGlove: 0x2a3036,
      pattern: { type: 1, scale: 15, strength: .22, a: 0x8d979f, b: 0x3f4850 } }),
];

// ---------------------------------------------------------------- the jacket: section [y, rx, rz front, rz back], a super-ellipse over the suit
const JT = [[.95, .176, .138, .134], [1.0, .177, .138, .134], [1.06, .188, .146, .141], [1.14, .192, .149, .143], [1.22, .201, .155, .147], [1.3, .209, .16, .15], [1.37, .21, .157, .148], [1.42, .197, .146, .138], [1.455, .168, .126, .118], [1.48, .134, .104, .098], [1.505, .106, .09, .086]];
const jtAt = y => { if (y <= JT[0][0]) return JT[0]; for (let i = 0; i < JT.length - 1; i++) { const a = JT[i], b = JT[i + 1]; if (y <= b[0]) { const t = (y - a[0]) / (b[0] - a[0]); return a.map((v, k) => lerp(v, b[k], t)); } } return JT[JT.length - 1]; };
/** A point on the jacket: a = angle (0 front, + toward his right), y height, off outward. */
const jP = (a, y, off = 0) => { const r = jtAt(y); return ringPt(a, y, r[1] + off, r[2] + off, r[3] + off, .004); };
const jMap = (u, v, h) => jP(u, v, h);
const flat = (x, y, z) => [x, 0, z - .004];
const jFold = (m, a, y) => (m.lod === 2 ? 0 : .0045 * Math.sin(a * 5 + y * 17) * sstep(1.2, 1.05, y) + .0028 * Math.sin(a * 9 - y * 23) * sstep(1.3, 1.45, y));
/** Ribbed knit band: rings of n points, every other one pushed out at close range. */
function knit(m, ys, at, ribs, o) {
  const n = m.lod === 0 ? ribs * 2 : m.seg(ribs, 10);
  m.loft(ys.map((y, j) => Array.from({ length: n }, (_, i) => at(i / n * TAU - Math.PI, y, m.lod === 0 && j > 0 && j < ys.length - 1 ? (i % 2 ? .0028 : -.0008) : 0))), { crease: 180, ...o });
}

function jacket(m) {
  const n = m.seg(44, 12), ys = []; for (let y = 1.0; y < 1.5; y += m.lod === 0 ? .025 : m.lod === 1 ? .06 : .125) ys.push(y); ys.push(1.505);
  m.grid(n, ys.length - 1, (u, v) => { const a = u * TAU - Math.PI, y = ys[Math.round(v * (ys.length - 1))]; return jP(a, y, jFold(m, a, y)); }, { wrapU: true, slot: S.PLATE, skin: torsoSkin, crease: 180, out: flat, ao: (x, y) => .72 + .28 * sstep(1.0, 1.14, y) });
  // knitted waistband, tucked up inside the jacket's hem
  knit(m, [.932, .94, .99, 1.02], (a, y, d) => ringPt(a, y, .171 + d, .133 + d, .129 + d, .004), 48, { slot: S.CLOTH, skin: torsoSkin, out: flat, ao: .82, capA: false });
  // storm flap over the zip, with snaps
  panel(m, (u, v, h) => jP(u, v, h + .0012), -.05, .17, 1.012, 1.468, { t: .006, nu: 3, nv: m.seg(12, 3), slot: S.PLATE, skin: torsoSkin, out: flat, edge: .18, round: .25 });
  if (m.keep(1)) for (const y of [1.07, 1.19, 1.31, 1.42]) { const [p, d] = mapAt(jMap, .06, y, .0075); m.revolve([[.0002, .0024], [.0052, .0016], [.006, 0]], { sides: m.keep(0) ? 10 : 6, slot: S.METAL, skin: torsoSkin, m: faceTo(p, d), crease: 50 }); }
  if (m.keep(0)) {
    // welts: the yoke seam front and back, the side seams
    m.tube(Array.from({ length: 49 }, (_, i) => { const a = i / 48 * TAU - Math.PI, y = 1.345 + .018 * Math.max(0, -Math.cos(a)); return jP(a, y, .0016 + jFold(m, a, y)); }), .0024, { slot: S.PLATE, skin: torsoSkin, sides: 4, n: 60, cap: false, crease: 70 });
    for (const s of [-1, 1]) for (const a0 of [Math.PI / 2, 2.05, 2.55]) m.tube(Array.from({ length: 9 }, (_, i) => { const y = lerp(1.01, a0 > 2 ? 1.35 : 1.4, i / 8), a = s * (a0 + (a0 > 2 ? .06 * Math.sin(i / 8 * Math.PI) : 0)); return jP(a, y, .0016 + jFold(m, a, y)); }), .0022, { slot: S.PLATE, skin: torsoSkin, sides: 4, n: 12, cap: false });
  }
  // action back: a half-belt across the lower back on two buttons, side adjusters at the waist with brass buckles
  if (m.keep(1)) { panel(m, (u, v, h) => jP(u, v, h + .0015 + jFold(m, u, v)), 2.25, TAU - 2.25, 1.03, 1.065, { t: .005, nu: m.seg(10, 4), nv: 2, slot: S.PLATE, skin: torsoSkin, out: flat, edge: .2, round: .3 });
    for (const s of [-1, 1]) { const [p, d] = mapAt(jMap, s * 2.35, 1.0475, .0085); m.revolve([[.0002, .0026], [.0058, .0018], [.0066, 0]], { sides: m.keep(0) ? 10 : 6, slot: S.METAL, skin: torsoSkin, m: faceTo(p, d), crease: 50 });
      panel(m, (u, v, h) => jP(u, v, h + .0015), s < 0 ? -1.95 : 1.55, s < 0 ? -1.55 : 1.95, 1.0, 1.03, { t: .004, nu: 3, nv: 2, slot: S.PLATE, skin: torsoSkin, out: flat, edge: .2, round: .4 });
      const [q, e] = mapAt(jMap, s * 1.6, 1.015, .006); buckleAt(m, q, e, { up: [0, 1, 0], w: .022, d: .016, t: .0026, skin: torsoSkin, slot: S.METAL }); } }
  // slanted chest pockets with zips, hand-warmer pockets low on the front
  for (const s of [-1, 1]) {
    const lo = u => 1.185 + .17 * (Math.abs(u) - .42), hi = u => lo(u) + .026;
    panel(m, (u, v, h) => jP(u, v, h + .0014 + jFold(m, u, v)), s < 0 ? -.98 : .42, s < 0 ? -.42 : .98, lo, hi, { t: .0045, nu: m.seg(8, 3), nv: 2, slot: S.PLATE, skin: torsoSkin, out: flat, edge: .2, round: .3 });
    if (m.keep(1)) {
      m.tube(Array.from({ length: 7 }, (_, i) => { const u = s * lerp(.45, .95, i / 6); return jP(u, lo(u) + .013, .0064 + jFold(m, u, lo(u) + .013)); }), .0019, { slot: S.METAL, skin: torsoSkin, sides: 4, n: 10 });
      const u = s * .93, [p, d] = mapAt(jMap, u, lo(u) + .013, .0075), M = faceTo(p, d, [0, 1, 0]);
      m.box([0, .001, -.008], [.007, .003, .016], .0012, { slot: S.METAL, skin: torsoSkin, m: M });
      if (m.keep(0)) m.tube([[-.0028, .002, -.016], [0, .0025, -.0205], [.0028, .002, -.016]].map(q => { const e = M.elements; return [e[0] * q[0] + e[4] * q[1] + e[8] * q[2] + e[12], e[1] * q[0] + e[5] * q[1] + e[9] * q[2] + e[13], e[2] * q[0] + e[6] * q[1] + e[10] * q[2] + e[14]]; }), .0012, { slot: S.ACCENT, skin: torsoSkin, sides: 3, n: 4 });       // a red pull tab
      panel(m, (u2, v, h) => jP(u2, v, h + .0012 + jFold(m, u2, v)), s * .86 - .03, s * .86 + .03, 1.03, 1.15, { t: .004, nu: 2, nv: m.seg(5, 2), slot: S.PLATE, skin: torsoSkin, out: flat, edge: .25, round: .4 });
    }
    // shoulder straps (epaulettes), buttoned at the collar
    if (m.keep(1)) {
      const ep = (u, v, h) => { const y = lerp(1.425, 1.497, v); return jP(s * Math.PI / 2 + u, y, h + .002); };
      panel(m, ep, -.09, .09, 0, 1, { t: .0045, nu: 2, nv: m.seg(6, 2), slot: S.PLATE, skin: (x, y) => { const w = .4 * sstep(1.45, 1.42, y); return w > .01 ? [B.CHE, 1 - w, s < 0 ? B.UAL : B.UAR, w] : [B.CHE, 1]; }, out: flat, edge: .2, round: .5 });
      const [p, d] = mapAt(ep, 0, .82, .0068); m.revolve([[.0002, .0028], [.0058, .0018], [.0066, 0]], { sides: m.keep(0) ? 10 : 6, slot: S.METAL, skin: B.CHE, m: faceTo(p, d), crease: 50 });
    }
  }
}

// ---------------------------------------------------------------- sleeves: leather over the suit, knitted cuffs, elbow patches, armbands, a pen pocket
const SLV = [[1.475, .05], [1.445, .078], [1.4, .086], [1.34, .087], [1.27, .084], [1.2, .081], [1.155, .079], [1.1, .077], [1.04, .074], [.995, .07], [.972, .068]];
const slR = y => { for (let i = 0; i < SLV.length - 1; i++) { const a = SLV[i], b = SLV[i + 1]; if (y <= a[0] && y >= b[0]) return lerp(a[1], b[1], (a[0] - y) / (a[0] - b[0])); } return y > SLV[0][0] ? SLV[0][1] : SLV[SLV.length - 1][1]; };
/** A point on the sleeve of arm s: a = angle round the arm (0 outward, + toward the front), y height. */
const slP = (s, a, y, off = 0) => { const R = slR(y) + off; return [s * (.2 + R * Math.cos(a)), y, -R * 1.03 * Math.sin(a)]; };
const slFold = (m, s, a, y) => (m.lod === 2 ? 0 : .005 * Math.sin(a * 2 + y * 21 + s) * sstep(1.3, 1.1, y) + .0035 * Math.sin(a * 3 - y * 31) * Math.exp(-(((y - 1.16) / .05) ** 2)));
function sleeves(m) {
  for (const s of [-1, 1]) {
    const sk = armSkin(s), nA = m.seg(16, 7), ys = m.lod === 0 ? SLV.map(r => r[0]).concat([1.36, 1.3, 1.24, 1.18, 1.13, 1.07, 1.02]).sort((a, b) => b - a) : SLV.map(r => r[0]).filter((_, i) => m.lod === 1 || i % 2 === 0 || i === SLV.length - 1);
    m.loft(ys.map(y => Array.from({ length: nA }, (_, k) => { const a = k / nA * TAU; return slP(s, a, y, slFold(m, s, a, y)); })), { slot: S.PLATE, skin: sk, crease: 180, capA: true, out: (x, y, z) => [x - s * .2, y > 1.46 ? .5 : 0, z], ao: (x, y) => .74 + .26 * sstep(1.02, 1.3, y) });
    // knitted cuff between the sleeve and the gauntlet
    knit(m, [.985, .975, .945, .935], (a, y, d) => [s * .2 + (lerp(.058, .063, (y - .935) / .05) + d) * Math.cos(a), y, -(lerp(.058, .063, (y - .935) / .05) + d) * 1.03 * Math.sin(a)], 24, { slot: S.CLOTH, skin: s < 0 ? B.FAL : B.FAR, out: (x, y, z) => [x - s * .2, 0, z], ao: .8 });
    // armband in the side's colour
    m.revolve([[.0885, .012], [.0912, .009], [.0912, -.009], [.0885, -.012]], { sides: m.seg(18, 8), slot: S.TEAM, skin: s < 0 ? B.UAL : B.UAR, m: T(s * .2, 1.385, 0, 0, 0, 0, 1, 1, 1.03), crease: 50 });
    // elbow patch on the back of the elbow
    if (m.keep(1)) panel(m, (u, v, h) => slP(s, u, v, h + .0012 + slFold(m, s, u, v)), -Math.PI / 2 - .75, -Math.PI / 2 + .75, 1.1, 1.215, { t: .0045, nu: m.seg(6, 3), nv: m.seg(4, 2), slot: S.PLATE, skin: sk, out: (x, y, z) => [x - s * .2, 0, z], edge: .18, round: .55, dome: .002 });
  }
  // pen pocket on the left upper sleeve, two pens
  if (m.keep(1)) {
    const M = T(-.2 - .086, 1.29, -.012, 0, -Math.PI / 2, 0);
    buildPouch(m, .042, .07, .014, M, { slot: S.PLATE, slotFlap: S.PLATE, slotTab: S.METAL, skin: B.UAL, flap: .32 });
    if (m.keep(0)) for (const dz of [-.008, .008]) m.tube([[-.2 - .093, 1.315, -.012 + dz], [-.2 - .093, 1.337, -.012 + dz]], .0033, { slot: dz < 0 ? S.METAL : S.ACCENT, skin: B.UAL, sides: 6, n: 2 });
  }
}

// ---------------------------------------------------------------- the shearling collar: a fat roll on the shoulders, tufts at close range
const CA0 = .62;
const colU = u => -CA0 - u * (TAU - 2 * CA0);
function collarFrame(u) {
  const a = colU(u), f = (Math.cos(a) + 1) / 2, end = sstep(.82, .97, f);
  const yIn = 1.538 - .05 * f * f - .04 * end, rIn = .086 + .016 * f;
  const pin = ringPt(a, yIn, rIn, rIn * .95, rIn * 1.02, .004);
  const yOut = 1.466 - .056 * f * f - .055 * end, w = 1 - .45 * end;
  const po = ringPt(a, yOut, .186 - .014 * f, .152, .16, .004), pout = [lerp(pin[0], po[0], w), lerp(pin[1], po[1], w), lerp(pin[2], po[2], w)];
  return { pin, pout, T: .032 * (1 - .45 * end), a };
}
/** Point of the collar: u along it (0 his left front, 1 his right front, through the back), th round its section (0 outer edge, pi/2 the top). */
function collarPt(u, th, off = 0) {
  const F = collarFrame(u), d = [F.pout[0] - F.pin[0], F.pout[1] - F.pin[1], F.pout[2] - F.pin[2]], W = Math.hypot(...d), D = d.map(x => x / W);
  const N0 = [-D[0] * D[1], 1 - D[1] * D[1], -D[2] * D[1]], nl = Math.hypot(...N0), N = N0.map(x => x / nl);
  const c = [(F.pin[0] + F.pout[0]) / 2 + N[0] * F.T * .4, (F.pin[1] + F.pout[1]) / 2 + N[1] * F.T * .4, (F.pin[2] + F.pout[2]) / 2 + N[2] * F.T * .4];
  const cs = Math.cos(th), sn = Math.sin(th), up = sn > 0 ? 1 : .55, rr = W / 2 + off, hh = (F.T / 2 + off) * up;
  return [c[0] + D[0] * cs * rr + N[0] * sn * hh, c[1] + D[1] * cs * rr + N[1] * sn * hh, c[2] + D[2] * cs * rr + N[2] * sn * hh];
}
function collar(m) {
  const nu = m.seg(46, 14), nt = m.seg(12, 6);
  m.grid(nt, nu, (a, b) => collarPt(b, a * TAU), { wrapU: true, capA: true, capB: true, slot: S.CLOTH2, skin: (x, y) => blend2(B.CHE, B.NEC, y, 1.53, .03), crease: 180, out: (x, y, z) => [x, (y - 1.4) * 1.5, z - .004], ao: (x, y) => .7 + .3 * sstep(1.42, 1.5, y) });
  if (!m.keep(0)) return;
  // tufts: on the top of the roll and along its outer edge, leaning outward
  for (let i = 0; i < 230; i++) {
    const u = hash(i, 3), edge = i % 5 === 0, th = edge ? (hash(i, 5) - .5) * .7 : .35 + hash(i, 7) * 1.9;
    const p = collarPt(u, th, -.002), q = collarPt(u, th, .008), n = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], L = .0028 + .0034 * hash(i, 9), tw = (hash(i, 11) - .5) * .004;
    const tip = [p[0] + n[0] / .01 * L + tw, p[1] + n[1] / .01 * L + (edge ? -.003 : .001), p[2] + n[2] / .01 * L - tw];
    m.tube([p, [lerp(p[0], tip[0], .55) + tw * .4, lerp(p[1], tip[1], .55), lerp(p[2], tip[2], .55)], tip], t => .0052 * (1 - .55 * t), { slot: S.CLOTH2, skin: (x, y) => blend2(B.CHE, B.NEC, y, 1.53, .03), sides: 4, n: 2, crease: 180, ao: .8 });
  }
}

// ---------------------------------------------------------------- breeches (flared at the thigh), boots
const BR = [[1.0, .088, 0], [.96, .094, 0], [.9, .1, .25], [.84, .102, .6], [.78, .1, 1], [.72, .094, .8], [.66, .087, .35], [.6, .081, .1], [.55, .077, 0], [.5, .075, 0], [.45, .073, 0], [.41, .072, 0], [.375, .07, 0]];
const brAt = y => { for (let i = 0; i < BR.length - 1; i++) { const a = BR[i], b = BR[i + 1]; if (y <= a[0] && y >= b[0]) { const t = (a[0] - y) / (a[0] - b[0]); return [lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; } } return y > 1 ? [BR[0][1], 0] : [BR[BR.length - 1][1], 0]; };
const brC = (s, y) => s * lerp(.1, .083, sstep(.86, 1.0, y));
/** A point on the breeches of leg s: a = angle (0 front, sin(a) toward +x), y height. */
const brP = (s, a, y, off = 0, fold = 0) => { const [r, fl] = brAt(y), lat = Math.max(0, s * Math.sin(a)), R = r + .003 * fl + .014 * fl * lat ** 1.6 + .011 * Math.exp(-(((y - .434) / .019) ** 2)) + off + fold, zk = 1.04 + .1 * sstep(.86, 1.0, y) * Math.max(0, -Math.cos(a)); const p = [brC(s, y) + R * Math.sin(a), y, .004 - R * zk * Math.cos(a)]; return legJoin(p, s, brC(s, y), R, sstep(.84, .92, y)); };
const brFold = (m, s, a, y) => (m.lod === 2 ? 0 : .007 * Math.sin(a * 3 + y * 23 + s) * sstep(.42, .6, y) * (1 - sstep(.86, .96, y)) + .0045 * Math.sin(a * 5 - y * 41 + s) * sstep(.6, .75, y) * (1 - sstep(.85, .95, y)) + .005 * Math.sin(a * 4 - y * 37) * Math.exp(-(((y - .51) / .045) ** 2)) + (m.lod === 0 ? .006 * Math.sin(a * 7 + s) * Math.exp(-(((y - .405) / .02) ** 2)) : 0));
function breeches(m) {
  for (const s of [-1, 1]) {
    const nL = m.seg(20, 8), ys = []; for (let y = 1.0; y > .37; y -= m.lod === 0 ? .03 : m.lod === 1 ? .07 : .14) ys.push(y); ys.push(.375);
    m.loft(ys.map(y => Array.from({ length: nL }, (_, k) => { const a = k / nL * TAU; return brP(s, a, y, 0, brFold(m, s, a, y)); })), { slot: S.CLOTH, skin: legSkin(s), crease: 180, capA: true, out: (x, y, z) => [x - s * .1, y > .98 ? .3 : 0, z], ao: (x, y) => .7 + .3 * sstep(.4, .7, y) * (1 - .25 * sstep(.9, .98, y)) });
    // side seam (a welt down the outside of the leg) and leather knee patches
    if (m.keep(0)) m.tube(Array.from({ length: 12 }, (_, i) => { const y = lerp(.97, .43, i / 11), a = s * Math.PI / 2; return brP(s, a, y, .0018, brFold(m, s, a, y)); }), .0021, { slot: S.CLOTH, skin: legSkin(s), sides: 4, n: 26, cap: false });
    if (m.keep(1)) panel(m, (u, v, h) => brP(s, u, v, h + .0012, brFold(m, s, u, v)), -.75, .75, .445, .585, { t: .004, nu: m.seg(7, 3), nv: m.seg(5, 2), slot: S.PLATE, skin: (x, y) => blend2(s < 0 ? B.SHL : B.SHR, s < 0 ? B.THL : B.THR, y, .515, .045), out: (x, y, z) => [x - s * .1, 0, z], edge: .16, round: .5, dome: .002 });
  }
  // a cargo pocket on the left thigh, a flat map pocket with a flap on the right one
  if (m.keep(1)) buildPouch(m, .07, .095, .03, T(-.1 - .118, .72, -.012, 0, -Math.PI / 2 - .18, 0), { slot: S.CLOTH, slotFlap: S.PLATE, slotTab: S.METAL, skin: B.THL, flap: .34 });
  if (m.keep(1)) buildPouch(m, .05, .06, .02, T(-.1 - .03, .8, -.098, -.08, Math.PI - .25, 0), { slot: S.CLOTH, slotFlap: S.PLATE, slotTab: S.METAL, skin: B.THL, flap: .4 });
  if (m.keep(1)) { const mp = (u, v, h) => brP(1, u, v, h + .0014); panel(m, mp, .55, 1.25, .64, .8, { t: .0035, nu: 4, nv: 4, slot: S.CLOTH, skin: B.THR, out: (x, y, z) => [x - .1, 0, z], edge: .12, round: .3 });
    panel(m, (u, v, h) => mp(u, v, h + .0035), .53, 1.27, .755, .805, { t: .004, nu: 4, nv: 2, slot: S.CLOTH, skin: B.THR, out: (x, y, z) => [x - .1, 0, z], edge: .2, round: .35 });
    if (m.keep(0)) for (const u of [.72, 1.08]) { const [p, d] = mapAt(mp, u, .765, .0085); m.revolve([[.0002, .0022], [.0045, .0012], [.005, 0]], { sides: 8, slot: S.METAL, skin: B.THR, m: faceTo(p, d), crease: 50 }); } }
}
const BOOT = [[.115, .064], [.15, .064], [.2, .068], [.255, .073], [.3, .076], [.35, .078], [.395, .08], [.41, .081]];
function boots(m) {
  for (const s of [-1, 1]) {
    buildBoot(m, s, { slot: S.RUBBER, slotToe: S.RUBBER, slotRand: S.RUBBER, slotSole: S.RUBBER, slotMid: S.RUBBER, slotTongue: S.RUBBER, slotPanel: S.RUBBER, slotWelt: S.RUBBER });
    const x = s * .1, FO = s < 0 ? B.FOL : B.FOR, SH = s < 0 ? B.SHL : B.SHR, skin = (px, py) => blend2(FO, SH, py, .17, .03), n = m.seg(16, 7);
    const rows = m.lod === 2 ? [BOOT[0], BOOT[3], BOOT[7]] : BOOT;
    // tall shaft, opened in front for the lacing (the tongue shows between the edges)
    m.loft(rows.map(([y, r]) => Array.from({ length: n }, (_, k) => { const a = k / n * TAU, fr = Math.exp(-((Math.atan2(Math.sin(a), Math.cos(a)) / .22) ** 2)); return [x + r * Math.sin(a), y, .006 - r * 1.1 * Math.cos(a) * (1 - .05 * fr)]; })), { slot: S.RUBBER, skin, crease: 180, capA: false, out: (px, py, pz) => [px - x, 0, pz - .006], ao: (px, py) => .78 + .22 * sstep(.15, .35, py) });
    if (m.keep(1)) {
      // rolled top, lacing edges, the strap and buckle round the top
      m.revolve([[.0805, .006], [.084, .002], [.083, -.004], [.0795, -.006]], { sides: m.seg(16, 8), slot: S.RUBBER, skin: SH, m: T(x, .405, .006, 0, 0, 0, 1, 1, 1.1), crease: 60 });
      for (const k of [-1, 1]) m.tube(Array.from({ length: 6 }, (_, i) => { const y = lerp(.13, .39, i / 5), r = BOOT.find(b => b[0] >= y)?.[1] ?? .08, a = k * .19; return [x + (r + .002) * Math.sin(a), y, .006 - (r + .002) * 1.1 * Math.cos(a)]; }), .0032, { slot: S.RUBBER, skin, sides: 4, n: 8 });
      m.revolve([[.0795, .009], [.0815, .006], [.0815, -.006], [.0795, -.009]], { sides: m.seg(16, 8), slot: S.RUBBER, skin: SH, m: T(x, .36, .006, 0, 0, 0, 1, 1, 1.1), crease: 50 });
      buckleAt(m, [x + s * .0815, .36, .006], [s, 0, 0], { up: [0, 0, 1], w: .02, d: .018, t: .0028, skin: SH, slot: S.METAL });
    }
  }
  // jump knife in its sheath on the right boot
  if (m.keep(1)) {
    const SH = B.SHR, M = T(.1 + .086, .285, .006, 0, 0, -.06);
    sqBlock(m, [0, 0, 0], [.009, .055, .019], { p: 3, slot: S.PLATE, skin: SH, m: M, nu: 10, nv: 6 }); m.surf;
    const at = q => { const e = M.elements; return [e[0] * q[0] + e[4] * q[1] + e[8] * q[2] + e[12], e[1] * q[0] + e[5] * q[1] + e[9] * q[2] + e[13], e[2] * q[0] + e[6] * q[1] + e[10] * q[2] + e[14]]; };
    m.tube([at([.003, .058, 0]), at([.004, .095, 0])], t => .0075 - .0015 * t, { slot: S.RUBBER, skin: SH, sides: 6, n: 4 });
    m.box(at([.003, .058, 0]), [.008, .005, .03], .0015, { slot: S.METAL, skin: SH });
    m.revolve([[.0084, .0015], [.0084, -.0015]], { sides: 6, slot: S.METAL, skin: SH, m: T(...at([.004, .097, 0])) });
    m.revolve([[.0812, .007], [.0832, .004], [.0832, -.004], [.0812, -.007]], { sides: m.seg(14, 7), slot: S.PLATE, skin: SH, m: T(.1, .31, .006, 0, 0, 0, 1, 1, 1.1), crease: 50 });
  }
}

// ---------------------------------------------------------------- gloves: leather gauntlets, an altimeter (left) and a compass (right)
function gauge(m, p, n, up, R, skin, kind) {
  const M = faceTo(p, n, up), fm = frameMap(M);
  m.revolve([[.0002, .0105], [R * .86, .0105], [R, .009], [R * 1.04, .003], [R * .95, 0]], { sides: m.keep(0) ? 18 : 10, slot: S.METAL, skin, m: M, crease: 45 });
  m.revolve([[.0002, .0108], [R * .8, .0108]], { sides: m.keep(0) ? 16 : 8, slot: S.GLOW, skin, m: M.clone().multiply(T(0, .0004, 0)), crease: 80 });
  if (!m.keep(1)) return;
  m.revolve([[R * .78, .0122], [R * .9, .0118], [R * .92, .0105]], { sides: m.keep(0) ? 18 : 10, slot: S.METAL, skin, m: M, crease: 50 });       // bezel
  if (kind === 'alt') { m.plate([[-.0007, 0], [.0007, 0], [.0004, R * .7], [-.0004, R * .7]], (u, v, h) => fm(u, v, h + .0114), { t: .0006, bevel: .0002, slot: S.RUBBER, skin, round: 0, inner: 0 }); m.plate([[-.0009, 0], [.0009, 0], [.0005, R * .5], [-.0005, R * .5]], (u, v, h) => { const c = Math.cos(2.1), sn = Math.sin(2.1); return fm(u * c - v * sn, u * sn + v * c, h + .0117); }, { t: .0006, bevel: .0002, slot: S.RUBBER, skin, round: 0, inner: 0 }); }
  else { m.plate([[0, R * .66], [.0022, 0], [0, -R * .66], [-.0022, 0]], (u, v, h) => fm(u, v, h + .0114), { t: .0008, bevel: .0003, slot: S.ACCENT, skin, round: 0, inner: 0 }); }
  if (m.keep(0)) for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, r0 = R * .62, r1 = R * (i % 3 ? .7 : .76); m.tube([fm(Math.cos(a) * r0, Math.sin(a) * r0, .0112), fm(Math.cos(a) * r1, Math.sin(a) * r1, .0112)], .00045, { slot: S.RUBBER, skin, sides: 3, n: 2, cap: false }); }
  m.box(fm(0, 0, 0), [R * 2.1, .003, .016], .001, { slot: S.RUBBER, skin, m: null });
}
function hands(m) {
  for (const s of [-1, 1]) {
    const F = s < 0 ? B.FAL : B.FAR, x = s * .2;
    buildGlove(m, s, { slot: S.RUBBER, slotCuff: S.RUBBER, slotBand: S.RUBBER, guard: false, cuff: false });
    // gauntlet: flares over the knitted cuff, a rolled edge and a strap
    m.revolve([[.049, .9], [.054, .915], [.061, .94], [.0685, .962], [.0715, .968], [.069, .972]], { sides: m.seg(18, 8), slot: S.RUBBER, skin: F, m: T(x, 0, 0, 0, 0, 0, 1, 1, 1.04), crease: 55, capA: false });
    if (m.keep(1)) { m.revolve([[.0545, .925], [.057, .921], [.0575, .913], [.0555, .91]], { sides: 16, slot: S.RUBBER, skin: F, m: T(x, 0, 0, 0, 0, 0, 1, 1, 1.05), crease: 50 }); buckleAt(m, [x - s * .002, .917, -.059], [0, 0, -1], { w: .012, d: .012, t: .0022, skin: F, slot: S.METAL }); }
    // wrist instrument on the gauntlet's outer face
    gauge(m, [x + s * .066, .942, -.004], [s, .08, -.12], [0, 1, 0], .019, F, s < 0 ? 'alt' : 'cmp');
  }
}

// ---------------------------------------------------------------- the head: knitted balaclava, leather flight cap, earphones, goggles, oxygen mask
const H = B.HEA;
const neckSkin = (x, y) => (y > 1.56 ? blend2(B.NEC, B.HEA, y, 1.6, .03) : blend2(B.CHE, B.NEC, y, 1.51, .03));
/** The neck under the open face: a knitted roll neck up under the jaw (the soldier's head is drawn without its neck). */
function neck(m) {
  const n = m.seg(18, 8), ys = m.lod === 0 ? [1.47, 1.5, 1.525, 1.545, 1.562, 1.574] : [1.47, 1.525, 1.574];
  m.loft(ys.map(y => Array.from({ length: n }, (_, i) => { const a = i / n * TAU - Math.PI, t = (y - 1.47) / .12, r = lerp(.07, .058, t) * (1 + (m.lod === 2 ? 0 : .025 * Math.sin(a * 6 + y * 60))); return [r * Math.sin(a), y, lerp(.012, .0, t) - r * .98 * Math.cos(a)]; })), { slot: S.CLOTH, skin: neckSkin, crease: 180, capB: true, out: (x, y, z) => [x, 0, z - .006], ao: .72 });
}
const capLo = lon => { const al = Math.abs(lon); return lerp(.31, -.62, sstep(.95, 1.25, al)) + .28 * sstep(2.0, 2.5, al); };
const capP = (lon, lat, off = 0) => { const al = Math.abs(lon), ear = Math.exp(-(((al - 1.62) / .36) ** 2)) * Math.exp(-(((lat + .12) / .34) ** 2)); return skullPt(lon, lat, .0078 + .019 * ear + off, 0); };       // 2.7 cm over the ears (they stand 2 cm off the skull)
function cap(m) {
  const nu = m.seg(40, 12), nv = m.seg(11, 5);
  m.grid(nu, nv, (u, v) => { const lon = u * TAU - Math.PI; return capP(lon, lerp(capLo(lon), 1.5707, v ** .85)); }, { wrapU: true, capB: true, slot: S.PLATE, skin: H, crease: 180, out: outHead, ao: (x, y) => .7 + .3 * sstep(1.64, 1.74, y) });
  // fleece rolled out along the edge
  m.tube(Array.from({ length: 49 }, (_, i) => { const lon = i / 48 * TAU - Math.PI; return capP(lon, capLo(lon) + .02, -.001); }), .0052, { slot: S.CLOTH2, skin: H, sides: m.keep(1) ? 5 : 3, n: m.seg(56, 16), cap: false, crease: 80 });
  // earphone housings: domed cups with a rim, their cable joined at the back
  for (const s of [-1, 1]) {
    const [p, d] = mapAt((u, v, h) => capP(s * 1.6 + u, -.12 + v, h), 0, 0, .004), M = faceTo(p, d, [0, 1, 0]);
    m.revolve([[.0002, .0085], [.014, .008], [.021, .005], [.0235, .001], [.0225, -.002]], { sides: m.seg(16, 8), slot: S.PLATE, skin: H, m: M, crease: 40 });
    if (m.keep(1)) m.revolve([[.0238, .0035], [.0255, .0015], [.0248, -.0005]], { sides: 16, slot: S.METAL, skin: H, m: M, crease: 50 });
    if (m.keep(0)) m.revolve([[.004, .0098], [.0075, .0094], [.0075, .0084]], { sides: 10, slot: S.METAL, skin: H, m: M, crease: 50 });
  }
  if (m.keep(0)) {
    // seams over the crown: welts from the brow to the nape, two side panels
    for (const lon of [0, -1.1, 1.1, Math.PI]) m.tube(Array.from({ length: 12 }, (_, i) => { const lat = lerp(capLo(lon) + .06, Math.PI / 2 - .02, i / 11); return capP(lon, lat, .001); }), .0018, { slot: S.PLATE, skin: H, sides: 4, n: 14, cap: false });
    m.tube(Array.from({ length: 25 }, (_, i) => { const lon = lerp(-2.6, 2.6, i / 24); return capP(lon, .72 + .05 * Math.cos(lon), .001); }), .0016, { slot: S.PLATE, skin: H, sides: 3, n: 30, cap: false });
  }
  // chin strap from the ear flaps under the jaw, its buckle on the right
  if (m.keep(1)) for (const s of [-1, 1]) strapAlong(m, [capP(s * 1.55, -.6, -.002), skullPt(s * 1.25, -.85, .013, 0), skullPt(s * .7, -1.08, .02, 0), skullPt(s * .12, -1.18, .022, 0)], .014, .0028, (x, y, z) => outHead(x, y, z), { slot: S.PLATE, skin: H, n: 8 });
  if (m.keep(1)) { const p = skullPt(.95, -.98, .02, 0), q = skullPt(.95, -.98, .03, 0); buckleAt(m, p, [q[0] - p[0], q[1] - p[1], q[2] - p[2]], { up: [1, .2, 0], w: .013, d: .012, t: .0022, skin: H, slot: S.METAL }); }
}
/** Centre and normal of eyecup s of the goggles. */
const GLAT = .54;
function cupAt(s) { const p = capP(s * .4, GLAT, .002), q = capP(s * .4, GLAT, .012), n = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(...n); return { p, n: n.map(x => x / l) }; }
function goggles(m) {
  for (const s of [-1, 1]) {
    const { p, n } = cupAt(s), M = faceTo(p, n, [0, 1, 0]).multiply(T(0, 0, 0, 0, 0, 0, 1.12, 1, .92)), R = .0185;
    m.revolve([[R * .9, -.001], [R * 1.18, .001], [R * 1.22, .006], [R * 1.08, .009]], { sides: m.seg(20, 8), slot: S.RUBBER, skin: H, m: M, crease: 55 });       // cushion
    m.revolve([[R * 1.06, .008], [R * 1.12, .012], [R * 1.08, .019], [R * .98, .0205], [R * .9, .02]], { sides: m.seg(20, 8), slot: S.METAL, skin: H, m: M, crease: 45 });       // brass cup
    m.ell([0, .0185, 0], [R * .93, .0045, R * .93], { slot: S.VISOR, skin: H, nu: m.keep(0) ? 18 : 10, nv: 4, v0: 0, v1: .5, m: M, capB: true });       // lens, a little domed
    if (m.keep(0)) { for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + .2; m.revolve([[.0002, .0012], [.0011, .0006], [.0012, 0]], { sides: 5, slot: S.METAL, skin: H, m: M.clone().multiply(T(Math.cos(a) * R * 1.12, .015, Math.sin(a) * R * 1.12, 0, 0, -Math.cos(a) * .6)), crease: 40 }); } }
  }
  // bridge between the cups, the strap round the cap with an adjuster at the back
  const a = cupAt(-1), b = cupAt(1);
  { const c = capP(0, GLAT + .02, .016); m.tube([[a.p[0] + a.n[0] * .014 + .016, a.p[1] + a.n[1] * .014, a.p[2] + a.n[2] * .014], c, [b.p[0] + b.n[0] * .014 - .016, b.p[1] + b.n[1] * .014, b.p[2] + b.n[2] * .014]], .0026, { slot: S.METAL, skin: H, sides: 5, n: 6 }); }
  for (const s of [-1, 1]) strapAlong(m, Array.from({ length: 9 }, (_, i) => { const lon = s * lerp(.78, Math.PI, i / 8); return capP(lon, lerp(GLAT, .4, Math.min(1, i / 3)) - .1 * sstep(2.3, 3.1, Math.abs(lon)), .0035); }), .021, .0026, (x, y, z) => outHead(x, y, z), { slot: S.PLATE2, skin: H, n: m.seg(12, 4) });
  if (m.keep(1)) { const p = capP(Math.PI, .3, .006), q = capP(Math.PI, .3, .016); buckleAt(m, p, [q[0] - p[0], q[1] - p[1], q[2] - p[2]], { up: [1, 0, 0], w: .026, d: .014, t: .0024, skin: H, slot: S.METAL }); }
}
const MASK_W = .78;
const maskTop = lon => -.035 - .3 * (lon / MASK_W) ** 2, maskBot = lon => -1.04 + .3 * (lon / MASK_W) ** 2;
const maskH = (lon, lat) => { const k = Math.max(0, 1 - (lon / MASK_W) ** 2), q = clamp((lat - maskBot(lon)) / (maskTop(lon) - maskBot(lon)), 0, 1); return .005 + .036 * k ** .9 * Math.sin(Math.PI * q) ** .6 * (1 - .35 * q); };
const maskP = (lon, lat, off = 0) => skullPt(lon, lat, maskH(lon, lat) + off, 1);
function oxygenMask(m) {
  const nu = m.seg(20, 8), nv = m.seg(14, 5);
  m.grid(nu, nv, (u, v) => { const lon = lerp(-MASK_W, MASK_W, u), lat = lerp(maskBot(lon), maskTop(lon), v); return maskP(lon, lat); }, { slot: S.RUBBER, skin: H, crease: 70, out: outHead, ao: (x, y) => .82 });
  // the rolled rim of the mask
  const rim = []; for (let i = 0; i <= 32; i++) { const t = i / 32; let lon, lat; if (t < .5) { lon = lerp(-MASK_W, MASK_W, t * 2); lat = maskTop(lon); } else { lon = lerp(MASK_W, -MASK_W, t * 2 - 1); lat = maskBot(lon); } rim.push(skullPt(lon, lat, .006, 1)); }
  m.tube(rim, .0038, { slot: S.RUBBER, skin: H, sides: m.keep(1) ? 5 : 3, n: m.seg(36, 12), cap: false, crease: 80 });
  // the valve at the mouth: a housing, a red ring, the elbow where the hose plugs in
  const vp = maskP(0, -.56, -.002), vq = maskP(0, -.56, .02), vn = [vq[0] - vp[0], vq[1] - vp[1] - .004, vq[2] - vp[2]], VM = faceTo(vp, vn, [0, 1, 0]);
  m.revolve([[.016, -.002], [.0175, .006], [.0165, .014], [.012, .0175], [.0002, .018]], { sides: m.seg(16, 8), slot: S.METAL, skin: H, m: VM, crease: 45 });
  if (m.keep(1)) m.revolve([[.0178, .0045], [.0188, .0062], [.0178, .0079]], { sides: 16, slot: S.ACCENT, skin: H, m: VM, crease: 50 });
  if (m.keep(0)) for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; m.box([Math.cos(a) * .0085, .0183, Math.sin(a) * .0085], [.0026, .0012, .006], .0004, { slot: S.RUBBER, skin: H, m: VM.clone().multiply(T(0, 0, 0, 0, -a, 0)) }); }
  // side straps to the cap with bayonet clips
  for (const s of [-1, 1]) {
    for (const [lat0, lat1, lon1] of [[-.32, -.02, 1.3], [-.72, -.5, 1.42]]) strapAlong(m, [skullPt(s * (MASK_W - .02), lat0, .008, 1), skullPt(s * 1.0, lerp(lat0, lat1, .5), .011, 0), capP(s * lon1, lat1, .002)], .012, .0024, (x, y, z) => outHead(x, y, z), { slot: S.RUBBER, skin: H, n: 6 });
    if (m.keep(1)) { const [p, d] = mapAt((u, v, h) => capP(s * 1.3 + u, -.02 + v, h), 0, 0, .004); m.box([0, .002, 0], [.01, .004, .014], .0015, { slot: S.METAL, skin: H, m: faceTo(p, d, [0, 1, 0]) }); }
  }
  // microphone lead from the left of the mask to a jack on the collar
  if (m.keep(1)) { const a = skullPt(-.7, -.6, .016, 1); coilCable(m, a, [-.085, 1.47, -.135], { skin: (x, y) => (y > 1.56 ? [H, 1] : [B.CHE, 1]), turns: 7, R: .005, r: .0014, slot: S.RUBBER }); }
}
function hose(m) {
  const v = maskP(0, -.6, .015);
  buildHose(m, [[v[0], v[1] - .012, v[2] - .004], [.008, 1.555, -.152], [.04, 1.49, -.172], [.075, 1.43, -.188], [.092, 1.385, -.2]], .0105, H, B.CHE, { ribs: 16, ribDepth: .22, sides: m.keep(1) ? 8 : 5, t0: .08, t1: .4, slot: S.RUBBER });
}

// ---------------------------------------------------------------- harness: lift webs, chest strap, leg loops, D-rings, ripcord, reserve
const WEB = .044, WT = .0052;
const webA = s => s * .44;
const legLoop = (s, a, off = 0) => brP(s, a, .835 + .035 * Math.cos(a), .006 + off);
function harness(m) {
  const out = (x, y, z) => [x, y > 1.47 ? 1 : 0, z - .004];
  for (const s of [-1, 1]) {
    // lift web: from the pack over the shoulder, down the chest to the hip
    const path = [[s * .105, 1.41, .148], [s * .118, 1.468, .1], [s * .122, 1.5, .02], [s * .117, 1.478, -.07]];
    for (let i = 0; i <= 10; i++) { const y = lerp(1.44, 1.0, i / 10); path.push(jP(webA(s), y, .0075 + jFold(m, webA(s), y))); }
    path.push(brP(s, s * -.25, .955, .012), legLoop(s, s * -.45, .002));
    strapAlong(m, path, WEB, WT, out, { slot: S.PLATE2, skin: (x, y) => (y > .97 ? torsoSkin(x, y) : blend2(B.PEL, s < 0 ? B.THL : B.THR, y, .9, .04)), n: m.seg(40, 12) });
    // leg loop round the thigh, and a strap up the back to the pack's lower corner
    strapAlong(m, Array.from({ length: 16 }, (_, i) => legLoop(s, i / 16 * TAU)), WEB * .9, WT, (x, y, z) => [x - s * .1, 0, z], { slot: S.PLATE2, skin: s < 0 ? B.THL : B.THR, closed: true, n: m.seg(26, 10) });
    if (m.keep(1)) strapAlong(m, [legLoop(s, s * 2.2), [s * .135, .92, .118], [s * .14, .99, .148]], WEB * .9, WT, (x, y, z) => [x, 0, z], { slot: S.PLATE2, skin: (x, y) => blend2(B.PEL, s < 0 ? B.THL : B.THR, y, .9, .04), n: 6 });
    if (m.keep(1)) { const p = legLoop(s, s * -.45, .004), q = legLoop(s, s * -.45, .02); buckleAt(m, p, [q[0] - p[0], q[1] - p[1], q[2] - p[2]], { up: [0, 1, 0], w: WEB + .008, d: .026, t: .0034, skin: s < 0 ? B.THL : B.THR, slot: S.METAL, th: WT }); }
    // D-ring for the reserve, an adjuster at the shoulder
    if (m.keep(1)) {
      const [p, d] = mapAt(jMap, webA(s), 1.175, .014), M = faceTo(p, d, [0, 1, 0]);
      m.tube(Array.from({ length: 9 }, (_, i) => { const a = lerp(-Math.PI / 2, Math.PI / 2, i / 8), q = [Math.sin(a) * .022, .002, -.004 - Math.cos(a) * .018]; const e = M.elements; return [e[0] * q[0] + e[4] * q[1] + e[8] * q[2] + e[12], e[1] * q[0] + e[5] * q[1] + e[9] * q[2] + e[13], e[2] * q[0] + e[6] * q[1] + e[10] * q[2] + e[14]]; }), .0032, { slot: S.METAL, skin: torsoSkin, sides: 5, n: 10 });
      const [p2, d2] = mapAt(jMap, webA(s), 1.405, .014); buckleAt(m, p2, d2, { up: [0, 1, 0], w: WEB + .008, d: .024, t: .0032, skin: torsoSkin, slot: S.METAL, th: WT });
    }
  }
  // chest strap with its quick-release buckle in the middle
  strapAlong(m, Array.from({ length: 11 }, (_, i) => { const a = lerp(-.5, .5, i / 10); return jP(a, 1.282, .015 + jFold(m, a, 1.282)); }), WEB * .92, WT, flat, { slot: S.PLATE2, skin: torsoSkin, n: m.seg(14, 5) });
  { const [p, d] = mapAt(jMap, 0, 1.282, .021), M = faceTo(p, d, [0, 1, 0]);
    m.revolve([[.0002, .008], [.019, .0075], [.024, .004], [.025, -.002]], { sides: m.seg(20, 8), slot: S.METAL, skin: torsoSkin, m: M, crease: 45 });
    if (m.keep(1)) { m.revolve([[.0002, .0118], [.0125, .0112], [.0145, .0085]], { sides: m.keep(0) ? 6 : 6, slot: S.METAL, skin: torsoSkin, m: M, crease: 30 }); m.box([0, .0128, 0], [.018, .003, .004], .001, { slot: S.ACCENT, skin: torsoSkin, m: M }); } }
  // ripcord: a D handle in its pocket on the left web, the cable housing over the shoulder to the pack
  { const [p, d] = mapAt(jMap, webA(-1) - .02, 1.33, .016), M = faceTo(p, d, [0, 1, 0]), fm = frameMap(M);
    m.box([0, 0, 0], [.04, .009, .05], .003, { slot: S.PLATE2, skin: torsoSkin, m: M });
    m.tube(Array.from({ length: 9 }, (_, i) => { const a = lerp(-1.25, 1.25, i / 8); return fm(.016 * Math.sin(a), .03 * Math.cos(a) - .012, .009); }), .0036, { slot: S.METAL, skin: torsoSkin, sides: 5, n: 10 });
    if (m.keep(1)) m.tube([fm(-.012, .02, .006), fm(-.024, .034, .008), [-.13, 1.43, -.1], [-.142, 1.495, -.01], [-.13, 1.47, .1], [-.105, 1.43, .2], [-.06, 1.415, .262]], .0042, { slot: S.RUBBER, skin: (x, y, z) => (z < -.06 ? torsoSkin(x, y) : [B.CHE, 1]), sides: 5, n: m.seg(22, 8) }); }
}
function torch(m) {
  const [p, d] = mapAt(jMap, webA(-1) - .19, 1.215, .022), M = faceTo(p, d, [0, 1, 0]), fm = frameMap(M);
  sqBlock(m, p, [.019, .028, .016], { p: 3.4, slot: S.PLATE2, skin: torsoSkin, m: M, nu: 10, nv: 6 });
  const head = fm(0, .026, .012), LM = faceTo(head, [d[0] * .3, .1, d[2] * .3 - .9], [0, 1, 0]);
  m.revolve([[.0002, .02], [.0125, .02], [.0155, .017], [.0165, .006], [.014, -.004], [.01, -.008]], { sides: m.seg(16, 8), slot: S.PLATE2, skin: torsoSkin, m: LM, crease: 45 });
  m.revolve([[.0002, .0205], [.0118, .0205]], { sides: m.seg(16, 8), slot: S.GLOW, skin: torsoSkin, m: LM, crease: 80 });
  if (m.keep(1)) { m.revolve([[.0118, .0215], [.0142, .0212], [.0145, .0198]], { sides: 16, slot: S.METAL, skin: torsoSkin, m: LM, crease: 50 }); m.box(fm(.021, .0, .006), [.006, .012, .008], .002, { slot: S.METAL, skin: torsoSkin, m: null }); m.tube([fm(-.008, -.03, .004), fm(-.008, -.05, .002)], .0055, { slot: S.PLATE2, skin: torsoSkin, sides: 6, n: 2, flat: .5 }); }
}
function reserve(m) {
  const c = [0, 1.085, -.205], M = T(0, 0, 0, -.1, 0, 0);
  sqBlock(m, c, [.135, .072, .046], { p: 3.6, slot: S.PLATE2, skin: B.SPI, m: M, nu: 18, nv: 10, bulge: .25 });
  if (!m.keep(1)) return;
  // flaps meeting in the middle, the red D handle, carrying loops, snap hooks to the D-rings
  const fm = planeMap([0, 1.085, -.252], [1, 0, 0], [0, 1, 0], -1);
  for (const s of [-1, 1]) m.plate([[s * .002, -.058], [s * .118, -.058], [s * .124, .055], [s * .002, .058]], (u, v, h) => { const p = fm(u, v, h); return [p[0], p[1], p[2] - .006 * (1 - (u / .13) ** 2) + .002 * (v / .06)]; }, { t: .005, bevel: .002, slot: S.PLATE2, skin: B.SPI, inner: 1, round: .5 });
  { const p = fm(.1, -.02, .012); m.tube(Array.from({ length: 9 }, (_, i) => { const a = lerp(-1.3, 1.3, i / 8); return [p[0] + .02, p[1] + .016 * Math.sin(a), p[2] - .018 * Math.cos(a) + .006]; }), .0036, { slot: S.ACCENT, skin: B.SPI, sides: 5, n: 10 }); }
  for (const s of [-1, 1]) {
    m.tube([[s * .128, 1.05, -.215], [s * .15, 1.085, -.222], [s * .128, 1.12, -.215]], .0042, { slot: S.PLATE2, skin: B.SPI, sides: 4, n: 6, flat: .45 });
    const top = [s * .1, 1.155, -.228], d = jP(webA(s), 1.175, .02);
    m.tube([top, [lerp(top[0], d[0], .5), lerp(top[1], d[1], .5) + .004, lerp(top[2], d[2], .5) - .004], d], .0032, { slot: S.METAL, skin: torsoSkin, sides: 5, n: 5 });
    if (m.keep(0)) carabiner(m, [lerp(top[0], d[0], .5), lerp(top[1], d[1], .5), lerp(top[2], d[2], .5) - .006], [0, 0, -1], { a: .007, b: .012, r: .0016, skin: torsoSkin });
  }
}

// ---------------------------------------------------------------- the main parachute pack on the back
const PK = { c: [0, 1.2, .221], h: [.152, .205, .072] }, PZ = PK.c[2] + PK.h[2], SEAM = -.04;       // the flaps close left of the middle: the scarf's tails hang over the plain right flap
const pkMap = planeMap([0, PK.c[1], PZ - .002], [1, 0, 0], [0, 1, 0], 1);
function pack(m) {
  sqBlock(m, PK.c, PK.h, { p: 3.8, slot: S.PLATE2, skin: B.CHE, nu: 20, nv: 12, bulge: .12, ao: .95 });
  // side flaps closing in the middle, a top flap, a bottom flap
  for (const [x0, x1] of [[-.146, SEAM - .002], [SEAM + .002, .146]]) m.plate([[x0 + .008, -.172], [x1, -.172], [x1, .172], [x0 + .01, .17], [x0, .14], [x0, -.1]].map(p => [p[0], p[1]]), (u, v, h) => pkMap(u, v, h + .009 * (1 - (u / .155) ** 2) * (1 - (v / .21) ** 2)), { t: .006, bevel: .0024, slot: S.PLATE2, skin: B.CHE, inner: 1, round: m.keep(1) ? .6 : 0 });
  if (m.keep(1)) {
    m.plate([[-.14, .12], [.14, .12], [.13, .196], [-.13, .196]], (u, v, h) => pkMap(u, v, h + .0145 * (1 - (u / .155) ** 2)), { t: .006, bevel: .0024, slot: S.PLATE2, skin: B.CHE, inner: 1 });
    m.plate([[-.13, -.196], [.13, -.196], [.14, -.13], [-.14, -.13]], (u, v, h) => pkMap(u, v, h + .0145 * (1 - (u / .155) ** 2)), { t: .006, bevel: .0024, slot: S.PLATE2, skin: B.CHE, inner: 1 });
    // closing cones with their pins, the ripcord along the seam
    const cone = v => pkMap(SEAM, v, .016);
    for (const v of [-.105, -.035, .035, .105]) { const p = cone(v); m.revolve([[.0068, 0], [.0052, .007], [.0026, .0108], [.0002, .011]], { sides: 8, slot: S.METAL, skin: B.CHE, m: T(p[0], p[1], p[2], Math.PI / 2, 0, 0), crease: 40 }); m.tube([[p[0] - .006, p[1], p[2] + .0105], [p[0] + .012, p[1] + .001, p[2] + .0105]], .0016, { slot: S.METAL, skin: B.CHE, sides: 4, n: 2 }); }
    m.tube([pkMap(-.07, .205, .02), pkMap(-.05, .16, .028), pkMap(SEAM + .01, .105, .026), pkMap(SEAM + .01, -.105, .026)], .0019, { slot: S.METAL, skin: B.CHE, sides: 4, n: 14 });
    // opening bands across the flaps, hooked on wire loops at the pack's edges
    for (const s of [-1]) for (const v of [-.14, -.05, .05, .14].slice(0, m.keep(0) ? 4 : 2)) {
      const a = pkMap(s * .158, v, -.006), b = pkMap(s * .118, v + .004, .02), c = pkMap(SEAM - .012, v + .006, .021);
      m.tube([a, b, c], .0042, { slot: S.RUBBER, skin: B.CHE, sides: 5, n: 7 });
      if (m.keep(0)) m.tube([[c[0] - s * .004, c[1] - .004, c[2]], [c[0] + s * .004, c[1], c[2] + .003], [c[0] - s * .004, c[1] + .004, c[2]]], .0013, { slot: S.METAL, skin: B.CHE, sides: 3, n: 4 });
    }
    // carrying handle on top, D-rings where the harness meets the pack
    m.tube([[-.05, 1.398, .2], [-.03, 1.428, .208], [.03, 1.428, .208], [.05, 1.398, .2]], .0062, { slot: S.PLATE2, skin: B.CHE, sides: 5, n: 8, flat: .55 });
    for (const s of [-1, 1]) m.tube(Array.from({ length: 8 }, (_, i) => { const a = lerp(0, Math.PI, i / 7); return [s * (.155 + .012 * Math.sin(a)), 1.01 + .02 * Math.cos(a), .16]; }), .003, { slot: S.METAL, skin: B.CHE, sides: 4, n: 8 });
  }
}

// ---------------------------------------------------------------- chest regulator: a gauge and the flow blinker, fed by the mask's hose
function regulator(m) {
  const [p, d] = mapAt(jMap, .45, 1.36, .028), M = faceTo(p, d, [0, 1, 0]).multiply(T(0, 0, 0, 0, -.25, 0)), fm = frameMap(M), sk = torsoSkin;
  sqBlock(m, p, [.03, .038, .014], { p: 3.4, slot: S.PLATE, skin: sk, m: M, nu: 12, nv: 6 });
  m.revolve([[.0002, .018], [.0145, .018], [.021, .015], [.0225, .006]], { sides: m.seg(16, 8), slot: S.METAL, skin: sk, m: M.clone().multiply(T(0, 0, .012)), crease: 45 });
  m.revolve([[.0002, .0184], [.0138, .0184]], { sides: m.seg(14, 7), slot: S.GLOW, skin: sk, m: M.clone().multiply(T(0, .0004, .012)), crease: 80 });
  if (!m.keep(1)) return;
  // the blinker: a small window whose two leaves light with each breath
  m.box(fm(0, -.019, .0175), [.022, .005, .012], .0015, { slot: S.METAL, skin: sk, m: null });
  for (const s of [-1, 1]) m.box(fm(s * .0048, -.019, .0202), [.0075, .0012, .007], .0006, { slot: S.GLOW, skin: sk, m: null });
  if (m.keep(0)) { m.plate([[-.0007, 0], [.0007, 0], [.0004, .0085], [-.0004, .0085]], (u, v, h) => { const c = Math.cos(-.8), sn = Math.sin(-.8); return fm(u * c - v * sn, .012 + u * sn + v * c, h + .0188); }, { t: .0006, bevel: .0002, slot: S.RUBBER, skin: sk, round: 0, inner: 0 });
    for (let i = 0; i < 9; i++) { const a = -2.3 + i / 8 * 4.6, r0 = .0082, r1 = .0098; m.tube([fm(Math.sin(a) * r0, .012 + Math.cos(a) * r0, .0186), fm(Math.sin(a) * r1, .012 + Math.cos(a) * r1, .0186)], .00045, { slot: S.RUBBER, skin: sk, sides: 3, n: 2, cap: false }); } }
  // a clip onto the web, a knob on the side
  m.revolve([[.0002, .007], [.0048, .0068], [.0052, -.004]], { sides: 10, slot: S.METAL, skin: sk, m: M.clone().multiply(T(.031, 0, 0, 0, 0, -Math.PI / 2)), crease: 40 });
}

// ---------------------------------------------------------------- the scarf: round the neck, a knot at the throat, two tails flying from the pack
const SC = 4, SR = 4, SCY = 1.398, SCZ = PZ + .027;
const scNode = (c, r) => [lerp(.018, .142, c / (SC - 1)) + .005 * r * (c - 1.5) / 1.5, SCY - r * .104, SCZ + .002 * r];
const SCARF = makeClothDef(Array.from({ length: SR + 1 }, (_, r) => Array.from({ length: SC }, (_, c) => scNode(c, r))));
function scarfTail(m, c0, c1, len, off, slot, side) {
  const nu = m.lod === 0 ? 8 : m.seg(4, 2), nv = m.seg(16, 4), V = [], F = [], nd = new Map();
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const tap = 1 - .32 * (j / nv), mid = (c0 + c1) / 2, col = mid + (lerp(c0, c1, i / nu) - mid) * tap, row = len * j / nv, p = scNode(col, row), wv = m.lod === 2 ? 0 : (.008 * Math.sin(i / nu * Math.PI * 3 + row * 1.3) + .003 * Math.sin(i / nu * Math.PI * 7 - row * 2.1)) * Math.min(1, row * 1.5);
    const q = [p[0], p[1], p[2] + side * off + wv]; V.push(q); nd.set(pkey(...q), [col, row]);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = i + j * (nu + 1), b = a + 1, c = a + nu + 1, d = c + 1; F.push(a, b, c, b, d, c); }
  m.surf(V, F, { slot, crease: 180, ao: side > 0 ? 1 : .6, skin: (x, y, z) => { const k = nd.get(pkey(x, y, z)); return k ? clothSkin(SCARF, k[0], k[1]) : [B.CHE, 1]; }, out: () => [0, 0, side] });
}
const scSkinAt = (col, row) => clothSkin(SCARF, col, row);
function scarf(m) {
  // the wrap round the neck, over the collar
  const n = m.seg(20, 9), ring = (y, r, lift) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU - Math.PI, w = 1 + (m.lod === 2 ? 0 : .06 * Math.sin(a * 3 + y * 40)); return [r * w * Math.sin(a), y + lift * Math.sin(a * 2), .006 - r * .96 * w * Math.cos(a)]; });
  m.loft([ring(1.508, .095, .004), ring(1.522, .1, .005), ring(1.545, .094, .004), ring(1.565, .084, .003)], { slot: S.TEAM, skin: neckSkin, crease: 180, out: (x, y, z) => [x, 0, z - .006], ao: .85 });
  // the knot and its two short ends tucked into the jacket
  m.ell([0, 1.505, -.1], [.024, .019, .016], { slot: S.TEAM, skin: B.CHE, nu: 10, nv: 6 });
  if (m.keep(1)) for (const s of [-1, 1]) m.grid(2, m.seg(5, 2), (u, v) => { const y = lerp(1.495, 1.43, v); return [s * (.008 + .028 * v) + (u - .5) * .03, y, -.112 - .03 * v - .004 * Math.sin(u * Math.PI)]; }, { slot: S.TEAM, skin: B.CHE, crease: 180, out: () => [0, 0, -1], ao: .9 });
  // the long part from the back of the neck over the top of the pack to the tails
  const P0 = [[0, 1.548, .072], [.018, 1.522, .12], [.045, 1.476, .182], [.072, 1.438, .246], [.08, SCY + .004, SCZ - .006]];
  m.grid(m.seg(4, 2), m.seg(8, 3), (u, v) => { const k = v * (P0.length - 1), i = Math.min(P0.length - 2, Math.floor(k)), t = k - i, a = P0[i], b = P0[i + 1], w = lerp(.05, .066, v); return [lerp(a[0], b[0], t) + (u - .5) * 2 * w, lerp(a[1], b[1], t) + .003 * Math.sin(u * Math.PI * 2), lerp(a[2], b[2], t)]; }, { slot: S.TEAM, skin: B.CHE, crease: 180, out: (x, y, z) => [0, 1, .6], ao: .9 });
  // the two tails (cloth bones), the outer one longer; red stripes and a fringe at the ends
  scarfTail(m, 0, 1.3, SR, .0012, S.TEAM, 1); scarfTail(m, 1.7, 3, SR * .78, .0012, S.TEAM, 1);     // apart: room to gather without touching
  if (m.keep(1)) { scarfTail(m, 0, 1.3, SR, -.0008, S.TEAM, -1); scarfTail(m, 1.7, 3, SR * .78, -.0008, S.TEAM, -1); }
  if (m.keep(1)) for (const [c0, c1, len] of [[0, 1.3, SR], [1.7, 3, SR * .78]]) for (const dr of [.32, .46]) {
    const r0 = len - dr, tap = 1 - .32 * (r0 / len), mid = (c0 + c1) / 2, pts = []; for (let i = 0; i <= 4; i++) { const col = mid + (lerp(c0, c1, i / 4) - mid) * tap, p = scNode(col, r0); pts.push([p[0], p[1], p[2] + .0028]); }
    m.tube(pts, .0024, { slot: S.ACCENT, sides: 3, n: 5, flat: .3, up: [0, 0, 1], skin: (x, y, z) => { let b = 0, bd = 1e9; pts.forEach((q, k) => { const d = (q[0] - x) ** 2 + (q[1] - y) ** 2; if (d < bd) { bd = d; b = k; } }); return scSkinAt(mid + (lerp(c0, c1, b / 4) - mid) * tap, r0); } });
  }
  if (m.keep(0)) for (const [c0, c1, len] of [[0, 1.3, SR], [1.7, 3, SR * .78]]) for (let i = 0; i < 14; i++) {
    const mid = (c0 + c1) / 2, col = mid + (lerp(c0, c1, (i + .5) / 14) - mid) * .68, p = scNode(col, len), q = scNode(col, len + .26 + .08 * hash(i, 3));
    m.tube([[p[0], p[1] + .002, p[2]], [q[0] + (hash(i, len * 10) - .5) * .008, q[1], q[2] + .003]], .0009, { slot: S.TEAM, sides: 3, n: 2, skin: () => scSkinAt(col, len) });
  }
}

// ---------------------------------------------------------------- close range (within 4.5 m, the two nearest): stitches, snaps, laces, zip, grommets
function detail(m) {
  // stitches: the yoke, the storm flap, the pockets, the elbow patches
  stitchLine(m, Array.from({ length: 49 }, (_, i) => { const a = i / 48 * TAU - Math.PI, y = 1.345 + .018 * Math.max(0, -Math.cos(a)); return jP(a, y - .007, .0016 + jFold(m, a, y - .007)); }), { skin: torsoSkin, n: 110, slot: S.CLOTH2 });
  for (const u of [-.04, .16]) stitchLine(m, Array.from({ length: 12 }, (_, i) => jP(u, lerp(1.02, 1.455, i / 11), .0078)), { skin: torsoSkin, n: 40, slot: S.CLOTH2 });
  for (const s of [-1, 1]) {
    const lo = u => 1.185 + .17 * (Math.abs(u) - .42);
    for (const dy of [-.002, .028]) stitchLine(m, Array.from({ length: 8 }, (_, i) => { const u = s * lerp(.44, .96, i / 7); return jP(u, lo(u) + dy, .0064 + jFold(m, u, lo(u) + dy)); }), { skin: torsoSkin, n: 22, slot: S.CLOTH2 });
    stitchLine(m, Array.from({ length: 17 }, (_, i) => { const t = i / 16 * TAU; return slP(s, -Math.PI / 2 + .68 * Math.cos(t), 1.1575 + .05 * Math.sin(t), .0062 + slFold(m, s, -Math.PI / 2 + .68 * Math.cos(t), 1.1575 + .05 * Math.sin(t))); }), { skin: armSkin(s), n: 34, slot: S.CLOTH2 });
    // zip teeth along the chest pockets
    for (let i = 0; i < 14; i++) { const u = s * lerp(.46, .92, i / 13), p = jP(u, lo(u) + .013, .0068 + jFold(m, u, lo(u) + .013)); m.box(p, [.0024, .0016, .0024], .0004, { slot: S.METAL, skin: torsoSkin }); }
    // harness: stitch lines down both edges of the lift web, a box-X tack where it meets the leg loop
    for (const e of [-1, 1]) stitchLine(m, Array.from({ length: 11 }, (_, i) => { const y = lerp(1.43, 1.0, i / 10), a = webA(s) + e * .113; return jP(a, y, .0104 + jFold(m, a, y)); }), { skin: torsoSkin, n: 40, slot: S.CLOTH2 });
    // laces up the tall shaft
    const x = s * .1, sk = (px, py) => blend2(s < 0 ? B.FOL : B.FOR, s < 0 ? B.SHL : B.SHR, py, .17, .03), at = (y, k, off) => { const r = (BOOT.find(b => b[0] >= y)?.[1] ?? .08) + off, a = k * .19; return [x + r * Math.sin(a), y, .006 - r * 1.1 * Math.cos(a)]; };
    for (let i = 0; i < 6; i++) { const y = lerp(.165, .385, i / 5); for (const k of [-1, 1]) screw(m, at(y, k, .004), [k * .3, 0, -1], { r: .0033, h: .0012, skin: sk, slot: S.METAL }); }
    for (let i = 0; i < 5; i++) { const y0 = lerp(.165, .385, i / 5), y1 = lerp(.165, .385, (i + 1) / 5); for (const k of [-1, 1]) m.tube([at(y0, k, .0078), at((y0 + y1) / 2, 0, .0098), at(y1, -k, .0078)], .0021, { slot: S.CLOTH2, skin: sk, sides: 4, n: 5 }); }
  }
  // pack: stitches round the flaps, grommets on the flap edges
  for (const [x0, x1] of [[-.139, SEAM - .008], [SEAM + .008, .139]]) stitchLine(m, [[x1, -.165], [x0 + .006, -.165], [x0, .135], [x0 + .006, .165], [x1, .165]].map(([u, v]) => pkMap(u, v, .0165 * (1 - (u / .155) ** 2) * (1 - (v / .21) ** 2) + .006)), { skin: B.CHE, n: 60, slot: S.CLOTH2 });
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const p = pkMap(SEAM + s * .012, lerp(-.15, .15, i / 5), .017); m.revolve([[.0028, .0012], [.0046, .0012], [.0052, 0]], { sides: 8, slot: S.METAL, skin: B.CHE, m: T(p[0], p[1], p[2], Math.PI / 2, 0, 0), crease: 45 }); }
  // the collar's two closing straps (hanging open) with their buckles
  for (const s of [-1, 1]) { const p = collarPt(s < 0 ? .02 : .98, .3, .002), q = collarPt(s < 0 ? .07 : .93, .4, .006); strapAlong(m, [p, q, [q[0] + s * .006, q[1] - .03, q[2] - .012]], .016, .003, (x, y, z) => [x, .3, z], { slot: S.PLATE, skin: B.CHE, n: 5 }); screw(m, q, [0, .5, -1], { r: .004, h: .0016, skin: B.CHE }); }
  // cap: stitched welts
  for (const lon of [0, -1.1, 1.1]) stitchLine(m, Array.from({ length: 12 }, (_, i) => { const lat = lerp(capLo(lon) + .06, Math.PI / 2 - .03, i / 11); return capP(lon + .03, lat, .0016); }), { skin: H, n: 30, slot: S.CLOTH2 });
}
function detailV2(m) {
  for (const s of [-1, 1]) { stitchLine(m, Array.from({ length: 21 }, (_, i) => { const t = i / 20 * TAU, u = .68 * Math.cos(t), v = .515 + .062 * Math.sin(t); return brP(s, u, v, .0058, brFold(m, s, u, v)); }), { skin: (x, y) => blend2(s < 0 ? B.SHL : B.SHR, s < 0 ? B.THL : B.THR, y, .515, .045), n: 50, slot: S.CLOTH2 });
    stitchLine(m, Array.from({ length: 12 }, (_, i) => { const y = lerp(.97, .43, i / 11), a = s * (Math.PI / 2 + .05); return brP(s, a, y, .0026, brFold(m, s, a, y)); }), { skin: legSkin(s), n: 60, slot: S.CLOTH2 }); }
  for (const dy of [.0045, -.0045]) stitchLine(m, Array.from({ length: 14 }, (_, i) => { const u = lerp(2.28, TAU - 2.28, i / 13); return jP(u, 1.0475 + dy * 3, .0068 + jFold(m, u, 1.0475)); }), { skin: torsoSkin, n: 40, slot: S.CLOTH2 });
}
const DETAIL_PARTS = [detail, detailV2];

// ---------------------------------------------------------------- assembly
const PARTS = [
  m => { if (m.lod === 2) buildSuit(m, { slot: S.CLOTH, slotLegs: S.CLOTH, folds: 0, blouse: false }); },       // far away only: closes the silhouette cheaply (up close the breeches and the jacket cover it all)
  boots, breeches, hands, jacket, sleeves, collar, harness, torch, reserve, pack, regulator, neck, cap, goggles, oxygenMask, hose, scarf,
];
if (!REFIT.aerostier) REFIT.aerostier = { face: true, warp: false };       // drawn for the current head: only the soldier's own face is shown, nothing moves
const SET = defineOutfitSet(OUTFIT_SETS, PARTS, DETAIL_PARTS, SCARF, ['suit', 'boots', 'breeches', 'hands', 'jacket', 'sleeves', 'collar', 'harness', 'torch', 'reserve', 'pack', 'regulator', 'neck', 'cap', 'goggles', 'mask', 'hose', 'scarf']);
export const { outfitById, prepareOutfits, outfitTriangles, outfitDetailTriangles, outfitPartStats } = SET;
/** Build steps for the test tools (interpenetration check): the same lists the set is built from. */
export const TOOLING = { parts: PARTS, detailParts: DETAIL_PARTS, names: ['suit', 'boots', 'breeches', 'hands', 'jacket', 'sleeves', 'collar', 'harness', 'torch', 'reserve', 'pack', 'regulator', 'neck', 'cap', 'goggles', 'mask', 'hose', 'scarf'] };

// ---------------------------------------------------------------- breathing: the dials and the blinker follow an inhale (1.4 s) and an exhale (2.2 s)
export const breath = t => { const p = (t % 3.6) / 3.6, inh = p < .39 ? Math.sin(p / .39 * Math.PI / 2) : Math.cos((p - .39) / .61 * Math.PI / 2) ** 2; return .58 + .42 * inh * (.94 + .06 * Math.sin(t * 13.1)); };
/** Puts the outfit on a soldier (see createSoldier opts.outfit). Returns the instance, or null for an unknown id. */
const lit = breathingLight(SET, t => ({ [S.GLOW]: breath(t) }), 'aerostier');
/** The scarf's tails stay on the outside of the pack's right flap (bind space of the chest), whatever the body does. */
const offPack = p => { if (Math.abs(p[0]) > PK.h[0] + .03 || p[1] < PK.c[1] - PK.h[1] - .03 || p[1] > PK.c[1] + PK.h[1] + .02 || p[2] >= SCZ - .003) return false; p[2] = SCZ - .003; return true; };
const keepFront = p => keepBehind(p, y => y > .98 ? .3 : .22, () => SCZ);
export function attachOutfit(soldier, id, opts = {}) { const inst = lit(soldier, id, opts); return inst ? guardCloth(inst, soldier, B.CHE, p => { const a = keepFront(p), b = offPack(p); return a || b; }) : inst; }

// ---------------------------------------------------------------- first person: leather sleeve, knitted cuff, gauntlets, the wrist instruments lit
function sleevePainter(pal) {
  const lea = srgb(pal.plate), knitC = srgb(pal.cloth), st = srgb(pal.cloth2), n1 = tileNoise(11, 16), n2 = tileNoise(23, 48), tmp = [0, 0, 0];
  return (u, v, out) => {
    if (v < .1) { const rib = .82 + .3 * (Math.sin(u * TAU * 24) * .5 + .5), k = rib * (.92 + .12 * n2(u, v)); setc(out, knitC, k); return; }
    const crease = Math.max(0, Math.sin(v * 31 + Math.sin(u * TAU * 2) * 1.7 + n1(u, v) * 2.4)), wear = crease ** 6 * .45, grain = .88 + .2 * n2(u * 2, v * 2) + .08 * n1(u * 3, v);
    mixc(lea, [lea[0] * 1.9 + .06, lea[1] * 1.7 + .05, lea[2] * 1.5 + .04], wear, tmp); setc(out, tmp, grain * (.8 + .25 * (1 - crease ** 2)));
    if (v > .1 && v < .13) setc(out, lea, .55);                                                         // the sleeve's hem over the cuff
    for (const su of [.24, .74]) { const d = Math.abs(u - su); if (d < .006) setc(out, out, .62); else if (d < .016 && Math.abs(((v * 90) % 1) - .5) < .22) mixc(out, st, .55, out); }      // seams with stitches
    if (v > .78 && v < .97 && Math.abs(u - .5) < .16) { const e = Math.min(v - .78, .97 - v, .16 - Math.abs(u - .5)); setc(out, out, e < .008 ? .6 : 1.12); }       // elbow patch
  };
}
function handKit(pal) {
  return (m, s) => {
    // gauntlet flaring up the forearm, a rolled edge, stitched ridges over the knuckles, a strap with a brass buckle
    m.revolve([[.04, .004], [.044, -.008], [.05, -.032], [.0565, -.058], [.059, -.066], [.056, -.069]], { sides: 22, slot: S.RUBBER, skin: 0, m: T(0, 0, .002, 0, 0, 0, 1, 1, .74), crease: 55, capA: false });
    m.revolve([[.0455, -.022], [.048, -.026], [.048, -.032], [.0455, -.034]], { sides: 18, slot: S.RUBBER, skin: 0, m: T(0, 0, .002, 0, 0, 0, 1.02, 1, .78), crease: 50 });
    buckleAt(m, [s * .004, -.028, -.036], [0, 0, -1], { w: .014, d: .012, t: .0024, slot: S.METAL, skin: 0, up: [0, 1, 0] });
    for (let i = 0; i < 4; i++) m.tube([[s * (-.03 + i * .02), .072, -.0185], [s * (-.03 + i * .02), .088, -.0172]], .0016, { slot: S.RUBBER, skin: 0, sides: 4, n: 3 });
    m.tube(Array.from({ length: 7 }, (_, i) => [lerp(-.034, .034, i / 6), .05 + .004 * Math.sin(i / 6 * Math.PI), -.0182]), .0011, { slot: S.CLOTH2, skin: 0, sides: 3, n: 12, stitch: 1 });
    // the instrument on the back of the wrist: altimeter on the left hand, compass on the right
    const M = faceTo([0, -.045, -.041], [0, .25, -1], [0, 1, 0]), fm = frameMap(M), R = .021;
    m.box([0, -.045, -.034], [.05, .012, .016], .003, { slot: S.RUBBER, skin: 0 });
    m.revolve([[.0002, .0105], [R * .86, .0105], [R, .009], [R * 1.04, .003], [R * .95, 0]], { sides: 22, slot: S.METAL, skin: 0, m: M, crease: 45 });
    m.revolve([[.0002, .0109], [R * .8, .0109]], { sides: 20, slot: S.GLOW, skin: 0, m: M.clone().multiply(T(0, .0003, 0)), crease: 80 });
    m.revolve([[R * .78, .0124], [R * .9, .012], [R * .92, .0105]], { sides: 22, slot: S.METAL, skin: 0, m: M, crease: 50 });
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, r0 = R * .6, r1 = R * (i % 3 ? .69 : .76); m.tube([fm(Math.cos(a) * r0, Math.sin(a) * r0, .0113), fm(Math.cos(a) * r1, Math.sin(a) * r1, .0113)], .0005, { slot: S.RUBBER, skin: 0, sides: 3, n: 2, cap: false }); }
    if (s < 0) { m.plate([[-.0008, 0], [.0008, 0], [.0004, R * .7], [-.0004, R * .7]], (u, v, h) => fm(u, v, h + .0115), { t: .0007, slot: S.RUBBER, skin: 0, round: 0, inner: 0 }); m.plate([[-.001, 0], [.001, 0], [.0005, R * .48], [-.0005, R * .48]], (u, v, h) => { const c = Math.cos(2.2), sn = Math.sin(2.2); return fm(u * c - v * sn, u * sn + v * c, h + .0119); }, { t: .0007, slot: S.RUBBER, skin: 0, round: 0, inner: 0 }); }
    else { m.plate([[0, R * .68], [.0024, 0], [0, -R * .68], [-.0024, 0]], (u, v, h) => { const c = Math.cos(.5), sn = Math.sin(.5); return fm(u * c - v * sn, u * sn + v * c, h + .0115); }, { t: .0009, slot: S.ACCENT, skin: 0, round: 0, inner: 0 }); m.revolve([[R * .93, .013], [R * 1.02, .0128], [R * 1.04, .011]], { sides: 24, slot: S.METAL, skin: 0, m: M, crease: 40 }); }
    m.revolve([[.0002, .002], [.0017, .0014], [.0018, 0]], { sides: 6, slot: S.METAL, skin: 0, m: M.clone().multiply(T(0, .0116, 0)), crease: 40 });
    void pal;
  };
}
/** First-person sleeves and gloves of a colourway. */
export function fpArms(id) { const def = SET.outfitById(id); return def ? prestigeArms(def.id, def.palette, { paint: sleevePainter(def.palette), kit: handKit(def.palette), wave: breath, glow: 1.5 }) : null; }
void clamp;
