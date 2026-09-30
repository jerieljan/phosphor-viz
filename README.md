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

- Choose Nebula drift, Silk waves, or Fractal dream.
- Play or pause with the button or the space bar.
- Adjust intensity and tempo (60–180 beats per minute).
- Use the fullscreen button to enter or leave fullscreen.

The app starts paused when the system requests reduced motion. WebGL and browser hardware acceleration are required.

## Check and build

```sh
npm run check
npm run build
npm run preview
```

`src/visualizer.js` contains the Three.js shader effects. `src/main.js` contains the simulated rhythm and controls. `src/style.css` contains the full-page layout and control overlay. `index.html` defines the interface.
