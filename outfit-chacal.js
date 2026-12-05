// outfit-chacal.js — FRONT ZÉRO: CHACAL D'OR, a Prestige outfit (the tier above Légendaire, sold for Éclats). Original design: an ancient-
// futuristic guardian. A closed jackal helm in polished gold (a long straight muzzle, tall cupped ears with enamel inner faces, almond eyes lit
// from inside, a striped nape guard); a broad collar of five segmented rows (enamel blocks, gold beads, gems, engraved blocks, drops) round the
// neck; a winged pectoral laid flat on the chest; four telescoping bands round the waist; a gold belt with an engraved plaque; a pleated linen
// kilt split round each thigh, a pleated front tab between them; shoulder guards of three lames, armlets, engraved bracers and wrist bracelets;
// knee cops, engraved greaves and gold ankle cuffs. Decorative motifs only (chevrons, feathers, dots): no text, no sign sentence, no real brand.
// Head: a closed helm on the shared head (outfit-kit.js headSurf, broad face), 1.6 to 2.2 cm off the skull; the muzzle and the ears are the only
// things beyond that (the ears rise 5 cm over the helm, swept back).
// Animated light: the eyes, the pectoral's disc and the small inlays breathe slowly (one colour per material and per lit slot per frame).
// Public: OUTFIT_SETS, outfitById, prepareOutfits(yieldFn), attachOutfit(soldier, id, {team, lod}), fpArms(id), outfitTriangles, outfitPartStats.
import { BONE as B, SLOT as S, T, lerp, clamp, sstep, blend2, torsoSkin, armSkin, legAnat, armAnat, armFold, ARM_ROWS, buildSuit, buildGlove, buildBoot, buildBootDetail, buildGloveDetail, mapAt, faceTo, screw, stitchLine, panel, strapAlong, defineOutfitSet, planeMap, knuckleGuard } from './outfit-kit.js?v=rc10.11';
import { skullPt, outHead, ringPt, hash, breathingLight, prestigeArms, srgb, mixc, setc, tileNoise } from './outfit-prestige-lib.js?v=rc10.11';

const TAU = Math.PI * 2;
const LANGS = ['fr', 'en', 'es', 'de', 'pt', 'it'];
const lang = () => { try { return (typeof document !== 'undefined' && document.documentElement && document.documentElement.lang) || 'fr'; } catch { return 'fr'; } };
const pick = a => a[Math.max(0, LANGS.indexOf(lang()))] || a[0];
/** Names in fr, en, es, de, pt, it. */
export const NAMES = ["CHACAL D'OR", 'GILDED JACKAL', 'CHACAL DORADO', 'VERGOLDETER SCHAKAL', 'CHACAL DOURADO', "SCIACALLO D'ORO"];
/** Éclats, set from the measured detail (rule of the Prestige tier): the same for every colourway of the set. */
export const PRICE = 3400;       // detail index 1.69 x ÉCLIPSE (2 000), the rule of the Prestige tier: .handoff/prestige-3/scripts/out/stats.json

// cloth = undersuit, cloth2 = pleated linen, plate = the main shells (gold / obsidian / alabaster), plate2 = enamel (lapis / gold / turquoise),
// rubber = leather (gloves, boots, the collar's backing), metal = bright gold (rims, beads, worn edges), accent = carnelian gems, glow = the lit
// inlays, visor = niello (engraved lines, the eye glass, the nose), team = the armlets' band and the waist sash (the side's colour in team modes)
const PBR = { cloth: [.86, 0, 0, .8], cloth2: [.9, 0, 0, .9], plate: [.26, .9, .05, 0], plate2: [.38, .04, .03, 0], rubber: [.52, 0, 0, .12], metal: [.2, .95, .07, 0], accent: [.24, .05, .14, 0], glow: [.3, 0, 1.6, 0], visor: [.16, .4, 0, 0], team: [.48, .04, .12, .2] };
const CW = (id, names, pal, pbr = {}) => ({ id, setId: 'chacal', get name() { return pick(NAMES); }, get colorway() { return pick(names); }, names: NAMES, colorways: names, rarity: 'prestige', price: { eclats: PRICE }, palette: { pbr: { ...PBR, ...pbr }, ...pal } });
export const OUTFIT_SETS = [
  CW('chacal-lapis', ['Or et lapis', 'Gold and Lapis', 'Oro y lapislázuli', 'Gold und Lapis', 'Ouro e lápis-lazúli', 'Oro e lapislazzuli'],
    { cloth: 0x1a2232, cloth2: 0xd8cfb6, plate: 0xd6a23a, plate2: 0x1d3c98, rubber: 0x2a1c13, metal: 0xf3cc68, accent: 0xc0431c, glow: 0x4ad4ff, visor: 0x12161e, team: 0x2f8c86, rim: 0x737c8a, lift: .03, fpGlove: 0x2a1c13,
      pattern: { type: 5, scale: 16, strength: .14, a: 0x121826, b: 0xa89f88, plates: 0 } }),
  CW('chacal-obsidienne', ['Obsidienne et or', 'Obsidian and Gold', 'Obsidiana y oro', 'Obsidian und Gold', 'Obsidiana e ouro', 'Ossidiana e oro'],
    { cloth: 0x17171c, cloth2: 0x2a282e, plate: 0x111116, plate2: 0xd29f38, rubber: 0x17120e, metal: 0xf2c85e, accent: 0x2752b4, glow: 0xffb238, visor: 0x9c7630, team: 0x6e5c3c, rim: 0x6e6c74, lift: .035, fpGlove: 0x1b1612,
      pattern: { type: 5, scale: 16, strength: .12, a: 0x0e0e12, b: 0x1a191d, plates: 0 } },
    { plate: [.2, .25, 0, 0], plate2: [.26, .9, .05, 0], visor: [.34, .86, .02, 0] }),
  CW('chacal-albatre', ['Albâtre et turquoise', 'Alabaster and Turquoise', 'Alabastro y turquesa', 'Alabaster und Türkis', 'Alabastro e turquesa', 'Alabastro e turchese'],
    { cloth: 0x1d2b32, cloth2: 0xe9e3d3, plate: 0xe8e2d4, plate2: 0x1ea49d, rubber: 0x5c4531, metal: 0xe4c47c, accent: 0xc0431c, glow: 0x3cffe0, visor: 0x223039, team: 0x667a80, rim: 0x6a7078, lift: .014, fpGlove: 0x4c3a2a,
      pattern: { type: 5, scale: 16, strength: .12, a: 0x16232a, b: 0xcfc8b4, plates: 0 } },
    { plate: [.4, .02, .03, .04], plate2: [.4, .04, .04, 0], visor: [.2, .3, 0, 0] }),
];

// ---------------------------------------------------------------- small helpers
const norm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const W1 = w => () => w;       // one set of weights for a whole rigid piece (it slides over its neighbours instead of stretching)
/** A table [y, ...values] read at y (clamped, linear). */
const tab = T2 => y => { if (y <= T2[0][0]) return T2[0]; for (let i = 0; i < T2.length - 1; i++) { const a = T2[i], b = T2[i + 1]; if (y <= b[0]) { const t = (y - a[0]) / (b[0] - a[0]); return a.map((v, k) => lerp(v, b[k], t)); } } return T2[T2.length - 1]; };
const flat = (x, y, z) => [x, 0, z - .004];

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

// ---------------------------------------------------------------- the gorget: two gold lames on the high neck, an enamel band (fills the neck under the helm)
const NECK = tab([[1.498, .1, .083, .006], [1.528, .082, .072, .003], [1.55, .068, .064, .001], [1.567, .062, .058, 0]]);
const nkP = (a, y, off) => { const r = NECK(y); return [(r[1] + off) * Math.sin(a), y, r[3] - (r[2] + off) * Math.cos(a)]; };
const nkSkin = (x, y) => blend2(B.CHE, B.NEC, y, 1.54, .03);
function gorget(m) {
  const n = m.seg(40, 12);
  for (const [y0, y1, off] of [[1.502, 1.527, .0065], [1.53, 1.556, .0058]]) {
    const P = [[y0, .0006], [y0 + .0025, off], [(y0 + y1) / 2, off + .0012], [y1 - .0025, off], [y1, .0006]];
    m.loft((m.lod === 2 ? [P[0], P[2], P[4]] : P).map(([y, h]) => Array.from({ length: n }, (_, i) => nkP(i / n * TAU - Math.PI, y, h))), { slot: S.PLATE, skin: nkSkin, crease: m.keep(0) ? 44 : 70, out: (x, y, z) => [x, 0, z], ao: .9 });
  }
  if (m.keep(1)) m.loft([[1.5115, .0072], [1.5125, .0086], [1.5175, .0086], [1.5185, .0072]].map(([y, h]) => Array.from({ length: n }, (_, i) => nkP(i / n * TAU - Math.PI, y, h))), { slot: S.PLATE2, skin: nkSkin, crease: 60, noEdge: true, out: (x, y, z) => [x, 0, z] });
}

// ---------------------------------------------------------------- the broad collar: two crescents of rigid pieces on a leather backing
// On the chest and on the back, rows of pieces (enamel blocks, gold beads, gems, engraved blocks, drops) between bright rims; over each shoulder
// a gold strap joins them, ending in a terminal plate at each crescent: nothing lies on the deltoid, so the arms move freely under it.
const CYN = 1.494;
/** Height of the collar at angle a (0 front, + his right) and r (0 at the neck .. 1 at its outer edge): deep on the chest, narrow on the shoulders. */
const colY = (a, r) => { const c = Math.cos(a), ye = 1.47 - .192 * Math.max(0, c) ** 1.25 - .108 * Math.max(0, -c) ** 1.25; return lerp(CYN, ye, r); };
const cMap = (a, r, h) => tP(a, colY(a, r), .0035 + h);
const cSkin = W1([B.CHE, 1]);
const FA = 1.1, BA = 2.05;       // the front crescent covers |a| < FA (its outer rows less), the back one |a| > BA
// rows: r0, r1, pieces, shape, slot
const ROWS_F = [[.085, .245, 15, 'block', S.PLATE2, 1.1], [.262, .392, 21, 'bead', S.PLATE, 1.06], [.408, .548, 15, 'gem', S.PLATE2, .96], [.564, .756, 15, 'block', S.PLATE, .88], [.772, 1, 13, 'drop', S.PLATE, .8]];
const ROWS_B = [[.085, .3, 13, 'block', S.PLATE2], [.318, .52, 19, 'bead', S.PLATE], [.54, 1, 11, 'drop', S.PLATE]];
const SHAPE = {
  block: [[-.42, .08], [.42, .08], [.47, .5], [.42, .92], [-.42, .92], [-.47, .5]],
  bead: [[0, .05], [.27, .12], [.36, .5], [.27, .88], [0, .95], [-.27, .88], [-.36, .5], [-.27, .12]],
  gem: [[0, .1], [.3, .2], [.4, .5], [.3, .8], [0, .9], [-.3, .8], [-.4, .5], [-.3, .2]],
  drop: [[0, .04], [.12, .12], [.25, .3], [.37, .54], [.4, .72], [.32, .88], [.16, .97], [0, .995], [-.16, .97], [-.32, .88], [-.4, .72], [-.37, .54], [-.25, .3], [-.12, .12]],
};
const BACKING = .002, TLIFT = .0042;
/** How far the backing reaches: the full width under the crescents, the strap's width over the shoulders. */
const rMax = a => { const q = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); return Math.max(lerp(.42, 1.012, sstep(1.2, .78, q)), lerp(.42, 1.012, sstep(BA - .2, BA - .04, q))); };
/** Angular span of each crescent: [a0, a1]. */
const SPAN = { f: [-FA, FA], b: [BA, TAU - BA] };
function crescentRows(m, rows, span) {
  rows.forEach(([r0, r1, cnt, kind, slot, end]) => {
    const [A0, A1] = end ? [-end, end] : span, cell = (A1 - A0) / cnt, mid = (cnt - 1) / 2;
    for (let k = 0; k < cnt; k++) {
      const a0 = A0 + (k + .5) * cell, gemK = kind === 'gem' && (k - mid) % 2 !== 0, lit = kind === 'gem' && k === mid;
      const shape = SHAPE[kind === 'gem' ? (gemK ? 'block' : 'gem') : kind], sl = lit ? S.GLOW : kind === 'gem' && !gemK ? S.ACCENT : slot;
      m.plate(shape.map(([x, y]) => [a0 + x * cell, lerp(r0, r1, y)]), (u, v, h) => cMap(u, v, TLIFT + h), { t: kind === 'bead' ? .0042 : .0034, bevel: .0013, slot: sl, skin: cSkin, round: 0, inner: 1, dome: kind === 'bead' || kind === 'gem' ? .0022 : .0012, crease: 50 });
      if (kind === 'drop') m.plate(SHAPE.drop.map(([x, y]) => [a0 + x * cell * .52, lerp(r0, r1, .4 + y * .5)]), (u, v, h) => cMap(u, v, TLIFT + .0034 + .0003 + h), { t: .0011, bevel: .0004, slot: S.PLATE2, skin: cSkin, round: 0, inner: 0, crease: 50, noEdge: true });
    }
  });
}
function collar(m) {
  const n = m.seg(96, 20), nr = m.seg(18, 3);
  m.grid(n, nr, (u, v) => { const a = u * TAU - Math.PI; return cMap(a, v * rMax(a), BACKING); }, { wrapU: true, slot: S.RUBBER, skin: cSkin, crease: 180, out: flat, ao: .55 });
  m.grid(n, 1, (u, v) => { const a = u * TAU - Math.PI; return cMap(a, rMax(a) + .012 * v, BACKING * (1 - v) - .0008 * v); }, { wrapU: true, slot: S.RUBBER, skin: cSkin, crease: 180, out: flat, ao: .5 });     // its edge down onto the tunic
  // the neck roll
  m.tube(Array.from({ length: 49 }, (_, i) => cMap(i / 48 * TAU - Math.PI, .04, BACKING + .0074)), .0052, { slot: S.PLATE, skin: cSkin, sides: m.keep(1) ? 6 : 4, n: m.seg(64, 16), cap: false, crease: 70 });
  if (m.lod === 0) { crescentRows(m, ROWS_F, SPAN.f); crescentRows(m, ROWS_B, SPAN.b); }
  else for (const [rows, sp] of [[ROWS_F, SPAN.f], [ROWS_B, SPAN.b]]) for (const [r0, r1, cnt, kind, slot, end] of rows) {
    if (m.lod === 2 && kind !== 'block') continue; const [A0, A1] = end ? [-end, end] : sp;
    const nu = m.seg(40, 9), sc = kind === 'drop' ? a => r1 - (r1 - r0) * .35 * (1 - Math.abs(Math.cos((a - A0) / (A1 - A0) * cnt * Math.PI))) : () => r1, P = [[0, 0], [.18, .0032], [.82, .0032], [1, 0]];
    m.grid(nu, 3, (u, v) => { const a = lerp(A0, A1, u), p = P[Math.round(v * 3)]; return cMap(a, lerp(r0, sc(a), p[0]), TLIFT - .0018 + p[1]); }, { slot: m.lod === 2 ? S.PLATE : slot, skin: cSkin, crease: 60, out: flat });
  }
  // terminal plates at each end of both crescents, a gold strap over each shoulder
  if (m.keep(1)) for (const s of [-1, 1]) {
    const term = (a0, dir) => [[a0, .07], [a0 + dir * .15, .07], [a0 + dir * .175, .3], [a0 + dir * .165, .7], [a0 + dir * .115, .93], [a0 + dir * .05, .965], [a0, .9]].map(([a, r]) => [s * a, r]);
    for (const [a0, dir, r1] of [[FA + .005, 1, .44], [BA - .005, -1, .9]]) {
      const o = term(a0, dir).map(([a, r]) => [a, r * r1]);
      m.plate(o, (u, v, h) => cMap(u, v, TLIFT + h), { t: .0042, bevel: .0016, slot: S.PLATE, skin: cSkin, round: m.keep(0) ? 1 : 0, inner: 1, dome: .0016, crease: 46 });
      if (m.keep(1)) { const c = o.reduce((p, q) => [p[0] + q[0] / o.length, p[1] + q[1] / o.length], [0, 0]); m.plate(o.map(([a, r]) => [c[0] + (a - c[0]) * .55, c[1] + (r - c[1]) * .62]), (u, v, h) => cMap(u, v, TLIFT + .0042 + .0016 * .7 + .0003 + h), { t: .0012, bevel: .0005, slot: S.PLATE2, skin: cSkin, round: 0, inner: 0, crease: 50, noEdge: true }); }
    }
    const sa0 = s * (FA + .17), sa1 = s * (BA - .16);
    panel(m, (u, v, h) => cMap(u, v, TLIFT - .0008 + h), Math.min(sa0, sa1), Math.max(sa0, sa1), .1, .38, { t: .0034, nu: m.seg(8, 3), nv: 2, slot: S.PLATE, skin: cSkin, out: flat, edge: .16, round: .2, dome: .0012 });
  }
  // bright rims between the rows
  if (m.keep(0)) for (const [rs, ends] of [[[.254, .4, .556, .764], [1.06, .96, .88, .8]], [[.309, .53], [0, 0]]]) rs.forEach((r, j) => { const [A0, A1] = ends[j] ? [-ends[j], ends[j]] : SPAN.b; m.tube(Array.from({ length: 25 }, (_, i) => cMap(lerp(A0, A1, i / 24), r, BACKING + .0019)), .0016, { slot: S.METAL, skin: cSkin, sides: m.keep(0) ? 4 : 3, n: m.seg(48, 14), cap: true, crease: 70 }); });
}

// ---------------------------------------------------------------- the winged pectoral laid flat on the chest, the counterpoise on the back
const PR = .136;       // metres per radian of the tunic at the pectoral
const pMap = (u, v, h) => tP(u / PR, v, .0015 + h);
const PEC_T = .0036;
const pecTop = u => 1.268 - .022 * (u / .106) ** 2, pecBot = u => 1.176 + .05 * Math.abs(u / .106) ** 1.35;
function pecOutline() { const o = []; for (let i = 0; i <= 12; i++) { const u = lerp(-.104, .104, i / 12); o.push([u, pecBot(u)]); } o.push([.106, pecTop(.106) - .006]); for (let i = 12; i >= 0; i--) { const u = lerp(-.1, .1, i / 12); o.push([u, pecTop(u)]); } o.push([-.106, pecTop(.106) - .006]); return o; }
const PEC_SKIN = torsoSkin;       // laid flat on the tunic, it bends with it
function pectoral(m) {
  m.plate(pecOutline(), pMap, { t: PEC_T, bevel: .0016, slot: S.PLATE, skin: PEC_SKIN, round: m.keep(0) ? 1 : 0, inner: 1, dome: 0, crease: 46 });
  const top = PEC_T + .0003, dm = (u, v, h) => pMap(u, v, top + h);
  // the disc in the middle: enamel, a lit core
  const disc = (r, n = 20) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU; return [Math.cos(a) * r, 1.214 + Math.sin(a) * r * .92]; });
  m.plate(disc(.026, m.keep(0) ? 22 : 12), dm, { t: .0026, bevel: .001, slot: S.PLATE2, skin: PEC_SKIN, round: 0, inner: 1, dome: .002, crease: 50, noEdge: true });
  m.plate(disc(.0095, m.keep(0) ? 14 : 8), (u, v, h) => dm(u, v, .0026 + .0016 + .0003 + h), { t: .0012, bevel: .0005, slot: S.GLOW, skin: PEC_SKIN, round: 0, inner: 0, dome: .0008, crease: 50, noEdge: true });
  if (m.keep(1)) m.tube([...disc(.0292, 28), [.0292, 1.214]].map(([u, v]) => dm(u, v, .0008)), .0017, { slot: S.METAL, skin: PEC_SKIN, sides: 4, n: 32, cap: false });
  // the wings: three rows of enamel feathers on each side
  if (m.keep(0)) for (const s of [-1, 1]) for (let row = 0; row < 3; row++) {
    const n = 7 - row, f0 = .036, f1 = .1 - row * .012;
    for (let i = 0; i < n; i++) {
      const u = s * lerp(f0, f1, (i + .5) / n), mid = (pecTop(u) + pecBot(u)) / 2, h = (pecTop(u) - pecBot(u)), v = mid + h * (.28 - row * .28), len = (f1 - f0) / n * .9, wd = h * .2;
      const pts = [[-len * .5, -wd * .42], [len * .32, -wd * .5], [len * .5, 0], [len * .32, wd * .5], [-len * .5, wd * .42]].map(([x, y]) => [u + s * x, v + y - s * x * .0 + (row === 0 ? -x * s * .1 : 0)]);
      m.plate(pts, dm, { t: .0012, bevel: .0005, slot: S.PLATE2, skin: PEC_SKIN, round: 0, inner: 0, crease: 50, noEdge: true });
    }
  }
  // the counterpoise on the back, under the collar's back edge
  const bk = (u, v, h) => tP(Math.PI + u / .128, v, .0015 + h), cp = [[-.026, 1.262], [.026, 1.262], [.034, 1.3], [.022, 1.33], [.026, 1.352], [-.026, 1.352], [-.022, 1.33], [-.034, 1.3]];
  m.plate(cp, bk, { t: .0034, bevel: .0014, slot: S.PLATE, skin: W1(torsoSkin(0, 1.31)), round: m.keep(0) ? 1 : 0, inner: 1, dome: .0012, crease: 46 });
  if (m.keep(1)) m.plate(cp.map(([u, v]) => [u * .62, 1.307 + (v - 1.307) * .7]), (u, v, h) => bk(u, v, .0036 + .0012 * .5 + .0003 + h), { t: .0012, bevel: .0005, slot: S.PLATE2, skin: W1(torsoSkin(0, 1.31)), round: 0, inner: 0, crease: 46, noEdge: true });
}

// ---------------------------------------------------------------- four telescoping bands round the waist (gold, lapis, gold, lapis), the belt
const BY = [1.162, 1.134, 1.106, 1.078, 1.05];
function bands(m) {
  const n = m.lod === 1 ? 22 : m.seg(64, 14);
  for (let k = 0; k < 4; k++) {
    const y1 = BY[k], y0 = BY[k + 1], ym = (y0 + y1) / 2, sk = W1(torsoSkin(0, ym)), last = k === 3;
    const prof = k === 0 ? [[y1 + .0015, .0012], [y1, .0055], [y1 - .003, .0075]] : [[y1 + .009, .0012], [y1 + .002, .0034], [y1 - .0005, .0036], [y1 - .0042, .0074]];
    prof.push([ym, .008], [y0 + .003, .0077], [y0, .0076], [y0 - .0004, last ? .0012 : .0047]);
    const rows = (m.lod === 2 ? [prof[0], prof[Math.floor(prof.length / 2)], prof[prof.length - 1]] : m.lod === 1 ? [prof[0], prof[2], prof[Math.floor(prof.length / 2)], prof[prof.length - 2], prof[prof.length - 1]] : prof).map(([y, off]) => Array.from({ length: n }, (_, i) => tP(i / n * TAU - Math.PI, y, off)));
    m.loft(rows, { slot: k % 2 ? S.PLATE2 : S.PLATE, skin: sk, crease: m.keep(0) ? 42 : 70, out: flat, ao: .92 });
  }
}
// the belt: its own ring round the hips (the kilt tucks under it), an enamel stripe, the engraved plaque in front
const BELT = [.181, .141, .137], BELT_Y = 1.012, BELT_SKIN = W1([B.PEL, 1]);       // on the hips, with the kilt's top under it
const bR = (a, y, off) => ringPt(a, y, BELT[0] + off, BELT[1] + off, BELT[2] + off, .004);
function belt(m) {
  const n = m.seg(64, 16), P = [[1.037, -.011], [1.0355, .0062], [1.032, .0098], [BELT_Y, .0108], [.9885, .0104], [.9855, .0098], [.9838, .0078]];
  m.loft((m.lod === 2 ? [P[0], P[3], P[6]] : P).map(([y, off]) => Array.from({ length: n }, (_, i) => bR(i / n * TAU - Math.PI, y, off))), { slot: S.PLATE, skin: BELT_SKIN, crease: m.keep(0) ? 40 : 70, out: flat, ao: .92 });
  if (m.keep(1)) m.loft([[1.0185, .0108], [1.0175, .0126], [1.0065, .0126], [1.0055, .0108]].map(([y, off]) => Array.from({ length: n }, (_, i) => bR(i / n * TAU - Math.PI, y, off + .0001))), { slot: S.PLATE2, skin: BELT_SKIN, crease: 60, noEdge: true, out: flat });
  // the plaque
  const R0 = BELT[1] + .011, bm = (u, v, h) => bR(u / R0, v, .0109 + h), pl = [[-.046, .988], [.046, .988], [.05, 1.012], [.046, 1.036], [-.046, 1.036], [-.05, 1.012]];
  m.plate(pl, bm, { t: .0036, bevel: .0015, slot: S.PLATE, skin: BELT_SKIN, round: m.keep(0) ? 1 : 0, inner: 1, dome: 0, crease: 46 });
  const top = .0036 + .0003;
  m.plate(Array.from({ length: m.keep(0) ? 18 : 10 }, (_, i) => { const a = i / (m.keep(0) ? 18 : 10) * TAU; return [Math.cos(a) * .026, 1.012 + Math.sin(a) * .015]; }), (u, v, h) => bm(u, v, top + h), { t: .0022, bevel: .0009, slot: S.PLATE2, skin: BELT_SKIN, round: 0, inner: 1, dome: .0012, crease: 50, noEdge: true });
  m.plate(Array.from({ length: 10 }, (_, i) => { const a = i / 10 * TAU; return [Math.cos(a) * .0085, 1.012 + Math.sin(a) * .0062]; }), (u, v, h) => bm(u, v, top + .0022 + .0012 * .5 + .0003 + h), { t: .001, bevel: .0004, slot: S.GLOW, skin: BELT_SKIN, round: 0, inner: 0, crease: 50, noEdge: true });
}

// ---------------------------------------------------------------- the pleated kilt: a half skirt round each thigh, a two-part apron in front
// Each half is carried by its own thigh with the same weights as the suit under it. Fine knife pleats (28 a half up close, a centimetre deep at the
// hem), a flared cut to mid-thigh, a gold hem band wrapping the edge. The apron: a rigid gold head under the belt plaque (carried by the hips) over
// a pleated enamel panel on the front edge of each half (carried by that half): in a crouch the panels fold up with the thighs under the head.
const KW = [.184, .14, .136];        // waist of the kilt, 4 mm under the belt's lower edge
const KT = .992;
// shape down the kilt: [y, centre x of the half, rx, rz] (the waist ellipse turns into a ring round the thigh, flared at the hem)
const KS = tab([[.64, .1, .138, .128], [.7, .098, .13, .121], [.76, .094, .127, .119], [.82, .085, .136, .124], [.88, .07, .152, .131], [.93, .045, .172, .137], [.962, .022, .182, .14], [KT, 0, KW[0], KW[1]]]);
const hemY = u => .672 + (u < .5 ? .042 : .066) * (1 - Math.sin(Math.PI * u)) ** 1.4;
const KLEN = KT - .672;
const PLEAT = { 0: 28, 1: 12, 2: 0 };
/** A point of the half kilt of leg s: u 0 front edge .. 1 back edge, v 0 waist .. 1 hem, off outward. */
function kiltPt(s, u, v, off) {
  const y = lerp(KT, hemY(u), v), r = KS(y), t = clamp(r[1] / .1, 0, 1), e = Math.min(.82 * t, Math.asin(clamp((r[1] - .003) / r[2], 0, 1))), g = .035 * sstep(.975, .93, y), b = lerp(-e + g, Math.PI + e - g, u), rz = (Math.cos(b) > 0 ? r[3] : r[3] * .97) + off;
  return [s * (r[1] + (r[2] + off) * Math.sin(b)), y, .004 - rz * Math.cos(b)];
}
const kiltSkin = s => { const TH = s < 0 ? B.THL : B.THR; return (x, y) => blend2(TH, B.PEL, y, .938, .026); };
/** Pleat offset (0 at a fold, 1 at a crest) at u, and the pleats' depth at v, for a LOD. */
const pleatAt = (N, u) => { if (!N) return 0; const f = (u * N) % 1; return f < .8 ? f / .8 : (1 - f) / .2; };
const pleatDepth = (lod, v) => (PLEAT[lod] ? (lod === 0 ? .0105 : .006) : 0) * (.35 + .65 * v);
const APW = .105;       // width of the apron panel on each half (share of u)
function kilt(m) {
  const N = PLEAT[m.lod], nv = m.seg(12, 3);
  // columns: two per pleat (its fold, its crest), the return steep: knife pleats with real depth
  const cols = []; if (N) { for (let k = 0; k < N; k++) cols.push([k / N, 0], [(k + .8) / N, 1]); cols.push([1, 0]); } else for (let i = 0; i <= m.seg(18, 6); i++) cols.push([i / m.seg(18, 6), 0]);
  const depth = v => pleatDepth(m.lod, v), outOf = s => (x, y, z) => { const r = KS(y); return [x - s * r[1], 0, z - .004]; };
  for (const s of [-1, 1]) {
    const sk = kiltSkin(s), layer = (off, sign, slot, ao) => {
      const V = [], F = [], nc = cols.length;
      for (let j = 0; j <= nv; j++) for (const [u, c] of cols) { const v = j / nv; V.push(kiltPt(s, u, v, off + c * depth(v))); }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nc - 1; i++) { const a = j * nc + i, b = a + 1, c = a + nc, d = c + 1; F.push(a, b, c, b, d, c); }
      m.surf(V, F, { slot, skin: sk, crease: N ? 70 : 180, ao, out: (x, y, z) => { const r = KS(y); return [sign * (x - s * r[1]), 0, sign * (z - .004)]; } });
    };
    layer(0, 1, S.CLOTH2, (x, y) => .7 + .3 * sstep(.72, .95, y));
    if (m.keep(1)) layer(-.0016, -1, S.CLOTH2, .42);
    // the hem: a gold band wrapping the edge, an enamel stripe above it
    const dv = .004 / KLEN, band = (v0, v1, t, slot, wrap) => { const P = [[v0, .0003], [v0 + dv, t], [v1 - (wrap ? dv * .3 : dv), t], [v1, wrap ? t * .5 : .0003]]; if (wrap) P.push([v1 + .004, -.0006], [v1, -.0022]);
      const V = [], F = [], nc = cols.length; for (const [vv, h] of P) for (const [u, c] of cols) { const yv = clamp(vv, 0, 1.02), base = kiltPt(s, u, Math.min(yv, 1), c * depth(Math.min(yv, 1)) + h); if (yv > 1) base[1] -= (yv - 1) * (KT - hemY(u)); V.push(base); }
      for (let j = 0; j < P.length - 1; j++) for (let i = 0; i < nc - 1; i++) { const a = j * nc + i, b = a + 1, c = a + nc, d = c + 1; F.push(a, b, c, b, d, c); }
      m.surf(V, F, { slot, skin: sk, crease: 60, noEdge: true, out: outOf(s) }); };
    const hv = .05 / KLEN;
    band(1 - hv, 1, .0034, S.PLATE, m.keep(1));
    if (m.keep(1)) band(1 - hv * 2.1, 1 - hv * 1.4, .0024, S.PLATE2, false);
    // the apron panel on this half's front edge: enamel on the pleats, a gold frame, gold bars (the middle one the side's colour)
    const pc = [0, .006, ...cols.map(c => c[0]).filter(u => u > .006 && u < APW - .006), APW - .006, APW], vTop = .2, nva = m.seg(12, 3), AH = .0034, vEnd = 1 - hv * 2.25;
    { const V = [], F = [], nc = pc.length; for (let j = 0; j <= nva; j++) { const v = lerp(vTop, vEnd, j / nva); for (const u of pc) { const e = u < .005 || u > APW - .005 ? .0009 : AH; V.push(kiltPt(s, u, v, pleatAt(N, u) * depth(v) + e)); } }
      for (let j = 0; j < nva; j++) for (let i = 0; i < nc - 1; i++) { const a = j * nc + i, b = a + 1, c = a + nc, d = c + 1; F.push(a, b, c, b, d, c); }
      m.surf(V, F, { slot: S.PLATE2, skin: sk, crease: 60, noEdge: true, out: outOf(s) }); }
    if (m.keep(1)) {
      const fr = (u, v, h) => kiltPt(s, u, v, pleatAt(N, u) * depth(v) + AH + h);
      m.tube(Array.from({ length: 9 }, (_, i) => fr(APW - .004, lerp(vTop + .01, vEnd, i / 8), .0014)), .0019, { slot: S.PLATE, skin: sk, sides: m.keep(0) ? 5 : 4, n: m.seg(14, 5) });
      for (const v of [.32, .46, .6, .74]) { const pts = pc.filter(u => u > .008 && u < APW - .01); m.plate([[.012, v - .016], [APW - .014, v - .016], [APW - .014, v + .016], [.012, v + .016]], (u, vv, h) => fr(u, vv, .0004 + h), { t: .0013, bevel: .0005, slot: v === .45 ? S.TEAM : S.PLATE, skin: sk, round: 0, inner: 1, crease: 50, noEdge: true, out: outOf(s) }); void pts; }
    }
  }
  // the apron's head: a gold shield hanging from under the belt plaque (on the hips with the belt), an enamel inlay
  const am = (u, v, h) => [u, v, -(.1466 + (.99 - v) * .07) - h], AHD = [[-.05, .99], [.05, .99], [.054, .976], [.044, .962], [0, .956], [-.044, .962], [-.054, .976]];
  m.plate(AHD, am, { t: .0032, bevel: .0013, slot: S.PLATE, skin: W1([B.PEL, 1]), round: m.keep(0) ? 1 : 0, inner: 1, dome: 0, crease: 46, out: () => [0, 0, -1] });
  if (m.keep(1)) m.plate(AHD.map(([u, v]) => [u * .62, .974 + (v - .974) * .55]), (u, v, h) => am(u, v, .0032 + .0003 + h), { t: .0012, bevel: .0005, slot: S.PLATE2, skin: W1([B.PEL, 1]), round: 0, inner: 0, crease: 50, noEdge: true, out: () => [0, 0, -1] });
}

// ---------------------------------------------------------------- shoulders, armlets, bracers, bracelets, elbows, gloves
const shCap = s => (u, v, h) => { const R = .088 + h, c = Math.cos(v), fl = 1 - .1 * sstep(.4, 1, v); return [s * (.2 + R * fl * Math.cos(u) * c + .004), 1.43 + R * Math.sin(v) * .96, R * 1.06 * Math.sin(u) * c]; };
const LAMES = [[[-1.0, .3], [1.0, .3], [.92, .84], [.3, 1.06], [-.3, 1.06], [-.92, .84]], [[-1.1, -.1], [1.1, -.1], [1.04, .38], [-1.04, .38]]];
/** Scalloped lower lame (five feathers): its top edge, then the scallops from his front to his back. */
const SCALLOP = [[-1.12, .02], [1.12, .02], ...Array.from({ length: 21 }, (_, i) => { const t = i / 20, ph = (t * 5) % 1; return [lerp(1.12, -1.12, t), -.36 - .2 * Math.sin(ph * Math.PI) ** .7]; }).slice(1, 20)];
const vbR = y => lerp(.0585, .0685, (y - .93) / .17);
/** The sleeve's surface at (u, y) (the kit's arm loft: ARM_ROWS radius, folds .55, relief; u = 0 on the outer side): a wrap on the upper arm
 *  sits on it instead of over a gap. Build time only. */
const sleeveR = (m, s, u, y) => { let i = 1; while (i < ARM_ROWS.length - 1 && ARM_ROWS[i][0] > y) i++; const [y0, r0] = ARM_ROWS[i - 1], [y1, r1] = ARM_ROWS[i], r = lerp(r0, r1, clamp((y - y0) / (y1 - y0), 0, 1)), a = s > 0 ? Math.PI / 2 - u : u - Math.PI / 2;
  return r * (1 + .55 * (m.lod === 0 ? 1 : .5) * armFold(s)(a, y) + armAnat(s, a, y)); };
const vb = (s, u, y, h) => { const R = vbR(y) + h; return [s * .2 + s * R * Math.cos(u), y, -R * 1.05 * Math.sin(u)]; };
function arms(m) {
  for (const s of [-1, 1]) {
    const cap = shCap(s), ask = armSkin(s), F = s < 0 ? B.FAL : B.FAR, U = s < 0 ? B.UAL : B.UAR;
    // shoulder guard: gold top lame, enamel lame, scalloped gold lame; bright rims
    const L3 = [...LAMES, SCALLOP];
    L3.forEach((o, i) => {
      if (m.lod === 2 && i === 1) return;
      const dh = .0124 - .0056 * i;
      m.plate(o, (u, v, h) => cap(u, v, h + dh), { t: .0048, bevel: .0019, slot: i === 1 ? S.PLATE2 : S.PLATE, skin: ask, crease: 48, out: () => [s, .3, 0], dome: .002, inner: 1, round: i === 2 ? 0 : .5 });
      if (m.keep(1) && i < 2) m.tube(Array.from({ length: 13 }, (_, k) => { const u = lerp(o[0][0], o[1][0], k / 12) * .97; return cap(u, o[0][1] + .028, dh + .0048 + .0012); }), .0016, { slot: S.METAL, skin: ask, sides: 4, n: 16 });
    });
    // armlet: gold ring, the side's band in the middle
    panel(m, (u, y, h) => { const R = .0705 + h; return [s * .2 + s * R * Math.cos(u), y, -R * 1.04 * Math.sin(u)]; }, -2.3, 2.3, 1.287, 1.313, { t: .0042, nu: m.seg(18, 6), nv: 2, slot: S.PLATE, skin: U, out: (px, py, pz) => [px - s * .2, 0, pz], edge: .12, round: .2, dome: .0008, crease: 48 });
    if (m.keep(1)) panel(m, (u, y, h) => { const R = .0705 + .0042 + .0008 + h; return [s * .2 + s * R * Math.cos(u), y, -R * 1.04 * Math.sin(u)]; }, -2.15, 2.15, 1.295, 1.305, { t: .0014, nu: m.seg(18, 6), nv: 2, slot: S.TEAM, skin: U, out: (px, py, pz) => [px - s * .2, 0, pz], edge: .15, round: .1, crease: 50, noEdge: true });
    // a linen wrap round the upper arm, between the elbow and the armlet; open over the crook of the elbow (the forearm folds up there)
    if (m.keep(1)) for (let k = 0; k < 3; k++) { const y0 = 1.21 + k * .023; panel(m, (u, y, h) => { const yy = y + .006 * Math.sin(u), R = sleeveR(m, s, u, yy) + .0012 + h; return [s * .2 + s * R * Math.cos(u), yy, -R * 1.03 * Math.sin(u)]; }, -1.55, .75, y0, y0 + .017, { t: .0026, nu: m.seg(14, 5), nv: 2, slot: S.CLOTH2, skin: ask, out: (px, py, pz) => [px - s * .2, 0, pz], edge: .15, round: .15, crease: 50 }); }
    // bracer: one gold shell open on the palm side, two enamel bands, a lit inlay on the outer face
    panel(m, (u, y, h) => vb(s, u, y, h), -2.92, 2.92, .935, 1.088, { t: .0075, nu: m.seg(18, 6), nv: m.seg(6, 2), slot: S.PLATE, skin: F, out: (px, py, pz) => [px - s * .2, 0, pz], edge: .1, round: .25, dome: .0022, crease: m.keep(0) ? 32 : 50 });
    if (m.keep(1)) for (const [y, w] of [[.958, .0085], [1.062, .0085]]) panel(m, (u, yy, h) => vb(s, u, yy, h + .0098), -2.86, 2.86, y - w, y + w, { t: .0018, nu: m.seg(18, 6), nv: 2, slot: S.PLATE2, skin: F, out: (px, py, pz) => [px - s * .2, 0, pz], edge: .15, round: .1, crease: 50, noEdge: true });
    { const om = (u, y, h) => vb(s, u / vbR(y), y, h + .0098), o = Array.from({ length: m.keep(0) ? 16 : 8 }, (_, i) => { const a = i / (m.keep(0) ? 16 : 8) * TAU; return [Math.cos(a) * .0105, 1.01 + Math.sin(a) * .021]; });
      m.plate(o, om, { t: .0018, bevel: .0007, slot: S.PLATE2, skin: F, round: 0, inner: 1, dome: .001, crease: 50, noEdge: true });
      m.plate(o.map(([u, y]) => [u * .45, 1.01 + (y - 1.01) * .6]), (u, y, h) => om(u, y, .0018 + .0007 + h), { t: .0009, bevel: .0003, slot: S.GLOW, skin: F, round: 0, inner: 0, crease: 50, noEdge: true }); }
    // elbow: a small gold cop on the point of the elbow, weighted like the sleeve under it (it bends with the elbow, never sinks in)
    if (m.keep(1)) { const el = (u, y, h) => { const R = .063 + h + .009 * Math.max(0, 1 - ((y - 1.155) / .045) ** 2) * Math.max(0, -Math.sin(u)); return [s * .2 + s * R * Math.cos(u), y, -R * 1.04 * Math.sin(u)]; };
      panel(m, el, -2.35, -.8, 1.125, 1.195, { t: .006, nu: m.seg(8, 3), nv: m.seg(5, 2), slot: S.PLATE, skin: ask, out: (px, py, pz) => [px - s * .2, 0, pz], edge: .14, round: .55, dome: .005, crease: m.keep(0) ? 32 : 50 }); }
    // wrist bracelet over the glove's cuff, carnelian gems round it
    m.revolve([[.0538, .9235], [.0568, .921], [.058, .912], [.0568, .903], [.0538, .9005]], { sides: m.seg(20, 8), slot: S.PLATE, skin: F, m: T(s * .2, 0, 0, 0, 0, 0, 1, 1, 1.04), crease: 50 });
  }
}

// ---------------------------------------------------------------- legs: knee cops, engraved greaves, gold ankle cuffs over the boots
const legAt = (s, u, y, r) => [s * .1 + r * Math.sin(u), y, .004 - r * 1.08 * Math.cos(u)];
/** The suit's trouser radius (outfit-kit.js buildSuit) and relief: straps lie on it. */
const LEGR = (() => { const t = tab([[.13, .052], [.18, .056], [.24, .06], [.28, .063], [.31, .065], [.345, .067], [.4, .07], [.47, .07], [.52, .071], [.57, .074], [.65, .083], [.75, .094], [.79, .098], [.85, .1]]); return y => t(y)[1]; })();
const SHIN = tab([[.2, .074], [.25, .077], [.3, .078], [.35, .078], [.4, .077], [.45, .077], [.5, .08]]);
const KNE = tab([[.445, .075], [.5, .078], [.55, .079], [.6, .083], [.645, .09]]);
function legs(m) {
  for (const s of [-1, 1]) {
    const SH = s < 0 ? B.SHL : B.SHR, TH = s < 0 ? B.THL : B.THR, FO = s < 0 ? B.FOL : B.FOR, x = s * .1, ksk = (px, py) => blend2(SH, TH, py, .515, .03);
    const out = (px, py, pz) => [px - x, 0, pz];
    // ankle cuff over the top of the boot
    m.revolve([[.0715, .282], [.0752, .278], [.0758, .262], [.0752, .246], [.0715, .242]], { sides: m.seg(18, 8), slot: S.PLATE, skin: SH, m: T(x, 0, .006, 0, 0, 0, 1, 1, 1.1), crease: 50 });
    // greave: a gold shell on the shin, two enamel bands
    const gv = (u, y, h) => legAt(s, u, y, SHIN(y)[1] + .0045 + h + .004 * Math.max(0, Math.cos(u)) ** 2);
    panel(m, gv, -1.25, 1.25, .3, u => .448 - .02 * (u / 1.25) ** 2, { t: .0066, nu: m.seg(14, 5), nv: m.seg(7, 3), slot: S.PLATE, skin: SH, out, edge: .12, round: .55, dome: .0025, crease: m.keep(0) ? 30 : 48 });
    if (m.keep(1)) for (const y of [.33, .405]) panel(m, (u, yy, h) => gv(u, yy, h + .0088), -1.12, 1.12, y - .005, y + .005, { t: .0017, nu: m.seg(14, 5), nv: 2, slot: S.PLATE2, skin: SH, out, edge: .15, round: .1, crease: 50, noEdge: true });
    if (m.keep(1)) { const N2 = m.keep(0) ? 40 : 16, path = []; for (let i = 0; i <= N2; i++) { const t = i / N2, a = t * 2.4 * TAU * s, y = lerp(.63, .676, t) + .004 * Math.sin(a), R = LEGR(y) * (1 + legAnat(s, a, y)) + .0045; path.push(legAt(s, a, y, R)); }
      strapAlong(m, path, .018, .0026, (px, py, pz) => [px - x, 0, pz - .004], { slot: S.RUBBER, skin: TH, n: N2 + 1 }); }
    if (m.keep(1)) for (const y of [.315]) m.grid(m.seg(14, 5), 2, (u, v) => { const a = lerp(1.15, TAU - 1.15, u), yy = y + (v - .5) * .014; return legAt(s, a, yy, LEGR(yy) * (1 + legAnat(s, a, yy)) * (1 + .04 * Math.max(0, -Math.cos(a))) + .0026 + .0014 * Math.sin(v * Math.PI)); }, { slot: S.RUBBER, skin: SH, crease: 70, out: (px, py, pz) => [px - x, 0, pz - .004] });
    // knee: a lame on the thigh, the cop (gold, an enamel ring), a lame on the shin
    const kr = y => KNE(y)[1] + .004, kc = (u, y, h) => legAt(s, u, y, kr(y) + h + .015 * Math.max(0, 1 - (u / 1.05) ** 2) * Math.max(0, 1 - ((y - .53) / .06) ** 2));
    if (m.keep(1)) panel(m, (u, y, h) => legAt(s, u, y, LEGR(y) + .0036 + h), -.8, .8, .596, .626, { t: .0062, nu: m.seg(8, 3), nv: 2, slot: S.PLATE, skin: TH, out, edge: .15, round: .45 });
    if (m.keep(1)) panel(m, (u, y, h) => legAt(s, u, y, SHIN(Math.min(y, .47))[1] - .0015 + h), -.8, .8, .452, .476, { t: .0062, nu: m.seg(8, 3), nv: 2, slot: S.PLATE, skin: SH, out, edge: .15, round: .45 });
    panel(m, kc, -.86, .86, .485, .584, { t: .0072, nu: m.seg(10, 4), nv: m.seg(7, 3), slot: S.PLATE, skin: ksk, out, edge: .12, round: .55, dome: 0, crease: m.keep(0) ? 28 : 48 });
    if (m.keep(1)) { const ring = (r, n) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU; return [Math.cos(a) * r, .54 + Math.sin(a) * r * .05 / .36]; });
      m.plate(ring(.36, 24), (u, y, h) => kc(u, y, .0072 + .0003 + h), { t: .0016, bevel: .0006, slot: S.PLATE2, skin: ksk, round: 0, inner: 1, crease: 50, noEdge: true, out: () => [s * 0, 0, -1] }); }
  }
}

// ---------------------------------------------------------------- the jackal helm: gold shell with the muzzle, ears, eyes, nose, nape guard
const H = B.HEA;
const SD = norm([0, -.12, -1]), SN_L = .074;
/** Muzzle: how far (0..1) the shell is pushed out along SD at (lon, lat): a straight bridge from the brow to the nose, the jaw under it. */
const snoutF = (lon, lat) => {
  const v = lat > -.44 ? clamp((.36 - lat) / .8, 0, 1) ** 1.15 * sstep(.36, .16, lat) : clamp((lat + .88) / .44, 0, 1) ** .7;
  const w = lerp(.5, .26, clamp((.36 - lat) / .8, 0, 1) ** .8), q = Math.abs(lon / w);
  return q >= 1 ? 0 : v * (1 - q * q) ** .62;
};
const hp0 = (lon, lat, off = 0) => skullPt(lon, lat, .0165 + .0025 * sstep(.4, 1.3, lat) - .004 * sstep(.95, 1.45, lat) + .01 * sstep(-.6, -.86, lat) * sstep(1.3, 2.4, Math.abs(lon)) + off, 0);
const hp = (lon, lat, off = 0) => { const p = hp0(lon, lat, off), f = snoutF(lon, lat) * SN_L; return [p[0] + SD[0] * f, p[1] + SD[1] * f, p[2] + SD[2] * f]; };
const hLo = lon => lerp(-1.02, -.84, sstep(1.2, 2.4, Math.abs(lon)));
/** Normal of the helm at (lon, lat) (finite differences), pointing out. */
const hN = (lon, lat) => { const p = hp(lon, lat), a = hp(lon + .002, lat), b = hp(lon, lat + .002), u = [a[0] - p[0], a[1] - p[1], a[2] - p[2]], v = [b[0] - p[0], b[1] - p[1], b[2] - p[2]], n = norm([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]), o = outHead(...p); return n[0] * o[0] + n[1] * o[1] + n[2] * o[2] < 0 ? [-n[0], -n[1], -n[2]] : n; };
/** A map lying on the helm: (lon, lat) offset by h along its normal (keeps plates parallel over the muzzle). */
const hm = (lon, lat, h) => { const p = hp(lon, lat), n = hN(lon, lat); return [p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h]; };
function helm(m) {
  const nu = m.lod === 0 ? 96 : m.lod === 1 ? 36 : 18, nv = m.lod === 0 ? 36 : m.lod === 1 ? 12 : 6;
  // latitudes packed toward the face (the muzzle needs the rows)
  const latAt = (lon, v) => v < .6 ? lerp(hLo(lon), .35, v / .6) : lerp(.35, 1.5707, (v - .6) / .4);
  m.grid(nu, nv, (u, v) => { const lon = u * TAU - Math.PI; return hp(lon, latAt(lon, v)); }, { wrapU: true, capB: true, slot: S.PLATE, skin: H, crease: m.lod === 2 ? 50 : 34, out: outHead, ao: (x, y) => .7 + .3 * sstep(1.6, 1.74, y) });
  // the lower rim, a rolled bright edge
  m.tube(Array.from({ length: 49 }, (_, i) => { const lon = i / 48 * TAU - Math.PI; return hp(lon, hLo(lon) + .012, -.0012); }), .0036, { slot: S.METAL, skin: H, sides: m.keep(1) ? 5 : 3, n: m.seg(64, 16), cap: false, crease: 80 });
  // enamel bands: a crest from the brow over the crown to the nape, one down each cheek, four striping the back of the head
  if (m.keep(1)) {
    const sag = (d, th) => { const R0 = .105, dir = norm([d / R0, Math.sin(th), -Math.cos(th)]); return [Math.atan2(dir[0], -dir[2]), Math.asin(dir[1])]; };
    const band = (map, u0, u1, lo, hi, nu, nv = 2) => panel(m, (u, v, h) => map(u, v, h + .001), u0, u1, lo, hi, { t: .0016, nu, nv, slot: S.PLATE2, skin: H, out: outHead, edge: .2, round: .15, crease: 50, noEdge: true, skirt: .0008 });
    band((u, v, h) => { const [lo, la] = sag(u, v); return hm(lo, la, .0004 + h); }, -.0085, .0085, .32, 2.55, 2, m.seg(22, 8));
    for (const s of [-1, 1]) band((u, v, h) => hm(u, v, .0004 + h), s < 0 ? -1.03 : .91, s < 0 ? -.91 : 1.03, -.2, .5, 2, m.seg(6, 3));
    for (const la of [-.7, -.44, -.18, .08, .34]) band((u, v, h) => hm(u, v, .0004 + h), 1.2, TAU - 1.2, la - .032, la + .032, m.seg(26, 10), 1);
  }
}
/** The helm's face and ears: a build step of its own (the shell and the bands are one step, about 20 ms). */
function helmFace(m) {
  // brow ridge over the eyes
  if (m.keep(1)) for (const s of [-1, 1]) m.tube(Array.from({ length: 8 }, (_, i) => { const lon = s * lerp(.24, .8, i / 7); return hm(lon, .25 + .05 * Math.cos(lon * 2.2), .0021); }), t => .003 * (1 - .5 * t), { slot: S.PLATE, skin: H, sides: 5, n: m.seg(12, 5) });
  // eyes: an enamel kohl band swept back, the dark glass, a lit almond inside
  for (const s of [-1, 1]) {
    const e0 = [s * .4, .1], alm = (sx, sy, n = 12) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU, c = Math.cos(a), sn = Math.sin(a); return [e0[0] + s * sx * c * (1 + .25 * (s * c > 0 ? 1 : 0)), e0[1] + sy * sn * (1 - .35 * Math.abs(c)) + .03 * c * s * s]; });
    const kohl = [...alm(.19, .075, m.keep(0) ? 16 : 10)].map(([lo, la]) => [lo, la]).concat([]);
    m.plate(kohl, (u, v, h) => hm(u, v, .0004 + h), { t: .0012, bevel: .0005, slot: S.PLATE2, skin: H, round: 0, inner: 0, crease: 50, noEdge: true });
    m.plate(alm(.15, .052, m.keep(0) ? 14 : 10), (u, v, h) => hm(u, v, .0004 + .0012 + .0003 + h), { t: .0012, bevel: .0004, slot: S.VISOR, skin: H, round: 0, inner: 0, dome: .0008, crease: 50, noEdge: true });
    m.plate(alm(.085, .018, 10), (u, v, h) => hm(u, v, .0004 + .0012 + .0003 + .0012 + .0008 + .0003 + h), { t: .0007, bevel: .0002, slot: S.GLOW, skin: H, round: 0, inner: 0, crease: 50, noEdge: true });
    if (m.keep(1)) m.plate([[s * .52, .085], [s * .78, .02], [s * .8, .038], [s * .55, .118]], (u, v, h) => hm(u, v, .0004 + h), { t: .0012, bevel: .0005, slot: S.PLATE2, skin: H, round: 0, inner: 0, crease: 50, noEdge: true });       // the kohl line swept back
  }
  // nose: a dark pad on the tip of the muzzle; the mouth line along each side
  m.plate(Array.from({ length: 12 }, (_, i) => { const a = i / 12 * TAU; return [Math.cos(a) * .075, -.42 + Math.sin(a) * .055]; }), (u, v, h) => hm(u, v, .0003 + h), { t: .0022, bevel: .0009, slot: S.VISOR, skin: H, round: 0, inner: 1, dome: .0015, crease: 50 });
  if (m.keep(1)) for (const s of [-1, 1]) m.tube(Array.from({ length: 9 }, (_, i) => { const t = i / 8; return hm(s * lerp(.06, .36, t), lerp(-.56, -.5, t * t), .0003); }), .0011, { slot: S.VISOR, skin: H, sides: 4, n: 14 });
  // ears
  for (const s of [-1, 1]) ear(m, s);
}
const HEAD_Cz = -.012;
/** One ear: a cupped blade rising from the side of the crown, swept back; gold outside, an enamel inner face. Two plates back to back (no
 *  skirt: they meet at the rim); the root stands on the helm (the back plate sinks at most 1.5 mm into it). */
function ear(m, s) {
  const lonA = s * .3, latA = 1.12, lonB = s * .98, latB = .86, U = norm([s * .24, 1, .3]), Hh = .094;
  const base = u => { const t = (u + 1) / 2; return hp0(lerp(lonA, lonB, t), lerp(latA, latB, t), .0006); };
  const wprof = v => (1 - v) ** .85 * (1 + .3 * Math.sin(Math.PI * v));
  const side = norm([base(1)[0] - base(-1)[0], base(1)[1] - base(-1)[1], base(1)[2] - base(-1)[2]]);
  const Nf = norm([side[1] * U[2] - side[2] * U[1], side[2] * U[0] - side[0] * U[2], side[0] * U[1] - side[1] * U[0]]), N = Nf[2] < 0 ? Nf : [-Nf[0], -Nf[1], -Nf[2]];      // the ear's opening faces forward
  const surf = (u, v) => { const b = base(u * wprof(v)), cup = .014 * (1 - u * u) * Math.sin(Math.PI * Math.min(1, v * 1.1)); return [b[0] + U[0] * Hh * v - N[0] * cup, b[1] + U[1] * Hh * v - N[1] * cup, b[2] + U[2] * Hh * v - N[2] * cup]; };
  const map = sign => (u, v, h) => { const p = surf(u, v); return [p[0] + sign * N[0] * h, p[1] + sign * N[1] * h, p[2] + sign * N[2] * h]; };
  const LEAF = [[-1, 0], [1, 0], [.96, .3], [.8, .62], [.5, .86], [.18, .985], [0, 1], [-.18, .985], [-.5, .86], [-.8, .62], [-.96, .3]];
  m.plate(LEAF, map(-1), { t: .0026, bevel: .0012, slot: S.PLATE, skin: H, round: m.keep(0) ? 1 : 0, inner: 1, dome: .0018, skirt: 0, crease: 44 });
  m.plate(LEAF, map(1), { t: .0018, bevel: .001, slot: S.PLATE, skin: H, round: m.keep(0) ? 1 : 0, inner: 1, dome: 0, skirt: 0, crease: 44 });
  if (m.keep(1)) m.plate(LEAF.map(([u, v]) => [u * .7, .1 + v * .78]), (u, v, h) => map(1)(u, v, .0018 + .0003 + h), { t: .0013, bevel: .0005, slot: S.PLATE2, skin: H, round: m.keep(0) ? 1 : 0, inner: 0, crease: 50, noEdge: true });
}

// ---------------------------------------------------------------- close range: engraving, rims, studs, gems, boots, gloves
function detail(m) {
  // the pectoral's engraved feather lines and outline
  stitchLine(m, pecOutline().map(([u, v]) => [u * .93, 1.215 + (v - 1.215) * .86]).concat([[pecOutline()[0][0] * .93, 1.215 + (pecOutline()[0][1] - 1.215) * .86]]).map(([u, v]) => pMap(u, v, PEC_T + .0012 - .0005)), { skin: PEC_SKIN, n: 90, slot: S.VISOR, r: .0007 });
  for (const s of [-1, 1]) for (let k = 0; k < 6; k++) { const u0 = s * (.034 + k * .011); m.tube([pMap(u0, pecTop(u0) - .006, PEC_T + .0011), pMap(u0 + s * .008, pecTop(u0) - .016, PEC_T + .0011)], .0006, { slot: S.VISOR, skin: PEC_SKIN, sides: 3, n: 2 }); }
  // studs round the belt plaque, chevrons on the belt
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, u = Math.cos(a) * .041, v = 1.012 + Math.sin(a) * .019, R0 = BELT[1] + .011; const q0 = bR(u / R0, v, 0), q1 = bR(u / R0, v, .01); screw(m, bR(u / R0, v, .0109 + .0036 - .0002), [q1[0] - q0[0], q1[1] - q0[1], q1[2] - q0[2]], { r: .0019, h: .0011, skin: BELT_SKIN, slot: S.METAL }); }
  for (let i = 0; i < 30; i++) { const a = -Math.PI + (i + .5) / 30 * TAU; if (Math.abs(a) < .42) continue; const p = j => bR(a + (j - 1) * .018, BELT_Y + (j === 1 ? -.0075 : .0075) + .0062 * 0, .0108 + .0006); m.tube([p(0), p(1), p(2)], .0006, { slot: S.VISOR, skin: BELT_SKIN, sides: 3, n: 5 }); }
  // the bracers: chevrons engraved down the outer face, bright studs on the bands
  for (const s of [-1, 1]) { const F = s < 0 ? B.FAL : B.FAR;
    for (const y of [.952, .985, 1.04, 1.073]) for (const k of [-1, 1]) m.tube([vb(s, k * .55, y + .006, .0076 + .0005), vb(s, k * .2, y - .006, .0076 + .0005), vb(s, k * .02, y - .007, .0076 + .0005)], .00065, { slot: S.VISOR, skin: F, sides: 3, n: 5 });
    for (const y of [.958, 1.062]) for (let i = 0; i < 9; i++) { const u = lerp(-2.1, 2.1, i / 8); screw(m, vb(s, u, y, .0098 + .0018 - .0002), (() => { const a = vb(s, u, y, 0), b = vb(s, u, y, 1); return [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; })(), { r: .0017, h: .001, skin: F, slot: S.METAL }); }
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .3; const R = .058; m.ell([s * .2 + s * R * Math.cos(a), .912, -R * 1.04 * Math.sin(a)], [.0026, .0034, .0026], { slot: S.ACCENT, skin: F, nu: 7, nv: 4 }); }
  }
  // the greaves: an engraved lotus line between the bands
  for (const s of [-1, 1]) { const SH = s < 0 ? B.SHL : B.SHR, gv = (u, y, h) => legAt(s, u, y, SHIN(y)[1] + .0045 + h + .004 * Math.max(0, Math.cos(u)) ** 2);
    for (let k = -2; k <= 2; k++) { const u = k * .34; m.tube([gv(u - .12, .4, .0072 + .0007), gv(u, .345, .0072 + .0007), gv(u + .12, .4, .0072 + .0007)], .00065, { slot: S.VISOR, skin: SH, sides: 3, n: 6 }); } }
}
function detail2(m) {
  // the collar's gold blocks: a chevron engraved on each; bright pins between the beads
  const [r0, r1, cnt, , , end] = ROWS_F[3], cell = 2 * end / cnt;
  for (let k = 0; k < cnt; k++) { const a0 = -end + (k + .5) * cell, rm = (r0 + r1) / 2; m.tube([cMap(a0 - cell * .25, rm - .03, TLIFT + .0034 + .0012 + .0002), cMap(a0, rm + .03, TLIFT + .0034 + .0012 + .0002), cMap(a0 + cell * .25, rm - .03, TLIFT + .0034 + .0012 + .0002)], .0006, { slot: S.VISOR, skin: cSkin, sides: 3, n: 5 }); }
  // the helm: engraved lines over the cheeks and along the muzzle; bright studs on the brow
  for (const s of [-1, 1]) m.tube(Array.from({ length: 7 }, (_, i) => hm(s * lerp(.05, .2, i / 6), lerp(.3, -.36, i / 6), .0006)), .0007, { slot: S.VISOR, skin: H, sides: 3, n: 10 });       // the bridge of the muzzle, engraved
  for (let i = 0; i < 8; i++) { const lon = (i < 4 ? -1 : 1) * lerp(.3, .72, (i % 4) / 3), la = .25 + .05 * Math.cos(lon * 2.2); screw(m, hm(lon, la + .045, .0004), hN(lon, la + .045), { r: .0017, h: .001, skin: H, slot: S.METAL }); }
  // the kilt: a fine seam above the hem band on each half
  for (const s of [-1, 1]) stitchLine(m, Array.from({ length: 33 }, (_, i) => { const u = i / 32; return kiltPt(s, u, 1 - .05 / KLEN * 2.3, pleatAt(PLEAT[0], u) * pleatDepth(0, 1 - .05 / KLEN * 2.3) + .0009); }), { skin: kiltSkin(s), n: 90, slot: S.CLOTH, r: .0007 });
}
const kitDetail = m => { for (const s of [-1, 1]) { buildGloveDetail(m, s, { slotPalm: S.RUBBER }); buildBootDetail(m, s, { slotLace: S.RUBBER }); } };
function detail3(m) {
  // a bright pin on every bead of the collar
  for (const [rows, sp] of [[ROWS_F, SPAN.f], [ROWS_B, SPAN.b]]) { const [r0, r1, cnt, , , end] = rows[1], [A0, A1] = end ? [-end, end] : sp, cell = (A1 - A0) / cnt;
    for (let k = 0; k < cnt; k++) { const a0 = A0 + (k + .5) * cell, rm = (r0 + r1) / 2, p = cMap(a0, rm, TLIFT + .0042 + .0022 - .0003), q = cMap(a0, rm, TLIFT + .02); screw(m, p, [q[0] - p[0], q[1] - p[1], q[2] - p[2]], { r: .0013, h: .0008, skin: cSkin, slot: S.METAL }); } }
  // chevrons engraved round the two gold bands of the waist
  for (const k of [0, 2]) { const y1 = BY[k], y0 = BY[k + 1], ym = (y0 + y1) / 2 - (k ? .002 : 0), sk = W1(torsoSkin(0, ym));
    for (let i = 0; i < 18; i++) { const a = -Math.PI + (i + .5) / 18 * TAU, d = .07; m.tube([tP(a - d, ym + .005, .0083), tP(a, ym - .005, .0083), tP(a + d, ym + .005, .0083)], .0006, { slot: S.VISOR, skin: sk, sides: 3, n: 5 }); } }
  // the shoulder guards: two engraved lines along the top lame
  for (const s of [-1, 1]) { const cap = shCap(s); for (const v of [.55, .75]) m.tube(Array.from({ length: 9 }, (_, i) => cap(lerp(-.8, .8, i / 8) * (1 - .25 * (v - .55) / .2), v, .0124 + .0048 + .0015 * 0 + .0012)), .0006, { slot: S.VISOR, skin: armSkin(s), sides: 3, n: 12 }); }
  // studs along each half's hem band, at the folds of the pleats
  for (const s of [-1, 1]) { const v = 1 - .5 * .05 / KLEN; for (let k = 1; k < PLEAT[0]; k++) { const u = k / PLEAT[0], p = kiltPt(s, u, v, .0032 - .0002), q = kiltPt(s, u, v, .02); screw(m, p, [q[0] - p[0], q[1] - p[1], q[2] - p[2]], { r: .0016, h: .0009, skin: kiltSkin(s), slot: S.METAL }); } }
}
function detail4(m) {
  for (const s of [] ) { const SH = s < 0 ? B.SHL : B.SHR, U = s < 0 ? B.UAL : B.UAR;
    for (let k = -2; k <= 2; k++) for (const dir of [-1, 1]) { const pts = Array.from({ length: 7 }, (_, i) => { const y = lerp(.33, .45, i / 6), a = Math.PI + k * .32 + dir * (i - 3) * .07; return legAt(s, a, y, LEGR(y) * (1 + legAnat(s, a, y)) * (1 + .04 * Math.max(0, -Math.cos(a))) + .0012); }); stitchLine(m, pts, { skin: SH, n: 14, slot: S.CLOTH, r: .0006 }); }
    for (let k = -1; k <= 1; k++) for (const dir of [-1, 1]) { const pts = Array.from({ length: 6 }, (_, i) => { const y = lerp(1.32, 1.4, i / 5), a = Math.PI + k * .4 + dir * (i - 2.5) * .09, R = .066 * (1 + armAnat(s, a, y)) + .0016; return [s * .2 + R * Math.sin(a), y, -R * 1.03 * Math.cos(a)]; }); stitchLine(m, pts, { skin: U, n: 12, slot: S.CLOTH, r: .0006 }); } }
  // rivets on the gorget's lames
  for (const y of [1.5145, 1.543]) for (let i = 0; i < 14; i++) { const a = -Math.PI + (i + .5) / 14 * TAU, p = nkP(a, y + (y > 1.53 ? 0 : -.0075), .0065 + .0012 - .0002), q = nkP(a, y, .03); screw(m, p, [q[0] - p[0], 0, q[2] - p[2]], { r: .0014, h: .0008, skin: nkSkin, slot: S.METAL }); }
}
const DETAIL_PARTS = [kitDetail, detail, detail2, detail3, detail4];

// ---------------------------------------------------------------- assembly
const PARTS = [
  m => buildSuit(m, { slot: S.CLOTH, slotLegs: S.CLOTH, folds: .55, blouse: false }),
  m => { for (const s of [-1, 1]) buildBoot(m, s, { slot: S.RUBBER, slotToe: S.PLATE, slotRand: S.RUBBER, slotSole: S.RUBBER, slotMid: S.RUBBER, slotTongue: S.RUBBER, slotPanel: S.RUBBER }); },
  m => { for (const s of [-1, 1]) buildGlove(m, s, { slot: S.RUBBER, slotKnuckle: S.PLATE, slotBack: S.PLATE2, slotCuff: S.RUBBER, cuff: false }); },
  legs, tunic, bands, belt, kilt, collar, gorget, pectoral, arms, helm, helmFace,
];
const NAMES_P = ['suit', 'boots', 'gloves', 'legs', 'tunic', 'bands', 'belt', 'kilt', 'collar', 'gorget', 'pectoral', 'arms', 'helm', 'helmFace'];
const SET = defineOutfitSet(OUTFIT_SETS, PARTS, DETAIL_PARTS, null, NAMES_P);
export const { outfitById, prepareOutfits, outfitTriangles, outfitDetailTriangles, outfitPartStats } = SET;
/** Build steps for the test tools (interpenetration check): the same lists the set is built from. */
export const TOOLING = { parts: PARTS, detailParts: DETAIL_PARTS, names: NAMES_P, detailNames: ['kitdetail', 'detail', 'detail2', 'detail3', 'detail4'], kit: ['suit', 'boots', 'gloves', 'kitdetail'] };

// ---------------------------------------------------------------- the inlays breathe: a slow 5.2 s swell, a soft glint now and then
export const shine = t => { const p = .5 + .5 * Math.sin(t * TAU / 5.2), g = Math.max(0, Math.sin(t * TAU / 9.1 - 1.2)) ** 24; return .62 + .32 * p * p + .22 * g; };
/** The carnelian gems catch the light now and then, out of step with the inlays. */
export const glint = t => .85 + .45 * Math.max(0, Math.sin(t * TAU / 3.7 + 1)) ** 16 + .25 * Math.max(0, Math.sin(t * TAU / 5.3)) ** 12;
const lit = breathingLight(SET, t => ({ [S.GLOW]: shine(t), [S.ACCENT]: glint(t) }), 'chacal');
export function attachOutfit(soldier, id, opts = {}) { return lit(soldier, id, opts); }

// ---------------------------------------------------------------- first person: an engraved gold bracer over the undersuit; a gold bracelet, an enamel plaque with a lit inlay
function sleevePainter(pal) {
  const cl = srgb(pal.cloth), gd = srgb(pal.plate), en = srgb(pal.plate2), mt = srgb(pal.metal), ni = srgb(pal.visor), n1 = tileNoise(5, 16), n2 = tileNoise(11, 64), tmp = [0, 0, 0];
  return (u, v, out) => {
    if (v < .58) {
      // the bracer: gold, two enamel bands, chevrons engraved, a bright rim at each end
      const e = Math.min(v - .02, .58 - v);
      if (e < .018) { setc(out, mt, .95 + .1 * n2(u, v)); return; }
      if (Math.abs(v - .12) < .035 || Math.abs(v - .48) < .035) { setc(out, en, .9 + .2 * n2(u * 3, v * 3)); if (Math.abs(((u * 16) % 1) - .5) < .08) setc(out, mt, 1); return; }
      const ch = Math.abs(((u * 8 + Math.abs(((v * 6) % 1) - .5) * 1.4) % 1) - .5);
      setc(out, gd, (.86 + .2 * n2(u * 2, v * 2)) * (1 + .08 * Math.cos(u * TAU)));
      if (ch < .035) mixc(out, ni, .75, out);
      return;
    }
    const q = .5 + .5 * Math.abs(Math.sin(u * TAU * 6 + v * 3)); mixc(cl, cl, 0, tmp); setc(out, tmp, (.72 + .28 * q) * (.88 + .18 * n1(u, v)) * 1.3);
  };
}
function handKit(pal) {
  return (m, s) => {
    knuckleGuard(m, (u, v, h) => [u * .045, .064 + v * .024 - .006 * u * u, -.0168 - h], [-.65, -.22, .22, .65], { slot: S.PLATE, skin: 0, out: () => [0, 0, -1], t: .003, bump: .003, nu: 26 });
    // the back of the hand: an enamel plaque in a gold frame, a lit inlay
    const bm = planeMap([0, 0, -.0172], [1, 0, 0], [0, 1, 0], -1), pl = [[-.026, .012], [.026, .012], [.031, .034], [.024, .05], [-.024, .05], [-.031, .034]];
    m.plate(pl, bm, { t: .0032, bevel: .0013, slot: S.PLATE, skin: 0, inner: 1, round: 1, dome: .0012 });
    m.plate(pl.map(([x, y]) => [x * .66, .031 + (y - .031) * .62]), (x, y, h) => bm(x, y, .0032 + .0004 + h), { t: .0014, bevel: .0005, slot: S.PLATE2, skin: 0, inner: 0, round: 0 });
    m.plate(Array.from({ length: 12 }, (_, i) => { const a = i / 12 * TAU; return [Math.cos(a) * .0055, .031 + Math.sin(a) * .0045]; }), (x, y, h) => bm(x, y, .0032 + .0004 + .0014 + .0003 + h), { t: .0009, bevel: .0003, slot: S.GLOW, skin: 0, inner: 0, round: 0 });
    // the wrist: a gold bracelet (enamel band, carnelian gems) over the cuff
    m.revolve([[.041, .004], [.0455, -.006], [.0495, -.03], [.0515, -.052], [.0495, -.056]], { sides: 22, slot: S.PLATE, skin: 0, m: T(0, 0, .002, 0, 0, 0, 1, 1, .74), crease: 55, capA: false });
    m.revolve([[.0499, -.017], [.0512, -.0195], [.0516, -.031], [.0503, -.0335]], { sides: 22, slot: S.PLATE2, skin: 0, m: T(0, 0, .002, 0, 0, 0, 1.012, 1, .75), crease: 55 });
    for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * .42, R = .0518; m.ell([Math.cos(a) * R, -.0425, .002 + Math.sin(a) * R * .74], [.0026, .0032, .0026], { slot: S.ACCENT, skin: 0, nu: 8, nv: 5 }); }
    void pal; void s;
  };
}
/** First-person sleeves and gloves of a colourway. */
export function fpArms(id) { const def = SET.outfitById(id); return def ? prestigeArms(def.id, def.palette, { paint: sleevePainter(def.palette), kit: handKit(def.palette), wave: shine, glow: 1.6 }) : null; }
void hash; void faceTo; void mapAt; void strapAlong; void lerp;
