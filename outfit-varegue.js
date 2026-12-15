// outfit-varegue.js — FRONT ZÉRO: BRISE-FJORD (set id `varegue`), a Prestige outfit (the tier above Légendaire, sold for Éclats). Original design: a
// northern warlord of the old sea raids rebuilt as a modern soldier. A closed helm of dark forged iron on the shared head (a rounded skull with a raised
// central comb, a full face mask whose eyes sit deep in shadow behind a dark mesh, an engraved band of interlace round the brow), a mail aventail that
// falls from the helm and flares onto the shoulders in one piece; a fur mantle of layered locks over the shoulders and the upper back, fastened by a
// flat engraved brooch laid on the fur; a mail shirt (real ring relief up close) under a lamellar cuirass of small laced iron plates; a wide leather belt
// with a forged buckle, interlace mounts, a woven band, a pouch and a seax sheath laid flat on it; layered leather and iron pauldrons, forged bracers
// with interlace, leather gloves with iron knuckle plates; wool trousers, leg wraps crossed by thongs, iron knee cops, fur-trimmed leather boots.
// Decorative motifs only (twists, interlace, pellets): no runes, no letters of any script, no text, no real brand.
// Head: a closed helm on the shared head (outfit-kit.js headSurf, broad face), 1.7 to 2.1 cm off the skull; only the low comb stands beyond that.
// Animated light: the interlace inlays carry a faint cold light that breathes slowly (one colour per material and per lit slot per frame).
// Public: OUTFIT_SETS, outfitById, prepareOutfits(yieldFn), attachOutfit(soldier, id, {team, lod}), fpArms(id), outfitTriangles, outfitPartStats.
import { BONE as B, SLOT as S, T, lerp, clamp, sstep, blend2, torsoSkin, suitTorsoSkin, armSkin, legSkin, legAnat, armAnat, armFold, armCx, ARM_ROWS, legJoin, buildSuit, buildGlove, buildBoot, buildGloveDetail, buildPouch, mapAt, faceTo, screw, stitchLine, panel, defineOutfitSet, planeMap } from './outfit-kit.js?v=rc10.24';
import { skullPt, outHead, ringPt, hash, pkey, breathingLight, prestigeArms, srgb, mixc, setc, tileNoise } from './outfit-prestige-lib.js?v=rc10.24';

const TAU = Math.PI * 2, PI = Math.PI;
const LANGS = ['fr', 'en', 'es', 'de', 'pt', 'it'];
const lang = () => { try { return (typeof document !== 'undefined' && document.documentElement && document.documentElement.lang) || 'fr'; } catch { return 'fr'; } };
const pick = a => a[Math.max(0, LANGS.indexOf(lang()))] || a[0];
/** Names in fr, en, es, de, pt, it. (The working name « VARÈGUE » is a known game hero's name: « Garde varègue » / Varangian Guard.) */
export const NAMES = ['BRISE-FJORD', 'FJORDBREAKER', 'ROMPEFIORDOS', 'FJORDBRECHER', 'QUEBRA-FIORDES', 'SPEZZAFIORDI'];
/** Éclats, set from the measured detail (rule of the Prestige tier): the same for every colourway of the set. */
export const PRICE = 4500;       // detail index 3.41 x ÉCLIPSE (2 000) = 6 823, kept within the tier (3 000 - 4 500): .handoff/prestige-4/varegue/out/stats.json

// cloth = wool trousers and the tunic sleeves, cloth2 = the leg wraps, plate = forged iron (helm, lamellae, lames, cops, bracers), plate2 = fur,
// rubber = leather, metal = mail (and the bright worn edges of the iron), accent = bronze / silver / gold fittings, glow = the interlace inlays,
// visor = the deep shadow of the eyes, the mouth slits and the brooch's niello, team = the woven band on the belt and the mantle's lining
const PBR = { cloth: [.9, 0, 0, .85], cloth2: [.9, 0, 0, .95], plate: [.36, .7, 0, 0], plate2: [.96, 0, 0, .32], rubber: [.56, 0, 0, .14], metal: [.55, .6, 0, 0], accent: [.32, .86, .02, 0], glow: [.3, 0, .62, 0], visor: [.7, .1, 0, 0], team: [.86, 0, .05, .75] };
const CW = (id, names, pal, pbr = {}) => ({ id, setId: 'varegue', get name() { return pick(NAMES); }, get colorway() { return pick(names); }, names: NAMES, colorways: names, rarity: 'prestige', price: { eclats: PRICE }, palette: { pbr: { ...PBR, ...pbr }, ...pal } });
export const OUTFIT_SETS = [
  CW('varegue-ours', ['Fer et ours', 'Iron and Bear', 'Hierro y oso', 'Eisen und Bär', 'Ferro e urso', 'Ferro e orso'],
    { cloth: 0x3d342b, cloth2: 0x4e4336, plate: 0x4e5156, plate2: 0x3b2b1e, rubber: 0x3f2816, metal: 0x45484c, accent: 0xb07a3a, glow: 0x76c4f0, visor: 0x070809, team: 0x6a2a22, rim: 0x6e6a64, lift: .03, fpGlove: 0x3c2617,
      pattern: { type: 5, scale: 16, strength: .14, a: 0x2a2420, b: 0x5e5240, plates: 0 } }),
  CW('varegue-loup', ['Loup blanc', 'White Wolf', 'Lobo blanco', 'Weißer Wolf', 'Lobo branco', 'Lupo bianco'],
    { cloth: 0x2c3642, cloth2: 0x8f8a80, plate: 0x9aa2ab, plate2: 0xd6d1c6, rubber: 0x4e4036, metal: 0x7f858c, accent: 0xc9d0d8, glow: 0x7fd6ff, visor: 0x080b10, team: 0x35597e, rim: 0x6c7480, lift: .015, fpGlove: 0x463a30,
      pattern: { type: 5, scale: 16, strength: .12, a: 0x1f2730, b: 0xb0a998, plates: 0 } },
    { plate: [.36, .68, 0, 0], metal: [.44, .76, 0, 0], accent: [.28, .88, .02, 0] }),
  CW('varegue-sang', ['Sang royal', 'Royal Blood', 'Sangre real', 'Königsblut', 'Sangue real', 'Sangue reale'],
    { cloth: 0x3c0d15, cloth2: 0x3a2a26, plate: 0x34353a, plate2: 0x2a2523, rubber: 0x3a2418, metal: 0x46484d, accent: 0xd8a645, glow: 0x9cc4ff, visor: 0x060606, team: 0x8a1c1c, rim: 0x7a6a66, lift: .04, fpGlove: 0x261813,
      pattern: { type: 5, scale: 16, strength: .14, a: 0x26070d, b: 0x55202a, plates: 0 } },
    { plate: [.42, .6, 0, 0], accent: [.26, .95, .04, 0] }),
];

// ---------------------------------------------------------------- small helpers
const norm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const W1 = w => () => w;       // one set of weights for a whole rigid piece
const tab = T2 => y => { if (y <= T2[0][0]) return T2[0]; for (let i = 0; i < T2.length - 1; i++) { const a = T2[i], b = T2[i + 1]; if (y <= b[0]) { const t = (y - a[0]) / (b[0] - a[0]); return a.map((v, k) => lerp(v, b[k], t)); } } return T2[T2.length - 1]; };
const flat = (x, y, z) => [x, 0, z - .004];
/** Merges weight lists [b, w, b, w ...] scaled by k into a map. */
const addW = (M, w, k) => { if (k <= 0) return; for (let i = 0; i < w.length; i += 2) M.set(w[i], (M.get(w[i]) || 0) + w[i + 1] * k); };
const packW = M => { const e = [...M.entries()].filter(x => x[1] > .004).sort((a, b) => b[1] - a[1]).slice(0, 4); let s = 0; for (const x of e) s += x[1]; const o = []; for (const [b, w] of e) o.push(b, w / s); return o; };
/** Numerical outward normal of a surface map at (u, v) (out: reference direction). */
const nrm = (P, u, v, ref) => { const e = 1e-3, p = P(u, v), a = P(u + e, v), b = P(u, v + e), n = norm(cross(sub(a, p), sub(b, p))); return n[0] * ref[0] + n[1] * ref[1] + n[2] * ref[2] < 0 ? [-n[0], -n[1], -n[2]] : n; };
/** A parametric patch: grid over (u, v) of map(u, v) -> point; skin(u, v) and ao(u, v) by parameter (looked up from the built vertex). */
function patch(m, map, u0, u1, v0, v1, nu, nv, o) {
  const V = [], F = [], K = new Map(), wrap = !!o.wrapU, cols = wrap ? nu : nu + 1;
  for (let j = 0; j <= nv; j++) for (let i = 0; i < cols; i++) { const u = lerp(u0, u1, i / nu), v = lerp(v0, v1, j / nv), p = map(u, v); V.push(p); K.set(pkey(p[0], p[1], p[2]), [u, v]); }
  const id = (i, j) => (wrap ? i % nu : i) + j * cols;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = id(i, j), b = id(i + 1, j), c = id(i, j + 1), d = id(i + 1, j + 1); F.push(a, b, c, b, d, c); }
  const uv = (x, y, z) => K.get(pkey(x, y, z)) || [u0, v0];
  return m.surf(V, F, { slot: o.slot, crease: o.crease ?? 180, noEdge: o.noEdge, out: o.out, skin: typeof o.skin === 'function' ? (x, y, z) => o.skin(...uv(x, y, z), x, y, z) : o.skin, ao: typeof o.ao === 'function' ? (x, y, z) => o.ao(...uv(x, y, z)) : o.ao });
}
/** Mail: a heightfield whose vertices alternate in a checkerboard between ring (raised, bright) and hole (sunk, dark): every hole is ringed by four
 *  raised vertices shared with its four neighbours, the 4-in-1 weave of real mail seen from outside. map(u, v, h); nu even when wrapped. */
function mail(m, map, u0, u1, v0, v1, nu, nv, o) {
  const V = [], F = [], K = new Map(), wrap = !!o.wrapU, cols = wrap ? nu : nu + 1, amp = o.amp ?? .0015, base = o.base ?? .0011;
  for (let j = 0; j <= nv; j++) for (let i = 0; i < cols; i++) {
    const u = lerp(u0, u1, i / nu), v = lerp(v0, v1, j / nv), hole = (i + j) & 1, edge = Math.min(j, nv - j) === 0 ? .35 : 1;
    const p = map(u, v, base + (hole ? 0 : amp * edge) + (hole ? 0 : .00035 * ((j & 2) ? 1 : -1))); V.push(p);
    K.set(pkey(p[0], p[1], p[2]), [hole ? .1 + .12 * hash(i, j) : .82 + .18 * hash(j, i + 7), typeof o.skin === 'function' ? o.skin(u, v, p[0], p[1], p[2]) : o.skin]);
  }
  const id = (i, j) => (wrap ? i % nu : i) + j * cols;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = id(i, j), b = id(i + 1, j), c = id(i, j + 1), d = id(i + 1, j + 1); if ((i + j) & 1) F.push(a, b, c, b, d, c); else F.push(a, b, d, a, d, c); }
  const rec = (x, y, z) => K.get(pkey(x, y, z)) || K.values().next().value;
  return m.surf(V, F, { slot: S.METAL, crease: 180, noEdge: true, out: o.out, skin: (x, y, z) => rec(x, y, z)[1], ao: (x, y, z) => rec(x, y, z)[0] });
}
/** Two strands that cross over and under each other along a band (a twist), with a pellet in each eye: map(u, v, h), u from u0 to u1, centre v,
 *  half height amp (v units), n periods, strand radius r, lift h0 over the band. */
function twist(m, map, u0, u1, v, amp, n, r, h0, o) {
  const N = Math.max(8, Math.round(n * (o.per ?? 10))), dip = o.dip ?? 1.15;
  for (const sg of [-1, 1]) {
    const P = []; for (let i = 0; i <= N; i++) { const t = i / N, ph = t * n * TAU; P.push(map(lerp(u0, u1, t), v + sg * amp * Math.sin(ph), h0 + r + sg * r * dip * Math.cos(ph))); }
    m.tube(P, r, { slot: o.slot ?? S.GLOW, skin: o.skin, sides: o.sides ?? 4, n: N, cap: !o.closed, crease: 70, noEdge: true });
  }
  if (o.pellets) for (let k = 0; k < n * 2; k++) { const t = (k + .5) / (n * 2), p = map(lerp(u0, u1, t), v, h0 + r * .6); if (o.skipAt && o.skipAt(t)) continue; m.ell(p, [r * 1.25, r * 1.25, r * 1.25], { slot: o.slot ?? S.GLOW, skin: o.skin, nu: 6, nv: 3, noEdge: true }); }
}
/** A trefoil interlace (one strand knotted over and under itself) laid on map(u, v, h), centre (u, v), radius R in map units, strand radius r. */
function trefoil(m, map, uc, vc, R, r, h0, o) {
  const N = m.keep(0) ? 54 : 24, P = [];
  for (let i = 0; i <= N; i++) { const t = i / N * TAU, x = Math.sin(t) + 2 * Math.sin(2 * t), y = Math.cos(t) - 2 * Math.cos(2 * t), z = -Math.sin(3 * t); P.push(map(uc + x / 3 * R * (o.ku ?? 1), vc + y / 3 * R, h0 + r + z * r * 1.1)); }
  m.tube(P, r, { slot: o.slot ?? S.ACCENT, skin: o.skin, sides: m.keep(0) ? 5 : 3, n: N, cap: false, crease: 70, noEdge: true });
}

// ---------------------------------------------------------------- the mail shirt's body under the cuirass: [y, rx, rz front, rz back], 1.5 cm over the suit
const TT = [[.99, .169, .129, .126], [1.02, .166, .127, .124], [1.06, .164, .124, .121], [1.14, .169, .125, .122], [1.22, .183, .132, .127], [1.3, .196, .139, .133], [1.37, .198, .137, .131], [1.42, .183, .127, .122], [1.455, .155, .111, .105], [1.48, .124, .094, .09], [1.505, .1, .081, .079], [1.53, .087, .074, .072], [1.555, .082, .071, .069]];
const ttAt = tab(TT);
const tP = (a, y, off = 0) => { const r = ttAt(y); return ringPt(a, y, r[1] + off, r[2] + off, r[3] + off, .004); };
/** The lamellar cuirass covers |a| < FA(y) in front and |a - PI| < BA(y) behind; the sides under the arms show the mail. */
const FA = y => lerp(.96, .8, sstep(1.28, 1.42, y)), BA = y => lerp(1.0, .9, sstep(1.3, 1.44, y));
const LIFT = .0034, LT = .0016, LTILT = .009, LH = .05, LROW = .04, LY0 = 1.412, NROW = 10;
function shirt(m) {
  const n = m.seg(48, 12), ys = []; for (let y = .99; y < 1.55; y += m.lod === 0 ? .03 : m.lod === 1 ? .07 : .12) ys.push(y); ys.push(1.555);
  m.grid(n, ys.length - 1, (u, v) => tP(u * TAU - PI, ys[Math.round(v * (ys.length - 1))]), { wrapU: true, slot: S.METAL, skin: suitTorsoSkin, crease: 180, noEdge: true, out: flat, ao: (x, y) => .55 + .3 * sstep(1.04, 1.2, y) * (1 - .4 * sstep(1.47, 1.53, y)) });
}

// ---------------------------------------------------------------- lamellar cuirass: rows of small laced plates, each row over the one below
const LAM = [[-.5, -.44], [-.4, -.5], [.4, -.5], [.5, -.44], [.5, .34], [.36, .48], [.12, .52], [-.12, .52], [-.36, .48], [-.5, .34]];
/** Centre angles of n plates of equal arc length between a0 and a1 at height y, with the metres per radian at each. */
function arcSplit(y, a0, a1, off, step) {
  const K = 48, A = [], L = [0]; for (let i = 0; i <= K; i++) A.push(lerp(a0, a1, i / K));
  for (let i = 1; i <= K; i++) { const p = tP(A[i - 1], y, off), q = tP(A[i], y, off); L.push(L[i - 1] + Math.hypot(q[0] - p[0], q[2] - p[2])); }
  const n = Math.max(2, Math.round(L[K] / step)), out = [];
  for (let k = 0; k < n; k++) { const want = (k + .5) / n * L[K]; let i = 1; while (i < K && L[i] < want) i++; const t = (want - L[i - 1]) / (L[i] - L[i - 1] || 1); out.push([lerp(A[i - 1], A[i], t), (L[i] - L[i - 1]) / ((a1 - a0) / K)]); }
  return out;
}
const lamRow = j => LY0 - j * LROW;
/** Height of the lamellar over the shirt at (vv) in row j, plate k (odd plates ride one thickness higher: they overlap sideways). */
const lamH = (j, k, vv) => { const top = lamRow(j) + LH / 2, tt = clamp((top - vv) / LH, 0, 1.05); return LIFT + (k & 1 ? LT + .0004 : 0) + LTILT * tt ** 1.4; };
function lamellar(m, j0, j1) {
  for (let j = j0; j < j1; j++) {
    const yc = lamRow(j);
    for (const [ac, half] of [[0, FA(yc)], [PI, BA(yc)]]) {
      if (m.lod === 0) {
        const list = arcSplit(yc, ac - half, ac + half, .008, .0205);
        list.forEach(([a, du], k) => { const hw = .012 / du;
          m.plate(LAM.map(([x, y]) => [a + x * 2 * hw, yc + y * LH]), (uu, vv, h) => tP(uu, vv, h + lamH(j, k, vv)), { t: LT, bevel: .0006, slot: S.PLATE, skin: suitTorsoSkin, round: 0, inner: 0, crease: 44, skirt: .0012 }); });
      } else {
        // far: each row a band whose lower edge stands out (the rows still read)
        const nu = m.seg(30, 8), top = yc + LH / 2, bot = yc - LH / 2;
        m.grid(nu, 3, (u, v) => { const a = lerp(ac - half, ac + half, u); return v === 0 ? tP(a, top, LIFT) : v < .5 ? tP(a, lerp(top, bot, .5), LIFT + LTILT * .4) : v < .9 ? tP(a, bot, LIFT + LTILT + LT) : tP(a, bot, LIFT + .001); }, { slot: S.PLATE, skin: suitTorsoSkin, crease: 50, out: flat });
      }
    }
  }
}
const lamellarA = m => { if (m.lod === 2) lamFar(m); else lamellar(m, 0, 5); lamBind(m); }, lamellarB = m => { if (m.lod < 2) lamellar(m, 5, NROW); lacing(m); };
/** A leather binding over the top edge of the cuirass, front and back. */
function lamBind(m) {
  const top = lamRow(0) + LH / 2 - .003;
  for (const [ac, half] of [[0, FA(top)], [PI, BA(top)]]) { const n = m.seg(28, 8); m.tube(Array.from({ length: n + 1 }, (_, i) => tP(lerp(ac - half - .01, ac + half + .01, i / n), top, .0102)), .0027, { slot: S.RUBBER, skin: suitTorsoSkin, sides: m.keep(0) ? 6 : 4, n: m.seg(40, 10), crease: 70, flat: .75 }); }
}
function lamFar(m) { for (const [ac, half] of [[0, .9], [PI, .96]]) for (let b = 0; b < 3; b++) { const top = 1.437 - b * .135, bot = top - .135; m.grid(m.seg(30, 6), 2, (u, v) => { const a = lerp(ac - half, ac + half, u); return v === 0 ? tP(a, top, LIFT) : v < .9 ? tP(a, bot, LIFT + LTILT + LT) : tP(a, bot, LIFT); }, { slot: S.PLATE, skin: suitTorsoSkin, crease: 50, out: flat }); } }
/** A leather thong along every row, through the upper part of the plates (over the raised plates, sunk on the lower ones): rhythm at 3 to 7 m. */
function lacing(m) {
  if (m.lod > 0) return;
  for (let j = 0; j < NROW; j++) { const yc = lamRow(j), vv = yc + .012;
    for (const [ac, half] of [[0, FA(yc)], [PI, BA(yc)]]) { const list = arcSplit(yc, ac - half, ac + half, .008, .0205), P = [];
      P.push(tP(ac - half + .004, vv, lamH(j, 0, vv) + LT + .0002));
      list.forEach(([a], k) => P.push(tP(a, vv, lamH(j, k, vv) + LT + (k & 1 ? .0009 : .0016))));
      P.push(tP(ac + half - .004, vv, lamH(j, list.length - 1, vv) + LT + .0002));
      m.tube(P, .00125, { slot: S.RUBBER, skin: suitTorsoSkin, sides: 4, n: P.length * 2, cap: true, crease: 80, flat: .7 }); } }
}

// ---------------------------------------------------------------- the mail skirt below the belt: two halves over the sides and the back, open in front
const SK = y => { const k = sstep(.985, .85, y) ** .65, f = .012 * sstep(.999, .972, y) + .016 * sstep(.972, .945, y); return [lerp(.171, .242, k) + f, lerp(.131, .156, k) + f, lerp(.128, .174, k) + f]; };
const skHem = u => lerp(.872, .932, sstep(.3, .8, u));
const skP = (s, u, v, h) => { const y = lerp(1.015, skHem(u), v), r = SK(y), a = s * lerp(1.6, PI - .05, u); return ringPt(a, y, r[0] + h, r[1] + h, r[2] + h, .004); };
/** Each half hangs from the belt and moves with it, like the belt. It is cut for riding: open over the front of the hip, long over the side,
 *  short behind (the thigh swings under it in a slide or a sprint), and wide below the belt (room for the hip). A skirt on the leg's own weights
 *  rose through the belt instead. */
const skSkin = () => BSK;
function skirt(m) {
  for (const s of [-1, 1]) {
    const sk = skSkin(s), nu = m.seg(22, 6), nv = m.seg(14, 2);
    m.grid(nu, nv, (u, v) => skP(s, u, v, 0), { slot: S.METAL, skin: sk, crease: 180, noEdge: true, out: flat, ao: (x, y) => .5 + .35 * sstep(.9, .99, y) });
    if (m.keep(1)) m.grid(nu, nv, (u, v) => skP(s, u, v, -.0018), { slot: S.METAL, skin: sk, crease: 180, noEdge: true, out: (x, y, z) => [-x, 0, -(z - .004)], ao: .3 });
    // the hem: a rolled edge of rings
    if (m.keep(1)) m.tube(Array.from({ length: 21 }, (_, i) => skP(s, i / 20, 1, -.0004)), .0022, { slot: S.METAL, skin: sk, sides: m.keep(0) ? 5 : 3, n: m.seg(40, 12), crease: 70, noEdge: true });
  }
}

// ---------------------------------------------------------------- belt: wide leather, woven band, forged buckle, interlace mounts, pouch, seax
const BELT = [.188, .149, .142], BELT_Y = 1.0;
const bR = (a, y, off) => ringPt(a, y, BELT[0] + off, BELT[1] + off, BELT[2] + off, .004);
const BELT_H = .0112, BSK = W1(torsoSkin(0, BELT_Y));
function belt(m) {
  const n = m.seg(72, 18), P = [[1.0272, .0008], [1.0262, .0058], [1.0238, .0098], [1.012, .0112], [BELT_Y, .0114], [.988, .0112], [.9762, .0098], [.9738, .0058], [.9728, .0008]];
  m.loft((m.lod === 2 ? [P[0], P[2], P[4], P[6], P[8]] : P).map(([y, off]) => Array.from({ length: n }, (_, i) => bR(i / n * TAU - PI, y, off))), { slot: S.RUBBER, skin: BSK, crease: m.keep(0) ? 40 : 70, out: flat, ao: .95 });
  // the woven band (the side's colour), interrupted at the buckle
  if (m.keep(1)) { const nb = m.seg(64, 16); m.grid(nb, 3, (u, v) => { const a = lerp(.3, TAU - .3, u), y = BELT_Y + lerp(.008, -.008, v); return bR(a, y, BELT_H + (v === 0 || v === 1 ? .0006 : .0016)); }, { slot: S.TEAM, skin: BSK, crease: 60, noEdge: true, out: flat }); }
  // the buckle: a D-shaped forged frame, its bar and prong, the strap end passing through
  const bm = (u, v, h) => bR(u / (BELT[1] + .012), v, BELT_H + h);
  const frame = [], N = m.keep(0) ? 26 : 12; for (let i = 0; i <= N; i++) { const t = i / N * TAU, c = Math.cos(t), s = Math.sin(t); frame.push(bm(-.012 + (c > 0 ? c * .03 : c * .016), BELT_Y + s * .031 * (c > 0 ? 1 : .96), .0045)); }
  m.tube(frame, .0042, { slot: S.ACCENT, skin: BSK, sides: m.keep(0) ? 7 : 4, n: m.seg(36, 12), cap: false, crease: 60 });
  m.tube([bm(-.012, BELT_Y - .03, .0045), bm(-.012, BELT_Y + .03, .0045)], .0036, { slot: S.ACCENT, skin: BSK, sides: m.keep(0) ? 6 : 4, n: 4 });
  m.tube([bm(-.012, BELT_Y, .0082), bm(.006, BELT_Y + .0005, .0042), bm(.019, BELT_Y, .0012)], t => .0028 * (1 - .4 * t), { slot: S.ACCENT, skin: BSK, sides: 5, n: 6 });
  // the plate behind the frame (bronze, an interlace in relief)
  m.plate([[-.07, -.024], [-.02, -.024], [-.016, -.02], [-.016, .02], [-.02, .024], [-.07, .024], [-.074, .02], [-.074, -.02]].map(([u, v]) => [u, BELT_Y + v]), bm, { t: .0028, bevel: .0011, slot: S.ACCENT, skin: BSK, round: m.keep(0) ? 1 : 0, inner: 1, dome: .0008, crease: 46 });
  if (m.keep(0)) trefoil(m, (u, v, h) => bm(u, v, h), -.045, BELT_Y, .017 / 1, .0012, .0028, { skin: BSK });
  // mounts: small bronze plates with an interlace knot, round the belt
  for (const a of [-1.3, -.66, .66, 1.3, PI - 1.15, -1.6]) {
    const ma = (u, v, h) => bR(a + u / (BELT[0] * .9), v, BELT_H + .0013 + h);
    m.plate([[-.0125, -.0165], [.0125, -.0165], [.0145, -.012], [.0145, .012], [.0125, .0165], [-.0125, .0165], [-.0145, .012], [-.0145, -.012]].map(([u, v]) => [u, BELT_Y + v]), ma, { t: .0024, bevel: .001, slot: S.ACCENT, skin: BSK, round: m.keep(0) ? 1 : 0, inner: 1, dome: .0006, crease: 46 });
    if (m.keep(0)) trefoil(m, ma, 0, BELT_Y, .0105, .00085, .0046, { skin: BSK });
  }
  // a leather pouch on the belt, left hip toward the back; a bronze toggle
  { const a = -2.05, c = bR(a, BELT_Y, BELT_H + .029); buildPouch(m, .074, .082, .032, T(c[0], BELT_Y - .006, c[2], 0, PI - a, 0), { slot: S.RUBBER, slotFlap: S.RUBBER, slotTab: S.ACCENT, skin: BSK, flap: .42 }); }
  // the seax: a long single-edged knife in its leather sheath, laid flat across the back of the belt, the grip toward his right
  { const sm = (u, v, h) => bR(u, v, BELT_H + .0016 + h), A0 = PI - .36, A1 = PI + .5;
    const lo = u => { const t = clamp((u - A0) / (A1 - A0), 0, 1); return BELT_Y - .0155 + .022 * t ** 1.8; }, hi = u => { const t = clamp((u - A0) / (A1 - A0), 0, 1); return BELT_Y + .0145 - .006 * t ** 3; };
    panel(m, sm, A0, A1, lo, hi, { t: .0055, nu: m.seg(16, 5), nv: m.seg(4, 2), slot: S.RUBBER, skin: BSK, out: flat, edge: .12, round: .45, dome: .002, crease: 50 });
    if (m.keep(1)) { panel(m, (u, v, h) => sm(u, v, h + .0008), A0 - .005, A0 + .07, u => lo(u) - .0015, u => hi(u) + .0015, { t: .0064, nu: 4, nv: 2, slot: S.ACCENT, skin: BSK, out: flat, edge: .15, round: .3 });
      panel(m, (u, v, h) => sm(u, v, h + .0008), A1 - .1, A1 + .008, u => lo(u) - .001, u => hi(u) + .001, { t: .006, nu: 4, nv: 2, slot: S.ACCENT, skin: BSK, out: flat, edge: .15, round: .5 }); }
    const g0 = sm(A0 + .01, BELT_Y + .002, .006), g1 = sm(A0 - .34, BELT_Y + .004, .007);
    m.tube([g0, sm(A0 - .17, BELT_Y + .0035, .0068), g1], t => .0085 * (1 - .12 * Math.sin(t * PI)), { slot: S.RUBBER, skin: BSK, sides: m.keep(0) ? 8 : 5, n: m.seg(8, 3), crease: 60 });
    for (const t of m.keep(1) ? [0, 1] : [1]) { const p = t ? g1 : g0; m.ell(p, [.0105, .0105, .0105], { slot: S.ACCENT, skin: BSK, nu: m.keep(0) ? 10 : 6, nv: 5 }); } }
}

// ---------------------------------------------------------------- the fur mantle: shrink-wrapped over the shoulders and the upper back, locks of fur in rows
// The mantle's surface is cast along rays from the chest centre onto the outermost of the body's layers (mail, lamellar, pauldrons, sleeves) and kept a
// regular height above them; valleys are bridged (the fur spans them). Same weights as the body under it: nothing can pass through it.
const MC = [0, 1.28, .012], A0 = 2.5, MGAP = .014;
function hullD(x, y, z) {
  let d = 1e9;
  if (y > .98 && y < 1.62) { const yy = Math.min(y, 1.555), a = Math.atan2(x, -(z - .004)), L = .0152 * (1 - sstep(1.44, 1.5, yy)) + .004, p = tP(a, yy, L); d = Math.hypot(x, z - .004) - Math.hypot(p[0], p[2] - .004) + Math.max(0, y - 1.555) * .5; }
  for (const s of [-1, 1]) {
    { const ax = s * .203, ay0 = 1.46, ay1 = 1.17, t = clamp((ay0 - y) / (ay0 - ay1), 0, 1), cy = lerp(ay0, ay1, t), cx = lerp(ax, s * .2, t); d = Math.min(d, Math.hypot(x - cx, y - cy, z) - .079); }
    d = Math.min(d, Math.hypot(x - s * .205, (y - 1.425) / .96, z / 1.06) - .098);
  }
  return d;
}
const mAng = u => PI + lerp(-A0, A0, u);
function guide(u, v) { const a = mAng(u), s = Math.sin(a), c = Math.cos(a), sw = s * s, fw = c > 0 ? c * c : 0, bw = c < 0 ? c * c : 0, yh = sw * 1.448 + bw * 1.19 + fw * 1.35;
  return ringPt(a, lerp(1.518, yh, v), lerp(.1, .31, Math.sin(v * PI / 2)), lerp(.1, .17, v), lerp(.11, .17, v), .004); }
let MT = null;
const MNU = 48, MNV = 20;
function mantleField() {
  if (MT) return MT;
  const T0 = new Float32Array((MNU + 1) * (MNV + 1)), D = [];
  for (let j = 0; j <= MNV; j++) for (let i = 0; i <= MNU; i++) {
    const g = guide(i / MNU, j / MNV * 1.3 - .05), dir = norm(sub(g, MC)); D.push(dir);
    // coarse march inward, then bisection: the outermost point where the body's layers come within MGAP
    const f = t => hullD(MC[0] + dir[0] * t, MC[1] + dir[1] * t, MC[2] + dir[2] * t) - MGAP;
    let t = .5; while (t > .02 && f(t) >= 0) t -= .012;
    let a = t, b = Math.min(.5, t + .012); for (let k = 0; k < 7; k++) { const c = (a + b) / 2; if (f(c) >= 0) b = c; else a = c; }
    T0[j * (MNU + 1) + i] = b + .002;
  }
  // bridge the valleys: a cell never sits lower than the mean of its neighbours (a fur pelt spans the hollow between neck and shoulder)
  let T1 = Float32Array.from(T0);
  for (let it = 0; it < 10; it++) { const T2 = Float32Array.from(T1); for (let j = 1; j < MNV; j++) for (let i = 1; i < MNU; i++) { const q = j * (MNU + 1) + i, mn = (T1[q - 1] + T1[q + 1] + T1[q - MNU - 1] + T1[q + MNU + 1]) / 4; T2[q] = Math.max(T0[q], .5 * T1[q] + .5 * Math.max(T1[q], mn)); } T1 = T2; }
  MT = { T: T1, D };
  return MT;
}
/** Point of the mantle at (u, v) (v may run past 1: the locks of the hem hang below it), h above its surface. */
const mBase = (u, v) => { const F = mantleField(), x = clamp(u, 0, 1) * MNU, y = clamp((v + .05) / 1.3, 0, 1) * MNV, i = Math.min(MNU - 1, Math.floor(x)), j = Math.min(MNV - 1, Math.floor(y)), fx = x - i, fy = y - j, q = j * (MNU + 1) + i;
  const L = (a, b, c, d) => lerp(lerp(a, b, fx), lerp(c, d, fx), fy), t = L(F.T[q], F.T[q + 1], F.T[q + MNU + 1], F.T[q + MNU + 2]), dd = [0, 1, 2].map(k => L(F.D[q][k], F.D[q + 1][k], F.D[q + MNU + 1][k], F.D[q + MNU + 2][k])), d = norm(dd);
  return [MC[0] + d[0] * t, MC[1] + d[1] * t, MC[2] + d[2] * t]; };
const mP = (u, v, h = 0) => { const p = mBase(u, v); if (!h) return p; const n = nrm(mBase, u, v, sub(p, MC)); return [p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h]; };
/** The mantle's weights: the body's under it, but resting on the shoulders: the neck's share goes to the chest (a pelt does not follow the
 *  head; the aventail's lower half, laid on it, does the same). The outer shoulder follows the arm half way (the pauldrons under it do). */
const mantleSkin = (x, y) => { const w = .2 * sstep(.14, .32, Math.abs(x)) * sstep(1.33, 1.47, y), b = torsoSkin(x, y), M = new Map(), add = (k, a) => M.set(k, (M.get(k) || 0) + a);
  for (let i = 0; i < b.length; i += 2) add(b[i] === B.NEC ? B.CHE : b[i], b[i + 1] * (1 - w)); if (w > 0) M.set(x < 0 ? B.UAL : B.UAR, w); return packW(M); };
const BROOCH = [.955, .5], brU = u => clamp(u, 0, 1);
const MV0 = .085;
function mantle(m) {
  const nu = m.seg(48, 14), nv = m.seg(14, 4), sk = (u, v, x, y) => mantleSkin(x, y);
  // the pelt starts under the aventail's hem (MV0 < AVV): its top band would only stand through the mail at the sides of the neck
  patch(m, (u, v) => mP(u, v, 0), 0, 1, MV0, 1, nu, nv, { slot: S.PLATE2, skin: sk, out: (x, y, z) => sub([x, y, z], MC), ao: (u, v) => .38 + .14 * sstep(.2, .8, v) });
  if (m.keep(1)) patch(m, (u, v) => mP(u, v, -.0042), 0, 1, MV0 + .01, 1, nu, nv, { slot: S.TEAM, skin: sk, out: (x, y, z) => sub(MC, [x, y, z]), ao: .55 });
  // the rolled edges join the fur and the lining (front edges and hem)
  if (m.keep(1)) { const ring = []; const ne = m.seg(24, 8), nh = m.seg(48, 14);
    for (let i = 0; i <= ne; i++) ring.push([0, lerp(MV0 + .03, 1, i / ne)]); for (let i = 1; i <= nh; i++) ring.push([i / nh, 1]); for (let i = ne - 1; i >= 0; i--) ring.push([1, lerp(MV0 + .03, 1, i / ne)]);
    const V = [], F = []; ring.forEach(([u, v]) => { const n = nrm(mBase, u, v, sub(mBase(u, v), MC)), p = mBase(u, v), out = u === 0 ? -1 : u === 1 ? 1 : 0; const e = sub(mBase(u === 0 ? .0001 : u === 1 ? .9999 : u, v), p);
      void e; for (const [h, k] of [[.0002, 0], [-.0021, .0026], [-.0044, 0]]) { const side = v === 1 && u > 0 && u < 1 ? norm(sub(mBase(u, 1.02), p)) : norm(sub(mBase(u, v), mBase(u === 0 ? .01 : .99, v))); V.push([p[0] + n[0] * h + side[0] * k, p[1] + n[1] * h + side[1] * k, p[2] + n[2] * h + side[2] * k]); void out; } });
    for (let i = 0; i < ring.length - 1; i++) for (let k = 0; k < 2; k++) { const a = i * 3 + k, b = a + 1, c = a + 3, d = c + 1; F.push(a, c, b, b, c, d); }
    m.surf(V, F, { slot: S.PLATE2, skin: mantleSkin, crease: 180, ao: .5, out: (x, y, z) => sub([x, y, z], MC) }); }
}
/** Locks of fur: tapered, flattened, laid down the mantle and lifted toward their tips; rows like shingles (each row's tips over the next row's roots),
 *  a gap between the locks of a row; the last row hangs past the hem. Each lock is rigid on the weights of its root. */
function lock(m, P, u, v, L, W, lift, seed, o) {
  const cu = (hash(seed, 3) - .5) * .45 * W, wv = (hash(seed, 5) - .5) * .8 * W, p0 = P(u, v, -.0004), p1 = P(u + cu * .3 + wv, v + L * .4, .0034 + lift * .45), p2 = P(u + cu * .8 - wv * .7, v + L * .78, .0035 + lift * .75), p3 = P(u + cu, v + L, lift + .002);
  const tan = norm(sub(p3, p0)), nn = norm(sub(P(u, v, .01), P(u, v, 0))), lat = norm(cross(tan, nn));
  const vc = t => Math.min(.995, t), C = [p0, p1, p2, p3], Bs = [P(u, vc(v), 0), P(u + cu * .3 + wv, vc(v + L * .4), 0), P(u + cu * .8 - wv * .7, vc(v + L * .78), 0), P(u + cu, vc(v + L), 0)];
  const under = (x, y, z) => { let best = 1e9, bp = Bs[0]; for (let k = 0; k < 3; k++) { const a = C[k], b = C[k + 1], ab = sub(b, a), t = clamp(((x - a[0]) * ab[0] + (y - a[1]) * ab[1] + (z - a[2]) * ab[2]) / (ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2 || 1), 0, 1), q = [a[0] + ab[0] * t, a[1] + ab[1] * t, a[2] + ab[2] * t], d = (x - q[0]) ** 2 + (y - q[1]) ** 2 + (z - q[2]) ** 2; if (d < best) { best = d; bp = [lerp(Bs[k][0], Bs[k + 1][0], t), lerp(Bs[k][1], Bs[k + 1][1], t), lerp(Bs[k][2], Bs[k + 1][2], t)]; } } return bp; };
  const r = t => W * .5 * (t < .2 ? .35 + 3.25 * t : 1 - .94 * ((t - .2) / .8) ** 1.25), tipAo = .78 + .22 * hash(seed, 9);
  m.tube([p0, p1, p2, p3], r, { slot: S.PLATE2, skin: (x, y, z) => { const b = under(x, y, z); return o.skin(b[0], b[1], b[2]); }, sides: m.keep(0) ? 5 : 4, n: m.keep(0) ? 7 : 4, flat: .4, up: lat, crease: 80, noEdge: true, ao: (x, y, z) => { const d = Math.hypot(x - p0[0], y - p0[1], z - p0[2]) / Math.max(1e-3, Math.hypot(p3[0] - p0[0], p3[1] - p0[1], p3[2] - p0[2])); return lerp(.42, tipAo, clamp(d, 0, 1) ** .8); } });
}
const brooch3 = () => mP(BROOCH[0], BROOCH[1]);
function furRows(m, r0, r1) {
  const ROWS = [[.18, 34], [.28, 37], [.38, 39], [.48, 40], [.58, 41], [.68, 42], [.78, 43], [.88, 44]], br = brooch3();
  if (m.lod === 0) {
    for (let j = r0; j < Math.min(r1, ROWS.length); j++) { const [v, n] = ROWS[j];
      for (let i = 0; i < n; i++) { const u = (i + .5 + (j % 2) * .5) / (n + .5), seed = j * 97 + i; if (u > .985) continue;
        const p = mP(u, v); if (Math.hypot(p[0] - br[0], p[1] - br[1], p[2] - br[2]) < .042) continue;
        const a = mAng(u), side = Math.sin(a) ** 2 * (Math.cos(a) > -.2 ? 1 : .3), last = j === ROWS.length - 1, L = (.17 + .05 * hash(seed, 1) + (last ? .05 : 0)) * (1 - .38 * side), q = mP(u + 1 / (n + .5), v), W = Math.min(.03, 1.1 * Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2])) * (.86 + .14 * hash(seed, 2));
        lock(m, mP, u, v, L, W, .012 + .004 * hash(seed, 4) + .0009 * j, seed, { skin: (x, y) => mantleSkin(x, y) }); } }
  } else if (r0 === 0) {
    // far: rows of fur as bands whose lower edge is cut into locks
    const rows = m.lod === 1 ? [.2, .42, .64, .86] : [.3, .75], nu = m.seg(60, 14);
    rows.forEach((v0, j) => { const v1 = v0 + .2;
      m.grid(nu, 2, (u, t) => { const ph = (u * nu / 2 + (j % 2) * .5) % 1, tip = (1 - Math.abs(ph - .5) * 2) ** 1.5; return t === 0 ? mP(u, v0 - .02, .001) : t < .9 ? mP(u, lerp(v0, v1, .55), .007) : mP(u, v1 + .07 * tip, .004 + .008 * tip); }, { slot: S.PLATE2, skin: (x, y) => mantleSkin(x, y), crease: 60, noEdge: true, out: (x, y, z) => sub([x, y, z], MC), ao: (x, y) => .55 + .3 * hash(Math.round(x * 300), Math.round(y * 300)) }); });
  }
}
const furA = m => furRows(m, 0, 2), furB = m => { if (m.lod === 0) furRows(m, 2, 4); }, furC = m => { if (m.lod === 0) furRows(m, 4, 6); }, furD = m => { if (m.lod === 0) furRows(m, 6, 8); };
/** The brooch: a flat bronze disc laid on the fur at his left collarbone, a niello field, an interlace knot, a boss; rigid on the mantle's weights there. */
function brooch(m) {
  const [u, v] = BROOCH, p = mP(u, v, 0), n = nrm(mBase, u, v, sub(p, MC)), M = faceTo(p, n, [0, 1, 0]), sk = (x, y) => mantleSkin(x, y);
  m.revolve([[.0006, .0052], [.0205, .0052], [.0225, .0058], [.0262, .0056], [.0285, .0038], [.029, .0005], [.0282, -.008]], { sides: m.keep(0) ? 28 : 12, slot: S.ACCENT, skin: sk, m: M, crease: 46 });
  if (!m.keep(1)) return;
  m.revolve([[.0006, .0059], [.0198, .0059], [.0201, .0055]], { sides: m.keep(0) ? 24 : 10, slot: S.VISOR, skin: sk, m: M, crease: 60 });
  const fm = (x, z, h) => { const e = M.elements; return [e[0] * x + e[4] * h + e[8] * z + e[12], e[1] * x + e[5] * h + e[9] * z + e[13], e[2] * x + e[6] * h + e[10] * z + e[14]]; };
  trefoil(m, (x, z, h) => fm(x, z, h), 0, 0, .0158, .0014, .0077, { skin: sk });
  m.ell(fm(0, 0, .0072), [.0042, .0028, .0042], { slot: S.ACCENT, skin: sk, nu: 10, nv: 5 });
  if (m.keep(0)) for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; m.ell(fm(Math.cos(a) * .0243, Math.sin(a) * .0243, .006), [.0013, .0011, .0013], { slot: S.ACCENT, skin: sk, nu: 5, nv: 3 }); }
}

// ---------------------------------------------------------------- the helm: forged shell, comb, a face mask riveted on (spectacles, nasal, breaths), brow band
const H = B.HEA, HAM = tileNoise(31, 22);
/** Eye openings: almond shaped, the inner corner a little lower (a stern look); lon = s (EC + EW cos a). */
const EC = .36, EW = .215, EH = .094, EY = .07;
const eyeAt = (s, a, k = 1, dl = 0) => [s * (EC + EW * k * Math.cos(a)), EY + (EH * k + dl) * Math.sin(a) * (1 - .28 * Math.abs(Math.cos(a))) + .024 * Math.cos(a) * (a > 0 && a < PI ? .4 : 1)];
const eyeW = (lon, lat) => { const q = ((Math.abs(lon) - EC) / (EW * 1.05)) ** 2 + ((lat - EY + .01) / (EH * 1.15)) ** 2; return q < 1 ? .5 + .5 * Math.cos(PI * Math.sqrt(q)) : 0; };
/** The mask: the face is covered by a second plate riveted over the shell (its edge runs from the temples down the cheeks): a few mm higher. */
const MASK = lon => sstep(1.32, 1.12, Math.abs(lon));
const HOFF = (lon, lat) => .0172 + .0026 * sstep(.4, 1.3, lat) - .0026 * sstep(1.0, 1.45, lat) + .0065 * sstep(-.42, -.66, lat) * sstep(1.4, 2.4, Math.abs(lon))
  + .0022 * MASK(lon) * sstep(.36, .3, lat) - .0085 * eyeW(lon, lat) + .0046 * Math.exp(-((lon / .085) ** 2)) * sstep(.33, .2, lat) * sstep(-.36, -.26, lat) + .003 * Math.max(0, Math.cos(lon)) * sstep(-.3, -.75, lat)
  + .0006 * (HAM(lon / TAU + .5, lat / PI + .5) - .5) * (1 - eyeW(lon, lat)) + COMB * combW(lon, lat);
/** The comb: the shell itself is raised along the middle of the head (one forged piece), from the brow band over the crown to the nape. */
const COMB = .0058, combW = (lon, lat) => { const x = Math.sin(lon) * Math.cos(lat) * .1, c = Math.cos(lon); return Math.exp(-((x / .0105) ** 2)) * (c > 0 ? sstep(.43, .56, lat) : lerp(sstep(.43, .56, lat), sstep(.12, .3, lat), Math.min(1, -c * 1.4))); };
const hp = (lon, lat, off = 0) => skullPt(lon, lat, HOFF(lon, lat) + off, 0);
const hLo = lon => lerp(-.97, -.6, sstep(.95, 1.85, Math.abs(lon)));
const hN = (lon, lat) => { const p = hp(lon, lat), a = hp(lon + .002, lat), b = hp(lon, lat + .002), n = norm(cross(sub(a, p), sub(b, p))), o = outHead(...p); return n[0] * o[0] + n[1] * o[1] + n[2] * o[2] < 0 ? [-n[0], -n[1], -n[2]] : n; };
const hm = (lon, lat, h) => { const p = hp(lon, lat), n = hN(lon, lat); return [p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h]; };
const sag = th => { const dir = norm([0, Math.sin(th), -Math.cos(th)]); return [Math.atan2(dir[0], -dir[2]), Math.asin(dir[1])]; };
const BAND = [.29, .44];
/** The mask's edge: from the brow band down the cheek to the rim, (lon, lat) for t in 0..1. */
const maskEdge = (s, t) => [s * lerp(1.17, 1.27, t), lerp(BAND[0] - .005, hLo(1.2) + .02, t)];
function helm(m) {
  const nu = m.lod === 0 ? 104 : m.lod === 1 ? 40 : 18, nv = m.lod === 0 ? 38 : m.lod === 1 ? 13 : 6;
  const latAt = (lon, v) => v < .62 ? lerp(hLo(lon), .3, v / .62) : lerp(.3, PI / 2, (v - .62) / .38);
  m.grid(nu, nv, (u, v) => { const lon = u * TAU - PI; return hp(lon, latAt(lon, v)); }, { wrapU: true, capB: true, slot: S.PLATE, skin: H, crease: m.lod === 2 ? 50 : 30, out: outHead, ao: (x, y) => .74 + .26 * sstep(1.6, 1.74, y) });
  // the rim: a bronze roll round the lower edge
  m.tube(Array.from({ length: 61 }, (_, i) => { const lon = i / 60 * TAU - PI; return hp(lon, hLo(lon) + .012, -.0012); }), .0036, { slot: S.ACCENT, skin: H, sides: m.keep(1) ? 6 : 3, n: m.seg(80, 18), cap: false, crease: 80 });
}
/** The mask's features (its own build step): eyes, brows, mesh, the mask's edges, nasal, breaths, the comb's bead, the brow band. */
function helmFace(m) {
  // the eyes: a dark socket deep in the mask, a heavy forged brow over each
  for (const s of [-1, 1]) {
    const N = m.keep(0) ? 20 : 10;
    m.plate(Array.from({ length: N }, (_, i) => eyeAt(s, i / N * TAU, .98)), (u, v, h) => hm(u, v, .0012 + h), { t: .0008, bevel: .0003, slot: S.VISOR, skin: H, round: 0, inner: 0, crease: 50, noEdge: true, ao: .15 });
    // the brow: a heavy forged ridge over the eye, from the nasal to the temple
    if (m.lod < 2) { const NR = m.keep(0) ? 16 : 8; m.tube(Array.from({ length: NR + 1 }, (_, i) => { const a = s > 0 ? lerp(PI + .25, -.1, i / NR) : lerp(-.25, PI + .1, i / NR), q = Math.max(0, Math.sin(a)), [lo, la] = eyeAt(s, a, 1.12, .012 * q); return hm(lo, la, .0012 + .0018 * q); }), t => .0024 + .0022 * Math.sin(t * PI), { slot: S.PLATE, skin: H, sides: m.keep(0) ? 6 : 4, n: m.seg(24, 8), crease: 64, flat: .55 }); }
    // the dark mesh in front of the eyes: thin bars across the socket, sunk below the rim
    if (m.keep(0)) { for (const la of [.03, .075, .12]) m.tube([hm(s * .15, la, .0024), hm(s * EC, la, -.0032), hm(s * .58, la, .0024)], .0007, { slot: S.VISOR, skin: H, sides: 3, n: 6 });
      for (const lo of [.25, .36, .47]) m.tube([hm(s * lo, -.02, .0024), hm(s * lo, .075, -.0036), hm(s * lo, .17, .0024)], .0007, { slot: S.VISOR, skin: H, sides: 3, n: 6 }); }
    // the mask's edge: a raised step from the brow band down the cheek, a bronze bead along it
    if (m.lod < 2) { const P = Array.from({ length: 13 }, (_, i) => { const [lo, la] = maskEdge(s, i / 12); return hm(lo, la, .0004); }); m.tube(P, .0024, { slot: S.PLATE, skin: H, sides: m.keep(0) ? 5 : 3, n: m.seg(16, 6), flat: .55, crease: 60 }); }
  }
}
/** The rest of the mask (its own build step): nasal, breaths, the comb's bead, the brow band. */
function helmFace2(m) {
  // the nasal: from the brow band down over the nose, broadening at the tip; a bronze bead down its middle
  m.tube(Array.from({ length: 9 }, (_, i) => hm(0, lerp(.33, -.34, i / 8), .0024)), t => .0062 * (1 - .18 * t) + .0018 * sstep(.75, 1, t), { slot: S.PLATE, skin: H, sides: m.keep(0) ? 6 : 4, n: m.seg(16, 6), crease: 60, flat: .6 });
  if (m.keep(1)) m.tube(Array.from({ length: 7 }, (_, i) => hm(0, lerp(.28, -.3, i / 6), .009)), .0012, { slot: S.ACCENT, skin: H, sides: 4, n: m.seg(12, 5), crease: 70 });
  // breaths: two fans of four narrow slits each side of a ridge that runs down from the nasal to the chin
  if (m.lod < 2) { for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const lo = s * (.1 + i * .072), w = .0105, l0 = -.47 - .012 * i, l1 = -.6 - .016 * i, sk = s * .02 * i;
      m.plate([[lo - w, l0], [lo + w, l0], [lo + w + sk, l1], [lo - w + sk, l1]], (u, v, h) => hm(u, v, .0002 + h), { t: .0007, bevel: .0003, slot: S.VISOR, skin: H, round: 0, inner: 0, crease: 50, noEdge: true }); }
    m.tube(Array.from({ length: 6 }, (_, i) => hm(0, lerp(-.38, -.82, i / 5), .0004)), .0026, { slot: S.PLATE, skin: H, sides: m.keep(0) ? 5 : 3, n: m.seg(10, 4), flat: .55, crease: 60 }); }
  // the comb's crest: a bronze bead along the top of the raised ridge
  if (m.keep(1)) { const n = m.seg(40, 12), P = []; for (let i = 0; i <= n; i++) { const [lo, la] = sag(lerp(.66, PI - .32, i / n)); P.push(hm(lo, la, .0004)); }
    m.tube(P, .0019, { slot: S.ACCENT, skin: H, sides: 5, n: m.seg(48, 12), crease: 70 }); }
  // the brow band: a raised bronze band round the whole head over the eyes
  { const nb = m.seg(104, 18), P = [[BAND[0], -.0008], [BAND[0] + .008, .0028], [BAND[1] - .008, .0028], [BAND[1], -.0008]];
    m.grid(nb, 3, (u, v) => { const lon = u * TAU - PI, [la, h] = P[Math.round(v * 3)]; return hm(lon, la, h); }, { wrapU: true, slot: S.ACCENT, skin: H, crease: 55, out: outHead }); }
}
/** The interlace inlaid in the brow band (its own build step): two strands of cold light crossing over and under, iron pellets in the eyes. */
function helmBand(m) {
  if (!m.keep(0)) return;
  twist(m, (u, v, h) => hm(u, v, h), -PI, PI, (BAND[0] + BAND[1]) / 2, .043, 17, .00085, .0039, { skin: H, closed: true, per: 10, dip: .6 });
  for (let k = 0; k < 34; k++) { const lon = (k + .5) / 34 * TAU - PI; m.ell(hm(lon, (BAND[0] + BAND[1]) / 2, .003), [.0016, .0016, .0016], { slot: S.PLATE, skin: H, nu: 6, nv: 3 }); }
}

// ---------------------------------------------------------------- the aventail: one curtain of mail from under the helm's rim, flaring onto the shoulders
const memo = f => { const M = new Map(); return a => { const k = Math.round(a * 1e6); let r = M.get(k); if (!r) { r = f(a); M.set(k, r); } return r; }; };
const avTop = memo(lon => hp(lon, hLo(lon) + .1, -.0055)), avRim = memo(lon => hp(lon, hLo(lon) - .004, .0024));
const mU = a => { const aa = a < 0 ? a + TAU : a; return clamp((aa - PI + A0) / (2 * A0), 0, 1); };
const AVV = .12;
const AVH = new Map();
function avHem(a) { const k = Math.round(a * 1e6); let r = AVH.get(k); if (!r) { r = avHem0(a); AVH.set(k, r); } return r; }
function avHem0(a) {
  const front = tP(a, 1.442, .0152 + .006), k = sstep(.42, .6, Math.abs(a));
  if (k <= 0) return front;
  // where it leaves the bib for the mantle, spread the hem over the mantle's front edge (monotonic: no point bunched on another, no fold)
  const aa = Math.abs(a), ma = Math.sign(a || 1) * (aa < 1.1 ? .7 + (aa - .42) * .4 / .68 : aa), b = mP(mU(ma), AVV, .0075);
  return [lerp(front[0], b[0], k), lerp(front[1], b[1], k), lerp(front[2], b[2], k)];
}
/** Point of the aventail: u round the neck (0 = his back, through his left side), v from inside the helm (0) to the hem (1). */
function avBase(u, v) {
  const lon = u * TAU - PI;
  if (v < .08) { const t = v / .08, a = avTop(lon), b = avRim(lon); return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
  const t = (v - .08) / .92, P0 = avRim(lon), P3 = avHem(lon), r0 = Math.hypot(P0[0], P0[2] - .004), r3 = Math.hypot(P3[0], P3[2] - .004), dx = P0[0] / (r0 || 1), dz = (P0[2] - .004) / (r0 || 1);
  const P1 = [P0[0] + dx * .006, P0[1] - .05, P0[2] + dz * .006], P2 = [P3[0] - (P3[0] / (r3 || 1)) * .008, P3[1] + .026, P3[2] - ((P3[2] - .004) / (r3 || 1)) * .008];
  const c0 = (1 - t) ** 3, c1 = 3 * (1 - t) ** 2 * t, c2 = 3 * (1 - t) * t * t, c3 = t ** 3;
  return [0, 1, 2].map(k => c0 * P0[k] + c1 * P1[k] + c2 * P2[k] + c3 * P3[k]);
}
const avP = (u, v, h = 0) => { const p = avBase(u, v); if (!h) return p; const n = nrm(avBase, u, v, [p[0], v < .1 ? 0 : .3, p[2] - .004]); return [p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h]; };
const avSkin = (u, v, x, y) => { const wh = 1 - sstep(.1, .62, v), wb = sstep(.3, .75, v), M = new Map(); M.set(H, wh); addW(M, [B.NEC, 1], (1 - wh) * (1 - wb)); addW(M, mantleSkin(x, y), (1 - wh) * wb); return packW(M); };
function aventail(m) {
  const nu = m.seg(64, 14), nv = m.seg(12, 4);
  const nr = m.lod === 0 ? 28 : nv, row = v => Math.round(v * nr) & 1 && v > .1;
  patch(m, (u, v) => avP(u, v, m.lod === 0 && row(v) ? .0004 : 0), 0, 1, 0, 1, nu, nr, { wrapU: true, slot: S.METAL, skin: avSkin, out: (x, y, z) => [x, 0, z - .004], ao: (u, v) => (.42 + .4 * sstep(.05, .3, v)) * (m.lod === 0 && v > .1 ? (row(v) ? 1.12 : .8) : 1), noEdge: true });
  if (m.keep(1)) m.tube(Array.from({ length: 65 }, (_, i) => avP(i / 64, 1, -.0008)), .0021, { slot: S.METAL, skin: (x, y) => mantleSkin(x, y), sides: m.keep(0) ? 5 : 3, n: m.seg(96, 20), cap: false, crease: 70, noEdge: true });
}

// ---------------------------------------------------------------- arms: mail sleeves, layered pauldrons, forged bracers
const sleeveR = (m, s, u, y) => { let i = 1; while (i < ARM_ROWS.length - 1 && ARM_ROWS[i][0] > y) i++; const [y0, r0] = ARM_ROWS[i - 1], [y1, r1] = ARM_ROWS[i], r = lerp(r0, r1, clamp((y - y0) / (y1 - y0), 0, 1)), a = s > 0 ? PI / 2 - u : u - PI / 2;
  return r * (1 + .55 * (m.lod === 0 ? 1 : .5) * armFold(s)(a, y) + armAnat(s, a, y)); };
const slTop = u => 1.395 - .058 * (1 - Math.cos(u)) / 2, slHem = u => 1.074 + .008 * Math.max(0, Math.sin(u)) ** 2;
const slP = (m, s, u, v, h = 0) => { const y = lerp(slTop(u), slHem(u), v), R = sleeveR(m, s, u, y) + .0058 + h; return [armCx(s, y) + s * R * Math.cos(u), y, -R * 1.03 * Math.sin(u)]; };
function sleeves(m) {
  for (const s of [-1, 1]) {
    const ask = armSkin(s), nu = m.seg(28, 8), nv = m.seg(12, 4);
    // rows of mail: at LOD0 every other row stands a hair higher and lighter (the rows still read at 5 to 7 m; the rings are added up close)
    const nr = m.lod === 0 ? 52 : nv, row = v => Math.round(v * nr) & 1;
    patch(m, (u, v) => slP(m, s, u, v, m.lod === 0 && row(v) ? .0004 : 0), -PI, PI, 0, 1, nu, nr, { wrapU: true, slot: S.METAL, skin: (u, v, x, y) => ask(x, y), out: (x, y, z) => [x - s * .2, 0, z], ao: (u, v) => (.5 + .3 * sstep(.4, .1, v)) * (m.lod === 0 ? (row(v) ? 1.12 : .78) : 1) });
    if (m.keep(1)) m.tube(Array.from({ length: 29 }, (_, i) => slP(m, s, i / 28 * TAU - PI, 1, -.0004)), .0021, { slot: S.METAL, skin: ask, sides: m.keep(0) ? 5 : 3, n: m.seg(48, 14), cap: false, crease: 70, noEdge: true });
  }
}
const shC = s => (u, v, h) => { const R = .08 + h, c = Math.cos(v), fl = 1 - .1 * sstep(.4, 1, v); return [s * (.205 + R * fl * Math.cos(u) * c), 1.425 + R * Math.sin(v) * .96, R * 1.06 * Math.sin(u) * c]; };
function pauldrons(m) {
  for (const s of [-1, 1]) {
    const cap = shC(s), ask = armSkin(s), out = () => [s, .25, 0];
    // the leather under the iron, then four lames, each over the one below; a bronze edge on the last, an interlace on the third
    m.plate([[-1.22, -.9], [1.22, -.9], [1.25, .2], [1.0, .75], [.35, 1.05], [-.35, 1.05], [-1.0, .75], [-1.25, .2]], (u, v, h) => cap(u, v, h + .0035), { t: .0036, bevel: .0015, slot: S.RUBBER, skin: ask, crease: 46, out, round: m.keep(0) ? 1 : 0, inner: 1, dome: .001 });
    const L = [[.5, .12, 1.18], [.2, -.24, 1.24], [-.17, -.58, 1.28], [-.52, -.95, 1.3]];
    L.forEach(([v1, v0, w], i) => { if (m.lod === 2 && (i === 1)) return; const dh = .0135 - .0028 * i;
      m.plate([[-w, v0], [-w * .84, v0], [-w * .4, v0], [0, v0], [w * .4, v0], [w * .84, v0], [w, v0], [w * 1.01, v1 - .05], [w * .9, v1], [-w * .9, v1], [-w * 1.01, v1 - .05]], (u, v, h) => cap(u, v, h + dh), { t: .0028, bevel: .0012, slot: S.PLATE, skin: ask, crease: 46, out, dome: .0012, inner: 1, round: m.keep(0) ? 1 : 0 });
      if (i === 3 && m.keep(1)) m.tube(Array.from({ length: 15 }, (_, k) => cap(lerp(-w * .97, w * .97, k / 14), v0 + .028, dh + .0032)), .0018, { slot: S.ACCENT, skin: ask, sides: 4, n: m.seg(24, 8), crease: 70 });
      if (i === 2 && m.keep(0)) twist(m, (u, v, h) => cap(u, v, h), -w * .82, w * .82, (v0 + v1) / 2 - .015, .07, 6, .0009, dh + .0031, { slot: S.ACCENT, skin: ask, per: 10 }); });
  }
}
const vbR = y => lerp(.0585, .0685, (y - .93) / .17);
const vb = (s, u, y, h) => { const R = vbR(y) + h; return [s * .2 + s * R * Math.cos(u), y, -R * 1.05 * Math.sin(u)]; };
function bracers(m) {
  for (const s of [-1, 1]) {
    const F = s < 0 ? B.FAL : B.FAR, out = (px, py, pz) => [px - s * .2, 0, pz];
    // leather sleeve under the iron (closed, laced on the inside), the forged plate over the outer half, its interlace band
    m.loft([[.931, .0004], [.934, .0028], [1.086, .0028], [1.09, .0004]].map(([y, h]) => Array.from({ length: m.seg(24, 8) }, (_, i) => vb(s, i / m.seg(24, 8) * TAU - PI, y, h))), { slot: S.RUBBER, skin: F, crease: 60, out });
    panel(m, (u, y, h) => vb(s, u, y, h + .0028), -1.62, 1.62, .94, 1.08, { t: .0036, nu: m.seg(16, 6), nv: m.seg(6, 2), slot: S.PLATE, skin: F, out, edge: .1, round: .35, dome: .0012, crease: m.keep(0) ? 32 : 50 });
    if (m.keep(1)) for (const y of [.986, 1.034]) m.tube(Array.from({ length: 13 }, (_, i) => vb(s, lerp(-1.45, 1.45, i / 12), y, .0028 + .0036 + .0012 + .0006 * Math.cos(lerp(-1.45, 1.45, i / 12)))), .0011, { slot: S.ACCENT, skin: F, sides: 4, n: m.seg(20, 8), crease: 70, noEdge: true });
    if (m.keep(0)) twist(m, (u, y, h) => vb(s, u, y, h + .0012 * Math.cos(u)), -1.42, 1.42, 1.01, .0135, 5, .00095, .0028 + .0036, { skin: F, pellets: true, per: 10 });
  }
}
/** Iron plates on the knuckles of the kit's glove (third person), a bronze rivet on each. */
function knuckles(m) {
  // (the kit glove's moulded knuckle guard takes the iron colour: slotKnuckle)
  void m;
}

// ---------------------------------------------------------------- legs: wraps crossed by thongs, iron knee cops, fur-trimmed boots
const LEGR = (() => { const t = tab([[.13, .052], [.18, .056], [.24, .06], [.28, .063], [.31, .065], [.345, .067], [.4, .07], [.47, .07], [.52, .071], [.57, .074], [.65, .083], [.75, .094], [.79, .098], [.85, .1]]); return y => t(y)[1]; })();
const legP = (s, u, y, r) => [s * .1 + r * Math.sin(u), y, -r * 1.04 * Math.cos(u)];
const legR2 = (s, u, y) => LEGR(y) * (1 + legAnat(s, u, y));
const WR0 = .292, WR1 = .444, WPITCH = .031, WW = .041;
function wraps(m) {
  for (const s of [-1, 1]) {
    const sk = legSkin(s), turns = (WR1 - WR0) / WPITCH + .9, nu = Math.round(turns * m.seg(26, 8)), V = [[0, .0042], [.07, .0078], [.5, .0068], [1, .0056]];
    const rows = m.lod === 2 ? [V[0], V[2], V[3]] : V;
    m.grid(nu, rows.length - 1, (u, v) => { const th = u * turns * TAU, [vv, off] = rows[Math.round(v * (rows.length - 1))], yc = WR0 + WW / 2 - .006 + th / TAU * WPITCH; let y = yc + (vv - .5) * WW; const top = WR1 - .092 * Math.max(0, -Math.cos(th)) ** 2; y = Math.min(Math.max(y, WR0 + .003 * vv), top - .003 * (1 - vv)); const a = s * th; return legP(s, a, y, legR2(s, a, y) + off); }, { slot: S.CLOTH2, skin: sk, crease: 70, out: (x, y, z) => [x - s * .1, 0, z], ao: (x, y) => .7 + .3 * hash(Math.round(y * 900), 1) });
    // the thongs crossing over the wraps (one always a little over the other), tied at the back under the knee
    if (m.keep(1)) for (const [dir, dh] of [[1, 0], [-1, .0018]]) { const P = []; for (let i = 0; i <= 40; i++) { const t = i / 40, a = s * (PI + dir * t * TAU * 1.5), y = Math.min(lerp(.3, .44, t), WR1 - .004 - .092 * Math.max(0, -Math.cos(a)) ** 2); P.push(legP(s, a, y, legR2(s, a, y) + .0098 + dh)); }
      m.tube(P, .0021, { slot: S.RUBBER, skin: sk, sides: m.keep(0) ? 5 : 3, n: m.seg(60, 16), flat: .55, crease: 70 }); }
  }
}
// ---------------------------------------------------------------- padded trousers: wool sewn in vertical channels over the suit's leg (same shape, offset),
// a woven band at the hem over the wraps, laced leather thigh guards with iron splints
const LEG_ROWS = tab([[.4, .07], [.47, .07], [.52, .071], [.57, .074], [.65, .083], [.75, .094], [.79, .098], [.85, .1], [.93, .096], [.985, .082]]);
/** A point of leg s at angle a (0 = front, sin a toward +x), height y, off metres over the suit's own leg (the kit's ring, without folds). */
const LR = [.4, .47, .52, .57, .65, .75, .79, .85, .93, .985];
/** Leg s at angle a and height y as the kit lofts it from its rings (no folds), before the join: point, outward direction, centre, radius. */
const ring0 = (s, a, y) => { const r = LEG_ROWS(y)[1], k = sstep(.9, 1.03, y), c = s * lerp(.1, .079, k), d = 1 + legAnat(s, a, y), S1 = Math.sin(a), C1 = Math.cos(a), e = 2 / 2.1, sx = Math.sign(S1) * Math.abs(S1) ** e, sz = Math.sign(C1) * Math.abs(C1) ** e;
  return [c + r * d * sx, (y > .6 ? .004 : 0) - r * 1.04 * (1 + .42 * k) * d * sz, sx, -sz, c, r]; };
const RING = new Map(), ringRow = (s, a, k) => { const key = s * 1e8 + Math.round(a * 1e5) * 16 + k; let q = RING.get(key); if (!q) { q = ring0(s, a, LR[k]); RING.set(key, q); } return q; };
const joinAt = (q, s, y, off) => legJoin([q[0] + off * q[2], y, q[1] + off * q[3]], s, q[4], q[5], sstep(.78, .85, y), .0016 + off);
/** A point off metres over the suit's leg: over whichever is further out, the smooth shape or the kit's straight run between its rings. */
const trP = (s, a, y, off) => { let k = 0; while (k < LR.length - 2 && y > LR[k + 1]) k++; const t = clamp((y - LR[k]) / (LR[k + 1] - LR[k]), 0, 1), q0 = joinAt(ringRow(s, a, k), s, LR[k], off), q1 = joinAt(ringRow(s, a, k + 1), s, LR[k + 1], off),
    pl = [lerp(q0[0], q1[0], t), y, lerp(q0[2], q1[2], t)], pc = joinAt(ring0(s, a, y), s, y, off), cx = s * lerp(.1, .079, sstep(.9, 1.03, y));
  return Math.hypot(pc[0] - cx, pc[2]) >= Math.hypot(pl[0] - cx, pl[2]) ? pc : pl; };
const yWrap = a => WR1 - .092 * Math.max(0, -Math.cos(a)) ** 2, NCH = 14, QH = .066;
const inner = (s, a) => sstep(.1, .45, -s * Math.sin(a)), trTop = (s, a) => lerp(.955, .79, inner(s, a));
/** Thigh guards: a shaped leather plate over the front and outer thigh, three iron splints riveted on, two straps round the back with a bronze
 *  buckle, a thong laced across its top edge. u = angle toward the outside of the leg. */
const CSTRAP = [.668], CU = [-.5, 1.4], cLo = u => .64 + .028 * ((u - .45) / .95) ** 2, cHi = u => .842 - .012 * ((u - .45) / .95) ** 2, CT = .0042, COFF = .006;
/** Where a thigh guard lies (1 under it and a little round it): the padding is pressed flat there. */
const cMask = (s, a, y) => { let u = s * a; u = ((u - CU[0] + PI) % TAU + TAU) % TAU + CU[0] - PI; return sstep(CU[0] - .16, CU[0] - .07, u) * sstep(CU[1] + .16, CU[1] + .07, u) * sstep(cLo(u) - .024, cLo(u) - .012, y) * sstep(cHi(u) + .024, cHi(u) + .012, y); };
/** Under the knee cop (front of the knee). */
const kMask = (a, y) => sstep(1.12, .98, Math.abs(((a + PI) % TAU + TAU) % TAU - PI)) * sstep(.452, .464, y) * sstep(.622, .61, y);
/** Padding of the trousers at (a, y): a puff in each channel, the seams sewn down; thin where it goes under the wraps and under the guards. */
const quilt = (s, a, y) => { const fu = ((s * a / TAU * NCH + .25) % 1 + 1) % 1, fy = (((y - .43) / QH) % 1 + 1) % 1; return (Math.sin(PI * fu) * Math.sin(PI * fy)) ** .38; };
const trH = (m, s, a, y) => { const puff = m.lod === 0 ? quilt(s, a, y) : .5, k = sstep(yWrap(a) - .006, yWrap(a) + .008, y);
  const flat = Math.max(cMask(s, a, y), 1 - sstep(yWrap(a) + .026, yWrap(a) + .036, y), kMask(a, y)), strap = Math.max(...CSTRAP.map(ys => sstep(.026, .013, Math.abs(y - ys))));
  const pad = lerp(lerp(lerp(.0024 + .0068 * puff, .0028, strap), .0024, flat), .0014, sstep(.3, .7, -s * Math.sin(a)) * sstep(.58, .64, y));
  return lerp(.0012, pad, k) * (1 - .65 * sstep(trTop(s, a) - .05, trTop(s, a), y)); };
function trousers(m, s) {
  {
    const sk = legSkin(s), nu = m.lod === 0 ? NCH * 5 : 16, nv = m.seg(40, 5);
    if (m.lod < 2) m.grid(nu, nv, (u, v) => { const a = u * TAU, y0 = yWrap(a) - .014, y = lerp(y0, trTop(s, a), v); return trP(s, a, y, trH(m, s, a, y)); },
      { wrapU: true, slot: S.CLOTH, skin: sk, crease: 70, out: (x, y, z) => [x - s * .1, 0, z], ao: m.lod === 0 ? (x, y, z) => .38 + .62 * quilt(s, Math.atan2(x - s * .1, -z), y) ** .5 : .85 });
  }
}
/** The woven band at the hem of both legs, just over the wraps: a zigzag of raised threads, a gold / bronze thread across it, a cord along each edge. */
function trBands(m) {
  for (const s of [-1, 1]) { const sk = legSkin(s);
    const nb = m.seg(96, 24), hb = (a, y) => .0066 + (m.lod === 0 ? .0007 * (Math.abs(((a * 30 / TAU + (y - yWrap(a)) * 80) % 2 + 2) % 2 - 1)) : 0);
    m.grid(nb, m.lod === 0 ? 4 : 1, (u, v) => { const a = u * TAU, y = yWrap(a) + .0012 + v * .024; return trP(s, a, y, hb(a, y)); }, { wrapU: true, slot: S.TEAM, skin: sk, crease: 60, out: (x, y, z) => [x - s * .1, 0, z], ao: .9 });
    if (m.keep(0)) { const P = []; for (let i = 0; i <= 72; i++) { const a = i / 72 * TAU; P.push(trP(s, a, yWrap(a) + (i % 2 ? .0195 : .0055), .0071)); } m.tube(P, .0009, { slot: S.ACCENT, skin: sk, sides: 5, n: 144, cap: false, crease: 80, noEdge: true }); }
    if (m.keep(0)) for (const dy of [.0016, .0234]) m.tube(Array.from({ length: 49 }, (_, i) => { const a = i / 48 * TAU; return trP(s, a, yWrap(a) + dy, .0068); }), .00125, { slot: S.ACCENT, skin: sk, sides: 5, n: m.seg(96, 24), cap: false, crease: 70, noEdge: true });
  }
}
function cuisses(m) {
  for (const s of [-1, 1]) {
    const sk = legSkin(s), map = (u, y, h) => trP(s, s * u, y, COFF + h), out = (x, y, z) => [x - s * .1, 0, z];
    panel(m, map, CU[0], CU[1], cLo, cHi, { t: CT, nu: m.seg(16, 5), nv: m.seg(8, 3), slot: S.RUBBER, skin: sk, out, edge: .1, round: .5, dome: .0012, crease: m.keep(0) ? 30 : 50 });
    if (m.lod === 2) continue;
    // the splints
    for (const uc of [0, .45, .9]) { const w = .1, lo = cLo(uc) + .014, hi = cHi(uc) - .012;
      panel(m, (u, y, h) => map(u, y, CT + .0008 + h), uc - w, uc + w, lo, hi, { t: .0022, nu: m.seg(4, 2), nv: m.seg(6, 2), slot: S.PLATE, skin: sk, out, edge: .25, round: .6, dome: .0006, crease: 50 });
      if (m.keep(0)) for (const y of [lo + .012, hi - .012]) m.ell(map(uc, y, CT + .0034), [.0019, .0019, .0019], { slot: S.ACCENT, skin: sk, nu: 6, nv: 3 }); }
    // two straps round the back of the thigh, a buckle on the outer side
    for (const y of CSTRAP) { const a0 = CU[1] - .13, a1 = TAU + CU[0] + .13, P = [];
      for (let i = 0; i <= 30; i++) { const u = lerp(a0, a1, i / 30), on = Math.max(sstep(CU[1] + .07, CU[1] - .01, u), sstep(TAU + CU[0] - .07, TAU + CU[0] + .01, u)); P.push(trP(s, s * u, y, lerp(.0054, COFF + CT + .0024, on))); }
      m.tube(P, .0058, { slot: S.RUBBER, skin: sk, sides: m.keep(0) ? 6 : 4, n: m.seg(48, 14), flat: .3, cap: true, crease: 50, up: [0, 1, 0] });
      if (m.keep(0)) { const b = (u, dy) => map(u, y + dy, CT + .0034); m.tube([b(CU[1] - .2, -.0095), b(CU[1] - .07, -.0095), b(CU[1] - .07, .0095), b(CU[1] - .2, .0095), b(CU[1] - .2, -.0095)], .0013, { slot: S.ACCENT, skin: sk, sides: 4, n: 16, cap: false, crease: 70, noEdge: true });
        m.ell(map(TAU + CU[0] - TAU + .07, y, CT + .0026), [.0017, .0017, .0017], { slot: S.ACCENT, skin: sk, nu: 6, nv: 3 }); } }
    // three leather points tie the guard's top edge up to the trousers: a short loop through two holes, a knot on the guard
    if (m.keep(0)) for (const uc of [.05, .45, .85]) { const h0 = cHi(uc); for (const du of [-.05, .05]) m.tube([map(uc + du, h0 - .006, CT + .0012), map(uc + du * .8, h0 - .001, CT + .0018), trP(s, s * (uc + du * .5), h0 + .01, .0056), trP(s, s * (uc + du * .2), h0 + .013, .0058)], .0011, { slot: S.RUBBER, skin: sk, sides: 4, n: 10, cap: true, crease: 70, noEdge: true });
      m.ell(map(uc, h0 - .006, CT + .0026), [.0026, .0018, .0018], { slot: S.RUBBER, skin: sk, nu: 6, nv: 3 }); }
  }
}
const KNE = tab([[.445, .075], [.5, .078], [.55, .079], [.6, .083], [.645, .09]]);
/** Knee cops (poleyns): a cup pointed above and below and widest at the joint, a ridge down its middle, a bronze edge, a lame above; weighted like the leg under it (half shin, half thigh at the joint) so it stays on the knee when it bends. */
const KLO = u => .472 + .03 * (Math.abs(u) / .86) ** 1.6, KHI = u => .6 - .046 * (Math.abs(u) / .86) ** 1.5, KT = .0064;
const kneeMap = s => { const kr = y => KNE(y)[1] + .0062; return (u, y, h) => legP(s, u, y, kr(y) + h + .014 * Math.max(0, 1 - (u / 1.05) ** 2) * Math.max(0, 1 - ((y - .535) / .07) ** 2)); };
function knees(m) {
  for (const s of [-1, 1]) {
    const SH = s < 0 ? B.SHL : B.SHR, TH = s < 0 ? B.THL : B.THR, ksk = (px, py) => blend2(SH, TH, py, .515, .03), out = (px, py, pz) => [px - s * .1, 0, pz], kc = kneeMap(s);
    // no separate thigh lame: on a pointed cop it read as a loose shard
    panel(m, kc, -.86, .86, KLO, KHI, { t: KT, nu: m.seg(12, 4), nv: m.seg(8, 3), slot: S.PLATE, skin: ksk, out, edge: .12, round: .55, dome: 0, crease: m.keep(0) ? 28 : 48 });
    // a bronze edge just inside the rim, the ridge down the middle
    if (m.keep(1)) { const n = m.seg(48, 16), P = []; for (let i = 0; i <= n; i++) { const t = i / n * 2, u = (t < 1 ? lerp(-.74, .74, t) : lerp(.74, -.74, t - 1)), y = t < 1 ? KHI(u) - .007 : KLO(u) + .007; P.push(kc(u, y, KT + .0006)); }
      for (const side of [0, 1]) m.tube(P.slice(side * (n >> 1), side * (n >> 1) + (n >> 1) + 1), .0011, { slot: S.ACCENT, skin: ksk, sides: 4, n: m.seg(30, 10), crease: 70 }); }
    if (m.lod < 2) m.tube(Array.from({ length: 9 }, (_, i) => kc(0, lerp(.48, .592, i / 8), KT + .0006)), t => .0021 * (1 - .45 * Math.abs(t - .5) * 2) + .0005, { slot: S.PLATE, skin: ksk, sides: 5, n: m.seg(10, 4), crease: 60, flat: .7 });
  }
}
function bootFur(m) {
  for (const s of [-1, 1]) {
    const SH = s < 0 ? B.SHL : B.SHR, sk = (px, py) => blend2(s < 0 ? B.FOL : B.FOR, SH, py, .17, .03), x = s * .1, ring = (y, r, a) => [x + r * Math.sin(a), y, .006 - r * 1.1 * Math.cos(a)];
    const P = [[.24, .0705], [.247, .0792], [.268, .0828], [.288, .0805], [.297, .0728], [.2985, .067]], n = m.seg(26, 8);
    m.loft((m.lod === 2 ? [P[0], P[2], P[4]] : P).map(([y, r]) => Array.from({ length: n }, (_, i) => ring(y, r, i / n * TAU))), { slot: S.PLATE2, skin: sk, crease: 180, noEdge: true, out: (px, py, pz) => [px - x, 0, pz - .006], ao: .5 });
    if (m.keep(0)) for (let i = 0; i < 18; i++) { const a = (i + .5 * (s > 0)) / 18 * TAU, seed = 500 + i + (s > 0 ? 40 : 0), L = .036 + .01 * hash(seed, 1);
      const P2 = (uu, vv, h) => { const r = .0805 + h + .004 * clamp(vv, 0, 1); return ring(.287 - vv * L * 1.1, r, a + uu); };
      lock(m, P2, 0, 0, 1, .02, .006, seed, { skin: sk }); }
  }
}

// ---------------------------------------------------------------- close range
function kitDetail(m) { for (const s of [-1, 1]) buildGloveDetail(m, s, { slotPalm: S.RUBBER, strap: false }); }
/** Close range: the rings of the mail (sides of the shirt, the skirt). */
const mailSides = m => mailTorso(m, 0), mailSkirt = m => mailTorso(m, 1);
function mailTorso(m, part) {
  const D = .0055;
  for (const s of [-1, 1]) {
    if (part === 0) {
    // the sides under the arms, between the lamellar's front and back
    const y0 = 1.03, y1 = 1.418, a0 = y => s * (FA(y) - .05), a1 = y => s * (PI - BA(y) + .05), r = ttAt(1.25), nu = 2 * Math.round(((PI - 1.9) + .1) * (r[1] + r[2]) * .5 / D / 2), nv = Math.round((y1 - y0) / D);
    mail(m, (u, v, h) => tP(lerp(a0(v), a1(v), u), v, h), 0, 1, y0, y1, nu, nv, { skin: (u, v, x, y) => suitTorsoSkin(x, y), out: flat }); continue; }
    const nsu = 2 * Math.round((PI - .1) * .19 / D / 2), nsv = Math.round(.15 / D);
    mail(m, (u, v, h) => skP(s, u, v, h), 0, 1, 0, .9, nsu, Math.round(nsv * .9), { skin: (u, v, x, y) => skSkin(s)(x, y), out: flat });
  }
}
/** Close range: the rings of the sleeves and of the aventail. */
const mailArmL = m => mailArms(m, -1), mailArmR = m => mailArms(m, 1);
function mailArms(m, s) {
  const D = .0055;
  mail(m, (u, v, h) => slP(m, s, u, v, h), -PI, PI, 0, 1, 2 * Math.round(TAU * .066 / D / 2), Math.round(.3 / D), { wrapU: true, skin: (u, v, x, y) => armSkin(s)(x, y), out: (x, y, z) => [x - s * .2, 0, z] });
}
function mailAventail(m) {
  const D = .0055;
  mail(m, (u, v, h) => avP(u, v, h), 0, 1, .08, 1, 2 * Math.round(TAU * .125 / D / 2), Math.round(.15 / D), { wrapU: true, skin: avSkin, out: (x, y, z) => [x, 0, z - .004] });
}
function detail(m) {
  // rivets: the comb, the knee cops' upper lame, the bracers, the pauldron lames
  // rivets: down the mask's edges, on the flanks of the comb
  for (const s of [-1, 1]) { for (const t of [.12, .38, .64, .9]) { const [lo, la] = maskEdge(s, t), l2 = lo - s * .07; screw(m, hm(l2, la, .0002), hN(l2, la), { r: .002, h: .0012, skin: H, slot: S.ACCENT }); }
    for (const [c, la] of [[1, .62], [1, .85], [1, 1.1], [-1, 1.1], [-1, .8], [-1, .5]]) { const lo = (c > 0 ? 0 : PI) + s * Math.asin(Math.min(.9, .17 / Math.cos(la))) * c; screw(m, hm(lo, la, .0002), hN(lo, la), { r: .0021, h: .0012, skin: H, slot: S.ACCENT }); } }
  for (const s of [-1, 1]) { const F = s < 0 ? B.FAL : B.FAR, cap = shC(s);
    for (const y of [.953, 1.064]) for (const u of [-1.35, 0, 1.35]) { const a = vb(s, u, y, .0028 + .0036 - .0002), b = vb(s, u, y, .05); screw(m, a, sub(b, a), { r: .0018, h: .0011, skin: F, slot: S.ACCENT }); }
    for (let i = 1; i < 4; i++) { const v = [.15, -.21, -.55, -.92][i], dh = .0135 - .0028 * i + .0028 - .0002; for (const u of [-1.05, 1.05]) { const [q, d] = mapAt(cap, u, v, dh); screw(m, q, d, { r: .0019, h: .0011, skin: armSkin(s), slot: S.ACCENT }); } }
    // the bracer's lacing on the inside of the forearm
    for (let k = 0; k < 5; k++) { const y0 = lerp(.95, 1.07, k / 4), y1 = y0 + .03; if (y1 > 1.085) break; for (const sg of [-1, 1]) m.tube([vb(s, PI - .35 * sg, y0, .0034), vb(s, PI, (y0 + y1) / 2, .0042), vb(s, PI + .35 * sg, y1, .0034)], .0009, { slot: S.RUBBER, skin: F, sides: 3, n: 5, noEdge: true }); }
  }
  // the belt's stitches and the woven pattern of the band
  for (const dv of [.021, -.021]) stitchLine(m, Array.from({ length: 73 }, (_, i) => bR(i / 72 * TAU - PI, BELT_Y + dv, BELT_H + .0003)), { skin: BSK, n: 180, slot: S.RUBBER, r: .0007 });
  m.tube(Array.from({ length: 241 }, (_, i) => { const a = lerp(.32, TAU - .32, i / 240); return bR(a, BELT_Y + .0052 * (i % 2 ? 1 : -1), BELT_H + .0019); }), .00055, { slot: S.CLOTH2, skin: BSK, sides: 3, n: 360, cap: false, tension: 0, noEdge: true });
  // the seax sheath's rivets
  for (let i = 0; i < 5; i++) { const a = lerp(PI - .28, PI + .4, i / 4), p = bR(a, BELT_Y + .0118 - .004 * (i / 4) ** 3, BELT_H + .0016 + .0055 - .0002), q = bR(a, BELT_Y + .0118, .1); screw(m, p, sub(q, p), { r: .0016, h: .001, skin: BSK, slot: S.ACCENT }); }
}
const DETAIL_PARTS = [kitDetail, mailSides, mailSkirt, mailArmL, mailArmR, mailAventail, detail];

// ---------------------------------------------------------------- assembly
const PARTS = [
  m => buildSuit(m, { slot: S.CLOTH, slotLegs: S.CLOTH, folds: 0, blouse: false }),
  m => { for (const s of [-1, 1]) buildBoot(m, s, { slot: S.RUBBER, slotToe: S.RUBBER, slotRand: S.RUBBER, slotSole: S.VISOR, slotMid: S.RUBBER, slotTongue: S.RUBBER, slotPanel: S.RUBBER }); },
  m => { for (const s of [-1, 1]) buildGlove(m, s, { slot: S.RUBBER, slotKnuckle: S.PLATE, slotBack: S.PLATE, slotCuff: S.RUBBER, cuff: false }); },
  wraps, m => trousers(m, -1), m => trousers(m, 1), trBands, cuisses, knees, bootFur, shirt, skirt, lamellarA, lamellarB, belt, sleeves, pauldrons, bracers, m => { if (m.lod === 0) mantleField(); }, mantle, furA, furB, furC, furD, brooch, helm, helmFace, helmFace2, helmBand, aventail,
];
const NAMES_P = ['suit', 'boots', 'gloves', 'wraps', 'trousers', 'trousers2', 'trBands', 'cuisses', 'knees', 'bootFur', 'shirt', 'skirt', 'lamellar', 'lamellar2', 'belt', 'sleeves', 'pauldrons', 'bracers', 'mantleField', 'mantle', 'fur', 'fur2', 'fur3', 'fur4', 'brooch', 'helm', 'helmFace', 'helmFace2', 'helmBand', 'aventail'];
const SET = defineOutfitSet(OUTFIT_SETS, PARTS, DETAIL_PARTS, null, NAMES_P);
export const { outfitById, prepareOutfits, outfitTriangles, outfitDetailTriangles, outfitPartStats } = SET;
/** Build steps for the test tools (interpenetration check): the same lists the set is built from. */
export const TOOLING = { parts: PARTS, detailParts: DETAIL_PARTS, names: NAMES_P, detailNames: ['kitdetail', 'mailSides', 'mailSkirt', 'mailArmL', 'mailArmR', 'mailAventail', 'detail'], kit: ['suit', 'boots', 'gloves', 'kitdetail'] };

// ---------------------------------------------------------------- the inlays breathe: a faint cold light, a slow 7.2 s swell
export const breath = t => { const p = .5 + .5 * Math.sin(t * TAU / 7.2); return .5 + .5 * p ** 1.6; };
const lit = breathingLight(SET, t => ({ [S.GLOW]: breath(t) }), 'varegue');
export function attachOutfit(soldier, id, opts = {}) { return lit(soldier, id, opts); }

// ---------------------------------------------------------------- first person: forged bracer with interlace, the wool sleeve, the mail at the elbow;
// leather glove with iron knuckle plates, a forged cuff whose interlace carries the cold light
function sleevePainter(pal) {
  const ir = srgb(pal.plate), lt = srgb(pal.rubber), ml = srgb(pal.metal), br = srgb(pal.accent), gl = srgb(pal.glow), n1 = tileNoise(21, 64), n2 = tileNoise(5, 16), tmp = [0, 0, 0];
  const inl = mixc(gl, srgb(pal.plate), .3), aa = (w, d, px) => clamp((w - d) / px + .5, 0, 1), base = [0, 0, 0];
  return (u, v, out) => {
    if (v > .73) {       // mail: rows of rings, each row half a ring over (the shirt's sleeve comes down to the bracer)
      const R = 14, C = 32, y = v * R * 2.6, row = Math.floor(y), fy = y - row, x = u * C + (row % 2) * .5, fx = x - Math.floor(x), dx = fx - .5, dy = (fy - .5) * 1.25, d = Math.hypot(dx, dy);
      const ring = d > .2 && d < .44 ? 1 : 0, hl = ring ? .75 + .5 * Math.max(0, -dy / .44) : 0;
      if (ring) setc(out, ml, hl * (.92 + .12 * n1(u * 3, v * 3))); else setc(out, ml, d <= .2 ? .14 : .3); return;
    }
    if (v > .69) { setc(out, lt, .72 + .12 * n2(u * 4, v * 4) + .2 * Math.max(0, 1 - Math.abs(v - .71) / .015)); return; }       // the bracer's leather edge
    v = clamp((v - .03) / .66, 0, 1) * .58;       // the bracer, wrist to just under the elbow
    // the bracer: iron over the outer half, leather and lacing inside
    const pu = (u + 1 - .12) % 1, onPlate = pu < .62;
    if (!onPlate) { setc(out, lt, .78 + .2 * n1(u * 4, v * 6)); const lv = (v * 9) % 1, lu = Math.abs(pu - .81) / .19; if (Math.abs(lv - lu * .9 - .05) < .05) setc(out, lt, 1.25); return; }
    const e = Math.min(pu / .03, (.62 - pu) / .03, v / .03, (.58 - v) / .025), bev = e < 1 ? .62 + .38 * e : 1, sh = .78 + .22 * Math.cos((pu - .31) * 5) + .08 * n1(u * 6, v * 2);
    setc(out, ir, sh * bev);
    // the interlace band: two inlaid strands crossing over and under, bronze borders
    // (anti-aliased: a texel is about .07 of the band's half height)
    const bv = (v - .29) / .05, PX = .075;
    if (Math.abs(bv) < 1.3) {
      base[0] = out[0]; base[1] = out[1]; base[2] = out[2];
      const ph = pu * 6 * TAU, s1 = Math.sin(ph) * .72, c1 = aa(.12, Math.abs(bv - s1), PX), c2 = aa(.12, Math.abs(bv + s1), PX), top = Math.cos(ph) > 0;
      const under = top ? c2 : c1, over = top ? c1 : c2; mixc(base, ir, 0, tmp);
      if (under > 0) mixc(tmp, mixc(inl, ir, .45, [0, 0, 0]), under * (1 - over), tmp);
      if (over > 0) mixc(tmp, inl, over, tmp);
      const pel = aa(.1, Math.hypot(((pu * 12 + .5) % 1) - .5, bv * .32), .05); if (pel > 0 && over + under < .1) mixc(tmp, br, pel * .9, tmp);
      const bd = aa(.075, Math.abs(Math.abs(bv) - 1.18), PX); if (bd > 0) mixc(tmp, br, bd, tmp);
      out[0] = tmp[0]; out[1] = tmp[1]; out[2] = tmp[2]; return; }
    if ((Math.abs(v - .05) < .012 || Math.abs(v - .53) < .012) && Math.abs(((pu * 4) % 1) - .5) < .07) setc(out, br, 1.2);       // rivets
  };
}
function handKit(pal) {
  return (m, s) => {
    // iron knuckle plates, one per knuckle, a bronze rivet on each
    const KX = [.0285, .0095, -.0098, -.0285];
    for (let i = 0; i < 4; i++) { const x = KX[i] * s, pm = planeMap([x, .075, -.0176], [1, 0, 0], [0, 1, 0], -1), w = i === 3 ? .0078 : .0088;
      m.plate([[-w, -.009], [w, -.009], [w * 1.1, .004], [w * .7, .01], [-w * .7, .01], [-w * 1.1, .004]], (u, v, h) => pm(u, v, h + .0012 * (1 - (u / w) ** 2)), { t: .0028, bevel: .0011, slot: S.PLATE, skin: 0, round: 1, inner: 1, dome: .001, crease: 46 });
      m.ell(pm(0, 0, .0048), [.0017, .0017, .0013], { slot: S.ACCENT, skin: 0, nu: 6, nv: 3 }); }
    // a leather patch and a bronze stud on the back of the hand
    m.plate([[-.026, .014], [.026, .014], [.029, .046], [-.029, .046]], planeMap([0, 0, -.0172], [1, 0, 0], [0, 1, 0], -1), { t: .0012, bevel: .0005, slot: S.RUBBER, skin: 0, inner: 1, round: 1 });
    m.ell([0, .031, -.0198], [.0042, .0042, .0026], { slot: S.ACCENT, skin: 0, nu: 8, nv: 4 });
    // the forged cuff of the bracer: bronze edges, the lit interlace between them
    m.revolve([[.041, .004], [.0455, -.006], [.0495, -.03], [.0515, -.054], [.0498, -.058]], { sides: 24, slot: S.PLATE, skin: 0, m: T(0, 0, .002, 0, 0, 0, 1, 1, .74), crease: 55, capA: false });
    for (const y of [-.013, -.047]) m.revolve([[.0503, y + .002], [.0528, y + .0012], [.0528, y - .0012], [.0503, y - .002]], { sides: 24, slot: S.ACCENT, skin: 0, m: T(0, 0, .002, 0, 0, 0, 1.012, 1, .752), crease: 45 });
    for (const sg of [-1, 1]) { const P = []; for (let i = 0; i <= 64; i++) { const t = i / 64 * TAU, ph = t * 8, y = -.03 + sg * .0085 * Math.sin(ph), R = lerp(.0495, .0515, (-.03 - y + .024) / .048) + .0011 + sg * .0009 * Math.cos(ph); P.push([R * Math.cos(t), y, R * Math.sin(t) * .74 + .002]); }
      m.tube(P, .0009, { slot: S.GLOW, skin: 0, sides: 4, n: 128, cap: false, crease: 70 }); }
    void pal;
  };
}
/** First-person sleeves and gloves of a colourway. */
export function fpArms(id) { const def = SET.outfitById(id); return def ? prestigeArms(def.id, def.palette, { paint: sleevePainter(def.palette), kit: handKit(def.palette), wave: breath, glow: 1.25 }) : null; }
void knuckles; void clamp; void TT;
