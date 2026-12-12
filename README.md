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

- Choose from 24 visual presets.
- Toggle **Shuffle** to switch to a different preset every 10–30 seconds with a three-second smoky dissolve. Each interval includes the dissolve. Intensity starts at a random 25–85% and tempo at 75–150 BPM, then each gradually rises or falls by a random 10–25% of its current value per interval, within the sliders’ limits.
- Play or pause with the button or the space bar.
- Adjust intensity and tempo (60–180 beats per minute).
- Use the fullscreen button to enter or leave fullscreen.

The app starts paused when the system requests reduced motion. WebGL and browser hardware acceleration are required.

Pausing or hiding the tab freezes shuffle timing, transitions, and parameter changes. Turning shuffle off keeps the current settings and lets any dissolve finish. Choosing a preset or adjusting a slider turns shuffle off so you can take control.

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

| Preset | Visual style |
| --- | --- |
| Nebula drift | A star shines through a twisting dust lane between blue and red clouds |
| Silk waves | Teal and violet ribbons fold over one another, revealing fine threads |
| Fractal dream | Six mirrored petals twist into smaller glowing filaments |
| Solar eclipse | A flare travels along a dark disc rimmed with golden plasma |
| Hyperdrive | Curved star trails stream from a drifting vanishing point |
| Liquid mercury | Cool reflections and copper highlights ripple across liquid metal |
| Ink garden | Translucent washes bleed into warm, textured paper |
| Crystal cavern | Moving light catches the beveled edges of blue and green crystals |
| Tidal glass | Sunbeams filter through ripples and drifting particles |
| Lava lantern | Bright molten drops merge and separate under a soft reflection |
| Desert contours | Sunlit ridges drift past one another, revealing ripples in the sand |
| Firefly forest | Gold and green lights drift between tree trunks in the mist |
| Prism dance | Six rotating arms of cut glass split light into rainbow edges |
| Velocity streaks | Cyan and crimson trails bank together at different speeds |
| Laser ballet | Four laser fans sweep smoothly through haze and reflect off a wet stage |
| Firework bloom | Rings and cascading sparks light up a harbor skyline and ripple across the water |
| Thunderstorm | Forked lightning lights up windblown curtains of rain behind pine-covered ridges |
| Ember flames | Flames curl up from glowing cracks in a bed of coals, carrying sparks and ash |
| Rain at the window | Heavy rain streaks past a window as beads of water bend the light from a distant town |
| Gravity well | A glowing disc of gas bends around a black hole, with bright filaments tracing its orbit |
| Neon express | Streetlights race past as a striped sunset and a neon skyline reflect on wet asphalt |
| Moon jellies | Translucent jellyfish pulse and trail luminous tentacles through shafts of blue light |
| Crimson flight | A flock crosses a red sun above layers of misty mountains and pine forests |
| Signal knot | Over 165,000 colored particles braid into a rotating knot and shed sparks on each turn |

`src/effects.js` lists the preset names and defines additional shaders. `src/scenes.js` draws Gravity well through Crimson flight. `src/signalKnot.js` renders the particles into a texture so Signal knot can dissolve into any other preset.

Tempo controls animation speed and intensity controls brightness. Several presets also respond directly to the simulated beat. Laser ballet follows the tempo continuously so the beams stay steady between sweeps. Lightning illuminates nearby clouds, with pauses between strikes.
