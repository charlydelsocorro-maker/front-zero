// FRONT ZÉRO — keeps the last ~20 console errors of this page in memory, for the « Signaler un bug » form (bug-report.js, loaded on demand).
// Loaded once by main.js (tiny, no UI, no network). Messages only: an address loses its query and fragment, long token-like runs are replaced,
// so nothing that could open an account can leave through a report. Nothing is stored on disk and nothing is sent unless the player sends a report.
// The original console.error still runs unchanged.
const MAX = 20, buf = [];
export const scrub = s => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, ' ').slice(0, 240)
  .replace(/https?:\/\/[^\s"'<>)]+/gi, m => { try { const u = new URL(m); return u.origin + u.pathname; } catch { return '[url]'; } })
  .replace(/Bearer\s+\S+/gi, 'Bearer [x]').replace(/[A-Za-z0-9_\-+/=]{32,}/g, '[x]');
const show = a => { if (a instanceof Error) return (a.name || 'Error') + ': ' + (a.message || ''); if (typeof a === 'string') return a; try { return typeof a === 'object' ? JSON.stringify(a) : String(a); } catch { return String(a); } };
let last = '', lastN = 0;
function push(msg) {
  const m = scrub(msg).trim(); if (!m) return;
  if (m === last && lastN < 50) { lastN++; return; }       // the same message repeated (a loop) counts once
  last = m; lastN = 0; buf.push(m); if (buf.length > MAX) buf.shift();
}
try {
  const orig = console.error;
  console.error = function (...a) { try { push(a.map(show).join(' ')); } catch { /* never in the way */ } return orig.apply(this, a); };
  addEventListener('error', e => { try { push((e.message || 'error') + (e.filename ? ' (' + String(e.filename).split('/').pop().split('?')[0] + ':' + (e.lineno || 0) + ')' : '')); } catch { /* ignore */ } });
  addEventListener('unhandledrejection', e => { try { push('Unhandled promise: ' + show(e.reason)); } catch { /* ignore */ } });
} catch { /* a page without console: no errors listed */ }
export const errors = () => buf.slice();
globalThis.FZBugErrors = errors;
