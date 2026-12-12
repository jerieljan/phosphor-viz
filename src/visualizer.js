import * as THREE from 'three';
import { additionalEffects } from './effects.js';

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
varying vec2 vUv;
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
    float scale = 70. + float(i) * 55.;
    vec2 grid = p * scale;
    vec2 cell = floor(grid);
    float seed = hash(cell + float(i) * 30.);
    vec2 center = vec2(hash(cell + 4.1), hash(cell + 9.2));
    float d = length(fract(grid) - center);
    float star = exp(-d * d * 950.) * step(.975, seed);
    float halo = exp(-d * 25.) * step(.993, seed) * .3;
    color += vec3(.65, .8, 1.) * (star + halo) * (.5 + .25 * sin(uTime * .4 + seed * 100.));
  }
  return color;
}
vec3 nebula(vec2 p, float t) {
  vec2 q = rotate(-.35 + .04 * sin(t * .2)) * p;
  q *= 1.35;
  q += .22 * vec2(sin(q.y * 2. + t * .2), cos(q.x * 2. - t * .16));
  vec2 warp = vec2(fbm(q * 1.6 + vec2(t * .12, 0.)), fbm(q * 1.6 + vec2(5., -t * .1)));
  float cloud = fbm(q * 2.3 + warp * 3.4 + vec2(0., t * .09));
  float detail = fbm(q * 5. + warp * 5. - t * .05);
  float spine = q.y + .42 * sin(q.x * 1.5 + t * .12) + (warp.x - .5) * 1.8;
  float envelope = exp(-spine * spine * 1.3) * exp(-dot(q, q) * .15);
  float density = smoothstep(.28, .78, cloud) * envelope;
  float folds = pow(max(0., 1. - abs(cloud - .54) * 5.5), 5.) * envelope;
  vec3 cold = vec3(.025, .18, .34);
  vec3 warm = vec3(.65, .075, .18);
  vec3 gas = mix(cold, warm, smoothstep(-.65, .8, q.x + warp.y));
  vec3 col = gas * density * 2.7;
  col += mix(vec3(.08, .55, .72), vec3(1., .38, .17), smoothstep(-.7, .9, q.x)) * folds * detail * .9;
  col *= .55 + detail * 1.3;
  col += vec3(.4, .13, .24) * pow(density, 3.) * 2.;
  return col * (1. + uPulse * uIntensity * .24) + stars(p) * (1. - density * .65);
}
vec3 waves(vec2 p, float t) {
  vec3 col = vec3(.002, .008, .018);
  p = rotate(-.22) * p;
  float n = fbm(p * 1.7 + vec2(t * .08, -t * .1));
  for (int i = 0; i < 5; i++) {
    float layer = float(i);
    float curve = sin(p.x * 1.5 + t * .23 + layer * .65) * .28
                + sin(p.x * 2.7 - t * .13 + layer) * .1;
    float d = p.y - curve - (layer - 2.) * .18 - (n - .5) * .7;
    float body = exp(-d * d * (32. + layer * 9.));
    float lip = exp(-abs(d + .065) * 65.);
    float silk = fbm(vec2(p.x * 2. - t * .14, d * 8. + layer * 5.));
    vec3 tint = .5 + .5 * cos(vec3(.2, 1.6, 3.4) + layer * .65 + p.x * .25);
    col += tint * body * silk * .36;
    col += mix(vec3(.13, .8, .62), vec3(.5, .3, 1.), layer / 4.) * lip * .35;
  }
  return col * (1. + uPulse * uIntensity * .2) + stars(p) * .18;
}
vec3 fractal(vec2 p, float t) {
  vec2 z = rotate(t * .045) * p * 1.4;
  vec3 col = vec3(0.);
  float weight = 1.;
  for (int i = 0; i < 8; i++) {
    z = abs(z) / clamp(dot(z, z), .22, 2.5) - vec2(.82 + .1 * sin(t * .11), .64);
    z = rotate(.65 + t * .018) * z;
    float shape = exp(-abs(length(z) - .75) * 8.);
    float mist = exp(-dot(z, z) * 1.5);
    vec3 tint = .5 + .5 * cos(vec3(.3, 2., 4.) + float(i) * .62 + t * .06);
    col += (shape * .12 + mist * .08) * tint * weight;
    weight *= .86;
  }
  return col * (1.2 + uPulse * uIntensity * .3);
}
${additionalEffects}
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
  else col = flames(p, t);
  return col;
}
void main() {
  vec2 p = (vUv - .5) * 2.;
  p.x *= uResolution.x / uResolution.y;
  // Keep the field immersive on both wide and portrait screens.
  p *= mix(1., .75, step(uResolution.x, uResolution.y));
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
  };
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
      renderer.render(scene, camera);
    },
  };
}
