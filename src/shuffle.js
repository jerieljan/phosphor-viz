export const TRANSITION_SECONDS = 3;

const smoothstep = (value) => value * value * (3 - 2 * value);

// Uses playback time so pausing or hiding the page also pauses shuffle.
export function createShuffle(presetCount, random = Math.random) {
  const state = { enabled: false, preset: 0, previousPreset: 0, transition: 1, intensity: 0.65, tempo: 108 };
  let elapsed = 0;
  let duration = 0;
  let startIntensity, targetIntensity, startTempo, targetTempo;
  const between = (min, max) => min + random() * (max - min);

  function drift(value, min, max) {
    const amount = value * between(0.1, 0.25);
    let direction = random() < 0.5 ? -1 : 1;
    if (value + amount * direction < min || value + amount * direction > max) direction *= -1;
    return Math.max(min, Math.min(max, value + amount * direction));
  }

  function beginInterval() {
    elapsed = 0;
    duration = between(10, 30);
    startIntensity = state.intensity;
    startTempo = state.tempo;
    targetIntensity = drift(startIntensity, 0, 1);
    targetTempo = drift(startTempo, 60, 180);
  }

  function advanceTransition(delta) {
    state.transition = Math.min(1, state.transition + delta / TRANSITION_SECONDS);
  }

  return {
    state,
    start() {
      state.enabled = true;
      state.intensity = between(0.25, 0.85);
      state.tempo = between(75, 150);
      beginInterval();
    },
    stop() { state.enabled = false; },
    select(preset) {
      state.enabled = false;
      state.preset = preset;
      state.previousPreset = preset;
      state.transition = 1;
    },
    update(delta) {
      if (!Number.isFinite(delta) || delta <= 0) return;
      if (!state.enabled) { advanceTransition(delta); return; }
      while (delta > 0) {
        const step = Math.min(delta, duration - elapsed);
        elapsed += step;
        delta -= step;
        advanceTransition(step);
        const progress = smoothstep(Math.min(1, elapsed / duration));
        state.intensity = startIntensity + (targetIntensity - startIntensity) * progress;
        state.tempo = startTempo + (targetTempo - startTempo) * progress;
        if (elapsed >= duration) {
          state.previousPreset = state.preset;
          // A nonzero offset makes consecutive repeats impossible.
          if (presetCount > 1) {
            state.preset = (state.preset + 1 + Math.floor(random() * (presetCount - 1))) % presetCount;
            state.transition = 0;
          }
          beginInterval();
        }
      }
    },
  };
}
