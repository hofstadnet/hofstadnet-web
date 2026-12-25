// Bryteren for lys/mørk visning. Valget lagres lokalt i nettleseren og i informasjonskapselen hn_visning på hele
// domenet, så Flylogg, Været og Status viser det samme. Den har bare valget og leses bare av nettleseren.
// Selve temaet settes av /theme.js før siden tegnes; her holdes bryteren i takt og valget lagres.
// Har man ikke valgt selv, er visningen mørk, uansett innstillingen i operativsystemet.
import { strings } from '../i18n/client';

const root = document.documentElement;
const text = strings().theme;
const KEY = 'hofstadnet-color-mode';

// Hele domenet: hofstad.net, også fra en underside som www. Lokalt (localhost, IP-adresser) bare verten selv.
function domain() {
  const h = location.hostname;
  if (!h.includes('.') || /^[\d.]+$/.test(h) || h.includes(':')) return '';
  const parts = h.split('.');
  return parts.length >= 3 ? parts.slice(1).join('.') : h;
}

function share(mode) {
  let c = `hn_visning=${mode}; Path=/; Max-Age=31536000; SameSite=Lax`;
  if (location.protocol === 'https:') c += '; Secure';
  const d = domain();
  if (d) c += `; Domain=${d}`;
  document.cookie = c;
}

function sync() {
  const dark = root.dataset.theme === 'dark';
  document.querySelectorAll('[data-theme-toggle]').forEach((b) => {
    b.setAttribute('aria-checked', String(dark));
    b.setAttribute('aria-label', dark ? text.toLight : text.toDark);
  });
}

document.addEventListener('click', (e) => {
  const b = e.target instanceof Element ? e.target.closest('[data-theme-toggle]') : null;
  if (!b) return;
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem(KEY, root.dataset.theme); } catch {}
  share(root.dataset.theme);
  sync();
});

sync();
