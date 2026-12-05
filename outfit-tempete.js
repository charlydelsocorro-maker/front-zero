// outfit-tempete.js — FRONT ZÉRO: TEMPÊTE, a Prestige outfit (the tier above Légendaire, sold for Éclats). Original design: a storm soldier.
// Layered plates: a brushed-steel backing (its rim shows round each plate), a storm-grey layer, a slate face inset on it, like strata; split
// plates (sternum, spine, shins) show a lit seam between their halves. A quilted insulating vest over the suit; a two-lame gorget; pauldrons of
// four lames over a lit shell, each carrying a coil (ceramic insulators, a copper winding over a glowing core, a capacitor ring, two electrode
// horns); coils along the outer vambraces; capacitor rings on the back plate and two capacitor cells at the kidneys with their insulated leads;
// tassets, knee cops with insulators, greaves with a cable channel; a closed helm (crest band, visor band with a lit slit under a brow, cheek
// guards with coils over the ears, a rebreather with two filters, a two-lame neck guard); a long scarf torn by the wind (cloth rig, 20 bones).
// No insignia, no text, no real brand.
// [v2] Bigger coils with glowing cores, ceramic insulator fins on the crest band, a quilted insulation (trousers and sleeves) with cable runs
// and straps; thick electric arcs (a saturated core, white-hot forks and filaments, flashes and a lit ring on the coil), now and then an arc
// arching from one shoulder coil to the other high over the helm; a deep storm-coloured scarf with charred edges and a lit hem.
// Animated light: the coils charge and the seams breathe (one colour per material and per lit slot). Lightning: every few seconds an arc climbs
// the horns of a shoulder coil or crackles along a forearm coil. The arcs are pooled meshes precomputed once; each soldier draws one of them
// (one extra draw call while an arc shows, none otherwise) with a material of their own that shares the outfit program: no new program, no
// light, no allocation per frame.
// Rigid pieces over joints (pauldrons, couters, knee cops) are skinned with constant weights: they turn as one piece, their layers never shear.
// Public: OUTFIT_SETS, outfitById, prepareOutfits(yieldFn), attachOutfit(soldier, id, {team, lod}), fpArms(id), outfitTriangles, outfitPartStats.
import * as THREE from 'three';
import { BONE as B, SLOT as S, BIND, T, lerp, clamp, sstep, blend2, torsoSkin, legSkin, legAnat, armAnat, ARM_ROWS, armCx, legJoin, buildSuit, buildGlove, buildBoot, buildBootDetail, buildGloveDetail, mapAt, faceTo, screw, stitchLine, buckleAt, panel, strapAlong, makeClothDef, clothSkin, defineOutfitSet, outfitMaterial, Mesher, knuckleGuard, planeMap, headSurf, HEAD_SHAPES, noseRelief } from './outfit-kit.js?v=rc10.10';
import { outHead, frameMap, ringPt, hash, pkey, breathingLight, prestigeArms, srgb, mixc, setc, tileNoise } from './outfit-prestige-lib.js?v=rc10.10';

const TAU = Math.PI * 2;
const LANGS = ['fr', 'en', 'es', 'de', 'pt', 'it'];
const lang = () => { try { return (typeof document !== 'undefined' && document.documentElement && document.documentElement.lang) || 'fr'; } catch { return 'fr'; } };
const pick = a => a[Math.max(0, LANGS.indexOf(lang()))] || a[0];
/** Names in fr, en, es, de, pt, it. The shop and the wardrobe print "<name> <colorway>": both follow the game's language. */
export const NAMES = ['TEMPÊTE', 'TEMPEST', 'TEMPESTAD', 'STURM', 'TEMPESTADE', 'TEMPESTA'];
/** Éclats, set from the measured detail (same Éclats per unit of detail as ÉCLIPSE): the same for every colourway of the set. */
export const PRICE = 4400;       // detail index 2.20 x ÉCLIPSE (2 000) at v1, kept (the owner decides; the shop caps Prestige at 2 000); v2 measures 2.29

// cloth = insulating suit, cloth2 = quilted vest and stitching, plate = slate faces, plate2 = storm-grey layers and lames, rubber = insulated cables,
// gloves and boots, metal = brushed steel (plate backings, bolts, horns), accent = copper windings, glow = coil cores, seams, rings, the helm's slit,
// visor = glazed ceramic insulators, team = the scarf and the stripes (the side's colour in team modes)
const PBR = { cloth: [.86, .05, 0, .9], cloth2: [.88, 0, 0, .85], plate: [.62, .06, 0, 0], plate2: [.36, .45, 0, 0], rubber: [.6, 0, 0, .12], metal: [.2, .95, 0, 0], accent: [.24, .95, .03, 0], glow: [.3, 0, 2.2, 0], visor: [.12, .02, .02, 0], team: [.9, 0, .03, .6] };
const CW = (id, names, pal) => ({ id, setId: 'tempete', get name() { return pick(NAMES); }, get colorway() { return pick(names); }, names: NAMES, colorways: names, rarity: 'prestige', price: { eclats: PRICE }, palette: { pbr: PBR, ...pal } });
export const OUTFIT_SETS = [
  CW('tempete-orage', ['Bleu d’orage', 'Storm Blue', 'Azul tormenta', 'Sturmblau', 'Azul tempestade', 'Blu tempesta'],
    { cloth: 0x1b1f25, cloth2: 0x323a44, plate: 0x4a5662, plate2: 0x848f99, rubber: 0x14171a, metal: 0xb0b9c1, accent: 0xd47a3c, glow: 0x3fb4ff, visor: 0xe6e8e2, team: 0x1f4a78, rim: 0x5f85ad, lift: .026, arc: 0xbfe6ff, arc2: 0x1f6bff, fpGlove: 0x1a1d21,
      pattern: { type: 5, scale: 12, strength: .14, a: 0x343b44, b: 0x15181c } }),
  CW('tempete-violet', ['Foudre violette', 'Violet Thunder', 'Trueno violeta', 'Violetter Donner', 'Trovão violeta', 'Tuono viola'],
    { cloth: 0x221e2a, cloth2: 0x3a3347, plate: 0x534b68, plate2: 0x8a83a0, rubber: 0x151318, metal: 0xb7b1c6, accent: 0xc2885a, glow: 0xb48cff, visor: 0xd9d3e0, team: 0x4b2a78, rim: 0x8f78c0, lift: .028, arc: 0xe6d6ff, arc2: 0x7a2cff, fpGlove: 0x1c1a21,
      pattern: { type: 5, scale: 12, strength: .14, a: 0x3b3546, b: 0x17141b } }),
  CW('tempete-blanc', ['Blanc incandescent', 'White-Hot', 'Blanco incandescente', 'Weißglut', 'Branco incandescente', 'Bianco incandescente'],
    { cloth: 0x1c1e21, cloth2: 0x26292d, plate: 0xc8ced3, plate2: 0x4a5157, rubber: 0x151618, metal: 0xdadee2, accent: 0xcf9452, glow: 0xffdf9a, visor: 0xf0ece2, team: 0x8a2a1e, rim: 0xa8b2ba, lift: .02, arc: 0xfff0c8, arc2: 0xff8a10, fpGlove: 0x242528,
      pattern: { type: 5, scale: 12, strength: .12, a: 0x3c4045, b: 0x17191b } }),       // [v2] white plates on a near-black base: the readability rule (mid-grey maps)
];

// ---------------------------------------------------------------- layering
const fnOf = x => (typeof x === 'function' ? x : () => x);
// outward from the surface: the steel backing (3 mm), the storm-grey layer, the slate face inset on it; each seated 0.7 mm into the one below
const HB = .003, T0 = .003, T1 = .0035, T2 = .004, SEAT = .0007, H1 = HB + T0 - SEAT, H2 = H1 + T1 - SEAT, TOP = H2 + T2;
/** A layered plate on map(u, v, h) over [u0, u1] x [lo(u), hi(u)]. o: skin, out, nu, nv, mu / mv (metres per unit of u / v), rim (steel margin, m),
 *  inset (the slate face's inset, m), dome, round, top / mid (slots), split (a lit seam of that width down the middle of the face), base (extra height). */
/** The layered plates of the LOD0 build, for the close-range rivets (filled once, by the first LOD0 build). */
const RIMS = []; let rimsDone = false;
function layered(m, map, u0, u1, lo, hi, o = {}) {
  const L = fnOf(lo), Hf = fnOf(hi), mu = o.mu ?? 1, mv = o.mv ?? 1, e0 = o.rim ?? .0032, e2 = o.inset ?? .0045, b = o.base ?? 0, rnd = o.round ?? .3, nu = o.nu, nv = o.nv;
  if (m.lod === 0 && !rimsDone && o.rivets !== false) RIMS.push({ map, u0, u1, L, Hf, mu, mv, e0, b, skin: o.skin });
  const P = h0 => (u, v, h) => map(u, v, h + h0 + b);
  if (m.keep(1)) {
    panel(m, P(HB), u0 - e0 / mu, u1 + e0 / mu, u => L(u) - e0 / mv, u => Hf(u) + e0 / mv, { t: T0, nu, nv, slot: S.METAL, skin: o.skin, out: o.out, edge: .25, round: rnd, skirt: .0008, crease: 44 });
    panel(m, P(H1), u0, u1, L, Hf, { t: T1, nu, nv, slot: o.mid ?? S.PLATE2, skin: o.skin, out: o.out, edge: .2, round: rnd, skirt: .0008, crease: 44 });
  }
  const a0 = u0 + e2 / mu, a1 = u1 - e2 / mu, tl = u => L(u) + e2 / mv, th = u => Hf(u) - e2 / mv, far = !m.keep(1);
  const face = (x0, x1, k) => panel(m, P(far ? HB : H2), x0, x1, tl, th, { t: far ? TOP - HB : T2, nu: k ? Math.max(2, Math.round((nu ?? 14) * k)) : nu, nv, slot: o.top ?? S.PLATE, skin: o.skin, out: o.out, edge: .14, round: rnd, dome: o.dome ?? .002, skirt: .0008, crease: o.crease ?? 40 });
  if (o.split && !far) {
    const g = o.split / mu / 2, c = (a0 + a1) / 2; face(a0, c - g, .5); face(c + g, a1, .5);
    panel(m, P(H2 + SEAT - .0003), c - g * 1.3, c + g * 1.3, tl, th, { t: .0008, nu: 2, nv, slot: S.GLOW, skin: o.skin, out: o.out, edge: 0, round: .1, skirt: .0003 });
  } else face(a0, a1, 0);
}
/** Height of a layered plate's domed face at (u, v) (what sits on it is seated 0.7 mm into it, never floating, never buried). */
const faceH = (u, v, u0, u1, lo, hi, dome, mu = 1, mv = 1, base = 0, e2 = .0045) => { const L = fnOf(lo)(u) + e2 / mv, Hh = fnOf(hi)(u) - e2 / mv, aa = clamp((u - u0 - e2 / mu) / (u1 - u0 - 2 * e2 / mu), 0, 1), bb = clamp((v - L) / (Hh - L), 0, 1); return TOP + base + dome * Math.sin(Math.PI * aa) * Math.sin(Math.PI * bb) - SEAT; };
/** The same three layers for an outline [[u, v], ...] laid by plate() on map(u, v, h): the steel grown by e0, the slate shrunk by e2 (in u / v units). */
const resize = (o, du, dv) => { let cu = 0, cv = 0, u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (const p of o) { cu += p[0]; cv += p[1]; u0 = Math.min(u0, p[0]); u1 = Math.max(u1, p[0]); v0 = Math.min(v0, p[1]); v1 = Math.max(v1, p[1]); } cu /= o.length; cv /= o.length; const su = 1 + 2 * du / (u1 - u0), sv = 1 + 2 * dv / (v1 - v0); return o.map(p => [cu + (p[0] - cu) * su, cv + (p[1] - cv) * sv]); };
function layeredPlate(m, outline, map, o = {}) {
  const e0u = o.e0u ?? .03, e0v = o.e0v ?? .03, e2u = o.e2u ?? .045, e2v = o.e2v ?? .045, b = o.base ?? 0, far = !m.keep(1);
  const P = h0 => (u, v, h) => map(u, v, h + h0 + b), com = { skin: o.skin, out: o.out, round: o.round ?? .4, skirt: .0008, noEdge: true };
  if (!far) { m.plate(resize(outline, e0u, e0v), P(HB), { ...com, t: T0, bevel: .0012, slot: S.METAL, inner: 1, crease: 44 }); m.plate(outline, P(H1), { ...com, t: T1, bevel: .0014, slot: o.mid ?? S.PLATE2, inner: 1, crease: 44 }); }
  m.plate(resize(outline, -e2u, -e2v), P(far ? HB : H2), { ...com, t: far ? TOP - HB : T2, bevel: .0016, slot: o.top ?? S.PLATE, inner: o.inner ?? 1, dome: o.dome ?? .002, crease: o.crease ?? 40 });
}

// ---------------------------------------------------------------- the torso: quilted vest [y, rx, rz front, rz back], a super-ellipse over the suit
const GT = [[.96, .168, .13, .126], [1.0, .166, .128, .124], [1.06, .17, .13, .126], [1.14, .176, .134, .129], [1.22, .188, .14, .134], [1.3, .198, .146, .138], [1.37, .2, .144, .136], [1.42, .186, .132, .126], [1.455, .156, .114, .108], [1.48, .124, .096, .092], [1.505, .1, .084, .082]];
const gtAt = y => { if (y <= GT[0][0]) return GT[0]; for (let i = 0; i < GT.length - 1; i++) { const a = GT[i], b = GT[i + 1]; if (y <= b[0]) { const t = (y - a[0]) / (b[0] - a[0]); return a.map((v, k) => lerp(v, b[k], t)); } } return GT[GT.length - 1]; };
/** A point on the vest: a = angle (0 front, + toward his right), y, off outward. */
const vP = (a, y, off = 0) => { const r = gtAt(y); return ringPt(a, y, r[1] + off, r[2] + off, r[3] + off, .004); };
const vMap = (u, v, h) => vP(u, v, h);
const flat = (x, y, z) => [x, 0, z - .004];
const VU = .17;       // metres per radian round the vest (insets, rims)
function vest(m) {
  const n = m.lod === 0 ? 88 : m.seg(40, 12), ys = [];
  for (let y = .96; y < 1.497; y += m.lod === 0 ? .0135 : m.lod === 1 ? .07 : .135) ys.push(y); ys.push(1.505);
  const q = j => (m.lod === 0 && j > 0 && j < ys.length - 1 ? (j % 2 ? .0022 : -.0006) : 0);
  m.grid(n, ys.length - 1, (u, v) => { const j = Math.round(v * (ys.length - 1)); return vP(u * TAU - Math.PI, ys[j], q(j)); }, { wrapU: true, slot: S.CLOTH2, skin: torsoSkin, crease: m.lod === 0 ? 60 : 180, out: flat, ao: (x, y) => .7 + .3 * sstep(.98, 1.12, y) });
}
const CHEST = { u: 1.02, lo: u => 1.262 + .012 * u * u, hi: u => 1.432 - .05 * u * u, dome: .0022 };
const LAMES_F = [[1.172, 1.242, .96], [1.085, 1.155, .9]];
const BACKP = { u: 1.0, lo: 1.205, hi: u => 1.432 - .04 * (u - Math.PI) ** 2, dome: .003 };
/** A lit band on the vest, seen in the gap between two plates. */
const seamBand = (m, a0, a1, y0, y1) => m.grid(m.seg(16, 6), 1, (u, v) => vP(lerp(a0, a1, u), lerp(y0, y1, v), .0028), { slot: S.GLOW, skin: torsoSkin, crease: 180, out: flat });
function cuirass(m) {
  // chest plate split down the sternum (a lit seam), two abdominal lames; lit bands in the gaps between them
  layered(m, vMap, -CHEST.u, CHEST.u, CHEST.lo, CHEST.hi, { skin: torsoSkin, out: flat, nu: m.seg(18, 5), nv: m.seg(8, 3), dome: CHEST.dome, mu: VU, split: .011, base: -.001 });
  for (const [lo, hi, u] of LAMES_F) layered(m, vMap, -u, u, lo, hi, { skin: torsoSkin, out: flat, nu: m.seg(16, 5), nv: m.seg(3, 2), dome: .0012, round: .4, mu: VU, top: S.PLATE2, mid: S.PLATE, base: -.001 });
  if (m.keep(1)) { seamBand(m, -.92, .92, 1.247, 1.257); seamBand(m, -.86, .86, 1.159, 1.168); }
  // back plate split down the spine, the lower back lame
  const bm = (u, v, h) => vP(u, v, h);
  layered(m, bm, Math.PI - BACKP.u, Math.PI + BACKP.u, BACKP.lo, BACKP.hi, { skin: torsoSkin, out: flat, nu: m.seg(16, 5), nv: m.seg(8, 3), dome: BACKP.dome, mu: VU, split: .011 });
  layered(m, bm, Math.PI - .92, Math.PI + .92, 1.105, 1.175, { skin: torsoSkin, out: flat, nu: m.seg(14, 5), nv: m.seg(3, 2), dome: .0015, round: .4, mu: VU, top: S.PLATE2, mid: S.PLATE });
  if (m.keep(1)) seamBand(m, Math.PI - .86, Math.PI + .86, 1.181, 1.199);
  if (m.keep(1)) m.tube([vP(Math.PI + .22, 1.11, TOP - .0012), vP(Math.PI + .22, 1.075, .0075), vP(Math.PI + .2, 1.04, .0074), [BELT.rx * .2, BELT.y + .022, BELT.rz + .006]], .0036, { slot: S.RUBBER, skin: torsoSkin, sides: 6, n: 10 });
  if (!m.keep(1)) return;
  // the charge gauge set into the left chest: a steel frame round three lit cells
  { const u = -.52, v = 1.36, [p, d] = mapAt(vMap, u, v, faceH(u, v, -CHEST.u, CHEST.u, CHEST.lo, CHEST.hi, CHEST.dome, VU, 1, -.001) + .0021), M = faceTo(p, d, [0, 1, 0]), fm = frameMap(M);
    m.box(fm(0, -.0012, 0), [.052, .0018, .028], .0008, { slot: S.METAL, skin: torsoSkin, m: null });
    for (let i = 0; i < 3; i++) m.box(fm(-.0165 + i * .0165, -.0002, 0), [.0115, .0008, .017], .0003, { slot: S.GLOW, skin: torsoSkin, m: null }); }
  // capacitor rings on the back plate, right of the spine (the scarf hangs left of them), joined by a covered bus bar
  for (const y of [1.25, 1.318, 1.386]) { const u = Math.PI - .36, [p, d] = mapAt(bm, u, y, faceH(u, y, Math.PI - BACKP.u, Math.PI + BACKP.u, BACKP.lo, BACKP.hi, BACKP.dome, VU)), M = faceTo(p, d, [0, 1, 0]);
    m.revolve([[.014, -.0006], [.0205, .0008], [.0222, .0032], [.021, .0052], [.0148, .0048]], { sides: m.seg(20, 8), slot: S.METAL, skin: torsoSkin, m: M, crease: 45 });
    m.revolve([[.0002, .0026], [.0147, .0026]], { sides: m.seg(18, 8), slot: S.GLOW, skin: torsoSkin, m: M, crease: 80 });
    if (m.keep(0)) { m.revolve([[.005, .0036], [.0098, .0042], [.0102, .0028]], { sides: 12, slot: S.VISOR, skin: torsoSkin, m: M, crease: 50 }); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .4; screw(m, xf(M, [Math.cos(a) * .0178, .0056, Math.sin(a) * .0178]), xf3(M, [0, 1, 0]), { r: .0017, h: .0009, skin: torsoSkin }); } } }
  { const u = Math.PI - .36 - .062; strapAlong(m, Array.from({ length: 6 }, (_, i) => { const y = lerp(1.24, 1.395, i / 5); return vP(u, y, faceH(u, y, Math.PI - BACKP.u, Math.PI + BACKP.u, BACKP.lo, BACKP.hi, BACKP.dome, VU) + .0015); }), .0075, .003, flat, { slot: S.RUBBER, skin: torsoSkin, n: 10 }); }
}
// ---------------------------------------------------------------- belt, capacitor cells at the kidneys, their leads
const BELT = { y: 1.0, rx: .18, rz: .143 };
function belt(m) {
  const at = (a, h = 0, dy = 0) => ringPt(a, BELT.y + dy, BELT.rx + h, BELT.rz + h, BELT.rz + h, .004, 2.2), K = m.lod === 2 ? 4 : 6;
  const SEC = m.lod === 2 ? [[0, -.5], [1, -.5], [1, .5], [0, .5], [0, -.5]] : [[0, -.5], [.75, -.5], [1, -.42], [1, .42], [.75, .5], [0, .5], [0, -.5]];
  m.grid(m.seg(40, 14), K, (u, v) => { const [hh, dd] = SEC[Math.min(Math.round(v * K), SEC.length - 1)]; return at(u * TAU - Math.PI, -.002 + hh * .0075, dd * .04); }, { wrapU: true, slot: S.RUBBER, skin: B.PEL, crease: 50, out: (x, y, z) => [x, 0, z - .004] });
  { const p0 = at(0, .0055), p1 = at(0, .0155); buckleAt(m, p0, [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], { up: [1, 0, 0], w: .048, d: .046, t: .0044, th: .0075, slot: S.METAL, skin: B.PEL }); }
  if (m.keep(1)) for (const a of [-1.3, 1.3, -2.75, 2.75]) m.grid(2, 4, (u, v) => { const ang = v * Math.PI, da = (u - .5) * .07, dy = -Math.cos(ang) * .0205; return at(a + da, .0047 + .004 * Math.sqrt(Math.sin(ang)), dy); }, { slot: S.RUBBER, skin: B.PEL, crease: 60, out: (x, y, z) => [x, 0, z - .004] });
  for (const s of [-1, 1]) cell(m, s);
}
const CELL = s => { const a = s * 2.34, p = vP(a, 1.055, 0), d = vP(a, 1.055, .02); const n = [d[0] - p[0], 0, d[2] - p[2]], l = Math.hypot(n[0], n[2]); return { c: [p[0] + n[0] / l * .026, 1.054, p[2] + n[2] / l * .026], n: [n[0] / l, 0, n[2] / l] }; };
const cellSkin = (x, y) => blend2(B.PEL, B.SPI, y, 1.03, .05);
function cell(m, s) {
  const { c, n } = CELL(s), sk = cellSkin, M = T(c[0], c[1], c[2]);
  if (!m.keep(1)) { m.revolve([[.0002, -.04], [.0136, -.036], [.0146, 0], [.0136, .036], [.0002, .04]], { sides: 6, slot: S.VISOR, skin: sk, m: M, crease: 50 }); return; }
  // ceramic body with three lit rings, copper end caps, a steel cradle on the belt
  m.revolve([[.0002, -.033], [.0128, -.033], [.0145, -.029], [.0145, .029], [.0128, .033], [.0002, .033]], { sides: m.seg(16, 8), slot: S.VISOR, skin: sk, m: M, crease: 50 });
  for (const y of [-.016, 0, .016]) m.revolve([[.0146, y - .0035], [.0153, y - .002], [.0153, y + .002], [.0146, y + .0035]], { sides: m.seg(16, 8), slot: S.GLOW, skin: sk, m: M, crease: 60 });
  for (const k of [-1, 1]) m.revolve([[.0002, k * .041], [.009, k * .04], [.0128, k * .036], [.0136, k * .031], [.0128, k * .029]], { sides: m.seg(14, 7), slot: S.ACCENT, skin: sk, m: M, crease: 45 });
  if (!m.keep(1)) return;
  for (const y of [-.022, .022]) m.tube(Array.from({ length: 9 }, (_, i) => { const a = lerp(-1.9, 1.9, i / 8), ca = Math.cos(a), sa = Math.sin(a); return [c[0] - n[0] * .0158 * ca + n[2] * .0158 * sa * s, c[1] + y, c[2] - n[2] * .0158 * ca - n[0] * .0158 * sa * s]; }), .0021, { slot: S.METAL, skin: sk, sides: 4, n: 10 });
  m.box([c[0] - n[0] * .0175, c[1], c[2] - n[2] * .0175], [.012, .06, .006], .002, { slot: S.METAL, skin: sk });
  // the lead from the top cap into the back's lower lame
  const top = [c[0], c[1] + .043, c[2]], u = s > 0 ? Math.PI - .55 : Math.PI + .55, end = vP(u, 1.14, TOP + .0012);
  m.tube([top, [top[0], top[1] + .022, top[2] + .004], [lerp(top[0], end[0], .6), lerp(top[1] + .03, end[1], .6), lerp(top[2], end[2], .6) + .008], end], .0042, { slot: S.RUBBER, skin: sk, sides: 6, n: 12 });
  if (m.keep(0)) { const q = vP(u, 1.14, TOP + .02); m.revolve([[.0002, .0034], [.0058, .003], [.0066, -.0016]], { sides: 10, slot: S.METAL, skin: sk, m: faceTo(vP(u, 1.14, TOP - .0002), [q[0] - end[0], q[1] - end[1], q[2] - end[2]]), crease: 45 }); }
}

// ---------------------------------------------------------------- the gorget (two lames), the rubber neck seal under the helm
const GL = [[1.425, 1.47, .158, .15, .132, .128], [1.462, 1.505, .138, .122, .11, .1]];
const neckSkin = (x, y) => (y > 1.56 ? blend2(B.NEC, B.HEA, y, 1.6, .03) : blend2(B.CHE, B.NEC, y, 1.51, .03));
function gorget(m) {
  const n = m.seg(36, 12), sk = (x, y) => blend2(B.CHE, B.NEC, y, 1.53, .03);
  GL.forEach(([y0, y1, r0x, r0z, r1x, r1z], k) => {
    const ring = (y, rx, rz, off) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU - Math.PI; return ringPt(a, y, rx + off, rz + off, rz * 1.04 + off, .006, 2.2); });
    const rows = [ring(y0 - .004, r0x, r0z, -.002), ring(y0, r0x, r0z, .007), ring(lerp(y0, y1, .5), lerp(r0x, r1x, .5), lerp(r0z, r1z, .5), .009), ring(y1, r1x, r1z, .006), ring(y1 + .002, r1x - .006, r1z - .006, 0)];
    m.loft(m.lod === 2 ? [rows[0], rows[2], rows[4]] : rows, { slot: k ? S.PLATE2 : S.PLATE, skin: sk, crease: m.keep(0) ? 32 : 60, out: (x, y, z) => [x, .2, z - .006], ao: .9 });
    if (m.keep(1)) m.tube(Array.from({ length: n + 1 }, (_, i) => { const a = i / n * TAU - Math.PI; return ringPt(a, y0 + .0005, r0x + .0082, r0z + .0082, r0z * 1.04 + .0082, .006, 2.2); }), .0023, { slot: S.METAL, skin: sk, sides: 4, n: n + 2, cap: false });
  });
  const nn = m.seg(18, 8), ys = m.lod === 0 ? [1.47, 1.5, 1.53, 1.555, 1.575, 1.6, 1.62] : [1.47, 1.54, 1.62];
  m.loft(ys.map(y => Array.from({ length: nn }, (_, i) => { const a = i / nn * TAU - Math.PI, t = (y - 1.47) / .15, r = lerp(.074, .05, t) * (1 + (m.lod === 0 ? .018 * Math.sin(a * 8) * Math.sin(t * 9) : 0)); return [r * Math.sin(a), y, lerp(.012, -.004, t) - r * .98 * Math.cos(a)]; })), { slot: S.RUBBER, skin: neckSkin, crease: 180, capB: true, out: (x, y, z) => [x, 0, z - .004], ao: .65 });
}

// ---------------------------------------------------------------- pauldrons (a shell lit at the gaps, four layered lames), the shoulder coils
const PR = .092;
/** The pauldron and its coil ride on the upper arm as one rigid piece (blended weights would shrink it toward the joint as the arm lifts). */
const PSK = s => s < 0 ? B.UAL : B.UAR;
/** A point on the pauldron of arm s: u round it (0 outward, + toward the back), v up (rad), h outward. */
const pc = (s, u, v, h = 0) => { const R = PR + h, c = v < 0 ? lerp(1, Math.cos(v), .25) : Math.cos(v), fl = 1 - .1 * sstep(.4, 1, v); return [s * (.2 + R * fl * Math.cos(u) * c + .004), 1.425 + R * Math.sin(v) * .96, R * 1.06 * Math.sin(u) * c]; };
/** The lames: [u half-width, lo(u), hi(u)] (rad); the top one is the cap the coil stands on. */
const PL = [[1.0, u => .44 + .04 * u * u, u => 1.13 - .24 * u * u], [1.1, () => .02, () => .34], [1.14, () => -.4, () => -.08], [1.16, () => -.82, () => -.5]];
const PGAP = [.39, -.03, -.45];
const PMU = .085, PMV = .09;
/** The coil on pauldron s: base point and axis, and its frame (Y up the axis, X toward the horns). */
const CK = 1.32;       // [v2] the coil is built at this scale in its frame (local sizes below are before scaling)
function coilFrame(s) {
  const p = pc(s, -.05, .9, 0), axis = new THREE.Vector3(s * .3, 1, -.04).normalize(), X = new THREE.Vector3(s * .62, 0, -.78);
  X.addScaledVector(axis, -X.dot(axis)).normalize(); const Z = new THREE.Vector3().crossVectors(X, axis);
  return new THREE.Matrix4().makeBasis(X.multiplyScalar(CK), axis.clone().multiplyScalar(CK), Z.multiplyScalar(CK)).setPosition(p[0], p[1], p[2]);
}
const COIL = { foot: faceH(-.05, .9, -PL[0][0], PL[0][0], PL[0][1], PL[0][2], .004, PMU, PMV) + .0035, stack: .016, h: .038, R: .0165 };       // foot: the cap's face under the coil
/** Horn k (-1, +1) at a share t of its length, in the coil's frame. */
const F0 = COIL.foot / CK;       // the cap's face, in the coil's scaled frame
const hornPt = (k, t) => [k * (.009 + .032 * t + .007 * Math.sin(t * Math.PI)), F0 + COIL.stack + COIL.h + .008 + .056 * t, .0];
function pauldrons(m) {
  for (const s of [-1, 1]) {
    const sk = PSK(s), out = (x, y, z) => [x - s * .2, y - 1.42, z], map = (u, v, h) => pc(s, u, v, h);
    // the shell under the lames (storm grey), lit along the gaps between them
    panel(m, (u, v, h) => pc(s, u, v, h - .002), -1.2, 1.2, -.88, u => 1.18 - .22 * u * u, { t: .004, nu: m.seg(11, 5), nv: m.seg(9, 4), slot: S.CLOTH2, skin: sk, out, edge: .15, round: .5, skirt: .0008, crease: 50 });
    if (m.keep(1)) for (const v of PGAP) panel(m, (u, vv, h) => pc(s, u, vv, h + .0013), -1.08, 1.08, v - .045, v + .045, { t: .0012, nu: m.seg(12, 4), nv: 1, slot: S.GLOW, skin: sk, out, edge: 0, round: .1, skirt: .0005 });
    PL.forEach(([w, lo, hi], i) => layered(m, map, -w, w, lo, hi, { skin: sk, out, nu: m.seg(11, 5), nv: m.seg(i ? 3 : 6, 2), dome: i ? .002 : .004, round: .35, mu: PMU, mv: PMV, base: .0001 }));
    // a team stripe along the lowest lame
    if (m.keep(1)) panel(m, (u, v, h) => pc(s, u, v, h + TOP + .0012 - SEAT), -.98, .98, -.69, -.63, { t: .0012, nu: m.seg(12, 4), nv: 1, slot: S.TEAM, skin: sk, out, edge: 0, round: .2, skirt: .0006 });
    coil(m, s, sk);
  }
}
function coil(m, s, sk) {
  const F = coilFrame(s), at = q => xf(F, q), f0 = F0, st = f0 + COIL.stack, h = COIL.h, R = COIL.R;
  // steel foot standing on the top lame, the ceramic insulator stack (three sheds)
  if (m.keep(1)) m.revolve([[.0002, f0 - .0026], [.025, f0 - .0026], [.0272, f0], [.0255, f0 + .0035], [.019, f0 + .0045]], { sides: m.seg(20, 8), slot: S.METAL, skin: sk, m: F, crease: 45 });
  if (m.keep(1)) m.revolve([[.0085, f0 + .004], [.0205, f0 + .005], [.021, f0 + .0066], [.0098, f0 + .0076], [.018, f0 + .0088], [.0186, f0 + .0104], [.0098, f0 + .0114], [.0158, f0 + .0126], [.0162, f0 + .014], [.0102, st + .0008]], { sides: m.seg(20, 8), slot: S.VISOR, skin: sk, m: F, crease: 50 });
  // the core (lit) and its copper winding, spaced: the light shows between the turns
  m.revolve([[.0002, st], [R - .0026, st], [R - .0026, st + h], [.0002, st + h]], { sides: m.seg(16, 8), slot: S.GLOW, skin: sk, m: F, crease: 60 });
  const turns = m.lod === 0 ? 8 : m.lod === 1 ? 5 : 0;
  if (turns) { const N = turns * (m.lod === 0 ? 12 : 6), pts = []; for (let i = 0; i <= N; i++) { const t = i / N, a = t * turns * TAU; pts.push(at([Math.cos(a) * R, st + .003 + t * (h - .006), Math.sin(a) * R])); } m.tube(pts, m.lod === 0 ? .0024 : .003, { slot: S.ACCENT, skin: sk, sides: m.lod === 0 ? 5 : 3, n: N + 1, cap: false, crease: 80, tension: .5 }); }
  else m.revolve([[.008, f0 - .002], [R + .0012, st + h * .5], [R + .0008, st + h - .003]], { sides: 6, slot: S.ACCENT, skin: sk, m: F, crease: 60 });
  if (m.keep(1)) for (const y of [st, st + h]) m.revolve([[R - .0034, y - .003], [R + .0036, y - .002], [R + .0038, y + .002], [R - .0034, y + .003]], { sides: m.seg(18, 8), slot: S.METAL, skin: sk, m: F, crease: 50 });
  // capacitor ring (a torus) over the coil, a cap, the horns rising from the ring
  { const pts = []; for (let i = 0; i <= 28; i++) { const a = i / 28 * TAU; pts.push(at([Math.cos(a) * .021, st + h + .008, Math.sin(a) * .021])); } m.tube(pts, m.lod === 0 ? .0068 : .0076, { slot: S.METAL, skin: sk, sides: m.keep(1) ? 7 : 4, n: m.seg(28, 10), cap: false, crease: 80 }); }
  if (m.keep(1)) { m.revolve([[.0002, st + h + .0028], [.011, st + h + .0034], [.0142, st + h + .001]], { sides: 14, slot: S.METAL, skin: sk, m: F, crease: 45 }); m.revolve([[.0002, st + h + .0036], [.006, st + h + .0036]], { sides: 10, slot: S.GLOW, skin: sk, m: F, crease: 80 }); }
  for (const k of [-1, 1]) {
    m.tube(Array.from({ length: 6 }, (_, i) => at(hornPt(k, i / 5))), t => .0044 - .0016 * t, { slot: S.METAL, skin: sk, sides: m.keep(0) ? 6 : 4, n: m.seg(12, 4), crease: 70 });
    if (m.keep(1)) m.ell(at(hornPt(k, 1.02)), [.0048, .0048, .0048], { slot: S.METAL, skin: sk, nu: 8, nv: 4 });
  }
}

// ---------------------------------------------------------------- arms: rerebrace with a team stripe, couter, vambrace with its coil, gauntlet
const armA = (s, u, y, h) => { const R = .072 + h; return [s * (.2 + R * Math.cos(u)), y, -R * 1.04 * Math.sin(u)]; };
const elA = (s, u, y, h) => { const R = .07 + h + .014 * Math.max(0, 1 - ((y - 1.155) / .05) ** 2) * Math.max(0, -Math.sin(u)); return [s * (.2 + R * Math.cos(u)), y, -R * 1.04 * Math.sin(u)]; };
const vbA = (s, u, y, h) => { const R = lerp(.058, .067, clamp((y - .93) / .17, 0, 1)) + h; return [s * (.2 + R * Math.cos(u)), y, -R * 1.05 * Math.sin(u)]; };
/** The couter rides on the forearm (the point of the elbow is the forearm's), one rigid piece. */
const CSK = s => s < 0 ? B.FAL : B.FAR;
/** The forearm coil of arm s: its two ends (wrist, elbow) on the axis, outward of the vambrace. */
const FAC = s => { const off = TOP + .0035 + .0105; return { a: vbA(s, 0, .962, off), b: vbA(s, 0, 1.07, off) }; };
function arms(m) {
  for (const s of [-1, 1]) {
    const U = s < 0 ? B.UAL : B.UAR, F = s < 0 ? B.FAL : B.FAR, ao = (px, py, pz) => [px - s * .2, 0, pz];
    layered(m, (u, y, h) => armA(s, u, y, h), -1.25, .7, 1.215, 1.318, { skin: U, out: ao, nu: m.seg(10, 4), nv: m.seg(5, 2), dome: .003, round: .35, mu: .075 });
    if (m.keep(1)) panel(m, (u, y, h) => armA(s, u, y, h + TOP + .0018 - SEAT), -1.05, .5, 1.262, 1.276, { t: .0012, nu: m.seg(10, 4), nv: 2, slot: S.TEAM, skin: U, out: ao, edge: 0, round: .2, skirt: .0006 });
    if (m.keep(1)) { const pts = [pc(s, .35, -.86, -.004), armA(s, .45, 1.33, .006), armA(s, .45, 1.3, TOP - .0012)]; m.tube(pts, .0034, { slot: S.RUBBER, skin: U, sides: 6, n: 8 }); }       // the coil's lead under the pauldron's rim
    // couter over the back of the elbow, a fan on the outer side
    const csk = CSK(s);
    layered(m, (u, y, h) => elA(s, u, y, h), -2.6, -.4, 1.1, 1.183, { skin: csk, out: ao, nu: m.seg(9, 4), nv: m.seg(5, 2), dome: .005, round: .5, mu: .08 });
    if (m.keep(1)) layeredPlate(m, [[-.03, -.022], [.03, -.022], [.035, 0], [0, .028], [-.035, 0]], (u, v, h) => elA(s, -.42 + u / .07, 1.142 + v, h + TOP + .003), { skin: csk, out: ao, e0u: .002, e0v: .002, e2u: .003, e2v: .003, dome: .001 });
    // vambrace: a layered shell on the outer half of the forearm (an inner shell hovered over the forearm: removed)
    layered(m, (u, y, h) => vbA(s, u, y, h), -1.45, .95, .945, 1.09, { skin: F, out: ao, nu: m.seg(10, 4), nv: m.seg(6, 2), dome: .002, round: .25, mu: .066 });
    forearmCoil(m, s, F);
    // gauntlet: insulated glove, knuckle plates
    buildGlove(m, s, { slot: S.RUBBER, slotKnuckle: S.PLATE, slotBack: S.PLATE2, slotCuff: S.RUBBER, cuff: false });
  }
}
function forearmCoil(m, s, F) {
  const { a, b } = FAC(s), ax = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...ax), D = ax.map(q => q / L), M = faceTo(a, D, [0, 0, 1]), at = q => xf(M, q);
  const r = .0078, cap = .012;
  if (!m.keep(1)) { m.revolve([[.0002, -.003], [r + .002, 0], [r + .002, L], [.0002, L + .003]], { sides: 6, slot: S.ACCENT, skin: F, m: M, crease: 60 }); return; }
  m.revolve([[.0002, cap], [r, cap], [r, L - cap], [.0002, L - cap]], { sides: m.seg(14, 7), slot: S.GLOW, skin: F, m: M, crease: 60 });
  for (const [y0, y1] of [[-.003, cap + .001], [L - cap - .001, L + .003]]) m.revolve([[.0002, y0], [.0085, y0], [.0104, y0 + .002], [.0104, y1 - .002], [.0085, y1], [.0002, y1]], { sides: m.seg(14, 7), slot: S.VISOR, skin: F, m: M, crease: 50 });
  const turns = m.lod === 0 ? 10 : m.lod === 1 ? 6 : 0;
  if (turns) { const N = turns * (m.lod === 0 ? 10 : 6), pts = []; for (let i = 0; i <= N; i++) { const t = i / N, ang = t * turns * TAU; pts.push(at([Math.cos(ang) * (r + .0017), lerp(cap + .003, L - cap - .003, t), Math.sin(ang) * (r + .0017)])); } m.tube(pts, m.lod === 0 ? .0016 : .002, { slot: S.ACCENT, skin: F, sides: m.lod === 0 ? 4 : 3, n: N + 1, cap: false, crease: 80 }); }
  // saddles to the vambrace, electrodes at both ends (the arc runs between their tips)
  if (m.keep(1)) for (const y of [cap * .5, L - cap * .5]) { const p = at([0, y, 0]), q = vbA(s, 0, p[1], TOP - SEAT); m.tube([q, [lerp(q[0], p[0], .5), p[1], lerp(q[2], p[2], .5)], p], .0036, { slot: S.METAL, skin: F, sides: 5, n: 4, flat: .55 }); }
  for (const k of [0, 1]) { const y = k ? L - .002 : .002, e = faceArc(s, k); m.tube([at([0, y, 0]), e], .0017, { slot: S.METAL, skin: F, sides: 4, n: 3 }); if (m.keep(1)) m.ell(e, [.0028, .0028, .0028], { slot: S.METAL, skin: F, nu: 8, nv: 4 }); }
}
/** Electrode tip k (0 wrist, 1 elbow) of the forearm coil of arm s: 15 mm outward of the coil's axis. */
const faceArc = (s, k) => { const { a, b } = FAC(s), p = k ? b : a; return [p[0] + s * .015, p[1] + (k ? -.004 : .004), p[2]]; };

// ---------------------------------------------------------------- legs: tassets, knees (pad, cop, insulator), greaves with a lit seam and a cable channel, boots
const GAI = [[.18, .077], [.22, .079], [.27, .08], [.32, .079], [.37, .081], [.42, .08], [.47, .079]];
const KNE = [[.445, .083], [.5, .088], [.55, .091], [.6, .095], [.645, .098]];
const rAt = (Tb, y) => { if (y <= Tb[0][0]) return Tb[0][1]; for (let i = 0; i < Tb.length - 1; i++) if (y <= Tb[i + 1][0]) return lerp(Tb[i][1], Tb[i + 1][1], (y - Tb[i][0]) / (Tb[i + 1][0] - Tb[i][0])); return Tb[Tb.length - 1][1]; };
const legAt = (s, u, y, r) => [s * .1 + r * Math.sin(u), y, .004 - r * 1.08 * Math.cos(u)];
/** The thigh under the cuisse: [y, radius over the suit's thigh and its folds]. */
const CUI = [[.65, .107], [.7, .111], [.75, .116], [.8, .12], [.84, .122], [.86, .123]];       // [v2] over the quilted trousers
/** The knee cop rides on the shin, one rigid piece, low enough that the bent thigh never reaches it. */
const KSK = s => s < 0 ? B.SHL : B.SHR;
const gvAt = (s, u, y, h) => legAt(s, u, y, rAt(GAI, y) + .0006 + h + .004 * Math.max(0, Math.cos(u)) ** 2);
function legs(m) {
  for (const s of [-1, 1]) {
    buildBoot(m, s, { slot: S.RUBBER, slotToe: S.METAL, slotRand: S.RUBBER, slotSole: S.RUBBER, slotMid: S.RUBBER, slotTongue: S.RUBBER, slotPanel: S.RUBBER });
    const SH = s < 0 ? B.SHL : B.SHR, TH = s < 0 ? B.THL : B.THR, x = s * .1, ksk = (px, py) => blend2(SH, TH, py, .515, .03), n = m.seg(18, 8), lo = (px, py, pz) => [px - x, 0, pz - .004], lo2 = (px, py, pz) => [px - x, 0, pz];
    // padded gaiter and knee pad (quilted rings)
    const gq = j => (m.lod === 0 && j % 2 ? .0026 : 0);
    const gys = m.lod === 0 ? 10 : 2, gtop = u => .47 - .075 * Math.max(0, -Math.cos(u)) ** 1.5;
    m.loft(Array.from({ length: gys + 1 }, (_, j) => Array.from({ length: n }, (_, i) => { const u = i / n * TAU, y = lerp(.285, gtop(u), j / gys); return legAt(s, u, y, rAt(GAI, y) + gq(j)); })), { slot: S.CLOTH2, skin: SH, crease: 180, out: lo, ao: .8 });
    const kv = m.lod === 0 ? 8 : 2; m.grid(m.seg(12, 5), kv, (a, b) => { const u = lerp(-1.75, 1.75, a), y = lerp(.45, .645, b), j = Math.round(b * kv); return legAt(s, u, y, rAt(KNE, y) + gq(j) + .005 * sstep(.5, .45, y)); }, { slot: S.CLOTH2, skin: ksk, crease: 180, out: lo, ao: .75 });       // the knee pad covers the front: the back of the knee folds
    // greave: layered over the front of the shin, split by a lit seam; the cable channel on its outer edge with clips
    layered(m, (u, y, h) => gvAt(s, u, y, h), -1.45, 1.45, .29, .43, { skin: SH, out: lo2, nu: m.seg(10, 4), nv: m.seg(8, 3), dome: .003, round: .28, mu: .08, split: .009 });
    m.tube(Array.from({ length: 9 }, (_, i) => gvAt(s, s * 1.62, lerp(.42, .285, i / 8), .0085)), .0052, { slot: S.RUBBER, skin: SH, sides: m.keep(1) ? 6 : 4, n: 12 });
    if (m.keep(1)) for (const y of [.33, .4]) { m.grid(m.seg(12, 5), 2, (u, v) => legAt(s, lerp(1.32, TAU - 1.32, u), y + (v - .5) * .016, rAt(GAI, y) + .0034 + .0015 * Math.sin(v * Math.PI)), { slot: S.RUBBER, skin: SH, crease: 70, out: lo });
      const p = legAt(s, s * 2.0, y, rAt(GAI, y) + .006), q = legAt(s, s * 2.0, y, rAt(GAI, y) + .02); buckleAt(m, p, [q[0] - p[0], 0, q[2] - p[2]], { up: [0, 1, 0], w: .02, d: .014, t: .0026, skin: SH, slot: S.METAL }); }
    // knee: the cop (layered), a keel, the insulator on its outer wing
    const ks = KSK(s), kr = y => rAt(KNE, y) + .0045, kc = (u, y, h) => { const R = kr(y) + h + .013 * Math.max(0, 1 - (u / 1.05) ** 2) * Math.max(0, 1 - ((y - .505) / .055) ** 2); return legAt(s, u, y, R); };
    layered(m, kc, -1.02, 1.02, .452, .558, { skin: ks, out: lo2, nu: m.seg(10, 4), nv: m.seg(7, 3), dome: .003, round: .55, mu: .095 });
    if (m.keep(1)) {
      m.tube(Array.from({ length: 7 }, (_, i) => kc(0, lerp(.462, .548, i / 6), TOP + .0028)), t => .0036 * (1 - .3 * Math.abs(t - .5) * 2), { slot: S.PLATE2, skin: ks, sides: 4, n: 10 });
      const [p, d] = mapAt(kc, s * .82, .505, faceH(s * .82, .505, -1.02, 1.02, .452, .558, .003, .095)), M = faceTo(p, d, [0, 1, 0]);
      m.revolve([[.0002, .0], [.0125, 0], [.0132, .0024], [.0072, .0036], [.0112, .0052], [.0115, .0068], [.0062, .0082], [.0002, .0084]], { sides: m.seg(14, 7), slot: S.VISOR, skin: ks, m: M, crease: 50 });
      m.revolve([[.0002, .0087], [.0036, .0087]], { sides: 8, slot: S.GLOW, skin: ks, m: M, crease: 80 });
      for (const [y, bone] of [[.652, TH]]) m.grid(m.seg(12, 5), 2, (u, v) => legAt(s, lerp(-1.6, 1.6, u), y + (v - .5) * .016, (y > .5 ? rAt(KNE, .645) : rAt(GAI, .44)) + .0026 + .0015 * Math.sin(v * Math.PI)), { slot: S.RUBBER, skin: bone, crease: 70, out: lo });
    }
    // cuisse: layered over the front and outer thigh, on the thigh alone (nothing spans the hip), a storm-grey band across it
    const cu = (u, y, h) => { const R = rAt(CUI, y) + h; return [x + R * Math.sin(u), y, .004 - R * 1.06 * Math.cos(u)]; };
    layered(m, cu, s < 0 ? -1.6 : -.7, s < 0 ? .7 : 1.6, .665, u => .805 - .02 * Math.abs(u), { skin: TH, out: lo2, nu: m.seg(12, 4), nv: m.seg(6, 3), dome: .003, round: .35, mu: .1 });
    if (m.keep(1)) { const cab = Array.from({ length: 8 }, (_, i) => cu(s * 1.78, lerp(.82, .665, i / 7), .0045)); m.tube(cab, .0042, { slot: S.RUBBER, skin: TH, sides: 6, n: 14 });       // a cable run down the outer thigh, held by two clips
      for (const y of [.78, .7]) { const p = cu(s * 1.78, y, .0045); m.revolve([[.0056, .0042], [.0066, .0025], [.0066, -.0025], [.0056, -.0042]], { sides: 8, slot: S.METAL, skin: TH, m: T(p[0], p[1], p[2]), crease: 50 }); }
      m.grid(m.seg(16, 6), 2, (u, v) => trouserPt(s, lerp(-Math.PI, Math.PI, u), .775 + (v - .5) * .016, .0085 * trOff(.775 + (v - .5) * .016, lerp(-Math.PI, Math.PI, u)) + .0033 + .0012 * Math.sin(v * Math.PI)), { slot: S.RUBBER, skin: legSkin(s), crease: 70, out: (px, py, pz) => [px - x, 0, pz] }); }       // a strap round the upper thigh
    if (m.keep(1)) panel(m, (u, y, h) => cu(u, y, h + TOP + .0012 - SEAT), s < 0 ? -1.45 : -.58, s < 0 ? .58 : 1.45, .735, .748, { t: .0012, nu: m.seg(10, 4), nv: 1, slot: S.PLATE2, skin: TH, out: lo2, edge: 0, round: .2, skirt: .0006 });
  }
}

// ---------------------------------------------------------------- [v2] quilted insulation over the suit: trousers on the thighs, sleeves on the upper arms
// Same skin functions as the suit under them (they move with it), smooth (no folds) and 8-9 mm over it; far away the suit alone.
const LEGR = [[.65, .083], [.75, .094], [.79, .098], [.85, .1], [.93, .096], [.95, .094]];
const legR = y => rAt(LEGR, y);
/** Their thickness over the suit thins toward the top (half at 0.9 m): the hip's fold stays inside the belt. */
const trOff = (y, a = Math.PI / 2) => lerp(1, .5, sstep(.77, .8, y)) * (1 - .4 * Math.max(0, Math.cos(a)) ** 2 * sstep(.7, .78, y));       // and over the hip's crease, in front
/** A point of the trousers of leg s: a (0 front, sin(a) toward +x), y, off outward. */
function trouserPt(s, a, y, off) {
  const k = sstep(.9, 1.03, y), c = s * lerp(.1, .079, k), r = legR(y) * (1 + legAnat(s, a, y)) + off, rz = r * 1.04 * (1 + .42 * k), sn = Math.sin(a), cs = Math.cos(a), p = 2 / 2.1;
  return legJoin([c + r * Math.sign(sn) * Math.abs(sn) ** p, y, (y > .6 ? .004 : 0) - rz * Math.sign(cs) * Math.abs(cs) ** p], s, c, r, sstep(.78, .85, y));
}
function trousers(m, slot) {
  if (!m.keep(1)) return;
  for (const s of [-1, 1]) {
    const n = m.seg(22, 10), ys = m.lod === 0 ? Array.from({ length: 11 }, (_, i) => lerp(.8, .655, i / 10)) : [.8, .73, .655];       // the top under the cuisse's (a thicker layer higher up meets the belly when the hip folds)
    m.loft(ys.map((y, j) => Array.from({ length: n }, (_, i) => trouserPt(s, i / n * TAU, y, (.0085 + (m.lod === 0 && j % 2 ? .0016 : 0)) * trOff(y, i / n * TAU)))), { slot, skin: legSkin(s), crease: m.lod === 0 ? 70 : 180, out: (x, y, z) => [x - s * .1, 0, z], ao: (x, y) => .72 + .28 * sstep(.66, .8, y) });
  }
}
const ARMR = y => { for (let i = 0; i < ARM_ROWS.length - 1; i++) { const a = ARM_ROWS[i], b = ARM_ROWS[i + 1]; if (y <= a[0] && y >= b[0]) return lerp(a[1], b[1], (a[0] - y) / (a[0] - b[0])); } return ARM_ROWS[ARM_ROWS.length - 1][1]; };
/** A point of the sleeve of arm s: a (0 front, sin(a) toward +x), y, off outward. */
/** The sleeve's thickness: full on the outer side, 30 % on the inner side, 45 % in front (against the chest when the arm swings in). */
const slOff = (s, a) => .3 + .7 * (.5 + .5 * s * Math.sin(a)) * (1 - .6 * Math.max(0, Math.cos(a)));
const sleevePt = (s, a, y, off) => { const r = ARMR(y) * (1 + armAnat(s, a, y)) + off, sn = Math.sin(a), cs = Math.cos(a), p = 2 / 2.05; return [armCx(s, y) + r * Math.sign(sn) * Math.abs(sn) ** p, y, -r * 1.03 * Math.sign(cs) * Math.abs(cs) ** p]; };
function sleeves(m, slot) {
  if (!m.keep(1)) return;
  for (const s of [-1, 1]) {
    const n = m.seg(18, 8), ys = m.lod === 0 ? Array.from({ length: 9 }, (_, i) => lerp(1.27, 1.205, i / 8)) : [1.27, 1.205];
    m.loft(ys.map((y, j) => Array.from({ length: n }, (_, i) => sleevePt(s, i / n * TAU, y, (.0075 + (m.lod === 0 && j % 2 ? .0014 : 0)) * slOff(s, i / n * TAU)))), { slot, skin: s < 0 ? B.UAL : B.UAR, crease: m.lod === 0 ? 70 : 180, out: (x, y, z) => [x - s * .2, 0, z], ao: .8 });
  }
}
/** Close range: the trousers' and sleeves' panel seams (stitched) and their quilting lines. */
function insulationSeams(m) {
  for (const s of [-1, 1]) {
    for (const a of [0, s * 1.2, s * 2.4, Math.PI]) stitchLine(m, Array.from({ length: 10 }, (_, i) => { const y = lerp(.79, .665, i / 9); return trouserPt(s, a, y, .0098 * trOff(y, a)); }), { skin: legSkin(s), n: 30, slot: S.CLOTH2 });
    for (const a of [s * 1.57, -s * 1.57]) stitchLine(m, Array.from({ length: 6 }, (_, i) => sleevePt(s, a, lerp(1.262, 1.215, i / 5), .0086 * slOff(s, a))), { skin: s < 0 ? B.UAL : B.UAR, n: 16, slot: S.CLOTH2 });
  }
}

// ---------------------------------------------------------------- the helm: shell, crest band, brow, visor band with the lit slit, cheek guards and ear coils,
// the rebreather and its filters, the neck guard. Built on the broad head (no lips, the nose taken off): 1.3 - 1.8 cm over it (the helmet rule: 1.5 - 2.5 cm).
const H = B.HEA;
const HS_SHAPE = { ...HEAD_SHAPES[1], lip: 0, cheek: .007 };
const hOff = (lon, lat) => .0152 + .0012 * sstep(.5, 1.45, lat) - .0018 * sstep(1.6, 1.1, Math.abs(lon)) * sstep(.42, .22, lat);
const hp = (lon, lat, off = 0) => { const p = headSurf(lon, lat, hOff(lon, lat) + off, HS_SHAPE); p[2] += noseRelief(lon, lat, HS_SHAPE) * Math.cos(lon) * Math.cos(lat); return p; };
const hLo = lon => { const al = Math.abs(lon); return lerp(-1.0, -.8, sstep(.4, 1.2, al)) + .06 * sstep(1.8, 2.6, al); };       // under the chin, high over the sides of the neck, the nape
const HU = .09;       // metres per radian over the head
const VIS = { lon: 1.12, lo: -.05, hi: lon => .26 - .05 * (lon / 1.12) ** 2 };
const RB = { lon: .86, lo: lon => -.98 + .14 * (lon / .86) ** 2, hi: lon => -.14 - .1 * (lon / .86) ** 2, dome: .004 };
function helm(m) {
  const nu = m.lod === 0 ? 64 : m.seg(36, 12), nv = m.lod === 0 ? 22 : m.seg(14, 5);
  m.ell([0, 1.665, -.012], [.074, .1, .094], { slot: S.CLOTH, skin: H, nu: 12, nv: 7, ao: .35 });       // padding: nothing shows through the slit
  m.grid(nu, nv, (u, v) => { const lon = u * TAU - Math.PI; return hp(lon, lerp(hLo(lon), 1.5707, v ** .9)); }, { wrapU: true, capB: true, slot: S.PLATE, skin: H, crease: 180, out: outHead, ao: (x, y) => .66 + .34 * sstep(1.58, 1.72, y) });
  m.tube(Array.from({ length: 49 }, (_, i) => { const lon = i / 48 * TAU - Math.PI; return hp(lon, hLo(lon) + .012, -.0008); }), .0034, { slot: S.METAL, skin: H, sides: m.keep(1) ? 5 : 3, n: m.seg(56, 16), cap: false, crease: 80 });
  const hm = (u, v, h) => hp(u, v, h);
  // crest band from the brow over the crown to the nape, steel edges
  { const path = k => { const pts = []; for (let i = 0; i <= 16; i++) { const t = i / 16, th = lerp(.34, Math.PI + .85, t), lon = th <= Math.PI / 2 ? k : Math.PI - k, lat = th <= Math.PI / 2 ? th : Math.PI - th; pts.push(hp(lon, lat, .0022)); } return pts; };
    strapAlong(m, path(0), .019, .0044, outHead, { slot: S.PLATE2, skin: H, n: m.seg(30, 10) });
    if (m.keep(1)) for (const k of [-.11, .11]) m.tube(path(k), .0017, { slot: S.METAL, skin: H, sides: 4, n: 32, crease: 70 });
    // insulator fins standing on the band, from the brow over the crown
    if (m.keep(1)) for (let i = 0; i < 6; i++) { const th = lerp(.72, 2.35, i / 5), lon = th <= Math.PI / 2 ? 0 : Math.PI, lat = th <= Math.PI / 2 ? th : Math.PI - th, th2 = th + .02, lon2 = th2 <= Math.PI / 2 ? 0 : Math.PI, lat2 = th2 <= Math.PI / 2 ? th2 : Math.PI - th2, c = hp(lon, lat, .0044 - .0062), d = hp(lon2, lat2, .0044 - .0062), M = faceTo(c, [d[0] - c[0], d[1] - c[1], d[2] - c[2]], hp(lon, lat, .1).map((v, k) => v - c[k]));
      m.revolve([[.0002, -.0011], [.0088, -.0011], [.0094, 0], [.0088, .0011], [.0002, .0011]], { sides: m.seg(16, 8), slot: S.VISOR, skin: H, m: M, crease: 50 }); } }
  // the brow over the visor band
  m.tube(Array.from({ length: 17 }, (_, i) => { const lon = lerp(-VIS.lon - .05, VIS.lon + .05, i / 16); return hp(lon, VIS.hi(lon) + .035, .0018); }), t => .0042 * (1 - .35 * Math.abs(t - .5) * 2), { slot: S.PLATE, skin: H, sides: m.keep(1) ? 6 : 4, n: 24 });
  // visor band (steel and storm grey), the slit lit from inside between two steel lips
  layered(m, hm, -VIS.lon, VIS.lon, VIS.lo, VIS.hi, { skin: H, out: outHead, nu: m.seg(18, 6), nv: m.seg(4, 2), dome: .0012, round: .4, mu: HU, mv: HU, top: S.PLATE2, mid: S.PLATE2, base: -.0012, rim: .003, inset: .003 });
  { const sl = (u, v, h) => hp(u, v, h + TOP - .0012 - SEAT);
    panel(m, sl, -.95, .95, .06, .135, { t: .0013, nu: m.seg(14, 5), nv: 2, slot: S.GLOW, skin: H, out: outHead, edge: 0, round: .5, skirt: .0006 });
    if (m.keep(1)) for (const [lat, r] of [[.148, .0024], [.047, .0019]]) m.tube(Array.from({ length: 15 }, (_, i) => sl(lerp(-1.0, 1.0, i / 14), lat, r * .8)), r, { slot: S.METAL, skin: H, sides: 4, n: 20, cap: true }); }
  // the rebreather: one storm-grey plate over mouth and jaw, its grille slots, two short filters on the shell beside it
  const RT = .0048;
  panel(m, (u, v, h) => hp(u, v, h + .0006), -RB.lon, RB.lon, RB.lo, RB.hi, { t: RT, nu: m.seg(14, 5), nv: m.seg(8, 3), slot: S.PLATE2, skin: H, out: outHead, edge: .12, round: .45, dome: RB.dome, skirt: .0008, crease: 40 });
  const rbH = (lon, lat) => { const aa = clamp((lon + RB.lon) / (2 * RB.lon), 0, 1), bb = clamp((lat - RB.lo(lon)) / (RB.hi(lon) - RB.lo(lon)), 0, 1); return .0006 + RT + RB.dome * Math.sin(Math.PI * aa) * Math.sin(Math.PI * bb) - SEAT; };
  if (m.keep(1)) for (let i = 0; i < 4; i++) { const v = lerp(-.74, -.44, i / 3), w = .27 - .035 * Math.abs(i - 1.5); m.plate([[-w, v - .022], [w, v - .022], [w, v + .022], [-w, v + .022]], (uu, vv, h) => hp(uu, vv, h + rbH(uu, vv)), { t: .0014, bevel: .0005, slot: S.RUBBER, skin: H, round: 0, inner: 0, out: outHead, skirt: .0005 }); }
  if (m.keep(1)) m.tube(Array.from({ length: 21 }, (_, i) => { const t = i / 20, lon = lerp(-RB.lon + .04, RB.lon - .04, t); return hp(lon, RB.hi(lon) - .012, rbH(lon, RB.hi(lon) - .012) + .0006); }), .0016, { slot: S.METAL, skin: H, sides: 4, n: 26, cap: true });
  for (const s of [-1, 1]) {
    const lon = s * .98, lat = -.56, p = hp(lon, lat, -.0004), q = hp(lon, lat, .01), n = [q[0] - p[0], q[1] - p[1] - .004, q[2] - p[2]], M = faceTo(p, n, [0, 1, 0]);
    m.revolve([[.0002, -.002], [.0118, -.002], [.0126, .002], [.0126, .0075], [.0118, .0095], [.0098, .0102]], { sides: m.seg(16, 8), slot: S.PLATE2, skin: H, m: M, crease: 45 });
    m.revolve([[.0108, .0102], [.0114, .0112], [.0104, .0122], [.0002, .0122]], { sides: m.seg(16, 8), slot: S.METAL, skin: H, m: M, crease: 45 });
    if (m.keep(1)) m.revolve([[.0127, .003], [.0134, .0044], [.0127, .0058]], { sides: 16, slot: S.VISOR, skin: H, m: M, crease: 50 });
    if (m.keep(0)) for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; m.box(xf(M, [Math.cos(a) * .006, .0126, Math.sin(a) * .006]), [.0022, .0009, .0022], .0003, { slot: S.RUBBER, skin: H }); }
    // ear coil, flush on the shell: a ceramic disc, a copper spiral on it, a lit centre
    const ep = hp(s * 1.6, -.1, -.0004), eq = hp(s * 1.6, -.1, .01), EM = faceTo(ep, [eq[0] - ep[0], eq[1] - ep[1], eq[2] - ep[2]], [0, 1, 0]);
    m.revolve([[.0002, -.0006], [.0195, -.0006], [.0202, .0008], [.017, .0018], [.0002, .002]], { sides: m.seg(18, 8), slot: S.VISOR, skin: H, m: EM, crease: 50 });
    m.revolve([[.0002, .0023], [.0058, .0023]], { sides: 10, slot: S.GLOW, skin: H, m: EM, crease: 80 });
    if (m.keep(1)) { const pts = []; for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU * 2.2; pts.push(xf(EM, [Math.cos(a) * (.0072 + i * .00026), .0024 - i * .00003, Math.sin(a) * (.0072 + i * .00026)])); } m.tube(pts, .001, { slot: S.ACCENT, skin: H, sides: 4, n: 60, cap: true, crease: 80 }); }
  }
  // the neck guard: two storm-grey lames over the nape, the lower one flaring a little
  for (const [lo, hi, fl] of [[-.58, -.36, 0], [-.79, -.6, .003]]) panel(m, (u, v, h) => hp(u, v, h + .0004 + fl * sstep(hi, lo, v)), Math.PI - 1.25, Math.PI + 1.25, lo, hi, { t: .0045, nu: m.seg(12, 5), nv: m.seg(3, 2), slot: S.PLATE2, skin: H, out: outHead, edge: .12, round: .4, dome: .0012, skirt: .0008, crease: 40 });
  if (m.keep(1)) m.tube(Array.from({ length: 17 }, (_, i) => hp(lerp(Math.PI - 1.15, Math.PI + 1.15, i / 16), -.47, .0034)), .0013, { slot: S.TEAM, skin: H, sides: 4, n: 24, cap: true });
}
const xf = (M, q) => { const e = M.elements; return [e[0] * q[0] + e[4] * q[1] + e[8] * q[2] + e[12], e[1] * q[0] + e[5] * q[1] + e[9] * q[2] + e[13], e[2] * q[0] + e[6] * q[1] + e[10] * q[2] + e[14]]; };
const xf3 = (M, d) => { const e = M.elements; return [e[0] * d[0] + e[4] * d[1] + e[8] * d[2], e[1] * d[0] + e[5] * d[1] + e[9] * d[2], e[2] * d[0] + e[6] * d[1] + e[10] * d[2]]; };

// ---------------------------------------------------------------- the scarf: a cowl round the neck, a knot at the back, two long torn tails
const SC = 4, SR = 5, SCY = 1.462, SCZ = .168, SCX = -.055;
const scNode = (c, r) => [SCX + lerp(-.112, .112, c / (SC - 1)) * (1 + .12 * r / SR) - .004 * r, SCY - r * .15, SCZ + .006 * Math.min(r, 1) + .002 * r];
const SCARF = makeClothDef(Array.from({ length: SR + 1 }, (_, r) => Array.from({ length: SC }, (_, c) => scNode(c, r))));
const scSkin = (col, row) => clothSkin(SCARF, col, row);
/** Length of tail t at column `col` (rows): a ragged end, the second tail shorter. */
const tailLen = (t, col) => SR * (t ? .84 : 1) - .3 * Math.abs(Math.sin(col * 6.1 + t * 2)) - .3 * hash(Math.floor(col * 7), 31 + t) * sstep(.2, .6, Math.abs(Math.sin(col * 11.3)));
/** The two tails are one sheet down to row SPLIT, then part (their inner edges draw apart): they cannot cross where they are joined. */
const SPLIT = 3.2, gapAt = row => .5 * sstep(SPLIT, 3.9, row);
/** Column of tail t at a share w across it (0 its outer edge, 1 its inner edge) at a row. */
const tailCol = (t, w, row) => { const inner = 1.5 + (t ? 1 : -1) * gapAt(row), outer = t ? 3 : 0; return lerp(outer, inner, w); };
/** A point of tail t (share w across, row), its folds included, side +-1 (the two faces). */
function tailPt(m, t, w, row, side) {
  const col = tailCol(t, w, row), p = scNode(col, row), x = t ? 1 - w * .5 : w * .5, wv = m.lod === 2 ? 0 : (.009 * Math.sin(x * Math.PI * 2.5 + row * 1.3) + .0025 * Math.sin(x * Math.PI * 7 - row * 2.6)) * Math.min(1, row * 1.3);
  return [p[0], p[1], p[2] + side * .0011 + wv];
}
function scarfTail(m, t, side) {
  const nu = m.lod === 0 ? 7 : m.seg(4, 2), nv = m.seg(20, 4), V = [], F = [], FC = [], nd = new Map();
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const w = i / nu, len = tailLen(t, tailCol(t, w, SR)), row = len * j / nv, q = tailPt(m, t, w, row, side); V.push(q); nd.set(pkey(...q), [tailCol(t, w, row), row]);
  }
  // one small tear near the end of each tail (never on its edges)
  const hi0 = Math.round(nu * .45), hj0 = Math.round(nv * .82);
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    if (m.lod === 0 && i === hi0 && j === hj0) continue;
    const a = i + j * (nu + 1), b = a + 1, c = a + nu + 1, d = c + 1; (j >= nv - (m.lod === 2 ? 1 : 2) ? FC : F).push(a, b, c, b, d, c);       // the last rows: the charred, torn end
  }
  const skin = (x, y, z) => { const k = nd.get(pkey(x, y, z)); return k ? scSkin(k[0], k[1]) : [B.CHE, 1]; }, ao = (x, y, z) => { const k = nd.get(pkey(x, y, z)); return (k ? 1 - .42 * k[1] / SR : 1) * (side > 0 ? 1 : .55); };
  m.surf(V, F, { slot: S.TEAM, crease: 180, ao, skin, out: () => [0, 0, side] });
  m.surf(V, FC, { slot: S.CLOTH, crease: 180, ao, skin, out: () => [0, 0, side] });
}
function scarf(m) {
  // the cowl round the neck over the gorget's top edge, lower in front
  const n = m.seg(22, 9), ring = (y, rx, rz, w) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU - Math.PI, f = 1 + (m.lod === 2 ? 0 : w * Math.sin(a * 5 + y * 50) + w * .6 * Math.sin(a * 9 - y * 31)); return [rx * f * Math.sin(a), y + .003 * Math.sin(a * 3) - .016 * Math.max(0, Math.cos(a)) ** 2, .006 - rz * f * Math.cos(a)]; });
  m.loft([ring(1.496, .126, .114, 0), ring(1.51, .126, .114, .035), ring(1.527, .118, .106, .045), ring(1.543, .104, .094, .035), ring(1.553, .093, .085, .015)], { slot: S.TEAM, skin: neckSkin, crease: 180, out: (x, y, z) => [x, 0, z - .006], ao: .85 });
  // the knot at the back, left of the spine, the tails from under it
  m.ell([SCX, 1.508, .1375], [.032, .023, .019], { slot: S.TEAM, skin: B.CHE, nu: 10, nv: 6 });
  if (m.keep(1)) m.ell([SCX + .02, 1.49, .143], [.02, .015, .013], { slot: S.TEAM, skin: B.CHE, nu: 8, nv: 5 });
  m.grid(m.seg(4, 2), m.seg(4, 2), (u, v) => { const x = SCX + (u - .5) * .2 * lerp(.6, 1, v), y = lerp(1.5, SCY + .004, v), z = lerp(.145, SCZ + .002, v); return [x, y, z + .004 * Math.sin(u * Math.PI)]; }, { slot: S.TEAM, skin: (x, y) => (y < SCY + .01 ? scSkin(clamp((x - SCX + .112) / .224 * 3, 0, 3), 0) : [B.CHE, 1]), crease: 180, out: () => [0, .3, 1], ao: .9 });
  for (const t of [0, 1]) { scarfTail(m, t, 1); if (m.keep(1)) scarfTail(m, t, -1); }
  // a faintly lit hem above the charred end, on both faces, following the torn edge; frayed, charred threads at the end
  if (m.keep(1)) for (const t of [0, 1]) for (const side of [1, -1]) {
    const pts = [], rows = []; for (let i = 0; i <= 8; i++) { const w = lerp(.05, .95, i / 8), r0 = tailLen(t, tailCol(t, w, SR)) * (1 - 2.4 / 20) - .06, q = tailPt(m, t, w, r0, side); pts.push([q[0], q[1], q[2] + side * .0026]); rows.push(r0); }
    m.tube(pts, .0012, { slot: S.GLOW, sides: 3, n: 16, cap: true, crease: 80, skin: (x, y) => { const r0 = (SCY - y) / .15; return scSkin(clamp(((x + .004 * r0 - SCX) / (1 + .12 * r0 / SR) + .112) / .224 * 3, 0, 3), clamp(r0, 0, SR)); } });
  }
  if (m.keep(0)) for (const t of [0, 1]) for (let i = 0; i < 24; i++) {
    const w = (i + .5) / 24, col = tailCol(t, w, SR), len = tailLen(t, col), p = tailPt(m, t, w, len - .03, 1), q = scNode(col, len + .18 + .16 * hash(i, t * 10 + 3));
    m.tube([[p[0], p[1], p[2]], [q[0] + (hash(i, 77 + t) - .5) * .014, q[1], p[2] + .003]], .0009, { slot: i % 3 ? S.CLOTH : S.TEAM, sides: 3, n: 3, skin: () => scSkin(col, len) });
  }
}

// ---------------------------------------------------------------- close range: rivets, stitching, bolts, laces, clips
/** Rivets along the steel rim of a layered plate, top and bottom edges, every 2.6 cm, clear of the corners. */
function rimRivets(m, r) {
  const W = (r.u1 - r.u0) * r.mu, n = Math.max(1, Math.floor((W - .05) / .026)), h = HB + r.b + T0 * .4;
  for (const top of [0, 1]) for (let i = 0; i <= n; i++) {
    const u = n ? lerp(r.u0 + .022 / r.mu, r.u1 - .022 / r.mu, i / n) : (r.u0 + r.u1) / 2, v = top ? r.Hf(u) + r.e0 * .5 / r.mv : r.L(u) - r.e0 * .5 / r.mv, [p, d] = mapAt(r.map, u, v, h);
    screw(m, p, d, { r: .0021, h: .0011, skin: r.skin });
  }
}
function detail(m) {
  rimsDone = true; for (const r of RIMS) rimRivets(m, r);
  // stitching along the vest's quilted ribs, on the flanks
  for (const s of [-1, 1]) for (let y = .987; y < 1.4; y += .027) stitchLine(m, Array.from({ length: 8 }, (_, i) => vP(s * lerp(1.12, 2.08, i / 7), y, .0017)), { skin: torsoSkin, n: 18, slot: S.CLOTH2 });
  // screws on the coils' capacitor rings and the forearm coils' saddles, ties on the kidney cells' leads
  for (const s of [-1, 1]) { const F = coilFrame(s); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .5; screw(m, xf(F, [Math.cos(a) * .021, F0 + COIL.stack + COIL.h + .008 + .0068 / CK, Math.sin(a) * .021]), xf3(F, [0, 1, 0]), { r: .002, h: .001, skin: PSK(s) }); } }
  for (const s of [-1, 1]) { const { c } = CELL(s); for (const t of [.25, .55]) { const top = [c[0], c[1] + .043, c[2]], p = [top[0], top[1] + .022 * t * 2, top[2] + .004 * t]; m.revolve([[.0048, .0025], [.0055, .0012], [.0055, -.0012], [.0048, -.0025]], { sides: 8, slot: S.RUBBER, skin: cellSkin, m: T(p[0], p[1], p[2]), crease: 50 }); } }
  const riv = (p, d, sk) => screw(m, p, d, { r: .0026, h: .0013, skin: sk }), RIM = HB + T0 - SEAT;
  for (const s of [-1, 1]) {
    buildBootDetail(m, s, { slotLace: S.RUBBER });
    buildGloveDetail(m, s, { guard: true, slotPalm: S.RUBBER });
    const F = coilFrame(s); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .3; screw(m, xf(F, [Math.cos(a) * .0232, F0 + .0036, Math.sin(a) * .0232]), xf3(F, [0, 1, 0]), { r: .0024, h: .0012, skin: PSK(s) }); }
    for (const y of [.315, .38]) { const p = gvAt(s, s * 1.62, y, .0085); m.revolve([[.0058, .004], [.0068, .0025], [.0068, -.0025], [.0058, -.004]], { sides: 8, slot: S.METAL, skin: s < 0 ? B.SHL : B.SHR, m: T(p[0], p[1], p[2]), crease: 50 }); }
  }
}
const DETAIL_PARTS = [detail, insulationSeams];

// ---------------------------------------------------------------- assembly
const NAMES_P = ['suit', 'legs', 'vest', 'cuirass', 'belt', 'gorget', 'pauldrons', 'arms', 'helm', 'scarf', 'insulation'];
const PARTS = [m => buildSuit(m, { slot: S.CLOTH, slotLegs: S.CLOTH, folds: .35, blouse: false }), legs, vest, cuirass, belt, gorget, pauldrons, arms, helm, scarf, m => { trousers(m, S.CLOTH2); sleeves(m, S.CLOTH2); }];
const SET = defineOutfitSet(OUTFIT_SETS, PARTS, DETAIL_PARTS, SCARF, NAMES_P);
export const { outfitById, outfitTriangles, outfitDetailTriangles, outfitPartStats } = SET;
/** Builds the set in small steps, then the pooled arcs (one more step): nothing heavy is left for the first soldier dressed in a match. */
export async function prepareOutfits(yieldFn) { const a = await SET.prepareOutfits(yieldFn); if (!ARCS) { arcGen = arcGen || arcSteps(); for (;;) { if (yieldFn) await yieldFn(); if (arcGen.next().done) break; } } return a; }
/** Build steps for the test tools (interpenetration check): the same lists the set is built from. */
export const TOOLING = { parts: PARTS, detailParts: DETAIL_PARTS, names: NAMES_P };

// ---------------------------------------------------------------- lightning: arcs precomputed once, drawn one at a time per soldier
// Sites: 0/1 the left / right shoulder coil (the arc climbs the horns: 4 heights x 2 shapes), 2/3 the left / right forearm coil (3 shapes).
let ARCS = null;
function arcPath(A, Bp, up, seed, bulge, jit, n = 8) {
  const d = [Bp[0] - A[0], Bp[1] - A[1], Bp[2] - A[2]], L = Math.hypot(...d) || 1, D = d.map(q => q / L), u = new THREE.Vector3(...up), dv = new THREE.Vector3(...D);
  u.addScaledVector(dv, -u.dot(dv)).normalize(); const w = new THREE.Vector3().crossVectors(dv, u), pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, e = Math.sin(Math.PI * t), j1 = i === 0 || i === n ? 0 : (hash(seed, i) - .5) * 2 * jit * Math.sqrt(e), j2 = i === 0 || i === n ? 0 : (hash(seed + 17, i) - .5) * 2 * jit * .7 * Math.sqrt(e);
    pts.push([A[0] + d[0] * t + u.x * (bulge * e + j1) + w.x * j2, A[1] + d[1] * t + u.y * (bulge * e + j1) + w.y * j2, A[2] + d[2] * t + u.z * (bulge * e + j1) + w.z * j2]);
  }
  return pts;
}
/** [v2] A bolt: a thick saturated core (accent slot), two or three jagged white-hot forks, white-hot filaments crackling round it (w scales the widths). */
function arcBolt(m, pts, skin, seed, w = 1, aura = true) {
  const n = pts.length;
  m.tube(pts, t => (.0036 + .0042 * Math.sin(Math.PI * t)) * w, { slot: S.ACCENT, skin, sides: 6, n: n * 2, tension: 0, crease: 70, cap: true });
  const nb = 2 + (hash(seed, 98) > .5 ? 1 : 0);
  for (let b = 0; b < nb; b++) {
    const k = 1 + Math.floor(hash(seed, 99 + b) * (n - 3)), p = pts[k], q = pts[k + 1], d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], L = Math.hypot(...d) || 1, br = [p];
    let c = p; for (let i = 1; i <= 3; i++) { const j = (hash(seed + b * 7, i) - .5) * .9; c = [c[0] + d[0] / L * .011 + (hash(seed + b, i * 3) - .5) * .014, c[1] + d[1] / L * .011 + .006 + j * .006, c[2] + d[2] / L * .011 + (hash(seed + b, i * 3 + 1) - .5) * .014]; br.push(c); }
    m.tube(br, t => .0025 * w * (1 - .7 * t), { slot: S.GLOW, skin, sides: 4, n: 8, tension: 0, crease: 70, cap: true });
  }
  if (aura) for (let a = 0; a < 2; a++) {
    const off = pts.map((p, i) => { const e = Math.sin(Math.PI * i / (n - 1)); return [p[0] + (hash(seed + 31 * a, i) - .5) * .022 * e, p[1] + (hash(seed + 41 * a, i) - .5) * .022 * e, p[2] + (hash(seed + 51 * a, i) - .5) * .022 * e]; });
    m.tube(off, .0016 * w, { slot: S.GLOW, skin, sides: 4, n: n * 2, tension: 0, crease: 70, cap: true });
  }
}
/** The flash where an arc touches: a bright bead, and a halo ring round the coil it leaves. */
const flashAt = (m, p, skin, r = .0074) => m.ell(p, [r, r, r], { slot: S.GLOW, skin, nu: 7, nv: 4 });
function ringFlash(m, M, y, R, r, skin) { const pts = []; for (let i = 0; i <= 16; i++) { const a = i / 16 * TAU; pts.push(xf(M, [Math.cos(a) * R, y, Math.sin(a) * R])); } m.tube(pts, r, { slot: S.ACCENT, skin, sides: 4, n: 18, cap: false, crease: 80 }); }
/** The pool, built in steps (one per site: a few ms each) so that preparing it never holds a frame; buildArcs() finishes it at once if needed. */
let arcGen = null;
function buildArcs() { if (!ARCS) { arcGen = arcGen || arcSteps(); while (!arcGen.next().done); } return ARCS; }
function* arcSteps() {
  const m = new Mesher(0), sites = [], ranges = [], mark = () => m.I.length, done = (i0, views) => { ranges.push([i0, m.I.length - i0]); views.push(ranges.length - 1); };
  const ringY = F0 + COIL.stack + COIL.h + .008;
  // sites 0 / 1: the shoulder coils, the arc climbing the horns (4 heights x 2 shapes), the capacitor ring flashing
  for (const s of [-1, 1]) {
    const F = coilFrame(s), sk = PSK(s), up = xf3(F, [0, 1, 0]), views = [];
    for (let h = 0; h < 4; h++) for (let v = 0; v < 2; v++) {
      const t = .18 + h * .26, i0 = mark(), A = xf(F, hornPt(-1, t)), Bq = xf(F, hornPt(1, t));
      arcBolt(m, arcPath(A, Bq, up, 11 + s * 50 + h * 7 + v * 3, .011 + .004 * h, .007, 8), sk, 3 + h * 5 + v);
      flashAt(m, A, sk); flashAt(m, Bq, sk); ringFlash(m, F, ringY, .021, .0088, sk); done(i0, views);
      if (h % 2) yield;
    }
    sites.push(views);
  }
  // sites 2 / 3: along the forearm coils, the coil ringed with light
  for (const s of [-1, 1]) {
    const F = s < 0 ? B.FAL : B.FAR, a = faceArc(s, 0), b = faceArc(s, 1), views = [], c = FAC(s), ax = [c.b[0] - c.a[0], c.b[1] - c.a[1], c.b[2] - c.a[2]], M = faceTo(c.a, ax, [0, 0, 1]), L = Math.hypot(...ax);
    for (let v = 0; v < 3; v++) { const i0 = mark(); arcBolt(m, arcPath(a, b, [s, 0, 0], 201 + s * 40 + v * 13, .009, .007, 10), F, 40 + v); flashAt(m, a, F, .006); flashAt(m, b, F, .006); ringFlash(m, M, L * .5, .0135, .0032, F); done(i0, views); }
    sites.push(views); yield;
  }
  // site 4: now and then, an arc from one shoulder coil to the other, arching high behind the neck
  { const FL = coilFrame(-1), FR = coilFrame(1), A = xf(FL, hornPt(-1, 1)), Bq = xf(FR, hornPt(1, 1)), views = [], sk = x => (x < 0 ? blend2(B.UAL, B.CHE, x, -.16, .06) : blend2(B.CHE, B.UAR, x, .16, .06));
    for (let v = 0; v < 3; v++) { const i0 = mark(); arcBolt(m, arcPath(A, Bq, [0, 1, .45], 600 + v * 17, .34, .02, 16), sk, 90 + v, 1.2); flashAt(m, A, sk); flashAt(m, Bq, sk); ringFlash(m, FL, ringY, .021, .0088, sk); ringFlash(m, FR, ringY, .021, .0088, sk); done(i0, views); }
    sites.push(views); }
  yield;
  const g = m.toGeometry(), geos = ranges.map(([i0, n]) => { const v = new THREE.BufferGeometry(); for (const k in g.attributes) v.setAttribute(k, g.attributes[k]); v.setIndex(g.index); v.setDrawRange(i0, n); v.boundingSphere = g.boundingSphere; v.boundingBox = g.boundingBox; return v; });
  ARCS = { sites, geos, tris: g.index.count / 3 };
}
/** Test tools: the pooled arc geometries and which of them each site uses. */
export const ARC_TOOL = { geos: () => buildArcs().geos, sites: () => buildArcs().sites, tris: () => buildArcs().tris };
/** The arcs' own material per colourway: a pale core (glow slot), a saturated aura and flashes (accent slot), a bright rim (the outfit program, its uniforms only). */
const arcMats = new Map();
function arcMaterial(def) {
  let e = arcMats.get(def.id); if (e) return e.mat;
  const c = def.palette.arc ?? def.palette.glow, c2 = def.palette.arc2 ?? c, pal = { cloth: c2, cloth2: c2, plate: c2, plate2: c2, rubber: c2, metal: c2, accent: c2, glow: c, visor: c2, team: c2, rim: c2, lift: .2, pbr: { glow: [.2, 0, 2.4, 0], accent: [.3, 0, 1.45, 0] } };
  const mat = outfitMaterial(def.id + '~arc', pal, -1), U = mat.userData.fit.uFitCol.value;
  e = { mat, col: U[S.GLOW], base: U[S.GLOW].clone(), col2: U[S.ACCENT], base2: U[S.ACCENT].clone() }; arcMats.set(def.id, e); return mat;
}
let flickT = -1;
function flicker() {       // one colour per arc material and lit slot, at most every 33 ms
  const t = typeof performance !== 'undefined' ? performance.now() : Date.now(); if (t - flickT < 33) return; flickT = t;
  for (const e of arcMats.values()) { const k = .8 + .4 * Math.random(), k2 = .7 + .6 * Math.random(); e.col.r = e.base.r * k; e.col.g = e.base.g * k; e.col.b = e.base.b * k; e.col2.r = e.base2.r * k2; e.col2.g = e.base2.g * k2; e.col2.b = e.base2.b * k2; }
}
/** Per soldier: an event every 1.2 - 4 s; a shoulder arc climbs its horns (4 steps of 48 ms, sometimes twice), a forearm arc crackles (5 steps),
 *  one event in seven an arc jumps from shoulder to shoulder behind the neck (6 steps). */
function arcRig(inst, soldier, def) {
  const A = buildArcs(), mesh = new THREE.SkinnedMesh(A.geos[0], arcMaterial(def));
  mesh.name = 'outfitArc'; mesh.castShadow = false; mesh.receiveShadow = false; mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 1;
  mesh.boundingSphere = inst.mesh.boundingSphere; mesh.boundingBox = inst.mesh.boundingBox;
  soldier.root.add(mesh); mesh.bind(inst.skeleton, new THREE.Matrix4());
  let clock = 0, next = .6 + Math.random() * 2.4, on = false, site = 0, step = 0, steps = 0, stepT = 0, view = -1;
  const up = inst.update, dis = inst.dispose;
  inst.update = dt => {
    up(dt); clock += dt;
    const live = !soldier.dead && inst.lod <= 1 && soldier.root.visible;
    if (!on && clock >= next && live) { on = true; site = Math.random() < .14 ? 4 : Math.floor(Math.random() * 4); step = 0; stepT = 0; steps = site < 2 ? (Math.random() < .45 ? 8 : 4) : site === 4 ? 6 : 5; }
    if (on) { stepT += dt; while (stepT >= .048 && on) { stepT -= .048; if (++step >= steps) { on = false; next = clock + 1.2 + Math.random() * 2.8; } } }
    let want = -1;
    if (on && live) { const vs = A.sites[site]; if (site < 2) { const h = step % 4; want = vs[h * 2 + (Math.random() < .5 ? 0 : 1)]; } else if (step !== 2) want = vs[Math.floor(Math.random() * vs.length)]; }
    if (want !== view) { view = want; if (want >= 0) mesh.geometry = A.geos[want]; mesh.visible = want >= 0; }
    if (mesh.visible) flicker();
  };
  inst.dispose = () => { mesh.removeFromParent(); dis(); };
  inst.arcMesh = mesh;
  return inst;
}

// ---------------------------------------------------------------- the coils charge (2.6 s ramp, a quick fall) with a faint crackle; the slit follows
export const charge = t => { const p = (t % 2.6) / 2.6, r = p < .86 ? sstep(0, .86, p) : 1 - sstep(.86, 1, p), f = .95 + .035 * Math.sin(t * 31.7) + .025 * Math.sin(t * 57.3 + 1.1); return (.62 + .38 * r) * f; };
const lit = breathingLight(SET, t => ({ [S.GLOW]: charge(t) }), 'tempete');
// ---------------------------------------------------------------- the scarf stays outside the armour and the legs
// 1. bind space of the chest (above the waist) or of the spine (below): the back plates, the belt and the kidney cells push the tails outward;
// 2. root space: capsules round the thighs (with the tassets), the shins (knees, greaves) and the arms (coils). Then the bones' orientation is
// rebuilt from the corrected grid, as the kit builds it. No allocation.
const CAPS = [[B.THL, .06, B.SHL, 0, .145, .125], [B.THR, .06, B.SHR, 0, .145, .125], [B.SHL, 0, B.FOL, .08, .112, .095], [B.SHR, 0, B.FOR, .08, .112, .095], [B.UAL, 0, B.FAL, 0, .1, .085], [B.UAR, 0, B.FAR, 0, .1, .085], [B.FAL, 0, B.HAL, 0, .1, .085], [B.FAR, 0, B.HAR, 0, .1, .085], [B.PEL, -.16, B.PEL, .02, .168, .13]];
const NG = 3 * SC * (SR + 1), GRID = new Float32Array(NG), _v = new THREE.Vector3(), _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _va = new THREE.Vector3(), _vb = new THREE.Vector3(), _vc = new THREE.Vector3(), _mA = new THREE.Matrix4(), _mB = new THREE.Matrix4(), _p = [0, 0, 0];
/** Bind-space push of point p (changed in place): outside the back plates and the belt, behind the kidney cells. */
function offArmour(p) {
  if (p[2] < .02 || p[1] > 1.5 || p[1] < .9) return false;
  const y = Math.min(1.45, Math.max(.96, p[1])), r = gtAt(y), plate = y > 1.1 ? TOP + .005 : y > .965 && y < 1.03 ? .026 : .006, lim = r[3] + plate + .016, q = Math.abs(p[0] / (r[1] + .06)); let moved = false;
  if (q < 1) { const zmin = .004 + lim * (1 - q ** 2.4) ** (1 / 2.4); if (p[2] < zmin) { p[2] = zmin; moved = true; } }
  for (const s of [-1, 1]) { const C = CELL(s).c; if (Math.abs(p[0] - C[0]) < .045 && p[1] > C[1] - .06 && p[1] < C[1] + .07 && p[2] < C[2] + .042) { p[2] = C[2] + .042; moved = true; } }
  return moved;
}
function clampScarf(sol, cb) {
  const P = sol._dbg && sol._dbg.P, Q = sol._dbg && sol._dbg.Q; if (!P || !Q || cb.length !== SC * SR) return;
  const dead = !!sol.dead, pc0 = P[B.CHE], qc = Q[B.CHE], bc = BIND[B.CHE], ps = P[B.SPI], bs = BIND[B.SPI], bind = SCARF.bind;
  _qa.copy(qc).invert(); _qb.copy(Q[B.SPI]).invert();
  for (let c = 0; c < SC; c++) { const i = 3 * c; _v.set(bind[i] - bc[0], bind[i + 1] - bc[1], bind[i + 2] - bc[2]).applyQuaternion(qc).add(pc0); GRID[i] = _v.x; GRID[i + 1] = _v.y; GRID[i + 2] = _v.z; }
  let moved = 0;
  for (let r = 1; r <= SR; r++) for (let c = 0; c < SC; c++) {
    const bn = cb[(r - 1) * SC + c].position, i = 3 * (r * SC + c); let x = bn.x, y = bn.y, z = bn.z;
    // 1. armour, in the bind space of the chest (high) or of the spine (low)
    const hi = y - P[B.SPI].y > .12, pb = hi ? pc0 : ps, bb = hi ? bc : bs, qi = hi ? _qa : _qb, qq = hi ? qc : Q[B.SPI];
    _v.set(x - pb.x, y - pb.y, z - pb.z).applyQuaternion(qi); _p[0] = _v.x + bb[0]; _p[1] = _v.y + bb[1]; _p[2] = _v.z + bb[2];
    if (!dead && offArmour(_p)) { _v.set(_p[0] - bb[0], _p[1] - bb[1], _p[2] - bb[2]).applyQuaternion(qq).add(pb); x = _v.x; y = _v.y; z = _v.z; moved++; }
    // 2. limbs and seat
    for (let pass = 0; pass < 2; pass++) for (let k = 0; k < CAPS.length; k++) {
      const s = CAPS[k], A = P[s[0]], E = P[s[2]], rr = dead ? s[5] : s[4], ax = A.x, ay = A.y + s[1], az = A.z, ex = E.x - ax, ey = E.y + s[3] - ay, ez = E.z - az;
      let t = ((x - ax) * ex + (y - ay) * ey + (z - az) * ez) / (ex * ex + ey * ey + ez * ez + 1e-9); t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = ax + ex * t, qy = ay + ey * t, qz = az + ez * t, dx = x - qx, dy = y - qy, dz = z - qz, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < rr * rr) { moved++; if (d2 > 1e-10) { const f = rr / Math.sqrt(d2); x = qx + dx * f; y = qy + dy * f; z = qz + dz * f; } else z = qz + rr; }
    }
    GRID[i] = x; GRID[i + 1] = y; GRID[i + 2] = z;
  }
  if (!moved) return;
  for (let r = 1; r <= SR; r++) for (let c = 0; c < SC; c++) {
    const b = cb[(r - 1) * SC + c], i = 3 * (r * SC + c); b.position.set(GRID[i], GRID[i + 1], GRID[i + 2]);
    const d0 = 3 * ((r - 1) * SC + c), d1 = 3 * (Math.min(r + 1, SR) * SC + c), u0 = 3 * (r * SC + Math.max(c - 1, 0)), u1 = 3 * (r * SC + Math.min(c + 1, SC - 1));
    _va.set(GRID[d1] - GRID[d0], GRID[d1 + 1] - GRID[d0 + 1], GRID[d1 + 2] - GRID[d0 + 2]).normalize();
    _vb.set(GRID[u1] - GRID[u0], GRID[u1 + 1] - GRID[u0 + 1], GRID[u1 + 2] - GRID[u0 + 2]); _vb.addScaledVector(_va, -_vb.dot(_va));
    const l = _vb.length(); if (l < 1e-5) continue; _vb.multiplyScalar(1 / l); _vc.crossVectors(_va, _vb);
    _mA.makeBasis(_va, _vb, _vc); _mB.fromArray(SCARF.tb, (r - 1) * SC * 16 + c * 16); _mA.multiply(_mB); b.quaternion.setFromRotationMatrix(_mA);
  }
}
/** Puts the outfit on a soldier (see createSoldier opts.outfit). Returns the instance, or null for an unknown id. */
export function attachOutfit(soldier, id, opts = {}) {
  const inst = lit(soldier, id, opts); if (!inst) return inst;
  try {
    const cb = inst.skeleton ? inst.skeleton.bones.slice(soldier.bones.length) : [], up = inst.update;
    inst.update = dt => { up(dt); if (inst.lod <= 1) clampScarf(soldier, cb); };
    clampScarf(soldier, cb);
    arcRig(inst, soldier, SET.outfitById(id));
  } catch (e) { console.warn('[outfit] tempete', e && e.message); }
  return inst;
}

// ---------------------------------------------------------------- first person: insulated sleeve under a slate vambrace, a gauntlet with a wrist coil
function sleevePainter(pal) {
  const cl = srgb(pal.cloth), pl = srgb(pal.plate), st = srgb(pal.metal), p2 = srgb(pal.plate2), n1 = tileNoise(13, 16), n2 = tileNoise(29, 64), tmp = [0, 0, 0];
  return (u, v, out) => {
    // the suit: ribbed insulating fabric
    const rib = .86 + .18 * (Math.sin(v * TAU * 34) * .5 + .5); setc(out, cl, rib * (.9 + .16 * n2(u, v)) * 1.3);
    if (v < .1) { setc(out, p2, .9 + .12 * n2(u * 2, v)); if (v > .085) setc(out, st, .8); return; }       // the gauntlet's cuff
    // the vambrace on the outer half: slate with streaks, its steel rim, two bands, rivets
    const du = Math.abs(u - .5);
    if (du < .25 && v > .13 && v < .66) {
      const e = Math.min(.25 - du, v - .13, .66 - v), streak = .9 + .14 * n1(u * 2, v * .3) + .06 * Math.sin(v * 90 + n1(u, v) * 4);
      if (e < .012) setc(out, st, .95 + .2 * n2(u, v * 3)); else { mixc(pl, p2, .25 * n1(u * 3, v * 2), tmp); setc(out, tmp, streak * (e < .02 ? 1.18 : 1)); }
      for (const y of [.2, .58]) if (Math.abs(v - y) < .012) setc(out, st, .85);
      for (const y of [.2, .58]) for (const x of [.3, .7]) if (Math.hypot((u - x) * 2.2, v - y) < .012) setc(out, st, 1.35);
      if (Math.abs(u - .5) < .045 && v > .24 && v < .55) { const w = Math.abs(((v * 140) % 1) - .5) < .3; setc(out, w ? srgb(pal.accent) : srgb(pal.glow), w ? 1.05 : 1.2); }       // the coil seen along the forearm
    } else if (du > .3 && v > .14 && v < .6) { setc(out, p2, .95 + .1 * n2(u, v)); }
    if (v > .72 && v < .8) setc(out, st, .7 + .3 * n2(u * 4, v));
  };
}
function handKit(pal) {
  return (m, s) => {
    // insulated gauntlet flaring over the wrist, a steel band, knuckle plates, the back plate on steel
    m.revolve([[.04, .004], [.044, -.008], [.05, -.03], [.055, -.054], [.0565, -.062], [.054, -.065]], { sides: 22, slot: S.RUBBER, skin: 0, m: T(0, 0, .002, 0, 0, 0, 1, 1, .74), crease: 55, capA: false });
    m.revolve([[.0462, -.018], [.049, -.021], [.049, -.027], [.0462, -.03]], { sides: 20, slot: S.METAL, skin: 0, m: T(0, 0, .002, 0, 0, 0, 1.02, 1, .78), crease: 50 });
    knuckleGuard(m, (u, v, h) => [u * .045, .066 + v * .022 - .006 * u * u, -.0168 - h], [-.65, -.22, .22, .65], { slot: S.PLATE, skin: 0, out: () => [0, 0, -1], t: .003, bump: .003, nu: 26 });
    m.plate([[-.033, .008], [.033, .008], [.036, .05], [.022, .06], [-.022, .06], [-.036, .05]], planeMap([0, 0, -.0172], [1, 0, 0], [0, 1, 0], -1), { t: .0026, bevel: .001, slot: S.METAL, skin: 0, inner: 1 });
    m.plate([[-.029, .011], [.029, .011], [.032, .048], [.019, .057], [-.019, .057], [-.032, .048]], planeMap([0, 0, -.0193], [1, 0, 0], [0, 1, 0], -1), { t: .003, bevel: .0012, slot: S.PLATE, skin: 0, inner: 1 });
    // the wrist coil on the back of the wrist: ceramic ends, a copper winding over a lit core, two electrodes
    const M = T(0, -.04, -.05, 0, 0, 0), r = .0075, y0 = -.024, y1 = .024;
    m.box([0, -.04, -.041], [.03, .05, .01], .003, { slot: S.PLATE2, skin: 0 });
    m.revolve([[.0002, y0 + .006], [r, y0 + .006], [r, y1 - .006], [.0002, y1 - .006]], { sides: 14, slot: S.GLOW, skin: 0, m: M, crease: 60 });
    for (const [a, b] of [[y0 - .002, y0 + .007], [y1 - .007, y1 + .002]]) m.revolve([[.0002, a], [.0084, a], [.0098, a + .0015], [.0098, b - .0015], [.0084, b], [.0002, b]], { sides: 14, slot: S.VISOR, skin: 0, m: M, crease: 50 });
    { const N = 12 * 9, pts = []; for (let i = 0; i <= N; i++) { const t = i / N, a = t * 12 * TAU; pts.push(xf(M, [Math.cos(a) * (r + .0014), lerp(y0 + .008, y1 - .008, t), Math.sin(a) * (r + .0014)])); } m.tube(pts, .0012, { slot: S.ACCENT, skin: 0, sides: 4, n: N + 1, cap: false, crease: 80 }); }
    for (const y of [y0, y1]) { const p = xf(M, [0, y, -.0095]), e = FP_TIP(y); m.tube([p, e], .0013, { slot: S.METAL, skin: 0, sides: 4, n: 3 }); m.ell(e, [.0022, .0022, .0022], { slot: S.METAL, skin: 0, nu: 8, nv: 4 }); }
    void pal; void s;
  };
}
const FP_TIP = y => [0, -.04 + y * 1.06, -.05 - .0185];
/** First-person arcs: three shapes between the wrist coil's electrodes, drawn by a third group of the hand kit whose range is switched (no allocation). */
function fpArcs(m) {
  const out = [];
  for (let v = 0; v < 3; v++) { const i0 = m.I.length; arcBolt(m, arcPath(FP_TIP(-.024), FP_TIP(.024), [0, 0, -1], 400 + v * 9, .008, .0055, 8), 0, 70 + v, 1.25); out.push([i0, m.I.length - i0]); }
  return out;
}
const SLOT_KEYS = ['cloth', 'cloth2', 'plate', 'plate2', 'rubber', 'metal', 'accent', 'glow', 'visor', 'team'];
const fpCache = new Map();
/** First-person sleeves and gloves of a colourway: prestigeArms (texture, two materials whose lit one breathes) with this module's hand geometry. */
export function fpArms(id) {
  const def = SET.outfitById(id); if (!def) return null;
  if (fpCache.has(id)) return fpCache.get(id);
  const pal = def.palette, base = prestigeArms(def.id, pal, { paint: sleevePainter(pal), kit: handKit(pal), wave: t => charge(t) * (fpState.on ? 1.35 : 1), glow: 1.7 });
  const kits = {}, groups = [];
  const build = s => {
    const m = new Mesher(0); handKit(pal)(m, s); const nk = m.I.length, arcs = fpArcs(m);
    const cols = SLOT_KEYS.map(k => new THREE.Color(k === 'team' ? (pal.team ?? pal.accent) : pal[k] ?? pal.plate)), n = m.n, c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const sl = m.A[i * 4], k = cols[sl] || cols[2], ao = sl === S.GLOW ? 1 : .5 + .5 * m.A[i * 4 + 1] / 255; c[i * 3] = k.r * ao; c[i * 3 + 1] = k.g * ao; c[i * 3 + 2] = k.b * ao; }
    const litI = [], baseI = []; for (let t = 0; t < nk; t += 3) (m.A[m.I[t] * 4] === S.GLOW ? litI : baseI).push(m.I[t], m.I[t + 1], m.I[t + 2]);
    const arcI = m.I.slice(nk), a0 = baseI.length + litI.length, g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(m.P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(m.N), 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array([...baseI, ...litI, ...arcI]) : new Uint16Array([...baseI, ...litI, ...arcI]), 1));
    g.addGroup(0, baseI.length, 0); g.addGroup(baseI.length, litI.length, 1); g.addGroup(a0, 0, 1); g.computeBoundingSphere();
    groups.push({ grp: g.groups[2], ranges: arcs.map(([i0, cnt]) => [a0 + i0 - nk, cnt]) });
    return g;
  };
  const lit2 = base.kitMat[1], prev = lit2.onBeforeRender;
  lit2.onBeforeRender = function (...a) { prev.apply(this, a); fpTick(groups); };
  const out = { ...base, handKit: s => kits[s] || (kits[s] = build(s)) };
  fpCache.set(id, out);
  return out;
}
const fpState = { on: false, t: -1, next: 0, step: 0, forced: false };
/** Test tools: keep the first-person arcs crackling (pictures). */
export const FP_TOOL = { force: on => { fpState.forced = !!on; } };
function fpTick(groups) {
  const t = typeof performance !== 'undefined' ? performance.now() : Date.now(); if (t - fpState.t < 45) return; const dt = fpState.t < 0 ? 0 : (t - fpState.t) / 1000; fpState.t = t;
  if (!fpState.on) { fpState.next -= dt; if (fpState.next <= 0) { fpState.on = true; fpState.step = 0; } }
  else if (++fpState.step >= 5) { fpState.on = false; fpState.next = 2.5 + Math.random() * 4; }
  for (const g of groups) { const show = fpState.forced || (fpState.on && fpState.step !== 2), r = g.ranges[Math.floor(Math.random() * g.ranges.length)]; g.grp.start = r[0]; g.grp.count = show ? r[1] : 0; }
}
void mixc;
