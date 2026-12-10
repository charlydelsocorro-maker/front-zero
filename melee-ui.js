// FRONT ZÉRO — the knife's look in ARSENAL: the base Lame K-1 and every melee cosmetic the player owns, one click to wear it (melee-skins.js).
// A look only: the weapon stays the knife. Built by menu.js on the knife's card; any failure leaves the card as it was.
import { MELEE_SKINS, meleeName, meleeModel } from './melee-skins.js?v=rc10.18';
import { rarityOf } from './cosmetics.js?v=rc10.18';

const TXT = {
  look: ['Apparence', 'Look', 'Aspecto', 'Aussehen', 'Visual', 'Aspetto'],
  base: ['Lame K-1 (de base)', 'Lame K-1 (base)', 'Lame K-1 (base)', 'Lame K-1 (Standard)', 'Lame K-1 (base)', 'Lame K-1 (base)'],
  none: ['Aucune autre lame : la boutique en propose (onglet Mêlée).', 'No other blade yet: the shop has some (Melee tab).', 'Ninguna otra hoja: la tienda tiene (pestaña Cuerpo a cuerpo).', 'Noch keine andere Klinge: der Shop hat welche (Reiter Nahkampf).', 'Nenhuma outra lâmina: a loja tem (separador Corpo a corpo).', 'Nessun’altra lama: il negozio ne ha (scheda Corpo a corpo).'],
  same: ['Même dégâts, même vitesse : seule l’apparence change.', 'Same damage, same speed: only the look changes.', 'Mismo daño, misma velocidad: solo cambia el aspecto.', 'Gleicher Schaden, gleiches Tempo: nur das Aussehen ändert sich.', 'Mesmo dano, mesma velocidade: só muda o visual.', 'Stessi danni, stessa velocità: cambia solo l’aspetto.'],
};
const L6 = ['fr', 'en', 'es', 'de', 'pt', 'it'], tx = (k, lang) => TXT[k][Math.max(0, L6.indexOf(lang))] || TXT[k][0];
const hex = c => '#' + (c >>> 0).toString(16).padStart(6, '0').slice(-6);
let css = false;
function style() {
  if (css || typeof document === 'undefined') return; css = true;
  const s = document.createElement('style'); s.textContent = `
.fzml{margin:.5rem 0 0;display:flex;flex-direction:column;gap:.35rem}
.fzml-h{font-size:.78rem;letter-spacing:.06em;text-transform:uppercase;opacity:.8}
.fzml-row{display:flex;gap:.35rem;overflow-x:auto;padding-bottom:.2rem;scrollbar-width:thin}
.fzml-c{flex:0 0 auto;display:flex;align-items:center;gap:.35rem;min-height:44px;padding:.3rem .55rem;border:1px solid rgba(255,255,255,.14);border-radius:6px;background:rgba(255,255,255,.04);color:inherit;font:inherit;font-size:.8rem;cursor:pointer}
.fzml-c[aria-pressed="true"]{border-color:var(--r,#e8c66a);background:rgba(232,198,106,.12)}
.fzml-c i{width:14px;height:14px;border-radius:3px;display:inline-block;box-shadow:inset 0 0 0 1px rgba(0,0,0,.35)}
.fzml-n{font-size:.75rem;opacity:.75}`;
  document.head.append(s);
}
/** The row: { profile, lang() , sfx(name), onChange() } -> an element (or null when the profile has no melee cosmetics API). */
export function meleeLookRow({ profile, lang, sfx, onChange }) {
  if (!profile || !profile.ownsMelee || !profile.equipMelee) return null;
  style();
  const lg = typeof lang === 'function' ? lang() : lang || 'fr', worn = profile.meleeOf ? profile.meleeOf() : null;
  const chip = (id, name, cols, r) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'fzml-c'; b.setAttribute('aria-pressed', String((worn || null) === id)); b.dataset.fid = 'arsenal:melee:' + (id || 'base');
    if (r) b.style.setProperty('--r', r);
    for (const c of cols) { const i = document.createElement('i'); i.style.background = hex(c); b.append(i); }
    b.append(document.createTextNode(name));
    b.onclick = () => { if (profile.equipMelee(id)) { if (sfx) sfx('ui'); if (onChange) onChange(id); } };
    return b;
  };
  const owned = MELEE_SKINS.filter(s => profile.ownsMelee(s.id));
  const box = document.createElement('div'); box.className = 'fzml'; box.dataset.fid = 'arsenal:melee';
  const h = document.createElement('div'); h.className = 'fzml-h'; h.textContent = tx('look', lg); box.append(h);
  const row = document.createElement('div'); row.className = 'fzml-row'; row.setAttribute('role', 'group'); row.setAttribute('aria-label', tx('look', lg));
  row.append(chip(null, tx('base', lg), [0x9aa0a4, 0x232425], null));
  for (const s of owned) row.append(chip(s.id, meleeName(s.id, lg), [s.pal.blade, s.pal.handle, s.pal.accent], rarityOf(s.rarity).color));
  box.append(row);
  const n = document.createElement('div'); n.className = 'fzml-n'; n.textContent = owned.length ? tx('same', lg) : tx('none', lg); box.append(n);
  return box;
}
export { meleeModel };
