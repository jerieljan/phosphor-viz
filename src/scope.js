import * as THREE from 'three';

const sweeps = 40;
const samples = 1536;
const sweepSeconds = 0.03;

// Every corner of a tesseract joins four edges, so one closed path can trace
// all 32 edges without lifting the beam (Hierholzer's algorithm).
function tesseractPath() {
  const unused = Array.from({ length: 16 }, () => [1, 2, 4, 8]);
  const stack = [0], path = [];
  while (stack.length) {
    const corner = stack.at(-1);
    const axis = unused[corner].pop();
    if (axis === undefined) { path.push(stack.pop()); continue; }
    const next = corner ^ axis;
    unused[next].splice(unused[next].indexOf(axis), 1);
    stack.push(next);
  }
  return path;
}
const path = tesseractPath();

// Each sweep is a pure function of time, so afterglow needs no saved frames
// and a paused picture survives resizing.
const beamVertex = /* glsl */ `
uniform float uTime, uIntensity, uPulse;
uniform vec2 uSize;
varying vec2 vBeam;
varying float vLength, vSigma;
varying vec3 vLight;
const int path[${path.length}] = int[](${path.join(', ')});
const float TAU = 6.2831853;
mat2 turn(float a) { return mat2(cos(a), -sin(a), sin(a), cos(a)); }

vec3 trace(int shape, float s, float t, float kick) {
  float a = TAU * s;
  if (shape == 0) {
    float edge = s * 32.;
    int i = int(floor(edge)) % 32;
    ivec4 from = (ivec4(path[i]) >> ivec4(0, 1, 2, 3)) & 1;
    ivec4 to = (ivec4(path[i + 1]) >> ivec4(0, 1, 2, 3)) & 1;
    vec4 p = mix(vec4(from), vec4(to), fract(edge)) * 2. - 1.;
    p.xw = turn(t * .62) * p.xw;
    p.yz = turn(t * .41) * p.yz;
    p.zw = turn(t * .27) * p.zw;
    return p.xyz * (.78 + .14 * kick) / (2.55 - p.w);
  }
  if (shape == 1) {
    float b = a * 41. + t * 1.4;
    float tube = .27 + .055 * sin(a * 6. - t * 3.) + .12 * kick;
    vec3 p = vec3((.6 + tube * cos(b)) * vec2(cos(a), sin(a)), tube * sin(b));
    p.yz = turn(.95 + .5 * sin(t * .43)) * p.yz;
    p.xz = turn(t * .37) * p.xz;
    return p;
  }
  if (shape == 2) {
    float lap = a * 7.;
    float wave = sin(lap * 9. + t * 2.1) * (.5 + .5 * sin(a * 3. - t * 1.3))
               + .45 * sin(lap * 14. - t * 3.4);
    float r = .62 + .16 * sin(a + t * .7) + (.09 + .16 * kick) * wave;
    vec3 p = vec3(r * vec2(cos(lap), sin(lap)), .3 * cos(a));
    p.xz = turn(.45 * sin(t * .39)) * p.xz;
    return p;
  }
  if (shape == 3) {
    float turns = a * 26.;
    float bulge = .82 + (.035 + .1 * kick) * sin(a * 9. + t * 4.);
    vec3 p = bulge * vec3(sin(a) * cos(turns), cos(a), sin(a) * sin(turns));
    p.xy = turn(.41) * p.xy;
    p.yz = turn(t * .33) * p.yz;
    return p;
  }
  float detune = t * .31;
  vec3 p = vec3(sin(3. * a + detune), sin(4. * a + detune * 1.7), sin(5. * a - detune));
  p += (.1 + .16 * kick) * vec3(sin(31. * a + t), cos(27. * a - t), 0.);
  p.xz = turn(t * .23) * p.xz;
  return p * .64;
}

vec2 beam(float s, float t, float kick) {
  float slot = t / 7.;
  int shape = int(floor(slot)) % 5;
  float change = smoothstep(.8, 1., fract(slot));
  vec3 p = trace(shape, s, t, kick);
  if (change > 0.) {
    p = mix(p, trace((shape + 1) % 5, s, t, kick), change);
    // The beam loses lock while the signal changes.
    p.x += .1 * sin(change * 3.14159) * sin(s * TAU * 11. + t * 17.);
  }
  return p.xy * 3.4 / (3.4 - p.z) * .92;
}

void main() {
  int segment = gl_VertexID / 6;
  int corner = gl_VertexID % 6;
  int sweep = segment / ${samples};
  float s = float(segment % ${samples}) / ${samples}.;
  // Fix old sweeps in place and let only their brightness fall.
  float time = sweep == 0 ? uTime : (floor(uTime / ${sweepSeconds}) - float(sweep - 1)) * ${sweepSeconds};
  time = max(time, 0.);
  float age = uTime - time;
  float kick = uPulse * uIntensity * exp(-age * 9.);
  float scale = min(uSize.x, uSize.y) * .5;
  vec2 a = beam(s, time, kick) * scale;
  vec2 b = beam(s + 1. / ${samples}., time, kick) * scale;
  vec2 along = b - a;
  vLength = length(along);
  along = vLength > .0001 ? along / vLength : vec2(1., 0.);
  vSigma = max(.85, scale / 430. * (1. + age * 1.3));
  float side = corner == 0 || corner == 3 || corner == 5 ? -1. : 1.;
  float end = corner == 0 || corner == 1 || corner == 3 ? 0. : 1.;
  float reach = vSigma * 3.;
  vBeam = vec2(mix(-reach, vLength + reach, end), side * reach);
  vec2 at = a + along * vBeam.x + vec2(-along.y, along.x) * vBeam.y;
  gl_Position = vec4(at / (uSize * .5), 0., 1.);

  // P7 radar phosphor flashes blue, then glows yellow-green.
  float fade = 1. - float(sweep) / ${sweeps}.;
  vec3 flash = vec3(.3, .68, 1.) * (sweep == 0 ? 1.5 : .8 * exp(-age * 24.));
  vec3 glow = mix(vec3(.62, .82, .1), vec3(.2, .74, .16), smoothstep(0., .9, age))
            * .2 * exp(-age * 2.7) * fade;
  vLight = (flash + glow) * scale * .0034 * (.8 + .7 * uPulse * uIntensity);
}
`;

// Integrate the spot along each segment. Slow parts of the trace collect more
// electrons, so they glow brighter, as they do on a real tube.
const beamFragment = /* glsl */ `
varying vec2 vBeam;
varying float vLength, vSigma;
varying vec3 vLight;
float erfApprox(float x) {
  float a = abs(x);
  float d = 1. + a * (.278393 + a * (.230389 + a * a * .078108));
  d *= d;
  return sign(x) * (1. - 1. / (d * d));
}
void main() {
  float width = 1.41421 * vSigma;
  float across = exp(-vBeam.y * vBeam.y / (width * width));
  float along = erfApprox(vBeam.x / width) - erfApprox((vBeam.x - vLength) / width);
  gl_FragColor = vec4(vLight * across * along / max(vLength, .35), 1.);
}
`;

const faceFragment = /* glsl */ `
uniform vec2 uSize;
uniform float uTime, uPulse, uIntensity;
float line(float d, float width) { return exp(-d * d / (width * width)); }
void main() {
  float scale = min(uSize.x, uSize.y) * .5;
  vec2 p = (gl_FragCoord.xy - uSize * .5) / scale;
  vec2 bound = uSize * .5 / scale;
  // Bow the etched grid outward to suggest the curve of the glass.
  vec2 q = p * (1. + .018 * dot(p, p));
  float pixel = max(1.1 / scale, .0022);
  vec2 cell = abs(fract(q * 5. + .5) - .5) / 5.;
  float grid = max(line(cell.x, pixel), line(cell.y, pixel));
  vec2 tick = abs(fract(q * 25. + .5) - .5) / 25.;
  float ticks = line(tick.x, pixel) * step(abs(q.y), .018) + line(tick.y, pixel) * step(abs(q.x), .018);
  float axes = max(line(q.x, pixel), line(q.y, pixel));
  float lamp = .4 + .6 * exp(-1.6 * abs(abs(p.x) - bound.x));
  float glass = exp(-.55 * dot(p, p));
  vec3 col = vec3(.0035, .009, .008) + vec3(.004, .02, .017) * glass * (1. + 1.6 * uPulse * uIntensity);
  col += vec3(.14, .085, .028) * (grid * .42 + axes * .3 + ticks * .55) * lamp;
  // A faint window reflection lies across the upper glass.
  vec2 w = p - vec2(-.52 * bound.x, .62 * bound.y);
  w.x += .22 * w.y;
  vec2 pane = abs(w) - vec2(.3, .17);
  float mullion = smoothstep(.006, .016, abs(w.x)) * smoothstep(.006, .016, abs(w.y));
  col += vec3(.012, .017, .024) * (1. - smoothstep(-.02, .03, max(pane.x, pane.y))) * mullion;
  gl_FragColor = vec4(col, 1.);
}
`;

export function createPhosphorScope(renderer, camera, { uTime, uPulse, uIntensity }) {
  const size = new THREE.Vector2();
  const hasFloat = Boolean(renderer.extensions.get('EXT_color_buffer_float'));
  const target = new THREE.WebGLRenderTarget(1, 1, {
    // Forty faint sweeps need more precision than eight bits.
    type: hasFloat ? THREE.HalfFloatType : THREE.UnsignedByteType,
    depthBuffer: false,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
  });
  const uniforms = { uTime, uPulse, uIntensity, uSize: { value: size } };
  const face = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms,
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: faceFragment,
    depthTest: false, depthWrite: false,
  }));
  const geometry = new THREE.BufferGeometry();
  geometry.setDrawRange(0, sweeps * samples * 6);
  const beam = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms,
    vertexShader: beamVertex, fragmentShader: beamFragment,
    side: THREE.DoubleSide,
    transparent: true, blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    depthTest: false, depthWrite: false,
  }));
  beam.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(face, beam);
  return () => {
    renderer.getDrawingBufferSize(size);
    target.setSize(size.x, size.y);
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    return target.texture;
  };
}
