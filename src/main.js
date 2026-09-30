import './style.css';
import { createVisualizer } from './visualizer.js';
import { presetNames } from './effects.js';

const $ = (id) => document.getElementById(id);
const presets = presetNames;
$('preset').replaceChildren(...presets.map((name, index) => new Option(name, String(index))));
let active = 0;
let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;
let intensity = 0.65;
let tempo = 108;
let phase = 0;
let pulse = 0;
let nextBeat = 0;
let visualizer;
let hideControlsTimer;
let adjustingControl = false;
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
function selectPreset(index) {
  active = (index + presets.length) % presets.length;
  $('preset').value = String(active);
}
$('preset').addEventListener('change', (event) => selectPreset(Number(event.target.value)));
$('play').addEventListener('click', () => setPlaying(!playing));
$('fullscreen').addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await $('stage').requestFullscreen();
  } catch { $('fullscreen').title = 'Fullscreen is not available in this browser'; }
});
document.addEventListener('fullscreenchange', () => {
  $('fullscreen').setAttribute('aria-label', document.fullscreenElement ? 'Exit fullscreen' : 'Toggle fullscreen');
});
for (const id of ['intensity', 'tempo']) {
  const input = $(id);
  const update = () => {
    const value = Number(input.value);
    if (id === 'intensity') { intensity = value / 100; $('intensity-value').textContent = `${value}%`; }
    else { tempo = value; $('tempo-value').textContent = `${value} BPM`; }
    input.style.background = `linear-gradient(to right,var(--accent) ${(value - Number(input.min)) / (Number(input.max) - Number(input.min)) * 100}%,#333c2b 0%)`;
  };
  input.addEventListener('input', update);
  update();
}
document.addEventListener('keydown', (event) => {
  if (event.code === 'Space' && !['INPUT', 'BUTTON', 'SELECT', 'A'].includes(document.activeElement.tagName)) {
    event.preventDefault(); setPlaying(!playing);
  }
});
setPlaying(playing);

try {
  visualizer = createVisualizer($('scene'));
  visualizer.render(phase, intensity, pulse, active);
} catch (error) {
  console.error('Visualizer could not start:', error);
  $('fallback').hidden = false;
}
let lastTime = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const delta = Math.max(0, Math.min((now - lastTime) / 1000, 0.05));
  lastTime = now;
  if (document.hidden) return;
  if (playing) {
    phase += delta * (tempo / 108);
    nextBeat -= delta;
    if (nextBeat <= 0) {
      pulse = 0.45 + Math.random() * 0.55;
      nextBeat = (60 / tempo) * (0.85 + Math.random() * 0.3);
    }
    pulse *= Math.exp(-delta * 4);

  }
  visualizer?.render(phase, intensity, pulse, active);
}
requestAnimationFrame(animate);
