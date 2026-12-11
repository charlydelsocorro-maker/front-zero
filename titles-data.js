// titles-data.js — FRONT ZÉRO: the titles of the living front's season ranking, shown next to a pseudo (lobby, scoreboard, kill feed, profile).
// Pure data and strings: no DOM, no three.js, no import. Safe to load anywhere (menu, match HUD, server-side tests).
// Tier « Légende du Front » (cosmetics.js RARITIES id 'front'): crimson and gold, used only by exclusive rewards.
// Ids are fixed and match the ranking's grants: champion-s1 (1st), vice-champion-s1 (2nd), podium-s1 (3rd).
// Emblems are drawn from geometry (a laurel wreath, a jewel, the rank in Roman bars): no font, no picture file, original.
//
// Use:
//   import { titleById, titleLabel, titleEmblemSvg, titleBadgeHtml, TITLE_CSS } from './titles-data.js?v=rc10.23';
//   titleLabel('champion-s1', 'fr')                 -> 'Champion du Front · Saison 1'
//   titleLabel('champion-s1', 'fr', { short: true }) -> 'Champion · S1'
//   titleEmblemSvg('champion-s1', 18)               -> '<svg …>' (decorative, aria-hidden)
//   titleBadgeHtml('champion-s1', 'fr')             -> '<span class="fz-title fz-title--1" …>…</span>' (inline styles: works without TITLE_CSS)

export const LANGS = ['fr', 'en', 'es', 'de', 'pt', 'it'];
/** The tier's colours (same as cosmetics.js RARITIES 'front'). */
export const TITLE_TIER = Object.freeze({ id: 'front', crimson: '#ff3f5f', gold: '#e8bf5a', ink: '#140b0f', n: ['Légende du Front', 'Front Legend', 'Leyenda del Frente', 'Legende der Front', 'Lenda da Frente', 'Leggenda del Fronte'] });

const T = (id, rank, metal, metal2, n, short) => Object.freeze({ id, season: 's1', seasonN: 1, rank, tier: 'front', metal, metal2, jewel: TITLE_TIER.crimson, n: Object.freeze(n), short: Object.freeze(short) });
/** The three titles of season 1, by rank. metal: the wreath's colour; metal2: its highlight. */
export const TITLES = Object.freeze([
  T('champion-s1', 1, '#e8bf5a', '#fff0b8',
    ['Champion du Front · Saison 1', 'Front Champion · Season 1', 'Campeón del Frente · Temporada 1', 'Champion der Front · Saison 1', 'Campeão da Frente · Temporada 1', 'Campione del Fronte · Stagione 1'],
    ['Champion · S1', 'Champion · S1', 'Campeón · T1', 'Champion · S1', 'Campeão · T1', 'Campione · S1']),
  T('vice-champion-s1', 2, '#cfd7e2', '#ffffff',
    ['Vice-champion du Front · Saison 1', 'Front Runner-up · Season 1', 'Subcampeón del Frente · Temporada 1', 'Vizechampion der Front · Saison 1', 'Vice-campeão da Frente · Temporada 1', 'Vicecampione del Fronte · Stagione 1'],
    ['Vice-champion · S1', 'Runner-up · S1', 'Subcampeón · T1', 'Vizechampion · S1', 'Vice-campeão · T1', 'Vicecampione · S1']),
  T('podium-s1', 3, '#d08a52', '#ffd2a8',
    ['Podium du Front · Saison 1', 'Front Podium · Season 1', 'Podio del Frente · Temporada 1', 'Podium der Front · Saison 1', 'Pódio da Frente · Temporada 1', 'Podio del Fronte · Stagione 1'],
    ['Podium · S1', 'Podium · S1', 'Podio · T1', 'Podium · S1', 'Pódio · T1', 'Podio · S1']),
]);
export const TITLE_IDS = Object.freeze(TITLES.map(t => t.id));
const BY = new Map(TITLES.map(t => [t.id, t]));
/** The title definition, or null for an unknown id. */
export const titleById = id => BY.get(id) || null;
const li = lang => Math.max(0, LANGS.indexOf(lang));
/** The title's text in a language (fr when unknown). opts.short: the compact form for tight places (kill feed, scoreboard). '' for an unknown id. */
export function titleLabel(id, lang = 'fr', opts = {}) { const t = BY.get(id); if (!t) return ''; const a = opts.short ? t.short : t.n; return a[li(lang)] || a[0]; }

/* ---------- emblem: a laurel wreath open at the top, a jewel, the rank as Roman bars (I, II, III) ---------- */
const r1 = x => Math.round(x * 10) / 10;
function wreath(metal, metal2) {
  let s = '';
  for (const side of [-1, 1]) {
    s += `<path d="M12 21.2 Q${12 + side * 8.6} 19.4 ${12 + side * 8.4} 9.2" fill="none" stroke="${metal}" stroke-width="1.1" stroke-linecap="round"/>`;
    for (let i = 0; i < 6; i++) {
      const t = (i + .5) / 6, x = 12 + side * (8.6 * 2 * t * (1 - t) + 8.4 * t * t) * (1 - .05 * t), y = 21.2 * (1 - t) ** 2 + 19.4 * 2 * t * (1 - t) + 9.2 * t * t;
      const dx = side * (8.6 * 2 * (1 - 2 * t) + 8.4 * 2 * t), dy = 19.4 * 2 * (1 - 2 * t) - 21.2 * 2 * (1 - t) + 9.2 * 2 * t, a = Math.atan2(dy, dx) * 180 / Math.PI;
      for (const k of [-1, 1]) s += `<ellipse cx="${r1(x + k * 1.25 * Math.cos((a + 90) * Math.PI / 180))}" cy="${r1(y + k * 1.25 * Math.sin((a + 90) * Math.PI / 180))}" rx="1.9" ry=".85" transform="rotate(${r1(a + k * 34)} ${r1(x + k * 1.25 * Math.cos((a + 90) * Math.PI / 180))} ${r1(y + k * 1.25 * Math.sin((a + 90) * Math.PI / 180))})" fill="${k < 0 ? metal : metal2}" fill-opacity="${k < 0 ? 1 : .85}"/>`;
    }
  }
  return s;
}
/** Inline SVG of a title's emblem (24 x 24 design, drawn at `size` px). Decorative: aria-hidden. '' for an unknown id. */
export function titleEmblemSvg(id, size = 20) {
  const t = BY.get(id); if (!t) return '';
  const bars = Array.from({ length: t.rank }, (_, i) => `<rect x="${r1(12 - (t.rank * 2.1 - .8) / 2 + i * 2.1)}" y="14.6" width="1.3" height="4.2" rx=".3" fill="${t.metal2}"/>`).join('');
  const jewel = `<path d="M12 3.2 L14.6 7.6 L12 12 L9.4 7.6 Z" fill="${t.jewel}" stroke="${t.metal}" stroke-width=".9" stroke-linejoin="round"/><path d="M12 4.6 L13.2 7.6 L12 8.4 Z" fill="#ffffff" fill-opacity=".55"/>`;
  const plate = t.rank === 1 ? `<circle cx="12" cy="13" r="10.6" fill="none" stroke="${TITLE_TIER.crimson}" stroke-opacity=".55" stroke-width=".7"/>` : '';
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true" focusable="false">${plate}${wreath(t.metal, t.metal2)}${jewel}${bars}</svg>`;
}

/* ---------- a ready badge (inline styles, so it works with or without TITLE_CSS) ---------- */
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
/** HTML of a small badge: emblem + text, styled to the tier. opts: { short: true (compact text), size: emblem px (16), text: false (emblem only) }. '' for an unknown id. */
export function titleBadgeHtml(id, lang = 'fr', opts = {}) {
  const t = BY.get(id); if (!t) return '';
  const label = titleLabel(id, lang, { short: opts.short }), size = opts.size || 16;
  const style = `display:inline-flex;align-items:center;gap:4px;padding:1px 7px 1px 3px;border:1px solid ${t.metal};border-radius:2px;background:linear-gradient(90deg,${TITLE_TIER.ink},#2a1219 60%,${TITLE_TIER.ink});color:${t.metal};font-weight:800;font-size:${Math.round(size * .72)}px;letter-spacing:.06em;line-height:1.25;text-transform:uppercase;white-space:nowrap;vertical-align:middle;box-shadow:inset 0 -1px 0 ${TITLE_TIER.crimson}`;
  return `<span class="fz-title fz-title--${t.rank}" data-title="${esc(t.id)}" title="${esc(titleLabel(id, lang))}" style="${style}">${titleEmblemSvg(id, size)}${opts.text === false ? '' : `<span>${esc(label)}</span>`}</span>`;
}
/** Optional stylesheet for pages that prefer classes (the badge's inline styles already give the same look). */
export const TITLE_CSS = `.fz-title{display:inline-flex;align-items:center;gap:4px;padding:1px 7px 1px 3px;border:1px solid currentColor;border-radius:2px;background:linear-gradient(90deg,#140b0f,#2a1219 60%,#140b0f);font-weight:800;letter-spacing:.06em;text-transform:uppercase;white-space:nowrap;vertical-align:middle;box-shadow:inset 0 -1px 0 #ff3f5f}
.fz-title--1{color:#e8bf5a}.fz-title--2{color:#cfd7e2}.fz-title--3{color:#d08a52}
.fz-title svg{flex:none}`;
