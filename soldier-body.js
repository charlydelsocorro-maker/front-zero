// soldier-body.js — FRONT ZÉRO: the standard soldier's body ([humains], 1 Dec 2026). Original design.
// One continuous person instead of stacked ellipsoids and boxes: the outfit kit's suit (torso, arms and legs lofted with anatomy, smooth skin
// weights at the shoulders, elbows, hips and knees), a sculpted face under a modern helmet with goggles on its band, a headset, curled gloved hands,
// a plate carrier with soft plates, magazine pouches, a belt, knee and elbow pads, an assault pack with its antenna, combat boots.
// Built once and shared by every weapon variant (soldier.js adds the gun after it). Output: plain arrays, painted for soldier.js's palette
// material (rgb multiplier + weights of the camo palette's base / dark / light colours), four bone weights per vertex, dominant bone first.
// Conventions as in outfit-kit.js: bind pose, feet at y = 0, front = -Z, the soldier's left = -X.
import * as THREE from 'three';
import { Mesher, BONE as B, SLOT, T, lerp, sstep, blend2, torsoSkin, buildSuit, buildGlove, buildBoot, buildPouch, strapAlong, beltRing, faceTo } from './outfit-kit.js?v=rc9.4';

const TAU = Math.PI * 2;
const g = (v, c, w) => Math.exp(-(((v - c) / w) ** 2));
const sp = (v, p) => Math.sign(v) * Math.abs(v) ** p;

// ---------------------------------------------------------------- paints
const HAIR = 0x2a251f, GLOVE = 0x2f2c27, BOOT = 0x33291f, SOLE = 0x151413, BLACK = 0x1a1b1d, METAL = 0x2b2d30, RED = 0xb01c16, LENS = 0x10171c;
const col = (hex, k = 1) => { const c = new THREE.Color(hex); return [c.r * k, c.g * k, c.b * k, 0, 0, 0]; };
const pb = (k = 1) => [k, k, k, 1, 0, 0], pd = (k = 1) => [k, k, k, 0, 1, 0], pl = (k = 1) => [k, k, k, 0, 0, 1];
const P = { SKIN: 10, LIP: 11, HAIR: 12, IRIS: 13, EYE: 14, BOOT: 15, SOLE: 16, GLOVE: 17, GLOVED: 18, BLACK: 19, PACK: 20, STRAP: 21, VEST: 22, POUCH: 23, HELMET: 24, HBAND: 25, LENS: 26, ADMIN: 27, PADS: 28, TRS: 29, BOOTD: 30, RED: 31, COLLAR: 32, FLAP: 33,
  NECK: 34, LID: 35, LIDL: 36, NOSTRIL: 37, MOUTH: 38, IRING: 39, PUPIL: 40, CATCH: 41, LASH: 42, EAR: 43, BUD: 44, CHIN: 45, TRIM: 46, PAD: 47 };
const sk = (r, g2, b) => [r, g2, b, -1, 0, 0];      // skin: shading only, the tone comes from the soldier's material
const PAINT = [];
Object.assign(PAINT, {
  [SLOT.CLOTH]: pb(.95), [SLOT.CLOTH2]: pd(.82), [SLOT.PLATE]: pd(.9), [SLOT.PLATE2]: pd(.75), [SLOT.RUBBER]: col(GLOVE), [SLOT.METAL]: col(METAL), [SLOT.ACCENT]: col(RED), [SLOT.GLOW]: col(LENS), [SLOT.VISOR]: col(LENS), [SLOT.TEAM]: pl(.9),
  [P.SKIN]: sk(1, 1, 1), [P.NECK]: sk(1, 1, 1), [P.EAR]: sk(1, .97, .96), [P.LID]: sk(.8, .73, .74), [P.LIDL]: sk(.93, .88, .88), [P.NOSTRIL]: sk(.28, .19, .18), [P.MOUTH]: sk(.55, .37, .35), [P.LIP]: col(0xa06f5c),
  [P.HAIR]: col(HAIR), [P.IRIS]: col(0x5a3d26), [P.IRING]: col(0x1b130e), [P.PUPIL]: col(0x050505), [P.CATCH]: [1.7, 1.7, 1.7, 0, 0, 0], [P.LASH]: col(0x15100c), [P.EYE]: col(0xd9d0c3, .9), [P.BUD]: col(0x222326), [P.CHIN]: col(BLACK), [P.TRIM]: col(0x1c1d1e), [P.PAD]: col(0x2a2824), [P.BOOT]: col(BOOT), [P.SOLE]: col(SOLE), [P.GLOVE]: col(GLOVE), [P.GLOVED]: col(GLOVE, .72),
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

// ---------------------------------------------------------------- head, face and neck
// Head centre and half-sizes; lon 0 = face, + toward his right; lat 0 = eyes, + up. Two face shapes: SHAPE0 the average, SHAPE1 broader and more
// rugged (wider jaw, heavier brow and chin, broader nose). The geometry carries their difference as a per-vertex offset (aFace.xyz) and each
// soldier's material picks lean (-1), average (0) or broad (+1); aFace.w is where a beard grows. Skin is drawn in the soldier's own tone
// (a material uniform): the vertex colour of skin is only its shading (hollows, lips, eyelids, the shadow of a beard).
const HC = [0, 1.668, -.012], HR = [.071, .104, .097];
const SHAPE0 = { jaw: .9, ang: .014, chin: .014, chinW: .42, brow: .011, cheek: .009, nose: 1, noseL: 1, lip: 1 };
const SHAPE1 = { jaw: .97, ang: .021, chin: .02, chinW: .5, brow: .015, cheek: .012, nose: 1.2, noseL: 1.06, lip: 1.15 };
function faceRel(lon, lat, S) {
  const al = Math.abs(lon), fr = Math.max(0, Math.cos(lon)), k = Math.min(1, Math.max(0, (-.3 - lat) / .27)), fl = .15 + .15 * k;
  return fr * (S.brow * g(lat, .235, .065) * g(lon, 0, .6) + .003 * g(lat, .2, .06) * g(lon, 0, .12)           // brow ridge, between the brows
      - .012 * g(lat, .075, .085) * g(al, .37, .17) - .0025 * g(lat, -.04, .05) * g(al, .32, .12)                 // eye sockets, under the eye
      + S.cheek * g(lat, -.11, .11) * g(al, .74, .2) - .004 * g(lat, -.47, .15) * g(al, .78, .2)                    // cheekbones, the hollow below
      - .0028 * g(al, fl + .015, .03) * g(lat, -.43, .12) + .0015 * g(al, fl + .07, .05) * g(lat, -.42, .12)        // nasolabial fold
      + .0042 * S.nose * g(lat, -.31, .05) * g(al, .13 * S.nose, .055)                                               // wings of the nose
      + .0048 * S.lip * g(lat, -.46, .04) * g(lon, 0, .27) - .0012 * g(lon, 0, .03) * g(lat, -.42, .035)           // upper lip, philtrum
      - .003 * g(lat, -.528, .022) * g(lon, 0, .28) + .0058 * S.lip * g(lat, -.59, .04) * g(lon, 0, .24)          // mouth line, lower lip
      - .003 * g(lat, -.665, .04) * g(lon, 0, .26)                                                                    // under the lip
      + S.chin * g(lat, -.87, .13) * g(lon, 0, S.chinW) + .003 * g(lat, -.9, .09) * g(al, .2, .1)                  // chin, squared
      - .005 * g(al, .58, .25) * g(lat, -.15, .4) + .011 * g(lon, 0, .42) * sstep(-.22, -.55, lat) * sstep(-1.12, -.92, lat))   // flatter across the cheeks; mouth and chin forward of the egg
    + S.ang * g(lat, -.72, .16) * g(al, 1.12, .24) + .008 * g(lat, .15, .42) * g(al, Math.PI, .75) - .0045 * g(lat, .33, .15) * g(al, 1.2, .18)
    - .012 * sstep(-.95, -1.25, lat) * (1 - .55 * g(lon, 0, .45));                                                // the underside recedes: a jawline
}
const noseRel = (lon, lat, S) => Math.max(0, Math.cos(lon)) * g(lon, 0, (.07 + .05 * sstep(-.05, -.3, lat)) * S.nose) * (.025 * S.noseL * sstep(.16, -.04, lat) * sstep(-.38, -.27, lat) + .0085 * g(lat, -.27, .055));
function headPt(lon, lat, off = 0, S = SHAPE0) {
  const al = Math.abs(lon), c = Math.cos(lat), sl = Math.sin(lat), jaw = lerp(1, S.jaw, sstep(-.2, -1.0, lat)) * (1 - .07 * g(lat, .45, .3) * g(al, 1.3, .4)), rel = faceRel(lon, lat, S);
  return [HC[0] + (HR[0] * jaw + off + rel) * Math.sin(lon) * c, HC[1] + (HR[1] + off + rel * .5) * sl, HC[2] - (HR[2] + off + rel + noseRel(lon, lat, S)) * Math.cos(lon) * c];
}
const outHead = (x, y, z) => [x - HC[0], y - HC[1] + .015, z - HC[2]];
const lonLat = (x, y, z) => [Math.atan2(x - HC[0], -(z - HC[2])), Math.asin(Math.max(-1, Math.min(1, (y - HC[1]) / HR[1])))];
/** Offset from the average face to the broad one at a point of the head (none on the neck below the jaw). */
function faceDelta(x, y, z) {
  const [lon, lat] = lonLat(x, y, z), a = headPt(lon, lat, 0, SHAPE0), b = headPt(lon, lat, 0, SHAPE1), k = sstep(1.545, 1.578, y);
  return [(b[0] - a[0]) * k, (b[1] - a[1]) * k, (b[2] - a[2]) * k];
}
/** Where a beard grows (0..1): jaw, chin, cheeks below the cheekbones, upper lip, sideburns, the throat under the jaw; not the lips or the nose. */
function beardMask(x, y, z, slot) {
  if (slot === P.NECK) { const a = Math.atan2(x, -(z - .006)); return sstep(1.548, 1.592, y) * sstep(1.7, .9, Math.abs(a)) * .9; }
  const [lon, lat] = lonLat(x, y, z), al = Math.abs(lon), line = -.24 + .2 * sstep(.45, 1.3, al);
  return sstep(1.7, 1.45, al) * sstep(line + .03, line - .07, lat) * (1 - .97 * g(lat, -.54, .065) * sstep(.36, .25, al)) * (1 - g(lat, -.3, .07) * sstep(.24, .12, al));
}
/** Shading of skin over its tone (rgb multiplier): hollows, the folds, under the nose, the lip and the jaw, behind the ear; redder lips, warmer
 *  cheeks and nose, darker eyelids, and on every face the faint shadow of a shaved beard. */
function skinShade(x, y, z, slot) {
  if (slot === P.NECK) { const a = Math.atan2(x, -(z - .006)), fr = Math.max(0, Math.cos(a)), ao = 1 - .34 * sstep(1.545, 1.6, y) * (.45 + .55 * fr) - .16 * sstep(1.51, 1.465, y) - .1 * g(y, 1.53, .02) * g(a, 0, .3), st = beardMask(x, y, z, slot) * .1; return [ao * (1 - st), ao * (1 - st * .9) * .985, ao * (1 - st * .75) * .975]; }
  if (slot !== P.SKIN) return [1, 1, 1];
  const [lon, lat] = lonLat(x, y, z), al = Math.abs(lon), fr = Math.max(0, Math.cos(lon)), k = Math.min(1, Math.max(0, (-.3 - lat) / .27)), fl = .15 + .15 * k;
  const ao = 1 - .26 * g(lat, .09, .09) * g(al, .37, .17) * fr - .07 * g(lat, .17, .05) * g(al, .37, .22) * fr
    - .2 * g(lat, -.35, .045) * g(lon, 0, .16) - .2 * g(lat, -.528, .024) * g(lon, 0, .27) - .1 * g(lat, -.66, .04) * g(lon, 0, .24)
    - .09 * g(al, fl + .01, .045) * g(lat, -.43, .13) * fr - .3 * sstep(-.95, -1.3, lat) - .05 * g(lat, .3, .2) * g(al, 1.2, .25) - .15 * g(al, 1.8, .18) * g(lat, -.12, .24);
  const lip = g(lat, -.535, .065) * g(lon, 0, .23) * fr, cheek = g(lat, -.18, .16) * g(al, .62, .2) * fr + .7 * g(lat, -.26, .05) * g(lon, 0, .08), lid = g(lat, .15, .05) * g(al, .37, .16) * fr;
  const st = beardMask(x, y, z, slot) * .1;
  return [ao * (1 - .06 * lip + .05 * cheek) * (1 - st), ao * (1 - .26 * lip - .03 * cheek - .07 * lid) * (1 - st * .9), ao * (1 - .24 * lip - .04 * cheek - .04 * lid) * (1 - st * .75)];
}
const LATS = [-1.32, -1.15, -1.0, -.9, -.8, -.71, -.63, -.56, -.5, -.44, -.38, -.32, -.26, -.2, -.13, -.06, .01, .07, .13, .19, .25, .32, .41, .53, .7, .92, 1.2, 1.5707];
function head(m) {
  const H = B.HEA;
  const lats = m.lod === 0 ? LATS : LATS.filter((_, i) => i % 3 === 0 || i === LATS.length - 1), nl = lats.length - 1, pw = m.lod === 0 ? 1.45 : 1;
  m.grid(m.seg(38, 10), nl, (u, v) => headPt(Math.PI * sp(u * 2 - 1, pw), lats[Math.round(v * nl)]), { wrapU: true, capA: true, capB: true, slot: P.SKIN, skin: H, crease: 180, out: outHead, ao: 1 });
  neck(m);
  if (m.lod >= 2) return;
  for (const s of [-1, 1]) { eye(m, s); ear(m, s); }
  // nostrils, the line of the mouth
  for (const s of [-1, 1]) m.ell(headPt(s * .058, -.338, -.0016), [.0042, .0024, .0048], { slot: P.NOSTRIL, skin: H, nu: 8, nv: 4 });
  m.tube(Array.from({ length: 9 }, (_, i) => { const lon = (i / 8 - .5) * .56; return headPt(lon, -.528 + .006 * (lon / .28) ** 2, .0003); }), t => .0011 * Math.sin(Math.PI * (.08 + .84 * t)), { slot: P.MOUTH, skin: H, sides: 3, n: 10 });
  // short hair at the nape, under the rim of the helmet
  m.grid(m.seg(12, 6), m.seg(3, 2), (u, v) => { const lon = lerp(2.3, TAU - 2.3, u), e = Math.abs(Math.sin(lon)); return headPt(lon, lerp(-.36 + .5 * e ** 2, .3, v), .0022); }, { slot: P.HAIR, skin: H, crease: 180, out: outHead });
}
/** Neck: longer, leaning a little forward, the two neck muscles from behind the ears to the breastbone, the Adam's apple, the hollow of the throat. */
function neck(m) {
  const n = m.seg(20, 8), ys = m.lod === 0 ? [1.45, 1.475, 1.5, 1.525, 1.55, 1.575, 1.6, 1.628] : [1.45, 1.5, 1.55, 1.6, 1.628];
  const rings = ys.map(y => {
    const t = (y - 1.45) / .178, cz = lerp(.012, .002, t), rx = lerp(.059, .05, t), rz = lerp(.06, .052, t), am = lerp(.25, 1.75, Math.max(0, (y - 1.47) / .15) ** 1.2);
    return Array.from({ length: n }, (_, i) => {
      const a = i / n * TAU - Math.PI, al = Math.abs(a);
      const d = 1 + .11 * g(al, am, .3) * sstep(1.455, 1.49, y) * sstep(1.64, 1.6, y) + .13 * g(a, 0, .2) * g(y, 1.545, .016) - .08 * g(a, 0, .26) * g(y, 1.465, .018) + .15 * g(al, 2.4, .5) * sstep(1.52, 1.46, y) + .12 * g(al, Math.PI, .9) * sstep(1.6, 1.48, y) - .05 * g(al, Math.PI, .25) * g(y, 1.575, .04);
      return [rx * d * Math.sin(a), y, cz - rz * d * Math.cos(a)];
    });
  });
  m.loft(rings, { slot: P.NECK, skin: (x, y) => y > 1.535 ? blend2(B.NEC, B.HEA, y, 1.59, .028) : blend2(B.CHE, B.NEC, y, 1.505, .03), crease: 180, out: (x, y, z) => [x, 0, z - .006], ao: 1 });
}
/** Eye s: the ball, a dark ring round the iris, the iris, the pupil, a catchlight; lids lying on the ball, a lash line, the brow. */
function eye(m, s) {
  const H = B.HEA, re = .0118, lon = s * .37, c = headPt(lon, .075, -.0062), rd = [c[0] - HC[0], c[2] - HC[2]], l = Math.hypot(rd[0], rd[1]);
  const F = new THREE.Vector3(rd[0] / l * .22, -.03, rd[1] / l * .22 - .78).normalize(), R = new THREE.Vector3().crossVectors(F, new THREE.Vector3(0, 1, 0)).normalize(), U = new THREE.Vector3().crossVectors(R, F).normalize();
  const at = (a, b, r) => [c[0] + r * (Math.cos(b) * Math.sin(a) * R.x + Math.sin(b) * U.x + Math.cos(b) * Math.cos(a) * F.x), c[1] + r * (Math.cos(b) * Math.sin(a) * R.y + Math.sin(b) * U.y + Math.cos(b) * Math.cos(a) * F.y), c[2] + r * (Math.cos(b) * Math.sin(a) * R.z + Math.sin(b) * U.z + Math.cos(b) * Math.cos(a) * F.z)];
  const on = (d, r) => [c[0] + F.x * d + R.x * r[0] + U.x * r[1], c[1] + F.y * d + R.y * r[0] + U.y * r[1], c[2] + F.z * d + R.z * r[0] + U.z * r[1]];
  m.ell(c, [re, re * .94, re], { slot: P.EYE, skin: H, nu: 12, nv: 8, ao: .85 });
  for (const [d, rr, th, slot] of [[re - .0013, .0062, .0012, P.IRING], [re - .0006, .0053, .0011, P.IRIS], [re + .0003, .0023, .0006, P.PUPIL]]) m.ell([0, 0, 0], [rr, th, rr], { slot, skin: H, nu: 10, nv: 4, m: faceTo(on(d, [0, 0]), [F.x, F.y, F.z]) });
  m.ell([0, 0, 0], [.0009, .0004, .0009], { slot: P.CATCH, skin: H, nu: 6, nv: 3, m: faceTo(on(re + .0007, [-.0016 * s, .0019]), [F.x, F.y, F.z]) });
  const up = a => .17 * Math.cos(a * 1.2) + .02, lo = a => -.36 * Math.cos(a) - .02;
  m.grid(m.seg(10, 4), m.seg(4, 2), (u, v) => { const a = lerp(-1.15, 1.15, u); return at(a, lerp(up(a), 1.3, v * v), re + .0012); }, { slot: P.LID, skin: H, crease: 180, out: c, ao: .9 });
  m.grid(m.seg(10, 4), m.seg(3, 2), (u, v) => { const a = lerp(-1.15, 1.15, u); return at(a, lerp(-1.3, lo(a), Math.sqrt(v)), re + .0009); }, { slot: P.LIDL, skin: H, crease: 180, out: c, ao: .95 });
  m.tube(Array.from({ length: 9 }, (_, i) => { const a = lerp(-1.05, 1.05, i / 8); return at(a, up(a) + .015, re + .0017); }), t => .0012 * (.55 + .45 * Math.sin(Math.PI * t)), { slot: P.LASH, skin: H, sides: 3, n: 10 });
  m.tube([0, 1, 2, 3, 4].map(k => { const t = k / 4; return headPt(s * lerp(.13, .63, t), .218 + .03 * Math.sin(t * Math.PI) - .032 * t, .0026); }), t => .0052 * (1 - .5 * t), { slot: P.HAIR, skin: H, sides: 4, n: 8, flat: .42 });
}
/** Ear s, under the edge of the helmet: rim, bowl and lobe, leaning back and flaring a little from the head. */
function ear(m, s) {
  const H = B.HEA, E0 = headPt(s * 1.6, -.1, -.006), N = new THREE.Vector3(s * .94, 0, -.34).normalize(), U = new THREE.Vector3(0, .966, .259), W = new THREE.Vector3().crossVectors(U, N).multiplyScalar(s).normalize();
  U.crossVectors(N, W).multiplyScalar(s).normalize();
  const PR = [[0, -.006], [.6, -.002], [1, .005], [1.05, .0105], [.95, .0155], [.76, .0128], [.46, .0058], [.14, .0042], [0, .0045]], nr = PR.length - 1;
  const pt = (t, v, h) => { const rw = .0165 * (1 - .28 * Math.max(0, -Math.sin(t))), ru = .031, rim = 1 - .55 * g(Math.atan2(Math.sin(t), Math.cos(t)), 0, .7), hh = h > .007 ? .007 + (h - .007) * rim : h;
    return [E0[0] + (W.x * Math.cos(t) * rw + U.x * Math.sin(t) * ru) * v + N.x * hh, E0[1] + (W.y * Math.cos(t) * rw + U.y * Math.sin(t) * ru) * v + N.y * hh, E0[2] + (W.z * Math.cos(t) * rw + U.z * Math.sin(t) * ru) * v + N.z * hh]; };
  const ao = (x, y, z) => { const dx = x - E0[0], dy = y - E0[1], dz = z - E0[2], a = (dx * W.x + dy * W.y + dz * W.z) / .0165, b = (dx * U.x + dy * U.y + dz * U.z) / .031; return .55 + .45 * sstep(.35, .95, Math.hypot(a, b)); };
  m.grid(m.seg(16, 8), nr, (u, v) => { const r = PR[Math.round(v * nr)]; return pt(u * TAU, r[0], r[1]); }, { wrapU: true, slot: P.EAR, skin: H, crease: 70, out: (x, y, z) => [x - HC[0], 0, z - HC[2]], ao });
  // a radio earpiece in the left ear, its cable down the neck to the collar; a plug in the right one
  const bud = [E0[0] + N.x * .006 - W.x * .003, E0[1] - .004, E0[2] + N.z * .006 - W.z * .003];
  m.ell(bud, [.0055, .006, .0055], { slot: P.BUD, skin: H, nu: 8, nv: 5 });
  if (s < 0) m.tube([bud, [bud[0] + s * .004, bud[1] - .018, bud[2] + .016], [s * .064, 1.59, .03], [s * .066, 1.54, .034], [s * .074, 1.5, .03]], .0017, { slot: P.BUD, skin: (x, y) => y > 1.535 ? blend2(B.NEC, B.HEA, y, 1.59, .028) : blend2(B.CHE, B.NEC, y, 1.505, .03), sides: 4, n: 12 });
}

// ---------------------------------------------------------------- helmet, goggles, chin strap
// [humains] A high-cut helmet fitted to the skull: the shell is the head's own surface (the broad face's, so no look clips into it) pushed out by
// an even standoff (pads and shell: 1.6 cm at the brim, 1.9 cm on the sides and back, 2.4 cm on top); the brim just above the brows, the sides cut
// high above the ears, the back down over the occiput without flaring. A rubber trim on the edge, a dark liner inside it.
const rimLat = lon => { const al = Math.abs(lon); return lerp(.28, -.3, sstep(1.9, 2.85, al)) + .08 * g(al, 1.58, .38); };
const standoff = (lon, lat) => .019 + .005 * sstep(.5, 1.3, lat) - .003 * g(lon, 0, .7) * sstep(.9, .3, lat);
function helmetPt(lon, lat, off = 0) {
  const al = Math.abs(lon), fill = .0045 * g(lat, .33, .15) * g(al, 1.2, .18) + .003 * g(lat, .45, .25) * g(al, 1.2, .5);      // no dip at the temples
  return headPt(lon, lat, standoff(lon, lat) + fill + off, SHAPE1);
}
const outK = (x, y, z) => [x - HC[0], y - HC[1] + .02, z - HC[2]];
const inK = (x, y, z) => [HC[0] - x, HC[1] - .02 - y, HC[2] - z];
function helmet(m) {
  const H = B.HEA, nu = m.seg(32, 12), far = m.lod >= 2;
  m.grid(nu, m.seg(9, 5), (u, v) => { const lon = u * TAU - Math.PI; return helmetPt(lon, lerp(rimLat(lon), Math.PI / 2, v ** .85)); }, { wrapU: true, capB: true, slot: P.HELMET, skin: H, crease: 180, out: outK, ao: (x, y) => .74 + .26 * sstep(1.69, 1.76, y) });
  // the edge: rubber trim over the shell's thickness, the liner inside
  m.tube(Array.from({ length: 49 }, (_, i) => { const lon = i / 48 * TAU - Math.PI; return helmetPt(lon, rimLat(lon) + .01, -.0036); }), .0042, { slot: P.TRIM, skin: H, sides: far ? 3 : 4, n: m.seg(48, 16), cap: false, crease: 80 });
  if (!far) m.grid(nu, 2, (u, v) => { const lon = u * TAU - Math.PI; return helmetPt(lon, rimLat(lon) + .012 + .22 * v, -.0075); }, { wrapU: true, slot: P.PAD, skin: H, crease: 180, out: inK, ao: .6 });
  // band round the shell above the brim that holds the goggles
  const bandLat = lon => lerp(.5, .1, sstep(1.4, 2.8, Math.abs(lon)));
  if (!far) m.grid(nu, 2, (u, v) => { const lon = u * TAU - Math.PI; return helmetPt(lon, bandLat(lon) + .075 * v, .0014 + .0018 * Math.sin(v * Math.PI)); }, { wrapU: true, slot: P.HBAND, skin: H, crease: 60, out: outK });
  // goggles on the band at the front: two lenses in a soft frame, a bridge
  for (const s of [-1, 1]) {
    const L = (u, v, h) => helmetPt(s * lerp(.08, .42, u), lerp(.5, .66, v) - .02 * u, h);
    m.grid(m.seg(6, 3), m.seg(3, 2), (u, v) => L(u, v, .0105 + .003 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI)), { slot: P.LENS, skin: H, crease: 180, out: outK });
    if (!far) m.tube(Array.from({ length: 13 }, (_, i) => { const t = i / 12 * TAU, u = .5 + .54 * Math.cos(t), v = .5 + .58 * Math.sin(t); return L(Math.min(1.02, Math.max(-.02, u)), Math.min(1.04, Math.max(-.04, v)), .0095); }), .0042, { slot: P.BLACK, skin: H, sides: 4, n: 12, cap: false });
  }
  if (far) return;
  m.tube([helmetPt(-.1, .58, .0105), helmetPt(0, .59, .008), helmetPt(.1, .58, .0105)], .0038, { slot: P.BLACK, skin: H, sides: 4, n: 4 });
  // shroud for a night-vision mount above the brim, rails on the sides, a counterweight pouch at the back
  m.box([0, 0, 0], [.03, .024, .009], .0035, { slot: P.BLACK, skin: H, m: T(...helmetPt(0, .43, .003), -.42, 0, 0) });
  for (const s of [-1, 1]) m.tube([helmetPt(s * .95, .5, .002), helmetPt(s * 1.3, .53, .002), helmetPt(s * 1.72, .49, .002)], .0042, { slot: P.BLACK, skin: H, sides: 4, n: 6, flat: .55 });
  sqBox(m, [0, 0, 0], [.032, .019, .011], { p: 3.4, slot: P.HBAND, skin: H, m: T(...helmetPt(Math.PI, .26, .009), -.3, 0, 0), nu: 10, nv: 5 });
  // chin strap: anchored inside the shell in front of and behind the ear, joined under it, along the jaw to the chin
  for (const s of [-1, 1]) {
    const J = headPt(s * 1.5, -.6, .005), o = { slot: P.CHIN, skin: H, sides: 3, flat: .45 };
    m.tube([helmetPt(s * 1.2, rimLat(s * 1.2) + .045, -.011), headPt(s * 1.26, -.2, .005), J], .0024, { ...o, n: 7 });
    m.tube([helmetPt(s * 2.05, rimLat(s * 2.05) + .045, -.011), headPt(s * 1.84, -.36, .006), J], .0024, { ...o, n: 7 });
    m.tube([J, headPt(s * 1.16, -.84, .005), headPt(s * .62, -1.02, .006), headPt(s * .18, -1.1, .007)], .0024, { ...o, n: 9 });
  }
}

// ---------------------------------------------------------------- the carrier, pouches, belt, pack, pads
function kit(m, ml, mark = () => {}) {
  const C = B.CHE;
  // shirt collar round the neck
  m.loft([[1.486, .1, .082, .004], [1.5, .088, .075, .005], [1.513, .073, .066, .006], [1.52, .066, .062, .006]].map(r => Array.from({ length: m.seg(20, 8) }, (_, i) => { const a = i / m.seg(20, 8) * TAU, z = r[3] - r[2] * Math.cos(a), f = Math.max(0, -z / .08); return [r[1] * Math.sin(a), r[0] - .024 * f * f, z]; })), { slot: P.COLLAR, skin: (x, y) => blend2(B.CHE, B.NEC, y, 1.52, .03), crease: 180, capB: false, out: (x, y, z) => [x, .2, z - .005] });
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
const HEADF = new Set([P.SKIN, P.NECK, P.EAR, P.LID, P.LIDL, P.NOSTRIL, P.MOUTH, P.EYE, P.IRING, P.IRIS, P.PUPIL, P.CATCH, P.LASH, P.HAIR, P.CHIN, P.BUD]);
/** Triangles per part of the last build (tests). */
export const STATS = {};
/** The standard soldier's body as plain arrays: { n, pos, nor, col, pal, si, sw, face, idx } (pal[0] = -1: skin, drawn in the soldier's tone). far: the light version drawn beyond about 10 m
 *  (same silhouette and colours, no small parts). Each is built once. */
export function standardBody(far = false) {
  const k = far ? 1 : 0; if (cache[k]) return cache[k];
  const m = new Mesher(far ? 2 : 0), ml = new Mesher(far ? 2 : 1), st = far ? {} : STATS; let t0 = 0;
  const mark = k => { const t = (m.I.length + ml.I.length) / 3; st[k] = t - t0; t0 = t; };
  buildSuit(m, { slot: SLOT.CLOTH, slotLegs: P.TRS, folds: .9, armSides: 14, neckline: true }); mark('suit');
  head(m); mark('head'); helmet(m); mark('helmet'); kit(m, ml, mark); mark('pads');
  for (const s of [-1, 1]) buildGlove(m, s, { slot: P.GLOVE, slotCuff: P.GLOVED, guard: false, cuff: false });
  mark('gloves');
  for (const s of [-1, 1]) buildBoot(ml, s, { slot: P.BOOT, slotSole: P.SOLE, slotMid: P.SOLE, slotRand: P.BOOTD, slotWelt: P.SOLE, slotToe: P.BOOTD, slotTongue: P.BOOT, slotPanel: P.BOOTD });
  mark('boots');
  const n = m.n + ml.n, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), colA = new Float32Array(n * 3), pal = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), face = new Float32Array(n * 4), idx = [];
  let o = 0;
  for (const q of [m, ml]) {
    for (let i = 0; i < q.n; i++) {
      const v = o + i;
      for (let k = 0; k < 3; k++) { pos[v * 3 + k] = q.P[i * 3 + k]; nor[v * 3 + k] = q.N[i * 3 + k]; }
      const slot = q.A[i * 4], paint = PAINT[slot] || PAINT[SLOT.CLOTH], ao = .55 + .45 * q.A[i * 4 + 1] / 255, x = q.P[i * 3], y = q.P[i * 3 + 1], z = q.P[i * 3 + 2];
      const sh = paint[3] < 0 ? skinShade(x, y, z, slot) : [1, 1, 1];
      colA[v * 3] = paint[0] * ao * sh[0]; colA[v * 3 + 1] = paint[1] * ao * sh[1]; colA[v * 3 + 2] = paint[2] * ao * sh[2]; pal[v * 3] = paint[3]; pal[v * 3 + 1] = paint[4]; pal[v * 3 + 2] = paint[5];
      if (HEADF.has(slot)) { const d = faceDelta(x, y, z); face[v * 4] = d[0]; face[v * 4 + 1] = d[1]; face[v * 4 + 2] = d[2]; if (slot === P.SKIN || slot === P.NECK) face[v * 4 + 3] = beardMask(x, y, z, slot); }
      const w = [0, 1, 2, 3].map(k => [q.SI[i * 4 + k], q.SW[i * 4 + k]]).filter(e => e[1] > .004).sort((a, b) => b[1] - a[1]); let t = 0; for (const e of w) t += e[1];
      for (let k = 0; k < 4; k++) { si[v * 4 + k] = w[k] ? w[k][0] : 0; sw[v * 4 + k] = w[k] ? w[k][1] / (t || 1) : 0; }
    }
    for (const i of q.I) idx.push(i + o);
    o += q.n;
  }
  cache[k] = { n, pos, nor, col: colA, pal, si, sw, face, idx };
  return cache[k];
}
// Built ahead in idle time (menu), so the first match load does not pay for it (about 0.1 s for the full body, 0.02 s for the far one).
if (typeof requestIdleCallback === 'function') requestIdleCallback(() => { try { standardBody(); requestIdleCallback(() => { try { standardBody(true); } catch { /* built on demand */ } }); } catch { /* built on demand */ } }, { timeout: 5000 });
/** Tests: sizes of the bare skull and of the helmet (m), and the smallest gap between them over the shell, for every face shape. */
export function helmetFit() {
  let hw = 0, hy0 = 1e9, hy1 = -1e9, kw = 0, ky1 = -1e9, kd0 = 1e9, kd1 = -1e9, hd0 = 1e9, hd1 = -1e9, gap = 1e9;
  for (let i = 0; i < 64; i++) for (let j = 0; j <= 40; j++) {
    const lon = i / 64 * TAU - Math.PI, lat = lerp(-1.3, Math.PI / 2, j / 40), p = headPt(lon, lat, 0, SHAPE1);
    hw = Math.max(hw, Math.abs(p[0])); hy0 = Math.min(hy0, p[1]); hy1 = Math.max(hy1, p[1]); hd0 = Math.min(hd0, p[2]); hd1 = Math.max(hd1, p[2]);
    if (lat >= rimLat(lon)) { const k = helmetPt(lon, lat); kw = Math.max(kw, Math.abs(k[0])); ky1 = Math.max(ky1, k[1]); kd0 = Math.min(kd0, k[2]); kd1 = Math.max(kd1, k[2]); gap = Math.min(gap, Math.hypot(k[0] - p[0], k[1] - p[1], k[2] - p[2])); }
  }
  // the liner (inside of the shell) against each face shape (lean, average, broad), radially: the smallest clearance, never below zero
  const clear = {};
  for (const w of [-1, 0, 1]) { let c = 1e9; for (let i = 0; i < 96; i++) for (let j = 0; j <= 30; j++) { const lon = i / 96 * TAU - Math.PI, lat = lerp(rimLat(lon), Math.PI / 2, j / 30), a = headPt(lon, lat, 0, SHAPE0), b = headPt(lon, lat, 0, SHAPE1), k = helmetPt(lon, lat, -.0075);
    const h = [a[0] + w * (b[0] - a[0]), a[1] + w * (b[1] - a[1]), a[2] + w * (b[2] - a[2])]; c = Math.min(c, Math.hypot(k[0] - HC[0], k[1] - HC[1], k[2] - HC[2]) - Math.hypot(h[0] - HC[0], h[1] - HC[1], h[2] - HC[2])); } clear[w] = c; }
  return { headWidth: 2 * hw, headHeight: hy1 - hy0, headDepth: hd1 - hd0, helmetWidth: 2 * kw, helmetTopAboveHead: ky1 - hy1, helmetDepth: kd1 - kd0, minGap: gap, linerClearance: clear };
}
