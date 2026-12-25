# Phosphor

A full-page Windows Media Player inspired visualizer built with Three.js and Vite. Layered fractal clouds, flowing ribbons, cosmic fields, and randomly generated beats recreate the feel of classic music visualizations. No audio file or microphone is needed, and the app produces no sound.

## Run locally

Requires Node.js 20.19+ or 22.12+.

```sh
npm install
npm run dev
```

Open the local URL shown by Vite.

## Controls

Move the pointer, tap the screen, or use the keyboard to reveal a small control bar. It fades after 2.4 seconds of inactivity and stays visible while a control has keyboard focus or a slider is being dragged.

- Open the visualization gallery from the current preset. Browse still previews grouped by model, with each preset’s date added and thinking level. Search by name or filter by model.
- Toggle **Shuffle** to switch to a different preset every 10–30 seconds with a three-second smoky dissolve. Each interval includes the dissolve. Intensity starts at a random 25–85% and tempo at 75–150 BPM, then each gradually rises or falls by a random 10–25% of its current value per interval, within the sliders’ limits.
- Play or pause with the button or the space bar.
- Adjust intensity and tempo (60–180 beats per minute).
- Use the fullscreen button to enter or leave fullscreen.

The app starts paused when the system requests reduced motion. WebGL and browser hardware acceleration are required.

Pausing, opening the gallery, or hiding the tab freezes shuffle timing, transitions, and parameter changes. Turning shuffle off keeps the current settings and lets any dissolve finish. Choosing a preset or adjusting a slider turns shuffle off so you can take control.

## Check and build

```sh
npm run check
npm test
npm run build
npm run preview
```

`src/visualizer.js` contains the Three.js shader effects. `src/main.js` contains the simulated rhythm and controls. `src/style.css` contains the full-page layout and control overlay. `index.html` defines the interface.

`src/shuffle.js` manages shuffle timing, preset selection, and gradual parameter changes. Its timing and range checks are in `tests/shuffle.test.js`.

## Presets

| Preset | Visual style | Original model | Thinking level |
| --- | --- | --- | --- |
| Nebula drift | A star shines through a twisting dust lane between blue and red clouds | GPT-6 Astra | Medium |
| Silk waves | Teal and violet ribbons fold over one another, revealing fine threads | GPT-6 Astra | Medium |
| Fractal dream | Six mirrored petals twist into smaller glowing filaments | GPT-6 Astra | Medium |
| Solar eclipse | A flare travels along a dark disc rimmed with golden plasma | GPT-6 Astra | Medium |
| Hyperdrive | Curved star trails stream from a drifting vanishing point | GPT-6 Astra | Medium |
| Liquid mercury | Cool reflections and copper highlights ripple across liquid metal | GPT-6 Astra | Medium |
| Ink garden | Translucent washes bleed into warm, textured paper | GPT-6 Astra | Medium |
| Crystal cavern | Moving light catches the beveled edges of blue and green crystals | GPT-6 Astra | Medium |
| Tidal glass | Sunbeams filter through ripples and drifting particles | GPT-6 Astra | Medium |
| Lava lantern | Bright molten drops merge and separate under a soft reflection | GPT-6 Astra | Medium |
| Desert contours | Sunlit ridges drift past one another, revealing ripples in the sand | GPT-6 Astra | Medium |
| Firefly forest | Gold and green lights drift between tree trunks in the mist | GPT-6 Astra | Medium |
| Prism dance | Six rotating arms of cut glass split light into rainbow edges | GPT-6 Astra | Medium |
| Velocity streaks | Cyan and crimson trails bank together at different speeds | GPT-6 Astra | High |
| Laser ballet | Four laser fans sweep smoothly through haze and reflect off a wet stage | GPT-6 Astra | High |
| Firework bloom | Rings and cascading sparks light up a harbor skyline and ripple across the water | GPT-6 Astra | High |
| Thunderstorm | Forked lightning lights up windblown curtains of rain behind pine-covered ridges | GPT-6 Astra | High |
| Ember flames | Flames curl up from glowing cracks in a bed of coals, carrying sparks and ash | GPT-6 Astra | High |
| Rain at the window | Heavy rain streaks past a window as beads of water bend the light from a distant town | GPT-6.3 Astra | Medium |
| Gravity well | A glowing disc of gas bends around a black hole, with bright filaments tracing its orbit | GPT-6.3 Astra | High |
| Neon express | Streetlights race past as a striped sunset and a neon skyline reflect on wet asphalt | GPT-6.3 Astra | High |
| Moon jellies | Translucent jellyfish pulse and trail luminous tentacles through shafts of blue light | GPT-6.3 Astra | High |
| Crimson flight | A flock crosses a red sun above layers of misty mountains and pine forests | GPT-6.3 Astra | High |
| Signal knot | Over 165,000 colored particles braid into a rotating knot and shed sparks on each turn | GPT-6.3 Astra | High |
| Aurora fjord | Curtains of green and violet northern lights ripple over snowy cliffs and reflect in a dark fjord | Gemini 4 Neon | High |
| Koi sanctuary | Patterned koi glide beneath sunlit ripples, caustics, lily pads, and drifting blossoms | Gemini 4 Neon | High |
| Sunken cathedral | Ribbed Gothic vaults glide past as stained-glass sunbeams cut through haze and reflect on wet stone | Gemini 4 Neon | High |
| Celestial orrery | Etched brass armillary rings, interlocking gears, and ringed worlds orbit a glowing 3D star | Gemini 4 Neon | High |
| Chromatic fluid | Real-time GPU fluid simulation folds cyan, magenta, and amber jets into curling liquid vortices | Gemini 4 Neon | High |
| Cymatic sand | More than 260,000 grains bounce on a vibrating plate and settle into its still lines | Claude Opus 5.6 | Medium |
| Ferrofluid | Circling magnets raise glossy black spikes on a floating drop and the pool beneath it | Claude Opus 5.6 | Medium |
| Midnight vinyl | A record spins under lamplight while the groove glows with the sound just played | Claude Opus 5.6 | Medium |
| Living coral | A simulated chemical reaction grows branching coral that beats clear away and new growth refills | Claude Opus 5.6 | Medium |
| Phosphor scope | One oscilloscope beam draws a tesseract, coils, and waves that fade to yellow-green | Claude Opus 5.6 | Medium |

`src/effects.js` lists the preset names and defines additional shaders. `src/scenes.js` draws Gravity well through Crimson flight, `src/vistas.js` draws Aurora fjord through Sunken cathedral, and `src/studio.js` draws Ferrofluid and Midnight vinyl. The remaining presets render to offscreen textures so they can dissolve into any other preset: Signal knot (`src/signalKnot.js`), Celestial orrery (`src/orrery.js`), Chromatic fluid (`src/fluid.js`), Cymatic sand (`src/sand.js`), Living coral (`src/coral.js`), and Phosphor scope (`src/scope.js`).

When adding a preset, fill in its date, model, thinking level, and visual description in `src/effects.js`. Save a 480 × 270 WebP still from the visualizer in `public/previews`, using the preset name in lowercase with hyphens in place of spaces and punctuation. For example, use `nebula-drift.webp` for Nebula drift. The gallery uses the visual description if the preview is unavailable.

Tempo controls animation speed and intensity controls brightness. Several presets also respond directly to the simulated beat. Laser ballet follows the tempo continuously so the beams stay steady between sweeps. Lightning illuminates nearby clouds, with pauses between strikes.

### Implementation history

The model and thinking level come from the implementation sessions in Codex Desktop and T3 Code. The dates below refer to when the work was done.

- **September 30, 2026.** GPT-6 Astra (medium) built the original three presets (`e343268`) and added ten more, from Solar eclipse through Prism dance (`d5feed8`). GPT-6 Luna ran both commits in OpenCode after the implementation was staged.
- **October 13, 2026.** GPT-6 Astra (high) added five presets, from Velocity streaks through Ember flames, and built shuffle with smoky transitions. The October Codex checkpoint matches the work later committed on December 12 as `f8a8c11`.
- **December 12, 2026.** GPT-6.3 Astra (medium) enhanced all 18 existing presets (`fa0e124`). It then refined Laser ballet, Firework bloom, Thunderstorm, and Ember flames again and added Rain at the window (`c8e76c5`).
- **December 12, 2026.** GPT-6.3 Astra (high) added Gravity well, Neon express, Moon jellies, Crimson flight, and Signal knot (`0d347c2`).
- **December 25, 2026.** Gemini 4 Neon (high) added Aurora fjord, Koi sanctuary, Sunken cathedral, Celestial orrery, and Chromatic fluid.
- **December 25, 2026.** Claude Opus 5.6 (medium) added Cymatic sand, Ferrofluid, Midnight vinyl, Living coral, and Phosphor scope.
