// soldier-grip.js — FRONT ZÉRO [prise]: how a third-person soldier holds each weapon. Original work.
// Each weapon gets grip sockets, defined once per model and measured on the model itself (soldier.js builds the gun, this file reads its pieces):
//   R  the firing hand: the pistol grip (its centre, its axis, the side the palm lies on);
//   L  the support hand: under the handguard ('guard'), round a vertical grip ('vgrip'), round the firing hand on a pistol ('cup'), on a carrying
//      bar ('bar'), or free ('free': knife, grenade);
//   M  the magazine (the support hand takes it during a reload).
// A socket is matched to the hole each glove's fingers wrap (outfit-kit.js HAND_HOLD): the hand bone's frame in gun space follows, once per
// weapon. soldier.js reaches for these frames with the arm IK. No allocation per frame: everything here runs when a weapon's model is built.
import * as THREE from 'three';
import { HAND_HOLD, fingerPath, thumbPath } from './outfit-kit.js?v=rc10.15';

const _a = new THREE.Vector3(), _n = new THREE.Vector3(), _b = new THREE.Vector3(), _m1 = new THREE.Matrix4(), _m2 = new THREE.Matrix4();

// ------------------------------------------------------------------ the model's pieces (convex: boxes, rounded boxes, cylinders, spheres)
/** pieces: [{ v: Float32Array xyz (gun space), t: triangles as vertex triples (indices into v / 3) }] -> adds planes and centre. */
function prep(p) {
  if (p.hull) return p;       // [armes-3p] a convex hull with its own centre and planes (gun-third.js)
  const v = p.v, n = v.length / 3; let cx = 0, cy = 0, cz = 0; for (let i = 0; i < n; i++) { cx += v[i * 3]; cy += v[i * 3 + 1]; cz += v[i * 3 + 2]; } cx /= n; cy /= n; cz /= n;
  const planes = [], seen = new Set();
  for (let k = 0; k + 2 < p.t.length; k += 3) {
    const a = p.t[k] * 3, b = p.t[k + 1] * 3, c = p.t[k + 2] * 3, ax = v[b] - v[a], ay = v[b + 1] - v[a + 1], az = v[b + 2] - v[a + 2], bx = v[c] - v[a], by = v[c + 1] - v[a + 1], bz = v[c + 2] - v[a + 2];
    let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const l = Math.hypot(nx, ny, nz); if (l < 1e-12) continue; nx /= l; ny /= l; nz /= l;
    let d = nx * v[a] + ny * v[a + 1] + nz * v[a + 2]; if (nx * cx + ny * cy + nz * cz > d) { nx = -nx; ny = -ny; nz = -nz; d = -d; }
    const key = Math.round(nx * 3000) + ',' + Math.round(ny * 3000) + ',' + Math.round(nz * 3000) + ',' + Math.round(d * 2e4);
    if (!seen.has(key)) { seen.add(key); planes.push([nx, ny, nz, d]); }
  }
  p.c = [cx, cy, cz]; p.planes = planes; return p;
}
/** Where the line o + t * d (d: a unit axis) crosses a convex piece: [t0, t1] or null. */
function clip(p, o, d) {
  let t0 = -1e9, t1 = 1e9;
  for (const q of p.planes) {
    const nd = q[0] * d[0] + q[1] * d[1] + q[2] * d[2], no = q[0] * o[0] + q[1] * o[1] + q[2] * o[2] - q[3];
    if (Math.abs(nd) < 1e-9) { if (no > 0) return null; continue; }
    const t = -no / nd; if (nd > 0) t1 = Math.min(t1, t); else t0 = Math.max(t0, t);
    if (t0 > t1) return null;
  }
  return [t0, t1];
}
/** Extent of the gun along a line: the lowest / highest crossing of any piece (ignoring pieces in `skip`). */
function span(P, o, d, skip) { let lo = 1e9, hi = -1e9; for (const p of P) { if (skip && skip.has(p)) continue; if (p.box && !lineBox(o, d, p.box)) continue; const r = clip(p, o, d); if (r) { lo = Math.min(lo, r[0]); hi = Math.max(hi, r[1]); } } return hi > lo ? [lo, hi] : null; }
/** [armes-3p] How far along o + t * d the first part starts that the line enters ahead of o (parts it is already in, like a ring round a grip, do not
 *  count): Infinity if none. */
function above(P, o, d, skip) { let best = Infinity; for (const p of P) { if (skip && skip.has(p)) continue; if (p.box && !lineBox(o, d, p.box)) continue; const r = clip(p, o, d); if (r && r[0] > 0 && r[0] < best) best = r[0]; } return best; }
/** [armes-3p] Whether the line o + t * d meets a box [x0, y0, z0, x1, y1, z1] (a piece far from it needs no hull). */
function lineBox(o, d, b) { let t0 = -1e9, t1 = 1e9; for (let k = 0; k < 3; k++) { if (Math.abs(d[k]) < 1e-9) { if (o[k] < b[k] - 1e-4 || o[k] > b[k + 3] + 1e-4) return false; continue; } let a = (b[k] - 1e-4 - o[k]) / d[k], c = (b[k + 3] + 1e-4 - o[k]) / d[k]; if (a > c) { const x = a; a = c; c = x; } t0 = Math.max(t0, a); t1 = Math.min(t1, c); if (t0 > t1) return false; } return true; }
/** A piece's own box: centre, axis (of its two main directions in the y-z plane, the one nearer to `near`: by default the longer; pointing
 *  down), half sizes along x, along the axis, across it (y-z). */
function boxOf(p, near) {
  const v = p.v, n = v.length / 3, [cx, cy, cz] = p.c;
  // the faces of a box (rounded or not) are where its width across the y-z plane is smallest: the two main directions, square sections too
  const width = th => { const c = Math.cos(th), sn = Math.sin(th); let lo = 1e9, hi = -1e9; for (let i = 0; i < n; i++) { const d = (v[i * 3 + 1] - cy) * c + (v[i * 3 + 2] - cz) * sn; if (d < lo) lo = d; if (d > hi) hi = d; } return hi - lo; };
  let best = 0, bw = 1e9; for (let k = 0; k < 90; k++) { const th = k / 90 * Math.PI / 2, w = Math.min(width(th), 1e9); if (w < bw) { bw = w; best = th; } }
  for (let k = -10; k <= 10; k++) { const th = best + k / 10 * Math.PI / 180, w = width(th); if (w < bw) { bw = w; best = th; } }
  let ay = Math.cos(best), az = Math.sin(best);
  const other = width(best + Math.PI / 2);
  if (near ? Math.abs(ay * near[1] + az * near[2]) < Math.abs(-az * near[1] + ay * near[2]) : other > bw) { const t = ay; ay = -az; az = t; }       // the other direction: nearer to `near`, or else the longer one
  if (ay > 0) { ay = -ay; az = -az; }        // pointing down
  let hx = 0, ha = 0, hb = 0;
  for (let i = 0; i < n; i++) { const x = v[i * 3] - cx, y = v[i * 3 + 1] - cy, z = v[i * 3 + 2] - cz; hx = Math.max(hx, Math.abs(x)); ha = Math.max(ha, Math.abs(y * ay + z * az)); hb = Math.max(hb, Math.abs(-y * az + z * ay)); }
  return { c: [cx, cy, cz], a: [0, ay, az], hx, ha, hb };
}

// ------------------------------------------------------------------ hand frames
/** Hand bone frame (gun space) that puts the hole of hand side (1 right, -1 left) on a socket: o the hole's centre, a where the hole's
 *  axis points (index -> little finger), n from the palm toward the held object. Returns { q, p } (the hand bone's rotation and position). */
export function handOn(side, o, a, n, yaw = 0, roll = 0, key = null) {       // [armes-3p] key: another hand shape ('LV')
  const h = HAND_HOLD[key || (side < 0 ? 'L' : 'R')], s = side < 0 ? -1 : 1;
  // the hole in hand-bone space
  const ah = _a.set(0, h.tilt, 1).normalize(), nh = _n.set(-s, 0, 0); nh.addScaledVector(ah, -nh.dot(ah)).normalize(); const bh = _b.crossVectors(ah, nh);
  _m1.makeBasis(ah, nh, bh);
  const ag = new THREE.Vector3(...a).normalize(), ng = new THREE.Vector3(...n); ng.addScaledVector(ag, -ng.dot(ag)).normalize();
  if (yaw) { const q = new THREE.Quaternion().setFromAxisAngle(ng, yaw); ag.applyQuaternion(q); }
  if (roll) { const q = new THREE.Quaternion().setFromAxisAngle(ag, roll); ng.applyQuaternion(q); }       // turned round the held object's axis
  const bg = new THREE.Vector3().crossVectors(ag, ng);
  _m2.makeBasis(ag, ng, bg).multiply(_m1.transpose());
  const q = new THREE.Quaternion().setFromRotationMatrix(_m2);
  const oh = new THREE.Vector3(-s * h.uc, h.vc, 0).applyQuaternion(q);
  return { q, p: new THREE.Vector3(o[0] - oh.x, o[1] - oh.y, o[2] - oh.z) };
}
// ------------------------------------------------------------------ fitting: the hand's outline against the gun's pieces
// sample points of a glove in hand-bone space, with the radius of the tube they are the axis of: fingers, thumb, the palm block, the cuff
const SAMPLES = {};
function handSamples(side, key = null) {
  const k = key || (side < 0 ? 'L' : 'R'); if (SAMPLES[k]) return SAMPLES[k];
  const s = side < 0 ? -1 : 1, x0 = s * .2, out = [], R = [.0102, .0105, .0099, .0089];
  const add = (p, r) => out.push(p[0] - x0, p[1] - .885, p[2], r);
  for (let i = 0; i < 4; i++) { const f = fingerPath(s, i, key), pts = f.pts; for (let j = 2; j < pts.length; j++) { add(pts[j], R[i]); if (j + 1 < pts.length) add([(pts[j][0] + pts[j + 1][0]) / 2, (pts[j][1] + pts[j + 1][1]) / 2, (pts[j][2] + pts[j + 1][2]) / 2], R[i]); } }
  const th = thumbPath(s, key); for (let j = 1; j < th.length; j++) add(th[j], .0115);
  for (const [y, rx, rz] of [[.875, .027, .044], [.845, .026, .047], [.815, .024, .045], [.795, .021, .042]]) for (let a = 0; a < 12; a++) { const t = a / 12 * Math.PI * 2, c = Math.cos(t), sn = Math.sin(t); add([x0 + rx * Math.sign(c) * Math.abs(c) ** .67, y, -.004 + rz * Math.sign(sn) * Math.abs(sn) ** .67], 0); }
  for (const y of [.865, .885, .905]) for (let a = 0; a < 12; a++) { const t = a / 12 * Math.PI * 2; add([x0 + .05 * Math.cos(t), y, .052 * Math.sin(t)], .006); }       // the glove's cuff ([armes-3p] with 6 mm to spare: it bends with the wrist)
  return (SAMPLES[k] = new Float32Array(out));
}
const _f = new THREE.Vector3();
/** Deepest reach (m) of a hand into the gun's pieces, as a function of its bone frame (q, p in gun space). [armes-3p] The pieces each sample
 *  point may meet are found once, for frames within `move` (m) and `turn` (rad, about `pivot`) of (q0, p0): a detailed gun has a hundred parts. */
function reacher(side, q0, p0, P, balls, move, turn, pivot, key = null) {
  const S = handSamples(side, key), loc = [], lists = [];
  for (let i = 0; i < S.length; i += 4) {
    _f.set(S[i], S[i + 1], S[i + 2]).applyQuaternion(q0).add(p0); const x = _f.x, y = _f.y, z = _f.z, r = S[i + 3], L = [];
    const m = r + move + turn * Math.hypot(x - pivot.x, y - pivot.y, z - pivot.z) + .001;
    for (const pc of P) {
      if (pc.rad === undefined) { let w = 0; for (let k = 0; k < pc.v.length; k += 3) w = Math.max(w, Math.hypot(pc.v[k] - pc.c[0], pc.v[k + 1] - pc.c[1], pc.v[k + 2] - pc.c[2])); pc.rad = w; }
      if (Math.hypot(x - pc.c[0], y - pc.c[1], z - pc.c[2]) > pc.rad + m) continue;
      const bx = pc.box; if (bx && (x < bx[0] - m || x > bx[3] + m || y < bx[1] - m || y > bx[4] + m || z < bx[2] - m || z > bx[5] + m)) continue;       // outside its box
      L.push(pc);
    }
    if (L.length || balls) { loc.push(S[i], S[i + 1], S[i + 2], r); lists.push(L); }
  }
  return (q, p) => {
    let worst = 0;
    for (let j = 0; j < lists.length; j++) {
      _f.set(loc[j * 4], loc[j * 4 + 1], loc[j * 4 + 2]).applyQuaternion(q).add(p); const x = _f.x, y = _f.y, z = _f.z, r = loc[j * 4 + 3];
      if (balls) for (let b = 0; b < balls.length; b += 4) { const d = r + balls[b + 3] - Math.hypot(x - balls[b], y - balls[b + 1], z - balls[b + 2]); if (d > worst) worst = d; }
      for (const pc of lists[j]) {
        if (Math.hypot(x - pc.c[0], y - pc.c[1], z - pc.c[2]) > pc.rad + r) continue;
        const bx = pc.box; if (bx && (x < bx[0] - r || x > bx[3] + r || y < bx[1] - r || y > bx[4] + r || z < bx[2] - r || z > bx[5] + r)) continue;
        let m = -1e9;
        if (pc.sd) m = pc.sd(x, y, z);       // a part with hollows (an extruded stock, a grooved grip): its own section
        else for (const pl of pc.planes) { const d = pl[0] * x + pl[1] * y + pl[2] * z - pl[3]; if (d > m) m = d; if (m > r) break; }
        if (r - m > worst) worst = r - m;
      }
    }
    return worst;
  };
}
/** A hand (frame f, gun space) as balls for the other hand to keep out of. */
function handBalls(side, f) {
  const S = handSamples(side), out = new Float32Array(S.length), v = new THREE.Vector3();
  for (let i = 0; i < S.length; i += 4) { v.set(S[i], S[i + 1], S[i + 2]).applyQuaternion(f.q).add(f.p); out[i] = v.x; out[i + 1] = v.y; out[i + 2] = v.z; out[i + 3] = S[i + 3] || .006; }
  return out;
}
const TURN = .22;       // [armes-3p] how far (rad) a hand may also turn about its hole's centre: round the held object and tipped along it
/** Nudges a hand frame (at most 1.5 cm along and across the held object; `wide`: up to 3.5 cm across, a hand that can only cup a corner of
 *  something too big for it; [armes-3p] and turned up to TURN round the held object or tipped along it) to where it reaches least into the
 *  gun; staying put wins ties. */
function fit(side, f, P, axis, wide = false, balls = null, key = null) {
  const h = HAND_HOLD[key || (side < 0 ? 'L' : 'R')], pivot = new THREE.Vector3(-(side < 0 ? -1 : 1) * h.uc, h.vc, 0).applyQuaternion(f.q).add(f.p);
  const lim = wide ? .035 : .015, reach = reacher(side, f.q, f.p, P, balls, Math.hypot(.015, lim, lim), TURN * Math.SQRT2, pivot, key);
  const base = reach(f.q, f.p); f.reach = base; if (base < .0015) return f;
  const A = new THREE.Vector3(...axis).normalize(), U = new THREE.Vector3(1, 0, 0).applyQuaternion(f.q), V = new THREE.Vector3().crossVectors(A, U).normalize(); U.crossVectors(V, A).normalize();
  // pattern search over the three moves and the two turns: the best of ten steps at each size, while it helps (a little cost for each mm
  // moved and each degree turned: staying put wins ties)
  const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), t = new THREE.Vector3();
  const frame = (o, q, p) => { q1.setFromAxisAngle(A, o[3]); q2.setFromAxisAngle(U, o[4]); q1.multiply(q2); q.copy(q1).multiply(f.q); p.copy(f.p).sub(pivot).applyQuaternion(q1).add(pivot).addScaledVector(A, o[0]).addScaledVector(U, o[1]).addScaledVector(V, o[2]); };
  const qq = new THREE.Quaternion(), cost = o => { frame(o, qq, t); return reach(qq, t) + Math.hypot(o[0], o[1], o[2]) * .08 + Math.hypot(o[3], o[4]) * .012; };
  const o = [0, 0, 0, 0, 0], max = [.015, lim, lim, TURN, TURN];
  let best = base;
  for (const st of wide ? [.02, .01, .005, .0025] : [.008, .004, .002]) for (let it = 0; it < 4; it++) {
    let bi = -1, bv = best;
    for (let k = 0; k < 10; k++) { const d = k >> 1, s = (k & 1 ? 1 : -1) * (d < 3 ? st : st * 5), q = o.slice(); q[d] += s; if (Math.abs(q[d]) > max[d] + 1e-9) continue; const c = cost(q); if (c < bv - 1e-5) { bv = c; bi = k; } }
    if (bi < 0) break; const d = bi >> 1; o[d] += (bi & 1 ? 1 : -1) * (d < 3 ? st : st * 5); best = bv;
  }
  if (o.some(x => x)) { frame(o, qq, t); f.q.copy(qq); f.p.copy(t); f.reach = reach(f.q, f.p); }
  return f;
}
/** The palm's centre (hand-bone space), for the tests: on the palm face, in the middle of the hole's span. */
export const palmPoint = (side, key = null) => { const h = HAND_HOLD[key || (side < 0 ? 'L' : 'R')], s = side < 0 ? -1 : 1; return [-s * (h.uc - h.hu), h.vc, 0]; };

// ------------------------------------------------------------------ sockets
const HL = HAND_HOLD.L, HR = HAND_HOLD.R, RAKE = [0, -.955, .296];
// the firing hand turned a little round the grip (its back toward the rear): the wrist and its cuff come out beside the stock, not into it
const GRIP_ROLL = -.4, GUARD_ROLL = 0, INDEX_GAP = .007;       // [armes-3p] INDEX_GAP: the index 7 mm under the receiver (its curled tip reaches up into a detailed frame)
/** Weapon-specific overrides (gun space). Keys: R { c, a, n }, L { t, c, a, n, yaw }. Anything else is measured on the model. */
const SPECIAL = {
  // bow: the right hand pinching the string at the nock (the string runs through its fist); the left one round the riser and its grip, below the arrow
  bow: { R: { c: [0, 0, -.1], a: [0, -1, 0], n: [-1, 0, 0] }, L: { t: 'bar', c: [-.013 - .001 + .0325, -.05, -.35], a: [0, -1, 0], n: [1, 0, 0] } },
  // minigun, carried at the hip: the right hand over the carrying handle, the left one on the side bar (palm on its outer face, fingers round it)
  mini: { R: { c: [0, .152 + .016 + .0004 - .0165, -.055], a: [0, 0, 1], n: [0, -1, 0] }, L: { t: 'bar', c: [-.1 - .015 - .0005 + .0325, .06, -.2], a: [0, 0, 1], n: [1, 0, 0] }, M: 'L' },       // (its ammunition box is out of reach: the hand keeps the bar)
  // bullpup machine gun: behind its folded bipod, ahead of the receiver
  bplmg: { L: { t: 'guard', z: -.262 } },
  // [armes-3p] belt-fed machine guns: the ammunition box or drum is far bigger than a closed hand; reloading, the support hand goes from the
  // handguard to the chest pouch and back (as on the minigun)
  lmg: { M: 'L' }, dlmg: { M: 'L' },
  // rocket launcher: the reloading hand at the mouth of the tube, beside it
  rl: { L: { t: 'vgrip', c: [0, -.005, -.2] }, M: { c: [-.051, .1, -.53], a: [0, 0, 1], n: [1, 0, 0] } },
  // the flamethrower: a front vertical grip
  flame: { L: { t: 'vgrip', c: [0, -.04, -.2], back: 0 } },
  // [armes-3p] drum submachine gun: its wooden front grip and the handguard above it are one part; the index under the handguard
  dsmg: { L: { t: 'vgrip', c: [0, -.035, -.18], top: -.008, open: true } },       // (5.2 cm deep, a drum just behind it: the open hand, not the fist)       // (its tank right behind the grip: the hand stays centred on it)
  // [armes-3p] lever actions (a straight stock, wider than a hand can close on): the firing hand where the first person holds it, round the
  // lever's loop under the receiver, as round a pistol grip with the first person's rake
  lsg: { R: 'lever' }, lsr: { R: 'lever' },
  // [armes-3p] a sporter stock with its pistol grip in the same part: measured the same way
  scout: { R: 'lever' },
};
/** [armes-3p] A grip cut out of a bigger part (a sporter stock with its own pistol grip): its vertices round the grip's usual place. */
function local(p) {
  const bx = p.box; if (!bx || Math.max(bx[4] - bx[1], bx[5] - bx[2]) < .16) return p;
  const v = []; for (let k = 0; k < p.v.length; k += 3) { const y = p.v[k + 1], z = p.v[k + 2]; if (y > -.16 && y < -.004 && z > -.045 && z < .12) v.push(p.v[k], y, z); }
  if (v.length < 72) return p;
  let cx = 0, cy = 0, cz = 0; for (let k = 0; k < v.length; k += 3) { cx += v[k]; cy += v[k + 1]; cz += v[k + 2]; }
  return { v: new Float32Array(v), c: [cx * 3 / v.length, cy * 3 / v.length, cz * 3 / v.length], parent: p };
}
/** The sockets of weapon `id` (W: its soldier.js layout entry) from its pieces (lay: the third-person model's layout, gun-third.js). */
export function gripSockets(id, W, pieces, lay = null) {
  const P = pieces.map(prep), sp = SPECIAL[id] || {}, out = { id };
  // ---- firing hand: the piece at the top of the grip (nearest to its usual centre), its axis and size
  let grip = null, gd = 1e9;
  for (const p0 of P) { const p = local(p0); if (Math.hypot(p.c[0], p.c[1] + .05, p.c[2] - .03) > gd + .02) continue; const b = boxOf(p, RAKE), d = Math.hypot(b.c[0], b.c[1] + .05, b.c[2] - .03) + (b.ha < .02 ? .05 : 0); if (d < gd) { gd = d; grip = { p: p0, b }; } }       // [armes-3p] local(): a grip within a stock
  if (sp.R === 'lever') {       // [armes-3p] a grip of air at the first person's grip point, as wide as what is there
    const k = lay && lay.rake !== undefined ? lay.rake : .3; let hx = .0125;
    for (const p of P) for (let i = 0; i < p.v.length; i += 3) if (Math.abs(p.v[i + 1] + .06) < .03 && Math.abs(p.v[i + 2] - .03) < .025) hx = Math.max(hx, Math.abs(p.v[i]));
    grip = { p: null, b: { c: [0, -.05, .03], a: [0, -Math.cos(k), Math.sin(k)], hx, ha: .045, hb: .02 } };
  }
  let R;
  if (sp.R && sp.R.c) R = { c: sp.R.c, a: sp.R.a, n: sp.R.n, hx: .016, hb: .02 };
  else {
    const b = grip.b, a = b.a, top = [b.c[0] - a[0] * b.ha, b.c[1] - a[1] * b.ha, b.c[2] - a[2] * b.ha];
    // the hand's index sits at the top of the grip as the hand sees it: where its axis, the line just in front of it and the one along its far
    // side (the index wraps there) run into another piece (the receiver); along a long handle (axe, crowbar) the hand stays at the usual height
    const skip = new Set([grip.p]), fwd = [0, -a[2], a[1]];
    let top0 = -b.ha;
    for (const [kx, k] of [[0, 0], [0, b.hb + .012], [-b.hx - .012, 0], [-b.hx - .012, b.hb * .6]]) { const o = [b.c[0] + kx, b.c[1] + fwd[1] * k, b.c[2] + fwd[2] * k], r = span(P, o, [0, -a[1], -a[2]], skip); if (r && r[0] > 0 && r[0] < b.ha + .03) top0 = Math.max(top0, -r[0]); }       // along the axis, in front of the grip, along its far side
    const ref = [0, -.05, .03], tRef = (ref[1] - b.c[1]) * a[1] + (ref[2] - b.c[2]) * a[2], tTop = top0 + .05 * Math.hypot(1, HR.tilt) + INDEX_GAP, t = Math.max(tTop, Math.min(b.ha - .03, tRef));
    // the hole's centre: in the middle of the grip's depth, the palm (the hole's near side) flush with the grip's right face
    R = { c: [b.c[0] + b.hx - HR.hu + .0004, b.c[1] + a[1] * t, b.c[2] + a[2] * t], a, n: [-1, 0, 0], hx: b.hx, hb: b.hb, top };
  }
  out.R = fit(1, handOn(1, R.c, R.a, R.n, 0, sp.R && sp.R.c ? 0 : GRIP_ROLL), P, R.a); out.R.sock = R;
  // ---- support hand
  const one = W.hold === 'melee' || W.hold === 'throw';
  let L = null;
  if (one) L = { t: 'free' };
  else if (sp.L && sp.L.t === 'bar') L = { ...sp.L };
  else if (sp.L && sp.L.t === 'vgrip') L = vgripOf(P, lay && lay.fore !== undefined && !sp.L.top ? [sp.L.c[0], lay.foreY, lay.fore] : sp.L.c, sp.L.back, 'L', sp.L.top);       // [armes-3p] near the model's support point
  else if (sp.L && sp.L.z) L = guardOf(P, { ...W, fore: sp.L.z }, grip && grip.p);
  else if (lay && lay.vgrip && !W.pistol) L = vgripOf(P, [0, lay.foreY, lay.fore]);       // [armes-3p] a front vertical grip of its own (the model says so): round it, not under it
  else if (W.pistol) {
    // under the firing hand ("cup"): the palm up against the heel of the firing hand, the fingers round the front of its lower fingers;
    // the two hands touch, neither goes into the other (the fit below keeps the firing hand out)
    const r = out.R.sock, ax = r.a, fwd = [0, -ax[2], ax[1]], below = .05, k = (r.hb || .022) + .02 - HL.hv;
    const al = -.5, be = .9;       // the palm turned a little toward the shooter, the fingers toward the muzzle side: a relaxed wrist (measured)
    L = { t: 'cup', c: [-.004, r.c[1] + ax[1] * (below - HL.hu + .0325) + fwd[1] * k, r.c[2] + ax[2] * (below - HL.hu + .0325) + fwd[2] * k], a: [Math.cos(be), 0, Math.sin(be)], n: [0, -ax[1] * Math.cos(al) + fwd[1] * Math.sin(al), -ax[2] * Math.cos(al) + fwd[2] * Math.sin(al)] };
  } else L = guardOf(P, W, grip && grip.p);
  if (L.t !== 'free') { out.L = fit(-1, handOn(-1, L.c, L.a, L.n, L.yaw || 0, L.t === 'guard' ? GUARD_ROLL : 0), P, L.a, L.t === 'cup', L.t === 'cup' ? handBalls(1, out.R) : null); out.L.sock = L; } else out.L = null;
  // [armes-3p] round a front vertical grip, the same hold with the vertical-grip fist (the standard soldier's second left glove)
  if (L.t === 'vgrip' && L.src && !(sp.L && sp.L.open)) { const V = vgripOf(P, L.src.c, L.src.back, 'LV', L.src.top); out.LV = fit(-1, handOn(-1, V.c, V.a, V.n, 0, 0, 'LV'), P, V.a, false, null, 'LV'); out.LV.sock = V; out.LV.key = 'LV'; }
  out.t = L.t;
  // ---- magazine (reload): the support hand round it, palm on its left side
  let M; Object.defineProperty(out, 'M', { get() { if (M === undefined) M = sp.M === 'L' ? out.L : sp.M ? fit(-1, handOn(-1, sp.M.c, sp.M.a, sp.M.n), P, sp.M.a, true) : magOf(P, W); return M; }, enumerable: true, configurable: true });       // [armes-3p] measured at the first reload
  out.pieces = P;       // the measured pieces (tests: what the hands must not go through)
  out.lay = lay;       // [armes-3p] (where the underbarrel parts go: foregripFrame)
  return out;
}
/** A vertical grip near c: the hand round it (palm on its left side), its index under the handguard. [armes-3p] key: the hand shape ('L' or
 *  'LV'); top: the height of the index when the grip and the handguard are one part (its underside). */
function vgripOf(P, c, back, key = 'L', top = null) {
  const H = HAND_HOLD[key];
  let best = null, bp = null, bd = 1e9; for (const p of P) { if (Math.hypot(p.c[0] - c[0], p.c[1] - c[1], p.c[2] - c[2]) > .12) continue; const b = boxOf(p, [0, -1, 0]); if (b.ha < .015) continue; const d = Math.hypot(b.c[0] - c[0], b.c[1] - c[1], b.c[2] - c[2]); if (d < bd) { bd = d; best = b; bp = p; } }       // [armes-3p] not a ring round it
  const b = best || { c, a: [0, -1, 0], hx: .015, ha: .04, hb: .018 };
  // its top as the hand sees it (the handguard or tube above it), then the index just under it
  let top0 = -b.ha; const skip = new Set(bp ? [bp] : []), gb = bp && bp.box;
  if (gb) for (const p of P) { const q = p.box; if (q && q[0] > gb[0] - .003 && q[3] < gb[3] + .003 && q[2] > gb[2] - .003 && q[5] < gb[5] + .003) skip.add(p); }       // [armes-3p] its rings and grooves
  if (top !== null) top0 = (top - b.c[1]) / b.a[1];       // [armes-3p] given: the handguard's underside
  else for (const kx of [0, b.hx + .012]) { const r = above(P, [b.c[0] + kx, b.c[1], b.c[2]], [0, -b.a[1], -b.a[2]], skip); if (r < b.ha + .03) top0 = Math.max(top0, -r); }       // [armes-3p] the first part above (not a ring round the grip)
  // the fingers against its front (the hole is deeper than a vertical grip: the room is left behind it, under the thumb)
  const k = back ?? Math.max(0, H.hv - b.hb - .001), t = top0 + .05 * Math.hypot(1, H.tilt), cc = [b.c[0] - b.hx + H.hu, b.c[1] + b.a[1] * t, b.c[2] + b.a[2] * t + k * Math.abs(b.a[1])];
  return { t: 'vgrip', c: cc, a: b.a, n: [1, 0, 0], hx: b.hx, hb: b.hb, src: { c, back, top } };
}
/** Under the handguard at z = fore: palm flush with its bottom, the fingers up its right side. */
function guardOf(P, W, gripPiece) {
  const z = W.fore || -.2, skip = new Set(gripPiece ? [gripPiece] : []);
  const v = span(P, [0, 0, z], [0, 1, 0], skip) || [W.foreY - .03, W.foreY + .03];
  const yb = v[0], yt = Math.min(v[1], yb + .09);
  const h = span(P, [0, yb + .012, z], [1, 0, 0], skip) || [-.025, .025];
  const half = Math.max(.012, (h[1] - h[0]) / 2), xc = (h[0] + h[1]) / 2;
  // the hole's front face (where the fingers go up) against the right side of the handguard; its near face (the palm) under the bottom
  const cy = yb - .0004 + HL.hu, cx = xc + half - HL.hv - .0005;
  return { t: 'guard', c: [cx, cy, z], a: [0, 0, 1], n: [0, 1, 0], half, yb, yt };
}
/** The magazine: the piece hanging lowest in front of the grip (or the usual point), and its axis. */
function magOf(P, W) {
  const z0 = W.mag || -.07, y0 = W.magY === undefined ? -.1 : W.magY;
  let best = null, bd = 1e9; for (const p of P) { if (p.c[1] > -.02 || Math.hypot(p.c[1] - y0, p.c[2] - z0) > .2) continue; const b = boxOf(p); if (b.ha < .03) continue; const d = Math.hypot(b.c[1] - y0, b.c[2] - z0) + Math.abs(b.c[0]); if (d < bd) { bd = d; best = b; } }
  const b = best && bd < .08 ? best : { c: [0, y0, z0], a: [0, -1, 0], hx: .015, ha: .05, hb: .03 };
  const t = Math.min(b.ha - .03, .01), c = [b.c[0] - b.hx + HL.hu - .002, b.c[1] + b.a[1] * t, b.c[2] + b.a[2] * t];
  const f = fit(-1, handOn(-1, c, b.a, [1, 0, 0]), P, b.a, true); f.sock = { c, a: b.a };
  if (f.reach < .003) return f;
  // too big to wrap from its side (a box or a drum): the palm under it instead, fingers up its right side, then whichever reaches less into the gun
  const bot = [b.c[0], b.c[1] + b.a[1] * (b.ha + .0004) - b.a[1] * HL.hu, b.c[2] + b.a[2] * (b.ha + .0004) - b.a[2] * HL.hu], g = fit(-1, handOn(-1, bot, [0, -b.a[2], b.a[1]].map(x => -x), [0, -b.a[1], -b.a[2]]), P, [0, b.a[2], -b.a[1]], true);
  g.sock = { c: bot, a: b.a };
  return g.reach < f.reach ? g : f;
}
/** The support hand at the chest magazine pouch (chest space): round a magazine standing in it, the palm toward the chest. */
export const pouchFrame = handOn(-1, [-.085, -.03, -.215], [0, -1, 0], [0, 0, 1]);


/** A box as a measured piece (gun space): centre c, half sizes h. */
function boxPiece(c, h) {
  const v = []; for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) v.push(c[0] + sx * h[0], c[1] + sy * h[1], c[2] + sz * h[2]);
  return { v: new Float32Array(v), c: c.slice(), planes: [[1, 0, 0, c[0] + h[0]], [-1, 0, 0, -(c[0] - h[0])], [0, 1, 0, c[1] + h[1]], [0, -1, 0, -(c[1] - h[1])], [0, 0, 1, c[2] + h[2]], [0, 0, -1, -(c[2] - h[2])]] };
}
/** The support hand on a fitted underbarrel accessory (attachments.js: a vertical or a short grip). Behind an angled grip, a handstop or a folded
 *  bipod it stays on the handguard (null). g: the weapon's sockets; info: attachments.js measureGun(); ids: the accessory ids. */
export function foregripFrame(g, info, ids, key = null) {       // [armes-3p] key 'LV': the vertical-grip fist (null if the hand stays on the handguard)
  if (!g || !g.L || g.t !== 'guard' || !info || !Array.isArray(ids)) return null;
  const vg = ids.includes('vg'), stub = !vg && ids.includes('stub'), H = HAND_HOLD[key || 'L'];
  const U = g.lay && g.lay.under, at = id => U && U[id] ? U[id] : [info.zMin * .58, info.under];       // [armes-3p] the mount of part id, as gun-third.js draws it
  const [uz, uy] = at(vg ? 'vg' : stub ? 'stub' : ids.includes('ag') ? 'ag' : ids.includes('hstop') ? 'hstop' : 'bipod');
  if (!vg && !stub) {
    if (key) return null;       // an angled grip, a handstop or a folded bipod: the hand on the handguard just behind it
    if (U && !ids.includes('ag')) return null;       // [armes-3p] as in first person: the hand stays at the support point, behind a handstop or a bipod (an angled grip: below)
    const back = ids.includes('ag') ? uz + .042 : ids.includes('hstop') ? uz : ids.includes('bipod') ? uz - .03 : null; if (back === null) return null;
    const z = Math.max(g.L.sock.c[2], back + .05); if (z === g.L.sock.c[2]) return null;
    const L = guardOf(g.pieces, { fore: z, foreY: uy }, null); const f = fit(-1, handOn(-1, L.c, L.a, L.n), g.pieces, L.a); f.sock = L; return f;
  }
  const hx = vg ? .014 : .015, c = vg ? [0, uy - .05, uz] : [0, uy - .03, uz], h = vg ? [hx, .035, .016] : [hx, .018, .015];
  const cc = [c[0] - hx - .0004 + H.hu, uy - .05 * Math.hypot(1, H.tilt), uz + Math.max(0, H.hv - h[2] - .001)];       // the palm on its left face, the fingers against its front, the index just under the handguard
  const f = fit(-1, handOn(-1, cc, [0, -1, 0], [1, 0, 0], 0, 0, key), g.pieces.concat([boxPiece(c, h), boxPiece([0, uy - .012, uz], [.014, .012, .025])]), [0, -1, 0], false, null, key);
  f.sock = { t: 'vgrip', c: cc }; if (key) f.key = key; return f;
}
