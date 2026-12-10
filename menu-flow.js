// FRONT ZÉRO — menu flow (rc8). [en-ligne] 5/12: the JOUER tab opens on a home hub with two entries: JOUER (online: the mode chips, the last mode
// kept, one big button: one click and the player is in a match; the search card with Annuler, a waiting card that retries by itself when the
// server sleeps or is down) and JOUER ENTRE AMIS (create a room or join with a code or a link). No offline play any more. Each sub-screen has
// a visible RETOUR and says where you are (JOUER › …). An ÉQUIPEMENT screen gathers class, weapons, gear and outfit. Light first-visit hints
// (stored locally, never blocking). The Front band sits on the hub as an invitation.
// Loaded by menu.js before its first render (guarded: if this file fails, the menu keeps the rc7 layout). It only lays out the menu's own
// pieces (menu.kit): hub:quick is JOUER (hub:mode:<id> its mode chips), playmode:multi the ENTRE AMIS entry ([en-ligne] playmode:solo is gone).
// Switch: FLOW_ON below, or ?flow=1 / ?flow=0 in the address.
import { WEAPONS, OUTFITS, CLASSES, byId } from './data.js?v=rc10.20';
import './gear-data.js?v=rc10.20';
let Tile = null; try { Tile = await import('./weekly-tile.js?v=rc10.20'); } catch (e) { console.warn('[flow] weekly tile unavailable', e && e.message); }       // [vitrine] « Sortie de la semaine » on the hub (its data and 3D load later, when the menu is idle)

let Daily = null; try { Daily = await import('./daily-ui.js?v=rc10.20'); } catch (e) { console.warn('[flow] daily card unavailable', e && e.message); }       // [eco] 7-day login streak card (economy.js keeps the state)
let Pick = null; try { Pick = await import('./play-picker.js?v=rc10.20'); } catch (e) { console.warn('[flow] play picker unavailable', e && e.message); }       // [play-picker] Partie rapide: choose the mode, then the map (flows 'pick', 'pickmap'); without it, the mode chips

export const FLOW_ON = true;       // approved 25/11 (orchestrator); ?flow=0 gives the rc7 layout back
export function enabled() {
  let q = null; try { q = new URLSearchParams(location.search).get('flow'); } catch { /* no location */ }
  return q === '1' ? true : q === '0' ? false : FLOW_ON;
}

const LANGS = ['fr', 'en', 'es', 'de', 'pt', 'it'];
const TX = {       // fr, en, es, de, pt, it
  fsTip: ['Conseil : appuie sur F11 ou passe en plein écran pour une meilleure immersion', 'Tip: press F11 or go full screen for better immersion', 'Consejo: pulsa F11 o pasa a pantalla completa para una mejor inmersión', 'Tipp: Drücke F11 oder wechsle in den Vollbildmodus für mehr Immersion', 'Dica: carrega em F11 ou passa para ecrã inteiro para uma melhor imersão', 'Consiglio: premi F11 o passa a schermo intero per una migliore immersione'],       // [plein-ecran]
  fsBtn: ['Plein écran', 'Full screen', 'Pantalla completa', 'Vollbild', 'Ecrã inteiro', 'Schermo intero'],
  fsClose: ['Masquer ce conseil', 'Hide this tip', 'Ocultar este consejo', 'Diesen Tipp ausblenden', 'Ocultar esta dica', 'Nascondi questo consiglio'],
  hubTitle: ['Choisis ta partie', 'Pick your game', 'Elige tu partida', 'Wähle dein Spiel', 'Escolhe a tua partida', 'Scegli la tua partita'],
  quickK: ['En ligne', 'Online', 'En línea', 'Online', 'Online', 'Online'],
  quickT: ['Partie rapide', 'Quick match', 'Partida rápida', 'Schnelles Match', 'Partida rápida', 'Partita rapida'],       // [en-ligne] the main entry (not « Jouer »: the lit tab already says it, menus-0112 t-dupes)
  quickD: ['Choisis ton mode : un clic et tu es en partie.', 'Pick your mode: one click and you are in a match.', 'Elige tu modo: un clic y estás en partida.', 'Wähle deinen Modus: Ein Klick und du bist im Match.', 'Escolhe o teu modo: um clique e estás em partida.', 'Scegli la modalità: un clic e sei in partita.'],
  quickGo: ['Jouer maintenant', 'Play now', 'Jugar ahora', 'Jetzt spielen', 'Jogar agora', 'Gioca ora'],
  quickMore: ['Salons publics', 'Public rooms', 'Salas públicas', 'Öffentliche Räume', 'Salas públicas', 'Stanze pubbliche'],
  quickCrumb: ['Partie en ligne', 'Online match', 'Partida en línea', 'Online-Match', 'Partida online', 'Partita online'],
  pubT: ['Salons publics', 'Public rooms', 'Salas públicas', 'Öffentliche Räume', 'Salas públicas', 'Stanze pubbliche'],
  pubSub: ['Les parties en cours, ouvertes à tous : rejoins celle que tu veux, ou lance une partie rapide.', 'Matches being played, open to all: join the one you like, or start a quick play.', 'Partidas en curso, abiertas a todos: únete a la que quieras o lanza una partida rápida.', 'Laufende Spiele, offen für alle: Tritt einem bei oder starte ein schnelles Spiel.', 'Partidas a decorrer, abertas a todos: entra na que quiseres ou lança uma partida rápida.', 'Partite in corso, aperte a tutti: entra in quella che vuoi o avvia una partita rapida.'],
  down: ['Serveur injoignable', 'Server unreachable', 'Servidor inaccesible', 'Server nicht erreichbar', 'Servidor inacessível', 'Server irraggiungibile'],
  downD: ['FRONT ZÉRO se joue en ligne : la partie démarre dès que le serveur répond.', 'FRONT ZÉRO is played online: the match starts as soon as the server answers.', 'FRONT ZÉRO se juega en línea: la partida empieza en cuanto responda el servidor.', 'FRONT ZÉRO wird online gespielt: Das Match startet, sobald der Server antwortet.', 'FRONT ZÉRO joga-se online: a partida começa assim que o servidor responder.', 'FRONT ZÉRO si gioca online: la partita inizia appena il server risponde.'],
  downIn: ['Nouvel essai automatique dans {s} s', 'Retrying by itself in {s} s', 'Nuevo intento automático en {s} s', 'Neuer Versuch in {s} s', 'Nova tentativa automática em {s} s', 'Nuovo tentativo automatico tra {s} s'],
  downNow: ['Nouvel essai en cours…', 'Retrying…', 'Reintentando…', 'Neuer Versuch…', 'A tentar de novo…', 'Nuovo tentativo…'],
  retry: ['Réessayer', 'Retry', 'Reintentar', 'Erneut versuchen', 'Tentar de novo', 'Riprova'],
  modeIs: ['Mode : {m}', 'Mode: {m}', 'Modo: {m}', 'Modus: {m}', 'Modo: {m}', 'Modalità: {m}'],
  friendsK: ['Avec tes amis', 'With your friends', 'Con tus amigos', 'Mit deinen Freunden', 'Com os teus amigos', 'Con i tuoi amici'],
  friendsT: ['Jouer entre amis', 'Play with friends', 'Jugar con amigos', 'Mit Freunden spielen', 'Jogar com amigos', 'Gioca con gli amici'],
  friendsD: ['Crée un salon et envoie le lien, ou rejoins avec un code.', 'Create a room and send the link, or join with a code.', 'Crea una sala y envía el enlace, o únete con un código.', 'Erstelle einen Raum und schick den Link oder tritt mit einem Code bei.', 'Cria uma sala e envia a ligação, ou entra com um código.', 'Crea una stanza e invia il link, o entra con un codice.'],
  friendsGo: ['Créer ou rejoindre', 'Create or join', 'Crear o unirse', 'Erstellen oder beitreten', 'Criar ou entrar', 'Crea o entra'],
  gearT: ['Équipement', 'Loadout', 'Equipamiento', 'Ausrüstung', 'Equipamento', 'Equipaggiamento'],
  gearBtn: ['Équipement', 'Loadout', 'Equipamiento', 'Ausrüstung', 'Equipamento', 'Equipaggiamento'],
  back: ['Retour', 'Back', 'Volver', 'Zurück', 'Voltar', 'Indietro'],
  crumbLabel: ['Tu es ici','You are here', 'Estás aquí', 'Du bist hier', 'Estás aqui', 'Sei qui'],
  friendsTitle: ['Entre amis', 'With friends', 'Con amigos', 'Mit Freunden', 'Com amigos', 'Con gli amici'],
  friendsSub: ['Crée ton salon et envoie le lien à tes amis, ou entre le code qu’on t’a donné.', 'Create your room and send the link to your friends, or enter the code you were given.', 'Crea tu sala y envía el enlace a tus amigos, o introduce el código que te han dado.', 'Erstelle deinen Raum und schick den Link an deine Freunde, oder gib den Code ein, den du bekommen hast.', 'Cria a tua sala e envia a ligação aos teus amigos, ou introduz o código que te deram.', 'Crea la tua stanza e invia il link ai tuoi amici, o inserisci il codice che ti hanno dato.'],
  createT: ['Créer un salon', 'Create a room', 'Crear una sala', 'Raum erstellen', 'Criar uma sala', 'Crea una stanza'],
  createD: ['Choisis le mode et la carte. Tu auras ensuite un lien à partager.', 'Pick the mode and the map. You then get a link to share.', 'Elige el modo y el mapa. Después tendrás un enlace para compartir.', 'Wähle Modus und Karte. Danach bekommst du einen Link zum Teilen.', 'Escolhe o modo e o mapa. Depois terás uma ligação para partilhar.', 'Scegli modalità e mappa. Poi avrai un link da condividere.'],
  joinT: ['Rejoindre un ami', 'Join a friend', 'Unirse a un amigo', 'Einem Freund beitreten', 'Juntar-se a um amigo', 'Raggiungi un amico'],
  joinD: ['Entre le code de son salon. Avec son lien d’invitation, tu arrives directement ici.', 'Enter their room code. With their invite link you land here directly.', 'Introduce el código de su sala. Con su enlace de invitación llegas aquí directamente.', 'Gib seinen Raumcode ein. Mit seinem Einladungslink landest du direkt hier.', 'Introduz o código da sala. Com a ligação de convite chegas aqui diretamente.', 'Inserisci il codice della sua stanza. Con il suo link d’invito arrivi qui direttamente.'],
  youT: ['Toi', 'You', 'Tú', 'Du', 'Tu', 'Tu'],
  searching: ['Recherche d’une partie…', 'Finding a match…', 'Buscando partida…', 'Spiel wird gesucht…', 'À procura de uma partida…', 'Ricerca di una partita…'],
  wakingLong: ['Le serveur se réveille, cela peut prendre une minute.', 'The server is waking up, this can take a minute.', 'El servidor se está despertando, puede tardar un minuto.', 'Der Server wird geweckt, das kann eine Minute dauern.', 'O servidor está a acordar, pode demorar um minuto.', 'Il server si sta svegliando, può volerci un minuto.'],
  cancel: ['Annuler', 'Cancel', 'Cancelar', 'Abbrechen', 'Cancelar', 'Annulla'],
  stepWake: ['Réveil du serveur', 'Waking the server', 'Despertando el servidor', 'Server wird geweckt', 'A acordar o servidor', 'Risveglio del server'],
  stepFind: ['Recherche d’un salon', 'Finding a room', 'Buscando sala', 'Raum wird gesucht', 'À procura de sala', 'Ricerca di una stanza'],
  stepJoin: ['Entrée en partie', 'Joining the match', 'Entrando en la partida', 'Spiel wird betreten', 'A entrar na partida', 'Ingresso in partita'],
  loadoutSub: ['Ta classe, tes armes, ton équipement de combat et ta tenue. Tout est gardé pour les prochaines parties.', 'Your class, weapons, combat gear and outfit. Everything is kept for your next matches.', 'Tu clase, tus armas, tu equipo de combate y tu atuendo. Todo se guarda para las próximas partidas.', 'Deine Klasse, Waffen, Kampfausrüstung und dein Outfit. Alles bleibt für die nächsten Spiele.', 'A tua classe, as tuas armas, o teu equipamento de combate e a tua farda. Tudo fica guardado para as próximas partidas.', 'La tua classe, le tue armi, l’equipaggiamento da combattimento e la tenuta. Tutto resta per le prossime partite.'],
  clsT: ['Classe', 'Class', 'Clase', 'Klasse', 'Classe', 'Classe'],
  armsT: ['Armes et tenue', 'Weapons and outfit', 'Armas y atuendo', 'Waffen und Outfit', 'Armas e farda', 'Armi e tenuta'],
  outfit: ['Tenue', 'Outfit', 'Atuendo', 'Outfit', 'Farda', 'Tenuta'],
  combat: ['Équipement de combat', 'Combat gear', 'Equipo de combate', 'Kampfausrüstung', 'Equipamento de combate', 'Equipaggiamento da combattimento'],
  change: ['Changer', 'Change', 'Cambiar', 'Ändern', 'Trocar', 'Cambia'],
  done: ['C’est bon', 'Done', 'Listo', 'Fertig', 'Pronto', 'Fatto'],
  coachStartT: ['Commence ici', 'Start here', 'Empieza aquí', 'Hier starten', 'Começa aqui', 'Inizia qui'],
  coachStartD: ['Un clic, et tu joues en ligne.', 'One click and you are playing online.', 'Un clic y juegas en línea.', 'Ein Klick und du spielst online.', 'Um clique e jogas online.', 'Un clic e giochi online.'],
  coachGearT: ['Ton équipement', 'Your loadout', 'Tu equipamiento', 'Deine Ausrüstung', 'O teu equipamento', 'Il tuo equipaggiamento'],
  coachGearD: ['Classe, armes et tenue se changent ici.', 'Change your class, weapons and outfit here.', 'Cambia aquí tu clase, armas y atuendo.', 'Hier änderst du Klasse, Waffen und Outfit.', 'Muda aqui a classe, as armas e a farda.', 'Qui cambi classe, armi e tenuta.'],
  coachFrontT: ['Le Front', 'The Front', 'El Frente', 'Die Front', 'A Frente', 'Il Fronte'],
  coachFrontD: ['Choisis un camp : tes parties en ligne font bouger la ligne de front.', 'Pick a side: your online matches move the front line.', 'Elige un bando: tus partidas en línea mueven la línea del frente.', 'Wähle eine Seite: Deine Online-Spiele verschieben die Front.', 'Escolhe um lado: as tuas partidas online mexem a linha da frente.', 'Scegli una parte: le tue partite online spostano la linea del fronte.'],
  coachClose: ['Compris', 'Got it', 'Entendido', 'Verstanden', 'Entendido', 'Capito'],
  room: ['Salon', 'Room', 'Sala', 'Raum', 'Sala', 'Stanza'],
  escKey: ['Échap', 'Esc', 'Esc', 'Esc', 'Esc', 'Esc'],       // [menus-0112] the settings' header bar
  escBack: ['pour revenir', 'to go back', 'para volver', 'zum Zurückgehen', 'para voltar', 'per tornare'],
};

const CSS = `
/* ---------- hub ---------- */
.fzm .fzh-hub{display:grid;gap:clamp(14px,1.5vw,22px)}
.fzm .fzh-hub>.fzm-play-head{order:-1;margin:0;align-items:flex-end;justify-content:space-between}
.fzm .fzh-hello small{display:block;margin-bottom:4px;font-size:15px;font-weight:700;letter-spacing:.26em;text-transform:uppercase;color:var(--amber)}
.fzm .fzh-hello h2{font-size:clamp(30px,2.6vw,46px);font-weight:800;letter-spacing:.04em;line-height:1;text-transform:uppercase;color:var(--white)}
.fzm .fzh-cards{display:grid;grid-template-columns:minmax(0,1.42fr) minmax(0,1fr) minmax(0,1fr);gap:clamp(12px,1.3vw,20px)}
.fzm .fzh-card{position:relative;isolation:isolate;min-height:clamp(210px,calc(100vh - 600px),500px);min-width:0;overflow:hidden;border:1px solid var(--hair,var(--line));background:#12150f;clip-path:polygon(0 0,100% 0,100% calc(100% - 16px),calc(100% - 16px) 100%,0 100%)}
.fzm .fzh-card>.fzm-thumb{position:absolute;inset:0;z-index:-2;width:100%;height:100%;aspect-ratio:auto}
.fzm .fzh-card>.fzm-thumb::after{display:none}
.fzm .fzh-card>.fzm-thumb img{transform:scale(1.07)}
.fzm .fzh-card::before{content:"";position:absolute;inset:0;z-index:-1;pointer-events:none;background:linear-gradient(180deg,rgba(9,11,7,.05) 0%,rgba(9,11,7,.45) 42%,rgba(9,11,7,.94) 100%),linear-gradient(90deg,rgba(9,11,7,.55),transparent 75%)}
.fzm .fzh-card::after{content:"";position:absolute;left:0;top:0;z-index:2;width:34px;height:3px;background:var(--amber);pointer-events:none}
.fzm .fzh-card:hover{border-color:var(--hair2,var(--line-2))}
.fzm .fzh-card--quick{border-color:rgba(240,174,46,.6);box-shadow:inset 4px 0 0 var(--amber)}
.fzm .fzh-card--quick::after{width:64px}
.fzm .fzh-card{display:flex;flex-direction:column}
.fzm .fzh-front>.fzh-coach{order:-1}
.fzm :is(.fzh-main,.fzh-body){position:relative;flex:1 1 auto;width:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:flex-start;gap:5px;padding:clamp(16px,1.6vw,28px);text-align:left;color:var(--white)}
.fzm .fzh-main:focus-visible{outline:2px solid var(--white);outline-offset:-6px}
.fzm .fzh-card.is-split{cursor:pointer}
.fzm .fzh-body{pointer-events:none}
.fzm .fzh-body :is(button,.fzo-pill){pointer-events:auto}
.fzm .fzh-krow{display:flex;align-items:center;flex-wrap:wrap;gap:6px 14px}
.fzm .fzh-krow .fzo-pill{min-height:26px;padding:1px 10px;font-size:14px;color:var(--sand);background:rgba(8,10,7,.74);border:1px solid var(--hair,var(--line));cursor:default}
.fzm .fzh-acts{display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px;margin-top:10px}
.fzm .fzh-acts .fzh-go{margin-top:0}
.fzm .fzh-go.is-primary:focus-visible{outline:2px solid var(--white);outline-offset:3px}
.fzm .fzh-go.is-primary:hover{background:linear-gradient(180deg,#ffd77a,#f0ae2e)}
.fzm .fzh-k{font-size:15px;font-weight:700;letter-spacing:.24em;text-transform:uppercase;color:var(--amber);text-shadow:0 1px 4px rgba(0,0,0,.8)}
.fzm .fzh-t{font-size:clamp(28px,2.5vw,46px);font-weight:800;letter-spacing:.03em;line-height:.98;text-transform:uppercase;text-shadow:0 2px 14px rgba(0,0,0,.65)}
.fzm .fzh-card--quick .fzh-t{font-size:clamp(34px,3.2vw,58px)}
.fzm .fzh-d{max-width:36ch;font-size:clamp(16px,1.1vw,19px);line-height:1.25;color:#ddd4ba;text-shadow:0 1px 6px rgba(0,0,0,.85)}
.fzm .fzh-meta{margin-top:2px;padding:1px 9px;font-size:14px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--sand);background:rgba(8,10,7,.72);border:1px solid var(--hair,var(--line))}
.fzm .fzh-go{position:relative;display:inline-flex;align-items:center;gap:12px;margin-top:10px;font-size:18px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:var(--amber)}
.fzm .fzh-go::after,.fzm .fzh-chev{content:"";flex:none;display:inline-block;width:9px;height:9px;border-right:3px solid currentColor;border-top:3px solid currentColor;transform:rotate(45deg)}
.fzm .fzh-chev--l{transform:rotate(-135deg)}
.fzm :is(.is-primary .fzh-go,.fzh-go.is-primary){min-height:56px;padding:0 30px 0 26px;overflow:hidden;font-size:22px;color:#17140a;background:linear-gradient(180deg,#ffc650,#e5a024);clip-path:polygon(0 0,100% 0,100% calc(100% - 12px),calc(100% - 12px) 100%,0 100%)}
.fzm .fzh-more::after{background:rgba(14,16,12,.88)}
/* ÉQUIPEMENT inside the loadout line: its own full-width row (the line keeps its text readable in narrow panels) */
.fzm .fzm-load:has(.fzh-gearbtn){grid-template-columns:54px minmax(0,1fr)}
.fzm .fzm-load .fzh-gearbtn{grid-column:1/-1;width:100%;min-height:44px}
.fzm .fzh-main:hover .fzh-go{color:var(--amber-2)}
.fzm .fzh-main.is-primary:hover .fzh-go{color:#17140a;background:linear-gradient(180deg,#ffd77a,#f0ae2e)}
.fzm .fzh-top{position:absolute;left:clamp(16px,1.6vw,28px);right:clamp(12px,1.2vw,20px);top:clamp(12px,1.2vw,18px);z-index:1;display:flex;align-items:flex-start;justify-content:flex-end;flex-wrap:wrap;gap:8px;pointer-events:none}
.fzm .fzh-top>*{pointer-events:auto}
.fzm .fzh-top .fzo-pill{min-height:30px;padding:2px 10px;font-size:14px;color:var(--sand);background:rgba(8,10,7,.76);border:1px solid var(--hair,var(--line))}
.fzm .fzh-more{min-height:34px;padding:3px 12px;font-size:14px}
.fzm .fzh-more::after{background:rgba(14,16,12,.86)}
.fzm .fzh-row2{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr);gap:clamp(12px,1.3vw,20px);align-items:stretch}
.fzm .fzh-gearbox{position:relative;display:grid;grid-template-columns:64px minmax(0,1fr) auto;gap:14px;align-items:center;min-width:0;padding:14px 16px;border:1px solid var(--hair,var(--line));background:linear-gradient(180deg,rgba(28,32,26,.94),rgba(13,15,12,.92));clip-path:polygon(0 0,100% 0,100% calc(100% - 12px),calc(100% - 12px) 100%,0 100%)}
.fzm .fzh-gearbox::before{content:"";position:absolute;left:0;top:0;width:22px;height:2px;background:var(--amber)}
.fzm .fzh-gearbox :is(canvas,img){display:block;width:64px;height:64px;border:1px solid var(--line-2)}
.fzm img.fzh-fitpic{object-fit:cover;object-position:46% 35%;background:#0d0f0b}
.fzm .fzh-slot img.fzh-fitpic{width:104px;height:52px;border:1px solid var(--line-2)}
.fzm .fzh-gtext{display:grid;gap:2px;min-width:0}
.fzm .fzh-gtext small{font-size:14px;font-weight:700;letter-spacing:.18em;text-transform:uppercase;color:var(--amber)}
.fzm .fzh-gtext b{overflow:hidden;font-size:22px;font-weight:800;letter-spacing:.03em;line-height:1.05;text-overflow:ellipsis;white-space:nowrap;text-transform:uppercase;color:var(--white)}
.fzm .fzh-gtext span{overflow:hidden;font-size:16px;text-overflow:ellipsis;white-space:nowrap;color:var(--dim)}
.fzm .fzh-gearbtn{gap:12px;white-space:nowrap}
.fzm .fzh-front{position:relative;min-width:0}
.fzm .fzh-front:not(:has(.fzw-band)) .fzh-coach{display:none}
/* the Front band on the hub: compact, a still map (front-ui.js), no light sweep */
.fzm .fzh-front .fzw-band{min-height:0;height:100%;grid-template-columns:minmax(150px,210px) minmax(0,1fr) auto}
.fzm .fzh-front .fzw-band::after{display:none}
.fzm .fzh-front .fzw-bmid{gap:6px;padding:10px 16px}
/* [menus-0112] the Front vivant on the hub: a large banner of its own (map, season and countdown, the two sides, the week's offensive, your side and REJOINDRE LE FRONT) */
.fzm .fzh-frontrow{min-width:0}
.fzm .fzh-hub .fzh-frontrow .fzw-band{min-height:clamp(170px,22vh,230px);grid-template-columns:minmax(260px,360px) minmax(0,1fr) minmax(230px,auto);border-color:rgba(240,174,46,.4);box-shadow:inset 4px 0 0 var(--amber)}
.fzm .fzh-hub .fzh-frontrow .fzw-band::before{width:64px;height:3px}
.fzm .fzh-hub .fzh-frontrow .fzw-bmap{grid-row:auto}
.fzm .fzh-hub .fzh-frontrow .fzw-bmid{gap:10px;padding:16px 22px}
.fzm .fzh-hub .fzh-frontrow .fzw-bhead b{font-size:clamp(26px,2.2vw,36px);letter-spacing:.12em}
.fzm .fzh-hub .fzh-frontrow .fzw-bpitch{font-size:17px;line-height:1.3;color:#ddd4ba}
.fzm .fzh-hub .fzh-frontrow .fzw-tug-side{font-size:22px}
.fzm .fzh-hub .fzh-frontrow .fzw-tug-side svg{display:block}
.fzm .fzh-hub .fzh-frontrow .fzw-tugbar{height:14px}
.fzm .fzh-hub .fzh-frontrow .fzw-bright{grid-column:auto;display:grid;align-content:center;justify-items:stretch;gap:12px;padding:16px 22px 16px 8px}
.fzm .fzh-hub .fzh-frontrow .fzw-me{text-align:left}
.fzm .fzh-hub .fzh-frontrow .fzw-bacts{display:grid;gap:8px}
.fzm .fzh-hub .fzh-frontrow .fzw-bacts .fzw-btn{min-height:58px;padding:0 26px;font-size:21px}
.fzm .fzh-hub .fzh-frontrow .fzw-bacts .fzw-rankbtn{min-height:48px;font-size:19px;border-color:rgba(242,193,78,.55)}       /* [front-classement] the reserved slot's second entry: « Classement », lighter than the main action */
.fzm .fzh-hub .fzh-frontrow .fzw-bacts .fzw-rankbtn:hover{border-color:#f2c14e}
/* [front-classement] desktop: « Classement » beside the side line, the main action on its own row below: the row keeps its height (the fixed home) */
@media (min-width:1181px){
 .fzm .fzh-hub .fzh-frontrow .fzw-bright{grid-template-columns:minmax(0,1fr) auto;align-items:center;column-gap:10px}
 .fzm .fzh-hub .fzh-frontrow .fzw-bacts{display:contents}
 .fzm .fzh-hub .fzh-frontrow .fzw-bacts>.fzw-btn:not(.fzw-rankbtn){grid-column:1/-1;grid-row:2}
 .fzm .fzh-hub .fzh-frontrow .fzw-bacts>.fzw-rankbtn{grid-column:2;grid-row:1;min-height:44px;padding:0 14px;font-size:16px;letter-spacing:.1em}
}
@media (max-width:1180px){.fzm .fzh-hub .fzh-frontrow .fzw-band{grid-template-columns:minmax(200px,280px) minmax(0,1fr)}.fzm .fzh-hub .fzh-frontrow .fzw-bmap{grid-row:1/3}.fzm .fzh-hub .fzh-frontrow .fzw-bright{grid-column:2;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;padding:0 20px 16px}}
@media (max-width:760px){.fzm .fzh-hub .fzh-frontrow .fzw-band{grid-template-columns:minmax(0,1fr)}.fzm .fzh-hub .fzh-frontrow .fzw-bmap{grid-row:auto;min-height:170px}.fzm .fzh-hub .fzh-frontrow .fzw-bright{grid-column:auto;display:grid;padding:0 16px 16px}.fzm .fzh-hub .fzh-frontrow .fzw-bacts .fzw-btn{width:100%}.fzm .fzh-hub .fzh-frontrow .fzw-tug-side{font-size:18px}.fzm .fzh-hub .fzh-frontrow .fzw-bhead b{font-size:26px}}
@media (min-width:1181px) and (max-height:840px){.fzm .fzh-hub .fzh-frontrow .fzw-band{min-height:160px}.fzm .fzh-hub .fzh-frontrow .fzw-bmid{gap:7px;padding:12px 18px}.fzm .fzh-hub .fzh-frontrow .fzw-bpitch{display:none}.fzm .fzh-hub .fzh-frontrow .fzw-bacts .fzw-btn{min-height:50px;font-size:19px}}
/* the loadout and the weekly tile share the row under it */
@media (min-width:1181px){.fzm .fzh-hub .fzh-row2.has-week{grid-template-columns:minmax(0,.9fr) minmax(0,1.6fr)}}
@media (max-width:1560px){.fzm .fzh-front .fzw-band{grid-template-columns:minmax(140px,190px) minmax(0,1fr)}}
/* ---------- sub-screens: RETOUR + where you are ---------- */
.fzm .fzh-head{display:flex;align-items:center;flex-wrap:wrap;gap:12px 22px;margin-bottom:clamp(14px,1.6vw,24px)}
.fzm .fzh-back{flex:none;min-height:48px;padding:6px 18px 6px 16px;gap:12px}
.fzm .fzh-where{display:grid;gap:2px;min-width:0;flex:1 1 320px}
.fzm .fzh-crumb{display:flex;align-items:center;flex-wrap:wrap;gap:4px 10px;font-size:15px;font-weight:700;letter-spacing:.2em;text-transform:uppercase;color:var(--dim)}
.fzm .fzh-crumb i{font-style:normal;color:var(--amber)}
.fzm .fzh-where .fzm-title{font-size:clamp(30px,2.6vw,44px)}
.fzm .fzh-sub{font-size:18px;line-height:1.25;color:var(--dim)}
.fzm .fzh-tabhead{display:flex;align-items:center;flex-wrap:wrap;gap:10px 18px;margin-bottom:14px}
.fzm .fzh-tabhead .fzh-crumb{font-size:14px}
.fzm .fzm-settings{position:relative;display:flex;flex-direction:column}
/* [menus-0112] settings: a header bar above them (RETOUR first and large, the title, Échap); their own title row gives way to it */
.fzm .fzm-settings>.fzs{flex:1 1 auto;min-height:0;height:auto}
.fzm .fzm-settings:has(>.fzh-sethead) .fzs-head{display:none!important}
.fzm .fzh-sethead{flex:none;display:flex;align-items:center;flex-wrap:wrap;gap:10px 20px;padding:14px clamp(16px,2.4vw,32px);border-bottom:1px solid var(--line);background:linear-gradient(180deg,rgba(6,8,6,.7),rgba(6,8,6,.2))}
.fzm .fzh-sethead{justify-content:space-between;padding-top:10px;padding-bottom:10px}
.fzm .fzh-back.fzh-back--big{min-height:52px;padding:6px 24px 6px 20px;font-size:20px;color:var(--amber)}
.fzm .fzh-back.fzh-back--big::before{background:var(--amber)}
.fzm .fzh-back.fzh-back--big:hover:not(:disabled){color:#17140a}
.fzm .fzh-back.fzh-back--big:hover:not(:disabled)::after{background:var(--amber)}
.fzm .fzh-esc{display:flex;align-items:center;gap:8px;font-size:16px;font-weight:600;color:var(--dim)}
.fzm .fzh-esc kbd{min-width:44px;padding:3px 8px;font:inherit;font-size:14px;font-weight:800;letter-spacing:.08em;text-align:center;text-transform:uppercase;color:var(--white);border:1px solid var(--line-2);border-bottom-width:3px;background:rgba(255,255,255,.06)}
@media (pointer:coarse),(max-width:520px){.fzm .fzh-esc{display:none}}
@media (min-width:1181px) and (max-height:840px){.fzm .fzh-head{margin-bottom:10px}.fzm .fzh-sub{display:none}.fzm .fzh-where .fzm-title{font-size:30px}}
/* solo: the rc7 columns under the head (the side panel's cap counts the taller head) */
@media (min-width:1181px){html.fz2ui .fzh-solo .fzm-side>.fzm-panel{max-height:calc(100vh - 80px - clamp(16px,2.2vw,34px) - 104px - 104px)}}
@media (min-width:1181px) and (max-height:840px){html.fz2ui .fzh-solo .fzm-side>.fzm-panel{max-height:calc(100vh - 80px - clamp(16px,2.2vw,34px) - 62px - 84px)}}
/* friends: 1 create | 2 join + you */
.fzm .fzh-fgrid{display:grid;grid-template-columns:minmax(0,1.75fr) minmax(300px,1fr);gap:clamp(14px,1.6vw,24px);align-items:start}
.fzm .fzh-fside{display:grid;gap:clamp(14px,1.6vw,24px);min-width:0}
.fzm .fzh-step{display:flex;align-items:center;gap:12px;font-size:25px;font-weight:800;letter-spacing:.08em;line-height:1.05;text-transform:uppercase;color:var(--white)}
.fzm .fzh-step i{flex:none;display:grid;place-items:center;width:34px;height:34px;font-size:21px;font-style:normal;color:#17140a;background:linear-gradient(180deg,#ffc650,#e5a024);clip-path:polygon(0 0,100% 0,100% calc(100% - 8px),calc(100% - 8px) 100%,0 100%)}
.fzm .fzh-hint{margin-top:-8px;font-size:17px;line-height:1.25;color:var(--dim)}
.fzm .fzh-pick{display:grid;gap:0;min-width:0}
.fzm :is(.fzh-create,.fzh-qmodes) .fzm-modes{grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.fzm .fzh-qmodes .fzm-modes{grid-template-columns:minmax(0,1fr)}
html.fz2ui :is(.fzh-create,.fzh-qmodes) .fzm-opt{min-height:0;padding:10px 12px 10px 16px}
.fzm :is(.fzh-create,.fzh-qmodes) .fzm-opt-desc,.fzm .fzh-create .fzm-opt .fzm-tag{display:none}
html.fz2ui :is(.fzh-create,.fzh-qmodes) .fzm-opt-name{font-size:20px}
.fzm .fzh-create .fzm-maps{grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}
.fzm .fzh-create .fzm-map-desc{display:none}
.fzm .fzh-create .fzm-map-body{padding:6px 9px 8px}
.fzm .fzh-create .fzm-map-name{font-size:17px}
.fzm .fzh-create .fzm-map .fzm-tag{font-size:11px;padding:0 5px}
/* the sticky CRÉER bar: a fade above it, and the map grid ends clear of it (the last row is fully readable once scrolled) */
.fzm .fzh-create .fzm-cta-wrap{margin:-6px -18px -18px;padding:28px 18px 16px;background:linear-gradient(to bottom,rgba(15,17,13,0),rgba(15,17,13,.96) 26px)}
.fzm .fzh-create .fzm-cta-wrap .fzm-hint{display:none}
.fzm .fzh-create .fzm-maps{padding-bottom:4px}
/* quick: modes | public rooms | you */
.fzm .fzh-qgrid{display:grid;grid-template-columns:minmax(220px,.7fr) minmax(0,2.1fr) minmax(260px,.9fr);gap:clamp(14px,1.6vw,24px);align-items:start}
.fzm .fzh-qmain{display:grid;gap:12px;min-width:0}
.fzm .fzh-qmain .fzo-list{max-height:none}
.fzm .fzh-search{display:flex;align-items:center;flex-wrap:wrap;gap:12px 16px;margin-bottom:clamp(14px,1.6vw,22px);padding:14px 18px;color:var(--white);border:1px solid var(--amber);background:linear-gradient(90deg,rgba(240,174,46,.18),rgba(240,174,46,.03));clip-path:polygon(0 0,100% 0,100% calc(100% - 10px),calc(100% - 10px) 100%,0 100%)}
.fzm .fzh-search .fzm-spin{width:22px;height:22px;border-width:3px}
.fzm .fzh-search div{display:grid;flex:1 1 220px;min-width:0}
.fzm .fzh-search b{font-size:22px;font-weight:800;letter-spacing:.08em;text-transform:uppercase}
.fzm .fzh-search small{font-size:16px;color:var(--sand)}
.fzm .fzh-steps{display:flex;flex-wrap:wrap;gap:4px 18px;margin:6px 0 0;padding:0;list-style:none;font-size:14px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--dim)}
.fzm .fzh-steps li{display:flex;align-items:center;gap:8px}
.fzm .fzh-steps li::before{content:"";flex:none;width:9px;height:9px;border:2px solid currentColor;transform:rotate(45deg)}
.fzm .fzh-steps li.is-on{color:var(--amber)}
.fzm .fzh-steps li.is-done{color:var(--green)}
.fzm .fzh-steps li.is-done::before{background:currentColor}
.fzm .fzh-prog{position:relative;display:block;height:4px;margin-top:8px;overflow:hidden;background:rgba(255,255,255,.1)}
.fzm .fzh-prog i{position:absolute;inset:0;background:linear-gradient(90deg,#e39d22,#ffd27a);transform-origin:0 50%}
.fzm .fzh-prog.is-wake i{transform:scaleX(.03);animation:fzhWake 60s cubic-bezier(.15,.6,.35,1) both}
.fzm .fzh-prog.is-find i{right:auto;width:34%;animation:fzhFind 1.1s ease-in-out infinite}
@keyframes fzhWake{to{transform:scaleX(.94)}}
@keyframes fzhFind{from{transform:translateX(-110%)}to{transform:translateX(310%)}}
@media (prefers-reduced-motion:reduce){.fzm .fzh-prog i{animation:none!important}.fzm .fzh-prog.is-find i{width:100%;opacity:.6}}
html.fzx-rm .fzm .fzh-prog i{animation:none!important}
/* loadout */
.fzm .fzh-lgrid{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:clamp(14px,1.6vw,24px);align-items:start}
.fzm .fzh-cls-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.fzm .fzh-cls{position:relative;display:grid;gap:6px;align-content:start;min-width:0;padding:12px 14px 14px 16px;text-align:left;border:1px solid var(--hair,var(--line));background:rgba(8,10,7,.5);clip-path:polygon(0 0,100% 0,100% calc(100% - 10px),calc(100% - 10px) 100%,0 100%);transition:border-color .12s,background .12s}
.fzm .fzh-cls:hover{border-color:var(--hair2,var(--line-2))}
.fzm .fzh-cls[aria-checked=true]{border-color:var(--amber);background:linear-gradient(180deg,rgba(64,50,18,.9),rgba(28,23,11,.9));box-shadow:inset 0 0 0 1px var(--amber)}
.fzm .fzh-cls-top{display:flex;align-items:center;justify-content:space-between;gap:8px}
.fzm .fzh-cls-top b{font-size:23px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:var(--white)}
.fzm .fzh-cls-d{font-size:15px;line-height:1.25;color:var(--dim)}
.fzm .fzh-cls .fzm-stats{display:grid;gap:5px}
.fzm .fzh-cls .fzm-stat{grid-template-columns:72px minmax(0,1fr) 44px;font-size:14px}
.fzm .fzh-cls[aria-checked=true] .fzm-stat i u{background:var(--amber)}
.fzm .fzh-slot{display:grid;grid-template-columns:104px minmax(0,1fr) auto;gap:14px;align-items:center;min-width:0;padding:10px 0;border-top:1px solid var(--line)}
.fzm .fzh-slot:first-of-type{border-top:0}
.fzm .fzh-slot .fzm-gun{height:52px;color:var(--amber)}
.fzm .fzh-slot .fzm-gun svg{height:42px}
.fzm .fzh-slot canvas{display:block;width:104px;height:52px;border:1px solid var(--line-2)}
.fzm .fzh-slot>div{display:grid;gap:1px;min-width:0}
.fzm .fzh-slot small{font-size:13px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:var(--dim)}
.fzm .fzh-slot b{overflow:hidden;font-size:21px;font-weight:700;line-height:1.1;text-overflow:ellipsis;white-space:nowrap;color:var(--white)}
.fzm .fzh-slot span{font-size:15px;color:var(--dim)}
.fzm .fzh-gx{display:flex;align-items:center;justify-content:center;gap:2px;height:52px;border:1px solid var(--line);background:rgba(0,0,0,.25)}
.fzm .fzh-gx img{width:32px;height:44px;object-fit:contain}
.fzm .fzh-ldone{display:flex;justify-content:flex-end;margin-top:clamp(14px,1.6vw,22px)}
.fzm .fzh-ldone .fzm-btn{min-width:min(100%,300px);min-height:60px;font-size:24px}
/* lobby: the invite link is THE action of a room among friends */
.fzm .fzh-lobbyside{display:flex;align-items:center;gap:10px}
.fzm.fzh-on [data-fid="lobby:invite"]{color:var(--ink)}
.fzm.fzh-on [data-fid="lobby:invite"]::before,.fzm.fzh-on [data-fid="lobby:invite"]::after{background:linear-gradient(180deg,#ffc650,#e5a024)}
.fzm.fzh-on [data-fid="lobby:invite"]:hover::before,.fzm.fzh-on [data-fid="lobby:invite"]:hover::after{background:linear-gradient(180deg,#ffd77a,#f0ae2e)}
.fzm.fzh-on [data-fid="lobby:invite"].is-done{color:#17140a}
/* ---------- first-visit hints: never blocking (only their close button takes the pointer) ---------- */
.fzm .fzh-coach{position:absolute;z-index:4;display:grid;gap:1px;max-width:min(320px,86%);padding:9px 46px 10px 14px;color:#17140a;background:linear-gradient(180deg,#ffd46e,#f0ae2e);clip-path:polygon(0 0,100% 0,100% calc(100% - 10px),calc(100% - 10px) 100%,0 100%);box-shadow:0 6px 24px rgba(0,0,0,.45);pointer-events:none}
.fzm .fzh-coach b{font-size:17px;font-weight:800;letter-spacing:.16em;line-height:1.1;text-transform:uppercase}
.fzm .fzh-coach span{font-size:15px;font-weight:600;line-height:1.2}
.fzm .fzh-coach-x{position:absolute;right:4px;top:50%;width:38px;height:38px;margin-top:-19px;font-size:15px;font-weight:800;line-height:1;color:#17140a;pointer-events:auto;cursor:pointer}
.fzm .fzh-coach-x::before,.fzm .fzh-coach-x::after{content:"";position:absolute;left:50%;top:50%;width:18px;height:3px;margin:-1.5px 0 0 -9px;background:rgba(23,20,10,.7);transform:rotate(45deg)}
.fzm .fzh-coach-x::after{transform:rotate(-45deg)}
@media (pointer:coarse){.fzm .fzh-coach-x{width:44px;height:44px;margin-top:-22px;right:1px}}
.fzm .fzh-coach-x:hover::before,.fzm .fzh-coach-x:hover::after{background:#17140a}
.fzm .fzh-coach-x:focus-visible{outline:2px solid #17140a;outline-offset:-4px}
.fzm .fzh-coach--start{left:clamp(16px,1.6vw,28px);top:clamp(12px,1.2vw,18px)}
.fzm .fzh-card:has(.fzh-coach) .fzh-body{padding-top:calc(clamp(12px,1.2vw,18px) + 80px)}
/* the equipment and Front hints sit inside their block, as its first row (their blocks are cut with clip-path) */
.fzm .fzh-coach--inline{position:relative;grid-column:1/-1;max-width:none;box-shadow:none}
.fzm .fzh-front:has(.fzh-coach){display:grid;gap:10px;align-content:start}
/* ---------- narrow screens ---------- */
@media (max-width:899px){
 .fzm .fzh-cards{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}
 .fzm .fzh-card--quick{grid-column:1/-1}
}
@media (max-height:620px){.fzm .fzh-card{min-height:200px}.fzm .fzh-hub{gap:12px}}
@media (max-width:1180px){
 .fzm .fzh-row2{grid-template-columns:minmax(0,1fr)}
 .fzm .fzh-fgrid,.fzm .fzh-qgrid,.fzm .fzh-lgrid{grid-template-columns:minmax(0,1fr)}
 .fzm .fzh-qmodes .fzm-modes{grid-template-columns:repeat(3,minmax(0,1fr))}
}
@media (max-width:760px){
 .fzm .fzh-cards{grid-template-columns:minmax(0,1fr)}
 .fzm .fzh-card{min-height:178px}
 .fzm .fzh-card--quick{min-height:236px}
 .fzm .fzh-card--quick .fzh-t{font-size:36px}
 .fzm .fzh-t{font-size:28px}
 .fzm .fzh-d{font-size:16px}
 .fzm :is(.is-primary .fzh-go,.fzh-go.is-primary){min-height:50px;padding:0 22px;font-size:19px}
 .fzm .fzh-card--quick .fzh-acts{width:100%}
 .fzm .fzh-card--quick .fzh-go.is-primary{flex:1 1 auto;justify-content:center}
 .fzm .fzh-gearbox{grid-template-columns:52px minmax(0,1fr);row-gap:10px}
 .fzm .fzh-gearbox canvas{width:52px;height:52px}
 .fzm .fzh-gearbtn{grid-column:1/-1}
 .fzm .fzh-front .fzw-band{grid-template-columns:minmax(0,1fr)}
 .fzm .fzh-front .fzw-bmap{min-height:120px}
 .fzm :is(.fzh-create,.fzh-qmodes) .fzm-modes{grid-template-columns:repeat(2,minmax(0,1fr))}
 .fzm .fzh-create .fzm-maps{grid-template-columns:repeat(2,minmax(0,1fr))}
 .fzm .fzh-cls-list{grid-template-columns:minmax(0,1fr)}
 .fzm .fzh-slot{grid-template-columns:72px minmax(0,1fr)}
 .fzm .fzh-slot .fzm-btn{grid-column:1/-1}
 .fzm .fzh-slot canvas{width:72px}
 .fzm .fzh-head{gap:10px}
 .fzm .fzh-sub{font-size:16px}
 .fzm .fzh-ldone .fzm-btn{width:100%}
 .fzm .fzh-coach{max-width:min(300px,92%)}
 /* the three entries first, PASSE and BOUTIQUE after them */
 .fzm .fzh-hub>.fzm-play-head{display:contents}
 .fzm .fzh-hub .fzh-hello{order:-1}
 .fzm .fzh-hello h2{font-size:28px}
 .fzm .fzh-hub .fzh-cards{order:1}
 .fzm .fzh-hub .fzh-frontrow{order:2}
 .fzm .fzh-hub .fzh-row2{order:2}
 .fzm .fzh-hub .fz2-entries{order:3}
 .fzm .fzh-qmodes .fzm-tag{display:none}
}
/* [menus-0112] the home is a fixed page on desktop and landscape screens from 600 px of height (player, 01/12: « on ne doit pas pouvoir descendre
   avec la molette, c'est une page fixe »): the hub fills the menu area exactly, the three entries take the room left, the Front row and the last row
   scale with the height; short screens get compact rows. Below 1181 px of width or 600 px of height (tablets, phones) the hub still scrolls (it cannot fit). */
@media (min-width:1181px) and (min-height:600px){
 .fzm .fzm-main:has(>.fzh-hub){overflow:hidden}
 .fzm .fzh-hub{height:100%;grid-template-rows:auto minmax(0,1fr) auto auto auto;gap:clamp(8px,1.5vh,20px);padding-top:clamp(10px,2vh,30px);padding-bottom:clamp(6px,1.1vh,16px)}
 .fzm .fzh-hub .fzh-cards{min-height:0}
 .fzm .fzh-hub .fzh-card{min-height:0;height:100%}
 .fzm .fzh-hub .fzh-frontrow .fzw-band{height:auto;min-height:clamp(124px,17vh,240px)}       /* as tall as its content needs, the entries above give way */
 .fzm .fzh-hub .fzh-row2{height:clamp(116px,14vh,170px)}
 .fzm .fzh-hub .fzh-row2>*{min-height:0;height:100%}
 .fzm .fzh-hub .fzh-row2.has-week .fzh-gearbox{grid-template-columns:56px minmax(0,1fr) auto;row-gap:0;padding:10px 14px}
 .fzm .fzh-hub .fzh-row2.has-week .fzh-gearbtn{grid-column:auto;min-height:44px}
 .fzm .fzh-hub .fzh-week{min-height:0}
 .fzm .fzh-hub .fzh-legal{padding:0}
}
@media (min-width:1181px) and (min-height:600px) and (max-height:860px){
 .fzm .fzh-hub .fzh-hello h2{font-size:clamp(24px,3.6vh,30px)}
 .fzm .fzh-hub .fzh-hello small{margin-bottom:1px;font-size:13px}
 html.fz2ui .fzm .fzh-hub .fz2-ent{min-height:46px;padding-top:3px;padding-bottom:3px}
 .fzm .fzh-hub .fzh-card .fzh-t{font-size:clamp(26px,4.4vh,40px)}
 .fzm .fzh-hub .fzh-card--quick .fzh-t{font-size:clamp(30px,5.2vh,46px)}
 .fzm .fzh-hub .fzh-card .fzh-d{font-size:16px}
 .fzm .fzh-hub :is(.fzh-main,.fzh-body){gap:3px;padding:clamp(12px,1.4vw,22px)}
 .fzm .fzh-hub :is(.is-primary .fzh-go,.fzh-go.is-primary){min-height:48px;font-size:20px}
 .fzm .fzh-hub .fzh-acts{margin-top:6px}
 .fzm .fzh-hub .fzh-go{margin-top:4px}
 .fzm .fzh-hub .fzh-card:has(.fzh-coach) .fzh-body{padding-top:calc(clamp(12px,1.2vw,18px) + 40px)}
 .fzm .fzh-hub .fzh-coach--start span{display:none}
 .fzm .fzh-hub .fzh-frontrow .fzw-chips,.fzm .fzh-hub .fzh-frontrow .fzw-bpitch{display:none}
 .fzm .fzh-hub .fzh-frontrow .fzw-bmid{gap:6px;padding:10px 18px}
 .fzm .fzh-hub .fzh-frontrow .fzw-bhead b{font-size:26px}
 .fzm .fzh-hub .fzh-frontrow .fzw-tug-side{font-size:19px}
 .fzm .fzh-hub .fzh-frontrow .fzw-bright{gap:8px;padding:10px 18px 10px 6px}
 .fzm .fzh-hub .fzh-frontrow .fzw-bacts .fzw-btn{min-height:48px;font-size:19px}
 .fzm .fzh-hub .fzh-frontrow .fzw-bacts .fzw-rankbtn{min-height:44px;font-size:17px}
 .fzm .fzh-hub .fzh-wk{top:8px}
 .fzm .fzh-hub .fzh-row2{height:clamp(108px,15vh,130px)}       /* the weekly tile keeps its label clear of the item's name */
 .fzm .fzh-hub .fzh-wmain{gap:1px}
 .fzm .fzh-hub .fzh-wrow{margin-top:1px}
 .fzm .fzh-hub .fzh-wmain{padding:8px 14px 9px}
 .fzm .fzh-hub .fzh-wname{font-size:19px}
 .fzm .fzh-hub .fzh-gtext b{font-size:19px}
 .fzm .fzh-hub .fzh-gearbox :is(canvas,img){width:48px;height:48px}
 .fzm .fzh-hub .fzh-row2.has-week .fzh-gearbox{grid-template-columns:48px minmax(0,1fr) auto}
}
/* [plein-ecran] full-screen tip on the home: one line in the footer row, left of the legal links (fixed, so it never moves the page) */
.fzm .fzh-fstip{position:fixed;z-index:5;display:flex;align-items:center;gap:10px;box-sizing:border-box;height:30px;padding:0 6px 0 12px;font-family:'Barlow Condensed',system-ui,sans-serif;font-size:14px;font-weight:600;letter-spacing:.02em;line-height:1;color:#f4ecd8;background:rgba(14,13,10,.82);border:1px solid rgba(240,174,46,.35);border-left:3px solid #f0ae2e;white-space:nowrap;visibility:hidden}
.fzm .fzh-fstip.is-on{visibility:visible}
.fzm .fzh-fstip b{font-weight:800;color:#f0ae2e}
.fzm .fzh-fstip button{font:inherit;font-size:13px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#17140a;background:#f0ae2e;border:0;height:22px;padding:0 10px;cursor:pointer}
.fzm .fzh-fstip button:hover,.fzm .fzh-fstip button:focus-visible{background:#ffc85a;outline:0}
.fzm .fzh-fstip .fzh-fsx{width:22px;padding:0;font-size:14px;letter-spacing:0;color:#a5a18a;background:transparent}
.fzm .fzh-fstip .fzh-fsx:hover,.fzm .fzh-fstip .fzh-fsx:focus-visible{color:#f4ecd8;background:rgba(255,255,255,.08)}
.fzm .fzh-hub.has-fstip .fzh-legal{justify-content:flex-end}
@media (pointer:coarse),(hover:none),(max-width:900px){.fzm .fzh-fstip{display:none!important}}
/* [en-ligne] two entries: JOUER (the mode chips, one big button, the search and waiting states in the card) and Entre amis */
.fzm .fzh-cards{grid-template-columns:minmax(0,1.7fr) minmax(0,1fr)}
.fzm .fzh-chips{display:flex;flex-wrap:wrap;gap:6px;max-width:min(100%,760px);margin:7px 0 3px}
.fzm .fzh-chips>button{min-height:36px;padding:3px 14px;font-size:16px;font-weight:700;letter-spacing:.06em;line-height:1.1;text-transform:uppercase;color:var(--sand);background:rgba(8,10,7,.76);border:1px solid var(--hair2,var(--line-2));clip-path:polygon(0 0,100% 0,100% calc(100% - 8px),calc(100% - 8px) 100%,0 100%);transition:background .12s,border-color .12s,color .12s}
.fzm .fzh-chips>button:hover{color:var(--white);border-color:var(--amber)}
.fzm .fzh-chips>button[aria-checked=true]{color:#17140a;background:linear-gradient(180deg,#ffc650,#e5a024);border-color:var(--amber)}
.fzm .fzh-card--quick .fzh-search{width:min(100%,700px);margin:8px 0 0;background:linear-gradient(90deg,rgba(46,34,10,.94),rgba(16,14,8,.88))}
.fzm .fzh-card--quick .fzh-search.is-down{border-color:#e0492f;background:linear-gradient(90deg,rgba(52,18,12,.94),rgba(16,12,10,.88))}
.fzm .fzh-search .fzh-sbtns{display:flex;flex-wrap:wrap;gap:8px}
.fzm .fzh-card--quick .fzm-alert{width:min(100%,700px);margin-top:6px;pointer-events:auto}
.fzm .fzh-card--quick.is-off .fzh-go{opacity:.5}
@media (max-width:899px){.fzm .fzh-cards{grid-template-columns:minmax(0,1fr)}}
/* [en-ligne] 5/12: up to 940 px high (1440x900, 1536x864, 1600x900 cut the JOUER button otherwise) */
@media (min-width:1181px) and (min-height:600px) and (max-height:940px){.fzm .fzh-hub .fzh-card--quick .fzh-d{display:none}.fzm .fzh-hub .fzh-chips{margin:4px 0 1px}.fzm .fzh-hub .fzh-chips>button{min-height:32px;padding:2px 11px;font-size:15px}.fzm .fzh-hub .fzh-card--quick .fzh-search{padding:8px 12px;margin-top:4px}.fzm .fzh-hub .fzh-card--quick .fzh-search b{font-size:19px}}
@media (max-width:760px){.fzm .fzh-chips>button{min-height:40px;padding:3px 11px;font-size:15px}.fzm .fzh-card--quick{min-height:0}.fzm .fzh-card--quick .fzh-search{width:100%}}
/* [plein-ecran] 10/12 phones (the installed app; in landscape 667x375 to 956x440, upright up to 520 px wide): the home is one fixed page, like on desktop. The owner, 10/12:
   « tu peux pas faire en sorte que ça prenne bien tout l'écran ? » (JOUER MAINTENANT and CRÉER OU REJOINDRE were cut at the bottom, the rest of the
   home below them). In landscape, on eight columns: JOUER on the left, ENTRE AMIS and the week's item on the right, one row of entries (PASSE, BOUTIQUE, the
   Front as a line, ÉQUIPEMENT), the legal links last. Left out here: the title (the lit JOUER tab says it) and the account entry (the top bar's
   chip opens the same panel). Upright, the same pieces in one column (below). Tablets and desktops keep their layout. */
@media (max-width:1180px) and (max-height:500px) and (orientation:landscape),(max-width:520px) and (orientation:portrait){
 .fzm .fzh-hub>.fzm-play-head,.fzm .fzh-hub .fz2-entries,.fzm .fzh-hub .fzh-hello,.fzm .fzh-hub .fzh-cards,.fzm .fzh-hub .fzh-row2{display:contents}
 .fzm .fzh-hub .fzh-hello>:not(.fzd-chip),.fzm .fzh-hub .fzh-acct,.fzm .fzh-hub .fzh-coach--inline{display:none}
 .fzm .fzh-hub .fzh-card{min-height:0;height:auto}
 /* JOUER: tighter, the same order */
 .fzm .fzh-hub :is(.fzh-main,.fzh-body){gap:3px;padding:10px 14px 12px}
 .fzm .fzh-hub .fzh-krow .fzo-pill{min-height:26px}
 .fzm .fzh-hub .fzh-card--quick .fzh-t{font-size:30px}
 .fzm .fzh-hub .fzh-card .fzh-t{font-size:24px}
 .fzm .fzh-hub .fzh-card--friends .fzh-k{display:none}       /* « Avec tes amis » over « Jouer entre amis »: the title alone, room for it on two lines (MIT FREUNDEN SPIELEN) */
 .fzm .fzh-hub .fzh-card .fzh-d{display:none}       /* the titles and CRÉER OU REJOINDRE say it; the line did not fit the shorter card */
 .fzm .fzh-hub .fzh-acts{flex-wrap:nowrap;width:auto;margin-top:6px;gap:8px 10px}
 .fzm .fzh-hub :is(.is-primary .fzh-go,.fzh-go.is-primary){flex:none;min-height:48px;padding:0 18px 0 16px;font-size:18px;letter-spacing:.09em}
 .fzm .fzh-hub .fzh-more{flex:none;min-height:44px;padding:3px 12px}
 /* the mode and map line (play-picker.js): the mode over the map, CHANGER on the right */
 .fzm .fzh-hub .fzpp-hub{margin:6px 0 0}
 .fzm .fzh-hub .fzpp-sum{grid-template-columns:auto minmax(0,1fr) auto;grid-template-areas:"e t g" "e m g";row-gap:2px;min-height:56px;padding:6px 12px 6px 8px}
 .fzm .fzh-hub .fzpp-sum>.fzpp-emb{grid-area:e;width:42px;height:42px}
 .fzm .fzh-hub .fzpp-sum-t{grid-area:t}
 .fzm .fzh-hub .fzpp-sum-t b{font-size:21px}
 .fzm .fzh-hub .fzpp-sum-t small{display:none}
 .fzm .fzh-hub .fzpp-sum-map{grid-area:m;display:flex;align-items:baseline;gap:8px}
 .fzm .fzh-hub .fzpp-sum-map b{font-size:16px}
 .fzm .fzh-hub .fzpp-sum-go{grid-area:g;padding-left:12px;font-size:14px;gap:8px}
 .fzm .fzh-hub .fzh-go{margin-top:4px;font-size:16px}
 .fzm .fzh-hub .fzh-coach--start{left:auto;right:10px;top:10px}       /* first visit: COMMENCE ICI in the card's top-right corner (no room above JOUER MAINTENANT), the server's pill gives way */
 .fzm .fzh-hub .fzh-coach--start span{display:none}
 .fzm .fzh-hub .fzh-card:has(.fzh-coach) .fzh-krow .fzo-pill{display:none}
 .fzm .fzh-hub .fzh-card:has(.fzh-coach) .fzh-body{padding-top:10px}
 .fzm .fzh-hub .fzh-card--quick .fzh-search{padding:8px 12px;margin-top:4px;gap:8px 12px}
 .fzm .fzh-hub .fzh-card--quick .fzh-search b{font-size:19px}
 .fzm .fzh-hub .fzh-card--quick .fzh-search small{font-size:14px;line-height:1.2}
 .fzm .fzh-hub .fzh-card--quick .fzh-steps{display:none}
 .fzm .fzh-hub .fzh-card--quick .fzm-alert{margin-top:4px;padding:6px 10px;font-size:14px;line-height:1.25}
 .fzm .fzh-hub .fzh-card--quick .fzh-body:has(>.fzm-alert) .fzpp-hub{display:none}       /* while an error shows, the mode line gives it its room */
 /* a long message (server down, an error) never hides JOUER's buttons: the card's text scrolls instead (it stays at the bottom while it fits) */
 .fzm .fzh-hub .fzh-card--quick .fzh-body{justify-content:flex-start;min-height:0;overflow-x:hidden;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:none;pointer-events:auto}
 .fzm .fzh-hub .fzh-card--quick .fzh-body::-webkit-scrollbar{display:none}
 .fzm .fzh-hub .fzh-card--quick .fzh-body>:first-child{margin-top:auto}
 /* the entries row: PASSE and BOUTIQUE (ui-theme.js), the Front, ÉQUIPEMENT: one height, a picture, a word, a chevron */
 html.fz2ui .fzm .fzh-hub .fz2-ent{min-width:0;min-height:48px;padding:4px 26px 4px 8px;gap:8px}
 html.fz2ui .fzm .fzh-hub .fz2-ent::after{right:12px}
 html.fz2ui .fzm .fzh-hub .fz2-ent>i{width:32px;height:32px}
 html.fz2ui .fzm .fzh-hub .fz2-ent>i svg{width:20px;height:20px}
 html.fz2ui .fzm .fzh-hub .fz2-ent>span{min-width:0}
 html.fz2ui .fzm .fzh-hub .fz2-ent b{overflow:hidden;font-size:16px;letter-spacing:.08em;text-overflow:ellipsis;white-space:nowrap}
 html.fz2ui .fzm .fzh-hub .fz2-ent small{overflow:hidden;font-size:13px;text-overflow:ellipsis}
 html.fz2ui .fzm .fzh-hub .fz2-ent em{margin-left:5px;padding:0 4px;font-size:10px}
 .fzm .fzh-hub .fzh-frontrow .fzh-front{height:100%}
 .fzm .fzh-hub .fzh-frontrow .fzw-band{display:flex;align-items:center;height:100%;min-height:48px;padding:4px 26px 4px 10px;grid-template-columns:none;box-shadow:inset 3px 0 0 var(--amber)}
 .fzm .fzh-hub .fzh-frontrow .fzw-band::before{width:22px;height:2px}
 .fzm .fzh-hub .fzh-frontrow .fzw-bmid::after{content:"";position:absolute;right:12px;top:50%;width:9px;height:9px;margin-top:-5px;border-right:2px solid #f0ae2e;border-top:2px solid #f0ae2e;transform:rotate(45deg)}
 .fzm .fzh-hub .fzh-frontrow :is(.fzw-bmap,.fzw-bright,.fzw-tug,.fzw-offline,.fzw-chips,.fzw-note,.fzw-bpitch,.fzw-live){display:none}
 .fzm .fzh-hub .fzh-frontrow .fzw-bmid{display:block;min-width:0;padding:0}
 .fzm .fzh-hub .fzh-frontrow .fzw-bhead{display:grid;gap:1px}
 .fzm .fzh-hub .fzh-frontrow .fzw-bhead b{overflow:hidden;font-size:16px;letter-spacing:.08em;line-height:1.05;text-overflow:ellipsis;white-space:nowrap}
 .fzm .fzh-hub .fzh-frontrow .fzw-bhead span{overflow:hidden;font-size:13px;letter-spacing:.06em;text-overflow:ellipsis;white-space:nowrap;text-transform:none;color:#bdb59c}
 .fzm .fzh-hub .fzh-gearbox{position:relative;display:flex;align-items:center;gap:8px;min-height:48px;padding:4px 8px}
 .fzm .fzh-hub .fzh-gearbox :is(canvas,img){flex:none;width:32px;height:32px}
 .fzm .fzh-hub .fzh-gtext{display:none}
 .fzm .fzh-hub .fzh-gearbox .fzh-gearbtn{position:absolute;inset:0;justify-content:flex-start;gap:0;width:auto;min-height:0;padding:0 26px 0 48px;font-size:16px;letter-spacing:.08em}
 .fzm .fzh-hub .fzh-gearbox .fzh-gearbtn::before{background:transparent}
 .fzm .fzh-hub .fzh-gearbox .fzh-gearbtn::after{inset:0;background:transparent}
 .fzm .fzh-hub .fzh-gearbox .fzh-gearbtn:hover:not(:disabled)::after{background:rgba(240,174,46,.08)}
 .fzm .fzh-hub .fzh-gearbox .fzh-gearbtn span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
 .fzm .fzh-hub .fzh-gearbox .fzh-gearbtn .fzh-chev{position:absolute;right:13px;top:50%;width:9px;height:9px;margin-top:-5px;border-width:2px;color:#f0ae2e}
 /* the week's item: shorter, its name and price kept (the time left is in the shop) */
 .fzm .fzh-hub .fzh-week .fzh-wmain{padding:8px 12px 9px;gap:1px}
 .fzm .fzh-hub .fzh-week .fzh-wk{left:12px;top:9px;max-width:calc(100% - 124px);overflow:hidden;font-size:12px;letter-spacing:.16em;text-overflow:ellipsis;white-space:nowrap}
 .fzm .fzh-hub .fzh-week .fzh-wname{max-width:100%;font-size:20px;white-space:nowrap;display:block}
 .fzm .fzh-hub .fzh-week .fzh-wleft{display:none}
 .fzm .fzh-hub .fzh-week .fzh-wrow{margin-top:1px}
 /* the legal links: one line, finger-sized */
 .fzm .fzh-hub .fzh-legal{flex-wrap:nowrap;justify-content:flex-start;gap:0 2px;min-height:44px;padding:0;overflow-x:auto;overflow-y:hidden;scrollbar-width:none}       /* min-height: a scroller in a grid could be squeezed to nothing */
 .fzm .fzh-hub .fzh-legal::-webkit-scrollbar{display:none}
 .fzm .fzh-hub .fzh-legal a{flex:none;justify-content:center;min-width:44px;min-height:44px;padding:0 6px;font-size:14px;white-space:nowrap}
 .fzm .fzh-hub .fzh-legal>:first-child{margin-left:auto}
 .fzm .fzh-hub .fzh-legal>:last-child{margin-right:auto}       /* centred while they fit, scrollable from their first one when they do not */
}
/* [plein-ecran] landscape: eight columns, JOUER on the left, ENTRE AMIS and the week on the right */
@media (max-width:1180px) and (max-height:500px) and (orientation:landscape){
 .fzm .fzm-main:has(>.fzh-hub){overflow:hidden}
 .fzm .fzh-hub{height:100%;grid-template-columns:repeat(8,minmax(0,1fr));grid-template-rows:minmax(0,1.15fr) minmax(0,1fr) auto auto;gap:6px 8px;padding-top:8px;padding-bottom:4px}
 .fzm .fzh-hub .fzh-card--quick{grid-area:1/1/3/6}
 .fzm .fzh-hub .fzh-card--friends{grid-area:1/6/2/-1}
 .fzm .fzh-hub:not(:has(.fzh-week)) .fzh-card--friends{grid-row:1/3}
 .fzm .fzh-hub .fzh-week{grid-area:2/6/3/-1;min-height:0}
 .fzm .fzh-hub [data-fid="home:pass"]{grid-area:3/1/4/3}
 .fzm .fzh-hub [data-fid="home:shop"]{grid-area:3/3/4/5}
 .fzm .fzh-hub .fzh-frontrow{grid-area:3/5/4/7;min-width:0}
 .fzm .fzh-hub .fzh-gearbox{grid-area:3/7/4/9}
 .fzm .fzh-hub .fzh-legal{grid-area:4/1/5/-1}
 /* the daily streak chip, when today's reward waits: first on the last row, the legal links after it (they scroll sideways if they must) */
 .fzm .fzh-hub .fzd-chip{grid-area:4/1/5/3;justify-self:start;max-width:100%;margin:0;overflow:hidden;white-space:nowrap}
 .fzm .fzh-hub:has(.fzd-chip) .fzh-legal{grid-column:3/-1}
}
/* [plein-ecran] upright (the owner, 10/12: « dans l'app pour tel tout rentre dans l'accueil, pas besoin de scroller »): one column, JOUER on top
   with its buttons one under the other, ENTRE AMIS, the week, the four entries two by two, the links. The cards share what height is left
   (their content is never squeezed: on a screen too short for it all, the page scrolls instead of cutting). */
@media (max-width:520px) and (orientation:portrait){
 .fzm .fzh-hub{height:100%;grid-template-columns:repeat(4,minmax(0,1fr));grid-template-rows:minmax(min-content,3fr) minmax(min-content,1fr) minmax(min-content,1fr) auto auto auto;gap:8px;padding-top:10px;padding-bottom:6px}
 .fzm .fzh-hub .fzh-card--quick{grid-area:1/1/2/-1}
 .fzm .fzh-hub .fzh-card--friends{grid-area:2/1/3/-1}
 .fzm .fzh-hub:not(:has(.fzh-week)) .fzh-card--friends{grid-row:2/4}
 .fzm .fzh-hub .fzh-week{grid-area:3/1/4/-1;min-height:100px}       /* under 100 px its name touched its label */
 .fzm .fzh-hub [data-fid="home:pass"]{grid-area:4/1/5/3}
 .fzm .fzh-hub [data-fid="home:shop"]{grid-area:4/3/5/5}
 .fzm .fzh-hub .fzh-frontrow{grid-area:5/1/6/3;min-width:0}
 .fzm .fzh-hub .fzh-gearbox{grid-area:5/3/6/5}
 .fzm .fzh-hub .fzh-legal{grid-area:6/1/7/-1}
 .fzm .fzh-hub .fzd-chip{grid-area:6/1/7/3;justify-self:start;max-width:100%;margin:0;overflow:hidden;white-space:nowrap}
 .fzm .fzh-hub:has(.fzd-chip) .fzh-legal{grid-column:3/-1}
 /* JOUER MAINTENANT across the card, SALONS PUBLICS under it (side by side they need 350 px) */
 .fzm .fzh-hub .fzh-card--quick .fzh-acts{flex-wrap:wrap;width:100%}
 .fzm .fzh-hub .fzh-card--quick :is(.is-primary .fzh-go,.fzh-go.is-primary){flex:1 1 100%;justify-content:center}
 .fzm .fzh-hub .fzh-card--quick .fzh-more{flex:1 1 100%}
 .fzm .fzh-hub .fzpp-sum-go{font-size:0;gap:0}       /* the mode line's chevron alone (as before on phones): the mode and the map get the room */
 /* the links do not fit one line: they slide sideways, the last ones fading at the edge to say so (and clear of it at the end) */
 .fzm .fzh-hub .fzh-legal{padding-right:28px;-webkit-mask:linear-gradient(90deg,#000 calc(100% - 30px),transparent);mask:linear-gradient(90deg,#000 calc(100% - 30px),transparent)}
}
/* [plein-ecran] upright and short (iPhone SE, 667 px): ENTRE AMIS and the week side by side */
@media (max-width:520px) and (max-height:740px) and (orientation:portrait){
 .fzm .fzh-hub{grid-template-rows:minmax(min-content,3fr) minmax(min-content,1fr) auto auto auto;gap:6px 8px;padding-top:8px;padding-bottom:4px}
 .fzm .fzh-hub .fzh-card--friends{grid-area:2/1/3/3}
 .fzm .fzh-hub:not(:has(.fzh-week)) .fzh-card--friends{grid-area:2/1/3/-1}
 .fzm .fzh-hub .fzh-week{grid-area:2/3/3/-1}
 .fzm .fzh-hub [data-fid="home:pass"]{grid-area:3/1/4/3}
 .fzm .fzh-hub [data-fid="home:shop"]{grid-area:3/3/4/5}
 .fzm .fzh-hub .fzh-frontrow{grid-area:4/1/5/3}
 .fzm .fzh-hub .fzh-gearbox{grid-area:4/3/5/5}
 .fzm .fzh-hub .fzh-legal{grid-area:5/1/6/-1}
 .fzm .fzh-hub .fzd-chip{grid-area:5/1/6/3}
 /* the week's item in half the width: its picture, its name, its price and the chevron (its label and rarity line did not fit beside its controls) */
 .fzm .fzh-hub .fzh-week .fzh-wk,.fzm .fzh-hub .fzh-week .fzh-wmeta{display:none}
 .fzm .fzh-hub .fzh-week .fzh-wname{font-size:19px}
 .fzm .fzh-hub .fzh-week .fzh-wprice{white-space:nowrap}
 .fzm .fzh-hub .fzh-week .fzh-wgo{font-size:0;gap:0}
}
/* [plein-ecran] the shortest of them (iPhone 13/14/15, SE): the week's item without its rarity line (its name would touch its label) */
@media (max-width:1180px) and (max-height:400px) and (orientation:landscape){.fzm .fzh-hub .fzh-week .fzh-wmeta{display:none}}
/* [plein-ecran] the narrowest (iPhone SE in landscape, phones under 420 px upright): the entries keep their words, without their pictures */
@media (max-width:700px) and (max-height:500px) and (orientation:landscape),(max-width:419px) and (orientation:portrait){
 html.fz2ui .fzm .fzh-hub .fz2-ent>i,.fzm .fzh-hub .fzh-gearbox :is(canvas,img){display:none}
 html.fz2ui .fzm .fzh-hub .fz2-ent{padding-left:12px}
 .fzm .fzh-hub .fzh-gearbox .fzh-gearbtn{padding-left:12px}
}
`;

export function create(api, deps = {}) {
  const K = api.kit, h = K.h, st = K.st, profile = K.profile, i18n = deps.i18n;
  if (!document.getElementById('fzh-style')) { const s = document.createElement('style'); s.id = 'fzh-style'; s.textContent = CSS; document.head.append(s); }
  K.root.classList.add('fzh-on');
  const li = () => Math.max(0, LANGS.indexOf((i18n && i18n.lang) || 'fr'));
  const L = (k, p) => { let s = (TX[k] && (TX[k][li()] || TX[k][0])) || k; if (p) s = s.replace(/\{(\w+)\}/g, (m, x) => (x in p ? String(p[x]) : m)); return s; };
  const ext = (name, ...a) => K.extPart(name, ...a);
  const GX = globalThis.FZGearData || null;
  const lang = () => (i18n && i18n.lang) || 'fr';

  /* ---------- where we are ---------- */
  st.loFrom = st.loFrom || 'hub';
  function setFlow(f, dir) {
    if (f === 'solo') f = 'hub';       // [en-ligne] no solo screen any more
    const from = st.flow;
    if (from === 'hub' && f !== 'hub' && coachOn && coachOn !== 'none') markSeen(coachOn);
    if (f !== 'hub') coachOn = null;
    if (f === 'loadout' && from !== 'loadout') st.loFrom = st.screen === 'play' ? from : 'hub';
    if (from !== f || dir) K.main.setAttribute('data-fz-dir', dir || (f === 'hub' ? 'back' : 'fwd'));       // menu-anim.js: wipe direction
    st.flow = f; st.screen = 'play';
    st.playMode = 'multi';       // [en-ligne] online only
    K.savePrefs(); K.renderNow();
  }
  function back() {
    K.sfx('ui');
    if (st.screen !== 'play') { const to = st.back === 'loadout' ? 'loadout' : st.flow; st.back = null; setFlow(to, 'back'); return; }
    if (st.flow === 'loadout') { setFlow(st.loFrom && st.loFrom !== 'loadout' ? st.loFrom : 'hub', 'back'); return; }
    if (pick && (st.flow === 'pick' || st.flow === 'pickmap')) { try { if (pick.back()) return; } catch (e) { console.warn('[flow] pick back', e); } }       // [play-picker] the map step goes back to the mode step
    if (ext('quickCancel') || (st.pending && !st.room)) K.cancelPending();       // leaving while a match is being found: stop looking
    setFlow('hub', 'back');
  }
  const overlayOpen = () => [...document.querySelectorAll('#fz-front, #fz-front-pick, [data-fid="shop:screen"], .fzp, .fzm-layer, #fz-flow')].some(e => !e.hidden && e.getClientRects().length > 0);
  function escape(e) {
    const t = e && e.target;
    if (t && t !== document.body && t !== document.documentElement && t !== document && !K.root.contains(t)) return false;       // an overlay handles its own
    if (overlayOpen()) return false;
    const a = document.activeElement;
    if (a && K.root.contains(a) && a.tagName === 'INPUT' && (a.type === 'text' || a.type === '')) { a.blur(); K.main.focus({ preventScroll: true }); return true; }       // first Escape leaves the field
    if (st.screen === 'play') { if ((st.room && st.flow !== 'loadout') || st.flow === 'hub') return false; back(); return true; }
    if (st.screen === 'arsenal' || st.screen === 'outfits' || st.screen === 'classes' || st.screen === 'settings') { back(); return true; }
    return false;
  }
  function tabClick(id) {
    if (id !== 'play') { st.back = null; return false; }
    if (st.screen === 'play' && st.flow === 'hub') return true;
    K.sfx('ui'); st.back = null; setFlow('hub', 'back'); return true;
  }
  const MULTI = new Set(['multi', 'multiplayer', 'multijoueur', 'lobby', 'salon']), FRIENDS = new Set(['friends', 'amis']);
  function shown(asked) {
    if (asked === 'solo') st.flow = 'hub';       // [en-ligne] no solo screen: the home and its JOUER
    else if (asked === 'quick' || asked === 'rapide') st.flow = 'quick';
    else if (FRIENDS.has(asked)) st.flow = 'friends';
    else if (MULTI.has(asked)) st.flow = st.flow === 'quick' || st.flow === 'friends' ? st.flow : 'hub';       // [en-ligne] back from a match started on the home (JOUER): the home
    else if (asked === 'hub' || asked === 'home' || asked === 'accueil') st.flow = 'hub';
    else if (asked === 'loadout' || asked === 'equipement' || asked === 'équipement') { if (st.flow !== 'loadout') st.loFrom = st.flow; st.flow = 'loadout'; }
    if (st.flow === 'solo') st.flow = 'hub';
    st.playMode = 'multi';
  }

  /* ---------- first-visit hints ---------- */
  const COACH = 'frontzero.coach';
  let seen = {}; try { const v = JSON.parse(localStorage.getItem(COACH) || '{}'); if (v && typeof v === 'object') seen = v; } catch { seen = {}; }
  let coachOn = null, coachDrawn = '';
  function markSeen(id) { if (!id || id === 'none' || seen[id]) return; seen[id] = 1; try { localStorage.setItem(COACH, JSON.stringify(seen)); } catch { /* private mode: this session only */ } }
  function coachEl(id, title, text) {
    const fresh = coachDrawn !== id; coachDrawn = id;
    const x = h('button', { type: 'button', class: 'fzh-coach-x', 'data-fid': 'coach:close', 'aria-label': L('coachClose'), title: L('coachClose'), onclick: e => { e.stopPropagation(); K.sfx('ui'); markSeen(id); coachOn = 'none'; const c = e.currentTarget.closest('.fzh-coach'); if (c) c.remove(); } });
    return h('div', { class: `fzh-coach fzh-coach--${id}${id === 'start' ? '' : ' fzh-coach--inline'}${fresh ? ' is-new' : ''}`, role: 'note', 'data-fid': 'coach:' + id }, h('b', { text: title }), h('span', { text: text }), x);
  }
  function coach(quick, gear, front) {
    if (coachOn === null) coachOn = !seen.start ? 'start' : !seen.gear ? 'gear' : !seen.front && !frontSide() ? 'front' : 'none';       // one hint per hub visit
    if (coachOn === 'start') quick.append(coachEl('start', L('coachStartT'), L('coachStartD')));
    else if (coachOn === 'gear') gear.prepend(coachEl('gear', L('coachGearT'), L('coachGearD')));
    else if (coachOn === 'front') front.prepend(coachEl('front', L('coachFrontT'), L('coachFrontD')));
  }
  const frontSide = () => { try { const F = globalThis.FZFront; return !!(F && typeof F.side === 'function' && F.side()); } catch { return false; } };       // front-ui.js

  /* ---------- hub ---------- */
  function card(o) {
    const pic = K.thumb((K.mapOf(o.pic) || {}).env, o.pic);
    if (o.acts) {       // JOUER: real buttons (the mode chips, play now, public rooms); a click anywhere else on the card also plays. [en-ligne] o.search: the search / waiting state replaces the chips and the buttons
      const body = h('div', { class: 'fzh-body' },
        h('span', { class: 'fzh-krow' }, h('span', { class: 'fzh-k', text: o.kicker }), o.pill || null),
        h('b', { class: 'fzh-t', text: o.title }),
        o.search ? null : o.chips || null,
        o.search ? null : h('span', { class: 'fzh-d', text: o.desc }),
        o.meta ? h('span', { class: 'fzh-meta', text: o.meta }) : null,
        o.search || o.alert || null,
        o.search ? null : h('span', { class: 'fzh-acts' }, h('button', { type: 'button', class: 'fzh-go is-primary', 'data-fid': o.fid, onclick: o.onclick }, h('span', { text: o.go })), o.acts));
      const art = h('article', { class: `fzh-card fzh-card--${o.kind} is-split`, 'data-shot': o.pic }, pic, body);
      art.addEventListener('click', e => { if (!e.target.closest('button, a, input, select')) o.onclick(); });
      return art;
    }
    const main = h('button', { type: 'button', class: 'fzh-main' + (o.primary ? ' is-primary' : ''), 'data-fid': o.fid, onclick: o.onclick },
      h('span', { class: 'fzh-k', text: o.kicker }),
      h('b', { class: 'fzh-t', text: o.title }),
      h('span', { class: 'fzh-d', text: o.desc }),
      o.meta ? h('span', { class: 'fzh-meta', text: o.meta }) : null,
      h('span', { class: 'fzh-go' }, h('span', { text: o.go })));
    return h('article', { class: `fzh-card fzh-card--${o.kind}`, 'data-shot': o.pic }, pic, main, o.top && o.top.some(Boolean) ? h('div', { class: 'fzh-top' }, o.top) : null);
  }
  /** [en-ligne] JOUER: one click to a match of the chosen mode. Stays on the home (the card shows the search); waits for the server if it sleeps
      (online-ui.js retries by itself), then joins a running public match or gets a new one with its bots, started at once. */
  function startQuick() {
    if (!K.net || st.pending || ext('quickWaiting')) return true;
    K.sfx('ui');
    st.netError = null;
    if (st.flow !== 'hub' || st.screen !== 'play') setFlow('hub');
    if (!ext('quickNow')) K.render();
    return true;
  }
  /** ANNULER: stops waiting for the server, the search, or the room that just answered (before its match shows). */
  function cancelQuick() {
    K.sfx('ui'); ext('quickCancel');
    if (st.room && st.quickGo) { st.quickGo = 0; try { api.leaveRoom(); } catch (e) { console.warn('[flow] leave', e); } return; }
    st.quickGo = 0; K.cancelPending();
  }
  /** The modes the server plays, as chips (the last one chosen is kept: menu prefs). */
  function modeChips() {
    const list = K.modesFor ? K.modesFor(true) : K.MODES;
    if (!list.some(m => m.id === st.mode)) st.mode = list[0].id;
    return K.radios('hub:mode', K.T('mode.title'), st.mode, list.map(m => ({ id: m.id, kids: K.modeName(m) || m.id })), id => { st.mode = id; K.savePrefs(); K.render(); }, 'fzh-chips');
  }
  /* [play-picker] the Partie rapide choice: mode, then map (play-picker.js); a failure there gives the mode chips back */
  let pick = null;
  try { pick = Pick ? Pick.create({ K, i18n, crumb, setFlow, back, startQuick, FL: L }) : null; } catch (e) { pick = null; console.warn('[flow] play picker', e); }
  function quickChoice() { if (!pick) return null; try { return pick.hubPart(modeChips()); } catch (e) { console.warn('[flow] play picker', e); return null; } }
  /** A text that counts down to the next automatic try (its own 1 s timer, gone with the element). */
  function countdown(at) {
    const el = h('small', null);
    const tick = first => { if (!first && !el.isConnected) return; const s = Math.max(0, Math.ceil((at - Date.now()) / 1000)); el.textContent = at && s ? L('downIn', { s }) : L('downNow'); setTimeout(tick, 1000); };
    tick(true); return el;
  }
  /** The search card: waking the server, finding a room, joining the match; or the server cannot be reached (it retries by itself). ANNULER stops each of them. */
  function searchBlock() {
    const srv = ext('serverState') || {}, wanting = !!ext('quickWaiting'), quickIntent = !!st.lastIntent && typeof st.lastIntent.retry === 'function';
    const finding = st.pending === 'join' && quickIntent, joining = !!st.quickGo && !!st.room;
    if (!wanting && !finding && !joining) return null;
    const down = wanting && srv.state === 'down', waking = wanting && !down && srv.state !== 'ok', step = wanting ? 0 : joining ? 2 : 1;
    const since = waking && srv.quickAt ? Math.max(0, (performance.now() - srv.quickAt) / 1000) : 0;
    const steps = h('ol', { class: 'fzh-steps', 'aria-hidden': 'true' }, [L('stepWake'), L('stepFind'), L('stepJoin')].map((t, i) => h('li', { class: i < step ? 'is-done' : i === step ? 'is-on' : null, text: t })));
    const bar = down ? null : h('span', { class: 'fzh-prog' + (waking ? ' is-wake' : ' is-find'), 'aria-hidden': 'true' }, h('i', { style: waking ? `animation-delay:-${since.toFixed(1)}s` : null }));
    const title = down ? L('down') : waking ? L('stepWake') + '…' : joining ? L('stepJoin') + '…' : L('searching');
    const sub = down ? h('small', null, h('span', { text: L('downD') + ' ' }), countdown(srv.nextAt || 0)) : h('small', { text: waking ? L('wakingLong') : K.modeName(byId(K.MODES, st.mode)) });
    return h('div', { class: 'fzh-search' + (down ? ' is-down' : ''), role: 'status', 'aria-live': 'polite', 'data-fid': down ? 'quick:down' : 'quick:searching' }, down ? null : h('i', { class: 'fzm-spin', 'aria-hidden': 'true' }),
      h('div', null, h('b', { text: title }), sub, steps, bar),
      h('span', { class: 'fzh-sbtns' }, down ? K.button('fzm-btn--sm fzm-btn--primary', 'quick:retry', L('retry'), () => ext('quickRetry')) : null, K.button('fzm-btn--sm', 'quick:cancel', L('cancel'), cancelQuick)));
  }
  function openLoadout() { K.sfx('ui'); setFlow('loadout'); }
  /** The outfit worn: a 3D outfit (ÉCLIPSE, sets, map colourways: name and outfit-shots picture) or the base camo. */
  function wornFit() {
    let s = null; try { s = profile.specialOutfit ? profile.specialOutfit() : null; } catch { s = null; }
    if (s && s.id) { const o = (globalThis.FZOutfitSets || []).find(x => x.id === s.id) || s; return { name: o.name ? (o.colorway ? `${o.name} ${o.colorway}` : o.name) : s.id, shot: new URL('outfit-shots/' + encodeURIComponent(s.id) + '.webp', import.meta.url).href }; }
    const o = byId(OUTFITS, profile.data.outfit); return { name: K.outfitName(o), o };
  }
  const fitPic = (f, w, hh, cls) => { if (!f.shot) return K.camo(f.o, w, hh, cls); const im = h('img', { class: cls + ' fzh-fitpic', alt: '', src: f.shot, width: String(w), height: String(hh) }); im.addEventListener('error', () => im.replaceWith(K.camo(byId(OUTFITS, profile.data.outfit), w, hh, cls))); return im; };
  function gearBox() {
    const P = profile.data, cls = byId(CLASSES, P.cls), w = byId(WEAPONS, P.primary), fit = wornFit();
    return h('section', { class: 'fzh-gearbox', 'aria-label': L('gearT') },
      fitPic(fit, 128, 128, 'fzh-camo'),
      h('div', { class: 'fzh-gtext' }, h('small', { text: L('clsT') }), h('b', { text: K.className(cls) }), h('span', { text: [w && w.name, fit.name].filter(Boolean).join(' · ') })),
      K.button('fzh-gearbtn', 'hub:loadout', [h('span', { text: L('gearBtn') }), h('i', { class: 'fzh-chev', 'aria-hidden': 'true' })], openLoadout));
  }
  /* [vitrine] the weekly tile: one instance for the menu's life (its element is placed again on each render of the hub) */
  let tile = null;
  function weekTile() {
    if (!Tile) return null;
    try { if (/[?&]tile=0(?:&|$)/.test(location.search)) return null; } catch { /* no location */ }       // ?tile=0: the hub without the tile (A/B measures)
    try { if (!tile) tile = Tile.createWeeklyTile({ engine: K.engine, profile, i18n, settings: deps.settings, sfx: K.sfx, outfitName: K.outfitName, openStore: f => (K.openStore ? K.openStore(f) : null) }); return tile.node(); }
    catch (e) { console.warn('[flow] weekly tile', e); return null; }
  }
  /* [eco] 7-day login streak: a closable card opened once a day on the hub (daily-ui.js), and a chip to reopen it while today's reward is not taken */
  let daily = null;
  function dailyCard() {
    if (!Daily) return null;
    try { if (/[?&]daily=0(?:&|$)/.test(location.search)) return null; } catch { /* no location */ }
    try { if (!daily) { daily = Daily.createDaily({ profile, root: K.root, i18n, sfx: K.sfx, toast: K.toast, visible: () => st.screen === 'play' && st.flow === 'hub' }); document.addEventListener('fz-daily', e => { if (e.detail === 'claimed' && st.screen === 'play' && st.flow === 'hub') K.render(); }); } return daily; }
    catch (e) { console.warn('[flow] daily card', e); return null; }
  }
  const PIC = { quick: 'port', friends: 'col-blanc' };       // two pictures that read apart at a glance: orange dusk, snow
  const pic = (k, alt) => (K.mapOf(PIC[k]) ? PIC[k] : alt);
  function hub() {
    const mode = byId(K.MODES, st.mode);
    // [en-ligne] JOUER: the mode chips, the mode's line, JOUER MAINTENANT and the public rooms; while it looks for a match, the search card instead
    const search = K.net ? searchBlock() : null, busy = !!search;
    const choice = K.net ? quickChoice() : null;       // [play-picker] the current mode and map(s) with « Changer » (the mode chips stay inside, hidden)
    const quick = card({ kind: 'quick', fid: 'hub:quick', pic: pic('quick', 'port'), kicker: L('quickK'), title: L('quickT'), desc: choice ? '' : mode ? K.modeDesc(mode) : L('quickD'), go: L('quickGo'), onclick: startQuick,
      pill: ext('statusPill'), chips: K.net ? choice || modeChips() : null, search, alert: busy ? null : K.net ? K.alertBox() : h('div', { class: 'fzm-alert', role: 'alert', text: K.L('m.errNoNet') }),
      acts: K.net ? K.button('fzm-btn--sm fzh-more', 'hub:public', L('quickMore'), () => { K.sfx('ui'); setFlow('quick'); }) : h('span') });
    const friends = card({ kind: 'friends', fid: 'playmode:multi', pic: pic('friends', 'vieille-ville'), kicker: L('friendsK'), title: L('friendsT'), desc: L('friendsD'), go: L('friendsGo'), onclick: () => { K.sfx('ui'); setFlow('friends'); } });
    if (!K.net) quick.classList.add('is-off');
    const gear = gearBox(), front = h('div', { class: 'fzh-front' }), week = weekTile(), dc = dailyCard();
    // DOM order = focus order (keyboard Tab, pad): JOUER first; the title row is drawn above by CSS (order:-1)
    const view = h('div', { class: 'fzm-wrap fzh-view fzh-hub' },
      h('div', { class: 'fzh-cards', role: 'group', 'aria-label': L('hubTitle') }, quick, friends),
      h('div', { class: 'fzh-frontrow' }, front),       // [menus-0112] the Front vivant: a large row of its own under the entries (player, 01/12)
      h('div', { class: 'fzh-row2' + (week ? ' has-week' : '') }, gear, week),
      h('div', { class: 'fzm-play-head' }, h('div', { class: 'fzh-hello' }, h('small', K.tx('nav.play')), h('h2', { text: L('hubTitle') }), dc ? dc.chip() : null), h('div', { class: 'fzh-acct' })),       // ui-theme.js adds PASSE and BOUTIQUE on the right; .fzh-acct: account entry (account-ui.js)
      h('footer', { class: 'fzh-legal' }));       // filled by account-ui.js: Confidentialité · Mentions légales
    fsTip(view);       // [plein-ecran]
    coach(quick, gear, front);
    if (dc) setTimeout(() => { try { if (st.screen === 'play' && st.flow === 'hub') dc.maybeShow(); } catch { /* optional */ } }, 400);       // [eco] once per local day, never steals the focus
    return view;
  }

  /* [plein-ecran] desktop only, not in full screen, until closed with the cross (localStorage). Fixed in the footer row; hidden if it does not fit. */
  const FS_KEY = 'frontzero.fstip';
  const isTouchUi = () => { try { return matchMedia('(pointer:coarse)').matches || matchMedia('(hover:none)').matches || innerWidth <= 900; } catch { return false; } };
  const isFull = () => { try { return !!document.fullscreenElement || matchMedia('(display-mode: fullscreen)').matches; } catch { return false; } };
  const fsClosed = () => { try { return localStorage.getItem(FS_KEY) === '1'; } catch { return false; } };
  function fsTip(view) {
    if (isTouchUi() || fsClosed()) return;
    const tip = h('div', { class: 'fzh-fstip', role: 'note' });
    const msg = L('fsTip'), i = msg.indexOf('F11');
    tip.append(h('span', i < 0 ? { text: msg } : {}));
    if (i >= 0) { const sp = tip.firstChild; sp.append(msg.slice(0, i)); sp.append(h('b', { text: 'F11' })); sp.append(msg.slice(i + 3)); }
    const go = h('button', { type: 'button', text: L('fsBtn') });
    go.addEventListener('click', () => { try { const p = document.documentElement.requestFullscreen(); if (p && p.catch) p.catch(() => {}); } catch { /* refused */ } });
    const x = h('button', { type: 'button', class: 'fzh-fsx', 'aria-label': L('fsClose'), title: L('fsClose'), text: '✕' });
    x.addEventListener('click', () => { try { localStorage.setItem(FS_KEY, '1'); } catch { /* private mode */ } tip.remove(); view.classList.remove('has-fstip'); });
    tip.append(go, x); view.append(tip);
    const place = () => {
      if (!tip.isConnected) { removeEventListener('resize', place); document.removeEventListener('fullscreenchange', place); return; }
      const foot = view.querySelector('.fzh-legal'), main = view.closest('.fzm-main') || view;
      view.classList.remove('has-fstip'); tip.classList.remove('is-on');
      if (isTouchUi() || isFull() || !foot) return;
      const fr = foot.getBoundingClientRect(), mr = main.getBoundingClientRect(), kids = [...foot.children].filter(e => e.getClientRects().length);
      const tw = tip.offsetWidth, left = Math.round(mr.left + parseFloat(getComputedStyle(foot).paddingLeft || 0) + Math.max(0, (fr.left - mr.left)));
      const legalW = kids.length ? kids[kids.length - 1].getBoundingClientRect().right - kids[0].getBoundingClientRect().left : 0;
      const gap = 24, room = fr.width - legalW - gap;
      if (fr.height < 14 || tw > room || fr.top + (fr.height - 30) / 2 < 0) return;
      tip.style.left = Math.round(fr.left) + 'px'; tip.style.top = Math.round(fr.top + (fr.height - 30) / 2) + 'px'; void left;
      view.classList.add('has-fstip'); tip.classList.add('is-on');
    };
    addEventListener('resize', place); document.addEventListener('fullscreenchange', place);
    try { new MutationObserver(() => requestAnimationFrame(place)).observe(view.querySelector('.fzh-legal'), { childList: true }); } catch { /* no footer */ }
    requestAnimationFrame(place); setTimeout(place, 500); setTimeout(place, 1600);
  }

  /* ---------- sub-screens ---------- */
  const TITLES = { friends: ['friendsTitle', 'friendsSub'], quick: ['pubT', 'pubSub'], loadout: ['gearT', 'loadoutSub'] };       // [en-ligne] no solo screen; quick = the public rooms
  function crumb(parts) {
    return h('nav', { class: 'fzh-crumb', 'aria-label': L('crumbLabel') }, parts.map((p, i) => [i ? h('i', { 'aria-hidden': 'true', text: '›' }) : null, h('span', { text: p })]), h('i', { 'aria-hidden': 'true', text: '›' }));
  }
  const backBtn = label => K.button('fzm-btn--sm fzh-back', 'flow:back', [h('i', { class: 'fzh-chev fzh-chev--l', 'aria-hidden': 'true' }), h('span', { text: label || L('back') })], back);
  function head(kind) {
    const [t, s] = TITLES[kind], trail = [K.T('nav.play')];
    if (kind === 'loadout' && st.loFrom && TITLES[st.loFrom]) trail.push(L(TITLES[st.loFrom][0]));
    return h('div', { class: 'fzh-head' }, backBtn(), h('div', { class: 'fzh-where' }, crumb(trail), h('h2', { class: 'fzm-title', text: L(t) }), h('p', { class: 'fzh-sub', text: L(s) })));
  }
  function screen(kind, P) {
    if (kind === 'solo') { st.flow = 'hub'; return hub(); }       // [en-ligne] no offline screen any more
    if (kind === 'friends') return friendsScreen(P);
    if (kind === 'quick') return quickScreen(P);
    if (kind === 'pick' || kind === 'pickmap') {       // [play-picker] step 1 (mode) and step 2 (map); without the module: the home
      let v = null; try { v = pick ? pick.screen(kind === 'pickmap' ? 2 : 1) : null; } catch (e) { v = null; console.warn('[flow] play picker', e); }
      if (v) return v; st.flow = 'hub'; return hub();
    }
    return null;
  }
  function friendsScreen(P) {
    const wrap = h('div', { class: 'fzm-wrap fzm-play fzm-play--multi fzh-view fzh-friends' }, head('friends'));
    if (!K.net) { wrap.append(h('div', { class: 'fzm-alert', role: 'alert', text: K.L('m.errNoNet') })); return wrap; }
    const create = h('section', { class: 'fzm-panel fzh-create' },
      h('h3', { class: 'fzh-step' }, h('i', { text: '1' }), h('span', { text: L('createT') })),
      h('p', { class: 'fzh-hint', text: L('createD') }),
      h('div', { class: 'fzh-pick' }, K.heading(K.T('mode.title')), P.modePicker),
      h('div', { class: 'fzh-pick' }, K.heading(K.T('lobby.map')), P.mapPicker),
      K.multiCta());
    const join = h('section', { class: 'fzm-panel fzh-join' },
      h('h3', { class: 'fzh-step' }, h('i', { text: '2' }), h('span', { text: L('joinT') })),
      h('p', { class: 'fzh-hint', text: L('joinD') }),
      ext('inviteStatus'), K.alertBox(), K.busyLine(), K.joinField());
    const you = h('section', { class: 'fzm-panel fzh-you' }, K.heading(L('youT')), K.nameField(), K.loadoutLine());
    wrap.append(h('div', { class: 'fzh-fgrid' }, create, h('div', { class: 'fzh-fside' }, join, you)));
    return wrap;
  }
  function quickScreen(P) {       // [en-ligne] the public rooms (Salons publics); its quick play shows the same search card as JOUER
    const wrap = h('div', { class: 'fzm-wrap fzm-play fzm-play--multi fzh-view fzh-quick' }, head('quick'));
    if (!K.net) { wrap.append(h('div', { class: 'fzm-alert', role: 'alert', text: K.L('m.errNoNet') })); return wrap; }
    const search = searchBlock(); if (search) wrap.append(search);
    wrap.append(h('div', { class: 'fzh-qgrid' },
      h('section', { class: 'fzh-qmodes' }, K.heading(K.T('mode.title')), P.modePicker),
      h('div', { class: 'fzh-qmain' }, K.alertBox(), ext('browser')),
      h('aside', { class: 'fzm-panel fzh-you' }, K.heading(L('youT')), K.nameField(), K.loadoutLine())));
    return wrap;
  }

  /* ---------- Équipement: class, weapons, combat gear, outfit ---------- */
  function goTab(screen, anchor) {
    K.sfx('ui'); st.back = 'loadout'; K.main.setAttribute('data-fz-dir', 'fwd'); K.go(screen);
    if (anchor) { const el = K.main.querySelector(anchor); if (el) K.main.scrollTop = Math.max(0, el.offsetTop - 16); }       // the weapons, below the combat gear
  }
  const bar = (label, pct, value) => h('span', { class: 'fzm-stat' }, label, h('i', null, h('u', { style: `width:${Math.min(100, Math.max(4, Math.round(pct)))}%` })), h('b', { text: value }));
  function loadout() {
    const P = profile.data;
    const classes = K.radios('lo:class', L('clsT'), P.cls, CLASSES.map(c => ({ id: c.id, cls: 'fzh-cls', kids: [
      h('span', { class: 'fzh-cls-top' }, h('b', { text: K.className(c) }), c.medUse ? h('span', { class: 'fzm-tag fzm-tag--coop', text: K.L('m.medfast') }) : null),
      h('span', { class: 'fzh-cls-d', text: K.classDesc(c) }),
      h('span', { class: 'fzm-stats' },
        bar(h('span', K.tx('stat.health')), c.hp / 1.4, String(c.hp)),
        bar(h('span', K.tx('stat.armor')), c.armor * 1.3, String(c.armor)),
        bar(h('span', K.tx('stat.speed')), (c.spd - 0.7) * 180, `${Math.round(c.spd * 100)} %`))] })),
    id => { if (profile.equip('class', id)) K.syncLoadout(); }, 'fzh-cls-list');
    const slot = (label, w, fid, to) => h('div', { class: 'fzh-slot' }, K.gun(w ? w.id : ''),
      h('div', null, h('small', { text: label }), h('b', { text: w ? w.name : '—' }), h('span', { text: w ? K.weaponType(w) : '' })),
      K.button('fzm-btn--sm', fid, L('change'), () => goTab(to, '.fzm-slots')));
    const gx = (P.gx && typeof P.gx === 'object') ? P.gx : {}, gxIds = ['L', 'T', 'M'].map(s => gx[s]).filter(Boolean);
    const gxNames = GX ? gxIds.map(id => { try { return GX.nameOf(id, lang()); } catch { return id; } }) : [];
    const gearPics = h('span', { class: 'fzh-gx', 'aria-hidden': 'true' }, gxIds.map(id => { const im = h('img', { alt: '', loading: 'lazy', src: new URL('map-shots/gear-' + encodeURIComponent(id) + '.webp', import.meta.url).href }); im.addEventListener('error', () => im.remove()); return im; }));
    const fit = wornFit();
    const arms =h('section', { class: 'fzm-panel fzh-arms' }, K.heading(L('armsT')),
      h('div', null,
        slot(K.slotName(0), byId(WEAPONS, P.primary), 'lo:primary', 'arsenal'),
        slot(K.slotName(1), byId(WEAPONS, P.secondary), 'lo:secondary', 'arsenal'),
        h('div', { class: 'fzh-slot' }, gearPics, h('div', null, h('small', { text: L('combat') }), h('b', { text: gxNames.join(' · ') || '—' })), K.button('fzm-btn--sm', 'lo:gear', L('change'), () => goTab('arsenal'))),
        h('div', { class: 'fzh-slot' }, fitPic(fit, 208, 104, 'fzh-ocamo'), h('div', null, h('small', { text: L('outfit') }), h('b', { text: fit.name })), K.button('fzm-btn--sm', 'lo:outfit', L('change'), () => goTab('outfits')))));
    return h('div', { class: 'fzm-wrap fzh-view fzh-loadout' }, head('loadout'),
      h('div', { class: 'fzh-lgrid' }, h('section', { class: 'fzm-panel fzh-lclass' }, K.heading(L('clsT')), classes), arms),
      h('div', { class: 'fzh-ldone' }, K.button('fzm-btn--primary', 'lo:done', [h('span', { text: L('done') })], back)));
  }
  function loadoutBtn() { return K.button('fzm-btn--sm fzh-gearbtn', 'play:edit', [h('span', { text: L('gearBtn') }), h('i', { class: 'fzh-chev', 'aria-hidden': 'true' })], openLoadout); }

  /* ---------- top tabs (Arsenal, Tenues, Classes, Paramètres): RETOUR + where you are ---------- */
  const TAB_KEY = { arsenal: 'nav.arsenal', outfits: 'nav.outfits', classes: 'nav.classes', settings: 'nav.settings' };
  function tab(view, screen) {
    if (!view || !TAB_KEY[screen]) return null;
    const label = st.back === 'loadout' ? `${L('back')} · ${L('gearT')}` : L('back');
    if (screen === 'settings') {       // [menus-0112] a header bar of its own above the settings: RETOUR first and large, the title, Échap (player, 01/12)
      const old = view.querySelector(':scope>.fzh-sethead'); if (old) old.remove();
      const b = backBtn(label); b.classList.add('fzh-back--big');
      view.prepend(h('div', { class: 'fzh-sethead' }, b,       // [menus-0112] no second PARAMÈTRES title: the lit tab says it (RETOUR stays: asked by the player, it goes back to where the settings were opened from)
        h('span', { class: 'fzh-esc', 'aria-hidden': 'true' }, h('kbd', { text: L('escKey') }), h('span', { text: L('escBack') }))));
      return view;
    }
    const trail = st.back === 'loadout' ? [K.T('nav.play'), L('gearT')] : [K.T('nav.play')];
    const old = view.querySelector(':scope>.fzh-tabhead'); if (old) old.remove();       // the wardrobe view is kept across renders
    if (st.back !== 'loadout') return view;       // [menus-0112] opened from the top bar: no RETOUR (the bar is the way back; Escape still goes back); from ÉQUIPEMENT it is a true sub-level
    view.prepend(h('div', { class: 'fzh-tabhead' }, backBtn(label), crumb(trail)));
    return view;
  }
  /* ---------- lobby ---------- */
  function lobbyCrumb(room) { return crumb([K.T('nav.play'), L(room && room.qk ? 'quickCrumb' : st.flow === 'quick' ? 'pubT' : 'friendsTitle')]); }       // [en-ligne] qk: a quick-play room
  function lobbyAside(room, playing) { void room; return playing ? h('div') : h('div', { class: 'fzh-lobbyside' }, loadoutBtn()); }

  return { hub, screen, loadout, loadoutBtn, tab, tabClick, escape, shown, lobbyCrumb, lobbyAside, back, setFlow, startQuick, get seen() { return seen; } };
}
