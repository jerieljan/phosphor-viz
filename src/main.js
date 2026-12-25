import './style.css';
import { createVisualizer } from './visualizer.js';
import { presetDetails } from './effects.js';
import { createPresetGallery } from './preset-gallery.js';
import { createShuffle } from './shuffle.js';

const $ = (id) => document.getElementById(id);
const shuffle = createShuffle(presetDetails.length);
const settings = shuffle.state;
const gallery = createPresetGallery({
  presets: presetDetails,
  trigger: $('preset'),
  getCurrentIndex: () => settings.preset,
  selectPreset(index) {
    shuffle.select(index);
    syncControls();
  },
  onClose: revealControls,
});
let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;
let phase = 0;
let pulse = 0;
let nextBeat = 0;
let visualizer;
let hideControlsTimer;
let adjustingControl = false;
let displayedPreset;
function revealControls() {
  $('stage').classList.add('controls-visible');
  clearTimeout(hideControlsTimer);
  hideControlsTimer = setTimeout(() => {
    if (!adjustingControl) $('stage').classList.remove('controls-visible');
  }, 2400);
}
document.addEventListener('pointermove', revealControls, { passive: true });
document.addEventListener('pointerdown', revealControls, { passive: true });
document.addEventListener('keydown', revealControls);
$('controls').addEventListener('pointerdown', () => { adjustingControl = true; });
for (const event of ['pointerup', 'pointercancel']) {
  document.addEventListener(event, () => { adjustingControl = false; revealControls(); });
}
$('controls').addEventListener('focusin', (event) => {
  if (event.target.matches(':focus-visible')) revealControls();
});

function setPlaying(value) {
  playing = value;
  $('play').setAttribute('aria-label', playing ? 'Pause visualization' : 'Play visualization');
  $('play-icon').textContent = playing ? 'Ⅱ' : '▶';

}
$('play').addEventListener('click', () => setPlaying(!playing));
$('shuffle').addEventListener('click', () => {
  if (settings.enabled) shuffle.stop();
  else shuffle.start();
  syncControls();
});
$('fullscreen').addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await $('stage').requestFullscreen();
  } catch { $('fullscreen').title = 'Fullscreen is not available in this browser'; }
});
document.addEventListener('fullscreenchange', () => {
  $('fullscreen').setAttribute('aria-label', document.fullscreenElement ? 'Exit fullscreen' : 'Toggle fullscreen');
});
function syncControls() {
  if (displayedPreset !== settings.preset) {
    displayedPreset = settings.preset;
    const { name, model, thinking } = presetDetails[displayedPreset];
    $('preset-name').textContent = name;
    $('preset-credit').textContent = `${model} · ${thinking} thinking`;
    $('preset').setAttribute('aria-label', `Browse visualizations, current preset ${name}`);
    $('scene').setAttribute('aria-label', `${name} visualization`);
  }
  $('shuffle').setAttribute('aria-pressed', String(settings.enabled));
  $('shuffle').title = settings.enabled ? 'Turn shuffle off' : 'Shuffle presets every 10–30 seconds';
  for (const id of ['intensity', 'tempo']) {
    const input = $(id);
    const value = Math.round(id === 'intensity' ? settings.intensity * 100 : settings.tempo);
    if (input.value !== String(value)) input.value = String(value);
    const label = id === 'intensity' ? `${value}%` : `${value} BPM`;
    if ($(`${id}-value`).textContent !== label) $(`${id}-value`).textContent = label;
    input.style.background = `linear-gradient(to right,var(--accent) ${(value - Number(input.min)) / (Number(input.max) - Number(input.min)) * 100}%,#333c2b 0%)`;
  }
}
for (const id of ['intensity', 'tempo']) {
  const input = $(id);
  const update = () => {
    shuffle.stop();
    const value = Number(input.value);
    settings[id] = id === 'intensity' ? value / 100 : value;
    syncControls();
  };
  input.addEventListener('input', update);
}
syncControls();
document.addEventListener('keydown', (event) => {
  if (!gallery.open && event.code === 'Space' && !['INPUT', 'BUTTON', 'SELECT', 'A'].includes(document.activeElement.tagName)) {
    event.preventDefault(); setPlaying(!playing);
  }
});
setPlaying(playing);

try {
  visualizer = createVisualizer($('scene'));
  visualizer.render(phase, settings.intensity, pulse, settings.preset);
} catch (error) {
  console.error('Visualizer could not start:', error);
  $('fallback').hidden = false;
}
let lastTime = performance.now();
document.addEventListener('visibilitychange', () => { lastTime = performance.now(); });
function animate(now) {
  requestAnimationFrame(animate);
  const elapsed = Math.max(0, (now - lastTime) / 1000);
  const delta = Math.min(elapsed, 0.05);
  lastTime = now;
  if (document.hidden || gallery.open) return;
  if (playing) {
    shuffle.update(elapsed);
    if (settings.enabled) syncControls();
    const { intensity, tempo } = settings;
    // Integrate speed instead of multiplying total time by a changing intensity.
    phase += delta * (tempo / 108) * (0.45 + intensity * 0.55);
    nextBeat -= delta;
    if (nextBeat <= 0) {
      pulse = 0.45 + Math.random() * 0.55;
      nextBeat = (60 / tempo) * (0.85 + Math.random() * 0.3);
    }
    pulse *= Math.exp(-delta * 4);

  }
  visualizer?.render(phase, settings.intensity, pulse, settings.preset, settings.previousPreset, settings.transition);
}
requestAnimationFrame(animate);
