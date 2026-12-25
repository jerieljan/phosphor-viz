import * as THREE from 'three';
import { additionalEffects, presetNames } from './effects.js';
import { scenes } from './scenes.js';
import { vistas } from './vistas.js';
import { studio } from './studio.js';
import { createSignalKnot } from './signalKnot.js';
import { createCelestialOrrery } from './orrery.js';
import { createChromaticFluid } from './fluid.js';
import { createCymaticSand } from './sand.js';
import { createLivingCoral } from './coral.js';
import { createPhosphorScope } from './scope.js';

// These presets render to a texture. Each one is created on first use.
const offscreenPresets = [
  ['Signal knot', 'uKnot', createSignalKnot],
  ['Celestial orrery', 'uOrrery', createCelestialOrrery],
  ['Chromatic fluid', 'uFluid', createChromaticFluid],
  ['Cymatic sand', 'uSand', createCymaticSand],
  ['Living coral', 'uCoral', createLivingCoral],
  ['Phosphor scope', 'uScope', createPhosphorScope],
].map(([name, uniform, create]) => ({ index: presetNames.indexOf(name), uniform, create }));

// Full-screen procedural fields: layered noise forms clouds and ribbons without a wire mesh.
const fragmentShader = /* glsl */ `
precision highp float;
uniform vec2 uResolution;
uniform float uTime;
uniform float uIntensity;
uniform float uPulse;
uniform int uPreset;
uniform int uPreviousPreset;
uniform float uTransition;
uniform sampler2D uKnot;
uniform sampler2D uOrrery;
uniform sampler2D uFluid;
uniform sampler2D uSand;
uniform sampler2D uCoral;
uniform sampler2D uScope;
varying vec2 vUv;
// Half the visible field, in the same coordinates as every preset.
vec2 effectExtent() {
  return vec2(uResolution.x / uResolution.y, 1.)
    * mix(1., .75, step(uResolution.x, uResolution.y));
}
mat2 rotate(float a) { return mat2(cos(a), -sin(a), sin(a), cos(a)); }
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x),
             mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y);
}
float fbm(vec2 p) {
  float value = 0., amplitude = .5;
  for (int i = 0; i < 6; i++) {
    value += amplitude * noise(p);
    p = rotate(.53) * p * 2.03 + vec2(8.7, 2.8);
    amplitude *= .5;
  }
  return value;
}
vec3 stars(vec2 p) {
  vec3 color = vec3(0.);
  for(int i = 0; i < 2; i++) {
    float scale = 21. + float(i) * 21.;
    vec2 grid = p * scale;
    vec2 cell = floor(grid);
    float seed = hash(cell + float(i) * 30.);
    // Inset each star so the halo fades before the cell boundary. Broaden
    // subpixel cores as the render size drops to keep drifting stars steady.
    vec2 center = .24 + .52 * vec2(hash(cell + 4.1), hash(cell + 9.2));
    float d = length(fract(grid) - center);
    float radius = .025 + .024 * smoothstep(.985, 1., seed);
    float width = min(.12, max(radius, .65 * fwidth(grid.x)));
    float star = exp(-d * d / (width * width)) * radius / width * step(.95, seed);
    float halo = exp(-d * 17.) * step(.992, seed) * .34;
    color += vec3(.65, .8, 1.) * (star + halo) * (.5 + .25 * sin(uTime * .4 + seed * 100.));
  }
  return color;
}
vec3 nebula(vec2 p, float t) {
  float beat = uPulse * uIntensity;
  vec2 q = rotate(.38 + .08 * sin(t * .1)) * p;
  vec2 drift = vec2(t * .045, .09 * sin(t * .23));
  vec2 warp = vec2(fbm(q * 1.6 + drift), fbm(q * 1.6 + 5. - drift)) - .5;
  float cloud = fbm(q * 2.3 + warp * 2.8 + drift);
  float detail = fbm(q * 6. + warp * 4. - drift * 1.4);

  // Light catches the edges of a twisting lane of foreground dust.
  float spine = q.y + .19 * sin(q.x * 2.4 + t * .13) + warp.x * .7;
  float lane = abs(spine + .29 * (detail - .5)) - .085 - .19 * warp.y;
  float transmission = smoothstep(-.08, .07, lane);
  float veil = exp(-3.1 * spine * spine - .32 * q.x * q.x);
  float depth = smoothstep(.21, .8, cloud) * veil;
  float rim = exp(-abs(lane - .035) * 23.) * veil;
  float heat = smoothstep(-.74, .69, q.x + warp.y + .18 * sin(t * .17));
  vec3 gas = mix(vec3(.025, .23, .48), vec3(.73, .085, .14), heat);
  vec3 edge = mix(vec3(.18, .84, 1.), vec3(1., .54, .18), heat);
  vec3 col = vec3(.003, .005, .022) + gas * depth * (.14 + 2.6 * detail * transmission);
  col += edge * rim * (.12 + depth) * (.8 + .55 * beat);
  col += stars(p + drift * .04) * (1. - .85 * veil * (1. - transmission));

  // A young star shines through the cloud, with a narrow diffraction cross.
  vec2 s = p - vec2(.18 + .075 * sin(t * .14), .13 * cos(t * .18));
  float r = length(s);
  float flare = exp(-min(abs(s.x), abs(s.y)) * 460. - r * 17.);
  float light = .003 / (.001 + r * r * 3.) + .45 * flare;
  return col + vec3(1., .75, .48) * light * (.75 + .65 * beat);
}
vec3 waves(vec2 p, float t) {
  vec3 col = vec3(.002, .005, .016) + stars(p) * .14;
  p = rotate(-.22 + .08 * sin(t * .13)) * p;
  float beat = uPulse * uIntensity;
  float drift = .22 * (fbm(p * 1.35 + vec2(t * .08, -t * .1)) - .5);
  for (int i = 0; i < 5; i++) {
    float layer = float(i);
    float phase = p.x * 1.65 + t * (.24 + .025 * layer) + layer * .97;
    float fold = sin(phase + .65 * sin(p.x * 2. - t * .36));
    float curve = .29 * sin(phase) + .11 * sin(p.x * 3.1 - t * .24 + layer);
    float d = p.y - curve - (layer - 2.) * .185 - drift;
    // Narrow each ribbon as it turns edge-on and carry the sheen across the fold.
    float width = .045 + (.15 + .025 * beat) * abs(fold);
    float v = d / width;
    float body = 1. - smoothstep(.82, 1.04, abs(v));
    float rim = exp(-abs(abs(d) - width) * 105.);
    float sheen = exp(-abs(v - .74 * fold) * 4.);
    float thread = noise(vec2(p.x * 1.7 - t * .32, v * 26. + layer * 11.));
    vec3 dye = mix(vec3(.025, .76, .68), vec3(.55, .12, .95), layer * .25);
    vec3 light = mix(dye, vec3(.84, .98, 1.), .42);
    col *= 1. - body * .53;
    col += dye * (.07 * exp(-abs(v)) + body * (.055 + .16 * thread));
    col += light * (sheen * body * (.28 + .3 * thread) + rim * .48) * (1. + beat * .55);
  }
  return col;
}
vec3 fractal(vec2 p, float t) {
  // Fold a slowly twisting sector into six mirrored petals.
  float r = length(p);
  float beat = uPulse * uIntensity;
  float angle = atan(p.y, p.x + 1.e-7) + t * .055 + .32 * sin(r * 2.7 - t * .21);
  float sector = abs(mod(angle + .523599, 1.047198) - .523599);
  vec2 z = vec2(cos(sector), sin(sector)) * r * (1.38 + .12 * sin(t * .18));
  mat2 turn = rotate(.62 + .17 * sin(t * .13));
  vec2 offset = vec2(.86 + .09 * sin(t * .11), .51 + .07 * cos(t * .16));
  vec3 col = vec3(.008, .003, .026);
  float weight = 1.;
  float footprint = 2.8 / max(1., uResolution.y);
  for (int i = 0; i < 8; i++) {
    float layer = float(i);
    float scale = 1. / clamp(dot(z, z), .24, 2.5);
    z = turn * (abs(z) * scale - offset);
    // Track magnification so the finest filaments fade below pixel size.
    footprint *= scale;
    float width = .012 + footprint;
    float d = abs(length(z) - .72);
    float filament = .012 / width * exp(-d / width);
    float glow = exp(-d * 10.) / (1. + footprint * 8.);
    float light = .5 + .5 * cos(5. * r - t * .88 + layer * .9);
    vec3 tint = mix(vec3(.09, .73, .88), vec3(.66, .08, .58), .5 + .5 * sin(layer * 1.55 + t * .16));
    vec3 rim = mix(tint, vec3(1., .69, .32), light * light);
    col += weight * (tint * glow * .25 + rim * filament * (.64 + light * (.5 + beat)));
    weight *= .82;
  }
  return col * (1. + .32 * beat) / (1. + .36 * r * r);
}
${additionalEffects}
${scenes}
${vistas}
${studio}
vec3 effect(int preset, vec2 p, float t) {
  vec3 col;
  if (preset == 0) col = nebula(p, t);
  else if (preset == 1) col = waves(p, t);
  else if (preset == 2) col = fractal(p, t);
  else if (preset == 3) col = eclipse(p, t);
  else if (preset == 4) col = hyperdrive(p, t);
  else if (preset == 5) col = mercury(p, t);
  else if (preset == 6) col = ink(p, t);
  else if (preset == 7) col = crystal(p, t);
  else if (preset == 8) col = tidal(p, t);
  else if (preset == 9) col = lava(p, t);
  else if (preset == 10) col = dunes(p, t);
  else if (preset == 11) col = fireflies(p, t);
  else if (preset == 12) col = prism(p, t);
  else if (preset == 13) col = velocity(p, t);
  else if (preset == 14) col = lasers(p, t);
  else if (preset == 15) col = fireworks(p, t);
  else if (preset == 16) col = thunderstorm(p, t);
  else if (preset == 17) col = flames(p, t);
  else if (preset == 18) col = rainWindow(p, t);
  else if (preset == 19) col = gravityWell(p, t);
  else if (preset == 20) col = neonExpress(p, t);
  else if (preset == 21) col = moonJellies(p, t);
  else if (preset == 22) col = crimsonFlight(p, t);
  else if (preset == 23) {
    // The lower-resolution mip levels spread light around bright strands.
    col = textureLod(uKnot, vUv, 0.).rgb
        + textureLod(uKnot, vUv, 2.5).rgb * .65
        + textureLod(uKnot, vUv, 4.3).rgb * .38
        + vec3(.002, .002, .009);
  } else if (preset == 24) col = auroraFjord(p, t);
  else if (preset == 25) col = koiSanctuary(p, t);
  else if (preset == 26) col = sunkenCathedral(p, t);
  else if (preset == 27) {
    vec3 base = textureLod(uOrrery, vUv, 0.).rgb;
    vec3 b1 = max(textureLod(uOrrery, vUv, 2.6).rgb - .22, vec3(0.));
    vec3 b2 = max(textureLod(uOrrery, vUv, 4.4).rgb - .14, vec3(0.));
    col = base + b1 * .85 + b2 * .58;
  } else if (preset == 28) {
    vec3 base = textureLod(uFluid, vUv, 0.).rgb;
    vec3 b1 = max(textureLod(uFluid, vUv, 2.5).rgb - .15, vec3(0.));
    vec3 b2 = max(textureLod(uFluid, vUv, 4.2).rgb - .08, vec3(0.));
    col = base + b1 * .52 + b2 * .32;
  } else if (preset == 29) {
    col = textureLod(uSand, vUv, 0.).rgb + vec3(.004, .005, .009)
        + max(textureLod(uSand, vUv, 3.).rgb - .3, vec3(0.)) * .35
        + textureLod(uSand, vUv, 5.).rgb * .09;
  } else if (preset == 30) col = ferrofluid(p, t);
  else if (preset == 31) col = midnightVinyl(p, t);
  else if (preset == 32) {
    col = textureLod(uCoral, vUv, 0.).rgb
        + max(textureLod(uCoral, vUv, 3.).rgb - .25, vec3(0.)) * .4;
  } else {
    col = textureLod(uScope, vUv, 0.).rgb
        + textureLod(uScope, vUv, 2.6).rgb * .42
        + textureLod(uScope, vUv, 4.6).rgb * .34;
  }
  return col;
}
void main() {
  vec2 p = (vUv - .5) * 2. * effectExtent();
  float t = uTime;
  vec3 col = effect(uPreset, p, t);
  if (uTransition < 1. && uPreviousPreset != uPreset) {
    vec3 previous = effect(uPreviousPreset, p, t);
    // A soft, moving cloud mask dissolves between two live effects.
    // Its bounded range ensures exact endpoints without a flash or a dark frame.
    float progress = uTransition * uTransition * (3. - 2. * uTransition);
    float smoke = fbm(p * 1.8 + vec2(t * .06, -t * .04));
    float blend = smoothstep(smoke - .3, smoke + .3, mix(-.3, 1.3, progress));
    col = mix(previous, col, blend);
  }
  float vignette = 1. - .35 * smoothstep(.25, 1.35, length(vUv - .5) * 1.7);
  col *= vignette * (.65 + uIntensity * .8);
  col = 1. - exp(-col * 1.8);
  col = pow(max(col, vec3(0.)), vec3(.85));
  col += (hash(gl_FragCoord.xy) - .5) / 255.;
  gl_FragColor = vec4(col, 1.);
}
`;

export function createVisualizer(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const uniforms = {
    uResolution: { value: new THREE.Vector2(1, 1) },
    uTime: { value: 0 }, uIntensity: { value: .65 },
    uPulse: { value: 0 }, uPreset: { value: 0 },
    uPreviousPreset: { value: 0 }, uTransition: { value: 1 },
    uKnot: { value: null },
    uOrrery: { value: null },
    uFluid: { value: null },
    uSand: { value: null },
    uCoral: { value: null },
    uScope: { value: null },
  };
  const offscreen = new Map();
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader,
    depthTest: false, depthWrite: false,
  });
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));
  container.appendChild(renderer.domElement);
  const resize = () => {
    const width = container.clientWidth, height = container.clientHeight;
    // Limit fragment work on high-density displays; procedural clouds scale smoothly.
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5, Math.sqrt(1300000 / (width * height))));
    renderer.setSize(width, height);
    uniforms.uResolution.value.set(width, height);
  };
  new ResizeObserver(resize).observe(container);
  resize();
  return {
    render(time, intensity, pulse, preset, previousPreset = preset, transition = 1) {
      uniforms.uTime.value = time;
      uniforms.uIntensity.value = intensity;
      uniforms.uPulse.value = pulse;
      uniforms.uPreset.value = preset;
      uniforms.uPreviousPreset.value = previousPreset;
      uniforms.uTransition.value = transition;
      const isActive = (index) => preset === index || (transition < 1 && previousPreset === index);
      for (const { index, uniform, create } of offscreenPresets) {
        if (!isActive(index)) continue;
        if (!offscreen.has(index)) offscreen.set(index, create(renderer, camera, uniforms));
        uniforms[uniform].value = offscreen.get(index)();
      }
      renderer.render(scene, camera);
    },
  };
}
