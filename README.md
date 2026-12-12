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

- Choose from eighteen distinct visual presets.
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
| Nebula drift | Turbulent cosmic clouds and stars |
| Silk waves | Layered luminous ribbons |
| Fractal dream | Evolving recursive patterns |
| Solar eclipse | Dark sun with a moving golden corona |
| Hyperdrive | Accelerating radial star trails |
| Liquid mercury | Flowing metallic reflections |
| Ink garden | Overlapping pigment clouds on warm paper |
| Crystal cavern | Moving glass-like cells and seams |
| Tidal glass | Underwater light patterns |
| Lava lantern | Merging and separating molten blobs |
| Desert contours | Drifting sand ridges |
| Firefly forest | Floating lights with soft focus and slow pulses |
| Prism dance | Rotating sixfold arrangements of colored facets |
| Velocity streaks | Fast cyan and crimson light trails with layered depth |
| Laser ballet | Four overlapping laser fans, shifting colors, and illuminated haze |
| Firework bloom | Layered foreground and distant bursts over a smoky, starry night sky |
| Thunderstorm | Rolling clouds, five layers of windblown rain, and branching lightning |
| Ember flames | Turbulent orange and gold flames with rising embers |

The fifteen additional shader effects and the shared preset names are in `src/effects.js`. Each preset uses a different spatial pattern and motion; tempo controls their animation speed and intensity controls their brightness. Several also respond directly to the simulated beat. Lightning illuminates nearby clouds, with pauses between strikes.
