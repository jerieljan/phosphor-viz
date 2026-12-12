import * as THREE from 'three';

const strands = 54;
const samples = 3072;

// Vertex IDs form a regular grid along and around a trefoil. Keep the
// particles on the GPU so playback and seeking need no simulation history.
const vertexShader = /* glsl */ `
uniform float uTime, uIntensity, uPulse;
uniform vec2 uSize;
varying vec3 light;
mat2 turn(float a) { return mat2(cos(a), -sin(a), sin(a), cos(a)); }
void main() {
  float t = uTime;
  float beat = uPulse * uIntensity;
  float id = float(gl_VertexID);
  float row = floor(id / ${samples}.);
  float strand = row / ${strands}.;
  float seed = fract(sin(id * .127) * 4375.54);
  float a = 6.2831853 * (fract(id / ${samples}.) + .003 * row) + .18 * t;
  float twist = a * 3. + .53 * sin(2. * a - t * .68);
  float radius = .61 + (.29 + .075 * cos(t * .48)) * cos(twist);
  float z = .38 * sin(twist);
  float phase = 6.2831853 * strand + 7. * a + t * .55;
  float wave = .5 + .5 * cos(a * 8. - 2.5 * t);
  float width = .083 + .072 * wave + .046 * sin(phase * 3. - 2. * a);
  // The outer strands shed sparks which ride the same travelling wave.
  float sparks = step(.82, strand);
  width += sparks * seed * seed * (.34 + .22 * sin(a * 5. + t));
  radius += width * cos(phase);
  z += width * sin(phase);
  vec3 p = vec3(radius * cos(a * 2.), radius * sin(a * 2.), z);
  p.yz = turn(.72 * sin(.36 * t) + .29) * p.yz;
  p.xz = turn(.52 * sin(.23 * t)) * p.xz;
  p.xy = turn(t * .17) * p.xy;
  float depth = 3.8 / (3.8 - p.z);
  float scale = min(uSize.x, uSize.y);
  gl_Position = vec4(p.xy * depth * .79 * scale / uSize, 0., 1.);
  float focus = smoothstep(.14, .86, abs(p.z - .23));
  float size = 3.7 * depth + focus * 6. + sparks * seed * 3.;
  gl_PointSize = max(2., size * scale / 860.);
  float energy = pow(scale / (gl_PointSize * 235.), 2.);

  float tint = a * 3. + .87 * sin(6.2831853 * strand) - t * .74;
  vec3 dye = .5 + .5 * cos(tint + vec3(.1, 2.4, 4.1));
  dye = dye * dye * dye;
  float glint = pow(.5 + .5 * cos(a * 15. + row * .16 - 4. * t), 16.);
  light = dye * (.12 + .24 * wave + glint * (.64 + beat * 1.7));
  light *= mix(1., .13 + 2.4 * pow(seed, 9.), sparks) * energy * depth;
}
`;

const fragmentShader = /* glsl */ `
varying vec3 light;
void main() {
  vec2 q = gl_PointCoord - .5;
  gl_FragColor = vec4(light * exp(-18. * dot(q, q)), 1.);
}
`;

export function createSignalKnot(renderer, camera, { uTime, uPulse, uIntensity }) {
  const size = new THREE.Vector2();
  const target = new THREE.WebGLRenderTarget(1, 1, {
    depthBuffer: false,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setDrawRange(0, strands * samples);
  const material = new THREE.ShaderMaterial({
    uniforms: { uTime, uPulse, uIntensity, uSize: { value: size } },
    vertexShader, fragmentShader,
    depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  return () => {
    renderer.getDrawingBufferSize(size);
    target.setSize(size.x, size.y);
    renderer.setRenderTarget(target);
    renderer.render(points, camera);
    renderer.setRenderTarget(null);
    return target.texture;
  };
}
