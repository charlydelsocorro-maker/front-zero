// FRONT ZÉRO — [appareil] profil matériel : lit la machine au démarrage (processeur, mémoire, tactile, écran, carte graphique) et la range dans
// quatre classes : high / mid / low / minimal. Sert UNIQUEMENT au premier lancement et après un « Réinitialiser » des graphismes (jamais par-dessus
// un choix du joueur) ; l'échelle automatique de qualité (game.js, perfTick) reste en place et descend toute seule si la machine peine.
// Module sans effet de bord à l'import. Tout est dans des try/catch : une lecture qui échoue donne « inconnu », jamais une erreur.
export const TIERS = ['minimal', 'low', 'mid', 'high'];
export const TIER_FR = { high: 'élevé', mid: 'moyen', low: 'bas', minimal: 'minimal' };

const SOFT = /swiftshader|llvmpipe|softpipe|software|microsoft basic|basic render|mesa offscreen|google swiftshader|lavapipe/i;
// familles de cartes, testées dans l'ordre (la première qui correspond gagne)
const GPU_FAMILIES = [
  ['low', /GeForce\s*(GT\s*[0-9]{3}\b|[89][0-9]{2}M?\b|GT\s*[0-9]{2}\b)|GeForce\s*(310|405)|Radeon\(TM\)?\s*(R[2-7]\b|HD)|Radeon\s+HD|Intel\(R\)\s*(HD|UHD)|Intel.*\b(HD|UHD)\s+Graphics|Intel.*GMA|Mali-T[0-9]{3}|Mali-4[0-9]{2}|Mali-G(3[0-9]|5[0-9]|6[0-9]|7[0-6])\b|Adreno[^0-9]*([2-5][0-9]{2}|6[0-4][0-9])\b|PowerVR|VideoCore|SGX|Vivante|Tegra/i],
  ['high', /GeForce\s*(RTX|GTX)|\b(RTX|GTX)\s*[0-9]|NVIDIA.*\b(RTX|GTX|Quadro|TITAN)|Radeon\(TM\)?\s*(RX|Pro)\b|Radeon\s+(RX|Pro)\b|Radeon\s+VII|Apple\s+M[0-9]|Intel\(R\)?\s*Arc\(TM\)?\s*[AB][0-9]{3}|Arc\(TM\)\s*[AB][0-9]{3}|Quadro|Titan/i],
  ['mid', /Iris\(R\)?\s*Xe|Iris\s+Xe|Intel.*Arc|Iris\(R\)?\s*(Plus|Pro)|Iris\s+Graphics|Radeon\(TM\)?\s*(Vega|[67][0-9]0M|Graphics)|Radeon\s+(Vega|[67][0-9]0M|Graphics)|GeForce\s*MX|Adreno[^0-9]*(6[5-9][0-9]|[7-9][0-9]{2})\b|Mali-G(7[7-9]|[89][0-9]{1,2})|Immortalis|Apple\s+A[0-9]{2}|Xclipse/i],
];
const MAX_TIER = { high: 3, mid: 2, low: 1, minimal: 0 };

/** Lit tout ce qu'on sait de la machine. `gl`: contexte WebGL déjà créé par le moteur (sinon on en crée un jetable). */
export function probe(gl) {
  const nav = typeof navigator !== 'undefined' ? navigator : {}, scr = typeof screen !== 'undefined' ? screen : {};
  const info = { cores: 0, mem: 0, touch: false, mobile: false, sw: 0, sh: 0, dpr: 1, px: 0, renderer: '', vendor: '', maxTex: 0, webgl2: false, software: false, gpuKnown: false };
  try { info.cores = nav.hardwareConcurrency | 0; } catch { /* inconnu */ }
  try { info.mem = Number(nav.deviceMemory) || 0; } catch { /* inconnu (Safari, Firefox) */ }
  try { info.dpr = window.devicePixelRatio || 1; info.sw = scr.width | 0; info.sh = scr.height | 0; info.px = Math.round(info.sw * info.sh * info.dpr * info.dpr); } catch { /* inconnu */ }
  try {
    const coarse = window.matchMedia && matchMedia('(pointer: coarse)').matches, pts = nav.maxTouchPoints | 0;
    info.touch = !!(coarse || pts > 0 && 'ontouchstart' in window);
    const ua = String(nav.userAgent || ''), small = Math.min(info.sw || 9999, info.sh || 9999) <= 900;
    info.mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (info.touch && small) || (nav.platform === 'MacIntel' && pts > 1);       // iPad « Mac » compris
  } catch { /* inconnu */ }
  let tmp = null;
  try {
    if (!gl) { tmp = document.createElement('canvas'); gl = tmp.getContext('webgl2') || tmp.getContext('webgl'); }
    if (gl) {
      info.webgl2 = typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;
      info.maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE) | 0;
      const d = gl.getExtension('WEBGL_debug_renderer_info');
      info.renderer = String(d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) || '');
      info.vendor = String(d ? gl.getParameter(d.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR) || '');
      info.gpuKnown = !!d && !!info.renderer;
      if (tmp) { const lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext(); }
    }
  } catch { /* contexte indisponible */ }
  info.software = SOFT.test(info.renderer + ' ' + info.vendor);
  return info;
}

/** Classe la machine. Retourne { tier, reason, startQ, ... }. Pure : même entrée, même sortie (testable sans navigateur). */
export function classify(i) {
  const why = [];
  const name = (i.renderer || '') + ' ' + (i.vendor || '');
  let fam = null;
  const soft = !!i.software || SOFT.test(name);
  if (soft) { fam = 'minimal'; why.push('rendu logiciel'); }
  else {
    for (const [t, re] of GPU_FAMILIES) if (re.test(name)) { fam = t; break; }
    // Safari / mobile : « Apple GPU » sans nom de puce. Sur un ordinateur c'est un Mac récent (M1+), sur iPhone / iPad on ne sait pas lequel : moyen.
    if (!fam && /Apple/i.test(name)) fam = i.mobile ? 'mid' : 'high';
    if (fam) why.push('GPU ' + fam);
    else { fam = 'mid'; why.push(i.gpuKnown ? 'GPU inconnu' : 'GPU masqué'); }
  }
  let n = MAX_TIER[fam];
  if (!soft) {
    if (i.maxTex && i.maxTex < 4096) { n = Math.min(n, 1); why.push('textures ' + i.maxTex); }
    if (!i.webgl2 && i.gpuKnown) { n = Math.min(n, 1); why.push('pas de WebGL2'); }
    let pen = 0;
    if (i.cores && i.cores <= 2) { pen++; why.push(i.cores + ' threads'); }
    if (i.mem && i.mem <= 2) { pen++; why.push(i.mem + ' Go'); }
    if (i.px > 5.2e6 && n <= 2 && !i.mobile) { pen++; why.push('écran très dense'); }       // 4K sur une carte pas haut de gamme
    if (pen) n = Math.max(0, n - 1);
    if (i.mobile) { if (n > 2) { n = 2; why.push('mobile'); } }       // un téléphone chauffe : jamais « élevé »
    if (i.mem && i.mem < 4 && i.cores && i.cores <= 4) { n = 0; why.push('< 4 Go et ≤ 4 threads'); }
  }
  const tier = TIERS[n];
  return { tier, reason: why.join(', '), startQ: { high: 0, mid: 1, low: 2, minimal: 4 }[tier], touch: i.touch, mobile: i.mobile, software: soft };
}

// Réglages de départ par classe (premier lancement seulement). `preset` n'est pas posé sur tactile : input-hub.js choisit « Mobile ».
const PLAN = {
  high: { preset: null, fpsLimit: null },
  mid: { preset: 'moyen', fpsLimit: null },
  low: { preset: 'bas', fpsLimit: null },
  minimal: { preset: 'mobile', fpsLimit: null },
};

let cached = null;
export function get() { return cached; }
/** Profil complet de cette machine (calculé une fois, gardé dans window.__fzDevice pour les rapports de bug). */
export function detect(gl) {
  if (cached) return cached;
  let r;
  try { const info = probe(gl); r = { ...classify(info), info }; } catch (e) { r = { tier: 'mid', reason: 'lecture impossible', startQ: 2, touch: false, mobile: false, software: false, info: {} }; }
  r.refresh = 0; cached = r;
  try { window.__fzDevice = r; } catch { /* hors navigateur */ }
  return r;
}

/** Fréquence de l'écran : 10e centile des intervalles entre images sur ~40 images. game.js ne s'en sert que pour ABAISSER la cible sous 60 (écran 50 Hz), et seulement entre 45 et 59. */
export function measureRefresh() {
  const p = cached; if (!p || p.refresh || typeof requestAnimationFrame !== 'function') return;
  let last = 0, n = 0; const ds = [];
  const step = t => {
    if (last) { const d = t - last; if (d > 2) ds.push(d); n++; }
    last = t;
    if (n < 40 && !document.hidden) return requestAnimationFrame(step);
    if (n >= 20 && ds.length >= 15) { ds.sort((x, y) => x - y); const hz = 1000 / ds[Math.floor(ds.length * 0.1)]; /* 10e centile : une image rattrapée après un à-coup ne fausse pas la mesure */ p.refresh = [30, 48, 50, 60, 72, 75, 90, 100, 120, 144, 165, 180, 240, 360].reduce((a, b) => Math.abs(b - hz) < Math.abs(a - hz) ? b : a); }
  };
  requestAnimationFrame(step);
}

/** Premier lancement ? Aucune trace de réglages ni de marqueur : jamais pour un joueur qui a déjà joué ou réglé quelque chose. */
function firstRun() {
  try { return localStorage.getItem('frontzero.dp') === null && localStorage.getItem('frontzero.settings') === null; } catch { return false; }
}

/** Pose les réglages de départ de la classe. `force`: après un « Réinitialiser » (le joueur vient de tout remettre aux valeurs par défaut). */
export function applyStart(settings, engine, force) {
  const p = cached; if (!p || !settings) return null;
  if (!force && !firstRun()) return null;
  const plan = PLAN[p.tier]; const done = {};
  try {
    if (plan.preset && !p.touch) { settings.set('graphics.preset', plan.preset); done.preset = plan.preset; }
    if (p.software) { settings.set('graphics.fpsLimit', 30); done.fpsLimit = 30; }
    if (force && engine && engine.setQuality) engine.setQuality(p.startQ);
  } catch (e) { console.warn('[appareil] apply', e); }
  try { localStorage.setItem('frontzero.dp', JSON.stringify({ v: 1, tier: p.tier })); } catch { /* stockage indisponible */ }
  return done;
}

/** Après un « Réinitialiser » des graphismes : on repart de la classe de la machine, comme au premier lancement. */
export function hookReset(settings, engine) {
  if (!settings || !settings.reset || settings.__dpHook) return;
  const orig = settings.reset; settings.__dpHook = true;
  settings.reset = function (section) {
    const ok = orig.apply(this, arguments);
    try { if (ok && (section === undefined || section === 'graphics' || section === 'graphismes')) applyStart(settings, engine, true); } catch { /* optionnel */ }
    return ok;
  };
}

/** Rendu logiciel : un message unique et fermable dans le menu. */
export function softwareNotice({ menuRoot, i18n }) {
  const p = cached; if (!p || !p.software || !menuRoot) return;
  try { if (localStorage.getItem('frontzero.swmsg') !== null) return; } catch { /* on l'affiche */ }
  const text = (i18n && i18n.t && i18n.t('device.software')) || '';
  if (!text || text === 'device.software') return;
  const el = document.createElement('div');
  el.setAttribute('role', 'status'); el.dataset.h = 'devsoft';
  el.style.cssText = 'position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:60;max-width:min(92vw,640px);display:flex;gap:12px;align-items:center;padding:10px 14px;font:600 14px/1.35 system-ui,sans-serif;color:#ffe3a3;background:rgba(27,31,20,.96);border:1px solid #6b5a2a;border-radius:6px;box-shadow:0 4px 18px rgba(0,0,0,.5)';
  const span = document.createElement('span'); span.textContent = text;
  const b = document.createElement('button'); b.type = 'button'; b.textContent = '✕'; b.setAttribute('aria-label', 'OK');
  b.style.cssText = 'flex:none;min-width:34px;min-height:34px;cursor:pointer;color:#ffe3a3;background:transparent;border:1px solid #6b5a2a;border-radius:4px;font-size:16px';
  const close = () => { el.remove(); try { localStorage.setItem('frontzero.swmsg', '1'); } catch { /* tant pis */ } };
  b.addEventListener('click', close); el.append(span, b); document.body.appendChild(el);
  setTimeout(close, 60000);
}
