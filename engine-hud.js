// FRONT ZÉRO — engine helper: in-match HUD. Markup is injected into the hud root; styles live in next.html.
// Every DOM write is cached: nothing is touched when the value did not change.
import * as THREE from 'three';
import { scopeReticle } from './attachments-optics.js?v=rc10.18';       // [attach2] reticles of the x3 and x6 optics on the scope overlay

/* Strings missing from i18n.js (fr, en, es, de, pt, it). */
const L = {
  settings: ['PARAMÈTRES', 'SETTINGS', 'AJUSTES', 'EINSTELLUNGEN', 'DEFINIÇÕES', 'IMPOSTAZIONI'],
  back: ['RETOUR', 'BACK', 'VOLVER', 'ZURÜCK', 'VOLTAR', 'INDIETRO'],
  loading: ['CHARGEMENT DE LA CARTE…', 'LOADING MAP…', 'CARGANDO MAPA…', 'KARTE WIRD GELADEN…', 'A CARREGAR O MAPA…', 'CARICAMENTO MAPPA…'],
  spectating: ['SPECTATEUR · {name}', 'SPECTATING · {name}', 'ESPECTADOR · {name}', 'ZUSCHAUER · {name}', 'ESPECTADOR · {name}', 'SPETTATORE · {name}'],
  specNext: ['Tir : joueur suivant', 'Fire: next player', 'Disparo: siguiente jugador', 'Feuer: nächster Spieler', 'Disparo: jogador seguinte', 'Fuoco: giocatore successivo'],
  dead: ['ÉLIMINÉ', 'ELIMINATED', 'ELIMINADO', 'AUSGESCHALTET', 'ELIMINADO', 'ELIMINATO'],
  waiting: ['En attente de la prochaine manche…', 'Waiting for the next round…', 'Esperando la siguiente ronda…', 'Warten auf die nächste Runde…', 'A aguardar a próxima ronda…', 'In attesa del prossimo round…'],
  player: ['Joueur', 'Player', 'Jugador', 'Spieler', 'Jogador', 'Giocatore'],
  kills: ['Élim.', 'Kills', 'Bajas', 'Kills', 'Abates', 'Uccisioni'],
  deaths: ['Morts', 'Deaths', 'Muertes', 'Tode', 'Mortes', 'Morti'],
  muted: ['SON COUPÉ', 'SOUND OFF', 'SONIDO APAGADO', 'TON AUS', 'SOM DESLIGADO', 'AUDIO DISATTIVATO'],
  unmuted: ['SON ACTIVÉ', 'SOUND ON', 'SONIDO ACTIVADO', 'TON AN', 'SOM LIGADO', 'AUDIO ATTIVO'],
  noLock: ['Verrouillage impossible ici : flèches ou bords de l’écran pour tourner.', 'Pointer lock unavailable here: use the arrow keys or screen edges to turn.', 'Bloqueo imposible aquí: usa las flechas o los bordes de la pantalla para girar.', 'Mauszeiger kann hier nicht gesperrt werden: Pfeiltasten oder Bildschirmränder zum Drehen.', 'Bloqueio impossível aqui: usa as setas ou as margens do ecrã para rodar.', 'Blocco impossibile qui: usa le frecce o i bordi dello schermo per ruotare.'],
  you: ['TOI', 'YOU', 'TÚ', 'DU', 'TU', 'TU'],
  start: ['DÉPLOYER', 'DEPLOY', 'DESPLEGAR', 'EINSATZ', 'DESTACAR', 'SCHIERA'],
  map: ['Carte', 'Map', 'Mapa', 'Karte', 'Mapa', 'Mappa'],
  eliminations: ['ÉLIMINATIONS', 'KILLS', 'BAJAS', 'KILLS', 'ABATES', 'UCCISIONI'],
  killReward: ['Élimination', 'Kill', 'Baja', 'Kill', 'Abate', 'Uccisione'],
  headReward: ['Tir à la tête', 'Headshot', 'Tiro a la cabeza', 'Kopfschuss', 'Tiro na cabeça', 'Colpo alla testa'],
  bots: ['Adversaires', 'Opponents', 'Oponentes', 'Gegner', 'Adversários', 'Avversari'],
  again: ['REJOUER', 'PLAY AGAIN', 'JUGAR DE NUEVO', 'NOCHMAL', 'JOGAR DE NOVO', 'RIGIOCA'],
  torch: ['LAMPE', 'LIGHT', 'LINTERNA', 'LAMPE', 'LANTERNA', 'TORCIA'],
  noGear: ['Plus de grenade', 'No grenades left', 'Sin granadas', 'Keine Granaten mehr', 'Sem granadas', 'Granate esaurite'],
  noAmmo: ['Plus de munitions', 'Out of ammo', 'Sin munición', 'Keine Munition mehr', 'Sem munições', 'Munizioni esaurite'],
  // [admin-live] orders of an administrator (always written by the server)
  admPauseT: ['Partie en pause par un administrateur', 'Match paused by an administrator', 'Partida en pausa por un administrador', 'Spiel von einem Administrator pausiert', 'Partida em pausa por um administrador', 'Partita in pausa da un amministratore'],
  admPauseR: ['Motif : {r}', 'Reason: {r}', 'Motivo: {r}', 'Grund: {r}', 'Motivo: {r}', 'Motivo: {r}'],
  admPauseS: ['Tout est figé : la partie reprend dès que l’administrateur la relance.', 'Everything is frozen: the match resumes as soon as the administrator restarts it.', 'Todo está congelado: la partida se reanuda en cuanto el administrador la reinicie.', 'Alles ist eingefroren: Das Spiel geht weiter, sobald der Administrator es fortsetzt.', 'Tudo está parado: a partida recomeça assim que o administrador a retomar.', 'Tutto è fermo: la partita riprende appena l’amministratore la riavvia.'],
  admFrozenT: ['IMMOBILISÉ PAR UN ADMINISTRATEUR', 'FROZEN BY AN ADMINISTRATOR', 'INMOVILIZADO POR UN ADMINISTRADOR', 'VON EINEM ADMINISTRATOR EINGEFROREN', 'IMOBILIZADO POR UM ADMINISTRADOR', 'BLOCCATO DA UN AMMINISTRATORE'],
  admFrozenMsg: ['Un administrateur t’a immobilisé', 'An administrator froze you', 'Un administrador te ha inmovilizado', 'Ein Administrator hat dich eingefroren', 'Um administrador imobilizou-te', 'Un amministratore ti ha bloccato'],
  admKill: ['Éliminé par un administrateur', 'Eliminated by an administrator', 'Eliminado por un administrador', 'Von einem Administrator ausgeschaltet', 'Eliminado por um administrador', 'Eliminato da un amministratore'],
  admRespawn: ['Réapparition forcée par un administrateur', 'Respawned by an administrator', 'Reaparición forzada por un administrador', 'Von einem Administrator wiederbelebt', 'Reaparecimento forçado por um administrador', 'Rientro forzato da un amministratore'],
  admSpec: ['Un administrateur t’a passé en spectateur', 'An administrator moved you to the spectators', 'Un administrador te ha pasado a espectador', 'Ein Administrator hat dich zu den Zuschauern verschoben', 'Um administrador passou-te a espectador', 'Un amministratore ti ha spostato tra gli spettatori'],
  admTeam: ['Un administrateur t’a changé d’équipe', 'An administrator moved you to the other team', 'Un administrador te ha cambiado de equipo', 'Ein Administrator hat dein Team gewechselt', 'Um administrador mudou-te de equipa', 'Un amministratore ti ha cambiato squadra'],
  admMute: ['Chat coupé par un administrateur', 'Chat muted by an administrator', 'Chat silenciado por un administrador', 'Chat von einem Administrator stummgeschaltet', 'Chat silenciado por um administrador', 'Chat silenziata da un amministratore'],
  admUnmute: ['Chat rétabli', 'Chat restored', 'Chat restablecido', 'Chat wieder aktiv', 'Chat restabelecido', 'Chat ripristinata'],
  admTp: ['Téléporté par un administrateur', 'Teleported by an administrator', 'Teletransportado por un administrador', 'Von einem Administrator teleportiert', 'Teletransportado por um administrador', 'Teletrasportato da un amministratore'],
  admWait: ['En attente de l’administrateur', 'Waiting for the administrator', 'Esperando al administrador', 'Warten auf den Administrator', 'À espera do administrador', 'In attesa dell’amministratore'],
  admWatch: ['ADMIN · SPECTATEUR INVISIBLE', 'ADMIN · INVISIBLE SPECTATOR', 'ADMIN · ESPECTADOR INVISIBLE', 'ADMIN · UNSICHTBARER ZUSCHAUER', 'ADMIN · ESPECTADOR INVISÍVEL', 'ADMIN · SPETTATORE INVISIBILE'],
  admFree: ['Caméra libre', 'Free camera', 'Cámara libre', 'Freie Kamera', 'Câmara livre', 'Telecamera libera'],
  admKeys: ['Clic : suivant · Clic droit : précédent · F : caméra libre', 'Click: next · Right click: previous · F: free camera', 'Clic: siguiente · Clic derecho: anterior · F: cámara libre', 'Klick: nächster · Rechtsklick: vorheriger · F: freie Kamera', 'Clique: seguinte · Clique direito: anterior · F: câmara livre', 'Clic: successivo · Clic destro: precedente · F: telecamera libera'],
};
const ADM_CSS = `#hud [data-h="admp"]{position:absolute;inset:0;z-index:30;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(6,7,5,.62);pointer-events:auto;font-family:"Barlow Condensed","Arial Narrow",Arial,sans-serif}
#hud [data-h="admp"]>div{max-width:min(640px,100%);display:grid;gap:10px;padding:22px 26px;border:1px solid rgba(201,185,143,.3);border-left:5px solid #f0ae2e;background:linear-gradient(180deg,rgba(25,28,20,.96),rgba(14,16,10,.96));color:#d8c9a3;text-align:left;clip-path:polygon(0 0,100% 0,100% calc(100% - 14px),calc(100% - 14px) 100%,0 100%)}
#hud [data-h="admp"] b{display:flex;align-items:center;gap:12px;font-size:clamp(24px,3.4vw,36px);font-weight:800;letter-spacing:.06em;line-height:1.05;text-transform:uppercase;color:#f4ecd8}
#hud [data-h="admp"] b i{flex:none;width:.9em;height:.9em;border-left:.22em solid #f0ae2e;border-right:.22em solid #f0ae2e;box-sizing:border-box}
#hud [data-h="admp"] span{font-size:clamp(17px,2vw,21px);color:#ffcf7a;overflow-wrap:anywhere}#hud [data-h="admp"] small{font-size:clamp(15px,1.7vw,18px);color:#a5a18a}
#hud [data-h="admf"]{position:absolute;left:50%;top:22%;transform:translateX(-50%);padding:6px 16px;font:800 clamp(15px,1.9vw,20px) "Barlow Condensed","Arial Narrow",Arial,sans-serif;letter-spacing:.12em;color:#9fd2ff;background:rgba(10,20,30,.72);border:1px solid rgba(159,210,255,.55);pointer-events:none;white-space:nowrap}
#hud.fz-watch [data-h="vit"],#hud.fz-watch [data-h="wp"],#hud.fz-watch [data-h="cross"],#hud.fz-watch [data-h="earn"],#hud.fz-watch [data-h="vig"],#hud.fz-watch [data-h="hint"],#hud.fz-watch [data-h="dmg"],#hud.fz-watch [data-h="lock"]{display:none!important}
#hud.fz-watch [data-h="spec"]{color:#f0ae2e}
#hud [data-h="pause"].fz-admpause [data-h="ptitle"],#hud [data-h="pause"].fz-admpause [data-h="resume"]{display:none!important}
#hud [data-h="pause"].fz-admpause [data-h="pmain"]{overflow:auto;justify-content:safe center}
#hud [data-h="pmain"] [data-h="admp"]{position:static;inset:auto;z-index:auto;flex:none;width:min(640px,100%);padding:0;background:none}
#hud [data-h="pmain"] [data-h="admp"]>div{width:100%;box-sizing:border-box}
#hud [data-h="admw"]{display:flex;align-items:center;justify-content:center;gap:10px;min-width:min(280px,80vw);padding:10px 24px;box-sizing:border-box;font:700 18px/1.2 "Barlow Condensed","Arial Narrow",Arial,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#a5a18a;border:1px dashed rgba(201,185,143,.35);background:rgba(0,0,0,.25);cursor:default;user-select:none}
#hud [data-h="admw"] i{flex:none;width:9px;height:9px;border-radius:50%;background:#f0ae2e;animation:fz-admw 1.4s ease-in-out infinite}
@keyframes fz-admw{50%{opacity:.25}}
#hud.fz-watch [data-h="admp"]{inset:auto 0 auto 0;top:118px;background:none;pointer-events:none}
@media (max-height:500px){#hud [data-h="pmain"] [data-h="admp"]>div{padding:10px 14px;gap:4px}#hud [data-h="pmain"] [data-h="admp"] b{font-size:clamp(18px,4.2vh,24px)}#hud [data-h="pmain"] [data-h="admp"] span{font-size:16px}#hud [data-h="pmain"] [data-h="admp"] small{display:none}#hud [data-h="admw"]{padding:6px 18px;font-size:15px}}
#hud [data-h="pmain"] [data-h="bug"],html.fz2 #hud [data-h="pmain"] [data-h="bug"]{min-width:0;min-height:44px;padding:4px 14px;font-size:16px;font-weight:600;letter-spacing:.06em;color:#a5a18a;background:none;border:0;border-bottom:1px solid transparent;clip-path:none}
#hud [data-h="pmain"] [data-h="bug"]:hover,#hud [data-h="pmain"] [data-h="bug"]:focus-visible,html.fz2 #hud [data-h="pmain"] [data-h="bug"]:hover,html.fz2 #hud [data-h="pmain"] [data-h="bug"]:focus-visible{color:#f4ecd8;background:none;border-bottom-color:#f0ae2e}
@media (prefers-reduced-motion:reduce){#hud [data-h="admw"] i{animation:none}}`;
/* Safe areas (notch, Dynamic Island, home indicator; the page is viewport-fit=cover): --sai-* are env() with a 0 fallback (a test overrides them on <html>).
   Edge-anchored pieces are moved with the independent `translate` property, so no existing position rule has to change; centred and full-screen pieces stay put. */
const SAI_CSS = `:root{--sai-t:env(safe-area-inset-top,0px);--sai-r:env(safe-area-inset-right,0px);--sai-b:env(safe-area-inset-bottom,0px);--sai-l:env(safe-area-inset-left,0px)}
#hud .fzmm,#hud [data-h="map"],#hud [data-h="fps"],#hud [data-h="obj"]{translate:var(--sai-l) var(--sai-t)}
#hud [data-h="feed"],#hud [data-h="earn"]{translate:calc(-1 * var(--sai-r)) var(--sai-t)}
#hud [data-h="top"],#hud .fzc,#hud [data-h="hint"],#hud [data-h="spec"],#hud [data-h="admf"]{translate:calc((var(--sai-l) - var(--sai-r)) / 2) var(--sai-t)}
#hud [data-h="vit"]{translate:var(--sai-l) calc(-1 * var(--sai-b))}
#hud [data-h="board"]{max-width:calc(94vw - var(--sai-l) - var(--sai-r))}
#hud [data-h="wp"]{translate:calc(-1 * var(--sai-r)) calc(-1 * var(--sai-b))}
html.fzin-touch #hud [data-h="vit"],html.fzin-touch #hud [data-h="wp"]{translate:calc((var(--sai-l) - var(--sai-r)) / 2) calc(-1 * var(--sai-b))}
#gx-slots,#gx-hot{translate:calc(-1 * var(--sai-r)) calc(-1 * var(--sai-b))}
#hud [data-h="admp"]{padding:max(16px,var(--sai-t)) max(16px,var(--sai-r)) max(16px,var(--sai-b)) max(16px,var(--sai-l))}
#hud [data-h="load"],#hud [data-h="pause"]{padding:var(--sai-t) var(--sai-r) var(--sai-b) var(--sai-l)}
/* phone in landscape: a narrower compass and a smaller minimap leave room for a notch on either side (the scores bar stays clear of the minimap) */
@media (max-height:500px) and (orientation:landscape){html.fzin-touch.fzt #hud{--fzc-w:min(240px,26vw);--fz-map:clamp(88px,23vh,112px)}html.fzin-touch.fz2.fzt #hud{--fz2-wing:clamp(66px,12.5vw,100px)}}`;
const LANGS = ['fr', 'en', 'es', 'de', 'pt', 'it'];
/** t(key,params): i18n key when it exists, otherwise the local table, fr as fallback. */
export function makeT(i18n) {
  return (key, params) => {
    if (L[key]) { const i = Math.max(0, LANGS.indexOf(i18n && i18n.lang)); let s = L[key][i] || L[key][0]; if (params) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in params ? String(params[k]) : m)); return s; }
    return i18n ? i18n.t(key, params) : key;
  };
}

const TEMPLATE = `
<div data-h="vig"></div><div data-h="scope"></div><div data-h="dmg"><i></i><i></i><i></i><i></i></div>
<div data-h="cross"><i></i><i></i><i></i><i></i><b></b><u></u></div><div data-h="hit"></div><div data-h="nums"></div><div data-h="markers"></div>
<canvas data-h="map" width="170" height="170"></canvas>
<div data-h="top"><span data-h="sL"><small></small><b></b></span><span data-h="mid"><b data-h="timer"></b><i data-h="center"></i></span><span data-h="sR"><small></small><b></b></span></div>
<div data-h="obj"></div><div data-h="earn"><b></b><small></small></div><div data-h="feed"></div><div data-h="msg"></div><div data-h="prompt"></div><div data-h="loot"></div>
<div data-h="prog"><span></span><i><u></u></i></div><div data-h="hint"></div><div data-h="spec"></div><div data-h="fps"></div><div data-h="lock"></div>
<div data-h="vit"><span class="n" data-h="hpN">100</span><small data-h="cls"></small><div class="meter" data-h="arm"><u></u></div><div class="meter" data-h="hp"><u></u></div></div>
<div data-h="wp"><div class="a"><b data-h="am">0</b> <span data-h="mg"></span></div><div data-h="wname"></div><div data-h="gear"></div><div data-h="torch"></div></div>
<div data-h="board"></div><div data-h="load"></div>
<div data-h="pause"><div data-h="pmain"><h1 data-h="ptitle"></h1><button data-h="resume"></button><button data-h="opts"></button><button data-h="bug" data-fid="pause:bug" type="button"></button><button data-h="quit"></button></div><div data-h="pset"><div data-h="psetbody"></div><button data-h="psetback"></button></div></div>`;

export function createHud(root, { settings, i18n, onResume, onQuit }) {
  const t = makeT(i18n);
  if (!root.querySelector('[data-h="cross"]')) root.innerHTML = TEMPLATE;
  const $ = k => root.querySelector(`[data-h="${k}"]`);
  const el = {}; for (const k of ['vig', 'scope', 'dmg', 'cross', 'hit', 'nums', 'markers', 'map', 'top', 'sL', 'sR', 'timer', 'center', 'obj', 'earn', 'feed', 'msg', 'prompt', 'loot', 'prog', 'hint', 'spec', 'fps', 'lock', 'vit', 'hpN', 'cls', 'arm', 'hp', 'wp', 'am', 'mg', 'wname', 'gear', 'torch', 'board', 'load', 'pause', 'pmain', 'ptitle', 'resume', 'opts', 'bug', 'quit', 'pset', 'psetbody', 'psetback']) el[k] = $(k);
  const tx = (e, v) => { if (e._t !== v) { e._t = v; e.textContent = v; } };
  const sw = (e, k, v) => { if (e['_' + k] !== v) { e['_' + k] = v; e.style[k] = v; } };
  const vis = (e, on) => sw(e, 'display', on ? '' : 'none');
  let lootText = '', doorOn = false;       // the pickup and door prompts share one line
  const crossI = el.cross.querySelectorAll('i'), crossDot = el.cross.querySelector('b'), crossRing = el.cross.querySelector('u');
  const dmgI = [...el.dmg.children], dmgT = new Float32Array(4), dmgA = new Float32Array(4); let dmgN = 0;
  const hpBar = el.hp.firstElementChild, armBar = el.arm.firstElementChild, progBar = el.prog.querySelector('u'), progLab = el.prog.querySelector('span');
  const sLl = el.sL.querySelector('small'), sLv = el.sL.querySelector('b'), sRl = el.sR.querySelector('small'), sRv = el.sR.querySelector('b');
  const mc = el.map.getContext('2d'); let mapBg = null, mapK = 1, mapS = 0;
  /** [sabotage] The SABOTAGE charge on this minimap (CORRECTIF 2): a small dark bag, gold rim, orange band, red light. */
  const packAt = (x, y) => { mc.fillStyle = '#2b2d27'; mc.fillRect(x - 5, y - 4, 10, 9); mc.strokeStyle = '#f0ae2e'; mc.lineWidth = 1.5; mc.strokeRect(x - 5, y - 4, 10, 9); mc.fillStyle = '#e8901a'; mc.fillRect(x - 5, y + 1, 10, 2); mc.fillStyle = '#ff3b26'; mc.fillRect(x + 1, y - 3, 3, 3); };
  const markers = new Map(), v3 = new THREE.Vector3();
  const nums = []; for (let i = 0; i < 8; i++) { const d = document.createElement('div'); el.nums.appendChild(d); nums.push({ d, t: 0, x: 0, y: 0 }); } let numI = 0;
  const feedItems = [];
  let crossDirty = true, earnT = 0;
  const earnB = el.earn.querySelector('b'), earnS = el.earn.querySelector('small');
  let hitT = 0, hurtT = 0, msgT = 0, board = null, boardOn = false, boardT = 0, unmount = null, crossG = -1, crossKey = '', timerV = null, clock = 0, lowHp = false, deadV = false;
  el.loot.style.cssText = 'left:50%;top:67%;transform:translateX(-50%);font-size:clamp(14px,2.4vw,19px);color:#fff;background:rgba(10,12,8,.74);border:1px solid var(--line);padding:4px 14px;width:max-content;max-width:88vw;text-align:center';
  for (const k of ['msg', 'prompt', 'loot', 'prog', 'hint', 'spec', 'fps', 'lock', 'board', 'load', 'pause', 'obj', 'earn', 'pset', 'gear', 'torch']) vis(el[k], false);
  // [admin-live] the admin pause card and the frozen label (added beside the template, so an older HUD markup keeps working)
  try { if (!document.getElementById('fz-sai-css')) { const st = document.createElement('style'); st.id = 'fz-sai-css'; st.textContent = SAI_CSS; document.head.append(st); } } catch { /* cosmetic */ }
  try { if (!document.getElementById('fz-adm-css')) { const st = document.createElement('style'); st.id = 'fz-adm-css'; st.textContent = ADM_CSS; document.head.append(st); } } catch { /* cosmetic */ }
  for (const k of ['admp', 'admf']) { let e = root.querySelector('[data-h="' + k + '"]'); if (!e) { e = document.createElement('div'); e.dataset.h = k; root.appendChild(e); } el[k] = e; vis(e, false); }
  el.admp.setAttribute('role', 'alert'); el.admp.dataset.fid = 'hud:admin-pause'; el.admf.dataset.fid = 'hud:admin-frozen';
  // [admin-live] during an admin pause the notice docks at the top of the pause menu (never over it); REPRENDRE gives way to a disabled waiting line
  el.admw = document.createElement('div'); el.admw.dataset.h = 'admw'; el.admw.dataset.fid = 'hud:admin-wait'; el.admw.setAttribute('aria-disabled', 'true'); vis(el.admw, false);
  let admReason = null, admOn = false, frozenOn = false;
  function admDock(on) {
    const docked = on && !root.classList.contains('fz-watch');       // the spectating admin keeps a small banner, its own panel stays usable
    el.pause.classList.toggle('fz-admpause', docked);
    if (docked) { if (el.admp.parentNode !== el.pmain) el.pmain.insertBefore(el.admp, el.pmain.firstChild); if (el.admw.parentNode !== el.pmain) el.pmain.insertBefore(el.admw, el.opts); }
    else if (el.admp.parentNode !== root) root.appendChild(el.admp);
    vis(el.admw, docked);
  }
  function admText() { el.admp.textContent = ''; const box = document.createElement('div'), b = document.createElement('b'), ic = document.createElement('i'); b.append(ic, t('admPauseT')); box.append(b); if (admReason) { const sp = document.createElement('span'); sp.textContent = t('admPauseR', { r: admReason }); box.append(sp); } const sm = document.createElement('small'); sm.textContent = t('admPauseS'); box.append(sm); el.admp.append(box); el.admf.textContent = t('admFrozenT'); el.admw.textContent = ''; el.admw.append(document.createElement('i'), t('admWait')); }
  if (i18n && i18n.on) i18n.on('change', () => { if (admOn || frozenOn) admText(); });

  function texts() {
    el.ptitle.textContent = t('pause.title'); el.resume.textContent = t('pause.resume'); el.opts.textContent = t('settings'); el.bug.textContent = t('pause.bug'); el.quit.textContent = t('pause.quit'); el.psetback.textContent = t('back');
  }
  texts(); if (i18n && i18n.on) i18n.on('change', texts);
  const closeSettings = () => { if (unmount) { try { unmount(); } catch { /* ignore */ } unmount = null; } el.psetbody.textContent = ''; vis(el.pset, false); vis(el.pmain, true); };
  el.resume.addEventListener('click', () => onResume && onResume());
  el.quit.addEventListener('click', () => onQuit && onQuit());
  el.bug.addEventListener('click', () => { import('./bug-report.js?v=rc10.18').then(m => m.open()).catch(e => console.warn('[hud] bug form unavailable', e)); });       // [bugs] a small link under PARAMÈTRES
  el.psetbody.classList.add('fzh-settings');
  el.opts.addEventListener('click', () => { vis(el.pmain, false); vis(el.pset, true); try { unmount = settings.mount(el.psetbody); } catch (e) { console.error('[hud] settings.mount', e); } });
  el.psetback.addEventListener('click', closeSettings);

  function crossStyle() {
    const style = settings.get('gameplay.crosshairStyle') || 'cross', size = settings.get('gameplay.crosshairSize') || 1, col = settings.get('gameplay.crosshairColor') || '#ffffff';
    crossDirty = false; crossG = -1;
    const lines = style === 'cross' || style === 'crossdot', dot = style === 'dot' || style === 'crossdot', ring = style === 'circle';
    for (const i of crossI) { i.style.display = lines ? '' : 'none'; i.style.background = col; }
    crossDot.style.display = dot ? '' : 'none'; crossDot.style.background = col; const ds = Math.round(3 * size + (style === 'dot' ? 2 : 0)); crossDot.style.width = crossDot.style.height = ds + 'px'; crossDot.style.margin = (-ds / 2) + 'px';
    crossRing.style.display = ring ? '' : 'none'; crossRing.style.borderColor = col;
    el.cross._size = size; el.cross._ring = ring;
  }
  function drawBoard(def) {
    const data = board || (def && def()); if (!data) return;
    const b = el.board; b.textContent = '';
    const table = document.createElement('table'), head = document.createElement('tr');
    const cols = (data.columns || []).map(c => (typeof c === 'string' ? { key: c, label: c } : c));
    for (const c of cols) { const th = document.createElement('th'); th.textContent = c.label ?? c.key ?? ''; head.appendChild(th); }
    table.appendChild(head);
    for (const r of data.rows || []) {
      const tr = document.createElement('tr'), arr = Array.isArray(r) ? r : Array.isArray(r.cells) ? r.cells : Array.isArray(r.values) ? r.values : null;
      if (r && typeof r === 'object') { if (r.me || r.isPlayer) tr.className = 'me'; if (r.color) tr.style.color = r.color; else if (r.team === 0) tr.classList.add('t0'); else if (r.team === 1) tr.classList.add('t1'); if (r.dead || r.alive === false) tr.classList.add('dead'); }
      cols.forEach((c, i) => { const td = document.createElement('td'); const v = arr ? arr[i] : r[c.key] ?? r[i]; td.textContent = v === undefined || v === null ? '' : String(v); tr.appendChild(td); });
      table.appendChild(tr);
    }
    if (data.title) { const h = document.createElement('h2'); h.textContent = data.title; b.appendChild(h); }
    b.appendChild(table);
  }
  const fmtTime = s => { const v = Math.max(0, Math.ceil(s)); return Math.floor(v / 60) + ':' + String(v % 60).padStart(2, '0'); };

  /* ---- contract API (E.hud) ---- */
  const api = {
    set(o) {
      if (!o) return;
      if ('left' in o) { const s = o.left; vis(el.sL, !!s); if (s) { tx(sLl, s.label ?? ''); tx(sLv, String(s.value ?? '')); sw(sLv, 'color', s.color || ''); } }
      if ('right' in o) { const s = o.right; vis(el.sR, !!s); if (s) { tx(sRl, s.label ?? ''); tx(sRv, String(s.value ?? '')); sw(sRv, 'color', s.color || ''); } }
      if ('center' in o) { tx(el.center, o.center || ''); vis(el.center, !!o.center); }
      if ('timer' in o) { timerV = typeof o.timer === 'number' && isFinite(o.timer) ? o.timer : null; vis(el.timer, timerV !== null); if (timerV !== null) { tx(el.timer, fmtTime(timerV)); sw(el.timer, 'color', timerV <= 10 ? 'var(--red)' : ''); } }
      if ('objective' in o) { tx(el.obj, o.objective || ''); vis(el.obj, !!o.objective); }
    },
    message(text, o) { const kind = (o && o.kind) || 'info'; tx(el.msg, String(text ?? '')); sw(el.msg, 'color', kind === 'good' ? 'var(--green)' : kind === 'bad' ? 'var(--red)' : 'var(--amber)'); msgT = (o && o.dur) || 1.6; vis(el.msg, true); },
    feed(text) { const d = document.createElement('div'); d.textContent = String(text ?? ''); addFeed(d); },
    prompt(text) { tx(el.prompt, text || ''); vis(el.prompt, !!text); },
    progress(label, frac) { const on = frac !== null && frac !== undefined; vis(el.prog, on); if (on) { tx(progLab, label || ''); sw(progBar, 'width', Math.round(Math.max(0, Math.min(1, frac)) * 100) + '%'); } },
    marker(id, m) {
      let k = markers.get(id);
      if (!m) { if (k) { k.d.remove(); markers.delete(id); } return; }
      if (!k) { const d = document.createElement('div'); d.className = 'mk'; d.innerHTML = '<b></b><span></span><small></small>'; el.markers.appendChild(d); k = { d, lab: d.querySelector('span'), dist: d.querySelector('small'), dot: d.querySelector('b'), m: null }; markers.set(id, k); }
      k.m = m; tx(k.lab, m.text ?? m.label ?? '');       /* [sabotage] text: a longer word on the marker itself (« SITE A »), label stays the letter of the compass and minimap */ const col = m.color || '#e8a628'; if (k.col !== col) { k.col = col; k.d.style.color = col; } const sm = !!m.small; if (k.sm !== sm) { k.sm = sm; k.d.classList.toggle('sm', sm); }
    },
    scoreboard(data) { board = data || null; if (boardOn) drawBoard(); },
  };
  function addFeed(d) { el.feed.prepend(d); feedItems.unshift({ d, t: clock + 5.5 }); while (feedItems.length > 5) feedItems.pop().d.remove(); }

  return {
    api, t, el,
    show(on) { vis(root, on); },
    reset() {
      el.feed.textContent = ''; feedItems.length = 0; for (const k of markers.values()) k.d.remove(); markers.clear(); board = null; boardOn = false; vis(el.board, false);
      api.set({ left: null, right: null, center: '', timer: null, objective: null }); api.prompt(null); lootText = ''; doorOn = false; tx(el.loot, ''); vis(el.loot, false); api.progress('', null); vis(el.msg, false); msgT = 0; hitT = hurtT = 0; dmgT.fill(0); for (const d of dmgI) d.style.opacity = 0;
      vis(el.hint, false); vis(el.spec, false); vis(el.earn, false); for (const q of nums) { q.t = 0; q.d.style.opacity = 0; }
    },
    /** Kill-feed line with highlighted names. */
    feedKill(killer, victim, head, mineK, mineV) {
      const d = document.createElement('div'), a = document.createElement(mineK ? 'b' : 'span'), b = document.createElement(mineV ? 'b' : 'span');
      a.textContent = killer || ''; b.textContent = victim; d.append(a, document.createTextNode(killer ? (head ? ' ⌖ ' : ' ▸ ') : '✕ '), b); addFeed(d);
    },
    earn(total, n, reason) { vis(el.earn, false); return;       // [eco2] no credit is ever shown during a match (payout.js pays at the end)
      vis(el.earn, total > 0); tx(earnB, '+' + total + ' ₡'); if (n) { tx(earnS, '+' + n + (reason ? ' ' + reason : '')); earnT = 2.2; sw(earnS, 'opacity', 1); } else { earnT = 0; sw(earnS, 'opacity', 0); } },
    invalidate() { crossDirty = true; },
    /** Pickup prompt, separate from the mode's objective prompt (which has priority on the interact key: see promptOn). */
    loot(text) { lootText = text || ''; if (!doorOn) { tx(el.loot, lootText); vis(el.loot, !!lootText); } },
    /** Door prompt: same place as the pickup prompt and takes priority over it; the pickup text comes back when the door prompt goes. */
    door(text) { doorOn = !!text; const s = doorOn ? text : lootText; tx(el.loot, s); vis(el.loot, !!s); },
    get promptOn() { return !!el.prompt._t; },
    vitals(hp, maxHp, armor, maxArmor, cls, alive) {
      tx(el.hpN, String(Math.max(0, Math.ceil(hp)))); sw(hpBar, 'width', Math.round(Math.max(0, hp) / maxHp * 100) + '%'); lowHp = alive && hp > 0 && hp < maxHp * 0.3; deadV = !alive;
      sw(hpBar, 'background', lowHp ? 'var(--red)' : '#f1e7cd'); sw(armBar, 'width', Math.round(Math.max(0, Math.min(1, armor / Math.max(maxArmor, 1))) * 100) + '%'); tx(el.cls, cls);
    },
    /** reserve >= 0: the weapon carries a limited number of spare rounds, shown as "mag / reserve"; otherwise "mag / mag size". A non-numeric ammo (melee) hides the counter. */
    weapon(ammo, mag, name, reloading, reserve) { tx(el.am, String(ammo)); sw(el.am, 'color', ammo <= mag * 0.2 ? 'var(--red)' : '#fff'); tx(el.mg, typeof ammo !== 'number' ? '' : reserve >= 0 ? '/ ' + reserve : '/ ' + mag); sw(el.mg, 'color', reserve === 0 ? 'var(--red)' : ''); tx(el.wname, reloading ? t('hud.reloading') : name); },
    /** Gear slot (grenades): n < 0 hides it. */
    gear(n, name, key) { vis(el.gear, n >= 0); if (n >= 0) { tx(el.gear, (key ? '[' + key + ']  ' : '') + name + '  ×' + n); sw(el.gear, 'color', n === 0 ? 'var(--red)' : ''); } },
    /** Weapon light indicator. */
    torch(on, key) { vis(el.torch, !!on); if (on) tx(el.torch, '◉ ' + t('torch') + (key ? '  [' + key + ']' : '')); },
    cross(gap, on) {
      if (crossDirty) crossStyle(); sw(el.cross, 'opacity', on ? 1 : 0); const size = el.cross._size || 1, g = Math.round(gap * size); if (g === crossG) return; crossG = g;
      const l = Math.round(9 * size), w = size > 1.6 ? 3 : 2;
      for (let n = 0; n < 4; n++) { const s = crossI[n].style, x = n === 0 ? -1 : n === 1 ? 1 : 0, y = n === 2 ? -1 : n === 3 ? 1 : 0; s.width = (x ? l : w) + 'px'; s.height = (y ? l : w) + 'px'; s.left = (x < 0 ? -g - l : x > 0 ? g : -w / 2) + 'px'; s.top = (y < 0 ? -g - l : y > 0 ? g : -w / 2) + 'px'; }
      if (el.cross._ring) { const d = (g + 5) * 2; crossRing.style.width = crossRing.style.height = d + 'px'; crossRing.style.margin = (-d / 2 - 1) + 'px'; }
    },
    hitMarker(head) { if (settings.get('gameplay.hitMarkers') === false) return; hitT = 0.16; sw(el.hit, 'filter', head ? 'sepia(1) saturate(9) hue-rotate(-40deg)' : 'none'); },
    /** rel = angle of the attacker relative to the view (0 = ahead, clockwise, radians); null for no direction. */
    hurt(rel) { hurtT = 0.45; if (rel === null || rel === undefined || !isFinite(rel)) return; const i = dmgN; dmgN = (dmgN + 1) % 4; dmgT[i] = 1.1; dmgA[i] = rel; dmgI[i].style.transform = `rotate(${rel.toFixed(3)}rad)`; },
    damageNumber(sx, sy, amount, head) { if (!settings.get('gameplay.damageNumbers')) return; const q = nums[numI]; numI = (numI + 1) % nums.length; q.t = 0.7; q.x = sx; q.y = sy; q.d.textContent = String(Math.round(amount)); q.d.style.color = head ? 'var(--amber)' : '#fff'; },
    scope(on, kind) { sw(el.scope, 'opacity', on ? 1 : 0); if (on) scopeReticle(el.scope, kind); },
    hint(text) { tx(el.hint, text || ''); vis(el.hint, !!text); },
    spectate(text) { tx(el.spec, text || ''); vis(el.spec, !!text); },
    /** [admin-live] The match paused by an administrator (reason may be empty); frozen label; the spectator's HUD (no vitals, weapon or crosshair). */
    adminPause(reason, on) { admOn = !!on; admReason = on && reason ? String(reason).slice(0, 200) : null; if (admOn) admText(); admDock(admOn); vis(el.admp, admOn); },
    /** [admin-live] Escape, the pad or the pause button during an admin pause: the way out. */
    focusQuit() { try { el.quit.focus(); } catch { /* not shown */ } },
    adminFrozen(on) { frozenOn = !!on; if (frozenOn) admText(); vis(el.admf, frozenOn); },
    watchMode(on) { root.classList.toggle('fz-watch', !!on); },
    get adminPaused() { return admOn; },
    fps(text) { vis(el.fps, text !== null); if (text !== null) tx(el.fps, text); },
    lockTip(text) { vis(el.lock, !!text); if (text) tx(el.lock, text); },
    loading(on) { vis(el.load, !!on); if (on) tx(el.load, t('loading')); },
    pause(on) { vis(el.pause, on); if (!on) closeSettings(); },
    get settingsOpen() { return !!unmount; },
    board(on, def) { if (on !== boardOn) { boardOn = on; vis(el.board, on); boardT = 0; } if (on && clock >= boardT) { boardT = clock + 0.5; drawBoard(def); } },
    /** Per-frame fades (cheap). */
    frame(dt) {
      clock += dt;
      if (hitT > 0) { hitT = Math.max(0, hitT - dt); } sw(el.hit, 'opacity', hitT > 0 ? 1 : 0);
      hurtT = Math.max(0, hurtT - dt); sw(el.vig, 'opacity', Math.round(Math.min(1, Math.max(hurtT * 1.6, lowHp ? 0.55 : 0, deadV ? 0.9 : 0)) * 20) / 20);
      if (msgT > 0) { msgT = Math.max(0, msgT - dt); sw(el.msg, 'opacity', Math.round(Math.min(1, msgT * 3) * 10) / 10); if (msgT === 0) vis(el.msg, false); }
      for (let i = 0; i < 4; i++) { if (dmgT[i] <= 0) continue; dmgT[i] = Math.max(0, dmgT[i] - dt); sw(dmgI[i], 'opacity', Math.round(Math.min(1, dmgT[i] * 1.6) * 10) / 10); }
      for (const q of nums) { if (q.t <= 0) continue; q.t = Math.max(0, q.t - dt); q.y -= dt * 46; q.d.style.transform = `translate(${Math.round(q.x)}px,${Math.round(q.y)}px)`; q.d.style.opacity = Math.min(1, q.t * 3).toFixed(2); }
      while (feedItems.length && feedItems[feedItems.length - 1].t < clock) feedItems.pop().d.remove();
      if (earnT > 0) { earnT -= dt; if (earnT <= 0) sw(earnS, 'opacity', 0); }
    },
    /** World-space markers: project and clamp to the screen edges. */
    markersFrame(camera, w, h, px, py, pz) {
      if (!markers.size) return;
      for (const k of markers.values()) {
        const m = k.m; v3.set(m.x, (m.y || 0) + (m.small ? 0 : 1.2), m.z); const dist = Math.hypot(m.x - px, (m.y || 0) - py, m.z - pz);
        v3.applyMatrix4(camera.matrixWorldInverse); const behind = v3.z > -0.1; v3.applyMatrix4(camera.projectionMatrix);
        let x = v3.x, y = v3.y;
        if (behind) { if (m.small) { sw(k.d, 'display', 'none'); continue; } x = -x; y = -1; const s = Math.max(Math.abs(x), 0.001); if (s < 1) x = x / s; }
        if (m.small && (Math.abs(x) > 1 || Math.abs(y) > 1 || dist > 120)) { sw(k.d, 'display', 'none'); continue; }       // ally tags out to 120 m: past the bots' longest sight (85 m x 1.35 on a shooter); outfits carry no team colour
        x = Math.max(-0.94, Math.min(0.94, x)); y = Math.max(-0.86, Math.min(0.86, y));
        const sx = Math.round((x * 0.5 + 0.5) * w), sy = Math.round((-y * 0.5 + 0.5) * h);
        sw(k.d, 'display', ''); if (k.sx !== sx || k.sy !== sy) { k.sx = sx; k.sy = sy; k.d.style.transform = `translate(${sx}px,${sy}px)`; }
        tx(k.dist, m.small ? '' : Math.round(dist) + ' m');
      }
    },
    /** Pre-render the minimap background for the loaded map. */
    setMap(solids, size) {
      const s = 170; mapS = size; mapK = s / (size * 2 + 2.4); mapBg = document.createElement('canvas'); mapBg.width = mapBg.height = s;
      const m = mapBg.getContext('2d'), X = v => (v + size + 1.2) * mapK;
      m.fillStyle = 'rgba(216,201,163,.28)';
      for (const c of solids) { if (c.prop || c.y1 < -5 || c.mm === 0 || (c.mm !== 1 && c.y0 > 0.6) || c.y1 - c.y0 < 0.7 || (c.x1 - c.x0 > size * 1.6 && c.z1 - c.z0 > size * 1.6)) continue; m.fillRect(X(c.x0), X(c.z0), Math.max(1, (c.x1 - c.x0) * mapK), Math.max(1, (c.z1 - c.z0) * mapK)); }
    },
    /** Minimap: actors (typed by the callback), markers and the player arrow. */
    drawMap(player, actors, classify) {
      const on = settings.get('gameplay.minimap') !== false; vis(el.map, on); if (!on || !mapBg) return;
      const s = 170, X = v => (v + mapS + 1.2) * mapK; mc.clearRect(0, 0, s, s); mc.drawImage(mapBg, 0, 0);
      for (const k of markers.values()) { const m = k.m; if (m.small) continue; if (m.icon === 'charge') { packAt(X(m.x), X(m.z)); continue; } mc.strokeStyle = mc.fillStyle = m.color || '#e8a628'; mc.lineWidth = 2; mc.beginPath(); mc.arc(X(m.x), X(m.z), 6, 0, 7); mc.stroke(); if (m.label) { mc.font = '700 10px sans-serif'; mc.textAlign = 'center'; mc.textBaseline = 'middle'; mc.fillText(String(m.label).slice(0, 2), X(m.x), X(m.z) + 0.5); } }
      for (let i = 0; i < actors.length; i++) { const a = actors[i]; if (a === player || !a.alive) continue; const c = classify(a); if (!c) continue; mc.fillStyle = c; mc.beginPath(); mc.arc(X(a.pos.x), X(a.pos.z), 3, 0, 7); mc.fill(); if (a.mmIcon === 'charge') packAt(X(a.pos.x) + 6, X(a.pos.z) - 6); }
      if (api.mapOverlay) api.mapOverlay(mc, X, mapK);       // the mode's own layer (safe zone circles)
      mc.save(); mc.translate(X(player.pos.x), X(player.pos.z)); mc.rotate(-player.yaw); mc.fillStyle = '#e8a628'; mc.beginPath(); mc.moveTo(0, -7); mc.lineTo(5, 5); mc.lineTo(-5, 5); mc.fill(); mc.restore();
      if (player.mmIcon === 'charge') packAt(X(player.pos.x) + 8, X(player.pos.z) - 8);
    },
  };
}
