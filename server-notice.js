// FRONT ZÉRO — what the server tells every page, client (loaded by account-status.js for everyone, guests included; small, no frame cost).
// 1. Maintenance / update (maint-server.js). The page keeps one request waiting on GET /api/maint/live (a long poll, answered at once when
//    the state changes; held 25 s otherwise; only while the tab is visible when nothing is planned) and also reads the game socket's
//    'maint' messages. Notice: a banner on every screen, menus and match: « Mise à jour dans 4:59 — la partie se terminera ».
//    Update: a full screen « Mise à jour en cours — terminé dans 12:34 » with the admin's message; an admin sees a « MODE MAINTENANCE »
//    marker instead and may keep testing. Server unreachable while an update was announced or running (the deploy itself): the same screen,
//    « reconnexion automatique », the page retries quietly. End: the page reloads itself onto the new version (deferred to the end of a match
//    an admin is playing), with ?fzr=<release> so the browser fetches the new page. Each end reloads a page once (sessionStorage).
// 2. Release tag: the server announces rel (FZ_RELEASE or the published page's ?v= tag); a page whose own module tag differs, back from a
//    server that was down, reloads once when it is not in a match.
// 3. Admin message ({t:'adm', op:'msg'} on the game socket, written by the server only): a banner for 10 s.
const LANGS = ['fr', 'en', 'es', 'de', 'pt', 'it'];
const TX = {
  notice: ['Mise à jour dans {t} — la partie se terminera', 'Update in {t} — the match will end', 'Actualización en {t}: la partida terminará', 'Update in {t} — das Spiel wird beendet', 'Atualização dentro de {t} — a partida vai terminar', 'Aggiornamento tra {t}: la partita terminerà'],
  noticeMenu: ['Mise à jour dans {t} — aucune nouvelle partie ne peut commencer', 'Update in {t} — no new match can start', 'Actualización en {t}: no puede empezar ninguna partida nueva', 'Update in {t} — kein neues Spiel kann starten', 'Atualização dentro de {t} — nenhuma partida nova pode começar', 'Aggiornamento tra {t}: nessuna nuova partita può iniziare'],
  onT: ['Mise à jour en cours', 'Update in progress', 'Actualización en curso', 'Update läuft', 'Atualização em curso', 'Aggiornamento in corso'],
  onEnd: ['Terminé dans {t}', 'Done in {t}', 'Termina en {t}', 'Fertig in {t}', 'Termina dentro de {t}', 'Termina tra {t}'],
  onLate: ['Encore quelques instants…', 'Just a few more moments…', 'Unos instantes más…', 'Noch einen Moment…', 'Só mais uns instantes…', 'Ancora qualche istante…'],
  onNote: ['Tes parties et ta progression sont enregistrées. La page se rechargera toute seule sur la nouvelle version.', 'Your matches and progress are saved. The page will reload by itself onto the new version.', 'Tus partidas y tu progreso están guardados. La página se recargará sola con la nueva versión.', 'Deine Spiele und dein Fortschritt sind gespeichert. Die Seite lädt die neue Version von selbst.', 'As tuas partidas e o teu progresso estão guardados. A página recarrega sozinha com a nova versão.', 'Le tue partite e i tuoi progressi sono salvati. La pagina si ricaricherà da sola con la nuova versione.'],
  down: ['Serveur en cours de redémarrage — reconnexion automatique…', 'Server restarting — reconnecting automatically…', 'Servidor reiniciándose: reconexión automática…', 'Server startet neu — automatische Verbindung…', 'Servidor a reiniciar — ligação automática…', 'Server in riavvio: riconnessione automatica…'],
  ready: ['Nouvelle version prête : rechargement…', 'New version ready: reloading…', 'Nueva versión lista: recargando…', 'Neue Version bereit: wird neu geladen…', 'Nova versão pronta: a recarregar…', 'Nuova versione pronta: ricaricamento…'],
  readyMatch: ['Nouvelle version prête : rechargement à la fin de la partie', 'New version ready: reload at the end of the match', 'Nueva versión lista: recarga al final de la partida', 'Neue Version bereit: Neuladen am Spielende', 'Nova versão pronta: recarrega no fim da partida', 'Nuova versione pronta: ricarica a fine partita'],
  chip: ['MODE MAINTENANCE', 'MAINTENANCE MODE', 'MODO MANTENIMIENTO', 'WARTUNGSMODUS', 'MODO MANUTENÇÃO', 'MODALITÀ MANUTENZIONE'],
  chipNotice: ['zéro dans {t}', 'zero in {t}', 'cero en {t}', 'null in {t}', 'zero dentro de {t}', 'zero tra {t}'],
  chipOn: ['fin dans {t}', 'ends in {t}', 'fin en {t}', 'Ende in {t}', 'fim dentro de {t}', 'fine tra {t}'],
  admT: ['Message de l’administration', 'Message from the administration', 'Mensaje de la administración', 'Nachricht der Administration', 'Mensagem da administração', 'Messaggio dell’amministrazione'],
  close: ['Fermer', 'Close', 'Cerrar', 'Schließen', 'Fechar', 'Chiudi'],
};
const CSS = `
#fzmt-bar{position:fixed;left:50%;top:76px;z-index:48;transform:translateX(-50%);display:flex;align-items:center;gap:12px;max-width:min(760px,calc(100vw - 32px));padding:9px 18px 9px 14px;border:1px solid rgba(240,174,46,.55);border-left:5px solid #f0ae2e;background:rgba(20,18,10,.94);color:#f4ecd8;font:700 clamp(16px,1.9vw,20px)/1.2 "Barlow Condensed","Arial Narrow",Arial,sans-serif;letter-spacing:.03em;box-shadow:0 8px 24px rgba(0,0,0,.5);pointer-events:none;box-sizing:border-box}
#fzmt-bar svg{flex:none;width:22px;height:22px;color:#f0ae2e}#fzmt-bar small{display:block;font-size:.8em;font-weight:600;color:#cfc4a4;overflow-wrap:anywhere}
#fzmt-bar b{font-variant-numeric:tabular-nums}
#fzmt-scr{position:fixed;inset:0;z-index:50;display:flex;align-items:center;justify-content:center;padding:16px;background:#0b0c09 radial-gradient(circle at 50% 30%,rgba(240,174,46,.13),transparent 62%);color:#d8c9a3;font-family:"Barlow Condensed","Arial Narrow",Arial,sans-serif;box-sizing:border-box}
#fzmt-scr .fzmt-box{width:100%;max-width:660px;display:grid;gap:14px;padding:26px 28px;border:1px solid rgba(201,185,143,.3);border-left:5px solid #f0ae2e;background:linear-gradient(180deg,#1a1d15,#101209);clip-path:polygon(0 0,100% 0,100% calc(100% - 16px),calc(100% - 16px) 100%,0 100%);box-sizing:border-box}
#fzmt-scr h2{display:flex;align-items:center;gap:14px;margin:0;font-size:clamp(28px,4.4vw,40px);font-weight:800;letter-spacing:.06em;line-height:1.05;text-transform:uppercase;color:#f4ecd8}
#fzmt-scr h2 svg{flex:none;width:1em;height:1em;color:#f0ae2e}
#fzmt-scr .fzmt-cd{margin:0;font-size:clamp(24px,3.6vw,32px);font-weight:800;color:#ffcf7a;font-variant-numeric:tabular-nums}
#fzmt-scr p{margin:0;font-size:clamp(17px,2.2vw,20px);line-height:1.32;overflow-wrap:anywhere}
#fzmt-scr .fzmt-msg{padding:10px 12px;border-left:3px solid #f0ae2e;background:rgba(240,174,46,.07);color:#f4ecd8}
#fzmt-scr .fzmt-note{font-size:clamp(15px,1.9vw,17px);color:#a5a18a}
#fzmt-scr .fzmt-down{display:flex;align-items:center;gap:10px;font-size:clamp(15px,1.9vw,17px);color:#9fd2ff}
#fzmt-scr .fzmt-down i{flex:none;width:10px;height:10px;border-radius:50%;background:#9fd2ff;animation:fzmt-p 1.2s ease-in-out infinite}
@keyframes fzmt-p{50%{opacity:.25}}
#fzmt-chip{position:fixed;left:12px;bottom:12px;z-index:48;display:flex;align-items:center;gap:8px;padding:6px 12px;border:1px solid #f0ae2e;background:rgba(240,174,46,.16);color:#ffcf7a;font:800 15px/1.1 "Barlow Condensed","Arial Narrow",Arial,sans-serif;letter-spacing:.12em;pointer-events:none}
#fzmt-chip small{font-weight:700;letter-spacing:.04em;color:#f4ecd8;font-variant-numeric:tabular-nums}
#fzmt-adm{position:fixed;left:50%;top:132px;z-index:49;transform:translateX(-50%);width:min(620px,calc(100vw - 32px));display:grid;gap:4px;padding:12px 18px 12px 14px;border:1px solid rgba(159,210,255,.5);border-left:5px solid #9fd2ff;background:rgba(10,18,26,.95);color:#f4ecd8;font:700 clamp(17px,2vw,21px)/1.25 "Barlow Condensed","Arial Narrow",Arial,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.5);pointer-events:none;box-sizing:border-box;overflow-wrap:anywhere}
#fzmt-adm small{font-size:13px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#9fd2ff}
@media (max-width:760px){#fzmt-bar{top:auto;bottom:10px;left:8px;right:8px;transform:none;max-width:none;padding:8px 12px;font-size:16px}body.play #fzmt-bar{top:52px;bottom:auto}#fzmt-adm{top:auto;bottom:92px;left:8px;right:8px;width:auto;transform:none}body.play #fzmt-adm{top:118px;bottom:auto}#fzmt-scr .fzmt-box{padding:20px 16px}}
@media (prefers-reduced-motion:reduce){#fzmt-scr .fzmt-down i{animation:none}}
`;
const WRENCH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3.6 17.4a1.6 1.6 0 0 0 2.3 2.3l5.7-5.7a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.2-.4-.4-2.2z"/></svg>';
const KEY = 'frontzero.maint';
const PAGE_REL = (() => { try { return new URL(import.meta.url).searchParams.get('v') || ''; } catch { return ''; } })();
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const mmss = ms => { const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : String(m)) + ':' + String(r).padStart(2, '0'); };

export function install(deps = {}) {
  const { net, i18n } = deps;
  const li = () => { const i = LANGS.indexOf(i18n && i18n.lang); return i < 0 ? 0 : i; };
  const L = (k, v) => String((TX[k] || [k])[li()] || TX[k][0]).replace(/\{(\w+)\}/g, (_, n) => (v && v[n] !== undefined ? v[n] : ''));
  const base = () => { try { return (deps.base && deps.base()) || location.origin; } catch { return location.origin; } };
  const game = () => globalThis.FZGame || null;
  const inMatch = () => { const g = game(); return !!(g && (g.running || g.loading)); };
  try { if (!document.getElementById('fzmt-css')) { const s = document.createElement('style'); s.id = 'fzmt-css'; s.textContent = CSS; document.head.append(s); } } catch { /* cosmetic */ }
  const mk = (tag, attrs, html) => { const e = document.createElement(tag); for (const k in attrs || {}) e.setAttribute(k, attrs[k]); if (html !== undefined) e.innerHTML = html; return e; };

  /* ---------- state ---------- */
  let cur = null, skew = 0, down = false, admin = false, stopped = false, reloading = false, relRetry = 0;
  try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (isObj(o) && typeof o.phase === 'string') cur = o; } catch { /* storage */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ ...cur, savedAt: Date.now() })); } catch { /* private mode */ } };
  const serverNow = () => Date.now() + skew;
  /** A planned update still matters to this page (the server may be down for its deploy). */
  const pending = () => !!cur && cur.phase !== 'off' && (!cur.until || serverNow() < cur.until + 30 * 60e3);

  /* ---------- the banner, the screen, the marker ---------- */
  let bar = null, scr = null, chip = null, tick = 0;
  function clear(el) { if (el) el.remove(); return null; }
  function draw() {
    const ph = cur ? cur.phase : 'off', t = serverNow();
    const showOn = !reloading && (ph === 'on' || (down && pending())) && !admin;
    const showNotice = !reloading && ph === 'notice' && !admin && !down;
    if (showNotice) {
      if (!bar) { bar = mk('div', { id: 'fzmt-bar', role: 'status', 'aria-live': 'polite', 'data-fid': 'maint:banner' }, WRENCH); bar.append(document.createElement('span')); document.body.append(bar); }
      const sp = bar.lastChild; sp.textContent = '';
      const line = L(inMatch() ? 'notice' : 'noticeMenu', { t: '\u0001' }).split('\u0001'), b = document.createElement('b'); b.textContent = mmss(cur.zeroAt - t);
      sp.append(line[0], b, line[1] || '');
      if (cur.msg) { const sm = document.createElement('small'); sm.textContent = cur.msg; sp.append(sm); }
    } else bar = clear(bar);
    if (showOn) {
      if (!scr) {
        scr = mk('div', { id: 'fzmt-scr', role: 'alertdialog', 'aria-modal': 'true', 'aria-labelledby': 'fzmt-t', 'data-fid': 'maint:screen' });
        document.body.append(scr);
        try { if (document.pointerLockElement) document.exitPointerLock(); } catch { /* none */ }
      }
      scr.textContent = '';
      const box = mk('div', { class: 'fzmt-box', tabindex: '-1' }), h = mk('h2', { id: 'fzmt-t' }, WRENCH); h.append(L('onT'));
      const left = cur && cur.until ? cur.until - t : 0;
      box.append(h, Object.assign(mk('p', { class: 'fzmt-cd', 'data-fid': 'maint:countdown' }), { textContent: left > 0 ? L('onEnd', { t: mmss(left) }) : L('onLate') }));
      if (cur && cur.msg) box.append(Object.assign(mk('p', { class: 'fzmt-msg' }), { textContent: cur.msg }));
      box.append(Object.assign(mk('p', { class: 'fzmt-note' }), { textContent: L('onNote') }));
      if (down) { const d = mk('p', { class: 'fzmt-down', 'data-fid': 'maint:down' }); d.append(mk('i'), L('down')); box.append(d); }
      scr.append(box);
    } else scr = clear(scr);
    if (admin && !reloading && ph !== 'off') {
      if (!chip) { chip = mk('div', { id: 'fzmt-chip', role: 'status', 'data-fid': 'maint:admin-marker' }); document.body.append(chip); }
      chip.textContent = L('chip') + ' '; const sm = document.createElement('small'); sm.textContent = ph === 'notice' ? L('chipNotice', { t: mmss(cur.zeroAt - t) }) : L('chipOn', { t: mmss((cur.until || t) - t) }); chip.append(sm);
    } else chip = clear(chip);
    const need = !!(bar || scr || chip);
    if (need && !tick) tick = setInterval(draw, 1000); else if (!need && tick) { clearInterval(tick); tick = 0; }
  }
  function readyBar(text) {
    bar = clear(bar); scr = clear(scr); chip = clear(chip);
    bar = mk('div', { id: 'fzmt-bar', role: 'status', 'data-fid': 'maint:reload' }, WRENCH); bar.append(text); document.body.append(bar);
  }

  /* ---------- reloading onto the new version ---------- */
  function reload(tag) {
    const k = 'fzmt-reloaded:' + tag;
    try { if (sessionStorage.getItem(k)) return; } catch { /* storage */ }
    if (reloading) return; reloading = true;
    const go = () => {
      try { sessionStorage.setItem(k, '1'); } catch { /* storage */ }
      try { const u = new URL(location.href); u.searchParams.set('fzr', String(tag || Date.now()).slice(0, 40)); location.replace(u.toString()); } catch { location.reload(); }
    };
    if (inMatch()) {       // an admin testing: the reload waits for the end of the match
      readyBar(L('readyMatch'));
      const g = game(); let done = false; const fire = () => { if (done) return; done = true; setTimeout(go, 400); };
      try { g.on('matchEnd', fire); g.on('quit', fire); g.on('fatal', fire); } catch { setTimeout(go, 400); }
      return;
    }
    readyBar(L('ready')); setTimeout(go, 600);
  }

  /* ---------- applying a state ---------- */
  function apply(v, from) {
    if (!isObj(v) || typeof v.phase !== 'string') return;
    if (typeof v.now === 'number') skew = v.now - Date.now();
    const prev = cur; cur = { phase: v.phase, id: String(v.id || ''), zeroAt: +v.zeroAt || 0, until: +v.until || 0, msg: typeof v.msg === 'string' ? v.msg.slice(0, 200) : '', rel: typeof v.rel === 'string' ? v.rel : '', endedAt: +v.endedAt || 0, k: v.k || '' };
    save();
    if (v.phase === 'off') {
      // the update this page knew is over (live, or it was down meanwhile): onto the new version, once
      if ((prev && prev.phase !== 'off' && (!prev.id || prev.id === cur.id || v.reload)) || v.reload === 1) { draw(); reload(cur.id || cur.rel || 'end'); return; }
      if (from === 'back' && PAGE_REL && cur.rel && cur.rel !== PAGE_REL && !inMatch()) { reload(cur.rel); return; }       // came back from a server that was down: a newer release
      if (PAGE_REL && cur.rel && cur.rel !== PAGE_REL && cur.endedAt && serverNow() - cur.endedAt < 10 * 60e3 && !relRetry) { relRetry = setTimeout(() => { if (!inMatch()) reload('rel:' + cur.rel); }, 45000); }       // reloaded right after an update but still on the older page (the static host was not done yet): one more try
    }
    draw();
  }

  /* ---------- the long poll ---------- */
  let backoff = 0, unsupported = false, ctl = null;
  async function poll() {
    if (stopped || unsupported) return;
    if (document.hidden && !pending()) { document.addEventListener('visibilitychange', resume, { once: true }); return; }
    const k = cur && cur.k ? cur.k : '';
    ctl = typeof AbortController === 'function' ? new AbortController() : null;
    const tm = setTimeout(() => { try { if (ctl) ctl.abort(); } catch { /* none */ } }, 40000);
    let ok = false;
    try {
      const r = await fetch(base() + '/api/maint/live?k=' + encodeURIComponent(k), { cache: 'no-store', credentials: 'omit', signal: ctl ? ctl.signal : undefined });
      if (r.status === 404) { unsupported = true; return; }       // an older server: no maintenance mode, the game socket says nothing either
      if (r.status === 200) { const j = await r.json(); const was = down; down = false; apply(j, was ? 'back' : 'poll'); ok = true; }
    } catch { /* unreachable: below */ } finally { clearTimeout(tm); }
    if (stopped) return;
    if (ok) { backoff = 0; setTimeout(poll, 250); return; }
    if (!down) { down = true; draw(); }
    backoff = Math.min(pending() ? 4000 : 30000, backoff ? backoff * 1.6 : 2000);
    setTimeout(poll, backoff);
  }
  function resume() { if (!document.hidden) poll(); else document.addEventListener('visibilitychange', resume, { once: true }); }
  setTimeout(poll, 400);

  /* ---------- the game socket ---------- */
  let admEl = null, admT = 0;
  function adminMessage(text) {
    try {
      admEl = clear(admEl); admEl = mk('div', { id: 'fzmt-adm', role: 'status', 'aria-live': 'assertive', 'data-fid': 'admin:message' });
      const sm = document.createElement('small'); sm.textContent = L('admT'); const tx = document.createElement('span'); tx.textContent = String(text || '').slice(0, 200);
      admEl.append(sm, tx); document.body.append(admEl);
      clearTimeout(admT); admT = setTimeout(() => { admEl = clear(admEl); }, 10000);
    } catch { /* a notice is a nicety */ }
  }
  if (net && typeof net.on === 'function') {
    try {
      net.on('maint', m => { down = false; apply(m, 'ws'); });
      net.on('adm', m => { if (m && m.op === 'msg' && typeof m.text === 'string') adminMessage(m.text); });
    } catch { /* an older net.js */ }
  }
  if (cur) draw();       // a page opened while an update runs and the server is down: the screen at once, from the last state seen

  return {
    setAdmin(on) { admin = !!on; draw(); },
    get state() { return cur ? { ...cur, down, admin, reloading } : null; },
    adminMessage, apply,
    stop() { stopped = true; try { if (ctl) ctl.abort(); } catch { /* none */ } clearInterval(tick); bar = clear(bar); scr = clear(scr); chip = clear(chip); },
  };
}
