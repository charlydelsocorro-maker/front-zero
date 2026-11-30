// FRONT ZÉRO — admin panel, client. Loaded by account-status.js ONLY after the server's GET /api/me answered admin:true; never for anyone else.
// This file is public like every module of the game: it holds no admin id and no secret, and grants nothing. Every action goes to
// /api/admin/* (admin-server.js), which checks the session and the FZ_ADMINS list on the server and answers 403 to anyone else.
// Entry: a small ADMIN button in the menu top bar, after the account chip (.fzm-top .fzm-id), put back when the menu redraws its top bar.
// Panel: ACCOUNTS (search by pseudo or id, newest accounts, detail card, ban dialog, unban, kick), ONLINE (rooms, players), LOG (last 100 actions).
// Texts: French, English for the other languages (admin-only screen). Calls go through the account module's own request function
// (session token, rotated session kept), so this file never touches the token itself.
const LOCALES = { fr: 'fr-FR', en: 'en-GB' };
const TX = {
  admin: ['Admin', 'Admin'], open: ['Ouvrir l’administration', 'Open the admin panel'], title: ['Administration', 'Administration'],
  tabAccounts: ['Comptes', 'Accounts'], tabOnline: ['En ligne', 'Online'], tabLog: ['Journal', 'Log'], close: ['Fermer', 'Close'],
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
};
const DURS = ['1h', '1d', '7d', '30d', 'perm'];
const MODE_KEY = { ffa: 'mode.deathmatch', tdm: 'mode.teams', dom: 'mode.domination', bomb: 'mode.bomb', zombie: 'mode.zombies', zone: 'mode.zone', zone2: 'mode.zone2', zone3: 'mode.zone3', zone4: 'mode.zone4' };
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
@media (max-width:860px){
  #fzadm{padding:0}
  #fzadm .fzadm-box{max-height:none;border-left:0;border-right:0}
  #fzadm .fzadm-head{padding:8px 10px 0;gap:6px}
  #fzadm h2{font-size:22px}
  #fzadm .fzadm-tabs{order:3;flex:1 0 100%}
  #fzadm .fzadm-tab{flex:1;min-height:44px;padding:0 6px;font-size:16px}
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
    if (r.status === 403) return L('errForbidden');
    if (r.status === 429) return L('errRate');
    if (r.status === 404) return L('errNotFound');
    if (e === 'is_admin') return L('adminNoBan');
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
  const st = { tab: 'accounts', q: '', items: null, total: 0, qErr: false, sel: null, card: null, cardErr: null, online: null, log: null, busy: false };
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
  function refocus(fid) {
    if (!panel) return;
    const k = fid ? panel.querySelector(`[data-fid="${fid}"]`) : null;
    if (k && k.offsetParent !== null) { k.focus(); return; }
    const a = document.activeElement;
    if (!a || a === document.body || !panel.contains(a)) { const box = panel.querySelector('.fzadm-box'); if (box) box.focus({ preventScroll: true }); }
  }
  function setTab(t) {
    if (st.tab === t) return;
    st.tab = t; clearInterval(onlineT); onlineT = 0; render();
    if (t === 'online') loadOnline(); if (t === 'log') loadLog(); if (t === 'accounts' && !st.items) search(st.q);
  }
  function render() {
    if (!panel) return;
    const keep = document.activeElement && panel.contains(document.activeElement) && !(layer && layer.contains(document.activeElement)) ? document.activeElement.dataset.fid || null : null;
    const head = panel.querySelector('.fzadm-head'); head.textContent = '';
    const tabs = h('div', { class: 'fzadm-tabs', role: 'tablist', 'aria-label': L('title') });
    for (const [id, k] of [['accounts', 'tabAccounts'], ['online', 'tabOnline'], ['log', 'tabLog']]) tabs.append(h('button', { type: 'button', role: 'tab', class: 'fzadm-tab', 'aria-selected': st.tab === id ? 'true' : 'false', 'data-fid': 'admin:tab:' + id, text: L(k), onclick: () => setTab(id) }));
    head.append(h('h2', { id: 'fzadm-t' }, icon(), L('title')), tabs, h('button', { type: 'button', class: 'fzadm-x', 'aria-label': L('close'), title: L('close'), 'data-fid': 'admin:close', text: '×', onclick: close }));
    body.textContent = '';
    body.append(st.tab === 'accounts' ? paneAccounts() : st.tab === 'online' ? paneOnline() : paneLog());
    if (!layer) refocus(keep);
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
        h('span', null, h('b', { text: a.pseudo }), h('small', { text: `${L('created')} ${fmtDay(a.created)} · ${L('seenShort')} ${ago(a.seen)}` })), tags)));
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
      if (banned) notes.push(h('p', { class: 'fzadm-note is-ban', 'data-fid': 'admin:ban-info' }, h('b', { text: (b.until === null ? L('banPerm') : L('banUntil', { d: fmtLong(b.until) })) + ' — ' }), L('reason', { r: b.reason }), h('br'), h('small', { text: by })));
      else notes.push(h('p', { class: 'fzadm-note', text: `${L('banOver', { d: fmt(b.until) })} — ${L('reason', { r: b.reason })} (${by})` }));
    }
    const on = Array.isArray(a.online) ? a.online : [];
    notes.push(h('p', { class: 'fzadm-note' + (on.length ? ' is-on' : ''), 'data-fid': 'admin:where' }, h('b', { text: (on.length ? L('online') : L('offline')) + (on.length ? ' — ' : '') }),
      on.map((w, i) => [i ? ' · ' : '', w.room ? L('inRoom', { code: w.room, mode: modeName(w.mode), map: mapName(w.map), state: w.match ? L('playing') : L('lobby') }) : L('noRoom')])));
    const arm = (key, fn) => {       // two clicks: the first asks to confirm (4 s)
      const isArmed = armed === key;
      return h('button', { type: 'button', class: 'fzadm-act' + (isArmed ? ' is-arm' : ''), 'data-fid': 'admin:' + key, disabled: st.busy || null, text: isArmed ? L('sure') : L(key), onclick: () => { if (armed !== key) { armed = key; render(); setTimeout(() => { if (armed === key) { armed = null; render(); } }, 4000); return; } armed = null; fn(); } });
    };
    const acts = h('div', { class: 'fzadm-acts' },
      banned ? arm('unban', () => doUnban(a)) : h('button', { type: 'button', class: 'fzadm-act is-danger', 'data-fid': 'admin:ban', disabled: st.busy || a.admin || null, title: a.admin ? L('adminNoBan') : null, text: L('ban'), onclick: () => banDialog(a) }),
      arm('kick', () => doKick(a)),
      h('button', { type: 'button', class: 'fzadm-act', 'data-fid': 'admin:refresh', text: L('refresh'), onclick: () => select(a.id) }));
    return h('article', { class: 'fzadm-card', 'data-fid': 'admin:card' }, back,
      h('div', { class: 'fzadm-ch' }, h('div', { style: 'min-width:0' }, h('h3', { text: a.pseudo }), h('div', { class: 'fzadm-id' }, h('code', { text: a.id }), copy)),
        h('span', { class: 'fzadm-state ' + (banned ? 'is-ban' : 'is-ok'), text: a.admin ? L('stAdmin') : banned ? L('stBan') : L('stOk') })),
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
  async function doKick(a) {
    st.busy = true; render();
    const r = await api('POST', '/api/admin/kick', { id: a.id });
    st.busy = false;
    if (r.status !== 200) { render(); toast(errText(r), true); if (r.status === 403) denied(); return; }
    toast(L('doneKick', { p: a.pseudo, n: r.j.kicked || 0 })); refreshRow(a.id, { online: 0 }); setTimeout(() => { if (st.sel === a.id) select(a.id); }, 600);
  }

  /* ---------- ban dialog ---------- */
  function closeLayer() { if (layer) { layer.remove(); layer = null; refocus(body && body.querySelector('[data-fid="admin:ban"]') ? 'admin:ban' : 'admin:unban'); } }
  function banDialog(a) {
    if (!panel || layer) return;
    let dur = null;
    const reason = h('textarea', { 'data-fid': 'admin:reason', maxlength: '200', rows: '3', placeholder: L('motivePh'), id: 'fzadm-reason' });
    const count = h('small', { class: 'fzadm-count', 'aria-live': 'polite', text: '0 / 200' });
    const ok = h('button', { type: 'button', class: 'fzadm-act is-danger', 'data-fid': 'admin:ban-confirm', disabled: true, text: L('confirmBan') });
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
      const r = await api('POST', '/api/admin/ban', { id: a.id, dur, reason: reason.value.trim() });
      st.busy = false;
      if (r.status !== 200) { ok.disabled = !can(); toast(errText(r), true); if (r.status === 403) { closeLayer(); denied(); } return; }
      closeLayer(); toast(L('doneBan', { p: a.pseudo, n: r.j.kicked || 0 })); refreshRow(a.id, { ban: r.j.ban, online: 0 }); select(a.id);
    });
    layer = h('div', { class: 'fzadm-layer' }, h('div', { class: 'fzadm-dlg', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'fzadm-dlg-t', 'data-fid': 'admin:ban-dialog' },
      h('h3', { id: 'fzadm-dlg-t', text: L('dlgTitle', { p: a.pseudo }) }),
      h('fieldset', null, h('legend', { text: L('dur') }), durs),
      h('div', null, h('label', { class: 'fzadm-lbl', for: 'fzadm-reason', text: L('motive') }), reason, count),
      h('p', { text: L('dlgNote') }),
      h('div', { class: 'fzadm-acts' }, h('button', { type: 'button', class: 'fzadm-act', 'data-fid': 'admin:ban-cancel', text: L('cancel'), onclick: closeLayer }), ok)));
    layer.addEventListener('click', e => { if (e.target === layer) closeLayer(); });
    panel.querySelector('.fzadm-box').append(layer);
    const first = layer.querySelector('input[type=radio]'); if (first) first.focus();
  }

  /* ---------- ONLINE ---------- */
  async function loadOnline() {
    const r = await api('GET', '/api/admin/online');
    if (!panel || st.tab !== 'online') return;
    if (r.status !== 200) { toast(errText(r), true); if (r.status === 403) { denied(); return; } } else st.online = r.j;
    render();
    if (!onlineT) onlineT = setInterval(() => { if (panel && st.tab === 'online' && !document.hidden) loadOnline(); }, 15000);
  }
  function paneOnline() {
    const o = st.online;
    const bar = h('div', { class: 'fzadm-bar' }, h('p', { class: 'fzadm-hint', text: o ? `${L('sockets', { s: nf(o.sockets), a: nf(o.accounts), r: nf((o.rooms || []).length) })} · ${L('updated', { t: new Date(o.at || Date.now()).toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit', second: '2-digit' }) })}` : '…' }),
      h('button', { type: 'button', class: 'fzadm-mini', 'data-fid': 'admin:online-refresh', text: L('refresh'), onclick: () => loadOnline() }));
    const grid = h('div', { class: 'fzadm-rooms' });
    if (o && !(o.rooms || []).length) grid.append(h('p', { class: 'fzadm-empty', text: L('noRooms') }));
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
      const d = isObj(e.details) ? e.details : {}, act = ['ban', 'unban', 'kick'].includes(e.action) ? e.action : 'kick';
      const parts = [];
      if (act === 'ban') { parts.push(L('logDur', { d: L(DUR_TX[d.dur] || 'dperm').toLowerCase() })); if (d.reason) parts.push(L('reason', { r: d.reason })); }
      if (act === 'unban' && d.was === false) parts.push(L('logWas'));
      if (Number.isFinite(d.kicked) && d.kicked > 0) parts.push(L('logKicked', { n: d.kicked }));
      list.append(h('li', null, h('time', { datetime: e.t || '', text: fmt(e.at) }), h('span', { class: 'la ' + act, text: L(act === 'ban' ? 'aBan' : act === 'unban' ? 'aUnban' : 'aKick') }),
        h('span', { class: 'lt' }, h('b', { text: String(e.pseudo || e.target || '?') }), ' ', L('logBy', { who: e.adminPseudo || String(e.admin || '').slice(0, 8) }), parts.length ? h('small', { text: parts.join(' · ') }) : null)));
    }
    return h('div', { class: 'fzadm-pane', role: 'tabpanel' }, h('div', { class: 'fzadm-col' }, bar, list));
  }

  /** The server said no (no longer an admin, session gone): the entry goes away. */
  function denied() { setTimeout(() => { close(); destroy(); }, 1600); }
  function destroy() {
    close(); mo.disconnect(); try { if (offLang) offLang(); } catch { /* gone */ }
    if (btn) { btn.remove(); btn = null; }
    if (btnHub) { btnHub.remove(); btnHub = null; }
  }
  return { open, close, destroy, get panel() { return panel; }, state: st };
}
