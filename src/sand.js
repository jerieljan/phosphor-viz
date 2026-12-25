import * as THREE from 'three';

const side = 512;
const step = 0.0125;
const modeSeconds = 6.5;
// Each entry holds the two wave counts and the sign that combines them.
const modes = [
  [3, 5, 1], [2, 5, -1], [4, 7, 1], [1, 6, 1], [5, 8, -1], [3, 4, 1], [2, 9, 1], [6, 7, 1],
];

// Displacement of a square plate with free edges, and its slope.
const plate = /* glsl */ `
uniform vec3 uModeA, uModeB;
uniform float uBlend;
vec3 figure(vec2 p, vec3 mode) {
  vec2 q = (p * .5 + .5) * 3.14159265;
  vec2 n = mode.xy;
  vec2 cx = cos(n * q.x), cy = cos(n * q.y);
  vec2 sx = sin(n * q.x), sy = sin(n * q.y);
  float u = cx.x * cy.y + mode.z * cx.y * cy.x;
  vec2 slope = -1.5707963 * vec2(n.x * sx.x * cy.y + mode.z * n.y * sx.y * cy.x,
                                 n.y * cx.x * sy.y + mode.z * n.x * cx.y * sy.x);
  return vec3(u, slope) * .5;
}
vec3 vibration(vec2 p) { return mix(figure(p, uModeA), figure(p, uModeB), uBlend); }
`;

const quadVertex = 'void main() { gl_Position = vec4(position.xy, 0., 1.); }';

// xy: position on the plate, z: height above it, w: vertical speed.
const grainFragment = /* glsl */ `
precision highp float;
precision highp int;
uniform sampler2D uGrains;
uniform float uShake;
uniform int uFrame;
${plate}
uvec3 scramble(uvec3 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return v;
}
void main() {
  ivec2 cell = ivec2(gl_FragCoord.xy);
  vec3 r = vec3(scramble(uvec3(cell, uFrame))) / 4294967295.;
  vec3 s = vec3(scramble(uvec3(cell.yx, uFrame + 7919))) / 4294967295.;
  if (uFrame == 0) { gl_FragColor = vec4(r.xy * 2. - 1., 0., 0.); return; }

  vec4 grain = texelFetch(uGrains, cell, 0);
  vec3 wave = vibration(grain.xy);
  float shake = abs(wave.x) * uShake;
  // Bounces scatter grains until they reach a line that does not move.
  float angle = 6.2831853 * r.x;
  grain.xy += vec2(cos(angle), sin(angle)) * sqrt(r.y) * shake * .027;
  grain.xy -= clamp(wave.x * wave.yz * uShake * .0021, -.011, .011);
  grain.w -= .0016;
  grain.z += grain.w;
  if (grain.z <= 0.) {
    grain.z = 0.;
    grain.w = shake * s.x * s.x * .031;
  }
  grain.xy = clamp(grain.xy, -1.98 - grain.xy, 1.98 - grain.xy);
  // Slowly replace grains so that no part of the plate runs bare.
  if (s.y < .0007) grain = vec4(r.xy * 2. - 1., .0, .012 * s.z);
  gl_FragColor = grain;
}
`;

const pointVertex = /* glsl */ `
uniform sampler2D uGrains;
uniform float uPixels, uPulse, uIntensity;
varying vec3 vLight;
${plate}
void main() {
  ivec2 cell = ivec2(gl_VertexID % ${side}, gl_VertexID / ${side});
  vec4 grain = texelFetch(uGrains, cell, 0);
  float seed = fract(sin(float(gl_VertexID) * .731) * 4375.54);
  vec3 wave = vibration(grain.xy);
  float ridge = exp(-wave.x * wave.x * 52.);
  float height = grain.z + .034 * ridge * seed;
  vec4 view = modelViewMatrix * vec4(grain.x, height, -grain.y, 1.);
  gl_Position = projectionMatrix * view;
  gl_PointSize = clamp((.0044 + .0034 * seed * seed) * uPixels / -view.z, 1.2, 14.);

  // Shade the resting grains as a rounded ridge along each still line.
  vec2 slope = 3.6 * ridge * wave.x * wave.yz;
  vec3 normal = normalize(vec3(slope.x, 1., -slope.y));
  float key = max(0., dot(normal, normalize(vec3(-.72, .52, -.46))));
  float rim = max(0., dot(normal, normalize(vec3(.8, .25, .5))));
  float lift = smoothstep(.0, .09, grain.z);
  vec3 dye = mix(vec3(.96, .56, .25), vec3(1., .88, .67), seed);
  dye = mix(dye, vec3(.35, .16, .09), step(.93, fract(seed * 57.)));
  vLight = dye * (vec3(1.08, .92, .74) * key * 1.25 + vec3(.1, .2, .42) * (rim + .22));
  vLight += dye * lift * (.35 + uPulse * uIntensity);
  // A few faces catch the lamp as mica would.
  vLight += vec3(1., .9, .7) * step(.988, fract(seed * 191.)) * (.5 + uPulse * uIntensity);
}
`;

const pointFragment = /* glsl */ `
varying vec3 vLight;
void main() {
  vec2 q = gl_PointCoord * 2. - 1.;
  float r = dot(q, q);
  if (r > 1.) discard;
  gl_FragColor = vec4(vLight * (1.12 - .5 * r - .25 * q.y), 1.);
}
`;

const slabVertex = /* glsl */ `
varying vec3 vWorld, vNormal;
void main() {
  vWorld = position;
  vNormal = normal;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}
`;

const slabFragment = /* glsl */ `
varying vec3 vWorld, vNormal;
uniform float uTime, uPulse, uIntensity;
${plate}
void main() {
  vec3 view = normalize(cameraPosition - vWorld);
  float beat = uPulse * uIntensity;
  vec3 col = vec3(.006, .009, .016);
  if (vNormal.y > .5) {
    vec3 wave = vibration(vec2(vWorld.x, -vWorld.z));
    // Tilt the mirror with the standing wave so moving areas flash.
    float swing = .05 + .11 * beat;
    vec3 normal = normalize(vec3(-wave.y * swing * .3, 1., wave.z * swing * .3));
    vec3 ray = reflect(-view, normal);
    float lamp = exp(-9. * length(ray - normalize(vec3(-.5, .55, -.66))));
    float window = exp(-5. * length(ray - normalize(vec3(.75, .42, -.5))));
    col += vec3(1., .55, .22) * lamp * .75 + vec3(.05, .2, .5) * window * .8;
    float motion = wave.x * wave.x;
    col += mix(vec3(.018, .05, .13), vec3(.24, .05, .11), step(0., wave.x))
         * motion * (.32 + 1.5 * beat);
    vec2 edge = abs(vWorld.xz);
    col += vec3(.5, .34, .2) * smoothstep(1.026, 1.034, max(edge.x, edge.y)) * .55;
  } else {
    col += vec3(.24, .15, .085) * (.35 + .65 * max(0., dot(vNormal, normalize(vec3(-.5, .1, .6)))));
  }
  gl_FragColor = vec4(col, 1.);
}
`;

const tableFragment = /* glsl */ `
varying vec3 vWorld;
uniform float uPulse, uIntensity;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x),
             mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y);
}
void main() {
  vec2 p = vWorld.xz;
  // The lamp stands behind the plate, so its shadow falls toward +x and +z.
  vec2 q = abs(p - vec2(.16, .1)) - .98;
  float shadow = length(max(q, 0.)) + min(max(q.x, q.y), 0.);
  float light = exp(-.34 * dot(p + vec2(.9, .7), p + vec2(.9, .7)));
  float stone = .55 * noise(p * 5.) + .3 * noise(p * 17.) + .3 * noise(p * 71.);
  vec3 col = vec3(.115, .066, .036) * light * (.45 + stone);
  col += vec3(.012, .022, .046) * exp(-.2 * dot(p - vec2(1.6, .4), p - vec2(1.6, .4))) * (.5 + stone);
  col *= .12 + .88 * smoothstep(-.06, .42, shadow);
  // Sound rolls outward across the table.
  float r = length(p);
  col *= 1. + 1.1 * uPulse * uIntensity * sin(r * 15. - (1. - uPulse) * 9.) * exp(-r * .5);
  gl_FragColor = vec4(col, 1.);
}
`;

export function createCymaticSand(renderer, flatCamera, { uTime, uPulse, uIntensity }) {
  renderer.extensions.get('EXT_color_buffer_float');
  const options = {
    type: THREE.FloatType, depthBuffer: false,
    minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter,
  };
  let read = new THREE.WebGLRenderTarget(side, side, options);
  let write = new THREE.WebGLRenderTarget(side, side, options);
  const target = new THREE.WebGLRenderTarget(1, 1, {
    samples: 4,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
  });
  const uGrains = { value: null };
  const mode = {
    uModeA: { value: new THREE.Vector3() }, uModeB: { value: new THREE.Vector3() }, uBlend: { value: 0 },
  };
  const uFrame = { value: 0 }, uShake = { value: 1 }, uPixels = { value: 1 };

  const update = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { uGrains, uFrame, uShake, ...mode },
    vertexShader: quadVertex, fragmentShader: grainFragment,
    depthTest: false, depthWrite: false,
  }));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 20);
  const geometry = new THREE.BufferGeometry();
  geometry.setDrawRange(0, side * side);
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms: { uGrains, uPixels, uPulse, uIntensity, ...mode },
    vertexShader: pointVertex, fragmentShader: pointFragment,
  }));
  points.frustumCulled = false;
  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(2.08, 0.05, 2.08).translate(0, -0.026, 0),
    new THREE.ShaderMaterial({
      uniforms: { uTime, uPulse, uIntensity, ...mode },
      vertexShader: slabVertex, fragmentShader: slabFragment,
    }),
  );
  const table = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 24).rotateX(-Math.PI / 2).translate(0, -0.2, 0),
    new THREE.ShaderMaterial({
      uniforms: { uPulse, uIntensity }, vertexShader: slabVertex, fragmentShader: tableFragment,
    }),
  );
  scene.add(table, slab, points);

  const setMode = (time) => {
    const position = Math.max(0, time) / modeSeconds;
    const index = Math.floor(position);
    mode.uModeA.value.fromArray(modes[index % modes.length]);
    mode.uModeB.value.fromArray(modes[(index + 1) % modes.length]);
    mode.uBlend.value = THREE.MathUtils.smoothstep(position - index, 0.76, 1);
  };
  const advance = (time, beat) => {
    setMode(time);
    uShake.value = 0.62 + 1.5 * beat;
    uGrains.value = read.texture;
    renderer.setRenderTarget(write);
    renderer.render(update, flatCamera);
    [read, write] = [write, read];
    uFrame.value++;
  };

  const size = new THREE.Vector2();
  let simulated;
  return () => {
    const time = uTime.value;
    const beat = uPulse.value * uIntensity.value;
    if (simulated === undefined) {
      // Let the sand settle first so the preset opens on a finished figure.
      for (let i = 260; i > 0; i--) advance(time - i * step * 0.2, 0.3);
      simulated = time;
    }
    // Skip the backlog after time spent on other presets.
    simulated = Math.max(simulated, time - step * 6);
    while (simulated + step <= time) {
      simulated += step;
      advance(simulated, beat);
    }
    setMode(time);
    uGrains.value = read.texture;

    renderer.getDrawingBufferSize(size);
    target.setSize(size.x, size.y);
    const aspect = size.x / size.y;
    const angle = 0.55 + time * 0.07;
    const tilt = 0.86 + 0.16 * Math.sin(time * 0.13);
    const distance = 4.5 * Math.max(1, 1.24 / aspect);
    camera.aspect = aspect;
    camera.position.set(
      Math.sin(angle) * Math.cos(tilt), Math.sin(tilt), Math.cos(angle) * Math.cos(tilt),
    ).multiplyScalar(distance);
    camera.lookAt(0, -0.12, 0);
    camera.updateProjectionMatrix();
    uPixels.value = size.y / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    return target.texture;
  };
}
