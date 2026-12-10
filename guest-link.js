// FRONT ZÉRO — the guest identity of this device, and what the admins send to a guest (a player without an account) on the game socket.
// Loaded by account-status.js on every page. No request of its own: it only adds two fields to create / join / quick and listens to the socket.
//   - A random id made once ('frontzero.gid': 'g' + 22 base64url characters, 128 random bits; never derived from the device or the browser), sent
//     as net.joinCaps.gid with the kind of screen (gp: d desktop, p phone, t tablet). The server keeps only a salted fingerprint of it, to show
//     the admins the guests seen and to reach them. Signed in to an account, the server ignores it.
//   - {t:'adm', op:'guest', ops}: progress edits made by an admin (credits, XP, Éclats, items), applied here exactly once each (account-adjust.js
//     settle and its seen ids, the same mechanism as an account's adjustments), then confirmed to the server ({t:'gack', ids}).
//   - {t:'adm', op:'guest', rename: {name, reason}}: the pseudo changed by an admin (offensive name): saved in the profile, with a notice.
//   - {t:'adm', op:'guest', mute: 1|0}: chat muted or allowed again (a notice).
import { settle, readSeen } from './account-adjust.js?v=rc10.16';

const KEY = 'frontzero.gid', RE = /^g[A-Za-z0-9_-]{22}$/;
const LANGS = ['fr', 'en', 'es', 'de', 'pt', 'it'];
const TX = {
  upd: ['Ta progression a été mise à jour par l’équipe du jeu', 'Your progress was updated by the game team', 'El equipo del juego ha actualizado tu progreso', 'Das Spielteam hat deinen Fortschritt aktualisiert', 'A equipa do jogo atualizou o teu progresso', 'Il team del gioco ha aggiornato i tuoi progressi'],
  ren: ['Ton pseudo a été changé par l’équipe du jeu : {n}', 'Your name was changed by the game team: {n}', 'El equipo del juego ha cambiado tu nombre: {n}', 'Das Spielteam hat deinen Namen geändert: {n}', 'A equipa do jogo mudou o teu nome: {n}', 'Il team del gioco ha cambiato il tuo nome: {n}'],
  why: ['Motif : {r}', 'Reason: {r}', 'Motivo: {r}', 'Grund: {r}', 'Motivo: {r}', 'Motivo: {r}'],
  mute: ['Le chat t’est coupé par l’équipe du jeu.', 'The game team muted your chat.', 'El equipo del juego ha silenciado tu chat.', 'Das Spielteam hat deinen Chat stummgeschaltet.', 'A equipa do jogo silenciou o teu chat.', 'Il team del gioco ha disattivato la tua chat.'],
  unmute: ['Le chat t’est rendu.', 'Your chat is back.', 'Vuelves a tener chat.', 'Dein Chat ist wieder aktiv.', 'O teu chat voltou.', 'La tua chat è di nuovo attiva.'],
  'f.cr': ['crédits', 'credits', 'créditos', 'Credits', 'créditos', 'crediti'], 'f.xp': ['niveau', 'level', 'nivel', 'Level', 'nível', 'livello'],
  'f.ec': ['Éclats', 'Éclats', 'Éclats', 'Éclats', 'Éclats', 'Éclats'], 'f.items': ['équipement', 'items', 'objetos', 'Ausrüstung', 'itens', 'oggetti'],
};

function make() {
  const b = new Uint8Array(16); crypto.getRandomValues(b);
  return 'g' + btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
let memo = null;
/** This device's guest id (made once; in a private window that refuses storage, one per page). */
export function guestId() {
  if (memo) return memo;
  try { const v = localStorage.getItem(KEY); if (RE.test(v || '')) return (memo = v); } catch { /* storage off */ }
  memo = make();
  try { localStorage.setItem(KEY, memo); } catch { /* this page only */ }
  return memo;
}
const screenKind = () => { try { const coarse = matchMedia('(pointer: coarse)').matches; if (!coarse) return 'd'; return Math.min(screen.width, screen.height) < 600 ? 'p' : 't'; } catch { return 'd'; } };

export function install({ net, i18n, profile, signedIn } = {}) {
  if (!net) return null;
  const li = () => { const i = LANGS.indexOf(i18n && i18n.lang); return i < 0 ? 0 : i; };
  const L = (k, v) => String((TX[k] || [k])[li()] || TX[k][0]).replace(/\{(\w+)\}/g, (_, n) => (v && v[n] !== undefined ? v[n] : ''));
  const id = guestId(), gp = screenKind();
  const caps = () => { net.joinCaps = Object.assign({}, net.joinCaps, { gid: id, gp }); };
  caps();
  // account-ui.js setCaps copies joinCaps: the id stays. Put it back if another module replaced the whole object.
  const keep = setInterval(() => { if (!net.joinCaps || net.joinCaps.gid !== id) caps(); }, 3000);

  let noteT = 0;
  function notice(lines) {
    try {
      let el = document.getElementById('fzgst'); if (el) el.remove();
      el = document.createElement('div'); el.id = 'fzgst'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite'); el.dataset.fid = 'guest:notice';
      el.style.cssText = 'position:fixed;left:50%;top:max(14px,env(safe-area-inset-top,0px));transform:translateX(-50%);z-index:60;max-width:min(560px,calc(100vw - 32px));padding:12px 18px;'
        + 'background:rgba(18,20,15,.96);border:1px solid #f0ae2e;border-left:4px solid #f0ae2e;color:#f4ecd8;font:600 16px/1.35 "Barlow Condensed",Arial,sans-serif;letter-spacing:.02em;box-shadow:0 6px 24px rgba(0,0,0,.45);pointer-events:none';
      lines.forEach((t, i) => { const s = document.createElement(i ? 'small' : 'b'); s.textContent = t; s.style.display = 'block'; if (i) { s.style.font = '500 15px/1.35 "Barlow Condensed",Arial,sans-serif'; s.style.color = '#d8c9a3'; s.style.marginTop = '3px'; } el.append(s); });
      document.body.append(el);
      clearTimeout(noteT); noteT = setTimeout(() => { try { el.remove(); } catch { /* gone */ } }, 9000);
    } catch { /* a notice is a nicety */ }
  }
  const FIELD = f => (f === 'cr' ? 'f.cr' : f === 'xp' ? 'f.xp' : f === 'ec' ? 'f.ec' : 'f.items');

  let busy = Promise.resolve();
  async function apply(ops) {
    const list = (Array.isArray(ops) ? ops : []).filter(a => a && typeof a.id === 'string' && /^g[a-f0-9]{12}$/.test(a.id));
    if (!list.length || !profile) return [];
    const r = await settle({ list, base: null, profile, fresh: false });
    const seen = readSeen(), ids = list.map(a => a.id).filter(x => seen.has(x));       // applied now, or already on an earlier visit: confirmed either way
    if (ids.length && typeof net.sendGuest === 'function') net.sendGuest({ ids });
    if (r.fields.length) {
      notice([L('upd'), [...new Set(r.fields.map(FIELD))].map(k => L(k)).join(' · ')]);
      try { window.dispatchEvent(new CustomEvent('fz:guest-adjusted', { detail: { fields: r.fields } })); } catch { /* nothing listens */ }
    }
    return r.applied;
  }
  const off = net.on('adm', m => {
    if (!m || m.op !== 'guest') return;
    if (signedIn && signedIn()) return;       // the server only writes these to a guest socket; a page that signed in meanwhile ignores them
    if (Array.isArray(m.ops)) busy = busy.then(() => apply(m.ops)).catch(e => console.warn('[guest] edits', e));
    if (m.rename && typeof m.rename.name === 'string') {
      const n = m.rename.name.slice(0, 16);
      try { if (profile && typeof profile.setName === 'function') profile.setName(n); } catch { /* the server uses it anyway */ }
      try { for (const el of document.querySelectorAll('[data-fid="multi:name"]')) el.value = n; } catch { /* no menu */ }       // menu.js commitName reads the field: never the old name back
      notice([L('ren', { n }), ...(m.rename.reason ? [L('why', { r: String(m.rename.reason).slice(0, 200) })] : [])]);
      try { window.dispatchEvent(new CustomEvent('fz:guest-renamed', { detail: { name: n } })); } catch { /* nothing listens */ }
    }
    if (m.mute === 1 || m.mute === 0) notice([L(m.mute ? 'mute' : 'unmute')]);
  });
  return { id, gp, apply, destroy() { clearInterval(keep); try { if (typeof off === 'function') off(); } catch { /* gone */ } } };
}
