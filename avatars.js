// FRONT ZÉRO — profile pictures, client side: who may wear which picture, the picker (shown inside the account panel), and the small pictures
// next to the names in the lobby. The list and lock rules: avatar-data.js (shared with the server). The drawings: avatar-art.js.
// A player picks ONLY from the game's own set: there is no upload and no address anywhere, and the server refuses any other id.
// Saved in the profile (synced with the account): data.av (the picture worn; none = the default helmet) and data.avOwned (locked pictures obtained:
// bought with Éclats, reached in the season pass, or given by the server). Level pictures need no entry: the level is enough.
// Season pass pictures: once the tier is reached in that season (pass.js save 'frontzero.pass'), the picture is added to avOwned for good.
// Lobby: the room list only carries names, so the pictures of registered players come from GET /api/avatars?p=… (public, cached 5 minutes).
import { avatarSvg, avatarEl } from './avatar-art.js?v=rc10.20';
import * as PS from './pass-season.js?v=rc10.20';
import './avatar-data.js?v=rc10.20';

const AD = globalThis.FZAvatarData;
const LANGS = ['fr', 'en', 'es', 'de', 'pt', 'it'];
const TX = {
  title: ['Photo de profil', 'Profile picture', 'Foto de perfil', 'Profilbild', 'Foto de perfil', 'Immagine del profilo'],
  lead: ['Choisis parmi les images de FRONT ZÉRO. Les autres joueurs la voient dans les salons.', 'Pick one of FRONT ZÉRO’s pictures. Other players see it in the lobbies.', 'Elige una de las imágenes de FRONT ZÉRO. Los demás la ven en las salas.', 'Wähle eines der Bilder von FRONT ZÉRO. Andere sehen es in den Lobbys.', 'Escolhe uma das imagens do FRONT ZÉRO. Os outros veem-na nas salas.', 'Scegli tra le immagini di FRONT ZÉRO. Gli altri la vedono nelle stanze.'],
  equip: ['Équiper', 'Equip', 'Equipar', 'Ausrüsten', 'Equipar', 'Equipaggia'],
  worn: ['Équipée', 'Equipped', 'Equipada', 'Ausgerüstet', 'Equipada', 'Equipaggiata'],
  buy: ['Acheter · {n} É', 'Buy · {n} É', 'Comprar · {n} É', 'Kaufen · {n} É', 'Comprar · {n} É', 'Acquista · {n} É'],
  sure: ['Confirmer : {n} É', 'Confirm: {n} É', 'Confirmar: {n} É', 'Bestätigen: {n} É', 'Confirmar: {n} É', 'Conferma: {n} É'],
  missing: ['Il manque {n} Éclats', '{n} Éclats short', 'Faltan {n} Éclats', 'Es fehlen {n} Éclats', 'Faltam {n} Éclats', 'Mancano {n} Éclats'],
  bought: ['Image débloquée et équipée.', 'Picture unlocked and equipped.', 'Imagen desbloqueada y equipada.', 'Bild freigeschaltet und ausgerüstet.', 'Imagem desbloqueada e equipada.', 'Immagine sbloccata ed equipaggiata.'],
  free: ['Gratuite', 'Free', 'Gratis', 'Kostenlos', 'Grátis', 'Gratis'],
  owned: ['Débloquée', 'Unlocked', 'Desbloqueada', 'Freigeschaltet', 'Desbloqueada', 'Sbloccata'],
  lv: ['Niveau {n}', 'Level {n}', 'Nivel {n}', 'Level {n}', 'Nível {n}', 'Livello {n}'],
  lvShort: ['NIV. {n}', 'LV {n}', 'NV. {n}', 'LV {n}', 'NV. {n}', 'LV {n}'],
  lvNeed: ['Débloquée au niveau {n} (tu es niveau {l}).', 'Unlocked at level {n} (you are level {l}).', 'Se desbloquea en el nivel {n} (tienes el {l}).', 'Ab Level {n} (du bist Level {l}).', 'Desbloqueia no nível {n} (estás no {l}).', 'Si sblocca al livello {n} (sei al {l}).'],
  pass: ['Passe {s} · palier {n}', 'Pass {s} · tier {n}', 'Pase {s} · nivel {n}', 'Pass {s} · Stufe {n}', 'Passe {s} · patamar {n}', 'Pass {s} · livello {n}'],
  passShort: ['PALIER {n}', 'TIER {n}', 'NIVEL {n}', 'STUFE {n}', 'PATAMAR {n}', 'LIV. {n}'],
  passNeed: ['Récompense du passe saisonnier « {s} », palier {n}{o}. Gardée pour toujours une fois atteinte.', 'Season pass “{s}” reward, tier {n}{o}. Yours for good once reached.', 'Recompensa del pase de temporada «{s}», nivel {n}{o}. Tuya para siempre al alcanzarla.', 'Belohnung des Saisonpasses „{s}“, Stufe {n}{o}. Einmal erreicht, für immer deins.', 'Recompensa do passe de temporada «{s}», patamar {n}{o}. Tua para sempre quando alcançada.', 'Ricompensa del pass stagionale «{s}», livello {n}{o}. Tua per sempre una volta raggiunta.'],
  officer: [' (piste officier)', ' (officer track)', ' (pista de oficial)', ' (Offizierspfad)', ' (pista de oficial)', ' (percorso ufficiale)'],
  passOver: ['Cette saison est terminée : l’image n’est plus disponible.', 'This season is over: the picture is no longer available.', 'Esta temporada terminó: la imagen ya no está disponible.', 'Diese Saison ist vorbei: Das Bild gibt es nicht mehr.', 'Esta temporada terminou: a imagem já não está disponível.', 'Questa stagione è finita: l’immagine non è più disponibile.'],
  ecNeed: ['À débloquer une fois pour {n} Éclats, puis gardée sur ton compte.', 'Unlock it once for {n} Éclats; it then stays on your account.', 'Desbloquéala una vez por {n} Éclats; luego se queda en tu cuenta.', 'Einmal für {n} Éclats freischalten, dann bleibt es auf deinem Konto.', 'Desbloqueia uma vez por {n} Éclats; depois fica na tua conta.', 'Sbloccala una volta per {n} Éclats; poi resta sul tuo account.'],
  excl: ['EXCLUSIF', 'EXCLUSIVE', 'EXCLUSIVO', 'EXKLUSIV', 'EXCLUSIVO', 'ESCLUSIVO'],
  'excl.front': ['Exclusif : réservé au top 3 d’une saison du Front vivant. Jamais en vente.', 'Exclusive: only for a living front season’s top 3. Never sold.', 'Exclusivo: solo para el top 3 de una temporada del Frente vivo. Nunca a la venta.', 'Exklusiv: nur für die Top 3 einer Saison der Lebendigen Front. Nie im Verkauf.', 'Exclusivo: só para o top 3 de uma temporada da Frente viva. Nunca à venda.', 'Esclusiva: solo per la top 3 di una stagione del Fronte vivo. Mai in vendita.'],
  'excl.pioneer': ['Exclusif : offert aux premiers soldats de FRONT ZÉRO. Jamais en vente.', 'Exclusive: given to FRONT ZÉRO’s first soldiers. Never sold.', 'Exclusivo: para los primeros soldados de FRONT ZÉRO. Nunca a la venta.', 'Exklusiv: für die ersten Soldaten von FRONT ZÉRO. Nie im Verkauf.', 'Exclusivo: oferecido aos primeiros soldados do FRONT ZÉRO. Nunca à venda.', 'Esclusiva: per i primi soldati di FRONT ZÉRO. Mai in vendita.'],
  locked: ['Verrouillée', 'Locked', 'Bloqueada', 'Gesperrt', 'Bloqueada', 'Bloccata'],
  count: ['{a} / {b} débloquées', '{a} / {b} unlocked', '{a} / {b} desbloqueadas', '{a} / {b} freigeschaltet', '{a} / {b} desbloqueadas', '{a} / {b} sbloccate'],
  pickAria: ['{n} — {s}', '{n} — {s}', '{n} — {s}', '{n} — {s}', '{n} — {s}', '{n} — {s}'],
};
const CSS = `
.fzav{display:block;flex:none}
.fzavp{display:grid;gap:14px}
.fzavp-top{display:flex;align-items:center;gap:16px;padding:12px;border:1px solid rgba(201,185,143,.2);background:rgba(0,0,0,.25)}
.fzavp-big{flex:none;width:96px;height:96px;filter:drop-shadow(0 6px 14px rgba(0,0,0,.45))}
.fzavp-big .fzav{width:96px;height:96px}
.fzavp-info{min-width:0;display:grid;gap:6px;justify-items:start}
.fzavp-info b{font-size:26px;font-weight:800;letter-spacing:.04em;line-height:1.05;color:#f4ecd8}
.fzavp-info p{margin:0;font-size:16px;line-height:1.3;color:#bdb59c}
.fzavp-act{min-height:44px;padding:0 18px;font:inherit;font-size:18px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#181407;background:#e8a628;border:1px solid #e8a628;cursor:pointer}
.fzavp-act:hover,.fzavp-act:focus-visible{background:#ffc041;outline:2px solid #f4ecd8;outline-offset:2px}
.fzavp-act[disabled]{cursor:default;color:#9cc264;background:transparent;border-color:rgba(156,194,100,.5)}
.fzavp-act.is-ec{color:#17140a;background:#f0ae2e}.fzavp-act.is-arm{background:#fff0c2}
.fzavp-act.is-no{color:#a5a18a;background:transparent;border-color:rgba(201,185,143,.3)}
.fzavp-cat h3{margin:0 0 8px;font-size:15px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#a5a18a}
.fzavp-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(68px,1fr));gap:8px}
.fzavp-t{position:relative;display:block;aspect-ratio:1;padding:0;border:2px solid transparent;background:none;cursor:pointer;border-radius:14px;transition:transform .12s,border-color .12s}
.fzavp-t .fzav{width:100%;height:100%}
.fzavp-t:hover,.fzavp-t:focus-visible{transform:translateY(-2px);border-color:rgba(240,174,46,.7);outline:0}
.fzavp-t[aria-pressed="true"]{border-color:#f0ae2e;box-shadow:0 0 0 2px rgba(240,174,46,.25)}
.fzavp-t.is-worn::after{content:"✓";position:absolute;right:-4px;top:-4px;width:20px;height:20px;border-radius:50%;font-size:13px;font-weight:900;line-height:20px;text-align:center;color:#17140a;background:#9cc264}
.fzavp-t.is-locked .fzav{filter:grayscale(.75) brightness(.55)}
.fzavp-t i{position:absolute;left:3px;right:3px;bottom:3px;padding:1px 2px;font-style:normal;font-size:11px;font-weight:800;letter-spacing:.06em;line-height:1.4;text-align:center;white-space:nowrap;overflow:hidden;color:#f4ecd8;background:rgba(10,10,8,.82);border-radius:0 0 10px 10px}
.fzavp-t i.is-ec{color:#ffc24a}.fzavp-t i.is-excl{color:#ff8f6b}.fzavp-t i.is-pass{color:#f2a04a}
.fzavp-note{margin:0;font-size:15px;color:#8d8a76}
@media (max-width:560px){.fzavp-big,.fzavp-big .fzav{width:76px;height:76px}.fzavp-info b{font-size:22px}.fzavp-grid{grid-template-columns:repeat(auto-fill,minmax(60px,1fr));gap:6px}}
@media (prefers-reduced-motion:reduce){.fzavp-t{transition:none}}
.fzav-lob{flex:none;display:block;width:32px;height:32px;margin:-4px 0}
.fzav-lob .fzav{width:32px;height:32px}
`;
let cssDone = false;
function injectCss() { if (cssDone || typeof document === 'undefined') return; cssDone = true; const s = document.createElement('style'); s.id = 'fzav-css'; s.textContent = CSS; document.head.append(s); }
const li = lang => { const i = LANGS.indexOf(lang); return i < 0 ? 1 : i; };
export const text = (k, lang, p) => { const a = TX[k] || [k]; let s = a[li(lang)] ?? a[0]; for (const n in p || {}) s = s.split('{' + n + '}').join(String(p[n])); return s; };
const num = (n, lang) => { try { return Number(n).toLocaleString(lang || 'fr').replace(/[  ]/g, ' '); } catch { return String(n); } };

/* ---------- rules ---------- */
const levelOf = profile => (profile && Number.isFinite(+profile.level) ? +profile.level : AD.levelOfXp(profile && profile.data && profile.data.xp));
const ownedOf = profile => (profile && profile.data && Array.isArray(profile.data.avOwned) ? profile.data.avOwned : []);
/** The picture this profile shows (the default one when none, or when the one saved is not usable any more). */
export function current(profile) { const id = profile && profile.data && profile.data.av; return typeof id === 'string' && AD.usable(id, levelOf(profile), ownedOf(profile)) ? id : AD.DEFAULT; }
/** -> { id, usable, kind: 'free' | 'lv' | 'pass' | 'ec' | 'excl', need, season? } */
export function statusOf(profile, id) {
  const a = AD.byId(id); if (!a) return null;
  const usable = AD.usable(id, levelOf(profile), ownedOf(profile)), l = a.lock;
  if (!l) return { id, usable: true, kind: 'free' };
  if (Number.isInteger(l.lv)) return { id, usable, kind: 'lv', need: l.lv };
  if (l.pass) return { id, usable, kind: 'pass', need: l.tier, prem: !!l.prem, season: l.pass };
  if (Number.isInteger(l.ec)) return { id, usable, kind: 'ec', need: l.ec };
  return { id, usable, kind: 'excl', key: l.excl };
}
const passState = () => { try { const t = Date.now(), s = PS.seasonAt(t); return { s, st: PS.cleanState(localStorage.getItem('frontzero.pass'), s, t), live: PS.seasonPhase(s, t) === 'live' }; } catch { return null; } };
/** Season pass pictures whose tier is reached in their season: added to avOwned (saved, synced). -> ids added */
export function claimPass(profile) {
  const ps = passState(); if (!ps || !profile || !profile.data) return [];
  const own = ownedOf(profile), add = [];
  for (const a of AD.LIST) {
    const l = a.lock; if (!l || !l.pass || l.pass !== ps.st.season || own.includes(a.id)) continue;
    if (PS.tierOf(ps.st.xp | 0, ps.s) >= l.tier && (!l.prem || ps.st.prem)) add.push(a.id);
  }
  if (add.length) { profile.data.avOwned = [...own, ...add]; try { profile.save(); } catch { /* next save */ } }
  return add;
}
const inShop = fn => (typeof navigator !== 'undefined' && navigator.locks && navigator.locks.request ? navigator.locks.request('frontzero-shop', fn) : Promise.resolve().then(fn));
/** Buys an Éclats picture with this device's balance (like the shop), once. -> { ok } | { ok: false, reason, missing? } */
export function buy(profile, id) {
  const st = statusOf(profile, id); if (!st || st.kind !== 'ec') return Promise.resolve({ ok: false, reason: 'not_for_sale' });
  return inShop(() => {
    try { if (typeof profile.sync === 'function') profile.sync(); } catch { /* re-read is a nicety */ }
    const d = profile.data, own = ownedOf(profile);
    if (own.includes(id)) return { ok: true, already: true };
    const have = Math.max(0, Math.floor(+d.ec || 0)); if (have < st.need) return { ok: false, reason: 'missing', missing: st.need - have };
    d.ec = have - st.need; d.avOwned = [...own, id]; d.av = id; profile.save();
    return { ok: true };
  });
}
/** Wears a picture this profile may use. -> true when done */
export function equip(profile, id) {
  if (!profile || !profile.data || !AD.usable(id, levelOf(profile), ownedOf(profile))) return false;
  if (id === AD.DEFAULT) delete profile.data.av; else profile.data.av = id;
  profile.save(); return true;
}

/* ---------- the picker (inside a host element: the account panel) ---------- */
/** deps: { profile, lang, onChange(id), focus? } -> { el, destroy } */
export function picker(deps) {
  injectCss();
  const { profile } = deps, lang = deps.lang || 'fr', T = (k, p) => text(k, lang, p);
  claimPass(profile);
  const mk = (tag, cls, txt, attrs) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined && txt !== null) e.textContent = txt; for (const k in attrs || {}) e.setAttribute(k, attrs[k]); return e; };
  const root = mk('div', 'fzavp', null, { 'data-fid': 'avatar:picker' });
  let sel = current(profile), armed = false, armT = 0, msg = '';
  const badge = st => { if (st.usable && st.kind !== 'free') return null; if (st.kind === 'lv') return [T('lvShort', { n: st.need }), '']; if (st.kind === 'pass') return [T('passShort', { n: st.need }), 'is-pass']; if (st.kind === 'ec') return [`${num(st.need, lang)} É`, 'is-ec']; if (st.kind === 'excl') return [T('excl'), 'is-excl']; return null; };
  const describe = st => {
    if (st.usable) return st.kind === 'free' ? T('free') : T('owned');
    if (st.kind === 'lv') return T('lvNeed', { n: st.need, l: levelOf(profile) });
    if (st.kind === 'pass') { const s = PS.seasonById(st.season); if (s && PS.seasonPhase(s, Date.now()) === 'ended') return T('passOver'); return T('passNeed', { s: s ? PS.pick(s.name, lang) : st.season, n: st.need, o: st.prem ? T('officer') : '' }); }
    if (st.kind === 'ec') return T('ecNeed', { n: num(st.need, lang) });
    return T('excl.' + st.key);
  };
  function draw(focusId) {
    root.textContent = '';
    const st = statusOf(profile, sel), worn = current(profile);
    const top = mk('div', 'fzavp-top'), big = mk('div', 'fzavp-big'); big.append(avatarEl(sel, 96, AD.nameOf(sel, lang)));
    const info = mk('div', 'fzavp-info'); info.append(mk('b', null, AD.nameOf(sel, lang), { 'data-fid': 'avatar:name' }), mk('p', null, msg || describe(st), { 'aria-live': 'polite', 'data-fid': 'avatar:status' }));
    let act;
    if (sel === worn) act = mk('button', 'fzavp-act', T('worn'), { type: 'button', disabled: '', 'data-fid': 'avatar:worn' });
    else if (st.usable) { act = mk('button', 'fzavp-act', T('equip'), { type: 'button', 'data-fid': 'avatar:equip' }); act.addEventListener('click', () => { if (equip(profile, sel)) { msg = ''; if (deps.onChange) deps.onChange(sel); draw('avatar:worn'); } }); }
    else if (st.kind === 'ec') {
      const have = Math.floor(+profile.data.ec || 0), short = st.need - have;
      if (short > 0) act = mk('button', 'fzavp-act is-no', T('missing', { n: num(short, lang) }), { type: 'button', disabled: '', 'data-fid': 'avatar:missing' });
      else {
        act = mk('button', 'fzavp-act is-ec' + (armed ? ' is-arm' : ''), armed ? T('sure', { n: num(st.need, lang) }) : T('buy', { n: num(st.need, lang) }), { type: 'button', 'data-fid': armed ? 'avatar:buy-confirm' : 'avatar:buy' });
        act.addEventListener('click', async () => {
          if (!armed) { armed = true; clearTimeout(armT); armT = setTimeout(() => { armed = false; draw(); }, 4000); draw('avatar:buy-confirm'); return; }
          armed = false; clearTimeout(armT); act.disabled = true;
          const r = await buy(profile, sel);
          msg = r.ok ? T('bought') : r.reason === 'missing' ? T('missing', { n: num(r.missing, lang) }) : '';
          if (r.ok && deps.onChange) deps.onChange(sel);
          draw(r.ok ? 'avatar:worn' : null);
        });
      }
    } else act = mk('button', 'fzavp-act is-no', T('locked'), { type: 'button', disabled: '', 'data-fid': 'avatar:locked' });
    info.append(act); top.append(big, info); root.append(top);
    let n = 0;
    for (const cat of AD.CATS) {
      const items = AD.LIST.filter(a => a.cat === cat.id && !a.hidden); if (!items.length) continue;
      const sec = mk('section', 'fzavp-cat'), grid = mk('div', 'fzavp-grid', null, { role: 'group', 'aria-label': AD.catName(cat.id, lang) });
      sec.append(mk('h3', null, AD.catName(cat.id, lang)), grid);
      for (const a of items) {
        const s2 = statusOf(profile, a.id); if (s2.usable) n++;
        const b = mk('button', 'fzavp-t' + (s2.usable ? '' : ' is-locked') + (a.id === worn ? ' is-worn' : ''), null, { type: 'button', 'aria-pressed': a.id === sel ? 'true' : 'false', 'data-fid': 'avatar:' + a.id, 'aria-label': T('pickAria', { n: AD.nameOf(a.id, lang), s: s2.usable ? (a.id === worn ? T('worn') : T('owned')) : describe(s2) }) });
        b.append(avatarEl(a.id, 64));
        const bd = badge(s2); if (bd) b.append(mk('i', bd[1], bd[0]));
        b.addEventListener('click', () => { sel = a.id; armed = false; msg = ''; draw('avatar:' + a.id); });
        grid.append(b);
      }
      root.append(sec);
    }
    root.insertBefore(mk('p', 'fzavp-note', `${T('count', { a: n, b: AD.LIST.filter(a => !a.hidden).length })} · ${T('lead')}`), root.children[1]);
    if (focusId) { const f = root.querySelector(`[data-fid="${focusId}"]`); if (f) setTimeout(() => { try { f.focus(); } catch { /* focus */ } }, 0); }
  }
  draw(deps.focus ? 'avatar:' + sel : null);
  return { el: root, redraw: () => draw(), destroy: () => clearTimeout(armT) };
}

/* ---------- lobby: a small picture before each player's name ---------- */
const cache = new Map();       // lower-case name -> { av, at }
let pend = new Set(), pendT = 0, inst = null;
function lookup(base) {
  pendT = 0; const names = [...pend].slice(0, 24); pend = new Set([...pend].slice(24)); if (!names.length) return;
  for (const n of names) cache.set(n.toLowerCase(), { av: undefined, at: Date.now() });
  fetch(base + '/api/avatars?p=' + names.map(encodeURIComponent).join(','), { credentials: 'omit', cache: 'no-store' }).then(r => (r.ok ? r.json() : null)).then(j => {
    const got = j && j.av && typeof j.av === 'object' ? j.av : {}, low = {}; for (const k of Object.keys(got)) low[k.toLowerCase()] = got[k];
    for (const n of names) { const k = n.toLowerCase(); cache.set(k, { av: Object.prototype.hasOwnProperty.call(low, k) ? (AD.isAvatar(low[k]) ? low[k] : AD.DEFAULT) : null, at: Date.now() }); }
    if (inst) inst.paint();
  }).catch(() => { for (const n of names) cache.set(n.toLowerCase(), { av: null, at: Date.now() - 240e3 }); });
  if (pend.size) pendT = setTimeout(() => lookup(base), 400);
}
/** deps: { profile, menuRoot, base (account server address), signedIn() } */
export function install(deps) {
  if (inst) return inst;
  injectCss();
  const { profile, menuRoot } = deps, base = deps.base || location.origin;
  const want = name => {
    const k = name.toLowerCase(), c = cache.get(k);
    if (c && (c.av !== undefined || Date.now() - c.at < 5000) && Date.now() - c.at < 300e3) return c.av;
    if (!/^[A-Za-z0-9_-]{3,16}$/.test(name)) return null;       // guests shown as « ~name », bots: no lookup
    pend.add(name); if (!pendT) pendT = setTimeout(() => lookup(base), 250); return c ? c.av : undefined;
  };
  function paint() {
    const root = menuRoot && menuRoot.querySelector('.fzm'); if (!root) return;
    for (const n of root.querySelectorAll('.fzm-player:not(.is-bot) .fzm-player-name')) {
      const row = n.closest('.fzm-player'), name = String(n.textContent || '').trim(), you = row.classList.contains('is-you');
      const preset = n.getAttribute('data-av');       // [en-ligne] a soldier the game added: its picture comes with its row (bot-names.js lookOf; '' = a guest's helmet), no lookup
      const id = preset !== null ? (preset && AD.isAvatar(preset) ? preset : null) : you && deps.signedIn && deps.signedIn() ? current(profile) : you ? AD.DEFAULT : want(name);
      const show = id === null ? AD.DEFAULT : id === undefined ? null : id;
      let ic = n.previousElementSibling && n.previousElementSibling.classList.contains('fzav-lob') ? n.previousElementSibling : null;
      if (!show) { if (ic) ic.remove(); continue; }
      if (ic && ic.dataset.av === show) continue;
      if (!ic) { ic = document.createElement('i'); ic.className = 'fzav-lob'; ic.setAttribute('aria-hidden', 'true'); n.before(ic); }
      ic.dataset.av = show; ic.dataset.guest = id === null ? '1' : ''; ic.innerHTML = avatarSvg(show, 32);
      if (id === null) ic.style.opacity = '.55'; else ic.style.opacity = '';
    }
  }
  let queued = false;
  const mo = new MutationObserver(() => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; try { paint(); } catch (e) { console.warn('[avatar] lobby', e); } }); });
  if (menuRoot) mo.observe(menuRoot, { childList: true, subtree: true });
  try { if (profile && profile.on) profile.on(() => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; try { paint(); } catch { /* next change */ } }); } }); } catch { /* optional */ }
  inst = { paint, stop: () => mo.disconnect() };
  paint();
  return inst;
}
export { avatarSvg, avatarEl };
