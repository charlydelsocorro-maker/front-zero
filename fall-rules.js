// FRONT ZÉRO — [chute] fall damage: the rules, shared by the server (online referee, fall-referee.js) and the browser (engine-fall.js).
// No import/export on purpose (like spawn-guard.js): the server loads it with require(), the browser with `import './fall-rules.js?v=rc10.20'`
// (globalThis.FZFallRules).
// The height is the one really fallen: the top of the arc (or the edge walked off) minus where the feet land, never the height of a jump
// on flat ground. Armour (the vest) never absorbs it: a fall hurts the body, not the plates.
(function (root) {
  'use strict';
  /** [chute] The curve (owner, 10/12: « fais en sorte qu'on puisse quand même sauter des bâtiments »): every building, rampart and footbridge
   *  of the game hurts when jumped off, none kills a soldier at full health (the lightest class has 90); only falls of LETHAL metres
   *  and more kill, and no map has one today (measured 10/12: the highest drop is the Barrage footbridge, 15.2 m, 16.6 m with a jump).
   *  SAFE: no damage up to this height: a jump (1.36 m), a slide jump, stairs, ramps, dunes, one storey (3.2-3.4 m) even jumped off.
   *  Above it, K points per metre: 8 m = 22, 9.1 m = 30, 12.5 m = 55, 15.2 m = 75, 16.6 m = 85, 16.99 m = 88; LETHAL and above: KILL.
   *  KILL: more than any health (armour never takes part in a fall). */
  const SAFE = 5, K = 7.35, LETHAL = 17, KILL = 1000;
  /** Server checks: the claimed height may exceed what the server saw (highest reported position of the last WIN_MS minus the landing)
   *  by SLACK at most (positions arrive at 20 Hz); the landing must be within Y_TOL of the last reported height; one landing per GAP_MS
   *  (a SAFE metre fall alone lasts 0.66 s); MAX_H: anything above is absurd (no map is that tall). */
  const SLACK = 1.5, WIN_MS = 4000, Y_TOL = 3, GAP_MS = 550, MAX_H = 80;
  /** Tracker: after a placement (spawn, respawn, round start, teleport) the first landing never counts, until the feet have been on the
   *  ground SETTLE seconds; a move of more than TP_XZ / TP_Y metres within one frame is a placement too (out-of-world rescue, unstick). */
  const SETTLE = 0.3, TP_XZ = 4, TP_Y = 4;

  /** Damage for a fall of h metres (integer, 0 = none). */
  function damage(h) {
    if (!(h > SAFE)) return 0;
    if (h >= LETHAL) return KILL;
    return Math.round(K * (h - SAFE));
  }
  const lethal = h => h >= LETHAL;

  /** One body's falls. step(grounded, x, y, z, dt) once per frame AFTER the move; returns the height fallen on the landing frame
   *  (0 on every other frame, and 0 for a landing that follows a placement). reset(): the body was just placed somewhere. */
  function tracker() {
    const t = { air: false, peak: 0, gy: NaN, skip: true, settle: 0, px: NaN, py: 0, pz: 0, last: 0 };
    t.reset = () => { t.air = false; t.skip = true; t.settle = 0; t.px = NaN; t.gy = NaN; };
    t.step = (grounded, x, y, z, dt) => {
      if (t.px === t.px) { const dx = x - t.px, dz = z - t.pz; if (dx * dx + dz * dz > TP_XZ * TP_XZ || Math.abs(y - t.py) > TP_Y) t.reset(); }
      t.px = x; t.py = y; t.pz = z;
      let h = 0;
      if (!grounded) {
        if (!t.air) { t.air = true; t.peak = t.gy === t.gy && t.gy > y ? t.gy : y; }      // took off: a jump, a walk off an edge, a blast
        else if (y > t.peak) t.peak = y;
        t.settle = 0;
      } else {
        if (t.air) { t.air = false; if (!t.skip) h = t.peak - y; }
        t.gy = y;
        if (t.skip) { t.settle += dt; if (t.settle >= SETTLE) t.skip = false; }
      }
      t.last = h;
      return h > 0 ? h : 0;
    };
    return t;
  }

  /** Server side: a short record of the highest reported positions (10 slots of 0.5 s). o: the player record; y: reported height.
   *  A new life (o.life, counted by the server at each respawn) starts an empty record: a spawn is never the top of a fall. */
  const SLOT_MS = 500, SLOTS = 10;
  function note(o, y, now) {
    let r = o.flHi; if (!r || r.life !== o.life) r = o.flHi = { life: o.life, s: new Array(SLOTS).fill(-1), y: new Array(SLOTS).fill(-1e9) };
    const k = Math.floor(now / SLOT_MS), i = k % SLOTS;
    if (r.s[i] !== k) { r.s[i] = k; r.y[i] = y; } else if (y > r.y[i]) r.y[i] = y;
  }
  /** Highest reported height within the last WIN_MS (-Infinity when nothing was reported). */
  function highest(o, now) {
    const r = o.flHi; if (!r || r.life !== o.life) return -Infinity;
    const k0 = Math.floor((now - WIN_MS) / SLOT_MS); let m = -Infinity;
    for (let i = 0; i < SLOTS; i++) if (r.s[i] >= k0 && r.y[i] > m) m = r.y[i];
    return m;
  }
  const forget = o => { if (o) o.flHi = null; };

  const api = { SAFE, K, LETHAL, KILL, SLACK, WIN_MS, Y_TOL, GAP_MS, MAX_H, SETTLE, TP_XZ, TP_Y, damage, lethal, tracker, note, highest, forget };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.FZFallRules = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
