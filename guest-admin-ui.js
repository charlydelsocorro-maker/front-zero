// FRONT ZÉRO — ADMIN › INVITÉS and ADMIN › BANNIS (client, admins only; loaded on demand by admin-ui.js). The server decides everything
// (guest-admin.js through /api/admin/guests, /api/admin/guest/*, /api/admin/bans): this module only shows and asks.
// INVITÉS: the players without a Google account seen lately or online now (pseudo, short id, first / last seen, matches, room, screen, ban,
// salted address prefix), search by pseudo or id, a card per guest: kick, watch the match (EN LIGNE), chat mute, forced pseudo with a reason,
// ban (device mark + addresses, « même box » option), unban, an admin note, and progress edits (credits, level / XP, Éclats, items) with their
// state: « en attente » (the guest is not connected), « envoyé », « appliqué » (its device confirmed). Guests are never ranked (the game's rule).
// BANNIS: every running total ban, accounts and guests, and what it blocks (Google identity, addresses, device mark, shared network), with
// « Bloquer aussi la connexion partagée » for a ban that left an admin's network out, and the unban.
import { WEAPONS, OUTFITS } from './data.js?v=rc10.14';
import { FINISHES, finishName } from './cosmetics.js?v=rc10.14';
import { ATTACHMENTS, attPrice, attText } from './attachments.js?v=rc10.14';
import './avatar-data.js?v=rc10.14';
import './gear-data.js?v=rc10.14';
import './exclusive-data.js?v=rc10.14';

const TX = {
  info: ['Les invités jouent sans compte Google : leur progression vit sur leur appareil. Une modification leur arrive quand ils sont connectés au jeu, sinon elle reste « en attente » jusqu’à leur prochaine partie en ligne. Les invités ne sont jamais classés et ne reçoivent pas les objets exclusifs (règle du jeu).',
    'Guests play without a Google account: their progress lives on their device. A change reaches them while they are connected to the game; otherwise it stays “waiting” until their next online match. Guests are never ranked and never get exclusive items (game rule).'],
  fAll: ['Tous', 'All'], fOnline: ['En ligne', 'Online'], fRecent: ['7 jours', '7 days'], fBanned: ['Bannis', 'Banned'],
  search: ['Pseudo ou identifiant', 'Name or id'], refresh: ['Actualiser', 'Refresh'], count: ['{n} invité(s)', '{n} guest(s)'], none: ['Aucun invité ici.', 'No guest here.'], pick: ['Choisis un invité dans la liste.', 'Pick a guest in the list.'],
  back: ['← Retour à la liste', '← Back to the list'], online: ['En ligne', 'Online'], banned: ['Banni', 'Banned'], muted: ['Chat coupé', 'Muted'], forcedT: ['Pseudo imposé', 'Forced name'], waiting: ['{n} en attente', '{n} waiting'], noteT: ['Note', 'Note'],
  pD: ['Ordinateur', 'Computer'], pP: ['Téléphone', 'Phone'], pT: ['Tablette', 'Tablet'], pU: ['Inconnu', 'Unknown'],
  seen: ['vu {d}', 'seen {d}'], matchesN: ['{n} partie(s)', '{n} match(es)'],
  first: ['Première visite', 'First visit'], last: ['Dernière visite', 'Last visit'], matches: ['Parties jouées', 'Matches played'], device: ['Appareil', 'Device'], ipH: ['Empreinte d’adresse', 'Address hash'], oldNames: ['Anciens pseudos', 'Former names'], ranked: ['Classement', 'Ranking'], notRanked: ['jamais (invité)', 'never (guest)'],
  where: ['En ligne — salon {c} · {m} · {map} · {s}', 'Online — room {c} · {m} · {map} · {s}'], inMatch: ['en partie', 'in a match'], inLobby: ['au salon', 'in the lobby'], noRoom: ['En ligne, hors salon', 'Online, no room'], offline: ['Hors ligne', 'Offline'],
  watch: ['Regarder la partie', 'Watch the match'], openLive: ['Voir dans EN LIGNE', 'Open in ONLINE'], kick: ['Expulser', 'Kick'], sure: ['Confirmer ?', 'Confirm?'],
  modT: ['Modération', 'Moderation'], mute: ['Couper le chat', 'Mute chat'], unmute: ['Rétablir le chat', 'Unmute chat'],
  renT: ['Changer le pseudo', 'Change the name'], renName: ['Nouveau pseudo (vide : « Soldat-1234 »)', 'New name (empty: “Soldat-1234”)'], renWhy: ['Motif montré au joueur (facultatif)', 'Reason shown to the player (optional)'], renGo: ['Imposer ce pseudo', 'Force this name'],
  renNow: ['Pseudo imposé : {n} (ancien : {o}){r}', 'Forced name: {n} (was: {o}){r}'], renClear: ['Lever', 'Lift'],
  banT: ['Bannir', 'Ban'], banD: ['Bloque son appareil (marque posée au premier refus) et ses adresses récentes, en ligne comme hors ligne.', 'Blocks its device (marked at the first refusal) and its recent addresses, online and offline.'],
  dur: ['Durée', 'Length'], d1h: ['1 heure', '1 hour'], d1d: ['1 jour', '1 day'], d7d: ['7 jours', '7 days'], d30d: ['30 jours', '30 days'], dperm: ['Définitif', 'Permanent'],
  reason: ['Motif (montré au joueur, 200 caractères)', 'Reason (shown to the player, 200 characters)'], banGo: ['Bannir', 'Ban'], banConfirm: ['Confirmer le bannissement', 'Confirm the ban'],
  shared: ['Bloquer aussi la connexion même si un admin l’utilise (même box)', 'Also block the connection even if an admin uses it (same box)'],
  sharedW: ['Tout le monde sur cette connexion sera bloqué, sauf les comptes admin connectés ; si tu joues en invité sur ce réseau, tu seras bloqué aussi.', 'Everyone on that connection will be blocked except signed-in admin accounts; if you play as a guest on that network, you will be blocked too.'],
  banNow: ['BANNI {u} — motif : {r}', 'BANNED {u} — reason: {r}'], banPerm: ['définitivement', 'permanently'], banUntil: ['jusqu’au {d}', 'until {d}'], banBy: ['par {p} le {d}', 'by {p} on {d}'], banOld: ['Dernier bannissement : {d} — levé', 'Last ban: {d} — lifted'],
  blocks: ['Bloqué : {i} adresse(s) · marque d’appareil · réseau partagé : {s}', 'Blocked: {i} address(es) · device mark · shared network: {s}'], yes: ['oui', 'yes'], no: ['non', 'no'],
  held: ['{n} adresse(s) laissée(s) libre(s) : un admin l’utilise (même box).', '{n} address(es) left free: an admin uses it (same box).'], shareGo: ['Bloquer aussi la connexion partagée', 'Also block the shared connection'], unban: ['Lever le bannissement', 'Lift the ban'],
  noteSave: ['Enregistrer la note', 'Save the note'], notePh: ['Note pour les admins (500 caractères, jamais montrée au joueur)', 'Note for the admins (500 characters, never shown to the player)'], noteBy: ['par {p} le {d}', 'by {p} on {d}'],
  progT: ['Progression (sur son appareil)', 'Progress (on its device)'], progD: ['Prépare les changements, puis envoie-les en une fois. Chacun s’applique une seule fois sur l’appareil de l’invité.', 'Prepare the changes, then send them at once. Each one applies once on the guest’s device.'],
  cr: ['Crédits', 'Credits'], ec: ['Éclats', 'Éclats'], lvl: ['Niveau', 'Level'], xp: ['XP', 'XP'], add: ['Ajouter', 'Add'], set: ['Mettre à', 'Set to'], prep: ['Préparer', 'Prepare'],
  item: ['Objet', 'Item'], itemAdd: ['Donner', 'Give'], itemDel: ['Retirer', 'Take back'], cWeapons: ['Armes', 'Weapons'], cOutfits: ['Tenues', 'Outfits'], cSpecial: ['Tenues spéciales', 'Special outfits'], cFin: ['Finitions', 'Finishes'], cGear: ['Équipements', 'Gear'], cAtt: ['Accessoires', 'Attachments'], cAv: ['Photos', 'Pictures'],
  planned: ['À envoyer', 'To send'], send: ['Envoyer {n} changement(s)', 'Send {n} change(s)'], sendSure: ['Confirmer l’envoi', 'Confirm'], hist: ['Historique', 'History'],
  sWait: ['en attente', 'waiting'], sSent: ['envoyé', 'sent'], sOk: ['appliqué', 'applied'],
  sentNow: ['Envoyé à l’appareil connecté.', 'Sent to the connected device.'], sentLater: ['L’invité n’est pas connecté : « en attente » jusqu’à sa prochaine partie en ligne.', 'The guest is not connected: “waiting” until its next online match.'],
  done: ['Fait.', 'Done.'], err: ['Refusé : {e}', 'Refused: {e}'],
  bansInfo: ['Bannissements totaux en cours, comptes et invités, et ce que chacun bloque.', 'Running total bans, accounts and guests, and what each one blocks.'], bansNone: ['Aucun bannissement total en cours.', 'No total ban running.'],
  kAcc: ['compte', 'account'], kGuest: ['invité', 'guest'], google: ['Identité Google', 'Google identity'], ipsB: ['{n} adresse(s) bloquée(s)', '{n} address(es) blocked'], mark: ['Marque d’appareil', 'Device mark'], sharedNet: ['Réseau partagé', 'Shared network'],
  openCard: ['Voir la fiche', 'Open the card'],
  // the log (admin-ui.js JOURNAL)
  lg_kick: ['expulsé', 'kicked'], lg_mute: ['chat coupé', 'muted'], lg_unmute: ['chat rétabli', 'unmuted'], lg_rename: ['pseudo imposé', 'name forced'], lg_unrename: ['pseudo libéré', 'name freed'], lg_ban: ['banni', 'banned'], lg_unban: ['débanni', 'unbanned'], lg_note: ['note', 'note'], lg_edit: ['progression', 'progress'], lg_shared: ['réseau partagé bloqué', 'shared network blocked'],
};
const DURS = ['1h', '1d', '7d', '30d', 'perm'];
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const CSS = `
#fzadm .fzgs-info{margin:0;padding:10px 12px;font-size:16px;line-height:1.35;color:#d8c9a3;border-left:3px solid #f0ae2e;background:rgba(240,174,46,.06)}
#fzadm .fzgs-filters{display:flex;flex-wrap:wrap;gap:6px}
#fzadm .fzgs-filters button{min-height:40px;padding:0 10px;font-size:15px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;border:1px solid rgba(201,185,143,.3);background:none}
#fzadm .fzgs-filters button[aria-pressed="true"]{color:#17140a;background:#f0ae2e;border-color:#f0ae2e}
#fzadm .fzgs-filters button i{font-style:normal;opacity:.75;margin-left:4px}
#fzadm .fzgs-search{display:flex;gap:6px}#fzadm .fzgs-search input{flex:1;min-width:0}
#fzadm input.fzgs-in,#fzadm select.fzgs-in{min-height:44px;padding:6px 10px;font:inherit;font-size:18px;color:#f4ecd8;border:1px solid rgba(201,185,143,.3);background:rgba(0,0,0,.35);outline:0}
#fzadm input.fzgs-in:focus,#fzadm select.fzgs-in:focus{border-color:#f0ae2e}
#fzadm select.fzgs-in option{background:#14170f}
#fzadm .fzgs-sec{display:grid;gap:8px;padding:12px 14px;border:1px solid rgba(201,185,143,.14);background:rgba(255,255,255,.02)}
#fzadm .fzgs-sec h4{margin:0;font-size:16px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:#bdb59c}
#fzadm .fzgs-sec p{margin:0;font-size:16px;line-height:1.35;color:#bdb59c;overflow-wrap:anywhere}
#fzadm .fzgs-line{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
#fzadm .fzgs-line .fzgs-in{flex:1 1 160px;min-width:0}
#fzadm .fzgs-line .fzgs-num{flex:0 1 130px}
#fzadm .fzgs-warn{padding:8px 10px;font-size:15px;line-height:1.35;color:#ffd2c4;border-left:3px solid #e0492f;background:rgba(224,73,47,.1)}
#fzadm .fzgs-chips{display:flex;flex-wrap:wrap;gap:6px;margin:0;padding:0;list-style:none}
#fzadm .fzgs-chips li{display:flex;align-items:center;gap:6px;padding:4px 4px 4px 10px;font-size:15px;color:#f4ecd8;border:1px solid rgba(240,174,46,.45);background:rgba(240,174,46,.08)}
#fzadm .fzgs-chips li button{width:30px;height:30px;padding:0;font-size:16px;border:0;background:none;color:#f0ae2e}
#fzadm .fzgs-hist{display:grid;gap:4px;margin:0;padding:0;list-style:none}
#fzadm .fzgs-hist li{display:flex;flex-wrap:wrap;gap:4px 10px;align-items:center;padding:6px 8px;font-size:15px;color:#d8c9a3;border:1px solid rgba(201,185,143,.1)}
#fzadm .fzgs-hist li b{color:#f4ecd8;font-weight:700}
#fzadm .fzgs-st{padding:1px 8px;font-size:13px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;border:1px solid currentColor}
#fzadm .fzgs-st.is-wait{color:#f0ae2e}#fzadm .fzgs-st.is-sent{color:#8fc3e0}#fzadm .fzgs-st.is-ok{color:#8fb35a}
#fzadm .fzgs-check{display:flex;align-items:flex-start;gap:10px;padding:8px 10px;border:1px solid rgba(224,73,47,.4);background:rgba(224,73,47,.06);cursor:pointer;font-size:16px;color:#f4ecd8}
#fzadm .fzgs-check input{flex:none;width:22px;height:22px;margin-top:1px;accent-color:#e0492f}
#fzadm .fzgs-bans{display:grid;gap:10px;margin:0;padding:0;list-style:none}
#fzadm .fzgs-ban{display:grid;gap:8px;padding:12px 14px;border:1px solid rgba(224,73,47,.3);border-left:4px solid #e0492f;background:rgba(224,73,47,.05)}
#fzadm .fzgs-ban b.n{font-size:21px;color:#f4ecd8}
#fzadm .fzgs-ban .fzgs-what{display:flex;flex-wrap:wrap;gap:6px}
#fzadm .fzgs-ban .fzgs-what span{padding:2px 8px;font-size:14px;font-weight:700;letter-spacing:.04em;border:1px solid rgba(201,185,143,.3);color:#d8c9a3}
#fzadm .fzgs-ban .fzgs-what span.is-yes{color:#ffb39f;border-color:rgba(224,73,47,.6)}
#fzadm textarea.fzgs-note{min-height:84px;resize:vertical}
#fzadm .fzgs-sec>.fzgs-in{width:100%}
#fzadm .fzgs-info,#fzadm .fzgs-sec p{overflow-wrap:anywhere}
#fzadm [data-fid^="guests:row:"]{flex-wrap:wrap;row-gap:4px}#fzadm [data-fid^="guests:row:"]>span:first-child{flex:1 1 160px}#fzadm [data-fid^="guests:row:"] .fzadm-tags{flex:0 1 auto;flex-wrap:wrap;max-width:100%}
#fzadm .fzadm-pane[data-fid="guests:pane"]{min-width:0}#fzadm .fzadm-pane[data-fid="guests:pane"] .fzadm-list{min-width:0}
@media (max-width:860px){#fzadm [data-fid="guests:pane"] .fzadm-list{flex:1 1 0;min-width:0;max-width:100%}#fzadm .fzgs-search .fzgs-in{width:auto}#fzadm .fzgs-line .fzgs-num{flex:1 1 90px}}
`;

export function create(ctx) {
  const { api, toast, i18n, h } = ctx;
  const li = () => (i18n && i18n.lang === 'fr' ? 0 : 1);
  const L = (k, v) => String((TX[k] || [k])[li()] || (TX[k] || [k])[0]).replace(/\{(\w+)\}/g, (_, n) => (v && v[n] !== undefined ? v[n] : ''));
  const fmt = t => (t ? new Date(t).toLocaleString(li() ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—');
  const fmtLong = t => new Date(t).toLocaleString(li() ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const ago = t => { const s = Math.max(0, (Date.now() - t) / 1000); if (s < 90) return li() ? 'now' : 'à l’instant'; if (s < 5400) return Math.round(s / 60) + ' min'; if (s < 129600) return Math.round(s / 3600) + ' h'; return Math.round(s / 86400) + (li() ? ' d' : ' j'); };
  try { if (!document.getElementById('fzgs-css')) document.head.append(h('style', { id: 'fzgs-css', text: CSS })); } catch { /* cosmetic */ }
  const st = { f: 'all', q: '', items: null, counts: {}, sel: null, card: null, arm: null, plan: [], bans: null, cat: 'weapons', busy: false, banDur: null, shared: false, total: 0 };
  const B = (label, fid, fn, cls, extra) => h('button', { type: 'button', class: cls || 'fzadm-mini', 'data-fid': fid, text: label, onclick: fn, ...(extra || null) });
  const arm = (key, label, fn) => async () => { if (st.arm !== key) { st.arm = key; ctx.render(); return; } st.arm = null; await fn(); };       // two clicks
  const errOf = r => L('err', { e: (r.j && (r.j.path || r.j.err)) || r.status });
  const short = x => String(x || '').slice(0, 6);
  const plat = p => L(p === 'd' ? 'pD' : p === 'p' ? 'pP' : p === 't' ? 'pT' : 'pU');
  const modeName = m => (ctx.modeName ? ctx.modeName(m) : m), mapName = m => (ctx.mapName ? ctx.mapName(m) : m);       // admin-ui.js: the game's own words

  /* the field pattern of the live panel: made once, reused by every redraw (draft, focus, caret); keys stay in it */
  const fields = new Map();
  function field(key, tag, attrs, keys) {
    let inp = fields.get(key); if (inp) return inp;
    inp = h(tag, attrs);
    const mark = () => { try { inp._sel = [inp.selectionStart, inp.selectionEnd]; } catch { /* number field */ } };
    for (const ev of ['input', 'keyup', 'select', 'click']) inp.addEventListener(ev, mark);
    inp.addEventListener('focus', () => { if (inp._sel) { try { inp.setSelectionRange(inp._sel[0], inp._sel[1]); } catch { /* number field */ } } });
    inp.addEventListener('keydown', e => { if (e.key === 'Tab') return; e.stopPropagation(); if (keys && keys.enter && e.key === 'Enter' && tag === 'input') { e.preventDefault(); keys.enter(); } });
    for (const ev of ['keyup', 'keypress']) inp.addEventListener(ev, e => { if (e.key !== 'Tab') e.stopPropagation(); });
    if (keys && keys.input) inp.addEventListener('input', keys.input);
    fields.set(key, inp); return inp;
  }
  const resetField = (k, v) => { const f = fields.get(k); if (f) f.value = v === undefined ? '' : v; };

  /* ---------- server ---------- */
  let refreshT = 0;
  async function load() {
    const q = new URLSearchParams(); if (st.f !== 'all') q.set('f', st.f); if (st.q) q.set('q', st.q); if (st.sel) q.set('h', st.sel);
    const r = await api('GET', '/api/admin/guests' + (q.toString() ? '?' + q : ''));
    if (r.status === 200) {
      st.items = r.j.items || []; st.counts = r.j.counts || {}; st.total = r.j.total | 0;
      if (st.sel && 'guest' in r.j) { if (r.j.guest) st.card = r.j.guest; else { st.card = null; st.sel = null; } }
    } else if (r.status && r.status !== 429) toast(errOf(r), true);       // too fast: the next refresh comes anyway
    ctx.render();
    const soon = st.card && st.card.online && (st.card.edits || []).some(e => e.st === 'sent');       // a device about to confirm: look again shortly
    clearTimeout(refreshT); refreshT = setTimeout(() => { if (document.querySelector('[data-fid="guests:pane"]')) load(); }, soon ? 2500 : 10e3);       // only while the tab shows
  }
  async function loadCard(draw = true) {
    if (!st.sel) return;
    const r = await api('GET', '/api/admin/guest?h=' + st.sel);
    if (r.status === 200) st.card = r.j.guest; else if (r.status === 404) { st.card = null; st.sel = null; }       // anything else (too fast, offline): the card stays as it was
    if (draw) ctx.render();
  }
  async function loadBans() {
    const r = await api('GET', '/api/admin/bans');
    if (r.status === 200) st.bans = r.j.items || []; else if (r.status) toast(errOf(r), true);
    ctx.render();
  }
  async function act(path, body, okText) {
    if (st.busy) return null; st.busy = true;
    let r = await api('POST', path, body);
    for (let i = 0; i < 2 && r.status === 429; i++) { await new Promise(res => setTimeout(res, 2600)); r = await api('POST', path, body); }       // too fast: the server's per-admin pace, waited out
    st.busy = false;
    if (r.status !== 200) { toast(errOf(r), true); return null; }
    if (okText !== null) toast(okText || L('done'));
    return r;
  }
  function select(hh) { st.sel = hh; st.card = null; st.arm = null; st.plan = []; for (const k of ['renName', 'renWhy', 'banWhy', 'note', 'num:cr', 'num:ec', 'num:lvl', 'num:xp']) resetField(k); loadCard(); }

  /* ---------- INVITÉS ---------- */
  function row(g) {
    const tags = [];
    if (g.online) tags.push(h('i', { class: 'fzadm-tag tg-on', text: L('online') + (g.online.room ? ' · ' + g.online.room : '') }));
    if (g.ban && g.ban.active) tags.push(h('i', { class: 'fzadm-tag tg-ban', text: L('banned') }));
    if (g.mute) tags.push(h('i', { class: 'fzadm-tag tg-off', text: L('muted') }));
    if (g.pend) tags.push(h('i', { class: 'fzadm-tag tg-adm', text: L('waiting', { n: g.pend }) }));
    return h('button', { type: 'button', class: 'fzadm-row' + (g.ban && g.ban.active ? ' is-ban' : ''), 'aria-current': st.sel === g.h ? 'true' : 'false', 'data-fid': 'guests:row:' + short(g.h), onclick: () => select(g.h) },
      h('span', null, h('b', { text: g.name }), h('small', { text: `#${short(g.h)} · ${plat(g.plat)} · ${L('seen', { d: ago(g.last) })} · ${L('matchesN', { n: g.matches })}` })), tags.length ? h('span', { class: 'fzadm-tags' }, ...tags) : null);
  }
  function paneGuests() {
    if (!st.items) load();
    const list = h('div', { class: 'fzadm-list' });
    list.append(h('p', { class: 'fzgs-info', 'data-fid': 'guests:info', text: L('info') }));
    const filters = h('div', { class: 'fzgs-filters', role: 'group' }, ...[['all', 'fAll', st.counts.total], ['online', 'fOnline', st.counts.online], ['recent', 'fRecent', st.counts.recent], ['banned', 'fBanned', st.counts.banned]].map(([f, k, n]) =>
      h('button', { type: 'button', 'aria-pressed': st.f === f ? 'true' : 'false', 'data-fid': 'guests:f:' + f, onclick: () => { st.f = f; load(); } }, L(k), h('i', { text: Number.isFinite(n) ? String(n) : '' }))));
    const q = field('q', 'input', { type: 'search', class: 'fzgs-in', maxlength: '32', placeholder: L('search'), 'aria-label': L('search'), 'data-fid': 'guests:q' }, { enter: () => { st.q = q.value.trim(); load(); } });
    let qT = 0; if (!q._live) { q._live = true; q.addEventListener('input', () => { clearTimeout(qT); qT = setTimeout(() => { st.q = q.value.trim(); load(); }, 350); }); }
    list.append(filters, h('div', { class: 'fzgs-search' }, q, B(L('refresh'), 'guests:refresh', () => load())), h('p', { class: 'fzadm-hint', 'aria-live': 'polite', text: st.items ? L('count', { n: st.total }) : '…' }));
    const ul = h('ul', { class: 'fzadm-results', 'aria-label': L('fAll'), 'data-fid': 'guests:list' });       // scrolls on its own, like the accounts list
    if (st.items && !st.items.length) ul.append(h('li', { class: 'fzadm-hint', text: L('none') }));
    for (const g of st.items || []) ul.append(h('li', null, row(g)));
    list.append(ul);
    const detail = h('div', { class: 'fzadm-detail' }, st.sel && st.card ? cardView(st.card) : h('p', { class: 'fzadm-empty', text: L('pick') }));
    return h('div', { class: 'fzadm-pane' + (st.sel ? ' is-detail' : ''), role: 'tabpanel', 'data-fid': 'guests:pane' }, list, detail);
  }

  function cardView(g) {
    const hh = g.h, c = h('div', { class: 'fzadm-card', 'data-fid': 'guest:card' });
    c.append(B(L('back'), 'guest:back', () => { st.sel = null; st.card = null; ctx.render(); }, 'fzadm-back'));
    const tags = [];
    if (g.online) tags.push(h('i', { class: 'fzadm-tag tg-on', text: L('online') }));
    if (g.ban && g.ban.active) tags.push(h('i', { class: 'fzadm-tag tg-ban', text: L('banned') }));
    if (g.mute) tags.push(h('i', { class: 'fzadm-tag tg-off', text: L('muted') }));
    if (g.forced) tags.push(h('i', { class: 'fzadm-tag tg-adm', text: L('forcedT') }));
    c.append(h('div', { class: 'fzadm-ch' }, h('div', { style: 'min-width:0' }, h('h3', { text: g.name, 'data-fid': 'guest:name' }), h('div', { class: 'fzadm-id' }, h('span', { text: '#' + short(hh) + ' · ' + L('kGuest') }), ...tags))));
    const cell = (k, v, sm) => h('div', null, h('dt', { text: L(k) }), h('dd', null, v, sm ? h('small', { text: sm }) : null));
    c.append(h('dl', null, cell('first', fmt(g.first)), cell('last', fmt(g.last), ago(g.last)), cell('matches', String(g.matches)), cell('device', plat(g.plat)), cell('ipH', g.ip ? g.ip + '…' : '—'),
      cell('ranked', L('notRanked')), g.names && g.names.length ? cell('oldNames', g.names.slice().reverse().join(', ')) : null));
    // where now: watch, EN LIGNE, kick
    const o = g.online, where = h('div', { class: 'fzgs-sec', 'data-fid': 'guest:where' });
    where.append(h('p', { text: o ? (o.room ? L('where', { c: o.room, m: modeName(o.mode), map: mapName(o.map), s: L(o.match ? 'inMatch' : 'inLobby') }) : L('noRoom')) : L('offline') }));
    if (o) where.append(h('div', { class: 'fzadm-acts' },
      o.room && o.match && ctx.watch ? B(L('watch'), 'guest:watch', () => ctx.watch(o.room), 'fzadm-act') : null,
      B(L('openLive'), 'guest:live', () => ctx.open('online'), 'fzadm-act'),
      B(st.arm === 'kick' ? L('sure') : L('kick'), 'guest:kick', arm('kick', null, async () => { const r = await act('/api/admin/guest/kick', { h: hh }); if (r) load(); }), 'fzadm-act' + (st.arm === 'kick' ? ' is-arm' : ''))));
    c.append(where);
    // moderation: chat, pseudo
    const mod = h('div', { class: 'fzgs-sec' }, h('h4', { text: L('modT') }));
    mod.append(h('div', { class: 'fzadm-acts' }, B(L(g.mute ? 'unmute' : 'mute'), 'guest:mute', async () => { const r = await act('/api/admin/guest/mute', { h: hh, on: !g.mute }); if (r) load(); }, 'fzadm-act')));
    if (g.forced) mod.append(h('p', { 'data-fid': 'guest:forced', text: L('renNow', { n: g.forced.name, o: g.forced.old, r: g.forced.reason ? ' — ' + g.forced.reason : '' }) }, ' ', B(L('renClear'), 'guest:rename-clear', async () => { const r = await act('/api/admin/guest/rename', { h: hh, clear: true }); if (r) load(); })));
    const rn = field('renName', 'input', { type: 'text', class: 'fzgs-in', maxlength: '16', placeholder: L('renName'), 'aria-label': L('renName'), 'data-fid': 'guest:rename-name' });
    const rw = field('renWhy', 'input', { type: 'text', class: 'fzgs-in', maxlength: '200', placeholder: L('renWhy'), 'aria-label': L('renWhy'), 'data-fid': 'guest:rename-reason' });
    mod.append(h('p', { text: L('renT') }), h('div', { class: 'fzgs-line' }, rn, rw), h('div', { class: 'fzadm-acts' },
      B(st.arm === 'ren' ? L('sure') : L('renGo'), 'guest:rename', arm('ren', null, async () => { const body = { h: hh }; if (rn.value.trim()) body.name = rn.value.trim(); if (rw.value.trim()) body.reason = rw.value.trim(); const r = await act('/api/admin/guest/rename', body, null); if (r) { toast(L('renNow', { n: r.j.name, o: g.name, r: '' })); resetField('renName'); resetField('renWhy'); load(); } }), 'fzadm-act' + (st.arm === 'ren' ? ' is-arm' : ''))));
    c.append(mod);
    c.append(banSec(g));
    // note
    const nt = field('note', 'textarea', { class: 'fzgs-note', maxlength: '500', rows: '3', placeholder: L('notePh'), 'aria-label': L('noteT'), 'data-fid': 'guest:note' });
    if (!nt._init) { nt._init = true; nt.value = g.note || ''; }
    c.append(h('div', { class: 'fzgs-sec' }, h('h4', { text: L('noteT') }), nt, h('div', { class: 'fzgs-line' }, B(L('noteSave'), 'guest:note-save', async () => { const r = await act('/api/admin/guest/note', { h: hh, note: nt.value }); if (r) load(); }, 'fzadm-act'),
      g.noteAt ? h('small', { class: 'fzadm-hint', text: L('noteBy', { p: g.noteBy || '?', d: fmt(g.noteAt) }) }) : null)));
    c.append(progSec(g));
    return c;
  }
  function durPicker(name) {
    return h('div', { class: 'fzadm-durs', role: 'radiogroup', 'aria-label': L('dur') }, ...DURS.map(d => { const inp = h('input', { type: 'radio', name, value: d, 'data-fid': 'guest:dur:' + d, ...(st.banDur === d ? { checked: true } : null) }); inp.addEventListener('change', () => { if (inp.checked) { st.banDur = d; ctx.render(); } }); return h('label', { class: 'fzadm-dur' }, inp, h('span', { text: L('d' + d) })); }));
  }
  const sharedBox = (checked, onChange, fid) => { const cb = h('input', { type: 'checkbox', 'data-fid': fid, ...(checked ? { checked: true } : null) }); cb.addEventListener('change', () => onChange(cb.checked)); return h('label', { class: 'fzgs-check' }, cb, h('span', { text: L('shared') })); };
  function banSec(g) {
    const hh = g.h, sec = h('div', { class: 'fzgs-sec', 'data-fid': 'guest:ban' }, h('h4', { text: L('banT') }));
    const b = g.ban;
    if (b && b.active) {
      sec.append(h('p', { class: 'fzadm-note is-ban', 'data-fid': 'guest:ban-info' }, h('b', { text: L('banNow', { u: b.until === null ? L('banPerm') : L('banUntil', { d: fmtLong(b.until) }), r: b.reason }) }), h('br'), h('small', { text: L('banBy', { p: b.by || '?', d: fmt(b.at) }) })),
        h('p', { 'data-fid': 'guest:ban-blocks', text: L('blocks', { i: b.ips | 0, s: L(b.shared ? 'yes' : 'no') }) }));
      if (b.held > 0 && !b.shared) sec.append(h('p', { 'data-fid': 'guest:ban-held', text: L('held', { n: b.held }) }), h('p', { class: 'fzgs-warn', text: L('sharedW') }),
        h('div', { class: 'fzadm-acts' }, B(st.arm === 'gshare' ? L('sure') : L('shareGo'), 'guest:ban-share', arm('gshare', null, async () => { const r = await act('/api/admin/bans/shared', { h: hh }); if (r) load(); }), 'fzadm-act is-danger')));
      sec.append(h('div', { class: 'fzadm-acts' }, B(st.arm === 'unban' ? L('sure') : L('unban'), 'guest:unban', arm('unban', null, async () => { const r = await act('/api/admin/guest/unban', { h: hh }); if (r) load(); }), 'fzadm-act' + (st.arm === 'unban' ? ' is-arm' : ''))));
      return sec;
    }
    if (b && !b.active) sec.append(h('p', { text: L('banOld', { d: fmt(b.at) }) + (b.reason ? ' — ' + b.reason : '') }));
    const why = field('banWhy', 'input', { type: 'text', class: 'fzgs-in', maxlength: '200', placeholder: L('reason'), 'aria-label': L('reason'), 'data-fid': 'guest:ban-reason' }, { input: () => { const btn = document.querySelector('[data-fid="guest:ban-go"]'); if (btn) btn.disabled = !(st.banDur && why.value.trim()); } });
    const ok = !!(st.banDur && why.value.trim());
    sec.append(h('p', { text: L('banD') }), h('legend', { text: L('dur') }), durPicker('fzgs-dur'), why, sharedBox(st.shared, v => { st.shared = v; ctx.render(); }, 'guest:ban-shared'));
    if (st.shared) sec.append(h('p', { class: 'fzgs-warn', 'data-fid': 'guest:ban-shared-warn', text: L('sharedW') }));
    sec.append(h('div', { class: 'fzadm-acts' }, B(st.arm === 'ban' ? L('banConfirm') : L('banGo'), 'guest:ban-go', arm('ban', null, async () => {
      if (!st.banDur || !why.value.trim()) return;
      const r = await act('/api/admin/guest/ban', { h: hh, dur: st.banDur, reason: why.value.trim(), ...(st.shared ? { shared: true } : null) }, null);
      if (r) { toast(L('banNow', { u: r.j.ban.until === null ? L('banPerm') : L('banUntil', { d: fmtLong(r.j.ban.until) }), r: r.j.ban.reason }) + ' · ' + L('ipsB', { n: r.j.ips | 0 }) + (r.j.skipped ? ' · ' + L('held', { n: r.j.skipped }) : '')); resetField('banWhy'); st.banDur = null; st.shared = false; load(); }
    }), 'fzadm-act is-danger', ok ? null : { disabled: true })));
    return sec;
  }

  /* ---------- progress edits ---------- */
  const lang = () => (li() ? 'en' : 'fr'), AVD = () => globalThis.FZAvatarData, GXD = () => globalThis.FZGearData, EXD = () => globalThis.FZExclusiveData;
  const notExcl = id => !(EXD() && EXD().isExclusive(id));
  const CATS = [
    { k: 'weapons', field: 'weapons', t: 'cWeapons', list: () => WEAPONS.filter(w => w.price > 0).map(w => ({ id: w.id, name: w.name })) },
    { k: 'outfits', field: 'outfits', t: 'cOutfits', list: () => OUTFITS.filter(o => o.price > 0).map(o => ({ id: o.id, name: o.name })) },
    { k: 'special', field: 'cos.out', t: 'cSpecial', list: () => (Array.isArray(globalThis.FZOutfitSets) ? globalThis.FZOutfitSets.filter(o => notExcl(o.id)).map(o => ({ id: o.id, name: `${o.name} · ${o.colorway || ''}` })) : []) },
    { k: 'fin', field: 'cos.fin', t: 'cFin', list: () => FINISHES.filter(f => notExcl(f.id)).map(f => ({ id: f.id, name: finishName(f, lang()) })) },
    { k: 'gear', field: 'gxOwned', t: 'cGear', list: () => (GXD() ? Object.keys(GXD().ITEMS).filter(id => GXD().isLive(id) && GXD().ITEMS[id].price > 0).map(id => ({ id, name: GXD().nameOf(id, lang()) })) : []) },
    { k: 'att', field: 'attOwned', t: 'cAtt', list: () => Object.keys(ATTACHMENTS).filter(id => attPrice(id) > 0).map(id => ({ id, name: attText(lang(), id) })) },
    { k: 'av', field: 'avOwned', t: 'cAv', list: () => (AVD() ? AVD().LIST.filter(x => x.lock && !x.lock.lv && notExcl(x.id)).map(x => ({ id: x.id, name: AVD().nameOf(x.id, lang()) })) : []) },
  ];
  const itemName = (field, id) => { const c = CATS.find(x => x.field === field); const it = c && c.list().find(x => x.id === id); return it ? it.name : id; };
  const opText = o => {
    if (o.field === 'cr' || o.field === 'ec') return `${L(o.field)} ${o.kind === 'add' ? (o.value > 0 ? '+' : '') + o.value : '= ' + o.value}`;
    if (o.field === 'xp') return o.kind === 'set' ? `${L('lvl')} ${Math.floor(o.value / 1000) + 1} (${o.value} XP)` : `XP ${o.value > 0 ? '+' : ''}${o.value}`;
    const c = CATS.find(x => x.field === o.field), names = (Array.isArray(o.value) ? o.value : [o.value]).map(id => itemName(o.field, id)).join(', ');
    return `${o.kind === 'add' ? '+' : '−'} ${c ? L(c.t) : o.field} : ${names}`;
  };
  function progSec(g) {
    const hh = g.h, sec = h('div', { class: 'fzgs-sec', 'data-fid': 'guest:prog' }, h('h4', { text: L('progT') }), h('p', { text: L('progD') }));
    const planned = op => { st.plan.push(op); ctx.render(); };
    const num = (k, ph) => field('num:' + k, 'input', { type: 'number', class: 'fzgs-in fzgs-num', inputmode: 'numeric', step: '1', placeholder: ph || '0', 'aria-label': L(k), 'data-fid': 'guest:num:' + k });
    const mode = k => { const s = field('mode:' + k, 'select', { class: 'fzgs-in', 'aria-label': L(k), 'data-fid': 'guest:mode:' + k }); if (!s.options.length) s.append(h('option', { value: 'add', text: L('add') }), h('option', { value: 'set', text: L('set') })); return s; };
    for (const k of ['cr', 'ec']) {
      const m = mode(k), n = num(k);
      sec.append(h('div', { class: 'fzgs-line' }, h('b', { text: L(k), style: 'min-width:80px' }), m, n, B(L('prep'), 'guest:prep:' + k, () => { const v = Math.trunc(Number(n.value)); if (!Number.isFinite(v) || n.value === '' || (m.value === 'add' && v === 0) || (m.value === 'set' && v < 0)) { n.focus(); return; } planned({ kind: m.value, field: k, value: v }); resetField('num:' + k); })));
    }
    { const n = num('lvl', '1'), x = num('xp');
      sec.append(h('div', { class: 'fzgs-line' }, h('b', { text: L('lvl'), style: 'min-width:80px' }), n, B(L('prep'), 'guest:prep:lvl', () => { const v = Math.trunc(Number(n.value)); if (!(v >= 1 && v <= 1000)) { n.focus(); return; } planned({ kind: 'set', field: 'xp', value: (v - 1) * 1000 }); resetField('num:lvl'); }),
        h('b', { text: L('xp') + ' +', style: 'min-width:48px;text-align:right' }), x, B(L('prep'), 'guest:prep:xp', () => { const v = Math.trunc(Number(x.value)); if (!Number.isFinite(v) || !v) { x.focus(); return; } planned({ kind: 'add', field: 'xp', value: v }); resetField('num:xp'); }))); }
    { const cs = field('cat', 'select', { class: 'fzgs-in', 'aria-label': L('item'), 'data-fid': 'guest:cat' });
      if (!cs.options.length) { for (const c of CATS) cs.append(h('option', { value: c.k, text: L(c.t) })); cs.addEventListener('change', () => { st.cat = cs.value; ctx.render(); }); }
      const cat = CATS.find(c => c.k === st.cat) || CATS[0], items = cat.list();
      const is = h('select', { class: 'fzgs-in', 'aria-label': L(cat.t), 'data-fid': 'guest:item' }, ...items.map(it => h('option', { value: it.id, text: it.name })));
      sec.append(h('div', { class: 'fzgs-line' }, h('b', { text: L('item'), style: 'min-width:80px' }), cs, is,
        B(L('itemAdd'), 'guest:item-add', () => { if (is.value) planned({ kind: 'add', field: cat.field, value: [is.value] }); }), B(L('itemDel'), 'guest:item-del', () => { if (is.value) planned({ kind: 'del', field: cat.field, value: [is.value] }); }))); }
    if (st.plan.length) {
      sec.append(h('p', { text: L('planned') }), h('ul', { class: 'fzgs-chips', 'data-fid': 'guest:plan' }, ...st.plan.map((o, i) => h('li', null, opText(o), h('button', { type: 'button', 'aria-label': '×', text: '×', onclick: () => { st.plan.splice(i, 1); ctx.render(); } })))));
      sec.append(h('div', { class: 'fzadm-acts' }, B(st.arm === 'send' ? L('sendSure') : L('send', { n: st.plan.length }), 'guest:send', arm('send', null, async () => {
        const r = await act('/api/admin/guest/edit', { h: hh, ops: st.plan.slice(0, 12) }, null);
        if (r) { st.plan = []; toast(r.j.sent ? L('sentNow') : L('sentLater')); load(); }
      }), 'fzadm-act' + (st.arm === 'send' ? ' is-arm' : ''))));
    }
    if (g.edits && g.edits.length) {
      sec.append(h('p', { text: L('hist') }), h('ul', { class: 'fzgs-hist', 'data-fid': 'guest:hist' }, ...g.edits.slice(0, 20).map(e => h('li', { 'data-fid': 'guest:edit:' + e.id },
        h('i', { class: 'fzgs-st ' + (e.st === 'ok' ? 'is-ok' : e.st === 'sent' ? 'is-sent' : 'is-wait'), text: L(e.st === 'ok' ? 'sOk' : e.st === 'sent' ? 'sSent' : 'sWait') }), h('b', { text: opText(e) }),
        h('small', { text: `${fmt(e.at)} · ${e.by || '?'}${e.okAt ? ' · ' + L('sOk') + ' ' + fmt(e.okAt) : ''}` })))));
    }
    return sec;
  }

  /* ---------- BANNIS ---------- */
  function paneBans() {
    if (!st.bans) loadBans();
    const col = h('div', { class: 'fzadm-col', 'data-fid': 'bans:pane' });
    col.append(h('div', { class: 'fzadm-bar' }, h('p', { class: 'fzadm-hint', text: L('bansInfo') }), B(L('refresh'), 'bans:refresh', () => loadBans())));
    if (st.bans && !st.bans.length) col.append(h('p', { class: 'fzadm-empty', text: L('bansNone') }));
    const ul = h('ul', { class: 'fzgs-bans' });
    for (const e of st.bans || []) {
      const key = e.kind === 'account' ? 'a:' + e.id : 'g:' + e.h, yn = v => L(v ? 'yes' : 'no');
      const what = h('div', { class: 'fzgs-what' },
        h('span', { class: e.google ? 'is-yes' : '', text: `${L('google')} : ${yn(e.google)}` }), h('span', { class: e.ips ? 'is-yes' : '', text: L('ipsB', { n: e.ips }) }),
        h('span', { class: 'is-yes', text: `${L('mark')} : ${yn(e.mark)}` }), h('span', { class: e.shared ? 'is-yes' : '', 'data-fid': 'bans:shared:' + short(e.id || e.h), text: `${L('sharedNet')} : ${yn(e.shared)}` }));
      const li2 = h('li', { class: 'fzgs-ban', 'data-fid': 'bans:' + short(e.id || e.h) },
        h('div', null, h('b', { class: 'n', text: e.pseudo }), ' ', h('i', { class: 'fzadm-tag ' + (e.kind === 'account' ? 'tg-adm' : 'tg-off'), text: L(e.kind === 'account' ? 'kAcc' : 'kGuest') })),
        h('p', { class: 'fzadm-note is-ban', text: L('banNow', { u: e.until === null ? L('banPerm') : L('banUntil', { d: fmtLong(e.until) }), r: e.reason }) + ' · ' + L('banBy', { p: e.by || '?', d: fmt(e.at) }) }), what);
      if (e.held > 0 && !e.shared) li2.append(h('p', { class: 'fzadm-hint', 'data-fid': 'bans:held:' + short(e.id || e.h), text: L('held', { n: e.held }) }), h('p', { class: 'fzgs-warn', text: L('sharedW') }));
      li2.append(h('div', { class: 'fzadm-acts' },
        e.held > 0 && !e.shared ? B(st.arm === 'share:' + key ? L('sure') : L('shareGo'), 'bans:share:' + short(e.id || e.h), arm('share:' + key, null, async () => { const r = await act('/api/admin/bans/shared', e.kind === 'account' ? { id: e.id } : { h: e.h }); if (r) loadBans(); }), 'fzadm-act is-danger') : null,
        e.kind === 'guest' ? B(L('openCard'), 'bans:card:' + short(e.h), () => { st.f = 'all'; st.q = ''; resetField('q'); ctx.open('guests'); select(e.h); load(); }, 'fzadm-act') : null,
        B(st.arm === 'unban:' + key ? L('sure') : L('unban'), 'bans:unban:' + short(e.id || e.h), arm('unban:' + key, null, async () => { const r = await act(e.kind === 'account' ? '/api/admin/unban' : '/api/admin/guest/unban', e.kind === 'account' ? { id: e.id } : { h: e.h }); if (r) loadBans(); }), 'fzadm-act' + (st.arm === 'unban:' + key ? ' is-arm' : ''))));
      ul.append(li2);
    }
    col.append(ul);
    return h('div', { class: 'fzadm-pane', role: 'tabpanel' }, col);
  }

  /** admin-ui.js JOURNAL: the words for a guest_* or ban_shared line. */
  function logParts(e) {
    const d = isObj(e.details) ? e.details : {}, a = String(e.action || ''), out = [];
    const k = a === 'ban_shared' ? 'lg_shared' : 'lg_' + a.slice(6);
    if (TX[k]) out.push(L(k));
    if (a === 'guest_rename' && d.to) out.push(`${d.from} → ${d.to}`);
    if (a === 'guest_ban') { out.push(L('d' + d.dur)); out.push(L('ipsB', { n: d.ips | 0 })); if (d.shared) out.push(L('sharedNet')); }
    if (a === 'ban_shared') out.push(L('ipsB', { n: d.ips | 0 }));
    if (a === 'guest_edit' && Array.isArray(d.changes)) out.push(d.changes.slice(0, 4).map(c => (isObj(c) ? opText(c) : '')).join(' ; ') + (d.changes.length > 4 ? ' …' : ''));
    if (d.reason) out.push('« ' + d.reason + ' »');
    return out;
  }
  const onGuest = e => { const hh = e && e.detail; if (typeof hh !== 'string' || !/^[a-f0-9]{24}$/.test(hh)) return; st.f = 'all'; st.q = ''; resetField('q'); ctx.open('guests'); select(hh); load(); };       // EN LIGNE: a guest's name
  window.addEventListener('fz:admin-guest', onGuest);
  return { paneGuests, paneBans, load, loadBans, select, logParts, get selected() { return st.sel; }, destroy() { clearTimeout(refreshT); window.removeEventListener('fz:admin-guest', onGuest); } };
}
