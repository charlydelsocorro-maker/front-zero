// outfit-grand-duc.js — FRONT ZÉRO: GRAND-DUC, a Prestige outfit (the tier above Légendaire, sold for Éclats). Original design: a night stalker
// after the eagle-owl. A carbon mask-helmet with the owl's two facial discs (concave, ridged like feather barbs, edged with a tawny ruff), two big
// lit lenses that blink, a hooked beak over a vented chin guard and two swept ear tufts; a cowl of small feathers round the neck; a fitted jerkin
// under a plastron of overlapping scale-feathers; a bandolier of darts with lit nocks; a mantle of barred feathers in overlapping rows down the
// back (cloth rig, 21 bones, kept off the body); carbon vambraces with three flight-feather fins; linen wraps on the forearms and shins; talon
// guards on the gloves; a dart quiver strapped to the right thigh. No hood, no burlap strips, no insignia, no text, no real brand.
// Head: a closed mask-helmet on the shared head (outfit-kit.js headSurf, broad face), 1.5 cm off the skull; the ear tufts stay low.
// Animated light: the lenses and the dart nocks breathe slowly and blink every few seconds (one colour per material and slot per frame).
// Public: OUTFIT_SETS, outfitById, prepareOutfits(yieldFn), attachOutfit(soldier, id, {team, lod}), fpArms(id), outfitTriangles, outfitPartStats.
import { BONE as B, SLOT as S, T, lerp, clamp, sstep, blend2, torsoSkin, armSkin, legSkin, buildSuit, buildGlove, buildBoot, buildBootDetail, buildPouch, mapAt, faceTo, screw, stitchLine, buckleAt, panel, strapAlong, beltRing, makeClothDef, clothSkin, defineOutfitSet, planeMap, knuckleGuard, fingerPath } from './outfit-kit.js?v=rc10.15';
import { skullPt, outHead, HEAD_C, frameMap, ringPt, hash, pkey, sqBlock, breathingLight, guardCloth, keepBehind, offHips, prestigeArms, srgb, mixc, setc, tileNoise } from './outfit-prestige-lib.js?v=rc10.15';

const TAU = Math.PI * 2, FINGER_R = [.0102, .0105, .0099, .0089];       // the kit glove's finger radii
const LANGS = ['fr', 'en', 'es', 'de', 'pt', 'it'];
const lang = () => { try { return (typeof document !== 'undefined' && document.documentElement && document.documentElement.lang) || 'fr'; } catch { return 'fr'; } };
const pick = a => a[Math.max(0, LANGS.indexOf(lang()))] || a[0];
/** Names in fr, en, es, de, pt, it. */
export const NAMES = ['GRAND-DUC', 'EAGLE OWL', 'BÚHO REAL', 'UHU', 'BUFO-REAL', 'GUFO REALE'];
/** Éclats, set from the measured detail (see the notes of the Prestige tier): the same for every colourway of the set. */
export const PRICE = 3400;       // detail index 1.70 x ÉCLIPSE (2 000): .handoff/premium/scripts/out/stats.json

// cloth = bodysuit, cloth2 = linen wraps, plate = carbon (mask, plates, dark feather bars), plate2 = the light feather bars and the facial discs,
// rubber = gloves, boots, straps, metal = gunmetal fittings, accent = the tawny ruff and the beak, glow = the lenses and the dart nocks,
// visor = the darts' fletching, team = the bandolier and the armband
const PBR = { cloth: [.9, 0, 0, .9], cloth2: [.94, 0, 0, 1], plate: [.34, .22, 0, 0], plate2: [.6, .04, 0, .2], rubber: [.66, 0, 0, .14], metal: [.4, .7, 0, 0], accent: [.55, .05, .04, .25], glow: [.3, 0, 1.7, 0], visor: [.4, .3, .03, .2], team: [.62, 0, .12, .4] };
const CW = (id, names, pal) => ({ id, setId: 'grand-duc', get name() { return pick(NAMES); }, get colorway() { return pick(names); }, names: NAMES, colorways: names, rarity: 'prestige', price: { eclats: PRICE }, palette: { pbr: PBR, ...pal } });
export const OUTFIT_SETS = [
  CW('grand-duc-fauve', ['Nuit fauve', 'Tawny Night', 'Noche leonada', 'Lohfarbene Nacht', 'Noite fulva', 'Notte fulva'],
    { cloth: 0x2c2721, cloth2: 0x55493a, plate: 0x211b16, plate2: 0x6b4c2e, rubber: 0x1a1612, metal: 0x4c4b4a, accent: 0xa8692a, glow: 0xffa526, visor: 0x2d3a3a, team: 0x6d4a2a, rim: 0x6b665e, lift: .025, fpGlove: 0x221c17,
      pattern: { type: 2, scale: 9, strength: .45, a: 0x1d1a16, b: 0x4a3f31 } }),
  CW('grand-duc-harfang', ['Harfang', 'Snowy Owl', 'Búho nival', 'Schnee-Eule', 'Coruja-das-neves', 'Civetta delle nevi'],
    { cloth: 0x4c5056, cloth2: 0x8e8a82, plate: 0x34383d, plate2: 0xcfccc4, rubber: 0x24272b, metal: 0x707680, accent: 0x9aa4ac, glow: 0xfff07a, visor: 0x3a4450, team: 0x6f7c88, rim: 0x5a6068, lift: .012, fpGlove: 0x2e3135,
      pattern: { type: 1, scale: 12, strength: .3, a: 0x8c949c, b: 0x3a3f45 } }),
  CW('grand-duc-cendre', ['Chouette grise', 'Grey Owl', 'Cárabo gris', 'Graukauz', 'Coruja-cinzenta', 'Allocco grigio'],
    { cloth: 0x2a2c2e, cloth2: 0x55554f, plate: 0x1a1c1f, plate2: 0x50555a, rubber: 0x161719, metal: 0x5a6068, accent: 0x7c8a90, glow: 0x5ef2ff, visor: 0x1c3a40, team: 0x3c4c58, rim: 0x6c7480, lift: .04, fpGlove: 0x1c1d20,
      pattern: { type: 4, scale: 22, strength: .3, a: 0x3a3d40, b: 0x202224 } }),
];

// ---------------------------------------------------------------- fitted jerkin: [y, rx, rz front, rz back], about 1 cm over the suit
const ST = [[.96, .156, .118, .114], [1.0, .156, .116, .113], [1.06, .155, .115, .112], [1.14, .162, .118, .115], [1.22, .176, .125, .12], [1.3, .188, .132, .126], [1.37, .19, .13, .124], [1.42, .176, .12, .115], [1.455, .148, .104, .098], [1.48, .118, .088, .084], [1.505, .094, .076, .074]];
const stAt = y => { if (y <= ST[0][0]) return ST[0]; for (let i = 0; i < ST.length - 1; i++) { const a = ST[i], b = ST[i + 1]; if (y <= b[0]) { const t = (y - a[0]) / (b[0] - a[0]); return a.map((v, k) => lerp(v, b[k], t)); } } return ST[ST.length - 1]; };
const sP = (a, y, off = 0) => { const r = stAt(y); return ringPt(a, y, r[1] + off, r[2] + off, r[3] + off, .004); };
const sMap = (u, v, h) => sP(u, v, h);
const flat = (x, y, z) => [x, 0, z - .004];
/** One feather (or scale) laid on a surface map: centred at (u, v) in that map's units, length L and width W in metres along the map's v (down)
 *  and u, lifted by lift. du, dv: metres per map unit. Rounded tip down, a ridge down its middle. */
const FEATHER = [[0, .5], [.3, .42], [.46, .14], [.44, -.16], [.3, -.38], [.12, -.49], [0, -.53], [-.12, -.49], [-.3, -.38], [-.44, -.16], [-.46, .14], [-.3, .42]];
const TIP = [[0, -.47], [.11, -.44], [.28, -.35], [.41, -.15], [.42, .04], [.2, .1], [0, .11], [-.2, .1], [-.42, .04], [-.41, -.15], [-.28, -.35], [-.11, -.44]];
const TIP1 = [[0, -.46], [.26, -.18], [.12, 0], [-.12, 0], [-.26, -.18]];
const SCALE = [[0, .5], [.36, .36], [.46, .04], [.36, -.3], [0, -.53], [-.36, -.3], [-.46, .04], [-.36, .36]];
const SCALE_TIP = [[0, -.47], [.3, -.27], [.4, -.02], [.2, .08], [-.2, .08], [-.4, -.02], [-.3, -.27]];
const BAR = [[-.33, -.21], [.33, -.21], [.29, -.29], [-.29, -.29]];
const F_GAP = .0008, F_TIP = .0009;     // the light tip layer: its gap over the feather, its thickness
/** The surface of one feather: map(u, v, h) of the carrier, the feather centred at (u, v) (v down), length L and width W in metres, du / dv metres
 *  per map unit. It tilts out toward the tip (curl, the shingle: a row's tips ride over the next row's roots), is crowned across (dome) and along
 *  (ridge); the crown fades out on the skirt so the root sits flat on the carrier. */
function featherMap(map, u, v, L, W, du, dv, lift, curl, th, sk, ridge, dome) {
  return (uu, vv, h) => {
    const y = (vv - v) * dv / L, lat = (uu - u) * du / W, k = clamp((h + sk) / (th + sk), 0, 1);
    return map(uu, vv, h + lift + curl * clamp(y + .5, 0, 1) ** 1.2 + k * (ridge * Math.max(0, 1 - Math.abs(2 * y)) + dome * Math.max(0, 1 - (lat / .46) ** 2)));
  };
}
/** One feather (or scale): a dark plate, a lighter tip layer lying on it (o.tip: slot), a dark bar across that layer up close (o.bar: slot),
 *  and under the hem row a face for the underside (o.under). Returns the feather's surface map (the close-range shaft lies on it). */
function feather(m, map, u, v, L, W, du, dv, lift, o) {
  const toUV = (p, k = 1) => [u + p[0] * W * k / du, v - p[1] * L / dv], th = o.t ?? .0024, sk = o.skirt ?? .0012, far = m.lod === 2, sc = o.scale;
  const mp = featherMap(map, u, v, L, W, du, dv, lift, far ? 0 : (o.curl ?? 0), th, sk, far ? 0 : (o.ridge ?? .0008), far ? 0 : (o.dome ?? .001));
  const base = m.lod === 0 ? (sc ? SCALE : FEATHER) : [[0, .5], [.46, 0], [0, -.53], [-.46, 0]];
  if (o.grid && m.lod === 0) { featherGrid(m, mp, u, v, L, W, du, dv, th, sk, o); return mp; }
  m.plate(base.map(p => toUV(p)), mp, { t: th, bevel: .0011, slot: o.slot, skin: o.skin, round: 0, inner: m.lod === 0 ? 1 : 0, skirt: sk, crease: 60, out: o.out });
  if (o.under && m.keep(1)) { const ob = o.out; m.plate(base.map(p => toUV(p, .96)).map(([a, b]) => [a, v + (b - v) * .96]), (uu, vv, h) => mp(uu, vv, -.0002 - h), { t: .0006, bevel: .0002, slot: o.slot, skin: o.skin, round: 0, inner: 0, skirt: .0006, crease: 60, out: (x, y, z) => ob(x, y, z).map(c => -c) }); }
  const layer = (ol, k, slot, h0, t, skirt) => m.plate(ol.map(p => toUV(p, k)), (uu, vv, h) => mp(uu, vv, h + h0), { t, bevel: t / 3, slot, skin: o.skin, round: 0, inner: 0, skirt, crease: 60, out: o.out });
  if (o.tip !== undefined && m.keep(1)) layer(m.lod === 0 ? (sc ? SCALE_TIP : TIP) : TIP1, .94, o.tip, th + F_GAP, F_TIP, F_GAP + .0003);
  if (o.bar !== undefined && m.keep(0)) m.plate(BAR.map(p => toUV(p, .9)), (uu, vv, h) => mp(uu, vv, h + th + F_GAP + F_TIP + .0003), { t: .0007, bevel: .0002, slot: o.bar, skin: o.skin, round: 0, inner: 0, skirt: .0006, crease: 60, out: o.out });
  return mp;
}
/** Half width of the feather outline at y (root .5, tip -.53), in units of W. */
const FHW_Y = [[.5, 0], [.42, .3], [.14, .46], [-.16, .44], [-.38, .3], [-.49, .12], [-.53, 0]];
const fhw = y => { for (let i = 0; i < FHW_Y.length - 1; i++) { const a = FHW_Y[i], b = FHW_Y[i + 1]; if (y <= a[0] && y >= b[0]) return lerp(a[1], b[1], (a[0] - y) / (a[0] - b[0])); } return 0; };
const FG_Y = [.5, .36, .22, .1, .02, -.08, -.2, -.27, -.37, -.46, -.53];     // rows, root to tip (the bar between -.2 and -.27)
const FG_X = [-1, -.56, -.12, 0, .12, .56, 1];                                 // columns across, in half widths (the dark shaft streak between +-.12)
/** A mantle feather at close range as ONE surface: a grid laid on the feather's own surface map, each cell dark (the root, the shaft streak, a
 *  chevron bar) or light (the two vanes toward the tip): two colours on the same vertices, so no layer can ever come through another when the
 *  cloth folds. Its edge is bevelled and a wall goes down to the cloth. under: the same surface turned for the underside (the hem row hangs free). */
function featherGrid(m, mp, u, v, L, W, du, dv, th, sk, o) {
  // the chevron fades out toward the tip (no fold-over where the outline closes)
  const at = (y, xn) => { const hw = fhw(y) * .97, yy = y + (y < .06 ? .07 * Math.abs(xn) * sstep(.06, -.1, y) * Math.min(1, hw / .3) : 0); return [u + xn * hw * W / du, v - yy * L / dv]; };
  const nY = FG_Y.length, nX = FG_X.length, V = [], dark = [], light = [];
  for (let i = 0; i < nY; i++) for (let j = 0; j < nX; j++) { const [uu, vv] = at(FG_Y[i], FG_X[j]); V.push(mp(uu, vv, th - (j === 0 || j === nX - 1 || i === nY - 1 ? .0008 : 0))); }
  for (let i = 0; i < nY - 1; i++) for (let j = 0; j < nX - 1; j++) {
    const a = i * nX + j, b = a + 1, c = a + nX, d = c + 1, yc = (FG_Y[i] + FG_Y[i + 1]) / 2, xc = (FG_X[j] + FG_X[j + 1]) / 2;
    const isDark = yc > .06 || Math.abs(xc) < .12 || (FG_Y[i] === -.2);
    (isDark ? dark : light).push(a, b, c, b, d, c);
  }
  const so = { skin: o.skin, crease: 55, out: o.out };
  m.surf(V, dark, { ...so, slot: o.slot }); m.surf(V, light, { ...so, slot: o.tip });
  // the wall: round the outline, from the bevelled edge down into the cloth
  const ring = []; for (let i = 0; i < nY; i++) ring.push([i, 0]); for (let i = nY - 2; i > 0; i--) ring.push([i, nX - 1]);
  const W2 = [], F2 = [];
  ring.forEach(([i, j]) => { const [uu, vv] = at(FG_Y[i], FG_X[j]); W2.push(mp(uu, vv, th - .0008), mp(uu, vv, -sk)); });
  for (let k = 0; k < ring.length; k++) { const a = k * 2, b = ((k + 1) % ring.length) * 2; F2.push(a, b, a + 1, b, b + 1, a + 1); }
  m.surf(W2, F2, { ...so, slot: o.slot, crease: 50 });
  if (o.under) { const ob = o.out, rev = (x, y, z) => ob(x, y, z).map(c => -c); m.surf(V, dark, { ...so, slot: o.slot, out: rev }); m.surf(V, light, { ...so, slot: o.tip, out: rev }); }     // the hem row hangs free: the same surface seen from below
}
// the plastron: rows of scales (dark root, light tip, a dark bar up close) between its top curve and its lower edge, framed by a tawny piping
const PL_TOP = u => 1.41 - .05 * (u / .78) ** 2, PL_HALF = .64;
function plastronLayout(lod) {
  const rows = lod === 0 ? 7 : 4, per = lod === 0 ? 9 : 5, sp = 2 * PL_HALF / (per - 1), L = lod === 0 ? .056 : .1, W = sp * .15 / .92 * .95, out = [];
  for (let r = 0; r < rows; r++) for (let i = 0; i < per - (r % 2); i++) {
    const u = -PL_HALF + (i + (r % 2) * .5) * sp, top = PL_TOP(u) - .5 * L - .007, bot = 1.08 + .5 * L + .004;
    out.push({ r, i, u, v: lerp(top, bot, r / (rows - 1)), L, W });
  }
  return out;
}
const PL = { lift: .0088, curl: .005, t: .0022, dome: .0008, ridge: .0006 };
const plastronFeather = (m, q) => feather(m, sMap, q.u, q.v, q.L, q.W, .15, 1, PL.lift, { slot: S.PLATE, tip: S.PLATE2, bar: S.PLATE, skin: torsoSkin, out: flat, t: PL.t, curl: PL.curl, dome: PL.dome, ridge: PL.ridge, scale: 1 });
function jerkin(m) {
  const n = m.seg(40, 12), ys = []; for (let y = .97; y < 1.5; y += m.lod === 0 ? .03 : m.lod === 1 ? .07 : .13) ys.push(y); ys.push(1.505);
  m.grid(n, ys.length - 1, (u, v) => { const a = u * TAU - Math.PI, y = ys[Math.round(v * (ys.length - 1))]; return sP(a, y, m.lod === 2 ? 0 : .0025 * Math.sin(a * 6 + y * 21) * sstep(1.25, 1.05, y)); }, { wrapU: true, slot: S.CLOTH, skin: torsoSkin, crease: 180, out: flat, ao: (x, y) => .72 + .28 * sstep(.98, 1.12, y) });
  // the plastron: a carbon base, then rows of overlapping scale-feathers, alternately dark and light (the owl's barred breast)
  panel(m, (u, v, h) => sP(u, v, h + .002), -.78, .78, 1.08, PL_TOP, { t: .006, nu: m.seg(14, 5), nv: m.seg(7, 3), slot: S.PLATE, skin: torsoSkin, out: flat, edge: .1, round: .3 });
  if (m.keep(1)) for (const q of plastronLayout(m.lod)) plastronFeather(m, q);
  // tawny piping along the top and the sides of the plastron, a brooch above it
  if (m.keep(1)) {
    const pts = []; for (let i = 0; i <= 8; i++) pts.push(sP(-.765, lerp(1.088, PL_TOP(.765) - .004, i / 8), .0084));
    for (let i = 1; i < 24; i++) { const u = lerp(-.765, .765, i / 24); pts.push(sP(u, PL_TOP(u) - .0035, .0084)); }
    for (let i = 8; i >= 0; i--) pts.push(sP(.765, lerp(1.088, PL_TOP(.765) - .004, i / 8), .0084));
    m.tube(pts, .0028, { slot: S.ACCENT, skin: torsoSkin, sides: m.seg(6, 4), n: m.seg(64, 24) });
    const c = sP(0, 1.428, .0035), RM = faceTo(c, [0, -.15, -1], [0, 1, 0]);
    m.revolve([[0, .0034], [.008, .0032], [.0125, .0026], [.016, .0012], [.0165, -.001]], { sides: m.seg(18, 8), slot: S.METAL, skin: torsoSkin, m: RM, crease: 50 });
    m.revolve([[0, .0046], [.0062, .0042], [.0078, .0034]], { sides: m.seg(14, 6), slot: S.ACCENT, skin: torsoSkin, m: RM, crease: 50 });
  }
  // collar: a soft high collar under the feather cowl
  const nc = m.seg(22, 9);
  m.loft([[1.495, .096, .082], [1.53, .085, .077], [1.56, .078, .072], [1.574, .076, .071]].map(([y, rx, rz]) => Array.from({ length: nc }, (_, i) => { const a = i / nc * TAU - Math.PI; return [rx * Math.sin(a), y - (y - 1.495) * .55 * Math.max(0, Math.cos(a)) ** 1.5, .006 - rz * Math.cos(a)]; })), { slot: S.CLOTH, skin: (x, y) => blend2(B.CHE, B.NEC, y, 1.54, .03), crease: 180, out: (x, y, z) => [x, 0, z - .006], ao: .8 });
}
// ---------------------------------------------------------------- the cowl of small feathers round the neck and shoulders
function cowl(m) {
  const rows = m.keep(0) ? 3 : m.keep(1) ? 2 : 1, sk = (x, y) => blend2(B.CHE, B.NEC, y, 1.52, .03);
  for (let r = 0; r < rows; r++) {
    const n = m.keep(0) ? 22 - r * 2 : 12, y = 1.475 + r * .028, rx = .157 - r * .022, rz = .12 - r * .018;
    const cm = (u, v, h) => { const a = u, k = (1.52 - v) / .1; return ringPt(a, v, rx + h + .02 * k, rz + h + .02 * k, rz * 1.04 + h + .02 * k, .006, 2.2); };
    for (let i = 0; i < n; i++) { const a = (i + (r % 2) * .5) / n * TAU - Math.PI; if (Math.abs(Math.sin(a)) > [.74, .86, 2][r]) continue;     // over the shoulders: the lames
      feather(m, cm, a, y, .052 - r * .006, .036 - r * .004, Math.max(rx, rz), 1, .006 + .004 * r, { slot: (i + r) % 2 ? S.PLATE2 : S.PLATE, skin: sk, out: (x, yy, z) => [x, .4, z - .006], t: .0022 }); }
  }
}

// ---------------------------------------------------------------- the mask-helmet: facial discs, lenses, beak, chin guard, ear tufts
const H = B.HEA;
const hp = (lon, lat, off = 0) => skullPt(lon, lat, .0145 + .0025 * sstep(.3, 1.2, lat) + off, 0);
const EYE = s => [s * .4, .09];
/** The facial disc of eye s at polar (r in [0,1], th): its point on the mask. */
const DISC_R = [.5, .44];
const discLL = (s, r, th) => { const e = EYE(s); return [e[0] + r * DISC_R[0] * Math.cos(th), e[1] + r * DISC_R[1] * Math.sin(th) * (Math.sin(th) < 0 ? 1.15 : 1)]; };
const discH = (r, th, lod) => .005 + .011 * r * r + (lod === 0 ? .0011 * Math.cos(th * 26) * r * r : 0);
function mask(m) {
  const nu = m.seg(40, 12), nv = m.seg(12, 5);
  m.ell([0, 1.66, -.012], [.075, .097, .089], { slot: S.CLOTH, skin: H, nu: 12, nv: 7, ao: .4 });
  m.grid(nu, nv, (u, v) => { const lon = u * TAU - Math.PI; return hp(lon, lerp(-1.08 + .3 * sstep(1.5, 2.6, Math.abs(lon)), 1.5707, v ** .9)); }, { wrapU: true, capB: true, slot: S.PLATE, skin: H, crease: 40, out: outHead, ao: (x, y) => .66 + .34 * sstep(1.6, 1.74, y) });
  for (const s of [-1, 1]) {
    // the disc: a shallow dish of barbs round the lens, its outer half edged by the ruff
    m.grid(m.seg(30, 12), m.seg(6, 3), (u, v) => { const th = u * TAU, r = .32 + .68 * v, [lon, lat] = discLL(s, r, th); return hp(lon, lat, discH(r, th, m.lod)); }, { wrapU: true, slot: S.PLATE, skin: H, crease: 70, out: outHead, ao: (x, y) => .85 });
    const ruff = []; for (let i = 0; i <= 30; i++) { const th = lerp(s > 0 ? -1.75 : Math.PI - 1.4, s > 0 ? 1.4 : Math.PI + 1.75, i / 30), [lon, lat] = discLL(s, 1.02, th); ruff.push(hp(lon, lat, discH(1, th, 1) + .003)); }
    m.tube(ruff, t => .0052 * (1 - .45 * Math.abs(t - .5) * 2) + .0018, { slot: S.ACCENT, skin: H, sides: m.keep(1) ? 5 : 3, n: m.seg(34, 10), crease: 70 });
    // the lens in a deep housing, a fine iris ring
    const c = hp(...EYE(s), .006), q = hp(...EYE(s), .02), n = [q[0] - c[0], q[1] - c[1], q[2] - c[2]], M = faceTo(c, n, [0, 1, 0]);
    m.revolve([[.024, -.004], [.0255, .006], [.0232, .0125], [.0196, .0135], [.0186, .009]], { sides: m.seg(22, 10), slot: S.METAL, skin: H, m: M, crease: 45 });
    m.ell([0, .008, 0], [.0188, .0055, .0188], { slot: S.GLOW, skin: H, nu: m.keep(0) ? 20 : 10, nv: 4, v0: 0, v1: .5, m: M, capB: true });
    
    // ear tuft: a swept feather-blade on each side of the crown
    for (let k = 0; k < (m.keep(1) ? 3 : 1); k++) { const lon = s * (.5 + k * .17), lat = .72 - k * .05, tm = (u, v, h) => hp(lon + s * u * .9, lat + v, h + .002 + .03 * Math.max(0, v - .05) * (1 - k * .2));
      m.plate([[0, -.1], [.07, .0], [.06, .2], [.02, .34], [-.03, .2], [-.05, 0]], tm, { t: .0034, bevel: .0014, slot: k === 1 ? S.PLATE2 : S.PLATE, skin: H, round: m.keep(0) ? 1 : 0, inner: 1, dome: .002, out: outHead }); }
  }
  // the beak: from between the discs down over the chin guard, hooked
  m.tube([hp(0, .2, .004), hp(0, .02, .016), hp(0, -.18, .026), hp(0, -.32, .028), hp(0, -.4, .014)], t => .0085 * (1 - .7 * t ** 1.4) + .001, { slot: S.METAL, skin: H, sides: m.keep(1) ? 6 : 4, n: m.seg(12, 5), flat: .7, up: [1, 0, 0], crease: 55 });
  // chin guard: a carbon plate with vents
  panel(m, (u, v, h) => hp(u, v, h + .003), -.7, .7, -1.02, u => -.42 - .12 * (u / .7) ** 2, { t: .006, nu: m.seg(10, 4), nv: m.seg(5, 2), slot: S.PLATE, skin: H, out: outHead, edge: .12, round: .4, dome: .006 });
  if (m.keep(1)) for (let i = 0; i < 4; i++) { const lat = -.6 - i * .085; for (const s of [-1, 1]) m.plate([[-.07, -.008], [.07, -.008], [.07, .008], [-.07, .008]], (u, v, h) => hp(s * .26 + u, lat + v, h + .0105), { t: .0012, bevel: .0005, slot: S.RUBBER, skin: H, round: 0, inner: 0, out: outHead }); }
  // brow ridge over the discs, a crest of short feathers from the brow to the nape
  if (m.keep(1)) m.tube(Array.from({ length: 13 }, (_, i) => { const lon = lerp(-.95, .95, i / 12); return hp(lon, .52 + .1 * Math.cos(lon * 3.3) * .5, .006); }), .0034, { slot: S.PLATE, skin: H, sides: 4, n: m.seg(16, 6) });
  if (m.keep(0)) for (let i = 0; i < 9; i++) { const a = lerp(.75, 2.75, i / 8), back = a > Math.PI / 2, lon = back ? Math.PI : 0, lat = back ? Math.PI - a : a, d = .02; feather(m, (u, v, h) => hp(lon + u, lat + (back ? v : -v), h), 0, 0, .04, .026, .1, .11, .002, { slot: i % 2 ? S.PLATE2 : S.PLATE, skin: H, out: outHead }); void d; }
}

// ---------------------------------------------------------------- the feather mantle (cloth rig: 7 columns x 3 free rows, 21 bones)
const MC = 7, MR = 3, MPHI = 1.45, M_CURL = .01, M_T = .0024;       // the mantle stays behind the arms and the thigh quiver
const mPoint = (col, row) => { const t = col / (MC - 1), phi = lerp(-MPHI, MPHI, t), w = row / MR, ease = Math.sin(w * Math.PI / 2), rx = lerp(.2, .272, ease), rz = lerp(.128, .21, ease ** 1.5), y0 = 1.472 - .05 * Math.abs(Math.sin(phi)) ** 2, hem = .6 + .1 * Math.abs(Math.sin(phi)) ** 1.5; return [rx * Math.sin(phi), lerp(y0, hem, w), rz * Math.cos(phi) + .035 + .015 * w]; };
/** The feather cape's cloth keeps its width and does not fold sharply (feathers stacked on it would cross): neighbouring columns stay at 93 % of
 *  their rest spacing or more (the kit's cloth allows 62 %), rows at 86 %, and columns two or three apart / rows two apart at 97.5 % / 95 % (a bending stiffness).
 *  Data of this set's own rig only: the other capes keep the kit's values. */
function stiffCloth(d) {
  const ca = [...d.ca], cb = [...d.cb], cl = [...d.cl], cm = [...d.cm], C = d.C, R = d.R, nV = R * C, B = d.bind;
  for (let k = 0; k < ca.length; k++) cm[k] = k < nV ? cl[k] * .86 : cl[k] / 1.06 * .93;
  const rest = (a, b) => Math.hypot(B[a * 3] - B[b * 3], B[a * 3 + 1] - B[b * 3 + 1], B[a * 3 + 2] - B[b * 3 + 2]);
  for (let r = 1; r <= R; r++) for (const k of [2, 3]) for (let c = 0; c + k < C; c++) { const a = r * C + c, b = a + k, l = rest(a, b); ca.push(a); cb.push(b); cl.push(l * 1.1); cm.push(l * .975); }
  for (let r = 0; r + 2 <= R; r++) for (let c = 0; c < C; c++) { const a = r * C + c, b = (r + 2) * C + c, l = rest(a, b); ca.push(a); cb.push(b); cl.push(l * 1.02); cm.push(l * .95); }
  for (let r = 0; r < R; r++) for (let c = 0; c + 1 < C; c++) for (const [a, b] of [[r * C + c, (r + 1) * C + c + 1], [r * C + c + 1, (r + 1) * C + c]]) { const l = rest(a, b); ca.push(a); cb.push(b); cl.push(l * 1.06); cm.push(l * .95); }     // shear: no diagonal collapse
  return { ...d, ca: Int16Array.from(ca), cb: Int16Array.from(cb), cl: Float32Array.from(cl), cm: Float32Array.from(cm) };
}
const MANTLE = stiffCloth(makeClothDef(Array.from({ length: MR + 1 }, (_, r) => Array.from({ length: MC }, (_, c) => mPoint(c, r)))));
/** A point of the mantle: (u, v) in [0,1]^2 (v down), off outward. Returns { p, col, row }. */
function mantleAt(m, u, v, off) {
  const col = u * (MC - 1), row = v * MR, p = mPoint(col, row), phi = lerp(-MPHI, MPHI, u), nx = Math.sin(phi), nz = Math.cos(phi) * .85, l = Math.hypot(nx, nz) || 1, fold = m.lod === 2 ? 0 : .007 * Math.sin(u * 21 + v * 1.4) * v ** .8 * (1 - .7 * Math.exp(-(((u - .5) / .14) ** 2)) * (1 - sstep(.2, .5, v)));
  return { p: [p[0] + nx / l * (fold + off), p[1], p[2] + nz / l * (fold + off)], col, row };
}
function mantle(m) {
  const nu = m.seg(30, 12), nv = m.lod === 0 ? 28 : m.seg(10, 4);     // fine rows up close: the cloth bends hard when running, long chords would cut up into the feathers
  const patch = (off, sign, slot, ao) => {
    const V = [], F = [], nd = new Map();
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = mantleAt(m, i / nu, j / nv, off); V.push(q.p); nd.set(pkey(...q.p), [q.col, q.row]); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = i + j * (nu + 1), b = a + 1, c = a + nu + 1, d = c + 1; F.push(a, b, c, b, d, c); }
    m.surf(V, F, { slot, crease: 180, ao, skin: (x, y, z) => { const k = nd.get(pkey(x, y, z)); return k ? clothSkin(MANTLE, k[0], k[1]) : [B.CHE, 1]; }, out: (x, y, z) => [sign * x, 0, sign * (z - .035)] });
  };
  patch(-.0015, 1, S.PLATE, (x, y) => .55 + .25 * sstep(.8, 1.3, y));
  if (m.keep(1)) patch(-.0075, -1, S.CLOTH, .45);
  // its edge: a rolled rim joining the two faces down the sides and along the hem (no open gap between them)
  if (m.keep(1)) {
    const ns = m.seg(10, 4), nh = m.seg(30, 12), B2 = [], V = [], F = [], nd = new Map();
    for (let j = 0; j <= ns; j++) B2.push([0, j / ns, .02, 0]); for (let i = 1; i < nh; i++) B2.push([i / nh, 1, 0, -.02]); for (let j = ns; j >= 0; j--) B2.push([1, j / ns, -.02, 0]);
    for (const [u, v, du, dv] of B2) {
      const c = mantleAt(m, u, v, 0).p, q = mantleAt(m, clamp(u + du, 0, 1), clamp(v + dv, 0, 1), 0).p, e = [c[0] - q[0], c[1] - q[1], c[2] - q[2]], el = Math.hypot(...e) || 1;
      for (const p of [mantleAt(m, u, v, -.0015).p, (q2 => [q2[0] + e[0] / el * .0028, q2[1] + e[1] / el * .0028, q2[2] + e[2] / el * .0028])(mantleAt(m, u, v, -.0045).p), mantleAt(m, u, v, -.0075).p]) { V.push(p); nd.set(pkey(...p), [u * (MC - 1), v * MR]); }
    }
    for (let i = 0; i < B2.length - 1; i++) for (let k = 0; k < 2; k++) { const a = i * 3 + k, b = a + 1, c2 = a + 3, d = c2 + 1; F.push(a, b, c2, b, d, c2); }
    m.surf(V, F, { slot: S.PLATE, crease: 70, ao: .6, skin: (x, y, z) => { const k = nd.get(pkey(x, y, z)); return k ? clothSkin(MANTLE, k[0], k[1]) : [B.CHE, 1]; }, out: (x, y) => [x, y - 1.05, 0] });
  }
}
/** The mantle's feathers for a level of detail: rows from the collar to the hem, each offset by half a feather. Feathers of a row never overlap
 *  (width .82 of the spacing: room for the cloth to gather sideways); the rows overlap like roof tiles (each feather tilts out toward its tip). Lengths vary downward from the root. */
function mantleLayout(lod) {
  const rows = lod === 0 ? 8 : lod === 1 ? 5 : 2, per = lod === 0 ? 13 : lod === 1 ? 7 : 5, out = [];
  for (let r = 0; r < rows; r++) {
    const v0 = lerp(.11, .87, r / (rows - 1)), Lb = (lod === 0 ? .13 : lod === 1 ? .22 : .3) * (1 + .25 * v0), circ = .65 * MPHI * 2 * (.2 + .2 * v0), W = circ * .94 / (per * .92) * .82;     // kept 3 % in from the cape's side edges
    for (let i = 0; i < per - (r % 2); i++) {
      const u = .03 + .94 * (i + .5 + (r % 2) * .5) / per, L = Lb * (r === rows - 1 ? 1.18 : 1) * (.88 + .24 * hash(i, r + 7)) * (u < .08 || u > .92 ? .9 : 1);
      out.push({ r, i, u, v: v0 + (L - Lb) / 2 / .9, L, W, circ, hem: r === rows - 1 });
    }
  }
  return out;
}
/** A map on the mantle for feathers: below the hem it carries on straight down; each vertex is skinned where it lies on the cloth. */
function mantleMap(m) {
  const rec = new Map();
  const map = (uu, vv, h) => { const q = mantleAt(m, clamp(uu, 0, 1), clamp(vv, 0, 1), .0038 + h); if (vv > 1) q.p[1] -= (vv - 1) * .9; rec.set(pkey(...q.p), [q.col, Math.min(q.row, MR)]); return q.p; };
  return { map, skin: (u, v) => (x, y, z) => { const k = rec.get(pkey(x, y, z)); return k ? clothSkin(MANTLE, k[0], k[1]) : clothSkin(MANTLE, u * (MC - 1), Math.min(v, 1) * MR); } };
}
const mantleFeather = (m, mm, q) => feather(m, mm.map, q.u, q.v, q.L, q.W, q.circ, .9, 0, { slot: S.PLATE, tip: S.PLATE2, bar: S.PLATE, grid: 1, curl: M_CURL, t: M_T, skirt: q.hem ? .0015 : .004, under: q.hem, skin: mm.skin(q.u, q.v), out: (x, y, z) => [x, 0, z - .035] });
/** Built in three steps (rows from the collar down) so no build step runs long; the far levels in the first. */
function mantleFeathers(m, part) {
  const mm = mantleMap(m);
  for (const q of mantleLayout(m.lod)) if ((m.lod ? 0 : Math.min(2, Math.floor(q.r * 3 / 8))) === part) mantleFeather(m, mm, q);
}

// ---------------------------------------------------------------- shoulders: three feather lames on each, a tawny edge; a harness over the plastron
const shCap = s => (u, v, h) => { const R = .086 + h, c = Math.cos(v), fl = 1 - .1 * sstep(.4, 1, v); return [s * (.2 + R * fl * Math.cos(u) * c + .004), 1.43 + R * Math.sin(v) * .96, R * 1.06 * Math.sin(u) * c]; };
function shoulders(m) {
  for (const s of [-1, 1]) {
    const cap = shCap(s), sk = armSkin(s);
    [[[-1.0, .28], [1.0, .28], [.92, .84], [.3, 1.06], [-.3, 1.06], [-.92, .84]], [[-1.1, -.12], [1.1, -.12], [1.04, .36], [0, .44], [-1.04, .36]], [[-1.14, -.52], [1.14, -.52], [1.12, -.06], [0, .02], [-1.12, -.06]]].forEach((o, i) => {
      m.plate(o, (u, v, h) => cap(u, v, h + .012 - .0035 * i), { t: .0055, bevel: .0022, slot: S.PLATE, skin: sk, crease: 50, out: () => [s, .3, 0], dome: .002, inner: 1, round: .5 });
      if (m.keep(1)) m.tube(Array.from({ length: 13 }, (_, k) => { const u = lerp(o[0][0], o[1][0], k / 12) * .97; return cap(u, o[0][1] + .03 + .04 * Math.cos(u * 1.4) * (i ? 1 : 0), .0175 - .0035 * i); }), .0021, { slot: S.ACCENT, skin: sk, sides: 4, n: 16 });
    });
  }
}

// ---------------------------------------------------------------- bandolier of darts, belt, knife
/** The bandolier's centre line, dense, on the jerkin (d: extra lift). Over the scales it rides on their tips, elsewhere on the cloth, over the belt. */
const bandOff = (a, y) => { const fy = sstep(PL_TOP(a) + .025, PL_TOP(a) - .004, y) * sstep(1.05, 1.085, y), fa = sstep(.86, .72, Math.abs(a)); return .0094 + .0137 * fy * fa + .015 * Math.exp(-(((y - 1.0) / .03) ** 2)) + .016 * sstep(1.42, 1.49, y) + .0045 * sstep(1.05, 1.45, Math.abs(a)); };
function bandPath(d = 0, per = 8) {
  const n = BAND.length, out = [];
  for (let i = 0; i < n; i++) for (let k = 0; k < per; k++) {
    const t = k / per, P0 = BAND[(i + n - 1) % n], P1 = BAND[i], P2 = BAND[(i + 1) % n], P3 = BAND[(i + 2) % n], t2 = t * t, t3 = t2 * t;
    const q = [0, 1, 2].map(c => .5 * (2 * P1[c] + (-P0[c] + P2[c]) * t + (2 * P0[c] - 5 * P1[c] + 4 * P2[c] - P3[c]) * t2 + (-P0[c] + 3 * P1[c] - 3 * P2[c] + P3[c]) * t3));
    const a = Math.atan2(q[0], -(q[2] - .004)); out.push({ a, y: q[1], p: sP(a, q[1], bandOff(a, q[1]) + d) });
  }
  return out;
}
const BAND = [[-.12, 1.47, -.07], [-.07, 1.4, -.135], [0, 1.3, -.145], [.08, 1.2, -.135], [.15, 1.06, -.105], [.17, 1.0, -.02], [.15, 1.06, .09], [.07, 1.22, .13], [-.04, 1.38, .13], [-.12, 1.47, .07], [-.15, 1.5, 0]];
function gear(m) {
  const sk = torsoSkin;
  // the bandolier rides on the plastron: pushed out of the jerkin by the scales' thickness
  const BP = bandPath(), path = BP.map(q => q.p);
  strapAlong(m, path, .036, .0048, (x, y, z) => [x, 0, z - .004], { slot: S.TEAM, skin: sk, closed: true, n: m.seg(88, 22) });
  // darts in loops on the front of the bandolier: shaft, nock (lit), fletching
  const nd = m.keep(0) ? 6 : m.keep(1) ? 3 : 0;
  for (let i = 0; i < nd; i++) {
    const t = lerp(.34, .7, i / Math.max(1, nd - 1)), j = Math.round(t * 3 * 8), q = BP[j], a = BP[j - 1].p, b = BP[j + 1].p, p = sP(q.a, q.y, bandOff(q.a, q.y) + .0024 + .0053), dir = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], dl = Math.hypot(...dir), ax = [dir[1] / dl, -dir[0] / dl, 0];
    const p0 = [p[0] - ax[0] * .042, p[1] - ax[1] * .042, p[2]], p1 = [p[0] + ax[0] * .038, p[1] + ax[1] * .038, p[2]];
    m.tube([p0, p1], .0032, { slot: S.METAL, skin: sk, sides: 6, n: 2 });
    m.ell([p1[0] + ax[0] * .004, p1[1] + ax[1] * .004, p1[2]], [.0034, .0034, .0034], { slot: S.GLOW, skin: sk, nu: 6, nv: 3 });
    if (m.keep(0)) for (const ang of [0, 2.1, 4.2]) { const ux = Math.cos(ang), uz = Math.sin(ang); m.plate([[0, 0], [.009, .004], [.009, .024], [0, .028]], (u, v, h) => [p1[0] - ax[0] * (.004 + v) + ux * (u + .003) * ax[1] * 0 + ux * (u + .003), p1[1] - ax[1] * (.004 + v) + h * 0, p1[2] + uz * (u + .003)], { t: .0008, bevel: .0003, slot: S.VISOR, skin: sk, round: 0, inner: 0 }); }
    m.revolve([[.0048, .006], [.0058, .003], [.0058, -.003], [.0048, -.006]], { sides: 8, slot: S.RUBBER, skin: sk, m: faceTo(p, ax) });
  }
  // belt with two pouches in front, a knife on the left shoulder strap, handle down
  beltRing(m, 1.0, .173, .14, { e: 2.4, w: .042, t: .006, sag: .005, cz: .004, slot: S.RUBBER, slotKeeper: S.RUBBER, slotBuckle: S.METAL, skin: B.PEL, keepers: [-1.2, -.5, .5, 1.2, Math.PI], n: 40, bw: .04, bt: .0045 });
  if (m.keep(1)) for (const a of [-.62, .62]) buildPouch(m, .05, .058, .026, T(Math.sin(a) * .19, .965, .004 - Math.cos(a) * .153, 0, Math.PI - a, 0), { slot: S.CLOTH, slotFlap: S.PLATE, slotTab: S.METAL, skin: B.PEL, flap: .36 });
  { const M = faceTo(sP(-.58, 1.31, .03), [-.45, .1, -.9], [0, 1, 0]).multiply(T(0, 0, 0, 0, 0, 0)), at = q => { const e = M.elements; return [e[0] * q[0] + e[4] * q[1] + e[8] * q[2] + e[12], e[1] * q[0] + e[5] * q[1] + e[9] * q[2] + e[13], e[2] * q[0] + e[6] * q[1] + e[10] * q[2] + e[14]]; };
    sqBlock(m, at([0, 0, -.02]), [.017, .006, .05], { p: 3, slot: S.PLATE, skin: sk, m: M.clone().setPosition(0, 0, 0), nu: 10, nv: 5 });
    if (m.keep(1)) { m.tube([at([0, .002, .03]), at([0, .002, .072])], t => .0062 - .001 * t, { slot: S.RUBBER, skin: sk, sides: 6, n: 4 }); m.box(at([0, .002, .03]), [.026, .006, .005], .0015, { slot: S.METAL, skin: sk }); m.revolve([[.0065, .002], [.0065, -.002]], { sides: 6, slot: S.METAL, skin: sk, m: T(...at([0, .002, .074])) }); } }
}

// ---------------------------------------------------------------- arms: wraps, vambraces with flight-feather fins, armband, gloves with talons
/** Radius of the forearm wraps' centre line at height y (over the sleeve, down over the glove's wrist). */
const wR = y => lerp(.047, .066, clamp((y - .868) / .237, 0, 1)) + .0112;
function arms(m) {
  for (const s of [-1, 1]) {
    const F = s < 0 ? B.FAL : B.FAR, U = s < 0 ? B.UAL : B.UAR, x = s * .2;
    const N = m.keep(0) ? 70 : 28, path = [];
    for (let i = 0; i <= N; i++) { const t = i / N, a = t * 5 * TAU * s, y = lerp(.868, 1.07, t) + .005 * Math.sin(a), R = wR(lerp(.868, 1.07, t)); path.push([x + R * Math.cos(a), y, -R * 1.04 * Math.sin(a)]); }
    strapAlong(m, path, .03, .003, (px, py, pz) => [px - x, 0, pz], { slot: S.CLOTH2, skin: (px, py) => blend2(s < 0 ? B.HAL : B.HAR, F, py, .9, .012), n: N + 1 });
    // vambrace on the outer forearm, three fins sweeping back from it
    const vb = (u, y, h) => { const R = wR(y) + .0035 + h; return [x + s * R * Math.cos(u), y, -R * 1.05 * Math.sin(u)]; };
    panel(m, vb, -1.0, 1.0, .945, 1.058, { t: .006, nu: m.seg(8, 3), nv: m.seg(5, 2), slot: S.PLATE, skin: F, out: (px, py, pz) => [px - x, 0, pz], edge: .14, round: .35, dome: .003 });
    if (m.keep(1)) for (let k = 0; k < 3; k++) { const y = .97 + k * .034, p = vb(0, y, .006); m.plate([[0, 0], [.012, -.006], [.05 - k * .008, -.024], [.012, .004]], (u, v, h) => [p[0] + s * (u * .45 + h), p[1] + v + u * .35, p[2] + u * .55], { t: .0024, bevel: .001, slot: k % 2 ? S.PLATE2 : S.PLATE, skin: F, round: 0, inner: 1, out: () => [s, 0, 0] }); }
    panel(m, (u, y, h) => { const R = .072 + h; return [x + s * R * Math.cos(u), y, -R * 1.04 * Math.sin(u)]; }, -1.05, 1.05, 1.255, 1.325, { t: .004, nu: m.seg(10, 4), nv: 2, slot: S.TEAM, skin: U, out: (px, py, pz) => [px - x, 0, pz], edge: .18, round: .5, dome: .0015 });
    buildGlove(m, s, { slot: S.RUBBER, slotKnuckle: S.PLATE, slotBack: S.PLATE, slotCuff: S.RUBBER, cuff: false });
    // talon guards: a hooked claw over each fingertip
    if (m.keep(1)) for (let i = 0; i < 4; i++) { const f = fingerPath(s, i), n = f.pts.length, tip = f.pts[n - 1], prev = f.pts[n - 2], bk = f.back[n - 1], r = FINGER_R[i]; const d = [tip[0] - prev[0], tip[1] - prev[1], tip[2] - prev[2]], dl = Math.hypot(...d) || 1;
      m.tube([[tip[0] - d[0] / dl * .006 + bk[0] * r * .8, tip[1] - d[1] / dl * .006 + bk[1] * r * .8, tip[2]], [tip[0] + d[0] / dl * .004 + bk[0] * r * .9, tip[1] + d[1] / dl * .004 + bk[1] * r * .9, tip[2]], [tip[0] + d[0] / dl * .011 - bk[0] * r * .1, tip[1] + d[1] / dl * .011 - bk[1] * r * .1, tip[2]]], t => r * .9 * (1 - .85 * t), { slot: S.ACCENT, skin: s < 0 ? B.HAL : B.HAR, sides: 4, n: 4 }); }
  }
}
// ---------------------------------------------------------------- legs: wraps on the shins, knee plates, soft boots, the dart quiver on the right thigh
function legs(m) {
  for (const s of [-1, 1]) {
    buildBoot(m, s, { slot: S.RUBBER, slotToe: S.RUBBER, slotRand: S.RUBBER, slotSole: S.RUBBER, slotMid: S.RUBBER, slotTongue: S.RUBBER, slotPanel: S.RUBBER });
    const SH = s < 0 ? B.SHL : B.SHR, TH = s < 0 ? B.THL : B.THR, x = s * .1, N = m.keep(0) ? 56 : 22, path = [];
    for (let i = 0; i <= N; i++) { const t = i / N, a = t * 4 * TAU * s, y = lerp(.2, .44, t) + .006 * Math.sin(a), R = lerp(.068, .074, t) + .01; path.push([x + R * Math.sin(a), y, .004 - R * 1.04 * Math.cos(a)]); }
    strapAlong(m, path, .036, .003, (px, py, pz) => [px - x, 0, pz - .004], { slot: S.CLOTH2, skin: SH, n: N + 1 });
    // knee: three small overlapping plates like folded feathers
    const kn = (u, y, h) => { const R = .086 + h + .008 * Math.max(0, 1 - ((y - .51) / .06) ** 2); return [x + R * Math.sin(u), y, .004 - R * 1.04 * Math.cos(u)]; }, ksk = (px, py) => blend2(SH, TH, py, .515, .04);
    for (let k = 0; k < (m.keep(1) ? 3 : 1); k++) panel(m, kn, -.8 + k * .08, .8 - k * .08, .46 + k * .04, .53 + k * .04, { t: .006 + .002 * k, nu: m.seg(7, 3), nv: 2, slot: k % 2 ? S.PLATE2 : S.PLATE, skin: ksk, out: (px, py, pz) => [px - x, 0, pz], edge: .15, round: .6, dome: .003 });
  }
  // dart quiver strapped to the front-outer right thigh: carbon tube, lid ring, straps, darts with lit nocks and fletching
  const TH = B.THR, M = T(.1 + .116, .76, -.05, .1, .55, -.08), at = q => { const e = M.elements; return [e[0] * q[0] + e[4] * q[1] + e[8] * q[2] + e[12], e[1] * q[0] + e[5] * q[1] + e[9] * q[2] + e[13], e[2] * q[0] + e[6] * q[1] + e[10] * q[2] + e[14]]; };
  m.revolve([[.0002, -.13], [.022, -.13], [.027, -.122], [.028, .06], [.03, .1], [.031, .11], [.027, .113]], { sides: m.seg(14, 7), slot: S.PLATE, skin: TH, m: M, crease: 40, capB: false });
  if (m.keep(1)) { m.revolve([[.0315, .104], [.034, .1], [.034, .09], [.0315, .086]], { sides: 14, slot: S.METAL, skin: TH, m: M, crease: 50 });
    for (const y of [.665, .84]) m.revolve([[.1035, .009], [.1065, .006], [.1065, -.006], [.1035, -.009]], { sides: m.seg(16, 8), slot: S.RUBBER, skin: TH, m: T(.1, y, .004, 0, 0, 0, 1, 1, 1.04), crease: 50 });
    for (let i = 0; i < (m.keep(0) ? 6 : 3); i++) { const a = i / 6 * TAU, r = .014, b = at([Math.cos(a) * r, .1, Math.sin(a) * r]), t = at([Math.cos(a) * r * 1.1, .15 + .01 * (i % 2), Math.sin(a) * r * 1.1]);
      m.tube([b, t], .0026, { slot: S.METAL, skin: TH, sides: 5, n: 2 }); m.ell(t, [.0034, .0034, .0034], { slot: S.GLOW, skin: TH, nu: 6, nv: 3 });
      if (m.keep(0)) for (const ang of [0, 2.1, 4.2]) { const d = at([Math.cos(a) * r * 1.1 + Math.cos(ang) * .007, .132 + .01 * (i % 2), Math.sin(a) * r * 1.1 + Math.sin(ang) * .007]); m.tube([[lerp(t[0], d[0], .3), t[1] - .006, lerp(t[2], d[2], .3)], [d[0], d[1] - .012, d[2]]], .0024, { slot: S.VISOR, skin: TH, sides: 3, n: 2, flat: .25 }); } } }
}

// ---------------------------------------------------------------- close range: stitches, rivets, the plastron's pins, boot and glove details
function detail(m) {
  for (const s of [-1, 1]) buildBootDetail(m, s, { slotLace: S.CLOTH2 });     // no kit glove detail: its cuff and finger seams run under the talons
  // bandolier: stitches down both edges
  const path = bandPath(.0024 + .0002, 6).map(q => q.p);
  stitchLine(m, [...path, path[0]], { skin: torsoSkin, n: 160, slot: S.CLOTH2 });
  // mask: screws round the chin guard, the facial discs' rims pinned
  for (let i = 0; i < 6; i++) { const lon = lerp(-.62, .62, i / 5), [q, d] = mapAt(hp, lon, -.44 - .12 * (lon / .7) ** 2 - .03, .0105); screw(m, q, d, { r: .0024, h: .0012, skin: H }); }
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const th = lerp(s > 0 ? -1.3 : Math.PI - .9, s > 0 ? .9 : Math.PI + 1.3, i / 4), [lon, lat] = discLL(s, .86, th); screw(m, hp(lon, lat, discH(.86, th, 0) + .0005), outHead(...hp(lon, lat, 0)), { r: .0018, h: .001, skin: H }); }
  // vambrace rivets, quiver straps' buckles
  for (const s of [-1, 1]) for (const y of [.955, 1.048]) for (const u of [-.7, .7]) { const R = wR(y) + .0095; screw(m, [s * .2 + s * R * Math.cos(u), y, -R * 1.05 * Math.sin(u)], [s * Math.cos(u), 0, -Math.sin(u)], { r: .0024, h: .0012, skin: s < 0 ? B.FAL : B.FAR }); }
  for (const y of [.665, .84]) buckleAt(m, [.1 + .109, y, .004], [1, 0, 0], { up: [0, 0, 1], w: .014, d: .012, t: .0024, skin: B.THR, slot: S.METAL });
}
function detailFeathers(m, part) {
  // the quill on every plastron scale (the mantle feathers carry their shaft as a dark streak in their own surface)
  if (part === 1) for (const q of plastronLayout(0)) {
    const mp = featherMap(sMap, q.u, q.v, q.L, q.W, .15, 1, PL.lift, PL.curl, PL.t, .0012, PL.ridge, PL.dome), h = PL.t + F_GAP + F_TIP + .0003;
    m.tube([-.05, .15, .38].map(y => mp(q.u, q.v + y * q.L, h)), t => .0006 * (1 - .5 * t), { slot: S.METAL, sides: 3, n: 4, skin: torsoSkin });
  }
  // wraps: a pin on each forearm and shin
  for (const s of [-1, 1]) { screw(m, [s * .2 + s * .066, 1.118, .0], [s, 0, 0], { r: .003, h: .0016, skin: s < 0 ? B.FAL : B.FAR }); screw(m, [s * .1 + s * .078, .44, .004], [s, 0, 0], { r: .003, h: .0016, skin: s < 0 ? B.SHL : B.SHR }); }
}
const DETAIL_PARTS = [detail, m => detailFeathers(m, 1)];

// ---------------------------------------------------------------- assembly
const PARTS = [
  m => buildSuit(m, { slot: S.CLOTH, slotLegs: S.CLOTH, folds: .4, blouse: false }),     // straight into the boots: the wraps cover the shins
  legs, jerkin, cowl, shoulders, gear, arms, mask, mantle, m => mantleFeathers(m, 0), m => mantleFeathers(m, 1), m => mantleFeathers(m, 2),
];
const SET = defineOutfitSet(OUTFIT_SETS, PARTS, DETAIL_PARTS, MANTLE, ['suit', 'legs', 'jerkin', 'cowl', 'shoulders', 'gear', 'arms', 'mask', 'mantle', 'feathers', 'feathers', 'feathers']);
export const { outfitById, prepareOutfits, outfitTriangles, outfitDetailTriangles, outfitPartStats } = SET;
/** Build steps for the test tools (interpenetration check): the same lists the set is built from. */
export const TOOLING = { parts: PARTS, detailParts: DETAIL_PARTS, names: ['suit', 'legs', 'jerkin', 'cowl', 'shoulders', 'gear', 'arms', 'mask', 'mantle', 'feathers', 'feathers', 'feathers'] };

// ---------------------------------------------------------------- the lenses watch: a slow 6 s swell, a blink every 7 s (twice every third time)
export const gaze = t => { const sw = .82 + .18 * (.5 + .5 * Math.sin(t * TAU / 6)), c = t % 21, b = Math.min(1, Math.abs((c % 7) - 6.75) / .09), b2 = c > 13.9 && c < 14.3 ? Math.min(1, Math.abs(c - 14.12) / .09) : 1; return sw * (.08 + .92 * Math.min(b, b2)); };
const lit = breathingLight(SET, t => ({ [S.GLOW]: gaze(t) }), 'grand-duc');
/** The mantle stays outside the jerkin, the bandolier and the belt (bind space of the chest). */
const offBack = p => { if (p[1] < .88 || p[1] > 1.5 || p[2] < 0) return false; const r = stAt(Math.min(1.45, Math.max(.96, p[1]))), lim = Math.max(r[3] + .03, p[1] > .93 && p[1] < 1.07 ? .178 : 0), k = Math.max(0, 1 - (p[0] / (r[1] + .03)) ** 2); if (k <= 0) return false; const zmin = .004 + lim * Math.sqrt(k); if (p[2] >= zmin) return false; p[2] = zmin; return true; };
const HIPS = offHips(.215, .185, .86, 1.09);       // belt, pouches and quiver
const stY = y => stAt(Math.min(1.45, Math.max(.96, y))), keepFront = p => keepBehind(p, y => y > .98 ? stY(y)[1] + .1 : .22, y => stY(y)[3]);
export function attachOutfit(soldier, id, opts = {}) { const inst = lit(soldier, id, opts); return inst ? guardCloth(guardCloth(inst, soldier, B.CHE, p => { const a = keepFront(p), b = offBack(p); return a || b; }), soldier, B.PEL, HIPS) : inst; }

// ---------------------------------------------------------------- first person: linen-wrapped forearms; carbon feathers and a lit wrist lens on the hands
function sleevePainter(pal) {
  const cl = srgb(pal.cloth), wr = srgb(pal.cloth2), pa = srgb((pal.pattern && pal.pattern.b) ?? pal.plate), n1 = tileNoise(3, 12), n2 = tileNoise(17, 64), tmp = [0, 0, 0];
  return (u, v, out) => {
    const band = ((u * 2 - v * 9) % 1 + 1) % 1;
    if (v < .62 && band < .74) { const e = Math.min(band, .74 - band), k = (e < .025 ? .66 : 1) * (.82 + .25 * n2(u * 2, v * 3)) * (band > .66 ? .78 : 1); setc(out, wr, k); return; }
    const blot = n1(u, v) > .55 ? 1 : 0; mixc(cl, pa, blot * .7, tmp); setc(out, tmp, .86 + .2 * n2(u, v));
  };
}
function handKit(pal) {
  return (m, s) => {
    knuckleGuard(m, (u, v, h) => [u * .045, .064 + v * .024 - .006 * u * u, -.0168 - h], [-.65, -.22, .22, .65], { slot: S.PLATE, skin: 0, out: () => [0, 0, -1], t: .003, bump: .003, nu: 26 });
    // three carbon feathers layered on the back of the hand, pointing to the knuckles
    for (let k = 0; k < 3; k++) { const x0 = (k - 1) * .022; m.plate(FEATHER.map(([x, y]) => [x0 + x * .02, .03 + y * .05]), planeMap([0, 0, -.0172 - .0012 * (2 - Math.abs(k - 1))], [1, 0, 0], [0, 1, 0], -1), { t: .0028, bevel: .0012, slot: k === 1 ? S.PLATE2 : S.PLATE, skin: 0, inner: 1, round: 0, dome: .0012 }); }
    // wrist: linen wraps, a cuff with a lit lens on the back (it blinks with the mask's)
    m.revolve([[.041, .004], [.045, -.008], [.05, -.03], [.0525, -.05], [.05, -.054]], { sides: 22, slot: S.RUBBER, skin: 0, m: T(0, 0, .002, 0, 0, 0, 1, 1, .74), crease: 55, capA: false });
    const N = 40, path = []; for (let i = 0; i <= N; i++) { const t = i / N, a = t * 2.6 * TAU * s, R = .0455 + .0015 * Math.sin(a * 2); path.push([R * Math.cos(a), lerp(.002, -.046, t) + .004 * Math.sin(a), R * .75 * Math.sin(a)]); }
    strapAlong(m, path, .013, .0026, (x, y, z) => [x, 0, z / .75], { slot: S.CLOTH2, skin: 0, n: N + 1 });
    const M = faceTo([s * .006, -.03, -.0395], [0, .2, -1], [0, 1, 0]);
    m.revolve([[.0002, .006], [.0085, .006], [.0105, .0035], [.011, -.002]], { sides: 18, slot: S.METAL, skin: 0, m: M, crease: 45 });
    m.ell([0, .0062, 0], [.0074, .0028, .0074], { slot: S.GLOW, skin: 0, nu: 14, nv: 4, m: M, v0: 0, v1: .5, capB: true });
    for (let k = 0; k < 2; k++) m.plate([[0, 0], [.01, -.004], [.034 - k * .008, -.018], [.01, .004]], (u, v, h) => [-s * (.048 + h) - s * u * .2, -.02 - .012 * k + v + u * .3, -.005 + u * .4], { t: .002, bevel: .0008, slot: k ? S.PLATE2 : S.PLATE, skin: 0, round: 0, inner: 1, out: () => [-s, 0, 0] });
    void pal;
  };
}
/** First-person sleeves and gloves of a colourway. */
export function fpArms(id) { const def = SET.outfitById(id); return def ? prestigeArms(def.id, def.palette, { paint: sleevePainter(def.palette), kit: handKit(def.palette), wave: gaze, glow: 1.5 }) : null; }
void legSkin; void armSkin; void frameMap; void HEAD_C; void hash;
