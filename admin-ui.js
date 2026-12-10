// FRONT ZÉRO — admin panel, client. Loaded by account-status.js ONLY after the server's GET /api/me answered admin:true; never for anyone else.
// This file is public like every module of the game: it holds no admin id and no secret, and grants nothing. Every action goes to
// /api/admin/* (admin-server.js), which checks the session and the FZ_ADMINS list on the server and answers 403 to anyone else.
// Entry: a small ADMIN button in the menu top bar, after the account chip (.fzm-top .fzm-id), put back when the menu redraws its top bar.
// Panel: ACCOUNTS (search by pseudo or id, newest accounts, detail card, ban dialog, unban, kick), ONLINE (rooms, players), LOG (last 100 actions).
// Texts: French, English for the other languages (admin-only screen). Calls go through the account module's own request function
// (session token, rotated session kept), so this file never touches the token itself.
// [admin-2] MODIFIER on an account card: level / XP, credits, Éclats, owned items (weapons, outfits, special outfits, finishes, gear, accessories,
// pictures), season pass tier and officer track, login streak, profile picture, weapon records, pseudo. Changes are staged, reviewed (lowered
// values and removals flagged in red), then sent in ONE POST /api/admin/edit; the server applies them, logs before / after, and the player's open
// pages apply them within a second (account-server.js live). The card shows the wallet, the last device report and the recent adjustments.
// [admin-2] ADMINS tab: owners (FZ_ADMINS, « Propriétaire », untouchable) and the admins they named. Owners name or remove admins from an account
// card (« Nommer admin » / « Retirer admin », two clicks); plain admins are told only owners can. Owners cannot be banned, kicked or edited from here
// (an owner may edit their own account). Ban dialog: « Bannissement total » (account + Google identity + recent addresses + devices), with its limits.
// [admin-live] EN LIGNE: live control of rooms and matches (admin-live-ui.js, loaded here): watch as an invisible spectator, join, pause / resume,
// end, banner messages, per-player orders, and the maintenance mode. Refreshed every 4 s while the tab is open.
import { WEAPONS, OUTFITS } from './data.js?v=rc10.20';
import { FINISHES, finishName } from './cosmetics.js?v=rc10.20';
import { ATTACHMENTS, attPrice, attText } from './attachments.js?v=rc10.20';
import { avatarSvg } from './avatar-art.js?v=rc10.20';
import './avatar-data.js?v=rc10.20';
import './gear-data.js?v=rc10.20';
const LOCALES = { fr: 'fr-FR', en: 'en-GB' };
const TX = {
  admin: ['Admin', 'Admin'], open: ['Ouvrir l’administration', 'Open the admin panel'], title: ['Administration', 'Administration'],
  tabAccounts: ['Comptes', 'Accounts'], tabOnline: ['En ligne', 'Online'], tabLog: ['Journal', 'Log'], close: ['Fermer', 'Close'], tabFront: ['Front', 'Front'], aFront: ['Front', 'Front'], tabMaps: ['Cartes', 'Maps'], tabBugs: ['Bugs', 'Bugs'], tabGuests: ['Invités', 'Guests'], tabBans: ['Bannis', 'Banned'], tabStats: ['Stats', 'Stats'], aGuest: ['Invité', 'Guest'],
  shareT: ['Bloquer aussi la connexion même si un admin l’utilise (même box)', 'Also block the connection even if an admin uses it (same box)'], shareW: ['Tout le monde sur cette connexion sera bloqué, sauf les comptes admin connectés ; si tu joues en invité sur ce réseau, tu seras bloqué aussi.', 'Everyone on that connection will be blocked except signed-in admin accounts; if you play as a guest on that network, you will be blocked too.'],
  heldN: ['{n} adresse(s) laissée(s) libre(s) : un admin l’utilise (même box).', '{n} address(es) left free: an admin uses it (same box).'], shareGo: ['Bloquer aussi la connexion partagée', 'Also block the shared connection'], sharedOn: ['réseau partagé bloqué', 'shared network blocked'],       // [front-classement]
  searchPh: ['Pseudo ou identifiant de compte', 'Pseudo or account id'], searchLabel: ['Rechercher un compte', 'Search an account'],
  recent: ['Comptes les plus récents', 'Newest accounts'], results: ['{n} résultat(s)', '{n} result(s)'], resultsMore: ['{n} résultats, 20 affichés : précise la recherche', '{n} results, 20 shown: narrow the search'],
  none: ['Aucun compte trouvé.', 'No account found.'], badQ: ['Lettres, chiffres, _ et - seulement.', 'Letters, digits, _ and - only.'],
  pick: ['Choisis un compte dans la liste pour voir sa fiche.', 'Pick an account in the list to see its card.'],
  created: ['Créé le', 'Created'], seenShort: ['vu', 'seen'], seen: ['Dernière connexion', 'Last seen'], sessions: ['Sessions actives', 'Active sessions'], rev: ['Révision de synchro', 'Sync revision'],
  level: ['Niveau', 'Level'], credits: ['Crédits', 'Credits'], eclats: ['Éclats', 'Éclats'], outfits: ['Tenues', 'Outfits'], weapons: ['Armes', 'Weapons'], finishes: ['Finitions', 'Finishes'],
  special: ['Tenues spéciales', 'Special outfits'], gear: ['Équipements', 'Gear'], noProfile: ['Aucune progression enregistrée.', 'No progress saved yet.'],
  stOk: ['Actif', 'Active'], stBan: ['Banni', 'Banned'], stAdmin: ['Admin', 'Admin'], online: ['En ligne', 'Online'], offline: ['Hors ligne', 'Offline'],
  inRoom: ['Salon {code} · {mode} · {map} · {state}', 'Room {code} · {mode} · {map} · {state}'], noRoom: ['Connecté, dans le menu', 'Connected, in the menu'],
  lobby: ['salon', 'lobby'], playing: ['en partie', 'in a match'],
  banUntil: ['Suspendu jusqu’au {d}', 'Suspended until {d}'], banPerm: ['Suspendu définitivement', 'Suspended permanently'], banBy: ['par {who}, le {d}', 'by {who}, on {d}'],
  banOver: ['Dernière suspension terminée le {d}', 'Last suspension ended on {d}'], reason: ['Motif : {r}', 'Reason: {r}'],
  ban: ['Bannir', 'Ban'], unban: ['Lever le bannissement', 'Lift the ban'], kick: ['Expulser', 'Kick'], refresh: ['Actualiser', 'Refresh'], copy: ['Copier l’id', 'Copy id'], copied: ['Identifiant copié', 'Id copied'],
  sure: ['Confirmer ?', 'Confirm?'], back: ['Retour à la liste', 'Back to the list'], adminNoBan: ['Un compte admin ne peut pas être banni.', 'An admin account cannot be banned.'],
  dlgTitle: ['Bannir {p}', 'Ban {p}'], dur: ['Durée', 'Duration'], d1h: ['1 heure', '1 hour'], d1d: ['1 jour', '1 day'], d7d: ['7 jours', '7 days'], d30d: ['30 jours', '30 days'], dperm: ['Définitif', 'Permanent'],
  motive: ['Motif (vu par le joueur)', 'Reason (shown to the player)'], motivePh: ['Ex. : triche, insultes répétées…', 'E.g. cheating, repeated insults…'],
  dlgNote: ['Ses parties en cours sont coupées tout de suite. Il ne pourra plus se connecter, synchroniser ni jouer en ligne avec ce compte jusqu’à la fin de la suspension. Les invités ne sont pas concernés.', 'Their current matches are cut at once. They cannot sign in, sync or play online with this account until it ends. Guests are not affected.'],
  cancel: ['Annuler', 'Cancel'], confirmBan: ['Confirmer le bannissement', 'Confirm the ban'],
  doneBan: ['{p} est banni ({n} connexion(s) coupée(s)).', '{p} is banned ({n} connection(s) closed).'], doneUnban: ['Bannissement de {p} levé.', '{p} is no longer banned.'], doneKick: ['{p} expulsé ({n} connexion(s)).', '{p} kicked ({n} connection(s)).'],
  sockets: ['{s} connexion(s) · {a} compte(s) · {r} salon(s)', '{s} connection(s) · {a} account(s) · {r} room(s)'], noRooms: ['Aucun salon ouvert.', 'No open room.'],
  pub: ['Public', 'Public'], priv: ['Privé', 'Private'], bots: ['+ {n} bot(s)', '+ {n} bot(s)'], guest: ['invité', 'guest'], updated: ['Mis à jour à {t}', 'Updated at {t}'],
  logEmpty: ['Aucune action enregistrée.', 'No action logged yet.'], aBan: ['Bannissement', 'Ban'], aUnban: ['Levée', 'Unban'], aKick: ['Expulsion', 'Kick'],
  logBy: ['par {who}', 'by {who}'], logDur: ['durée : {d}', 'duration: {d}'], logKicked: ['{n} connexion(s) coupée(s)', '{n} connection(s) closed'], logCount: ['{n} action(s), les plus récentes d’abord', '{n} action(s), newest first'], logWas: ['(aucun en cours)', '(none running)'],
  errForbidden: ['Accès refusé par le serveur.', 'Access refused by the server.'], errNet: ['Serveur injoignable, réessaie.', 'Server unreachable, try again.'], errRate: ['Trop de requêtes, patiente quelques secondes.', 'Too many requests, wait a few seconds.'],
  errNotFound: ['Compte introuvable (supprimé ?).', 'Account not found (deleted?).'], errReason: ['Motif obligatoire, 200 caractères au plus.', 'Reason required, 200 characters at most.'], errOther: ['Erreur : {e}', 'Error: {e}'],
  agoNow: ['à l’instant', 'just now'], agoMin: ['il y a {n} min', '{n} min ago'], agoH: ['il y a {n} h', '{n} h ago'], agoD: ['il y a {n} j', '{n} d ago'],
  edit: ['Modifier', 'Edit'], edTitle: ['Modifier {p}', 'Edit {p}'], tProg: ['Progression', 'Progress'], tItems: ['Objets', 'Items'], tPass: ['Passe et série', 'Pass and streak'], tId: ['Photo, pseudo, records', 'Picture, pseudo, records'],
  xp: ['XP', 'XP'], setTo: ['Mettre à', 'Set to'], addN: ['Ajouter', 'Add'], now: ['actuel : {v}', 'now: {v}'], walletNow: ['portefeuille serveur : {w} · dernier appareil : {d}', 'server wallet: {w} · last device: {d}'],
  ecNote: ['Le portefeuille du serveur ET le solde de chaque appareil du joueur (appliqué une fois par appareil).', 'The server wallet AND each of the player’s devices (applied once per device).'],
  levelHint: ['Le niveau règle l’XP : niveau N = (N − 1) × 1 000 XP.', 'The level sets the XP: level N = (N − 1) × 1,000 XP.'],
  cWeapons: ['Armes', 'Weapons'], cOutfits: ['Tenues', 'Outfits'], cSpecial: ['Tenues spéciales', 'Special outfits'], cFin: ['Finitions', 'Finishes'], cGear: ['Équipements', 'Gear'], cAtt: ['Accessoires', 'Accessories'], cAv: ['Photos', 'Pictures'],
  filter: ['Filtrer', 'Filter'], loadSets: ['Charger la liste des tenues spéciales', 'Load the special outfit list'], freeItem: ['gratuit', 'free'], ownedN: ['{a} possédé(s) sur {b}', '{a} owned of {b}'],
  tier: ['Palier du passe saisonnier', 'Season pass tier'], prem: ['Piste officier', 'Officer track'], streak: ['Série de connexion (jours)', 'Login streak (days)'], unchanged: ['inchangé', 'unchanged'], yes: ['oui', 'yes'], no: ['non', 'no'],
  devNote: ['Ces valeurs vivent sur les appareils du joueur : le serveur les envoie à chacun (tout de suite s’il est ouvert). Valeurs affichées : dernier appareil synchronisé{t}.', 'These live on the player’s devices: the server sends them to each one (at once when open). Shown: last synced device{t}.'],
  noReport: ['aucun rapport d’appareil', 'no device report'],
  picture: ['Photo de profil', 'Profile picture'], defPic: ['Par défaut', 'Default'], pseudo: ['Pseudo', 'Pseudo'], pseudoHint: ['3 à 16 caractères : lettres, chiffres, _ et -. Unique.', '3 to 16 characters: letters, digits, _ and -. Unique.'],
  records: ['Records d’arme', 'Weapon record'], kills: ['Éliminations', 'Kills'], heads: ['Tirs à la tête', 'Headshots'], wins: ['Victoires', 'Wins'], setRec: ['Préparer', 'Stage'],
  staged: ['{n} modification(s) en attente', '{n} change(s) staged'], none0: ['Aucune modification.', 'No change.'], review: ['Vérifier', 'Review'], note: ['Note pour le journal (facultatif)', 'Log note (optional)'],
  rvTitle: ['Vérifier les modifications', 'Review the changes'], rvWarn: ['En rouge : baisses, retraits et changement de pseudo. Ils l’emportent sur la progression non envoyée des appareils du joueur.', 'In red: lowered values, removals and the pseudo change. They win over progress the player’s devices have not sent yet.'],
  confirm: ['Confirmer', 'Confirm'], confirmRed: ['Confirmer, baisses et retraits compris', 'Confirm, lowered values and removals included'], back2: ['Modifier encore', 'Keep editing'],
  doneEdit: ['{p} modifié : {n} changement(s) · {k} page(s) ouverte(s) prévenue(s).', '{p} edited: {n} change(s) · {k} open page(s) told.'],
  errPseudo: ['Pseudo refusé : {w}.', 'Pseudo refused: {w}.'], wTaken: ['déjà pris', 'taken'], wReserved: ['réservé', 'reserved'], wBlocked: ['non accepté', 'not allowed'], wFormat: ['format', 'format'],
  errSchema: ['Valeur refusée par le serveur ({p}).', 'Value refused by the server ({p}).'],
  adjT: ['Ajustements récents', 'Recent adjustments'], adjAck: ['reçu le {d}', 'received {d}'], adjWait: ['en attente d’un appareil', 'waiting for a device'],
  rep: ['Dernier appareil', 'Last device'], repLine: ['{ec} Éclats · palier {pt}{pp} · série {sd} j', '{ec} Éclats · tier {pt}{pp} · streak {sd} d'], officerShort: [' (officier)', ' (officer)'], walletT: ['Portefeuille', 'Wallet'], walletLine: ['{ec} Éclats · {n} achat(s)', '{ec} Éclats · {n} purchase(s)'],
  fLvl: ['Niveau', 'Level'], fCr: ['Crédits', 'Credits'], fEc: ['Éclats', 'Éclats'], fAv: ['Photo', 'Picture'], fPseudo: ['Pseudo', 'Pseudo'], fTier: ['Palier du passe', 'Pass tier'], fPrem: ['Piste officier', 'Officer track'], fStreak: ['Série', 'Streak'], fRec: ['Record {w}', 'Record {w}'],
  tabAdmins: ['Admins', 'Admins'], openCard: ['Fiche', 'Card'], rosterCount: ['{n} admin(s), propriétaires compris', '{n} admin(s), owners included'],
  dlgNoteTotal: ['Ses parties en cours sont coupées tout de suite, ainsi que les invités connectés depuis ses adresses. Jusqu’à la fin : ni connexion, ni synchro, ni jeu en ligne avec ce compte ou ce compte Google ; ses adresses ne peuvent plus jouer en ligne ; ses appareils affichent « Tu es banni du jeu », même en invité ou hors ligne.', 'Their current matches are cut at once, and so are guests connected from their addresses. Until it ends: no sign-in, sync or online play with this account or this Google account; their addresses cannot play online; their devices show “You are banned from the game”, even as a guest or offline.'], stOwner: ['Propriétaire', 'Owner'], promote: ['Nommer admin', 'Make admin'], demote: ['Retirer admin', 'Remove admin'],
  ownerOnly: ['Seuls les propriétaires peuvent nommer ou retirer un admin.', 'Only owners can add or remove an admin.'],
  ownerHint: ['Pour nommer un admin : ouvre sa fiche dans COMPTES, puis « Nommer admin ». Les propriétaires (FZ_ADMINS sur le serveur) ne peuvent pas être retirés.', 'To make someone an admin: open their card in ACCOUNTS, then “Make admin”. Owners (FZ_ADMINS on the server) cannot be removed.'],
  ownerSafe: ['Propriétaire : personne ne peut le bannir, l’expulser, le modifier ni le retirer.', 'Owner: nobody can ban, kick, edit or remove them.'],
  namedBy: ['nommé par {who} le {d}', 'named by {who} on {d}'], donePromote: ['{p} est maintenant admin.', '{p} is now an admin.'], doneDemote: ['{p} n’est plus admin.', '{p} is no longer an admin.'],
  noAdmins: ['Aucun admin nommé pour l’instant.', 'No admin named yet.'], missingAcc: ['(compte supprimé)', '(account deleted)'], aPromote: ['Admin nommé', 'Admin added'], aDemote: ['Admin retiré', 'Admin removed'],
  totalT: ['Bannissement total', 'Total ban'],
  totalD: ['Le compte, plus son compte Google (même s’il supprime son compte), ses adresses IP récentes et les appareils où il a ouvert le jeu (bloqués même en invité ou hors ligne).', 'The account, plus its Google account (even if the account is deleted), its recent IP addresses and the devices where the game was opened (blocked even as a guest or offline).'],
  totalLim: ['À savoir : un VPN, un autre réseau ou l’effacement des données du navigateur contournent les blocages d’adresse et d’appareil. Une adresse partagée (famille, école, réseau mobile) bloque aussi les autres personnes derrière elle pendant le bannissement. Les adresses qu’un admin a utilisées ne sont jamais bloquées.', 'Note: a VPN, another network or clearing the browser data get around the address and device blocks. A shared address (family, school, mobile network) also blocks the other people behind it while the ban runs. Addresses an admin used are never blocked.'],
  confirmTotal: ['Confirmer le bannissement total', 'Confirm the total ban'],
  doneTotal: ['{p} : bannissement total — {i} adresse(s) bloquée(s), {s} ignorée(s) (utilisée(s) par un admin), {n} connexion(s) coupée(s).', '{p}: total ban — {i} address(es) blocked, {s} skipped (used by an admin), {n} connection(s) closed.'],
  banTotal: ['Bannissement total', 'Total ban'], ipsN: ['{n} adresse(s) bloquée(s)', '{n} address(es) blocked'], logTotal: ['total : {i} adresse(s), {s} ignorée(s)', 'total: {i} address(es), {s} skipped'],
  errOwner: ['Propriétaire : action impossible.', 'Owner: not allowed.'], errOwnerOnly: ['Réservé aux propriétaires.', 'Owners only.'], errAlready: ['Déjà admin.', 'Already an admin.'], errBannedAcc: ['Ce compte est banni.', 'This account is banned.'],
  aEdit: ['Modification', 'Edit'], logChanges: ['{n} changement(s) : {f}', '{n} change(s): {f}'], devices: ['(appareils)', '(devices)'],
  aLive: ['Direct', 'Live'], aMaint: ['Maintenance', 'Maintenance'],
  lv_watch: ['regarde', 'watches'], lv_unwatch: ['quitte le direct', 'stops watching'], lv_pause: ['pause', 'pause'], lv_resume: ['reprise', 'resume'], lv_end: ['partie terminée', 'match ended'], lv_msg: ['message', 'message'],
  lv_freeze: ['gelé', 'frozen'], lv_unfreeze: ['dégelé', 'unfrozen'], lv_tp: ['amené à l’admin', 'brought to the admin'], lv_goto: ['admin envoyé vers lui', 'admin sent to them'], lv_kill: ['tué', 'killed'], lv_respawn: ['réapparition', 'respawn'],
  lv_spec: ['passé spectateur', 'moved to spectators'], lv_team: ['équipe changée', 'team switched'], lv_kick: ['expulsé du salon', 'kicked from the room'], lv_mute: ['chat coupé', 'chat muted'], lv_unmute: ['chat rétabli', 'chat restored'],
  mt_start: ['lancée', 'started'], mt_end: ['terminée', 'ended'], mt_extend: ['prolongée', 'extended'],
  tabVisits: ['Visites', 'Visites'],       // [visites] French only, like VENTES
  tabMail: ['Mails', 'Mails'],       // [mails] owners only, French only
  tabSales: ['Ventes', 'Ventes'], aSales: ['Ventes', 'Ventes'], logRate: ['taux URSSAF {a} → {b} · versement libératoire {c} → {d}', 'taux URSSAF {a} → {b} · versement libératoire {c} → {d}'],       // [ventes] owners only, French only
};
const DURS = ['1h', '1d', '7d', '30d', 'perm'];
const MODE_KEY = { ffa: 'mode.deathmatch', tdm: 'mode.teams', dom: 'mode.domination', bomb: 'mode.bomb', sabotage: 'mode.sabotage' /* [sabotage] */, zombie: 'mode.zombies', zone: 'mode.zone', zone2: 'mode.zone2', zone3: 'mode.zone3', zone4: 'mode.zone4' };
const SHIELD = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7.5 3v5.6c0 4.4-3.1 8.3-7.5 9.4-4.4-1.1-7.5-5-7.5-9.4V6z"/><path d="M8.8 12.2l2.2 2.2 4.3-4.5"/></svg>';
const CSS = `
.fzadm-btn{display:flex;align-items:center;gap:6px;flex:none;height:36px;padding:0 11px;font:inherit;font-size:15px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:#f0ae2e;border:1px solid rgba(240,174,46,.6);background:rgba(240,174,46,.1);cursor:pointer;clip-path:polygon(0 0,100% 0,100% calc(100% - 7px),calc(100% - 7px) 100%,0 100%)}
.fzadm-btn:hover,.fzadm-btn:focus-visible{color:#17140a;background:#f0ae2e;outline:0}
.fzadm-btn svg{flex:none;width:18px;height:18px}
.fzadm-btn.is-hub{display:none}
@media (max-width:760px){.fzadm-btn{width:44px;height:44px;padding:0;justify-content:center}.fzadm-btn span{display:none}.fzadm-btn svg{width:22px;height:22px}}
@media (min-width:761px) and (max-width:1440px){.fzm-top .fzadm-btn.is-top{display:none}.fzm .fzadm-btn.is-hub{display:flex;height:56px;margin-left:auto;padding:0 16px;gap:8px;font-size:18px}.fzm .fzadm-btn.is-hub svg{width:22px;height:22px}.fzm .fzadm-btn.is-hub+.fzh-acct{margin-left:10px}}
@media (min-width:761px) and (max-width:1440px) and (max-height:840px){.fzm .fzadm-btn.is-hub{height:48px}}
#fzadm{position:fixed;inset:0;z-index:42;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(8,9,6,.86);color:#d8c9a3;font-family:"Barlow Condensed","Arial Narrow",Arial,sans-serif;font-size:18px}
#fzadm *{box-sizing:border-box}
#fzadm button{font:inherit;color:inherit;cursor:pointer}
#fzadm .fzadm-box:focus{outline:0}
#fzadm .fzadm-box{position:relative;display:flex;flex-direction:column;width:100%;max-width:1220px;height:100%;max-height:900px;border:1px solid rgba(201,185,143,.24);border-top:3px solid #f0ae2e;background:linear-gradient(180deg,rgba(26,29,21,.98),rgba(13,15,11,.98))}
#fzadm .fzadm-head{display:flex;align-items:center;gap:10px 22px;flex-wrap:wrap;padding:12px 16px 10px;border-bottom:1px solid rgba(201,185,143,.18)}
#fzadm h2{display:flex;align-items:center;gap:10px;margin:0;font-size:26px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#f4ecd8}
#fzadm h2 svg{width:26px;height:26px;color:#f0ae2e}
#fzadm .fzadm-tabs{display:flex;gap:4px}
#fzadm .fzadm-tab{min-height:40px;padding:0 16px;font-size:17px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#a5a18a;border:1px solid transparent;border-bottom:2px solid transparent;background:none}
#fzadm .fzadm-tab:hover,#fzadm .fzadm-tab:focus-visible{color:#f4ecd8;outline:0;border-color:rgba(201,185,143,.25)}
#fzadm .fzadm-tab[aria-selected="true"]{color:#f0ae2e;border-bottom-color:#f0ae2e;background:rgba(240,174,46,.08)}
#fzadm .fzadm-x{margin-left:auto;display:flex;align-items:center;justify-content:center;width:44px;height:44px;font-size:30px;line-height:1;color:#d8c9a3;border:1px solid rgba(201,185,143,.25);background:rgba(0,0,0,.25)}
#fzadm .fzadm-x:hover,#fzadm .fzadm-x:focus-visible{border-color:#f0ae2e;color:#f0ae2e;outline:0}
#fzadm .fzadm-body{flex:1;min-height:0;display:flex}
#fzadm .fzadm-pane{flex:1;min-height:0;display:flex;gap:14px;padding:14px 16px}
#fzadm .fzadm-pane[hidden]{display:none}
#fzadm .fzadm-list{flex:0 0 380px;min-width:0;display:flex;flex-direction:column;gap:8px}
#fzadm .fzadm-search{display:flex;gap:6px}
#fzadm input[type=search],#fzadm textarea{width:100%;min-height:44px;padding:8px 12px;font:inherit;font-size:19px;color:#f4ecd8;border:1px solid rgba(201,185,143,.3);background:rgba(0,0,0,.35);outline:0}
#fzadm input[type=search]:focus,#fzadm textarea:focus{border-color:#f0ae2e}
#fzadm .fzadm-hint{margin:0;font-size:15px;letter-spacing:.04em;color:#8d8a76}
#fzadm .fzadm-hint.is-err{color:#ff8a70}
#fzadm ul{list-style:none;margin:0;padding:0}
#fzadm .fzadm-results{flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:4px;padding-right:4px}
#fzadm .fzadm-row{display:flex;align-items:center;gap:10px;width:100%;min-height:52px;padding:6px 10px;text-align:left;border:1px solid rgba(201,185,143,.14);border-left:3px solid rgba(201,185,143,.2);background:rgba(255,255,255,.025)}
#fzadm .fzadm-row:hover,#fzadm .fzadm-row:focus-visible{border-color:rgba(240,174,46,.55);outline:0;background:rgba(240,174,46,.06)}
#fzadm .fzadm-row[aria-current="true"]{border-left-color:#f0ae2e;background:rgba(240,174,46,.1)}
#fzadm .fzadm-row.is-ban{border-left-color:#e0492f}
#fzadm .fzadm-row b{display:block;font-size:20px;font-weight:700;letter-spacing:.04em;color:#f4ecd8;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#fzadm .fzadm-row small{display:block;font-size:14px;color:#8d8a76;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#fzadm .fzadm-row>span{flex:1;min-width:0}
#fzadm .fzadm-tags{display:flex;gap:4px;flex:none}
#fzadm .fzadm-tag{padding:1px 7px;font-size:13px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;border:1px solid currentColor;white-space:nowrap}
#fzadm .tg-on{color:#8fb35a}#fzadm .tg-ban{color:#ff7a5c}#fzadm .tg-adm{color:#f0ae2e}#fzadm .tg-off{color:#8d8a76}
#fzadm .fzadm-detail{flex:1;min-width:0;overflow:auto}
#fzadm .fzadm-empty{display:flex;align-items:center;justify-content:center;height:100%;padding:20px;font-size:19px;color:#8d8a76;text-align:center;border:1px dashed rgba(201,185,143,.18)}
#fzadm .fzadm-card{display:grid;gap:14px;padding:16px 18px;border:1px solid rgba(201,185,143,.2);background:rgba(0,0,0,.22);clip-path:polygon(0 0,100% 0,100% calc(100% - 14px),calc(100% - 14px) 100%,0 100%)}
#fzadm .fzadm-back{display:none;justify-self:start;min-height:44px;padding:0 14px;font-size:16px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;border:1px solid rgba(201,185,143,.3);background:none}
#fzadm .fzadm-ch{display:flex;align-items:flex-start;gap:12px;flex-wrap:wrap}
#fzadm .fzadm-ch h3{margin:0;font-size:34px;font-weight:800;letter-spacing:.05em;line-height:1;color:#f4ecd8;overflow-wrap:anywhere}
#fzadm .fzadm-id{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:6px;font-size:15px;color:#8d8a76}
#fzadm code{font:14px/1.3 ui-monospace,Consolas,monospace;color:#bdb59c;overflow-wrap:anywhere}
#fzadm .fzadm-mini{min-height:32px;padding:0 10px;font-size:14px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;border:1px solid rgba(201,185,143,.3);background:none}
#fzadm .fzadm-mini:hover,#fzadm .fzadm-mini:focus-visible{border-color:#f0ae2e;color:#f0ae2e;outline:0}
#fzadm .fzadm-state{margin-left:auto;padding:5px 12px;font-size:17px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;border:1px solid currentColor}
#fzadm .fzadm-state.is-ok{color:#8fb35a}#fzadm .fzadm-state.is-ban{color:#ff7a5c;background:rgba(224,73,47,.12)}
#fzadm dl{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin:0}
#fzadm dl>div{padding:8px 10px;border:1px solid rgba(201,185,143,.12);background:rgba(255,255,255,.025)}
#fzadm dt{font-size:13px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#8d8a76}
#fzadm dd{margin:2px 0 0;font-size:21px;font-weight:700;color:#f4ecd8;overflow-wrap:anywhere}
#fzadm dd small{display:block;font-size:15px;font-weight:500;color:#a5a18a}
#fzadm dd small.is-in{display:inline}
#fzadm input[type=search]::-webkit-search-cancel-button{display:none}
#fzadm .fzadm-note{margin:0;padding:10px 12px;font-size:18px;line-height:1.3;border-left:3px solid rgba(201,185,143,.3);background:rgba(255,255,255,.03);overflow-wrap:anywhere}
#fzadm .fzadm-note.is-ban{border-left-color:#e0492f;background:rgba(224,73,47,.08);color:#f4d6cc}
#fzadm .fzadm-note.is-on{border-left-color:#8fb35a}
#fzadm .fzadm-acts{display:flex;flex-wrap:wrap;gap:8px}
#fzadm .fzadm-act{min-height:44px;padding:0 18px;font-size:18px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;border:1px solid rgba(201,185,143,.35);background:rgba(0,0,0,.2)}
#fzadm .fzadm-act:hover,#fzadm .fzadm-act:focus-visible{border-color:#f0ae2e;color:#f0ae2e;outline:0}
#fzadm .fzadm-act.is-danger{color:#fff;border-color:#c23a22;background:#a8321d}
#fzadm .fzadm-act.is-danger:hover,#fzadm .fzadm-act.is-danger:focus-visible{background:#c23a22;color:#fff;outline:2px solid #f4ecd8;outline-offset:1px}
#fzadm .fzadm-act.is-arm{color:#17140a;border-color:#f0ae2e;background:#f0ae2e}
#fzadm .fzadm-act:disabled{opacity:.45;cursor:default}
#fzadm .fzadm-col{flex:1;min-width:0;display:flex;flex-direction:column;gap:10px;overflow:auto}
#fzadm .fzadm-bar{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
#fzadm .fzadm-bar .fzadm-hint{flex:1}
#fzadm .fzadm-rooms{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:10px}
#fzadm .fzadm-room{display:grid;gap:8px;align-content:start;padding:10px 12px;border:1px solid rgba(201,185,143,.18);border-top:2px solid rgba(201,185,143,.35);background:rgba(0,0,0,.2)}
#fzadm .fzadm-room.is-live{border-top-color:#8fb35a}
#fzadm .fzadm-room h4{display:flex;align-items:baseline;gap:8px;margin:0;font-size:22px;font-weight:800;letter-spacing:.12em;color:#f4ecd8}
#fzadm .fzadm-room h4 small{margin-left:auto;font-size:13px;letter-spacing:.1em;text-transform:uppercase;color:#8d8a76}
#fzadm .fzadm-room p{margin:0;font-size:16px;color:#a5a18a}
#fzadm .fzadm-ppl{display:flex;flex-wrap:wrap;gap:5px}
#fzadm .fzadm-p{min-height:32px;padding:2px 9px;font-size:16px;font-weight:600;border:1px solid rgba(201,185,143,.25);background:rgba(255,255,255,.03)}
#fzadm button.fzadm-p{color:#f0ae2e;border-color:rgba(240,174,46,.45)}
#fzadm button.fzadm-p:hover,#fzadm button.fzadm-p:focus-visible{background:#f0ae2e;color:#17140a;outline:0}
#fzadm span.fzadm-p{display:inline-flex;align-items:center;color:#a5a18a}
#fzadm .fzadm-log li{display:grid;grid-template-columns:150px 120px minmax(0,1fr);gap:4px 12px;align-items:baseline;padding:8px 10px;border-bottom:1px solid rgba(201,185,143,.1)}
#fzadm .fzadm-log time{font-size:15px;color:#8d8a76}
#fzadm .fzadm-log .la{font-size:14px;font-weight:800;letter-spacing:.1em;text-transform:uppercase}
#fzadm .fzadm-log .la.ban{color:#ff7a5c}#fzadm .fzadm-log .la.unban{color:#8fb35a}#fzadm .fzadm-log .la.kick{color:#f0ae2e}
#fzadm .fzadm-log .lt{font-size:18px;overflow-wrap:anywhere}
#fzadm .fzadm-log .lt b{color:#f4ecd8}
#fzadm .fzadm-log .lt small{display:block;font-size:15px;color:#a5a18a}
#fzadm .fzadm-toast{position:absolute;left:50%;bottom:14px;max-width:calc(100% - 32px);transform:translateX(-50%);padding:10px 18px;font-size:18px;font-weight:600;color:#17140a;background:#f0ae2e;box-shadow:0 6px 20px rgba(0,0,0,.5);pointer-events:none;opacity:0;transition:opacity .15s}
#fzadm .fzadm-toast.is-on{opacity:1}
#fzadm .fzadm-toast.is-err{color:#fff;background:#a8321d}
#fzadm .fzadm-layer{position:absolute;inset:0;z-index:2;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(5,6,4,.78)}
#fzadm .fzadm-dlg{width:100%;max-width:560px;max-height:100%;overflow:auto;display:grid;gap:14px;padding:18px 20px;border:1px solid rgba(201,185,143,.3);border-left:4px solid #e0492f;background:#14170f}
#fzadm .fzadm-dlg h3{margin:0;font-size:28px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:#f4ecd8;overflow-wrap:anywhere}
#fzadm fieldset{margin:0;padding:0;border:0;min-width:0}
#fzadm legend,#fzadm .fzadm-lbl{display:block;margin-bottom:6px;font-size:14px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#8d8a76}
#fzadm .fzadm-durs{display:flex;flex-wrap:wrap;gap:6px}
#fzadm .fzadm-dur{position:relative}
#fzadm .fzadm-dur input{position:absolute;opacity:0;width:1px;height:1px}
#fzadm .fzadm-dur span{display:flex;align-items:center;min-height:44px;padding:0 14px;font-size:18px;font-weight:700;border:1px solid rgba(201,185,143,.3);background:rgba(0,0,0,.25);cursor:pointer}
#fzadm .fzadm-dur input:checked+span{color:#17140a;border-color:#f0ae2e;background:#f0ae2e}
#fzadm .fzadm-dur input:focus-visible+span{outline:2px solid #f4ecd8;outline-offset:2px}
#fzadm textarea{min-height:84px;resize:vertical;font-size:18px}
#fzadm .fzadm-count{display:block;margin-top:3px;font-size:14px;text-align:right;color:#8d8a76}
#fzadm .fzadm-dlg p{margin:0;font-size:16px;line-height:1.3;color:#a5a18a}
#fzadm .fzadm-avr{flex:none;width:40px;height:40px}#fzadm .fzadm-avr svg{width:40px;height:40px}
#fzadm .fzadm-avc{flex:none;width:72px;height:72px}#fzadm .fzadm-avc svg{width:72px;height:72px}
#fzadm .fzadm-act.is-edit{color:#17140a;border-color:#f0ae2e;background:#f0ae2e}
#fzadm .fzadm-act.is-edit:hover,#fzadm .fzadm-act.is-edit:focus-visible{background:#ffc24a;color:#17140a}
#fzadm .fzadm-adj{display:grid;gap:3px;margin:0;padding:0;list-style:none;font-size:15px}
#fzadm .fzadm-adj li{display:flex;justify-content:space-between;gap:10px;padding:4px 8px;border-left:2px solid rgba(201,185,143,.25);background:rgba(255,255,255,.02)}
#fzadm .fzadm-adj li span{color:#8d8a76;white-space:nowrap}#fzadm .fzadm-adj li.is-ack{border-left-color:#8fb35a}
#fzadm .fzadm-dlg.is-edit{max-width:980px;border-left-color:#f0ae2e;gap:12px}
#fzadm .fzadm-edh{display:flex;align-items:center;gap:12px}#fzadm .fzadm-edh h3{flex:1;min-width:0}
#fzadm .fzadm-etabs{display:flex;flex-wrap:wrap;gap:4px;border-bottom:1px solid rgba(201,185,143,.18)}
#fzadm .fzadm-etab{min-height:40px;padding:0 12px;font-size:16px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#a5a18a;border:0;border-bottom:2px solid transparent;background:none}
#fzadm .fzadm-etab[aria-selected="true"]{color:#f0ae2e;border-bottom-color:#f0ae2e}
#fzadm .fzadm-etab:hover,#fzadm .fzadm-etab:focus-visible{color:#f4ecd8;outline:0}
#fzadm .fzadm-ebody{min-height:280px;max-height:52vh;overflow:auto;display:grid;align-content:start;gap:12px;padding-right:4px}
#fzadm .fzadm-f{display:grid;grid-template-columns:minmax(120px,200px) minmax(0,1fr);gap:6px 12px;align-items:center}
#fzadm .fzadm-f>label{font-size:14px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#8d8a76}
#fzadm .fzadm-f small{grid-column:2;font-size:14px;color:#8d8a76}
#fzadm .fzadm-in{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
#fzadm input[type=number],#fzadm input[type=text],#fzadm select{min-height:40px;padding:4px 10px;font:inherit;font-size:18px;color:#f4ecd8;border:1px solid rgba(201,185,143,.3);background:rgba(0,0,0,.35);outline:0}
#fzadm input[type=number]{width:150px}#fzadm input[type=text]{width:min(260px,100%)}
#fzadm input[type=number]:focus,#fzadm input[type=text]:focus,#fzadm select:focus{border-color:#f0ae2e}
#fzadm .fzadm-seg{display:inline-flex}#fzadm .fzadm-seg button{min-height:40px;padding:0 10px;font-size:15px;font-weight:700;letter-spacing:.06em;color:#a5a18a;border:1px solid rgba(201,185,143,.3);background:none}
#fzadm .fzadm-seg button[aria-pressed="true"]{color:#17140a;background:#f0ae2e;border-color:#f0ae2e}
#fzadm .fzadm-cats{display:flex;flex-wrap:wrap;gap:4px}
#fzadm .fzadm-cats button{min-height:36px;padding:0 10px;font-size:15px;font-weight:700;color:#a5a18a;border:1px solid rgba(201,185,143,.25);background:none}
#fzadm .fzadm-cats button[aria-pressed="true"]{color:#f0ae2e;border-color:#f0ae2e;background:rgba(240,174,46,.08)}
#fzadm .fzadm-items{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:4px}
#fzadm .fzadm-item{display:flex;align-items:center;gap:8px;min-height:40px;padding:4px 8px;font-size:16px;border:1px solid rgba(201,185,143,.12);background:rgba(255,255,255,.02);cursor:pointer}
#fzadm .fzadm-item input{width:20px;height:20px;accent-color:#f0ae2e;flex:none}
#fzadm .fzadm-item span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#fzadm .fzadm-item code{margin-left:auto;font-size:12px;color:#8d8a76}
#fzadm .fzadm-item.is-add{border-color:#8fb35a;background:rgba(143,179,90,.1)}#fzadm .fzadm-item.is-del{border-color:#e0492f;background:rgba(224,73,47,.12)}
#fzadm .fzadm-item svg{width:32px;height:32px;flex:none}
#fzadm .fzadm-pics{display:grid;grid-template-columns:repeat(auto-fill,minmax(58px,1fr));gap:6px}
#fzadm .fzadm-pic{position:relative;aspect-ratio:1;padding:0;border:2px solid transparent;background:none;border-radius:12px}
#fzadm .fzadm-pic svg{width:100%;height:100%}#fzadm .fzadm-pic[aria-pressed="true"]{border-color:#f0ae2e}
#fzadm .fzadm-pic.is-def{display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:800;color:#a5a18a;border-color:rgba(201,185,143,.3)}
#fzadm .fzadm-efoot{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;padding-top:8px;border-top:1px solid rgba(201,185,143,.18)}
#fzadm .fzadm-efoot .fzadm-hint{flex:1 1 200px}
#fzadm .fzadm-efoot input[type=text]{flex:1 1 220px;width:auto}
#fzadm .fzadm-rv{display:grid;gap:4px;margin:0;padding:0;list-style:none;max-height:46vh;overflow:auto}
#fzadm .fzadm-rv li{padding:7px 10px;font-size:17px;border-left:3px solid #8fb35a;background:rgba(255,255,255,.03);overflow-wrap:anywhere}
#fzadm .fzadm-rv li.is-red{border-left-color:#e0492f;background:rgba(224,73,47,.1);color:#ffd8cc}
#fzadm .fzadm-rv li small{color:#8d8a76}
#fzadm .fzadm-log .la.edit,#fzadm .fzadm-log .la.adjust{color:#8fb8d8}
#fzadm .fzadm-log .la.promote,#fzadm .fzadm-log .la.demote{color:#f0ae2e}
#fzadm .fzadm-log .la.live{color:#9fd2ff}#fzadm .fzadm-log .la.maint{color:#ff9f86}
#fzadm .tg-own{color:#17140a;background:#f0ae2e;border-color:#f0ae2e}
#fzadm .fzadm-state.is-own{color:#17140a;background:#f0ae2e;border-color:#f0ae2e}
#fzadm .fzadm-roster{display:grid;gap:6px}
#fzadm .fzadm-rr{display:flex;align-items:center;gap:12px;min-height:56px;padding:6px 10px;border:1px solid rgba(201,185,143,.16);border-left:3px solid rgba(240,174,46,.5);background:rgba(255,255,255,.025)}
#fzadm .fzadm-rr.is-own{border-left-color:#f0ae2e;background:rgba(240,174,46,.06)}
#fzadm .fzadm-rr>.fzadm-rt{flex:1;min-width:0;text-align:left}#fzadm .fzadm-rr>.fzadm-avr{flex:none}#fzadm .fzadm-rr b{display:block;font-size:20px;color:#f4ecd8;overflow-wrap:anywhere}#fzadm .fzadm-rr small{font-size:14px;color:#8d8a76}
#fzadm .fzadm-total{display:flex;align-items:flex-start;gap:10px;padding:10px 12px;border:1px solid rgba(224,73,47,.45);background:rgba(224,73,47,.08);cursor:pointer}
#fzadm .fzadm-total input{flex:none;width:22px;height:22px;margin-top:2px;accent-color:#e0492f}
#fzadm .fzadm-total b{display:block;font-size:19px;letter-spacing:.06em;text-transform:uppercase;color:#ffb39f}#fzadm .fzadm-total small{display:block;font-size:15px;line-height:1.3;color:#d8c9a3}
#fzadm .fzadm-lim{padding:8px 10px;border-left:3px solid #f0ae2e;background:rgba(240,174,46,.07);color:#e6d9b4!important}
#fzadm .fzadm-lim[hidden]{display:none}
@media (max-width:860px){
  #fzadm{padding:0}
  #fzadm .fzadm-box{max-height:none;border-left:0;border-right:0}
  #fzadm .fzadm-head{padding:8px 10px 0;gap:6px}
  #fzadm h2{font-size:22px}
  #fzadm .fzadm-tabs{order:3;flex:1 0 100%;flex-wrap:wrap}       /* [front-classement] six tabs now (FRONT, CARTES): two rows on a phone */
  #fzadm .fzadm-tab{flex:1 1 auto;min-height:44px;padding:0 6px;font-size:16px}
  #fzadm .fzadm-pane{padding:10px}
  #fzadm .fzadm-list{flex:1 1 auto}
  #fzadm .fzadm-detail{display:none}
  #fzadm .fzadm-pane.is-detail .fzadm-list{display:none}
  #fzadm .fzadm-pane.is-detail .fzadm-detail{display:block}
  #fzadm .fzadm-back{display:block}
  #fzadm .fzadm-ch h3{font-size:28px}
  #fzadm .fzadm-state{margin-left:0}
  #fzadm dl{grid-template-columns:repeat(2,minmax(0,1fr))}
  #fzadm .fzadm-acts .fzadm-act{flex:1 1 100%}
  #fzadm .fzadm-rooms{grid-template-columns:minmax(0,1fr)}
  #fzadm .fzadm-log li{grid-template-columns:minmax(0,1fr) auto}
  #fzadm .fzadm-log .lt{grid-column:1/-1}
  #fzadm .fzadm-dlg{padding:16px 14px}
  #fzadm .fzadm-dlg .fzadm-acts{flex-direction:column-reverse;flex-wrap:nowrap}
  #fzadm .fzadm-dlg .fzadm-acts .fzadm-act{flex:none;width:100%}
  #fzadm .fzadm-dlg.is-edit{padding:12px 10px}
  #fzadm .fzadm-f{grid-template-columns:minmax(0,1fr)}#fzadm .fzadm-f small{grid-column:1}
  #fzadm .fzadm-ebody{max-height:none;min-height:0}
  #fzadm .fzadm-items{grid-template-columns:minmax(0,1fr)}
  #fzadm .fzadm-etab{flex:1 1 40%;padding:0 6px;font-size:14px}
}
`;
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);

export function install(deps = {}) {
  const { acc, i18n, menuRoot } = deps;
  const li = () => (i18n && i18n.lang === 'fr' ? 0 : 1);
  const L = (k, v) => String((TX[k] || [k])[li()] || (TX[k] || [k])[0]).replace(/\{(\w+)\}/g, (_, n) => (v && v[n] !== undefined && v[n] !== null ? v[n] : ''));
  const loc = () => (li() ? LOCALES.en : LOCALES.fr);
  const nf = n => (Number.isFinite(n) ? n.toLocaleString(loc()) : '—');
  const fmt = t => (Number.isFinite(t) ? new Date(t).toLocaleString(loc(), { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');
  const fmtDay = t => (Number.isFinite(t) ? new Date(t).toLocaleDateString(loc(), { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
  const fmtLong = t => (Number.isFinite(t) ? new Date(t).toLocaleString(loc(), { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');
  const ago = t => { if (!Number.isFinite(t)) return '—'; const s = (Date.now() - t) / 1000; if (s < 90) return L('agoNow'); if (s < 3600) return L('agoMin', { n: Math.round(s / 60) }); if (s < 172800) return L('agoH', { n: Math.round(s / 3600) }); return L('agoD', { n: Math.round(s / 86400) }); };
  const tr = (key, fb) => { try { const v = key && i18n && i18n.t ? i18n.t(key) : ''; return v && v !== key ? v : fb; } catch { return fb; } };
  const modeName = m => tr(MODE_KEY[m], String(m || ''));
  const mapName = m => tr('map.' + m, String(m || ''));
  const h = (tag, attrs, ...kids) => {
    const e = document.createElement(tag);
    for (const k in attrs || {}) { const v = attrs[k]; if (v === null || v === undefined || v === false) continue; if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : String(v)); }
    for (const c of kids.flat(Infinity)) if (c !== null && c !== undefined && c !== false) e.append(c && c.nodeType ? c : String(c));
    return e;
  };
  const icon = () => { const s = document.createElement('span'); s.innerHTML = SHIELD; return s.firstChild; };
  try { if (!document.getElementById('fzadm-css')) document.head.append(h('style', { id: 'fzadm-css', text: CSS })); } catch { /* cosmetic */ }

  /* ---------- server calls (account-sync.js call(): token, rotation) ---------- */
  async function api(method, path, body) {
    const s = acc && acc.sync;
    if (!s || typeof s.call !== 'function') return { status: 0, j: { err: 'network' } };
    try { return await s.call(method, path, body); } catch { return { status: 0, j: { err: 'network' } }; }
  }
  function errText(r) {
    const e = r && r.j && r.j.err;
    if (!r || r.status === 0) return L('errNet');
    if (e === 'owner_only') return L('errOwnerOnly');
    if (r.status === 403) return L('errForbidden');
    if (r.status === 429) return L('errRate');
    if (r.status === 404) return L('errNotFound');
    if (e === 'is_admin') return L('adminNoBan');
    if (e === 'is_owner') return L('errOwner'); if (e === 'owner_only') return L('errOwnerOnly'); if (e === 'already') return L('errAlready');
    if (e === 'schema' && r.j.path === 'reason') return L('errReason');
    return L('errOther', { e: e || 'http_' + r.status });
  }

  /* ---------- entry buttons: top bar (wide screens, phones) and hub account area (761-1440 px, where the top bar has no room) ---------- */
  // Measured: at 1280 and 1366 px a labelled button in the top bar pushes the rank block over the navigation; CSS shows one of the two.
  let btn = null, btnHub = null;
  const mkBtn = kind => h('button', { type: 'button', class: 'fzadm-btn is-' + kind, 'data-fid': kind === 'top' ? 'admin:open' : 'admin:open-hub', title: L('open'), 'aria-label': L('open'), onclick: () => open() }, icon(), h('span', { text: L('admin') }));
  const label = b => { if (!b) return; b.title = L('open'); b.setAttribute('aria-label', L('open')); b.lastChild.textContent = L('admin'); };
  function place() {
    const root = menuRoot && menuRoot.querySelector('.fzm'); if (!root) return;
    const top = root.querySelector('.fzm-top');
    if (top && !(btn && top.contains(btn))) { const slot = top.querySelector('.fzm-id') || top; btn = btn || mkBtn('top'); const chip = slot.querySelector('.fzm-acct'); if (chip) chip.after(btn); else slot.append(btn); }
    const head = root.querySelector('.fzh-hub .fzm-play-head');
    if (head && !(btnHub && head.contains(btnHub))) { btnHub = btnHub || mkBtn('hub'); const acct = head.querySelector('.fzh-acct'); if (acct) acct.before(btnHub); else head.append(btnHub); }
    label(btn); label(btnHub);
  }
  let queued = false;
  const mo = new MutationObserver(() => { if (!queued) { queued = true; queueMicrotask(() => { queued = false; try { watch(); } catch { /* next redraw */ } }); } });
  let watched = null;
  function watch() {       // the menu empties and refills its top bar and main area: put the buttons back after each redraw
    const root = menuRoot && menuRoot.querySelector('.fzm');
    if (root && root !== watched) { watched = root; mo.disconnect(); for (const q of [root.querySelector('.fzm-top'), root.querySelector('.fzm-main')]) if (q) mo.observe(q, { childList: true }); }
    if (!root && menuRoot) mo.observe(menuRoot, { childList: true });
    place();
  }
  watch();
  const offLang = (() => { try { return i18n && i18n.on ? i18n.on('change', () => { place(); if (panel) render(); }) : null; } catch { return null; } })();

  /* ---------- the panel ---------- */
  const st = { tab: 'accounts', q: '', items: null, total: 0, qErr: false, sel: null, card: null, cardErr: null, online: null, log: null, busy: false, roster: null, owner: false, you: null };
  /* [admin-live] live control (admin-live-ui.js): created once its module has loaded; the ONLINE tab falls back to the plain list without it */
  let live = null;
  import('./admin-live-ui.js?v=rc10.20').then(m => {
    live = m.create({ api: (a, b, c) => api(a, b, c), toast: (t, e) => toast(t, e), i18n, net: deps.net, refresh: () => { if (panel && st.tab === 'online') loadOnline(); }, close: () => close(), open: tab => open(tab), h, modeName, mapName, nf, L,
      render: () => render(), you: () => (st.online && st.online.you) || null, at: () => (st.online && st.online.at) || null,
      selectAccount: id => { st.tab = 'accounts'; clearInterval(onlineT); onlineT = 0; if (!st.items) search(st.q); select(id); } });
    if (panel && st.tab === 'online') render();
  }).catch(e => console.warn('[admin] live control unavailable', e));
  /* [admin-live] CARTES tab: the map inspector and its notes (map-inspector.js): without it, no tab */
  let maps = null;
  import('./map-inspector.js?v=rc10.20').then(m => { maps = m.create({ api: (a, b, c) => api(a, b, c), toast: (t, e) => toast(t, e), i18n, h, net: deps.net, render: () => render(), close: () => close(), open: tab => open(tab) }); if (panel) render(); }).catch(e => console.warn('[admin] map inspector unavailable', e));
  /* [admin-live] INVITÉS and BANNIS tabs: players without an account, every total ban (guest-admin-ui.js): without it, no tabs */
  let guests = null;
  import('./guest-admin-ui.js?v=rc10.20').then(m => { guests = m.create({ api: (a, b, c) => api(a, b, c), toast: (t, e) => toast(t, e), i18n, h, modeName, mapName, render: () => render(), open: tab => open(tab), watch: code => { if (live) live.watch(code); } }); if (panel) render(); }).catch(e => console.warn('[admin] guests unavailable', e));
  /* [stats] STATS tab: activity, retention, economy, money from the match statistics (stats-admin-ui.js): without it, no tab */
  let stats = null;
  import('./stats-admin-ui.js?v=rc10.20').then(m => { stats = m.create({ api: (a, b, c) => api(a, b, c), toast: (t, e) => toast(t, e), i18n, h, modeName, render: () => render() }); if (panel) render(); }).catch(e => console.warn('[admin] stats unavailable', e));
  /* [ventes] VENTES tab (sales-admin-ui.js): OWNERS only. Loaded once GET /api/admin/admins said owner: true (loadRoster), never for another admin;
     the server refuses anyone else anyway (sales-server.js). Without the file: no tab. */
  let sales = null, salesP = null;
  function loadSales() {
    if (salesP) return;
    salesP = import('./sales-admin-ui.js?v=rc10.20').then(m => { sales = m.create({ api: (a, b, c) => api(a, b, c), toast: (t, e) => toast(t, e), h, render: () => render(), errText: r => errText(r) }); if (panel) render(); })
      .catch(e => { salesP = null; console.warn('[admin] sales tab unavailable', e); });
  }
  let mail = null, mailP = null;       // [mails] owners only: the e-mails tab (mail-admin-ui.js), loaded like the sales tab
  function loadMail() {
    if (mailP) return;
    mailP = import('./mail-admin-ui.js?v=rc10.20').then(m => { mail = m.create({ api: (a, b, c) => api(a, b, c), toast: (t, e) => toast(t, e), h, render: () => render(), errText: r => errText(r) }); if (panel) render(); })
      .catch(e => { mailP = null; console.warn('[admin] mail tab unavailable', e); });
  }
  /* [visites] VISITES tab: the site's audience (visits-admin-ui.js, GET /api/admin/visits; the STATS rule: owners and named admins). Without it: no tab. */
  let visits = null;
  import('./visits-admin-ui.js?v=rc10.20').then(m => { visits = m.create({ api: (a, b, c) => api(a, b, c), toast: (t, e) => toast(t, e), h, render: () => render(), errText: r => errText(r) }); if (panel) render(); }).catch(e => console.warn('[admin] visits tab unavailable', e));
  /* [bugs] BUGS tab: the players' bug reports (bug-admin.js), with a badge of the new ones: without it, no tab */
  let bugs = null;
  import('./bug-admin.js?v=rc10.20').then(m => { bugs = m.create({ api: (a, b, c) => api(a, b, c), toast: (t, e) => toast(t, e), i18n, h, render: () => render() }); bugs.count(); if (panel) render(); }).catch(e => console.warn('[admin] bug reports unavailable', e));
  /* [front-classement] FRONT tab and the exclusive items of a card (admin-front-ui.js): without it, no tab and the card as before */
  let front = null;
  import('./admin-front-ui.js?v=rc10.20').then(m => {
    front = m.create({ api: (a, b, c) => api(a, b, c), toast: (t, e) => toast(t, e), h, L, lang: () => (li() ? 'en' : 'fr'), render: () => render(), nf, fmt, fmtDay, pic: (a, b, c) => pic(a, b, c), errText: r => errText(r), st,
      selectAccount: id => { st.tab = 'accounts'; clearInterval(onlineT); onlineT = 0; if (!st.items) search(st.q); select(id); } });
    if (panel) render();
  }).catch(e => console.warn('[admin] front tab unavailable', e));
  let panel = null, body = null, toastEl = null, toastT = 0, searchT = 0, onlineT = 0, layer = null, armed = null, inertEls = [];
  function toast(text, err) {
    if (!toastEl) return;
    toastEl.textContent = text; toastEl.classList.toggle('is-err', !!err); toastEl.classList.add('is-on');
    clearTimeout(toastT); toastT = setTimeout(() => { if (toastEl) toastEl.classList.remove('is-on'); }, 3600);
  }
  function open(tab) {
    if (panel) { if (tab) setTab(tab); return; }
    st.tab = tab || st.tab;
    toastEl = h('div', { class: 'fzadm-toast', role: 'status', 'aria-live': 'polite' });
    body = h('div', { class: 'fzadm-body' });
    panel = h('div', { id: 'fzadm', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'fzadm-t', 'data-fid': 'admin:panel' }, h('div', { class: 'fzadm-box', tabindex: '-1' }, h('header', { class: 'fzadm-head' }), body, toastEl));
    panel.addEventListener('keydown', onKey);       // bubble phase: the fields' own keys (Enter) run first
    document.addEventListener('keydown', onDocKey, true);       // focus lost outside the panel (an element redrawn under it): Escape and Tab still work
    document.body.append(panel);
    inertEls = [menuRoot].filter(Boolean); for (const e of inertEls) e.inert = true;
    try { if (document.pointerLockElement) document.exitPointerLock(); } catch { /* none */ }
    render();
    if (st.tab === 'accounts' && !st.items) search('');
    if (st.tab === 'online') loadOnline();
    if (st.tab === 'log') loadLog();
    if (bugs) bugs.count();       // [bugs] the badge of new reports
    loadRoster();
    const f = panel.querySelector('input[type=search]') || panel.querySelector('.fzadm-x'); if (f) f.focus();
  }
  function close() {
    if (!panel) return;
    clearTimeout(searchT); clearInterval(onlineT); onlineT = 0; clearTimeout(toastT);
    document.removeEventListener('keydown', onDocKey, true);
    panel.remove(); panel = null; body = null; toastEl = null; layer = null; armed = null;
    for (const e of inertEls) e.inert = false; inertEls = [];
    const back = [btn, btnHub].find(b => b && b.isConnected && b.offsetParent !== null); if (back) back.focus();
  }
  function onKey(e) {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (layer) closeLayer(); else if (st.tab === 'accounts' && st.sel && matchMedia('(max-width:860px)').matches) { st.sel = null; render(); } else close(); return; }       // phone: Escape on a card goes back to the list first
    if (e.key === 'Tab') {       // keep the focus inside the panel (or the dialog on top of it)
      const scope = layer || panel, f = [...scope.querySelectorAll('button,input,textarea,[tabindex]:not([tabindex="-1"])')].filter(x => !x.disabled && x.offsetParent !== null);
      if (!f.length) return; const i = f.indexOf(document.activeElement);
      if (i < 0) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); } else if (e.shiftKey && i === 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
    }
    e.stopPropagation();       // the menu's own keys stay out of the panel
  }
  function onDocKey(e) {
    if (!panel || panel.contains(e.target) || (e.key !== 'Escape' && e.key !== 'Tab')) return;
    onKey(e); e.stopPropagation();
  }
  /** After a redraw: focus back on the same control, else inside the panel (never left on the page behind). */
  function refocus(fid, sel) {
    if (!panel) return;
    const k = fid ? panel.querySelector(`[data-fid="${fid}"]`) : null;
    if (k && k.offsetParent !== null) { k.focus(); if (sel && document.activeElement === k) { try { k.setSelectionRange(sel[0], sel[1]); } catch { /* not a text field */ } } return; }
    const a = document.activeElement;
    if (!a || a === document.body || !panel.contains(a)) { const box = panel.querySelector('.fzadm-box'); if (box) box.focus({ preventScroll: true }); }
  }
  function setTab(t) {
    if (st.tab === t) return;
    st.tab = t; clearInterval(onlineT); onlineT = 0; render();
    if (t === 'online') loadOnline(); if (t === 'log') loadLog(); if (t === 'accounts' && !st.items) search(st.q); if (t === 'admins') loadRoster(); if (t === 'front' && front) front.load(); if (t === 'maps' && maps) maps.load(); if (t === 'bugs' && bugs) bugs.load(); if (t === 'guests' && guests) guests.load(); if (t === 'bans' && guests) guests.loadBans(); if (t === 'stats' && stats) stats.load(); if (t === 'sales' && sales) sales.load(); if (t === 'mail' && mail) mail.load(); if (t === 'visits' && visits) visits.load();       // [visites] [mails]
  }
  function render() {
    if (!panel) return;
    const keep = document.activeElement && panel.contains(document.activeElement) && !(layer && layer.contains(document.activeElement)) ? document.activeElement.dataset.fid || null : null;
    const keepSel = keep && typeof document.activeElement.selectionStart === 'number' ? [document.activeElement.selectionStart, document.activeElement.selectionEnd] : null;       // [admin-live] a field being typed in keeps its caret across the redraw
    const head = panel.querySelector('.fzadm-head'); head.textContent = '';
    const tabs = h('div', { class: 'fzadm-tabs', role: 'tablist', 'aria-label': L('title') });
    for (const [id, k] of [['accounts', 'tabAccounts'], ...(guests ? [['guests', 'tabGuests']] : []), ['online', 'tabOnline'], ['admins', 'tabAdmins'], ...(front ? [['front', 'tabFront']] : []), ...(maps ? [['maps', 'tabMaps']] : []), ...(bugs ? [['bugs', 'tabBugs']] : []), ...(stats ? [['stats', 'tabStats']] : []), ...(sales && st.owner ? [['sales', 'tabSales']] : []), ...(visits ? [['visits', 'tabVisits']] : []), ...(mail && st.owner ? [['mail', 'tabMail']] : []), ...(guests ? [['bans', 'tabBans']] : []), ['log', 'tabLog']]) tabs.append(h('button', { type: 'button', role: 'tab', class: 'fzadm-tab', 'aria-selected': st.tab === id ? 'true' : 'false', 'data-fid': 'admin:tab:' + id, onclick: () => setTab(id) }, L(k), id === 'bugs' && bugs && bugs.badge() ? h('span', { class: 'fzbg-badge', 'data-fid': 'admin:bugs-badge', 'aria-label': bugs.badge() + ' new', text: String(bugs.badge()) }) : null));       // [mails] + the owners-only MAILS tab, right after VISITES
    head.append(h('h2', { id: 'fzadm-t' }, icon(), L('title')), tabs, h('button', { type: 'button', class: 'fzadm-x', 'aria-label': L('close'), title: L('close'), 'data-fid': 'admin:close', text: '×', onclick: close }));
    body.textContent = '';
    body.append(st.tab === 'accounts' ? paneAccounts() : st.tab === 'online' ? paneOnline() : st.tab === 'admins' ? paneAdmins() : st.tab === 'front' && front ? front.pane() : st.tab === 'maps' && maps ? maps.pane() : st.tab === 'bugs' && bugs ? bugs.pane() : st.tab === 'guests' && guests ? guests.paneGuests() : st.tab === 'bans' && guests ? guests.paneBans() : st.tab === 'stats' && stats ? stats.pane() : st.tab === 'sales' && sales && st.owner ? sales.pane() : st.tab === 'mail' && mail && st.owner ? mail.pane() : st.tab === 'visits' && visits ? visits.pane() : paneLog());       // [mails] MAILS pane
    if (!layer) refocus(keep, keepSel);
  }

  /* ---------- ACCOUNTS ---------- */
  function paneAccounts() {
    const input = h('input', { type: 'search', 'data-fid': 'admin:search', placeholder: L('searchPh'), 'aria-label': L('searchLabel'), maxlength: '32', autocomplete: 'off', spellcheck: 'false', value: st.q });
    input.value = st.q;
    input.addEventListener('input', () => { st.q = input.value; clearTimeout(searchT); searchT = setTimeout(() => search(st.q), 300); });
    input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); clearTimeout(searchT); search(st.q); } });
    const hint = st.qErr ? L('badQ') : st.items === null ? '…' : !st.q.trim() ? L('recent') : st.total > st.items.length ? L('resultsMore', { n: st.total }) : L('results', { n: st.total });
    const list = h('ul', { class: 'fzadm-results', 'aria-label': L('tabAccounts') });
    if (st.items && !st.items.length && !st.qErr) list.append(h('li', { class: 'fzadm-hint', text: L('none') }));
    for (const a of st.items || []) {
      const tags = h('span', { class: 'fzadm-tags' }, a.admin ? h('i', { class: 'fzadm-tag tg-adm', text: L('stAdmin') }) : null, a.ban ? h('i', { class: 'fzadm-tag tg-ban', text: L('stBan') }) : null, a.online ? h('i', { class: 'fzadm-tag tg-on', text: L('online') }) : null);
      list.append(h('li', null, h('button', { type: 'button', class: 'fzadm-row' + (a.ban ? ' is-ban' : ''), 'aria-current': st.sel === a.id ? 'true' : null, 'data-fid': 'admin:acc:' + a.pseudo, onclick: () => select(a.id) },
        pic(a.av, 40, 'fzadm-avr'), h('span', null, h('b', { text: a.pseudo }), h('small', { text: `${L('created')} ${fmtDay(a.created)} · ${L('seenShort')} ${ago(a.seen)}` })), tags)));
    }
    const pane = h('div', { class: 'fzadm-pane' + (st.sel ? ' is-detail' : ''), role: 'tabpanel' },
      h('section', { class: 'fzadm-list' }, h('div', { class: 'fzadm-search' }, input), h('p', { class: 'fzadm-hint' + (st.qErr ? ' is-err' : ''), 'aria-live': 'polite', text: hint }), list),
      h('section', { class: 'fzadm-detail', 'aria-live': 'polite' }, detailCard()));
    return pane;
  }
  async function search(q) {
    q = String(q || '').trim();
    if (q && !/^[A-Za-z0-9_-]{1,32}$/.test(q)) { st.qErr = true; st.items = []; st.total = 0; render(); return; }
    st.qErr = false;
    const r = await api('GET', '/api/admin/accounts' + (q ? '?q=' + encodeURIComponent(q) : ''));
    if (q !== String(st.q || '').trim()) return;       // a newer search is on its way
    if (r.status !== 200) { st.items = []; st.total = 0; render(); toast(errText(r), true); if (r.status === 403) denied(); return; }
    st.items = Array.isArray(r.j.items) ? r.j.items : []; st.total = Number.isFinite(r.j.total) ? r.j.total : st.items.length;
    render();
  }
  async function select(id) {
    st.sel = id; st.card = null; st.cardErr = null; armed = null; render();
    const r = await api('GET', '/api/admin/account?id=' + encodeURIComponent(id));
    if (st.sel !== id) return;
    if (r.status !== 200) { st.cardErr = errText(r); render(); if (r.status === 403) denied(); return; }
    st.card = r.j.account; render();
    const d = body && body.querySelector('.fzadm-detail'); if (d && matchMedia('(max-width:860px)').matches) { d.scrollTop = 0; const b = d.querySelector('[data-fid="admin:back"]'); if (b) b.focus({ preventScroll: true }); }       // phone: the card from its top, « Retour » first
  }
  function detailCard() {
    if (!st.sel) return h('div', { class: 'fzadm-empty', text: L('pick') });
    const back = h('button', { type: 'button', class: 'fzadm-back', 'data-fid': 'admin:back', text: '← ' + L('back'), onclick: () => { st.sel = null; render(); } });
    if (st.cardErr) return h('div', { class: 'fzadm-card' }, back, h('p', { class: 'fzadm-note is-ban', text: st.cardErr }));
    const a = st.card; if (!a) return h('div', { class: 'fzadm-card' }, back, h('p', { class: 'fzadm-hint', text: '…' }));
    const b = a.ban, banned = !!(b && b.active), p = a.profile || {};
    const cell = (k, v, sub, inline) => h('div', null, h('dt', { text: L(k) }), h('dd', null, v, sub ? h('small', { class: inline ? 'is-in' : null, text: ' ' + sub }) : null));
    const copy = h('button', { type: 'button', class: 'fzadm-mini', 'data-fid': 'admin:copy', text: L('copy'), onclick: () => { try { navigator.clipboard.writeText(a.id).then(() => toast(L('copied')), () => {}); } catch { /* no clipboard */ } } });
    const grid = h('dl', null,
      cell('created', fmt(a.created)), cell('seen', fmt(a.seen), ago(a.seen)), cell('sessions', nf(a.sessions)), cell('rev', nf(a.rev)),
      cell('level', nf(p.level), `(${nf(p.xp)} XP)`, true), cell('credits', nf(p.cr), '₡', true), Number.isFinite(p.ec) ? cell('eclats', nf(p.ec)) : null,
      cell('outfits', nf(p.outfits)), cell('weapons', nf(p.weapons)), cell('finishes', nf(p.finishes)), cell('special', nf(p.special)), cell('gear', nf(p.gear)));
    const notes = [];
    if (p.empty) notes.push(h('p', { class: 'fzadm-note', text: L('noProfile') }));
    if (b) {
      const by = L('banBy', { who: b.byPseudo || (b.by ? b.by.slice(0, 8) + '…' : '?'), d: fmt(b.at) });
      if (banned && b.total && b.skipped > 0 && !b.shared) notes.push(h('p', { class: 'fzadm-note is-ban', 'data-fid': 'admin:ban-held' }, L('heldN', { n: b.skipped }), h('br'), h('small', { text: L('shareW') }), h('br'),       // [admin-live] « même box » later
        h('button', { type: 'button', class: 'fzadm-act is-danger', 'data-fid': 'admin:ban-share', style: 'margin-top:8px', text: st.armShare === a.id ? L('shareGo') + ' ?' : L('shareGo'), onclick: async () => { if (st.armShare !== a.id) { st.armShare = a.id; render(); return; } st.armShare = null; const r = await api('POST', '/api/admin/bans/shared', { id: a.id }); if (r.status !== 200) { toast(errText(r), true); return; } toast(L('sharedOn') + ' · ' + L('ipsN', { n: r.j.ips | 0 })); select(a.id); } })));
      if (banned) notes.push(h('p', { class: 'fzadm-note is-ban', 'data-fid': 'admin:ban-info' }, b.total ? h('b', { text: L('banTotal').toUpperCase() + ' · ' + L('ipsN', { n: b.ips | 0 }) + (b.shared ? ' · ' + L('sharedOn') : '') + ' — ' }) : null, h('b', { text: (b.until === null ? L('banPerm') : L('banUntil', { d: fmtLong(b.until) })) + ' — ' }), L('reason', { r: b.reason }), h('br'), h('small', { text: by })));
      else notes.push(h('p', { class: 'fzadm-note', text: `${L('banOver', { d: fmt(b.until) })} — ${L('reason', { r: b.reason })} (${by})` }));
    }
    const on = Array.isArray(a.online) ? a.online : [];
    notes.push(h('p', { class: 'fzadm-note' + (on.length ? ' is-on' : ''), 'data-fid': 'admin:where' }, h('b', { text: (on.length ? L('online') : L('offline')) + (on.length ? ' — ' : '') }),
      on.map((w, i) => [i ? ' · ' : '', w.room ? L('inRoom', { code: w.room, mode: modeName(w.mode), map: mapName(w.map), state: w.match ? L('playing') : L('lobby') }) : L('noRoom')])));
    const arm = (key, fn) => {       // two clicks: the first asks to confirm (4 s)
      const isArmed = armed === key;
      return h('button', { type: 'button', class: 'fzadm-act' + (isArmed ? ' is-arm' : ''), 'data-fid': 'admin:' + key, disabled: st.busy || null, text: isArmed ? L('sure') : L(key), onclick: () => { if (armed !== key) { armed = key; render(); setTimeout(() => { if (armed === key) { armed = null; render(); } }, 4000); return; } armed = null; fn(); } });
    };
    const w = a.wallet || null, rp = a.rep || null;
    if (w || rp) notes.push(h('p', { class: 'fzadm-note', 'data-fid': 'admin:wallet' }, h('b', { text: L('walletT') + ' — ' }), L('walletLine', { ec: nf(w ? w.ec : 0), n: nf(w ? w.n : 0) }), h('br'), h('b', { text: L('rep') + ' — ' }),
      rp ? L('repLine', { ec: nf(rp.ec), pt: rp.pt, pp: rp.pp ? L('officerShort') : '', sd: rp.sd }) : L('noReport')));
    if (w && w.plus) { const P = w.plus, en = !!li(), d = P.until ? fmt(P.until) : '—', back = (P.per || []).filter(x => x.rev && !x.back).length;       // [front-plus] FRONT+ (plus-server.js adminView): state, months paid, the subscription id
      const state = P.active ? (P.cancel ? (en ? `cancelled, active until ${d}` : `résilié, actif jusqu’au ${d}`) : (en ? `active until ${d}` : `actif jusqu’au ${d}`)) : P.st === 'past_due' ? (en ? 'payment failed (Stripe retries)' : 'paiement refusé (Stripe réessaie)') : (en ? 'ended' : 'terminé');
      notes.push(h('p', { class: 'fzadm-note' + (P.active ? ' is-on' : ''), 'data-fid': 'admin:plus' }, h('b', { text: 'FRONT+ — ' }), `${state} · ${en ? 'months paid' : 'mois payés'} : ${P.months}${back ? ` · ${back} ${en ? 'taken back' : 'repris'}` : ''}${P.test ? ' · test' : ''}${P.sub ? ` · ${P.sub}` : ''}`)); }
    if (Array.isArray(a.adj) && a.adj.length) notes.push(h('div', { 'data-fid': 'admin:adj' }, h('p', { class: 'fzadm-hint', text: L('adjT') }), h('ul', { class: 'fzadm-adj' },
      a.adj.slice(0, 6).map(x => h('li', { class: x.ack ? 'is-ack' : null }, h('b', { text: adjText(x) }), h('span', { text: `${fmt(x.at)} · ${x.ack ? L('adjAck', { d: fmt(x.ack) }) : L('adjWait')}` }))))));
    const own = !!a.owner, self = !!st.you && st.you === a.id, safe = own && !self;
    if (own) notes.push(h('p', { class: 'fzadm-note is-on', 'data-fid': 'admin:owner-note', text: L('ownerSafe') }));
    if (front) { try { const xb = front.cardBlock(a, !!st.owner); if (xb) notes.push(xb); } catch (e) { console.warn('[admin] exclusive items', e); } }       // [front-classement]
    const kickBtn = safe ? h('button', { type: 'button', class: 'fzadm-act', 'data-fid': 'admin:kick', disabled: true, title: L('ownerSafe'), text: L('kick') }) : arm('kick', () => doKick(a));
    const acts = h('div', { class: 'fzadm-acts' },
      h('button', { type: 'button', class: 'fzadm-act is-edit', 'data-fid': 'admin:edit', disabled: st.busy || safe || null, title: safe ? L('ownerSafe') : null, text: L('edit'), onclick: () => editDialog(a) }),
      banned ? arm('unban', () => doUnban(a)) : h('button', { type: 'button', class: 'fzadm-act is-danger', 'data-fid': 'admin:ban', disabled: st.busy || a.admin || null, title: own ? L('ownerSafe') : a.admin ? L('adminNoBan') : null, text: L('ban'), onclick: () => banDialog(a) }),
      kickBtn,
      st.owner && !a.admin && !banned ? arm('promote', () => doRole(a, 'promote')) : null,
      st.owner && a.admin && !own ? arm('demote', () => doRole(a, 'demote')) : null,
      h('button', { type: 'button', class: 'fzadm-act', 'data-fid': 'admin:refresh', text: L('refresh'), onclick: () => select(a.id) }));
    if (!st.owner && st.roster && !own) acts.append(h('p', { class: 'fzadm-hint', 'data-fid': 'admin:owner-only', text: L('ownerOnly') }));
    return h('article', { class: 'fzadm-card', 'data-fid': 'admin:card' }, back,
      h('div', { class: 'fzadm-ch' }, pic(a.av, 72, 'fzadm-avc'), h('div', { style: 'min-width:0' }, h('h3', { text: a.pseudo }, a.title && globalThis.FZExclusiveData ? h('i', { class: 'fzadm-tag tg-adm', 'data-fid': 'admin:title', style: 'margin-left:10px;font-size:14px;vertical-align:middle', text: globalThis.FZExclusiveData.titleName(a.title, li() ? 'en' : 'fr', true) }) : null), h('div', { class: 'fzadm-id' }, h('code', { text: a.id }), copy)),
        h('span', { class: 'fzadm-state ' + (a.owner ? 'is-own' : banned ? 'is-ban' : 'is-ok'), 'data-fid': 'admin:role', text: a.owner ? L('stOwner') : a.admin ? L('stAdmin') : banned ? L('stBan') : L('stOk') })),
      grid, notes, acts);
  }
  function refreshRow(id, patch) { if (!st.items) return; const it = st.items.find(x => x.id === id); if (it) Object.assign(it, patch); }
  async function doUnban(a) {
    st.busy = true; render();
    const r = await api('POST', '/api/admin/unban', { id: a.id });
    st.busy = false;
    if (r.status !== 200) { render(); toast(errText(r), true); if (r.status === 403) denied(); return; }
    toast(L('doneUnban', { p: a.pseudo })); refreshRow(a.id, { ban: null }); select(a.id);
  }
  async function doRole(a, what) {
    st.busy = true; render();
    const r = await api('POST', '/api/admin/' + what, { id: a.id });
    st.busy = false;
    if (r.status !== 200) { render(); toast(errText(r), true); if (r.status === 403 && !(r.j && r.j.err === 'owner_only')) denied(); return; }
    toast(L(what === 'promote' ? 'donePromote' : 'doneDemote', { p: a.pseudo })); refreshRow(a.id, what === 'promote' ? { admin: 1 } : { admin: undefined }); loadRoster(); select(a.id);
  }
  async function loadRoster() {       // silent: an older server has no roster route
    const r = await api('GET', '/api/admin/admins');
    if (!panel) return;
    if (r.status === 200 && Array.isArray(r.j.items)) { st.roster = r.j.items; st.owner = !!r.j.owner; st.you = typeof r.j.you === 'string' ? r.j.you : null; if (st.owner) { loadSales(); loadMail(); } if (st.tab === 'admins' || st.sel) render(); }       // [ventes] owners: the VENTES tab · [mails] and the MAILS tab
    else if (r.status === 403 && r.j && r.j.err === 'forbidden') denied();
  }
  function paneAdmins() {
    const list = h('div', { class: 'fzadm-roster', 'data-fid': 'admin:roster' });
    const items = st.roster || [];
    for (const x of items) {
      const named = !x.owner && x.at ? L('namedBy', { who: x.byPseudo || (x.by ? x.by.slice(0, 8) + '…' : '?'), d: fmtDay(x.at) }) : '';
      list.append(h('div', { class: 'fzadm-rr' + (x.owner ? ' is-own' : ''), 'data-fid': 'admin:roster:' + (x.pseudo || x.id) },
        pic(x.av, 44, 'fzadm-avr'), h('span', { class: 'fzadm-rt' }, h('b', { text: x.pseudo || L('missingAcc') }), h('small', { text: named || ' ' })),
        h('i', { class: 'fzadm-tag ' + (x.owner ? 'tg-own' : 'tg-adm'), text: x.owner ? L('stOwner') : L('stAdmin') }),
        !x.missing ? h('button', { type: 'button', class: 'fzadm-mini', 'data-fid': 'admin:roster-open:' + (x.pseudo || x.id), text: L('openCard'), onclick: () => { st.tab = 'accounts'; if (!st.items) search(st.q); select(x.id); } }) : null,
        st.owner && !x.owner ? h('button', { type: 'button', class: 'fzadm-mini', 'data-fid': 'admin:roster-demote:' + (x.pseudo || x.id), text: armed === 'rd:' + x.id ? L('sure') : L('demote'),
          onclick: () => { if (armed !== 'rd:' + x.id) { armed = 'rd:' + x.id; render(); setTimeout(() => { if (armed === 'rd:' + x.id) { armed = null; render(); } }, 4000); return; } armed = null; doRole({ id: x.id, pseudo: x.pseudo || x.id }, 'demote'); } }) : null));
    }
    if (st.roster && !items.some(x => !x.owner)) list.append(h('p', { class: 'fzadm-hint', text: L('noAdmins') }));
    const hint = h('p', { class: 'fzadm-note', 'data-fid': 'admin:roster-hint', text: st.owner ? L('ownerHint') : L('ownerOnly') });
    const bar = h('div', { class: 'fzadm-bar' }, h('p', { class: 'fzadm-hint', text: st.roster ? L('rosterCount', { n: items.length }) : '…' }), h('button', { type: 'button', class: 'fzadm-mini', 'data-fid': 'admin:roster-refresh', text: L('refresh'), onclick: () => loadRoster() }));
    return h('div', { class: 'fzadm-pane', role: 'tabpanel' }, h('div', { class: 'fzadm-col' }, bar, hint, list));
  }
  async function doKick(a) {
    st.busy = true; render();
    const r = await api('POST', '/api/admin/kick', { id: a.id });
    st.busy = false;
    if (r.status !== 200) { render(); toast(errText(r), true); if (r.status === 403) denied(); return; }
    toast(L('doneKick', { p: a.pseudo, n: r.j.kicked || 0 })); refreshRow(a.id, { online: 0 }); setTimeout(() => { if (st.sel === a.id) select(a.id); }, 600);
  }

  /* ---------- ban dialog ---------- */
  function closeLayer() { if (layer) { const was = layer.dataset.kind; layer.remove(); layer = null; refocus(was === 'edit' ? 'admin:edit' : body && body.querySelector('[data-fid="admin:ban"]') ? 'admin:ban' : 'admin:unban'); } }
  function banDialog(a) {
    if (!panel || layer) return;
    let dur = null;
    const reason = h('textarea', { 'data-fid': 'admin:reason', maxlength: '200', rows: '3', placeholder: L('motivePh'), id: 'fzadm-reason' });
    const count = h('small', { class: 'fzadm-count', 'aria-live': 'polite', text: '0 / 200' });
    const ok = h('button', { type: 'button', class: 'fzadm-act is-danger', 'data-fid': 'admin:ban-confirm', disabled: true, text: L('confirmBan') });
    const tot = h('input', { type: 'checkbox', 'data-fid': 'admin:ban-total', id: 'fzadm-total' });
    const lim = h('p', { class: 'fzadm-lim', 'data-fid': 'admin:ban-limits', text: L('totalLim') }); lim.hidden = true;
    const note = h('p', { 'data-fid': 'admin:ban-note', text: L('dlgNote') });
    const shr = h('input', { type: 'checkbox', 'data-fid': 'admin:ban-shared', id: 'fzadm-shared' });       // [admin-live] « même box »: only with a total ban
    const shrBox = h('label', { class: 'fzadm-total', for: 'fzadm-shared', 'data-fid': 'admin:ban-shared-box' }, shr, h('span', null, h('b', { text: L('shareT') }), h('small', { text: L('shareW') }))); shrBox.hidden = true;
    tot.addEventListener('change', () => { shrBox.hidden = !tot.checked; if (!tot.checked) shr.checked = false; });
    tot.addEventListener('change', () => { lim.hidden = !tot.checked; ok.textContent = tot.checked ? L('confirmTotal') : L('confirmBan'); note.textContent = tot.checked ? L('dlgNoteTotal') : L('dlgNote'); });
    const can = () => !!dur && reason.value.trim().length >= 1 && reason.value.length <= 200;
    const upd = () => { count.textContent = `${reason.value.length} / 200`; ok.disabled = !can(); };
    reason.addEventListener('input', upd);
    const durs = h('div', { class: 'fzadm-durs' });
    for (const d of DURS) {
      const inp = h('input', { type: 'radio', name: 'fzadm-dur', value: d, 'data-fid': 'admin:dur:' + d });
      inp.addEventListener('change', () => { if (inp.checked) { dur = d; upd(); } });
      durs.append(h('label', { class: 'fzadm-dur' }, inp, h('span', { text: L('d' + d) })));
    }
    ok.addEventListener('click', async () => {
      if (!can() || st.busy) return;
      st.busy = true; ok.disabled = true;
      const r = await api('POST', '/api/admin/ban', { id: a.id, dur, reason: reason.value.trim(), ...(tot.checked ? { total: true, ...(shr.checked ? { shared: true } : null) } : null) });       // total only when asked; shared: « même box »
      st.busy = false;
      if (r.status !== 200) { ok.disabled = !can(); toast(errText(r), true); if (r.status === 403) { closeLayer(); denied(); } return; }
      closeLayer(); toast(r.j.ban && r.j.ban.total ? L('doneTotal', { p: a.pseudo, i: r.j.ips | 0, s: r.j.skipped | 0, n: r.j.kicked || 0 }) + (r.j.ban.shared ? ' · ' + L('sharedOn') : '') : L('doneBan', { p: a.pseudo, n: r.j.kicked || 0 })); refreshRow(a.id, { ban: r.j.ban, online: 0 }); select(a.id);
    });
    layer = h('div', { class: 'fzadm-layer' }, h('div', { class: 'fzadm-dlg', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'fzadm-dlg-t', 'data-fid': 'admin:ban-dialog' },
      h('h3', { id: 'fzadm-dlg-t', text: L('dlgTitle', { p: a.pseudo }) }),
      h('fieldset', null, h('legend', { text: L('dur') }), durs),
      h('div', null, h('label', { class: 'fzadm-lbl', for: 'fzadm-reason', text: L('motive') }), reason, count),
      note,
      h('label', { class: 'fzadm-total', for: 'fzadm-total' }, tot, h('span', null, h('b', { text: L('totalT') }), h('small', { text: L('totalD') }))), lim, shrBox,
      h('div', { class: 'fzadm-acts' }, h('button', { type: 'button', class: 'fzadm-act', 'data-fid': 'admin:ban-cancel', text: L('cancel'), onclick: closeLayer }), ok)));
    layer.addEventListener('click', e => { if (e.target === layer) closeLayer(); });
    panel.querySelector('.fzadm-box').append(layer);
    const first = layer.querySelector('input[type=radio]'); if (first) first.focus();
  }


  /* ---------- pictures, catalogue, adjustments as text ---------- */
  const AVD = globalThis.FZAvatarData, GXD = globalThis.FZGearData;
  function pic(id, size, cls) { const s2 = document.createElement('span'); s2.className = cls; s2.setAttribute('aria-hidden', 'true'); try { s2.innerHTML = avatarSvg(AVD && AVD.isAvatar(id) ? id : AVD ? AVD.DEFAULT : 'casque', size); } catch { /* no picture */ } return s2; }
  const lang = () => (li() ? 'en' : 'fr');
  const CATS = [
    { k: 'weapons', field: 'weapons', own: 'weapons', t: 'cWeapons', list: () => WEAPONS.map(w => ({ id: w.id, name: w.name, free: w.price === 0 })) },
    { k: 'outfits', field: 'outfits', own: 'outfits', t: 'cOutfits', list: () => OUTFITS.map(o => ({ id: o.id, name: o.name, free: o.price === 0 })) },
    { k: 'special', field: 'cos.out', own: 'out', t: 'cSpecial', list: () => (Array.isArray(globalThis.FZOutfitSets) ? globalThis.FZOutfitSets.map(o => ({ id: o.id, name: `${o.name} · ${o.colorway || ''}` })) : null) },
    { k: 'fin', field: 'cos.fin', own: 'fin', t: 'cFin', list: () => FINISHES.map(f => ({ id: f.id, name: finishName(f, lang()) })) },
    { k: 'gear', field: 'gxOwned', own: 'gx', t: 'cGear', list: () => (GXD ? Object.keys(GXD.ITEMS).filter(id => GXD.isLive(id)).map(id => ({ id, name: GXD.nameOf(id, lang()), free: GXD.ITEMS[id].price === 0 })) : []) },
    { k: 'att', field: 'attOwned', own: 'att', t: 'cAtt', list: () => Object.keys(ATTACHMENTS).filter(id => attPrice(id) > 0).map(id => ({ id, name: attText(lang(), id) })) },
    { k: 'av', field: 'avOwned', own: 'av', t: 'cAv', list: () => (AVD ? AVD.LIST.filter(x => x.lock && !x.lock.lv).map(x => ({ id: x.id, name: AVD.nameOf(x.id, lang()), av: true })) : []) },
  ];
  const nameOfItem = (field, id) => { const c = CATS.find(x => x.field === field); const it = c && (c.list() || []).find(x => x.id === id); return it ? it.name : id; };
  const FNAME = { xp: 'xp', cr: 'fCr', ec: 'fEc', av: 'fAv', pseudo: 'fPseudo', 'pass.tier': 'fTier', 'pass.prem': 'fPrem', streak: 'fStreak' };
  function adjText(x) {
    const f = String(x.field || ''), cat = CATS.find(c => c.field === f);
    if (cat) return `${L(cat.t)} ${x.kind === 'add' ? '+' : '−'} ${(Array.isArray(x.value) ? x.value : [x.value]).map(id => nameOfItem(f, id)).join(', ')}`;
    if (f.startsWith('wstats.')) return L('fRec', { w: f.slice(7) });
    const v = typeof x.value === 'boolean' ? L(x.value ? 'yes' : 'no') : x.value === null ? L('defPic') : f === 'av' && AVD ? AVD.nameOf(x.value, lang()) : Number.isFinite(x.value) ? nf(x.value) : String(x.value);
    return `${L(FNAME[f] || f)} ${x.kind === 'add' ? (x.value >= 0 ? '+' : '') : '→ '}${v}`;
  }

  /* ---------- edit dialog: staged changes, review, one POST ---------- */
  function editDialog(a) {
    if (!panel || layer) return;
    const p = a.profile || {}, owned = a.owned || {}, rp = a.rep || {}, wal = a.wallet || { ec: 0 };
    const ed = { xp: null, cr: { mode: 'set', v: '' }, ec: { mode: 'add', v: '' }, items: {}, av: undefined, pseudo: '', tier: '', prem: '', streak: '', ws: {}, note: '' };
    let tab = 'prog', cat = 'weapons', filt = '', reviewing = false, sending = false;
    const ownsNow = (c, id) => (owned[c.own] || []).includes(id);
    const want = (c, id) => { const m = ed.items[c.field]; return m && m.has(id) ? m.get(id) : ownsNow(c, id); };
    function ops() {
      const o = [], int = v => (v === '' || v === null ? null : Math.trunc(Number(v)));
      if (ed.xp !== null && Number.isInteger(ed.xp) && ed.xp !== (p.xp | 0)) o.push({ kind: 'set', field: 'xp', value: ed.xp });
      for (const k of ['cr', 'ec']) { const v = int(ed[k].v), cur = k === 'cr' ? p.cr | 0 : wal.ec | 0; if (v !== null && Number.isFinite(v) && !(ed[k].mode === 'add' && v === 0) && !(ed[k].mode === 'set' && v === cur)) o.push({ kind: ed[k].mode, field: k, value: v }); }
      for (const c of CATS) { const m = ed.items[c.field]; if (!m) continue; const add = [], del = []; for (const [id, on] of m) { if (on && !ownsNow(c, id)) add.push(id); if (!on && ownsNow(c, id)) del.push(id); }
        for (let i = 0; i < add.length; i += 50) o.push({ kind: 'add', field: c.field, value: add.slice(i, i + 50) }); for (let i = 0; i < del.length; i += 50) o.push({ kind: 'del', field: c.field, value: del.slice(i, i + 50) }); }
      if (ed.av !== undefined && ed.av !== (a.av || null)) o.push({ kind: 'set', field: 'av', value: ed.av });
      if (ed.tier !== '') o.push({ kind: 'set', field: 'pass.tier', value: Math.trunc(Number(ed.tier)) });
      if (ed.prem !== '') o.push({ kind: 'set', field: 'pass.prem', value: ed.prem === 'yes' });
      if (ed.streak !== '') o.push({ kind: 'set', field: 'streak', value: Math.trunc(Number(ed.streak)) });
      for (const w of Object.keys(ed.ws)) o.push({ kind: 'set', field: 'wstats.' + w, value: ed.ws[w] });
      const ps = ed.pseudo.trim(); if (ps && ps !== a.pseudo) o.push({ kind: 'set', field: 'pseudo', value: ps });
      return o;
    }
    /** -> { text, red } for the review */
    function line(op) {
      const f = op.field, cat2 = CATS.find(c => c.field === f);
      if (cat2) return { text: `${L(cat2.t)} : ${op.kind === 'add' ? '+' : '−'} ${op.value.map(id => nameOfItem(f, id)).join(', ')}`, red: op.kind === 'del' };
      if (f === 'xp') { const lv = Math.floor(op.value / 1000) + 1; return { text: `${L('fLvl')} / XP : ${nf(p.level)} (${nf(p.xp | 0)} XP) → ${nf(lv)} (${nf(op.value)} XP)`, red: op.value < (p.xp | 0) };  }
      if (f === 'cr' || f === 'ec') { const cur = f === 'cr' ? (p.cr | 0) : (wal.ec | 0), after = Math.max(0, op.kind === 'set' ? op.value : cur + op.value); return { text: `${L(f === 'cr' ? 'fCr' : 'fEc')} : ${nf(cur)} → ${nf(after)}${f === 'ec' ? ' ' + L('devices') : ''}`, red: after < cur }; }
      if (f === 'av') return { text: `${L('fAv')} : ${a.av && AVD ? AVD.nameOf(a.av, lang()) : L('defPic')} → ${op.value && AVD ? AVD.nameOf(op.value, lang()) : L('defPic')}`, red: false };
      if (f === 'pseudo') return { text: `${L('fPseudo')} : ${a.pseudo} → ${op.value}`, red: true };
      if (f === 'pass.tier') return { text: `${L('fTier')} : ${rp.pt ?? '?'} → ${op.value} ${L('devices')}`, red: Number.isInteger(rp.pt) && op.value < rp.pt };
      if (f === 'pass.prem') return { text: `${L('fPrem')} : ${rp.pp === undefined ? '?' : L(rp.pp ? 'yes' : 'no')} → ${L(op.value ? 'yes' : 'no')} ${L('devices')}`, red: !op.value };
      if (f === 'streak') return { text: `${L('fStreak')} : ${rp.sd ?? '?'} → ${op.value} ${L('devices')}`, red: Number.isInteger(rp.sd) && op.value < rp.sd };
      const wsb = (a.wstats || {})[f.slice(7)] || { xp: 0, kills: 0, heads: 0, wins: 0 }, v = op.value;
      return { text: `${L('fRec', { w: f.slice(7) })} : ${nf(wsb.kills)}/${nf(wsb.heads)}/${nf(wsb.wins)} · ${nf(wsb.xp)} XP → ${nf(v.kills)}/${nf(v.heads)}/${nf(v.wins)} · ${nf(v.xp)} XP`, red: v.xp < wsb.xp || v.kills < wsb.kills };
    }
    const dlg = h('div', { class: 'fzadm-dlg is-edit', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'fzadm-ed-t', 'data-fid': 'admin:edit-dialog' });
    layer = h('div', { class: 'fzadm-layer' }, dlg); layer.dataset.kind = 'edit';
    layer.addEventListener('click', e => { if (e.target === layer && !sending) closeLayer(); });
    const field = (label, ctl, hint, fid) => h('div', { class: 'fzadm-f', 'data-fid': fid || null }, h('label', { text: label }), h('div', { class: 'fzadm-in' }, ctl), hint ? h('small', { text: hint }) : null);
    const seg = (obj, key, opts, fid) => h('span', { class: 'fzadm-seg' }, opts.map(([v, t]) => h('button', { type: 'button', 'aria-pressed': obj[key] === v ? 'true' : 'false', 'data-fid': fid + ':' + v, text: t, onclick: () => { obj[key] = v; draw(fid + ':' + v); } })));
    const numIn = (val, fid, on, attrs) => { const i = h('input', { type: 'number', 'data-fid': fid, inputmode: 'numeric', step: '1', ...(attrs || null) }); i.value = val; i.addEventListener('input', () => { on(i.value); foot(); }); return i; };
    function bodyProg() {
      const lvlIn = numIn(ed.xp !== null ? Math.floor(ed.xp / 1000) + 1 : p.level || 1, 'admin:ed:level', v => { const n = Math.trunc(Number(v)); if (Number.isInteger(n) && n >= 1 && n <= 1e6) { ed.xp = (n - 1) * 1000; xpIn.value = ed.xp; } }, { min: '1', max: '1000000' });
      const xpIn = numIn(ed.xp !== null ? ed.xp : p.xp | 0, 'admin:ed:xp', v => { const n = Math.trunc(Number(v)); if (Number.isInteger(n) && n >= 0 && n <= 1e10) { ed.xp = n; lvlIn.value = Math.floor(n / 1000) + 1; } }, { min: '0', max: '10000000000' });
      return [
        field(L('fLvl'), lvlIn, L('levelHint') + ' ' + L('now', { v: `${nf(p.level)} · ${nf(p.xp | 0)} XP` })),
        field(L('xp'), xpIn),
        field(L('fCr'), [seg(ed.cr, 'mode', [['set', L('setTo')], ['add', L('addN')]], 'admin:ed:cr-mode'), numIn(ed.cr.v, 'admin:ed:cr', v => { ed.cr.v = v; })], L('now', { v: nf(p.cr | 0) + ' ₡' })),
        field(L('fEc'), [seg(ed.ec, 'mode', [['set', L('setTo')], ['add', L('addN')]], 'admin:ed:ec-mode'), numIn(ed.ec.v, 'admin:ed:ec', v => { ed.ec.v = v; })], L('walletNow', { w: nf(wal.ec | 0), d: Number.isInteger(rp.ec) ? nf(rp.ec) : '—' }) + ' — ' + L('ecNote')),
      ];
    }
    function bodyItems() {
      const c = CATS.find(x => x.k === cat), all = c.list();
      const cats = h('div', { class: 'fzadm-cats', role: 'group' }, CATS.map(x => h('button', { type: 'button', 'aria-pressed': x.k === cat ? 'true' : 'false', 'data-fid': 'admin:ed:cat:' + x.k, text: L(x.t), onclick: () => { cat = x.k; filt = ''; draw('admin:ed:cat:' + x.k); } })));
      if (!all) return [cats, h('button', { type: 'button', class: 'fzadm-act', 'data-fid': 'admin:ed:load-sets', text: L('loadSets'), onclick: () => { import('./outfits.js?v=rc10.20').then(m => { if (!globalThis.FZOutfitSets) globalThis.FZOutfitSets = m.OUTFIT_SETS; draw(); }, () => toast(L('errNet'), true)); } })];
      const fin = h('input', { type: 'text', 'data-fid': 'admin:ed:filter', placeholder: L('filter'), 'aria-label': L('filter'), maxlength: '30' }); fin.value = filt;
      fin.addEventListener('input', () => { filt = fin.value; paintList(); });
      const listEl = h('div', { class: 'fzadm-items', 'data-fid': 'admin:ed:items' }), count = h('p', { class: 'fzadm-hint' });
      function paintList() {
        listEl.textContent = ''; const q = filt.trim().toLowerCase(); let n = 0;
        for (const it of all) {
          if (want(c, it.id)) n++;
          if (q && !(it.name.toLowerCase().includes(q) || it.id.includes(q))) continue;
          const now = ownsNow(c, it.id), on = want(c, it.id), box = h('input', { type: 'checkbox', 'data-fid': 'admin:ed:item:' + it.id });
          box.checked = on;
          box.addEventListener('change', () => { let m = ed.items[c.field]; if (!m) m = ed.items[c.field] = new Map(); if (box.checked === now) m.delete(it.id); else m.set(it.id, box.checked); paintList(); foot(); });
          listEl.append(h('label', { class: 'fzadm-item' + (on && !now ? ' is-add' : !on && now ? ' is-del' : '') }, box, it.av ? pic(it.id, 32, '') : null, h('span', { text: it.name + (it.free ? ` (${L('freeItem')})` : '') }), h('code', { text: it.id })));
        }
        count.textContent = L('ownedN', { a: n, b: all.length });
      }
      paintList();
      return [cats, h('div', { class: 'fzadm-in' }, fin, count), listEl];
    }
    function bodyPass() {
      const t = h('input', { type: 'number', 'data-fid': 'admin:ed:tier', min: '1', max: '100', step: '1', placeholder: Number.isInteger(rp.pt) ? String(rp.pt) : '—' }); t.value = ed.tier; t.addEventListener('input', () => { ed.tier = t.value; foot(); });
      const sel = (key, opts, fid) => { const s3 = h('select', { 'data-fid': fid }); for (const [v, tx] of opts) { const o = h('option', { value: v, text: tx }); if (ed[key] === v) o.selected = true; s3.append(o); } s3.addEventListener('change', () => { ed[key] = s3.value; foot(); }); return s3; };
      return [
        h('p', { class: 'fzadm-note', text: L('devNote', { t: rp && Number.isInteger(rp.pt) ? '' : ' (' + L('noReport') + ')' }) }),
        field(L('tier'), t, L('now', { v: Number.isInteger(rp.pt) ? rp.pt : '—' })),
        field(L('prem'), sel('prem', [['', L('unchanged')], ['yes', L('yes')], ['no', L('no')]], 'admin:ed:prem'), L('now', { v: rp.pp === undefined ? '—' : L(rp.pp ? 'yes' : 'no') })),
        field(L('streak'), sel('streak', [['', L('unchanged')], ...[0, 1, 2, 3, 4, 5, 6, 7].map(n => [String(n), String(n)])], 'admin:ed:streak'), L('now', { v: Number.isInteger(rp.sd) ? rp.sd : '—' })),
      ];
    }
    function bodyId() {
      const cur = ed.av !== undefined ? ed.av : a.av || null;
      const pics = h('div', { class: 'fzadm-pics', role: 'group', 'aria-label': L('picture') },
        h('button', { type: 'button', class: 'fzadm-pic is-def', 'aria-pressed': cur === null ? 'true' : 'false', 'data-fid': 'admin:ed:pic:default', text: L('defPic'), onclick: () => { ed.av = null; draw('admin:ed:pic:default'); } }),
        (AVD ? AVD.LIST : []).map(x => h('button', { type: 'button', class: 'fzadm-pic', title: AVD.nameOf(x.id, lang()), 'aria-label': AVD.nameOf(x.id, lang()), 'aria-pressed': cur === x.id ? 'true' : 'false', 'data-fid': 'admin:ed:pic:' + x.id, onclick: () => { ed.av = x.id; draw('admin:ed:pic:' + x.id); } }, pic(x.id, 54, ''))));
      const ps = h('input', { type: 'text', 'data-fid': 'admin:ed:pseudo', maxlength: '16', placeholder: a.pseudo, autocomplete: 'off', spellcheck: 'false' }); ps.value = ed.pseudo; ps.addEventListener('input', () => { ed.pseudo = ps.value; foot(); });
      const wsel = h('select', { 'data-fid': 'admin:ed:ws-weapon' }); for (const w2 of WEAPONS) wsel.append(h('option', { value: w2.id, text: w2.name }));
      const ins = {}; const fill = () => { const v = ed.ws[wsel.value] || (a.wstats || {})[wsel.value] || { xp: 0, kills: 0, heads: 0, wins: 0 }; for (const k of ['xp', 'kills', 'heads', 'wins']) ins[k].value = v[k] | 0; };
      for (const k of ['xp', 'kills', 'heads', 'wins']) ins[k] = h('input', { type: 'number', min: '0', step: '1', 'data-fid': 'admin:ed:ws-' + k, 'aria-label': k === 'xp' ? 'XP' : L(k), style: 'width:110px' });
      wsel.addEventListener('change', fill); fill();
      const stage = h('button', { type: 'button', class: 'fzadm-mini', 'data-fid': 'admin:ed:ws-stage', text: L('setRec'), onclick: () => { const v = {}; for (const k of Object.keys(ins)) { const n = Math.trunc(Number(ins[k].value)); if (!Number.isInteger(n) || n < 0) return; v[k] = n; } ed.ws[wsel.value] = v; foot(); } });
      return [
        field(L('picture'), pics),
        field(L('pseudo'), ps, L('pseudoHint')),
        field(L('records'), [wsel, h('span', { text: 'XP' }), ins.xp, h('span', { text: L('kills') }), ins.kills, h('span', { text: L('heads') }), ins.heads, h('span', { text: L('wins') }), ins.wins, stage]),
      ];
    }
    let footEl = null;
    function foot() {
      if (!footEl) return; const n = ops().length; footEl.querySelector('.fzadm-hint').textContent = n ? L('staged', { n }) : L('none0');
      footEl.querySelector('[data-fid="admin:ed:review"]').disabled = !n || sending;
    }
    function draw(focusFid) {
      dlg.textContent = '';
      dlg.append(h('div', { class: 'fzadm-edh' }, pic(a.av, 48, 'fzadm-avr'), h('h3', { id: 'fzadm-ed-t', text: reviewing ? L('rvTitle') : L('edTitle', { p: a.pseudo }) })));
      if (reviewing) {
        const lines = ops().map(line), red = lines.some(x => x.red);
        dlg.append(...[red ? h('p', { class: 'fzadm-note is-ban', text: L('rvWarn') }) : null,
          h('ul', { class: 'fzadm-rv', 'data-fid': 'admin:ed:review-list' }, lines.map(x => h('li', { class: x.red ? 'is-red' : null, text: x.text }))),
          ed.note.trim() ? h('p', { text: L('note') + ' : ' + ed.note.trim() }) : null].filter(Boolean),
          h('div', { class: 'fzadm-acts' }, h('button', { type: 'button', class: 'fzadm-act', 'data-fid': 'admin:ed:back', text: L('back2'), disabled: sending || null, onclick: () => { reviewing = false; draw('admin:ed:review'); } }),
            h('button', { type: 'button', class: 'fzadm-act ' + (red ? 'is-danger' : 'is-edit'), 'data-fid': 'admin:ed:confirm', disabled: sending || null, text: red ? L('confirmRed') : L('confirm'), onclick: send })));
      } else {
        dlg.append(h('div', { class: 'fzadm-etabs', role: 'tablist' }, [['prog', 'tProg'], ['items', 'tItems'], ['pass', 'tPass'], ['id', 'tId']].map(([k, t]) => h('button', { type: 'button', role: 'tab', class: 'fzadm-etab', 'aria-selected': tab === k ? 'true' : 'false', 'data-fid': 'admin:ed:tab:' + k, text: L(t), onclick: () => { tab = k; draw('admin:ed:tab:' + k); } }))),
          h('div', { class: 'fzadm-ebody', role: 'tabpanel' }, tab === 'prog' ? bodyProg() : tab === 'items' ? bodyItems() : tab === 'pass' ? bodyPass() : bodyId()));
        const note = h('input', { type: 'text', 'data-fid': 'admin:ed:note', maxlength: '200', placeholder: L('note'), 'aria-label': L('note') }); note.value = ed.note; note.addEventListener('input', () => { ed.note = note.value; });
        footEl = h('div', { class: 'fzadm-efoot' }, h('p', { class: 'fzadm-hint', 'aria-live': 'polite' }), note,
          h('button', { type: 'button', class: 'fzadm-act', 'data-fid': 'admin:ed:cancel', text: L('cancel'), onclick: closeLayer }),
          h('button', { type: 'button', class: 'fzadm-act is-edit', 'data-fid': 'admin:ed:review', text: L('review'), onclick: () => { if (!ops().length) return; reviewing = true; draw('admin:ed:confirm'); } }));
        dlg.append(footEl); foot();
      }
      const f = focusFid && dlg.querySelector(`[data-fid="${focusFid}"]`); if (f) f.focus(); else if (focusFid !== false) { const t0 = dlg.querySelector('[aria-selected="true"]') || dlg.querySelector('button'); if (t0) t0.focus(); }
    }
    async function send() {
      if (sending) return; const list = ops(); if (!list.length) return;
      sending = true; st.busy = true; draw(false);
      const r = await api('POST', '/api/admin/edit', { id: a.id, ops: list, ...(ed.note.trim() ? { note: ed.note.trim().slice(0, 200) } : null) });
      sending = false; st.busy = false;
      if (r.status !== 200) {
        const e = r.j || {}, msg = e.err === 'pseudo' ? L('errPseudo', { w: L({ taken: 'wTaken', reserved: 'wReserved', blocked: 'wBlocked' }[e.why] || 'wFormat') }) : e.err === 'schema' ? L('errSchema', { p: e.path || '?' }) : errText(r);
        reviewing = false; draw(); toast(msg, true); if (r.status === 403) { closeLayer(); denied(); } return;
      }
      closeLayer(); st.card = r.j.account; refreshRow(a.id, { pseudo: r.j.account.pseudo, av: r.j.account.av }); render();
      toast(L('doneEdit', { p: r.j.account.pseudo, n: (r.j.changes || []).length, k: r.j.pages | 0 }));
    }
    panel.querySelector('.fzadm-box').append(layer);
    draw();
  }

  /* ---------- ONLINE ---------- */
  async function loadOnline() {
    const r = await api('GET', '/api/admin/online');
    if (!panel || st.tab !== 'online') return;
    if (r.status !== 200) { toast(errText(r), true); if (r.status === 403) { denied(); return; } } else st.online = r.j;
    render();
    if (!onlineT) onlineT = setInterval(() => { if (panel && st.tab === 'online' && !document.hidden && !(document.activeElement && document.activeElement.tagName === 'INPUT' && panel.contains(document.activeElement))) loadOnline(); }, live ? 4000 : 15000);       // [admin-live] 4 s with live control; never while typing
  }
  function paneOnline() {
    const o = st.online;
    const bar = h('div', { class: 'fzadm-bar' }, h('p', { class: 'fzadm-hint', text: o ? `${L('sockets', { s: nf(o.sockets), a: nf(o.accounts), r: nf((o.rooms || []).length) })} · ${L('updated', { t: new Date(o.at || Date.now()).toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit', second: '2-digit' }) })}` : '…' }),
      h('button', { type: 'button', class: 'fzadm-mini', 'data-fid': 'admin:online-refresh', text: L('refresh'), onclick: () => loadOnline() }));
    const grid = h('div', { class: 'fzadm-rooms' });
    if (o && !(o.rooms || []).length) grid.append(h('p', { class: 'fzadm-empty', text: L('noRooms') }));
    if (live && o && o.al) { for (const room of o.rooms || []) grid.append(live.roomCard(room)); return h('div', { class: 'fzadm-pane', role: 'tabpanel' }, h('div', { class: 'fzadm-col' }, bar, live.pane(o), grid)); }       // [admin-live]
    for (const room of (o && o.rooms) || []) {
      const ppl = h('div', { class: 'fzadm-ppl' });
      for (const q of room.players || []) {
        if (q.acct) ppl.append(h('button', { type: 'button', class: 'fzadm-p', 'data-fid': 'admin:player:' + q.name, text: q.name, onclick: () => { st.tab = 'accounts'; clearInterval(onlineT); onlineT = 0; if (!st.items) search(st.q); select(q.acct); } }));
        else ppl.append(h('span', { class: 'fzadm-p', title: L('guest'), text: `${q.name} · ${L('guest')}` }));
      }
      if (room.bots) ppl.append(h('span', { class: 'fzadm-p', text: L('bots', { n: room.bots }) }));
      grid.append(h('div', { class: 'fzadm-room' + (room.match ? ' is-live' : ''), 'data-fid': 'admin:room:' + room.code },
        h('h4', null, room.code, h('small', { text: room.pub ? L('pub') : L('priv') })),
        h('p', { text: `${modeName(room.mode)} · ${mapName(room.map)} · ${room.match ? L('playing') : L('lobby')}` }), ppl));
    }
    return h('div', { class: 'fzadm-pane', role: 'tabpanel' }, h('div', { class: 'fzadm-col' }, bar, grid));
  }

  /* ---------- LOG ---------- */
  async function loadLog() {
    const r = await api('GET', '/api/admin/log');
    if (!panel || st.tab !== 'log') return;
    if (r.status !== 200) { toast(errText(r), true); if (r.status === 403) { denied(); return; } } else st.log = Array.isArray(r.j.items) ? r.j.items : [];
    render();
  }
  const DUR_TX = { '1h': 'd1h', '1d': 'd1d', '7d': 'd7d', '30d': 'd30d', perm: 'dperm' };
  function paneLog() {
    const bar = h('div', { class: 'fzadm-bar' }, h('p', { class: 'fzadm-hint', text: st.log ? L('logCount', { n: st.log.length }) : '…' }), h('button', { type: 'button', class: 'fzadm-mini', 'data-fid': 'admin:log-refresh', text: L('refresh'), onclick: () => loadLog() }));
    const list = h('ul', { class: 'fzadm-log' });
    if (st.log && !st.log.length) list.append(h('li', { class: 'fzadm-hint', text: L('logEmpty') }));
    for (const e of st.log || []) {
      if (!isObj(e)) continue;
      const d = isObj(e.details) ? e.details : {}, lvA = /^(live|maint)_[a-z]+$/.test(String(e.action)) ? String(e.action) : null, frA = /^front_[a-z_]+$/.test(String(e.action)), gsA = /^(guest_[a-z]+|ban_shared)$/.test(String(e.action)), slA = /^sales_[a-z_]+$/.test(String(e.action)), act = slA ? 'sales' : gsA ? 'guest' : frA ? 'front' : lvA ? (lvA.startsWith('maint') ? 'maint' : 'live') : ['ban', 'unban', 'kick', 'edit', 'adjust', 'promote', 'demote'].includes(e.action) ? e.action : 'kick';
      const parts = [];
      if (frA) { parts.push(String(e.action).slice(6).replace(/_/g, ' ')); if (d.season) parts.push(d.season); if (d.rank) parts.push('#' + d.rank); if (Array.isArray(d.pod)) parts.push(d.pod.map(x => x.r + '. ' + x.pseudo).join(', ')); if (Array.isArray(d.items)) parts.push(d.items.map(x => (x.kind === 'ec' ? x.value + ' Éclats' : x.id) + (x.pending ? ' (à venir)' : '')).join(', ')); if (d.reason) parts.push(L('reason', { r: d.reason })); }       // [front-classement]
      if (lvA) { const k = (lvA.startsWith('maint') ? 'mt_' : 'lv_') + lvA.split('_')[1]; parts.push(TX[k] ? L(k) : lvA); if (d.room) parts.push(d.room); if (d.reason) parts.push(L('reason', { r: d.reason })); if (d.text) parts.push('« ' + d.text + ' »'); if (d.msg) parts.push('« ' + d.msg + ' »'); if (Number.isFinite(d.notice)) parts.push(d.notice + ' min / ' + d.dur + ' min'); }
      if (act === 'ban') { if (d.total) parts.push(L('logTotal', { i: d.ips | 0, s: d.skippedIps | 0 })); parts.push(L('logDur', { d: L(DUR_TX[d.dur] || 'dperm').toLowerCase() })); if (d.reason) parts.push(L('reason', { r: d.reason })); }
      if (act === 'guest' && guests) parts.push(...guests.logParts(e));
      if (act === 'sales' && Array.isArray(d.urssaf) && Array.isArray(d.vl)) { const pc = v => (Number.isFinite(v) ? String(v).replace('.', ',') + ' %' : 'non indiqué'); parts.push(L('logRate', { a: pc(d.urssaf[0]), b: pc(d.urssaf[1]), c: pc(d.vl[0]), d: pc(d.vl[1]) })); }       // [ventes] owners only (server)       // [admin-live] guest-admin-ui.js
      if (act === 'unban' && d.was === false) parts.push(L('logWas'));
      if (Number.isFinite(d.kicked) && d.kicked > 0) parts.push(L('logKicked', { n: d.kicked }));
      if ((act === 'edit' || act === 'adjust') && Array.isArray(d.changes)) { parts.push(L('logChanges', { n: d.changes.length, f: d.changes.slice(0, 4).map(c => isObj(c) ? adjText(c) : '').join(' ; ') + (d.changes.length > 4 ? ' …' : '') })); if (d.note) parts.push(d.note); }
      list.append(h('li', null, h('time', { datetime: e.t || '', text: fmt(e.at) }), h('span', { class: 'la ' + act, text: L(act === 'sales' ? 'aSales' : act === 'guest' ? (e.action === 'ban_shared' ? 'banTotal' : 'aGuest') : act === 'front' ? 'aFront' : act === 'live' ? 'aLive' : act === 'maint' ? 'aMaint' : act === 'ban' ? (d.total ? 'banTotal' : 'aBan') : act === 'unban' ? 'aUnban' : act === 'edit' || act === 'adjust' ? 'aEdit' : act === 'promote' ? 'aPromote' : act === 'demote' ? 'aDemote' : 'aKick') }),
        h('span', { class: 'lt' }, h('b', { text: String(e.pseudo || e.target || '?') }), ' ', L('logBy', { who: e.adminPseudo || String(e.admin || '').slice(0, 8) }), parts.length ? h('small', { text: parts.join(' · ') }) : null)));
    }
    return h('div', { class: 'fzadm-pane', role: 'tabpanel' }, h('div', { class: 'fzadm-col' }, bar, list));
  }

  /** The server said no (no longer an admin, session gone): the entry goes away. */
  function denied() { setTimeout(() => { close(); destroy(); }, 1600); }
  function destroy() {
    close(); mo.disconnect(); try { if (offLang) offLang(); } catch { /* gone */ } try { if (live) live.destroy(); } catch { /* gone */ } try { if (maps) maps.destroy(); } catch { /* gone */ } try { if (guests) guests.destroy(); } catch { /* gone */ } try { if (stats) stats.destroy(); } catch { /* gone */ } try { if (sales) sales.destroy(); } catch { /* gone */ } try { if (mail) mail.destroy(); } catch { /* [mails] gone */ } try { if (visits) visits.destroy(); } catch { /* [visites] gone */ }
    if (btn) { btn.remove(); btn = null; }
    if (btnHub) { btnHub.remove(); btnHub = null; }
  }
  return { open, close, destroy, get panel() { return panel; }, state: st, get live() { return live; } };
}
