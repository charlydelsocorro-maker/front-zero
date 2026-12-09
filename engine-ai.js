// FRONT ZÉRO — engine helper: bot and zombie brains. They only write intentions on the actor
// (wishX/wishZ/wishSpeed, yawT, pitch, crouchT) and call ctx.botFire / ctx.melee; the engine moves the bodies.
const rnd = (a, b) => a + Math.random() * (b - a);
const TAU = Math.PI * 2;
const wrap = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };

// yaw: the fastest the body turns, rad/s (no instant about-face); range: sight in clear daylight for a moving target in the view cone (m);
// reactFar: extra reaction time for a target spotted at 60 m (s, proportional to the distance)
// [bots] 29/11: every level shifted up (the old hard is about the new normal). Aim: acq = error right after a full flick (rad), settle = how fast it
// closes (s), lead = share of a crossing target's motion it tracks, recoil = share of the kick it does not pull down, aimY = aim height (chest .. neck);
// spread = hand tremor left once settled. Tactics: tact = odds of the smarter moves (cover cycles, peeks, flanks, careful chase), nade = grenade
// eagerness, coverAt = health share that sends it to cover, strafe = seconds between direction changes, still = odds of standing still in a fight,
// memT = how long it hunts a target it lost (s), call = metres within which it tells its teammates where an enemy is, tReload = magazine share
// under which it reloads out of sight
export const DIFFICULTY = {
  easy: { react: [0.32, 0.52], spread: 0.03, dmg: 0.65, burst: [3, 5], pause: [0.32, 0.8], turn: 7.5, sense: 0.16, fov: 0.05, range: 70, yaw: 6.5, reactFar: 0.45,
    acq: 0.07, settle: 0.45, lead: 0.5, recoil: 0.65, aimY: 1.2, tact: 0.3, nade: 0.5, coverAt: 0.4, strafe: [0.5, 1.3], still: 0.25, memT: 5, call: 0, tReload: 0.35 },
  normal: { react: [0.35, 0.6], spread: 0.025, dmg: 0.7, burst: [2, 5], pause: [0.35, 0.75], turn: 11, sense: 0.12, fov: -0.2, range: 85, yaw: 9, reactFar: 0.8,
    acq: 0.085, settle: 0.45, lead: 0.72, recoil: 0.4, aimY: 1.24, tact: 0.7, nade: 0.8, coverAt: 0.5, strafe: [0.35, 1], still: 0.12, memT: 6.5, call: 18, tReload: 0.5 },
  hard: { react: [0.14, 0.22], spread: 0.011, dmg: 1, burst: [4, 8], pause: [0.12, 0.3], turn: 14, sense: 0.08, fov: -0.3, range: 95, yaw: 11, reactFar: 0.2,
    acq: 0.042, settle: 0.18, lead: 0.93, recoil: 0.2, aimY: 1.32, tact: 1, nade: 1, coverAt: 0.55, strafe: [0.25, 0.75], still: 0.05, memT: 8, call: 28, tReload: 0.6 },
};
// [bots] The Zone keeps the shooting numbers its pacing (engine-zone.js: aimK, fireK, dmgK) was tuned on, i.e. the table before 29/11 and its
// aim rule (oldAim); its bots get the new tactics (cover cycles, low walls, peeks, grenades). Zone timing is the Zone's own business.
const OLD = {
  easy: { react: [0.6, 1.0], spread: 0.075, dmg: 0.4, burst: [2, 4], pause: [0.6, 1.3], turn: 5, sense: 0.24, fov: 0.25, range: 55, yaw: 4.5, reactFar: 0.6, aimY: 1.15 },
  normal: { react: [0.32, 0.55], spread: 0.045, dmg: 0.55, burst: [3, 5], pause: [0.35, 0.9], turn: 7.5, sense: 0.17, fov: 0.05, range: 70, yaw: 6.5, reactFar: 0.45, aimY: 1.15 },
  hard: { react: [0.16, 0.3], spread: 0.026, dmg: 0.75, burst: [3, 7], pause: [0.2, 0.55], turn: 11, sense: 0.11, fov: -0.2, range: 85, yaw: 9, reactFar: 0.3, aimY: 1.15 },
};
// [bots] 9/12 (owner: « ils one-shot trop vite, même de loin »): FAR = metres past 15 m over which the aim error of a round doubles
// (was 70 past 25 m); BOT_HIT = most damage one bot round does to the body, BOT_HEAD = to the head: a single bot round never kills
// (the Longue-Vue did 160 to the body, 320 to the head: one shot from anywhere). Only the Longue-Vue is above either today.
const FAR = 35, BOT_HIT = 60, BOT_HEAD = 85;
export const ZONE_DIFF = {};
for (const k in DIFFICULTY) ZONE_DIFF[k] = Object.assign({}, DIFFICULTY[k], OLD[k], { oldAim: true });
const RANGE = { p9: 12, ar: 20, smg: 12, sg: 7, lmg: 24, sr: 42, flame: 5, sawn: 4.5 };
const CAT_RANGE = { assault: 20, smg: 12, shotgun: 7, lmg: 24, sniper: 42, launcher: 24, special: 28, pistol: 12, melee: 1.1 };
const prefRange = def => RANGE[def.id] || CAT_RANGE[def.cat] || 18;
export const ZOMBIES = {
  walker: { hp: 100, speed: 2.4, damage: 18, wind: 0.42, reach: 1.35 },
  runner: { hp: 70, speed: 5.3, damage: 14, wind: 0.3, reach: 1.3 },
  brute: { hp: 380, speed: 2.0, damage: 38, wind: 0.6, reach: 1.75 },
};

export function newBotAI(difficulty, index) {
  const diff = DIFFICULTY[difficulty] || DIFFICULTY.normal;
  return { order: { type: 'hunt' }, difficulty: DIFFICULTY[difficulty] ? difficulty : 'normal', diff, target: null, visible: false, lostT: 9, lkx: 0, lky: 0, lkz: 0,
    react: 0, burst: 0, burstCd: rnd(0.3, 1), fireCd: 0, ammo: -1, reloadT: 0, strafe: Math.random() < 0.5 ? -1 : 1, strafeT: 0,
    path: null, pi: 0, gx: 1e9, gz: 1e9, repath: 0, senseT: (index % 7) * 0.03 + Math.random() * 0.1, alert: 0, arrived: false,
    sx: 0, sz: 0, stT: 0, stuck: 0, dodgeT: 0, dodgeA: 0, cover: null, coverT: 0, coverCd: 0, huntT: 0, hx: 0, hz: 0, hy: 0, idleT: 0, idleYaw: 0, holdT: 0, wx: 0, wz: 0, wOn: false, puppet: false,
    // loadout: primary + sidearm + grenades (filled on the first update), spare rounds, spin-up, grenade avoidance
    prim: null, sec: null, ammo1: 0, ammo2: 0, res: -1, gearN: 0, swapT: 0, spin: 0, refill: false, fleeT: 0, fleeX: 0, fleeZ: 0, threatT: Math.random() * 0.2, nadeCd: rnd(3, 9),
    // engageR: farthest enemy it picks a fight with (a mode may shorten it: Zone pacing); hitBy/hitT: who shot it last, for how long that still counts; coverAt: health share under which it breaks off for cover; aimK, fireK, dmgK: aim error, burst pacing and damage factors (Zone pacing)
    engageR: Infinity, hitBy: null, hitT: 0, coverAt: diff.coverAt || 0.4, aimK: 1, fireK: 1, dmgK: 1,
    // [bots] aim offset left from the flick (aox sideways, aoy up, rad) and recoil climb (rec); tac: what it is doing (stats and debug);
    // fightT: time in this fight, cycT: when it ducks back into cover, dmgR: damage taken over the last ~2 s, hpL: health last frame;
    // pk*: the spot it peeked from, peekT: going back there; low: crouched behind a low wall, lowT: next check; halfT: target half hidden for that long;
    // flank: side route to a lost target, flankD: decided for this loss, cx/cz/cy: where it chases (last seen + motion), searched; callT: callout cooldown
    aox: 0, aoy: 0, rec: 0, tac: '', fightT: 0, cycT: rnd(2.5, 5), dmgR: 0, hpL: -1, pkx: 0, pky: 0, pkz: 0, peekT: 0, low: false, lowT: 0, halfT: 0, half: false,
    flank: null, flankT: 0, flankD: false, cx: 0, cy: 0, cz: 0, lvx: 0, lvz: 0, searched: false, callT: 0 };
}
export function newZombieAI(type, o, index) {
  const z = ZOMBIES[type] || ZOMBIES.walker;
  return { order: { type: 'hunt' }, zombie: true, type, speed: o.speed ?? z.speed, damage: o.damage ?? z.damage, windT: z.wind, reach: z.reach, target: null, senseT: (index % 9) * 0.04, wind: 0, cd: rnd(0.2, 0.6),
    path: null, pi: 0, gx: 1e9, gz: 1e9, repath: 0, sx: 0, sz: 0, stT: 0, stuck: 0, dodgeT: 0, dodgeA: 0, alert: 0, arrived: false, puppet: false, groan: rnd(2, 8) };
}

export function createAI(ctx) {
  const { grid, nav } = ctx, P = { x: 0, y: 0, z: 0 };
  let E = ctx.E;
  const c3 = [null, null, null], d3 = [0, 0, 0], PA = { x: 0, y: 0, z: 0 };
  const defOf = id => { const W = ctx.weapons || []; for (let i = 0; i < W.length; i++) if (W[i].id === id) return W[i]; return null; };
  /** Sidearm by role (launchers and snipers prefer an automatic pistol, close-range roles sometimes a knife), spare rounds and grenades. */
  function initLoadout(a) {
    const ai = a.ai, W = ctx.weapons || [], prim = a.wdef; ai.prim = prim.id; ai.sec = null; ai.res = -1; ai.gearN = 0; ai.ammo1 = prim.mag; ai.ammo2 = 0;
    if (!ctx.fullLoadout || prim.slot !== 0) return;
    let n = 0, pick = null;
    for (let i = 0; i < W.length; i++) {
      const w = W[i]; if (w.slot !== 1) continue;
      const far = prim.cat === 'sniper' || prim.cat === 'launcher', wt = w.kind === 'melee' ? (prim.cat === 'smg' || prim.cat === 'shotgun' ? 1.2 : 0.3) : w.auto ? (far ? 2.5 : 1) : 1;
      n += wt; if (Math.random() * n < wt) pick = w;
    }
    if (pick) { ai.sec = pick.id; ai.ammo2 = pick.mag; ai.res = prim.reserve === undefined ? -1 : prim.reserve; }
    const g = ctx.gear; if (g && g.proj) ai.gearN = g.mag + (g.reserve || 0);
  }
  const inZone = () => !!(E.cfg && typeof E.cfg.mode === 'string' && E.cfg.mode.startsWith('zone'));
  const baseDmg = ai => ai.diff.dmg;
  const hitK = (a, k) => { const w = a.wdef, d = w && w.dmg; if (!(d > 0)) return k; return Math.min(k, BOT_HIT / d, BOT_HEAD / (d * (w.hs || 1))); };       // [bots] 9/12
  const canReload = a => a.wdef.kind !== 'melee' && !(a.weaponId === a.ai.prim && a.ai.res === 0);
  function swap(a, id) {
    const ai = a.ai; if (a.weaponId === id) return;
    if (a.weaponId === ai.prim) ai.ammo1 = ai.ammo; else ai.ammo2 = ai.ammo;
    ctx.setWeapon(a, id);
    ai.ammo = id === ai.prim ? ai.ammo1 : ai.ammo2; ai.reloadT = 0; ai.burst = 0; ai.spin = 0; ai.swapT = 2.5; ai.react = Math.max(ai.react, 0.35); ai.fireCd = Math.max(ai.fireCd, 0.3);
    if (ai.ammo <= 0 && canReload(a)) { ai.reloadT = a.wdef.reload; ctx.botReload(a, ai.reloadT); }
  }
  /** Weapon for the range: sidearm when the primary is dry, too close for an explosive or a scope, or instead of a reload under fire. */
  function chooseWeapon(a, dist) {
    const ai = a.ai; if (!ai.sec || ai.swapT > 0) return;
    const pd = defOf(ai.prim), sd = defOf(ai.sec); if (!pd || !sd) return;
    const onPrim = a.weaponId === ai.prim, pAmmo = onPrim ? ai.ammo : ai.ammo1, dry = pAmmo <= 0 && ai.res === 0;
    let sec;
    if (dry) sec = true;
    else if (pd.proj && pd.proj.radius > 0) sec = dist < pd.proj.radius + (onPrim ? 2.5 : 4.5);
    else if (sd.kind === 'melee') sec = dist < (onPrim ? 3 : 4.5) && (pd.scope || pd.cat === 'sniper' || pAmmo <= 0 || (onPrim && ai.reloadT > 0));
    else if (pd.scope) sec = dist < (onPrim ? 6 : 9);
    else sec = pAmmo <= 0 && dist < 11 && (!onPrim || ai.reloadT > 0.6);
    if (sec === !onPrim) return;
    swap(a, sec ? ai.sec : ai.prim);
  }
  /**
   * Aim for a projectile weapon: leads the target, aims splash at the feet, solves the arc under gravity.
   * Refuses (false) at point-blank, with a teammate in the blast or in the line of fire, or when the first metres are blocked. Result in PA.
   */
  function aimProjectile(a, tx0, ty0, tz0, tvx, tvz, def, err, skip) {
    const pr = def.proj, s = pr.speed, g = pr.gravity || 0, blast = pr.radius > 0, ex = a.pos.x, ey = a.pos.y + (a.crouch > 0.5 ? 1.05 : 1.5), ez = a.pos.z;
    let tx = tx0, tz = tz0, hx = tx - ex, hz = tz - ez, hd = Math.sqrt(hx * hx + hz * hz) || 1e-3;
    for (let k = 0; k < 2; k++) { const tt = hd / (s * 0.94); tx = tx0 + tvx * tt; tz = tz0 + tvz * tt; hx = tx - ex; hz = tz - ez; hd = Math.sqrt(hx * hx + hz * hz) || 1e-3; }
    if (blast && hd < pr.radius + 1.5) return false;
    const list = E.actors, side = blast ? 1.3 : 0.6, br = pr.radius * 0.85;
    for (let i = 0; i < list.length; i++) {
      const b = list[i]; if (b === a || b === skip || !b.alive || E.isEnemy(a, b)) continue;
      const px = b.pos.x - ex, pz = b.pos.z - ez;
      if (blast && (b.pos.x - tx) * (b.pos.x - tx) + (b.pos.z - tz) * (b.pos.z - tz) < br * br) return false;
      const along = (px * hx + pz * hz) / hd; if (along > 0.3 && along < hd && Math.abs(px * hz - pz * hx) / hd < side) return false;
    }
    let ty = ty0;
    if (blast && !g && !grid.los(ex, ey, ez, tx, ty0, tz)) ty = ty0 + 0.9;      // feet hidden: aim at the body instead
    const dy = ty - ey; let vh, vy;
    if (g > 0) { const s2 = s * s, disc = s2 * s2 - g * (g * hd * hd + 2 * dy * s2); if (disc < 0) return false; const tan = (s2 - Math.sqrt(disc)) / (g * hd), c = 1 / Math.sqrt(1 + tan * tan); vh = c; vy = tan * c; }
    else { const l = Math.sqrt(hd * hd + dy * dy); vh = hd / l; vy = dy / l; }
    let x = hx / hd * vh, y = vy, z = hz / hd * vh;
    const need = Math.min(hd, blast ? pr.radius + 2 : 2.5); if (grid.ray(ex, ey, ez, x, y, z, need) < need - 0.05) return false;
    x += (Math.random() + Math.random() - 1) * err; y += (Math.random() + Math.random() - 1) * err * 0.6; z += (Math.random() + Math.random() - 1) * err;
    const l = Math.sqrt(x * x + y * y + z * z); PA.x = x / l; PA.y = y / l; PA.z = z / l; return true;
  }
  /** Grenades: mostly to flush a target that just broke line of sight, sometimes at a visible one. Never with a teammate near the landing point. */
  function tryThrow(a) {
    const ai = a.ai, t = ai.target, g = ctx.gear; if (!g || !t || !t.alive || ai.reloadT > 0 || ai.lostT > 4 || ai.react > 0) return;
    // [bots] a target that keeps ducking behind cover (half hidden for a while) or just went behind it is flushed out; easy bots rarely bother
    const eager = ai.diff.nade ?? 0.5, camp = ai.visible && ai.halfT > 0.9;
    if (ai.visible && !camp ? Math.random() > (ai.difficulty === 'easy' ? 0.08 : 0.22) : !ai.visible && ai.lostT < 0.5) return;
    if (eager < 0.8 && Math.random() > eager) return;
    const tx = ai.visible ? t.pos.x : ai.lkx, ty = ai.visible ? t.pos.y : ai.lky, tz = ai.visible ? t.pos.z : ai.lkz;
    const hx = tx - a.pos.x, hz = tz - a.pos.z, hd = Math.hypot(hx, hz); if (hd < g.proj.radius + 4 || hd > 22) return;
    if (Math.abs(wrap(Math.atan2(-hx, -hz) - a.yaw)) > 0.7) { if (!ai.visible && eager >= 0.8) { a.yawT = Math.atan2(-hx, -hz); ai.nadeCd = 0.35; } return; }       // turn to it first, try again soon
    if (a.crouch > 0.5 && eager >= 0.5) { ai.nadeUp = 0.35; ai.nadeCd = 0.3; return; }       // ducked behind cover: stand up to throw over it
    if (!aimProjectile(a, tx, ty + 0.1, tz, ai.visible ? t.vx || 0 : 0, ai.visible ? t.vz || 0 : 0, g, ai.diff.spread * (ai.diff.oldAim ? 0.8 : 1.4) * (ai.aimK || 1), t)) return;
    ctx.botThrow(a, g, PA.x, PA.y, PA.z, baseDmg(ai) * (ai.dmgK || 1)); ai.gearN--; ai.nadeCd = rnd(7, 13) * (eager >= 1 ? 0.8 : 1) * (ai.fireK || 1); ai.fireCd = Math.max(ai.fireCd, 0.6); ai.tac = 'nade';
  }

  /** Line of sight to the chest and to the head: 0, 1 (half cover) or 2. */
  function visibleN(a, b) {
    const ex = a.pos.x, ey = a.pos.y + (a.crouch > 0.5 && !(a.ai && a.ai.low) ? 1.05 : 1.5), ez = a.pos.z, hs = b.hScale || 1, ck = b.crouch > 0.5 ? 0.7 : 1;       // [bots] ducked behind a low wall: it can stand up and look any moment
    if (ctx.smoke && ctx.smoke(ex, ey, ez, b.pos.x, b.pos.y + 1.2 * hs, b.pos.z)) return 0;
    return (grid.los(ex, ey, ez, b.pos.x, b.pos.y + 1.15 * hs * ck, b.pos.z) ? 1 : 0) + (grid.los(ex, ey, ez, b.pos.x, b.pos.y + 1.6 * hs * ck, b.pos.z) ? 1 : 0);
  }
  /** Light and fog of the scene, read once a second: darkness (night map, dark weekly rule) shortens sight down to 60 %, fog caps it at 1 / density. */
  const env = { at: -9, light: 1, fogR: 1e9 };
  function readEnv() {
    const t = E.time || 0; if (t - env.at < 1 && t >= env.at) return; env.at = t;
    let light = 1, fogR = 1e9;
    try { const f = E.internals && E.internals.scene && E.internals.scene.fog; if (f) { if (f.density > 0) fogR = 1 / f.density; if (f.color) light = Math.min(1, Math.max(0.6, (0.3 * f.color.r + 0.59 * f.color.g + 0.11 * f.color.b) / 0.25)); } } catch { /* keep clear daylight */ }
    env.light = light; env.fogR = fogR;
  }
  /** Moving faster than a slow walk (any soldier, the local player included: measured from its positions, not from its inputs). */
  function moving(b) {
    const t = E.time || 0;
    if (b._mt === undefined || t < b._mt || t - b._mt > 0.8) { b._mt = t; b._mx = b.pos.x; b._mz = b.pos.z; return !!b._mv; }
    if (t - b._mt >= 0.2) { b._ms = Math.hypot(b.pos.x - b._mx, b.pos.z - b._mz) / (t - b._mt); b._mv = b._ms > 1.2; b._mt = t; b._mx = b.pos.x; b._mz = b.pos.z; }
    return !!b._mv;
  }
  /**
   * How far this enemy can be noticed right now, one rule for every soldier: the difficulty's sight range for a moving target in the view
   * cone, 70 % of it for a still one, 135 % for one that fires; crouching 85 %; darkness and fog shorten it. Outside the view cone: 15 m,
   * or 40 m for a shot heard (a bot that was just hit looks all around).
   */
  function spotR(a, b, raw, ahead) {
    const ai = a.ai, diff = ai.diff, firing = b.shotT > 0;
    if (ahead < diff.fov * raw && ai.alert <= 0) return firing ? 40 : b.crouch > 0.5 ? 4 : moving(b) && b._ms > 8.4 ? 25 : 15;       // heard, not seen: a crouched step only at 4 m, a sprint from 25 m
    return Math.max(15, Math.min(diff.range * env.light, env.fogR) * (firing ? 1.35 : moving(b) ? 1 : 0.7) * (b.crouch > 0.5 ? 0.85 : 1));
  }
  function visible(a, b) {
    const ex = a.pos.x, ey = a.pos.y + (a.crouch > 0.5 ? 1.05 : 1.5), ez = a.pos.z, hs = b.hScale || 1;
    if (ctx.smoke && ctx.smoke(ex, ey, ez, b.pos.x, b.pos.y + 1.2 * hs, b.pos.z)) return false;       // a smoke cloud hides whoever is behind it
    return grid.los(ex, ey, ez, b.pos.x, b.pos.y + 1.15 * hs * (b.crouch > 0.5 ? 0.7 : 1), b.pos.z) || grid.los(ex, ey, ez, b.pos.x, b.pos.y + 1.6 * hs * (b.crouch > 0.5 ? 0.7 : 1), b.pos.z);
  }
  /**
   * Target choice, one rule for every soldier (the local player is never singled out): the nearest enemy first, then whoever shot me
   * last, a wounded enemy (an easy finish), the current target (no flicking between two). Only the three best are ray-tested.
   */
  function sense(a) {
    const ai = a.ai, diff = ai.diff, fx = -Math.sin(a.yaw), fz = -Math.cos(a.yaw), list = E.actors, by = ai.hitT > 0 ? ai.hitBy : null, er = ai.engageR;
    c3[0] = c3[1] = c3[2] = null; d3[0] = d3[1] = d3[2] = Infinity; readEnv();
    for (let i = 0; i < list.length; i++) {
      const b = list[i]; if (b === a || !b.alive || !E.isEnemy(a, b)) continue;
      const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, raw = Math.sqrt(dx * dx + dz * dz); if (raw > diff.range * 1.35) continue;
      let d = raw;
      if (b === by) d *= 0.55;       // it shoots at me: answer it, even beyond the reach the mode allows
      else if (raw > er) continue;
      else if (b !== ai.target && raw > spotR(a, b, raw, dx * fx + dz * fz)) continue;       // not noticed (yet): too far for the light, out of the view cone, still or crouched
      if (b === ai.target) d *= 0.75;
      const mh = b.maxHp || 100; if (b.hp < mh && b.shotT > 0) d *= 0.7 + 0.3 * Math.max(0, b.hp) / mh;       // a wounded enemy caught in a firefight is the easier kill
      if (E.spawnGuard) d += E.spawnGuard.penalty(b);       // a spawn-protected enemy comes after an exposed one (engine-guard.js)
      if (d < d3[0]) { c3[2] = c3[1]; d3[2] = d3[1]; c3[1] = c3[0]; d3[1] = d3[0]; c3[0] = b; d3[0] = d; }
      else if (d < d3[1]) { c3[2] = c3[1]; d3[2] = d3[1]; c3[1] = b; d3[1] = d; }
      else if (d < d3[2]) { c3[2] = b; d3[2] = d; }
    }
    let seen = null, sn = 0;
    for (let k = 0; k < 3 && !seen; k++) {
      const b = c3[k]; if (!b) continue;
      const n = visibleN(a, b); if (!n) continue;
      if (n === 1 && b !== by && b !== ai.target) { const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, raw = Math.sqrt(dx * dx + dz * dz); if (raw > 15 && raw > 0.75 * spotR(a, b, raw, dx * fx + dz * fz)) continue; }       // half behind cover: noticed nearer
      seen = b; sn = n;
    }
    if (seen) {
      if (seen !== ai.target || !ai.visible) {
        // [bots] a far target takes longer to make out; one it was already aiming at (pre-aimed at a corner, just lost) is quicker
        const sx = seen.pos.x - a.pos.x, sz = seen.pos.z - a.pos.z, sd = Math.sqrt(sx * sx + sz * sz), again = ai.lostT < 1.2 && seen === ai.target, ang = Math.abs(wrap(Math.atan2(-sx, -sz) - a.yaw));
        ai.react = (rnd(diff.react[0], diff.react[1]) + sd / 60 * (diff.reactFar || 0.45)) * (again ? 0.4 : ang < 0.3 ? 0.75 : 1);
        // [bots] the flick: the aim lands off the target by an error that grows with the turn it takes, then settles (fight)
        const m = (diff.acq || 0.06) * (0.3 + 0.7 * Math.min(1, ang / 0.8)) * (again ? 0.6 : 1);
        ai.aox = (Math.random() < 0.5 ? -m : m) * rnd(0.6, 1.25); ai.aoy = m * rnd(-0.6, 0.6); ai.rec = 0;
        if (seen !== ai.target) { ai.fightT = 0; ai.cycT = rnd(2.5, 5); }
        ai.flankD = false; ai.flank = null; ai.searched = false; ai.peekT = 0;
        if (diff.call && a.team != null) callout(a, seen);
      }
      ai.half = sn === 1;
      ai.target = seen; ai.visible = true; ai.lostT = 0; ai.lkx = seen.pos.x; ai.lky = seen.pos.y; ai.lkz = seen.pos.z; ai.lvx = seen.vx || 0; ai.lvz = seen.vz || 0;
    } else ai.visible = false;
  }
  /** [bots] Tells up to two idle teammates nearby where the enemy I just spotted is: they come, one of them often by a side route (chase). */
  function callout(a, b) {
    const ai = a.ai, R = ai.diff.call; if (!R || ai.callT > 0) return; ai.callT = 3;
    const list = E.actors; let n = 0;
    for (let i = 0; i < list.length && n < 2; i++) {
      const c = list[i], ci = c.ai; if (c === a || !ci || ci.zombie || ci.puppet || c.isRemote || !c.alive || c.team !== a.team) continue;
      if (ci.visible || (ci.target && ci.lostT < 3) || ci.coverOn) continue;
      const o = ci.order; if (o && (o.type === 'goto' || o.type === 'hold')) continue;       // objectives first
      const dx = c.pos.x - a.pos.x, dz = c.pos.z - a.pos.z; if (dx * dx + dz * dz > R * R) continue;
      ci.target = b; ci.visible = false; ci.lostT = 0.6; ci.lkx = b.pos.x; ci.lky = b.pos.y; ci.lkz = b.pos.z; ci.lvx = b.vx || 0; ci.lvz = b.vz || 0;
      ci.flankD = false; ci.flank = null; ci.searched = false; ci.peekT = 0; ci.tac = 'call'; n++;
    }
  }
  function steer(a, x, z) { const dx = x - a.pos.x, dz = z - a.pos.z, d = Math.sqrt(dx * dx + dz * dz); if (d < 1e-4) { a.wishX = a.wishZ = 0; return 0; } a.wishX = dx / d; a.wishZ = dz / d; return d; }
  /** Path-follow to a 3D goal. Returns true when within tol. */
  function goTo(a, x, y, z, dt, tol, minRepath) {
    const ai = a.ai, dx = x - a.pos.x, dz = z - a.pos.z, d = Math.sqrt(dx * dx + dz * dz);
    if (d < tol && Math.abs(y - a.pos.y) < 1.6) { ai.path = null; a.wishX = a.wishZ = 0; return true; }
    ai.repath -= dt;
    const moved = Math.hypot(ai.gx - x, ai.gz - z);
    const need = !ai.path || ai.pi >= ai.path.length || (moved > 2.5 && ai.repath < 3 - (minRepath || 0.4)) || ai.repath <= 0;
    if (need && ctx.budget.path > 0) {
      ctx.budget.path--; ai.path = nav.path(a.pos.x, a.pos.y, a.pos.z, x, y, z); ai.pi = 0; ai.gx = x; ai.gz = z; ai.repath = rnd(3, 4.5);
      { const B = ctx.budget; if (B.far2 > 0 && (a.pos.x - B.cx) * (a.pos.x - B.cx) + (a.pos.z - B.cz) * (a.pos.z - B.cz) > B.far2) ai.repath *= 2; }       // [cinquante] a crowd (50-soldier Zone): far from the camera, half as many path searches
      if (ai.path && ai.path.length > 1) { const w = ai.path[0]; if (Math.hypot(w.x - a.pos.x, w.z - a.pos.z) < 0.5) ai.pi = 1; }
    }
    if (ai.path && ai.pi < ai.path.length) {
      let w = ai.path[ai.pi];
      if (Math.hypot(w.x - a.pos.x, w.z - a.pos.z) < 0.42 && Math.abs(w.y - a.pos.y) < 0.7) { ai.pi++; if (ai.pi < ai.path.length) w = ai.path[ai.pi]; else { steer(a, x, z); return false; } }
      steer(a, w.x, w.z);
    } else steer(a, x, z);
    return false;
  }
  function unstick(a, dt) {
    const ai = a.ai; ai.stT += dt;
    if (ai.dodgeT > 0) { ai.dodgeT -= dt; const c = Math.cos(ai.dodgeA), s = Math.sin(ai.dodgeA), x = a.wishX, z = a.wishZ; a.wishX = x * c - z * s; a.wishZ = x * s + z * c; }
    if (ai.stT < 0.8) return; ai.stT = 0;
    const wants = (a.wishX !== 0 || a.wishZ !== 0) && a.wishSpeed > 0.5, moved = Math.hypot(a.pos.x - ai.sx, a.pos.z - ai.sz); ai.sx = a.pos.x; ai.sz = a.pos.z;
    if (!wants || moved > 0.3) { ai.stuck = 0; return; }
    ai.stuck++; ai.path = null; ai.repath = 0; ai.dodgeT = 0.55; ai.dodgeA = Math.random() < 0.5 ? 1.35 : -1.35;
    if (ai.stuck >= 5) { const i = nav.nodeAt(a.pos.x, a.pos.y, a.pos.z, false, 12); if (i >= 0) { nav.nodePos(i, P); a.pos.x = P.x; a.pos.y = P.y; a.pos.z = P.z; a.body.vy = 0; } ai.stuck = 0; ctx.stats.unstuck++; }
  }
  function clearShot(a, t, dx, dz, dist) {
    const list = E.actors;
    for (let i = 0; i < list.length; i++) {
      const b = list[i]; if (b === a || b === t || !b.alive || E.isEnemy(a, b)) continue;
      const px = b.pos.x - a.pos.x, pz = b.pos.z - a.pos.z, along = px * dx + pz * dz; if (along < 0.3 || along > dist) continue;
      if (Math.abs(px * dz - pz * dx) < 0.6) return false;
    }
    return true;
  }
  function findCover(a, t) {
    let bs = Infinity, found = false;
    for (let k = 0; k < 10; k++) {
      const i = nav.randomNear(a.pos.x, a.pos.z, 9); if (i < 0) continue; nav.nodePos(i, P);
      if (Math.abs(P.y - a.pos.y) > 1.2 || grid.los(P.x, P.y + 1.5, P.z, t.pos.x, t.pos.y + 1.5, t.pos.z)) continue;
      const d = Math.hypot(P.x - a.pos.x, P.z - a.pos.z) - Math.hypot(P.x - t.pos.x, P.z - t.pos.z) * 0.15;
      if (d < bs) { bs = d; if (!a.ai.cover) a.ai.cover = { x: 0, y: 0, z: 0 }; a.ai.cover.x = P.x; a.ai.cover.y = P.y; a.ai.cover.z = P.z; found = true; }
    }
    return found;
  }
  function fight(a, dt, anchorX, anchorZ, anchorR, noMove) {
    const ai = a.ai, diff = ai.diff, t = ai.target, def = a.wdef, tact = diff.tact ?? 0.5;
    const dx = t.pos.x - a.pos.x, dz = t.pos.z - a.pos.z, dist = Math.sqrt(dx * dx + dz * dz) || 1e-3, nx = dx / dist, nz = dz / dist, px = -nz, pz = nx;
    const hs = t.hScale || 1, aimH = diff.aimY || 1.15, ty = t.pos.y + (t.crouch > 0.5 ? 0.8 * aimH / 1.15 : aimH) * hs, ey = a.pos.y + (a.crouch > 0.5 ? 1.05 : 1.5);
    a.yawT = Math.atan2(-dx, -dz); a.pitch = Math.atan2(ty - ey, dist);
    ai.fightT += dt;
    // [bots] aim: the flick error closes with time (settle); a target crossing the view drags the aim behind it (lead); the kick wears off between rounds
    const kS = Math.exp(-dt / (diff.settle || 0.35)), lat = ((t.vx || 0) - (a.vx || 0) * 0.5) * px + ((t.vz || 0) - (a.vz || 0) * 0.5) * pz;
    ai.aox = ai.aox * kS - (1 - (diff.lead ?? 0.5)) * lat / Math.max(2, dist) * dt; ai.aoy *= kS; ai.rec *= Math.exp(-dt / 0.28);
    // [bots] low wall in front of me (its eyes cannot see me crouched, I hit it standing): hold it, duck between bursts
    ai.lowT -= dt;
    if (ai.lowT <= 0) { ai.lowT = rnd(0.25, 0.4); const te = t.pos.y + (t.crouch > 0.5 ? 1.05 : 1.5) * hs; ai.low = !noMove && tact > 0 && def.kind !== 'melee' && dist > 6 && !ai.coverOn && !grid.los(t.pos.x, te, t.pos.z, a.pos.x, a.pos.y + 1.0, a.pos.z) && grid.los(a.pos.x, a.pos.y + 1.5, a.pos.z, t.pos.x, t.pos.y + 1.25 * hs, t.pos.z); }
    // movement: cover when hurt, reloading, out of rounds, losing the duel, or now and then to break the duel (peek again from the same spot later)
    const hurt = a.hp < a.maxHp * (ai.coverAt || 0.4), lowAmmo = def.kind !== 'melee' && def.mag > 2 && ai.ammo <= Math.max(1, def.mag * 0.12) && dist > 8;
    const pressed = tact >= 0.7 && ai.dmgR > 28 && a.hp < a.maxHp * 0.85;
    let cyc = false; if (ai.fightT > ai.cycT) { ai.cycT = ai.fightT + rnd(3, 6); cyc = dist > 10 && !ai.low && Math.random() < tact * 0.8; }
    const wantCover = !noMove && (hurt || ai.reloadT > 0 || lowAmmo || pressed || cyc) && ai.coverCd <= 0;
    if (noMove) ai.coverOn = false;
    if (wantCover && !ai.coverOn && ctx.budget.cover > 0) {
      ctx.budget.cover--;
      if (findCover(a, t)) { ai.coverOn = true; ai.coverT = hurt ? rnd(2.2, 3.6) : rnd(0.8, 1.7); ai.path = null; ai.low = false; ai.pkx = a.pos.x; ai.pky = a.pos.y; ai.pkz = a.pos.z; ai.tac = hurt ? 'cover' : ai.reloadT > 0 || lowAmmo ? 'reload' : 'duck'; }
      else ai.coverCd = 1.5;
    }
    if (ai.coverOn) coverStep(a, dt);
    else if (!noMove && def.kind === 'melee') {
      a.wishSpeed = a.speed; a.crouchT = 0;
      if (dist > 3) goTo(a, t.pos.x, t.pos.y, t.pos.z, dt, 0.9, 0.3); else if (dist > 0.9) { a.wishX = nx; a.wishZ = nz; } else a.wishX = a.wishZ = 0;
    } else if (!noMove && ai.low) {
      a.wishX = a.wishZ = 0; ai.tac = 'low';
      a.crouchT = ai.reloadT > 0 || ai.react > 0 || ai.swapT > 2.2 || (ai.burst <= 0 && ai.burstCd > 0.12) ? 1 : 0;
    } else if (!noMove) {
      const sr = diff.strafe || [0.5, 1.4]; if (ai.tac === 'low') ai.tac = '';
      ai.strafeT -= dt; if (ai.strafeT <= 0 || a.bump) { ai.strafe = -ai.strafe; if (Math.random() < (diff.still ?? 0.3)) ai.strafe = 0; else if (ai.strafe === 0) ai.strafe = Math.random() < 0.5 ? -1 : 1; ai.strafeT = rnd(sr[0], sr[1]); }
      const pref = prefRange(def); let adv = dist > pref * 1.25 ? 1 : dist < pref * 0.45 ? -0.7 : 0;
      if (adv > 0 && ai.dmgR > 12 && tact >= 0.7) adv = 0;       // [bots] under fire: no straight push across open ground
      let wx = nx * adv - nz * ai.strafe * 0.8, wz = nz * adv + nx * ai.strafe * 0.8;
      if (anchorR > 0) { const ox = a.pos.x + wx * 1.2 - anchorX, oz = a.pos.z + wz * 1.2 - anchorZ; if (ox * ox + oz * oz > anchorR * anchorR) { wx = anchorX - a.pos.x; wz = anchorZ - a.pos.z; } }
      const l = Math.hypot(wx, wz); if (l > 1e-3) { a.wishX = wx / l; a.wishZ = wz / l; } else a.wishX = a.wishZ = 0;
      a.wishSpeed = a.speed * (0.8 + 0.15 * tact); a.crouchT = ai.strafe === 0 && dist > 14 ? 1 : 0;
    }
    // fire control
    if (ai.reloadT > 0) { ai.spin = 0; return; }
    if (ai.react > 0) { ai.react -= dt; return; }
    ai.fireCd -= dt; ai.burstCd -= dt;
    if (def.spin) { ai.spin += dt; if (ai.spin < def.spin) return; }       // spin-up: no round before the barrels are up to speed
    if (def.kind === 'melee') {
      if (ai.fireCd > 0 || dist > def.range * 0.92 || Math.abs(t.pos.y - a.pos.y) > 1.6 || Math.abs(wrap(a.yawT - a.yaw)) > 0.5) return;
      const my = ty - ey, ml = Math.sqrt(dist * dist + my * my); ctx.botFire(a, dx / ml, my / ml, dz / ml, Math.min(1, baseDmg(ai) + 0.25)); ai.fireCd = 60 / def.rpm * rnd(1.1, 1.6); return;
    }
    if (ai.burst <= 0) { if (ai.burstCd > 0) return; ai.burst = def.burst ? def.burst : Math.max(1, Math.round(rnd(diff.burst[0], diff.burst[1]) / (ai.fireK || 1))) * (def.auto ? 1 : 0) + (def.auto ? 0 : 1 + (Math.random() < 0.5 ? 1 : 0)); ai.first = true; }       // fireK > 1: shorter bursts, longer pauses (Zone pacing)
    if (ai.fireCd > 0) return;
    if (Math.abs(wrap(a.yawT - a.yaw)) > 0.2) return;
    if (ai.low && a.crouch > 0.5) { a.crouchT = 0; return; }       // [bots] stand up over the low wall first
    if (!visible(a, t)) { ai.fireCd = 0.1; return; }       // never through a wall: the sight line is checked before every round, not only at the last look
    const k = ai.aimK || 1;
    if (def.kind === 'projectile') {       // lead + arc; explosives never at point-blank or near a teammate
      const blast = def.proj.radius > 0, perr = (diff.oldAim ? diff.spread : diff.spread * 1.5 + Math.abs(ai.aox) * 0.5) * (0.6 + Math.hypot(t.vx || 0, t.vz || 0) * 0.04) * k;
      if (!aimProjectile(a, t.pos.x, blast ? t.pos.y + (def.proj.bounce > 0 ? 0.95 : 0.15) : ty, t.pos.z, t.vx || 0, t.vz || 0, def, perr, t)) { ai.strafeT = 0; ai.fireCd = 0.25; return; }      // rockets at the feet, bouncing grenades at the body (they go off on contact)
      ctx.botFire(a, PA.x, PA.y, PA.z, baseDmg(ai) * (ai.dmgK || 1));
      ai.first = false; ai.burst--; ai.ammo--; ai.fireCd = Math.max(60 / def.rpm * rnd(1.15, 1.5), rnd(0.5, 0.8));
      if (ai.burst <= 0) ai.burstCd = rnd(diff.pause[0], diff.pause[1]);
      if (ai.ammo <= 0 && canReload(a)) { ai.reloadT = def.reload * 1.15; ctx.botReload(a, ai.reloadT); }
      return;
    }
    if (!clearShot(a, t, nx, nz, dist)) { ai.strafeT = 0; ai.fireCd = 0.15; return; }
    // [bots] error of this round (rad): what is left of the flick + tracking lag, the recoil climb, and the hand and weapon spread (wider far away)
    const own = Math.hypot(a.vx, a.vz); let eh, ev;
    if (diff.oldAim) { const err = diff.spread * (1 + Math.hypot(t.vx || 0, t.vz || 0) * 0.09 + own * 0.05 + (ai.first ? 0 : 0.25)) * k * (1 + Math.max(0, dist - 25) / 70) + def.spread; eh = (Math.random() + Math.random() - 1) * err; ev = (Math.random() + Math.random() - 1) * err * 0.8; }       // Zone: the rule before 29/11
    else { const jit = diff.spread * (1 + own * 0.05 + (ai.first ? 0 : 0.15)) * (1 + Math.max(0, dist - 15) / FAR) + def.spread; eh = (ai.aox + (Math.random() + Math.random() - 1) * jit + (Math.random() - 0.5) * ai.rec * 0.6) * k; ev = (ai.aoy + ai.rec + (Math.random() + Math.random() - 1) * jit * 0.8) * k; }
    const ax = dx + px * eh * dist, ay = (ty - ey) + ev * dist, az = dz + pz * eh * dist;
    const al = Math.sqrt(ax * ax + ay * ay + az * az);
    ctx.botFire(a, ax / al, ay / al, az / al, hitK(a, baseDmg(ai) * (ai.dmgK || 1)));
    ai.rec = Math.min(0.09, ai.rec + (def.rec || 0.01) * (diff.recoil ?? 0.5) * (def.auto ? 1 : 0.5));
    ai.first = false; ai.burst--; ai.ammo--;
    ai.fireCd = def.burst ? 60 / def.rpm : def.id === 'sg' ? rnd(0.95, 1.25) : def.id === 'sr' ? rnd(1.5, 1.9) : def.auto ? Math.max(def.spin ? 0.06 : 0.105, 60 / def.rpm) : Math.max(60 / def.rpm * rnd(1.15, 1.5), rnd(0.26, 0.42));
    if (ai.burst <= 0) ai.burstCd = def.burst ? Math.max(def.burstGap || 0.2, rnd(diff.pause[0], diff.pause[1]) * (ai.fireK || 1)) : rnd(diff.pause[0], diff.pause[1]) * (ai.fireK || 1);
    if (ai.ammo <= 0 && canReload(a)) { ai.reloadT = def.reload * 1.15; ctx.botReload(a, ai.reloadT); }
  }
  /** [bots] In cover: get there, crouch, top the magazine up, wait for health where it comes back (solo), then peek again from where it fought. */
  function coverStep(a, dt) {
    const ai = a.ai; ai.coverT -= dt; a.wishSpeed = a.speed;
    if (goTo(a, ai.cover.x, ai.cover.y, ai.cover.z, dt, 0.5)) {
      a.crouchT = 1;
      if (ai.reloadT <= 0 && !ai.visible && ai.ammo < a.wdef.mag * 0.7 && canReload(a)) { ai.reloadT = a.wdef.reload * 1.1; ctx.botReload(a, ai.reloadT); }
    }
    const heal = !!(E.rules && E.rules.regen) && !ai.visible && a.hp < a.maxHp * Math.min(0.9, (ai.coverAt || 0.4) + 0.3) && ai.coverT > -5;
    if (ai.coverT <= 0 && ai.reloadT <= 0 && !heal) {
      ai.coverOn = false; ai.coverCd = rnd(2.5, 5); ai.path = null;
      if ((ai.diff.tact ?? 0.5) > 0 && ai.target && ai.target.alive && !ai.visible) { ai.peekT = 2.5; ai.tac = 'peek'; }
    }
  }
  /** [bots] Look where the lost target was (pre-aim the corner it went behind). */
  function preAim(a) {
    const ai = a.ai, dx = ai.lkx - a.pos.x, dz = ai.lkz - a.pos.z, d = Math.sqrt(dx * dx + dz * dz); if (d < 1.5) { faceMove(a); return; }
    a.yawT = Math.atan2(-dx, -dz); a.pitch = Math.atan2(ai.lky + 1.3 - (a.pos.y + 1.5), d);
  }
  /** [bots] Side route to a lost target: a point beside where it was, partway back toward me, on its floor. */
  function planFlank(a) {
    const ai = a.ai, hx = ai.lkx - a.pos.x, hz = ai.lkz - a.pos.z, hd = Math.sqrt(hx * hx + hz * hz); if (hd < 8 || hd > 45) return false;
    const ux = hx / hd, uz = hz / hd, side = Math.random() < 0.5 ? -1 : 1, off = Math.min(12, hd * 0.6) * rnd(0.8, 1.1);
    for (let k = 0; k < 2; k++) {
      const s = k ? -side : side, fx = ai.lkx - ux * hd * 0.35 - uz * s * off, fz = ai.lkz - uz * hd * 0.35 + ux * s * off;
      const i = nav.nodeAt(fx, ai.lky, fz, false, 4); if (i < 0) continue; nav.nodePos(i, P); if (Math.abs(P.y - ai.lky) > 2.5) continue;
      if (!ai.flank) ai.flank = { x: 0, y: 0, z: 0 }; ai.flank.x = P.x; ai.flank.y = P.y; ai.flank.z = P.z; ai.flankT = 7; ai.tac = 'flank'; return true;
    }
    return false;
  }
  const SHOOTER = { pos: { x: 0, y: 0, z: 0 } };
  /** [bots] A lost target: out of the line of fire first if shot from out of sight, back to the peek spot, a side route now and then
   * (more often when a teammate already goes straight), else to where it was going (last seen + its motion), slower near it, aimed at it. */
  function chase(a, dt) {
    const ai = a.ai, tact = ai.diff.tact ?? 0.5;
    if (ai.peekT > 0) { ai.peekT -= dt; a.wishSpeed = a.speed * 0.75; if (goTo(a, ai.pkx, ai.pky, ai.pkz, dt, 0.6)) ai.peekT = 0; preAim(a); return; }
    if (ai.hitT > 2.4 && ai.hitBy === ai.target && ai.coverCd <= 0 && tact > 0 && ctx.budget.cover > 0 && Math.random() < tact) {
      ctx.budget.cover--; SHOOTER.pos.x = ai.lkx; SHOOTER.pos.y = ai.lky; SHOOTER.pos.z = ai.lkz;
      if (findCover(a, SHOOTER)) { ai.coverOn = true; ai.coverT = rnd(0.8, 1.6); ai.path = null; ai.pkx = a.pos.x; ai.pky = a.pos.y; ai.pkz = a.pos.z; ai.tac = 'cover'; coverStep(a, dt); preAim(a); return; }
      ai.coverCd = 1.5;
    }
    if (!ai.flankD && ai.lostT > 0.35) {
      ai.flankD = true; ai.searched = false; ai.cx = ai.lkx; ai.cy = ai.lky; ai.cz = ai.lkz;
      const vx = Math.max(-5, Math.min(5, ai.lvx * 0.8)), vz = Math.max(-5, Math.min(5, ai.lvz * 0.8));
      if (vx * vx + vz * vz > 1) { const i = nav.nodeAt(ai.lkx + vx, ai.lky, ai.lkz + vz, false, 4); if (i >= 0) { nav.nodePos(i, P); if (Math.abs(P.y - ai.lky) < 2.5) { ai.cx = P.x; ai.cy = P.y; ai.cz = P.z; } } }
      let odds = tact * 0.35;
      if (a.team != null && tact > 0) { const L = E.actors; for (let j = 0; j < L.length; j++) { const c = L[j]; if (c !== a && c.ai && c.alive && c.team === a.team && c.ai.target === ai.target && !c.ai.flank) { odds = tact * 0.8; break; } } }
      if (Math.random() < odds) planFlank(a);
    }
    if (ai.flank) {
      ai.flankT -= dt; a.wishSpeed = a.speed;
      if (goTo(a, ai.flank.x, ai.flank.y, ai.flank.z, dt, 1.2) || ai.flankT <= 0) ai.flank = null;
      if (Math.hypot(ai.lkx - a.pos.x, ai.lkz - a.pos.z) < 16) preAim(a); else faceMove(a);
      return;
    }
    const d = Math.hypot(ai.cx - a.pos.x, ai.cz - a.pos.z);
    a.wishSpeed = a.speed * (d < 9 && tact >= 0.7 ? 0.7 : 1);
    if (goTo(a, ai.cx, ai.cy, ai.cz, dt, 1.2)) {
      if (!ai.searched && tact >= 0.7) { ai.searched = true; const i = nav.randomNear(ai.cx, ai.cz, 6); if (i >= 0) { nav.nodePos(i, P); ai.cx = P.x; ai.cy = P.y; ai.cz = P.z; ai.tac = 'search'; } else ai.target = null; }
      else ai.target = null;
    }
    if (tact >= 0.5 && d < 18) preAim(a); else faceMove(a);
  }
  function idle(a, dt) {
    const ai = a.ai; a.wishX = a.wishZ = 0; ai.idleT -= dt;
    if (ai.idleT <= 0) { ai.idleT = rnd(1.2, 3); ai.idleYaw = a.yaw + rnd(-1.4, 1.4); }
    a.yawT = ai.idleYaw; a.pitch = 0;
  }
  function faceMove(a) { if (a.wishX !== 0 || a.wishZ !== 0) a.yawT = Math.atan2(-a.wishX, -a.wishZ); a.pitch *= 0.9; }

  /** Wrapper around the brain: live grenades come first (run), then grenade throws. */
  function bot(a, dt) {
    const ai = a.ai;
    botCore(a, dt);
    if (ctx.threat) {
      ai.threatT -= dt;
      if (ai.threatT <= 0) {
        ai.threatT = 0.1 + Math.random() * 0.08; const p = ctx.threat(a);
        if (p) { let fx = a.pos.x - p.x, fz = a.pos.z - p.z; const l = Math.hypot(fx, fz); if (l < 0.3) { const r = Math.random() * TAU; fx = Math.cos(r); fz = Math.sin(r); } else { fx /= l; fz /= l; } if (ai.fleeT <= 0 || fx * ai.fleeX + fz * ai.fleeZ < 0.2) { ai.fleeX = fx; ai.fleeZ = fz; } ai.fleeT = 0.45; }
      }
      if (ai.fleeT > 0) {
        ai.fleeT -= dt;
        if (a.bump) { const c = 0.5, s = ai.strafe < 0 ? -0.866 : 0.866, x = ai.fleeX, z = ai.fleeZ; ai.fleeX = x * c - z * s; ai.fleeZ = x * s + z * c; }      // wall in the way: slide along it
        a.wishX = ai.fleeX; a.wishZ = ai.fleeZ; a.wishSpeed = a.speed * 1.12; a.crouchT = 0; ai.coverOn = false; ai.path = null; ai.repath = 0;
        if (!ai.visible) a.yawT = Math.atan2(-a.wishX, -a.wishZ);
      }
    }
    if (ai.gearN > 0 && ai.fleeT <= 0) { ai.nadeCd -= dt; if (ai.nadeCd <= 0) { ai.nadeCd = !ai.visible && ai.target && ai.lostT < 4 ? 0.4 : 1; tryThrow(a); } }       // [bots] a target just gone behind cover: looked at more often
    if (ai.nadeUp > 0) { ai.nadeUp -= dt; a.crouchT = 0; }       // [bots] standing up for a throw
    if (ctx.botGear) ctx.botGear(a, dt);
    if (ai.hitT > 0) ai.hitT -= dt;
    // no instant about-face: the engine eases yaw toward yawT by min(1, dt * turn) each frame; cap that step at diff.yaw rad/s
    const k = Math.min(1, dt * ai.diff.turn), yd = wrap(a.yawT - a.yaw), lim = k > 0 ? (ai.diff.yaw || 6.5) * dt / k : 0;
    if (yd > lim) a.yawT = a.yaw + lim; else if (yd < -lim) a.yawT = a.yaw - lim;
  }
  // map lanes (world.lanes, [x, z, y]): once per order or life, a bot may detour through the underground or the heights; no effect on maps without lanes
  function laneGo(a, o, dt) {
    const ai = a.ai, L = E.world && E.world.lanes;
    if (!L || !L.length || !(o.radius >= 1.5)) return false;
    if (ai.laneO !== o) {
      ai.laneO = o; ai.lane = null; ai.laneT = 0; const dD = Math.hypot(o.x - a.pos.x, o.z - a.pos.z);
      if (dD > 20 && Math.random() < (L.chance || 0.55)) { let W = 0; for (let i = 0; i < L.length; i++) { const l = L[i], w = l[3] || 1, dA = Math.hypot(l[0] - a.pos.x, l[1] - a.pos.z), dB = Math.hypot(o.x - l[0], o.z - l[1]); if (l.length > 2 && dA > 6 && dB > 4 && dA + dB < dD * 1.5 + 12 && Math.random() * (W += w) < w) ai.lane = l; } }
    }
    const l = ai.lane; if (!l) return false;
    ai.laneT += dt; if (ai.laneT > 45 || (Math.hypot(l[0] - a.pos.x, l[1] - a.pos.z) < 2.5 && Math.abs(l[2] - a.pos.y) < 2)) { ai.lane = null; return false; }
    goTo(a, l[0], l[2], l[1], dt, 1.5); return true;
  }
  function botCore(a, dt) {
    const ai = a.ai, o = ai.order || (ai.order = { type: 'hunt' });
    if (ai.zd === undefined) { ai.zd = inZone(); if (ai.zd && ZONE_DIFF[ai.difficulty]) ai.diff = ZONE_DIFF[ai.difficulty]; }       // [bots]
    if (ai.ammo < 0) ai.ammo = a.wdef.mag;
    if (!ai.prim) initLoadout(a);
    if (ai.refill) {       // new life or resupply: back to the primary with full reserves
      ai.refill = false; ai.laneO = null; const pd = defOf(ai.prim), sd = ai.sec ? defOf(ai.sec) : null, g = ctx.gear;
      if (pd) { ai.ammo1 = pd.mag; if (ai.sec) ai.res = pd.reserve === undefined ? -1 : pd.reserve; } if (sd) ai.ammo2 = sd.mag; if (ai.gearMax >= 0) ai.gearN = ai.gearMax; else if (ai.sec && g && g.proj) ai.gearN = g.mag + (g.reserve || 0);       // [sabotage] gearMax: the grenades a mode gave this bot
      if (a.weaponId !== ai.prim && pd) { ctx.setWeapon(a, ai.prim); } ai.ammo = a.wdef.mag; ai.reloadT = 0; ai.swapT = 0; ai.spin = 0; ai.fleeT = 0;
      ai.low = false; ai.peekT = 0; ai.flank = null; ai.flankD = false; ai.tac = ''; ai.fightT = 0; ai.dmgR = 0; ai.hpL = -1; ai.halfT = 0; ai.rec = 0;       // [bots]
    }
    if (ai.swapT > 0) ai.swapT -= dt;
    if (ai.alert > 0) ai.alert -= dt; if (ai.coverCd > 0) ai.coverCd -= dt; if (ai.callT > 0) ai.callT -= dt;
    if (ai.hpL >= 0 && a.hp < ai.hpL) ai.dmgR += ai.hpL - a.hp; ai.dmgR = Math.max(0, ai.dmgR - dt * 14); ai.hpL = a.hp;       // [bots] damage taken lately
    if (ai.reloadT > 0) { ai.reloadT -= dt; if (ai.reloadT <= 0) { const d = a.wdef; if (a.weaponId === ai.prim && ai.res >= 0) { const n = Math.min(d.mag - Math.max(0, ai.ammo), ai.res); ai.ammo = Math.max(0, ai.ammo) + n; ai.res -= n; } else ai.ammo = d.mag; } }
    ai.senseT -= dt; if (ai.senseT <= 0) { ai.senseT = ai.diff.sense * rnd(0.85, 1.2); sense(a); }
    if (ai.target && !ai.target.alive) { ai.target = null; ai.visible = false; ai.coverOn = false; }
    if (!ai.visible) { ai.lostT += dt; ai.low = false; }
    ai.halfT = ai.visible && ai.half ? ai.halfT + dt : 0;
    a.crouchT = 0; a.wishSpeed = a.speed;
    const t = ai.target;
    if (t && ai.visible) {
      chooseWeapon(a, Math.hypot(t.pos.x - a.pos.x, t.pos.z - a.pos.z));
      if (o.type === 'goto' && !ai.arrived && Math.hypot(t.pos.x - a.pos.x, t.pos.z - a.pos.z) > 12) {
        // objective first: keep running the path, shoot on the move
        fight(a, dt, 0, 0, 0, true);
        if (!laneGo(a, o, dt)) goTo(a, o.x, o.y !== undefined ? o.y : nav.levelY(o.x, o.z), o.z, dt, Math.min(1.2, o.radius || 2)); a.wishSpeed = a.speed * 0.85;
      } else if (o.type === 'hold' || (o.type === 'goto' && ai.arrived)) fight(a, dt, o.x, o.z, Math.max(2, o.radius || 4));
      else if (o.type === 'follow' && o.actor && o.actor.alive && Math.hypot(o.actor.pos.x - a.pos.x, o.actor.pos.z - a.pos.z) > 18) { fight(a, dt, 0, 0, 0, true); goTo(a, o.actor.pos.x, o.actor.pos.y, o.actor.pos.z, dt, 4); }
      else fight(a, dt, 0, 0, 0);
      unstick(a, dt); return;
    }
    ai.spin = 0; if (!t) ai.coverOn = false;
    if (ai.sec && ai.swapT <= 0) {       // nobody in sight: back to the primary, unless it is spent
      const dry = (a.weaponId === ai.prim ? ai.ammo : ai.ammo1) <= 0 && ai.res === 0;
      if (dry) swap(a, ai.sec); else if (a.weaponId !== ai.prim && ai.lostT > 1.5) swap(a, ai.prim);
    }
    // [bots] out of sight: reload under 20 %, or under the level's share once the target has been gone a moment (or in cover)
    const mag = a.wdef.mag; if (ai.reloadT <= 0 && ai.ammo !== mag && canReload(a) && (ai.ammo < mag * 0.2 || (ai.ammo < mag * (ai.diff.tReload || 0.35) && (!t || ai.lostT > (ai.gearN > 0 ? 1.4 : 0.8) || ai.coverOn)))) { ai.reloadT = a.wdef.reload * 1.1; ctx.botReload(a, ai.reloadT); }
    const memT = ai.diff.memT || 5;
    if (t && ai.coverOn) { coverStep(a, dt); preAim(a); unstick(a, dt); return; }       // [bots] in cover, watching where the enemy was
    // lost a target recently: hunt it down (unless told to hold): chase() picks the way
    if (t && ai.lostT < memT && o.type !== 'hold' && o.type !== 'goto') { chase(a, dt); unstick(a, dt); return; }
    if (ai.lostT >= memT) ai.target = null;
    if (o.type === 'goto' || o.type === 'hold') {
      const r = Math.max(0.8, o.radius || 2), d = Math.hypot(o.x - a.pos.x, o.z - a.pos.z);
      if (d <= r && (o.y === undefined || Math.abs(o.y - a.pos.y) < 1.6)) {       // an order may carry its floor (o.y): a crate upstairs is not reached from below
        ai.arrived = true;
        if (o.type === 'hold') {       // patrol inside the zone
          ai.holdT -= dt;
          if (ai.holdT <= 0) { ai.holdT = rnd(3.5, 8); const i = nav.randomNear(o.x, o.z, r * 0.8); if (i >= 0) { nav.nodePos(i, P); ai.wx = P.x; ai.wz = P.z; ai.wOn = true; } }
          if (ai.wOn) { a.wishSpeed = a.speed * 0.5; if (goTo(a, ai.wx, a.pos.y, ai.wz, dt, 0.6)) ai.wOn = false; faceMove(a); } else idle(a, dt);
        } else idle(a, dt);
      } else { ai.arrived = false; if (!laneGo(a, o, dt)) goTo(a, o.x, o.y !== undefined ? o.y : nav.levelY(o.x, o.z), o.z, dt, Math.min(r, 1.2)); faceMove(a); }
    } else if (o.type === 'follow' && o.actor) {
      const f = o.actor, d = Math.hypot(f.pos.x - a.pos.x, f.pos.z - a.pos.z);
      if (d > 5 || Math.abs(f.pos.y - a.pos.y) > 2) { goTo(a, f.pos.x, f.pos.y, f.pos.z, dt, 3); faceMove(a); ai.arrived = false; } else { ai.arrived = true; ai.path = null; idle(a, dt); }
    } else {     // hunt: head for the nearest enemy's rough position, or roam between spawns
      ai.huntT -= dt;
      if (ai.huntT <= 0) {
        ai.huntT = rnd(3, 6); let best = null, bd = Infinity; const list = E.actors;
        const grp = a.team != null && (ai.diff.tact ?? 0) >= 0.7;       // [bots] teams: hunters lean toward fights their teammates are in (pushes as a group)
        for (let i = 0; i < list.length; i++) { const b = list[i]; if (b === a || !b.alive || !E.isEnemy(a, b)) continue; let d = Math.hypot(b.pos.x - a.pos.x, b.pos.z - a.pos.z) * rnd(0.7, 1.3); if (grp && (b.ai ? b.ai.visible && b.ai.target && b.ai.target.team === a.team : b.shotT > 0)) d *= 0.6; if (d < bd) { bd = d; best = b; } }
        if (best) { ai.hx = best.pos.x + rnd(-5, 5); ai.hz = best.pos.z + rnd(-5, 5); ai.hy = best.pos.y; }
        else { const sp = E.world.spawns; if (sp.length) { const s = sp[Math.floor(Math.random() * sp.length)]; ai.hx = s[0]; ai.hz = s[1]; ai.hy = s.length > 2 ? s[2] : 0; } }
      }
      if (goTo(a, ai.hx, ai.hy, ai.hz, dt, 1.5)) ai.huntT = Math.min(ai.huntT, 0.4);
      faceMove(a);
    }
    if (ai.hitT > 0 && t && t === ai.hitBy) a.yawT = Math.atan2(-(ai.lkx - a.pos.x), -(ai.lkz - a.pos.z));       // shot from out of sight: keep watching where it came from
    unstick(a, dt);
  }

  function zombie(a, dt) {
    const ai = a.ai; a.crouchT = 0;
    ai.senseT -= dt;
    if (ai.senseT <= 0) {
      ai.senseT = rnd(0.35, 0.6); let best = null, bd = Infinity; const list = E.actors;
      for (let i = 0; i < list.length; i++) { const b = list[i]; if (!b.alive || b.kind === 'zombie' || b.data.downed) continue; let d = Math.hypot(b.pos.x - a.pos.x, b.pos.z - a.pos.z) + Math.abs(b.pos.y - a.pos.y) * 2; if (b === ai.target) d *= 0.8; if (E.spawnGuard) d += E.spawnGuard.penalty(b); if (d < bd) { bd = d; best = b; } }
      ai.target = best;
    }
    const t = ai.target; if (ai.cd > 0) ai.cd -= dt;
    if (!t || !t.alive) { a.wishX = a.wishZ = 0; ai.wind = 0; return; }
    const dx = t.pos.x - a.pos.x, dz = t.pos.z - a.pos.z, d = Math.sqrt(dx * dx + dz * dz), dy = Math.abs(t.pos.y - a.pos.y);
    if (ai.wind > 0) {
      ai.wind -= dt; a.yawT = Math.atan2(-dx, -dz); a.wishSpeed = ai.speed * 0.2; steer(a, t.pos.x, t.pos.z);
      if (ai.wind <= 0) { ai.cd = rnd(0.55, 0.95); if (d < ai.reach + 0.75 && dy < 1.7) ctx.melee(a, t, ai.damage); }
      return;
    }
    if (d < ai.reach && dy < 1.5 && ai.cd <= 0) { ai.wind = ai.windT; ctx.zombieSwing(a); a.wishX = a.wishZ = 0; return; }
    a.wishSpeed = ai.speed;
    if (d < 8 && dy < 0.7 && grid.los(a.pos.x, a.pos.y + 0.45, a.pos.z, t.pos.x, t.pos.y + 0.45, t.pos.z) && grid.los(a.pos.x, a.pos.y + 1.3, a.pos.z, t.pos.x, t.pos.y + 1.3, t.pos.z)) { steer(a, t.pos.x, t.pos.z); ai.path = null; if (d < ai.reach * 0.7) a.wishX = a.wishZ = 0; }
    else goTo(a, t.pos.x, t.pos.y, t.pos.z, dt, ai.reach * 0.7, Math.min(2.4, Math.max(0.5, d / 16)));
    faceMove(a); unstick(a, dt);
  }

  return {
    setEngine(e) { E = e; },
    update(a, dt) { if (a.ai.zombie) zombie(a, dt); else bot(a, dt); },
    /** Being shot wakes a bot up and turns it toward the shooter. */
    alert(a, by) {
      const ai = a.ai; if (!ai || ai.zombie) return; ai.alert = 3;
      if (!by || by === a || !by.alive || !E.isEnemy(a, by)) return;
      ai.hitBy = by; ai.hitT = 3;       // who shot me last: weighed in by the next look (sense)
      if (ai.visible) { if (ai.target !== by) ai.senseT = Math.min(ai.senseT, 0.12); return; }       // busy with someone else: the next look decides
      ai.lkx = by.pos.x; ai.lky = by.pos.y; ai.lkz = by.pos.z; ai.lvx = ai.lvz = 0; ai.target = by; ai.lostT = Math.min(ai.lostT, 0.5); ai.flankD = false; ai.flank = null; ai.peekT = 0;
      a.yawT = Math.atan2(-(by.pos.x - a.pos.x), -(by.pos.z - a.pos.z)); ai.senseT = 0;
    },
  };
}
