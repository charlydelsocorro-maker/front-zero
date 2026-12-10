// FRONT ZÉRO — account status, client (loaded by main.js right after account-ui.js; small; a guest makes no request because of it).
// 1. Suspended account. The server refuses a suspended account everywhere (account-server.js): HTTP 403 {err:'banned', until, reason}
//    (sign-in, sync, export...), and on the game socket {t:'error', code:'banned', until, reason} for create / join / quick; a live socket is
//    closed at the moment of the ban (close code 4003). This module shows it: « Ton compte est suspendu jusqu’au … — motif : … »
//    (or « définitivement »). Background sync refusals show it once; online play and sign-in attempts show it each time.
// 2. Kicked by an admin ({t:'error', code:'kicked'}, close code 4001): a short message.
// 3. Admin. Only the server decides (env FZ_ADMINS); GET /api/me then carries admin:true. When an /api/me answer says so, admin-ui.js is
//    loaded and adds its ADMIN button. Nothing here grants anything: every admin route checks the session on the server.
// How: the answers of the existing account calls are read as they pass (one wrapper around fetch, only for /api/ addresses: a 403 or a
// GET /api/me), so no request is added; one GET /api/me is made only if none was seen 6 s after start for a signed-in player.
// A ban reaches a page on the menu at once too: account-sync.js keeps a request waiting on GET /api/me/live, which the server answers 403 banned.
// 4. [admin-2] Account changed by the server (admin edit, reward): account-sync.js fires 'fz:account-adjusted' once applied; a short notice says
//    « Ton compte a été mis à jour » with what changed, never who changed it. Also starts the lobby pictures (avatars.js), for guests too.
// 5. [admin-2] Total ban (« Bannissement total »): any refusal carrying total + key (an API 403, the live request, the game socket) marks THIS
//    DEVICE (localStorage 'frontzero.bx', IndexedDB 'frontzero-bx' and [admin-live] a first-party cookie 'fzbx' (until the ban's end, 400 days at most):
//    the three are read at start and each restores the others, so clearing one is not enough) and shows a blocking « Tu es banni du jeu » screen
//    with the end date and the reason, even later as a guest or offline. The device asks GET /api/bans/check?key= at start and every minute while
//    blocked: when the ban is lifted (or past its end) the mark goes and the screen closes. Clearing the browser data removes the mark: the account,
//    its Google identity and its addresses stay banned on the server (honest limit). A refusal only because of the address ({ipban}) shows a short
//    notice, never a mark (other people may share that address).
// 6. [admin-live] server-notice.js, for every page (guests too): maintenance banner and screen, reload onto a new version, admin messages.
//    And guest-link.js: this device's random guest id on create / join / quick, and what an admin sends a guest (progress edits, forced pseudo).
//    And [stats] match-stats.js: at the end of a match, its mode, length and payout lines (and shop purchases) for ADMIN › STATS.
//    It is told when this page belongs to an admin (the « MODE MAINTENANCE » marker instead of the screen).
const KEY = 'frontzero.account';
const LANGS = ['fr', 'en', 'es', 'de', 'pt', 'it'];
const LOCALES = ['fr-FR', 'en-GB', 'es-ES', 'de-DE', 'pt-PT', 'it-IT'];
const TX = {
  title: ['Compte suspendu', 'Account suspended', 'Cuenta suspendida', 'Konto gesperrt', 'Conta suspensa', 'Account sospeso'],
  until: ['Ton compte est suspendu jusqu’au {d}', 'Your account is suspended until {d}', 'Tu cuenta está suspendida hasta el {d}', 'Dein Konto ist gesperrt bis {d}', 'A tua conta está suspensa até {d}', 'Il tuo account è sospeso fino al {d}'],
  perm: ['Ton compte est suspendu définitivement', 'Your account is suspended permanently', 'Tu cuenta está suspendida de forma definitiva', 'Dein Konto ist dauerhaft gesperrt', 'A tua conta está suspensa definitivamente', 'Il tuo account è sospeso definitivamente'],
  reason: [' — motif : {r}', ' — reason: {r}', ' — motivo: {r}', ' — Grund: {r}', ' — motivo: {r}', ' — motivo: {r}'],
  note: ['Pendant la suspension, le jeu en ligne et la sauvegarde de ce compte sont bloqués.', 'While it lasts, online play and this account’s saves are blocked.', 'Mientras dure, el juego en línea y el guardado de esta cuenta están bloqueados.', 'Solange sie gilt, sind Online-Spiel und Speichern dieses Kontos gesperrt.', 'Enquanto durar, o jogo online e a gravação desta conta estão bloqueados.', 'Finché dura, il gioco online e il salvataggio di questo account sono bloccati.'],
  kickedT: ['Retiré de la partie', 'Removed from the match', 'Expulsado de la partida', 'Aus dem Spiel entfernt', 'Removido da partida', 'Rimosso dalla partita'],
  kicked: ['Un administrateur t’a retiré du salon.', 'An administrator removed you from the room.', 'Un administrador te ha sacado de la sala.', 'Ein Administrator hat dich aus dem Raum entfernt.', 'Um administrador retirou-te da sala.', 'Un amministratore ti ha rimosso dalla stanza.'],
  close: ['Fermer', 'Close', 'Cerrar', 'Schließen', 'Fechar', 'Chiudi'],
  updated: ['Ton compte a été mis à jour', 'Your account was updated', 'Tu cuenta se ha actualizado', 'Dein Konto wurde aktualisiert', 'A tua conta foi atualizada', 'Il tuo account è stato aggiornato'],
  'f.cr': ['crédits', 'credits', 'créditos', 'Credits', 'créditos', 'crediti'], 'f.xp': ['niveau', 'level', 'nivel', 'Level', 'nível', 'livello'],
  'f.ec': ['Éclats', 'Éclats', 'Éclats', 'Éclats', 'Éclats', 'Éclats'], 'f.items': ['équipement', 'items', 'objetos', 'Ausrüstung', 'itens', 'oggetti'],
  'f.pass': ['passe saisonnier', 'season pass', 'pase de temporada', 'Saisonpass', 'passe de temporada', 'pass stagionale'], 'f.streak': ['série de connexion', 'login streak', 'racha de conexión', 'Login-Serie', 'série de entradas', 'serie di accessi'],
  'f.pseudo': ['pseudo', 'nickname', 'apodo', 'Spielername', 'nome', 'nickname'], 'f.av': ['photo de profil', 'profile picture', 'foto de perfil', 'Profilbild', 'foto de perfil', 'immagine del profilo'],
  'f.ws': ['records d’armes', 'weapon records', 'récords de armas', 'Waffenrekorde', 'recordes de armas', 'record delle armi'],
  bxTitle: ['Tu es banni du jeu', 'You are banned from the game', 'Estás expulsado del juego', 'Du bist aus dem Spiel verbannt', 'Estás banido do jogo', 'Sei bandito dal gioco'],
  bxUntil: ['Jusqu’au {d}', 'Until {d}', 'Hasta el {d}', 'Bis {d}', 'Até {d}', 'Fino al {d}'],
  bxPerm: ['Définitivement', 'Permanently', 'Definitivamente', 'Dauerhaft', 'Definitivamente', 'Definitivamente'],
  bxReason: ['Motif : {r}', 'Reason: {r}', 'Motivo: {r}', 'Grund: {r}', 'Motivo: {r}', 'Motivo: {r}'],
  bxNote: ['Ce bannissement vise ton compte, cet appareil et ta connexion : le jeu est bloqué ici, avec ou sans compte, en ligne comme hors ligne.', 'This ban covers your account, this device and your connection: the game is blocked here, with or without an account, online or offline.', 'Esta expulsión afecta a tu cuenta, a este dispositivo y a tu conexión: el juego está bloqueado aquí, con o sin cuenta, en línea o sin conexión.', 'Diese Sperre gilt für dein Konto, dieses Gerät und deine Verbindung: Das Spiel ist hier gesperrt, mit oder ohne Konto, online wie offline.', 'Este banimento abrange a tua conta, este aparelho e a tua ligação: o jogo está bloqueado aqui, com ou sem conta, online ou offline.', 'Questo bando riguarda il tuo account, questo dispositivo e la tua connessione: il gioco è bloccato qui, con o senza account, online e offline.'],
  bxContact: ['Une erreur ? Écris-nous depuis la page Mentions légales.', 'A mistake? Write to us from the Legal notice page.', '¿Un error? Escríbenos desde la página Aviso legal.', 'Ein Fehler? Schreib uns über die Impressum-Seite.', 'Um erro? Escreve-nos a partir da página Aviso legal.', 'Un errore? Scrivici dalla pagina Note legali.'],
  ipTitle: ['Connexion bannie', 'Connection banned', 'Conexión expulsada', 'Verbindung gesperrt', 'Ligação banida', 'Connessione bandita'],
  ipUntil: ['Le jeu en ligne est bloqué depuis cette connexion jusqu’au {d}.', 'Online play is blocked from this connection until {d}.', 'El juego en línea está bloqueado desde esta conexión hasta el {d}.', 'Online-Spiel ist von dieser Verbindung aus bis {d} gesperrt.', 'O jogo online está bloqueado a partir desta ligação até {d}.', 'Il gioco online è bloccato da questa connessione fino al {d}.'],
  ipPerm: ['Le jeu en ligne est bloqué depuis cette connexion.', 'Online play is blocked from this connection.', 'El juego en línea está bloqueado desde esta conexión.', 'Online-Spiel ist von dieser Verbindung aus gesperrt.', 'O jogo online está bloqueado a partir desta ligação.', 'Il gioco online è bloccato da questa connessione.'],
};
const CSS = `
#fzupd{position:fixed;left:50%;top:84px;z-index:46;transform:translateX(-50%);max-width:min(520px,calc(100vw - 32px));padding:10px 18px 10px 14px;display:flex;align-items:center;gap:10px;border:1px solid rgba(201,185,143,.3);border-left:4px solid #9cc264;background:rgba(18,21,14,.94);color:#f4ecd8;font-family:"Barlow Condensed","Arial Narrow",Arial,sans-serif;font-size:19px;font-weight:700;letter-spacing:.03em;line-height:1.2;box-shadow:0 8px 24px rgba(0,0,0,.45);pointer-events:none;animation:fzupd-in .22s ease-out both}
#fzupd svg{flex:none;width:20px;height:20px;color:#9cc264}#fzupd small{display:block;font-size:15px;font-weight:600;color:#bdb59c}
@keyframes fzupd-in{from{opacity:0;transform:translate(-50%,-8px)}to{opacity:1;transform:translateX(-50%)}}
@media (max-width:760px){#fzupd{top:64px;font-size:17px}}
@media (prefers-reduced-motion:reduce){#fzupd{animation:none}}
#fzbx{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:16px;background:#0a0b08 radial-gradient(circle at 50% 30%,rgba(224,73,47,.16),transparent 60%);font-family:"Barlow Condensed","Arial Narrow",Arial,sans-serif;color:#d8c9a3;user-select:none}
#fzbx .fzbx-box{width:100%;max-width:640px;display:grid;gap:14px;padding:26px 28px;border:1px solid rgba(201,185,143,.3);border-left:5px solid #e0492f;background:linear-gradient(180deg,#191c14,#101209);clip-path:polygon(0 0,100% 0,100% calc(100% - 16px),calc(100% - 16px) 100%,0 100%)}
#fzbx .fzbx-box:focus{outline:0}
#fzbx h2{display:flex;align-items:center;gap:14px;margin:0;font-size:36px;font-weight:800;letter-spacing:.06em;line-height:1.05;text-transform:uppercase;color:#f4ecd8}
#fzbx h2 svg{flex:none;width:40px;height:40px;color:#e0492f}
#fzbx .fzbx-when{margin:0;font-size:26px;font-weight:700;color:#ffb39f}
#fzbx p{margin:0;font-size:20px;line-height:1.3;overflow-wrap:anywhere}
#fzbx .fzbx-note{font-size:17px;color:#a5a18a}
@media (max-width:760px){#fzbx .fzbx-box{padding:20px 16px}#fzbx h2{font-size:28px}#fzbx .fzbx-when{font-size:22px}#fzbx p{font-size:18px}}
#fzban{position:fixed;inset:0;z-index:45;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(8,9,6,.82);font-family:"Barlow Condensed","Arial Narrow",Arial,sans-serif;color:#d8c9a3}
#fzban .fzban-box{width:100%;max-width:600px;display:grid;gap:14px;padding:22px 24px;border:1px solid rgba(201,185,143,.3);border-left:4px solid #e0492f;background:linear-gradient(180deg,#191c14,#12140e);clip-path:polygon(0 0,100% 0,100% calc(100% - 14px),calc(100% - 14px) 100%,0 100%)}
#fzban.is-kick .fzban-box{border-left-color:#f0ae2e}
#fzban h2{display:flex;align-items:center;gap:12px;margin:0;font-size:30px;font-weight:800;letter-spacing:.06em;line-height:1.05;text-transform:uppercase;color:#f4ecd8}
#fzban h2 svg{flex:none;width:30px;height:30px;color:#e0492f}
#fzban.is-kick h2 svg{color:#f0ae2e}
#fzban p{margin:0;font-size:21px;line-height:1.3;overflow-wrap:anywhere}
#fzban p.fzban-note{font-size:17px;color:#a5a18a}
#fzban button{justify-self:start;min-height:44px;padding:8px 26px;font:inherit;font-size:19px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#181407;border:1px solid #f0ae2e;background:#f0ae2e;cursor:pointer}
#fzban button:hover,#fzban button:focus-visible{background:#ffc24a;outline:2px solid #f4ecd8;outline-offset:2px}
@media (max-width:760px){#fzban .fzban-box{padding:18px 16px}#fzban h2{font-size:25px}#fzban p{font-size:19px}#fzban button{justify-self:stretch}}
`;
const ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/></svg>';
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const signedIn = () => { try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); return !!(isObj(o) && o.tok); } catch { return false; } };

export function install(deps = {}) {
  const { acc, net, i18n } = deps;
  const li = () => { const i = LANGS.indexOf(i18n && i18n.lang); return i < 0 ? 0 : i; };
  const L = (k, v) => String((TX[k] || [k])[li()] || TX[k][0]).replace(/\{(\w+)\}/g, (_, n) => (v && v[n] !== undefined ? v[n] : ''));
  try { if (!document.getElementById('fzban-css')) { const s = document.createElement('style'); s.id = 'fzban-css'; s.textContent = CSS; document.head.append(s); } } catch { /* cosmetic */ }

  /* ---------- the notice ---------- */
  let layer = null, dismissed = false, lastBan = null, shownAt = 0;
  const fmtDate = t => { try { return new Date(t).toLocaleString(LOCALES[li()], { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch { return new Date(t).toISOString(); } };
  /** The sentence the player reads (exported for tests through the returned api). */
  function banText(b) {
    const head = b && Number.isFinite(b.until) ? L('until', { d: fmtDate(b.until) }) : L('perm');
    const r = b && typeof b.reason === 'string' && b.reason.trim() ? L('reason', { r: b.reason.trim() }) : '';
    return head + r + '.';
  }
  function hide() { if (layer) { layer.remove(); layer = null; } }
  function card(kind, title, text, note) {
    hide();
    const mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; return e; };
    layer = mk('div', kind === 'kick' ? 'is-kick' : ''); layer.id = 'fzban';
    layer.setAttribute('role', 'alertdialog'); layer.setAttribute('aria-modal', 'true'); layer.setAttribute('aria-labelledby', 'fzban-t'); layer.setAttribute('aria-describedby', 'fzban-p');
    layer.dataset.fid = kind === 'kick' ? 'account:kicked' : 'account:banned';
    const box = mk('div', 'fzban-box'), h = mk('h2'); h.id = 'fzban-t';
    const ic = mk('span'); ic.innerHTML = ICON; h.append(ic.firstChild, title);
    const p = mk('p', null, text); p.id = 'fzban-p';
    const ok = mk('button', null, L('close')); ok.type = 'button'; ok.dataset.fid = 'account:notice-close';
    const close = () => { hide(); if (kind === 'ban') dismissed = true; };
    ok.addEventListener('click', close);
    layer.addEventListener('keydown', e => { if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); if (e.key === 'Escape') close(); else ok.focus(); } });
    box.append(h, p); if (note) box.append(mk('p', 'fzban-note', note)); box.append(ok); layer.append(box);
    document.body.append(layer);
    try { if (document.pointerLockElement) document.exitPointerLock(); ok.focus(); } catch { /* focus is a nicety */ }
  }
  /** force: the player just tried something (online play, sign-in); otherwise shown once until closed. */
  function showBan(b, force) {
    lastBan = { until: b && Number.isFinite(b.until) ? b.until : null, reason: b && typeof b.reason === 'string' ? b.reason.slice(0, 200) : '' };
    if (lastBan.until !== null && lastBan.until <= Date.now()) return;       // already over
    if (!force && (dismissed || layer)) return;
    shownAt = Date.now();
    card('ban', L('title'), banText(lastBan), L('note'));
  }
  function showKick() { card('kick', L('kickedT'), L('kicked'), ''); }

  /* ---------- total ban: the device mark and the blocking screen ---------- */
  const MARK = 'frontzero.bx', KEY_RE = /^[A-Za-z0-9_-]{16,64}$/;
  const markOk = m => isObj(m) && KEY_RE.test(String(m.key || '')) && (m.until === null || Number.isFinite(m.until)) ? { key: m.key, until: m.until, reason: typeof m.reason === 'string' ? m.reason.slice(0, 200) : '', at: Number(m.at) || 0 } : null;
  const markLive = m => !!m && (m.until === null || m.until > Date.now());
  function idb(mode, fn) {       // IndexedDB 'frontzero-bx' / store 'm' / key 'bx'
    return new Promise(res => {
      try {
        const r = indexedDB.open('frontzero-bx', 1);
        r.onupgradeneeded = () => { try { r.result.createObjectStore('m'); } catch { /* exists */ } };
        r.onerror = () => res(null);
        r.onsuccess = () => { try { const db = r.result, tx = db.transaction('m', mode), q = fn(tx.objectStore('m')); tx.oncomplete = () => { db.close(); res(q && 'result' in q ? q.result : null); }; tx.onerror = tx.onabort = () => { db.close(); res(null); }; } catch { res(null); } };
      } catch { res(null); }
    });
  }
  const readLs = () => { try { return markOk(JSON.parse(localStorage.getItem(MARK) || 'null')); } catch { return null; } };
  /* [admin-live] the third copy: a first-party cookie, never sent anywhere useful (the game server is another origin); it only survives a cleared storage */
  const readCk = () => { try { const c = document.cookie.split('; ').find(x => x.startsWith('fzbx=')); return c ? markOk(JSON.parse(decodeURIComponent(c.slice(5)))) : null; } catch { return null; } };
  function writeCk(v) {
    try {
      const age = v.until === null ? 400 * 864e2 : Math.max(60, Math.min(400 * 864e2, Math.ceil((v.until - Date.now()) / 1000) + 3600));
      document.cookie = 'fzbx=' + encodeURIComponent(JSON.stringify(v)) + '; path=/; max-age=' + age + '; SameSite=Lax' + (location.protocol === 'https:' ? '; Secure' : '');
    } catch { /* cookies off */ }
  }
  const clearCk = () => { try { document.cookie = 'fzbx=; path=/; max-age=0; SameSite=Lax' + (location.protocol === 'https:' ? '; Secure' : ''); } catch { /* cookies off */ } };
  async function setMark(m) {
    const v = markOk({ ...m, at: Date.now() }); if (!v) return;
    try { localStorage.setItem(MARK, JSON.stringify(v)); } catch { /* private mode */ }
    writeCk(v);
    await idb('readwrite', st => st.put(v, 'bx'));
  }
  async function clearMark() { try { localStorage.removeItem(MARK); } catch { /* storage */ } clearCk(); await idb('readwrite', st => st.delete('bx')); }
  let block = null, blockT = 0, blockKey = null;
  const swallow = e => { if (!block) return; if (e.key === 'Tab' && typeof Node === 'function' && e.target instanceof Node && block.contains(e.target)) { e.preventDefault(); return; } e.stopImmediatePropagation(); e.preventDefault(); };
  function showBlock(m) {
    if (block && blockKey === m.key) return;
    hide(); if (block) block.remove();
    const mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; return e; };
    block = mk('div'); block.id = 'fzbx'; block.dataset.fid = 'account:total-ban';
    block.setAttribute('role', 'alertdialog'); block.setAttribute('aria-modal', 'true'); block.setAttribute('aria-labelledby', 'fzbx-t'); block.setAttribute('aria-describedby', 'fzbx-w');
    const box = mk('div', 'fzbx-box'); box.tabIndex = -1;
    const h = mk('h2'); h.id = 'fzbx-t'; const ic = mk('span'); ic.innerHTML = ICON; h.append(ic.firstChild, L('bxTitle'));
    const w = mk('p', 'fzbx-when', m.until === null ? L('bxPerm') : L('bxUntil', { d: fmtDate(m.until) })); w.id = 'fzbx-w';
    box.append(h, w); if (m.reason) box.append(mk('p', null, L('bxReason', { r: m.reason })));
    box.append(mk('p', 'fzbx-note', L('bxNote')), mk('p', 'fzbx-note', L('bxContact')));
    block.append(box); document.body.append(block); blockKey = m.key;
    for (const t of ['keydown', 'keyup', 'keypress']) window.addEventListener(t, swallow, true);
    try { if (document.pointerLockElement) document.exitPointerLock(); box.focus(); } catch { /* focus */ }
    try { if (net && typeof net.disconnect === 'function') net.disconnect(); } catch { /* not connected */ }
    clearInterval(blockT);
    blockT = setInterval(() => { try { if (document.pointerLockElement) document.exitPointerLock(); } catch { /* none */ } if (!markLive(m)) { lift(); return; } if (!document.hidden && Date.now() - lastCheck > 60e3) check(m); }, 1000);
  }
  function lift() {
    clearInterval(blockT); blockT = 0; blockKey = null; clearMark();
    for (const t of ['keydown', 'keyup', 'keypress']) window.removeEventListener(t, swallow, true);
    if (block) { block.remove(); block = null; }
  }
  let lastCheck = 0;
  async function check(m) {       // does the server still ban this key? (no answer: the mark stays)
    lastCheck = Date.now();
    try {
      const base = (acc && acc.base) || location.origin;
      const r = await fetch(base + '/api/bans/check?key=' + encodeURIComponent(m.key), { credentials: 'omit', cache: 'no-store' });
      if (r.status !== 200) return; const j = await r.json();
      if (isObj(j) && j.active === false) lift(); else if (isObj(j) && j.active === true) { const n = markOk({ key: m.key, until: j.until, reason: j.reason }); if (n && (n.until !== m.until || n.reason !== m.reason)) { await setMark(n); blockKey = null; showBlock(n); } }
    } catch { /* offline: blocked until the end date */ }
  }
  /** A refusal of the server for a total ban: mark this device and block. */
  function totalBan(j) { const m = markOk({ key: j.key, until: Number.isFinite(j.until) ? j.until : null, reason: j.reason }); if (!m || !markLive(m)) return; setMark(m); showBlock(m); }
  /** Refused only for the address: a short notice, no mark. */
  function ipBanned(j, force) {
    if (!force && (dismissed || layer || block)) return;
    card('ban', L('ipTitle'), Number.isFinite(j.until) ? L('ipUntil', { d: fmtDate(j.until) }) : L('ipPerm'), '');
  }
  (async () => {       // at start: this device marked? (localStorage, IndexedDB, cookie: the first found restores the others)
    const ls = readLs(), d = markOk(await idb('readonly', st => st.get('bx'))), ck = readCk();
    const m = ls || d || ck;
    if (!m) return;
    if (!ls) { try { localStorage.setItem(MARK, JSON.stringify(m)); } catch { /* storage */ } }
    if (!d) await idb('readwrite', st => st.put(m, 'bx'));
    if (!ck) writeCk(m);
    if (!markLive(m)) { clearMark(); return; }
    showBlock(m); check(m);
  })().catch(() => { /* a mark is best effort */ });

  /* ---------- reading the account answers as they pass ---------- */
  let meSeen = false, adminMod = null, adminLoad = null, notice = null, noticeAdmin = false;
  import('./server-notice.js?v=rc10.16').then(m => { notice = m.install({ net, i18n, base: () => acc && acc.base }); if (noticeAdmin) notice.setAdmin(true); }).catch(e => console.warn('[notice] unavailable', e));
  let guest = null;       // [admin-live] guest-link.js: the guest id of this device, admin edits and forced pseudo for a guest
  import('./guest-link.js?v=rc10.16').then(m => { guest = m.install({ net, i18n, profile: deps.profile, signedIn }); }).catch(e => console.warn('[guest] unavailable', e));
  let stats = null;       // [stats] match-stats.js: end-of-match statistics and shop purchases for ADMIN › STATS (no address, no device detail)
  import('./match-stats.js?v=rc10.16').then(m => { stats = m.install({ profile: deps.profile, base: () => (acc && acc.base) || location.origin, engine: deps.engine }); }).catch(e => console.warn('[stats] unavailable', e));
  function setAdmin(on) {
    noticeAdmin = !!on; if (notice) notice.setAdmin(!!on);
    if (on) {
      if (!adminLoad) adminLoad = import('./admin-ui.js?v=rc10.16').then(m => { adminMod = m.install({ acc, net, i18n, menuRoot: deps.menuRoot }); return adminMod; }).catch(e => { adminLoad = null; console.warn('[admin] panel unavailable', e); return null; });
    } else if (adminLoad) {
      const p = adminLoad; adminLoad = null;
      p.then(m => { try { if (m) m.destroy(); } catch { /* gone */ } }); adminMod = null;
    }
  }
  const pathOf = u => { try { return new URL(String(u), location.href).pathname; } catch { return ''; } };
  function watch(input, init, r) {
    const url = typeof input === 'string' ? input : input && input.url, path = pathOf(url);
    if (!path.startsWith('/api/')) return;
    const method = String((init && init.method) || (input && typeof input === 'object' && input.method) || 'GET').toUpperCase();
    if (r.status === 403) {
      r.clone().json().then(j => {
        if (!isObj(j) || j.err !== 'banned') return;
        if (j.total && j.key) totalBan(j); else if (j.ipban) ipBanned(j, path === '/api/auth/google' || path === '/api/auth/pseudo'); else showBan(j, path === '/api/auth/google' || path === '/api/auth/pseudo');
        if (path === '/api/me' || path === '/api/me/live') { meSeen = true; setAdmin(false); }
      }).catch(() => {});
    } else if (r.status === 200 && method === 'GET' && path === '/api/me') {
      meSeen = true;
      r.clone().json().then(j => { if (isObj(j) && typeof j.pseudo === 'string') { setAdmin(j.admin === true); if (layer && !layer.classList.contains('is-kick')) hide(); } }).catch(() => {});
    } else if (r.status === 401 && path === '/api/me') setAdmin(false);
  }
  const orig = window.fetch;
  if (typeof orig === 'function' && !orig.__fzStatus) {
    const wrapped = function (input, init) {
      const p = orig.apply(window, arguments);
      try { return p.then(r => { try { watch(input, init, r); } catch { /* watching never breaks a call */ } return r; }); } catch { return p; }
    };
    wrapped.__fzStatus = true;
    window.fetch = wrapped;
  }

  /* ---------- the game socket ---------- */
  if (net && typeof net.on === 'function') {
    try {
      net.on('error', e => { const c = e && e.code; if (c === 'banned') { if (e.total && e.key) totalBan(e); else if (e.ipban) ipBanned(e, true); else showBan(e, true); } else if (c === 'kicked') showKick(); });
      net.on('close', e => {       // the message comes first; the close code is the fallback when it was lost
        if (!e || Date.now() - shownAt < 3000 || layer) return;
        if (e.code === 4003) showBan(lastBan || {}, true); else if (e.code === 4001) showKick();
      });
    } catch { /* optional */ }
  }

  /* ---------- account changed by the server: a short notice, never who ---------- */
  let updT = 0;
  const FIELD = f => (f === 'cr' ? 'f.cr' : f === 'xp' ? 'f.xp' : f === 'ec' ? 'f.ec' : /^pass\./.test(f) ? 'f.pass' : f === 'streak' ? 'f.streak' : f === 'pseudo' ? 'f.pseudo' : f === 'av' ? 'f.av' : /^wstats\./.test(f) ? 'f.ws' : 'f.items');
  function updated(fields) {
    try {
      const words = [...new Set((fields || []).map(FIELD))].map(k => L(k));
      let el = document.getElementById('fzupd'); if (el) el.remove();
      el = document.createElement('div'); el.id = 'fzupd'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite'); el.dataset.fid = 'account:updated';
      el.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
      const t = document.createElement('span'); t.textContent = L('updated'); if (words.length) { const sm = document.createElement('small'); sm.textContent = words.join(' · '); t.append(sm); }
      el.append(t); document.body.append(el);
      clearTimeout(updT); updT = setTimeout(() => { try { el.remove(); } catch { /* gone */ } }, 5000);
    } catch { /* a notice is a nicety */ }
  }
  window.addEventListener('fz:account-adjusted', e => updated(e && e.detail && e.detail.fields));

  /* ---------- lobby pictures (avatars.js): the small picture before each name, for guests too ---------- */
  setTimeout(() => { import('./avatars.js?v=rc10.16').then(m => m.install({ profile: deps.profile, menuRoot: deps.menuRoot, base: acc && acc.base, signedIn })).catch(e => console.warn('[avatar] lobby pictures unavailable', e)); }, 2500);

  /* ---------- sign-in, sign-out ---------- */
  let wasIn = signedIn();
  try { if (acc && typeof acc.on === 'function') acc.on(st => { const now = !!(st && st.signedIn); if (now === wasIn) return; wasIn = now; if (!now) { setAdmin(false); hide(); dismissed = false; } }); } catch { /* optional */ }
  // the account module reads /api/me 1.5 s after start; if this page saw no answer by 6 s (another sync schedule), ask once
  setTimeout(() => { if (meSeen || !signedIn() || !acc) return; const s = acc.sync; if (s && typeof s.call === 'function') s.call('GET', '/api/me').catch(() => {}); }, 6000);

  // Éclats payment (eclats-pay.js): signed-in players only. It confirms a return from Stripe (?pay=ok&sid=…) and lets the Éclats screen ask the server.
  let payOn = false; const payInstall = () => { if (payOn || !signedIn() || !acc) return; payOn = true; import('./eclats-pay.js?v=rc10.16').then(m => m.install({ acc, profile: deps.profile, i18n })).catch(e => { payOn = false; console.warn('[pay] unavailable', e); }); };       // [boutique-raison]
  payInstall();
  try { if (acc && typeof acc.on === 'function') acc.on(st => { if (st && st.signedIn) payInstall(); }); } catch { /* optional */ }       // [boutique-raison] signed in after the page opened: the shop can pay without a reload

  return { showBan, showKick, banText, hide, updated, totalBan, liftBlock: lift, get blocked() { return !!block; }, get guest() { return guest; }, get admin() { return adminMod; }, get banned() { return lastBan; }, get notice() { return notice; } };
}
