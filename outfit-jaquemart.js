// outfit-jaquemart.js — FRONT ZÉRO: JAQUEMART, a Prestige outfit (the tier above Légendaire, sold for Éclats). Original design: a combat
// android, not a man in armour. Ceramic hull plates with bevelled edges and crisp panel lines over a dark internal frame; a narrow waist of
// telescoping bands; exposed ball joints at the hips and shoulders under sliding guards; knees and elbows on drums, each covered by three
// lames that turn at a quarter, half and three quarters of the joint (no plate ever reaches into another); real pistons that follow the joints
// (Achilles, neck, flanks); articulated hands; a sleek head no wider than the standard helmet with a lit visor strip and optic; a chest core
// that breathes; a dorsal unit with a heat sink, vents and a segmented spine. No face, no cloth, no text, no insignia, no real brand.
// Built on the soldier's skeleton and proportions (hitboxes unchanged). The joint covers and pistons ride on extra bones of the outfit's own
// skeleton, posed from the soldier's bones after each update (no allocation); the soldier's own mesh is never rebound.
// Animated light: the core, seams and optic breathe (one colour per material and slot per frame); the visor glass pulses with them.
// Public: OUTFIT_SETS, outfitById, prepareOutfits(yieldFn), attachOutfit(soldier, id, {team, lod}), fpArms(id), outfitTriangles, outfitPartStats.
import * as THREE from 'three';
import { BONE as B, BIND, SLOT as S, T, lerp, clamp, sstep, blend2, torsoSkin, panel, planeMap, faceTo, mapAt, screw, defineOutfitSet, knuckleGuard, fingerPath, thumbPath, headSurf, noseRelief, HEAD_SHAPES } from './outfit-kit.js?v=rc10.21';
import { ringPt, hash, sqBlock, breathingLight, prestigeArms, srgb, mixc, setc, tileNoise } from './outfit-prestige-lib.js?v=rc10.21';

const TAU = Math.PI * 2, DEG = Math.PI / 180;
const LANGS = ['fr', 'en', 'es', 'de', 'pt', 'it'];
const lang = () => { try { return (typeof document !== 'undefined' && document.documentElement && document.documentElement.lang) || 'fr'; } catch { return 'fr'; } };
const pick = a => a[Math.max(0, LANGS.indexOf(lang()))] || a[0];
/** Names in fr, en, es, de, pt, it (a jaquemart is the automaton that strikes the hours on a clock tower). */
export const NAMES = ['JAQUEMART', 'JAQUEMART', 'JAQUEMART', 'JAQUEMART', 'JAQUEMART', 'JAQUEMART'];
/** Éclats, set from the measured detail (same Éclats per unit of detail as ÉCLIPSE, 2 000): the same for every colourway. The owner decides. */
export const PRICE = 3950;       // measured detail value: index 1.98 x ÉCLIPSE (2 000), .handoff/robot/scripts/out/price-v2.json; the shop sells at cosmetics.js outfitPrice() (Prestige cap)

// cloth = internal frame (dark composite), cloth2 = cable sheaths, plate = the hull, plate2 = graphite plates and joint drums, rubber = seals and
// soles, metal = pistons, axles, fasteners, fins, accent = the colourway's accent (crest, stripes, symbols), glow = core, seams, optic,
// visor = the visor glass (lit a little), team = the team stripe on the upper arms and the dorsal unit
const PBR = { cloth: [.6, .3, 0, 0], cloth2: [.72, .05, 0, .22], plate: [.3, .1, 0, 0], plate2: [.46, .32, 0, 0], rubber: [.8, 0, 0, .1], metal: [.26, .86, 0, 0], accent: [.34, .25, .12, 0], glow: [.3, 0, 1.9, 0], visor: [.06, .5, .14, 0], team: [.45, .15, .3, 0] };
const PBR_METAL = { ...PBR, plate: [.34, .55, 0, 0], plate2: [.42, .5, 0, 0] };
const CW = (id, names, pal) => ({ id, setId: 'jaquemart', get name() { return pick(NAMES); }, get colorway() { return pick(names); }, names: NAMES, colorways: names, rarity: 'prestige', price: { eclats: PRICE }, palette: { pbr: PBR, ...pal } });
export const OUTFIT_SETS = [
  CW('jaquemart-ceramique', ['Céramique', 'Ceramic', 'Cerámica', 'Keramik', 'Cerâmica', 'Ceramica'],
    { cloth: 0x1b1e22, cloth2: 0x33373d, plate: 0xe9e7e1, plate2: 0x30353b, rubber: 0x141619, metal: 0xa3abb3, accent: 0xff7a22, glow: 0x8fe8ff, visor: 0x10242c, team: 0x5f6c78, rim: 0x707880, lift: .012, fpGlove: 0x2a2e33 }),
  CW('jaquemart-arc', ['Arc cyan', 'Cyan Arc', 'Arco cian', 'Zyanbogen', 'Arco ciano', 'Arco ciano'],
    { cloth: 0x15181b, cloth2: 0x2b3036, plate: 0x4c535b, plate2: 0x23272c, rubber: 0x111316, metal: 0x8f99a3, accent: 0x2fd8ea, glow: 0x46f2ff, visor: 0x0a2a32, team: 0x3c6a78, rim: 0x6c7884, lift: .02, fpGlove: 0x24282d, pbr: PBR_METAL }),
  CW('jaquemart-onyx', ['Onyx et or', 'Onyx and Gold', 'Ónice y oro', 'Onyx und Gold', 'Ónix e ouro', 'Onice e oro'],
    { cloth: 0x121314, cloth2: 0x26231f, plate: 0x1d1e22, plate2: 0x2b2824, rubber: 0x0e0f10, metal: 0xa88a4e, accent: 0xd6a94a, glow: 0xffc860, visor: 0x2a1c08, team: 0x6a5530, rim: 0x857766, lift: .03, fpGlove: 0x1e1d1b, pbr: { ...PBR, plate: [.24, .22, 0, 0], metal: [.32, .88, 0, 0] } }),
];

// ---------------------------------------------------------------- small helpers
const rowAt = (tab, y) => { if (y <= tab[0][0]) return tab[0]; for (let i = 0; i < tab.length - 1; i++) { const a = tab[i], b = tab[i + 1]; if (y <= b[0]) { const t = (y - a[0]) / (b[0] - a[0]); return a.map((v, k) => lerp(v, b[k], t)); } } return tab[tab.length - 1]; };
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const nrm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const xfm = (M, p) => { const e = M.elements; return [e[0] * p[0] + e[4] * p[1] + e[8] * p[2] + e[12], e[1] * p[0] + e[5] * p[1] + e[9] * p[2] + e[13], e[2] * p[0] + e[6] * p[1] + e[10] * p[2] + e[14]]; };
/** Map of a frame: local (u, v) on its plane, h along its normal (local +Y of faceTo). */
const fMap = M => (u, v, h) => xfm(M, [u, h, v]);
/** Point and normal on a panel's face at fractions (aa, bb) of its u and v ranges (same height law as panel(): t + dome bump), lifted by `lift`. */
const onPanel = (map, u0, u1, v0, v1, t, dome, aa, bb, lift = .0002) => { const u = lerp(u0, u1, aa), v = lerp(v0, v1, bb), h = t + dome * Math.sin(Math.PI * aa) * Math.sin(Math.PI * bb) + lift, p = map(u, v, h), q = map(u, v, h + .01); return [p, sub(q, p)]; };
/** Disc outline. */
const circle = (r, n = 20, rz = r) => Array.from({ length: n }, (_, i) => [Math.cos(i / n * TAU) * r, Math.sin(i / n * TAU) * rz]);

// ---------------------------------------------------------------- the outfit's own bones: corrected limbs, joint covers, pistons
// The soldier's forearm (and in a ragdoll any limb) may turn half a turn about its own axis: invisible on a sleeve, not on armour. So the
// robot's forearm and shin ride on 'f' bones: the parent's frame turned the shortest way onto the limb's direction (the wrist and ankle balls
// take the twist). 'l': a joint lame turning by f of that fold. 'h': a guard turning by f between two bones (shoulder, hip).
// 'c' / 'r': the cylinder (on a) and rod (on b) of a piston between anchor A (bind, on a) and Bp (bind, on b), each pointing at the other.
const N0 = B.N, MECH = [];
const mech = d => { if (d.k === 'c' || d.k === 'r') d.dir = new THREE.Vector3(d.Bp[0] - d.A[0], d.Bp[1] - d.A[1], d.Bp[2] - d.A[2]).normalize(); MECH.push(d); return N0 + MECH.length - 1; };
const side = s => ({ UA: s < 0 ? B.UAL : B.UAR, FA: s < 0 ? B.FAL : B.FAR, HA: s < 0 ? B.HAL : B.HAR, TH: s < 0 ? B.THL : B.THR, SH: s < 0 ? B.SHL : B.SHR, FO: s < 0 ? B.FOL : B.FOR });
const ACH = s => ({ A: [s * .1, .287, .068], Bp: [s * .1, .113, .068] });           // Achilles piston: under the calf -> heel lever
const NECKP = s => ({ A: [s * .034, 1.47, .046], Bp: [s * .031, 1.562, .043] });     // neck pistons: collar -> skull base
const MB = {};
for (const s of [-1, 1]) {
  const J = side(s), fa = mech({ k: 'f', a: J.UA, b: J.FA, e: J.HA }), shn = mech({ k: 'f', a: J.TH, b: J.SH, e: J.FO });
  MB[s] = {
    fa, sh: shn,
    pauld: mech({ k: 'h', a: B.CHE, b: J.UA, f: .5 }),
    hip: mech({ k: 'h', a: B.PEL, b: J.TH, f: .5 }),
    knee: [1, 2, 3].map(i => mech({ k: 'l', a: J.TH, b: J.SH, fold: shn - N0, f: i / 4 })),
    elb: [1, 2, 3].map(i => mech({ k: 'l', a: J.UA, b: J.FA, fold: fa - N0, f: i / 4 })),
    achC: mech({ k: 'c', a: shn, b: J.FO, ...ACH(s) }), achR: mech({ k: 'r', a: shn, b: J.FO, ...ACH(s) }),
    neckC: mech({ k: 'c', a: B.CHE, b: B.HEA, ...NECKP(s) }), neckR: mech({ k: 'r', a: B.CHE, b: B.HEA, ...NECKP(s) }),
  };
}
/** Bind point of a bone, real or extra (where its geometry pivots). */
const bindOf = b => b < N0 ? BIND[b] : mechBind(MECH[b - N0]);
const mechBind = d => d.k === 'c' ? d.A : d.k === 'r' ? d.Bp : BIND[d.b];
const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _v4 = new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0);
/** Poses the extra bones from the soldier's bone positions P and orientations Q (model space), in order (a bone may use an earlier one). No allocation. */
let _P = null, _Q = null, _B = null;
const bp = b => (b < N0 ? _P[b] : _B[b - N0].position), bq = b => (b < N0 ? _Q[b] : _B[b - N0].quaternion);
const anchorAt = (b, p, out) => { const o = bindOf(b); return out.set(p[0] - o[0], p[1] - o[1], p[2] - o[2]).applyQuaternion(bq(b)).add(bp(b)); };
function mechPose(P, Q, bones) {
  _P = P; _Q = Q; _B = bones;
  for (let i = 0; i < MECH.length; i++) {
    const d = MECH[i], bn = bones[i];
    if (d.k === 'f') { _v1.subVectors(P[d.e], P[d.b]); const l = _v1.length(); _q2.copy(Q[d.a]).invert(); if (l > 1e-6) _v1.multiplyScalar(1 / l).applyQuaternion(_q2); else _v1.copy(DOWN);
      _q1.setFromUnitVectors(DOWN, _v1); bn.quaternion.copy(Q[d.a]).multiply(_q1); bn.position.copy(P[d.b]); continue; }
    if (d.k === 'l') { _q1.copy(Q[d.a]).invert().multiply(bones[d.fold].quaternion); _q2.identity().slerp(_q1, d.f); bn.quaternion.copy(Q[d.a]).multiply(_q2); bn.position.copy(P[d.b]); continue; }
    if (d.k === 'h') { bn.position.copy(P[d.b]); bn.quaternion.copy(Q[d.a]).slerp(Q[d.b], d.f); continue; }
    anchorAt(d.a, d.A, _v1); anchorAt(d.b, d.Bp, _v2);
    _v3.subVectors(_v2, _v1); const l = _v3.length(); if (!(l > 1e-6)) continue; _v3.multiplyScalar(1 / l);
    const own = d.k === 'c' ? d.a : d.b; _v4.copy(d.dir).applyQuaternion(bq(own));
    _q1.setFromUnitVectors(_v4, _v3); bn.quaternion.copy(_q1).multiply(bq(own)); bn.position.copy(d.k === 'c' ? _v1 : _v2);
  }
}

// ---------------------------------------------------------------- body sections (bind space: feet at y=0, front = -Z, his left = -X)
// torso hull base [y, rx, rz front, rz back]: narrow at the armpits (the arms swing past it, 12 mm off), a narrow waist
const TT = [[.99, .097, .096, .097], [1.04, .102, .102, .102], [1.08, .104, .104, .104], [1.12, .112, .112, .11], [1.16, .119, .118, .113], [1.2, .121, .121, .118], [1.25, .121, .121, .121], [1.29, .124, .136, .123], [1.35, .128, .142, .124], [1.39, .127, .135, .121], [1.42, .124, .122, .113], [1.445, .112, .103, .1], [1.465, .09, .084, .085], [1.485, .072, .068, .07]];
const tP = (a, y, h = 0) => { const r = rowAt(TT, y); return ringPt(a, y, r[1] + h, r[2] + h, r[3] + h, 0, 2 + .7 * sstep(1.29, 1.34, y)); };
const tOut = (x, y, z) => [x, 0, z];
const tM = (u, v, h) => tP(u, v, h);
// limb hull sections [y, rx, rz front, rz back]: each segment tapers on the inside of its bend near the joint (nothing meets when it folds)
const UA_T = [[1.2, .036, .028, .054], [1.22, .041, .032, .06], [1.25, .047, .042, .07], [1.29, .051, .052, .077], [1.33, .053, .064, .079], [1.36, .053, .064, .074], [1.39, .05, .056, .062], [1.41, .046, .047, .05]];
const FA_T = [[.905, .031, .029, .031], [.94, .044, .044, .046], [1.0, .054, .056, .062], [1.05, .056, .05, .07], [1.08, .054, .042, .068], [1.1, .049, .032, .06], [1.12, .041, .027, .05]];
const TH_T = [[.555, .056, .062, .034], [.6, .063, .078, .042], [.64, .068, .093, .056], [.7, .072, .104, .074], [.78, .075, .108, .086], [.84, .075, .102, .085], [.88, .072, .088, .076], [.91, .066, .071, .065]];
const SH_T = [[.16, .048, .056, .048], [.22, .058, .068, .062], [.28, .064, .076, .06], [.34, .067, .08, .092], [.39, .066, .077, .08], [.43, .059, .066, .052], [.465, .053, .055, .034]];
/** Limb surface: u = angle round the limb (0 = front, + toward +X), v = height, h = off the hull base. */
const limb = (cx, cz, tab, p = 2.35, bulge = null) => (u, v, h = 0) => { const r = rowAt(tab, v), q = ringPt(u, v, r[1] + h, r[2] + h, r[3] + h, cz, p), b = bulge ? bulge(v) : 0; if (b > 0 && q[0] * cx > 0) q[0] *= (r[1] + h + b) / (r[1] + h); q[0] += cx; return q; };
// the outer side of each limb bulges (0 at the joints, where the covers turn)
const BUA = v => .022 * sstep(1.22, 1.27, v) * (1 - sstep(1.32, 1.37, v)), BFA = v => .022 * sstep(.95, 1.0, v) * (1 - sstep(1.06, 1.1, v)), BTH = v => .036 * sstep(.6, .7, v), BSH = v => .024 * sstep(.2, .25, v) * (1 - sstep(.4, .45, v));
const uaM = s => limb(s * .2, 0, UA_T, 2.35, BUA), faM = s => limb(s * .2, 0, FA_T, 2.35, BFA), thM = s => limb(s * .1, 0, TH_T, 2.35, BTH), shM = s => limb(s * .1, 0, SH_T, 2.35, BSH);
const limbOut = (cx, cz = 0) => (x, y, z) => [x - cx, 0, z - cz];
const rng = (a, b) => [Math.min(a, b), Math.max(a, b)];
/** Hinge map round the X axis through (x0, y0, z0): u along X, v = angle (0 = toward dir, + toward +Y), h off radius R. dir = -1: front, +1: back. */
const hinge = (x0, y0, z0, R, dir) => (u, v, h) => [x0 + u, y0 + (R + h) * Math.sin(v), z0 + dir * (R + h) * Math.cos(v)];
/** Sphere map round c: lon (0 = toward +X*s, + toward the front), lat (+ up), h off radius R. */
const sph = (c, R, s) => (lon, lat, h) => { const r = R + h, cl = Math.cos(lat); return [c[0] + s * r * Math.cos(lon) * cl, c[1] + r * Math.sin(lat), c[2] - r * Math.sin(lon) * cl]; };
/** Pauldron shells round the shoulder ball [radius, lon range, lat range] (each outside the one above it), turning half as far as the arm. */
const PAUL = [[.097, [-1.4, 1.4], [.62, 1.5]], [.1075, [-1.5, 1.5], [.3, .8]], [.118, [-1.55, 1.55], [-.02, .46]]], PAUL_DOME = .004;
/** Joint lames round a hinge: [radius, [from, to] deg, half width, ear x], nested in radius AND in width so they slide past each other. */
const KNEE_L = [[.0545, [12, 80], .058, .055], [.0475, [-38, 46], .054, .051], [.0405, [-85, -6], .05, .047]];
const ELB_L = [[.0435, [10, 80], .042, .039], [.037, [-40, 45], .038, .035], [.0305, [-82, -5], .034, .031]];
/** The graphite sleeve under a limb's plates (the panel lines show it), 4.5 mm under their base. */
function sleeve(m, map, y0, y1, bone, cx, capLow = true, capHigh = true) {
  const n = m.seg(18, 6), k = Math.max(2, Math.round((y1 - y0) / (m.lod === 0 ? .025 : .06))), rows = Array.from({ length: k + 1 }, (_, j) => lerp(y0, y1, j / k));
  m.loft(rows.map(y => Array.from({ length: n }, (_, i) => map(i / n * TAU - Math.PI, y, -.0045))), { slot: S.PLATE2, skin: bone, crease: 180, capA: capLow, capB: capHigh, out: limbOut(cx), ao: .6 });
}
function lames(m, s, piv, L, dir, bones, thick) {
  L.forEach(([R, [a0, a1], hw, ex], i) => {
    const hm = hinge(piv[0], piv[1], piv[2], R, dir), bone = bones[i], t = thick[i];
    panel(m, hm, -hw, hw, a0 * DEG, a1 * DEG, { t, nu: m.seg(6, 3), nv: m.seg(9, 3), slot: i === 1 ? S.PLATE : S.PLATE2, skin: bone, out: (px, py, pz) => [0, py - piv[1], (pz - piv[2]) * dir], edge: .14, round: .3, dome: 0, skirt: .0005, noEdge: true });
    if (!m.keep(0)) return;
    // the ears: a flat lug at each side, from the axle to the lame (each lame in its own layer)
    // a rounded lug each side: a boss round the axle drawn out to the lame (each lame in its own layer, so they slide past each other)
    const am = (a0 + a1) / 2 * DEG, sp = Math.min(.5, (a1 - a0) * DEG * .36), rr = R - .0011, ol = [];
    for (let j = 0; j <= 8; j++) { const a = am + Math.PI / 2 + j / 8 * Math.PI; ol.push([.0088 * Math.cos(a), .0088 * Math.sin(a)]); }
    for (let j = 0; j <= 4; j++) { const a = am - sp + j / 4 * 2 * sp; ol.push([rr * Math.cos(a), rr * Math.sin(a)]); }
    for (const k of [-1, 1]) {
      m.plate(ol, (u, v, h) => [piv[0] + k * (ex + h), piv[1] + v, piv[2] + dir * u], { t: hw - ex - .0004, bevel: .0008, slot: S.PLATE2, skin: bone, round: 1, inner: 0, out: () => [k, 0, 0], noEdge: true, skirt: .0002 });
      m.revolve([[.0002, .0012], [.0042, .0012], [.0052, 0], [.0052, -.0004]], { sides: m.seg(10, 5), slot: S.METAL, skin: bone, m: faceTo([piv[0] + k * (hw - .0002), piv[1], piv[2]], [k, 0, 0]), crease: 45 });
    }
  });
}

// ---------------------------------------------------------------- the internal frame: cores, balls, drums (graphite, dark composite)
function frame(m) {
  if (m.lod === 2) return;
  for (const s of [-1, 1]) {
    const J = side(s), x = s * .2, xl = s * .1;
    // shoulder and hip balls: the rotating housings (a sphere turns into itself)
    m.ell(BIND[J.UA], [.05, .05, .05], { slot: S.PLATE2, skin: J.UA, nu: m.seg(20, 8), nv: m.seg(12, 5) });
    m.ell(BIND[J.TH], [.055, .055, .055], { slot: S.PLATE2, skin: J.TH, nu: m.seg(20, 8), nv: m.seg(12, 5) });
    // knee and elbow drums (axis X) and their axle caps, all inside the lames' ears
    m.revolve([[.0002, -.031], [.027, -.031], [.03, -.028], [.03, .028], [.027, .031], [.0002, .031]], { sides: m.seg(22, 8), slot: S.PLATE2, skin: J.TH, m: T(xl, .505, 0, 0, 0, Math.PI / 2), crease: 50 });
    m.revolve([[.0002, -.024], [.022, -.024], [.025, -.021], [.025, .021], [.022, .024], [.0002, .024]], { sides: m.seg(20, 8), slot: S.PLATE2, skin: J.UA, m: T(x, 1.155, 0, 0, 0, Math.PI / 2), crease: 50 });
    if (m.keep(1)) for (const k of [-1, 1]) {
      m.revolve([[.0002, .0038], [.013, .0038], [.0165, .0005], [.0165, -.0004]], { sides: m.seg(14, 6), slot: S.METAL, skin: J.TH, m: T(xl + k * .031, .505, 0, 0, 0, -k * Math.PI / 2), crease: 40 });
      m.revolve([[.0002, .0034], [.0105, .0034], [.0132, .0004], [.0132, -.0004]], { sides: m.seg(12, 6), slot: S.METAL, skin: J.UA, m: T(x + k * .024, 1.155, 0, 0, 0, -k * Math.PI / 2), crease: 40 });
    }
    // wrist and ankle balls
    m.ell(BIND[J.HA], [.0215, .0215, .0215], { slot: S.METAL, skin: J.HA, nu: m.seg(14, 6), nv: m.seg(8, 4) });
    m.ell(BIND[J.FO], [.036, .036, .036], { slot: S.PLATE2, skin: J.FO, nu: m.seg(16, 6), nv: m.seg(10, 4) });
  }
}

// ---------------------------------------------------------------- chest: pectoral plates, the core, flanks with vents, collar and yoke (chest bone, from 1.24 m up)
// The torso turns mostly about the vertical (up to 27 degrees per joint in a side step) and bends little: its moving seams are round and sit
// at the height of the joints (chest skirt over the abdomen at 1.24-1.27 m, the chest joint is at 1.27; pelvis ring over the abdomen at
// 1.05-1.10 m, the spine joint is at 1.09), each lip 6 mm off what it covers.
const CORE = [0, 1.318];
function chest(m) {
  if (m.lod === 2) return;
  const sk = B.CHE, o = (slot, extra = {}) => ({ slot, skin: sk, out: tOut, ...extra });
  const nT = m.seg(26, 10), crows = []; for (let y = 1.284; y < 1.452; y += m.lod === 2 ? .09 : m.lod === 1 ? .045 : .025) crows.push(y); crows.push(1.455);
  m.loft(crows.map(y => Array.from({ length: nT }, (_, i) => tP(i / nT * TAU - Math.PI, y, -.0045))), { slot: S.CLOTH, skin: sk, crease: 180, capA: false, capB: true, out: tOut, ao: .5 });
  for (const s of [-1, 1]) {
    // pectoral plate: sculpted, its lower edge sweeping up toward the flank
    panel(m, tM, ...rng(s * .24, s * 1.3), PEC_LO, PEC_HI, o(S.PLATE, { t: PEC_T, nu: m.seg(14, 4), nv: m.seg(8, 3), edge: .11, round: .45, dome: PEC_DOME }));
    // flank (graphite) under the arm, with its vent frame
    panel(m, tM, ...rng(s * 1.34, s * 1.98), 1.282, 1.402, o(S.PLATE, { t: .007, nu: m.seg(6, 3), nv: m.seg(6, 3), edge: .12, round: .4 }));
    // yoke from the collar to the shoulder
    panel(m, tM, ...rng(s * .3, s * 2.75), u => 1.428 + .01 * sstep(1.4, 2.6, Math.abs(u)), 1.462, o(S.PLATE, { t: .008, nu: m.seg(14, 4), nv: m.seg(3, 2), edge: .14, round: .5, dome: .002 }));
    // shoulder blades (the dorsal unit sits between them)
    panel(m, tM, ...rng(s * 1.98, s * 2.48), 1.282, 1.418, o(S.PLATE, { t: .01, nu: m.seg(6, 3), nv: m.seg(7, 3), edge: .12, round: .45, dome: .005 }));
    if (m.keep(1)) {        // vent frame in the flank (its fins: close range)
      const c = tP(s * 1.66, VENT_Y, .007), n = sub(tP(s * 1.66, VENT_Y, .02), c), fm = fMap(faceTo(c, n, [0, 1, 0]));
      m.plate([[-.021, -.04], [.021, -.04], [.021, .04], [-.021, .04]], fm, { t: .0035, bevel: .0015, slot: S.METAL, skin: sk, round: 1, inner: 1, skirt: .0005 });
    }
    // the chest skirt: the lowest lip of the chest, over the abdomen's rib plates (round, 6.5 mm off them)
    panel(m, (u, v, h) => tP(u, v, h + .0115), ...rng(s * .02, s * (Math.PI - .23)), 1.236, 1.282, { t: .005, nu: m.seg(18, 15), nv: 2, slot: S.PLATE2, skin: sk, out: tOut, edge: .15, round: .2, skirt: .001 });
    // the lit seam along the skirt's lower edge, under the pectorals
    if (m.keep(1)) m.tube(Array.from({ length: 9 }, (_, i) => tP(s * lerp(.12, 1.25, i / 8), 1.2445, .0175)), .0013, { slot: S.GLOW, skin: sk, sides: 4, n: m.seg(14, 5) });
  }
  // sternum keel above the core
  panel(m, tM, -.18, .18, 1.358, 1.45, o(S.PLATE2, { t: .009, nu: m.seg(5, 3), nv: m.seg(4, 2), edge: .14, round: .5 }));
  // the core: bezel ring, the lit disc, a grille of radial fins over it, the hub
  const c0 = tP(0, CORE[1], .004), M = faceTo(c0, [0, .08, -1], [0, 1, 0]), R = p => xfm(M, p);
  m.revolve([[.026, -.004], [.0335, .002], [.036, .009], [.0335, .0125], [.0292, .0115], [.0272, .006]], { sides: m.seg(28, 10), slot: S.METAL, skin: sk, m: M, crease: 45 });
  m.revolve([[.0002, .0042], [.012, .004], [.024, .0026], [.0255, .0008], [.0255, -.003]], { sides: m.seg(24, 8), slot: S.GLOW, skin: sk, m: M, crease: 60 });
  if (m.keep(1)) for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .26, ca = Math.cos(a), sa = Math.sin(a);
    m.tube([R([ca * .0095, .0088, sa * .0095]), R([ca * .0262, .0074, sa * .0262])], t => .0019 - .0005 * t, { slot: S.PLATE2, skin: sk, sides: 4, n: 2, flat: .55, up: nrm(sub(R([-sa, 0, ca]), R([0, 0, 0]))) }); }
  m.revolve([[.0002, .0125], [.0064, .012], [.0086, .0085], [.0086, .0036]], { sides: m.seg(14, 6), slot: S.METAL, skin: sk, m: M, crease: 45 });
  // collar round the neck, a metal lip at its top
  m.revolve([[.068, -.03], [.082, -.026], [.084, -.012], [.0812, -.0005], [.0808, .0012], [.0772, .0058], [.0742, .0062], [.072, .004]], { sides: m.seg(28, 10), slot: S.PLATE, skin: sk, m: T(0, 1.478, 0, 0, 0, 0, 1, 1, 1.02), crease: 45, capA: false });
}
const PEC_LO = u => 1.278 + .024 * sstep(.3, 1.3, Math.abs(u)), PEC_HI = u => 1.418 + .008 * sstep(.3, 1.2, Math.abs(u)), PEC_DOME = .012, PEC_T = .012, VENT_Y = 1.342;

// ---------------------------------------------------------------- the back: dorsal unit (heat sink, vents, exhausts, swept radiator fins)
const DORS = [1.278, 1.442], dTop = (u, v, h = 0) => { const p = tP(Math.PI + u, v, .03 + .01 * Math.sin(Math.PI * clamp((u + .56) / 1.12, 0, 1)) * Math.sin(Math.PI * clamp((v - DORS[0]) / (DORS[1] - DORS[0]), 0, 1))); return add(p, mul(nrm([p[0], 0, p[2]]), h)); };
function back(m) {
  if (m.lod === 2) return;
  const sk = B.CHE, bm = (u, v, h) => tP(Math.PI + u, v, h);
  // housing: raised from the back itself (it follows the back's curve), bevelled
  panel(m, bm, -.56, .56, DORS[0], u => DORS[1] - .018 * (u / .56) ** 2, { t: .03, nu: m.seg(12, 4), nv: m.seg(9, 3), slot: S.PLATE, skin: sk, out: tOut, edge: .1, round: .5, dome: .01 });
  // central ridge with the lit seam, two heat-sink windows beside it with their fins
  panel(m, (u, v, h) => dTop(u, v, h), -.06, .06, DORS[0] + .015, DORS[1] - .012, { t: .006, nu: m.seg(3, 2), nv: m.seg(8, 3), slot: S.PLATE2, skin: sk, out: tOut, edge: .2, round: .5, skirt: .0005 });
  if (m.keep(1)) m.tube(Array.from({ length: 6 }, (_, i) => dTop(0, lerp(DORS[0] + .03, DORS[1] - .03, i / 5), .0068)), .0019, { slot: S.GLOW, skin: sk, sides: 5, n: m.seg(10, 4) });
  for (const s of [-1, 1]) {
    const wc = dTop(s * .34, 1.348), wn = nrm([wc[0], 0, wc[2]]), W = faceTo(add(wc, mul(wn, -.0015)), wn, [0, 1, 0]), wf = fMap(W);
    m.plate([[-.029, -.041], [.029, -.041], [.029, .041], [-.029, .041]], wf, { t: .0035, bevel: .0015, slot: S.PLATE2, skin: sk, round: 1, inner: 1, skirt: .0005 });
    if (m.keep(1)) { const nf = m.keep(0) ? 6 : 3; for (let i = 0; i < nf; i++) { const x = lerp(-.02, .02, i / (nf - 1)); m.box([x, .0095, 0], [.0024, .016, .07], .0007, { slot: S.METAL, skin: sk, m: W }); } }
    // swept radiator fins at the upper corners (the silhouette from the side)
    if (m.keep(1)) for (let k = 0; k < 3; k++) { const c = dTop(s * (.2 + k * .12), 1.424 - k * .008), n = nrm([c[0], .15, c[2]]), F = faceTo(add(c, mul(n, -.0006)), n, [0, 1, 0]);
      m.plate([[-.013, 0], [.013, 0], [.034 - k * .004, .02 - k * .002], [.028 - k * .004, .025 - k * .002], [-.006, .007]], (u, v, h) => xfm(F, [h - .0013 + s * v * .35, v - .0008, -u]), { t: .0026, bevel: .001, slot: k === 1 ? S.PLATE : S.PLATE2, skin: sk, round: 1, inner: 1, out: () => [s, 0, 0], skirt: .0004 }); }
    // round vent at each lower corner: a metal ring, a graphite grille of three bars
    { const c = dTop(s * .4, DORS[0] + .038), n = nrm([c[0], 0, c[2]]), M = faceTo(add(c, mul(n, -.0004)), n, [0, 1, 0]), R = p => xfm(M, p);
      m.revolve([[.0072, .0012], [.0088, .0032], [.0098, .0032], [.0108, .0012], [.0108, .0002], [.0072, .0002]], { sides: m.seg(18, 8), slot: S.METAL, skin: sk, m: M, crease: 45 });
      m.revolve([[.0002, .0012], [.0073, .0012], [.0073, .0002]], { sides: m.seg(16, 8), slot: S.CLOTH, skin: sk, m: M, crease: 45 });
      if (m.keep(0)) for (const z of [-.0036, 0, .0036]) m.box([0, .0022, z], [.0134, .0018, .0018], .0005, { slot: S.PLATE2, skin: sk, m: M }); void R; }
  }
}

// ---------------------------------------------------------------- abdomen (spine bone, 1.08-1.26 m): rib plates, three bands, the spine; the pelvis under it
function waist(m) {
  if (m.lod === 2) return;
  const sp = B.SPI, nT = m.seg(26, 10), rows = []; for (let y = 1.078; y < 1.262; y += m.lod === 2 ? .09 : m.lod === 1 ? .045 : .025) rows.push(y); rows.push(1.262);
  m.loft(rows.map(y => Array.from({ length: nT }, (_, i) => tP(i / nT * TAU - Math.PI, y, -.0095))), { slot: S.CLOTH, skin: sp, crease: 180, capA: true, capB: true, out: tOut, ao: .55 });
  const bo = (slot, extra) => ({ slot, skin: sp, out: tOut, t: .0048, skirt: .0074, edge: .16, round: .3, dome: 0, nu: m.seg(8, 6), nv: m.seg(3, 2), noEdge: slot === S.PLATE2, ...extra });
  // rib plates (front and sides), lower flanks and lower back, under the chest skirt
  for (const s of [-1, 1]) {
    panel(m, tM, ...rng(s * .1, s * 1.3), 1.2, 1.258, bo(S.PLATE, { nu: m.seg(12, 8) }));
    panel(m, tM, ...rng(s * 1.35, s * 2.02), 1.2, 1.258, bo(S.PLATE, { nu: m.seg(6, 5) }));
    panel(m, tM, ...rng(s * 2.07, s * (Math.PI - .23)), 1.2, 1.258, bo(S.PLATE2, { nu: m.seg(6, 5) }));
  }
  // three bands, a white plate at the front of each
  for (const [y0, y1] of BANDS) {
    panel(m, tM, -.55, .55, y0, y1, bo(S.PLATE, {}));
    for (const s of [-1, 1]) { panel(m, tM, ...rng(s * .6, s * 1.9), y0, y1, bo(S.PLATE, { nu: m.seg(9, 7) })); panel(m, tM, ...rng(s * 1.95, s * (Math.PI - .23)), y0, y1, bo(S.PLATE2, { nu: m.seg(6, 5) })); }
  }
  // spine: plates down the back, the chest's and the pelvis' over the abdomen's
  const V = [[1.236, 1.274, B.CHE, .0165], [1.2, 1.25, sp, .0012], [1.16, 1.194, sp, .0012], [1.122, 1.154, sp, .0012], [1.084, 1.116, sp, .0012], [1.05, 1.098, B.PEL, .0165]];
  for (const [y0, y1, bone, h0] of V) {
    panel(m, (u, v, h) => tP(Math.PI + u, v, h + h0), -.19, .19, y0, y1, { t: h0 > .01 ? .0055 : .0045, nu: h0 > .01 ? m.seg(6, 5) : m.seg(5, 3), nv: m.seg(3, 2), slot: S.PLATE2, skin: bone, out: tOut, edge: .18, round: .5, dome: 0, skirt: h0 > .01 ? .001 : .0062 });
    const yb = y0 === 1.2 ? 1.212 : y0 === 1.084 ? 1.108 : (y0 + y1) / 2;       // the rivet bar away from the lips that pass over its plate
    if (m.keep(0)) m.tube([tP(Math.PI - .12, yb, h0 + (h0 > .01 ? .0062 : .0067)), tP(Math.PI + .12, yb, h0 + (h0 > .01 ? .0062 : .0067))], .0013, { slot: S.METAL, skin: bone, sides: 4, n: 4 });
  }
  // pelvis ring over the lowest band (round, 6.5 mm off it)
  for (const s of [-1, 1]) panel(m, (u, v, h) => tP(u, v, h + .0115), ...rng(s * .02, s * (Math.PI - .17)), 1.05, 1.098, { t: .0055, nu: m.seg(18, 15), nv: 2, slot: S.PLATE, skin: B.PEL, out: tOut, edge: .15, round: .2, skirt: .001 });
  // pelvis core: between the hip balls (77 mm or more from each hip centre), out to the front and back plates
  { const pr = []; for (let y = .885; y <= 1.0601; y += m.lod === 0 ? .025 : .058) pr.push(Math.min(y, 1.06));
    const n = m.seg(24, 10), ring = y => Array.from({ length: n }, (_, i) => { const a = i / n * TAU - Math.PI, c = Math.cos(a), sn = Math.sin(a), rzf = .092, rzb = .092, z = -(c > 0 ? rzf : rzb) * c, xe = .07 * Math.abs(sn) ** .8;
      const lim = Math.min(Math.max(.014, .1 - Math.sqrt(Math.max(0, .077 * .077 - (y - .935) ** 2 - z * z))) - .002, lerp(.012 + .006 * sstep(.9, .98, y), .09, sstep(.99, 1.04, y))), rt = Math.min(xe, lim);
      return [Math.sign(sn) * (y > 1.035 ? Math.max(rt, Math.min(.09, rowAt(TT, y)[1] - .009) * Math.abs(sn) ** .6) : rt), y, z]; });
    m.loft(pr.map(ring), { slot: S.PLATE2, skin: B.PEL, crease: 180, capA: true, capB: true, out: (x, y, z) => [x, 0, z], ao: .6 }); }
  // pelvis: front plate (a narrow keel low between the thighs, wider at the waist), back plate
  const fp = (u, v, h) => [u, v, -.0935 - h - .012 * (u / .07) ** 2];
  m.plate([[-.064, 1.05], [.064, 1.05], [.05, 1.022], [.022, .992], [.018, .935], [.014, .89], [-.014, .89], [-.018, .935], [-.022, .992], [-.05, 1.022]], fp, { t: .01, bevel: .004, slot: S.PLATE, skin: B.PEL, round: 1, inner: 2, dome: .004, out: () => [0, 0, -1], skirt: .0015 });
  const bp = (u, v, h) => [u, v, .0935 + h + .014 * (u / .07) ** 2];
  m.plate([[-.066, 1.05], [.066, 1.05], [.05, 1.02], [.022, .99], [.018, .925], [-.018, .925], [-.022, .99], [-.05, 1.02]], bp, { t: .01, bevel: .004, slot: S.PLATE, skin: B.PEL, round: 1, inner: 2, dome: .004, out: () => [0, 0, 1], skirt: .0015 });
  if (m.keep(1)) {
    // the lit seam across the front plate, a team stripe across the back plate (laid on top: no shared surface)
    m.tube([fp(-.042, 1.026, .0152), fp(0, 1.026, .0162), fp(.042, 1.026, .0152)], .0016, { slot: S.GLOW, skin: B.PEL, sides: 5, n: 8 });
    m.plate([[-.05, 1.026], [.05, 1.026], [.048, 1.038], [-.048, 1.038]], (u, v, h) => bp(u, v, h + .0145), { t: .0012, bevel: .0005, slot: S.TEAM, skin: B.PEL, round: 0, inner: 0, out: () => [0, 0, 1], skirt: .0004 });
  }
}
const BANDS = [[1.084, 1.116], [1.122, 1.154], [1.16, 1.194]];

/** A piston between two anchors, on ball ends (a ball turns into itself: the piston may swing and roll any way). On the anchor bones: two
 *  lugs either side of each ball, reaching the mount (o.mA / o.mB: from the anchor to the surface it hangs from). On the piston's own bones:
 *  the balls, the cylinder (a bore for the rod) and the chrome rod. */
function pistonPair(m, P, ci, ri, o) {
  const A = P.A, Bp = P.Bp, d = nrm(sub(Bp, A)), X = nrm(o.out), sides = m.seg(12, 5), E = .0068;
  const MA = faceTo(A, d, X), MB2 = faceTo(Bp, mul(d, -1), X);
  // cylinder: body from its ball to the gland, the bore the rod slides in, the gland ring
  m.revolve([[.0002, E - .0004], [.0036, E + .0008], [.0036, E + .0045], [o.rc * .8, E + .0058], [o.rc, E + .008], [o.rc, o.lc - .006], [o.rc * .86, o.lc - .002], [o.rc * .78, o.lc], [o.rr * 1.1, o.lc], [o.rr * 1.1, E + .0035], [.0002, E + .0035]], { sides, slot: S.PLATE2, skin: ci, m: MA, crease: 50 });
  if (m.keep(1)) m.revolve([[o.rc * .99, o.lc - .019], [o.rc * 1.13, o.lc - .016], [o.rc * 1.13, o.lc - .011], [o.rc * .99, o.lc - .008]], { sides, slot: S.METAL, skin: ci, m: MA, crease: 50 });
  // rod: chrome from its ball into the bore
  m.revolve([[.0002, E - .0004], [.0036, E + .0008], [.0036, E + .0045], [o.rr, E + .0065], [o.rr, o.lr], [.0002, o.lr]], { sides, slot: S.METAL, skin: ri, m: MB2, crease: 50 });
  for (const [p, bone] of [[A, ci], [Bp, ri]]) {
    m.ell(p, [E, E, E], { slot: S.METAL, skin: bone, nu: m.seg(12, 6), nv: m.seg(7, 4) });
    if (!m.keep(0)) continue;
    // lugs: a rounded tab each side of the ball, from the ball to the mount
    const ab = bone === ci ? o.bA : o.bB, mnt = bone === ci ? o.mA : o.mB;
    const L = Math.hypot(mnt[0], mnt[1], mnt[2]), md = L > 1e-6 ? mul(mnt, 1 / L) : [0, -1, 0], kx = md[0] * X[0] + md[1] * X[1] + md[2] * X[2], Y2 = nrm(sub(md, mul(X, kx)));
    const Zv = [X[1] * Y2[2] - X[2] * Y2[1], X[2] * Y2[0] - X[0] * Y2[2], X[0] * Y2[1] - X[1] * Y2[0]];
    for (const k of [-1, 1]) { const c = add(p, mul(X, k * (E + (o.lug ?? .0013)))), lm = (u, v, h) => add(add(add(c, mul(Zv, u)), mul(Y2, v)), mul(X, k * h));
      m.plate([[-.005, 0], [-.0035, -.0035], [0, -.005], [.0035, -.0035], [.005, 0], [.0058, L + .002], [-.0058, L + .002]], lm, { t: .0024, bevel: .0008, slot: S.METAL, skin: ab, round: 0, inner: 0, out: () => mul(X, k), skirt: .0004 });
      if (m.keep(0)) m.revolve([[.0002, .0014], [.0024, .0014], [.003, .0002], [.003, -.0003]], { sides: 6, slot: S.METAL, skin: ab, m: faceTo(add(c, mul(X, k * .0024)), mul(X, k)), crease: 40 }); }
  }
}

// ---------------------------------------------------------------- arms: shoulder guards, plated upper arm, elbow lames, forearm with pistons
function arms(m) {
  if (m.lod === 2) return;
  for (const s of [-1, 1]) {
    const J = side(s), x = s * .2, ua = uaM(s), fa = faM(s), sh = BIND[J.UA], el = BIND[J.FA];
    const oU = (slot, extra = {}) => ({ slot, skin: J.UA, out: limbOut(x), ...extra }), oF = (slot, extra = {}) => ({ slot, skin: MB[s].fa, out: limbOut(x), ...extra }), FA = MB[s].fa;
    // actuator ring under the shoulder ball
    m.revolve([[.0425, .004], [.047, .004], [.0495, -.002], [.047, -.008], [.0425, -.01], [.0425, .004]], { sides: m.seg(20, 8), slot: S.METAL, skin: J.UA, m: T(x, 1.414, 0), crease: 50 });
    // upper-arm plates over their sleeve: biceps (front), outer (with the team stripe), triceps (back, its lip over the elbow lames), inner (graphite)
    sleeve(m, ua, 1.207, 1.39, J.UA, x, true, false); sleeve(m, fa, .9605, 1.104, FA, x, true, true);
    panel(m, ua, ...rng(-.78, .78), 1.246, 1.386, oU(S.PLATE, { t: .008, nu: m.seg(8, 3), nv: m.seg(6, 3), edge: .13, round: .45, dome: .005 }));
    panel(m, ua, ...rng(s * .84, s * 2.2), 1.244, 1.388, oU(S.PLATE, { t: .009, nu: m.seg(7, 3), nv: m.seg(6, 3), edge: .12, round: .45, dome: .005 }));
    panel(m, ua, ...rng(s * 2.26, s * (TAU - 2.3)), 1.205, 1.386, oU(S.PLATE, { t: .008, nu: m.seg(8, 3), nv: m.seg(7, 3), edge: .12, round: .4, dome: .004 }));
    panel(m, ua, ...rng(-s * .84, -s * 2.24), 1.27, 1.372, oU(S.PLATE2, { t: .006, nu: m.seg(6, 3), nv: m.seg(5, 2), edge: .14, round: .5 }));
    if (m.keep(1)) panel(m, (u, v, h) => { const [a0, a1] = rng(s * .84, s * 2.2), aa = (u - a0) / (a1 - a0), bb = (v - 1.244) / (1.388 - 1.244); return ua(u, v, h + .0093 + .005 * Math.sin(Math.PI * aa) * Math.sin(Math.PI * bb)); }, ...rng(s * 1.02, s * 2.02), 1.316, 1.33, oU(S.TEAM, { t: .0012, nu: m.seg(6, 3), nv: 1, edge: 0, round: 0, skirt: .0004 }));
    // pauldron: three lames on spheres round the shoulder (nested radii), turning half as far as the arm
    const pk = MB[s].pauld;
    PAUL.forEach(([R, lo, la], i) => {
      panel(m, sph(sh, R, s), lo[0], lo[1], la[0], la[1], { t: .006, nu: m.seg(16, 5), nv: m.seg(7, 3), slot: i === 1 ? S.PLATE2 : S.PLATE, skin: pk, out: (px, py, pz) => [px - sh[0], py - sh[1], pz - sh[2]], edge: .14, round: .35, dome: PAUL_DOME, skirt: .0005, noEdge: i === 1 });
    });
    // elbow: three lames on the back of the drum (a quarter, half, three quarters of the bend)
    lames(m, s, el, ELB_L, 1, MB[s].elb, [.004, .005, .004]);
    // forearm: outer armour over the back, graphite inner plate, the lit seam between them, a front plate
    panel(m, fa, ...rng(s * .5, s * 2.95), .966, 1.104, oF(S.PLATE, { t: .009, nu: m.seg(10, 4), nv: m.seg(8, 3), edge: .12, round: .4, dome: .005 }));
    panel(m, fa, ...rng(-s * .4, -s * 2.95), .966, 1.04, oF(S.PLATE2, { t: .006, nu: m.seg(8, 3), nv: m.seg(6, 3), edge: .14, round: .45 }));
    panel(m, fa, ...rng(-s * .3, s * .42), .968, 1.03, oF(S.PLATE, { t: .007, nu: m.seg(5, 3), nv: m.seg(6, 3), edge: .14, round: .5, dome: .003 }));
    if (m.keep(1)) m.tube([.975, 1.0, 1.05, 1.09].map(y => fa(s * .46, y, .0026)), .0019, { slot: S.GLOW, skin: FA, sides: 5, n: m.seg(10, 4) });
    // wrist actuator ring (above the hand: the wrist turns under it)
    m.revolve([[.022, .018], [.0315, .017], [.034, .012], [.034, .003], [.031, 0], [.022, 0], [.022, .018]], { sides: m.seg(20, 8), slot: S.METAL, skin: FA, m: T(x, .943, 0, 0, 0, 0, 1, 1, 1.05), crease: 50 });
    // wrist stem under the ring: graphite, ending in a socket 0.6 mm round the wrist ball (the ball turns about its centre: the gap holds in any pose)
    m.revolve([[.0002, .962], [.0165, .962], [.0165, .937], [.0152, .934], [.0152, .929], [.0165, .926], [.0165, .918], [.015, .912], [.0145, .9035], [.0135, 0.9025], [0.0110, 0.9042], [0.0080, 0.9056], [0.0040, 0.9067], [0.0002, 0.9071]], { sides: m.seg(16, 8), slot: S.PLATE2, skin: FA, m: T(x, 0, 0), crease: 50 });
    // two small pistons along the inner forearm (both ends on the forearm), the rod coming out of the cylinder
    if (m.keep(1)) for (const k of [-1, 1]) { const u = -s * (1.25 + k * .3), p0 = fa(u, 1.03, .0108), p1 = fa(u, .975, .0108), d = nrm(sub(p1, p0)), L = Math.hypot(...sub(p1, p0)), M = faceTo(p0, d, [1, 0, 0]);
      m.revolve([[.0002, 0], [.0045, .001], [.0045, L * .55], [.0038, L * .55 + .0015], [.0029, L * .55 + .0015], [.0029, L * .3], [.0002, L * .3]], { sides: m.seg(8, 5), slot: S.PLATE2, skin: FA, m: M, crease: 50 });
      m.revolve([[.0002, L * .32], [.0026, L * .32], [.0026, L], [.0002, L]], { sides: m.seg(8, 5), slot: S.METAL, skin: FA, m: M, crease: 50 }); }
  }
}

// ---------------------------------------------------------------- hands: palm block, back plate, three-phalanx fingers with joint discs, thumb
/** The point of a polyline where it first goes below height y (the fingers leave the palm there). */
const exitAt = (pts, y) => { for (let i = 1; i < pts.length; i++) if (pts[i][1] < y) { const a = pts[i - 1], b = pts[i], t = (a[1] - y) / (a[1] - b[1]); return [lerp(a[0], b[0], t), y, lerp(a[2], b[2], t)]; } return pts[1]; };
function hands(m) {
  for (const s of [-1, 1]) {
    const J = side(s), x = s * .2, H = J.HA;
    sqBlock(m, [x - s * .002, .828, -.004], [.0215, .036, .043], { p: 2.9, slot: S.PLATE2, skin: H, nu: m.seg(14, 6), nv: m.seg(8, 4), crease: 60 });
    // back plate over the hand, a lit slot in its middle
    const bm = (u, v, h) => [x + s * (.0215 + h + .004 * (1 - (u / .045) ** 2)), v, u - .004];
    m.plate([[-.044, .797], [.044, .797], [.046, .836], [.03, .858], [-.03, .858], [-.046, .836]], bm, { t: .004, bevel: .0016, slot: S.PLATE, skin: H, round: 1, inner: 1, dome: .001, out: () => [s, 0, 0], skirt: .0008 });
    if (m.keep(1)) m.plate([[-.004, .812], [.004, .812], [.004, .846], [-.004, .846]], (u, v, h) => bm(u, v, h + .0046), { t: .0012, bevel: .0005, slot: S.GLOW, skin: H, round: 0, inner: 0, out: () => [s, 0, 0], skirt: .0004 });
    const fN = m.keep(1) ? 4 : 1;
    for (let i = 0; i < fN; i++) {
      const f = fingerPath(s, fN === 4 ? i : -1), r = fN === 4 ? [.0092, .0096, .009, .0081][i] : .024, pts = f.pts.slice(); pts[1] = exitAt(f.pts, .7915);
      if (fN === 1) { m.tube(pts.slice(1), r * .5, { slot: S.PLATE2, skin: H, sides: 4, n: 4 }); continue; }
      // three phalanges with a gap at each joint, a graphite core and a hull plate on the back of each, joint discs on both sides
      for (let k = 0; k < 3; k++) {
        const a0 = pts[1 + 2 * k], b0 = pts[3 + 2 * k] || pts[pts.length - 1], d = nrm(sub(b0, a0)), a = k === 0 ? a0 : add(a0, mul(d, .0042)), b = k === 2 ? b0 : sub(b0, mul(d, .0042)), rr = r * (1 - .12 * k);
        m.tube([a, b], t => rr * (.64 + .36 * Math.sin(Math.PI * t) ** .5) * (1 - .1 * t), { slot: S.PLATE, skin: H, sides: m.seg(7, 4), n: m.keep(0) ? 5 : 3, cap: true });
        if (m.keep(0)) { const bk = f.back[2 + 2 * k] || f.back[f.back.length - 1], o = mul(bk, rr * .86), q0 = add(mul(a, .8), mul(b, .2)), q1 = add(mul(a, .12), mul(b, .88));
          m.tube([add(q0, o), add(q1, o)], t => rr * .5 * (1 - .15 * t), { slot: S.PLATE2, skin: H, sides: 6, n: 2, flat: .5, up: [0, 0, 1] }); }
        if (k > 0 && m.keep(0)) m.revolve([[.0002, rr * .66], [.0034, rr * .66], [.0038, rr * .6], [.0038, -rr * .6], [.0034, -rr * .66], [.0002, -rr * .66]], { sides: 8, slot: S.METAL, skin: H, m: faceTo(a0, [0, 0, 1]), crease: 45 });
      }
    }
    // thumb (the kit's own path for this hand, as it really grips): two segments, a gap and a joint pin between them
    const th = thumbPath(s), t0 = th[1], d1 = nrm(sub(th[3], th[2])), d2 = nrm(sub(th[4], th[3])), hx = [d1[1] * d2[2] - d1[2] * d2[1], d1[2] * d2[0] - d1[0] * d2[2], d1[0] * d2[1] - d1[1] * d2[0]];
    m.tube([t0, th[2], sub(th[3], mul(d1, .002))], t => lerp(.0068, .0112, sstep(0, .3, t)) * (1 - .15 * t), { slot: S.PLATE, skin: H, sides: m.seg(7, 4), n: 3 });
    m.tube([add(th[3], mul(d1, .002)), th[4], th[5]], t => .0095 * (1 - .2 * t), { slot: S.PLATE, skin: H, sides: m.seg(7, 4), n: 3 });
    if (m.keep(0)) m.revolve([[.0002, .0062], [.0009, .0062], [.0012, .0059], [.0012, -.0059], [.0009, -.0062], [.0002, -.0062]], { sides: 8, slot: S.METAL, skin: H, m: faceTo(th[3], Math.hypot(...hx) > .05 ? nrm(hx) : [0, 0, 1]), crease: 45 });
    if (m.keep(0)) { const bk = nrm([s, 0, -.4]), dd = nrm(sub(th[3], th[1])), pb = nrm(sub(bk, mul(dd, bk[0] * dd[0] + bk[1] * dd[1] + bk[2] * dd[2]))), o = mul(pb, .0092);
      m.tube([th[1], th[2], th[3]].map(p => add(p, o)), .0052, { slot: S.PLATE2, skin: H, sides: 6, n: 3, flat: .5, up: [dd[1] * pb[2] - dd[2] * pb[1], dd[2] * pb[0] - dd[0] * pb[2], dd[0] * pb[1] - dd[1] * pb[0]] }); }
  }
}

// ---------------------------------------------------------------- legs: hip guards, plated thighs, knee lames, shins, calf housing, Achilles pistons
function legs(m) {
  if (m.lod === 2) return;
  for (const s of [-1, 1]) {
    const J = side(s), xl = s * .1, th = thM(s), sh = shM(s), hip = BIND[J.TH], kn = BIND[J.SH];
    const oT = (slot, extra = {}) => ({ slot, skin: J.TH, out: limbOut(xl), ...extra }), oS = (slot, extra = {}) => ({ slot, skin: MB[s].sh, out: limbOut(xl), ...extra }), SHc = MB[s].sh;
    // hip guard: a shell over the outside of the hip ball, turning half as far as the thigh, held by a post on the ball
    const hg = MB[s].hip;
    panel(m, sph(hip, .079, s), -1.5, 1.58, -.6, .98, { t: .0065, nu: m.seg(14, 5), nv: m.seg(8, 3), slot: S.PLATE2, skin: hg, out: (px, py, pz) => [px - hip[0], py - hip[1], pz - hip[2]], edge: .12, round: .45, dome: .002, skirt: .0008 });
    panel(m, sph(hip, .088, s), -1.05, 1.15, -.05, .62, { t: .004, nu: m.seg(12, 4), nv: m.seg(5, 2), slot: S.PLATE, skin: hg, out: (px, py, pz) => [px - hip[0], py - hip[1], pz - hip[2]], edge: .12, round: .45, dome: .0015, skirt: .0006 });
    if (m.keep(1)) { const n = [s * Math.cos(.32) * Math.cos(.05), Math.sin(.32), -Math.cos(.32) * Math.sin(.05)]; m.revolve([[.0002, .0334], [.011, .0334], [.0125, .0314], [.0125, .0], [.0002, 0]], { sides: m.seg(12, 6), slot: S.METAL, skin: hg, m: faceTo(add(hip, mul(n, .0545)), n), crease: 45 }); }
    // actuator ring round the top of the thigh, low on the ball
    m.revolve([[.0435, .006], [.05, .004], [.053, -.003], [.05, -.01], [.0435, -.012], [.0435, .006]], { sides: m.seg(22, 8), slot: S.METAL, skin: J.TH, m: T(xl, .9, 0), crease: 50 });
    // thigh plates over their sleeve: front (its lip over the knee lames), outer, back (tapered), inner (graphite)
    sleeve(m, th, .568, .866, J.TH, xl, true, false); sleeve(m, sh, .2135, .455, SHc, xl, true, true);
    panel(m, th, ...rng(-.92, .92), .566, .872, oT(S.PLATE, { t: .009, nu: m.seg(9, 3), nv: m.seg(10, 3), edge: .1, round: .4, dome: .007 }));
    panel(m, th, ...rng(s * .98, s * 2.2), .6, .862, oT(S.PLATE, { t: .009, nu: m.seg(7, 3), nv: m.seg(9, 3), edge: .12, round: .45, dome: .005 }));
    panel(m, th, ...rng(s * 2.26, s * (TAU - 2.3)), .62, .868, oT(S.PLATE, { t: .008, nu: m.seg(8, 3), nv: m.seg(9, 3), edge: .12, round: .4, dome: .004 }));
    panel(m, th, ...rng(-s * .98, -s * 2.24), .625, .855, oT(S.PLATE2, { t: .006, nu: m.seg(6, 3), nv: m.seg(8, 3), edge: .14, round: .5 }));
    if (m.keep(1)) m.tube([.64, .7, .76, .82].map(y => th(s * .95, y, .0026)), .002, { slot: S.GLOW, skin: J.TH, sides: 5, n: m.seg(10, 4) });
    // knee: three lames on the front of the drum, the middle one is the knee cap
    lames(m, s, kn, KNEE_L, -1, MB[s].knee, [.0045, .005, .0045]);
    // shin: the guard (front, with a ridge), side plates, the calf housing (tapered at the top), the ankle cuff
    panel(m, sh, ...rng(-.95, .95), .235, .455, oS(S.PLATE, { t: .009, nu: m.seg(9, 3), nv: m.seg(10, 3), edge: .1, round: .4, dome: .007 }));
    panel(m, sh, ...rng(s * 1.0, s * 2.1), .245, .418, oS(S.PLATE2, { t: .006, nu: m.seg(5, 3), nv: m.seg(8, 3), edge: .14, round: .45 }));
    panel(m, sh, ...rng(-s * 1.0, -s * 2.1), .245, .418, oS(S.PLATE2, { t: .006, nu: m.seg(5, 3), nv: m.seg(8, 3), edge: .14, round: .45 }));
    panel(m, sh, ...rng(s * 2.2, s * (TAU - 2.2)), .3, .392, oS(S.PLATE, { t: .009, nu: m.seg(8, 3), nv: m.seg(5, 2), edge: .14, round: .45, dome: .006 }));
    m.revolve([[.026, .03], [.045, .028], [.047, .02], [.047, .002], [.043, -.002], [.03, -.004], [.026, -.002], [.026, .03]], { sides: m.seg(20, 8), slot: S.PLATE2, skin: SHc, m: T(xl, .186, .002, 0, 0, 0, 1, 1, 1.06), crease: 50 });
    if (m.keep(1)) m.revolve([[.0467, .015], [.0496, .013], [.0496, .005], [.0467, .003]], { sides: m.seg(20, 8), slot: S.METAL, skin: SHc, m: T(xl, .186, .002, 0, 0, 0, 1, 1, 1.06), crease: 50 });
    if (m.keep(1)) m.tube([.08, .3, .7, .92].map(bb => onPanel(sh, -.95, .95, .235, .455, .009, .007, .5, bb, .0012)[0]), .0026, { slot: S.PLATE2, skin: SHc, sides: 5, n: m.seg(8, 3), flat: .6, up: [0, 0, -1] });
    // Achilles piston: cylinder under the calf, rod to the heel lever (their own bones)
    pistonPair(m, ACH(s), MB[s].achC, MB[s].achR, { rc: .0108, rr: .006, lc: .135, lr: .14, lug: .0024, bA: SHc, bB: J.FO, out: [1, 0, 0], mA: [0, .0125, -.006], mB: [0, -.041, 0] });
  }
}

// ---------------------------------------------------------------- feet: sculpted shell, toe cap, heel lever, lugged sole
// rows along the foot [z, half width, top height, sole half width]: low over the instep (the shin's cuff passes over it when the ankle folds)
const FT = [[.096, .034, .066, .034], [.07, .048, .078, .048], [.03, .053, .072, .054], [-.02, .057, .072, .057], [-.07, .06, .068, .06], [-.12, .06, .056, .061], [-.16, .053, .045, .055], [-.19, .039, .035, .041], [-.205, .018, .028, .023]];
const FTr = FT.map(q => [-q[0], ...q.slice(1)]);
function feet(m) {
  for (const s of [-1, 1]) {
    const J = side(s), x = s * .1, F = J.FO, nf = m.seg(14, 6), rows = m.lod === 0 ? FT : FT.filter((_, i) => i % 2 === 0 || i === FT.length - 1);
    // shell: an arch over the sole, the ankle ball sits in its top
    m.grid(nf, rows.length - 1, (u, v) => { const r = rows[Math.round(v * (rows.length - 1))], a = u * Math.PI, ca = Math.cos(a), sa = Math.sin(a); return [x + r[1] * Math.sign(ca) * Math.abs(ca) ** .7, .018 + (r[2] - .018) * sa ** .8, r[0]]; }, { slot: S.PLATE2, skin: F, crease: 70, out: (px, py, pz) => [px - x, py - .03, 0], capA: true, capB: true, ao: (px, py) => .7 + .3 * sstep(.02, .07, py) });
    // toe cap, instep plate, heel counter (hull colour)
    const fm = (u, v, h) => { const r = rowAt(FTr, -v), a = Math.PI / 2 + u, ca = Math.cos(a), sa = Math.sin(a); return [x + (r[1] + h) * Math.sign(ca) * Math.abs(ca) ** .7, .018 + (r[2] - .018 + h) * Math.abs(sa) ** .8, v]; };
    panel(m, (u, v, h) => fm(u, v, h + .0012), -1.15, 1.15, -.2, -.1, { skirt: .0008, t: .006, nu: m.seg(8, 3), nv: m.seg(7, 3), slot: S.PLATE, skin: F, out: (px, py, pz) => [px - x, py - .02, -.2], edge: .12, round: .5, dome: .004 });
    panel(m, (u, v, h) => fm(u, v, h + .0012), -1.0, 1.0, -.07, -.03, { skirt: .0008, t: .005, nu: m.seg(6, 3), nv: m.seg(3, 2), slot: S.PLATE, skin: F, out: (px, py, pz) => [px - x, py - .02, 0], edge: .14, round: .5, dome: .002 });
    panel(m, (u, v, h) => fm(u, v, h + .0012), -1.45, 1.45, .045, .094, { skirt: .0008, t: .006, nu: m.seg(10, 4), nv: m.seg(4, 2), slot: S.PLATE, skin: F, out: (px, py, pz) => [px - x, py - .03, .1], edge: .12, round: .45, dome: .003 });
    // heel lever for the Achilles piston: a fin standing on the heel counter, the pin through its top
    { const a = ACH(s).Bp; m.box([x, .066, a[2] - .006], [.028, .014, .032], .006, { slot: S.PLATE2, skin: F }); }
    // sole: midsole and lugged outsole
    const SO = m.lod === 2 ? 10 : m.lod === 1 ? 18 : 30, ring = [];
    for (let i = 0; i < SO; i++) { const t = i / SO, a = t * TAU, z = lerp(.098, -.21, .5 - .5 * Math.cos(a)), r = rowAt(FTr, -z); ring.push([x + Math.sign(Math.sin(a)) * (r[3] + .003) * Math.abs(Math.sin(a)) ** .35, z]); }
    m.grid(SO, 2, (u, v) => { const p = ring[Math.round(u * SO) % SO], y = v === 0 ? .0 : v < .75 ? .012 : .019; return [p[0], y, p[1]]; }, { wrapU: true, capA: true, capB: true, slot: S.RUBBER, skin: F, crease: 50, out: (px, py, pz) => [px - x, 0, pz + .05] });
    if (m.keep(0)) for (let i = 0; i < 7; i++) { const z = lerp(.075, -.175, i / 6), r = rowAt(FTr, -z); m.box([x, -.0006, z], [r[3] * 1.6, .0024, .012], .0008, { slot: S.RUBBER, skin: F }); }
  }
}

// ---------------------------------------------------------------- head: built on the shared head (outfit-kit headSurf), a smooth mask relief
// A robot shape of the shared head: the nose smoothed away, no lips, a firm brow and chin. Off the skin: 5.5 mm at the sides (the whole head is
// no wider than the standard helmet), more on top and at the back.
const S_R = { ...HEAD_SHAPES[1], lip: 0, cheek: .006, chin: .016, brow: .012 };
const HOFF = (lon, lat) => .0055 + .009 * sstep(.15, 1.3, lat) + .004 * Math.max(0, -Math.cos(lon)) * (1 - sstep(.7, 1.4, lat)) + .002 * Math.max(0, Math.cos(lon));
const hp = (lon, lat, off = 0) => { const p = headSurf(lon, lat, HOFF(lon, lat) + off, S_R); p[2] += noseRelief(lon, lat, S_R) * Math.cos(lon) * Math.cos(lat); return p; };
const BROW_T = .0102, HC = [0, 1.668, -.012], hOut = (x, y, z) => [x - HC[0], y - HC[1] + .015, z - HC[2]];
function head(m) {
  if (m.lod === 2) return;
  const H = B.HEA, o = (slot, extra = {}) => ({ slot, skin: H, out: hOut, ...extra });
  const nu = m.seg(40, 12), nv = m.seg(18, 6);
  // the inner head: a dark shell under every panel (the panel lines show it), closed under the jaw
  m.grid(nu, nv, (u, v) => hp(u * TAU - Math.PI, lerp(-1.22, Math.PI / 2, v), -.0042), { wrapU: true, capA: true, capB: true, slot: S.CLOTH, skin: H, crease: 60, out: hOut, ao: .45 });
  for (const s of [-1, 1]) {
    // cranium halves from the brow over the top to the back (a gap down the middle for the crest), side plates, back plates
    panel(m, (u, v, h) => hp(s * u, v, h), .085, Math.PI - .09, u => .45 + .05 * sstep(.4, 1.4, u) - .03 * sstep(2.2, 3.0, u), 1.5, o(S.PLATE, { t: .006, nu: m.seg(16, 5), nv: m.seg(8, 3), edge: .1, round: .35, dome: .003 }));
    panel(m, (u, v, h) => hp(s * u, v, h), 1.3, 2.06, -.8, .4, o(S.PLATE, { t: .005, nu: m.seg(6, 3), nv: m.seg(8, 3), edge: .12, round: .4, dome: .002 }));
    panel(m, (u, v, h) => hp(s * u, v, h), 2.11, Math.PI - .07, -.86, .4, o(S.PLATE, { t: .006, nu: m.seg(7, 3), nv: m.seg(8, 3), edge: .12, round: .4, dome: .003 }));
    // ear pod: a graphite disc in a metal ring, a lit sensor, a swept blade behind it
    const pc = [s * 1.69, -.1], R = .019, rl = R / .077, rt = R / .104, pm = (u, v, h) => hp(pc[0] + u * rl / R, pc[1] + v * rt / R, h + .0052);
    m.plate(circle(R, m.lod === 0 ? 22 : 12), pm, { t: .003, bevel: .0012, slot: S.PLATE2, skin: H, round: 0, inner: 1, dome: .001, out: hOut, skirt: .0008 });
    if (m.keep(1)) m.tube(Array.from({ length: 25 }, (_, i) => pm(Math.cos(i / 24 * TAU) * R * 1.02, Math.sin(i / 24 * TAU) * R * 1.02, .0021)), .0015, { slot: S.METAL, skin: H, sides: 4, n: 26, cap: false });
    m.ell(pm(0, 0, .0034), [.0033, .0033, .0033], { slot: S.GLOW, skin: H, nu: 8, nv: 4 });
    // swept sensor fin: from behind the ear pod back and up the cranium, a blade standing off the side plates (its widest point stays behind the pod)
    { const P = [[1.86, -.07, 0], [2.08, .04, .35], [2.32, .22, .8], [2.55, .46, 1], [2.72, .7, .55], [2.8, .84, 0]], rad = t => .0026 + .0058 * Math.sin(Math.PI * Math.min(1, t * 1.15)) ** .8;
      m.tube(P.map(([lon, lat], i) => hp(s * lon, lat, .0053 + rad(i / (P.length - 1)))), rad, { slot: S.METAL, skin: H, sides: m.seg(8, 5), n: m.seg(22, 8), flat: .34, up: nrm(hOut(...hp(s * 2.3, .25, 0))) }); }
  }
  // brow plate overhanging the visor
  panel(m, hp, -1.26, 1.26, .182, u => .43 - .02 * (u / 1.26) ** 2, o(S.PLATE, { t: BROW_T, nu: m.seg(16, 5), nv: m.seg(4, 2), edge: .12, round: .4, dome: .003 }));
  // faceplate: cheek plates and a centre keel down to the mouth grille, the chin below it
  for (const s of [-1, 1]) panel(m, hp, ...rng(s * .07, s * 1.22), u => -.47 + .14 * (Math.abs(u) / 1.22) ** 2, .048, o(S.PLATE, { t: .0088, nu: m.seg(9, 4), nv: m.seg(7, 3), edge: .1, round: .4, dome: .003 }));
  panel(m, hp, -.055, .055, -.47, .045, o(S.PLATE2, { t: .0108, nu: 2, nv: m.seg(7, 3), edge: .2, round: .5 }));
  panel(m, hp, -.8, .8, u => -1.0 + .22 * (u / .8) ** 2, -.655, o(S.PLATE, { t: .0082, nu: m.seg(10, 4), nv: m.seg(5, 2), edge: .12, round: .45, dome: .003 }));
  // visor: dark glass recessed between brow and mask, the lit strip across it, the optic at its middle
  panel(m, hp, -1.2, 1.2, .03, .2, o(S.VISOR, { t: .0016, nu: m.seg(20, 6), nv: m.seg(3, 2), edge: 0, round: .2, skirt: .0008 }));
  m.plate([[-1.0, .1], [-.2, .095], [0, .094], [.2, .095], [1.0, .1], [1.0, .126], [.2, .131], [0, .132], [-.2, .131], [-1.0, .126]], (u, v, h) => hp(u, v, h + .0016), { t: .001, bevel: .0004, slot: S.GLOW, skin: H, round: 0, inner: 0, out: hOut, skirt: .0004 });
  { const c = hp(0, .113, .0042), n = hOut(...hp(0, .113, 0)), M = faceTo(c, nrm(n), [0, 1, 0]);
    m.revolve([[.0075, -.0006], [.0095, .0012], [.0102, .003], [.0088, .0042], [.0074, .0028]], { sides: m.seg(18, 8), slot: S.METAL, skin: H, m: M, crease: 45 });
    m.revolve([[.0002, .0034], [.0045, .0032], [.0072, .0016], [.0073, -.0006]], { sides: m.seg(16, 8), slot: S.GLOW, skin: H, m: M, crease: 60 }); }
  // mouth grille: four fins in the slot between mask and chin
  if (m.keep(1)) for (let i = 0; i < 4; i++) { const lat = lerp(-.505, -.625, i / 3); m.tube(Array.from({ length: 7 }, (_, k) => hp(lerp(-.42, .42, k / 6), lat, .0012)), .0019, { slot: S.METAL, skin: H, sides: 4, n: m.seg(10, 4), flat: .5, up: [0, 1, 0] }); }
  // crest: a low blade down the middle from the brow to the nape
  { const rh = t => .004 + .0068 * sstep(.05, .72, t) * (1 - sstep(.86, 1, t)) ** .6, N = m.seg(17, 9), K = m.seg(10, 6), rows = [];
    for (let i = 0; i < N; i++) { const t = i / (N - 1), a = lerp(.47, Math.PI - .6, t), lon = a > Math.PI / 2 ? Math.PI : 0, lat = a > Math.PI / 2 ? Math.PI - a : a, c = hp(lon, lat, -.0042 + rh(t) - .0012), n = nrm(hOut(...hp(lon, lat, 0)));
      rows.push(Array.from({ length: K }, (_, k) => { const b = k / K * TAU, w = .0021 * Math.cos(b), h = rh(t) * Math.sin(b); return [c[0] + w, c[1] + n[1] * h, c[2] + n[2] * h]; })); }
    m.loft(rows, { slot: S.ACCENT, skin: H, crease: 60, capA: true, capB: true, out: hOut }); }
}

// ---------------------------------------------------------------- neck: the column, its rings, cable bundles, the two neck pistons
function neck(m) {
  if (m.lod === 2) return;
  const nsk = (x, y) => y < 1.5 ? blend2(B.CHE, B.NEC, y, 1.482, .016) : blend2(B.NEC, B.HEA, y, 1.556, .016);
  m.tube([[0, 1.462, -.004], [0, 1.545, -.006]], t => lerp(.034, .031, t), { slot: S.CLOTH, skin: B.NEC, sides: m.seg(14, 6), n: m.seg(5, 2) });
  for (const y of [1.49, 1.51, 1.53]) m.revolve([[.0334, .0082], [.0392, .0068], [.0412, .0015], [.0412, -.0015], [.0392, -.0068], [.0334, -.0082], [.0334, .0082]], { sides: m.seg(18, 8), slot: S.PLATE, skin: B.NEC, m: T(0, y, -.005), crease: 50 });
  // cables: four bundles from the collar to the skull base, flexible (blended along their length)
  if (m.keep(1)) for (const a of [-2.3, -.75, .75, 2.3]) { const p = (y, r) => [Math.sin(a) * r, y, -.005 - Math.cos(a) * r * .9];
    m.tube([p(1.46, .056), p(1.49, .05), p(1.528, .048), p(1.562, .05)], .0048, { slot: S.CLOTH2, skin: nsk, sides: m.seg(7, 4), n: m.seg(8, 4) }); }
  for (const s of [-1, 1]) pistonPair(m, NECKP(s), MB[s].neckC, MB[s].neckR, { rc: .0062, rr: .0035, lc: .05, lr: .065, bA: B.CHE, bB: B.HEA, out: [s, 0, 0], mA: [0, -.012, 0], mB: [-s * .01, .012, -.008] });
  // the joint at the skull base
  m.ell(BIND[B.HEA], [.026, .026, .026], { slot: S.PLATE2, skin: B.HEA, nu: m.seg(14, 6), nv: m.seg(8, 4) });
}

// ---------------------------------------------------------------- the armour language: swept fins and chevrons, edge trims (metal: gold on Onyx), lit lines read at 7 m
function armour(m) {
  if (m.lod === 2) return;
  const tube = (pts, r, slot, bone, o = {}) => m.tube(pts, r, { slot, skin: bone, sides: m.seg(6, 4), n: m.seg(pts.length * 2, pts.length), cap: true, crease: 70, ...o });
  const arc = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
  const onP = (pn, aa, bb, lift) => onPanel(pn[0], pn[1], pn[2], pn[3], pn[4], pn[5], pn[6], aa, bb, lift)[0];
  const vee = (pn, pts, r = .0017) => { const q = []; for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < 6; j++) { const t = j / 6; q.push([lerp(pts[i][0], pts[i + 1][0], t), lerp(pts[i][1], pts[i + 1][1], t)]); } q.push(pts[pts.length - 1]);
    tube(q.map(([a, b]) => onP(pn, a, b, r * .55)), r, S.GLOW, pn[7], { tension: 0, sides: m.seg(5, 4) }); };
  const trims = m.keep(0);
  for (const s of [-1, 1]) {
    const J = side(s), ua = uaM(s), fa = faM(s), th = thM(s), sh = shM(s), S0 = BIND[J.UA], hip = BIND[J.TH], pk = MB[s].pauld, FA = MB[s].fa, SHc = MB[s].sh;
    // pauldron: a swept fin along the top shell (low at the front, rising toward the back, cut off sharp); the lowest shell's edge trimmed
    { const [R1, lo1, la1] = PAUL[0], lat = 1.18, bb = (lat - la1[0]) / (la1[1] - la1[0]), rad = t => .0024 + .0062 * sstep(0, .72, t) * (1 - sstep(.82, 1, t));
      const hs = lon => .006 + PAUL_DOME * Math.sin(Math.PI * (lon - lo1[0]) / (lo1[1] - lo1[0])) * Math.sin(Math.PI * bb);
      const P = arc(12, t => { const lon = lerp(.95, -.8, t); return sph(S0, R1, s)(lon, lat, hs(lon) + rad(t) - .0015); });
      m.tube(P, rad, { slot: S.ACCENT, skin: pk, sides: m.seg(8, 5), n: m.seg(24, 8), flat: .34, up: nrm(sub(sph(S0, 1, s)(.1, lat, 0), S0)) }); }
    if (trims) { const [R3, lo3, la3] = PAUL[2]; tube(arc(18, t => sph(S0, R3, s)(lerp(lo3[0] + .04, lo3[1] - .04, t), la3[0], .003)), .0016, S.METAL, pk); }
    // hip: the skirt shell's lower edge trimmed
    if (trims) tube(arc(14, t => sph(hip, .088, s)(lerp(-1.0, 1.1, t), -.05, .002)), .0014, S.METAL, MB[s].hip);
    // lit lines in the gaps: upper arm (front / outer plates), shin (guard / side plate), chest (pectoral / flank)
    tube(arc(6, t => ua(s * .81, lerp(1.262, 1.372, t), .0026)), .0018, S.GLOW, J.UA, { sides: 5 });
    tube(arc(6, t => sh(s * .975, lerp(.255, .41, t), .0026)), .0018, S.GLOW, SHc, { sides: 5 });
    tube(arc(5, t => tP(s * 1.32, lerp(1.31, 1.392, t), .003)), .0018, S.GLOW, B.CHE, { sides: 5 });
    // chevrons (lit): thigh front, shin guard (two halves, either side of its ridge), forearm
    vee([th, -.92, .92, .566, .872, .009, .007, J.TH], [[.24, .93], [.5, .84], [.76, .93]]);
    for (const half of [[[.28, .76], [.44, .69]], [[.56, .69], [.72, .76]]]) vee([sh, -.95, .95, .235, .455, .009, .007, SHc], half);
    vee([fa, ...rng(s * .5, s * 2.95), .966, 1.104, .009, .005, FA], [[.3, .36], [.5, .25], [.7, .36]]);
    // edge trims: pectoral tops, shin guard over the foot, forearm armour at the wrist, thigh plate over the knee
    if (trims) {
      tube(arc(14, t => { const u = s * lerp(.3, 1.24, t); return tP(u, PEC_HI(u) - .0004, PEC_T * .5); }), .0015, S.METAL, B.CHE);
      tube(arc(14, t => sh(lerp(-.9, .9, t), .235, .0045)), .0015, S.METAL, SHc);
      tube(arc(14, t => fa(s * lerp(.56, 2.9, t), .966, .0045)), .0015, S.METAL, FA);
      tube(arc(14, t => th(lerp(-.88, .88, t), .566, .0045)), .0015, S.METAL, J.TH);
    }
  }
  // the brow's lower edge: the visor's frame
  if (trims) tube(arc(20, t => hp(lerp(-1.2, 1.2, t), .182, BROW_T * .5)), .0015, S.METAL, B.HEA);
}

// ---------------------------------------------------------------- far away (LOD 2, beyond 14 m, and every shadow): the same robot in a few hundred triangles
// The same seams as up close (round lips, joint covers on their own bones), each part a single smooth shell.
function farBody(m) {
  if (m.lod !== 2) return;
  const H = B.HEA, loftT = (rows, h, bone, slot, n = 14, o = {}) => m.loft(rows.map(y => Array.from({ length: n }, (_, i) => tP(i / n * TAU - Math.PI, y, typeof h === 'function' ? h(y) : h))), { slot, skin: bone, crease: 180, capA: true, capB: true, out: tOut, ...o });
  // head: one shell, the visor band and its lit strip, the crest
  m.grid(12, 6, (u, v) => hp(u * TAU - Math.PI, lerp(-1.18, Math.PI / 2, v), .002), { wrapU: true, capA: true, capB: true, slot: S.PLATE, skin: H, crease: 60, out: hOut });
  panel(m, hp, -1.2, 1.2, .03, .2, { t: .0045, nu: 6, nv: 1, slot: S.VISOR, skin: H, out: hOut, edge: 0, round: 0 });
  m.plate([[-1.0, .1], [1.0, .1], [1.0, .128], [-1.0, .128]], (u, v, h) => hp(u, v, h + .0066), { t: .001, bevel: .0004, slot: S.GLOW, skin: H, round: 0, inner: 0, out: hOut, skirt: .0004 });
  m.tube([.5, 1.1, 1.8, 2.5].map(a => { const lon = a > Math.PI / 2 ? Math.PI : 0, lat = a > Math.PI / 2 ? Math.PI - a : a; return hp(lon, lat, .008); }), .004, { slot: S.ACCENT, skin: H, sides: 4, n: 6, flat: .4, up: [1, 0, 0] });
  m.tube([[0, 1.46, -.004], [0, 1.56, -.006]], .033, { slot: S.CLOTH, skin: B.NEC, sides: 6, n: 2 });
  // chest (its lowest row is the lip over the abdomen), the core, the dorsal unit
  loftT([1.236, 1.27, 1.33, 1.39, 1.44, 1.478], y => y < 1.285 ? .0125 : .009, B.CHE, S.PLATE, 16);
  m.revolve([[.0002, .006], [.026, .002], [.026, -.004]], { sides: 8, slot: S.GLOW, skin: B.CHE, m: faceTo(tP(0, CORE[1], .0095), [0, .08, -1], [0, 1, 0]) });
  sqBlock(m, [0, 1.36, .13], [.07, .08, .025], { p: 3, slot: S.PLATE, skin: B.CHE, nu: 8, nv: 4 });
  // abdomen, pelvis ring (lip), pelvis core and plate
  loftT([1.078, 1.17, 1.26], 0, B.SPI, S.PLATE2, 12);
  m.loft([1.05, 1.098].map(y => Array.from({ length: 16 }, (_, i) => tP(i / 16 * TAU - Math.PI, y, .0115))), { slot: S.PLATE2, skin: B.PEL, crease: 180, capA: false, capB: false, out: tOut });
  m.loft([[.885, .012, .07], [.97, .016, .085], [1.03, .085, .09], [1.06, .09, .09]].map(([y, rx, rz]) => Array.from({ length: 10 }, (_, i) => { const a = i / 10 * TAU - Math.PI; return [rx * Math.sin(a), y, -rz * Math.cos(a)]; })), { slot: S.PLATE2, skin: B.PEL, crease: 180, capA: true, capB: true, out: (x, y, z) => [x, 0, z] });
  m.plate([[-.064, 1.05], [.064, 1.05], [.022, .992], [.014, .89], [-.014, .89], [-.022, .992]], (u, v, h) => [u, v, -.0935 - h - .012 * (u / .07) ** 2], { t: .01, bevel: .004, slot: S.PLATE, skin: B.PEL, round: 0, inner: 0, out: () => [0, 0, -1], skirt: .0015 });
}
function farLimbs(m) {
  if (m.lod !== 2) return;
  const loftL = (map, rows, bone, cx, n = 8, slot = S.PLATE) => m.loft(rows.map(y => Array.from({ length: n }, (_, i) => map(i / n * TAU - Math.PI, y, .004))), { slot, skin: bone, crease: 180, capA: true, capB: true, out: limbOut(cx) });
  for (const s of [-1, 1]) {
    const J = side(s), x = s * .2, xl = s * .1, sh = BIND[J.UA], el = BIND[J.FA], hip = BIND[J.TH], kn = BIND[J.SH];
    m.ell(sh, [.05, .05, .05], { slot: S.PLATE2, skin: J.UA, nu: 6, nv: 4 });
    panel(m, sph(sh, PAUL[2][0], s), -1.45, 1.45, .1, 1.5, { t: .006, nu: 5, nv: 2, slot: S.PLATE, skin: MB[s].pauld, out: (px, py, pz) => [px - sh[0], py - sh[1], pz - sh[2]], edge: 0, round: .3 });
    loftL(uaM(s), [1.245, 1.3, 1.39], J.UA, x);
    m.revolve([[.0002, -.024], [.025, -.024], [.025, .024], [.0002, .024]], { sides: 6, slot: S.PLATE2, skin: J.UA, m: T(x, 1.155, 0, 0, 0, Math.PI / 2) });
    panel(m, hinge(el[0], el[1], el[2], .037, 1), -.036, .036, -40 * DEG, 45 * DEG, { t: .005, nu: 2, nv: 3, slot: S.PLATE, skin: MB[s].elb[1], out: (px, py, pz) => [0, py - el[1], pz - el[2]], edge: 0, round: 0 });
    loftL(faM(s), [.962, 1.02, 1.062], MB[s].fa, x);
    m.ell(hip, [.055, .055, .055], { slot: S.PLATE2, skin: J.TH, nu: 6, nv: 4 });
    panel(m, sph(hip, .079, s), -1.5, 1.58, -.6, .98, { t: .006, nu: 5, nv: 3, slot: S.PLATE, skin: MB[s].hip, out: (px, py, pz) => [px - hip[0], py - hip[1], pz - hip[2]], edge: 0, round: .3 });
    loftL(thM(s), [.6, .7, .836], J.TH, xl, 9);
    m.revolve([[.0002, -.031], [.03, -.031], [.03, .031], [.0002, .031]], { sides: 6, slot: S.PLATE2, skin: J.TH, m: T(xl, .505, 0, 0, 0, Math.PI / 2) });
    panel(m, hinge(kn[0], kn[1], kn[2], .0475, -1), -.054, .054, -38 * DEG, 46 * DEG, { t: .005, nu: 2, nv: 3, slot: S.PLATE, skin: MB[s].knee[1], out: (px, py, pz) => [0, py - kn[1], -(pz - kn[2])], edge: 0, round: 0 });
    loftL(shM(s), [.2, .33, .43], MB[s].sh, xl);
  }
}

// ---------------------------------------------------------------- close range: fasteners, symbols, hazard stripes, fins
function detail(m) {
  const scr = (p, n, bone, r = .0022) => screw(m, p, n, { r, h: .0012, skin: bone });
  // chest: screws at the pectorals' corners, round the core
  for (const s of [-1, 1]) for (const [aa, bb] of [[.12, .86], [.88, .86], [.88, .16], [.12, .16]]) { const u = s * lerp(.24, 1.3, aa), v = lerp(PEC_LO(u), PEC_HI(u), bb), h = PEC_T + PEC_DOME * Math.sin(Math.PI * aa) * Math.sin(Math.PI * bb) + .0002, p = tP(u, v, h), n = sub(tP(u, v, h + .02), p); scr(p, n, B.CHE); }
  { const c0 = tP(0, CORE[1], .004), M = faceTo(c0, [0, .08, -1], [0, 1, 0]), nz = nrm(sub(xfm(M, [0, 1, 0]), xfm(M, [0, 0, 0]))); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + .2; scr(xfm(M, [Math.cos(a) * .0318, .0118, Math.sin(a) * .0318]), nz, B.CHE, .0014); } }
  // dorsal unit: hazard stripes along its lower edge, a warning triangle on the ridge
  for (let i = 0; i < 8; i++) { const u0 = (i < 4 ? -.32 : .085) + (i % 4) * .058; m.plate([[u0, DORS[0] + .022], [u0 + .033, DORS[0] + .022], [u0 + .062, DORS[0] + .036], [u0 + .029, DORS[0] + .036]], (u, v, h) => dTop(u, v, h + .0006), { t: .0009, bevel: .0003, slot: i % 2 ? S.PLATE2 : S.ACCENT, skin: B.CHE, round: 0, inner: 0, out: tOut, skirt: .0003 }); }
  m.plate([[-.07, DORS[1] - .025], [.07, DORS[1] - .025], [0, DORS[1] - .014]], (u, v, h) => dTop(u, v, h + .0066), { t: .0009, bevel: .0003, slot: S.ACCENT, skin: B.CHE, round: 0, inner: 0, out: tOut, skirt: .0003 });
  // upper arms: chevrons under the team stripe, screws; forearms: screws on the armour
  for (const s of [-1, 1]) {
    const J = side(s), ua = uaM(s), fa = faM(s), th = thM(s), sh = shM(s);
    for (let k = 0; k < 2; k++) m.plate([[-.12, -.006], [0, .004], [.12, -.006], [.12, .0], [0, .01], [-.12, .0]].map(p => [s * 1.5 + p[0], 1.296 - k * .014 + p[1]]), (u, v, h) => ua(u, v, h + .0098), { t: .0009, bevel: .0003, slot: S.ACCENT, skin: J.UA, round: 0, inner: 0, out: limbOut(s * .2), skirt: .0003 });
    for (const [aa, bb] of [[.14, .84], [.86, .84], [.14, .16], [.86, .16]]) { const [p, n] = onPanel(ua, ...rng(s * .84, s * 2.2), 1.244, 1.388, .009, .005, aa, bb); scr(p, n, J.UA); }
    for (const [aa, bb] of [[.12, .84], [.88, .84], [.12, .16], [.88, .16]]) { const [p, n] = onPanel(fa, ...rng(s * .5, s * 2.95), .966, 1.104, .009, .005, aa, bb); scr(p, n, MB[s].fa); }
    // thighs: hazard stripe at the top of the outer plate, a lift-point ring symbol; shins: screws down the guard
    for (let i = 0; i < 6; i++) { const u0 = s * (1.12 + i * .16); m.plate([[0, 0], [.08, 0], [.13, .016], [.05, .016]].map(p => [u0 + s * p[0], .83 + p[1]]), (u, v, h) => th(u, v, h + .0102), { t: .0009, bevel: .0003, slot: i % 2 ? S.PLATE2 : S.ACCENT, skin: J.TH, round: 0, inner: 0, out: limbOut(s * .1), skirt: .0003 }); }
    { const [c, n0] = onPanel(th, ...rng(s * .98, s * 2.2), .6, .862, .009, .005, s > 0 ? .508 : .492, .534, .0002), n = nrm(n0), M = faceTo(c, n, [0, 1, 0]); m.revolve([[.006, .0009], [.0085, .0009], [.0085, -.0003], [.006, -.0003]], { sides: 16, slot: S.ACCENT, skin: J.TH, m: M, crease: 45 }); m.revolve([[.0002, .0009], [.0022, .0009], [.0022, -.0003]], { sides: 8, slot: S.ACCENT, skin: J.TH, m: M }); }
    for (const bb of [.2, .5, .8]) for (const aa of [.2, .8]) { const [p, n] = onPanel(sh, -.95, .95, .235, .455, .009, .007, aa, bb); scr(p, n, MB[s].sh); }
    for (const [aa, bb] of [[.5, .12], [.5, .9]]) { const [p, n] = onPanel(th, ...rng(s * .98, s * 2.2), .6, .862, .009, .005, aa, bb); scr(p, n, J.TH); }
    for (const [aa, bb] of [[.5, .14], [.5, .88]]) { const [p, n] = onPanel(th, ...rng(-s * .98, -s * 2.24), .625, .855, .006, 0, aa, bb); scr(p, n, J.TH); }
  }
  // head: screws on the cranium and at the brow's ends
  for (const s of [-1, 1]) for (const [lon, lat] of [[1.0, .62], [2.0, .7], [1.2, .32], [2.6, .1], [2.6, -.5], [1.42, -.55]]) { const p = hp(s * lon, lat, lon > 1.25 && lat < .4 ? (lon > 2.1 ? .0068 : .0058) : lat > .44 ? .0068 : BROW_T + .0008), n = hOut(...hp(s * lon, lat, 0)); scr(p, n, B.HEA, .0018); }
}
function detail2(m) {
  // vent fins in the flanks; a fine rim on the pauldrons; cable ties on the neck cables
  for (const s of [-1, 1]) {
    const c = tP(s * 1.66, VENT_Y, .007), n = sub(tP(s * 1.66, VENT_Y, .02), c), M = faceTo(c, n, [0, 1, 0]);
    for (let i = 0; i < 6; i++) m.box([0, .0056, -.031 + i * .0124], [.034, .004, .003], .0008, { slot: S.PLATE2, skin: B.CHE, m: M });
    const sh = BIND[side(s).UA]; m.tube(Array.from({ length: 13 }, (_, i) => sph(sh, PAUL[0][0], s)(lerp(-.88, .88, i / 12), 1.4, .0072)), .0011, { slot: S.METAL, skin: MB[s].pauld, sides: 4, n: 16 });
  }
  for (const a of [-2.3, -.75, .75, 2.3]) for (const y of [1.485, 1.535]) { const r = y < 1.5 ? .0505 : .0485, p = [Math.sin(a) * r, y, -.005 - Math.cos(a) * r * .9]; m.revolve([[.0054, .002], [.0062, .0012], [.0062, -.0012], [.0054, -.002]], { sides: 8, slot: S.METAL, skin: y < 1.5 ? (px, py) => blend2(B.CHE, B.NEC, py, 1.482, .016) : B.NEC, m: T(...p), crease: 50 }); }
}
// close range, second layer: fasteners on every plate, raised trims, hoses with fittings, calf vents, status lights, stencils (symbols only)
function detail3(m, sides) {
  const scr = (pn, aa, bb) => { const [p, n] = onPanel(pn[0], pn[1], pn[2], pn[3], pn[4], pn[5], pn[6], aa, bb); screw(m, p, n, { r: .0019, h: .001, skin: pn[7] }); };
  const line = (pn, pts, r = .0007, slot = S.PLATE2, lift = .0007) => { const q = []; for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < 8; j++) { const t = j / 8; q.push([lerp(pts[i][0], pts[i + 1][0], t), lerp(pts[i][1], pts[i + 1][1], t)]); } q.push(pts[pts.length - 1]);
    m.tube(q.map(([aa, bb]) => onPanel(pn[0], pn[1], pn[2], pn[3], pn[4], pn[5], pn[6], aa, bb, lift + r)[0]), r, { slot, skin: pn[7], sides: 4, n: q.length * 2, cap: true, crease: 70, tension: 0 }); };
  const led = (pn, aa, bb) => m.ell(onPanel(pn[0], pn[1], pn[2], pn[3], pn[4], pn[5], pn[6], aa, bb, .0004)[0], [.0018, .0018, .0018], { slot: S.GLOW, skin: pn[7], nu: 8, nv: 4 });
  const hose = (pn, pts0) => {
    const pts = []; for (let i = 0; i < pts0.length - 1; i++) for (let j = 0; j < 6; j++) { const t = j / 6; pts.push([lerp(pts0[i][0], pts0[i + 1][0], t), lerp(pts0[i][1], pts0[i + 1][1], t)]); } pts.push(pts0[pts0.length - 1]);
    const P = pts.map(([aa, bb]) => onPanel(pn[0], pn[1], pn[2], pn[3], pn[4], pn[5], pn[6], aa, bb, .0028)), path = P.map(q => q[0]);
    m.tube(path, .0024, { slot: S.RUBBER, skin: pn[7], sides: 6, n: path.length * 4, cap: true, crease: 70 });
    for (const [i, j] of [[0, 1], [P.length - 1, P.length - 2]]) { const d = nrm(sub(path[j], path[i])), M = faceTo(add(path[i], mul(d, .002)), d, P[i][1]); m.revolve([[.0026, -.002], [.0036, -.0016], [.0036, .0016], [.0026, .002]], { sides: 8, slot: S.METAL, skin: pn[7], m: M, crease: 50 }); }
  };
  const stencil = (pn, aa, bb, outline, slot = S.ACCENT) => { const u0 = lerp(pn[1], pn[2], aa), v0 = lerp(pn[3], pn[4], bb), e = .01, mPerU = Math.hypot(...sub(pn[0](u0 + e, v0, 0), pn[0](u0, v0, 0))) / e;
    const h0 = pn[5] + pn[6] * Math.sin(Math.PI * aa) * Math.sin(Math.PI * bb) + .0006; m.plate(outline.map(([x, y]) => [u0 + x / mPerU, v0 + y]), (u, v, h) => pn[0](u, v, h + h0), { t: .0008, bevel: .0003, slot, skin: pn[7], round: 0, inner: 0, out: () => sub(pn[0](u0, v0, 1), pn[0](u0, v0, 0)), skirt: .0003 }); };
  for (const s of sides) {
    const J = side(s), FA = MB[s].fa, SHc = MB[s].sh, ua = uaM(s), fa = faM(s), th = thM(s), sh = shM(s);
    const P = {
      uaF: [ua, ...rng(-.78, .78), 1.246, 1.386, .008, .005, J.UA], uaO: [ua, ...rng(s * .84, s * 2.2), 1.244, 1.388, .009, .005, J.UA], uaB: [ua, ...rng(s * 2.26, s * (TAU - 2.3)), 1.205, 1.386, .008, .004, J.UA],
      faO: [fa, ...rng(s * .5, s * 2.95), .966, 1.104, .009, .005, FA], faF: [fa, ...rng(-s * .3, s * .42), .968, 1.03, .007, .003, FA],
      thF: [th, ...rng(-.92, .92), .566, .872, .009, .007, J.TH], thB: [th, ...rng(s * 2.26, s * (TAU - 2.3)), .62, .868, .008, .004, J.TH], thO: [th, ...rng(s * .98, s * 2.2), .6, .862, .009, .005, J.TH],
      shF: [sh, -.95, .95, .235, .455, .009, .007, SHc], shO: [sh, ...rng(s * 1.0, s * 2.1), .245, .418, .006, 0, SHc], calf: [sh, ...rng(s * 2.2, s * (TAU - 2.2)), .3, .392, .009, .006, SHc],
      blade: [tM, ...rng(s * 1.98, s * 2.48), 1.282, 1.418, .01, .005, B.CHE],
    };
    // fasteners
    for (const [k, pts] of [['uaF', [[.18, .86], [.82, .86]]], ['uaB', [[.2, .9], [.8, .9]]], ['faF', [[.2, .86], [.8, .86], [.2, .14], [.8, .14]]], ['thF', [[.14, .9], [.86, .9], [.14, .12], [.86, .12]]], ['thB', [[.2, .9], [.8, .9]]],
      ['calf', [[.14, .5], [.86, .5]]], ['blade', [[.18, .86], [.82, .86], [.18, .14], [.82, .14]]], ['shO', [[.5, .12], [.5, .9]]], ['thO', [[.2, .5], [.8, .5]]]]) for (const [a, b2] of pts) scr(P[k], a, b2);
    // raised trims (fine panel lines on the big plates)
    line(P.thF, [[.5, .2], [.5, .5], [.5, .8]]); line(P.uaO, [[.12, .22], [.5, .22], [.88, .22]]); line(P.faO, [[.1, .46], [.5, .46], [.9, .46]]);
    line(P.shF, [[.3, .12], [.3, .6]]); line(P.shF, [[.7, .12], [.7, .6]]); line(P.blade, [[.5, .25], [.5, .75]]);
    // hoses: down the back of the thigh, down the outer side of the shin
    hose(P.thB, [[.25, .88], [.22, .6], [.25, .25]]); hose(P.shO, [[.5, .94], [.52, .5], [.5, .08]]);
    // calf vent: a frame, four fins
    { const [c, n] = onPanel(...P.calf.slice(0, 7), .5, .55, -.0006), M = faceTo(c, n, [0, 1, 0]);
      m.plate([[-.016, -.012], [.016, -.012], [.016, .012], [-.016, .012]], fMap(M), { t: .003, bevel: .001, slot: S.METAL, skin: SHc, round: 1, inner: 1, skirt: .0004 });
      for (let i = 0; i < 4; i++) m.box([0, .0034, -.0075 + i * .005], [.026, .0024, .0018], .0005, { slot: S.PLATE2, skin: SHc, m: M }); }
    // status lights on the forearm (two) and the outer thigh (three)
    led(P.faO, .3, .16); led(P.faO, .38, .16); for (const a of [.4, .5, .6]) led(P.thO, a, .14);
    // stencils: an arrow on the shin guard, a ring and cross on the shoulder blade, two chevrons on the calf
    stencil(P.shF, .5, .93, [[0, .007], [.006, 0], [.0025, 0], [.0025, -.008], [-.0025, -.008], [-.0025, 0], [-.006, 0]], S.ACCENT);
    { const [c, n] = onPanel(...P.blade.slice(0, 7), .5, .5, .0005), M = faceTo(c, n, [0, 1, 0]); m.revolve([[.0055, .0008], [.0072, .0008], [.0072, -.0003], [.0055, -.0003]], { sides: 18, slot: S.PLATE2, skin: B.CHE, m: M, crease: 45 });
      for (const r of [0, Math.PI / 2]) m.box([0, .0006, 0], [.0016, .0014, .0088], .0003, { slot: S.PLATE2, skin: B.CHE, m: M.clone().multiply(T(0, 0, 0, 0, r, 0)) }); }
    for (const k of [0, 1]) stencil(P.calf, .5, .2 + k * .1, [[-.008, 0], [0, .005], [.008, 0], [.008, .003], [0, .008], [-.008, .003]], S.PLATE2);
    // back of the hand: four small screws on the plate
    { const x = s * .2, bm = (u, v, h) => [x + s * (.0215 + h + .004 * (1 - (u / .045) ** 2)), v, u - .004]; for (const [u, v] of [[-.028, .808], [.028, .808], [-.022, .846], [.022, .846]]) screw(m, bm(u, v, .0042), [s, 0, 0], { r: .0014, h: .0008, skin: J.HA }); }
  }
  if (sides.length) return;
  // chest: the sternum keel, the bands' front plates, the dorsal unit's corners and its status lights, the pelvis plates
  for (const a of [.2, .8]) scr([tM, -.18, .18, 1.358, 1.45, .009, 0, B.CHE], a, .8);
  for (const [y0, y1] of BANDS) for (const a of [.1, .9]) scr([tM, -.55, .55, y0, y1, .0048, 0, B.SPI], a, .5);
  for (const [u, v] of [[-.44, DORS[0] + .03], [.44, DORS[0] + .03], [-.4, DORS[1] - .035], [.4, DORS[1] - .035]]) { const p = dTop(u, v, .0003), n = nrm([p[0], 0, p[2]]); screw(m, p, n, { r: .002, h: .001, skin: B.CHE }); }
  for (const v of [DORS[1] - .05, DORS[1] - .062, DORS[1] - .074]) for (const u of [-.035, .035]) m.ell(dTop(u, v, .0068), [.0017, .0017, .0017], { slot: S.GLOW, skin: B.CHE, nu: 8, nv: 4 });
  for (const [u, v, z] of [[-.05, 1.04, -1], [.05, 1.04, -1], [-.052, 1.04, 1], [.052, 1.04, 1]]) { const zz = z < 0 ? -.0935 - .0103 - .012 * (u / .07) ** 2 : .0935 + .0103 + .014 * (u / .07) ** 2; screw(m, [u, v, zz], [0, 0, z], { r: .0019, h: .001, skin: B.PEL }); }
}
const DETAIL_PARTS = [detail, detail2, m => detail3(m, [-1]), m => detail3(m, [1]), m => detail3(m, [])];

// ---------------------------------------------------------------- assembly
const PARTS = [frame, chest, back, waist, arms, hands, legs, feet, head, neck, armour, farBody, farLimbs];
const NAMES_P = ['frame', 'chest', 'back', 'waist', 'arms', 'hands', 'legs', 'feet', 'head', 'neck', 'armour', 'farBody', 'farLimbs'];
const SET = defineOutfitSet(OUTFIT_SETS, PARTS, DETAIL_PARTS, null, NAMES_P);
export const { outfitById, prepareOutfits, outfitTriangles, outfitDetailTriangles, outfitPartStats } = SET;
/** Build steps for the test tools (interpenetration check), and the extra bones (index from 18, kind, bones they follow). */
export const TOOLING = { parts: PARTS, detailParts: DETAIL_PARTS, names: NAMES_P, mech: MECH.map((d, i) => ({ i: N0 + i, k: d.k, a: d.a < N0 ? d.a : MECH[d.a - N0].b, b: d.b, f: d.f })) };

// ---------------------------------------------------------------- light: the core breathes (4.8 s), the optic and the visor follow a little later
export const pulse = t => { const p = .5 + .5 * Math.sin(t * TAU / 4.8); return .52 + .48 * p * p * (.96 + .04 * Math.sin(t * 11.3)); };
const visorWave = t => .7 + .3 * pulse(t - .7);
const lit = breathingLight(SET, t => ({ [S.GLOW]: pulse(t), [S.VISOR]: visorWave(t) }), 'jaquemart');
/** Puts the outfit on, then gives its mesh a skeleton with the extra bones (covers, pistons) posed from the soldier's after every update. */
export function attachOutfit(soldier, id, opts = {}) {
  const inst = lit(soldier, id, opts); if (!inst) return inst;
  try { rigMech(inst, soldier); } catch (e) { console.warn('[outfit] jaquemart joints', e && e.message); }
  return inst;
}
function rigMech(inst, sol) {
  const P = sol._dbg && sol._dbg.P, Q = sol._dbg && sol._dbg.Q, old = inst.skeleton;
  if (!P || !Q || !old || old.bones.length !== N0) throw new Error('skeleton');
  const bones = old.bones.slice(), inv = old.boneInverses.slice(), mb = [];
  for (const d of MECH) { const p = mechBind(d), b = new THREE.Bone(); b.name = 'mech' + mb.length; b.position.set(p[0], p[1], p[2]); sol.root.add(b); bones.push(b); mb.push(b); inv.push(new THREE.Matrix4().makeTranslation(-p[0], -p[1], -p[2])); }
  const sk = new THREE.Skeleton(bones, inv), meshes = sol.root.children.filter(c => c.isSkinnedMesh && c.skeleton === old);
  for (const c of meshes) c.bind(sk, c.bindMatrix);
  inst.skeleton = sk; mechPose(P, Q, mb);
  const up = inst.update, disp = inst.dispose;
  inst.update = dt => { up(dt); mechPose(P, Q, mb); };
  inst.dispose = () => { disp(); for (const b of mb) b.removeFromParent(); sk.dispose(); };
}

// ---------------------------------------------------------------- first person: plated forearms (painted), a robotic hand kit with a lit slot
function sleevePainter(pal) {
  const hull = srgb(pal.plate), gr = srgb(pal.plate2), mt = srgb(pal.metal), ac = srgb(pal.accent), gl = srgb(pal.glow), dk = srgb(pal.cloth), n1 = tileNoise(5, 16), n2 = tileNoise(23, 64), tmp = [0, 0, 0];
  const cyc = (a, b) => { const d = Math.abs(((a - b) % 1 + 1.5) % 1 - .5); return d; };           // distance round the sleeve
  return (u, v, out) => {
    // u round the forearm (the outer face is near u = .25, the inner near .75), v from the wrist (0) to the elbow (1)
    const grain = .9 + .14 * n2(u * 2, v * 3), du = cyc(u, .25), di = cyc(u, .75);
    if (v < .06) { setc(out, mt, (.72 + .38 * (Math.abs(Math.sin(u * TAU * 24)) > .5 ? 1 : .6)) * grain); return; }                          // knurled wrist ring
    if (v < .105) { const st = ((u * 18 + v * 28) % 1 + 1) % 1; setc(out, st < .5 ? ac : gr, .95 * grain); return; }                          // hazard band
    if (v > .955) { setc(out, gr, .8 * grain); return; }                                                                                     // elbow ring
    if (Math.abs(v - .54) < .012 || Math.abs(v - .108) < .004) { setc(out, dk, .55); return; }                                               // the groove between the two plates
    if (di < .2) {        // inner side: graphite with two painted pistons (bright rods, dark sleeves) and the lit seam beside them
      if (Math.abs(di - .16) < .008 && v > .14 && v < .9) { setc(out, gl, 1.25); return; }
      for (const c of [-.075, .075]) { const d = Math.abs(cyc(u, .75 + c)); if (d < .03) { const rod = v > .14 && v < .5, k = 1 - (d / .03) ** 2; setc(out, rod ? mt : gr, (rod ? .85 : .7) + .5 * k); return; } }
      const rib = Math.abs(((v * 22) % 1) - .5) < .07 ? .72 : 1; setc(out, gr, rib * grain); return;
    }
    if (di < .23) { setc(out, dk, .5); return; }                                                                                              // panel line along the inner side
    // the two hull plates (lower .11-.53, upper .55-.95): bevelled edges, a centre line, bolts, a vent grille and marks on the upper one
    const lo = v < .54, v0 = lo ? .115 : .552, v1 = lo ? .528 : .95, eV = Math.min(v - v0, v1 - v), eU = .27 - du + .0, edge = Math.min(eV * 2.2, (di - .23) * 1.6);
    mixc(hull, mt, n1(u * 3, v * 2) > .8 && edge < .02 ? .5 : 0, tmp);
    let k = (edge < .012 ? 1.2 : 1) * grain * (.94 + .08 * Math.cos(du * TAU)); setc(out, tmp, k);
    if (Math.abs(du - .1) < .005 && eV > .02) setc(out, gr, .7);                                                                             // engraved centre line
    for (const vb of lo ? [.15, .49] : [.59, .91]) for (const ub of [.08, .4]) if (Math.hypot(cyc(u, ub) * 2.6, v - vb) < .011) { setc(out, mt, 1.25); return; }      // bolts
    if (!lo && cyc(u, .3) < .06 && v > .7 && v < .8 && Math.abs(((v - .7) * 60) % 1 - .5) < .25) setc(out, dk, .55);                       // vent grille
    if (lo && Math.abs(du - .18) < .03 && v > .3 && v < .36) { const t = (v - .3) / .06; if (Math.abs(du - .18) < .03 * (1 - t)) setc(out, ac, 1); }           // arrow mark
    void eU;
  };
}
function handKit(pal) {
  return (m, s) => {
    // knuckle guard and four knuckle caps
    knuckleGuard(m, (u, v, h) => [u * .045, .064 + v * .024 - .006 * u * u, -.0168 - h], [-.65, -.22, .22, .65], { slot: S.PLATE, skin: 0, out: () => [0, 0, -1], t: .0032, bump: .0028, nu: 26 });
    for (const k of [-.65, -.22, .22, .65]) m.revolve([[.0002, .0028], [.0052, .0026], [.0066, .001], [.0066, -.001]], { sides: 12, slot: S.METAL, skin: 0, m: faceTo([k * .045, .077 - .006 * k * k, -.0228], [0, .1, -1], [0, 1, 0]), crease: 45 });
    // back plate with a panel line, the lit slot in its middle
    const bm = planeMap([0, 0, -.0172], [1, 0, 0], [0, 1, 0], -1);
    for (const k of [-1, 1]) m.plate([[0, .004], [.034, .008], [.037, .046], [.022, .058], [.002, .058]].map(p => [k * (p[0] + .0018), p[1]]), (u, v, h) => bm(u, v, h + .0005 * (1 - (u / .04) ** 2)), { t: .0034, bevel: .0014, slot: S.PLATE, skin: 0, round: 1, inner: 1, dome: .0008 });
    m.plate([[-.0026, .016], [.0026, .016], [.0026, .046], [-.0026, .046]], (u, v, h) => bm(u, v, h + .0026), { t: .0012, bevel: .0004, slot: S.GLOW, skin: 0, round: 0, inner: 0 });
    // two tendon pistons from the wrist to the guard
    for (const k of [-1, 1]) { const x = k * .024; m.tube([[x, -.004, -.0215], [x, .028, -.0222]], .0036, { slot: S.PLATE2, skin: 0, sides: 8, n: 2 }); m.tube([[x, .026, -.0222], [x, .058, -.0232]], .0019, { slot: S.METAL, skin: 0, sides: 8, n: 2 }); }
    // wrist: graphite cuff, the actuator ring and its bolts
    m.revolve([[.041, .006], [.046, -.004], [.05, -.026], [.051, -.046], [.048, -.05]], { sides: 24, slot: S.PLATE2, skin: 0, m: T(0, 0, .002, 0, 0, 0, 1, 1, .76), crease: 55, capA: false });
    m.revolve([[.05, -.012], [.0545, -.014], [.0545, -.022], [.05, -.024]], { sides: 24, slot: S.METAL, skin: 0, m: T(0, 0, .002, 0, 0, 0, 1, 1, .76), crease: 50 });
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .3; m.revolve([[.0002, .0018], [.0024, .0018], [.0028, 0]], { sides: 6, slot: S.METAL, skin: 0, m: faceTo([Math.cos(a) * .0546, -.018, Math.sin(a) * .0546 * .76 + .002], [Math.cos(a), 0, Math.sin(a)], [0, 1, 0]) }); }
    void pal; void s;
  };
}
/** First-person sleeves and gloves of a colourway. */
export function fpArms(id) { const def = SET.outfitById(id); return def ? prestigeArms(def.id, def.palette, { paint: sleevePainter(def.palette), kit: handKit(def.palette), wave: pulse, glow: 1.6 }) : null; }
void clamp; void hash; void mapAt; void T;
