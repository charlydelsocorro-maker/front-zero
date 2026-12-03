// FRONT ZÉRO — [mails] ADMIN › MAILS (client, OWNERS only). admin-ui.js loads this file only once GET /api/admin/admins said the account is an
// owner; the server (mail-server.js) refuses anyone else (403), so this public file grants nothing and holds nothing: no address is ever shown here.
// Shows: whether sending is on (and why not), what went out in the last hour / day against the caps, the queue, the addresses kept (how many, how many
// asked for the news, how many bounced, how many existing players were captured since the server started), the settings (never the password),
// the last errors; and two forms: send a preview of any e-mail in any language to a typed address, unsubscribe an address from the news (a player
// who wrote to contact@ or used the mailto unsubscribe link). French only (owner's screen).
const KIND = {
  welcome: 'Bienvenue', order: 'Confirmation de commande', plus_on: 'FRONT+ activé', plus_renew: 'FRONT+ renouvelé', plus_cancel: 'FRONT+ résiliation confirmée',
  plus_end: 'FRONT+ terminé', refund: 'Remboursement effectué', back7: 'Retour (7 jours sans jouer)', back30: 'Retour (30 jours sans jouer)',
  season_new: 'Nouvelle saison du front', season_end: 'Fin de saison dans 48 h',
};
const NEWS = new Set(['back7', 'back30', 'season_new', 'season_end']);
const LANG = { fr: 'Français', en: 'English', es: 'Español', de: 'Deutsch', pt: 'Português', it: 'Italiano' };
const DROP = { refused: 'adresse refusée par le serveur du joueur', expired: 'trop vieux (7 jours)', gave_up: 'abandonnés après 8 essais', no_address: 'plus d’adresse', consent: 'nouvelles refusées entre-temps', account: 'compte supprimé', spacing: 'espacement 7 jours', played: 'a rejoué entre-temps', banned: 'joueur banni', dup: 'déjà envoyé', render: 'erreur de mise en page' };
const CSS = `
#fzadm .fzml{display:grid;gap:12px;align-content:start}
#fzadm .fzml-bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
#fzadm .fzml button{min-height:40px;padding:0 14px;font-size:16px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;border:1px solid rgba(201,185,143,.3);background:none;color:#d8c9a3}
#fzadm .fzml button:hover:not(:disabled),#fzadm .fzml button:focus-visible{border-color:#f0ae2e;color:#f0ae2e;outline:0}
#fzadm .fzml button.is-main{color:#17140a;background:#f0ae2e;border-color:#f0ae2e}
#fzadm .fzml button.is-main:hover:not(:disabled),#fzadm .fzml button.is-main:focus-visible{color:#17140a;background:#ffc24a}
#fzadm .fzml button:disabled{opacity:.45;cursor:default}
#fzadm .fzml-bar .fzadm-hint{margin-left:auto}
#fzadm .fzml-alert{margin:0;padding:10px 12px;font-size:17px;line-height:1.35;border-left:3px solid #f0ae2e;background:rgba(240,174,46,.08);color:#e6d9b4}
#fzadm .fzml-alert.is-red{border-left-color:#e0492f;background:rgba(224,73,47,.12);color:#ffb39f;font-weight:700}
#fzadm .fzml-alert.is-ok{border-left-color:#8fb35a;background:rgba(143,179,90,.08);color:#d6e3bd}
#fzadm .fzml code{font-family:Consolas,"Courier New",monospace;font-size:15px;color:#f4ecd8;overflow-wrap:anywhere}
#fzadm .fzml-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
#fzadm .fzml-sec{display:grid;gap:10px;align-content:start;padding:12px 14px;border:1px solid rgba(201,185,143,.14);background:rgba(255,255,255,.02)}
#fzadm .fzml-sec>h4{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 12px;margin:0;font-size:18px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:#f4ecd8}
#fzadm .fzml-sec>h4 small{font-size:14px;font-weight:600;letter-spacing:.04em;text-transform:none;color:#8d8a76}
#fzadm .fzml-sec p{margin:0;font-size:15px;line-height:1.35;color:#a5a18a}
#fzadm .fzml-kv{display:grid;grid-template-columns:auto 1fr;gap:4px 14px;margin:0;font-size:16px}
#fzadm .fzml-kv dt{color:#8d8a76}
#fzadm .fzml-kv dd{margin:0;color:#f4ecd8;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
#fzadm .fzml-meter{display:grid;gap:4px}
#fzadm .fzml-meter span{display:flex;justify-content:space-between;gap:8px;font-size:15px;color:#a5a18a}
#fzadm .fzml-meter b{color:#f4ecd8;font-variant-numeric:tabular-nums}
#fzadm .fzml-meter i{display:block;height:6px;background:rgba(201,185,143,.14)}
#fzadm .fzml-meter i>u{display:block;height:100%;background:#f0ae2e;text-decoration:none}
#fzadm .fzml-form{display:flex;flex-wrap:wrap;align-items:flex-end;gap:10px 12px}
#fzadm .fzml-form label{display:grid;gap:4px;font-size:13px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#a5a18a}
#fzadm .fzml-form select,#fzadm .fzml-form input{min-height:40px;padding:4px 10px;font:inherit;font-size:17px;color:#f4ecd8;border:1px solid rgba(201,185,143,.3);background:rgba(0,0,0,.35);outline:0}
#fzadm .fzml-form input{width:260px;max-width:100%}
#fzadm .fzml-form select:focus,#fzadm .fzml-form input:focus{border-color:#f0ae2e}
#fzadm .fzml-errs{display:grid;gap:6px;margin:0;padding:0;list-style:none}
#fzadm .fzml-errs li{display:grid;grid-template-columns:auto auto 1fr;gap:4px 12px;font-size:15px;color:#a5a18a}
#fzadm .fzml-errs b{color:#ff8a70;font-variant-numeric:tabular-nums}
@media (max-width:860px){#fzadm .fzml-grid{grid-template-columns:1fr}#fzadm .fzml-errs li{grid-template-columns:1fr}}
@media (max-width:520px){#fzadm .fzml-kv{grid-template-columns:1fr;gap:0}#fzadm .fzml-kv dd{margin:0 0 8px}}
@media (max-width:520px){#fzadm div.fzadm-tabs{gap:3px}#fzadm .fzadm-tabs .fzadm-tab{padding:0 3px}}       /* thirteen tabs with MAILS: still two rows on a phone (wins over the later tab rules) */
`;

export function create(ctx) {
  const { api, toast, h } = ctx;
  const errText = r => (ctx.errText ? ctx.errText(r) : 'Erreur : ' + ((r && r.j && r.j.err) || (r && r.status)));
  const nf = n => (Number.isFinite(n) ? n.toLocaleString('fr-FR') : '—');
  const at = (t, o) => (Number.isFinite(t) && t ? new Date(t).toLocaleString('fr-FR', { timeZone: 'Europe/Paris', ...(o || { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) }) : '—');
  const okMail = s => typeof s === 'string' && s.length <= 254 && /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(s.trim());
  try { if (!document.getElementById('fzml-css')) document.head.append(h('style', { id: 'fzml-css', text: CSS })); } catch { /* cosmetic */ }
  const st = { data: null, busy: false, kind: 'welcome', lang: 'fr', to: '', sending: false, unTo: '', unBusy: false, unMsg: null };
  const B = (text, fid, fn, extra) => h('button', { type: 'button', 'data-fid': fid, text, onclick: fn, ...(extra || null) });
  const open = () => !!document.querySelector('[data-fid="mail:pane"]');

  async function load() {
    if (st.busy) return; st.busy = true;
    const r = await api('GET', '/api/admin/mail'); st.busy = false;
    if (r.status === 200 && r.j && r.j.v === 1) st.data = r.j;
    else if (r.status !== 429) toast(errText(r), true);
    if (open() || !st.data) ctx.render();
  }
  async function sendPreview() {
    const to = st.to.trim();
    if (!okMail(to)) { toast('Adresse e-mail invalide.', true); return; }
    st.sending = true; ctx.render();
    const r = await api('POST', '/api/admin/mail/preview', { kind: st.kind, lang: st.lang, to });
    st.sending = false;
    if (r.status === 200 && r.j && r.j.queued) { toast(`Aperçu « ${KIND[st.kind] || st.kind} » (${LANG[st.lang] || st.lang}) en file : il part dans quelques secondes.`); load(); }
    else if (r.j && r.j.err === 'too_many_previews') toast('Déjà 20 aperçus cette heure-ci : réessaie plus tard.', true);
    else if (r.j && r.j.err === 'mail_off') toast('L’envoi est coupé sur ce serveur : aucun aperçu ne peut partir.', true);
    else toast(errText(r), true);
    ctx.render();
  }
  async function unsub() {
    const email = st.unTo.trim();
    if (!okMail(email)) { toast('Adresse e-mail invalide.', true); return; }
    st.unBusy = true; st.unMsg = null; ctx.render();
    const r = await api('POST', '/api/admin/mail/unsub', { email });
    st.unBusy = false;
    if (r.status === 200 && r.j) {
      st.unMsg = !r.j.found ? 'Aucun compte n’a cette adresse : rien à faire (elle n’est pas gardée).' : r.j.done ? 'Fait : cette adresse ne recevra plus les nouvelles du front. Les e-mails de compte et d’achat continuent.' : 'Cette adresse n’était pas inscrite aux nouvelles : rien à changer.';
      if (r.j.done) { st.unTo = ''; load(); }
    } else toast(errText(r), true);
    ctx.render();
  }

  function meter(label, n, max) {
    const p = max > 0 ? Math.min(100, Math.round((n / max) * 100)) : 0;
    return h('div', { class: 'fzml-meter' }, h('span', null, label, h('b', { text: `${nf(n)} / ${nf(max)}` })), h('i', { 'aria-hidden': 'true' }, h('u', { style: `width:${p}%` })));
  }
  const kv = rows => h('dl', { class: 'fzml-kv' }, ...rows.filter(Boolean).map(([k, v]) => [h('dt', { text: k }), h('dd', { text: v })]));

  function pane() {
    if (!st.data && !st.busy) load();
    const col = h('div', { class: 'fzadm-col fzml', 'data-fid': 'mail:pane' });
    const d = st.data;
    col.append(h('div', { class: 'fzml-bar' },
      B('Actualiser', 'mail:refresh', () => load()),
      h('span', { class: 'fzadm-hint', 'data-fid': 'mail:at', text: d ? `à jour à ${at(d.now, { hour: '2-digit', minute: '2-digit' })} (heure de Paris)` : 'Chargement…' })));
    if (!d) return h('div', { class: 'fzadm-pane', role: 'tabpanel' }, col);

    if (!d.on) col.append(h('p', { class: 'fzml-alert is-red', 'data-fid': 'mail:off' }, 'Envoi coupé sur ce serveur (', h('code', { text: d.why || '?' }), '). Aucune adresse n’est gardée tant que l’envoi est coupé. Pour l’allumer : ajoute ', h('code', { text: 'FZ_MAIL_PASS' }), ' (le mot de passe de contact@frontzero.io) dans les réglages Render, puis redémarre.'));
    else if (d.paused) col.append(h('p', { class: 'fzml-alert is-red', 'data-fid': 'mail:paused' }, `Envoi en pause jusqu’à ${at(d.paused, { hour: '2-digit', minute: '2-digit' })} : le serveur mail a refusé l’identifiant ou le mot de passe. Vérifie `, h('code', { text: 'FZ_MAIL_USER' }), ' et ', h('code', { text: 'FZ_MAIL_PASS' }), ' sur Render.'));
    else col.append(h('p', { class: 'fzml-alert is-ok', 'data-fid': 'mail:on', text: `Envoi actif${d.quiet ? ' · heures calmes (21 h – 9 h) : les nouvelles attendent le matin, les e-mails de compte et d’achat partent' : ''}.` }));

    const q = d.queue || {}, c = d.contacts || {}, s = d.stats || {};
    const kinds = Object.entries(q.kinds || {}).map(([k, n]) => `${KIND[k] || k} : ${n}`).join(' · ');
    const sentKinds = Object.entries(s.sent || {}).map(([k, n]) => `${KIND[k] || k} : ${nf(n)}`).join(' · ');
    const drops = Object.entries(s.dropped || {}).map(([k, n]) => `${DROP[k] || k} : ${nf(n)}`).join(' · ');
    col.append(h('div', { class: 'fzml-grid' },
      h('section', { class: 'fzml-sec', 'data-fid': 'mail:send' }, h('h4', null, 'Envoi', h('small', { text: 'plafonds du fournisseur' })),
        meter('Dernière heure', d.sent && d.sent.hour, d.cfg && d.cfg.maxHour), meter('Dernières 24 h', d.sent && d.sent.day, d.cfg && d.cfg.maxDay),
        kv([['En file (compte, achats)', nf(q.service)], ['En file (nouvelles)', nf(q.news)], ['Prêts à partir', nf(q.due)], ['En nouvel essai', nf(q.retrying)], kinds ? ['Détail', kinds] : null]),
        h('p', { text: 'Les nouvelles ne prennent jamais plus de 75 % du plafond horaire ni 80 % du plafond du jour : les e-mails de compte et d’achat passent toujours en premier.' })),
      h('section', { class: 'fzml-sec', 'data-fid': 'mail:contacts' }, h('h4', null, 'Adresses', h('small', { text: 'chiffrées sur le disque, jamais affichées ici' })),
        kv([['Comptes suivis', nf(c.total)], ['Avec une adresse', nf(c.withAddress)], ['Inscrits aux nouvelles', nf(c.news)], ['Adresses refusées (rebonds)', nf(c.bounced)], ['Joueurs existants captés depuis le démarrage', nf(c.capturedSinceStart)]]),
        h('p', { text: 'Les joueurs déjà inscrits avant les e-mails donnent leur adresse à leur prochaine connexion Google (ou avec le bouton « Ajouter mon adresse Google » de leur compte).' })),
      h('section', { class: 'fzml-sec', 'data-fid': 'mail:stats' }, h('h4', null, 'Bilan', h('small', { text: 'depuis la création de la file' })),
        kv([['Envoyés', sentKinds || '0'], ['Échecs temporaires', nf(s.failed || 0)], ['Abandonnés', drops || '0'], ['Sans adresse (achat sans e-mail)', nf(s.noAddress || 0)]])),
      h('section', { class: 'fzml-sec', 'data-fid': 'mail:cfg' }, h('h4', null, 'Réglages', h('small', { text: 'lus au démarrage · le mot de passe n’est jamais affiché' })),
        kv([['Fournisseur', `${d.cfg.provider} · ${d.cfg.host}:${d.cfg.port}${d.cfg.tls ? ' (TLS)' : ' (sans TLS, test local)'}`], ['Identifiant', d.cfg.user], ['Expéditeur', d.cfg.from], ['Plafonds', `${nf(d.cfg.maxHour)} par heure · ${nf(d.cfg.maxDay)} par jour`], ['Liens de désinscription', d.cfg.server + '/mail/desinscription'], ['Clé de chiffrement', d.cfg.key]]))));

    // preview
    const kindSel = h('select', { 'data-fid': 'mail:kind', onchange: e => { st.kind = e.target.value; } }, ...(d.kinds || Object.keys(KIND)).map(k => h('option', { value: k, selected: k === st.kind || null, text: (KIND[k] || k) + (NEWS.has(k) ? ' · nouvelles' : '') })));
    const langSel = h('select', { 'data-fid': 'mail:lang', onchange: e => { st.lang = e.target.value; } }, ...(d.langs || Object.keys(LANG)).map(l => h('option', { value: l, selected: l === st.lang || null, text: LANG[l] || l })));
    const toIn = h('input', { type: 'email', 'data-fid': 'mail:to', autocomplete: 'email', placeholder: 'ton.adresse@exemple.fr', value: st.to, oninput: e => { st.to = e.target.value; }, onkeydown: e => { if (e.key === 'Enter') sendPreview(); } });
    col.append(h('section', { class: 'fzml-sec', 'data-fid': 'mail:preview' }, h('h4', null, 'Envoyer un aperçu', h('small', { text: '20 par heure · objet préfixé « [Aperçu] » · chiffres d’exemple, front réel pour les nouvelles' })),
      h('div', { class: 'fzml-form' }, h('label', null, 'E-mail', kindSel), h('label', null, 'Langue', langSel), h('label', null, 'À', toIn),
        B(st.sending ? 'Envoi…' : 'Envoyer l’aperçu', 'mail:send-preview', () => sendPreview(), { class: 'is-main', disabled: !d.on || st.sending || null })),
      h('p', { text: 'L’adresse tapée sert à cet envoi seulement : elle n’est pas gardée après le départ de l’aperçu. Le lien de désinscription d’un aperçu ne fait rien.' })));

    // unsubscribe by address
    const unIn = h('input', { type: 'email', 'data-fid': 'mail:unsub-to', autocomplete: 'off', placeholder: 'adresse du joueur', value: st.unTo, oninput: e => { st.unTo = e.target.value; }, onkeydown: e => { if (e.key === 'Enter') unsub(); } });
    col.append(h('section', { class: 'fzml-sec', 'data-fid': 'mail:unsub' }, h('h4', null, 'Désinscrire une adresse des nouvelles', h('small', { text: 'pour un joueur qui l’a demandé par e-mail' })),
      h('div', { class: 'fzml-form' }, h('label', null, 'Adresse', unIn), B(st.unBusy ? '…' : 'Désinscrire', 'mail:unsub-go', () => unsub(), { disabled: st.unBusy || null })),
      st.unMsg ? h('p', { class: 'fzml-alert', 'data-fid': 'mail:unsub-msg', text: st.unMsg }) : null,
      h('p', { text: 'Les liens « se désinscrire » des e-mails de nouvelles envoyés par messagerie (mailto) arrivent dans la boîte contact@frontzero.io : désinscris ces adresses ici.' })));

    // errors
    const errs = Array.isArray(d.errs) ? d.errs : [];
    col.append(h('section', { class: 'fzml-sec', 'data-fid': 'mail:errs' }, h('h4', null, 'Dernières erreurs', h('small', { text: errs.length ? `${errs.length} (les 20 dernières, sans adresse)` : 'aucune' })),
      errs.length ? h('ul', { class: 'fzml-errs' }, ...errs.map(e => h('li', null, h('span', { text: at(e.t) }), h('b', { text: `${KIND[e.kind] || e.kind || '—'}${e.code ? ' · ' + e.code : ''}` }), h('span', { text: e.msg || '' })))) : h('p', { text: 'Rien à signaler.' })));
    return h('div', { class: 'fzadm-pane', role: 'tabpanel' }, col);
  }
  return { pane, load, destroy() { /* nothing running */ } };
}
