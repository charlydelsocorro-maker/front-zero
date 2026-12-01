// FRONT ZÉRO — live admin control, client (loaded by admin-ui.js, so only after the server said admin:true). Grants nothing: every order is a
// POST /api/admin/live or /api/admin/maint that the server checks (owner or named admin, nobody acts on an owner but the owner), applies and logs.
// 1. EN LIGNE: per room, Regarder (invisible spectator), Rejoindre (or why not), Pause / Reprendre (reason), Terminer (results recorded), Message;
//    per player: Geler / Dégeler, Amener à moi, Aller à lui, Tuer, Réapparaître, Spectateur, Changer d'équipe, Couper le chat, Expulser.
//    Global: a message to every room; the maintenance mode (notice now / 2 / 5 / 10 min, estimated duration, message; end now; extend).
// 2. While watching: a side panel over the match (players to follow, free camera, previous / next, the same orders), Échap frees the mouse.
// Texts: French, English for the other languages (admin-only screens), like admin-ui.js.
const TX = {
  watch: ['Regarder', 'Watch'], join: ['Rejoindre', 'Join'], pause: ['Pause', 'Pause'], resume: ['Reprendre', 'Resume'], end: ['Terminer', 'End'], msg: ['Message', 'Message'],
  sure: ['Confirmer ?', 'Confirm?'], cancel: ['Annuler', 'Cancel'], send: ['Envoyer', 'Send'], reasonPh: ['Motif (facultatif, vu par les joueurs)', 'Reason (optional, shown to players)'], msgPh: ['Message affiché aux joueurs (200 caractères)', 'Message shown to players (200 characters)'],
  confirmPause: ['Mettre en pause', 'Pause the match'], paused: ['EN PAUSE', 'PAUSED'], watchers: ['{n} admin(s) regarde(nt)', '{n} admin(s) watching'], left: ['{t} restantes', '{t} left'],
  jWhy_full: ['Salon plein', 'Room full'], jWhy_zone_running: ['Zone en cours : on ne la rejoint pas en route', 'Zone running: it cannot be joined midway'],
  jNote_next_round: ['entrée à la manche suivante', 'joins at the next round'], jNote_next_wave: ['entrée à la vague suivante', 'joins at the next wave'], jNote_vote: ['vote de carte en cours', 'map vote running'], jNote_maintenance: ['maintenance : admins seulement', 'maintenance: admins only'],
  pActs: ['Actions', 'Actions'], freeze: ['Geler', 'Freeze'], unfreeze: ['Dégeler', 'Unfreeze'], tp: ['Amener à moi', 'Bring to me'], goto: ['Aller à lui', 'Go to them'], kill: ['Tuer', 'Kill'],
  respawn: ['Réapparaître', 'Respawn'], spec: ['Spectateur', 'Spectator'], team: ['Changer d’équipe', 'Switch team'], mute: ['Couper le chat', 'Mute chat'], unmute: ['Rétablir le chat', 'Unmute chat'], kick: ['Expulser', 'Kick'],
  bFrozen: ['gelé', 'frozen'], bMuted: ['muet', 'muted'], bSpec: ['spectateur', 'spectator'], bOwner: ['propriétaire', 'owner'], bHost: ['hôte', 'host'], bBot: ['bot', 'bot'], dead: ['mort', 'dead'],
  allMsg: ['Message à tous les salons', 'Message to every room'], done: ['Fait ({ms} ms)', 'Done ({ms} ms)'], sent: ['Message envoyé à {n} joueur(s)', 'Message sent to {n} player(s)'],
  eOwner: ['Propriétaire : seul lui-même peut agir sur son soldat.', 'Owner: only he may act on his soldier.'], eHere: ['Regarde cette partie ou joue dedans pour amener un joueur à toi.', 'Watch this match or play in it to bring a player to you.'],
  eNotPlaying: ['Aucune partie en cours dans ce salon.', 'No match running in this room.'], eNotAlive: ['Ce soldat n’est pas en vie.', 'This soldier is not alive.'], eMode: ['Impossible dans ce mode.', 'Not possible in this mode.'],
  eBot: ['Un bot : seulement tuer ou réapparaître.', 'A bot: kill or respawn only.'], eAlready: ['Déjà fait.', 'Already done.'], eGone: ['Joueur ou salon parti.', 'Player or room gone.'], eRate: ['Trop vite, patiente une seconde.', 'Too fast, wait a second.'],
  eRoomBusy: ['Tu es dans un salon : quitte-le d’abord.', 'You are in a room: leave it first.'], eWatch: ['Impossible de regarder : {e}', 'Cannot watch: {e}'], eOther: ['Erreur : {e}', 'Error: {e}'], eNet: ['Serveur injoignable.', 'Server unreachable.'],
  mTitle: ['Maintenance et mise à jour', 'Maintenance and update'], mOff: ['Aucune maintenance prévue.', 'No maintenance planned.'], mNotice: ['Annoncée : les parties se terminent dans {t}', 'Announced: matches end in {t}'],
  mOn: ['En cours : fin prévue dans {t}', 'Running: planned end in {t}'], mNoticeLbl: ['Préavis', 'Notice'], mNow: ['Maintenant', 'Now'], mDur: ['Durée estimée (min)', 'Estimated duration (min)'],
  mMsgPh: ['Message affiché pendant la mise à jour (facultatif)', 'Message shown during the update (optional)'], mStart: ['Lancer la maintenance', 'Start the maintenance'], mStartSure: ['Confirmer : les nouvelles parties seront bloquées', 'Confirm: new matches will be blocked'],
  mEnd: ['Terminer maintenant (les pages se rechargent)', 'End now (pages reload)'], mExtend: ['Prolonger de {n} min', 'Extend by {n} min'], mNote: ['Pendant le préavis : bannière partout, aucune nouvelle partie. À zéro : les parties en cours se terminent avec leurs résultats, écran « Mise à jour en cours » partout. Les admins peuvent encore entrer pour tester. À la fin, toutes les pages se rechargent sur la nouvelle version.', 'During the notice: banner everywhere, no new match. At zero: running matches end with their results, an « Update in progress » screen everywhere. Admins can still enter to test. At the end every page reloads onto the new version.'],
  mMin: ['{n} min', '{n} min'], mRel: ['version du serveur : {r}', 'server release: {r}'],
  sTitle: ['Spectateur invisible', 'Invisible spectator'], sQuit: ['Quitter', 'Leave'], sPrev: ['Précédent', 'Previous'], sNext: ['Suivant', 'Next'], sFree: ['Caméra libre', 'Free camera'], sFollow: ['Suivre', 'Follow'],
  sHint: ['Clic dans le jeu : prendre la souris · Échap : la libérer · F : caméra libre · ZQSD / flèches : voler', 'Click the game: grab the mouse · Escape: free it · F: free camera · WASD / arrows: fly'],
  sPlayers: ['Joueurs', 'Players'], sRoom: ['Salon', 'Room'], sEnded: ['La partie regardée est terminée.', 'The watched match is over.'], sLoading: ['Connexion à la partie {c}…', 'Joining match {c} as a spectator…'],
  sInvisible: ['Personne ne te voit : tu n’es ni dans la liste des joueurs ni au tableau des scores.', 'Nobody sees you: you are neither in the player list nor on the scoreboard.'],
};
const CSS = `
#fzadm .fzlv-top{display:grid;gap:10px}
#fzadm .fzlv-maint{display:grid;gap:8px;padding:10px 12px;border:1px solid rgba(240,174,46,.35);border-left:4px solid #f0ae2e;background:rgba(240,174,46,.05)}
#fzadm .fzlv-maint.is-on{border-left-color:#e0492f;background:rgba(224,73,47,.07)}
#fzadm .fzlv-maint h4{margin:0;font-size:19px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#f4ecd8}
#fzadm .fzlv-row{display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px}
#fzadm .fzlv-row input[type=text]{flex:1 1 220px;width:auto}#fzadm .fzlv-row input[type=number]{width:96px}
#fzadm .fzlv-st{font-size:18px;font-weight:700;color:#ffcf7a}#fzadm .fzlv-st.is-off{color:#a5a18a;font-weight:600}
#fzadm .fzlv-btns{display:flex;flex-wrap:wrap;gap:6px}
#fzadm .fzlv-b{min-height:40px;padding:0 12px;font-size:15px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;border:1px solid rgba(201,185,143,.35);background:rgba(0,0,0,.2)}
#fzadm .fzlv-b:hover,#fzadm .fzlv-b:focus-visible{border-color:#f0ae2e;color:#f0ae2e;outline:0}
#fzadm .fzlv-b.is-pri{color:#17140a;border-color:#f0ae2e;background:#f0ae2e}#fzadm .fzlv-b.is-pri:hover{background:#ffc24a;color:#17140a}
#fzadm .fzlv-b.is-red{color:#fff;border-color:#c23a22;background:#a8321d}#fzadm .fzlv-b.is-arm{outline:2px solid #f4ecd8;outline-offset:1px}
#fzadm .fzlv-b:disabled{opacity:.45;cursor:default}
#fzadm .fzlv-b[aria-pressed="true"]{color:#17140a;background:#f0ae2e;border-color:#f0ae2e}
#fzadm .fzlv-why{font-size:14px;color:#ff9f86}#fzadm .fzlv-note{font-size:14px;color:#8fb35a}
#fzadm .fzadm-rooms{grid-template-columns:repeat(auto-fill,minmax(400px,1fr))}
#fzadm .fzadm-room.is-paused{border-top-color:#f0ae2e;background:rgba(240,174,46,.06)}
#fzadm .fzlv-badge{padding:1px 7px;font-size:13px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;border:1px solid currentColor;color:#f0ae2e}
#fzadm .fzlv-meta{display:flex;flex-wrap:wrap;gap:4px 10px;font-size:15px;color:#a5a18a}
#fzadm .fzlv-pl{display:grid;gap:3px;margin:0;padding:0;list-style:none}
#fzadm .fzlv-pl>li{display:grid;gap:4px;padding:5px 8px;border:1px solid rgba(201,185,143,.12);background:rgba(255,255,255,.025)}
#fzadm .fzlv-pl>li.is-dead{opacity:.72}
#fzadm .fzlv-ph{display:flex;align-items:center;gap:6px;flex-wrap:wrap;min-height:32px}
#fzadm .fzlv-ph b{font-size:17px;color:#f4ecd8;overflow-wrap:anywhere}#fzadm .fzlv-ph .fzlv-t{width:10px;height:10px;flex:none;border-radius:2px;background:#8d8a76}
#fzadm .fzlv-ph .fzlv-t.tA{background:#6fa8dc}#fzadm .fzlv-ph .fzlv-t.tB{background:#e06c4f}
#fzadm .fzlv-ph small{font-size:13px;color:#8d8a76}#fzadm .fzlv-ph .fzlv-more{margin-left:auto}
#fzadm .fzlv-tags i{font-style:normal;padding:0 5px;font-size:12px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;border:1px solid currentColor;color:#9fd2ff}
#fzadm .fzlv-tags i.o{color:#f0ae2e}#fzadm .fzlv-tags i.s{color:#ff9f86}
#fzadm .fzlv-acts{display:flex;flex-wrap:wrap;gap:4px}#fzadm .fzlv-acts .fzlv-b{min-height:34px;padding:0 9px;font-size:13px}
#fzadm .fzlv-ask{display:flex;flex-wrap:wrap;gap:6px;align-items:center}#fzadm .fzlv-ask input{flex:1 1 200px}
#fzlive{position:fixed;top:12px;right:12px;bottom:12px;z-index:41;width:320px;display:flex;flex-direction:column;gap:8px;padding:10px 12px;border:1px solid rgba(201,185,143,.3);border-top:3px solid #f0ae2e;background:rgba(14,16,11,.9);color:#d8c9a3;font:16px/1.25 "Barlow Condensed","Arial Narrow",Arial,sans-serif;box-sizing:border-box;overflow:auto}
#fzlive *{box-sizing:border-box}#fzlive button{font:inherit;color:inherit;cursor:pointer}
#fzlive h3{display:flex;align-items:center;gap:8px;margin:0;font-size:19px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#f4ecd8}
#fzlive h3 small{margin-left:auto;font-size:14px;letter-spacing:.12em;color:#f0ae2e}
#fzlive p{margin:0;font-size:14px;color:#a5a18a}#fzlive .fzlv-msg{font-size:15px;color:#ffcf7a;min-height:1.2em}
#fzlive .fzlv-row{display:flex;flex-wrap:wrap;gap:5px}
#fzlive .fzlv-b{min-height:38px;padding:0 10px;font-size:14px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;border:1px solid rgba(201,185,143,.35);background:rgba(0,0,0,.3)}
#fzlive .fzlv-b:hover,#fzlive .fzlv-b:focus-visible{border-color:#f0ae2e;color:#f0ae2e;outline:0}
#fzlive .fzlv-b[aria-pressed="true"],#fzlive .fzlv-b.is-pri{color:#17140a;background:#f0ae2e;border-color:#f0ae2e}
#fzlive .fzlv-b.is-red{color:#fff;border-color:#c23a22;background:#a8321d}#fzlive .fzlv-b.is-arm{outline:2px solid #f4ecd8}
#fzlive ul{list-style:none;margin:0;padding:0;display:grid;gap:3px}
#fzlive li{display:grid;gap:4px;padding:5px 7px;border:1px solid rgba(201,185,143,.14);background:rgba(255,255,255,.03)}
#fzlive li.is-cur{border-color:#f0ae2e;background:rgba(240,174,46,.1)}#fzlive li.is-dead{opacity:.65}
#fzlive li>div{display:flex;align-items:center;gap:6px}#fzlive li b{flex:1;min-width:0;font-size:16px;color:#f4ecd8;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#fzlive li small{font-size:12px;color:#8d8a76;white-space:nowrap}#fzlive .fzlv-acts{display:flex;flex-wrap:wrap;gap:4px}#fzlive .fzlv-acts .fzlv-b{min-height:32px;padding:0 7px;font-size:12px}
#fzlive li>div .fzlv-b{flex:none;min-height:32px;padding:0 8px;font-size:12px}
#fzlive input[type=text]{width:100%;min-height:36px;padding:4px 8px;font:inherit;color:#f4ecd8;border:1px solid rgba(201,185,143,.3);background:rgba(0,0,0,.35)}
#fzlive h4{margin:4px 0 0;font-size:13px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:#8d8a76}
@media (max-width:860px){#fzadm .fzadm-rooms{grid-template-columns:minmax(0,1fr)}}
@media (max-width:760px){#fzlive{top:auto;left:8px;right:8px;bottom:8px;width:auto;max-height:46vh}}
`;
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const mmss = ms => { const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : String(m)) + ':' + String(r).padStart(2, '0'); };

export function create(ctx) {
  const { api, toast, i18n, net, refresh, close, open, h, modeName, mapName, selectAccount, nf } = ctx;
  const li = () => (i18n && i18n.lang === 'fr' ? 0 : 1);
  const L = (k, v) => String((TX[k] || [k])[li()] || (TX[k] || [k])[0]).replace(/\{(\w+)\}/g, (_, n) => (v && v[n] !== undefined && v[n] !== null ? v[n] : ''));
  try { if (!document.getElementById('fzlv-css')) document.head.append(h('style', { id: 'fzlv-css', text: CSS })); } catch { /* cosmetic */ }
  const game = () => globalThis.FZGame || null;
  const st = { open: null, ask: null, arm: null, mNotice: 5, mDur: 15, mMsg: '', watchCode: null, info: null, sel: null };
  let ui = null, uiT = 0;
  /* Text fields are made once per purpose and reused by every redraw (EN LIGNE every 4 s, the spectator panel every 2 s, respawns, scores):
     the typed draft, the focus and the caret survive. Keys typed in them stay in them: the game, the spectator keys and the panel shortcuts
     never see them (Tab still moves the focus); Escape closes the form it belongs to. */
  const fields = new Map();
  function field(key, attrs, keys) {
    let inp = fields.get(key);
    if (inp) return inp;
    inp = h('input', attrs);
    const mark = () => { inp._sel = [inp.selectionStart, inp.selectionEnd]; };
    for (const ev of ['input', 'keyup', 'select', 'click']) inp.addEventListener(ev, mark);
    inp.addEventListener('focus', () => { if (inp._sel) { try { inp.setSelectionRange(inp._sel[0], inp._sel[1]); } catch { /* number field */ } } });       // back after a redraw: the caret where it was (a click places it again right after)
    inp.addEventListener('keydown', e => {
      if (e.key === 'Tab' || (e.key === 'Escape' && !(keys && keys.escape))) return;       // Tab moves on; Escape of a field without a form of its own closes the panel as before
      e.stopPropagation();
      if (keys && keys.enter && e.key === 'Enter') { e.preventDefault(); keys.enter(); }
      else if (keys && keys.escape && e.key === 'Escape') { e.preventDefault(); keys.escape(); }
    });
    for (const ev of ['keyup', 'keypress']) inp.addEventListener(ev, e => { if (e.key !== 'Tab') e.stopPropagation(); });
    fields.set(key, inp);
    return inp;
  }
  const dropField = key => { const f = fields.get(key); fields.delete(key); if (f && f.isConnected) f.remove(); };


  /* ---------- orders ---------- */
  function errText(r) {
    const e = r && r.j && r.j.err;
    if (!r || r.status === 0) return L('eNet');
    const map = { is_owner: 'eOwner', admin_not_here: 'eHere', not_playing: 'eNotPlaying', not_alive: 'eNotAlive', mode: 'eMode', bot: 'eBot', already: 'eAlready', player_not_found: 'eGone', room_not_found: 'eGone', rate_limited: 'eRate' };
    return map[e] ? L(map[e]) : L('eOther', { e: e || 'http_' + r.status });
  }
  async function cmd(body, quiet) {
    const t0 = performance.now(), r = await api('POST', '/api/admin/live', body), ms = Math.round(performance.now() - t0);
    if (r.status !== 200) { toast(errText(r), true); say(errText(r)); return null; }
    const txt = body.op === 'msg' ? L('sent', { n: r.j.sent | 0 }) : L('done', { ms });
    if (!quiet) toast(txt); say(txt);
    st.arm = null; refresh(); pollInfo(); return r.j;
  }
  /** Two clicks for what cannot be undone: the first arms the button, the second sends. */
  const armed = key => { if (st.arm === key) { st.arm = null; return true; } st.arm = key; ctx.render(); if (ui) drawUi(); setTimeout(() => { if (st.arm === key) { st.arm = null; ctx.render(); if (ui) drawUi(); } }, 4000); return false; };
  const B = (label, fid, fn, cls, extra) => h('button', { type: 'button', class: 'fzlv-b' + (cls ? ' ' + cls : ''), 'data-fid': fid, text: label, onclick: fn, ...(extra || null) });

  function playerActs(room, q, watchingHere) {
    const code = room.code, id = q.id, k = code + ':' + id, row = h('div', { class: 'fzlv-acts', 'data-fid': 'live:acts:' + q.name });
    const act = (op, label, cls, sure, extra) => B(st.arm === k + op ? L('sure') : label, 'live:' + op + ':' + q.name, () => { if (sure && !armed(k + op)) return; cmd({ op, code, id, ...(extra ? extra() : null) }); }, (cls || '') + (st.arm === k + op ? ' is-arm' : ''));
    if (q.bot) { row.append(act('kill', L('kill'), 'is-red', true), act('respawn', L('respawn'))); return row; }
    row.append(q.frozen ? act('unfreeze', L('unfreeze')) : act('freeze', L('freeze')),
      act('tp', L('tp'), '', false, () => (watchingHere && game() && game().spectator ? { at: game().spectator.camPos() } : null)),
      B(L('goto'), 'live:goto:' + q.name, () => { const g = game(); if (watchingHere && g && g.spectator && g.spectator.follow(id)) { say(L('sFollow') + ' : ' + q.name); drawUi(); return; } cmd({ op: 'goto', code, id }).then(j => { if (j && j.camera && g && g.spectator) g.spectator.lookAt(j.camera.x, j.camera.y, j.camera.z); }); }),
      act('kill', L('kill'), 'is-red', true), act('respawn', L('respawn')), act('spec', L('spec'), '', true),
      ...(room.team ? [act('team', L('team'))] : []),
      q.muted ? act('unmute', L('unmute')) : act('mute', L('mute')), act('kick', L('kick'), 'is-red', true));
    return row;
  }

  /* ---------- EN LIGNE ---------- */
  function askRow(code, kind) {
    const key = 'ask:' + code + ':' + kind, fresh = !fields.has(key);
    const close = () => { st.ask = null; dropField(key); ctx.render(); };
    const go = () => { const v = inp.value.trim(); if (kind === 'msg' && !v) { inp.focus(); return; } st.ask = null; dropField(key); cmd(kind === 'pause' ? { op: 'pause', code, reason: v } : kind === 'all' ? { op: 'msg', all: true, text: v } : { op: 'msg', code, text: v }); };
    const inp = field(key, { type: 'text', maxlength: '200', placeholder: L(kind === 'pause' ? 'reasonPh' : 'msgPh'), 'data-fid': 'live:ask:' + kind, 'aria-label': L(kind === 'pause' ? 'reasonPh' : 'msgPh') }, { enter: () => go(), escape: () => close() });
    if (fresh) setTimeout(() => { try { inp.focus(); } catch { /* gone */ } }, 0);
    return h('div', { class: 'fzlv-ask' }, inp, B(kind === 'pause' ? L('confirmPause') : L('send'), 'live:ask-ok:' + kind, go, 'is-pri'), B(L('cancel'), 'live:ask-no', close));
  }
  function roomCard(room) {
    const lv = room.live || null, code = room.code, team = /^(tdm|dom|bomb)$/.test(room.mode);
    const card = h('div', { class: 'fzadm-room' + (room.match ? ' is-live' : '') + (lv && lv.paused ? ' is-paused' : ''), 'data-fid': 'admin:room:' + code });
    card.append(h('h4', null, code, lv && lv.paused ? h('span', { class: 'fzlv-badge', 'data-fid': 'live:paused:' + code, text: L('paused') }) : null, h('small', { text: room.pub ? ctx.L('pub') : ctx.L('priv') })));
    const meta = h('div', { class: 'fzlv-meta' }, h('span', { text: `${modeName(room.mode)} · ${mapName(room.map)} · ${room.match ? ctx.L('playing') : ctx.L('lobby')}` }));
    if (lv && room.match && lv.left > 0) meta.append(h('span', { text: L('left', { t: mmss(lv.left) }) }));
    if (lv && lv.teams && team) meta.append(h('span', { text: `A ${lv.teams.A} – B ${lv.teams.B}` }));
    if (lv && lv.watchers) meta.append(h('span', { text: L('watchers', { n: lv.watchers }) }));
    card.append(meta);
    if (lv) {
      const j = lv.join || { ok: true }, btns = h('div', { class: 'fzlv-btns' });
      btns.append(B(L('watch'), 'live:watch:' + code, () => watch(code), 'is-pri', room.match ? null : { disabled: true }),
        B(L('join'), 'live:join:' + code, () => join(code), '', j.ok ? null : { disabled: true, title: L('jWhy_' + j.why) }));
      if (room.match) btns.append(lv.paused ? B(L('resume'), 'live:resume:' + code, () => cmd({ op: 'resume', code }), 'is-pri') : B(L('pause'), 'live:pause:' + code, () => { st.ask = { code, kind: 'pause' }; ctx.render(); }),
        B(st.arm === code + ':end' ? L('sure') : L('end'), 'live:end:' + code, () => { if (armed(code + ':end')) cmd({ op: 'end', code }); }, 'is-red' + (st.arm === code + ':end' ? ' is-arm' : '')));
      btns.append(B(L('msg'), 'live:msg:' + code, () => { st.ask = { code, kind: 'msg' }; ctx.render(); }));
      card.append(btns);
      if (!j.ok) card.append(h('p', { class: 'fzlv-why', 'data-fid': 'live:why:' + code, text: L('join') + ' : ' + L('jWhy_' + j.why) }));
      else if (j.note && TX['jNote_' + j.note]) card.append(h('p', { class: 'fzlv-note', text: L('join') + ' : ' + L('jNote_' + j.note) }));
      if (st.ask && st.ask.code === code) card.append(askRow(code, st.ask.kind));
      const ul = h('ul', { class: 'fzlv-pl' });
      for (const q of lv.pl || []) {
        const li2 = h('li', { class: q.status === 'alive' || !room.match ? '' : 'is-dead', 'data-fid': 'live:player:' + q.name });
        const tags = h('span', { class: 'fzlv-tags' }, q.owner ? h('i', { class: 'o', text: L('bOwner') }) : null, q.host ? h('i', { text: L('bHost') }) : null, q.bot ? h('i', { text: L('bBot') }) : null,
          q.frozen ? h('i', { text: L('bFrozen') }) : null, q.muted ? h('i', { class: 's', text: L('bMuted') }) : null, q.spec ? h('i', { class: 's', text: L('bSpec') }) : null, room.match && q.status !== 'alive' && !q.spec ? h('i', { class: 's', text: L('dead') }) : null);
        const name = q.acct ? h('button', { type: 'button', class: 'fzadm-p', 'data-fid': 'admin:player:' + q.name, text: q.name, onclick: () => selectAccount(q.acct) })
          : q.gh ? h('button', { type: 'button', class: 'fzadm-p', 'data-fid': 'admin:guest:' + q.gh.slice(0, 6), text: q.name + ' · ' + ctx.L('guest'), onclick: () => { try { window.dispatchEvent(new CustomEvent('fz:admin-guest', { detail: q.gh })); } catch { /* old browser */ } } })       // the guest card (guest-admin-ui.js, INVITÉS)
          : h('b', { text: q.name + (q.bot ? '' : ' · ' + ctx.L('guest')) });
        const open2 = st.open === code + ':' + q.id;
        li2.append(h('div', { class: 'fzlv-ph' }, h('i', { class: 'fzlv-t' + (q.team ? ' t' + q.team : '') }), name, tags, room.match ? h('small', { text: `${q.kills}/${q.deaths}` }) : null,
          room.match && !q.owner || (room.match && q.owner && q.acct === ctx.you()) ? B(L('pActs'), 'live:more:' + q.name, () => { st.open = open2 ? null : code + ':' + q.id; ctx.render(); }, 'fzlv-more', { 'aria-expanded': open2 ? 'true' : 'false' }) : null));
        if (open2 && room.match) li2.append(playerActs({ code, team }, q, st.watchCode === code));
        ul.append(li2);
      }
      if (room.bots) ul.append(h('li', null, h('div', { class: 'fzlv-ph' }, h('small', { text: ctx.L('bots', { n: room.bots }) }))));
      card.append(ul);
    } else {
      const ppl = h('div', { class: 'fzadm-ppl' }); for (const q of room.players || []) ppl.append(h('span', { class: 'fzadm-p', text: q.name })); card.append(ppl);
    }
    return card;
  }
  function maintBox(m) {
    const box = h('div', { class: 'fzlv-maint' + (m && m.phase === 'on' ? ' is-on' : ''), 'data-fid': 'live:maint' });
    box.append(h('h4', { text: L('mTitle') }));
    const t = Date.now() + (m && typeof m.now === 'number' ? m.now - (ctx.at() || Date.now()) : 0);
    if (!m || m.phase === 'off') {
      box.append(h('p', { class: 'fzlv-st is-off', 'data-fid': 'live:maint-state', text: L('mOff') }));
      const seg = h('div', { class: 'fzlv-row', role: 'group', 'aria-label': L('mNoticeLbl') }, h('span', { class: 'fzadm-lbl', text: L('mNoticeLbl') }));
      for (const n of [0, 2, 5, 10]) seg.append(B(n ? L('mMin', { n }) : L('mNow'), 'live:maint-notice:' + n, () => { st.mNotice = n; ctx.render(); }, '', { 'aria-pressed': st.mNotice === n ? 'true' : 'false' }));
      const dur = field('maint:dur', { type: 'number', min: '1', max: '480', value: String(st.mDur), 'data-fid': 'live:maint-dur', 'aria-label': L('mDur') }); if (!dur._w) { dur._w = 1; dur.addEventListener('input', () => { st.mDur = Math.max(1, Math.min(480, Math.round(+dur.value || 1))); }); }
      const msg = field('maint:msg', { type: 'text', maxlength: '200', value: st.mMsg, placeholder: L('mMsgPh'), 'data-fid': 'live:maint-msg', 'aria-label': L('mMsgPh') }); if (!msg._w) { msg._w = 1; msg.addEventListener('input', () => { st.mMsg = msg.value; }); }
      const arm = st.arm === 'maint:start';
      box.append(seg, h('div', { class: 'fzlv-row' }, h('span', { class: 'fzadm-lbl', text: L('mDur') }), dur, msg),
        h('div', { class: 'fzlv-row' }, B(arm ? L('mStartSure') : L('mStart'), 'live:maint-start', () => { if (armed('maint:start')) { maintCmd({ op: 'start', notice: st.mNotice, dur: st.mDur, msg: st.mMsg.trim() }); st.mMsg = ''; dropField('maint:msg'); } }, 'is-red' + (arm ? ' is-arm' : ''))),
        h('p', { class: 'fzadm-hint', text: L('mNote') }));
    } else {
      box.append(h('p', { class: 'fzlv-st', 'data-fid': 'live:maint-state', text: m.phase === 'notice' ? L('mNotice', { t: mmss(m.zeroAt - t) }) : L('mOn', { t: mmss(m.until - t) }) }));
      if (m.msg) box.append(h('p', { class: 'fzadm-hint', text: '« ' + m.msg + ' »' }));
      const arm = st.arm === 'maint:end';
      box.append(h('div', { class: 'fzlv-row' }, B(arm ? L('sure') : L('mEnd'), 'live:maint-end', () => { if (armed('maint:end')) maintCmd({ op: 'end' }); }, 'is-red' + (arm ? ' is-arm' : '')),
        B(L('mExtend', { n: 10 }), 'live:maint-extend', () => maintCmd({ op: 'extend', dur: Math.max(1, Math.round((m.until - Math.max(t, m.zeroAt)) / 60e3)) + 10 }))));
    }
    if (m && m.rel) box.append(h('p', { class: 'fzadm-hint', text: L('mRel', { r: m.rel }) }));
    return box;
  }
  async function maintCmd(body) {
    const r = await api('POST', '/api/admin/maint', body);
    if (r.status !== 200) { toast(errText(r), true); return; }
    st.arm = null; toast(L('done', { ms: 0 }).replace(' (0 ms)', '')); refresh();
  }
  function pane(o) {
    const top = h('div', { class: 'fzlv-top' });
    if (o && o.maint !== undefined) top.append(maintBox(o.maint));
    if (o && o.al) { top.append(h('div', { class: 'fzlv-btns' }, B(L('allMsg'), 'live:msg-all', () => { st.ask = { code: '*', kind: 'all' }; ctx.render(); }))); if (st.ask && st.ask.code === '*') top.append(askRow('*', 'all')); }
    return top;
  }

  /* ---------- watching ---------- */
  let watchOff = [];
  function watch(code) {
    const g = game();
    if (!net || !g) { toast(L('eNet'), true); return; }
    if (net.room && !net.watching) { toast(L('eRoomBusy'), true); return; }
    st.watchCode = code; close(); say(L('sLoading', { c: code }));
    for (const f of watchOff) { try { f(); } catch { /* gone */ } } watchOff = [];
    const once = (ev, fn) => { const off = net.on(ev, fn); watchOff.push(off); };
    once('watch', room => {
      for (const f of watchOff) { try { f(); } catch { /* gone */ } } watchOff = [];
      try { g.startMatch({ mode: room.mode, map: room.map, online: true, net, room: net.watchRoom || room, watch: true, bots: 0, difficulty: 'normal' }); } catch (e) { console.error('[live] watch start', e); }
      showUi(room);
    });
    once('error', e => {
      if (!e || !['forbidden', 'not_playing', 'room_not_found', 'already_in_room', 'bad_code', 'server_error', 'connect_failed'].includes(e.code)) return;
      for (const f of watchOff) { try { f(); } catch { /* gone */ } } watchOff = [];
      net.watching = false; st.watchCode = null; open('online'); toast(L('eWatch', { e: e.code }), true);
    });
    net.watchMatch(code);
  }
  function join(code) {
    const g = game();
    if (g && g.spectator && g.spectator.on) g.quit();
    close();
    let name = 'Admin'; try { const a = JSON.parse(localStorage.getItem('frontzero.account') || 'null'); if (a && a.pseudo) name = a.pseudo; } catch { /* storage */ }
    if (net) net.joinRoom(code, name);
  }
  /* the side panel over the watched match */
  let say = () => {};
  function showUi(room) {
    hideUi();
    ui = h('div', { id: 'fzlive', role: 'complementary', 'aria-label': L('sTitle'), 'data-fid': 'live:spectator' });
    document.body.append(ui);
    const msgEl = h('p', { class: 'fzlv-msg', role: 'status', 'aria-live': 'polite' });
    say = t => { msgEl.textContent = t || ''; };
    ui._msg = msgEl; st.info = null; st.sel = null; st.room = room;
    ui._top = h('div', { class: 'fzlv-sec' }); ui._room = h('div', { class: 'fzlv-sec' }); ui._ask = h('div', { class: 'fzlv-sec', 'data-fid': 'spec:form' }); ui._list = h('div', { class: 'fzlv-sec' }); ui._askKey = '';
    ui.append(ui._top, msgEl, ui._room, ui._ask, ui._list);
    const g = game();
    const offs = [g.on('watchEnd', e => { endUi(e && e.why); }), g.on('quit', () => endUi('quit')), g.on('watchEsc', () => { try { const b = ui && ui.querySelector('button'); if (b) b.focus(); } catch { /* gone */ } })];
    ui._offs = offs;
    drawUi(); pollInfo();
    uiT = setInterval(() => { if (ui && !document.hidden) { pollInfo(); drawUi(); } }, 2000);
  }
  function hideUi() { clearInterval(uiT); uiT = 0; for (const k of [...fields.keys()]) if (k.startsWith('spec:')) dropField(k); if (ui) { for (const f of ui._offs || []) { try { f(); } catch { /* gone */ } } ui.remove(); ui = null; } say = () => {}; }
  function endUi(why) {
    if (!ui) return;
    const code = st.watchCode; hideUi(); st.watchCode = null;
    open('online'); if (why === 'end' || why === 'closed') toast(L('sEnded')); else if (code) refresh();
  }
  async function pollInfo() {
    if (!ui || !st.watchCode) return;
    const r = await api('GET', '/api/admin/online');
    if (r.status === 200 && ui) { const rm = (r.j.rooms || []).find(x => x.code === st.watchCode); st.info = rm || null; st.you = r.j.you || null; drawUi(); }
  }
  /** The form of the spectator panel (pause reason, room message): built when it opens, left alone by every redraw while it is open. */
  function drawAsk(code) {
    const want = st.ask && st.ask.code === code && (st.ask.kind === 'spause' || st.ask.kind === 'smsg') ? 'spec:' + st.ask.kind : '';
    if (want === ui._askKey) return;
    const old = ui._askKey; ui._askKey = want; ui._ask.textContent = ''; if (old) dropField(old);
    if (!want) return;
    const kind = st.ask.kind === 'spause' ? 'pause' : 'msg';
    const close = () => { st.ask = null; drawUi(); const b = ui && ui.querySelector(kind === 'pause' ? '[data-fid="spec:pause"]' : '[data-fid="spec:msg"]'); if (b) b.focus(); };
    const go = () => { const v = inp.value.trim(); if (kind === 'msg' && !v) { inp.focus(); return; } st.ask = null; drawUi(); cmd(kind === 'pause' ? { op: 'pause', code, reason: v } : { op: 'msg', code, text: v }); };
    const inp = field(want, { type: 'text', maxlength: '200', placeholder: L(kind === 'pause' ? 'reasonPh' : 'msgPh'), 'aria-label': L(kind === 'pause' ? 'reasonPh' : 'msgPh'), 'data-fid': 'spec:ask' }, { enter: go, escape: close });
    ui._ask.append(inp, h('div', { class: 'fzlv-row' }, B(kind === 'pause' ? L('confirmPause') : L('send'), 'spec:ask-ok', go, 'is-pri'), B(L('cancel'), 'spec:ask-no', close)));
    setTimeout(() => { try { inp.focus(); } catch { /* gone */ } }, 0);
  }
  /** Redraws the buttons and the players only; the form (if open) and the focus in it are left alone. */
  function drawUi() {
    if (!ui) return;
    const g = game(), sp = g && g.spectator, code = st.watchCode, rm = st.info, lv = rm && rm.live;
    const a = document.activeElement, keep = a && ui.contains(a) && !ui._ask.contains(a) ? a.dataset.fid : null;
    ui._top.textContent = ''; ui._room.textContent = ''; ui._list.textContent = '';
    ui._top.append(h('h3', null, L('sTitle'), h('small', { text: code || '' })), h('p', { text: L('sInvisible') }),
      h('div', { class: 'fzlv-row' }, B(L('sPrev'), 'spec:prev', () => { sp.next(-1); drawUi(); }), B(L('sNext'), 'spec:next', () => { sp.next(1); drawUi(); }),
        B(L('sFree'), 'spec:free', () => { sp.setFree(!sp.free); drawUi(); }, '', { 'aria-pressed': sp && sp.free ? 'true' : 'false' }), B(L('sQuit'), 'spec:quit', () => { if (g) g.quit(); }, 'is-red')),
      h('p', { text: L('sHint') }));
    if (lv) {
      ui._room.append(h('h4', { text: L('sRoom') + (lv.paused ? ' · ' + L('paused') : '') + (lv.left > 0 ? ' · ' + L('left', { t: mmss(lv.left) }) : '') }),
        h('div', { class: 'fzlv-row' }, lv.paused ? B(L('resume'), 'spec:resume', () => cmd({ op: 'resume', code }), 'is-pri') : B(L('pause'), 'spec:pause', () => { st.ask = { code, kind: 'spause' }; drawUi(); }),
          B(L('msg'), 'spec:msg', () => { st.ask = { code, kind: 'smsg' }; drawUi(); }), B(st.arm === code + ':end' ? L('sure') : L('end'), 'spec:end', () => { if (armed(code + ':end')) cmd({ op: 'end', code }); }, 'is-red' + (st.arm === code + ':end' ? ' is-arm' : ''))));
    }
    drawAsk(code);
    if (lv) {
      ui._list.append(h('h4', { text: L('sPlayers') }));
      const ul = h('ul'), cur = sp && sp.target ? sp.target.id : null;
      for (const q of lv.pl || []) {
        const li2 = h('li', { class: (q.id === cur ? 'is-cur' : '') + (q.status !== 'alive' ? ' is-dead' : ''), 'data-fid': 'spec:player:' + q.name });
        li2.append(h('div', null, h('b', { text: q.name }), h('small', { text: (q.team ? q.team + ' · ' : '') + (q.status === 'alive' ? `${q.kills}/${q.deaths}` : q.spec ? L('bSpec') : L('dead')) + (q.frozen ? ' · ' + L('bFrozen') : '') }),
          B(L('sFollow'), 'spec:follow:' + q.name, () => { if (sp.follow(q.id)) drawUi(); })));
        if (st.sel === q.id || q.id === cur) li2.append(playerActs({ code, team: /^(tdm|dom|bomb)$/.test(rm.mode) }, q, true));
        else li2.firstChild.append(B('…', 'spec:sel:' + q.name, () => { st.sel = q.id; drawUi(); }));
        ul.append(li2);
      }
      ui._list.append(ul);
    }
    if (keep) { const k = ui.querySelector(`[data-fid="${keep}"]`); if (k) k.focus(); }
  }
  return { pane, roomCard, watch, join, get watching() { return st.watchCode; }, destroy() { hideUi(); } };
}
