import * as THREE from 'three';

const quadVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0., 1.);
}
`;

const splatFragment = /* glsl */ `
precision highp float;
uniform sampler2D uTarget;
uniform vec2 uPoint;
uniform vec3 uValue;
uniform float uRadius;
uniform float uAspect;
varying vec2 vUv;
void main() {
  vec2 d = vUv - uPoint;
  d.x *= uAspect;
  float splat = exp(-dot(d, d) / uRadius);
  vec3 base = texture2D(uTarget, vUv).xyz;
  gl_FragColor = vec4(base + uValue * splat, 1.);
}
`;

const advectFragment = /* glsl */ `
precision highp float;
uniform sampler2D uVelocity;
uniform sampler2D uSource;
uniform vec2 uTexelSize;
uniform float uDt;
uniform float uDissipation;
varying vec2 vUv;
void main() {
  vec2 vel = texture2D(uVelocity, vUv).xy;
  vec2 prev = vUv - vel * uDt * uTexelSize;
  // Softly attenuate at the outer 3.5% margin so edge clamping never creates streaks.
  vec2 border = smoothstep(vec2(0.), vec2(.035), vUv) * smoothstep(vec2(0.), vec2(.035), 1. - vUv);
  float keep = mix(.82, 1., border.x * border.y);
  gl_FragColor = texture2D(uSource, clamp(prev, uTexelSize, 1. - uTexelSize)) * uDissipation * keep;
}
`;

const curlFragment = /* glsl */ `
precision highp float;
uniform sampler2D uVelocity;
uniform vec2 uTexelSize;
varying vec2 vUv;
void main() {
  float L = texture2D(uVelocity, vUv - vec2(uTexelSize.x, 0.)).y;
  float R = texture2D(uVelocity, vUv + vec2(uTexelSize.x, 0.)).y;
  float T = texture2D(uVelocity, vUv + vec2(0., uTexelSize.y)).x;
  float B = texture2D(uVelocity, vUv - vec2(0., uTexelSize.y)).x;
  gl_FragColor = vec4(.5 * (R - L - T + B), 0., 0., 1.);
}
`;

const vorticityFragment = /* glsl */ `
precision highp float;
uniform sampler2D uVelocity;
uniform sampler2D uCurl;
uniform vec2 uTexelSize;
uniform float uCurlStrength;
uniform float uDt;
varying vec2 vUv;
void main() {
  float L = texture2D(uCurl, vUv - vec2(uTexelSize.x, 0.)).x;
  float R = texture2D(uCurl, vUv + vec2(uTexelSize.x, 0.)).x;
  float T = texture2D(uCurl, vUv + vec2(0., uTexelSize.y)).x;
  float B = texture2D(uCurl, vUv - vec2(0., uTexelSize.y)).x;
  float C = texture2D(uCurl, vUv).x;
  vec2 force = .5 * vec2(abs(T) - abs(B), abs(L) - abs(R));
  force /= length(force) + .0001;
  force *= uCurlStrength * C;
  vec2 vel = texture2D(uVelocity, vUv).xy + force * uDt;
  // Softly damp velocity at screen borders so vortices swirl inward cleanly.
  vec2 edge = smoothstep(0., .045, vUv) * smoothstep(0., .045, 1. - vUv);
  gl_FragColor = vec4(clamp(vel * (.88 + .12 * edge.x * edge.y), vec2(-650.), vec2(650.)), 0., 1.);
}
`;

const divergenceFragment = /* glsl */ `
precision highp float;
uniform sampler2D uVelocity;
uniform vec2 uTexelSize;
varying vec2 vUv;
void main() {
  float L = texture2D(uVelocity, vUv - vec2(uTexelSize.x, 0.)).x;
  float R = texture2D(uVelocity, vUv + vec2(uTexelSize.x, 0.)).x;
  float T = texture2D(uVelocity, vUv + vec2(0., uTexelSize.y)).y;
  float B = texture2D(uVelocity, vUv - vec2(0., uTexelSize.y)).y;
  gl_FragColor = vec4(.5 * (R - L + T - B), 0., 0., 1.);
}
`;

const pressureFragment = /* glsl */ `
precision highp float;
uniform sampler2D uPressure;
uniform sampler2D uDivergence;
uniform vec2 uTexelSize;
varying vec2 vUv;
void main() {
  float L = texture2D(uPressure, vUv - vec2(uTexelSize.x, 0.)).x;
  float R = texture2D(uPressure, vUv + vec2(uTexelSize.x, 0.)).x;
  float T = texture2D(uPressure, vUv + vec2(0., uTexelSize.y)).x;
  float B = texture2D(uPressure, vUv - vec2(0., uTexelSize.y)).x;
  float div = texture2D(uDivergence, vUv).x;
  gl_FragColor = vec4((L + R + B + T - div) * .25, 0., 0., 1.);
}
`;

const gradientSubtractFragment = /* glsl */ `
precision highp float;
uniform sampler2D uPressure;
uniform sampler2D uVelocity;
uniform vec2 uTexelSize;
varying vec2 vUv;
void main() {
  float L = texture2D(uPressure, vUv - vec2(uTexelSize.x, 0.)).x;
  float R = texture2D(uPressure, vUv + vec2(uTexelSize.x, 0.)).x;
  float T = texture2D(uPressure, vUv + vec2(0., uTexelSize.y)).x;
  float B = texture2D(uPressure, vUv - vec2(0., uTexelSize.y)).x;
  vec2 vel = texture2D(uVelocity, vUv).xy - vec2(R - L, T - B);
  gl_FragColor = vec4(vel, 0., 1.);
}
`;

const displayFragment = /* glsl */ `
precision highp float;
uniform sampler2D uDye;
uniform vec2 uTexelSize;
uniform float uPulse, uIntensity;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(uDye, vUv).rgb;
  // Estimate surface slope from dye density for a silky liquid-oil sheen.
  float cL = dot(texture2D(uDye, vUv - vec2(uTexelSize.x * 1.5, 0.)).rgb, vec3(.299, .587, .114));
  float cR = dot(texture2D(uDye, vUv + vec2(uTexelSize.x * 1.5, 0.)).rgb, vec3(.299, .587, .114));
  float cB = dot(texture2D(uDye, vUv - vec2(0., uTexelSize.y * 1.5)).rgb, vec3(.299, .587, .114));
  float cT = dot(texture2D(uDye, vUv + vec2(0., uTexelSize.y * 1.5)).rgb, vec3(.299, .587, .114));
  vec3 N = normalize(vec3((cL - cR) * 3.8, (cB - cT) * 3.8, 1.));
  vec3 L = normalize(vec3(-.45, .62, .64));
  float spec = pow(max(0., dot(N, L)), 22.);
  float lum = dot(c, vec3(.299, .587, .114));
  float beat = uPulse * uIntensity;

  // Preserve deep jewel saturation without clipping overlapping plumes to flat white.
  float peak = max(c.r, max(c.g, c.b));
  vec3 sat = c / (1. + peak * .58);
  vec3 col = vec3(.002, .003, .01) + sat * (1.12 + .24 * beat);
  col += mix(sat, vec3(.92, .97, 1.), .62) * spec * smoothstep(.04, .38, lum) * (.58 + .48 * beat);
  gl_FragColor = vec4(col, 1.);
}
`;

function createDoubleFBO(w, h, type) {
  const opts = {
    type,
    format: THREE.RGBAFormat,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: false,
    stencilBuffer: false,
    generateMipmaps: false,
  };
  let read = new THREE.WebGLRenderTarget(w, h, opts);
  let write = new THREE.WebGLRenderTarget(w, h, opts);
  return {
    get read() { return read; },
    get write() { return write; },
    swap() { const tmp = read; read = write; write = tmp; },
  };
}

function jewelColor(huePhase) {
  // Curated luxury jewel palette: sapphire, electric cyan, violet-magenta, molten amber.
  const t = ((huePhase % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) / (Math.PI * 2);
  const stops = [
    [0.06, 0.72, 1.25], // electric cyan-cerulean
    [0.98, 0.14, 0.62], // luminous magenta-rose
    [0.18, 0.24, 1.32], // royal ultramarine
    [1.22, 0.44, 0.08], // molten amber-gold
    [0.64, 0.12, 1.18], // amethyst violet
  ];
  const scaled = t * stops.length;
  const idx = Math.floor(scaled) % stops.length;
  const next = (idx + 1) % stops.length;
  const f = scaled - Math.floor(scaled);
  const s = f * f * (3 - 2 * f);
  return [
    stops[idx][0] + (stops[next][0] - stops[idx][0]) * s,
    stops[idx][1] + (stops[next][1] - stops[idx][1]) * s,
    stops[idx][2] + (stops[next][2] - stops[idx][2]) * s,
  ];
}

export function createChromaticFluid(renderer, camera, { uTime, uPulse, uIntensity }) {
  // Activate float/half-float color buffer extensions in WebGL2.
  const hasHalfFloat = Boolean(
    renderer.extensions.get('EXT_color_buffer_float')
    || renderer.extensions.get('EXT_color_buffer_half_float'),
  );
  const simType = hasHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType;

  const simW = 224, simH = 224;
  const dyeW = 576, dyeH = 576;
  const simTexel = new THREE.Vector2(1 / simW, 1 / simH);
  const dyeTexel = new THREE.Vector2(1 / dyeW, 1 / dyeH);

  const velocity = createDoubleFBO(simW, simH, simType);
  const dye = createDoubleFBO(dyeW, dyeH, simType);
  const pressure = createDoubleFBO(simW, simH, simType);

  const singleOpts = {
    type: simType,
    format: THREE.RGBAFormat,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: false,
    stencilBuffer: false,
    generateMipmaps: false,
  };
  const curlTarget = new THREE.WebGLRenderTarget(simW, simH, singleOpts);
  const divTarget = new THREE.WebGLRenderTarget(simW, simH, singleOpts);

  const displayTarget = new THREE.WebGLRenderTarget(1, 1, {
    depthBuffer: false,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
  });

  const quadScene = new THREE.Scene();
  const quadMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quadScene.add(quadMesh);

  const makeMat = (fragmentShader, uniforms) => new THREE.ShaderMaterial({
    uniforms,
    vertexShader: quadVertex,
    fragmentShader,
    depthTest: false,
    depthWrite: false,
  });

  const splatMat = makeMat(splatFragment, {
    uTarget: { value: null },
    uPoint: { value: new THREE.Vector2() },
    uValue: { value: new THREE.Vector3() },
    uRadius: { value: 0.0025 },
    uAspect: { value: 1 },
  });
  const advectMat = makeMat(advectFragment, {
    uVelocity: { value: null },
    uSource: { value: null },
    uTexelSize: { value: new THREE.Vector2() },
    uDt: { value: 0.016 },
    uDissipation: { value: 0.99 },
  });
  const curlMat = makeMat(curlFragment, {
    uVelocity: { value: null },
    uTexelSize: { value: simTexel },
  });
  const vorticityMat = makeMat(vorticityFragment, {
    uVelocity: { value: null },
    uCurl: { value: null },
    uTexelSize: { value: simTexel },
    uCurlStrength: { value: 28 },
    uDt: { value: 0.016 },
  });
  const divMat = makeMat(divergenceFragment, {
    uVelocity: { value: null },
    uTexelSize: { value: simTexel },
  });
  const pressureMat = makeMat(pressureFragment, {
    uPressure: { value: null },
    uDivergence: { value: null },
    uTexelSize: { value: simTexel },
  });
  const gradMat = makeMat(gradientSubtractFragment, {
    uPressure: { value: null },
    uVelocity: { value: null },
    uTexelSize: { value: simTexel },
  });
  const displayMat = makeMat(displayFragment, {
    uDye: { value: null },
    uTexelSize: { value: dyeTexel },
    uPulse,
    uIntensity,
  });

  const blit = (material, dest) => {
    quadMesh.material = material;
    renderer.setRenderTarget(dest);
    renderer.render(quadScene, camera);
  };

  const splat = (x, y, vx, vy, r, g, b, velRadius, dyeRadius, aspect) => {
    splatMat.uniforms.uAspect.value = aspect;
    splatMat.uniforms.uPoint.value.set(x, y);

    splatMat.uniforms.uTarget.value = velocity.read.texture;
    splatMat.uniforms.uValue.value.set(vx, vy, 0);
    splatMat.uniforms.uRadius.value = velRadius;
    blit(splatMat, velocity.write);
    velocity.swap();

    splatMat.uniforms.uTarget.value = dye.read.texture;
    splatMat.uniforms.uValue.value.set(r, g, b);
    splatMat.uniforms.uRadius.value = dyeRadius;
    blit(splatMat, dye.write);
    dye.swap();
  };

  let prevPhase = null;
  let prevPulse = 0;

  const stepFluid = (phase, dt, beat, pulseRise, aspect) => {
    // Four choreographed orbiting jets sweep across the full field in interlocking arcs.
    const jets = 4;
    for (let i = 0; i < jets; i++) {
      const a = phase * (0.44 + 0.1 * i) + (i * Math.PI * 2) / jets;
      const orbitR = 0.29 + 0.11 * Math.sin(phase * 0.31 + i * 1.7);
      const px = 0.5 + Math.cos(a) * orbitR / Math.max(0.8, Math.min(aspect, 1.28));
      const py = 0.5 + Math.sin(a * (i % 2 === 0 ? 1 : 1.5)) * orbitR * 0.92;
      const tangentX = -Math.sin(a) + 0.42 * Math.cos(a * 2.1 + phase);
      const tangentY = Math.cos(a * (i % 2 === 0 ? 1 : 1.5)) + 0.42 * Math.sin(a * 1.7 - phase);
      const speed = (155 + 95 * beat) * (i % 2 === 0 ? 1 : -0.94);
      const [cr, cg, cb] = jewelColor(phase * 0.28 + i * 1.26);
      const dyeScale = (0.11 + 0.13 * beat) * Math.min(1.3, dt * 60);
      splat(
        px, py,
        tangentX * speed, tangentY * speed,
        cr * dyeScale, cg * dyeScale, cb * dyeScale,
        0.0026, 0.0018, aspect,
      );
    }

    // Crisp harmonic dye bloom injected on beat peaks.
    if (pulseRise > 0.22) {
      const burstAngle = phase * 1.7;
      const bx = 0.5 + 0.24 * Math.cos(burstAngle);
      const by = 0.5 + 0.24 * Math.sin(burstAngle * 1.3);
      const [br, bg, bb] = jewelColor(phase * 0.65 + 2.4);
      splat(
        bx, by,
        Math.cos(burstAngle + 1.25) * 310 * pulseRise,
        Math.sin(burstAngle + 1.25) * 310 * pulseRise,
        br * 0.52 * pulseRise, bg * 0.52 * pulseRise, bb * 0.52 * pulseRise,
        0.0042, 0.0028, aspect,
      );
    }

    // Curl & vorticity confinement amplify fine curling smoke tendrils.
    curlMat.uniforms.uVelocity.value = velocity.read.texture;
    blit(curlMat, curlTarget);

    vorticityMat.uniforms.uVelocity.value = velocity.read.texture;
    vorticityMat.uniforms.uCurl.value = curlTarget.texture;
    vorticityMat.uniforms.uDt.value = dt;
    vorticityMat.uniforms.uCurlStrength.value = 26 + 14 * beat;
    blit(vorticityMat, velocity.write);
    velocity.swap();

    // Divergence & Jacobi pressure projection enforce incompressible flow.
    divMat.uniforms.uVelocity.value = velocity.read.texture;
    blit(divMat, divTarget);

    pressureMat.uniforms.uDivergence.value = divTarget.texture;
    for (let iter = 0; iter < 16; iter++) {
      pressureMat.uniforms.uPressure.value = pressure.read.texture;
      blit(pressureMat, pressure.write);
      pressure.swap();
    }

    gradMat.uniforms.uPressure.value = pressure.read.texture;
    gradMat.uniforms.uVelocity.value = velocity.read.texture;
    blit(gradMat, velocity.write);
    velocity.swap();

    // Advect velocity & high-resolution dye.
    advectMat.uniforms.uDt.value = dt;
    advectMat.uniforms.uVelocity.value = velocity.read.texture;
    advectMat.uniforms.uSource.value = velocity.read.texture;
    advectMat.uniforms.uTexelSize.value.copy(simTexel);
    advectMat.uniforms.uDissipation.value = 0.992;
    blit(advectMat, velocity.write);
    velocity.swap();

    advectMat.uniforms.uVelocity.value = velocity.read.texture;
    advectMat.uniforms.uSource.value = dye.read.texture;
    advectMat.uniforms.uTexelSize.value.copy(simTexel);
    advectMat.uniforms.uDissipation.value = 0.984;
    blit(advectMat, dye.write);
    dye.swap();
  };

  const size = new THREE.Vector2();
  let warmed = false;

  return () => {
    renderer.getDrawingBufferSize(size);
    displayTarget.setSize(size.x, size.y);
    const aspect = size.x / Math.max(1, size.y);
    const phase = uTime.value;
    const pulse = uPulse.value;
    const beat = pulse * uIntensity.value;

    // Pre-warm on first use so smoky dissolves open onto rich, developed vortices.
    if (!warmed) {
      warmed = true;
      for (let i = 0; i < 40; i++) {
        const wPhase = phase - (40 - i) * 0.045;
        stepFluid(wPhase, 0.016, 0.45, i % 14 === 0 ? 0.42 : 0, aspect);
      }
      prevPhase = phase;
      prevPulse = pulse;
    } else {
      const dPhase = Math.max(0, Math.min(0.06, phase - prevPhase));
      if (dPhase > 1e-5) {
        const pulseRise = Math.max(0, pulse - prevPulse);
        stepFluid(phase, Math.max(0.008, dPhase * 0.85), beat, pulseRise, aspect);
      }
      prevPhase = phase;
      prevPulse = pulse;
    }

    displayMat.uniforms.uDye.value = dye.read.texture;
    blit(displayMat, displayTarget);
    renderer.setRenderTarget(null);
    return displayTarget.texture;
  };
}
