// outfit-cristal.js — FRONT ZÉRO: CRISTAL, a Prestige outfit (the tier above Légendaire, sold for Éclats). Original design: a quartz knight.
// A dark body suit and a fitted padded vest under an obsidian cuirass, pauldrons, couters, bracers, cuisses, knee cops and greaves; on them, cut
// quartz: each crystal is a faceted gem (girdle, upper-girdle, kite and star facets round a table) set in a silver bezel on an obsidian setting.
// The translucency is faked without any transparent material: the deep facets and the girdle carry the inner light, the light facets the
// reflections. Small clusters of quartz points grow at the joints (shoulders, elbows, knees, the back of the hands, the shoulder blades), each
// rigid on one bone; a closed obsidian helm with a faceted crystal visor and a coronet of quartz points lying along the shell (within the helmet
// rule: 2.5 cm over the skull at most). No insignia, no text, no real brand. No cloth rig.
// [v2] Real 3D quartz: every point is a six-sided prism whose edges are cut by narrow lit facets (the bright edges); tall spires on the
// pauldrons, swept shards along the bracers and the greaves, a great double-terminated crystal lying on the sternum; a taller, lit coronet
// with a brow jewel; silver filigree scrolls on the dark plates; a quilted gambeson on the thighs and upper arms; midnight plates with a sheen.
// Animated light: the inner light pulses slowly (3.4 s) in the girdles and cores, the deep facets follow half a beat later (one colour per
// material and per lit slot, written at most every 33 ms; no new program, no light, no allocation per frame).
// Rigid pieces over joints (pauldrons, couters, knee cops, the clusters) are skinned to one bone each: they never shear, never shrink.
// Public: OUTFIT_SETS, outfitById, prepareOutfits(yieldFn), attachOutfit(soldier, id, {team, lod}), fpArms(id), outfitTriangles, outfitPartStats.
import * as THREE from 'three';
import { BONE as B, SLOT as S, T, lerp, clamp, sstep, blend2, torsoSkin, legSkin, legAnat, armAnat, ARM_ROWS, armCx, legJoin, buildSuit, buildGlove, buildBoot, buildBootDetail, buildGloveDetail, mapAt, faceTo, screw, stitchLine, panel, strapAlong, defineOutfitSet, Mesher, knuckleGuard, planeMap, headSurf, HEAD_SHAPES, noseRelief } from './outfit-kit.js?v=rc10.11';
import { outHead, ringPt, hash, breathingLight, prestigeArms, srgb, mixc, setc, tileNoise } from './outfit-prestige-lib.js?v=rc10.11';

const TAU = Math.PI * 2;
const LANGS = ['fr', 'en', 'es', 'de', 'pt', 'it'];
const lang = () => { try { return (typeof document !== 'undefined' && document.documentElement && document.documentElement.lang) || 'fr'; } catch { return 'fr'; } };
const pick = a => a[Math.max(0, LANGS.indexOf(lang()))] || a[0];
/** Names in fr, en, es, de, pt, it. The shop and the wardrobe print "<name> <colorway>": both follow the game's language. */
export const NAMES = ['CRISTAL', 'CRYSTAL', 'CRISTAL', 'KRISTALL', 'CRISTAL', 'CRISTALLO'];
/** Éclats, set from the measured detail (same Éclats per unit of detail as ÉCLIPSE): the same for every colourway of the set. */
export const PRICE = 3300;       // detail index 1.66 x ÉCLIPSE (2 000) at v1, kept (the owner decides; the shop caps Prestige at 2 000); v2 measures 1.93

// cloth = the body suit, cloth2 = the padded vest and stitching, plate = obsidian (settings, cuirass, helm), plate2 = light quartz facets,
// rubber = gloves and soles, metal = silver (bezels, filigree, the coronet), accent = deep quartz facets (lit from inside), glow = girdles,
// cores and the table rims (the inner light), visor = the black glass of the helm, team = inlays along the obsidian's edges (the side's colour in team modes)
const PBR = { cloth: [.86, 0, 0, .8], cloth2: [.88, 0, 0, .75], plate: [.2, .62, 0, 0], plate2: [.06, .34, .24, 0], rubber: [.7, 0, 0, .12], metal: [.24, .95, 0, 0], accent: [.08, .2, .85, 0], glow: [.25, 0, 2.4, 0], visor: [.05, .7, .02, 0], team: [.4, .2, .3, 0] };
const CW = (id, names, pal) => ({ id, setId: 'cristal', get name() { return pick(NAMES); }, get colorway() { return pick(names); }, names: NAMES, colorways: names, rarity: 'prestige', price: { eclats: PRICE }, palette: { pbr: PBR, ...pal } });
export const OUTFIT_SETS = [
  CW('cristal-quartz', ['Quartz clair', 'Clear Quartz', 'Cuarzo claro', 'Klarer Quarz', 'Quartzo claro', 'Quarzo chiaro'],
    { cloth: 0x161a24, cloth2: 0x283146, plate: 0x1f2c48, plate2: 0x9ad8ea, rubber: 0x10131a, metal: 0xd2d9e2, accent: 0x168fb4, glow: 0x7af0ff, visor: 0x0b1220, team: 0x45c8e0, rim: 0x7cc0dc, lift: .036, fpGlove: 0x161a24,
      pattern: { type: 1, scale: 18, strength: .3, a: 0x2c3954, b: 0x111827 } }),
  CW('cristal-amethyste', ['Améthyste', 'Amethyst', 'Amatista', 'Amethyst', 'Ametista', 'Ametista'],
    { cloth: 0x1a1622, cloth2: 0x30273f, plate: 0x2b2046, plate2: 0xc8aaf0, rubber: 0x120f18, metal: 0xd8d0e4, accent: 0x6a2ac0, glow: 0xdba4ff, visor: 0x120c1c, team: 0xa266e8, rim: 0xa886d8, lift: .036, fpGlove: 0x1a1522,
      pattern: { type: 1, scale: 18, strength: .3, a: 0x372b4e, b: 0x150f1e } }),
  CW('cristal-fume', ['Quartz fumé', 'Smoky Quartz', 'Cuarzo ahumado', 'Rauchquarz', 'Quartzo fumê', 'Quarzo affumicato'],
    { cloth: 0x1e1a16, cloth2: 0x352c23, plate: 0x36281c, plate2: 0xb09272, rubber: 0x14110e, metal: 0xdec294, accent: 0x8f4a14, glow: 0xffb85e, visor: 0x140f0a, team: 0xe0903c, rim: 0xc89e64, lift: .036, fpGlove: 0x1e1915,
      pattern: { type: 1, scale: 18, strength: .28, a: 0x403228, b: 0x17120e } }),
];

const fnOf = x => (typeof x === 'function' ? x : () => x);
const xf = (M, q) => { const e = M.elements; return [e[0] * q[0] + e[4] * q[1] + e[8] * q[2] + e[12], e[1] * q[0] + e[5] * q[1] + e[9] * q[2] + e[13], e[2] * q[0] + e[6] * q[1] + e[10] * q[2] + e[14]]; };

// ---------------------------------------------------------------- the gem: a cut crystal on a surface, in its bezel, on its setting
/** A faceted crystal laid on map(u, v, h) (h outward): outline [[u, v], ...] (convex), a girdle g high, a crown H high to its table.
 *  Facets: upper girdle (deep), kites (light), stars (deep), the table (light); the girdle and the table's rim carry the inner light.
 *  o: skin, g, H, table (share of the outline the table keeps), base (height of the setting's face), setting (false: none), bezel (false: none),
 *  grow (the setting's margin, share of the outline). */
/** The gems and framed plates of the LOD0 build (filled once, by the first LOD0 build): the close-range claws, studs and filigree sit on them. */
const GEMS = [], FRAMES = []; let regDone = false;
function gem(m, outline, map, o = {}) {
  const n = outline.length, skin = o.skin, dp = o.deep ?? 1.35, g = (o.g ?? .0035) * (1 + (dp - 1) * .6), Hc = (o.H ?? .007) * dp, tk = o.table ?? .44, b = o.base ?? 0, far = !m.keep(1);
  if (m.lod === 0 && !regDone && o.claws !== false) GEMS.push({ outline, map, skin, b, g, Hc });
  let cu = 0, cv = 0; for (const p of outline) { cu += p[0]; cv += p[1]; } cu /= n; cv /= n;
  const at = (k, s, h, mid = false) => { const p = outline[k % n], q = outline[(k + 1) % n], x = mid ? (p[0] + q[0]) / 2 : p[0], y = mid ? (p[1] + q[1]) / 2 : p[1]; return map(cu + (x - cu) * s, cv + (y - cv) * s, b + h); };
  const c0 = map(cu, cv, b), c1 = map(cu, cv, b + .01), dir = [c1[0] - c0[0], c1[1] - c0[1], c1[2] - c0[2]], out = () => dir;
  if (o.setting !== false) { const gr = 1 + (o.grow ?? .16); m.plate(outline.map(p => [cu + (p[0] - cu) * gr, cv + (p[1] - cv) * gr]), (u, v, h) => map(u, v, h + b - .0026), { t: .0026, bevel: .001, slot: S.PLATE, skin, out, inner: 1, round: far ? 0 : .5, skirt: .0008, crease: 40 }); }
  const tri = (slot, list) => { const V = [], F = []; for (const t of list) { const i = V.length; V.push(...t); F.push(i, i + 1, i + 2); } m.surf(V, F, { slot, skin, crease: 8, out, noEdge: true }); };
  if (far) { const top = [], side = []; for (let k = 0; k < n; k++) { side.push([at(k, 1, -.0007), at(k + 1, 1, -.0007), at(k + 1, tk, g + Hc)], [at(k, 1, -.0007), at(k + 1, tk, g + Hc), at(k, tk, g + Hc)]); top.push([c0.map((v, i) => v + dir[i] * (g + Hc) * 100), at(k, tk, g + Hc), at(k + 1, tk, g + Hc)]); } tri(S.ACCENT, side); tri(S.PLATE2, top); return; }
  // girdle: a vertical band, seated in the setting
  { const V = [], F = []; for (let k = 0; k < n; k++) V.push(at(k, 1, -.0009), at(k, 1, g)); for (let k = 0; k < n; k++) { const a = 2 * k, c = 2 * ((k + 1) % n); F.push(a, c, a + 1, c, c + 1, a + 1); } m.surf(V, F, { slot: S.GLOW, skin, crease: 30, out: (x, y, z) => { const q = map(cu, cv, b + g * .5); return [x - q[0], y - q[1], z - q[2]]; }, noEdge: true }); }
  const R0 = k => at(k, 1, g), R1 = k => at(k, .76, g + Hc * .52, true), TT = k => at(k, tk, g + Hc), up = [], kite = [], star = [], table = [], tc = c0.map((v, i) => v + dir[i] * (g + Hc) * 100);
  for (let k = 0; k < n; k++) {
    up.push([R0(k), R0(k + 1), R1(k)]);
    kite.push([R0(k + 1), R1(k + 1), TT(k + 1)], [R0(k + 1), TT(k + 1), R1(k)]);
    star.push([R1(k), TT(k + 1), TT(k)]);
    table.push([tc, TT(k), TT(k + 1)]);
  }
  tri(S.ACCENT, up); tri(S.PLATE2, kite); tri(S.ACCENT, star); tri(S.PLATE2, table);
  // the table's rim lit, the silver bezel round the girdle's foot
  if (m.keep(0)) { const pts = []; for (let k = 0; k <= n; k++) pts.push(at(k, tk * .985, g + Hc + .0004)); m.tube(pts, .0007, { slot: S.GLOW, skin, sides: 3, n: n * 2 + 2, cap: false, tension: 0, crease: 80 }); }
  if (o.bezel !== false) { const pts = []; for (let k = 0; k <= n; k++) pts.push(at(k, 1.035, .0006)); m.tube(pts, .0016, { slot: S.METAL, skin, sides: m.keep(0) ? 5 : 3, n: n * 3 + 2, cap: false, tension: .2, crease: 70 }); }
}
/** [v2] The ring of a crystal's section at c (frame U, W): six corners at ph + k * 60 deg, each cut by a narrow chamfer (12 points) when ch. */
const CH = .16;
function xring(c, U, W, rr, ph, ch) {
  const out = [];
  for (let k = 0; k < 6; k++) for (const e of ch ? [-ch, ch] : [0]) { const a = ph + k / 6 * TAU + e, q = rr * Math.cos(Math.PI / 6) / Math.cos(Math.PI / 6 - Math.abs(e)), cs = Math.cos(a), sn = Math.sin(a); out.push([c[0] + (U.x * cs + W.x * sn) * q, c[1] + (U.y * cs + W.y * sn) * q, c[2] + (U.z * cs + W.z * sn) * q]); }
  return out;
}
/** Faces of a crystal: bands between rings (and fans to an apex); chamfers lit (glow), the wide faces alternating light and deep, the tips deep and lit. */
function xfaces(m, rings, apexes, skin, out, chamfered) {
  const L = { [S.PLATE2]: [], [S.ACCENT]: [], [S.GLOW]: [] }, n = rings[0].length, kind = i => (chamfered ? (i % 2 === 0 ? -1 : ((i - 1) / 2) & 1) : i & 1);
  for (let r = 0; r < rings.length - 1; r++) { const A = rings[r], Bq = rings[r + 1]; for (let i = 0; i < n; i++) { const j = (i + 1) % n, k = kind(i), sl = k < 0 ? S.GLOW : k ? S.ACCENT : S.PLATE2; L[sl].push(A[i], A[j], Bq[j], A[i], Bq[j], Bq[i]); } }
  const tips = { [S.ACCENT]: [], [S.GLOW]: [] }, far = !m.keep(1);
  for (const [R, apex, rev] of apexes) for (let i = 0; i < n; i++) { const j = (i + 1) % n, k = kind(i), sl = far ? S.ACCENT : k < 0 || k ? S.GLOW : S.ACCENT; if (rev) tips[sl].push(R[j], R[i], apex); else tips[sl].push(R[i], R[j], apex); }
  const put = (slot, pts) => { if (pts.length) m.surf(pts, pts.map((_, i) => i), { slot, skin, crease: 8, out, noEdge: true }); };
  for (const sl of [S.PLATE2, S.ACCENT, S.GLOW]) put(sl, L[sl]);
  for (const sl of [S.ACCENT, S.GLOW]) put(sl, tips[sl]);
}
/** A quartz point: a six-sided prism from p along d, its edges cut by lit chamfers (not far away), a six-faced tip (deep and lit). */
function qpoint(m, p, d, len, r, skin, seed = 0) {
  const D = new THREE.Vector3(...d).normalize(), U = new THREE.Vector3(D.y, D.z, D.x).cross(D).normalize(), W = new THREE.Vector3().crossVectors(D, U), ph = hash(seed, 3) * TAU, ch = m.keep(1) ? CH : 0;
  const at = t => [p[0] + D.x * t, p[1] + D.y * t, p[2] + D.z * t], r0 = xring(p, U, W, r, ph, ch), r1 = xring(at(len * .72), U, W, r * .92, ph, ch), tip = at(len);
  const out = (x, y, z) => { const t = clamp((x - p[0]) * D.x + (y - p[1]) * D.y + (z - p[2]) * D.z, 0, len); return [x - p[0] - D.x * t, y - p[1] - D.y * t, z - p[2] - D.z * t]; };
  xfaces(m, [r0, r1], [[r1, tip, false]], skin, out, !!ch);
}
/** [v2] A double-terminated quartz lying from A to Bp on a surface of normal nrm, its axis lifted by lift x r (the rest sunk in): a ridge on top. */
function prism(m, A, Bp, nrm, r, skin, lift = .4) {
  const ax = new THREE.Vector3(Bp[0] - A[0], Bp[1] - A[1], Bp[2] - A[2]), L = ax.length(), D = ax.normalize(), U = new THREE.Vector3(...nrm), ch = m.keep(1) ? CH : 0;
  U.addScaledVector(D, -U.dot(D)).normalize(); const W = new THREE.Vector3().crossVectors(D, U);
  const at = (t, l) => [A[0] + D.x * t + U.x * l, A[1] + D.y * t + U.y * l, A[2] + D.z * t + U.z * l], ra = xring(at(L * .22, r * lift), U, W, r, 0, ch), rb = xring(at(L * .78, r * lift), U, W, r, 0, ch);
  const out = (x, y, z) => { const c = at(clamp((x - A[0]) * D.x + (y - A[1]) * D.y + (z - A[2]) * D.z, 0, L), r * lift); return [x - c[0], y - c[1], z - c[2]]; };
  xfaces(m, [ra, rb], [[ra, at(0, r * lift * .5), true], [rb, at(L, r * lift * .5), false]], skin, out, !!ch);
}
/** A cluster of quartz points on an obsidian base at p, growing along n: lens / radii / tilts per point. Rigid on one bone (skin). */
function cluster(m, p, n, skin, pts, seed = 0, baseR = .012) {
  const N = new THREE.Vector3(...n).normalize(), U = new THREE.Vector3(N.y, N.z, N.x).cross(N).normalize(), W = new THREE.Vector3().crossVectors(N, U);
  m.ell([0, 0, 0], [baseR, baseR, baseR], { slot: S.PLATE, skin, nu: m.keep(0) ? 10 : 6, nv: 4, m: faceTo([0, 0, 0], n).multiply(T(0, 0, 0, 0, 0, 0, 1, .45, 1)).setPosition(p[0], p[1], p[2]) });
  if (!m.keep(1) && pts.length > 2) pts = pts.slice(0, 2);
  pts.forEach(([len, r, tilt, az], i) => { const a = az + hash(seed, i) * .3, d = [N.x * Math.cos(tilt) + (U.x * Math.cos(a) + W.x * Math.sin(a)) * Math.sin(tilt), N.y * Math.cos(tilt) + (U.y * Math.cos(a) + W.y * Math.sin(a)) * Math.sin(tilt), N.z * Math.cos(tilt) + (U.z * Math.cos(a) + W.z * Math.sin(a)) * Math.sin(tilt)], off = baseR * .45 * Math.sin(tilt), q = [p[0] + (U.x * Math.cos(a) + W.x * Math.sin(a)) * off - N.x * .002, p[1] + (U.y * Math.cos(a) + W.y * Math.sin(a)) * off - N.y * .002, p[2] + (U.z * Math.cos(a) + W.z * Math.sin(a)) * off - N.z * .002]; qpoint(m, q, d, len, r, skin, seed * 7 + i); });
}

// ---------------------------------------------------------------- the torso: padded vest [y, rx, rz front, rz back], the obsidian cuirass
const GT = [[.96, .168, .13, .126], [1.0, .166, .128, .124], [1.06, .17, .13, .126], [1.14, .176, .134, .129], [1.22, .188, .14, .134], [1.3, .198, .146, .138], [1.37, .2, .144, .136], [1.42, .186, .132, .126], [1.455, .156, .114, .108], [1.48, .124, .096, .092], [1.505, .1, .084, .082]];
const gtAt = y => { if (y <= GT[0][0]) return GT[0]; for (let i = 0; i < GT.length - 1; i++) { const a = GT[i], b = GT[i + 1]; if (y <= b[0]) { const t = (y - a[0]) / (b[0] - a[0]); return a.map((v, k) => lerp(v, b[k], t)); } } return GT[GT.length - 1]; };
const vP = (a, y, off = 0) => { const r = gtAt(y); return ringPt(a, y, r[1] + off, r[2] + off, r[3] + off, .004); };
const vMap = (u, v, h) => vP(u, v, h);
const flat = (x, y, z) => [x, 0, z - .004];
const CU = { h: .0032, t: .0055 };       // the cuirass: over the vest's padding, its thickness
const FB = .0024;       // the silver backing under each dark plate (its rim shows 3 mm round it)
const CUT = CU.h + FB - .0007 + CU.t;       // the cuirass's face
/** A dark plate on map(u, v, h) over [u0, u1] x [lo, hi] on a silver backing 3 mm wider (mu, mv: metres per unit of u, v). The plate's face is at
 *  h0 + FB - 0.7 mm + t (+ dome). o: skin, out, nu, nv, t, dome, round, h0, mu, mv. */
function framed(m, map, u0, u1, lo, hi, o = {}) {
  const L = typeof lo === 'function' ? lo : () => lo, Hf = typeof hi === 'function' ? hi : () => hi, e = .003, mu = o.mu ?? 1, mv = o.mv ?? 1, h0 = o.h0 ?? CU.h, t = o.t ?? CU.t;
  if (m.lod === 0 && !regDone) FRAMES.push({ map, u0, u1, L, Hf, mu, mv, e, h0, skin: o.skin });
  if (m.keep(1)) panel(m, (u, v, h) => map(u, v, h + h0), u0 - e / mu, u1 + e / mu, u => L(u) - e / mv, u => Hf(u) + e / mv, { t: FB, nu: o.nu, nv: o.nv, slot: S.METAL, skin: o.skin, out: o.out, edge: .25, round: o.round ?? .35, skirt: .0008, crease: 44 });
  panel(m, (u, v, h) => map(u, v, h + h0 + (m.keep(1) ? FB - .0007 : 0)), u0, u1, lo, hi, { t, nu: o.nu, nv: o.nv, slot: S.PLATE, skin: o.skin, out: o.out, edge: .07, round: o.round ?? .35, dome: o.dome ?? .003, skirt: .0008, crease: 34 });
}
function vest(m) {
  const n = m.lod === 0 ? 80 : m.seg(40, 12), ys = [];
  for (let y = .96; y < 1.497; y += m.lod === 0 ? .016 : m.lod === 1 ? .07 : .135) ys.push(y); ys.push(1.505);
  const q = (a, j) => (m.lod === 0 && j > 0 && j < ys.length - 1 ? .0011 * (Math.sin(a * 22 + j * 1.7) > 0 ? 1 : -.4) + .0011 * (j % 2 ? 1 : -.3) : 0);
  m.grid(n, ys.length - 1, (u, v) => { const j = Math.round(v * (ys.length - 1)), a = u * TAU - Math.PI; return vP(a, ys[j], q(a, j)); }, { wrapU: true, slot: S.CLOTH2, skin: torsoSkin, crease: m.lod === 0 ? 60 : 180, out: flat, ao: (x, y) => .7 + .3 * sstep(.98, 1.12, y) });
}
const FRONT = { u: 1.08, hi: u => 1.44 - .06 * u * u };
const BACK = { u: 1.05, lo: u => 1.12 + .02 * (u - Math.PI) ** 2, hi: u => 1.445 - .05 * (u - Math.PI) ** 2 };
/** The outline of a gem in (u, v) on the vest: a hexagon of half-width w (rad) and half-height h (m), pointed top and bottom. */
const hexUV = (cu, cv, w, h, k = .55) => [[cu, cv - h], [cu + w, cv - h * k], [cu + w, cv + h * k], [cu, cv + h], [cu - w, cv + h * k], [cu - w, cv - h * k]];
/** [v2] Silver filigree on a plate of map (u, v, h): path [[u, v], ...]; its face is at h0 + dome x sin(pi aa) sin(pi bb) over [u0, u1] x [lo, hi]. */
function filigree(m, map, R, path, o = {}) {
  const r = o.r ?? .0011, pts = path.map(([u, v]) => { const lo = fnOf(R.lo)(u), hi = fnOf(R.hi)(u), aa = clamp((u - R.u0) / (R.u1 - R.u0), 0, 1), bb = clamp((v - lo) / (hi - lo), 0, 1); return map(u, v, R.h + R.dome * Math.sin(Math.PI * aa) * Math.sin(Math.PI * bb) + r * .55); });
  m.tube(pts, r, { slot: S.METAL, skin: o.skin, sides: m.keep(0) ? 4 : 3, n: o.n ?? Math.max(8, pts.length * 2), cap: true, crease: 70 });
}
/** A scroll: a sweep from a to b (sag in v), ending in a curl of radius c turning dir (+1 / -1); mu, mv: metres per unit of u, v. */
function scroll(a, b, c, dir = 1, mu = 1, mv = 1, sag = .006) {
  const pts = []; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t) + sag / mv * Math.sin(Math.PI * t)]); }
  const du = b[0] - a[0], dv = b[1] - a[1], l = Math.hypot(du * mu, dv * mv) || 1, tu = du * mu / l, tv = dv * mv / l, nu = -tv * dir, nv = tu * dir, cu = b[0] + nu * c / mu, cv = b[1] + nv * c / mv, a0 = Math.atan2(-nv, -nu);
  for (let i = 1; i <= 9; i++) { const t = i / 9, ang = a0 + dir * t * Math.PI * 1.6, rr = c * (1 - .55 * t); pts.push([cu + Math.cos(ang) * rr / mu, cv + Math.sin(ang) * rr / mv]); }
  return pts;
}
function cuirass(m) {
  // breast and back plates, dark on silver, two abdominal lames; a team inlay along the breast's lower edge
  framed(m, vMap, -FRONT.u, FRONT.u, u => 1.205 + .02 * u * u, FRONT.hi, { skin: torsoSkin, out: flat, nu: m.seg(22, 6), nv: m.seg(12, 4), dome: .004, mu: .17 });
  for (const [lo, hi, w] of [[1.13, 1.19, .98], [1.055, 1.12, .92]]) framed(m, vMap, -w, w, lo, hi, { skin: torsoSkin, out: flat, nu: m.seg(16, 5), nv: m.seg(3, 2), dome: .0015, mu: .17, round: .4 });
  framed(m, vMap, Math.PI - BACK.u, Math.PI + BACK.u, BACK.lo, BACK.hi, { skin: torsoSkin, out: flat, nu: m.seg(22, 6), nv: m.seg(12, 4), dome: .003, mu: .17 });
  if (m.keep(1)) m.tube(Array.from({ length: 21 }, (_, i) => { const u = lerp(-FRONT.u + .12, FRONT.u - .12, i / 20), v = 1.205 + .02 * u * u + .011; return vP(u, v, CUT + .0006 + .0028 * Math.sin(Math.PI * i / 20)); }), .0016, { slot: S.TEAM, skin: torsoSkin, sides: 4, n: 40, cap: true });
  // the breast's cut quartz: two great pectoral crystals and the narrow one on the sternum; a long crystal down the spine
  const gemOn = (outline, opts) => gem(m, outline, vMap, { skin: torsoSkin, base: CUT + .0026 - .0007 + .0022, ...opts });
  for (const s of [-1, 1]) gemOn([[-.13, 1.305], [-.36, 1.27], [-.7, 1.29], [-.84, 1.345], [-.72, 1.405], [-.42, 1.418], [-.16, 1.395]].map(([u, v]) => [s * -u, v]), { H: .0068, g: .0032, table: .42 });
  gemOn(hexUV(0, 1.32, .1, .104, .6), { H: .005, g: .003, table: .52 });       // [v2] the centrepiece: a larger crystal, a great quartz lying on it
  { const b0 = CUT + .0026 - .0007 + .0022, top = b0 + .003 * 1.21 + .005 * 1.35, n0 = vP(0, 1.32, top), n1 = vP(0, 1.32, top + .01); prism(m, vP(0, 1.408, top - .002), vP(0, 1.232, top - .002), [n1[0] - n0[0], n1[1] - n0[1], n1[2] - n0[2]], .0118, torsoSkin, .38); }
  gemOn(hexUV(0, 1.16, .22, .022, .3), { H: .004, g: .0026, table: .45 });
  gem(m, hexUV(Math.PI, 1.29, .13, .13, .58), vMap, { skin: torsoSkin, base: CUT + .0026 - .0007 + .002, H: .0075, g: .0036, table: .5 });
  { const top = CUT + .0026 - .0007 + .002 + .0036 * 1.21 + .0075 * 1.35, n0 = vP(Math.PI, 1.29, top), n1 = vP(Math.PI, 1.29, top + .01); prism(m, vP(Math.PI, 1.395, top - .002), vP(Math.PI, 1.185, top - .002), [n1[0] - n0[0], n1[1] - n0[1], n1[2] - n0[2]], .0112, torsoSkin, .38); }       // [v2] a great quartz down the spine
  if (!m.keep(1)) return;
  // silver filigree on the dark breast: lines from the sternum crystal under the pectorals
  for (const s of [-1, 1]) for (const [v0, v1, k] of [[1.235, 1.26, .08], [1.225, 1.24, .62]]) m.tube(Array.from({ length: 9 }, (_, i) => { const t = i / 8, u = s * lerp(k, k + .5, t), v = lerp(v0, v1, t) + .008 * Math.sin(t * Math.PI); return vP(u, v, CUT + .0024 + .0035 * Math.sin(Math.PI * Math.abs(u) / 1.08)); }), .0011, { slot: S.METAL, skin: torsoSkin, sides: 4, n: 16, cap: true });
  // [v2] filigree scrolls on the back plate, from the spine crystal toward the clusters on the shoulder blades
  { const R = { u0: Math.PI - BACK.u, u1: Math.PI + BACK.u, lo: BACK.lo, hi: BACK.hi, dome: .003, h: CUT }; for (const s of [-1, 1]) { filigree(m, vMap, R, scroll([Math.PI - s * .17, 1.36], [Math.PI - s * .5, 1.395], .012, -s, .17, 1, .004), { skin: torsoSkin }); filigree(m, vMap, R, scroll([Math.PI - s * .17, 1.2], [Math.PI - s * .62, 1.2], .014, s, .17, 1, -.008), { skin: torsoSkin }); } }
  // clusters on the shoulder blades
  for (const s of [-1, 1]) { const p = vP(Math.PI - s * .62, 1.36, CUT + .003), q = vP(Math.PI - s * .62, 1.36, CUT + .02); cluster(m, p, [q[0] - p[0] + s * .002, q[1] - p[1] + .004, q[2] - p[2]], B.CHE, [[.028, .006, .3, 0], [.021, .005, .5, 2.2], [.016, .0042, .55, 4.1]], 11 + s); }
}
// ---------------------------------------------------------------- belt: obsidian links, a gem set into the buckle
const BELT = { y: .99, rx: .178, rz: .142 };
function belt(m) {
  const at = (a, h = 0, dy = 0) => ringPt(a, BELT.y + dy, BELT.rx + h, BELT.rz + h, BELT.rz + h, .004, 2.2), K = m.lod === 2 ? 4 : 6;
  const SEC = m.lod === 2 ? [[0, -.5], [1, -.5], [1, .5], [0, .5], [0, -.5]] : [[0, -.5], [.75, -.5], [1, -.4], [1, .4], [.75, .5], [0, .5], [0, -.5]];
  m.grid(m.seg(40, 14), K, (u, v) => { const [hh, dd] = SEC[Math.min(Math.round(v * K), SEC.length - 1)]; return at(u * TAU - Math.PI, -.002 + hh * .007, dd * .04); }, { wrapU: true, slot: S.PLATE, skin: B.PEL, crease: 50, out: (x, y, z) => [x, 0, z - .004] });
  if (m.keep(1)) for (let i = 0; i < 12; i++) { const a = -Math.PI + (i + .5) / 12 * TAU; if (Math.abs(a) < .3) continue; m.grid(2, 3, (u, v) => at(a + (u - .5) * .018, .0049 + .0006 * Math.sin(u * Math.PI), (v - .5) * .042), { slot: S.METAL, skin: B.PEL, crease: 60, out: (x, y, z) => [x, 0, z - .004] }); }
  const bm = (u, v, h) => at(u, h, v - BELT.y);
  m.plate([[-.2, BELT.y - .026], [.2, BELT.y - .026], [.24, BELT.y], [.2, BELT.y + .026], [-.2, BELT.y + .026], [-.24, BELT.y]], (u, v, h) => bm(u, v, h + .0046), { t: .004, bevel: .0016, slot: S.METAL, skin: B.PEL, out: (x, y, z) => [x, 0, z - .004], inner: 1, round: .3, skirt: .0008 });
  gem(m, [[-.13, BELT.y - .017], [.13, BELT.y - .017], [.17, BELT.y], [.13, BELT.y + .017], [-.13, BELT.y + .017], [-.17, BELT.y]], bm, { skin: B.PEL, base: .0046 + .004 - .0007, H: .005, g: .0028, table: .45, setting: false });
}
// ---------------------------------------------------------------- gorget (two obsidian lames), the neck under the helm
const GL = [[1.425, 1.47, .158, .15, .132, .128], [1.462, 1.505, .138, .122, .11, .1]];
const neckSkin = (x, y) => (y > 1.56 ? blend2(B.NEC, B.HEA, y, 1.6, .03) : blend2(B.CHE, B.NEC, y, 1.51, .03));
function gorget(m) {
  const n = m.seg(36, 12), sk = (x, y) => blend2(B.CHE, B.NEC, y, 1.53, .03);
  GL.forEach(([y0, y1, r0x, r0z, r1x, r1z]) => {
    const ring = (y, rx, rz, off) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU - Math.PI; return ringPt(a, y, rx + off, rz + off, rz * 1.04 + off, .006, 2.2); });
    const rows = [ring(y0 - .004, r0x, r0z, -.002), ring(y0, r0x, r0z, .007), ring(lerp(y0, y1, .5), lerp(r0x, r1x, .5), lerp(r0z, r1z, .5), .009), ring(y1, r1x, r1z, .006), ring(y1 + .002, r1x - .006, r1z - .006, 0)];
    m.loft(m.lod === 2 ? [rows[0], rows[2], rows[4]] : rows, { slot: S.PLATE, skin: sk, crease: m.keep(0) ? 32 : 60, out: (x, y, z) => [x, .2, z - .006], ao: .9 });
    if (m.keep(1)) m.tube(Array.from({ length: n + 1 }, (_, i) => { const a = i / n * TAU - Math.PI; return ringPt(a, y0 + .0005, r0x + .0082, r0z + .0082, r0z * 1.04 + .0082, .006, 2.2); }), .0019, { slot: S.METAL, skin: sk, sides: 4, n: n + 2, cap: false });
  });
  const nn = m.seg(18, 8), ys = m.lod === 0 ? [1.47, 1.5, 1.53, 1.555, 1.575, 1.6, 1.62] : [1.47, 1.54, 1.62];
  m.loft(ys.map(y => Array.from({ length: nn }, (_, i) => { const a = i / nn * TAU - Math.PI, t = (y - 1.47) / .15, r = lerp(.074, .05, t); return [r * Math.sin(a), y, lerp(.012, -.004, t) - r * .98 * Math.cos(a)]; })), { slot: S.CLOTH, skin: neckSkin, crease: 180, capB: true, out: (x, y, z) => [x, 0, z - .004], ao: .65 });
}

// ---------------------------------------------------------------- pauldrons: an obsidian shell on the upper arm, a great gem on its face, a cluster on top
const PIV = s => [s * .2, 1.445, 0];
/** A point of the pauldron of arm s: a sphere round the shoulder joint (it rides on the upper arm, rigid): u round (0 outward, + back), v up. */
const pc = (s, u, v, h = 0) => { const R = .098 + h, c = Math.cos(v), P = PIV(s); return [P[0] + s * R * Math.cos(u) * c, P[1] + R * Math.sin(v) * .94 - .012, P[2] + R * 1.04 * Math.sin(u) * c]; };
const USK = s => (s < 0 ? B.UAL : B.UAR);
function pauldrons(m) {
  for (const s of [-1, 1]) {
    const sk = USK(s), out = (x, y, z) => [x - s * .2, y - 1.43, z], map = (u, v, h) => pc(s, u, v, h);
    panel(m, map, -1.2, 1.2, -.98, u => 1.2 - .25 * u * u, { t: .0065, nu: m.seg(16, 6), nv: m.seg(12, 4), slot: S.PLATE, skin: sk, out, edge: .08, round: .5, dome: .003, skirt: .0008, crease: 34 });
    if (m.keep(1)) { m.tube(Array.from({ length: 17 }, (_, i) => { const u = lerp(-1.15, 1.15, i / 16); return pc(s, u, -.93 + .03 * Math.cos(u * 2), .0071); }), .0022, { slot: S.METAL, skin: sk, sides: 4, n: 24, cap: true });
      m.tube(Array.from({ length: 17 }, (_, i) => { const u = lerp(-1.1, 1.1, i / 16); return pc(s, u, -.84 + .03 * Math.cos(u * 2), .0071); }), .0016, { slot: S.TEAM, skin: sk, sides: 4, n: 24, cap: true }); }
    gem(m, [[-.6, -.62], [.6, -.62], [.82, -.12], [.55, .42], [0, .62], [-.55, .42], [-.82, -.12]].map(p => [p[0], p[1]]), map, { skin: sk, base: .0065 + .0026 - .0007 + .0015, H: .0085, g: .0038, table: .3, grow: .1 });
    // [v2] the spires: tall quartz points from the pauldron's crown, leaning out and back, away from the helm and the stock
    { const p = pc(s, .2, .98, .006), q = pc(s, .2, .98, .03); cluster(m, p, [q[0] - p[0] + s * .01, q[1] - p[1], q[2] - p[2] + .003], sk, [[.08, .0115, .1, 0], [.058, .0092, .38, 1.6], [.048, .008, .46, 3.2], [.036, .0066, .52, 4.7], [.026, .0054, .6, 2.4]], 3 + s, .022); }
    if (m.keep(1)) { const R = { u0: -1.2, u1: 1.2, lo: -.98, hi: u => 1.2 - .25 * u * u, dome: .003, h: .0065 }; for (const e of [-1, 1]) filigree(m, map, R, scroll([e * .7, -.66], [e * 1.0, -.1], .011, e * s > 0 ? 1 : -1, .098, .092, .003), { skin: sk }); }
  }
}

// ---------------------------------------------------------------- arms: couter with a cluster, bracer with its gem, gauntlet with a gem and knuckle points
const elA = (s, u, y, h) => { const R = .07 + h + .014 * Math.max(0, 1 - ((y - 1.155) / .05) ** 2) * Math.max(0, -Math.sin(u)); return [s * (.2 + R * Math.cos(u)), y, -R * 1.04 * Math.sin(u)]; };
const vbA = (s, u, y, h) => { const R = lerp(.058, .067, clamp((y - .93) / .17, 0, 1)) + h; return [s * (.2 + R * Math.cos(u)), y, -R * 1.05 * Math.sin(u)]; };
function arms(m) {
  for (const s of [-1, 1]) {
    const F = s < 0 ? B.FAL : B.FAR, ao = (px, py, pz) => [px - s * .2, 0, pz];
    // couter on the forearm (rigid), a cluster on its outer side
    panel(m, (u, y, h) => elA(s, u, y, h + .002), -2.7, -.3, 1.1, 1.183, { t: .0065, nu: m.seg(10, 4), nv: m.seg(5, 2), slot: S.PLATE, skin: F, out: ao, edge: .1, round: .5, dome: .005, skirt: .0008, crease: 34 });
    { const p = elA(s, -.25, 1.145, .008), q = elA(s, -.25, 1.145, .03); cluster(m, p, [q[0] - p[0], q[1] - p[1] - .004, q[2] - p[2]], F, [[.024, .005, .2, 0], [.018, .0045, .5, 2.4], [.014, .0038, .55, 4.4]], 21 + s); }
    // bracer: a dark shell over the outer forearm (an inner shell hovered over the forearm: removed), the gem on its outer face
    panel(m, (u, y, h) => vbA(s, u, y, h + .002), -1.55, 1.55, .945, 1.092, { t: .006, nu: m.seg(12, 4), nv: m.seg(6, 2), slot: S.PLATE, skin: F, out: ao, edge: .08, round: .25, dome: .002, skirt: .0008, crease: 34 });
    gem(m, [[-.62, .962], [.62, .962], [.82, 1.0], [.7, 1.068], [0, 1.082], [-.7, 1.068], [-.82, 1.0]], (u, y, h) => vbA(s, u, y, h), { skin: F, base: .002 + .006 - .0007 + .0026, H: .007, g: .0034, table: .4, grow: .08 });
    if (m.keep(1)) for (const y of [.95, 1.085]) m.tube(Array.from({ length: 13 }, (_, i) => vbA(s, lerp(-1.5, 1.5, i / 12), y, .0086)), .0017, { slot: S.METAL, skin: F, sides: 4, n: 18, cap: true });
    // [v2] shards along the bracer's outer back edge, swept toward the elbow (their tips stop under the couter)
    if (m.keep(1)) [[.972, .025, .0054], [1.01, .033, .0064], [1.048, .026, .0055]].forEach(([y, len, r], i) => { const u = -1.14 + .05 * i, p = vbA(s, u, y, .006), q = vbA(s, u, y, .03), N = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], nl = Math.hypot(...N), a = .95; qpoint(m, p, [N[0] / nl * Math.cos(a), N[1] / nl * Math.cos(a) + Math.sin(a), N[2] / nl * Math.cos(a)], len, r, F, 70 + i + 3 * s); });
    if (m.keep(0)) filigree(m, (u, y, h) => vbA(s, u, y, h), { u0: -1.55, u1: 1.55, lo: .945, hi: 1.092, dome: .002, h: .008 }, scroll([1.05, .965], [1.2, 1.06], .008, s, .064, 1, .002), { skin: F });
    // gauntlet: a black glove with dark knuckle plates, a gem on the back of the hand, points over the knuckles
    buildGlove(m, s, { slot: S.RUBBER, slotKnuckle: S.PLATE, slotBack: S.PLATE, slotCuff: S.RUBBER, cuff: false });
    if (m.keep(1)) { const H2 = s < 0 ? B.HAL : B.HAR, bm = planeMap([s * .2 + s * .0272, .848, -.004], [0, 0, 1], [0, 1, 0], s < 0 ? 1 : -1);
      gem(m, [[-.017, -.012], [.017, -.012], [.021, .004], [.008, .017], [-.008, .017], [-.021, .004]], (u, v, h) => bm(u, v, h + .006 * (1 - (u / .03) ** 2)), { skin: H2, base: .0022 + .0003, H: .0042, g: .0022, table: .44, setting: false, bezel: m.keep(0) });
      if (m.keep(0)) for (let i = 0; i < 3; i++) { const z = [-.026, -.006, .014][i], p = [s * .2 + s * .031, .8155, z], d = [s, .35, -.15]; qpoint(m, p, d, .011 + .002 * (i === 1), .0032, H2, 40 + i + s); } }
  }
}

// ---------------------------------------------------------------- legs: cuisses with a gem, knee cops with a cluster, greaves with a long gem, boots
const GAI = [[.18, .077], [.22, .079], [.27, .08], [.32, .079], [.37, .081], [.42, .08], [.47, .079]];
const KNE = [[.445, .083], [.5, .088], [.55, .091], [.6, .095], [.645, .098]];
const CUI = [[.65, .107], [.7, .111], [.75, .116], [.8, .12], [.84, .122], [.86, .123]];       // [v2] over the quilted trousers
const rAt = (Tb, y) => { if (y <= Tb[0][0]) return Tb[0][1]; for (let i = 0; i < Tb.length - 1; i++) if (y <= Tb[i + 1][0]) return lerp(Tb[i][1], Tb[i + 1][1], (y - Tb[i][0]) / (Tb[i + 1][0] - Tb[i][0])); return Tb[Tb.length - 1][1]; };
const legAt = (s, u, y, r) => [s * .1 + r * Math.sin(u), y, .004 - r * 1.08 * Math.cos(u)];
function legs(m) {
  for (const s of [-1, 1]) {
    buildBoot(m, s, { slot: S.RUBBER, slotToe: S.PLATE, slotRand: S.RUBBER, slotSole: S.RUBBER, slotMid: S.RUBBER, slotTongue: S.RUBBER, slotPanel: S.RUBBER });
    const SH = s < 0 ? B.SHL : B.SHR, TH = s < 0 ? B.THL : B.THR, x = s * .1, lo2 = (px, py, pz) => [px - x, 0, pz], n = m.seg(18, 8);
    // padded knee under the cop
    const kv = m.lod === 0 ? 8 : 2; m.grid(m.seg(12, 5), kv, (a, b) => { const u = lerp(-1.75, 1.75, a), y = lerp(.45, .645, b), j = Math.round(b * kv); return legAt(s, u, y, rAt(KNE, y) + (m.lod === 0 && j % 2 ? .0024 : 0) + .003); }, { slot: S.CLOTH2, skin: (px, py) => blend2(SH, TH, py, .515, .03), crease: 180, out: (px, py, pz) => [px - x, 0, pz - .004], ao: .75 });       // the front of the knee only: the back folds
    // cuisse: obsidian over the front and outer thigh, a gem
    const cu = (u, y, h) => { const R = rAt(CUI, y) + h; return [x + R * Math.sin(u), y, .004 - R * 1.06 * Math.cos(u)]; };
    panel(m, cu, s < 0 ? -1.45 : -.62, s < 0 ? .62 : 1.45, .665, u => .805 - .02 * Math.abs(u), { t: .006, nu: m.seg(12, 4), nv: m.seg(6, 3), slot: S.PLATE, skin: TH, out: lo2, edge: .08, round: .35, dome: .003, skirt: .0008, crease: 34 });
    gem(m, [[s * .2 - .32, .695], [s * .2 + .32, .695], [s * .2 + .4, .735], [s * .2 + .22, .78], [s * .2 - .22, .78], [s * .2 - .4, .735]], cu, { skin: TH, base: .006 + .0026 - .0007 + .0015, H: .0055, g: .003, table: .42, grow: .1 });
    if (m.keep(1)) { const R = { u0: s < 0 ? -1.45 : -.62, u1: s < 0 ? .62 : 1.45, lo: .665, hi: u => .805 - .02 * Math.abs(u), dome: .003, h: .006 }; filigree(m, cu, R, scroll([s * .66, .735], [s * 1.2, .76], .011, -1, .115, 1, .006), { skin: TH }); filigree(m, cu, R, scroll([s * .66, .728], [s * 1.15, .69], .009, 1, .115, 1, -.004), { skin: TH }); }
    // knee cop on the shin (rigid), a cluster on its outer side
    const kc = (u, y, h) => legAt(s, u, y, rAt(KNE, y) + .0045 + h + .013 * Math.max(0, 1 - (u / 1.05) ** 2) * Math.max(0, 1 - ((y - .505) / .055) ** 2));
    panel(m, kc, -1.05, 1.05, .45, .56, { t: .0065, nu: m.seg(10, 4), nv: m.seg(7, 3), slot: S.PLATE, skin: SH, out: lo2, edge: .08, round: .55, dome: .004, skirt: .0008, crease: 34 });
    gem(m, [[-.42, .468], [.42, .468], [.5, .505], [.3, .545], [-.3, .545], [-.5, .505]], kc, { skin: SH, base: .0065 + .0026 - .0007 + .002, H: .0062, g: .003, table: .3, grow: .1 });
    { const p = kc(s * 1.18, .5, .008), q = kc(s * 1.18, .5, .03); cluster(m, p, [q[0] - p[0], q[1] - p[1] + .003, q[2] - p[2]], SH, [[.022, .005, .2, 0], [.017, .0044, .48, 2.1], [.013, .0036, .55, 4.2]], 31 + s); }
    // greave: obsidian over the shin, a long gem down its front, silver straps
    const gv = (u, y, h) => legAt(s, u, y, rAt(GAI, y) - .0019 + h + .004 * Math.max(0, Math.cos(u)) ** 2);
    panel(m, gv, -1.3, 1.3, .29, .43, { t: .006, nu: m.seg(12, 4), nv: m.seg(8, 3), slot: S.PLATE, skin: SH, out: lo2, edge: .08, round: .3, dome: .003, skirt: .0008, crease: 34 });
    { const gq = j => (m.lod === 0 && j % 2 ? .0022 : 0), K = m.lod === 0 ? 10 : 2, top = u => .47 - .075 * Math.max(0, -Math.cos(u)) ** 1.5; m.loft(Array.from({ length: K + 1 }, (_, j) => Array.from({ length: n }, (_, i) => { const u = i / n * TAU, y = lerp(.285, top(u), j / K); return legAt(s, u, y, rAt(GAI, y) - .0025 + gq(j)); })), { slot: S.CLOTH2, skin: SH, crease: 180, out: (px, py, pz) => [px - x, 0, pz - .004], ao: .8 }); }       // a padded gaiter, lower at the back of the knee
    gem(m, [[-.3, .305], [.3, .305], [.36, .335], [.3, .395], [0, .418], [-.3, .395], [-.36, .335]], gv, { skin: SH, base: .006 + .0026 - .0007 + .0015, H: .0065, g: .0032, table: .4, grow: .1 });
    if (m.keep(1)) for (const y of [.3, .41]) m.tube(Array.from({ length: 15 }, (_, i) => gv(lerp(-1.25, 1.25, i / 14), y, .0068)), .0016, { slot: S.METAL, skin: SH, sides: 4, n: 20, cap: true });
    // [v2] shards along the greave's front-outer edge, swept up toward the knee; a silver scroll on its inner side
    if (m.keep(1)) [[.318, .022, .0048], [.348, .03, .006], [.374, .024, .0052]].forEach(([y, len, r], i) => { const u = s * (.8 + .05 * i), p = gv(u, y, .0045), q = gv(u, y, .03), N = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], nl = Math.hypot(...N), a = .9; qpoint(m, p, [N[0] / nl * Math.cos(a), N[1] / nl * Math.cos(a) + Math.sin(a), N[2] / nl * Math.cos(a)], len, r, SH, 80 + i + 3 * s); });
    if (m.keep(0)) filigree(m, gv, { u0: -1.3, u1: 1.3, lo: .29, hi: .43, dome: .003, h: .006 }, scroll([-s * .5, .312], [-s * .55, .392], .007, s, .08, 1, .002), { skin: SH });
  }
}

// ---------------------------------------------------------------- [v2] a quilted gambeson over the suit: trousers on the thighs, sleeves on the upper arms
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
    const n = m.seg(18, 8), ys = m.lod === 0 ? Array.from({ length: 9 }, (_, i) => lerp(1.26, 1.2, i / 8)) : [1.26, 1.2];       // under the pauldron's rim (1.357)
    m.loft(ys.map((y, j) => Array.from({ length: n }, (_, i) => sleevePt(s, i / n * TAU, y, (.0075 + (m.lod === 0 && j % 2 ? .0014 : 0)) * slOff(s, i / n * TAU)))), { slot, skin: s < 0 ? B.UAL : B.UAR, crease: m.lod === 0 ? 70 : 180, out: (x, y, z) => [x - s * .2, 0, z], ao: .8 });
  }
}
/** Close range: the trousers' and sleeves' panel seams (stitched) and their quilting lines. */
function insulationSeams(m) {
  for (const s of [-1, 1]) {
    for (const a of [0, s * 1.2, s * 2.4, Math.PI]) stitchLine(m, Array.from({ length: 10 }, (_, i) => { const y = lerp(.79, .665, i / 9); return trouserPt(s, a, y, .0098 * trOff(y, a)); }), { skin: legSkin(s), n: 30, slot: S.CLOTH2 });
    for (const a of [s * 1.57, -s * 1.57]) stitchLine(m, Array.from({ length: 6 }, (_, i) => sleevePt(s, a, lerp(1.252, 1.21, i / 5), .0086 * slOff(s, a))), { skin: s < 0 ? B.UAL : B.UAR, n: 16, slot: S.CLOTH2 });
  }
}
// ---------------------------------------------------------------- the helm: an obsidian shell, the crystal visor, the coronet of quartz points
const H = B.HEA;
const HS_SHAPE = { ...HEAD_SHAPES[1], lip: 0, cheek: .007 };
const hOff = (lon, lat) => .0155 + .0015 * sstep(.5, 1.45, lat) - .0025 * sstep(1.6, 1.1, Math.abs(lon)) * sstep(.42, .22, lat);
const hp = (lon, lat, off = 0) => { const p = headSurf(lon, lat, hOff(lon, lat) + off, HS_SHAPE); p[2] += noseRelief(lon, lat, HS_SHAPE) * Math.cos(lon) * Math.cos(lat); return p; };
const hLo = lon => { const al = Math.abs(lon); return lerp(-1.0, -.8, sstep(.4, 1.2, al)) + .06 * sstep(1.8, 2.6, al); };       // under the chin, high over the sides of the neck, the nape
const CROWN = [[-1.5, .7, .019], [-1.31, .68, .013], [-1.12, .66, .025], [-.93, .64, .016], [-.74, .62, .03], [-.55, .61, .019], [-.37, .6, .035], [-.18, .595, .021], [0, .6, .044], [.18, .595, .021], [.37, .6, .035], [.55, .61, .019], [.74, .62, .03], [.93, .64, .016], [1.12, .66, .025], [1.31, .68, .013], [1.5, .7, .019]];       // [v2] taller
function helm(m) {
  const nu = m.lod === 0 ? 64 : m.seg(36, 12), nv = m.lod === 0 ? 22 : m.seg(14, 5);
  m.ell([0, 1.665, -.012], [.074, .1, .094], { slot: S.CLOTH, skin: H, nu: 12, nv: 7, ao: .35 });
  m.grid(nu, nv, (u, v) => { const lon = u * TAU - Math.PI; return hp(lon, lerp(hLo(lon), 1.5707, v ** .9)); }, { wrapU: true, capB: true, slot: S.PLATE, skin: H, crease: 180, out: outHead, ao: (x, y) => .66 + .34 * sstep(1.58, 1.72, y) });
  m.tube(Array.from({ length: 49 }, (_, i) => { const lon = i / 48 * TAU - Math.PI; return hp(lon, hLo(lon) + .012, -.0008); }), .0032, { slot: S.METAL, skin: H, sides: m.keep(1) ? 5 : 3, n: m.seg(56, 16), cap: false, crease: 80 });
  // the visor: black glass under a faceted crystal band, the band in silver
  const hm = (u, v, h) => hp(u, v, h);
  panel(m, hm, -1.25, 1.25, lon => -.06 - .05 * Math.max(0, 1 - Math.abs(lon) / .4), lon => .25 - .05 * (lon / 1.25) ** 2, { t: .003, nu: m.seg(18, 6), nv: m.seg(4, 2), slot: S.VISOR, skin: H, out: outHead, edge: .1, round: .45, skirt: .0008, crease: 40 });
  gem(m, [[-1.08, .0], [-.32, -.05], [0, -.1], [.32, -.05], [1.08, .0], [1.12, .16], [.4, .21], [0, .22], [-.4, .21], [-1.12, .16]], hm, { skin: H, base: .003 - .0007, H: .0055, g: .0028, table: .5, setting: false, deep: 1 });
  // the coronet: a silver band round the brow and the temples, quartz points growing up along the shell
  const cLat = lon => .52 + .1 * (Math.abs(lon) / 1.7) ** 2;
  if (m.keep(1)) for (const e of [-1, 1]) { strapAlong(m, Array.from({ length: 11 }, (_, i) => { const lon = e * lerp(.15, 1.7, i / 10); return hp(lon, cLat(lon), .0016); }), .011, .003, outHead, { slot: S.METAL, skin: H, n: m.seg(20, 8) });
    m.tube(Array.from({ length: 11 }, (_, i) => { const lon = e * lerp(.17, 1.66, i / 10); return hp(lon, cLat(lon), .0016 + .003 + .0005); }), .0009, { slot: S.GLOW, skin: H, sides: 3, n: 22, cap: true });       // [v2] a lit thread along the coronet
    if (m.keep(0)) m.tube(scroll([e * 1.68, cLat(1.68) - .02], [e * 2.45, .66], .02, -e, .1, .1, -.004).map(([lon, lat]) => hp(lon, lat, .0014)), .0011, { slot: S.METAL, skin: H, sides: 4, n: 34, cap: true }); }       // [v2] filigree back over the shell
  // [v2] the brow jewel, set in the coronet under its tallest point
  gem(m, [[0, .43], [.12, .465], [.12, .53], [0, .565], [-.12, .53], [-.12, .465]], hm, { skin: H, base: .0012, H: .0045, g: .0026, table: .42, grow: .14, deep: 1 });
  CROWN.forEach(([lon, lat, len], i) => {
    if (!m.keep(1) && i % 2) return;
    const p = hp(lon, lat, .0018), up = hp(lon, lat + .1, .0018), q = hp(lon, lat, .0118), N = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], Ul = [up[0] - p[0], up[1] - p[1], up[2] - p[2]], nl = Math.hypot(...N), ul = Math.hypot(...Ul);
    const a = .22, d = [Ul[0] / ul * Math.cos(a) + N[0] / nl * Math.sin(a), Ul[1] / ul * Math.cos(a) + N[1] / nl * Math.sin(a), Ul[2] / ul * Math.cos(a) + N[2] / nl * Math.sin(a)];
    qpoint(m, p, d, len, .005 + .0026 * (len / .03), H, 60 + i);
  });
  // cheek guards of obsidian with a small gem, the nape guard
  for (const s of [-1, 1]) {
    const lo = lon => -.92 + .3 * sstep(1.0, 1.8, Math.abs(lon)), hi = () => -.12;
    panel(m, hm, s < 0 ? -1.75 : .55, s < 0 ? -.55 : 1.75, lo, hi, { t: .004, nu: m.seg(10, 4), nv: m.seg(7, 3), slot: S.PLATE, skin: H, out: outHead, edge: .1, round: .45, dome: .0015, skirt: .0008, crease: 34 });
    gem(m, [[s * 1.0 - .2, -.5], [s * 1.0 + .2, -.5], [s * 1.0 + .26, -.4], [s * 1.0, -.3], [s * 1.0 - .26, -.4]], hm, { skin: H, base: .004 - .0007 + .0013, H: .004, g: .0024, table: .42, grow: .12 });
  }
  panel(m, hm, Math.PI - 1.2, Math.PI + 1.2, -.78, -.42, { t: .004, nu: m.seg(12, 5), nv: m.seg(4, 2), slot: S.PLATE, skin: H, out: outHead, edge: .1, round: .4, dome: .0012, skirt: .0008, crease: 34 });
  if (m.keep(1)) m.tube(Array.from({ length: 13 }, (_, i) => hp(lerp(Math.PI - 1.1, Math.PI + 1.1, i / 12), -.5, .0042)), .0014, { slot: S.TEAM, skin: H, sides: 4, n: 20, cap: true });
}

// ---------------------------------------------------------------- close range: stitches, silver studs, the filigree on the obsidian
/** Claws holding a gem: from its setting over the girdle onto the crown, at up to seven of its corners. */
function claws(m, G) {
  const n = G.outline.length, step = n > 7 ? 2 : 1; let cu = 0, cv = 0; for (const p of G.outline) { cu += p[0]; cv += p[1]; } cu /= n; cv /= n;
  const at = (k, s, h) => { const p = G.outline[k % n]; return G.map(cu + (p[0] - cu) * s, cv + (p[1] - cv) * s, G.b + h); };
  for (let k = 0; k < n; k += step) m.tube([at(k, 1.07, -.0012), at(k, 1.045, G.g * .8), at(k, .93, G.g + G.Hc * .22)], t => .0012 * (1 - .35 * t), { slot: S.METAL, skin: G.skin, sides: 4, n: 5, cap: true, crease: 70 });
}
/** Silver studs along the rim of a framed plate, top and bottom edges, every 2.8 cm. */
function rimStuds(m, r) {
  const W = (r.u1 - r.u0) * r.mu, n = Math.max(1, Math.floor((W - .05) / .028)), h = r.h0 + FB * .4;
  for (const top of [0, 1]) for (let i = 0; i <= n; i++) { const u = lerp(r.u0 + .022 / r.mu, r.u1 - .022 / r.mu, i / n), v = top ? r.Hf(u) + r.e * .5 / r.mv : r.L(u) - r.e * .5 / r.mv, [p, d] = mapAt(r.map, u, v, h); screw(m, p, d, { r: .0018, h: .001, skin: r.skin }); }
}
function detail(m) {
  regDone = true; for (const G of GEMS) claws(m, G); for (const r of FRAMES) rimStuds(m, r);
  // stitching along the padded vest's rows, on the flanks
  for (const s of [-1, 1]) for (let y = .985; y < 1.4; y += .032) stitchLine(m, Array.from({ length: 8 }, (_, i) => vP(s * lerp(1.15, 2.05, i / 7), y, .0014)), { skin: torsoSkin, n: 18, slot: S.CLOTH2 });
  for (const s of [-1, 1]) {
    buildBootDetail(m, s, { slotLace: S.RUBBER });
    buildGloveDetail(m, s, { guard: true, slotPalm: S.RUBBER });
    // filigree curls on the pauldrons, round the great gem
    const sk = USK(s); m.tube(Array.from({ length: 13 }, (_, i) => { const t = i / 12, a = lerp(-2.6, 2.6, t); return pc(s, .98 * Math.sin(a), -.1 + .78 * Math.cos(a) * .92, .0068); }), .0011, { slot: S.METAL, skin: sk, sides: 3, n: 30, cap: true });
  }
}
const DETAIL_PARTS = [detail, insulationSeams];

// ---------------------------------------------------------------- assembly
const NAMES_P = ['suit', 'legs', 'vest', 'cuirass', 'belt', 'gorget', 'pauldrons', 'arms', 'helm', 'gambeson'];
const PARTS = [m => buildSuit(m, { slot: S.CLOTH, slotLegs: S.CLOTH, folds: .3, blouse: false }), legs, vest, cuirass, belt, gorget, pauldrons, arms, helm, m => { trousers(m, S.CLOTH2); sleeves(m, S.CLOTH2); }];
const SET = defineOutfitSet(OUTFIT_SETS, PARTS, DETAIL_PARTS, null, NAMES_P);
export const { outfitById, prepareOutfits, outfitTriangles, outfitDetailTriangles, outfitPartStats } = SET;
/** Build steps for the test tools (interpenetration check): the same lists the set is built from. */
export const TOOLING = { parts: PARTS, detailParts: DETAIL_PARTS, names: NAMES_P };

// ---------------------------------------------------------------- the inner light: a slow pulse (3.4 s) in the girdles and cores, the deep facets half a beat after
export const pulse = t => { const p = .5 + .5 * Math.sin(t * TAU / 3.4), f = .97 + .03 * Math.sin(t * 2.3); return (.55 + .45 * p * p) * f; };
const lit = breathingLight(SET, t => ({ [S.GLOW]: pulse(t), [S.ACCENT]: .72 + .28 * pulse(t - .85) }), 'cristal');
/** Puts the outfit on a soldier (see createSoldier opts.outfit). Returns the instance, or null for an unknown id. */
export function attachOutfit(soldier, id, opts = {}) { return lit(soldier, id, opts); }

// ---------------------------------------------------------------- first person: the dark suit under an obsidian bracer set with quartz, a crystal gauntlet
function sleevePainter(pal) {
  const cl = srgb(pal.cloth), ob = srgb(pal.plate), q1 = srgb(pal.plate2), q2 = srgb(pal.accent), gl = srgb(pal.glow), ag = srgb(pal.metal), tm = srgb(pal.team), n1 = tileNoise(17, 16), n2 = tileNoise(41, 64), tmp = [0, 0, 0];
  return (u, v, out) => {
    const vein = Math.abs(n1(u * 3, v * 2) - .5) < .02 ? 1.6 : 1; setc(out, cl, (1.3 + .25 * n2(u, v)) * vein);
    if (v < .1) { setc(out, ob, 1.5 + .3 * n2(u * 2, v)); return; }
    const du = Math.abs(u - .5);
    if (du < .27 && v > .13 && v < .64) {
      const e = Math.min(.27 - du, v - .13, .64 - v); setc(out, ob, 1.4 + .4 * n2(u * 3, v * 3)); if (e < .01) setc(out, ag, .9);
      // the gem: facets as triangles round a table
      const gu = (u - .5) / .19, gv = (v - .385) / .2, r = Math.max(Math.abs(gu), Math.abs(gv) * 1.1 + Math.abs(gu) * .35);
      if (r < 1) { const ang = Math.atan2(gv, gu), fac = Math.floor((ang + Math.PI) / (TAU / 12)), table = r < .42; if (r > .94) setc(out, gl, 1.1); else if (table) mixc(q1, gl, .15, tmp), setc(out, tmp, 1); else setc(out, fac & 1 ? q2 : q1, fac & 1 ? 1.1 : .95 + .1 * (1 - r)); }
    }
    if (v > .7 && v < .72) setc(out, tm, 1);
  };
}
function handKit(pal) {
  return (m, s) => {
    // obsidian gauntlet cuff, knuckle plates, a silver band
    m.revolve([[.04, .004], [.044, -.008], [.05, -.03], [.055, -.054], [.0565, -.062], [.054, -.065]], { sides: 22, slot: S.PLATE, skin: 0, m: T(0, 0, .002, 0, 0, 0, 1, 1, .74), crease: 40, capA: false });
    m.revolve([[.0462, -.018], [.0488, -.021], [.0488, -.026], [.0462, -.029]], { sides: 20, slot: S.METAL, skin: 0, m: T(0, 0, .002, 0, 0, 0, 1.02, 1, .78), crease: 50 });
    knuckleGuard(m, (u, v, h) => [u * .045, .066 + v * .022 - .006 * u * u, -.0168 - h], [-.65, -.22, .22, .65], { slot: S.PLATE, skin: 0, out: () => [0, 0, -1], t: .003, bump: .003, nu: 26 });
    // a gem on the back of the hand, one on the cuff, small points over the knuckles
    const bm = planeMap([0, 0, -.0172], [1, 0, 0], [0, 1, 0], -1);
    m.plate([[-.03, .01], [.03, .01], [.034, .046], [.02, .058], [-.02, .058], [-.034, .046]], bm, { t: .0026, bevel: .001, slot: S.PLATE, skin: 0, inner: 1 });
    gem(m, [[-.019, .016], [.019, .016], [.024, .033], [.012, .05], [-.012, .05], [-.024, .033]], bm, { skin: 0, base: .0026 - .0007, H: .0055, g: .0026, table: .44, setting: false });
    const cm = planeMap([0, -.04, -.0465], [1, 0, 0], [0, 1, 0], -1);
    gem(m, [[-.016, -.012], [.016, -.012], [.02, 0], [.016, .012], [-.016, .012], [-.02, 0]], cm, { skin: 0, base: -.0012, H: .005, g: .0024, table: .44, setting: false });
    for (let i = 0; i < 4; i++) qpoint(m, [-.03 + i * .02, .078, -.022], [(i - 1.5) * .12, .45, -1], .009 + .002 * (i === 1 || i === 2), .0028, 0, 80 + i + (s > 0 ? 10 : 0));
    // a cluster on the outer wrist, where the eye falls when the hands hold a weapon
    for (const [dx, dy, len, r, tx] of [[0, -.036, .022, .0052, 0], [-.009, -.045, .016, .0042, -.5], [.009, -.047, .014, .004, .5], [0, -.054, .011, .0034, .15]]) qpoint(m, [dx, dy, -.0455], [tx, -.35, -1], len, r, 0, 90 + Math.round(dy * 1000) + (s > 0 ? 7 : 0));
    void pal;
  };
}
/** First-person sleeves and gloves of a colourway (the lit group: girdles, cores and tips, pulsing with the outfit). */
export function fpArms(id) { const def = SET.outfitById(id); return def ? prestigeArms(def.id, def.palette, { paint: sleevePainter(def.palette), kit: handKit(def.palette), wave: pulse, glow: 1.6 }) : null; }
void strapAlong; void mapAt; void screw;
