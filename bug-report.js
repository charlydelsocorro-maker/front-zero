// FRONT ZÉRO — « SIGNALER UN BUG », the player's form (loaded on demand by the home footer, the pause menu and the SETTINGS screen; never at boot).
// A category, a description (10 to 2 000 characters), optional steps (« Que faisais-tu ? »), an optional JPEG of the game screen (the last rendered frame
// in a match, the menu on screen otherwise; about 1 280 px, 185 KB at most, shown before sending, removable) and the context the player SEES before
// sending, in plain words: game version, map and mode, screen size, device, browser, graphics quality, recent FPS, ping, language and the last ~20
// console errors (messages only, addresses without their query: bug-collect.js). Signed in: « envoyé en tant que <pseudo> » (the session ties the report
// to the account); a guest sends too. « N'écris pas d'informations personnelles. » The server is bugs-server.js (POST /api/bug, 5 per hour per address).
// The draft (text, steps, category, picture) lives in this module: it survives a language change, a redraw, and closing then reopening the form until sent.
// Typed keys never reach the game: the window sees keys aimed at the form first and stops them there (the game also ignores keys aimed at a field).
// « Mes signalements »: mineSection(host, {sync, i18n}) fills a section of the account panel with the status and the reply to each report.
// Six languages, like the account panel: TX rows are [fr, en, es, de, pt, it].
import { readAccount, httpBase } from './account-ui.js?v=rc10.16';

const LANGS = ['fr', 'en', 'es', 'de', 'pt', 'it'];
const CATS = ['display', 'map', 'game', 'net', 'shop', 'account', 'other'];
const MODE_KEY = { ffa: 'mode.deathmatch', tdm: 'mode.teams', dom: 'mode.domination', bomb: 'mode.bomb', sabotage: 'mode.sabotage' /* [sabotage] */, zombie: 'mode.zombies', zone: 'mode.zone', zone2: 'mode.zone2', zone3: 'mode.zone3', zone4: 'mode.zone4' };
const PAGE_REL = (() => { try { return new URL(import.meta.url).searchParams.get('v') || ''; } catch { return ''; } })();
const TX = {
  title: ['Signaler un bug', 'Report a bug', 'Informar de un error', 'Fehler melden', 'Comunicar um erro', 'Segnala un bug'],
  noPerso: ['N’écris pas d’informations personnelles.', 'Do not write personal information.', 'No escribas información personal.', 'Schreibe keine persönlichen Daten.', 'Não escrevas informações pessoais.', 'Non scrivere informazioni personali.'],
  optional: ['facultatif', 'optional', 'opcional', 'optional', 'opcional', 'facoltativo'],
  catLbl: ['Catégorie', 'Category', 'Categoría', 'Kategorie', 'Categoria', 'Categoria'],
  'cat.display': ['Affichage', 'Display', 'Pantalla', 'Anzeige', 'Visual', 'Grafica'], 'cat.map': ['Carte', 'Map', 'Mapa', 'Karte', 'Mapa', 'Mappa'],
  'cat.game': ['Jeu / commandes', 'Gameplay / controls', 'Juego / controles', 'Spiel / Steuerung', 'Jogo / controlos', 'Gioco / comandi'], 'cat.net': ['Réseau / lag', 'Network / lag', 'Red / lag', 'Netzwerk / Lag', 'Rede / lag', 'Rete / lag'],
  'cat.shop': ['Boutique / paiement', 'Shop / payment', 'Tienda / pago', 'Shop / Zahlung', 'Loja / pagamento', 'Negozio / pagamento'], 'cat.account': ['Compte', 'Account', 'Cuenta', 'Konto', 'Conta', 'Account'],
  'cat.other': ['Autre', 'Other', 'Otro', 'Sonstiges', 'Outro', 'Altro'],
  descLbl: ['Décris le problème', 'Describe the problem', 'Describe el problema', 'Beschreibe das Problem', 'Descreve o problema', 'Descrivi il problema'],
  descPh: ['Ce qui ne va pas, où, et ce que tu attendais (10 caractères minimum)', 'What is wrong, where, and what you expected (at least 10 characters)', 'Qué falla, dónde y qué esperabas (mínimo 10 caracteres)', 'Was nicht stimmt, wo und was du erwartet hast (mindestens 10 Zeichen)', 'O que está mal, onde, e o que esperavas (mínimo 10 caracteres)', 'Cosa non va, dove e cosa ti aspettavi (almeno 10 caratteri)'],
  stepsLbl: ['Que faisais-tu ?', 'What were you doing?', '¿Qué estabas haciendo?', 'Was hast du gemacht?', 'O que estavas a fazer?', 'Cosa stavi facendo?'],
  stepsPh: ['Les étapes avant le problème', 'The steps before the problem', 'Los pasos antes del problema', 'Die Schritte vor dem Problem', 'Os passos antes do problema', 'I passaggi prima del problema'],
  shot: ['Joindre une capture de l’écran du jeu', 'Attach a screenshot of the game screen', 'Adjuntar una captura de la pantalla del juego', 'Screenshot des Spielbildschirms anhängen', 'Anexar uma captura do ecrã do jogo', 'Allega una schermata del gioco'],
  shotWait: ['Capture en cours…', 'Taking the screenshot…', 'Capturando…', 'Screenshot wird erstellt…', 'A capturar…', 'Acquisizione…'],
  shotFail: ['Capture impossible ici : tu peux envoyer sans.', 'No screenshot possible here: you can send without it.', 'No se puede capturar aquí: puedes enviar sin ella.', 'Hier ist kein Screenshot möglich: du kannst ohne senden.', 'Captura impossível aqui: podes enviar sem ela.', 'Acquisizione impossibile qui: puoi inviare senza.'],
  shotAlt: ['Capture jointe', 'Attached screenshot', 'Captura adjunta', 'Angehängter Screenshot', 'Captura anexada', 'Schermata allegata'],
  shotRemove: ['Retirer la capture', 'Remove the screenshot', 'Quitar la captura', 'Screenshot entfernen', 'Remover a captura', 'Rimuovi la schermata'],
  ctxT: ['Envoyé automatiquement avec ton message', 'Sent automatically with your message', 'Se envía automáticamente con tu mensaje', 'Wird automatisch mitgesendet', 'Enviado automaticamente com a tua mensagem', 'Inviato automaticamente con il messaggio'],
  ctxNote: ['Ton adresse IP n’est pas conservée en clair, aucun mot de passe : seulement ces informations.', 'Your IP address is not kept in clear and no password is sent: only this information.', 'Tu dirección IP no se guarda en claro y no se envía ninguna contraseña: solo esta información.', 'Deine IP-Adresse wird nicht im Klartext gespeichert, kein Passwort: nur diese Angaben.', 'O teu endereço IP não é guardado em claro e nenhuma palavra-passe é enviada: só estas informações.', 'Il tuo indirizzo IP non è conservato in chiaro e nessuna password è inviata: solo queste informazioni.'],
  cVersion: ['Version du jeu', 'Game version', 'Versión del juego', 'Spielversion', 'Versão do jogo', 'Versione del gioco'],
  cMatch: ['Partie', 'Match', 'Partida', 'Match', 'Partida', 'Partita'],
  cNoMatch: ['pas en partie (menu)', 'not in a match (menu)', 'no estás en partida (menú)', 'nicht im Match (Menü)', 'fora de partida (menu)', 'non in partita (menu)'],
  cScreen: ['Écran', 'Screen', 'Pantalla', 'Bildschirm', 'Ecrã', 'Schermo'], cDevice: ['Appareil', 'Device', 'Dispositivo', 'Gerät', 'Dispositivo', 'Dispositivo'],
  'dev.desktop': ['ordinateur', 'computer', 'ordenador', 'Computer', 'computador', 'computer'], 'dev.phone': ['téléphone', 'phone', 'teléfono', 'Handy', 'telemóvel', 'telefono'], 'dev.tablet': ['tablette', 'tablet', 'tableta', 'Tablet', 'tablet', 'tablet'],
  cBrowser: ['Navigateur', 'Browser', 'Navegador', 'Browser', 'Navegador', 'Browser'], cGfx: ['Qualité graphique', 'Graphics quality', 'Calidad gráfica', 'Grafikqualität', 'Qualidade gráfica', 'Qualità grafica'],
  cFps: ['FPS récents', 'Recent FPS', 'FPS recientes', 'Aktuelle FPS', 'FPS recentes', 'FPS recenti'], cPing: ['Ping', 'Ping', 'Ping', 'Ping', 'Ping', 'Ping'],
  cNoPing: ['pas de serveur connecté', 'no server connected', 'sin servidor conectado', 'kein Server verbunden', 'sem servidor ligado', 'nessun server connesso'],
  cLang: ['Langue', 'Language', 'Idioma', 'Sprache', 'Idioma', 'Lingua'],
  cErr: ['Dernières erreurs de la console', 'Last console errors', 'Últimos errores de la consola', 'Letzte Konsolenfehler', 'Últimos erros da consola', 'Ultimi errori della console'],
  cNone: ['aucune', 'none', 'ninguno', 'keine', 'nenhum', 'nessuno'], cMeasure: ['mesure…', 'measuring…', 'midiendo…', 'Messung…', 'a medir…', 'misurazione…'],
  asAcct: ['Envoyé en tant que {p}', 'Sent as {p}', 'Enviado como {p}', 'Gesendet als {p}', 'Enviado como {p}', 'Inviato come {p}'],
  asGuest: ['Envoyé en tant qu’invité (sans compte)', 'Sent as a guest (no account)', 'Enviado como invitado (sin cuenta)', 'Als Gast gesendet (ohne Konto)', 'Enviado como convidado (sem conta)', 'Inviato come ospite (senza account)'],
  send: ['Envoyer', 'Send', 'Enviar', 'Senden', 'Enviar', 'Invia'], sending: ['Envoi…', 'Sending…', 'Enviando…', 'Wird gesendet…', 'A enviar…', 'Invio…'],
  cancel: ['Annuler', 'Cancel', 'Cancelar', 'Abbrechen', 'Cancelar', 'Annulla'], close: ['Fermer', 'Close', 'Cerrar', 'Schließen', 'Fechar', 'Chiudi'],
  thanks: ['Merci ! Signalement n°{n} envoyé.', 'Thank you! Report no. {n} sent.', '¡Gracias! Informe n.º {n} enviado.', 'Danke! Meldung Nr. {n} gesendet.', 'Obrigado! Relatório n.º {n} enviado.', 'Grazie! Segnalazione n. {n} inviata.'],
  thanksAcct: ['Tu verras la réponse dans « Mon compte », section « Mes signalements ».', 'You will see the answer in “My account”, section “My reports”.', 'Verás la respuesta en «Mi cuenta», sección «Mis informes».', 'Die Antwort siehst du unter „Mein Konto“, Abschnitt „Meine Meldungen“.', 'Vais ver a resposta em «A minha conta», secção «Os meus relatórios».', 'Vedrai la risposta in «Il mio account», sezione «Le mie segnalazioni».'],
  thanksGuest: ['Connecte-toi la prochaine fois pour voir la réponse.', 'Sign in next time to see the answer.', 'Inicia sesión la próxima vez para ver la respuesta.', 'Melde dich beim nächsten Mal an, um die Antwort zu sehen.', 'Inicia sessão da próxima vez para ver a resposta.', 'Accedi la prossima volta per vedere la risposta.'],
  notTied: ['Ta session a expiré : le signalement est parti sans ton compte.', 'Your session expired: the report was sent without your account.', 'Tu sesión caducó: el informe se envió sin tu cuenta.', 'Deine Sitzung ist abgelaufen: die Meldung wurde ohne dein Konto gesendet.', 'A tua sessão expirou: o relatório foi enviado sem a tua conta.', 'La sessione è scaduta: la segnalazione è stata inviata senza il tuo account.'],
  errShort: ['Décris le problème en 10 caractères au moins.', 'Describe the problem in at least 10 characters.', 'Describe el problema con al menos 10 caracteres.', 'Beschreibe das Problem mit mindestens 10 Zeichen.', 'Descreve o problema com pelo menos 10 caracteres.', 'Descrivi il problema con almeno 10 caratteri.'],
  errRate: ['Trop de signalements envoyés. Réessaie dans {m} min. Ton texte est gardé.', 'Too many reports sent. Try again in {m} min. Your text is kept.', 'Demasiados informes enviados. Inténtalo de nuevo en {m} min. Tu texto se conserva.', 'Zu viele Meldungen gesendet. Versuche es in {m} Min. erneut. Dein Text bleibt erhalten.', 'Demasiados relatórios enviados. Tenta de novo dentro de {m} min. O teu texto é guardado.', 'Troppe segnalazioni inviate. Riprova tra {m} min. Il testo è conservato.'],
  errNet: ['Impossible de joindre le serveur. Ton texte est gardé : réessaie.', 'Cannot reach the server. Your text is kept: try again.', 'No se puede contactar con el servidor. Tu texto se conserva: inténtalo de nuevo.', 'Server nicht erreichbar. Dein Text bleibt erhalten: versuche es erneut.', 'Não foi possível contactar o servidor. O teu texto é guardado: tenta de novo.', 'Server non raggiungibile. Il testo è conservato: riprova.'],
  errOff: ['Le serveur ne reçoit pas encore les signalements. Ton texte est gardé.', 'The server does not take reports yet. Your text is kept.', 'El servidor aún no recibe informes. Tu texto se conserva.', 'Der Server nimmt noch keine Meldungen an. Dein Text bleibt erhalten.', 'O servidor ainda não recebe relatórios. O teu texto é guardado.', 'Il server non riceve ancora segnalazioni. Il testo è conservato.'],
  errFull: ['La boîte de signalements est pleine. Réessaie plus tard.', 'The report box is full. Try again later.', 'El buzón de informes está lleno. Inténtalo más tarde.', 'Das Meldepostfach ist voll. Versuche es später erneut.', 'A caixa de relatórios está cheia. Tenta mais tarde.', 'La casella delle segnalazioni è piena. Riprova più tardi.'],
  errOther: ['Envoi refusé ({e}). Ton texte est gardé.', 'Sending refused ({e}). Your text is kept.', 'Envío rechazado ({e}). Tu texto se conserva.', 'Senden abgelehnt ({e}). Dein Text bleibt erhalten.', 'Envio recusado ({e}). O teu texto é guardado.', 'Invio rifiutato ({e}). Il testo è conservato.'],
  mineT: ['Mes signalements', 'My reports', 'Mis informes', 'Meine Meldungen', 'Os meus relatórios', 'Le mie segnalazioni'],
  'st.new': ['Nouveau', 'New', 'Nuevo', 'Neu', 'Novo', 'Nuovo'], 'st.doing': ['En cours', 'In progress', 'En curso', 'In Bearbeitung', 'Em curso', 'In corso'],
  'st.fixed': ['Corrigé', 'Fixed', 'Corregido', 'Behoben', 'Corrigido', 'Risolto'], 'st.refused': ['Refusé', 'Declined', 'Rechazado', 'Abgelehnt', 'Recusado', 'Rifiutato'],
  replyLbl: ['Réponse', 'Reply', 'Respuesta', 'Antwort', 'Resposta', 'Risposta'],
};
const CSS = `
#fzbug{position:fixed;inset:0;z-index:100000;display:flex;align-items:center;justify-content:center;padding:max(10px,env(safe-area-inset-top,0px)) max(10px,env(safe-area-inset-right,0px)) max(10px,env(safe-area-inset-bottom,0px)) max(10px,env(safe-area-inset-left,0px));background:rgba(6,8,5,.82);font-family:"Barlow Condensed","Arial Narrow",Arial,sans-serif;color:#d8c9a3}
#fzbug *{box-sizing:border-box}
#fzbug .fzbug-box{position:relative;display:grid;gap:10px;align-content:start;width:min(640px,100%);max-height:100%;overflow:auto;overscroll-behavior:contain;padding:16px 18px;border:1px solid rgba(201,185,143,.3);border-top:3px solid #f0ae2e;background:rgba(14,16,11,.98)}
#fzbug h2{margin:0 40px 0 0;font-size:26px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#f4ecd8}
#fzbug .fzbug-x{position:absolute;right:8px;top:8px;width:44px;height:44px;font-size:28px;line-height:1;color:#d8c9a3;background:none;border:0;cursor:pointer}
#fzbug .fzbug-x:hover,#fzbug .fzbug-x:focus-visible{color:#f0ae2e;outline:0}
#fzbug .fzbug-warn{margin:0;padding:6px 10px;font-size:18px;font-weight:700;color:#ffcf7a;background:rgba(240,174,46,.09);border-left:3px solid #f0ae2e}
#fzbug label,#fzbug .fzbug-lbl{display:block;font-size:15px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#a5a18a}
#fzbug label small{font-weight:600;letter-spacing:.04em;text-transform:none;color:#8d8a76}
#fzbug select,#fzbug textarea{display:block;width:100%;margin-top:4px;padding:8px 10px;font:inherit;font-size:18px;color:#f4ecd8;border:1px solid rgba(201,185,143,.4);background:rgba(0,0,0,.4);border-radius:0}
#fzbug select{min-height:46px;background:#14170f}
#fzbug textarea{resize:vertical;min-height:84px;line-height:1.25}
#fzbug select:focus-visible,#fzbug textarea:focus-visible,#fzbug button:focus-visible,#fzbug summary:focus-visible,#fzbug input:focus-visible{outline:2px solid #f0ae2e;outline-offset:1px}
#fzbug .fzbug-count{margin-top:2px;font-size:14px;color:#8d8a76;text-align:right}#fzbug .fzbug-count.is-bad{color:#ff9f86}
#fzbug .fzbug-shot{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
#fzbug .fzbug-chk{display:flex;align-items:center;gap:10px;min-height:44px;font-size:18px;font-weight:700;letter-spacing:.03em;text-transform:none;color:#f4ecd8;cursor:pointer}
#fzbug .fzbug-chk input{width:24px;height:24px;margin:0;accent-color:#f0ae2e;cursor:pointer}
#fzbug .fzbug-pic{display:grid;gap:6px;width:100%}#fzbug .fzbug-pic img{width:100%;max-height:30vh;object-fit:contain;background:#000;border:1px solid rgba(201,185,143,.25)}
#fzbug .fzbug-pic small,#fzbug .fzbug-msg{font-size:16px;color:#bdb59c}#fzbug .fzbug-msg.is-bad{color:#ff9f86}#fzbug .fzbug-msg.is-ok{color:#9cc264}
#fzbug details{border:1px solid rgba(201,185,143,.18);background:rgba(255,255,255,.025)}
#fzbug summary{min-height:40px;padding:8px 10px;font-size:16px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#cfc6aa;cursor:pointer}
#fzbug dl{display:grid;grid-template-columns:minmax(120px,max-content) minmax(0,1fr);gap:3px 12px;margin:0;padding:2px 10px 8px;font-size:16px}
#fzbug dt{color:#a5a18a}#fzbug dd{margin:0;color:#f4ecd8;overflow-wrap:anywhere}
#fzbug pre{margin:0;max-height:96px;overflow:auto;padding:4px 6px;font:13px/1.3 Consolas,monospace;color:#d8c9a3;background:rgba(0,0,0,.4);white-space:pre-wrap;overflow-wrap:anywhere}
#fzbug .fzbug-note{margin:0;padding:0 10px 8px;font-size:14px;color:#8d8a76}
#fzbug .fzbug-who{margin:0;font-size:17px;font-weight:700;color:#cfc6aa}
#fzbug .fzbug-row{display:flex;flex-wrap:wrap;gap:8px}
#fzbug .fzbug-b{min-height:48px;min-width:96px;padding:0 18px;font:inherit;font-size:19px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#ece2c6;border:1px solid rgba(201,185,143,.45);background:rgba(12,14,10,.9);cursor:pointer}
#fzbug .fzbug-b:hover,#fzbug .fzbug-b:focus-visible{border-color:#f0ae2e;color:#f0ae2e}
#fzbug .fzbug-b.is-pri{color:#17140a;background:#f0ae2e;border-color:#f0ae2e}#fzbug .fzbug-b.is-pri:hover,#fzbug .fzbug-b.is-pri:focus-visible{color:#17140a;background:#ffc24d}
#fzbug .fzbug-b:disabled{opacity:.55;cursor:default}
#fzbug .fzbug-thanks{display:grid;gap:10px;padding:8px 0}#fzbug .fzbug-thanks b{font-size:24px;letter-spacing:.04em;color:#9cc264}
.fzbug-mine{display:grid;gap:6px;margin:0;padding:0;list-style:none}
.fzbug-mine li{display:grid;gap:3px;padding:7px 10px;font-size:16px;background:rgba(255,255,255,.03);border:1px solid rgba(201,185,143,.12);border-left:3px solid #8d8a76}
.fzbug-mine li.is-new{border-left-color:#e0492f}.fzbug-mine li.is-doing{border-left-color:#f0ae2e}.fzbug-mine li.is-fixed{border-left-color:#8fb35a}
.fzbug-mine b{color:#f4ecd8}.fzbug-mine em{font-style:normal;color:#f0ae2e}.fzbug-mine span{color:#bdb59c;overflow-wrap:anywhere}
a.fzbug-link,button.fzbug-link{font:inherit;color:#a5a18a;background:none;border:0;border-bottom:1px solid transparent;cursor:pointer;text-decoration:none}
a.fzbug-link:hover,button.fzbug-link:hover,a.fzbug-link:focus-visible,button.fzbug-link:focus-visible{color:#f4ecd8;border-bottom-color:#f0ae2e;outline:0}
@media (max-width:560px){#fzbug .fzbug-box{padding:14px 12px}#fzbug h2{font-size:22px}#fzbug dl{grid-template-columns:1fr}#fzbug dt{margin-top:4px}#fzbug .fzbug-row .fzbug-b{flex:1 1 40%}}
@media (max-height:460px){#fzbug .fzbug-box{padding:10px 14px;gap:7px}#fzbug textarea{min-height:56px}#fzbug .fzbug-pic img{max-height:22vh}#fzbug h2{font-size:20px}}
@media (prefers-reduced-motion:reduce){#fzbug *{transition:none!important;animation:none!important}}
`;

const C = () => globalThis.FZBugCtx || {};
const lang = () => { const i = LANGS.indexOf(C().i18n && C().i18n.lang); return i < 0 ? 0 : i; };
const L = (k, v) => { let s = (TX[k] && (TX[k][lang()] || TX[k][0])) || k; for (const n in v || {}) s = s.split('{' + n + '}').join(String(v[n])); return s; };
const tr = (key, fb) => { try { const i = C().i18n; const v = key && i && i.t ? i.t(key) : ''; return v && v !== key ? v : fb; } catch { return fb; } };
const h = (tag, attrs, ...kids) => {
  const e = document.createElement(tag);
  for (const k in attrs || {}) { const v = attrs[k]; if (v === null || v === undefined || v === false) continue; if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : String(v)); }
  for (const c of kids.flat(Infinity)) if (c !== null && c !== undefined && c !== false) e.append(c && c.nodeType ? c : String(c));
  return e;
};
const style = () => { try { if (!document.getElementById('fzbug-css')) document.head.append(h('style', { id: 'fzbug-css', text: CSS })); } catch { /* cosmetic */ } };

/* ---------- the context shown and sent ---------- */
const browser = () => { const u = navigator.userAgent || ''; return /Edg\//.test(u) ? 'Edge' : /OPR\/|Opera/.test(u) ? 'Opera' : /Firefox\//.test(u) ? 'Firefox' : /Chrome\/|CriOS/.test(u) ? 'Chrome' : /Safari\//.test(u) ? 'Safari' : 'autre'; };
const device = () => { let coarse = false; try { coarse = matchMedia('(pointer: coarse)').matches; } catch { coarse = false; } return coarse ? (Math.min(innerWidth, innerHeight) < 600 ? 'phone' : 'tablet') : 'desktop'; };
function gather() {
  const c = C(), eng = c.engine, inMatch = !!(eng && eng.inMatch), cfg = inMatch && eng.cfg ? eng.cfg : null, net = c.net;
  let gfx = ''; try { gfx = String(c.settings.get('graphics.preset') || ''); } catch { gfx = ''; }
  return {
    rel: PAGE_REL || 'dev', map: cfg && cfg.map ? String(cfg.map) : '', mode: cfg && cfg.mode ? String(cfg.mode) : '', inMatch,
    vp: { w: innerWidth, h: innerHeight }, dpr: Math.round((window.devicePixelRatio || 1) * 100) / 100, screen: `${screen.width}x${screen.height}`, device: device(), browser: browser(), gfx,
    fps: measured, ping: net && net.connected && net.rtt > 0 ? Math.round(net.rtt) : null, lang: (c.i18n && c.i18n.lang) || 'fr',
    errors: typeof globalThis.FZBugErrors === 'function' ? globalThis.FZBugErrors() : [],
  };
}
let measured = null, measuring = false;
function measureFps(done) {
  if (measuring) return; measuring = true; let n = 0, t0 = 0, dead = false;
  const stop = v => { if (dead) return; dead = true; measuring = false; if (v !== null) measured = v; done(); };
  const step = t => { if (dead) return; if (!t0) t0 = t; n++; if (t - t0 >= 800) return stop(Math.max(1, Math.round((n - 1) * 1000 / (t - t0)))); requestAnimationFrame(step); };
  requestAnimationFrame(step); setTimeout(() => stop(null), 3000);
}

/* ---------- the picture ---------- */
function jpeg(canvas) {
  let ww = canvas.width, url = '', src = canvas;
  for (let k = 0; k < 3; k++) {
    if (k) { const o = document.createElement('canvas'); ww = Math.round(ww * 0.8); o.width = ww; o.height = Math.round(ww * canvas.height / canvas.width); o.getContext('2d').drawImage(canvas, 0, 0, o.width, o.height); src = o; }
    let q = 0.72; url = src.toDataURL('image/jpeg', q);
    while (url.length * 0.75 > 185 * 1024 && q > 0.35) { q -= 0.08; url = src.toDataURL('image/jpeg', q); }
    if (url.length * 0.75 <= 185 * 1024) return url;
  }
  return null;
}
/** The menu on screen, drawn through an SVG image of a styled copy of it (nothing leaves the page). */
async function menuShot(w) {
  const root = document.getElementById('menu'); if (!root || root.hidden || !root.firstElementChild) return null;
  const W = innerWidth, H = innerHeight, src = [root, ...root.querySelectorAll('*')]; if (src.length > 4000) return null;
  const clone = root.cloneNode(true), dst = [clone, ...clone.querySelectorAll('*')];
  for (let i = 0; i < src.length; i++) { const cs = getComputedStyle(src[i]); let s = ''; for (let j = 0; j < cs.length; j++) { const p = cs[j]; s += p + ':' + cs.getPropertyValue(p) + ';'; } dst[i].setAttribute('style', s); }
  for (const e of clone.querySelectorAll('script,iframe,video,canvas,[data-fid^="bug:"]')) e.remove();
  clone.style.cssText += `;position:static;width:${W}px;height:${H}px;margin:0;`;
  const xml = new XMLSerializer().serializeToString(clone), bg = getComputedStyle(document.body).backgroundColor || '#0b0d09';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><foreignObject x="0" y="0" width="${W}" height="${H}"><div xmlns="http://www.w3.org/1999/xhtml" style="width:${W}px;height:${H}px;background:${bg}">${xml}</div></foreignObject></svg>`;
  const img = new Image(); img.decoding = 'async';
  await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error('svg')); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
  const ww = Math.min(w || 1280, W), o = document.createElement('canvas'); o.width = ww; o.height = Math.round(ww * H / W);
  const g = o.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, o.width, o.height); g.drawImage(img, 0, 0, o.width, o.height);
  return jpeg(o);
}
async function takeShot() {
  const eng = C().engine;
  try { if (eng && eng.inMatch && typeof eng.snapshot === 'function') { const u = eng.snapshot(1280); if (u) return u; } } catch { /* the menu below */ }
  try { return await menuShot(1280); } catch { return null; }
}

/* ---------- the form ---------- */
let overlay = null;
const draft = { cat: 'other', text: '', steps: '', want: false, shot: null, shotBusy: false, shotErr: false, status: null, sending: false, done: null };
let fText = null, fSteps = null;
function mkFields() {
  if (fText) return;
  fText = h('textarea', { rows: '5', maxlength: '2000', 'data-fid': 'bug:text', id: 'fzbug-text', autocomplete: 'off', spellcheck: 'true' });
  fSteps = h('textarea', { rows: '2', maxlength: '1000', 'data-fid': 'bug:steps', id: 'fzbug-steps', autocomplete: 'off', spellcheck: 'true' });
  fText.addEventListener('input', () => { draft.text = fText.value; count(); });
  fSteps.addEventListener('input', () => { draft.steps = fSteps.value; });
}
const countEl = h('div', { class: 'fzbug-count', 'aria-live': 'off' });
function count() { const n = draft.text.trim().length; countEl.textContent = `${draft.text.length} / 2000`; countEl.classList.toggle('is-bad', n > 0 && n < 10); }

function render() {
  if (!overlay) return;
  mkFields(); style();
  const active = document.activeElement && overlay.contains(document.activeElement) ? document.activeElement : null, fid = active && active.getAttribute('data-fid'), sel = active && 'selectionStart' in active ? [active.selectionStart, active.selectionEnd] : null;
  const box = overlay.querySelector('.fzbug-box'); box.textContent = '';
  fText.placeholder = L('descPh'); fSteps.placeholder = L('stepsPh'); fText.value = draft.text; fSteps.value = draft.steps; count();
  const x = h('button', { type: 'button', class: 'fzbug-x', 'aria-label': L('close'), title: L('close'), 'data-fid': 'bug:close', text: '×', onclick: close });
  if (draft.done) {
    const d = draft.done;
    box.append(x, h('h2', { id: 'fzbug-h', text: L('title') }), h('div', { class: 'fzbug-thanks', 'data-fid': 'bug:thanks', role: 'status' }, h('b', { text: L('thanks', { n: d.no }) }), h('span', { text: d.tied ? L('thanksAcct') : (d.wasIn ? L('notTied') : L('thanksGuest')) }),
      h('div', { class: 'fzbug-row' }, h('button', { type: 'button', class: 'fzbug-b is-pri', 'data-fid': 'bug:done', text: L('close'), onclick: close }))));
    setTimeout(() => { const b = box.querySelector('[data-fid="bug:done"]'); if (b) b.focus(); }, 0);
    return;
  }
  const acc = readAccount(), signed = !!acc.tok && !!acc.pseudo, ctx = gather();
  const cat = h('select', { id: 'fzbug-cat', 'data-fid': 'bug:cat' }, CATS.map(c => h('option', { value: c, text: L('cat.' + c), selected: draft.cat === c })));
  cat.addEventListener('change', () => { draft.cat = cat.value; });
  const pic = draft.shot ? h('div', { class: 'fzbug-pic' }, h('img', { src: draft.shot, alt: L('shotAlt'), 'data-fid': 'bug:shot-img' }), h('small', { text: `${L('shotAlt')} · ${Math.round(draft.shot.length * 0.75 / 1024)} Ko` }),
    h('div', { class: 'fzbug-row' }, h('button', { type: 'button', class: 'fzbug-b', 'data-fid': 'bug:shot-remove', text: L('shotRemove'), onclick: () => { draft.want = false; draft.shot = null; draft.shotErr = false; render(); const c = overlay && overlay.querySelector('[data-fid="bug:shot"]'); if (c) c.focus(); } }))) : null;
  const chk = h('input', { type: 'checkbox', 'data-fid': 'bug:shot', id: 'fzbug-shot', ...(draft.want ? { checked: true } : null) });
  chk.checked = draft.want; chk.addEventListener('change', async () => {
    draft.want = chk.checked; draft.shotErr = false;
    if (!draft.want) { draft.shot = null; return render(); }
    draft.shotBusy = true; render(); const u = await takeShot(); draft.shotBusy = false;
    if (!draft.want) return;       // unchecked while it was being taken
    if (u) draft.shot = u; else { draft.want = false; draft.shotErr = true; }
    render(); const c = overlay && overlay.querySelector('[data-fid="bug:shot"]'); if (c) c.focus();
  });
  const mname = ctx.map ? tr('map.' + ctx.map, ctx.map) : '', moname = ctx.mode ? tr(MODE_KEY[ctx.mode], ctx.mode) : '';
  const row = (k, v, fid) => [h('dt', { text: L(k) }), h('dd', { 'data-fid': fid, text: v })];
  const errs = ctx.errors;
  const info = h('details', { open: true, 'data-fid': 'bug:context' }, h('summary', { text: L('ctxT') }), h('dl', null,
    row('cVersion', ctx.rel, 'bug:c-version'), row('cMatch', ctx.inMatch ? `${mname}${moname ? ' · ' + moname : ''}` : L('cNoMatch'), 'bug:c-match'),
    row('cScreen', `${ctx.vp.w} × ${ctx.vp.h} (${ctx.screen.replace('x', ' × ')}, ×${ctx.dpr})`, 'bug:c-screen'), row('cDevice', L('dev.' + ctx.device), 'bug:c-device'), row('cBrowser', ctx.browser, 'bug:c-browser'),
    row('cGfx', ctx.gfx ? tr('preset.' + ctx.gfx, ctx.gfx) : '—', 'bug:c-gfx'), row('cFps', measuring && ctx.fps === null ? L('cMeasure') : ctx.fps === null ? '—' : String(ctx.fps), 'bug:c-fps'),
    row('cPing', ctx.ping === null ? L('cNoPing') : ctx.ping + ' ms', 'bug:c-ping'), row('cLang', ctx.lang.toUpperCase(), 'bug:c-lang'),
    h('dt', { text: `${L('cErr')} (${errs.length})` }), h('dd', null, errs.length ? h('pre', { 'data-fid': 'bug:c-errors', text: errs.join('\n') }) : h('span', { 'data-fid': 'bug:c-errors', text: L('cNone') }))),
    h('p', { class: 'fzbug-note', text: L('ctxNote') }));
  const send = h('button', { type: 'button', class: 'fzbug-b is-pri', 'data-fid': 'bug:send', text: draft.sending ? L('sending') : L('send'), onclick: submit, ...(draft.sending ? { disabled: true } : null) });
  box.append(x, h('h2', { id: 'fzbug-h', text: L('title') }), h('p', { class: 'fzbug-warn', 'data-fid': 'bug:noperso', text: L('noPerso') }),
    h('div', null, h('label', { for: 'fzbug-cat', text: L('catLbl') }), cat),
    h('div', null, h('label', { for: 'fzbug-text', text: L('descLbl') }), fText, countEl),
    h('div', null, h('label', { for: 'fzbug-steps' }, L('stepsLbl') + ' ', h('small', { text: '(' + L('optional') + ')' })), fSteps),
    h('div', { class: 'fzbug-shot' }, h('label', { class: 'fzbug-chk', for: 'fzbug-shot' }, chk, L('shot') + ' (' + L('optional') + ')'), draft.shotBusy ? h('span', { class: 'fzbug-msg', role: 'status', text: L('shotWait') }) : null, draft.shotErr ? h('span', { class: 'fzbug-msg is-bad', role: 'alert', 'data-fid': 'bug:shot-err', text: L('shotFail') }) : null, pic),
    info,
    h('p', { class: 'fzbug-who', 'data-fid': 'bug:who', text: signed ? L('asAcct', { p: acc.pseudo }) : L('asGuest') }),
    draft.status ? h('div', { class: 'fzbug-msg ' + (draft.status.bad ? 'is-bad' : ''), role: draft.status.bad ? 'alert' : 'status', 'data-fid': 'bug:status', text: draft.status.text }) : null,
    h('div', { class: 'fzbug-row' }, send, h('button', { type: 'button', class: 'fzbug-b', 'data-fid': 'bug:cancel', text: L('cancel'), onclick: close })));
  if (fid) { const t = overlay.querySelector(`[data-fid="${fid}"]`); if (t) { try { t.focus({ preventScroll: true }); if (sel && 'setSelectionRange' in t) t.setSelectionRange(sel[0], sel[1]); } catch { /* focus is a nicety */ } } }
}

async function submit() {
  if (draft.sending || !overlay) return;
  const text = draft.text.trim();
  if (text.length < 10) { draft.status = { text: L('errShort'), bad: true }; render(); try { fText.focus(); } catch { /* ignore */ } return; }
  draft.sending = true; draft.status = null; render();
  const acc = readAccount(), ctx = gather(), body = { cat: draft.cat, text, ctx: { ...ctx } };
  if (draft.steps.trim()) body.steps = draft.steps.trim();
  if (draft.want && draft.shot) body.img = draft.shot;
  const base = httpBase(C().net && C().net.url) || location.origin;
  let r = null, j = null;
  try {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 20000);
    r = await fetch(base + '/api/bug', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(acc.tok ? { Authorization: 'Bearer ' + acc.tok } : null) }, body: JSON.stringify(body), credentials: 'omit', cache: 'no-store', signal: ctl.signal });
    clearTimeout(t); try { j = await r.json(); } catch { j = null; }
  } catch { r = null; }
  draft.sending = false;
  if (!overlay) return;
  if (r && r.status === 201 && j && j.no) {
    draft.done = { no: j.no, tied: typeof j.as === 'string', wasIn: !!acc.tok };
    draft.text = ''; draft.steps = ''; draft.want = false; draft.shot = null; draft.status = null; draft.cat = 'other';
  } else {
    const e = j && j.err, s = r ? r.status : 0;
    draft.status = { bad: true, text: !r ? L('errNet') : s === 429 ? L('errRate', { m: Math.max(1, Math.ceil(((j && j.retry) || 60) / 60)) }) : s === 404 || s === 405 ? L('errOff') : s === 507 ? L('errFull') : L('errOther', { e: e || 'http ' + s }) };
  }
  render();
}

let opener = null, keyOff = null, langOff = null;
function onKey(e) {
  if (!overlay || !(overlay.contains(e.target) || e.target === document.body || e.target === document.documentElement)) return;
  if (e.type === 'keydown' && e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close(); return; }
  if (e.type === 'keydown' && e.key === 'Tab') {
    const f = [...overlay.querySelectorAll('button,input,select,textarea,summary,[tabindex]:not([tabindex="-1"])')].filter(x => !x.disabled && x.offsetParent !== null);
    if (f.length) { const a = f[0], z = f[f.length - 1], cur = document.activeElement; if (!overlay.contains(cur)) { e.preventDefault(); a.focus(); } else if (e.shiftKey && cur === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && cur === z) { e.preventDefault(); a.focus(); } }
  }
  e.stopPropagation();       // typed keys stay in the form: the game never sees them
}
export function open(opts) {
  if (overlay) { const f = overlay.querySelector('textarea,button'); if (f) f.focus(); return; }
  style(); mkFields();
  opener = document.activeElement && document.activeElement !== document.body ? document.activeElement : null;
  try { if (document.pointerLockElement) document.exitPointerLock(); } catch { /* none */ }
  draft.status = null; draft.done = null; draft.sending = false; draft.shotBusy = false; draft.shotErr = false; if (opts && opts.cat && CATS.includes(opts.cat) && !draft.text) draft.cat = opts.cat;
  overlay = h('div', { id: 'fzbug', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'fzbug-h', 'data-fid': 'bug:form' }, h('div', { class: 'fzbug-box' }));
  document.body.append(overlay);
  for (const t of ['keydown', 'keyup', 'keypress']) window.addEventListener(t, onKey, true);
  keyOff = () => { for (const t of ['keydown', 'keyup', 'keypress']) window.removeEventListener(t, onKey, true); };
  try { const i = C().i18n; if (i && i.on) langOff = i.on('change', () => render()); } catch { langOff = null; }
  render();
  measureFps(() => { if (overlay && !draft.done) render(); });
  setTimeout(() => { try { if (overlay && !draft.done) fText.focus({ preventScroll: true }); } catch { /* focus is a nicety */ } }, 0);
}
export function close() {
  if (!overlay) return;
  if (keyOff) keyOff(); keyOff = null; if (typeof langOff === 'function') { try { langOff(); } catch { /* gone */ } } langOff = null;
  overlay.remove(); overlay = null; draft.done = null;
  try { if (opener && opener.isConnected) opener.focus(); } catch { /* focus is a nicety */ } opener = null;
}
export const isOpen = () => !!overlay;

/* ---------- « Mes signalements » in the account panel ---------- */
export async function mineSection(host, o) {
  try {
    const r = await o.sync.call('GET', '/api/bug/mine');
    if (r.status !== 200 || !r.j || !Array.isArray(r.j.items) || !r.j.items.length) { host.remove(); return; }
    style();
    const i = LANGS.indexOf(o.i18n && o.i18n.lang), li = i < 0 ? 0 : i, l = k => (TX[k] && (TX[k][li] || TX[k][0])) || k;
    const ul = h('ul', { class: 'fzbug-mine', 'data-fid': 'bug:mine' });
    for (const b of r.j.items.slice(0, 10)) {
      let d = ''; try { d = new Date(b.at).toLocaleDateString(LANGS[li], { day: 'numeric', month: 'short', year: 'numeric' }); } catch { d = ''; }
      ul.append(h('li', { class: 'is-' + b.status, 'data-fid': 'bug:mine:' + b.no }, h('b', null, `n°${b.no} · ${l('cat.' + b.cat)} · `, h('em', { text: l('st.' + b.status) }), ` · ${d}`), b.reply ? h('span', { text: l('replyLbl') + ' : ' + b.reply }) : null));
    }
    host.textContent = ''; host.append(h('h3', { text: l('mineT') }), ul);
  } catch { try { host.remove(); } catch { /* gone */ } }
}
export const label = () => L('title');
export { L as text };
