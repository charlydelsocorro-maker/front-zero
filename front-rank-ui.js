// FRONT ZÉRO — the season ranking of the living front, client side: the CLASSEMENT view of the war room (podium of the top 3 with their
// rewards, the top 100, my rank, the countdown to the season end, the hall of fame, my title) and the season-end announcements.
// Loaded by front-ui.js only when needed (war room, « Classement » button, an announcement). Pure rendering: front-ui.js fetches
// /api/front/rank (public) and /api/front/rank/me (session) and handles the clicks (data-act). Item names, titles and pictures come from
// exclusive-data.js (shared with the server). Every drawing here is original; the reward pictures are the game's own shots when they exist
// (outfit-shots/, weapon-shots/), else the drawings below.
import { FACTIONS, emblem } from './front-factions.js?v=rc10.22';
import { avatarSvg } from './avatar-art.js?v=rc10.22';
import './exclusive-data.js?v=rc10.22';

const EX = () => globalThis.FZExclusiveData || null;
let TD = null;       // titles-data.js (the season titles' badges, other agent's file): used when present, else the words of exclusive-data.js
import('./titles-data.js?v=rc10.22').then(m => { TD = m && typeof m.titleBadgeHtml === 'function' ? m : null; }).catch(() => { TD = null; });
const tdKnows = id => !!(TD && TD.titleById && TD.titleById(id));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- texts (fr, en, es, de, pt, it) ---------- */
export const TX = {
  rk_tab: ['Classement', 'Ranking', 'Clasificación', 'Rangliste', 'Classificação', 'Classifica'],
  rk_map: ['Carte du front', 'Front map', 'Mapa del frente', 'Frontkarte', 'Mapa da frente', 'Mappa del fronte'],
  rk_title: ['Classement de la saison {n}', 'Season {n} ranking', 'Clasificación de la temporada {n}', 'Rangliste Saison {n}', 'Classificação da temporada {n}', 'Classifica della stagione {n}'],
  rk_sub: ['Tous les joueurs du front, par points de saison. Les 3 premiers gagnent des récompenses uniques.', 'Every player of the front, by season points. The top 3 win unique rewards.', 'Todos los jugadores del frente, por puntos de temporada. Los 3 primeros ganan recompensas únicas.', 'Alle Spieler der Front nach Saisonpunkten. Die ersten 3 gewinnen einzigartige Belohnungen.', 'Todos os jogadores da frente, por pontos de temporada. Os 3 primeiros ganham recompensas únicas.', 'Tutti i giocatori del fronte, per punti stagione. I primi 3 vincono ricompense uniche.'],
  rk_ends: ['Fin de la saison dans', 'Season ends in', 'La temporada termina en', 'Saisonende in', 'A temporada termina em', 'La stagione finisce tra'],
  rk_endAt: ['le {d}', 'on {d}', 'el {d}', 'am {d}', 'a {d}', 'il {d}'],
  rk_d: ['j', 'd', 'd', 'T', 'd', 'g'], rk_h: ['h', 'h', 'h', 'Std', 'h', 'h'], rk_m: ['min', 'min', 'min', 'Min', 'min', 'min'], rk_s: ['s', 's', 's', 's', 's', 's'],
  rk_podium: ['Podium', 'Podium', 'Podio', 'Podium', 'Pódio', 'Podio'],
  rk_free: ['Place à prendre', 'Up for grabs', 'Puesto libre', 'Noch frei', 'Lugar livre', 'Posto libero'],
  rk_pts: ['{n} pts', '{n} pts', '{n} pts', '{n} Pkt', '{n} pts', '{n} pt'],
  rk_list: ['Top 100', 'Top 100', 'Top 100', 'Top 100', 'Top 100', 'Top 100'],
  rk_empty: ['Personne n’est encore classé cette saison : la première partie en ligne te place.', 'Nobody is ranked yet this season: your first online match puts you in.', 'Nadie está clasificado aún: tu primera partida en línea te coloca.', 'Noch niemand ist platziert: dein erstes Online-Match bringt dich hinein.', 'Ninguém está classificado ainda: a tua primeira partida online coloca-te.', 'Nessuno è ancora in classifica: la tua prima partita online ti inserisce.'],
  rk_me: ['Mon rang', 'My rank', 'Mi puesto', 'Mein Rang', 'O meu lugar', 'La mia posizione'],
  rk_of: ['{r}e sur {n}', '#{r} of {n}', '{r}.º de {n}', 'Platz {r} von {n}', '{r}.º de {n}', '{r}° su {n}'],
  rk_first: ['1er sur {n}', '#1 of {n}', '1.º de {n}', 'Platz 1 von {n}', '1.º de {n}', '1° su {n}'],
  rk_gap: ['{p} pts de la 3e place', '{p} pts from 3rd place', 'a {p} pts del 3.º', '{p} Pkt bis Platz 3', 'a {p} pts do 3.º', 'a {p} pt dal 3°'],
  rk_in: ['Tu es sur le podium : tiens jusqu’à la fin !', 'You are on the podium: hold on to the end!', '¡Estás en el podio: aguanta hasta el final!', 'Du stehst auf dem Podium: halte durch bis zum Ende!', 'Estás no pódio: aguenta até ao fim!', 'Sei sul podio: resisti fino alla fine!'],
  rk_guest: ['Connecte-toi pour être classé', 'Sign in to be ranked', 'Inicia sesión para clasificarte', 'Melde dich an, um platziert zu werden', 'Inicia sessão para seres classificado', 'Accedi per entrare in classifica'],
  rk_guestSub: ['Seuls les comptes Google sont classés. Tes points de cette saison suivent ton compte dès la connexion.', 'Only Google accounts are ranked. This season’s points follow your account as soon as you sign in.', 'Solo se clasifican las cuentas de Google. Tus puntos de esta temporada siguen a tu cuenta al conectarte.', 'Nur Google-Konten werden platziert. Deine Punkte dieser Saison gehen bei der Anmeldung auf dein Konto über.', 'Só as contas Google são classificadas. Os teus pontos desta temporada passam para a tua conta ao iniciar sessão.', 'Solo gli account Google sono in classifica. I punti di questa stagione passano al tuo account appena accedi.'],
  rk_signin: ['Se connecter', 'Sign in', 'Iniciar sesión', 'Anmelden', 'Iniciar sessão', 'Accedi'],
  rk_nopts: ['Pas encore classé : joue une partie en ligne pour ton camp.', 'Not ranked yet: play an online match for your side.', 'Aún sin clasificar: juega una partida en línea por tu bando.', 'Noch nicht platziert: spiele ein Online-Match für deine Seite.', 'Ainda não classificado: joga uma partida online pelo teu lado.', 'Non ancora in classifica: gioca una partita online per la tua parte.'],
  rk_excl: ['Retiré du classement par un administrateur.', 'Removed from the ranking by an administrator.', 'Retirado de la clasificación por un administrador.', 'Von einem Administrator aus der Rangliste entfernt.', 'Retirado da classificação por um administrador.', 'Rimosso dalla classifica da un amministratore.'],
  rk_pick: ['Choisis un camp pour entrer dans le classement.', 'Choose a side to enter the ranking.', 'Elige un bando para entrar en la clasificación.', 'Wähle eine Seite, um in die Rangliste zu kommen.', 'Escolhe um lado para entrar na classificação.', 'Scegli una parte per entrare in classifica.'],
  rk_rew: ['Récompenses de la saison {n}', 'Season {n} rewards', 'Recompensas de la temporada {n}', 'Belohnungen Saison {n}', 'Recompensas da temporada {n}', 'Ricompense della stagione {n}'],
  rk_r1: ['Tenue exclusive', 'Exclusive uniform', 'Uniforme exclusivo', 'Exklusive Uniform', 'Uniforme exclusivo', 'Uniforme esclusiva'],       // [podium-voir] the owner: no word about the detail
  rk_r2: ['Camouflage exclusif, sur toutes les armes', 'Exclusive camo, on every weapon', 'Camuflaje exclusivo, en todas las armas', 'Exklusive Tarnung, für alle Waffen', 'Camuflagem exclusiva, em todas as armas', 'Mimetica esclusiva, su tutte le armi'],
  rk_r3: ['2 000 Éclats', '2,000 Éclats', '2.000 Éclats', '2.000 Éclats', '2 000 Éclats', '2.000 Éclats'],
  rk_one: ['Un seul exemplaire au monde', 'Only one in the world', 'Un solo ejemplar en el mundo', 'Nur ein Exemplar weltweit', 'Um único exemplar no mundo', 'Un solo esemplare al mondo'],
  rk_never: ['Jamais vendu', 'Never sold', 'Nunca a la venta', 'Nie im Verkauf', 'Nunca vendido', 'Mai in vendita'],
  rk_plus: ['+ titre « {t} » et photo Laurier', '+ title “{t}” and the Laurel picture', '+ título «{t}» y foto Laurel', '+ Titel „{t}“ und Lorbeer-Bild', '+ título «{t}» e foto Louro', '+ titolo «{t}» e foto Alloro'],
  rk_soon: ['Récompense à venir', 'Reward coming soon', 'Recompensa próximamente', 'Belohnung folgt', 'Recompensa em breve', 'Ricompensa in arrivo'],
  // [podium-voir] the reward cards open a viewer (front-reward-view.js)
  rv_see: ['Voir', 'View', 'Ver', 'Ansehen', 'Ver', 'Vedi'],
  rv_aria: ['Voir : {n}', 'View: {n}', 'Ver: {n}', 'Ansehen: {n}', 'Ver: {n}', 'Vedi: {n}'],
  rv_close: ['Fermer', 'Close', 'Cerrar', 'Schließen', 'Fechar', 'Chiudi'],
  rv_k: ['Podium · Saison {n}', 'Podium · Season {n}', 'Podio · Temporada {n}', 'Podium · Saison {n}', 'Pódio · Temporada {n}', 'Podio · Stagione {n}'],
  rv_p1: ['1re place', '1st place', '1.er puesto', '1. Platz', '1.º lugar', '1° posto'],
  rv_p2: ['2e place', '2nd place', '2.º puesto', '2. Platz', '2.º lugar', '2° posto'],
  rv_p3: ['3e place', '3rd place', '3.er puesto', '3. Platz', '3.º lugar', '3° posto'],
  rk_fame: ['Tableau d’honneur', 'Hall of fame', 'Cuadro de honor', 'Ehrentafel', 'Quadro de honra', 'Albo d’oro'],
  rk_fameNone: ['Les trois premiers de chaque saison resteront gravés ici.', 'Each season’s top three will stay engraved here.', 'Los tres primeros de cada temporada quedarán grabados aquí.', 'Die ersten drei jeder Saison bleiben hier verewigt.', 'Os três primeiros de cada temporada ficarão gravados aqui.', 'I primi tre di ogni stagione resteranno incisi qui.'],
  rk_season: ['Saison {n}', 'Season {n}', 'Temporada {n}', 'Saison {n}', 'Temporada {n}', 'Stagione {n}'],
  rk_myTitle: ['Mon titre', 'My title', 'Mi título', 'Mein Titel', 'O meu título', 'Il mio titolo'],
  rk_noTitle: ['Aucun', 'None', 'Ninguno', 'Keiner', 'Nenhum', 'Nessuno'],
  rk_titleHint: ['Affiché à côté de ton pseudo : salon, fin de partie, classement.', 'Shown next to your name: lobby, end of match, ranking.', 'Se muestra junto a tu nombre: sala, fin de partida, clasificación.', 'Neben deinem Namen: Lobby, Spielende, Rangliste.', 'Mostrado junto ao teu nome: sala, fim de partida, classificação.', 'Mostrato accanto al tuo nome: stanza, fine partita, classifica.'],
  rk_off: ['Classement indisponible sur ce serveur.', 'Ranking unavailable on this server.', 'Clasificación no disponible en este servidor.', 'Rangliste auf diesem Server nicht verfügbar.', 'Classificação indisponível neste servidor.', 'Classifica non disponibile su questo server.'],
  rk_wait: ['Chargement du classement…', 'Loading the ranking…', 'Cargando la clasificación…', 'Rangliste wird geladen…', 'A carregar a classificação…', 'Caricamento della classifica…'],
  // season-end announcements
  an_end: ['Saison {n} terminée', 'Season {n} is over', 'Temporada {n} terminada', 'Saison {n} beendet', 'Temporada {n} terminada', 'Stagione {n} conclusa'],
  an_win: ['{f} remporte la guerre : {a} territoires contre {b}', '{f} wins the war: {a} territories to {b}', '{f} gana la guerra: {a} territorios contra {b}', '{f} gewinnt den Krieg: {a} zu {b} Gebieten', '{f} vence a guerra: {a} territórios contra {b}', '{f} vince la guerra: {a} territori contro {b}'],
  an_draw: ['Égalité parfaite sur le front', 'A perfect draw on the front', 'Empate perfecto en el frente', 'Perfektes Unentschieden an der Front', 'Empate perfeito na frente', 'Pareggio perfetto sul fronte'],
  an_pod: ['Le podium de la saison', 'The season’s podium', 'El podio de la temporada', 'Das Podium der Saison', 'O pódio da temporada', 'Il podio della stagione'],
  an_next: ['La saison {n} commence. Fin dans {d}.', 'Season {n} begins. Ends in {d}.', 'Empieza la temporada {n}. Termina en {d}.', 'Saison {n} beginnt. Ende in {d}.', 'Começa a temporada {n}. Termina em {d}.', 'Inizia la stagione {n}. Finisce tra {d}.'],
  an_me: ['Tu termines {r} de la saison {n} !', 'You finish {r} in season {n}!', '¡Terminas {r} en la temporada {n}!', 'Du wirst {r} in Saison {n}!', 'Terminas em {r} na temporada {n}!', 'Finisci {r} nella stagione {n}!'],
  an_r1: ['1er', '1st', '1.º', 'Erster', '1.º', '1°'], an_r2: ['2e', '2nd', '2.º', 'Zweiter', '2.º', '2°'], an_r3: ['3e', '3rd', '3.º', 'Dritter', '3.º', '3°'],
  an_got: ['Ce qui est à toi, sur tous tes appareils :', 'Yours now, on every device:', 'Ya es tuyo, en todos tus dispositivos:', 'Jetzt deins, auf allen Geräten:', 'Agora é teu, em todos os dispositivos:', 'Ora è tuo, su tutti i dispositivi:'],
  an_pic: ['Photo de profil exclusive', 'Exclusive profile picture', 'Foto de perfil exclusiva', 'Exklusives Profilbild', 'Foto de perfil exclusiva', 'Foto profilo esclusiva'],
  an_see: ['Voir le classement', 'See the ranking', 'Ver la clasificación', 'Rangliste ansehen', 'Ver a classificação', 'Vedi la classifica'],
  an_ok: ['Continuer', 'Continue', 'Continuar', 'Weiter', 'Continuar', 'Continua'],
  an_nobody: ['Personne n’était classé.', 'Nobody was ranked.', 'Nadie estaba clasificado.', 'Niemand war platziert.', 'Ninguém estava classificado.', 'Nessuno era in classifica.'],
  an_soonAll: ['Ta récompense arrive avec une prochaine version : elle t’est réservée.', 'Your reward comes with a coming version: it is kept for you.', 'Tu recompensa llega con una próxima versión: está reservada para ti.', 'Deine Belohnung kommt mit einer nächsten Version: sie ist für dich reserviert.', 'A tua recompensa chega numa próxima versão: está reservada para ti.', 'La tua ricompensa arriva con una prossima versione: è riservata a te.'],
};

/* ---------- styles ---------- */
export const CSS = `
.fzw-vtabs{display:flex;gap:4px;margin-left:8px}
.fzw-vtab{min-height:44px;padding:0 18px;font:inherit;font-size:17px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:var(--dim);background:none;border:1px solid transparent;border-bottom:3px solid transparent;cursor:pointer}
.fzw-vtab:hover{color:var(--white);border-color:var(--hair)}
.fzw-vtab[aria-selected="true"]{color:var(--amber);border-bottom-color:var(--amber);background:linear-gradient(180deg,transparent,rgba(240,174,46,.1))}
.fzk{display:grid;grid-template-columns:minmax(0,1.18fr) minmax(330px,.82fr);gap:clamp(12px,1.4vw,22px);padding:clamp(12px,1.6vw,24px) clamp(14px,2.4vw,36px);min-height:0;overflow:auto;align-content:start}
.fzk-col{display:grid;align-content:start;gap:clamp(10px,1.2vw,16px);min-width:0}
.fzk-head{position:relative;display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:10px 24px;padding:16px 20px;border:1px solid rgba(240,174,46,.45);background:radial-gradient(420px 160px at 92% 50%,rgba(240,174,46,.16),transparent 70%),linear-gradient(160deg,rgba(48,38,14,.75),rgba(14,13,9,.94) 60%);clip-path:polygon(0 0,100% 0,100% calc(100% - 14px),calc(100% - 14px) 100%,0 100%);overflow:hidden}
.fzk-head::after{content:"";position:absolute;inset:0;background:repeating-linear-gradient(135deg,rgba(240,174,46,.05) 0 10px,transparent 10px 22px);pointer-events:none}
.fzk-head h3{margin:0;font-size:clamp(24px,2vw,32px);font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:var(--white);line-height:1.05}
.fzk-head p{margin:4px 0 0;font-size:16px;color:var(--sand);line-height:1.3;max-width:560px}
.fzk-cdw{display:grid;justify-items:end;gap:2px;text-align:right;position:relative;z-index:1}
.fzk-cdw small{font-size:13px;font-weight:800;letter-spacing:.22em;text-transform:uppercase;color:var(--amber)}
.fzk-cd{display:flex;gap:6px;align-items:baseline;font-variant-numeric:tabular-nums;color:var(--white)}
.fzk-cd b{font-size:clamp(30px,2.6vw,42px);font-weight:800;line-height:1;text-shadow:0 0 18px rgba(240,174,46,.35)}
.fzk-cd i{font-style:normal;font-size:15px;font-weight:700;color:var(--dim);margin-right:6px;letter-spacing:.06em}
.fzk-cdw span{font-size:14px;color:var(--dim);letter-spacing:.04em}
/* podium */
.fzk-pod{position:relative;padding:18px 18px 16px;border:1px solid var(--hair);background:radial-gradient(520px 260px at 50% 0%,rgba(242,193,78,.13),transparent 70%),linear-gradient(180deg,rgba(26,28,22,.96),rgba(10,11,9,.96));clip-path:polygon(0 0,100% 0,100% calc(100% - 14px),calc(100% - 14px) 100%,0 100%)}
.fzk-pods{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));align-items:end;gap:12px}
.fzk-p{display:grid;justify-items:center;gap:6px;min-width:0;text-align:center}
.fzk-p.r1{order:2}.fzk-p.r2{order:1}.fzk-p.r3{order:3}
.fzk-av{position:relative;display:grid;place-items:center;width:84px;height:84px;border-radius:50%;background:#0c0e0b;box-shadow:0 0 0 3px var(--mc),0 0 26px -4px var(--mc)}
.fzk-p.r1 .fzk-av{width:104px;height:104px}
.fzk-av svg.fzav{width:100%;height:100%;border-radius:50%}
.fzk-av .lau{position:absolute;left:-16%;top:-16%;width:132%;height:132%;pointer-events:none}
.fzk-av .no{font-size:34px;font-weight:800;color:var(--mc);opacity:.6}
.fzk-p b.n{max-width:100%;font-size:20px;font-weight:800;letter-spacing:.04em;color:var(--white);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.fzk-p.r1 b.n{font-size:24px}
.fzk-p .pt{font-size:15px;font-weight:700;color:var(--sand);letter-spacing:.06em;font-variant-numeric:tabular-nums}
.fzk-ped{position:relative;width:100%;display:grid;place-items:center;color:#14110a;font-size:46px;font-weight:800;line-height:1;background:linear-gradient(180deg,var(--mh),var(--mc) 38%,var(--md));clip-path:polygon(6% 0,94% 0,100% 100%,0 100%);box-shadow:inset 0 2px 0 rgba(255,255,255,.4)}
.fzk-ped::after{content:"";position:absolute;left:0;right:0;top:0;height:40%;background:linear-gradient(180deg,rgba(255,255,255,.28),transparent)}
.fzk-p.r1 .fzk-ped{height:96px}.fzk-p.r2 .fzk-ped{height:72px}.fzk-p.r3 .fzk-ped{height:56px;font-size:38px}
.fzk-p.r1{--mc:#f2c14e;--mh:#fff0b8;--md:#9c6c12}.fzk-p.r2{--mc:#cfd7e0;--mh:#ffffff;--md:#6f7a86}.fzk-p.r3{--mc:#d99a5b;--mh:#ffd9b0;--md:#7c4720}
.fzk-p.is-free .fzk-av{box-shadow:0 0 0 2px var(--mc);opacity:.55}
.fzk-p.is-free b.n{color:var(--dim);font-weight:700;font-size:16px;letter-spacing:.1em;text-transform:uppercase}
.fzk-p.is-me b.n{color:var(--amber)}
.fzk-ti{display:inline-flex;align-items:center;gap:5px;max-width:100%;padding:1px 8px;font-size:12.5px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--tc,#f2c14e);border:1px solid currentColor;background:rgba(0,0,0,.35);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;clip-path:polygon(5px 0,100% 0,calc(100% - 5px) 100%,0 100%)}
.fzk-ti::before{content:"";flex:none;width:6px;height:6px;background:currentColor;transform:rotate(45deg)}
.fzk-ti.is-td{padding:0;border:0;background:none;clip-path:none;max-width:100%}
.fzk-ti.is-td::before{display:none}
.fzk-ti.is-td>.fz-title{max-width:100%;overflow:hidden;text-overflow:ellipsis}
/* reward cards under the podium */
.fzk-rew{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-top:14px}
.fzk-rc{position:relative;display:grid;align-content:start;gap:6px;padding:10px 10px 12px;border:1px solid color-mix(in srgb,var(--mc) 55%,transparent);background:linear-gradient(180deg,color-mix(in srgb,var(--mc) 12%,#0d0e0b),#0b0c0a 70%);min-width:0}
.fzk-rc.r1{order:2;--mc:#f2c14e}.fzk-rc.r2{order:1;--mc:#cfd7e0}.fzk-rc.r3{order:3;--mc:#d99a5b}
.fzk-shot{position:relative;display:block;width:100%;aspect-ratio:16/10;overflow:hidden;background:#090a08;border:1px solid rgba(255,255,255,.08)}
.fzk-shot>svg,.fzk-shot>img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.fzk-rc b{font-size:16px;font-weight:800;letter-spacing:.03em;color:var(--white);line-height:1.15}
.fzk-rc small{font-size:13.5px;color:var(--sand);line-height:1.25}
.fzk-rc .tag{justify-self:start;font-size:11.5px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#14110a;background:var(--mc);padding:1px 7px}
.fzk-rc .soon{justify-self:start;font-size:11.5px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:var(--amber);border:1px dashed var(--amber);padding:1px 7px}
.fzk-rc .rk{position:absolute;top:-1px;right:-1px;padding:2px 8px;font-size:14px;font-weight:800;color:#14110a;background:var(--mc)}
/* [podium-voir] a reward card (and a gift of the season-end announcement) opens its viewer: pointer, lift, ring, the « VOIR » cue */
.fzk-rc[data-act],.fzk-abox .gift[data-act]{cursor:pointer;outline:none;-webkit-tap-highlight-color:transparent;transition:border-color .15s,box-shadow .15s,transform .15s}
.fzk-rc[data-act]:hover,.fzk-rc[data-act]:focus-visible,.fzk-abox .gift[data-act]:hover,.fzk-abox .gift[data-act]:focus-visible{border-color:var(--mc,#f2c14e);box-shadow:0 0 0 1px var(--mc,#f2c14e),0 10px 28px -12px var(--mc,#f2c14e);transform:translateY(-2px)}
.fzk-rc[data-act]:focus-visible,.fzk-abox .gift[data-act]:focus-visible{box-shadow:0 0 0 2px var(--amber),0 10px 28px -12px var(--mc,#f2c14e)}
.fzk-rc[data-act]:active,.fzk-abox .gift[data-act]:active{transform:none}
.fzk-rc[data-act] .fzk-shot>:is(svg,img),.fzk-abox .gift[data-act] .fzk-shot>:is(svg,img){transition:transform .35s ease}
.fzk-rc[data-act]:hover .fzk-shot>:is(svg,img),.fzk-abox .gift[data-act]:hover .fzk-shot>:is(svg,img){transform:scale(1.045)}
.fzk-see{position:absolute;right:6px;bottom:6px;z-index:1;display:inline-flex;align-items:center;gap:5px;padding:3px 9px 3px 7px;font-size:12px;font-weight:800;line-height:1.1;letter-spacing:.16em;text-transform:uppercase;color:var(--white);background:rgba(8,9,7,.8);border:1px solid color-mix(in srgb,var(--mc,#f2c14e) 70%,transparent);clip-path:polygon(0 0,100% 0,100% calc(100% - 6px),calc(100% - 6px) 100%,0 100%);pointer-events:none}
.fzk-see svg{flex:none;width:15px;height:15px;color:var(--mc,#f2c14e)}
:is(.fzk-rc,.fzk-abox .gift)[data-act]:is(:hover,:focus-visible) .fzk-see{color:#14110a;background:var(--mc,#f2c14e)}
:is(.fzk-rc,.fzk-abox .gift)[data-act]:is(:hover,:focus-visible) .fzk-see svg{color:#14110a}
@media (prefers-reduced-motion:reduce){:is(.fzk-rc,.fzk-abox .gift)[data-act],:is(.fzk-rc,.fzk-abox .gift)[data-act] .fzk-shot>:is(svg,img){transition:none}:is(.fzk-rc,.fzk-abox .gift)[data-act]:hover,:is(.fzk-rc,.fzk-abox .gift)[data-act] .fzk-shot>:is(svg,img){transform:none!important}}
html.fzx-rm :is(.fzk-rc,.fzk-abox .gift)[data-act],html.fzx-rm :is(.fzk-rc,.fzk-abox .gift)[data-act] .fzk-shot>:is(svg,img){transition:none;transform:none!important}
/* my place, my title */
.fzk-me{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:6px 16px;padding:14px 18px;border:1px solid var(--hair2);background:linear-gradient(90deg,rgba(240,174,46,.14),rgba(14,15,12,.94) 55%)}
.fzk-me .big{font-size:40px;font-weight:800;color:var(--amber);line-height:1;font-variant-numeric:tabular-nums}
.fzk-me .big small{font-size:16px;color:var(--dim);margin-left:4px}
.fzk-me b{display:block;font-size:18px;font-weight:800;letter-spacing:.06em;color:var(--white)}
.fzk-me span{display:block;font-size:15px;color:var(--sand)}
.fzk-me.is-guest{grid-template-columns:auto minmax(0,1fr) auto;border-color:rgba(240,174,46,.55)}
.fzk-me.is-guest svg{width:42px;height:42px;color:var(--amber)}
.fzk-tis{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.fzk-tis button{min-height:40px;padding:0 12px;font:inherit;font-size:14px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--sand);background:rgba(0,0,0,.35);border:1px solid var(--hair2);cursor:pointer}
.fzk-tis button[aria-pressed="true"]{color:#14110a;background:var(--tc,#f2c14e);border-color:var(--tc,#f2c14e)}
/* the list */
.fzk-list{display:grid;padding:0;margin:0;list-style:none;max-height:min(62vh,640px);overflow:auto;border-top:1px solid var(--hair)}
.fzk-row{display:grid;grid-template-columns:44px 36px minmax(0,1fr) auto auto;align-items:center;gap:10px;min-height:46px;padding:4px 10px;border-bottom:1px solid rgba(236,226,198,.07);font-size:17px}
.fzk-row .r{font-weight:800;color:var(--dim);font-variant-numeric:tabular-nums;text-align:right}
.fzk-row.t1 .r{color:#f2c14e}.fzk-row.t2 .r{color:#cfd7e0}.fzk-row.t3 .r{color:#d99a5b}
.fzk-row .nm{display:flex;align-items:center;gap:8px;min-width:0}
.fzk-row .nm b{font-weight:700;color:var(--white);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.fzk-row .nm .fzk-ti{font-size:11px;padding:0 6px}
.fzk-row .sd{display:flex;align-items:center}
.fzk-row .pt{font-weight:800;color:var(--sand);font-variant-numeric:tabular-nums;text-align:right;min-width:72px}
.fzk-row.is-me{background:linear-gradient(90deg,rgba(240,174,46,.22),rgba(240,174,46,.06));box-shadow:inset 3px 0 0 var(--amber)}
.fzk-row.is-me .nm b{color:var(--amber)}
.fzk-row.is-pin{position:sticky;bottom:0;background:#1b170c;border-top:1px solid var(--amber)}
.fzk-gap{padding:2px 10px;font-size:14px;color:var(--dim);text-align:center;letter-spacing:.3em}
.fzk-row svg.fzav{width:32px;height:32px}
.fzk-empty{padding:18px 6px;font-size:16px;color:var(--sand);line-height:1.35}
/* hall of fame */
.fzk-fame{display:grid;gap:8px}
.fzk-fs{display:grid;grid-template-columns:auto minmax(0,1fr);gap:4px 14px;align-items:center;padding:8px 10px;border:1px solid var(--hair);background:rgba(0,0,0,.25)}
.fzk-fs>b{font-size:15px;font-weight:800;letter-spacing:.16em;text-transform:uppercase;color:var(--amber);white-space:nowrap}
.fzk-fs ol{display:flex;flex-wrap:wrap;gap:4px 14px;margin:0;padding:0;list-style:none}
.fzk-fs li{display:flex;align-items:center;gap:6px;font-size:15px;color:var(--white)}
.fzk-fs li i{font-style:normal;font-weight:800}
.fzk-fs li.r1 i{color:#f2c14e}.fzk-fs li.r2 i{color:#cfd7e0}.fzk-fs li.r3 i{color:#d99a5b}
.fzk-fs li svg.fzav{width:24px;height:24px}
/* announcements */
.fzk-ann{position:fixed;inset:0;z-index:30;display:grid;place-items:center;padding:16px;background:radial-gradient(900px 600px at 50% 40%,rgba(242,193,78,.16),transparent 70%),rgba(5,6,5,.88);color:var(--sand);overflow:auto}
.fzk-ann *{box-sizing:border-box}
.fzk-abox{position:relative;width:min(760px,100%);display:grid;gap:14px;justify-items:center;padding:clamp(18px,3vw,34px);text-align:center;border:1px solid rgba(240,174,46,.6);background:linear-gradient(170deg,rgba(52,40,14,.92),rgba(12,12,9,.97) 55%);clip-path:polygon(0 0,100% 0,100% calc(100% - 18px),calc(100% - 18px) 100%,0 100%)}
.fzk-abox::before{content:"";position:absolute;left:0;top:0;width:64px;height:3px;background:var(--amber)}
.fzk-abox small.k{font-size:14px;font-weight:800;letter-spacing:.3em;text-transform:uppercase;color:var(--amber)}
.fzk-abox h2{margin:0;font-size:clamp(32px,4.4vw,56px);font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:var(--white);line-height:1}
.fzk-abox h2.me{color:#f2c14e;text-shadow:0 0 30px rgba(242,193,78,.45)}
.fzk-abox p{margin:0;font-size:18px;line-height:1.35}
.fzk-abox .pods{width:100%;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));align-items:end;gap:10px}
.fzk-abox .pods .fzk-ped{height:48px;font-size:30px}.fzk-abox .pods .r1 .fzk-ped{height:66px}.fzk-abox .pods .r2 .fzk-ped{height:56px}
.fzk-abox .pods .fzk-av{width:64px;height:64px}.fzk-abox .pods .r1 .fzk-av{width:78px;height:78px}
.fzk-abox .gifts{width:100%;display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}
.fzk-abox .gift{display:grid;align-content:start;gap:6px;padding:8px;border:1px solid rgba(242,193,78,.4);background:rgba(0,0,0,.3);text-align:left}
.fzk-abox .gift .fzk-shot.cen{display:grid;place-items:center;background:radial-gradient(circle at 50% 45%,rgba(242,193,78,.28),#0b0b08 70%)}
.fzk-abox .gift .fzk-shot.cen>*{position:static}
.fzk-abox .gift .fzk-shot.cen .fzk-ti{font-size:15px;padding:4px 12px;max-width:92%}
.fzk-abox .gift b{font-size:15px;color:var(--white)}.fzk-abox .gift small{font-size:13px;color:var(--dim)}
.fzk-abox .acts{display:flex;gap:10px;flex-wrap:wrap;justify-content:center}
.fzk-abox .burst{position:absolute;inset:0;pointer-events:none;background:conic-gradient(from 0deg at 50% 30%,transparent 0 20deg,rgba(242,193,78,.07) 20deg 30deg,transparent 30deg 60deg,rgba(242,193,78,.06) 60deg 70deg,transparent 70deg 110deg,rgba(242,193,78,.07) 110deg 120deg,transparent 120deg 360deg);animation:fzkSpin 24s linear infinite}
@keyframes fzkSpin{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.fzk-abox .burst{animation:none}}
html.fzx-rm .fzk-abox .burst,html.fzw-still .fzk-abox .burst{animation:none}
@media (max-width:1180px){.fzk{grid-template-columns:minmax(0,1fr)}.fzk-list{max-height:none}}
@media (max-width:760px){.fzk-head{grid-template-columns:1fr}.fzk-cdw{justify-items:start;text-align:left}.fzk-cd b{font-size:28px}.fzk-pods{gap:6px}.fzk-av{width:62px;height:62px}.fzk-p.r1 .fzk-av{width:76px;height:76px}.fzk-p b.n{font-size:16px}.fzk-p.r1 b.n{font-size:18px}.fzk-p .pt{font-size:13px}
 .fzk-ti{max-width:100%}.fzk-ped{font-size:32px}.fzk-p.r1 .fzk-ped{height:70px}.fzk-p.r2 .fzk-ped{height:54px}.fzk-p.r3 .fzk-ped{height:42px;font-size:28px}.fzk-ti{font-size:10.5px;padding:1px 5px}
 .fzk-rew{grid-template-columns:1fr;gap:8px}.fzk-rc{grid-template-columns:120px minmax(0,1fr);align-items:center;gap:4px 10px}.fzk-rc .fzk-shot{grid-row:1/5}.fzk-rc.r1{order:1}.fzk-rc.r2{order:2}.fzk-rc.r3{order:3}
 .fzk-row{grid-template-columns:34px 30px minmax(0,1fr) auto;gap:8px;font-size:16px}.fzk-row .sd{display:none}.fzk-row .pt{min-width:56px}.fzk-row .nm{flex-wrap:wrap;gap:2px 6px}
 .fzk-me{grid-template-columns:auto minmax(0,1fr);padding:12px 14px}.fzk-me .fzw-btn{grid-column:1/-1}.fzw-vtabs{order:3;width:100%;margin:0}.fzw-vtab{flex:1;padding:0 8px;font-size:15px}
 .fzk-abox .pods .fzk-av{width:52px;height:52px}.fzk-abox .pods .r1 .fzk-av{width:62px;height:62px}}
@media (pointer:coarse){.fzw-vtab{min-height:44px}.fzk-tis button{min-height:44px}}
`;

/* ---------- drawings ---------- */
let SEQ = 0;
/** A laurel wreath around a portrait (gold). */
export function laurel(color = '#f2c14e') {
  const u = 'fzl' + (++SEQ).toString(36);
  let leaves = '';       // two branches rising along the sides, from the lower diagonals to the top (nothing below the portrait)
  for (let i = 0; i < 8; i++) {
    const th = (138 + i * 15) * Math.PI / 180, r = 55, x = 60 + Math.cos(th) * r, y = 60 + Math.sin(th) * r, rot = (138 + i * 15) + 90 - 28;
    for (const [cx, rr] of [[x, rot], [120 - x, 180 - rot]]) leaves += `<ellipse cx="${cx.toFixed(1)}" cy="${y.toFixed(1)}" rx="9.5" ry="3.8" transform="rotate(${rr.toFixed(1)} ${cx.toFixed(1)} ${y.toFixed(1)})" fill="url(#${u})"/>`;
  }
  return `<svg class="lau" viewBox="0 0 120 120" aria-hidden="true"><defs><linearGradient id="${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3c4"/><stop offset=".5" stop-color="${color}"/><stop offset="1" stop-color="#8a5c0c"/></linearGradient></defs>${leaves}</svg>`;
}
/** Fallback picture of the champion's outfit: a helmeted silhouette in a gold frame. */
function outfitArt(n) {
  const u = 'fzo' + (++SEQ).toString(36);
  return `<svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>
    <radialGradient id="${u}g" cx=".5" cy=".42" r=".7"><stop offset="0" stop-color="#5a4517"/><stop offset=".55" stop-color="#1d180c"/><stop offset="1" stop-color="#0a0a07"/></radialGradient>
    <linearGradient id="${u}m" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0b8"/><stop offset=".45" stop-color="#f2c14e"/><stop offset="1" stop-color="#7d560f"/></linearGradient>
    <linearGradient id="${u}b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2b2f27"/><stop offset="1" stop-color="#11130f"/></linearGradient></defs>
    <rect width="320" height="200" fill="url(#${u}g)"/>
    ${[...Array(9)].map((_, i) => `<path d="M160 86 L${(160 + Math.cos(i * 0.7 - 2.9) * 260).toFixed(0)} ${(86 + Math.sin(i * 0.7 - 2.9) * 260).toFixed(0)}" stroke="#f2c14e" stroke-opacity=".07" stroke-width="22"/>`).join('')}
    <path d="M96 200 C100 150 122 132 160 128 C198 132 220 150 224 200Z" fill="url(#${u}b)" stroke="url(#${u}m)" stroke-width="2.4"/>
    <path d="M126 200 L136 146 L160 162 L184 146 L194 200" fill="none" stroke="url(#${u}m)" stroke-width="2"/>
    <path d="M142 150 h36 v10 h-36z" fill="url(#${u}m)" opacity=".85"/>
    <path d="M138 118 C136 92 146 72 160 72 C174 72 184 92 182 118 C176 128 144 128 138 118Z" fill="#20231d"/>
    <path d="M128 98 C128 64 146 52 160 52 C174 52 192 64 192 98 C182 92 138 92 128 98Z" fill="url(#${u}b)" stroke="url(#${u}m)" stroke-width="2.6"/>
    <path d="M132 96 h56" stroke="url(#${u}m)" stroke-width="3"/>
    <path d="M144 108 h32 l-4 7 h-24z" fill="#f2c14e" opacity=".55"/>
    <path d="M118 176 l-6 22 M202 176 l6 22" stroke="url(#${u}m)" stroke-width="2"/>
    <g transform="translate(160 34)"><path d="M0 -12 L3.5 -3.5 L12 -3 L5.5 2.5 L7.5 11 L0 6.5 L-7.5 11 L-5.5 2.5 L-12 -3 L-3.5 -3.5Z" fill="url(#${u}m)"/></g>
    <text x="300" y="186" text-anchor="end" font-family="Barlow Condensed,Arial Narrow,Arial,sans-serif" font-size="22" font-weight="800" fill="#f2c14e" letter-spacing="2">S${n}</text></svg>`;
}
/** Fallback picture of the vice-champion's camo: a rifle wearing it. */
function finishArt(n) {
  const u = 'fzf' + (++SEQ).toString(36);
  const gun = 'M22 96 L64 92 L70 84 L150 82 L158 74 L196 74 L200 82 L262 82 L266 78 L300 78 L300 90 L270 92 L268 100 L206 102 L200 118 L178 118 L170 104 L150 104 L140 130 L112 136 L104 128 L116 104 L72 106 L64 116 L30 118 Z';
  let st = ''; for (let i = -10; i < 30; i++) st += `<path d="M${i * 16} 0 L${i * 16 + 90} 200" stroke="${i % 3 === 0 ? '#e9eef4' : i % 3 === 1 ? '#8b96a3' : '#3c4450'}" stroke-width="${i % 3 === 0 ? 4 : 9}"/>`;
  return `<svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>
    <radialGradient id="${u}g" cx=".5" cy=".5" r=".7"><stop offset="0" stop-color="#2a3038"/><stop offset="1" stop-color="#0a0b0c"/></radialGradient>
    <clipPath id="${u}c"><path d="${gun}"/></clipPath><linearGradient id="${u}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
    <rect width="320" height="200" fill="url(#${u}g)"/><path d="M0 160 L320 140 L320 200 L0 200Z" fill="#000" opacity=".25"/>
    <g transform="translate(0 6)"><g clip-path="url(#${u}c)"><rect width="320" height="200" fill="#59626e"/>${st}<rect width="320" height="200" fill="url(#${u}s)"/></g>
    <path d="${gun}" fill="none" stroke="#cfd7e0" stroke-width="2"/></g>
    <text x="300" y="186" text-anchor="end" font-family="Barlow Condensed,Arial Narrow,Arial,sans-serif" font-size="22" font-weight="800" fill="#cfd7e0" letter-spacing="2">S${n}</text></svg>`;
}
/** 2 000 Éclats: a cut crystal. */
function eclatsArt() {
  const u = 'fze' + (++SEQ).toString(36);
  const F = [['160,30 196,64 160,70', '#bff6ff'], ['160,30 124,64 160,70', '#7fd7f2'], ['124,64 160,70 160,168', '#2f8fc0'], ['196,64 160,70 160,168', '#56b8e0'], ['124,64 104,88 160,168', '#1d5f8f'], ['196,64 216,88 160,168', '#3c8fc4']];
  return `<svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><radialGradient id="${u}g" cx=".5" cy=".45" r=".7"><stop offset="0" stop-color="#21465a"/><stop offset="1" stop-color="#07090b"/></radialGradient></defs>
    <rect width="320" height="200" fill="url(#${u}g)"/>${[...Array(12)].map((_, i) => `<path d="M160 96 L${(160 + Math.cos(i * 0.52) * 240).toFixed(0)} ${(96 + Math.sin(i * 0.52) * 240).toFixed(0)}" stroke="#bff6ff" stroke-opacity=".06" stroke-width="16"/>`).join('')}
    ${F.map(([p, c]) => `<polygon points="${p}" fill="${c}" stroke="#e8fbff" stroke-opacity=".5" stroke-width="1"/>`).join('')}
    <polygon points="70,120 82,108 94,120 82,148" fill="#56b8e0" opacity=".8"/><polygon points="236,112 246,102 256,112 246,136" fill="#7fd7f2" opacity=".8"/>
    <text x="160" y="194" text-anchor="middle" font-family="Barlow Condensed,Arial Narrow,Arial,sans-serif" font-size="30" font-weight="800" fill="#e8fbff" letter-spacing="2">2 000</text></svg>`;
}

/* ---------- helpers ---------- */
/** A title next to a name: the badge of titles-data.js when it knows the title, else a tag in the podium's metal. full: the long words. */
export function titleTag(id, lang, full) {
  const X = EX(); if (!X || !id || X.kindOf(id) !== 'title') return '';
  if (tdKnows(id)) return `<span class="fzk-ti is-td" data-title="${esc(id)}">${TD.titleBadgeHtml(id, lang, { short: !full, size: 16 })}</span>`;
  return `<span class="fzk-ti" style="--tc:${X.titleColor(id)}" data-title="${esc(id)}">${esc(X.titleName(id, lang, !full))}</span>`;
}
const titleWords = (id, lang) => (tdKnows(id) ? TD.titleLabel(id, lang) : EX() ? EX().titleName(id, lang) : id);
const sideEmb = (s, size) => (FACTIONS[s] ? emblem(FACTIONS[s], size) : '');
const fmtN = (n, lang) => { try { return Number(n).toLocaleString(lang || 'fr').replace(/[  ]/g, ' '); } catch { return String(n); } };
/** The countdown parts of ms. */
export function cdParts(ms) { ms = Math.max(0, ms); return { d: Math.floor(ms / 864e5), h: Math.floor(ms % 864e5 / 36e5), m: Math.floor(ms % 36e5 / 6e4), s: Math.floor(ms % 6e4 / 1e3) }; }
export function cdHtml(ms, L) { const p = cdParts(ms), two = v => String(v).padStart(2, '0'); return `<b>${p.d}</b><i>${esc(L('rk_d'))}</i><b>${two(p.h)}</b><i>${esc(L('rk_h'))}</i><b>${two(p.m)}</b><i>${esc(L('rk_m'))}</i><b>${two(p.s)}</b><i>${esc(L('rk_s'))}</i>`; }

/** [podium-voir] What the reward of place 1..3 of season n is, for its card and its viewer (front-reward-view.js):
    { place, n, kind: 'outfit' | 'finish' | 'ec', id, name, sub, art (the drawing, HTML), pic (the game's own shot or null), soon, tag, plus, metal }. */
export function rewardInfo(place, n, items, L, lang) {
  const X = EX(), s = items || (X ? X.season(n) : null); if (!s || !(place >= 1 && place <= 3)) return null;
  const ti = s.titles ? s.titles[place - 1] : '', plus = L('rk_plus', { t: titleWords(ti, lang) });
  let kind, id = null, name, sub, art, pic = null, soon = false;
  if (place === 1) { kind = 'outfit'; id = s.outfit.id; name = X ? X.itemName(id, lang) : id; sub = L('rk_r1'); art = outfitArt(n); pic = s.outfit.pic; soon = !s.outfit.shipped; }
  else if (place === 2) { kind = 'finish'; id = s.finish.id; name = X ? X.itemName(id, lang) : id; sub = L('rk_r2'); art = finishArt(n); pic = s.finish.pic; soon = !s.finish.shipped; }
  else { kind = 'ec'; name = L('rk_r3'); sub = 'Éclats'; art = eclatsArt(); }
  const tag = place < 3 ? L(soon ? 'rk_soon' : 'rk_one') : L('rk_never');
  return { place, n, kind, id, name, sub, art, pic: pic && !soon ? pic : null, soon, tag, plus, metal: ['#f2c14e', '#cfd7e0', '#d99a5b'][place - 1] };
}
/** The small « VOIR » cue on a picture that opens the viewer (an eye, the word). */
const seeCue = L => `<span class="fzk-see" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M1.8 12C4.6 6.9 8 4.6 12 4.6s7.4 2.3 10.2 7.4C19.4 17.1 16 19.4 12 19.4S4.6 17.1 1.8 12Z"/><circle cx="12" cy="12" r="3.4" fill="currentColor"/></svg>${esc(L('rv_see'))}</span>`;
/** One reward card (a button: front-ui.js opens the viewer, data-act="reward"). place 1..3, n: season. */
function rewardCard(place, n, items, L, lang) {
  const r = rewardInfo(place, n, items, L, lang); if (!r) return '';
  const img = r.pic ? `<img src="${esc(r.pic)}" alt="" loading="lazy" onerror="this.remove()">` : '';
  return `<div class="fzk-rc r${place}" role="button" tabindex="0" aria-haspopup="dialog" aria-label="${esc(L('rv_aria', { n: r.name }))}" data-act="reward" data-place="${place}" data-fid="front:rank:reward:${place}"><span class="rk">${place}</span><span class="fzk-shot">${r.art}${img}${seeCue(L)}</span><b>${esc(r.name)}</b><small>${esc(r.sub)}</small>`
    + `<span class="${r.soon ? 'soon' : 'tag'}">${esc(r.tag)}</span><small>${esc(r.plus)}</small></div>`;
}
function podiumPlace(place, e, L, lang, meP) {
  const empty = !e, me = e && meP && e.p === meP;
  const av = empty ? `<span class="no">?</span>` : avatarSvg(e.av || 'casque', 104);
  return `<div class="fzk-p r${place}${empty ? ' is-free' : ''}${me ? ' is-me' : ''}" data-fid="front:rank:podium:${place}"><span class="fzk-av">${av}${place === 1 ? laurel() : ''}</span>`
    + `<b class="n">${empty ? esc(L('rk_free')) : esc(e.p)}</b>${e && e.ti ? titleTag(e.ti, lang) : ''}${e ? `<span class="pt">${esc(L('rk_pts', { n: fmtN(e.pts, lang) }))} ${sideEmb(e.s, 18)}</span>` : ''}`
    + `<span class="fzk-ped">${place}</span></div>`;
}

/**
 * The CLASSEMENT view. d: { rank (GET /api/front/rank or null), me (GET /api/front/rank/me or null), signedIn, side, off (no ranking here),
 * now (server time), lang, pseudo (mine) }. L: the text function (front-ui.js, these texts merged in).
 */
export function rankHtml(d, L) {
  const lang = d.lang || 'fr', R = d.rank;
  if (d.off) return `<div class="fzk"><div class="fzk-col"><p class="fzk-empty">${esc(L('rk_off'))}</p></div></div>`;
  if (!R) return `<div class="fzk"><div class="fzk-col"><p class="fzk-empty">${esc(L('rk_wait'))}</p></div></div>`;
  const s = R.season || {}, n = s.n || 1, top = R.top || [], meP = d.me && d.me.linked ? d.pseudo : null;
  const endTxt = (() => { try { return new Date(s.end).toLocaleString(lang, { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }); } catch { return ''; } })();
  const head = `<section class="fzk-head" data-fid="front:rank:head"><div><h3>${esc(L('rk_title', { n }))}</h3><p>${esc(L('rk_sub'))}</p></div>`
    + `<div class="fzk-cdw"><small>${esc(L('rk_ends'))}</small><span class="fzk-cd" data-end="${s.end || 0}" data-fid="front:rank:countdown">${cdHtml((s.end || 0) - (d.now || Date.now()), L)}</span><span>${esc(L('rk_endAt', { d: endTxt }))} (Paris)</span></div></section>`;
  const pod = `<section class="fzk-pod" data-fid="front:rank:podium"><h3 class="fzw-h">${esc(L('rk_podium'))} · ${esc(L('rk_rew', { n }))}</h3><div class="fzk-pods">${[1, 2, 3].map(p => podiumPlace(p, top[p - 1], L, lang, meP)).join('')}</div>`
    + `<div class="fzk-rew">${[1, 2, 3].map(p => rewardCard(p, n, R.items, L, lang)).join('')}</div></section>`;
  // my place
  let mine;
  if (!d.signedIn) mine = `<section class="fzk-me is-guest" data-fid="front:rank:guest"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg><div><b>${esc(L('rk_guest'))}</b><span>${esc(L('rk_guestSub'))}</span></div><button type="button" class="fzw-btn" data-act="signin" data-fid="front:rank:signin">${esc(L('rk_signin'))}</button></section>`;
  else {
    const m = d.me || {}, has = Number.isInteger(m.rank);
    const line = !d.side ? L('rk_pick') : m.why === 'excluded' ? L('rk_excl') : !has ? L('rk_nopts') : m.rank <= 3 ? L('rk_in') : top[2] ? L('rk_gap', { p: fmtN(Math.max(0, top[2].pts - (m.pts | 0) + 1), lang) }) : L('rk_in');
    mine = `<section class="fzk-me" data-fid="front:rank:me"><span class="big">${has ? '#' + m.rank : '—'}${has ? `<small>/ ${fmtN(m.total, lang)}</small>` : ''}</span><div><b>${esc(L('rk_me'))}${has ? ' · ' + esc(L('rk_pts', { n: fmtN(m.pts, lang) })) : ''}</b><span>${esc(line)}</span></div>${!d.side ? `<button type="button" class="fzw-btn" data-act="pick">${esc(L('pickNow'))}</button>` : ''}</section>`;
  }
  // my title
  let tis = '';
  if (d.signedIn && d.me && Array.isArray(d.me.titles) && d.me.titles.length) {
    const cur = d.me.title || null, X = EX();
    tis = `<section class="fzw-panel fzw-box" data-fid="front:rank:titles"><h3 class="fzw-h">${esc(L('rk_myTitle'))}</h3><div class="fzk-tis"><button type="button" data-act="title" data-title="" aria-pressed="${cur ? 'false' : 'true'}">${esc(L('rk_noTitle'))}</button>`
      + d.me.titles.map(t => `<button type="button" data-act="title" data-title="${esc(t)}" aria-pressed="${cur === t ? 'true' : 'false'}" style="--tc:${X ? X.titleColor(t) : '#f2c14e'}">${esc(titleWords(t, lang))}</button>`).join('') + `</div><p class="fzw-note" style="margin:8px 0 0">${esc(L('rk_titleHint'))}</p></section>`;
  }
  // list (top 100), my row pinned when I am further down
  const row = (e, pin) => `<li class="fzk-row t${e.r <= 3 ? e.r : 0}${meP && e.p === meP ? ' is-me' : ''}${pin ? ' is-pin' : ''}" data-fid="front:rank:row:${e.r}"><span class="r">${e.r}</span>${avatarSvg(e.av || 'casque', 32)}<span class="nm"><b>${esc(e.p)}</b>${e.ti ? titleTag(e.ti, lang) : ''}</span><span class="sd">${sideEmb(e.s, 22)}</span><span class="pt">${esc(fmtN(e.pts, lang))}</span></li>`;
  let list = top.length ? top.map(e => row(e)).join('') : `<li class="fzk-empty">${esc(L('rk_empty'))}</li>`;
  if (meP && d.me && Number.isInteger(d.me.rank) && d.me.rank > top.length) list += `<li class="fzk-gap" aria-hidden="true">···</li>` + row({ r: d.me.rank, p: meP, av: d.av, s: d.me.side, pts: d.me.pts, ti: d.me.title }, true);
  const listBox = `<section class="fzw-panel fzw-box" data-fid="front:rank:list"><h3 class="fzw-h">${esc(L('rk_list'))} · ${esc(fmtN(R.total || 0, lang))}</h3><ol class="fzk-list">${list}</ol></section>`;
  // hall of fame
  const fame = (R.fame || []).slice().reverse();
  const fameBox = `<section class="fzw-panel fzw-box" data-fid="front:rank:fame"><h3 class="fzw-h">${esc(L('rk_fame'))}</h3><div class="fzk-fame">${fame.length ? fame.map(f => `<div class="fzk-fs"><b>${esc(L('rk_season', { n: f.n }))}</b><ol>${(f.pod || []).map(p => `<li class="r${p.r}"><i>${p.r}</i>${avatarSvg(p.av || 'casque', 24)}${esc(p.p)}${p.ti ? titleTag(p.ti, lang) : ''}</li>`).join('') || `<li>${esc(L('an_nobody'))}</li>`}</ol></div>`).join('') : `<p class="fzw-note" style="margin:0">${esc(L('rk_fameNone'))}</p>`}</div></section>`;
  return `<div class="fzk" data-fid="front:rank"><div class="fzk-col">${head}${pod}</div><div class="fzk-col">${mine}${tis}${listBox}${fameBox}</div></div>`;
}

/**
 * The season-end announcement. h: the closed season (GET /api/front hist entry with pod), next: the new season, mine: { r } when this account is
 * on the podium (personal version), pend: pending reward ids. -> HTML of the overlay content.
 */
export function announceHtml(h, next, mine, L, lang, now, pend) {
  const n = h.n || Number(String(h.id || '').replace(/\D/g, '')) || 1, pod = h.pod || [];
  const win = h.winner === 'A' || h.winner === 'B' ? L('an_win', { f: FACTIONS[h.winner].name, a: h[h.winner], b: h[h.winner === 'A' ? 'B' : 'A'] }) : L('an_draw');
  const left = next && next.end ? Math.max(0, next.end - (now || Date.now())) : 0, p = cdParts(left);
  const nextLine = next && next.n ? L('an_next', { n: next.n, d: `${p.d} ${L('rk_d')} ${p.h} ${L('rk_h')}` }) : '';
  const pods = `<div class="pods">${[1, 2, 3].map(r => { const e = pod.find(x => x.r === r); return `<div class="fzk-p r${r}${e ? '' : ' is-free'}"><span class="fzk-av">${e ? avatarSvg(e.av || 'casque', 78) : '<span class="no">—</span>'}${r === 1 && e ? laurel() : ''}</span><b class="n">${e ? esc(e.p) : '—'}</b>${e && e.ti ? titleTag(e.ti, lang) : ''}<span class="fzk-ped">${r}</span></div>`; }).join('')}</div>`;
  let gifts = '';
  if (mine && mine.r >= 1 && mine.r <= 3) {
    const X = EX(), s = X ? X.season(n) : null, items = X ? X.rewards(n, mine.r) : [], soon = (pend || []).length > 0;
    gifts = `<p>${esc(L('an_got'))}</p><div class="gifts">${items.map(x => {
      const nm = x.kind === 'ec' ? L('rk_r3') : x.kind === 'title' ? L('rk_myTitle') : X ? X.itemName(x.id, lang) : x.id;
      const sub = x.kind === 'outfit' ? L('rk_r1') : x.kind === 'finish' ? L('rk_r2') : x.kind === 'title' ? titleWords(x.id, lang) : x.kind === 'avatar' ? L('an_pic') : 'Éclats';
      const art = x.kind === 'outfit' ? outfitArt(n) : x.kind === 'finish' ? finishArt(n) : x.kind === 'ec' ? eclatsArt() : '';
      const pic = x.kind === 'outfit' && s && s.outfit.shipped ? s.outfit.pic : x.kind === 'finish' && s && s.finish.shipped ? s.finish.pic : null;
      const vp = { outfit: 1, finish: 2, ec: 3 }[x.kind] || 0;       // [podium-voir] the outfit, the camo and the Éclats open the viewer too
      const shot = art ? `<span class="fzk-shot">${art}${pic ? `<img src="${esc(pic)}" alt="" onerror="this.remove()">` : ''}${vp ? seeCue(L) : ''}</span>` : `<span class="fzk-shot cen">${x.kind === 'avatar' ? avatarSvg(x.id, 84) : titleTag(x.id, lang)}</span>`;
      const btn = vp ? ` role="button" tabindex="0" aria-haspopup="dialog" aria-label="${esc(L('rv_aria', { n: nm }))}" data-act="reward" data-place="${vp}" style="--mc:${['#f2c14e', '#cfd7e0', '#d99a5b'][vp - 1]}"` : '';
      return `<div class="gift" data-gift="${esc(x.kind)}"${btn}>${shot}<b>${esc(nm)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}${x.pending ? `<small style="color:var(--amber)">${esc(L('rk_soon'))}</small>` : ''}</div>`;
    }).join('')}</div>${soon ? `<p class="fzw-note">${esc(L('an_soonAll'))}</p>` : ''}`;
  }
  const head = mine && mine.r ? `<small class="k">${esc(L('an_end', { n }))}</small><h2 class="me">${esc(L('an_me', { r: L('an_r' + mine.r), n }))}</h2>` : `<small class="k">${esc(L('title'))}</small><h2>${esc(L('an_end', { n }))}</h2>`;
  return `<div class="fzk-abox" role="dialog" aria-modal="true" aria-label="${esc(L('an_end', { n }))}" data-fid="front:announce${mine && mine.r ? ':me' : ''}"><span class="burst" aria-hidden="true"></span>${head}<p>${esc(win)}</p>`
    + `<p style="font-size:15px;font-weight:800;letter-spacing:.2em;text-transform:uppercase;color:var(--dim)">${esc(L('an_pod'))}</p>${pod.length ? pods : `<p>${esc(L('an_nobody'))}</p>`}${gifts}`
    + (nextLine ? `<p style="font-size:16px;color:var(--sand)">${esc(nextLine)}</p>` : '')
    + `<div class="acts"><button type="button" class="fzw-btn" data-act="ann-rank" data-fid="front:announce:rank">${esc(L('an_see'))}</button><button type="button" class="fzw-btn ghost noarrow" data-act="ann-ok" data-fid="front:announce:ok">${esc(L('an_ok'))}</button></div></div>`;
}
