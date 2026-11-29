// FRONT ZÉRO — [mouvement] player locomotion feel and first-person camera effects.
// Pure math: no THREE, no DOM. game.js and the Node movement tests import this same file.
// Frame-rate independence: velocities are sub-stepped at 1/240 s and the displacement returned is the integral over the frame;
// every camera spring is solved exactly for the frame (same curve at 30, 60 and 144 fps).
// Top speeds, hitbox heights and the jump height are unchanged (online checks and rc8.3 clients see the same body).

export const FEEL = {
  acc: 52, accK: 17,          // speeding up: at most 52 m/s², then an exponential finish (17 /s): no first-frame jerk, no long creep
  brake: 100, brakeK: 18,     // slowing down, stopping: firmer than speeding up (crisp stops)
  reverse: 0.45,              // a reversal (wished direction against the motion) brakes 45 % harder: dodging keeps its old snap
  air: 17,                    // air control, m/s² (as before)
  sprintUp: 8, sprintDown: 14, // sprint factor easing (1/s): the sprint builds up, stops at once
};
const SUB = 240, TAU = Math.PI * 2;
const sat = x => (x < 0 ? 0 : x > 1 ? 1 : x), clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

/** Ground velocity toward the target velocity (tx, tz). v {x, z} is updated; out {x, z} receives the displacement over dt. */
export function groundStep(v, tx, tz, dt, out) {
  const n = dt > 0 ? Math.min(24, Math.ceil(dt * SUB - 1e-9)) : 0, h = n ? dt / n : 0;
  const eA = 1 - Math.exp(-FEEL.accK * h), eB = 1 - Math.exp(-FEEL.brakeK * h);
  let sx = 0, sz = 0;
  for (let i = 0; i < n; i++) {
    const x0 = v.x, z0 = v.z, dx = tx - x0, dz = tz - z0, d = Math.hypot(dx, dz);
    if (d > 1e-7) {
      const s = Math.hypot(x0, z0), r = s > 1e-4 ? sat(-(dx * x0 + dz * z0) / (d * s)) : 0;      // share of the change that brakes the current motion
      const tl = Math.hypot(tx, tz), q = s > 1e-4 && tl > 1e-4 ? sat(-(tx * x0 + tz * z0) / (tl * s)) : 0;      // reversing (A then D): as quick as before
      const m = Math.min((FEEL.acc + (FEEL.brake - FEEL.acc) * r) * (1 + FEEL.reverse * q) * h, d * (eA + (eB - eA) * r));
      v.x += dx / d * m; v.z += dz / d * m;
    }
    sx += (x0 + v.x) * 0.5 * h; sz += (z0 + v.z) * 0.5 * h;
  }
  out.x = sx; out.z = sz; return out;
}

/** Air control: the wished direction (wx, wz) adds FEEL.air m/s², speed never above cap. Same outputs as groundStep. */
export function airStep(v, wx, wz, cap, dt, out) {
  const n = dt > 0 ? Math.min(24, Math.ceil(dt * SUB - 1e-9)) : 0, h = n ? dt / n : 0, a = FEEL.air * h;
  let sx = 0, sz = 0;
  for (let i = 0; i < n; i++) {
    const x0 = v.x, z0 = v.z; v.x += wx * a; v.z += wz * a;
    const s = Math.hypot(v.x, v.z); if (s > cap && s > 0) { v.x *= cap / s; v.z *= cap / s; }
    sx += (x0 + v.x) * 0.5 * h; sz += (z0 + v.z) * 0.5 * h;
  }
  out.x = sx; out.z = sz; return out;
}

/** Take-off speed giving, with the exact integrator below, the apex the old per-frame integrator gave at 60 fps (1.36 m with 8.1 / 23). */
export function takeOff(v, g, fps = 60) { const h = 1 / fps; let y = 0, vy = v; for (let i = 0; i < 1000; i++) { vy -= g * h; if (vy <= 0) break; y += vy * h; } return Math.sqrt(2 * g * y); }
/** Vertical move over dt under gravity g, exact (trapezoid of a linear speed). Returns [dy, vyAfter]. */
export function fallStep(vy, g, dt, out) { const v1 = vy - g * dt; out[0] = (vy + v1) * 0.5 * dt; out[1] = v1; return out; }

/** Exact damped spring step toward a constant target over dt (w: natural frequency, z: damping ratio). s = {x, v}. */
export function spring(s, target, w, z, dt) {
  if (!(dt > 0)) return s;
  const x0 = s.x - target, v0 = s.v;
  if (z >= 1) { const e = Math.exp(-w * dt), j = (v0 + w * x0) * dt; s.x = (x0 + j) * e + target; s.v = (v0 - w * j) * e; }
  else {
    const wd = w * Math.sqrt(1 - z * z), e = Math.exp(-z * w * dt), c = Math.cos(wd * dt), sn = Math.sin(wd * dt), B = (v0 + z * w * x0) / wd;
    const q = x0 * c + B * sn; s.x = e * q + target; s.v = e * (-z * w * q + wd * (B * c - x0 * sn));
  }
  if (!Number.isFinite(s.x) || !Number.isFinite(s.v)) { s.x = target; s.v = 0; }
  return s;
}

/** Camera effect intensity: setting 'off' | 'reduced' | 'normal'; reduced motion (accessibility) turns them off. */
export const FX_LEVELS = { off: 0, reduced: 0.5, normal: 1 };
export const fxLevel = (setting, reducedMotion) => (reducedMotion ? 0 : FX_LEVELS[setting] ?? 1);

/* landing: a short push (not an instant velocity change), so the camera path stays smooth at any frame rate */
const LAND_T = 0.05, LAND_V = 2.0, LAND_W = 13, LAND_Z = 0.62;
/** Speed at touch-down (m/s, positive down) -> landing strength 0..1. A step down a stair (under 3.6 m/s) gives none. */
export const impactOf = vDown => sat((vDown - 3.6) / 10.4);

/**
 * First-person camera effects. step(dt, i) with
 *   i = { k, ads, crouched, sliding, sprintK, bobA, phase, parity, side, impact }
 *   k: intensity 0..1; bobA: footfall envelope 0..1 from the game; phase: 0..2pi, footfall at 0; parity: alternates each footfall;
 *   side: lateral speed in the view frame (m/s, + = right); impact: landing strength (0..1) on the landing frame only.
 * out = { y, x, roll, fov, gait, gaitA }: offsets (m, m along the view's right, rad, degrees) and the stride phase / envelope for the weapon.
 * Only position, roll and field of view move: never pitch or yaw, so the aim point stays where the player put it.
 */
export function createCamFx() {
  const gait = { x: 1, v: 0 }, env = { x: 0, v: 0 }, roll = { x: 0, v: 0 }, fov = { x: 0, v: 0 }, land = { x: 0, v: 0 }, eye = { x: 1.62, v: 0 };
  const out = { y: 0, x: 0, roll: 0, fov: 0, gait: 0, gaitA: 0 };
  let landLeft = 0, landF = 0;
  return {
    out, eye,
    reset(e = 1.62) { gait.x = 1; gait.v = env.x = env.v = roll.x = roll.v = fov.x = fov.v = land.x = land.v = 0; eye.x = e; eye.v = 0; landLeft = 0; out.y = out.x = out.roll = out.fov = 0; },
    /** crouch / slide / stand eye height, critically damped: smooth start and finish (was an exponential with a jerk at the start) */
    eyeStep(cur, target, dt) { if (Math.abs(eye.x - cur) > 1e-6) { eye.x = cur; eye.v = 0; } return spring(eye, target, 24, 1, dt).x; },      // cur: the game's value (a respawn sets it directly)
    step(dt, i) {
      const k = i.k, ads = sat(i.ads), adsK = 1 - 0.92 * ads;
      spring(gait, i.crouched ? 0.55 : 1 + 0.45 * sat(i.sprintK), 10, 1, dt);
      spring(env, i.bobA, 14, 1, dt);      // the footfall envelope eased once more: no kink when steps start, stop or resume after a landing
      const A = Math.max(0, env.x) * gait.x, phi = i.phase, psi = (phi + (i.parity ? TAU : 0)) * 0.5;
      const vert = -(0.85 * Math.cos(phi) + 0.15 * Math.cos(2 * phi));      // lowest on the footfall, a softer crest
      const bk = A * k * adsK;
      let y = vert * 0.0105 * bk; const x = Math.sin(psi) * 0.0075 * bk, bobRoll = Math.sin(psi) * 0.0055 * bk;      // the head sways toward the stance foot, one side per step
      const sgn = i.sliding ? (i.side < -1 ? -1 : 1) : 0;
      const lean = -clamp(i.side / 7.5, -1, 1) * 0.019 * k * (1 - 0.85 * ads) + sgn * 0.04 * k;      // ~1.1 deg into a strafe, ~2.3 deg in a slide
      spring(roll, lean, 9, 1, dt);
      /* landing: push for LAND_T, then an underdamped spring brings the head back with a small rebound */
      if (i.impact > 0 && k > 0) { landLeft = LAND_T; landF = -LAND_V * i.impact * k / LAND_T; }
      if (landLeft > 0 && dt > 0) { const a = Math.min(dt, landLeft); spring(land, landF / (LAND_W * LAND_W), LAND_W, LAND_Z, a); landLeft -= a; if (dt > a) spring(land, 0, LAND_W, LAND_Z, dt - a); }
      else spring(land, 0, LAND_W, LAND_Z, dt);
      y += land.x;
      spring(fov, (sat(i.sprintK) * 4.5 + (i.sliding ? 5 : 0)) * k * (1 - ads), 7, 1, dt);
      out.y = y; out.x = x; out.roll = roll.x + bobRoll; out.fov = fov.x; out.gait = psi; out.gaitA = A;
      return out;
    },
  };
}
