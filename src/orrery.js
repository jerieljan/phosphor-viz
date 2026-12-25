import * as THREE from 'three';

function createGearGeometry(innerRadius, outerRadius, teeth, depth) {
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;
  const rootR = outerRadius - 0.055;
  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.18;
    const a2 = a0 + step * 0.34;
    const a3 = a0 + step * 0.62;
    const a4 = a0 + step * 0.78;
    const p0x = Math.cos(a0) * rootR, p0y = Math.sin(a0) * rootR;
    if (i === 0) shape.moveTo(p0x, p0y);
    else shape.lineTo(p0x, p0y);
    shape.lineTo(Math.cos(a1) * rootR, Math.sin(a1) * rootR);
    shape.lineTo(Math.cos(a2) * outerRadius, Math.sin(a2) * outerRadius);
    shape.lineTo(Math.cos(a3) * outerRadius, Math.sin(a3) * outerRadius);
    shape.lineTo(Math.cos(a4) * rootR, Math.sin(a4) * rootR);
  }
  shape.closePath();

  const hole = new THREE.Path();
  hole.absarc(0, 0, innerRadius, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 2,
    curveSegments: 16,
  });
  geo.center();
  geo.rotateX(Math.PI / 2);
  return geo;
}

const brassVertex = /* glsl */ `
varying vec3 vNormal;
varying vec3 vWorldPos;
varying vec3 vLocalPos;
void main() {
  vLocalPos = position;
  vec4 wp = modelMatrix * vec4(position, 1.);
  vWorldPos = wp.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const brassFragment = /* glsl */ `
precision highp float;
uniform float uTime, uPulse, uIntensity, uTickCount;
uniform vec3 uBaseColor;
varying vec3 vNormal;
varying vec3 vWorldPos;
varying vec3 vLocalPos;

void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(cameraPosition - vWorldPos);
  float beat = uPulse * uIntensity;

  // Radial astrolabe degree markings etched into the brass.
  float ang = atan(vLocalPos.z, vLocalPos.x);
  float major = smoothstep(.93, .99, cos(ang * uTickCount));
  float minor = smoothstep(.95, .995, cos(ang * uTickCount * 5.));
  float groove = smoothstep(.84, .97, abs(sin(length(vLocalPos.xz) * 28.)));
  float etch = clamp(major * .85 + minor * .4 + groove * .22, 0., 1.);
  float grain = .94 + .06 * sin(ang * 140. + vLocalPos.y * 90.);

  // Primary warm light radiating from the central star at the origin.
  vec3 toSun = -vWorldPos;
  float sunDist = length(toSun);
  vec3 Lsun = toSun / max(sunDist, .001);
  vec3 Hsun = normalize(Lsun + V);
  float sunAtten = 1.65 / (1. + sunDist * sunDist * .34);
  float sunDiff = max(0., dot(N, Lsun));
  float sunSpec = pow(max(0., dot(N, Hsun)), 46.);

  // Secondary cool observatory skylight & grazing rim light.
  vec3 Lsky = normalize(vec3(-.55, .82, .35));
  vec3 Hsky = normalize(Lsky + V);
  float skyDiff = max(0., dot(N, Lsky));
  float skySpec = pow(max(0., dot(N, Hsky)), 28.);
  float fresnel = pow(1. - max(0., dot(N, V)), 3.2);

  vec3 metal = uBaseColor * grain * (1. - etch * .46);
  vec3 sunLight = vec3(1.15, .78, .36) * sunAtten * (1. + .38 * beat);
  vec3 skyLight = vec3(.28, .48, .82);

  vec3 col = metal * (.08 + sunDiff * sunLight * .88 + skyDiff * skyLight * .42);
  col += mix(metal, vec3(1., .92, .74), .55) * sunSpec * sunLight * 1.2;
  col += vec3(.58, .78, 1.) * (skySpec * .42 + fresnel * .34);

  // Traveling luminous pulse along the etched degree ticks on each beat.
  float wave = pow(.5 + .5 * sin(ang * 2. - uTime * 1.45 + sunDist), 6.);
  col += vec3(1.05, .66, .2) * etch * (.1 + .72 * wave * (.32 + beat));
  gl_FragColor = vec4(col, 1.);
}
`;

const sunVertex = /* glsl */ `
varying vec3 vNormal;
varying vec3 vPos;
varying vec3 vWorldPos;
void main() {
  vPos = position;
  vec4 wp = modelMatrix * vec4(position, 1.);
  vWorldPos = wp.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const sunFragment = /* glsl */ `
precision highp float;
uniform float uTime, uPulse, uIntensity;
varying vec3 vNormal;
varying vec3 vPos;
varying vec3 vWorldPos;

float hash3(vec3 p) {
  return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
}
float noise3(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(
    mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x),
        mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x),
        mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y),
    f.z
  );
}
void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(cameraPosition - vWorldPos);
  float beat = uPulse * uIntensity;
  vec3 q = normalize(vPos) * 3.8 + vec3(uTime * .28, -uTime * .19, uTime * .22);
  float g = noise3(q) * .55 + noise3(q * 2.1 - uTime * .35) * .3 + noise3(q * 4.5 + uTime * .5) * .15;
  float ndv = max(0., dot(N, V));
  float limb = pow(1. - ndv, 2.2);
  vec3 core = mix(vec3(1., .36, .04), vec3(1.35, .94, .48), smoothstep(.24, .78, g));
  core = mix(core, vec3(1.5, 1.32, .96), smoothstep(.55, .92, g) * ndv);
  vec3 col = core * (1. + .36 * beat) + vec3(1.3, .55, .12) * limb * (.9 + .6 * beat);
  gl_FragColor = vec4(col, 1.);
}
`;

const haloVertex = /* glsl */ `
varying vec3 vNormal;
varying vec3 vWorldPos;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.);
  vWorldPos = wp.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const haloFragment = /* glsl */ `
precision highp float;
uniform float uPulse, uIntensity;
varying vec3 vNormal;
varying vec3 vWorldPos;
void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(cameraPosition - vWorldPos);
  float rim = pow(max(0., dot(N, V)), 3.2);
  float beat = uPulse * uIntensity;
  vec3 col = mix(vec3(.95, .28, .04), vec3(1.2, .84, .34), rim);
  gl_FragColor = vec4(col * rim * (.62 + .42 * beat), 1.);
}
`;

const planetVertex = /* glsl */ `
varying vec3 vNormal;
varying vec3 vWorldPos;
varying vec3 vLocalPos;
void main() {
  vLocalPos = normalize(position);
  vec4 wp = modelMatrix * vec4(position, 1.);
  vWorldPos = wp.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const planetFragment = /* glsl */ `
precision highp float;
uniform vec3 uColorA, uColorB, uAtmo;
uniform float uBands, uTime, uPulse, uIntensity;
varying vec3 vNormal;
varying vec3 vWorldPos;
varying vec3 vLocalPos;

void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(cameraPosition - vWorldPos);
  vec3 L = normalize(-vWorldPos);
  float beat = uPulse * uIntensity;

  float lat = vLocalPos.y;
  float lon = atan(vLocalPos.z, vLocalPos.x);
  float swirl = sin(lat * uBands + .65 * sin(lon * 3. + lat * 4. + uTime * .35)) * .5 + .5;
  float detail = sin(lon * 7. - lat * 11. + uTime * .22) * .5 + .5;
  vec3 albedo = mix(uColorA, uColorB, clamp(swirl * .72 + detail * .28, 0., 1.));

  float ndl = max(0., dot(N, L));
  float wrap = smoothstep(-.22, .85, dot(N, L));
  float spec = pow(max(0., dot(N, normalize(L + V))), 26.);
  float fresnel = pow(1. - max(0., dot(N, V)), 3.);

  vec3 col = albedo * (.09 + wrap * 1.15 * (1. + .28 * beat))
           + vec3(1., .9, .72) * spec * .45 * ndl
           + uAtmo * fresnel * (.55 + .55 * wrap + .35 * beat);
  gl_FragColor = vec4(col, 1.);
}
`;

const ringVertex = /* glsl */ `
varying vec3 vWorldPos;
varying vec3 vLocalPos;
void main() {
  vLocalPos = position;
  vec4 wp = modelMatrix * vec4(position, 1.);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const ringFragment = /* glsl */ `
precision highp float;
uniform float uPulse, uIntensity;
varying vec3 vLocalPos;
varying vec3 vWorldPos;
void main() {
  float r = length(vLocalPos.xy);
  float u = clamp((r - .5) / .48, 0., 1.);
  float bands = .55 + .45 * sin(u * 42.) * cos(u * 17.);
  float cassini = 1. - smoothstep(.018, .048, abs(u - .56));
  float edge = smoothstep(0., .09, u) * smoothstep(1., .88, u);
  float alpha = edge * (1. - cassini * .88) * (.38 + .48 * bands);
  float beat = uPulse * uIntensity;
  vec3 col = mix(vec3(.96, .74, .44), vec3(.64, .82, 1.), u * .45);
  float lit = .5 + .5 * smoothstep(-.35, .45, dot(normalize(-vWorldPos), normalize(vec3(vLocalPos.x, 0., vLocalPos.y))));
  gl_FragColor = vec4(col * lit * (1.05 + .35 * beat), alpha);
}
`;

const trackVertex = /* glsl */ `
varying float vAngle;
void main() {
  vAngle = atan(position.z, position.x);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}
`;

const trackFragment = /* glsl */ `
precision highp float;
uniform float uHeadAngle, uPulse, uIntensity;
uniform vec3 uColor;
varying float vAngle;
void main() {
  float beat = uPulse * uIntensity;
  float diff = mod(uHeadAngle - vAngle + 6.2831853, 6.2831853);
  float wake = exp(-diff * 1.45) * smoothstep(0., .06, diff);
  float glow = .13 + wake * (.95 + .55 * beat);
  gl_FragColor = vec4(uColor * glow, glow);
}
`;

const pointVertex = /* glsl */ `
attribute vec3 color;
attribute float aSize;
uniform float uPixelScale;
varying vec3 vColor;
void main() {
  vColor = color;
  vec4 mv = modelViewMatrix * vec4(position, 1.);
  gl_PointSize = clamp(aSize * uPixelScale / max(-mv.z, 1.), 1.5, 16.);
  gl_Position = projectionMatrix * mv;
}
`;

const pointFragment = /* glsl */ `
precision highp float;
varying vec3 vColor;
void main() {
  vec2 q = gl_PointCoord - .5;
  float r2 = dot(q, q);
  if (r2 > .25) discard;
  float glow = exp(-r2 * 18.) + .35 * exp(-r2 * 6.);
  gl_FragColor = vec4(vColor * glow, glow);
}
`;

export function createCelestialOrrery(renderer, _orthoCamera, { uTime, uPulse, uIntensity }) {
  const size = new THREE.Vector2();
  const target = new THREE.WebGLRenderTarget(1, 1, {
    depthBuffer: true,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
  });

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x020309);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 120);

  const root = new THREE.Group();
  scene.add(root);

  const makeBrassMat = (hex, ticks) => new THREE.ShaderMaterial({
    uniforms: {
      uTime, uPulse, uIntensity,
      uTickCount: { value: ticks },
      uBaseColor: { value: new THREE.Color(hex) },
    },
    vertexShader: brassVertex,
    fragmentShader: brassFragment,
  });

  const pixelScale = { value: 360 };
  const starCount = 2400;
  const starPos = new Float32Array(starCount * 3);
  const starCol = new Float32Array(starCount * 3);
  const starSizes = new Float32Array(starCount);
  let seed = 1337;
  const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  for (let i = 0; i < starCount; i++) {
    const theta = rand() * Math.PI * 2;
    const phi = Math.acos(2 * rand() - 1);
    const r = 18 + rand() * 34;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi);
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    const tint = rand();
    const bright = 0.28 + Math.pow(rand(), 2.2) * 0.72;
    starCol[i * 3] = bright * (tint < 0.25 ? 1.0 : 0.78);
    starCol[i * 3 + 1] = bright * (tint < 0.25 ? 0.84 : 0.88);
    starCol[i * 3 + 2] = bright * (tint < 0.25 ? 0.65 : 1.0);
    starSizes[i] = 0.14 + Math.pow(rand(), 3) * 0.34;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSizes, 1));
  scene.add(new THREE.Points(starGeo, new THREE.ShaderMaterial({
    uniforms: { uPixelScale: pixelScale },
    vertexShader: pointVertex,
    fragmentShader: pointFragment,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  })));

  // Delicate golden ecliptic motes orbiting inside the orrery plane.
  const moteCount = 900;
  const motePos = new Float32Array(moteCount * 3);
  const moteCol = new Float32Array(moteCount * 3);
  const moteSizes = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    const a = rand() * Math.PI * 2;
    const r = 0.95 + Math.pow(rand(), 0.85) * 3.85;
    motePos[i * 3] = Math.cos(a) * r;
    motePos[i * 3 + 1] = (rand() - 0.5) * 0.45 * (1.2 / (0.6 + r * 0.25));
    motePos[i * 3 + 2] = Math.sin(a) * r;
    const b = 0.35 + rand() * 0.5;
    moteCol[i * 3] = b * 1.0;
    moteCol[i * 3 + 1] = b * 0.82;
    moteCol[i * 3 + 2] = b * 0.48;
    moteSizes[i] = 0.055 + rand() * 0.075;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  moteGeo.setAttribute('color', new THREE.BufferAttribute(moteCol, 3));
  moteGeo.setAttribute('aSize', new THREE.BufferAttribute(moteSizes, 1));
  const dustRing = new THREE.Points(moteGeo, new THREE.ShaderMaterial({
    uniforms: { uPixelScale: pixelScale },
    vertexShader: pointVertex,
    fragmentShader: pointFragment,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  root.add(dustRing);

  // Central incandescent star + volumetric corona halo.
  const sunMesh = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.54, 4),
    new THREE.ShaderMaterial({
      uniforms: { uTime, uPulse, uIntensity },
      vertexShader: sunVertex,
      fragmentShader: sunFragment,
    }),
  );
  root.add(sunMesh);

  const haloMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.18, 32, 32),
    new THREE.ShaderMaterial({
      uniforms: { uPulse, uIntensity },
      vertexShader: haloVertex,
      fragmentShader: haloFragment,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    }),
  );
  root.add(haloMesh);

  // Central meridian spindle & clockwork base hub.
  const warmBrass = makeBrassMat(0xc89542, 24);
  const darkBronze = makeBrassMat(0x7c5c32, 36);
  const paleGold = makeBrassMat(0xe2b866, 18);

  const spindle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 6.2, 16), darkBronze);
  root.add(spindle);
  for (const yCap of [-3.1, 3.1]) {
    const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), paleGold);
    finial.position.y = yCap;
    root.add(finial);
  }

  // Three interlocking toothed clockwork gears beneath the star.
  const gearBronze = makeBrassMat(0x8a5e28, 24);
  const mainGear = new THREE.Mesh(createGearGeometry(0.32, 0.78, 24, 0.055), gearBronze);
  mainGear.position.y = -0.96;
  root.add(mainGear);

  const pinions = [];
  for (let i = 0; i < 3; i++) {
    const angle = (i * Math.PI * 2) / 3 + 0.35;
    const pinion = new THREE.Mesh(createGearGeometry(0.11, 0.42, 12, 0.055), warmBrass);
    pinion.position.set(Math.cos(angle) * 1.15, -0.96, Math.sin(angle) * 1.15);
    root.add(pinion);
    pinions.push(pinion);
  }

  // Four nested counter-rotating etched armillary rings.
  const ringSpecs = [
    { radius: 1.56, tube: 0.042, mat: paleGold, speed: [0.22, 0.14, 0.08] },
    { radius: 2.28, tube: 0.05, mat: warmBrass, speed: [-0.15, 0.19, -0.06] },
    { radius: 3.06, tube: 0.056, mat: darkBronze, speed: [0.11, -0.13, 0.09] },
    { radius: 3.74, tube: 0.048, mat: warmBrass, speed: [-0.07, 0.09, -0.05] },
  ];
  const armillaryRings = ringSpecs.map((spec, idx) => {
    const g = new THREE.Group();
    const torus = new THREE.Mesh(new THREE.TorusGeometry(spec.radius, spec.tube, 18, 96), spec.mat);
    torus.rotation.x = Math.PI / 2;
    torus.scale.set(1, 1, 2.3);
    g.add(torus);
    // Add thin decorative cardinal pins along each ring.
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      const pin = new THREE.Mesh(new THREE.SphereGeometry(spec.tube * 1.45, 12, 12), paleGold);
      pin.position.set(Math.cos(a) * spec.radius, 0, Math.sin(a) * spec.radius);
      g.add(pin);
    }
    g.rotation.set(0.38 * idx + 0.2, 0.5 * idx, 0.26 * (idx % 2 === 0 ? 1 : -1));
    root.add(g);
    return { group: g, speed: spec.speed, base: g.rotation.clone() };
  });

  // Five orbiting planets with luminous orbital tracks, brass arms, and moons.
  const planetSpecs = [
    { r: 1.18, size: 0.13, speed: 0.78, phase: 0.4, tilt: 0.12, cA: 0x5c3620, cB: 0xd97d3a, atmo: 0xffa64d, bands: 9, track: 0xffb35c },
    { r: 1.78, size: 0.18, speed: 0.52, phase: 2.1, tilt: -0.09, cA: 0x103c7d, cB: 0x52b6e8, atmo: 0x62d2ff, bands: 11, track: 0x4fc3ff, moon: true },
    { r: 2.46, size: 0.35, speed: 0.34, phase: 4.0, tilt: 0.16, cA: 0x9e5e2e, cB: 0xe6c38c, atmo: 0xffd088, bands: 16, track: 0xffcb78, ringed: true },
    { r: 3.12, size: 0.19, speed: 0.24, phase: 1.1, tilt: -0.14, cA: 0x7a2424, cB: 0xd96846, atmo: 0xff8a66, bands: 8, track: 0xff7e66 },
    { r: 3.68, size: 0.21, speed: 0.17, phase: 5.2, tilt: 0.1, cA: 0x2a4e73, cB: 0x9cd8e8, atmo: 0x92f0ff, bands: 10, track: 0x7ce6ff, moon: true },
  ];

  const planetGeo = new THREE.SphereGeometry(1, 32, 32);
  const planets = planetSpecs.map((spec) => {
    const orbitGroup = new THREE.Group();
    orbitGroup.rotation.x = spec.tilt;
    orbitGroup.rotation.z = spec.tilt * 0.65;
    root.add(orbitGroup);

    const headUniform = { value: spec.phase };
    const trackGeo = new THREE.TorusGeometry(spec.r, 0.011, 8, 120);
    trackGeo.rotateX(Math.PI / 2);
    const trackMat = new THREE.ShaderMaterial({
      uniforms: {
        uHeadAngle: headUniform, uPulse, uIntensity,
        uColor: { value: new THREE.Color(spec.track) },
      },
      vertexShader: trackVertex,
      fragmentShader: trackFragment,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    orbitGroup.add(new THREE.Mesh(trackGeo, trackMat));

    const carrier = new THREE.Group();
    orbitGroup.add(carrier);

    // Slender brass strut connecting the orbital hub to the planet.
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.016, spec.r, 8), darkBronze);
    arm.rotation.z = Math.PI / 2;
    arm.position.set(spec.r * 0.5, -0.36, 0);
    carrier.add(arm);

    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.36, 8), paleGold);
    post.position.set(spec.r, -0.18, 0);
    carrier.add(post);

    const body = new THREE.Mesh(planetGeo, new THREE.ShaderMaterial({
      uniforms: {
        uColorA: { value: new THREE.Color(spec.cA) },
        uColorB: { value: new THREE.Color(spec.cB) },
        uAtmo: { value: new THREE.Color(spec.atmo) },
        uBands: { value: spec.bands },
        uTime, uPulse, uIntensity,
      },
      vertexShader: planetVertex,
      fragmentShader: planetFragment,
    }));
    body.scale.setScalar(spec.size);
    body.position.set(spec.r, 0, 0);
    carrier.add(body);

    if (spec.ringed) {
      const pRingGeo = new THREE.RingGeometry(0.5, 0.98, 64);
      const pRing = new THREE.Mesh(pRingGeo, new THREE.ShaderMaterial({
        uniforms: { uPulse, uIntensity },
        vertexShader: ringVertex,
        fragmentShader: ringFragment,
        side: THREE.DoubleSide, transparent: true, depthWrite: false,
      }));
      pRing.position.copy(body.position);
      pRing.rotation.set(Math.PI * 0.38, 0.25, 0.15);
      carrier.add(pRing);
    }

    let moonPivot = null;
    if (spec.moon) {
      moonPivot = new THREE.Group();
      moonPivot.position.copy(body.position);
      const moon = new THREE.Mesh(planetGeo, new THREE.ShaderMaterial({
        uniforms: {
          uColorA: { value: new THREE.Color(0x8894a6) },
          uColorB: { value: new THREE.Color(0xe6ecf5) },
          uAtmo: { value: new THREE.Color(0xc8e4ff) },
          uBands: { value: 5 },
          uTime, uPulse, uIntensity,
        },
        vertexShader: planetVertex,
        fragmentShader: planetFragment,
      }));
      moon.scale.setScalar(spec.size * 0.27);
      moon.position.set(spec.size * 2.1, 0.04, 0);
      moonPivot.add(moon);
      carrier.add(moonPivot);
    }

    return { spec, carrier, body, headUniform, moonPivot };
  });

  return () => {
    renderer.getDrawingBufferSize(size);
    target.setSize(size.x, size.y);
    const aspect = size.x / Math.max(1, size.y);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();

    pixelScale.value = size.y * 0.55;
    const t = uTime.value;
    const beat = uPulse.value * uIntensity.value;

    // Gentle cinematic orbit; pull back gracefully so the full armillary sphere breathes.
    const dist = aspect < 1 ? 10.6 / Math.max(0.55, aspect) : 10.4;
    const camAng = t * 0.16;
    camera.position.set(
      Math.sin(camAng) * dist,
      2.35 + Math.sin(t * 0.21) * 1.15,
      Math.cos(camAng) * dist,
    );
    camera.lookAt(0, -0.08, 0);

    sunMesh.rotation.y = t * 0.25;
    sunMesh.scale.setScalar(1 + beat * 0.055);
    haloMesh.scale.setScalar(1 + beat * 0.12);
    dustRing.rotation.y = t * 0.06;

    mainGear.rotation.y = t * 0.42;
    for (const p of pinions) p.rotation.y = -t * 0.84 + 0.13;

    for (const r of armillaryRings) {
      r.group.rotation.x = r.base.x + t * r.speed[0];
      r.group.rotation.y = r.base.y + t * r.speed[1];
      r.group.rotation.z = r.base.z + t * r.speed[2];
    }

    for (const pl of planets) {
      const a = pl.spec.phase + t * pl.spec.speed;
      pl.carrier.rotation.y = -a;
      pl.body.rotation.y = t * 0.65;
      pl.headUniform.value = a;
      if (pl.moonPivot) pl.moonPivot.rotation.y = t * 1.9 + pl.spec.phase;
    }

    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    return target.texture;
  };
}
