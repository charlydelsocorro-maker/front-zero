// FRONT ZÉRO — boot (CONTRACT.md "Boot"). Survives a missing or broken menu.js / modes.js:
// the engine falls back to a built-in FFA mode and this file to a bare screen ([en-ligne] 5/12: an error with « Recharger », never an offline match).
// URL flags: ?dev=1 exposes window.__fz, ?fallback=1 forces the built-in screen and mode.
import { createSettings } from './settings.js?v=rc10.21';
import { createI18n } from './i18n.js?v=rc10.21';
import { createProfile } from './profile.js?v=rc10.21';
import { createAudio } from './audio.js?v=rc10.21';
import { createNet } from './net.js?v=rc10.21';
import { MAPS } from './maps.js?v=rc10.21';
import { MODES } from './data.js?v=rc10.21';
import { createEngine } from './game.js?v=rc10.21';
import { makeT } from './engine-hud.js?v=rc10.21';
import * as DEV from './device-profile.js?v=rc10.21';       // [appareil] hardware profile

const params = new URLSearchParams(location.search), dev = params.has('dev'), forceFallback = params.has('fallback');
// [visites] audience of the site (site-visits.js -> visits-server.js, our own server only, no cookie, nothing stored): new or returning is read HERE,
// before the boot writes its settings and profile (the game's own keys, read only); net and engine are read later, once the module has loaded. A failure changes nothing.
{ let seen = null; try { seen = ['frontzero', 'frontzero.settings', 'frontzero.account', 'frontzero.gid', 'frontzero.dp', 'frontzero.pass'].some(k => localStorage.getItem(k) !== null); } catch { /* storage blocked: unknown */ } import('./site-visits.js?v=rc10.21').then(m => m.install({ seen, net: () => net, engine: () => engine })).catch(() => {}); }
const settings = createSettings(), i18n = createI18n(settings), profile = createProfile(), audio = createAudio();
let net = null; try { net = createNet(); } catch (e) { console.warn('[boot] net unavailable', e); }
const canvas = document.getElementById('c'), hudRoot = document.getElementById('hud'), menuRoot = document.getElementById('menu');
const engine = createEngine({ canvas, hudRoot, settings, i18n, profile, audio });
globalThis.FZBugCtx = { net, i18n, settings, engine, profile }; import('./bug-collect.js?v=rc10.21').catch(() => {});       // [bugs] « Signaler un bug » (bug-report.js, on demand) reads this; bug-collect.js keeps the last console errors
// [appareil] first run (or after a graphics reset): settings that fit this machine; never over a choice the player made (device-profile.js)
try { DEV.applyStart(settings, engine); DEV.hookReset(settings, engine); } catch (e) { console.warn('[boot] device profile', e); }

// audio needs a user gesture; the deploy click also unlocks it through the engine
const unlock = () => { try { audio.unlock(); } catch { /* optional */ } removeEventListener('pointerdown', unlock, true); removeEventListener('keydown', unlock, true); };
addEventListener('pointerdown', unlock, true); addEventListener('keydown', unlock, true);

const onPlay = cfg => engine.startMatch(forceFallback ? { ...cfg, fallback: true } : cfg);

/* [en-ligne] Built-in screen when menu.js cannot load (or ?fallback=1): every match is online and goes through the menu, so no offline match
   any more: a clear message and « Recharger ». */
const FB = {       // fr, en, es, de, pt, it
  title: ['Le menu du jeu n’a pas pu se charger', 'The game menu could not load', 'No se pudo cargar el menú del juego', 'Das Spielmenü konnte nicht geladen werden', 'Não foi possível carregar o menu do jogo', 'Impossibile caricare il menu del gioco'],
  body: ['Recharge la page. Si cela continue, vide le cache du navigateur (Ctrl+F5).', 'Reload the page. If it keeps happening, clear the browser cache (Ctrl+F5).', 'Recarga la página. Si sigue pasando, vacía la caché del navegador (Ctrl+F5).', 'Lade die Seite neu. Wenn es weiter passiert, leere den Browser-Cache (Strg+F5).', 'Recarrega a página. Se continuar, limpa a cache do navegador (Ctrl+F5).', 'Ricarica la pagina. Se continua, svuota la cache del browser (Ctrl+F5).'],
  reload: ['Recharger', 'Reload', 'Recargar', 'Neu laden', 'Recarregar', 'Ricarica'],
};
function fallbackMenu(root) {
  const fb = k => { const i = ['fr', 'en', 'es', 'de', 'pt', 'it'].indexOf(i18n.lang); return FB[k][i < 0 ? 0 : i]; };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  function draw() {
    root.textContent = ''; const box = el('div', 'fb'), h = el('h1'); h.append('FRONT ', el('b', '', 'ZÉRO')); box.append(h);
    box.setAttribute('role', 'alert'); box.setAttribute('data-fid', 'fallback:error');
    box.append(el('p', '', fb('title')), el('p', '', fb('body')));
    const go = el('button', '', fb('reload')); go.type = 'button'; go.setAttribute('data-fid', 'fallback:reload'); go.addEventListener('click', () => location.reload()); box.append(go);
    root.append(box);
  }
  void makeT; void MAPS; void onPlay;
  const api = { show() { root.hidden = false; draw(); }, hide() { root.hidden = true; }, showEnd() { api.show(); }, destroy() { root.textContent = ''; } };
  engine.on('matchStart', () => api.hide()); engine.on('matchEnd', r => api.showEnd(r));
  api.show(); return api;
}

try { const qp = await import('./maps-pierrevive.js?v=rc10.21'); qp.install(await import('./maps.js?v=rc10.21')); } catch (e) { console.warn('[boot] maps-pierrevive', e); } /* [pierrevive] it takes Roquesèche's place in the menu */ try { const q = await import('./maps-relief.js?v=rc10.21'); q.install(await import('./maps.js?v=rc10.21'), false); } catch (e) { console.warn('[boot] maps-relief', e); } /* [pierrevive] Roquesèche: retired from the menu, still built for an old room or link */ try { const q2 = await import('./maps-mine.js?v=rc10.21'); q2.install(await import('./maps.js?v=rc10.21')); } catch (e) { console.warn('[boot] maps-mine', e); } try { const qc = await import('./maps-cite.js?v=rc10.21'); qc.install(await import('./maps.js?v=rc10.21')); } catch (e) { console.warn('[boot] maps-cite', e); } try { const qm = await import('./maps-marais.js?v=rc10.21'); qm.install(await import('./maps.js?v=rc10.21')); } catch (e) { console.warn('[boot] maps-marais', e); } try { const qb = await import('./maps-barrage.js?v=rc10.21'); qb.install(await import('./maps.js?v=rc10.21')); } catch (e) { console.warn('[boot] maps-barrage', e); }
try { const qa = await import('./maps-ambre.js?v=rc10.21'); qa.install(await import('./maps.js?v=rc10.21'), { engine, settings }, false); } catch (e) { console.warn('[boot] maps-ambre', e); } /* [ambre] oasis map + its living air (map-ambre-air.js; film preset: ?film=1). [ambre-admin] not listed (false): only the admin map inspector shows it until the owner validates it */
let menu = null;
if (!forceFallback) {
  try {
    const m = await import('./menu.js?v=rc10.21');
    menu = m.createMenu(menuRoot, { settings, i18n, profile, net, audio, engine, MAPS, MODES, onPlay });
  } catch (e) { console.warn('[boot] menu.js unavailable, using the built-in start screen:', e && e.message); menuRoot.textContent = ''; menu = null; }
}
if (!menu) menu = fallbackMenu(menuRoot);
try { DEV.softwareNotice({ menuRoot, i18n }); } catch { /* optional */ }       // [appareil] software rendering: one closable message
// safety nets: the pause menu's "quit" must bring the menu back, and a started match must hide it
engine.on('quit', () => { try { menu.show(); } catch (e) { console.error('[boot] menu.show', e); } });
engine.on('matchStart', () => { try { menu.hide(); } catch { /* the menu hides itself */ } });

if (dev) window.__fz = { engine, menu, settings, profile, net, i18n, audio, MAPS, MODES };
// [eclats] dev only (?dev=1): __fz.grantEclats(1500) adds test Éclats to the LOCAL balance. The real wallet will be server-side; there is no such call in a normal session.
if (dev) window.__fz.grantEclats = n => profile.awardEclats(n, 'dev');
// [eclats] dev only (?dev=1): __fz.devFrontPlus() starts a FRONT+ month on the LOCAL profile (500 Éclats at once, then 40 per day to claim on the packs screen), since buying is disabled.
// __fz.devBuyPack('p1100') simulates a pack purchase (credits the quoted total, records the history so the first-top-up doubling ends). Neither exists in a normal session.
if (dev) import('./eclats-offers.js?v=rc10.21').then(o => { window.__fz.devFrontPlus = () => o.activatePlus(profile); window.__fz.devBuyPack = id => o.applyPurchase(profile, id); window.__fz.eclatsOffers = o; }).catch(e => console.warn('[eclats] offers', e));
// motion layers (menus, HUD, world life): purely visual, loaded after the menu so they never delay it; a failure leaves the game as it was
// ON by default since 24/11 (exclusive GPU: load +0.2 %, CPU x4 +1.4 %, no task over 250 ms from these layers; see the dev notes). ?motion=0 turns them off.
if (params.get('motion') !== '0') for (const f of ['./ui-motion.js?v=rc10.21', './hud-motion.js?v=rc10.21', './engine-ambient.js?v=rc10.21']) import(f).then(m => m.install({ engine, settings, i18n, profile, menuRoot, hudRoot })).catch(e => console.warn('[motion]', f, e));
import('./net-hud.js?v=rc10.21').then(m => m.install({ net, engine, settings, hudRoot })).catch(e => console.warn('[boot] network indicator unavailable', e));
import('./bug-pos.js?v=rc10.21').then(m => m.install({ engine, settings, hudRoot })).catch(e => console.warn('[boot] bug position line unavailable', e));       // [bugpos] map, x y z and heading above the FPS counter (F9), for bug screenshots
// modern in-match HUD (compass, round minimap, restyle): wraps the HUD's own methods; ?hud=classic or a failure keeps the classic HUD (the dev notes)
if (params.get('hud') !== 'classic') import('./hud-theme.js?v=rc10.21').then(m => m.install({ engine, settings, i18n, hudRoot })).catch(e => console.warn('[boot] hud theme unavailable', e));
// menus v2 (the HUD v2 panel language on the menus, lobby, end screens, settings, shop and pass chrome): style only; ?ui=v1 skips it (the dev notes)
if (params.get('ui') !== 'v1') import('./ui-theme.js?v=rc10.21').then(m => m.install({ engine, settings, i18n, profile, menuRoot })).catch(e => console.warn('[boot] menu theme unavailable', e));
// End-of-match flow (results, map vote, next match). If it fails to load, this client simply does not announce it and keeps the old end screen.
import('./match-flow.js?v=rc10.21').then(f => { const flow = f.installMatchFlow({ net, engine, menu, i18n, profile, audio, MAPS }); if (dev && window.__fz) window.__fz.flow = flow; }).catch(e => console.warn('[boot] match-flow unavailable', e));
// Public rooms, quick play, server wake-up and online bots (online-ui.js, bots-sim.js). If it fails to load, the menu keeps private rooms by code.
import('./online-ui.js?v=rc10.21').then(o => { const ol = o.install({ net, engine, menu, i18n }); if (dev && window.__fz) window.__fz.online = ol; }).catch(e => console.warn('[boot] public rooms unavailable', e));
// Zone Duo / Trio / Quatuor (zone-squads.js): tells the server this client knows squads. Without it, squad rooms refuse this client; plain Zone is unchanged.
import('./zone-squads.js?v=rc10.21').then(q => q.install({ net })).catch(e => console.warn('[boot] zone squads unavailable', e));
// Season pass (pass.js): engine events only, nothing per frame. If it fails to load, the menu tab does nothing and matches are unchanged.
import('./pass.js?v=rc10.21').then(p => { const pass = p.install({ engine, profile, i18n, net, audio, menu }); if (dev && window.__fz) window.__fz.pass = pass; }).catch(e => console.warn('[boot] season pass unavailable', e));
// Hover zoom (hover-zoom.js): the menus' cards grow a little under the mouse. One stylesheet; if it fails to load, nothing else changes.
import('./hover-zoom.js?v=rc10.21').catch(e => console.warn('[boot] hover zoom unavailable', e && e.message));
// Living front (front-ui.js): home band, war room, side choice, contribution after online matches. If it fails to load, nothing else changes.
import('./front-ui.js?v=rc10.21').then(f => { const front = f.install({ net, engine, menu, i18n, profile, settings, menuRoot, MAPS }); if (dev && window.__fz) window.__fz.front = front; }).catch(e => console.warn('[boot] living front unavailable', e));
// Player accounts (account-ui.js: « Continuer avec Google », profile sync, legal links). Guest: no network, no Google script. If it fails to load, guest play is unchanged.
import('./account-ui.js?v=rc10.21').then(a => { const acc = a.install({ net, engine, menu, i18n, profile, menuRoot }); if (dev && window.__fz) window.__fz.account = acc;
  // Account status (account-status.js): suspended-account notice, and the ADMIN entry (admin-ui.js) only when the server's /api/me says admin. If it fails to load, nothing else changes.
  import('./account-status.js?v=rc10.21').then(s => { const st = s.install({ acc, net, i18n, menuRoot, profile }); if (dev && window.__fz) window.__fz.accountStatus = st; }).catch(e => console.warn('[boot] account status unavailable', e));
  // [front-plus] FRONT+ (plus-ui.js): the monthly camos, the « FRONT+ » badge next to the names, the daily claim on the home hub, globalThis.FZPlus. If it fails to load, nothing else changes.
  import('./plus-ui.js?v=rc10.21').then(m => { const pl = m.install({ acc, engine, i18n, menuRoot }); if (dev && window.__fz) window.__fz.plus = pl; }).catch(e => console.warn('[boot] FRONT+ unavailable', e));
}).catch(e => console.warn('[boot] accounts unavailable', e));
// Best moment (replay-rec.js): 20 Hz record of the match, the best moment's card on the end screens, replay and video on demand. If it fails to load, matches and end screens are unchanged.
import('./replay-rec.js?v=rc10.21').then(r => { const rp = r.install({ engine, settings, i18n, profile, audio, menu, net, MAPS }); if (dev && window.__fz) window.__fz.replay = rp; }).catch(e => console.warn('[boot] best moment unavailable', e));
// Phones, tablets and gamepads (input-hub.js: touch controls, controller, phone menus, Mobile preset). If it fails to load, mouse and keyboard are unchanged.
import('./input-hub.js?v=rc10.21').then(m => { const inp = m.install({ engine, settings, i18n, profile, menu, menuRoot, hudRoot }); if (dev && window.__fz) window.__fz.input = inp; }).catch(e => console.warn('[boot] touch and gamepad input unavailable', e));

/* ---------- failure surface: a broken match, a lost WebGL context or a dead screen always ends on a visible panel ---------- */
const FT = {       // fr, en, es, de, pt, it
  errTitle: ['Le jeu a rencontré une erreur', 'The game hit an error', 'El juego ha encontrado un error', 'Im Spiel ist ein Fehler aufgetreten', 'O jogo encontrou um erro', 'Il gioco ha riscontrato un errore'],
  errBody: ['La partie n’a pas pu continuer. Reviens au menu et relance ; si cela se reproduit, recharge la page.', 'The match could not continue. Go back to the menu and try again; if it happens again, reload the page.', 'La partida no pudo continuar. Vuelve al menú e inténtalo de nuevo; si se repite, recarga la página.', 'Das Spiel konnte nicht fortgesetzt werden. Kehre zum Menü zurück und versuche es erneut; lade sonst die Seite neu.', 'A partida não pôde continuar. Volta ao menu e tenta de novo; se voltar a acontecer, recarrega a página.', 'La partita non è potuta continuare. Torna al menu e riprova; se succede ancora, ricarica la pagina.'],
  slow: ['Le chargement de la carte ne répond plus.', 'The map stopped loading.', 'La carga del mapa ha dejado de responder.', 'Das Laden der Karte reagiert nicht mehr.', 'O carregamento do mapa deixou de responder.', 'Il caricamento della mappa non risponde più.'],
  ctxTitle: ['Affichage interrompu', 'Display interrupted', 'Pantalla interrumpida', 'Anzeige unterbrochen', 'Imagem interrompida', 'Visualizzazione interrotta'],
  ctxBody: ['La carte graphique a cessé de répondre (contexte WebGL perdu), le plus souvent par manque de mémoire vidéo ou après un redémarrage du pilote. Recharge la page pour reprendre. Sur une machine modeste, choisis le préréglage graphique « Bas » dans Paramètres.', 'The graphics card stopped responding (WebGL context lost), usually because it ran out of video memory or its driver restarted. Reload the page to continue. On a modest machine, pick the “Low” graphics preset in Settings.', 'La tarjeta gráfica ha dejado de responder (contexto WebGL perdido), normalmente por falta de memoria de vídeo o porque su controlador se ha reiniciado. Recarga la página para continuar. En un equipo modesto, elige el ajuste gráfico «Bajo» en Ajustes.', 'Die Grafikkarte reagiert nicht mehr (WebGL-Kontext verloren), meist wegen zu wenig Grafikspeicher oder eines Treiberneustarts. Lade die Seite neu, um weiterzuspielen. Auf schwächeren Rechnern hilft die Grafikvoreinstellung „Niedrig“ in den Einstellungen.', 'A placa gráfica deixou de responder (contexto WebGL perdido), normalmente por falta de memória de vídeo ou porque o controlador reiniciou. Recarrega a página para continuar. Numa máquina modesta, escolhe a predefinição gráfica «Baixo» nas Definições.', 'La scheda grafica ha smesso di rispondere (contesto WebGL perso), di solito per mancanza di memoria video o per il riavvio del driver. Ricarica la pagina per continuare. Su un computer modesto scegli il preset grafico «Basso» nelle Impostazioni.'],
  ctxBack: ['L’affichage est revenu, mais des textures peuvent manquer. Recharge la page pour tout rétablir, ou continue ainsi.', 'The display is back, but some textures may be missing. Reload the page to restore everything, or carry on as is.', 'La imagen ha vuelto, pero pueden faltar texturas. Recarga la página para restaurarlo todo o continúa así.', 'Die Anzeige ist zurück, aber es können Texturen fehlen. Lade die Seite neu, um alles wiederherzustellen, oder spiele so weiter.', 'A imagem voltou, mas podem faltar texturas. Recarrega a página para repor tudo ou continua assim.', 'L’immagine è tornata, ma possono mancare delle texture. Ricarica la pagina per ripristinare tutto oppure continua così.'],
  reload: ['Recharger la page', 'Reload the page', 'Recargar la página', 'Seite neu laden', 'Recarregar a página', 'Ricarica la pagina'],
  menu: ['Retour au menu', 'Back to menu', 'Volver al menú', 'Zurück zum Menü', 'Voltar ao menu', 'Torna al menu'],
  cont: ['Continuer', 'Continue', 'Continuar', 'Weiter', 'Continuar', 'Continua'],
};
const ft = k => { const i = ['fr', 'en', 'es', 'de', 'pt', 'it'].indexOf(i18n.lang); return FT[k][i < 0 ? 0 : i]; };
let panel = null, panelKind = '';
function closePanel() { if (panel) { panel.remove(); panel = null; panelKind = ''; } }
function showPanel(kind, title, body, detail, buttons) {
  closePanel(); panelKind = kind;
  const mk = (tag, css, text) => { const e = document.createElement(tag); e.style.cssText = css; if (text) e.textContent = text; return e; };
  panel = mk('div', 'position:fixed;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(8,9,6,.93);color:#d8c9a3;font-family:"Barlow Condensed","Arial Narrow",Arial,sans-serif');
  panel.id = 'fz-fatal'; panel.setAttribute('role', 'alertdialog'); panel.setAttribute('aria-modal', 'true');
  const box = mk('div', 'max-width:620px;width:100%;border:1px solid rgba(201,185,143,.3);border-left:4px solid #e0492f;background:#14170f;padding:22px 24px;display:grid;gap:14px');
  box.append(mk('h2', 'margin:0;font-size:30px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:#f4ecd8', title), mk('p', 'margin:0;font-size:20px;line-height:1.3', body));
  if (detail) box.append(mk('p', 'margin:0;font:13px/1.35 ui-monospace,Consolas,monospace;color:#8d8a76;overflow-wrap:anywhere;max-height:5.4em;overflow:hidden', String(detail).slice(0, 300)));
  const row = mk('div', 'display:flex;flex-wrap:wrap;gap:10px');
  buttons.forEach(([label, fn], i) => { const b = mk('button', 'font:inherit;font-size:20px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;padding:10px 22px;cursor:pointer;border:1px solid ' + (i ? 'rgba(201,185,143,.4)' : '#e8a628') + ';background:' + (i ? 'transparent' : '#e8a628') + ';color:' + (i ? '#d8c9a3' : '#181407'), label); b.type = 'button'; b.addEventListener('click', fn); row.append(b); });
  box.append(row); panel.append(box); document.body.append(panel);
  try { if (document.pointerLockElement) document.exitPointerLock(); row.firstChild.focus(); } catch { /* focus is a nicety */ }
}
const reloadPage = () => location.reload();
const backToMenu = () => { closePanel(); try { engine.quit(); } catch (e) { console.error('[boot] quit', e); } try { menu.show('play'); } catch (e) { console.error('[boot] menu.show', e); } };
engine.on('fatal', f => showPanel('error', ft('errTitle'), ft('errBody'), f && f.message, [[ft('menu'), backToMenu], [ft('reload'), reloadPage]]));
engine.on('contextLost', () => showPanel('ctx', ft('ctxTitle'), ft('ctxBody'), '', [[ft('reload'), reloadPage], [ft('menu'), backToMenu]]));
// the engine rebuilds the GPU side behind its loading screen when the context comes back: the panel only covers the time without a picture
engine.on('contextRestored', () => { if (panelKind === 'ctx') closePanel(); });
// Watchdogs: a load that never finishes (sooner when a script error was seen meanwhile) and a screen with neither match, menu nor panel.
let loadSince = 0, loadErr = '', deadFor = 0;
const noteError = m => { if (engine.loading) loadErr = String(m || '').slice(0, 300); };
addEventListener('error', e => noteError(e && (e.message || (e.error && e.error.message))));
addEventListener('unhandledrejection', e => noteError(e && e.reason && (e.reason.message || e.reason)));
setInterval(() => {
  const now = performance.now();
  if (engine.loading) { if (!loadSince) { loadSince = now; loadErr = ''; } else if (now - loadSince > (loadErr ? 20000 : 90000)) { loadSince = 0; engine.abort(ft('slow') + (loadErr ? ' ' + loadErr : '')); } } else loadSince = 0;
  const menuShown = !menuRoot.hidden && menuRoot.style.display !== 'none' && menuRoot.childElementCount > 0;
  if (!engine.running && !engine.loading && !menuShown && !panel) { if (++deadFor >= 3) { deadFor = 0; console.warn('[boot] nothing on screen: back to the menu'); try { menu.show('play'); } catch (e) { showPanel('error', ft('errTitle'), ft('errBody'), e && e.message, [[ft('reload'), reloadPage]]); } } } else deadFor = 0;
}, 1000);
/* ---------- loading screen: markup and style in next.html, progress from the engine's 'loading' event ---------- */
{
  const LD = {       // fr, en, es, de, pt, it
    init: ['Préparation', 'Getting ready', 'Preparación', 'Vorbereitung', 'Preparação', 'Preparazione'],
    map: ['Construction du terrain', 'Building the terrain', 'Construyendo el terreno', 'Gelände wird aufgebaut', 'A construir o terreno', 'Costruzione del terreno'],
    textures: ['Peinture des textures', 'Painting textures', 'Pintando texturas', 'Texturen werden gemalt', 'A pintar texturas', 'Pittura delle texture'],
    nav: ['Calcul des itinéraires', 'Plotting routes', 'Calculando rutas', 'Routen werden berechnet', 'A calcular rotas', 'Calcolo dei percorsi'],
    units: ['Déploiement des unités', 'Deploying units', 'Desplegando unidades', 'Einheiten rücken aus', 'A destacar unidades', 'Schieramento delle unità'],
    audio: ['Réglage du son', 'Tuning the sound', 'Ajustando el sonido', 'Ton wird eingestellt', 'A afinar o som', 'Regolazione dell’audio'],
    shaders: ['Préparation des graphismes', 'Preparing the graphics', 'Preparando los gráficos', 'Grafik wird vorbereitet', 'A preparar os gráficos', 'Preparazione della grafica'],
    final: ['Derniers préparatifs', 'Final checks', 'Últimos preparativos', 'Letzte Vorbereitungen', 'Últimos preparativos', 'Ultimi preparativi'],
    tipk: ['Conseil', 'Tip', 'Consejo', 'Tipp', 'Dica', 'Consiglio'],
    tips: [
      ['Conseil : appuie sur F11 ou passe en plein écran pour une meilleure immersion.', 'Tip: press F11 or go full screen for better immersion.', 'Consejo: pulsa F11 o pasa a pantalla completa para una mejor inmersión.', 'Tipp: Drücke F11 oder wechsle in den Vollbildmodus für mehr Immersion.', 'Dica: carrega em F11 ou passa para ecrã inteiro para uma melhor imersão.', 'Consiglio: premi F11 o passa a schermo intero per una migliore immersione.', 'fs'],       // [plein-ecran] desktop and not in full screen only (see tipList)
      ['Glisse en pleine course pour franchir un espace découvert.', 'Slide while running to cross open ground.', 'Deslízate en carrera para cruzar campo abierto.', 'Rutsche im Lauf, um offenes Gelände zu überqueren.', 'Desliza em corrida para atravessar terreno aberto.', 'Scivola in corsa per attraversare il terreno scoperto.'],
      ['Vise la tête : les dégâts sont nettement plus élevés.', 'Aim for the head: the damage is much higher.', 'Apunta a la cabeza: el daño es mucho mayor.', 'Ziele auf den Kopf: Der Schaden ist deutlich höher.', 'Aponta à cabeça: o dano é muito maior.', 'Mira alla testa: il danno è molto più alto.'],
      ['Recharge à couvert, jamais au milieu d’une rue.', 'Reload behind cover, never in the middle of a street.', 'Recarga a cubierto, nunca en medio de la calle.', 'Lade in Deckung nach, nie mitten auf der Straße.', 'Recarrega em cobertura, nunca no meio da rua.', 'Ricarica al coperto, mai in mezzo alla strada.'],
      ['Les étages et les passerelles offrent de longues lignes de tir.', 'Upper floors and walkways give long lines of fire.', 'Los pisos altos y las pasarelas ofrecen largas líneas de tiro.', 'Obergeschosse und Stege bieten lange Schusslinien.', 'Os pisos superiores e os passadiços dão longas linhas de tiro.', 'I piani alti e le passerelle offrono lunghe linee di tiro.'],
      ['Accroupi, ton tir est plus précis.', 'Crouching makes your fire more accurate.', 'Agachado, tu disparo es más preciso.', 'In der Hocke schießt du genauer.', 'Agachado, o teu tiro é mais preciso.', 'Accovacciato, il tuo fuoco è più preciso.'],
      ['Le premier chargement d’une carte prépare les graphismes ; les suivants sont plus rapides.', 'The first load of a map prepares the graphics; later ones are faster.', 'La primera carga de un mapa prepara los gráficos; las siguientes son más rápidas.', 'Das erste Laden einer Karte bereitet die Grafik vor; danach geht es schneller.', 'O primeiro carregamento de um mapa prepara os gráficos; os seguintes são mais rápidos.', 'Il primo caricamento di una mappa prepara la grafica; i successivi sono più rapidi.'],
    ],
  };
  const MODE_KEY = { ffa: 'mode.deathmatch', tdm: 'mode.teams', dom: 'mode.domination', bomb: 'mode.bomb', sabotage: 'mode.sabotage', zombie: 'mode.zombies' };       // [sabotage]
  const root = document.getElementById('loading'), part = {};
  if (root) for (const e of root.querySelectorAll('[data-l]')) part[e.dataset.l] = e;
  const li = () => { const i = ['fr', 'en', 'es', 'de', 'pt', 'it'].indexOf(i18n.lang); return i < 0 ? 0 : i; };
  const tr = (key, fallback) => { const v = key ? i18n.t(key) : ''; return v && v !== key ? v : fallback; };
  const put = (e, s) => { if (e && e.textContent !== s) e.textContent = s; };
  let shown = false, pct = -1, phase = '', tipI = Math.floor(Math.random() * LD.tips.length), tipTimer = 0, hideTimer = 0;
  const tipList = () => { let desk = true; try { desk = !(matchMedia('(pointer:coarse)').matches || matchMedia('(hover:none)').matches || innerWidth <= 900 || document.fullscreenElement || matchMedia('(display-mode: fullscreen)').matches); } catch { /* keep */ } return desk ? LD.tips : LD.tips.filter(t => t[6] !== 'fs'); };       // [plein-ecran]
  const tip = () => { const l = tipList(); put(part.tipk, LD.tipk[li()]); put(part.tip, l[tipI % l.length][li()]); };
  function hide(fade) {
    if (!shown) return; shown = false; clearInterval(tipTimer); clearTimeout(hideTimer);
    if (!fade) { root.hidden = true; root.classList.remove('out'); return; }
    root.classList.add('out'); hideTimer = setTimeout(() => { root.hidden = true; root.classList.remove('out'); }, 300);
  }
  if (root && part.fill) {
    engine.on('loading', e => {
      if (!e || !e.active) { if (e && e.done) part.fill.style.transform = 'scaleX(1)'; hide(!!(e && e.done)); return; }
      if (!shown) {
        shown = true; pct = -1; phase = ''; clearTimeout(hideTimer); root.classList.remove('out');
        part.fill.style.transition = 'none'; part.fill.style.transform = 'scaleX(0)'; void part.fill.offsetWidth; part.fill.style.transition = '';
        const m = MAPS.find(x => x.id === e.map), md = MODES.find(x => x.id === e.mode);
        put(part.map, tr('map.' + e.map, m ? m.name : String(e.map || ''))); put(part.mode, tr(MODE_KEY[e.mode], md ? md.name : ''));
        tipI++; tip(); tipTimer = setInterval(() => { tipI++; tip(); }, 4500);
        root.hidden = false;
      }
      const p = Math.round(Math.max(0, Math.min(1, e.progress || 0)) * 100);
      if (p !== pct) { pct = p; part.fill.style.transform = 'scaleX(' + p / 100 + ')'; put(part.pct, p + ' %'); if (part.bar) part.bar.setAttribute('aria-valuenow', String(p)); }
      if (e.phase !== phase) { phase = e.phase; put(part.phase, (LD[phase] || LD.init)[li()]); }
    });
    for (const ev of ['fatal', 'matchEnd', 'quit']) engine.on(ev, () => hide(false));
  }
}
window.__fzBooted = true;
{ const bf = document.getElementById('fz-boot-fail'); if (bf) bf.remove(); }       // a slow start that made it after all
