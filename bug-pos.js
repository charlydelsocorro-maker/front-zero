// FRONT ZÉRO — "where am I" line for bug reports (player, 28/11: « comment je peux faire en sorte que tu voies les bugs mieux ? »).
// While the FPS counter is shown (F9, or Settings › Graphics), a second line just above it gives the map, the position (x y z, metres)
// and the compass heading, so a screenshot says exactly where a map bug is. Nothing runs while the FPS counter is off; a failure only hides the line.
import { TIER_FR } from './device-profile.js?v=rc10.11';       // [appareil]
export function install({ engine: E, settings, hudRoot }) {
  if (!E || !settings || !hudRoot) return null;
  const I = E.internals, camera = I && I.camera;
  const el = document.createElement('div');
  el.dataset.h = 'bugpos';
  el.setAttribute('aria-hidden', 'true');
  el.style.cssText = 'position:fixed;display:none;font:600 12px/1.2 ui-monospace,Consolas,monospace;color:#ffe3a3;background:rgba(10,12,8,.66);padding:2px 8px;border-radius:3px;pointer-events:none;z-index:40;white-space:nowrap;letter-spacing:.02em';
  hudRoot.appendChild(el);
  let timer = 0, text = '';
  const hide = () => { el.style.display = 'none'; };
  function update() {
    try {
      if (!settings.get('graphics.showFps') || !E.running) return hide();
      const fps = hudRoot.querySelector('[data-h="fps"]'), r = fps && fps.getBoundingClientRect();
      if (!r || !r.width) return hide();
      const P = E.player, alive = P && P.alive, w = E.world, m = camera && camera.matrixWorld.elements;
      const x = alive ? P.pos.x : camera.position.x, y = alive ? P.pos.y : camera.position.y, z = alive ? P.pos.z : camera.position.z;
      let deg = m ? Math.round(Math.atan2(m[2], m[0]) * 180 / Math.PI) % 360 : 0; if (deg < 0) deg += 360;       // same heading as the compass bar
      const dv = E.device;       // [appareil] detected tier, for bug reports
      const t = `${(w && w.id) || '?'} · ${x.toFixed(1)} ${y.toFixed(1)} ${z.toFixed(1)} · cap ${deg}°` + (dv ? ` · appareil : ${TIER_FR[dv.tier] || dv.tier}` : '');
      if (t !== text) { text = t; el.textContent = t; }
      el.style.left = Math.round(r.left) + 'px'; el.style.bottom = Math.round(innerHeight - r.top + 3) + 'px';
      el.style.display = 'block';
    } catch { hide(); }
  }
  const start = () => { if (!timer) timer = setInterval(update, 250); update(); };
  const stop = () => { clearInterval(timer); timer = 0; hide(); };
  const offs = [E.on('matchStart', start), E.on('matchEnd', stop), E.on('quit', stop)];
  if (E.running) start();
  return { update, dispose() { stop(); for (const o of offs) try { o && o(); } catch { /* gone */ } el.remove(); } };
}
