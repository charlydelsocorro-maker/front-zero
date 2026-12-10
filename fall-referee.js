// FRONT ZÉRO — [chute] online referee of fall damage (rules: fall-rules.js, shared with the browser's engine-fall.js).
// Loaded by server/server.js with require(); without it the server runs as before (no 'fall' in 'welcome', so no page ever reports one).
// A page that lands reports {t:'fl', h, x, y, z}: the height it fell and where its feet are. The server never trusts the height alone:
//   - the match must be on (canFight: no freeze, no countdown, no intermission) and the soldier alive and not downed;
//   - one landing per GAP_MS; the landing must sit within Y_TOL of the last position the server got from that page;
//   - the height counted is at most what the server itself saw: the highest position reported in the last WIN_MS of this life, minus the
//     landing, plus SLACK (positions come at 20 Hz). A claim with no such drop behind it is refused ('bad_fall').
// Then the damage of the curve, armour left out (applyDamage's pierce flag), under the same spawn protection as everything else.
// A lethal fall is a death with no killer and weapon 'fall' (killPlayer with killer = victim: no kill, no point, no team score; the
// usual assists still go to whoever hurt the soldier in the last 10 s, as for a storm or an own grenade). Zombies mode: downed, as a bite.
'use strict';
const R = require('./fall-rules.js');

module.exports = function createFallReferee(api) {
  const { send, all, reject, strike, canFight, applyDamage, killPlayer, sendScore, checkWipe, ZOMBIE, T, num, isObj } = api;
  const stats = { ok: 0, refused: 0, deaths: 0 };

  /** Every accepted position (onState: JSON and compact frames, online bots too). */
  function track(p, now) { if (p && typeof p.y === 'number') R.note(p, p.y, now); }

  function onFall(p, m) {
    const room = p.room;
    if (!room || !room.match) return;       // still on the wire when the match ended: not an error
    if (!isObj(m) || !num(m.h, 0, R.MAX_H) || !num(m.y, -200, 1000) || (m.x !== undefined && !num(m.x, -5000, 5000)) || (m.z !== undefined && !num(m.z, -5000, 5000))) return strike(p, 'bad_fall');
    if (!canFight(room)) return reject(p, 'not_live');
    if (p.status !== 'alive' || p.spec || p.down) return reject(p, 'dead');
    const now = Date.now();
    if (now - (p.flAt || 0) < R.GAP_MS) return reject(p, 'fall_rate');
    if (!p.hasPos || Math.abs(m.y - p.y) > R.Y_TOL) { stats.refused++; return reject(p, 'bad_fall'); }
    const seen = R.highest(p, now) - m.y;
    if (!(seen + R.SLACK > R.SAFE)) { stats.refused++; return reject(p, 'bad_fall'); }       // nothing that high in what this page reported: refused
    const h = Math.min(m.h, seen + R.SLACK), amount = R.damage(h);
    if (!(amount > 0)) return;
    p.flAt = now; stats.ok++;
    if (!applyDamage(room, p, amount, null, 'fall', false, true)) return;       // pierce: the vest takes no part
    stats.deaths++;
    const mt = room.match;
    if (mt.mode === 'zombie') {       // as a bite: downed, a teammate may still revive
      p.status = 'downed'; p.hp = 0; p.deaths++; p.bleedAt = now + T(ZOMBIE.bleed); p.revive = null;
      all(room, { t: 'death', id: p.id, by: null, downed: true, bleedMs: T(ZOMBIE.bleed), weapon: 'fall' });
      sendScore(room); checkWipe(room); return;
    }
    killPlayer(room, p, p, 'fall', false);
  }
  return { track, onFall, stats, rules: R, send };
};
