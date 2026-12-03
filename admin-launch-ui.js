// FRONT ZÉRO — [reset-lancement] Admin › Front: « Remise à zéro pour le lancement » (client side of front-launch.js; loaded by admin-front-ui.js).
// Owners only (the server checks it: 403 owner_only for anyone else). Two steps: « Préparer la remise à zéro… » opens what will be reset and
// what is kept, with the live counts from GET /api/admin/front/launch; then the owner types LANCEMENT and confirms. The request id is made when
// the confirmation opens and sent again unchanged if the owner retries (the server never resets twice for one id).

const TX = {
  lTitle: ['Lancement du jeu', 'Game launch'],
  lSub: ['Remise à zéro du classement', 'Ranking reset'],
  lWhen: ['À faire une seule fois, le jour du vrai lancement (le jour où les paiements ouvrent) : les points des tests disparaissent et la saison 1 officielle commence.', 'Once, on the real launch day (the day payments open): the test points go and the official season 1 starts.'],
  lOpen: ['Préparer la remise à zéro…', 'Prepare the reset…'],
  lRedo: ['Refaire une remise à zéro…', 'Reset again…'],
  lOwners: ['Réservé aux propriétaires du jeu.', 'Owners only.'],
  lDoneAt: ['Remise à zéro faite le {d} par {p} · sauvegarde {dir}', 'Reset done on {d} by {p} · backup {dir}'],
  lLoading: ['Calcul de ce qui sera remis à zéro…', 'Working out what will be reset…'],
  lResetH: ['Ce qui est remis à zéro', 'What is reset'],
  lSeason: ['La saison du front : une nouvelle saison 1 commence au moment du clic et finit le {end}, puis une saison tous les {len} jours.', 'The front season: a new season 1 starts at the click and ends {end}, then a season every {len} days.'],
  lTerr: ['Les 13 territoires reprennent leur place de départ (5 par camp, 3 neutres au centre) ; {n} territoire(s) ont changé de camp pendant les tests.', 'The 13 territories go back to the start (5 per side, 3 neutral); {n} changed hands during the tests.'],
  lPts: ['Les points de saison : {ids} identité(s) avec des points, dont {ranked} compte(s) classé(s), repartent de 0.', 'Season points: {ids} identities with points, {ranked} ranked account(s), back to 0.'],
  lRank: ['Le classement, le tableau d’honneur ({fame} saison(s)) et l’historique des saisons de test ({hist}).', 'The ranking, the hall of fame ({fame} season(s)) and the test seasons\' history ({hist}).'],
  lPend: ['Les podiums de test pas encore distribués ({n}) sont annulés.', 'Test podiums not given yet ({n}) are cancelled.'],
  lRw: ['Les camouflages de camp gagnés pendant les tests ne sont plus proposés ({n} identité(s)).', 'Side camos won during the tests are no longer offered ({n}).'],
  lKeepH: ['Ce qui est gardé', 'What is kept'],
  lKeepRx: ['Les exclusions du classement ({n}) et les bannissements.', 'Ranking exclusions ({n}) and bans.'],
  lKeepIds: ['Les identités de front, leur camp et leur lien aux comptes ({n} compte(s) lié(s)).', 'Front identities, their side and their account links ({n}).'],
  lKeepAcc: ['Tout ce qui est sur les comptes : niveaux, crédits, Éclats, armes, tenues, camouflages, titres et objets déjà donnés.', 'Everything on the accounts: levels, credits, Éclats, weapons, outfits, camos, titles and items already given.'],
  lMatches: ['Les parties en cours au moment du clic ne rapportent aucun point à la nouvelle saison.', 'Matches running at the click give no point to the new season.'],
  lBackup: ['Avant tout, une sauvegarde complète du front et du tableau d’honneur est écrite dans le dossier de données (backup-prelancement-<date>) ; elle n’est jamais écrasée. Le fichier LISEZMOI.txt qu’elle contient explique comment revenir en arrière.', 'First, a full backup of the front and the hall of fame is written to the data folder (backup-prelancement-<date>), never overwritten; its LISEZMOI.txt says how to go back.'],
  lItems: ['Retirer aussi les objets exclusifs gagnés pendant les saisons de test', 'Also take back the exclusive items won in the test seasons'],
  lItemsSub: ['{n} objet(s) sur {a} compte(s) : tenue, camouflage, titres, photo Laurier. Les Éclats déjà donnés restent. Sans cette case, rien ne change sur les comptes.', '{n} item(s) on {a} account(s): outfit, camo, titles, Laurel picture. Éclats already given stay. Unticked, nothing changes on the accounts.'],
  lNoItems: ['Aucun objet exclusif n’a été donné par le front pendant les tests : rien à retirer des comptes.', 'The front gave no exclusive item during the tests: nothing to take back.'],
  lAgain: ['Déjà fait le {d} par {p}. Recommencer efface aussi les points gagnés depuis.', 'Already done on {d} by {p}. Doing it again also wipes the points won since.'],
  lBusy: ['Des récompenses de fin de saison sont en cours de distribution : réessaie dans une minute.', 'Season rewards are being given: try again in a minute.'],
  lWord: ['Pour confirmer, tape {w}', 'To confirm, type {w}'],
  lCancel: ['Annuler', 'Cancel'],
  lGo: ['Remettre à zéro maintenant', 'Reset now'],
  lGoing: ['Sauvegarde et remise à zéro…', 'Backing up and resetting…'],
  lDone: ['Saison 1 lancée. Sauvegarde : {d}', 'Season 1 started. Backup: {d}'],
  lErrWord: ['Mot de confirmation incorrect.', 'Wrong confirmation word.'],
  lErrBackup: ['Sauvegarde impossible : rien n’a été changé.', 'Backup failed: nothing changed.'],
  lErrBusyReset: ['Une remise à zéro est déjà en cours.', 'A reset is already running.'],
  lEnd24: ['{d} à 24 h (heure de Paris)', '{d} at midnight (Paris time)'],
};
const CSS = `
#fzadm .fzadm-lch{display:grid;gap:10px;padding:12px 14px;border:1px solid rgba(224,73,47,.35);border-left:4px solid #e0492f;background:rgba(224,73,47,.05);overflow-wrap:anywhere}
#fzadm .fzadm-lch-head{display:flex;align-items:baseline;flex-wrap:wrap;gap:4px 12px}
#fzadm .fzadm-lch-head b{font-size:20px;letter-spacing:.08em;text-transform:uppercase;color:#ffb39f}
#fzadm .fzadm-lch-head small{font-size:15px;color:#d8c9a3}
#fzadm .fzadm-lch h4{margin:4px 0 0;font-size:15px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#f0ae2e}
#fzadm .fzadm-lch ul{display:grid;gap:4px;margin:0;padding-left:20px;font-size:16px;line-height:1.35;color:#e6d9b4}
#fzadm .fzadm-lch ul.is-keep li::marker{color:#8fb35a}#fzadm .fzadm-lch ul.is-reset li::marker{color:#e0492f}
#fzadm .fzadm-lch .fzadm-total small+small{margin-top:4px;color:#a5a18a}
#fzadm .fzadm-lch label.fzadm-lch-w{font-size:16px;font-weight:700;color:#f4ecd8}
#fzadm .fzadm-lch input[type=text]{width:100%;max-width:340px;min-height:44px;padding:0 12px;font:inherit;font-size:20px;font-weight:800;letter-spacing:.14em;color:#f4ecd8;background:#0d0e0b;border:1px solid rgba(224,73,47,.55)}
#fzadm .fzadm-lch input[type=text]:focus-visible{outline:2px solid #f0ae2e;outline-offset:1px}
#fzadm .fzadm-lch .fzadm-act.is-danger:disabled{opacity:.45;background:#5a2418;cursor:not-allowed}
`;

/** deps: { api, toast, h, render, fmt, nf, errText, st (admin-ui state: owner), reload (the FRONT tab's load), lang() } */
export function create(deps) {
  const { api, toast, h, render, nf, errText, st } = deps;
  try { if (!document.getElementById('fzadm-launch-css')) { const s = document.createElement('style'); s.id = 'fzadm-launch-css'; s.textContent = CSS; document.head.append(s); } } catch { /* cosmetic */ }
  const li = () => (deps.lang && deps.lang() === 'en' ? 1 : 0);
  const L = (k, p) => { const row = TX[k]; let s = row ? row[li()] || row[0] : k; if (p) s = s.replace(/\{(\w+)\}/g, (m, x) => (x in p ? String(p[x]) : m)); return s; };
  const fmt = t => (deps.fmt ? deps.fmt(t) : new Date(t).toLocaleString());
  const EX = () => globalThis.FZExclusiveData || null;
  /** A season end: « samedi 9 janvier 2027 à 24 h (heure de Paris) » when it is a Paris midnight. */
  const endText = t => {
    try {
      const o = { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }, hm = new Date(t).toLocaleTimeString('fr-FR', o);
      if (hm === '00:00') return L('lEnd24', { d: new Date(t - 1).toLocaleDateString(li() ? 'en-GB' : 'fr-FR', { timeZone: 'Europe/Paris', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) });
    } catch { /* no time zones */ }
    return fmt(t);
  };
  const newRid = () => { try { return crypto.randomUUID().replace(/-/g, ''); } catch { const a = new Uint8Array(16); crypto.getRandomValues(a); return [...a].map(x => x.toString(16).padStart(2, '0')).join(''); } };
  let open = false, pv = null, pvErr = null, word = '', items = false, busy = false, rid = null;
  const WORD = () => (pv && pv.word) || 'LANCEMENT';
  const wordOk = () => word.trim().toUpperCase() === WORD();

  async function preview() {
    const r = await api('GET', '/api/admin/front/launch');
    if (r.status === 200 && r.j) { pv = r.j; pvErr = null; } else { pv = null; pvErr = errText(r); }
    render();
  }
  function errOf(r) {
    const e = r && r.j && r.j.err;
    if (e === 'word') return L('lErrWord');
    if (e === 'backup_failed') return L('lErrBackup');
    if (e === 'busy') return r.j.why === 'reset' ? L('lErrBusyReset') : L('lBusy');
    return errText(r);
  }
  async function go() {
    if (busy || !wordOk() || !rid) return;
    busy = true; render();
    const r = await api('POST', '/api/admin/front/launch', { rid, word: word.trim(), ...(items ? { items: true } : null) });
    busy = false;
    if (r.status === 200 && r.j && r.j.ok) {
      open = false; pv = null; word = ''; items = false; rid = null;
      toast(L('lDone', { d: r.j.backup || '—' }));
      if (deps.reload) deps.reload(); else render();
      return;
    }
    toast(errOf(r), true);
    if (r.status === 400 && r.j && r.j.err === 'word') word = '';
    render();
  }
  function doneLine(d) { return d ? h('p', { class: 'fzadm-note is-on', 'data-fid': 'admin:front:launch:done', text: L('lDoneAt', { d: fmt(d.at), p: d.by || '?', dir: d.dir || '—' }) }) : null; }

  /** The block of the FRONT tab. data: GET /api/admin/front (data.launch: the last reset, or null). */
  function block(data) {
    const owner = pv ? !!pv.owner : !!st.owner;
    const box = h('section', { class: 'fzadm-lch' + (open ? ' is-open' : ''), 'data-fid': 'admin:front:launch', 'aria-label': L('lTitle') });
    box.append(h('div', { class: 'fzadm-lch-head' }, h('b', { text: L('lTitle') }), h('small', { text: L('lSub') })));
    if (!open) {
      box.append(h('p', { class: 'fzadm-hint', text: L('lWhen') }));
      const d = doneLine(data && data.launch); if (d) box.append(d);
      box.append(owner ? h('div', { class: 'fzadm-bar' }, h('button', { type: 'button', class: d ? 'fzadm-act' : 'fzadm-act is-danger', 'data-fid': 'admin:front:launch:open', text: L(d ? 'lRedo' : 'lOpen'),       // once done: a plain button
        onclick: () => { open = true; rid = rid || newRid(); word = ''; items = false; pv = null; pvErr = null; render(); preview(); } })) : h('p', { class: 'fzadm-hint', 'data-fid': 'admin:front:launch:owners', text: L('lOwners') }));
      return box;
    }
    if (pvErr) { box.append(h('p', { class: 'fzadm-note is-ban', text: pvErr }), h('div', { class: 'fzadm-acts' }, h('button', { type: 'button', class: 'fzadm-act', 'data-fid': 'admin:front:launch:cancel', text: L('lCancel'), onclick: () => { open = false; render(); } }))); return box; }
    if (!pv) { box.append(h('p', { class: 'fzadm-hint', text: L('lLoading') })); return box; }
    const c = pv.counts || {}, nx = pv.next || {}, g = pv.grants || { items: 0, accounts: 0, list: [] };
    box.append(h('h4', { text: L('lResetH') }), h('ul', { class: 'is-reset', 'data-fid': 'admin:front:launch:reset' },
      h('li', { text: L('lSeason', { end: endText(nx.end), len: nx.len || 20 }) }),
      h('li', { text: L('lTerr', { n: nf(c.moved | 0) }) }),
      h('li', { text: L('lPts', { ids: nf(c.ids | 0), ranked: nf(c.ranked | 0) }) }),
      h('li', { text: L('lRank', { fame: nf(c.fame | 0), hist: nf(c.hist | 0) }) }),
      c.pending ? h('li', { text: L('lPend', { n: nf(c.pending) }) }) : null,
      c.rw ? h('li', { text: L('lRw', { n: nf(c.rw) }) }) : null));
    box.append(h('h4', { text: L('lKeepH') }), h('ul', { class: 'is-keep', 'data-fid': 'admin:front:launch:keep' },
      h('li', { text: L('lKeepRx', { n: nf(c.rx | 0) }) }), h('li', { text: L('lKeepIds', { n: nf(c.linked | 0) }) }), h('li', { text: L('lKeepAcc') })));
    box.append(h('p', { class: 'fzadm-note', text: L('lMatches') }), h('p', { class: 'fzadm-note', 'data-fid': 'admin:front:launch:backup', text: L('lBackup') }));
    if (g.items > 0) {
      const X = EX(), name = id => (X ? X.itemName(id, li() ? 'en' : 'fr') : id);
      const place = i => `S${i.s}${i.r ? ' · ' + (li() ? '#' + i.r : i.r === 1 ? '1er' : i.r + 'e') : ''}`;
      const who = (g.list || []).map(x => `${x.p} (${[...new Set(x.items.filter(i => i.s).map(place))].join(', ')}) : ${x.items.map(i => name(i.id)).join(', ')}`).join(' — ');
      const cb = h('input', { type: 'checkbox', 'data-fid': 'admin:front:launch:items', checked: items || null, onchange: e => { items = !!e.target.checked; } });
      box.append(h('label', { class: 'fzadm-total' }, cb, h('span', null, h('b', { text: L('lItems') }), h('small', { text: L('lItemsSub', { n: nf(g.items), a: nf(g.accounts) }) }), who ? h('small', { 'data-fid': 'admin:front:launch:who', text: who }) : null)));
    } else box.append(h('p', { class: 'fzadm-hint', 'data-fid': 'admin:front:launch:noitems', text: L('lNoItems') }));
    if (pv.done) box.append(h('p', { class: 'fzadm-note is-ban', 'data-fid': 'admin:front:launch:again', text: L('lAgain', { d: fmt(pv.done.at), p: pv.done.by || '?' }) }));
    if (pv.busy) box.append(h('p', { class: 'fzadm-note is-ban', text: L('lBusy') }));
    if (!owner) { box.append(h('p', { class: 'fzadm-note is-ban', 'data-fid': 'admin:front:launch:owners', text: L('lOwners') }), h('div', { class: 'fzadm-acts' }, h('button', { type: 'button', class: 'fzadm-act', 'data-fid': 'admin:front:launch:cancel', text: L('lCancel'), onclick: () => { open = false; render(); } }))); return box; }
    const inId = 'fzadm-lch-word';
    const goBtn = h('button', { type: 'button', class: 'fzadm-act is-danger', 'data-fid': 'admin:front:launch:go', disabled: busy || !wordOk() || null, text: busy ? L('lGoing') : L('lGo'), onclick: () => go() });
    const input = h('input', { type: 'text', id: inId, 'data-fid': 'admin:front:launch:word', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', maxlength: '20', placeholder: WORD(), value: word, disabled: busy || null,
      oninput: e => { word = e.target.value; goBtn.disabled = busy || !wordOk(); }, onkeydown: e => { if (e.key === 'Enter' && wordOk()) { e.preventDefault(); go(); } } });
    input.value = word;
    box.append(h('label', { class: 'fzadm-lch-w', for: inId, text: L('lWord', { w: WORD() }) }), input,
      h('div', { class: 'fzadm-acts' }, h('button', { type: 'button', class: 'fzadm-act', 'data-fid': 'admin:front:launch:cancel', disabled: busy || null, text: L('lCancel'), onclick: () => { open = false; word = ''; items = false; render(); } }), goBtn));
    return box;
  }
  return { block, TX };
}
