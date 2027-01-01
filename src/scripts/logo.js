// Logosiden: knappene som kopierer adresser og fargekoder, og prøvefeltet øverst. Uten skriptet virker nedlastingen,
// kopieringsknappene er skjult, og prøvefeltet viser den første varianten.
import { strings } from '../i18n/client';

const text = strings().logo;

// --- Kopiering: «data-copy» på knappen er det som kopieres. En melding nederst på skjermen sier hva det ble.
const status = document.querySelector('[data-copy-status]');
let statusTimer;

function tell(message, ms) {
  clearTimeout(statusTimer);
  status.textContent = message;
  statusTimer = setTimeout(() => { status.textContent = ''; }, ms);
}

async function copy(button) {
  const value = button.dataset.copy;
  try {
    await navigator.clipboard.writeText(value);
  } catch {
    // Nettleseren sa nei. Da vises teksten lenge nok til å merke den og kopiere selv.
    tell(text.copyFailed(value), 20_000);
    return;
  }
  tell(text.copied(value), 3000);
  button.dataset.copied = '';
  setTimeout(() => { delete button.dataset.copied; }, 2000);
}

document.addEventListener('click', (e) => {
  const button = e.target instanceof Element ? e.target.closest('[data-copy]') : null;
  if (button) copy(button);
});
for (const button of document.querySelectorAll('[data-copy]')) button.hidden = false;

// --- Prøvefeltet: viser varianten i fargene og bredden som er valgt. Bildet, filene og adressen hentes fra flisen
// lenger ned på siden som har valget i «data-try-as», så adressene står bare ett sted.
const box = document.querySelector('[data-try]');
const part = (name) => box.querySelector(`[data-try-${name}]`);
const stage = part('stage');
const image = part('image');
const range = part('width');
const crop = part('crop');
const chosen = (name) => box.querySelector(`input[name="${name}"]:checked`);
const label = (input) => input.parentElement.textContent.trim();

// Luft rundt logoen, i piksler på hver side
const MARGIN = 24;
// Varianten som vises, og forholdet mellom bredden og høyden på den
let shown;
let ratio = 1;
// Bredden som er valgt. Er det ikke plass til den på en smal skjerm, kommer den tilbake når det blir plass.
let wanted = 0;

function resize() {
  const max = Math.floor(Math.min(stage.clientWidth - 2 * MARGIN, (stage.clientHeight - 2 * MARGIN) * ratio));
  const width = Math.min(wanted, max);
  range.max = String(max);
  range.value = String(width);
  range.setAttribute('aria-valuetext', `${width} px`);
  part('width-text').textContent = `${width} px`;
  image.width = width;
  image.height = Math.round(width / ratio);
}

function show() {
  const variant = chosen('logo-variant');
  const color = chosen('logo-color');
  const tile = document.querySelector(`[data-try-as~="${variant.value}-${color.value}"]`);
  const logo = tile.querySelector('img');
  ratio = logo.getAttribute('width') / logo.getAttribute('height');
  image.src = logo.getAttribute('src');
  image.alt = `${label(variant)}: ${label(color)}`;
  stage.dataset.surface = color.dataset.background;
  // En ny variant begynner med sin egen bredde. Nye farger beholder bredden.
  if (variant.value !== shown) wanted = Number(variant.dataset.width);
  shown = variant.value;

  const isAvatar = variant.value === 'avatar';
  crop.hidden = !isAvatar;
  image.classList.toggle('round', isAvatar && crop.querySelector('input').checked);

  for (const link of box.querySelectorAll('[data-try-file]')) {
    const file = tile.querySelector(`[data-file="${link.dataset.tryFile}"]`);
    link.hidden = !file;
    if (file) link.href = file.getAttribute('href');
  }
  const address = tile.querySelector('[data-copy]').dataset.copy;
  part('address').textContent = address;
  box.querySelector('[data-copy]').dataset.copy = address;
  resize();
}

box.addEventListener('change', (e) => { if (e.target !== range) show(); });
range.addEventListener('input', () => { wanted = Number(range.value); resize(); });
new ResizeObserver(resize).observe(stage);
show();
// Nettleseren kan sette tilbake valgene fra forrige besøk etter at skriptet har kjørt
window.addEventListener('pageshow', show);
part('choices').inert = false;
