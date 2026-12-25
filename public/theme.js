// Kjøres før siden tegnes, slik at riktig lys/mørk visning gjelder fra første bilde.
// Mørk visning er standard. Bare et valg på bryteren gir lys visning: her, eller på en av de andre sidene på domenet
// (Flylogg, Været, Status), som deler valget i informasjonskapselen hn_visning (light, dark eller auto, der auto er
// «som systemet» fra Flylogg). Den går foran det som er lagret lokalt, fordi den er det siste valget. Den settes bare
// når man trykker på bryteren (src/scripts/theme.js), og leses bare i nettleseren. Samme regel i flights, wx og status.
(function () {
  var mode = null;
  var m = /(?:^|;\s*)hn_visning=(light|dark|auto)(?:;|$)/.exec(document.cookie || '');
  if (m) mode = m[1] === 'auto' ? (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : m[1];
  else { try { mode = localStorage.getItem('hofstadnet-color-mode'); } catch (e) {} }
  document.documentElement.dataset.theme = mode === 'light' ? 'light' : 'dark';
})();
