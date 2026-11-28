// The glass in any browser: Chromium's compositor bends whatever is behind it, and Safari and Firefox run the same
// filter over a live copy of the page (src/mirror.ts). Nothing in the page is named or set up for it.
import { autoGlass, setEnvironment } from '../../dist/liquid-glass.js';

const $ = (id) => document.getElementById(id);
const photo = $('photo'), film = $('film');
let source = photo;
setEnvironment({ dark: true });
document.documentElement.dataset.glassTheme = 'dark';
autoGlass('[data-glass]');

const mirror = () => !!document.querySelector('[data-lg-layer="mirror"]');
const say = () => { $('how').textContent = mirror() ? 'bent from a live copy of the page' : 'bent by the compositor'; };
requestAnimationFrame(() => requestAnimationFrame(say));

$('source').onclick = async () => {
  const video = source === photo;
  source = video ? film : photo;
  film.hidden = !video;
  photo.hidden = video;
  if (video) await film.play().catch(() => {});
  else film.pause();
  $('source').textContent = video ? 'Photo' : 'Video';
};
$('variant').onclick = () => {
  const card = document.querySelector('.card'), clear = card.dataset.glass === 'regular';
  card.dataset.glass = clear ? 'clear' : 'regular';
  $('variant').textContent = clear ? 'Regular' : 'Clear';
};
$('theme').onclick = () => {
  const dark = document.documentElement.dataset.glassTheme !== 'dark';
  document.documentElement.dataset.glassTheme = dark ? 'dark' : 'light';
  setEnvironment({ dark });
  $('theme').textContent = dark ? 'Light' : 'Dark';
};
