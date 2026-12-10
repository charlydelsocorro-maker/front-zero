// outfit-enclume.js — FRONT ZÉRO: ENCLUME, a Prestige outfit (the tier above Légendaire, sold for Éclats). Original design: a forge smith-warrior
// in volcanic glass. A faceted obsidian close helm with molten fissures, two deep eye ports and an ember-lit breathing grille; a gorget of three
// lames with molten seams; a quilted, heat-scorched gambeson under a riveted leather smith's apron (bib with an obsidian plastron and a tool
// pocket, a split skirt of two leg panels, crossed straps on the back); a heavy belt and a sash; the right arm in articulated obsidian (pauldron
// of four lames on hot copper rims, rerebrace, couter, a hinged vambrace, an armoured gauntlet), the left arm wrapped in leather strips with a
// smith's glove; knee cops and greaves with molten ridges; a forging hammer strapped to the right thigh; a scorched half-cape over the left
// shoulder whose ragged hem smoulders (cloth rig, 15 bones, kept off the body and the gear). No insignia, no text, no real brand.
// Head: a closed helm on the shared head (outfit-kit.js headSurf, broad face), 1.5 to 2.2 cm off the skull: no bigger than the standard helmet.
// Animated light: the molten seams breathe slowly and the copper rims glow after them (one colour per material and slot per frame).
// Public: OUTFIT_SETS, outfitById, prepareOutfits(yieldFn), attachOutfit(soldier, id, {team, lod}), fpArms(id), outfitTriangles, outfitPartStats.
import { BONE as B, SLOT as S, T, lerp, clamp, sstep, blend2, torsoSkin, armSkin, legSkin, buildSuit, buildGlove, buildBoot, buildPouch, mapAt, faceTo, screw, stitchLine, buckleAt, panel, strapAlong, beltRing, makeClothDef, clothSkin, defineOutfitSet, planeMap, knuckleGuard, fingerPath } from './outfit-kit.js?v=rc10.20';
import { skullPt, outHead, HEAD_C, frameMap, ringPt, hash, pkey, sqBlock, breathingLight, guardCloth, keepBehind, offHips, prestigeArms, srgb, mixc, setc, tileNoise } from './outfit-prestige-lib.js?v=rc10.20';

const TAU = Math.PI * 2;
const LANGS = ['fr', 'en', 'es', 'de', 'pt', 'it'];
const lang = () => { try { return (typeof document !== 'undefined' && document.documentElement && document.documentElement.lang) || 'fr'; } catch { return 'fr'; } };
const pick = a => a[Math.max(0, LANGS.indexOf(lang()))] || a[0];
/** Names in fr, en, es, de, pt, it. */
export const NAMES = ['ENCLUME', 'ANVIL', 'YUNQUE', 'AMBOSS', 'BIGORNA', 'INCUDINE'];
/** Éclats, set from the measured detail (see the notes of the Prestige tier): the same for every colourway of the set. */
export const PRICE = 3350;       // detail index 1.68 x ÉCLIPSE (2 000): .handoff/premium/scripts/out/stats.json

// cloth = gambeson and trousers, cloth2 = the half-cape, plate = obsidian, plate2 = apron leather, rubber = gloves, boots and wraps, metal = forged
// iron, accent = hot copper rims (they glow a little), glow = the molten seams, visor = smoked eye glass, team = the sash and the armband
const PBR = { cloth: [.93, 0, 0, .9], cloth2: [.95, 0, 0, .85], plate: [.14, .5, 0, 0], plate2: [.46, .06, 0, 0], rubber: [.6, 0, 0, .14], metal: [.38, .78, 0, 0], accent: [.3, .78, .42, 0], glow: [.3, 0, 1.6, 0], visor: [.06, .5, .02, 0], team: [.62, 0, .06, .45] };
const CW = (id, names, pal) => ({ id, setId: 'enclume', get name() { return pick(NAMES); }, get colorway() { return pick(names); }, names: NAMES, colorways: names, rarity: 'prestige', price: { eclats: PRICE }, palette: { pbr: PBR, ...pal } });
export const OUTFIT_SETS = [
  CW('enclume-magma', ['Magma', 'Magma', 'Magma', 'Magma', 'Magma', 'Magma'],
    { cloth: 0x4a4540, cloth2: 0x4c120e, plate: 0x16151a, plate2: 0x6d4125, rubber: 0x1d1613, metal: 0x6e5539, accent: 0xc4622a, glow: 0xff4a08, visor: 0x1c0e08, team: 0x7a6a50, rim: 0x6e6660, lift: .03, fpGlove: 0x231a15,
      pattern: { type: 5, scale: 16, strength: .3, a: 0x2a2622, b: 0x16130f, plates: 1 } }),
  CW('enclume-cobalt', ['Flamme de cobalt', 'Cobalt Flame', 'Llama de cobalto', 'Kobaltflamme', 'Chama de cobalto', 'Fiamma di cobalto'],
    { cloth: 0x3c4046, cloth2: 0x172a46, plate: 0x10141b, plate2: 0x4a3a30, rubber: 0x15171a, metal: 0x6a707a, accent: 0x3a7cb4, glow: 0x3d9cff, visor: 0x081420, team: 0x8c96a0, rim: 0x66707c, lift: .035, fpGlove: 0x1b1e22,
      pattern: { type: 5, scale: 16, strength: .28, a: 0x22262b, b: 0x101215, plates: 1 } }),
  CW('enclume-cendre', ['Cendre blanche', 'White Ash', 'Ceniza blanca', 'Weiße Asche', 'Cinza branca', 'Cenere bianca'],
    { cloth: 0x5a5650, cloth2: 0x6e6a62, plate: 0x8f8c86, plate2: 0x6b5a46, rubber: 0x2a2622, metal: 0x3e3b38, accent: 0xa8742c, glow: 0xffa21a, visor: 0x251c0c, team: 0x3e4c3a, rim: 0x5a5650, lift: .012, fpGlove: 0x34302b,
      pattern: { type: 5, scale: 16, strength: .36, a: 0x2a2724, b: 0x45413c, plates: 1 } }),
];

// ---------------------------------------------------------------- gambeson: [y, rx, rz front, rz back] over the suit, quilted channels
const GT = [[.96, .168, .13, .126], [1.0, .166, .128, .124], [1.06, .17, .13, .126], [1.14, .176, .134, .129], [1.22, .188, .14, .134], [1.3, .198, .146, .138], [1.37, .2, .144, .136], [1.42, .186, .132, .126], [1.455, .156, .114, .108], [1.48, .124, .096, .092], [1.505, .1, .084, .082]];
const gtAt = y => { if (y <= GT[0][0]) return GT[0]; for (let i = 0; i < GT.length - 1; i++) { const a = GT[i], b = GT[i + 1]; if (y <= b[0]) { const t = (y - a[0]) / (b[0] - a[0]); return a.map((v, k) => lerp(v, b[k], t)); } } return GT[GT.length - 1]; };
const gP = (a, y, off = 0) => { const r = gtAt(y); return ringPt(a, y, r[1] + off, r[2] + off, r[3] + off, .004); };
const gMap = (u, v, h) => gP(u, v, h);
const flat = (x, y, z) => [x, 0, z - .004];
const QA = 16 / TAU, QY = 15;     // 16 diamonds round, 6.7 cm tall
const quilt = (m, a, y) => (m.lod === 0 ? .0034 * Math.sqrt(Math.abs(Math.sin((a * QA + y * QY) * Math.PI) * Math.sin((a * QA - y * QY) * Math.PI))) - .0017 : 0) + (m.lod === 2 ? 0 : .003 * Math.sin(a * 4 + y * 19) * sstep(1.25, 1.05, y));
function gambeson(m) {
  const n = m.lod === 0 ? 96 : m.seg(40, 12), ys = []; for (let y = .96; y < 1.5; y += m.lod === 0 ? .0125 : m.lod === 1 ? .07 : .135) ys.push(y); ys.push(1.505);
  m.grid(n, ys.length - 1, (u, v) => { const a = u * TAU - Math.PI, y = ys[Math.round(v * (ys.length - 1))]; return gP(a, y, quilt(m, a, y)); }, { wrapU: true, slot: S.CLOTH, skin: torsoSkin, crease: m.lod === 0 ? 70 : 180, out: flat, ao: (x, y) => .7 + .3 * sstep(.98, 1.12, y) });
  // stand collar
  const nc = m.seg(22, 9);
  m.loft([[1.495, .1, .086], [1.525, .09, .081], [1.55, .084, .077], [1.562, .082, .075]].map(([y, rx, rz]) => Array.from({ length: nc }, (_, i) => { const a = i / nc * TAU - Math.PI; return [rx * Math.sin(a), y - (y - 1.495) * .55 * Math.max(0, Math.cos(a)) ** 1.5, .006 - rz * Math.cos(a)]; })), { slot: S.CLOTH, skin: (x, y) => blend2(B.CHE, B.NEC, y, 1.54, .03), crease: 180, out: (x, y, z) => [x, 0, z - .006], ao: .8 });
  // hem of the gambeson below the belt, a scorched rolled edge
  if (m.keep(1)) m.loft([.95, .935, .925].map((y, j) => Array.from({ length: m.seg(40, 12) }, (_, i) => { const a = i / m.seg(40, 12) * TAU - Math.PI, r = gtAt(.96), o = j === 1 ? .004 : 0, w = 1 + (m.lod === 0 ? .03 * Math.sin(a * 9 + 1) : 0); return ringPt(a, y + .004 * Math.sin(a * 7), (r[1] + o) * w, (r[2] + o) * w, (r[3] + o) * w, .004); })), { slot: S.CLOTH, skin: torsoSkin, crease: 180, out: flat, ao: .7 });
}

// ---------------------------------------------------------------- the smith's apron: bib, obsidian plastron, split leg panels, straps, belt, sash
const BIB_HI = u => 1.37 - .05 * (u / .62) ** 2;
const apH = .0115;
const apMap = (u, v, h) => gP(u, v, h + apH + quilt({ lod: 1 }, u, v) * 0);
function apron(m) {
  panel(m, apMap, -.62, .62, .985, BIB_HI, { t: .006, nu: m.seg(14, 5), nv: m.seg(9, 3), slot: S.PLATE2, skin: torsoSkin, out: flat, edge: .06, round: .18, dome: .004 });
  // the plastron of obsidian riveted on the bib, molten seams round it and across it
  const pm = (u, v, h) => apMap(u, v, h + .007);
  const PLO = 1.2, phi = u => 1.35 - .045 * (u / .42) ** 2;
  panel(m, pm, -.42, .42, PLO, phi, { t: .012, nu: m.seg(12, 4), nv: m.seg(7, 3), slot: S.PLATE, skin: torsoSkin, out: flat, edge: .12, round: .3, dome: .008, crease: m.keep(0) ? 26 : 40 });
  if (m.keep(1)) {
    const rim = []; for (let i = 0; i <= 40; i++) { const t = i / 40 * TAU, c = Math.cos(t), s = Math.sin(t), p = 7, k = .985 / Math.pow(Math.abs(c) ** p + Math.abs(s) ** p, 1 / p), u = .42 * c * k, v = lerp(PLO, phi(u), (s * k + 1) / 2); rim.push(pm(u, v, .0015)); }
    m.tube(rim, .0034, { slot: S.GLOW, skin: torsoSkin, sides: 4, n: m.seg(56, 20), cap: false, crease: 80 });
    m.tube(rim.map((p, i) => { const q = rim[i]; return [q[0] * 1.012, q[1], (q[2] - .004) * 1.012 + .004]; }), .0026, { slot: S.ACCENT, skin: torsoSkin, sides: 4, n: m.seg(56, 20), cap: false });
    // molten fissures across the plastron: a branching crack
    const crack = [[-.3, 1.33], [-.17, 1.29], [-.05, 1.31], [.06, 1.26], [.19, 1.28], [.33, 1.22]], br = [[-.05, 1.31], [-.02, 1.25], [.03, 1.215]], br2 = [[.19, 1.28], [.24, 1.33]];
    for (const c of [crack, br, br2]) m.tube(c.map(([u, v]) => pm(u, v, .0118 + .008 * Math.sin(Math.PI * (v - PLO) / (phi(u) - PLO)))), .0019, { slot: S.GLOW, skin: torsoSkin, sides: 3, n: c.length * 3, crease: 80 });
  }
  // the tool pocket on the left of the bib: a riveted pocket, two handles standing out of it
  if (m.keep(1)) {
    const bm = (u, v, h) => apMap(u, v, h + .006);
    panel(m, bm, -.6, -.44, 1.03, 1.15, { t: .006, nu: 3, nv: 3, slot: S.PLATE2, skin: torsoSkin, out: flat, edge: .15, round: .3 });
    for (const [u, r, len, sl] of [[-.555, .0055, .085, S.RUBBER], [-.5, .0045, .07, S.METAL]]) { const p = bm(u, 1.14, .012); m.tube([[p[0], p[1] - .02, p[2] - .002], [p[0] + .004, p[1] + len - .02, p[2] - .006]], r, { slot: sl, skin: torsoSkin, sides: 6, n: 3 }); }
  }
  // neck strap, crossed straps on the back, the side ties
  const out = (x, y, z) => [x, y > 1.47 ? 1 : 0, z - .004];
  for (const s of [-1, 1]) {
    strapAlong(m, [apMap(s * .6, BIB_HI(.6) - .006, .002), gP(s * .9, 1.43, .014), [s * .09, 1.53, -.035], [s * .095, 1.535, .03], gP(s * 2.7, 1.44, .012), gP(s * 2.95, 1.25, .012), gP(-s * 2.75, 1.05, .012), gP(-s * 2.1, 1.0, .013)], .03, .0045, out, { slot: S.PLATE2, skin: torsoSkin, n: m.seg(26, 8) });
  }
  // belt: heavy leather, an iron frame buckle; a linen sash knotted on the left hip
  beltRing(m, 1.0, .186, .146, { e: 2.4, w: .056, t: .008, sag: .006, cz: .004, slot: S.RUBBER, slotKeeper: S.RUBBER, slotBuckle: S.METAL, skin: B.PEL, keepers: [-.6, .6, 1.3], n: 44, bw: .052, bt: .006 });       // no loops under the half-cape
  const nS = m.seg(30, 10); m.loft([1.045, 1.062, 1.08].map((y, j) => Array.from({ length: nS }, (_, i) => { const a = i / nS * TAU - Math.PI, o = j === 1 ? .0065 : 0, w = 1 + (m.lod === 0 ? .02 * Math.sin(a * 6 + j) : 0); return ringPt(a, y + .006 * Math.sin(a * 3), (.181 + o) * w, (.142 + o) * w, (.138 + o) * w, .004); })), { slot: S.TEAM, skin: B.SPI, crease: 180, out: flat, ao: .85 });
  m.ell(gP(-1.15, 1.062, .02), [.018, .02, .014], { slot: S.TEAM, skin: B.SPI, nu: 9, nv: 6 });
}

// ---------------------------------------------------------------- the smith's kit: burns in the apron, boot spats, studs, the cape's chain, charms, shards
function forgeKit(m) {
  // ember burns in the leather: a charred patch with a smouldering rim
  if (m.keep(0)) for (const [u, v, r] of [[-.3, 1.06, .011], [.38, 1.12, .008], [.1, 1.02, .007]]) { m.plate(Array.from({ length: 9 }, (_, i) => { const a = i / 9 * TAU, k = .75 + .35 * hash(i, u * 100); return [u + Math.cos(a) * r * k / .15, v + Math.sin(a) * r * k]; }), (uu, vv, h) => apMap(uu, vv, h + .0062), { t: .0008, bevel: .0003, slot: S.RUBBER, skin: torsoSkin, round: 0, inner: 0, out: flat });
    m.tube(Array.from({ length: 10 }, (_, i) => { const a = i / 9 * TAU, k = .75 + .35 * hash(i % 9, u * 100); return apMap(u + Math.cos(a) * r * k / .15, v + Math.sin(a) * r * k, .0072); }), .0011, { slot: S.GLOW, skin: torsoSkin, sides: 3, n: 12, cap: false }); }
  // leather spats over the boots, buckled at the side
  for (const s of [-1, 1]) { const x = s * .1, SH = s < 0 ? B.SHL : B.SHR, FO = s < 0 ? B.FOL : B.FOR, sk = (px, py) => blend2(FO, SH, py, .17, .03);
    m.loft([[.1, .081], [.13, .078], [.16, .079], [.195, .081]].map(([y, r]) => Array.from({ length: m.seg(16, 7) }, (_, i) => { const a = i / m.seg(16, 7) * TAU; return [x + r * Math.sin(a), y + .012 * Math.max(0, -Math.cos(a)) * (y < .11 ? 1 : 0), .006 - r * 1.12 * Math.cos(a) * (1 + .42 * Math.max(0, Math.cos(a)) ** 2 * sstep(.2, .1, y)) - (y < .11 ? .012 * Math.max(0, Math.cos(a)) : 0)]; })), { slot: S.PLATE2, skin: sk, crease: 180, out: (px, py, pz) => [px - x, 0, pz - .006], ao: .8 });
    if (m.keep(1)) for (const y of [.125, .165]) buckleAt(m, [x + s * .078, y, .006], [s, 0, 0], { up: [0, 0, 1], w: .012, d: .012, t: .0022, skin: sk, slot: S.METAL }); }
  if (m.keep(0)) {
    // studs along the belt, toggles closing the gambeson's collar, studs on the helm's brow band and its cheek hinges
    for (let i = 0; i < 14; i++) { const a = (i < 7 ? -.35 - i * .2 : .35 + (i - 7) * .2); const p = ringPt(a, 1.0, .186 + .0082, .146 + .0082, .146 * 1.0 + .0082, .004), q = ringPt(a, 1.0, .2, .16, .16, .004); screw(m, p, [q[0] - p[0], 0, q[2] - p[2]], { r: .0036, h: .002, skin: B.PEL }); }
    for (let i = 0; i < 2; i++) { const y = 1.503 + i * .011, p = [.0, y, .006 - (lerp(.086, .081, (y - 1.495) / .03) + .0034)]; m.tube([[p[0] - .012, p[1], p[2] - .004], [p[0] + .012, p[1], p[2] - .004]], .0026, { slot: S.RUBBER, skin: (x, yy) => blend2(B.CHE, B.NEC, yy, 1.54, .03), sides: 5, n: 2 }); m.revolve([[.0002, .003], [.0034, .002], [.0036, -.002]], { sides: 7, slot: S.METAL, skin: (x, yy) => blend2(B.CHE, B.NEC, yy, 1.54, .03), m: faceTo([p[0] + .013, p[1], p[2] - .004], [1, 0, -.4]), crease: 40 }); }
    for (const s2 of [-1, 1]) for (let k = 0; k < 2; k++) { const lon = s2 * (1.25 + k * .22), [p, d] = mapAt(hf, lon, -.42 - k * .1, .0035); m.revolve([[.0002, .0034], [.0058, .0024], [.0064, 0]], { sides: 8, slot: S.METAL, skin: B.HEA, m: faceTo(p, d), crease: 40 }); }
    // charms on the left arm's wraps: an iron ring and an obsidian drop
    { const p = [-.2 - .068, 1.06, -.012]; m.revolve([[.0085, .0018], [.0102, 0], [.0085, -.0018]], { sides: 10, slot: S.METAL, skin: B.FAL, m: faceTo(p, [0, 0, -1]), crease: 50 }); m.revolve([[.0002, .0], [.0045, -.006], [.0035, -.014], [.0002, -.02]], { sides: 5, slot: S.PLATE, skin: B.FAL, m: T(p[0], p[1] - .01, p[2]), crease: 20 }); }
  }
  // obsidian shards fused on the pauldron's cap: a small crest of broken glass
  for (let i = 0; i < (m.keep(1) ? 4 : 1); i++) { const u = -.45 + i * .3, v = .78 - .06 * Math.abs(i - 1.5), [p, d] = mapAt(paulCap, u, v, .0118), M = faceTo(p, d, [0, 1, 0]).multiply(T(0, 0, 0, .2 * (i - 1.5), 0, .25)), hgt = .022 - .004 * Math.abs(i - 1.5);
    m.revolve([[.0085, 0], [.007, hgt * .55], [.0002, hgt]], { sides: m.keep(0) ? 5 : 4, slot: S.PLATE, skin: armSkin(1), m: M, crease: 20, phase: i }); }
}

// ---------------------------------------------------------------- gorget: three obsidian lames round the neck, molten seams between them
const GL = [[1.425, 1.47, .186, .15, .141, .128], [1.462, 1.505, .162, .145, .124, .104], [1.497, 1.532, .142, .123, .1, .092]];
function gorget(m) {
  const n = m.seg(36, 12), sk = (x, y) => blend2(B.CHE, B.NEC, y, 1.53, .03);
  GL.forEach(([y0, y1, r0x, r0z, r1x, r1z], k) => {
    const ring = (y, rx, rz, off) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU - Math.PI; return ringPt(a, y, rx + off, rz + off, rz * 1.04 + off, .006, 2.2); });
    const rows = [ring(y0 - .004, r0x, r0z, -.002), ring(y0, r0x, r0z, .007), ring(lerp(y0, y1, .5), lerp(r0x, r1x, .5), lerp(r0z, r1z, .5), .009), ring(y1, r1x, r1z, .006), ring(y1 + .002, r1x - .006, r1z - .006, 0)];
    m.loft(m.lod === 2 ? [rows[0], rows[2], rows[4]] : rows, { slot: S.PLATE, skin: sk, crease: m.keep(0) ? 32 : 60, out: (x, y, z) => [x, .2, z - .006], ao: .9 });
    if (k < 2 && m.keep(1)) m.loft([ring(y1 - .001, r1x, r1z, .0072), ring(y1 + .005, r1x - .002, r1z - .002, .0072)], { slot: S.GLOW, skin: sk, crease: 180, out: (x, y, z) => [x, 0, z - .006] });
    if (m.keep(1)) m.tube(Array.from({ length: n + 1 }, (_, i) => { const a = i / n * TAU - Math.PI; return ringPt(a, y0 + .001, r0x + .0085, r0z + .0085, r0z * 1.04 + .0085, .006, 2.2); }), .0024, { slot: S.ACCENT, skin: sk, sides: 4, n: n + 2, cap: false });
  });
  // a mail fringe under the lowest lame, over the chest and the shoulders
  if (m.keep(0)) { const [y0, , r0x, r0z] = GL[0]; mail(m, t => { const a = lerp(-2.2, 2.2, t), p = ringPt(a, y0 - .004, r0x + .009, r0z + .009, r0z * 1.04 + .009, .006, 2.2), q = ringPt(a, y0 - .004, r0x + .025, r0z + .025, r0z * 1.04 + .025, .006, 2.2); return [p, [q[0] - p[0], 0, q[2] - p[2]]]; }, 30, torsoSkin); }
}

/** A fringe of riveted mail rings hanging from a line: at(t) -> [point, outward normal], n rings, two rows offset. */
function mail(m, at, n, skin) {
  for (let row = 0; row < 2; row++) for (let i = 0; i < n - row; i++) {
    const t = (i + .5 + row * .5) / n, [p, d] = at(t), M = faceTo([p[0], p[1] - .007 - row * .0085, p[2]], d, [0, 1, 0]), pts = [];
    for (let k = 0; k <= 8; k++) { const th = k / 8 * TAU, q = [Math.cos(th) * .0052, 0, Math.sin(th) * .0052], e = M.elements; pts.push([e[0] * q[0] + e[8] * q[2] + e[12], e[1] * q[0] + e[9] * q[2] + e[13], e[2] * q[0] + e[10] * q[2] + e[14]]); }
    m.tube(pts, .0011, { slot: S.METAL, skin, sides: 3, n: 9, cap: false, crease: 80 });
  }
}
// ---------------------------------------------------------------- the right arm in obsidian: pauldron, rerebrace, couter, vambrace, gauntlet
const paulCap = (u, v, h) => { const R = .092 + h, c = v < 0 ? lerp(1, Math.cos(v), .25) : Math.cos(v), fl = 1 - .1 * sstep(.4, 1, v); return [.2 + R * fl * Math.cos(u) * c + .004, 1.425 + R * Math.sin(v) * .96, R * 1.06 * Math.sin(u) * c]; };
const LAMES = [[[-1.02, .32], [1.02, .32], [.94, .86], [.34, 1.1], [-.34, 1.1], [-.94, .86]], [[-1.12, -.08], [1.12, -.08], [1.08, .38], [-1.08, .38]], [[-1.16, -.46], [1.16, -.46], [1.14, -.04], [-1.14, -.04]], [[-1.18, -.82], [1.18, -.82], [1.18, -.42], [-1.18, -.42]]];
function rightArm(m) {
  const sk = armSkin(1), U = B.UAR, F = B.FAR, x = .2;
  LAMES.forEach((o, i) => {
    const dh = -.004 * i, keep = m.keep(1) || i === 0 || i === 2;
    if (!keep) return;
    if (m.keep(1)) m.plate(o.map(p => [p[0] * 1.02, p[1] + (p[1] < .2 ? -.026 : .02)]), (u, v, h) => paulCap(u, v, h + dh - .002), { t: .0064, bevel: .0024, slot: i ? S.GLOW : S.ACCENT, skin: sk, crease: 58, out: () => [1, .3, 0], round: .4 });       // molten seam under each lame (the top one on copper)
    m.plate(o, (u, v, h) => paulCap(u, v, h + dh), { t: .0085, bevel: .0032, slot: S.PLATE, skin: sk, crease: m.keep(0) ? 30 : 58, out: () => [1, .3 - i * .15, 0], dome: i ? .002 : .005, inner: i ? 1 : 2 });
    if (m.keep(1)) m.tube(Array.from({ length: 13 }, (_, k) => { const u = lerp(o[0][0], o[1][0], k / 12) * .98; return paulCap(u, Math.min(o[0][1], o[1][1]) + .015, dh + .0072); }), .0022, { slot: S.ACCENT, skin: sk, sides: 4, n: 16 });
  });
  if (m.keep(0)) mail(m, t => { const u = lerp(-1.1, 1.1, t), p = paulCap(u, -.84, -.008), q = paulCap(u, -.84, .01); return [p, [q[0] - p[0], 0, q[2] - p[2]]]; }, 14, sk);
  // rerebrace on the outer upper arm, couter at the elbow with a fan
  const arm = (u, y, h) => { const R = .072 + h; return [x + R * Math.cos(u), y, -R * 1.04 * Math.sin(u)]; };
  panel(m, arm, -1.25, 1.25, 1.21, 1.355, { t: .009, nu: m.seg(10, 4), nv: m.seg(5, 2), slot: S.PLATE, skin: B.UAR, out: (px, py, pz) => [px - x, 0, pz], edge: .14, round: .35, dome: .003, crease: m.keep(0) ? 30 : 48 });
  const el = (u, y, h) => { const R = .07 + h + .014 * Math.max(0, 1 - ((y - 1.155) / .05) ** 2) * Math.max(0, -Math.sin(u)); return [x + R * Math.cos(u), y, -R * 1.04 * Math.sin(u)]; };
  panel(m, el, -2.6, -.3, 1.1, 1.205, { t: .009, nu: m.seg(9, 4), nv: m.seg(5, 2), slot: S.PLATE, skin: (px, py) => blend2(F, U, py, 1.155, .03), out: (px, py, pz) => [px - x, 0, pz], edge: .14, round: .5, dome: .006, crease: m.keep(0) ? 30 : 48 });
  if (m.keep(1)) m.plate([[-.03, -.024], [.03, -.024], [.036, .0], [0, .03], [-.036, 0]], (u, v, h) => el(-.35 + u / .07, 1.155 + v, h + .008), { t: .006, bevel: .0024, slot: S.PLATE, skin: (px, py) => blend2(F, U, py, 1.155, .03), out: (px, py, pz) => [px - x, 0, pz], round: .4 });
  // vambrace: two shells hinged on the outside, molten seam along the joint, riveted bands
  const vb = (u, y, h) => { const R = lerp(.058, .068, (y - .93) / .17) + h; return [x + R * Math.cos(u), y, -R * 1.05 * Math.sin(u)]; };
  for (const [u0, u1] of [[.12, 2.95], [-2.95, -.12]]) panel(m, vb, u0, u1, .935, 1.1, { t: .008, nu: m.seg(10, 4), nv: m.seg(6, 2), slot: S.PLATE, skin: F, out: (px, py, pz) => [px - x, 0, pz], edge: .12, round: .25, dome: .002, crease: m.keep(0) ? 30 : 48 });
  if (m.keep(1)) { m.tube(Array.from({ length: 6 }, (_, i) => vb(0, lerp(.94, 1.095, i / 5), .006)), .0026, { slot: S.GLOW, skin: F, sides: 4, n: 8 }); m.tube(Array.from({ length: 6 }, (_, i) => vb(Math.PI, lerp(.94, 1.095, i / 5), .006)), .0024, { slot: S.GLOW, skin: F, sides: 4, n: 8 });
    for (const y of [.962, 1.07]) m.revolve([[.0715, .007], [.0745, .004], [.0745, -.004], [.0715, -.007]].map(([r, yy]) => [r * lerp(.9, 1.05, (y - .93) / .17), yy]), { sides: m.seg(16, 8), slot: S.METAL, skin: F, m: T(x, y, 0, 0, 0, 0, 1, 1, 1.05), crease: 50 }); }
  // gauntlet: armoured glove, a flared cuff over the vambrace with a molten ring
  buildGlove(m, 1, { slot: S.RUBBER, slotKnuckle: S.PLATE, slotBack: S.PLATE, slotCuff: S.PLATE, cuff: false });
  m.revolve([[.05, .9], [.056, .915], [.064, .935], [.0675, .948], [.0655, .952]], { sides: m.seg(18, 8), slot: S.PLATE, skin: F, m: T(x, 0, 0, 0, 0, 0, 1, 1, 1.04), crease: 40, capA: false });
  if (m.keep(1)) m.revolve([[.0575, .9255], [.0605, .9225], [.0605, .917], [.0575, .9145]], { sides: 16, slot: S.GLOW, skin: F, m: T(x, 0, 0, 0, 0, 0, 1, 1, 1.05), crease: 50 });
}
// ---------------------------------------------------------------- the left arm: leather wraps, smith's glove, armband
function leftArm(m) {
  const F = B.FAL, U = B.UAL, x = -.2;
  // wraps spiralling up the forearm and round the upper arm under the cape
  for (const [y0, y1, r0, r1, turns, bone] of [[.915, 1.11, .052, .061, 5, F], [1.21, 1.33, .066, .07, 3, U]]) {
    const N = m.keep(0) ? turns * 14 : turns * 6, path = [];
    for (let i = 0; i <= N; i++) { const t = i / N, a = t * turns * TAU, y = lerp(y0, y1, t) + .006 * Math.sin(a), R = lerp(r0, r1, t) + .004; path.push([x - R * Math.cos(a), y, -R * 1.04 * Math.sin(a)]); }
    strapAlong(m, path, .022, .0034, (px, py, pz) => [px - x, 0, pz], { slot: S.RUBBER, skin: bone === F ? (px, py) => blend2(B.HAL, F, py, .9, .012) : U, n: N + 1 });
  }
  m.revolve([[.0705, .011], [.0735, .008], [.0735, -.008], [.0705, -.011]], { sides: m.seg(16, 8), slot: S.TEAM, skin: U, m: T(x, 1.37, 0, 0, 0, 0, 1, 1, 1.04), crease: 50 });
  buildGlove(m, -1, { slot: S.RUBBER, slotCuff: S.RUBBER, guard: false, cuff: false });
  m.revolve([[.049, .895], [.055, .91], [.064, .94], [.0705, .965], [.0725, .975], [.07, .978]], { sides: m.seg(18, 8), slot: S.PLATE2, skin: F, m: T(x, 0, 0, 0, 0, 0, 1, 1, 1.04), crease: 55, capA: false });
  if (m.keep(1)) buckleAt(m, [x - .062, .935, .0], [-1, 0, 0], { up: [0, 0, 1], w: .014, d: .012, t: .0024, skin: F, slot: S.METAL });
}

// ---------------------------------------------------------------- legs: boots with iron toe caps, knee cops and greaves with molten ridges
const GAI = [[.18, .077], [.22, .079], [.27, .08], [.32, .079], [.37, .081], [.42, .08], [.47, .079]];
const KNE = [[.445, .083], [.5, .088], [.55, .091], [.6, .095], [.645, .098]];
const rAt = (T, y) => { if (y <= T[0][0]) return T[0][1]; for (let i = 0; i < T.length - 1; i++) if (y <= T[i + 1][0]) return lerp(T[i][1], T[i + 1][1], (y - T[i][0]) / (T[i + 1][0] - T[i][0])); return T[T.length - 1][1]; };
/** A point round the lower leg s: u (0 front, sin(u) toward +x), y, radius r. */
const legAt = (s, u, y, r) => [s * .1 + r * Math.sin(u), y, .004 - r * 1.08 * Math.cos(u)];
/** Thigh panel of the apron on leg s: u (0 front .. outer side), v (0 top .. 1 hem), off outward. */
const tpAt = (s, u, v, off) => { const a = lerp(-.62, 1.32, u), y = lerp(.966, .655 + .012 * Math.sin(u * 6), v), R = lerp(.124, .118, v) + .006 * Math.sin(Math.PI * u) * (1 - .5 * v) + off, c = s * lerp(.094, .1, v); return [c + s * R * Math.sin(a), y, .004 - R * 1.05 * Math.cos(a)]; };
const tpSkin = s => { const TH = s < 0 ? B.THL : B.THR; return (x, y) => { const k = sstep(.985, .9, y); return k > .99 ? [TH, 1] : k < .01 ? [B.PEL, 1] : [B.PEL, 1 - k, TH, k]; }; };
function legs(m, side) {
  for (const s of [side]) {
    buildBoot(m, s, { slot: S.RUBBER, slotToe: S.METAL, slotRand: S.RUBBER, slotSole: S.RUBBER, slotMid: S.RUBBER, slotTongue: S.RUBBER, slotPanel: S.RUBBER });
    const SH = s < 0 ? B.SHL : B.SHR, TH = s < 0 ? B.THL : B.THR, x = s * .1, ksk = (px, py) => blend2(SH, TH, py, .515, .03), n = m.seg(18, 8);
    // padded gaiter on the shin: quilted rings
    const gq = (y, j) => (m.lod === 0 && j % 2 ? .0028 : 0);
    const gys = m.lod === 0 ? Array.from({ length: 13 }, (_, i) => lerp(.18, .47, i / 12)) : [.18, .3, .47];
    m.loft(gys.map((y, j) => Array.from({ length: n }, (_, i) => legAt(s, i / n * TAU, y, rAt(GAI, y) + gq(y, j)))), { slot: S.PLATE2, skin: SH, crease: 180, out: (px, py, pz) => [px - x, 0, pz - .004], ao: .8 });
    // padded knee under the cop
    const kys = m.lod === 0 ? Array.from({ length: 9 }, (_, i) => lerp(.445, .645, i / 8)) : [.445, .545, .645];
    m.loft(kys.map((y, j) => Array.from({ length: n }, (_, i) => legAt(s, i / n * TAU, y, rAt(KNE, y) + gq(y, j)))), { slot: S.PLATE2, skin: ksk, crease: 180, out: (px, py, pz) => [px - x, 0, pz - .004], ao: .75 });
    // greave: two shells on the front of the shin, a crack between them; the molten seam lies at the bottom of the crack
    const gv = (u, y, h) => legAt(s, u, y, rAt(GAI, y) + .005 + h + .005 * Math.max(0, Math.cos(u)) ** 2);
    for (const [u0, u1] of [[.11, 1.35], [-1.35, -.11]]) panel(m, gv, u0, u1, .2, .44, { t: .008, nu: m.seg(8, 3), nv: m.seg(8, 3), slot: S.PLATE, skin: SH, out: (px, py, pz) => [px - x, 0, pz], edge: .12, round: .25, dome: .003, crease: m.keep(0) ? 26 : 48 });
    m.grid(2, m.seg(8, 3), (u, v) => gv(lerp(-.13, .13, u), lerp(.205, .435, v), -.0015), { slot: S.GLOW, skin: SH, crease: 180, out: (px, py, pz) => [px - x, 0, pz] });
    if (m.keep(1)) for (const k of [-1, 1]) m.tube(Array.from({ length: 9 }, (_, i) => gv(k * .115, lerp(.205, .435, i / 8), .0082)), .0022, { slot: S.ACCENT, skin: SH, sides: 4, n: 12 });       // hot rims along the crack
    if (m.keep(1)) for (const y of [.25, .39]) { m.grid(m.seg(12, 5), 2, (u, v) => legAt(s, lerp(1.28, TAU - 1.28, u), y + (v - .5) * .018, rAt(GAI, y) + .003 + .0016 * Math.sin(v * Math.PI)), { slot: S.RUBBER, skin: SH, crease: 70, out: (px, py, pz) => [px - x, 0, pz - .004] });
      const p = legAt(s, s * 2.0, y, rAt(GAI, y) + .006), q = legAt(s, s * 2.0, y, rAt(GAI, y) + .02); buckleAt(m, p, [q[0] - p[0], 0, q[2] - p[2]], { up: [0, 1, 0], w: .022, d: .014, t: .0026, skin: SH, slot: S.METAL }); }
    // knee: a lame on the thigh, the cop (keel, rim, a wing on the outer side), a lame on the shin; straps above and below
    const kr = y => rAt(KNE, y) + .006, kc = (u, y, h) => { const R = kr(y) + h + .016 * Math.max(0, 1 - (u / 1.05) ** 2) * Math.max(0, 1 - ((y - .53) / .06) ** 2); return legAt(s, u, y, R); };
    panel(m, (u, y, h) => legAt(s, u, y, kr(y) + .003 + h), -.95, .95, .585, .625, { t: .007, nu: m.seg(8, 3), nv: 2, slot: S.PLATE, skin: TH, out: (px, py, pz) => [px - x, 0, pz], edge: .15, round: .45 });
    panel(m, (u, y, h) => legAt(s, u, y, rAt(GAI, Math.min(y, .47)) + .009 + h), -.95, .95, .44, .474, { t: .007, nu: m.seg(8, 3), nv: 2, slot: S.PLATE, skin: SH, out: (px, py, pz) => [px - x, 0, pz], edge: .15, round: .45 });
    panel(m, kc, -1.05, 1.05, .465, .6, { t: .009, nu: m.seg(10, 4), nv: m.seg(7, 3), slot: S.PLATE, skin: ksk, out: (px, py, pz) => [px - x, 0, pz], edge: .12, round: .55, dome: .003, crease: m.keep(0) ? 28 : 48 });
    if (m.keep(1)) {
      const rim = []; for (let i = 0; i <= 28; i++) { const t = i / 28 * TAU, c = Math.cos(t), sn = Math.sin(t), p = 5, k = .96 / Math.pow(Math.abs(c) ** p + Math.abs(sn) ** p, 1 / p); rim.push(kc(1.05 * c * k, .5325 + .0675 * sn * k, .0098)); }
      m.tube(rim, .0024, { slot: S.ACCENT, skin: ksk, sides: 4, n: 34, cap: false });
      m.tube(Array.from({ length: 7 }, (_, i) => kc(0, lerp(.475, .59, i / 6), .0095)), t => .0042 * (1 - .3 * Math.abs(t - .5) * 2), { slot: S.PLATE, skin: ksk, sides: 4, n: 10 });       // keel
      panel(m, (u, y, h) => kc(u, y, h + .002), s * .72, s * 1.55, .49, .575, { t: .007, nu: 4, nv: 3, slot: S.PLATE, skin: ksk, out: (px, py, pz) => [px - x, 0, pz], edge: .15, round: .7 });       // wing
      for (const [y, bone] of [[.652, TH], [.438, SH]]) { m.grid(m.seg(12, 5), 2, (u, v) => legAt(s, lerp(1.15, TAU - 1.15, u), y + (v - .5) * .016, (y > .5 ? rAt(KNE, .645) : rAt(GAI, .44)) + .003 + .0015 * Math.sin(v * Math.PI)), { slot: S.RUBBER, skin: bone, crease: 70, out: (px, py, pz) => [px - x, 0, pz - .004] }); }
    }
    // the apron's thigh panel: leather with a real thickness, a rolled edge, rivets, a strap round the thigh
    const nu = m.seg(12, 4), nv = m.seg(8, 3), tsk = tpSkin(s);
    m.grid(nu, nv, (u, v) => tpAt(s, u, v, .004), { slot: S.PLATE2, skin: tsk, crease: 180, out: (px, py, pz) => [px - s * .1, 0, pz], ao: (px, py) => .72 + .28 * sstep(.7, .9, py) });
    if (m.keep(1)) m.grid(nu, nv, (u, v) => tpAt(s, u, v, -.002), { slot: S.PLATE2, skin: tsk, crease: 180, out: (px, py, pz) => [-(px - s * .1), 0, -pz], ao: .45 });
    m.tube([...Array.from({ length: 9 }, (_, i) => tpAt(s, 0, 1 - i / 8 * .985, .001)), ...Array.from({ length: 11 }, (_, i) => tpAt(s, i / 10, 1, .001)), ...Array.from({ length: 9 }, (_, i) => tpAt(s, 1, 1 - (i + 1) / 9 * .985, .001))], .0042, { slot: S.PLATE2, skin: tsk, sides: m.keep(1) ? 5 : 3, n: m.seg(40, 12) });       // rolled edge
    if (m.keep(1)) { m.grid(m.seg(10, 4), 2, (u, v) => { const p = tpAt(s, lerp(-.02, 1.02, u), .5 + (v - .5) * .06, .0075 + .002 * Math.sin(v * Math.PI)); return p; }, { slot: S.RUBBER, skin: TH, crease: 70, out: (px, py, pz) => [px - s * .1, 0, pz] });
      const p = tpAt(s, .78, .5, .011), q = tpAt(s, .78, .5, .03); buckleAt(m, p, [q[0] - p[0], 0, q[2] - p[2]], { up: [0, 1, 0], w: .03, d: .02, t: .003, skin: TH, slot: S.METAL }); }
    if (m.keep(0)) for (let i = 0; i < 5; i++) for (const u of [0, 1]) { const v = .08 + i * .2, p = tpAt(s, u, v, .0075), q = tpAt(s, u, v, .02); screw(m, p, [q[0] - p[0], q[1] - p[1], q[2] - p[2]], { r: .0034, h: .0016, skin: tsk }); }
    if (m.keep(0)) for (const [u, v, r] of [[.32, .28, .012], [.6, .76, .009]]) { const pts = Array.from({ length: 9 }, (_, i) => { const t2 = i / 9 * TAU, k = .75 + .35 * hash(i, u * 100 + s); return [u + Math.cos(t2) * r * k / .2, v + Math.sin(t2) * r * k / .33]; });
      m.plate(pts, (uu, vv, h) => tpAt(s, uu, vv, .0042 + h), { t: .0008, bevel: .0003, slot: S.RUBBER, skin: tsk, round: 0, inner: 0, out: (px, py, pz) => [px - s * .1, 0, pz] });
      m.tube([...pts, pts[0]].map(([uu, vv]) => tpAt(s, uu, vv, .0054)), .0011, { slot: S.GLOW, skin: tsk, sides: 3, n: 12, cap: false }); }
  }
  if (side < 0) return;
  // forging hammer in a loop on the right thigh panel, over the strap, head up by the hip
  { const TH = B.THR, base = tpAt(1, .82, .62, .013), top = tpAt(1, .82, .05, .016), dir = [top[0] - base[0], top[1] - base[1], top[2] - base[2]], L = Math.hypot(...dir), D2 = dir.map(q => q / L);
    m.tube([base, [base[0] + D2[0] * L * .7, base[1] + D2[1] * L * .7, base[2] + D2[2] * L * .7], top], t => .0085 - .0015 * t, { slot: S.RUBBER, skin: tpSkin(1), sides: m.keep(1) ? 7 : 4, n: 5 });
    const hc = [top[0] + D2[0] * .012, top[1] + D2[1] * .012, top[2] + D2[2] * .012], HM = faceTo(hc, D2, [0, 0, 1]);
    sqBlock(m, hc, [.013, .015, .048], { p: 3.2, slot: S.METAL, skin: tpSkin(1), nu: 10, nv: 6, m: HM.clone().setPosition(0, 0, 0) });
    if (m.keep(1)) { const e = HM.elements, at = q => [e[0] * q[0] + e[4] * q[1] + e[8] * q[2] + e[12], e[1] * q[0] + e[5] * q[1] + e[9] * q[2] + e[13], e[2] * q[0] + e[6] * q[1] + e[10] * q[2] + e[14]];
      m.tube([at([0, 0, -.047]), at([0, 0, -.06])], t => .011 * (1 - .4 * t), { slot: S.METAL, skin: tpSkin(1), sides: 6, n: 2 }); m.tube([at([0, 0, .046]), at([0, -.002, .066])], t => .009 * (1 - .75 * t), { slot: S.METAL, skin: tpSkin(1), sides: 6, n: 3, flat: .35 });
      m.grid(4, 2, (u, v) => tpAt(1, .82 + (u - .5) * .11, .36 + (v - .5) * .05, .0105 + .008 * Math.sin(u * Math.PI)), { slot: S.PLATE2, skin: TH, crease: 70, out: (px, py, pz) => [px - .1, 0, pz] }); }       // the loop holding the handle
  }
}

// ---------------------------------------------------------------- the helm: faceted obsidian, eye ports, grille, molten fissures, iron band, aventail
const H = B.HEA;
const HF = 12;       // the shell is knapped into twelve facets round, six rows up: obsidian breaks into flat planes
const hp = (lon, lat, off = 0) => skullPt(lon, lat, .0172 + .0028 * sstep(.4, 1.3, lat) - .006 * sstep(.95, 1.45, lat) + off, 0);
/** A point on the faceted shell: the facet's corners are on hp, inside it the plane between them. */
const hf = (lon, lat, off = 0) => { const st = TAU / HF, i = Math.floor((lon + Math.PI) / st), l0 = -Math.PI + i * st, t = (lon - l0) / st, LR = [-1.1, -.72, -.36, 0, .34, .66, .98, 1.27, 1.5707], j = Math.max(0, LR.findIndex((v, k) => lat >= v && lat <= LR[k + 1])), a0 = LR[j], a1 = LR[j + 1] ?? 1.5707, w = clamp((lat - a0) / (a1 - a0 || 1), 0, 1), P = (lo, la) => hp(lo, la, off), A = P(l0, a0), Bq = P(l0 + st, a0), C = P(l0, a1), D = P(l0 + st, a1); return [0, 1, 2].map(k => lerp(lerp(A[k], Bq[k], t), lerp(C[k], D[k], t), w)); };
const hLo = lon => { const al = Math.abs(lon); return lerp(-1.05, -.72, sstep(1.2, 2.4, al)); };
function helm(m) {
  const nu = m.lod === 0 ? 72 : m.seg(36, 12), nv = m.lod === 2 ? 4 : 16;
  m.ell([0, 1.66, -.012], [.076, .098, .09], { slot: S.CLOTH, skin: H, nu: 12, nv: 7, ao: .4 });       // padding: nothing shows through the ports
  m.grid(nu, nv, (u, v) => { const lon = u * TAU - Math.PI, lat = lerp(hLo(lon), 1.5707, v ** .9); return m.lod === 2 ? hp(lon, lat) : hf(lon, lat); }, { wrapU: true, capB: true, slot: S.PLATE, skin: H, crease: m.lod === 2 ? 40 : 14, out: outHead, ao: (x, y) => .66 + .34 * sstep(1.6, 1.74, y) });
  // molten seams along six facet edges of the dome, from the brow band to the crown
  if (m.keep(1)) for (let i = 0; i < HF; i += 2) { const lon = -Math.PI + (i + 1) * TAU / HF; m.tube(Array.from({ length: 7 }, (_, k) => hf(lon, lerp(.5, 1.42, k / 6), -.0004)), t => .0019 * (1 - .55 * t), { slot: S.GLOW, skin: H, sides: 3, n: 8, crease: 80 }); }
  // the lower rim, on hot copper
  m.tube(Array.from({ length: 49 }, (_, i) => { const lon = i / 48 * TAU - Math.PI; return hp(lon, hLo(lon) + .015, -.001); }), .0042, { slot: S.ACCENT, skin: H, sides: m.keep(1) ? 5 : 3, n: m.seg(56, 16), cap: false, crease: 80 });
  // eye ports: deep rings of iron, smoked glass set back in them
  for (const s of [-1, 1]) {
    const p = hp(s * .38, .08, .001), q = hp(s * .38, .08, .015), n = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], M = faceTo(p, n, [0, 1, 0]).multiply(T(0, 0, 0, 0, 0, 0, 1.18, 1, .88));
    m.revolve([[.0175, -.002], [.019, .004], [.0175, .0075], [.0135, .0068], [.012, -.004]], { sides: m.seg(18, 8), slot: S.METAL, skin: H, m: M, crease: 45 });
    m.revolve([[.0002, -.003], [.0122, -.003]], { sides: m.seg(16, 8), slot: S.VISOR, skin: H, m: M, crease: 80 });
    if (m.keep(1)) m.revolve([[.0124, -.0015], [.0134, .001], [.0127, .0032]], { sides: 16, slot: S.GLOW, skin: H, m: M, crease: 60 });       // the ember rim deep in the port
    if (m.keep(0)) for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .3; m.revolve([[.0002, .0016], [.0016, .0009], [.0017, 0]], { sides: 6, slot: S.METAL, skin: H, m: M.clone().multiply(T(Math.cos(a) * .0158, .0068, Math.sin(a) * .0158)), crease: 40 }); }
  }
  // breathing grille at the mouth: a raised boss with slots lit from inside
  { const gm = (u, v, h) => hp(u / .085, -.58 + v / .104, h + .003 + .008 * Math.max(0, 1 - (u / .034) ** 2));
    m.plate([[-.034, -.034], [.034, -.034], [.038, .0], [.026, .024], [-.026, .024], [-.038, .0]], gm, { t: .0075, bevel: .003, slot: S.METAL, skin: H, inner: 1, round: .3, out: outHead });
    for (let i = 0; i < 4; i++) { const v = -.022 + i * .0125; m.plate([[-.026 + .003 * Math.abs(i - 1.5), -.0026], [.026 - .003 * Math.abs(i - 1.5), -.0026], [.026 - .003 * Math.abs(i - 1.5), .0026], [-.026 + .003 * Math.abs(i - 1.5), .0026]], (uu, vv, h) => gm(uu, v + vv, h + .0074), { t: .0006, bevel: .0002, slot: S.GLOW, skin: H, round: 0, inner: 0, out: outHead }); if (m.keep(0)) m.box(gm(0, v + .0062, .0095), [.06 - .006 * Math.abs(i - 1.5), .0034, .006], .001, { slot: S.METAL, skin: H, m: null }); } }
  // the prow: a raised keel down the faceplate, from the brow to the chin
  if (m.keep(1)) m.tube(Array.from({ length: 9 }, (_, i) => hp(0, lerp(.42, -.96, i / 8), .0042 - .002 * Math.sin(i / 8 * Math.PI))), t => .0045 * (1 - .35 * t), { slot: S.PLATE, skin: H, sides: 4, n: 12 });
  // molten fissures over the cheeks and the brow
  if (m.keep(1)) {
    const cracks = [[[-.62, -.18], [-.78, -.36], [-.75, -.58], [-.88, -.72]], [[-.78, -.36], [-1.0, -.32]], [[.6, -.2], [.82, -.42], [.95, -.4]], [[.82, -.42], [.8, -.66]], [[-.55, .24], [-.72, .3]], [[.55, .24], [.7, .18]]];
    for (const c of cracks) { const pts = []; for (let i = 0; i < c.length - 1; i++) for (let k = 0; k < 3; k++) { const t = k / 3; pts.push([lerp(c[i][0], c[i + 1][0], t), lerp(c[i][1], c[i + 1][1], t)]); } pts.push(c[c.length - 1]); m.tube(pts.map(([lon, lat]) => hp(lon, lat, .0006)), t => .0021 * (1 - .5 * t), { slot: S.GLOW, skin: H, sides: 3, n: pts.length * 2, crease: 80 }); }
  }
  // iron band round the crown with rivets, a ridge over the top
  if (m.keep(1)) {
    strapAlong(m, Array.from({ length: 37 }, (_, i) => { const lon = i / 36 * TAU - Math.PI; return hf(lon, .44 + .04 * Math.cos(lon), .0026); }), .014, .0028, outHead, { slot: S.METAL, skin: H, closed: true, n: m.seg(48, 16) });
      }
  // aventail: a leather curtain from the helm's back rim over the nape
  const av = (u, v, h) => { const lon = lerp(1.05, TAU - 1.05, u), p = hp(lon, hLo(lon) + .06, .003 + h), y = p[1] - .048 * v, k = 1 + .3 * v; return [p[0] * k, y, HEAD_C[2] + (p[2] - HEAD_C[2]) * k + .008 * v]; };
  m.grid(m.seg(18, 7), m.seg(4, 2), (u, v) => av(u, v, 0), { slot: S.PLATE2, skin: (x, y) => blend2(B.NEC, H, y, 1.6, .03), crease: 180, out: (x, y, z) => [x, 0, z - HEAD_C[2]], ao: .7 });
  if (m.keep(1)) m.grid(m.seg(18, 7), m.seg(4, 2), (u, v) => av(u, v, -.003), { slot: S.PLATE2, skin: (x, y) => blend2(B.NEC, H, y, 1.6, .03), crease: 180, out: (x, y, z) => [-x, 0, -(z - HEAD_C[2])], ao: .35 });
}

// ---------------------------------------------------------------- the half-cape over the left shoulder (cloth rig: 5 columns x 3 free rows)
const KC = 5, KR = 3;
const KA = t => lerp(-1.72, -4.2, t);       // from his left shoulder round the back to below the right shoulder blade
const kcTop = c => { const t = c / (KC - 1), a = KA(t); return [Math.sin(a) * (.214 + .02 * (1 - t) ** 4), lerp(1.458, 1.4, t) + .03 * Math.sin(t * Math.PI) + .055 * (1 - t) ** 4, .004 - Math.cos(a) * .176]; };
const kcNode = (c, r) => { const p = kcTop(c), w = r / KR, t = c / (KC - 1), ease = Math.sin(w * Math.PI / 2), hem = lerp(.7, .82, t), a = KA(t); return [p[0] + Math.sin(a) * .05 * ease, lerp(p[1], hem, w), p[2] - Math.cos(a) * .035 * ease + .03 * ease]; };
const CAPE = makeClothDef(Array.from({ length: KR + 1 }, (_, r) => Array.from({ length: KC }, (_, c) => kcNode(c, r))));
const ragged = (u, m) => (m.lod === 2 ? 0 : .055 * (hash(Math.floor(u * 17), 7) * .7 + .3) * Math.max(0, Math.sin(u * 17 * Math.PI)) ** .6);
function capeAt(m, u, v, off) { const col = u * (KC - 1), row = v * KR, p = kcNode(col, row), fold = m.lod === 2 ? 0 : .017 * Math.sin(u * 17 + v * 1.5) * (.25 + .75 * v) + .005 * Math.sin(u * 43) * v, n = [Math.sin(KA(u)), 0, -Math.cos(KA(u))]; return { p: [p[0] + n[0] * (fold + off), p[1] - (v > .97 ? ragged(u, m) * (v - .97) / .03 : 0), p[2] + n[2] * (fold + off)], col, row }; }
function capePatch(m, off, sign, slot, ao, vMax = 1, hemOf = null, char = -1) {
  const nu = m.lod === 0 ? (hemOf ? 44 : 68) : m.seg(24, 8), nv = Math.max(2, Math.round(m.seg(11, 4) * (hemOf ? .4 : vMax))), V = [], F = [], nd = new Map();
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv * (hemOf ? hemOf(u) : vMax), q = capeAt(m, u, v, off); V.push(q.p); nd.set(pkey(...q.p), [q.col, q.row]); }
  const F2 = [];
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = i + j * (nu + 1), b = a + 1, c = a + nu + 1, d = c + 1, u = (i + .5) / nu, burnt = char >= 0 && (j + .5) / nv > .84 - .05 * hash(Math.floor(u * 23), 3) - .03 * Math.sin(u * 31); (burnt ? F2 : F).push(a, b, c, b, d, c); }
  const aoF = typeof ao === 'function' ? (x, y, z) => { const k = nd.get(pkey(x, y, z)); return ao(x, y, k ? k[1] / KR : 0); } : ao;
  const o = { crease: 180, ao: aoF, skin: (x, y, z) => { const k = nd.get(pkey(x, y, z)); return k ? clothSkin(CAPE, k[0], k[1]) : [B.CHE, 1]; }, out: (x, y, z) => [sign * x, 0, sign * (z - .004)] };
  m.surf(V, F, { ...o, slot });
  if (F2.length) m.surf(V, F2, { ...o, slot: char });
}
/** A rolled edge along the cape (u, v pairs), radius r at offset off, skinned on the cloth point by point. */
function capeEdge(m, uv, off, r, slot) {
  const pts = uv.map(([u, v]) => capeAt(m, u, v, off).p);
  m.tube(pts, r, { slot, sides: m.keep(0) ? 5 : 4, n: m.seg(Math.round(pts.length * 1.3), pts.length), cap: false, skin: (x, y, z) => { let b = 0, bd = 1e9; pts.forEach((p, k) => { const d = (p[0] - x) ** 2 + (p[1] - y) ** 2 + (p[2] - z) ** 2; if (d < bd) { bd = d; b = k; } }); return clothSkin(CAPE, uv[b][0] * (KC - 1), Math.min(uv[b][1], 1) * KR); } });
}
const CAPELET = u => .3 + .035 * Math.sin(u * 23 + 1) + .02 * Math.sin(u * 9);     // the capelet's hem (v), scalloped
function halfCape(m, part) {
  if (part === 1) return capeTrim(m);
  // heavy wool, darkening to char toward the ragged hem
  capePatch(m, .004, 1, S.CLOTH2, (x, y) => .74 + .26 * sstep(.8, 1.3, y), 1, null, m.keep(1) ? S.RUBBER : -1);
  if (m.keep(1)) capePatch(m, -.003, -1, S.CLOTH2, (x, y, v) => .45 * (1 - .6 * sstep(.8, .985, v)));
}
function capeTrim(m) {
  if (m.keep(1)) {
    const N = m.keep(0) ? 36 : 14, hem = Array.from({ length: N + 1 }, (_, i) => [i / N, 1]), side = u => Array.from({ length: 12 }, (_, j) => [u, j / 11 * .985]);
    capeEdge(m, hem, .0005, .0036, S.GLOW);                 // the embers along the burnt edge
    capeEdge(m, side(0), .0005, .0036, S.CLOTH2); capeEdge(m, side(1).reverse(), .0005, .0036, S.CLOTH2);
    // the capelet: a second, shorter layer of the same wool over the shoulder, its scalloped hem rolled
    capePatch(m, .0125, 1, S.CLOTH2, (x, y) => .82 + .18 * sstep(1.1, 1.4, y), 1, CAPELET);
    capePatch(m, .0078, -1, S.CLOTH2, .5, 1, CAPELET);
    const Nc = m.keep(0) ? 30 : 12; capeEdge(m, Array.from({ length: Nc + 1 }, (_, i) => [i / Nc, CAPELET(i / Nc)]), .0101, .0033, S.PLATE2);
    capeEdge(m, Array.from({ length: 6 }, (_, j) => [0, j / 5 * CAPELET(0)]), .0101, .0033, S.PLATE2); capeEdge(m, Array.from({ length: 6 }, (_, j) => [1, (1 - j / 5) * CAPELET(1)]), .0101, .0033, S.PLATE2);
  }
  // a rolled top edge on the shoulder, an iron ring brooch in front, a chain across the chest to a clasp on the right
  m.tube(Array.from({ length: 9 }, (_, i) => { const p = kcTop(i / 8 * (KC - 1)); return [p[0], p[1] + .006, p[2]]; }), .0092, { slot: S.CLOTH2, skin: B.CHE, sides: m.keep(1) ? 6 : 4, n: m.seg(14, 5) });
  const p0 = kcTop(0), B0 = [p0[0] + .004, p0[1] - .02, p0[2] - .045];
  { const M = faceTo(B0, [-.35, .25, -.9], [0, 1, 0]);
    m.revolve([[.0002, .0045], [.012, .0045], [.017, .002], [.017, -.002]], { sides: m.seg(16, 8), slot: S.METAL, skin: B.CHE, m: M, crease: 40 });
    if (m.keep(1)) m.revolve([[.0168, .0035], [.0215, .0025], [.0228, -.0005], [.0195, -.003]], { sides: 18, slot: S.ACCENT, skin: B.CHE, m: M, crease: 40 }); }
  if (m.keep(1)) {
    const C1 = gP(.66, 1.405, .006), MC = faceTo(C1, [.45, .05, -.9], [0, 1, 0]);
    m.revolve([[.0002, .004], [.009, .004], [.0125, .0018], [.0125, -.002]], { sides: m.seg(14, 8), slot: S.METAL, skin: B.CHE, m: MC, crease: 40 });
    m.revolve([[.012, .003], [.0155, .0022], [.0165, -.0004], [.0138, -.0025]], { sides: 14, slot: S.ACCENT, skin: B.CHE, m: MC, crease: 40 });
    const ch = chainPath(B0, C1);
    if (m.keep(0)) chainLinks(m, ch); else m.tube(ch, .0028, { slot: S.METAL, skin: B.CHE, sides: 4, n: 16 });
  }
}
/** The chest chain's path: from the brooch to the clasp, sagging over the gambeson (offset over its quilting). */
function chainPath(A, Bp) {
  const aA = Math.atan2(A[0], -(A[2] - .004)), aB = Math.atan2(Bp[0], -(Bp[2] - .004)), pts = [];
  for (let i = 0; i <= 16; i++) { const t = i / 16, a = lerp(aA, aB, t), y = lerp(A[1], Bp[1], t) - .034 * Math.sin(t * Math.PI), p = gP(a, y, .0105); pts.push(i === 0 ? A : i === 16 ? Bp : p); }
  return pts;
}
/** Oval links along a path, each turned a quarter from the last. */
function chainLinks(m, pts) {
  const L = .0115; let acc = 0;
  for (let i = 1; i < pts.length; i++) acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]);
  const n = Math.floor(acc / L), at = d => { let s0 = 0; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); if (s0 + l >= d) { const t = (d - s0) / l; return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; } s0 += l; } return pts[pts.length - 1]; };
  for (let k = 0; k < n; k++) {
    const c = at((k + .5) * acc / n), a = at(k * acc / n), b = at((k + 1) * acc / n), dir = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], dl = Math.hypot(...dir), d = dir.map(x => x / dl);
    const out = [c[0], 0, c[2] - .004], ol = Math.hypot(out[0], out[2]) || 1, nrm = [out[0] / ol, 0, out[2] / ol], side = [d[1] * nrm[2] - d[2] * nrm[1], d[2] * nrm[0] - d[0] * nrm[2], d[0] * nrm[1] - d[1] * nrm[0]];
    const M = faceTo(c, k % 2 ? nrm : side, d), ring = [];
    for (let i = 0; i <= 10; i++) { const th = i / 10 * TAU, q = [Math.cos(th) * .0033, Math.sin(th) * .0058], e = M.elements; ring.push([e[0] * q[0] + e[8] * q[1] + e[12], e[1] * q[0] + e[9] * q[1] + e[13], e[2] * q[0] + e[10] * q[1] + e[14]]); }     // in the plane across the normal, long along the chain
    m.tube(ring, .0011, { slot: S.METAL, skin: B.CHE, sides: 3, n: 11, cap: false, crease: 80 });
  }
}

// ---------------------------------------------------------------- close range: rivets, stitches, the apron's tacks, crack branches, boot details
function detail(m) {
  // rivets round the plastron and down the apron's edges
  for (let i = 0; i < 14; i++) { const t = i / 14 * TAU, u = .39 * Math.cos(t), v = lerp(1.2, 1.35 - .045 * (u / .42) ** 2, (Math.sin(t) * .9 + 1) / 2); const [q, d] = mapAt(apMap, u, v, .0198 + .006 * Math.sin(Math.PI * clamp((v - 1.2) / .15, 0, 1))); screw(m, q, d, { r: .0034, h: .0018, skin: torsoSkin }); }
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const v = lerp(1.0, 1.34, i / 5), [q, d] = mapAt(apMap, s * .6, v, .0068); screw(m, q, d, { r: .003, h: .0015, skin: torsoSkin }); }
  stitchLine(m, Array.from({ length: 30 }, (_, i) => { const t = i / 29, u = lerp(-.6, .6, t); return apMap(u, BIB_HI(u) - .008, .0066); }), { skin: torsoSkin, n: 70, slot: S.CLOTH });
  // pauldron rivets, vambrace rivets, gorget rivets
  for (let i = 0; i < 4; i++) for (const u of [-.95, .95]) { const v = [.36, -.04, -.42, -.78][i], [q, d] = mapAt(paulCap, u, v + .05, .0088 - .004 * i); screw(m, q, d, { r: .0032, h: .0016, skin: armSkin(1) }); }
  for (const y of [.962, 1.07]) for (const u of [-1.2, -.4, .4, 1.2, 2.0, -2.0]) { const R = .0745 * lerp(.9, 1.05, (y - .93) / .17); screw(m, [.2 + R * Math.cos(u), y, -R * 1.05 * Math.sin(u)], [Math.cos(u), 0, -Math.sin(u)], { r: .0026, h: .0014, skin: B.FAR }); }
  for (let k = 0; k < 3; k++) for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, [y0, , r0x, r0z] = GL[k], p = ringPt(a, y0 + .012, r0x + .011, r0z + .011, r0z * 1.04 + .011, .006, 2.2); screw(m, p, [p[0], .3, p[2] - .006], { r: .0026, h: .0014, skin: (x, y) => blend2(B.CHE, B.NEC, y, 1.53, .03) }); }
  // stitches along the wraps' edges are their spiral: the gambeson's quilting lines
  for (const sg of [1, -1]) for (let k = -14; k <= 14; k++) { const pts = []; for (let i = 0; i <= 12; i++) { const y = lerp(1.0, 1.44, i / 12), a = (k - sg * y * QY) / QA + Math.PI; if (Math.abs(Math.cos(a)) < .99 && Math.cos(a) < .25) pts.push(gP(a, y, -.0003)); else if (pts.length) break; } if (pts.length > 3) stitchLine(m, pts, { skin: torsoSkin, n: pts.length * 3, slot: S.CLOTH2 }); }
  // fine branches of the helm's fissures
  for (const [a, b] of [[[-.32, .24], [-.36, .4]], [[.3, .34], [.36, .46]], [[-.75, -.58], [-.6, -.66]], [[.82, -.42], [.7, -.5]], [[.06, .74], [.2, .8]]]) m.tube([0, 1, 2, 3].map(k => { const t = k / 3; return hp(lerp(a[0], b[0], t), lerp(a[1], b[1], t), .0008); }), t => .0012 * (1 - .6 * t), { slot: S.GLOW, skin: H, sides: 3, n: 6 });
  for (let i = 0; i < 16; i++) { const lon = i / 16 * TAU - Math.PI; screw(m, hf(lon, .44 + .04 * Math.cos(lon), .0058), outHead(...hp(lon, .44, 0)), { r: .0028, h: .0016, skin: H }); }
}
function detail2(m) {
  for (const s of [-1, 1]) { const x = s * .1, SH = s < 0 ? B.SHL : B.SHR;
    for (const y of [.22, .32, .42]) for (const u of [-1.2, -.3, .3, 1.2]) { const p = legAt(s, u, y, rAt(GAI, y) + .0135 + .005 * Math.max(0, Math.cos(u)) ** 2), q = legAt(s, u, y, rAt(GAI, y) + .03); screw(m, p, [q[0] - p[0], 0, q[2] - p[2]], { r: .0026, h: .0014, skin: SH }); }
    for (const u of [-.85, .85]) { const y = .5, R0 = rAt(KNE, y) + .006 + .0095 + .016 * Math.max(0, 1 - (u / 1.05) ** 2) * Math.max(0, 1 - ((y - .53) / .06) ** 2), p = legAt(s, u, y, R0), q = legAt(s, u, y, R0 + .02); screw(m, p, [q[0] - p[0], 0, q[2] - p[2]], { r: .0028, h: .0014, skin: (px, py) => blend2(SH, s < 0 ? B.THL : B.THR, py, .515, .03) }); } }
  // finger lames over the gauntlet's middle and outer segments
  for (let i = 0; i < 4; i++) { const fp = fingerPath(1, i); for (const k of [3, 5]) { const a = fp.pts[k], b = fp.pts[k + 1], bk = fp.back[k]; m.tube([[a[0] + bk[0] * .0118, a[1] + bk[1] * .0118, a[2]], [b[0] + bk[0] * .0118, b[1] + bk[1] * .0118, b[2]]], .0058, { slot: S.PLATE, skin: B.HAR, sides: 5, n: 2, flat: .55, up: [0, 0, 1] }); } }
  // burnt threads hanging from the cape's ragged hem
  for (let i = 0; i < 34; i++) { const u = (i + .5) / 34, q = capeAt(m, u, .99, .002), col = u * (KC - 1), L = .012 + .02 * hash(i, 3); m.tube([q.p, [q.p[0] + (hash(i, 5) - .5) * .008, q.p[1] - L, q.p[2] + .002]], .0009, { slot: S.CLOTH2, sides: 3, n: 2, skin: () => clothSkin(CAPE, col, .99 * KR) }); }
}
function detail3(m) {
  // sparks burnt into the leather: small smouldering pits on the apron, the leg panels and the spats
  for (let i = 0; i < 22; i++) { const u = lerp(-.55, .55, hash(i, 1)), v = lerp(1.0, 1.33, hash(i, 2)), p = apMap(u, v, .0068); m.ell(p, [.0016, .0016, .0012], { slot: S.GLOW, skin: torsoSkin, nu: 5, nv: 3 }); }
  // stitches along both edges of each thigh panel, along the bib and the sash
  for (const s of [-1, 1]) for (const u of [.035, .965]) stitchLine(m, Array.from({ length: 10 }, (_, i) => tpAt(s, u, i / 9 * .95, .0052)), { skin: tpSkin(s), n: 40, slot: S.CLOTH2 });
  for (const dv of [.012, -.012]) stitchLine(m, Array.from({ length: 31 }, (_, i) => { const a = i / 30 * TAU - Math.PI; return ringPt(a, 1.062 + dv + .006 * Math.sin(a * 3), .1788, .1408, .1368, .004); }), { skin: B.SPI, n: 90, slot: S.CLOTH2 });
  for (const s of [-1, 1]) stitchLine(m, Array.from({ length: 12 }, (_, i) => apMap(s * .59, lerp(.995, 1.36, i / 11), .0068)), { skin: torsoSkin, n: 30, slot: S.CLOTH2 });
  // lacing across the vambrace's hinge
  for (let i = 0; i < 5; i++) { const y = .95 + i * .033, R = lerp(.058, .068, (y - .93) / .17) + .0085; m.tube([[.2 + R * Math.cos(-.16), y, -R * 1.05 * Math.sin(-.16)], [.2 + (R + .002), y + .008, 0], [.2 + R * Math.cos(.16), y + .016, -R * 1.05 * Math.sin(.16)]], .0012, { slot: S.RUBBER, skin: B.FAR, sides: 3, n: 4 }); }
}
const DETAIL_PARTS = [detail, detail2, detail3];

// ---------------------------------------------------------------- assembly
const PARTS = [
  m => buildSuit(m, { slot: S.CLOTH, slotLegs: S.CLOTH, folds: .8, blouse: false }),
  m => legs(m, -1), m => legs(m, 1), gambeson, apron, forgeKit, gorget, rightArm, leftArm, helm, m => halfCape(m, 0), m => halfCape(m, 1),
];
const SET = defineOutfitSet(OUTFIT_SETS, PARTS, DETAIL_PARTS, CAPE, ['suit', 'legs', 'legs', 'gambeson', 'apron', 'forgeKit', 'gorget', 'rightArm', 'leftArm', 'helm', 'halfCape', 'halfCape']);
export const { outfitById, prepareOutfits, outfitTriangles, outfitDetailTriangles, outfitPartStats } = SET;
/** Build steps for the test tools (interpenetration check): the same lists the set is built from. */
export const TOOLING = { parts: PARTS, detailParts: DETAIL_PARTS, names: ['suit', 'legs', 'legs', 'gambeson', 'apron', 'forgeKit', 'gorget', 'rightArm', 'leftArm', 'helm', 'halfCape', 'halfCape'] };

// ---------------------------------------------------------------- the forge breathes: seams on a slow 4.6 s swell with a flicker, the copper after them
export const heat = t => { const p = .5 + .5 * Math.sin(t * TAU / 4.6), f = .94 + .04 * Math.sin(t * 17.3) + .025 * Math.sin(t * 29.1 + 1.3); return (.5 + .5 * p * p) * f; };
const lit = breathingLight(SET, t => ({ [S.GLOW]: heat(t), [S.ACCENT]: .75 + .25 * heat(t - .9) }), 'enclume');
/** The half-cape stays outside the gambeson, the apron's straps, the belt and the leg panels (bind space of the chest). */
const offBack = p => { if (p[1] < .55 || p[1] > 1.5 || p[2] < 0) return false; const r = gtAt(Math.min(1.45, Math.max(.96, p[1]))), lim = Math.max(r[3] + .026, p[1] > .92 && p[1] < 1.09 ? .19 : 0, p[1] <= .92 ? .172 : 0), q = Math.abs(p[0] / (r[1] + .035)); if (q >= 1) return false; const zmin = .004 + lim * (1 - q ** 2.4) ** (1 / 2.4); if (p[2] >= zmin) return false; p[2] = zmin; return true; };       // super-ellipse, as the garments
const HIPS = offHips(.24, .21, .6, 1.09);       // belt, leg panels and the hammer
const gtY = y => gtAt(Math.min(1.45, Math.max(.96, y))), keepFront = p => keepBehind(p, y => y > .98 ? gtY(y)[1] + .1 : .22, y => gtY(y)[3]);
export function attachOutfit(soldier, id, opts = {}) { const inst = lit(soldier, id, opts); return inst ? guardCloth(guardCloth(inst, soldier, B.CHE, p => { const a = keepFront(p), b = offBack(p); return a || b; }), soldier, B.PEL, HIPS) : inst; }

// ---------------------------------------------------------------- first person: leather-wrapped forearms; an obsidian gauntlet (right), a smith's glove (left)
function sleevePainter(pal) {
  const cl = srgb(pal.cloth), wr = srgb(pal.rubber), lea = srgb(pal.plate2), n1 = tileNoise(5, 16), n2 = tileNoise(9, 64), tmp = [0, 0, 0];
  return (u, v, out) => {
    const soot = .55 + .45 * sstep(.0, .5, v) * (.8 + .4 * n1(u, v));
    const band = ((u * 3 + v * 7) % 1 + 1) % 1, onWrap = v > .08 && v < .62 && band < .78;
    if (v < .1) { mixc(lea, cl, .2, tmp); setc(out, tmp, .9 + .15 * n2(u, v)); return; }
    if (onWrap) { const e = Math.min(band, .78 - band), k = (e < .03 ? .62 : 1) * (.86 + .22 * n2(u * 2, v * 2)); setc(out, wr, k * 1.25); if (band > .7) setc(out, out, .7); }
    else { const q = .5 + .5 * Math.abs(Math.sin(u * TAU * 7)); setc(out, cl, (.7 + .3 * q) * (.88 + .18 * n2(u, v))); if (Math.abs(((u * 7) % 1) - .5) < .03 && Math.abs(((v * 60) % 1) - .5) < .25) setc(out, out, .7); }
    setc(out, out, soot);
    if (n1(u * 2 + .3, v * 2) > .78 && v > .2) setc(out, out, .55);       // scorch marks
  };
}
function handKit(pal) {
  return (m, s) => {
    if (s > 0) {
      // the armoured right hand: three knuckle lames with molten seams between them, a back plate, a flared cuff with rivets and a molten ring
      for (let i = 0; i < 3; i++) { const y0 = .052 + i * .014; m.plate([[-.041, 0], [.041, 0], [.039, .0125], [-.039, .0125]], planeMap([0, y0, -.0172 - .0015 * i], [1, 0, 0], [0, 1, 0], -1), { t: .0042, bevel: .0016, slot: S.PLATE, skin: 0, inner: 1, round: .35 }); m.box([0, y0 + .0006, -.0185 - .0015 * i], [.072, .0022, .002], .0006, { slot: S.GLOW, skin: 0 }); }
      knuckleGuard(m, (u, v, h) => [u * .045, .095 + v * .02 - .006 * u * u, -.0172 - h], [-.65, -.22, .22, .65], { slot: S.PLATE, skin: 0, out: () => [0, 0, -1], t: .0034, bump: .0032, nu: 26 });
      m.plate([[-.032, .006], [.032, .006], [.036, .046], [.022, .052], [-.022, .052], [-.036, .046]], planeMap([0, 0, -.0172], [1, 0, 0], [0, 1, 0], -1), { t: .0036, bevel: .0014, slot: S.PLATE, skin: 0, inner: 1 });
      m.revolve([[.042, .006], [.049, -.004], [.056, -.026], [.06, -.05], [.058, -.06], [.052, -.062]], { sides: 20, slot: S.PLATE, skin: 0, m: T(0, -.002, 0, 0, 0, 0, 1, 1, .76), crease: 34, capA: false });
      m.revolve([[.0505, -.012], [.0535, -.0145], [.0535, -.019], [.0505, -.0215]], { sides: 20, slot: S.GLOW, skin: 0, m: T(0, -.002, 0, 0, 0, 0, 1.02, 1, .78), crease: 50 });
      for (const k of [-1, 1]) for (const y of [-.034, -.05]) m.revolve([[.0002, .0022], [.0024, .0012], [.0026, 0]], { sides: 7, slot: S.METAL, skin: 0, m: faceTo([k * .034, y, -.044], [k * .4, 0, -1]), crease: 40 });
      m.tube(Array.from({ length: 6 }, (_, i) => [-.03 + i * .012, -.04 - .006 * Math.sin(i), -.0455]), .0012, { slot: S.GLOW, skin: 0, sides: 3, n: 8 });       // a fissure across the cuff
    } else {
      // the left hand: a smith's glove with a deep leather cuff, wraps round the wrist, a buckle
      m.revolve([[.04, .004], [.044, -.008], [.052, -.034], [.058, -.06], [.06, -.068], [.057, -.07]], { sides: 22, slot: S.PLATE2, skin: 0, m: T(0, 0, .002, 0, 0, 0, 1, 1, .74), crease: 55, capA: false });
      const N = 36, path = []; for (let i = 0; i <= N; i++) { const t = i / N, a = t * 2.4 * TAU, R = .0455 + .002 * Math.sin(a * 3); path.push([R * Math.cos(a), lerp(.0, -.03, t) + .004 * Math.sin(a), R * .75 * Math.sin(a)]); }
      strapAlong(m, path, .012, .0026, (x, y, z) => [x, 0, z / .75], { slot: S.RUBBER, skin: 0, n: N + 1 });
      buckleAt(m, [0, -.045, -.044], [0, 0, -1], { w: .014, d: .012, t: .0024, slot: S.METAL, skin: 0, up: [0, 1, 0] });
      for (let i = 0; i < 4; i++) m.tube([[(-.03 + i * .02), .07, -.0185], [(-.03 + i * .02), .088, -.0172]], .0018, { slot: S.PLATE2, skin: 0, sides: 4, n: 3 });
      m.tube(Array.from({ length: 7 }, (_, i) => [lerp(-.034, .034, i / 6), .05 + .004 * Math.sin(i / 6 * Math.PI), -.0182]), .0011, { slot: S.CLOTH2, skin: 0, sides: 3, n: 12, stitch: 1 });
      m.ell([.012, .03, -.0195], [.004, .003, .0012], { slot: S.GLOW, skin: 0, nu: 6, nv: 3 });       // a smouldering burn on the back of the glove
    }
    void pal;
  };
}
/** First-person sleeves and gloves of a colourway. */
export function fpArms(id) { const def = SET.outfitById(id); return def ? prestigeArms(def.id, def.palette, { paint: sleevePainter(def.palette), kit: handKit(def.palette), wave: heat, glow: 1.7 }) : null; }
void lerp; void legSkin; void buildPouch; void frameMap; void sqBlock; void HEAD_C;
