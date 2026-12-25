import * as THREE from 'three';

const shortSide = 352;
const stepsPerSecond = 780;
const ringCount = 3;

const quadVertex = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }
`;

// Two soft fields choose between branching, winding and dividing growth.
const habitat = /* glsl */ `
vec2 habitat(vec2 p, float t) {
  float a = sin(p.x * 2.1 + t * .13 + 1.7 * sin(p.y * 1.3 - t * .09));
  float b = sin(p.y * 2.6 - t * .11 + 1.4 * sin(p.x * 1.7 + t * .07) + 2.);
  return .5 + .5 * vec2(a, b);
}
`;

// Gray-Scott reaction: x is the nutrient, y the growth that consumes it, and
// z a slow average of y that records how long the tissue has been alive.
const reactFragment = /* glsl */ `
precision highp float;
uniform sampler2D uState;
uniform vec2 uTexel;
uniform float uTime, uReset;
uniform vec4 uRings[${ringCount}];
varying vec2 vUv;
${habitat}
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  vec2 p = (vUv - .5) / uTexel / ${shortSide / 2}.;
  if (uReset > .5) {
    vec2 cell = floor(vUv / uTexel / 9.);
    float seed = step(.8, hash(cell));
    gl_FragColor = vec4(1. - .5 * seed, .3 * seed, 0., 1.);
    return;
  }
  vec3 state = texture2D(uState, vUv).xyz;
  vec2 e = uTexel;
  vec2 sides = texture2D(uState, vUv + vec2(e.x, 0.)).xy + texture2D(uState, vUv - vec2(e.x, 0.)).xy
             + texture2D(uState, vUv + vec2(0., e.y)).xy + texture2D(uState, vUv - vec2(0., e.y)).xy;
  vec2 corners = texture2D(uState, vUv + e).xy + texture2D(uState, vUv - e).xy
               + texture2D(uState, vUv + vec2(e.x, -e.y)).xy + texture2D(uState, vUv + vec2(-e.x, e.y)).xy;
  vec2 spread = sides * .2 + corners * .05 - state.xy;

  vec2 zone = habitat(p, uTime);
  float feed = mix(.0355, .0555, zone.x);
  float kill = mix(.0602, .0622, zone.x) + .0019 * smoothstep(.55, 1., zone.y);
  // Each beat sends out a ring that starves the tissue. It regrows behind.
  for (int i = 0; i < ${ringCount}; i++) {
    float d = (length(p - uRings[i].xy) - uRings[i].z) / .075;
    kill += .017 * uRings[i].w * exp(-d * d);
  }
  float grow = state.x * state.y * state.y;
  state.x += spread.x - grow + feed * (1. - state.x);
  state.y += .5 * spread.y + grow - (kill + feed) * state.y;
  // Spores keep every region from staying empty.
  float spore = step(.99994, hash(floor(vUv / uTexel / 3.) + fract(uTime * 3.7) * 91.));
  state.y = max(state.y, .4 * spore);
  state.z = mix(state.z, state.y, .0035);
  gl_FragColor = vec4(clamp(state, 0., 1.), 1.);
}
`;

const copyFragment = /* glsl */ `
precision highp float;
uniform sampler2D uState;
varying vec2 vUv;
void main() { gl_FragColor = texture2D(uState, vUv); }
`;

const reefFragment = /* glsl */ `
precision highp float;
uniform sampler2D uState;
uniform vec2 uTexel;
uniform float uTime, uPulse, uIntensity;
uniform vec4 uRings[${ringCount}];
varying vec2 vUv;
${habitat}
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x),
             mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y);
}
// Cubic filtering hides the simulation grid in the reflections.
vec3 smoothState(vec2 uv) {
  vec2 q = uv / uTexel - .5;
  vec2 f = fract(q);
  q -= f;
  vec2 f2 = f * f, f3 = f2 * f;
  vec2 w0 = (1. - f) * (1. - f) * (1. - f) / 6.;
  vec2 w1 = (4. - 6. * f2 + 3. * f3) / 6.;
  vec2 w3 = f3 / 6.;
  vec2 w2 = 1. - w0 - w1 - w3;
  vec2 g0 = w0 + w1, g1 = w2 + w3;
  vec2 a = (q - .5 + w1 / g0) * uTexel, b = (q + 1.5 + w3 / g1) * uTexel;
  return (texture2D(uState, a).xyz * g0.x + texture2D(uState, vec2(b.x, a.y)).xyz * g1.x) * g0.y
       + (texture2D(uState, vec2(a.x, b.y)).xyz * g0.x + texture2D(uState, b).xyz * g1.x) * g1.y;
}
float relief(float v) { return smoothstep(.03, .36, v); }
void main() {
  vec2 p = (vUv - .5) / uTexel / ${shortSide / 2}.;
  float beat = uPulse * uIntensity;
  vec3 state = smoothState(vUv);
  float h = relief(state.y);
  vec2 e = uTexel;
  float dx = relief(smoothState(vUv + vec2(e.x, 0.)).y) - relief(smoothState(vUv - vec2(e.x, 0.)).y);
  float dy = relief(smoothState(vUv + vec2(0., e.y)).y) - relief(smoothState(vUv - vec2(0., e.y)).y);
  // Fine pits read as polyps on the crowns.
  float polyp = noise(p * 118.) * noise(p * 71. + 9.);
  vec2 grain = vec2(noise(p * 95. + 3.), noise(p * 95. + 31.)) - .5;
  vec3 normal = normalize(vec3(-vec2(dx, dy) * 2.3 - grain * .34 * h, 1.));

  // The lamp circles overhead while its light ripples through the water.
  vec2 lamp = vec2(cos(uTime * .21), sin(uTime * .27)) * vec2(1.1, .7);
  vec3 light = normalize(vec3(lamp - p, .95));
  float shade = 1.;
  for (int i = 1; i <= 7; i++) {
    float s = float(i);
    float over = relief(texture2D(uState, vUv + light.xy * uTexel * s * 1.7).y) - h - s * .085;
    shade = min(shade, 1. - smoothstep(0., .4, over) * .85);
  }
  float ripple = noise(p * 4.2 + vec2(uTime * .33, 0.)) - noise(p * 4.2 + vec2(3.1, uTime * .29));
  float caustic = exp(-abs(ripple) * 9.);

  vec2 zone = habitat(p, uTime);
  vec3 warm = mix(vec3(1.05, .16, .11), vec3(1.1, .4, .07), zone.y);
  vec3 cool = mix(vec3(.42, .09, .62), vec3(.03, .5, .5), zone.y);
  vec3 tissue = mix(cool, warm, smoothstep(.22, .72, zone.x));
  vec3 tip = mix(vec3(.55, 1.1, .8), vec3(1.2, .92, .6), smoothstep(.2, .7, zone.x));
  // New growth is pale; settled tissue takes on its full color.
  float young = smoothstep(.035, .17, state.y - state.z);
  vec3 bed = mix(vec3(.004, .017, .035), vec3(.012, .05, .066), noise(p * 7.) * .6 + state.x * .3);
  vec3 skin = mix(tissue * (.45 + .55 * h), tip, smoothstep(.74, 1., h) * .42 + young * .45);
  skin *= 1. - .5 * polyp * h;
  vec3 col = mix(bed, skin, smoothstep(.08, .42, h));

  float falloff = 1.3 / (1. + .32 * dot(lamp - p, lamp - p));
  float diffuse = max(0., dot(normal, light));
  float wrap = max(0., (dot(normal, light) + .55) / 1.55);
  vec3 lit = vec3(1.08, 1., .88) * diffuse * shade * (.72 + .9 * caustic) * falloff;
  lit += vec3(.05, .12, .19) * (.45 + .55 * normal.y);
  lit += tissue * wrap * wrap * h * .22;
  col *= lit * 1.25;
  float gloss = pow(max(0., dot(normal, normalize(light + vec3(0., 0., 1.)))), 58.);
  col += vec3(.8, .95, 1.) * gloss * shade * h * falloff * .5;
  // Living edges fluoresce, most strongly where a beat has just passed.
  float edge = exp(-pow((h - .42) * 5., 2.));
  float wake = 0.;
  for (int i = 0; i < ${ringCount}; i++) {
    float d = length(p - uRings[i].xy) - uRings[i].z;
    wake += uRings[i].w * exp(-abs(d) * 9.);
  }
  col += mix(vec3(.05, .7, .62), vec3(1., .3, .16), zone.x) * edge * (.07 + .12 * beat + .55 * wake);
  gl_FragColor = vec4(col, 1.);
}
`;

export function createLivingCoral(renderer, camera, { uTime, uPulse, uIntensity }) {
  renderer.extensions.get('EXT_color_buffer_float');
  const createState = (width, height, type, filter) => new THREE.WebGLRenderTarget(width, height, {
    type, depthBuffer: false, minFilter: filter, magFilter: filter,
  });
  const target = new THREE.WebGLRenderTarget(1, 1, {
    depthBuffer: false,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
  });
  const uState = { value: null }, uTexel = { value: new THREE.Vector2() };
  const uReset = { value: 0 }, uClock = { value: 0 };
  const rings = Array.from({ length: ringCount }, () => new THREE.Vector4(0, 0, 9, 0));
  const uRings = { value: rings };
  const makeMaterial = (fragmentShader, uniforms) => new THREE.ShaderMaterial({
    uniforms, vertexShader: quadVertex, fragmentShader, depthTest: false, depthWrite: false,
  });
  const react = makeMaterial(reactFragment, { uState, uTexel, uReset, uRings, uTime: uClock });
  const copy = makeMaterial(copyFragment, { uState });
  const reef = makeMaterial(reefFragment, { uState, uTexel, uRings, uTime, uPulse, uIntensity });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  const draw = (material, source, destination) => {
    quad.material = material;
    uState.value = source?.texture ?? null;
    renderer.setRenderTarget(destination);
    renderer.render(quad, camera);
  };

  let read, write, filtered;
  const step = () => {
    draw(react, read, write);
    [read, write] = [write, read];
  };
  const fit = (aspect) => {
    const width = Math.round(shortSide * Math.max(1, aspect));
    const height = Math.round(shortSide * Math.max(1, 1 / aspect));
    if (read?.width === width && read.height === height) return;
    const old = [read, write, filtered];
    const previous = read;
    read = createState(width, height, THREE.FloatType, THREE.NearestFilter);
    write = createState(width, height, THREE.FloatType, THREE.NearestFilter);
    // Half-float textures can be filtered without an optional extension.
    filtered = createState(width, height, THREE.HalfFloatType, THREE.LinearFilter);
    uTexel.value.set(1 / width, 1 / height);
    // Stretch the existing reef to the new shape. It regrows at the right scale.
    if (previous) draw(copy, previous, read);
    for (const item of old) item?.dispose();
  };

  const size = new THREE.Vector2();
  let simulated, previousPulse = 0, nextRing = 0, remainder = 0;
  return () => {
    renderer.getDrawingBufferSize(size);
    const aspect = size.x / size.y;
    fit(aspect);
    const time = uTime.value;
    uClock.value = time;
    if (simulated === undefined) {
      uReset.value = 1;
      step();
      uReset.value = 0;
      for (let i = 0; i < 2600; i++) step();
      simulated = time;
    }
    const elapsed = Math.min(0.05, Math.max(0, time - simulated));
    simulated = time;
    if (elapsed > 0) {
      if (uPulse.value > previousPulse + 0.25 && rings[nextRing].w < 0.12) {
        const reach = [Math.max(1, aspect), Math.max(1, 1 / aspect)];
        const angle = time * 2.4;
        rings[nextRing].set(
          Math.cos(angle) * reach[0] * 0.7, Math.sin(angle * 1.3) * reach[1] * 0.7,
          0, uPulse.value * (0.4 + 0.6 * uIntensity.value),
        );
        nextRing = (nextRing + 1) % ringCount;
      }
      for (const ring of rings) {
        ring.z += elapsed * 0.62;
        ring.w *= Math.exp(-elapsed * 0.85);
      }
      remainder += elapsed * stepsPerSecond;
      for (; remainder >= 1; remainder--) step();
    }
    previousPulse = uPulse.value;

    draw(copy, read, filtered);
    target.setSize(size.x, size.y);
    draw(reef, filtered, target);
    renderer.setRenderTarget(null);
    return target.texture;
  };
}
