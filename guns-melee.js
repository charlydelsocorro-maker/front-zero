/* FRONT ZÉRO — melee cosmetics in first person: the models of melee-skins.js, registered into the BUILDERS and FEEL tables of guns.js under
   'mel:<model>'. A cosmetic only changes the look of the base knife: the engine and the server still see 'knife' (damage, speed, reach, timing).
   The swings may differ in style, never in timing: every clip keeps the base knife's key times (wind 0-.16, strike .16-.4, recovery .56-1) and
   events ('swing' at .14, 'stab' at .16), on the same 0.44 s action.
   Each model is built once; a colourway is a set of six materials (blade, edge, handle, guard, accent, glow) cloned from the shared ones, so no
   new shader program is linked (the pattern blades use the program the wood already uses; the glow is an emissive colour, a uniform).
   Original designs only. Tool space as the base knife: the hand holds the grip centre C, the tool points along local +s. */
import { meleeById } from './melee-skins.js?v=rc10.21';

export const MELEE_MATS = ['mBl', 'mEd', 'mHd', 'mGd', 'mAc', 'mGl'];
let G = null;

/* ---------- patterns on a blade: folded steel, carbon weave, patina (typed arrays, made once) ---------- */
const patCache = new Map();
function patternTexture(kind) {
  if (patCache.has(kind)) return patCache.get(kind);
  const { THREE } = G, n = 128, d = new Uint8Array(n * n * 4);
  let s = kind.length * 977; const R = () => { s = (s * 16807) % 2147483647; return (s & 0xffff) / 0xffff; };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const X = x / n * 6.2832, Y = y / n * 6.2832; let v;
    if (kind === 'damas') { const w = Math.sin(Y * 3 + Math.sin(X * 2) * 1.3 + Math.sin(X * 5 + Y) * .35); v = 200 + Math.sin(w * 9) * 42 + (R() - .5) * 10; }
    else if (kind === 'carbone') { const cx = Math.floor(x / 8), cy = Math.floor(y / 8), dir = (cx + cy) % 2, f = dir ? (x % 8) / 8 : (y % 8) / 8; v = 150 + Math.sin(f * Math.PI) * 70 + (R() - .5) * 8; }
    else { const m = Math.sin(X * 1.7 + Math.sin(Y * 2.3) * 2) * .5 + Math.sin(Y * 3.1 + X) * .3; v = 170 + m * 50 + (R() - .5) * 46; }
    const q = (y * n + x) * 4; d[q] = d[q + 1] = d[q + 2] = Math.max(0, Math.min(255, v)); d[q + 3] = 255;
  }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  patCache.set(kind, t); return t;
}
/** The six materials of a colourway, cloned from a set made by guns.js makeMaterials (cached on that set). */
const MAT_SETS = new WeakMap();
export function meleeMats(mats, skinId) {
  const s = meleeById(skinId); if (!s || !G) return mats;
  let cache = MAT_SETS.get(mats); if (!cache) MAT_SETS.set(mats, cache = new Map()); let m = cache.get(skinId); if (m) return m;
  const p = s.pal, mk = (base, col, o = {}) => { const x = base.clone(); x.color.setHex(col); for (const k in o) x[k] = o[k]; x.name = 'melee:' + skinId; return x; };
  const blade = p.pat ? mk(mats.wood, p.blade, { metalness: .9, roughness: p.pat === 'rouille' ? .78 : .36, map: patternTexture(p.pat), roughnessMap: mats.blade.roughnessMap }) : mk(mats.blade, p.blade, { roughness: .3 });
  m = { ...mats, mBl: blade, mEd: mk(mats.blade, p.edge, { roughness: .2 }), mHd: mk(mats.poly, p.handle, { roughness: .82 }), mGd: mk(mats.steel, p.guard, { roughness: .38 }), mAc: mk(mats.steel, p.accent, { metalness: .6, roughness: .5 }),
    mGl: mk(mats.steel, p.glow || p.accent, { metalness: .2, roughness: .3, emissive: new G.THREE.Color(p.glow || 0), emissiveIntensity: p.glow ? 1.4 : 0 }) };
  cache.set(skinId, m); return m;
}
/** Frees the colourway materials made on this set (the arsenal / shop preview's dispose). */
export function disposeMeleeMats(mats) { const c = MAT_SETS.get(mats); if (!c) return; for (const m of c.values()) for (const k of MELEE_MATS) if (m[k]) m[k].dispose(); MAT_SETS.delete(mats); }
/** The glow material of a colourway on this set, or null (the first-person pulse). */
export const meleeGlow = (mats, skinId) => { const c = MAT_SETS.get(mats), m = c && c.get(skinId); return m && m.mGl && m.mGl.emissiveIntensity > 0 ? m.mGl : null; };

export function registerMeleeGuns(g) {
  G = g;
  const { THREE, BUILDERS, FEEL, rot2, seg, awayPose, MOULD, D } = g, soft = MOULD.soft;
  const tool = T => { const C = [-.03, -.072]; return { C, T, a: Math.PI / 2 - T, L: pts => rot2(pts, C[0], C[1], Math.PI / 2 - T) }; };
  /* a ring round the tool's axis at s (handle wraps): torus scaled to the grip's section */
  const ringAt = (k, t, mat, s, R, tube, sx = .9) => { const q = t.L([[s, 0]])[0], r = new THREE.TorusGeometry(R, tube, 6, 22); r.scale(sx, 1, 1); r.rotateX(t.a + Math.PI); r.translate(0, q[1], -q[0]); k.add(mat, r); };
  const pinAt = (k, t, mat, s, tt, r, w) => { const q = t.L([[s, tt]])[0]; k.pin(mat, q[0], q[1], r, w); };
  const ballAt = (k, t, mat, s, tt, r) => { const q = t.L([[s, tt]])[0], b = new THREE.SphereGeometry(r, 12, 9); b.translate(0, q[1], -q[0]); k.add(mat, b); };
  const finish = (k, t, tip) => { const q = t.L([tip])[0]; k.anchor('muzzle', q[0], q[1]); k.anchor('sight', q[0], q[1]); k.anchor('eject', t.C[0], t.C[1]); return q; };
  /* clips: the base knife's timing, each model's own arc */
  const slash = (w, dir, A) => ({ ev: [[.14, 'swing']], attach: null, tilt: [0, 0, 0], lh: [[0, w.poses.rest], [1, w.poses.rest]],
    run(a, t) { const wind = seg(0, .16, t) * (1 - seg(.16, .3, t)), k = seg(.16, .4, t) * (1 - seg(.56, 1, t));
      a.rigX = dir * (wind * A[0] - k * A[1]); a.rigY = wind * A[2] - k * A[3]; a.rigZ = wind * A[4] - k * A[5];
      a.rigRY = dir * (-wind * A[6] + k * A[7]); a.rigRZ = dir * (-wind * A[8] + k * A[9]); a.rigRX = wind * A[10] - k * A[11]; } });
  const thrust = (w, A) => ({ ev: [[.16, 'stab']], attach: null, tilt: [0, 0, 0], lh: [[0, w.poses.rest], [1, w.poses.rest]],
    run(a, t) { const wind = seg(0, .16, t) * (1 - seg(.16, .28, t)), k = seg(.16, .32, t) * (1 - seg(.5, 1, t));
      a.rigX = wind * A[0] - k * A[1]; a.rigY = wind * A[2] + k * A[3]; a.rigZ = wind * A[4] - k * A[5];
      a.rigRX = wind * A[6] - k * A[7]; a.rigRZ = -k * A[8]; a.rigRY = k * A[9]; } });
  const KNIFE_SLASH = [.08, .36, .05, .04, .03, .1, .3, .55, .25, .85, 0, .5], KNIFE_STAB = [0, .12, .02, .06, .09, .3, .2, 1, .3, .18];
  const CHOP = [.05, .16, .16, .2, .08, .2, .1, .16, .14, .22, .9, 1.2], RISE = [.06, .2, -.06, .14, .04, .22, -.4, -.6, .5, .4];
  const SWEEP = [.12, .42, .06, .05, .05, .14, .48, .8, .4, 1.05, 0, .32];
  const cfgOf = (t, acts) => ({ grip: [t.C[0], t.C[1], t.T], oneHand: true, poses: P => ({ rest: awayPose(P.rest) }), scripts: acts, tipAt: t.tip, glow: true });

  /* ---------- Vigie: a guarded dagger, double edge, central ridge, wrapped grip, pommel with a lanyard hole ---------- */
  function buildVigie(k) {
    const t = tool(.5), L = t.L;
    soft(k, 'mHd', L([[-.062, -.0118], [-.02, -.0136], [.02, -.0136], [.048, -.0118], [.048, .0118], [.02, .0136], [-.02, .0136], [-.062, .0118]]), .024, { r: .006, b: .005 });
    for (let i = 0; i < 5; i++) ringAt(k, t, 'mAc', -.046 + i * .02, .0133, .0011);
    soft(k, 'mGd', L([[.047, -.03], [.053, -.0335], [.06, -.03], [.06, .03], [.053, .0335], [.047, .03]]), .019, { r: .003, b: .0025 });
    ballAt(k, t, 'mGd', .053, -.035, .0042); ballAt(k, t, 'mGd', .053, .035, .0042);
    soft(k, 'mGd', L([[-.062, -.012], [-.074, -.0145], [-.084, -.009], [-.087, 0], [-.084, .009], [-.074, .0145], [-.062, .012]]), .026, { r: .004, b: .004, holes: [L([[-.079, -.0035], [-.074, -.0035], [-.074, .0035], [-.079, .0035]])], hr: .0017 });
    soft(k, 'mBl', L([[.058, -.0125], [.19, -.0086], [.236, 0], [.19, .0086], [.058, .0125]]), .0052, { r: .0016, b: .002, cs: 5, wear: true });
    for (const s of [-1, 1]) soft(k, 'mEd', L([[.062, s * .0136], [.19, s * .0097], [.2395, 0], [.19, s * .0045], [.062, s * .0085]]), .0026, { r: .0008, b: .0008 });
    soft(k, 'mBl', L([[.064, -.0016], [.2, -.0012], [.226, 0], [.2, .0012], [.064, .0016]]), .0064, { r: .0006, b: .0012 });
    pinAt(k, t, 'mAc', .053, 0, .0026, .0205);
    t.tip = finish(k, t, [.236, 0]);
    return cfgOf(t, w => ({ act: [slash(w, 1, KNIFE_SLASH), thrust(w, KNIFE_STAB)] }));
  }
  /* ---------- Croc: forward-weighted recurve, swollen belly, bolster, scales with three pins, hooked pommel ---------- */
  function buildCroc(k) {
    const t = tool(.55), L = t.L;
    soft(k, 'mHd', L([[-.066, -.011], [-.02, -.0132], [.02, -.0132], [.048, -.012], [.048, .012], [.02, .013], [-.03, .0128], [-.058, .016], [-.072, .021], [-.079, .013], [-.073, -.003]]), .025, { r: .006, b: .0055 });
    for (const s of [-.048, -.012, .024]) pinAt(k, t, 'mAc', s, 0, .0024, .0262);
    soft(k, 'mGd', L([[.046, -.0158], [.06, -.017], [.062, .0146], [.046, .014]]), .026, { r: .003, b: .003 });
    const B = [[.06, -.013], [.09, -.016], [.13, -.026], [.17, -.036], [.205, -.0385], [.236, -.029], [.256, -.009], [.262, .006], [.248, .013], [.2, .0156], [.14, .0146], [.06, .0128]];
    soft(k, 'mBl', L(B), .0054, { r: .002, b: .0021, cs: 5 });
    soft(k, 'mEd', L([[.066, -.0146], [.09, -.0176], [.13, -.0276], [.17, -.0376], [.205, -.0402], [.2375, -.0302], [.2575, -.0092], [.2632, .006], [.2555, .0022], [.236, -.0218], [.205, -.0312], [.17, -.0292], [.13, -.0196], [.09, -.0098], [.066, -.0076]]), .0027, { r: .0006, b: .0008 });
    for (let i = 0; i < 6; i++) { const q = L([[.068 + i * .005, .0125], [.0705 + i * .005, .0125], [.0705 + i * .005, .0137], [.068 + i * .005, .0137]]); k.ext('mGd', q, .0056, { r: .0003, b: .0002 }); }
    t.tip = finish(k, t, [.262, .006]);
    return cfgOf(t, w => ({ act: [slash(w, 1, [.1, .4, .06, .05, .04, .12, .36, .62, .3, .95, 0, .44]), slash(w, -1, [.1, .38, .05, .04, .04, .12, .34, .6, .28, .9, 0, .4])].map((s, i) => (i ? { ...s, ev: [[.16, 'stab']] } : s)) }));
  }
  /* ---------- Taillis: hatchet, hickory haft, forged head with a bright bit, eye socket and wedge, rubber grip sleeve ---------- */
  function buildTaillis(k) {
    const t = tool(.42), L = t.L;
    soft(k, 'mHd', L([[-.072, -.012], [.0, -.0135], [.12, -.011], [.2, -.0105], [.205, .0105], [.12, .011], [.0, .0135], [-.06, .014], [-.078, .018], [-.084, .008]]), .022, { r: .008, b: .006 });
    soft(k, 'mAc', L([[-.062, -.0136], [.03, -.0146], [.04, -.0136], [.04, .0136], [.03, .0146], [-.054, .0148], [-.064, .0142]]), .0246, { r: .004, b: .004 });
    for (let i = 0; i < 6; i++) ringAt(k, t, 'mHd', -.05 + i * .015, .0146, .0008);
    soft(k, 'mBl', L([[.168, .021], [.21, .024], [.226, .016], [.23, -.012], [.236, -.04], [.25, -.062], [.236, -.068], [.198, -.07], [.165, -.066], [.168, -.05], [.18, -.03], [.174, -.012], [.166, .012]]), .012, { r: .004, b: .003, cs: 4 });
    soft(k, 'mEd', L([[.162, -.0712], [.199, -.0748], [.238, -.0728], [.253, -.0648], [.248, -.0596], [.236, -.0638], [.198, -.0662], [.166, -.0618]]), .0058, { r: .0012, b: .0012 });
    soft(k, 'mGd', L([[.162, -.014], [.204, -.014], [.204, .0145], [.162, .0145]]), .0252, { r: .003, b: .003 });
    soft(k, 'mAc', L([[.203, -.006], [.209, -.006], [.209, .006], [.203, .006]]), .006, { r: .0015, b: .001 });
    for (const s of [.172, .194]) pinAt(k, t, 'mAc', s, 0, .0023, .0264);
    t.tip = finish(k, t, [.236, -.068]);
    return cfgOf(t, w => ({ act: [slash(w, 1, CHOP), thrust(w, RISE)] }));
  }
  /* ---------- Corbeau: tomahawk, slim haft with a cord wrap, long bearded bit, back spike, steel cap ---------- */
  function buildCorbeau(k) {
    const t = tool(.42), L = t.L;
    soft(k, 'mHd', L([[-.074, -.011], [.0, -.012], [.15, -.0102], [.262, -.0095], [.264, .0095], [.15, .0102], [.0, .012], [-.062, .0125], [-.078, .016], [-.082, .006]]), .02, { r: .008, b: .0055 });
    for (let i = 0; i < 9; i++) ringAt(k, t, 'mAc', -.058 + i * .011, .0124, .0019, .92);
    soft(k, 'mBl', L([[.22, .012], [.262, .012], [.268, -.008], [.29, -.03], [.312, -.058], [.298, -.065], [.262, -.051], [.236, -.036], [.222, -.012]]), .011, { r: .004, b: .003, cs: 4 });
    soft(k, 'mEd', L([[.2665, -.0065], [.2915, -.0295], [.3145, -.059], [.3105, -.0645], [.2885, -.0335], [.2635, -.0105]]), .005, { r: .0008, b: .001 });
    soft(k, 'mBl', L([[.228, .012], [.258, .012], [.25, .03], [.242, .053], [.236, .054], [.234, .03]]), .0085, { r: .002, b: .002 });
    soft(k, 'mGd', L([[.262, -.0105], [.27, -.0105], [.27, .0105], [.262, .0105]]), .0215, { r: .002, b: .002 });
    t.tip = finish(k, t, [.31, -.062]);
    return cfgOf(t, w => ({ act: [slash(w, 1, CHOP), thrust(w, RISE)] }));
  }
  /* ---------- Liane: machete, long blade widening to a clip point, a fuller line, finger lip, three rivets ---------- */
  function buildLiane(k) {
    const t = tool(.46), L = t.L;
    soft(k, 'mHd', L([[-.066, -.012], [.0, -.0138], [.048, -.012], [.048, .012], [.0, .0135], [-.05, .0135], [-.07, .018], [-.08, .01], [-.074, -.004]]), .024, { r: .006, b: .0055 });
    for (const s of [-.05, -.016, .02]) pinAt(k, t, 'mAc', s, 0, .0024, .0256);
    soft(k, 'mGd', L([[.046, -.0185], [.054, -.0205], [.056, .016], [.048, .016]]), .026, { r: .003, b: .003 });
    soft(k, 'mBl', L([[.056, -.014], [.2, -.0202], [.32, -.0262], [.385, -.0182], [.41, .004], [.37, .012], [.34, .0146], [.2, .0136], [.056, .0126]]), .0044, { r: .002, b: .0017, cs: 5 });
    soft(k, 'mEd', L([[.06, -.0155], [.2, -.0217], [.32, -.0277], [.3865, -.0197], [.4118, .004], [.405, .0036], [.38, -.0148], [.32, -.0207], [.2, -.0157], [.06, -.0106]]), .0022, { r: .0006, b: .0007 });
    soft(k, 'mGd', L([[.08, .0052], [.31, .0068], [.31, .0088], [.08, .0072]]), .0048, { r: .0006, b: .0005 });
    t.tip = finish(k, t, [.41, .004]);
    return cfgOf(t, w => ({ act: [slash(w, 1, SWEEP), slash(w, -1, SWEEP)].map((s, i) => (i ? { ...s, ev: [[.16, 'stab']] } : s)) }));
  }
  /* ---------- Billot: cleaver, deep square blade with a hanging hole, bolster, three rivets in the scales ---------- */
  function buildBillot(k) {
    const t = tool(.5), L = t.L, hole = []; for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; hole.push([.198 + Math.cos(a) * .0055, .002 + Math.sin(a) * .0055]); }
    soft(k, 'mHd', L([[-.066, -.0115], [.048, -.0118], [.048, .0118], [-.066, .0115], [-.073, .006], [-.073, -.006]]), .022, { r: .006, b: .005 });
    for (const s of [-.05, -.014, .022]) pinAt(k, t, 'mAc', s, 0, .0025, .0236);
    soft(k, 'mGd', L([[.046, -.0132], [.058, -.0132], [.058, .0132], [.046, .0132]]), .0242, { r: .003, b: .003 });
    soft(k, 'mBl', L([[.056, -.01], [.07, -.052], [.215, -.058], [.222, -.05], [.22, .014], [.07, .014], [.056, .01]]), .0046, { r: .003, b: .0017, holes: [L(hole)], hr: .0008 });
    soft(k, 'mEd', L([[.068, -.0536], [.215, -.0596], [.2232, -.0506], [.218, -.051], [.212, -.0542], [.07, -.0482]]), .0024, { r: .0008, b: .0007 });
    t.tip = finish(k, t, [.222, -.05]);
    return cfgOf(t, w => ({ act: [slash(w, 1, CHOP), slash(w, -1, KNIFE_SLASH)].map((s, i) => (i ? { ...s, ev: [[.16, 'stab']] } : s)) }));
  }
  /* ---------- Aurore (Prestige): a leaf blade with a glowing core seen through a slot, skeleton grip over a glowing spine, crescent guard, floating ring ---------- */
  function buildAurore(k) {
    const t = tool(.5), L = t.L;
    soft(k, 'mHd', L([[-.064, -.0122], [-.02, -.0138], [.02, -.0138], [.048, -.012], [.048, .012], [.02, .0138], [-.02, .0138], [-.064, .0122]]), .0236, { r: .006, b: .005,
      holes: [L([[-.052, -.0058], [-.02, -.0066], [-.02, .0066], [-.052, .0058]]), L([[-.01, -.0066], [.034, -.006], [.034, .006], [-.01, .0066]])], hr: .003 });
    soft(k, 'mGl', L([[-.058, -.0062], [.04, -.0062], [.04, .0062], [-.058, .0062]]), .012, { r: .002, b: .001 });
    soft(k, 'mGd', L([[.046, -.016], [.052, -.024], [.064, -.032], [.066, -.027], [.058, -.02], [.058, .02], [.066, .027], [.064, .032], [.052, .024], [.046, .016]]), .02, { r: .002, b: .0022 });
    ringAt(k, t, 'mAc', .07, .019, .0014, 1);
    soft(k, 'mBl', L([[.06, -.012], [.15, -.0172], [.22, -.0122], [.272, 0], [.22, .0102], [.15, .0132], [.06, .0122]]), .0052, { r: .002, b: .002, cs: 5, holes: [L([[.082, -.0024], [.22, -.0016], [.22, .0016], [.082, .0024]])], hr: .0012 });
    soft(k, 'mGl', L([[.078, -.0032], [.224, -.0024], [.224, .0024], [.078, .0032]]), .0026, { r: .001, b: .0005 });
    for (const s of [-1, 1]) soft(k, 'mEd', L(s < 0 ? [[.064, -.0132], [.15, -.0184], [.22, -.0134], [.2745, 0], [.22, -.0088], [.15, -.0136], [.064, -.0092]] : [[.064, .0132], [.15, .0144], [.22, .0114], [.2745, 0], [.22, .0068], [.15, .0094], [.064, .0092]]), .0026, { r: .0006, b: .0008 });
    soft(k, 'mGd', L([[-.064, -.012], [-.076, -.0135], [-.083, -.006], [-.083, .006], [-.076, .0135], [-.064, .012]]), .025, { r: .004, b: .004 });
    ballAt(k, t, 'mGl', -.087, 0, .0052);
    t.tip = finish(k, t, [.272, 0]);
    return cfgOf(t, w => ({ act: [slash(w, 1, [.09, .38, .06, .05, .04, .11, .34, .6, .3, .95, .1, .55]), thrust(w, [0, .14, .02, .07, .1, .32, .25, 1.05, .35, .2])] }));
  }
  const B = { vigie: buildVigie, croc: buildCroc, taillis: buildTaillis, corbeau: buildCorbeau, liane: buildLiane, billot: buildBillot, aurore: buildAurore };
  const knifeFeel = FEEL.knife || { hip: [.2, -.15, -.34], rot: [.1, .32, .42], eye: .4, kz: 0, kp: 0, ky: 0, kr: 0, travel: 0, cycle: .1, flash: 0, casing: 0, smoke: 0, weight: .8, noAim: true, act: { dur: .44 } };
  const HIP = { taillis: [.2, -.16, -.33], corbeau: [.2, -.162, -.33], liane: [.205, -.158, -.34], billot: [.2, -.155, -.34] };
  for (const [id, fn] of Object.entries(B)) {
    BUILDERS['mel:' + id] = fn;
    FEEL['mel:' + id] = { ...knifeFeel, hip: HIP[id] || knifeFeel.hip, act: { ...knifeFeel.act } };       // same action length as the base knife: the timing never changes
  }
}
