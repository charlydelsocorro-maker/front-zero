// soldier-body.js — FRONT ZÉRO: the standard soldier's body ([humains], 1 Dec 2026). Original design.
// One continuous person instead of stacked ellipsoids and boxes: the outfit kit's suit (torso, arms and legs lofted with anatomy, smooth skin
// weights at the shoulders, elbows, hips and knees), a sculpted face under a modern helmet with goggles on its band, a headset, curled gloved hands,
// a plate carrier with soft plates, magazine pouches, a belt, knee and elbow pads, an assault pack with its antenna, combat boots.
// Built once and shared by every weapon variant (soldier.js adds the gun after it). Output: plain arrays, painted for soldier.js's palette
// material (rgb multiplier + weights of the camo palette's base / dark / light colours), four bone weights per vertex, dominant bone first.
// Conventions as in outfit-kit.js: bind pose, feet at y = 0, front = -Z, the soldier's left = -X.
import * as THREE from 'three';
import { Mesher, BONE as B, SLOT, T, lerp, sstep, blend2, torsoSkin, buildSuit, buildGlove, buildBoot, buildPouch, strapAlong, beltRing } from './outfit-kit.js';

const TAU = Math.PI * 2;
const g = (v, c, w) => Math.exp(-(((v - c) / w) ** 2));
const sp = (v, p) => Math.sign(v) * Math.abs(v) ** p;

// ---------------------------------------------------------------- paints
const SKIN = 0xb98d6e, HAIR = 0x2a251f, GLOVE = 0x2f2c27, BOOT = 0x33291f, SOLE = 0x151413, BLACK = 0x1a1b1d, METAL = 0x2b2d30, RED = 0xb01c16, LENS = 0x10171c;
const col = (hex, k = 1) => { const c = new THREE.Color(hex); return [c.r * k, c.g * k, c.b * k, 0, 0, 0]; };
const pb = (k = 1) => [k, k, k, 1, 0, 0], pd = (k = 1) => [k, k, k, 0, 1, 0], pl = (k = 1) => [k, k, k, 0, 0, 1];
const P = { SKIN: 10, LIP: 11, HAIR: 12, IRIS: 13, EYE: 14, BOOT: 15, SOLE: 16, GLOVE: 17, GLOVED: 18, BLACK: 19, PACK: 20, STRAP: 21, VEST: 22, POUCH: 23, HELMET: 24, HBAND: 25, LENS: 26, ADMIN: 27, PADS: 28, TRS: 29, BOOTD: 30, RED: 31, COLLAR: 32, FLAP: 33 };
const PAINT = [];
Object.assign(PAINT, {
  [SLOT.CLOTH]: pb(.95), [SLOT.CLOTH2]: pd(.82), [SLOT.PLATE]: pd(.9), [SLOT.PLATE2]: pd(.75), [SLOT.RUBBER]: col(GLOVE), [SLOT.METAL]: col(METAL), [SLOT.ACCENT]: col(RED), [SLOT.GLOW]: col(LENS), [SLOT.VISOR]: col(LENS), [SLOT.TEAM]: pl(.9),
  [P.SKIN]: col(SKIN), [P.LIP]: col(0xa06f5c), [P.HAIR]: col(HAIR), [P.IRIS]: col(0x2a1f17), [P.EYE]: col(0xc9bfae), [P.BOOT]: col(BOOT), [P.SOLE]: col(SOLE), [P.GLOVE]: col(GLOVE), [P.GLOVED]: col(GLOVE, .72),
  [P.BLACK]: col(BLACK), [P.PACK]: pb(.84), [P.STRAP]: pd(.86), [P.VEST]: pd(.95), [P.POUCH]: pb(.8), [P.HELMET]: pb(1.04), [P.HBAND]: pd(.78), [P.LENS]: col(LENS), [P.ADMIN]: pl(.9), [P.PADS]: pd(.7),
  [P.TRS]: pb(.92), [P.BOOTD]: col(BOOT, .7), [P.RED]: col(RED), [P.COLLAR]: pd(.88), [P.FLAP]: pb(.72),
});

// ---------------------------------------------------------------- shapes
/** Superquadric block (soft-edged box): centre c, half sizes h, roundness p (2 = ellipsoid, 4 = rounded box), place: matrix (optional),
 *  bend: z offset per x squared (a plate following the chest), taper: top narrower than the bottom. */
function sqBox(m, c, h, o = {}) {
  const e = 2 / (o.p ?? 4), nu = m.seg(o.nu ?? 16, 8), nv = m.seg(o.nv ?? 10, 6), bend = o.bend ?? 0, tap = o.taper ?? 0, M = o.m || null, V = [], F = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i < nu; i++) {
    const th = -Math.PI / 2 + Math.PI * j / nv, ph = TAU * i / nu, ct = Math.cos(th), y = h[1] * sp(Math.sin(th), e), k = 1 - tap * (y / h[1]);
    let x = h[0] * k * sp(ct, e) * sp(Math.cos(ph), e), z = h[2] * sp(ct, e) * sp(Math.sin(ph), e);
    z += bend * x * x + (o.bulge ?? 0) * (z < 0 ? -1 : 0) * (1 - (x / h[0]) ** 2) * (1 - (y / h[1]) ** 2) * h[2];
    let q = [c[0] + x, c[1] + y, c[2] + z];
    if (M) { const v = new THREE.Vector3(x, y, z).applyMatrix4(M); q = [v.x, v.y, v.z]; }
    V.push(q);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * nu + i, b = j * nu + (i + 1) % nu, cc = a + nu, d = b + nu; F.push(a, b, cc, b, d, cc); }
  const ctr = M ? (() => { const v = new THREE.Vector3(0, 0, 0).applyMatrix4(M); return [v.x, v.y, v.z]; })() : c;
  return m.surf(V, F, { slot: o.slot ?? P.VEST, skin: o.skin ?? B.CHE, crease: o.crease ?? 70, out: ctr, ao: o.ao ?? 1 });
}

// ---------------------------------------------------------------- head and face
// head centre and half-sizes; lon 0 = face, + toward his right; lat 0 = eyes, + up
const HC = [0, 1.664, -.012], HR = [.07, .104, .097];
/** Relief of the face over the egg (radial, m): brow, eye hollows, cheekbones, nose wings, lips, chin, jaw angle, skull, temples. */
function faceRel(lon, lat) {
  const al = Math.abs(lon), fr = Math.max(0, Math.cos(lon));
  return .009 * g(lat, .235, .065) * g(lon, 0, .55) * fr - .0098 * g(lat, .075, .085) * g(al, .37, .17) * fr + .008 * g(lat, -.11, .11) * g(al, .74, .2) * fr
    + .004 * g(lat, -.31, .05) * g(al, .13, .055) * fr
    + .0045 * g(lat, -.47, .045) * g(lon, 0, .27) * fr - .0026 * g(lat, -.535, .028) * g(lon, 0, .25) * fr + .0032 * g(lat, -.6, .05) * g(lon, 0, .24) * fr
    + .012 * g(lat, -.86, .13) * g(lon, 0, .34) * fr + .006 * g(lat, -.62, .15) * g(al, 1.18, .2) + .008 * g(lat, .15, .42) * g(al, Math.PI, .75) - .0045 * g(lat, .33, .15) * g(al, 1.2, .18)
    - .006 * g(lon, 0, .5) * g(lat, -.15, .45);
}
const noseRel = (lon, lat) => Math.max(0, Math.cos(lon)) * g(lon, 0, .07 + .05 * sstep(-.05, -.3, lat)) * (.021 * sstep(.14, -.04, lat) * sstep(-.38, -.26, lat) + .006 * g(lat, -.28, .06));
function headPt(lon, lat, off = 0) {
  const al = Math.abs(lon), c = Math.cos(lat), sl = Math.sin(lat), jaw = lerp(1, .8, sstep(-.22, -1.05, lat)) * (1 - .07 * g(lat, .45, .3) * g(al, 1.3, .4)), rel = faceRel(lon, lat);
  return [HC[0] + (HR[0] * jaw + off + rel) * Math.sin(lon) * c, HC[1] + (HR[1] + off + rel * .5) * sl, HC[2] - (HR[2] + off + rel + noseRel(lon, lat)) * Math.cos(lon) * c];
}
const outHead = (x, y, z) => [x - HC[0], y - HC[1] + .015, z - HC[2]];
/** Baked shade of the face: darker in the eye hollows, under the brow, the nose and the lip, toward the neck. */
function faceAo(x, y, z) {
  const lon = Math.atan2(x - HC[0], -(z - HC[2])), lat = Math.asin(Math.max(-1, Math.min(1, (y - HC[1]) / HR[1]))), al = Math.abs(lon), fr = Math.max(0, Math.cos(lon));
  return 1 - .3 * g(lat, .1, .07) * g(al, .37, .14) * fr - .18 * g(lat, -.36, .045) * g(lon, 0, .16) - .14 * g(lat, -.56, .03) * g(lon, 0, .22) - .14 * g(lat, -1.0, .14) * fr - .2 * sstep(1.62, 1.575, y) * (1 - fr * .4) - .08 * g(lat, -.2, .1) * g(al, .2, .06);
}
const LATS = [-1.32, -1.15, -1.0, -.9, -.8, -.71, -.63, -.56, -.5, -.44, -.38, -.32, -.26, -.2, -.13, -.06, .01, .07, .13, .19, .25, .32, .41, .53, .7, .92, 1.2, 1.5707];
function head(m) {
  const H = B.HEA;
  const lats = m.lod === 0 ? LATS : LATS.filter((_, i) => i % 3 === 0 || i === LATS.length - 1), nl = lats.length - 1, pw = m.lod === 0 ? 1.45 : 1;
  m.grid(m.seg(34, 10), nl, (u, v) => headPt(Math.PI * sp(u * 2 - 1, pw), lats[Math.round(v * nl)]), { wrapU: true, capA: true, capB: true, slot: P.SKIN, skin: H, crease: 180, out: outHead, ao: faceAo });
  // neck: from inside the collar up under the jaw
  m.revolve([[.056, 0], [.057, .05], [.056, .09], [.052, .13], [.046, .16]], { sides: m.seg(14, 7), slot: P.SKIN, skin: (x, y) => y > 1.53 ? blend2(B.NEC, B.HEA, y, 1.59, .03) : blend2(B.CHE, B.NEC, y, 1.505, .03), m: T(0, 1.47, .006, -.12, 0, 0), ao: .7 });
  if (m.lod >= 2) return;
  // eyes: the white, the iris looking ahead, an upper lid; brows
  for (const s of [-1, 1]) {
    const lon = s * .37, c = headPt(lon, .075, -.0042), r = [c[0] - HC[0], 0, c[2] - HC[2]], l = Math.hypot(r[0], r[2]), n = [r[0] / l * .3, -.04, r[2] / l * .3 - .7], nl = Math.hypot(...n);
    m.ell(c, [.0112, .0078, .0092], { slot: P.EYE, skin: H, nu: 10, nv: 6, ao: .8 });
    m.ell([c[0] + n[0] / nl * .0082, c[1] + n[1] / nl * .0082, c[2] + n[2] / nl * .0082], [.0052, .0052, .002], { slot: P.IRIS, skin: H, nu: 8, nv: 4 });
    m.tube([0, 1, 2, 3, 4].map(k => headPt(lon + (k - 2) * .105, .102 + .022 * Math.cos((k - 2) * .62), .001)), .0024, { slot: P.SKIN, skin: H, sides: 4, n: 6, ao: .7 });
    m.tube([0, 1, 2, 3].map(k => { const t = k / 3; return headPt(s * lerp(.16, .6, t), .205 + .03 * Math.sin(t * Math.PI) - .025 * t, .0035); }), t => .0042 * (1 - .45 * t), { slot: P.HAIR, skin: H, sides: 4, n: 6, flat: .45 });
  }
  // lips: a slightly darker band
  m.tube([-.26, -.13, 0, .13, .26].map(lon => headPt(lon, -.5 - .012 * Math.cos(lon * 6), .0012)), t => .0036 * Math.sin(Math.PI * (.12 + .76 * t)), { slot: P.LIP, skin: H, sides: 4, n: 7, flat: .6 });
  // short hair at the nape, under the rim of the helmet
  m.grid(m.seg(14, 6), m.seg(3, 2), (u, v) => { const lon = lerp(1.72, TAU - 1.72, u), e = Math.abs(Math.sin(lon)); return headPt(lon, lerp(-.34 + .26 * e ** 3, .36, v), .0022); }, { slot: P.HAIR, skin: H, crease: 180, out: outHead });
}

// ---------------------------------------------------------------- helmet, goggles, headset, chin strap
const KC = [0, 1.692, -.014], KR = [.119, .116, .134];
const rimLat = lon => { const al = Math.abs(lon); return lerp(.17, -.42, sstep(1.7, 2.95, al)) + .17 * g(al, 1.4, .3); };
function helmetPt(lon, lat, off = 0) {
  const al = Math.abs(lon), k = 1 + .025 * g(al, Math.PI, .9) * g(lat, .1, .5) - .03 * g(lat, 1.2, .4), c = Math.cos(lat);
  return [KC[0] + (KR[0] * k + off) * Math.sin(lon) * c, KC[1] + (KR[1] + off) * Math.sin(lat), KC[2] - (KR[2] * k + off) * Math.cos(lon) * c];
}
const outK = (x, y, z) => [x - KC[0], y - KC[1] + .03, z - KC[2]];
function helmet(m) {
  const H = B.HEA, nu = m.seg(30, 12);
  m.grid(nu, m.seg(8, 5), (u, v) => { const lon = u * TAU - Math.PI; return helmetPt(lon, lerp(rimLat(lon), Math.PI / 2, v ** .9)); }, { wrapU: true, capB: true, slot: P.HELMET, skin: H, crease: 180, out: outK, ao: (x, y) => .7 + .3 * sstep(1.66, 1.74, y) });
  // rolled rim (the shell's thickness) and the band round the helmet that holds the goggles
  m.tube(Array.from({ length: 41 }, (_, i) => { const lon = i / 40 * TAU - Math.PI; return helmetPt(lon, rimLat(lon) + .005, -.003); }), .0058, { slot: P.HBAND, skin: H, sides: 4, n: m.seg(34, 14), cap: false, crease: 80 });
  m.grid(nu, 2, (u, v) => { const lon = u * TAU - Math.PI, lat = rimLat(lon) * .25 + .4 + v * .1; return helmetPt(lon, lat, .0035 * Math.sin(v * Math.PI) + .0012); }, { wrapU: true, slot: P.HBAND, skin: H, crease: 60, out: outK });
  // goggles resting on the band over the brow: two lenses in a soft frame, a bridge
  const far = m.lod >= 2;
  for (const s of [-1, 1]) {
    const L = (u, v, h) => helmetPt(s * lerp(.1, .5, u), lerp(.41, .6, v) - .02 * u, h);
    m.grid(m.seg(6, 3), m.seg(3, 2), (u, v) => L(u, v, .016 + .004 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI)), { slot: P.LENS, skin: H, crease: 180, out: outK });
    if (!far) m.tube(Array.from({ length: 13 }, (_, i) => { const t = i / 12 * TAU, u = .5 + .54 * Math.cos(t), v = .5 + .58 * Math.sin(t); return L(Math.min(1.02, Math.max(-.02, u)), Math.min(1.04, Math.max(-.04, v)), .0145); }), .0052, { slot: P.BLACK, skin: H, sides: 4, n: 12, cap: false });
  }
  if (far) { for (const s of [-1, 1]) sqBox(m, [s * .092, 1.656, -.006], [.016, .034, .03], { p: 2.6, slot: P.BLACK, skin: H }); return; }
  m.tube([helmetPt(-.12, .49, .016), helmetPt(0, .5, .012), helmetPt(.12, .49, .016)], .005, { slot: P.BLACK, skin: H, sides: 4, n: 4 });
  // mount at the front, rails on the sides, a pouch at the back
  m.box([0, 0, 0], [.036, .03, .012], .004, { slot: P.BLACK, skin: H, m: T(...helmetPt(0, .3, .004), -.3, 0, 0) });
  for (const s of [-1, 1]) m.tube([helmetPt(s * .95, .32, .003), helmetPt(s * 1.25, .37, .003), helmetPt(s * 1.6, .36, .003)], .0055, { slot: P.BLACK, skin: H, sides: 4, n: 5, flat: .55 });
  sqBox(m, [0, 0, 0], [.04, .024, .014], { p: 3.4, slot: P.HBAND, skin: H, m: T(...helmetPt(Math.PI, .3, .011), -.35, 0, 0), nu: 10, nv: 5 });
  // headset cups over the ears, the boom microphone on the left
  for (const s of [-1, 1]) {
    const c = [s * .092, 1.656, -.006];
    sqBox(m, c, [.016, .034, .03], { p: 2.6, slot: P.BLACK, skin: H, nu: 10, nv: 6 });
    m.revolve([[.0001, .006], [.017, .006], [.019, 0]], { sides: 10, slot: P.HBAND, skin: H, m: T(c[0] + s * .016, c[1], c[2], 0, 0, s * Math.PI / 2, 1, 1, 1) });
  }
  m.tube([[-.1, 1.645, -.03], [-.088, 1.6, -.075], [-.05, 1.6, -.104], [-.022, 1.607, -.112]], .0026, { slot: P.BLACK, skin: H, sides: 4, n: 8 });
  m.ell([-.018, 1.607, -.113], [.0075, .006, .006], { slot: P.BLACK, skin: H, nu: 8, nv: 5 });
  // chin strap: from under the rim behind the cups, round the jaw to the chin cup
  for (const s of [-1, 1]) m.tube([helmetPt(s * 1.62, .1, -.01), headPt(s * 1.5, -.42, .006), headPt(s * 1.15, -.78, .005), headPt(s * .6, -1.0, .006), headPt(s * .2, -1.08, .007)], .0026, { slot: P.BLACK, skin: H, sides: 3, n: 9, flat: .45 });
}

// ---------------------------------------------------------------- the carrier, pouches, belt, pack, pads
function kit(m, ml, mark = () => {}) {
  const C = B.CHE;
  // shirt collar round the neck
  m.loft([[1.49, .084, .074, .004], [1.515, .078, .068, .006], [1.538, .066, .061, .006], [1.548, .058, .056, .005]].map(r => Array.from({ length: m.seg(18, 8) }, (_, i) => { const a = i / m.seg(18, 8) * TAU; return [r[1] * Math.sin(a), r[0], r[3] - r[2] * Math.cos(a)]; })), { slot: P.COLLAR, skin: (x, y) => blend2(B.CHE, B.NEC, y, 1.52, .03), crease: 180, capB: false, out: (x, y, z) => [x, .2, z - .005] });
  mark('collar'); const far = m.lod >= 2;
  // plates: front and back, soft edges, following the chest
  sqBox(m, [0, 1.25, -.151], [.128, .148, .028], { p: 4.2, bend: .85, slot: P.VEST, skin: C, nu: 18, nv: 10, bulge: .25 });
  sqBox(m, [0, 1.262, .147], [.128, .158, .026], { p: 4.2, bend: -.8, slot: P.VEST, skin: C, nu: 14, nv: 8 });
  // cummerbund round the ribs
  strapAlong(m, Array.from({ length: 24 }, (_, i) => { const a = i / 24 * TAU; return [.172 * sp(Math.sin(a), .8), 1.13, .004 - .13 * sp(Math.cos(a), .8)]; }), .105, .014, (x, y, z) => [x, 0, z], { slot: P.VEST, skin: (x, y) => torsoSkin(x, y), closed: true, n: 26 });
  // padded shoulder straps from plate to plate
  if (!far) for (const s of [-1, 1]) strapAlong(m, [[s * .1, 1.38, -.168], [s * .108, 1.45, -.128], [s * .118, 1.5, -.055], [s * .118, 1.505, .03], [s * .11, 1.455, .118], [s * .1, 1.395, .162]], .048, .013, (x, y, z) => [x * .2, y - 1.36, z * .9], { slot: P.STRAP, skin: C, n: 10 });
  mark('carrier');
  // magazine pouches on the front plate, an admin pouch above them, a radio pouch on the left
  if (far) sqBox(m, [0, 1.19, -.19], [.11, .05, .02], { p: 3, bend: .85, slot: P.POUCH, skin: C });
  else for (const x of [-.074, 0, .074]) buildPouch(ml, .064, .1, .036, T(x, 1.19, -.192 - .85 * x * x, 0, Math.PI, 0), { slot: P.POUCH, slotFlap: P.FLAP, slotTab: P.STRAP, skin: C, flap: .3 });
  if (!far) sqBox(m, [0, 1.335, -.188], [.085, .04, .012], { p: 4, bend: .9, slot: P.ADMIN, skin: C, nu: 14, nv: 8 });
  if (!far) buildPouch(ml, .05, .11, .04, T(-.178, 1.15, -.02, 0, -Math.PI / 2, 0), { slot: P.POUCH, slotFlap: P.FLAP, slotTab: P.STRAP, skin: C, flap: .25 });
  mark('pouches');
  // belt with hip pouches, a cargo pocket on the right thigh
  beltRing(ml, 1.0, .166, .128, { w: .044, t: .007, slot: P.STRAP, slotKeeper: P.STRAP, slotBuckle: P.BLACK, skin: B.PEL, n: 34 });
  if (!far) for (const s of [-1, 1]) buildPouch(ml, .058, .068, .034, T(s * .182, .982, .035, 0, s * Math.PI / 2, 0), { slot: P.POUCH, slotFlap: P.FLAP, slotTab: P.STRAP, skin: B.PEL });
  if (!far) buildPouch(ml, .085, .105, .022, T(.196, .7, -.008, 0, Math.PI / 2, 0), { slot: P.TRS, slotFlap: P.TRS, slotTab: P.STRAP, skin: B.THR, tab: false, flap: .28 });
  mark('belt');
  // assault pack on the back plate, its lid, side bottle pouches, the radio antenna
  sqBox(m, [0, 1.27, .228], [.118, .155, .058], { p: 3.4, slot: P.PACK, skin: C, nu: 14, nv: 8, taper: .06 });
  sqBox(m, [0, 1.418, .232], [.112, .03, .064], { p: 3, slot: P.STRAP, skin: C, nu: 12, nv: 5 });
  if (!far) for (const s of [-1, 1]) sqBox(m, [s * .125, 1.215, .232], [.022, .07, .036], { p: 3, slot: P.PACK, skin: C, nu: 10, nv: 6 });
  m.tube([[-.085, 1.43, .262], [-.093, 1.62, .27], [-.1, 1.85, .275]], t => .0042 * (1 - .4 * t), { slot: P.BLACK, skin: C, sides: 5, n: 5 });
  if (!far) m.box([-.085, 1.44, .262], [.022, .03, .02], .005, { slot: P.BLACK, skin: C });
  mark('pack');
  // knee pads (half on the thigh, half on the shin: they stay on the knee as it bends), their straps; elbow pads
  for (const s of [-1, 1]) {
    const TH = s < 0 ? B.THL : B.THR, SH = s < 0 ? B.SHL : B.SHR, knee = (x, y) => blend2(SH, TH, y, .515, .045);
    sqBox(m, [s * .1, .508, -.087], [.05, .064, .02], { p: 3.2, bend: 5.5, slot: P.PADS, skin: knee, nu: 12, nv: 7, bulge: .5 });
    if (!far) for (const y of [.556]) strapAlong(ml, Array.from({ length: 14 }, (_, i) => { const a = i / 14 * TAU; return [s * .1 + .084 * Math.sin(a), y, .002 - .086 * Math.cos(a)]; }), .014, .004, (x, yy, z) => [x - s * .1, 0, z], { slot: P.BLACK, skin: knee, closed: true, n: 18 });
    const U = s < 0 ? B.UAL : B.UAR, F = s < 0 ? B.FAL : B.FAR;
    if (!far) sqBox(m, [s * .2, 1.155, .055], [.034, .044, .014], { p: 3, bend: -9, slot: P.PADS, skin: (x, y) => blend2(F, U, y, 1.155, .04), nu: 10, nv: 6 });
    // armband (the red band of the standard uniform) and a plain patch on the deltoid
    const ab = far ? 1.09 : 1; m.revolve([[.0655 * ab, .016], [.0688 * ab, .012], [.0688 * ab, -.012], [.0655 * ab, -.016]], { sides: m.seg(16, 8), slot: P.RED, skin: U, m: T(s * .2, 1.29, .002, 0, 0, 0, 1, 1, 1.06), crease: 60 });
  }
  if (!far) sqBox(m, [-.272, 1.37, -.004], [.004, .03, .028], { p: 4, slot: P.ADMIN, skin: B.UAL, nu: 8, nv: 5, m: T(-.27, 1.375, -.004, 0, 0, -.18) });
}

// ---------------------------------------------------------------- assembly
const cache = [null, null];
/** Triangles per part of the last build (tests). */
export const STATS = {};
/** The standard soldier's body as plain arrays: { n, pos, nor, col, pal, si, sw, idx }. far: the light version drawn beyond about 10 m
 *  (same silhouette and colours, no small parts). Each is built once. */
export function standardBody(far = false) {
  const k = far ? 1 : 0; if (cache[k]) return cache[k];
  const m = new Mesher(far ? 2 : 0), ml = new Mesher(far ? 2 : 1), st = far ? {} : STATS; let t0 = 0;
  const mark = k => { const t = (m.I.length + ml.I.length) / 3; st[k] = t - t0; t0 = t; };
  buildSuit(m, { slot: SLOT.CLOTH, slotLegs: P.TRS, folds: .9, armSides: 14 }); mark('suit');
  head(m); mark('head'); helmet(m); mark('helmet'); kit(m, ml, mark); mark('pads');
  for (const s of [-1, 1]) buildGlove(m, s, { slot: P.GLOVE, slotCuff: P.GLOVED, guard: false, cuff: false });
  mark('gloves');
  for (const s of [-1, 1]) buildBoot(ml, s, { slot: P.BOOT, slotSole: P.SOLE, slotMid: P.SOLE, slotRand: P.BOOTD, slotWelt: P.SOLE, slotToe: P.BOOTD, slotTongue: P.BOOT, slotPanel: P.BOOTD });
  mark('boots');
  const n = m.n + ml.n, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), colA = new Float32Array(n * 3), pal = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), idx = [];
  let o = 0;
  for (const q of [m, ml]) {
    for (let i = 0; i < q.n; i++) {
      const v = o + i;
      for (let k = 0; k < 3; k++) { pos[v * 3 + k] = q.P[i * 3 + k]; nor[v * 3 + k] = q.N[i * 3 + k]; }
      const paint = PAINT[q.A[i * 4]] || PAINT[SLOT.CLOTH], ao = .55 + .45 * q.A[i * 4 + 1] / 255;
      colA[v * 3] = paint[0] * ao; colA[v * 3 + 1] = paint[1] * ao; colA[v * 3 + 2] = paint[2] * ao; pal[v * 3] = paint[3]; pal[v * 3 + 1] = paint[4]; pal[v * 3 + 2] = paint[5];
      const w = [0, 1, 2, 3].map(k => [q.SI[i * 4 + k], q.SW[i * 4 + k]]).filter(e => e[1] > .004).sort((a, b) => b[1] - a[1]); let t = 0; for (const e of w) t += e[1];
      for (let k = 0; k < 4; k++) { si[v * 4 + k] = w[k] ? w[k][0] : 0; sw[v * 4 + k] = w[k] ? w[k][1] / (t || 1) : 0; }
    }
    for (const i of q.I) idx.push(i + o);
    o += q.n;
  }
  cache[k] = { n, pos, nor, col: colA, pal, si, sw, idx };
  return cache[k];
}
// Built ahead in idle time (menu), so the first match load does not pay for it (about 0.1 s for the full body, 0.02 s for the far one).
if (typeof requestIdleCallback === 'function') requestIdleCallback(() => { try { standardBody(); requestIdleCallback(() => { try { standardBody(true); } catch { /* built on demand */ } }); } catch { /* built on demand */ } }, { timeout: 5000 });
