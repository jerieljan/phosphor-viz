// Three procedural scenes: volumetric aurora over a fjord, a sunlit koi pond,
// and a raymarched Gothic nave with stained-glass light shafts.
export const vistas = /* glsl */ `
float fjordRidge(float x, float seed) {
  float n = fbm(vec2(x * 1.1 + seed * 7.3, seed * 3.1));
  float peak = 1. - abs(noise(vec2(x * 2.8 + seed * 5.1, seed * 1.7)) * 2. - 1.);
  return n * .62 + peak * peak * .34;
}

vec3 fjordSky(vec2 q, float t, float beat, float aspect) {
  float h = max(q.y, 0.);
  // Deep Arctic midnight sky with faint teal twilight glow near the fjord horizon.
  vec3 col = mix(vec3(.008, .034, .062), vec3(.0015, .0035, .016), smoothstep(0., .92, h));
  col += vec3(.014, .062, .085) * exp(-h * 4.5);

  // Faint Milky Way dust band arching behind the northern lights.
  vec2 mw = rotate(.46) * vec2(q.x + .15, q.y - .42);
  float band = exp(-mw.x * mw.x * 5.2) * smoothstep(.06, .58, h);
  float dust = fbm(mw * vec2(3.2, 1.7) + vec2(4.2, .01 * t));
  col += vec3(.022, .04, .078) * band * dust * dust;
  col += stars(q + vec2(0., .12)) * smoothstep(.03, .34, h) * .95;

  // Volumetric 3D northern lights: march along the view ray through three sweeping
  // geomagnetic ribbon curtains with crisp vertical field-line pillars.
  vec3 rd = normalize(vec3(q.x, max(q.y + .07, .03), 1.18));
  vec3 aurora = vec3(0.);
  float jitter = hash(gl_FragCoord.xy + fract(t * 7.13)) * .15;
  for (int i = 0; i < 32; i++) {
    float fi = float(i) + jitter;
    // Perspective depth slices spanning near overhead arcs to distant polar horizon.
    float z = 1.35 + fi * .24;
    vec3 wp = rd * z;

    // Three sweeping sinuous curtains folding diagonally across the sky.
    float w1 = .95 * sin(wp.x * .52 + t * .19) + .48 * cos(wp.x * 1.08 - t * .23);
    float d1 = abs(wp.z - 3.05 - w1 - wp.x * .28);
    float w2 = 1.08 * cos(wp.x * .42 - t * .15 + 1.2) + .52 * sin(wp.x * .86 + t * .21);
    float d2 = abs(wp.z - 5.15 - w2 + wp.x * .22);
    float w3 = .85 * sin(wp.x * .66 - t * .13 + 2.7);
    float d3 = abs(wp.z - 7.35 - w3 - wp.x * .15);

    float c1 = exp(-d1 * d1 * 2.8);
    float c2 = exp(-d2 * d2 * 1.9) * .85;
    float c3 = exp(-d3 * d3 * 1.4) * .6;
    float curtain = c1 + c2 + c3;

    if (curtain > .004) {
      // High-frequency rays depend strictly on (wp.x, wp.z) so filaments stand vertical.
      float fineA = noise(vec2(wp.x * 6.8 + w1 * 1.6 - t * .34, wp.z * 2.2 + t * .09));
      float fineB = noise(vec2(wp.x * 17.5 - t * .52, wp.z * 4.8));
      float rays = .28 + .72 * pow(fineA * .62 + fineB * .38, 1.55);
      float shimmer = .7 + .3 * sin(wp.x * 2.1 - t * 1.35 + wp.z * .55);

      // Curtain bottom undulates gently above the mountains and rises tall overhead.
      float baseY = .32 + .18 * sin(wp.x * .45 + wp.z * .22 + t * .17) + wp.z * .055;
      float alt = (wp.y - baseY) / (1.05 + wp.z * .18);
      float vert = smoothstep(-.04, .14, alt) * exp(-max(alt, 0.) * 1.85);

      // Oxygen emerald rim -> glacial cyan -> royal violet -> rose-magenta upper crown.
      vec3 emerald = vec3(.05, 1.65, .64);
      vec3 cyan = vec3(.08, 1.15, 1.28);
      vec3 violet = vec3(.72, .16, 1.35);
      vec3 magenta = vec3(1.25, .18, .58);
      vec3 tint = mix(emerald, cyan, smoothstep(.08, .35, alt));
      tint = mix(tint, violet, smoothstep(.32, .72, alt));
      tint = mix(tint, magenta, smoothstep(.72, 1.25, alt) * .85);

      float rimFlash = 1. + 1.15 * exp(-pow((alt - .1) * 9.5, 2.)) * (1. + .65 * beat);
      float atten = exp(-z * .095) * smoothstep(.0, .14, q.y + .02);
      aurora += tint * curtain * vert * rays * shimmer * rimFlash * atten * .215;
    }
  }
  col += aurora * (1.05 + .45 * beat);

  // Far misty glacier range centered down the fjord channel.
  float farX = q.x * 1.25;
  float farH = .07 + .24 * fjordRidge(farX, 2.3) * exp(-farX * farX * .65);
  float farMask = 1. - smoothstep(farH - .005, farH + .005, q.y);
  if (farMask > 0.) {
    // 2D alpine strata shading so snow follows angled rock gullies, never vertical bars.
    float strata = fbm(vec2(farX * 3.8 + q.y * 4.5, q.y * 9.5));
    float snow = smoothstep(.34, .74, strata + q.y * 1.2);
    vec3 peak = mix(vec3(.008, .022, .042), vec3(.048, .14, .155), snow);
    peak += vec3(.035, .18, .12) * (.45 + .55 * beat) * snow * smoothstep(.02, .22, q.y);
    col = mix(col, peak, farMask * .92);
  }

  // Framing alpine fjord peaks descending from left and right into the water,
  // kept lower than the aurora so the sky opens grandly overhead.
  float spread = max(aspect * .94, .82);
  for (int i = 0; i < 2; i++) {
    float side = i == 0 ? -1. : 1.;
    float span = max(0., (q.x * side + .08) / spread);
    float profile = pow(span, 1.25) * (.38 + .09 * float(i));
    float cx = q.x * (1.55 + .35 * float(i)) + float(i) * 5.7;
    float hCliff = profile + .21 * fjordRidge(cx, 5.1 + float(i) * 3.7) * smoothstep(.04, .36, span) - .025;
    float dCliff = hCliff - q.y;
    float mask = smoothstep(-.004, .004, dCliff);
    if (mask > 0.) {
      // Diagonal 2D mountain facets & snow gullies catching overhead aurora light.
      vec2 rockUv = vec2(cx * 2.8 - side * q.y * 5.2, q.y * 7.8 + dCliff * 3.5);
      float facet = fbm(rockUv);
      float crags = noise(rockUv * 3.1);
      float snowShelf = smoothstep(.42, .72, facet * .72 + crags * .28 + smoothstep(.02, .35, q.y) * .22);
      float crestRim = exp(-max(dCliff, 0.) * 42.);

      vec3 granite = vec3(.004, .01, .02) + vec3(.009, .024, .036) * facet;
      vec3 snowCol = vec3(.026, .11, .115) * (.5 + .5 * crags)
                   + vec3(.045, .21, .14) * (.4 + .6 * beat) * (.45 + .55 * facet);
      vec3 cliff = mix(granite, snowCol, snowShelf * smoothstep(.02, .16, q.y));
      // Subtle atmospheric fjord mist hugging the waterline.
      cliff = mix(cliff, vec3(.012, .048, .062), exp(-max(q.y, 0.) * 11.) * .55);
      cliff += vec3(.08, .48, .36) * crestRim * (.5 + .55 * beat);
      col = mix(col, cliff, mask);
    }
  }

  // Tiny warm golden cabin / headland beacon on the right rocky point for scale.
  vec2 beacon = vec2(min(.58, aspect * .52), .022);
  float bd = length((q - beacon) * vec2(1., 1.15));
  float flicker = .88 + .12 * sin(t * 2.9 + sin(t * 6.3));
  col += vec3(1.9, .88, .3) * exp(-bd * 135.) * flicker;
  col += vec3(1.15, .44, .11) * exp(-bd * 24.) * .36 * flicker;
  return col;
}

vec3 auroraFjord(vec2 p, float t) {
  p /= effectExtent().y;
  float aspect = uResolution.x / uResolution.y;
  float beat = uPulse * uIntensity;
  float horizon = -.28;
  float sway = .05 * sin(t * .17) * min(1., aspect);
  vec2 q = vec2(p.x + sway, p.y - horizon);

  if (q.y >= 0.) {
    return fjordSky(q, t, beat, aspect);
  }

  // Glacial fjord mirror reflection with perspective-compressed ripples.
  float depth = -q.y;
  float persp = 1. / (depth + .042);
  float waveA = noise(vec2(q.x * 10. + t * .22, persp * 2.2 - t * .85)) - .5;
  float waveB = noise(vec2(q.x * 26. - t * .34, persp * 6.2 - t * 1.45)) - .5;
  float ripple = waveA * .68 + waveB * .32;

  vec2 rq = vec2(q.x + ripple * (.02 + .068 * depth),
                 depth * 1.14 + ripple * (.014 + .052 * depth));
  vec3 refl = fjordSky(max(rq, vec2(-9., .002)), t, beat, aspect);

  float fresnel = .46 + .5 * exp(-depth * 2.2);
  vec3 water = mix(vec3(.002, .009, .02), refl, fresnel);
  water *= .84 + .32 * smoothstep(-.35, .38, ripple);

  // Shimmering golden reflection path from the shoreline beacon.
  vec2 beacon = vec2(min(.58, aspect * .52), 0.);
  float bx = abs(q.x - beacon.x + ripple * (.018 + .042 * depth));
  float glint = exp(-bx * (58. / (1. + depth * 3.8))) * exp(-depth * 3.4);
  glint *= .45 + .55 * smoothstep(-.1, .35, waveB);
  water += vec3(1.25, .56, .16) * glint * .68;
  water += vec3(.03, .15, .15) * exp(-depth * 42.) * (.55 + .45 * beat);
  return water;
}

// --- Koi sanctuary: top-down sunlit pond with articulated koi & lily pads ---

vec2 koiPath(float id, float t, float aspect) {
  float sp = (.22 + .045 * fract(id * .37)) * (mod(id, 2.) < .5 ? 1. : -1.);
  float a = t * sp + id * 1.28;
  float rx = min(aspect * .74, 1.18) * (.56 + .28 * sin(id * 2.3 + .6));
  float ry = .58 + .22 * cos(id * 1.9 + .4);
  return vec2(sin(a) * rx + .16 * cos(a * 2. + id),
              sin(a * 1.5 + id * 1.1) * ry * .76 + .14 * cos(a * .5 - id));
}

// Returns vec4(color.rgb, alpha) for one articulated koi; shadowOut gets floor shadow.
vec4 koiFish(vec2 u, float id, float t, float aspect, float beat, out float shadowOut) {
  vec2 pos = koiPath(id, t, aspect);
  vec2 ahead = koiPath(id, t + .04, aspect);
  vec2 behind = koiPath(id, t - .04, aspect);
  vec2 vel = ahead - behind;
  float heading = atan(vel.y, vel.x);
  vec2 acc = ahead + behind - 2. * pos;
  float turn = clamp(dot(acc, vec2(-vel.y, vel.x)) / (dot(vel, vel) + .0002), -2.5, 2.5);

  float scale = .25 + .075 * hash(vec2(id, 17.));
  float depthOffset = .055 + .035 * hash(vec2(id, 29.));
  mat2 invRot = rotate(-heading);

  // Soft depth-offset cast shadow on the riverbed below the fish.
  vec2 sp = invRot * (u - pos - vec2(.065, -.085) * (depthOffset * 14.)) / scale;
  float sFlex = smoothstep(.35, -.85, sp.x);
  float sWave = sin(sp.x * 6.8 + t * (4.2 + .5 * id) + id * 3.1) * (.025 + .16 * sFlex * sFlex)
              + turn * sFlex * .09;
  float sy = sp.y - sWave;
  float st = clamp((.48 - sp.x) / 1.05, 0., 1.);
  float sw = .17 * sin(pow(st, .56) * 3.14159) * (1. - .2 * st);
  float sBody = smoothstep(sw + .08, sw - .04, abs(sy))
              * smoothstep(-.78, -.45, sp.x) * smoothstep(.56, .35, sp.x);
  shadowOut = sBody * .52;

  vec2 q = invRot * (u - pos) / scale;
  if (abs(q.x) > 1.08 || abs(q.y) > .66) return vec4(0.);

  float flex = smoothstep(.38, -.88, q.x);
  float freq = 4.3 + .48 * hash(vec2(id, 9.));
  float swim = sin(q.x * 6.8 + t * freq + id * 3.1) * (.022 + .175 * flex * flex)
             + turn * flex * .1;
  float y = q.y - swim;

  float bt = clamp((.48 - q.x) / 1.03, 0., 1.);
  float width = .168 * sin(pow(bt, .55) * 3.14159) * (1. - .22 * bt);
  float noseCap = smoothstep(.51, .41, q.x) * smoothstep(-.58, -.48, q.x);
  float body = (1. - smoothstep(width - .014, width + .012, abs(y))) * noseCap;

  // Swept translucent pectoral fins flanking the shoulders.
  vec2 pf = vec2(q.x - .11, abs(y) - .1);
  float finSwing = .16 * sin(t * freq + id * 3.1 + 1.1);
  vec2 pr = rotate(-.62 + finSwing) * pf;
  float pecDist = length(pr * vec2(1.05, 2.3) - vec2(-.13, .085));
  float pec = (1. - smoothstep(.125, .17, pecDist)) * smoothstep(.02, .11, abs(y));
  float pecRays = .65 + .35 * cos(atan(pr.y, pr.x) * 28.);

  // Flowing silk caudal tail fin with forked notch and fine rays.
  float tailU = clamp((-.46 - q.x) / .44, 0., 1.);
  float tailSpan = .038 + .175 * pow(tailU, .75);
  float fork = smoothstep(.62, 1.02, tailU) * exp(-y * y * 95.);
  float tailEdge = (1. - smoothstep(tailSpan - .015, tailSpan + .015, abs(y)))
                 * smoothstep(-.44, -.53, q.x) * (1. - smoothstep(.86, 1., tailU));
  float tail = clamp(tailEdge - fork * .85, 0., 1.);
  float tailRays = .58 + .42 * cos(y / max(tailSpan, .02) * 18.);

  float finMask = max(pec * .74, tail * .82);
  float alpha = clamp(max(body, finMask * .72), 0., 1.);
  if (alpha < .002) return vec4(0.);

  float patA = fbm(vec2(q.x * 4.4 + id * 5.2, y * 4.8 + id * 2.1));
  float patB = noise(vec2(q.x * 7.5 - id * 3.7, y * 7.5 + id * 4.4));
  vec3 baseCol, finCol;
  if (id < .5) {
    float spot = smoothstep(.46, .54, patA);
    baseCol = mix(vec3(.96, .93, .88), vec3(1.18, .22, .05), spot);
    finCol = vec3(.95, .89, .82);
  } else if (id < 1.5) {
    baseCol = mix(vec3(.92, .56, .06), vec3(1.24, .88, .18), smoothstep(.28, .76, patA));
    finCol = vec3(1.12, .84, .32);
  } else if (id < 2.5) {
    baseCol = vec3(.94, .91, .86);
    baseCol = mix(baseCol, vec3(1.16, .19, .05), smoothstep(.47, .55, patA));
    baseCol = mix(baseCol, vec3(.025, .028, .036), smoothstep(.61, .69, patB));
    finCol = mix(vec3(.9, .86, .8), vec3(.14, .14, .18), smoothstep(.64, .74, patB));
  } else if (id < 3.5) {
    baseCol = mix(vec3(.66, .79, .88), vec3(.95, .94, .92), smoothstep(.04, .13, abs(y)));
    float crown = 1. - smoothstep(.055, .085, length(vec2(q.x - .29, y)));
    baseCol = mix(baseCol, vec3(1.22, .14, .06), crown);
    finCol = vec3(.86, .91, .96);
  } else {
    baseCol = mix(vec3(.98, .76, .42), vec3(1.15, .28, .06), smoothstep(.44, .56, patA));
    finCol = vec3(.98, .82, .62);
  }

  float roundness = sqrt(max(0., 1. - pow(y / max(width, .001), 2.)));
  float spec = pow(max(0., dot(normalize(vec3(-y / max(width, .02), roundness, .45)),
                               normalize(vec3(-.4, .82, .4)))), 14.);
  vec3 shaded = baseCol * (.54 + .52 * roundness) + vec3(.32, .36, .34) * spec * (.7 + .35 * beat);
  float dorsal = exp(-abs(y - .012 * sin(q.x * 12.)) * 48.) * smoothstep(-.42, -.1, q.x) * smoothstep(.24, .05, q.x);
  shaded += finCol * dorsal * .28;
  float eyes = 1. - smoothstep(.016, .026, length(vec2(q.x - .34, abs(y) - .072)));
  shaded = mix(shaded, vec3(.015, .018, .025), eyes * body);

  vec3 finShade = finCol * (.56 + .44 * mix(pecRays, tailRays, tail)) * (.82 + .22 * beat);
  vec3 outCol = mix(finShade, shaded, body);
  return vec4(outCol, alpha);
}

vec3 koiSanctuary(vec2 p, float t) {
  p /= effectExtent().y;
  float aspect = uResolution.x / uResolution.y;
  float beat = uPulse * uIntensity;

  // Expanding concentric surface ripples that refract the pond and glint softly.
  vec2 rippleGrad = vec2(0.);
  float rippleRing = 0.;
  for (int i = 0; i < 3; i++) {
    float k = float(i);
    float cycle = t * .42 + k * .3333;
    float age = fract(cycle);
    float id = floor(cycle);
    vec2 center = vec2((hash(vec2(id, k * 7. + 1.)) - .5) * aspect * 1.4,
                       (hash(vec2(id, k * 7. + 5.)) - .5) * 1.4);
    vec2 d = p - center;
    float dist = length(d) + .0001;
    float waveR = age * 1.35;
    float env = exp(-abs(dist - waveR) * 14.) * (1. - age) * smoothstep(0., .08, age);
    float osc = cos((dist - waveR) * 44.);
    rippleGrad += (d / dist) * osc * env * (.75 + .65 * beat);
    // Crisp delicate concentric surface ring highlight.
    float ringA = exp(-abs(dist - waveR) * 68.);
    float ringB = exp(-abs(dist - max(0., waveR - .075)) * 78.) * .55;
    rippleRing += (ringA + ringB) * (1. - age) * smoothstep(0., .06, age);
  }
  rippleGrad += vec2(cos(p.x * 5. + t * .9), sin(p.y * 5. - t * .75)) * .12;

  vec2 u = p + rippleGrad * .028;

  // Organic mossy pond bed with smooth rounded river pebbles (not harsh tile edges).
  float silt = fbm(u * 3.1 + vec2(4.2, 1.7));
  float moss = fbm(u * 6.5 - vec2(2.1, 3.4));
  vec3 bed = mix(vec3(.012, .036, .035), vec3(.032, .078, .062), silt);
  bed = mix(bed, vec3(.052, .085, .048), smoothstep(.48, .82, moss) * .45);

  // Scatter smooth oval river stones across two scales resting in the mossy silt.
  for (int layer = 0; layer < 2; layer++) {
    float scale = layer == 0 ? 3.9 : 6.8;
    vec2 pg = u * scale + float(layer) * 11.3;
    vec2 cell = floor(pg), loc = fract(pg);
    for (int iy = -1; iy <= 1; iy++) {
      for (int ix = -1; ix <= 1; ix++) {
        vec2 off = vec2(float(ix), float(iy));
        vec2 id = cell + off;
        float s = hash(id + 13.7 * float(layer + 1));
        if (s < .24) continue;
        vec2 pt = .5 + .3 * vec2(hash(id + 2.1) - .5, hash(id + 8.7) - .5);
        vec2 dp = rotate(s * 6.283) * (loc - off - pt);
        float rad = .22 + .18 * fract(s * 7.3);
        float ell = length(dp * vec2(1., 1.28)) / rad;
        float pebble = 1. - smoothstep(.78, 1.04, ell);
        if (pebble > .001) {
          float dome = sqrt(max(0., 1. - ell * ell));
          float lit = .52 + .48 * clamp(dome * .75 - dp.x * 1.4 + dp.y * 1.4, 0., 1.);
          vec3 pCol = mix(vec3(.032, .058, .056), vec3(.088, .105, .082), fract(s * 3.7));
          pCol = mix(pCol, vec3(.115, .095, .068), smoothstep(.75, .96, s));
          bed = mix(bed, pCol * lit, pebble * (layer == 0 ? .78 : .52));
        }
      }
    }
  }

  float sunPool = exp(-dot(u - vec2(-.25, .28), u - vec2(-.25, .28)) * .68);
  bed *= .58 + .78 * sunPool;

  // Shimmering sunlit caustics projected across the river stones.
  vec2 c1 = rotate(.4) * u * 3.8 + vec2(t * .16, -t * .12);
  vec2 c2 = rotate(-.65) * u * 4.4 + vec2(-t * .14, t * .18);
  float w1 = abs(sin(c1.x + .65 * sin(c1.y + t * .3)) * cos(c1.y - .55 * cos(c1.x - t * .25)));
  float w2 = abs(sin(c2.x - .6 * cos(c2.y - t * .28)) * cos(c2.y + .6 * sin(c2.x + t * .22)));
  float caustic = pow(max(0., 1. - w1), 7.) + pow(max(0., 1. - w2), 7.);
  bed += vec3(.15, .33, .23) * caustic * (.4 + .68 * sunPool) * (.85 + .45 * beat);

  float koiShadows = 0.;
  vec4 fishes[5];
  for (int i = 0; i < 5; i++) {
    float sh = 0.;
    fishes[i] = koiFish(u, float(i), t, aspect, beat, sh);
    koiShadows = max(koiShadows, sh);
  }
  vec3 col = bed * (1. - koiShadows * .62);
  col = mix(col, vec3(.01, .065, .064), .24);
  for (int i = 0; i < 5; i++) {
    vec4 f = fishes[i];
    if (f.a > .001) {
      float depthVeil = .09 + .13 * (1. - float(i) / 4.);
      vec3 submerged = mix(f.rgb, vec3(.035, .17, .15), depthVeil);
      col = mix(col, submerged, f.a);
    }
  }

  // Glossy specular sky sheen + crisp concentric raindrop ripple rings.
  float skyGlint = pow(clamp(dot(normalize(vec3(rippleGrad * 2.2, 1.)),
                                 normalize(vec3(-.38, .48, .79))), 0., 1.), 18.);
  col += vec3(.48, .72, .64) * (rippleRing * .28 + skyGlint * .14) * (.82 + .45 * beat);

  // Floating lotus lily pads and blossoms resting on the water surface.
  float spreadX = min(aspect * .82, 1.24);
  for (int i = 0; i < 5; i++) {
    float k = float(i);
    vec2 padPos;
    float padR;
    if (i == 0) { padPos = vec2(-spreadX * .82, .64); padR = .29; }
    else if (i == 1) { padPos = vec2(-spreadX * .56, .84); padR = .19; }
    else if (i == 2) { padPos = vec2(spreadX * .78, -.58); padR = .32; }
    else if (i == 3) { padPos = vec2(spreadX * .48, -.82); padR = .21; }
    else { padPos = vec2(spreadX * .84, .56); padR = .23; }
    padPos += vec2(sin(t * .32 + k * 2.1), cos(t * .28 + k * 1.7)) * .028;
    float rot = k * 1.45 + .12 * sin(t * .25 + k);

    vec2 qs = rotate(-rot) * (p - padPos - vec2(.055, -.068)) / padR;
    float angS = atan(qs.y, qs.x);
    float notchS = smoothstep(.18, .3, abs(angS));
    float padSh = (1. - smoothstep(.88, 1.12, length(qs))) * notchS;
    col *= 1. - padSh * .52;

    vec2 qp = rotate(-rot) * (p - padPos) / padR;
    float r = length(qp);
    float ang = atan(qp.y, qp.x);
    float rimWave = 1. + .035 * sin(ang * 9. + k) + .02 * cos(ang * 5.);
    float notch = smoothstep(.14, .25, abs(ang));
    float leaf = (1. - smoothstep(rimWave - .03, rimWave + .025, r)) * notch;
    if (leaf > .001) {
      float veins = pow(.5 + .5 * cos(ang * 14. + .4 * sin(r * 7.)), 8.) * smoothstep(.08, .92, r);
      float rimTint = smoothstep(.78, 1., r);
      vec3 padCol = mix(vec3(.065, .27, .115), vec3(.14, .42, .16), smoothstep(0., 1., r));
      padCol = mix(padCol, vec3(.28, .48, .17), veins * .45);
      padCol = mix(padCol, vec3(.24, .18, .08), rimTint * .38);
      padCol *= .72 + .44 * smoothstep(-.7, .8, -qp.x * .6 + qp.y * .8);
      col = mix(col, padCol, leaf);
    }

    if (i == 0 || i == 2) {
      vec2 fl = rotate(t * .06 + k) * (p - padPos - vec2(.04, .03)) / (padR * .54);
      float fr = length(fl);
      if (fr < 1.15) {
        float fa = atan(fl.y, fl.x);
        float open = 1. + .06 * beat;
        float outer = .92 * open * (.62 + .38 * pow(abs(cos(fa * 4.)), .65));
        float inner = .64 * open * (.6 + .4 * pow(abs(cos(fa * 4. + .39)), .65));
        float pOut = 1. - smoothstep(outer - .04, outer + .03, fr);
        float pIn = 1. - smoothstep(inner - .04, inner + .03, fr);
        vec3 outerCol = mix(vec3(.92, .44, .58), vec3(1.18, .9, .93), smoothstep(.18, .88, fr));
        vec3 innerCol = mix(vec3(1.06, .62, .72), vec3(1.26, 1.06, 1.04), smoothstep(.12, .62, fr));
        col = mix(col, outerCol * (.8 + .25 * abs(cos(fa * 4.))), pOut);
        col = mix(col, innerCol, pIn * .92);
        float core = 1. - smoothstep(.14, .24, fr);
        col = mix(col, vec3(1.38, .92, .16) * (1. + .25 * beat), core);
      }
    }
  }

  for (int i = 0; i < 8; i++) {
    float k = float(i);
    float s1 = hash(vec2(k, 41.)), s2 = hash(vec2(k, 57.));
    vec2 drift = vec2(mod(s1 * 3.1 + t * (.048 + .022 * s2), aspect * 2.4) - aspect * 1.2,
                      mod(s2 * 2.7 - t * (.032 + .018 * s1), 2.4) - 1.2);
    drift.x += .06 * sin(t * .6 + k * 2.);
    vec2 qp = rotate(t * .45 + k * 1.9) * (p - drift);
    float petal = 1. - smoothstep(.018, .024, length(qp * vec2(1., 1.85)));
    col = mix(col, vec3(1.18, .82, .88), petal * .9);
  }
  return col;
}

// --- Sunken cathedral: 3D SDF raymarched Gothic nave & stained-glass shafts ---

float cathedralMap(vec3 q, out float matId) {
  float bay = 3.2;
  float zb = mod(q.z + bay * .5, bay) - bay * .5;
  float ax = abs(q.x);

  // Pointed Gothic vault tunnel carved by two intersecting circular arcs.
  float archR = length(vec2(ax + .78, max(q.y - 1.52, 0.)));
  float vault = 3.18 - archR;
  float sideWall = 2.4 - ax;
  float shell = max(vault, -sideWall);

  // Pierce tall pointed Gothic lancet windows centered in each bay wall.
  float zWin = mod(q.z, bay) - bay * .5;
  float winArch = length(vec2(abs(zWin) + .42, max(q.y - 1.88, 0.))) - 1.02;
  float winBox = max(abs(zWin) - .58, .56 - q.y);
  float lancet = max(winArch, winBox);
  float wallCut = max(shell, -max(lancet, 2.08 - ax));

  // Stone tracery mullions & Gothic rose trefoil inside each lancet window.
  float mullion = max(abs(ax - 2.38) - .07,
                      min(abs(zWin) - .04, abs(length(vec2(zWin, q.y - 2.16)) - .24) - .036));
  mullion = max(mullion, lancet - .05);

  // Transverse Gothic vault ribs at every bay seam (zb = 0) & diagonal groin ribs.
  float ribZ = abs(zb) - .14;
  float ribBand = max(ribZ, abs(archR - 3.07) - .14);
  float diag = min(abs(zb - ax * .66), abs(zb + ax * .66)) * .78 - .082;
  float groin = max(diag, abs(archR - 3.11) - .1);

  // Clustered fluted Gothic piers rising cleanly into the springline capital (y = 1.62)
  // where the transverse and groin ribs spring out seamlessly into the vault.
  vec2 colP = vec2(ax - 2.04, zb);
  float cAng = atan(colP.y, colP.x);
  float fluting = .026 * cos(cAng * 8.);
  float pier = max(length(colP) - (.22 + fluting), q.y - 1.6);
  float plinth = max(max(abs(colP.x) - .3, abs(colP.y) - .3), q.y - .38);
  float capital = max(length(colP) - (.31 + .05 * smoothstep(1.48, 1.66, q.y)), abs(q.y - 1.58) - .1);
  float column = min(min(pier, plinth), capital);

  float ledge = max(abs(ax - 2.28) - .14, abs(q.y - .54) - .06);
  float stone = min(wallCut, min(min(ribBand, groin), min(column, min(mullion, ledge))));

  float glass = 2.52 - ax;
  if (glass < stone) {
    matId = 2.;
    return glass;
  }
  matId = 1.;
  return stone;
}

vec3 cathedralNormal(vec3 p) {
  vec2 e = vec2(.0035, -.0035);
  float m;
  return normalize(
    e.xyy * cathedralMap(p + e.xyy, m) +
    e.yyx * cathedralMap(p + e.yyx, m) +
    e.yxy * cathedralMap(p + e.yxy, m) +
    e.xxx * cathedralMap(p + e.xxx, m)
  );
}

vec3 stainedGlassColor(vec3 wp, float beat) {
  float bayId = floor(wp.z / 3.2);
  float zWin = mod(wp.z, 3.2) - 1.6;
  float side = step(0., wp.x);
  float hue = hash(vec2(bayId, side * 13. + 4.));
  vec3 primary = mix(vec3(1.65, .86, .18), vec3(.22, .68, 1.75), step(.48, hue));
  vec3 accent = mix(vec3(1.55, .18, .32), vec3(.18, 1.22, .74), fract(hue * 7.3));

  vec2 uv = vec2(zWin, wp.y - 1.4);
  vec2 roseP = uv - vec2(0., .76);
  float rosette = length(roseP);
  float rosePetals = .65 + .35 * cos(atan(roseP.y, roseP.x) * 8.);
  float diamonds = abs(fract((uv.x + uv.y) * 3.8) - .5) + abs(fract((uv.x - uv.y) * 3.8) - .5);
  float lead = smoothstep(.035, .085, abs(diamonds - .5))
             * smoothstep(.016, .042, abs(rosette - .24));
  float ring = smoothstep(.26, .2, rosette);
  vec3 glass = mix(primary, accent, smoothstep(.2, .8, sin(uv.y * 5.2 + bayId) * .5 + .5));
  glass = mix(glass, vec3(1.85, 1.24, .42) * rosePetals, ring);
  return glass * (.32 + .68 * lead) * (1.1 + .55 * beat);
}

vec3 cathedralShade(vec3 ro, vec3 rd, float t, float beat) {
  float dist = .02;
  float matId = 0.;
  float hit = 0.;
  for (int i = 0; i < 54; i++) {
    vec3 pos = ro + rd * dist;
    float d = cathedralMap(pos, matId);
    if (d < .002 * (1. + dist * .35)) { hit = 1.; break; }
    dist += d * .88;
    if (dist > 26.) break;
  }

  vec3 fogCol = vec3(.018, .026, .048) + vec3(.065, .048, .032) * (.5 + .5 * beat);
  vec3 col = fogCol;

  if (hit > .5) {
    vec3 pos = ro + rd * dist;
    if (matId > 1.5) {
      col = stainedGlassColor(pos, beat);
    } else {
      vec3 n = cathedralNormal(pos);
      float dummy;
      float ao = clamp((cathedralMap(pos + n * .12, dummy) / .12) * .45
                     + (cathedralMap(pos + n * .34, dummy) / .34) * .55, .15, 1.);

      // Subtle limestone ashlar masonry courses and weathered stone grain.
      float course = smoothstep(.04, .12, abs(fract(pos.y * 3.6) - .5));
      float block = noise(vec2(pos.z * 5.2 + floor(pos.y * 3.6) * .7, pos.y * 3.6)) * .22
                  + noise(pos.xz * 12. + pos.y * 9.) * .14;
      vec3 stone = mix(vec3(.065, .072, .092), vec3(.145, .135, .128), block) * (.82 + .18 * course);

      vec3 sunDir = normalize(vec3(-.72, .54, -.28));
      float diff = max(0., dot(n, sunDir));
      float backDiff = max(0., dot(n, normalize(vec3(.72, .42, .25)))) * .5;
      float spec = pow(max(0., dot(reflect(rd, n), sunDir)), 24.);
      float bayHue = hash(vec2(floor(pos.z / 3.2), 4.));
      vec3 winTint = mix(vec3(1.15, .72, .3), vec3(.38, .68, 1.18), step(.48, bayHue));

      // Evaluate warm candle sconces on BOTH sides so vault lighting has zero center seam.
      float zb = mod(pos.z + 1.6, 3.2) - 1.6;
      float pierZ = pos.z - zb;
      float flicker = .86 + .14 * sin(t * 5.2 + floor((pos.z + 1.6) / 3.2) * 3.7);
      vec3 toL = vec3(-1.72, .72, pierZ) - pos;
      vec3 toR = vec3(1.72, .72, pierZ) - pos;
      float dL = length(toL), dR = length(toR);
      float cLight = (max(0., dot(n, toL / max(dL, .01))) / (1. + dL * dL * 1.6)
                    + max(0., dot(n, toR / max(dR, .01))) / (1. + dR * dR * 1.6)) * flicker;

      col = stone * (.18 * ao + winTint * (diff * .82 + backDiff * .46) * ao)
          + winTint * spec * .26 * ao
          + vec3(1.38, .62, .16) * cLight * (1.05 + .35 * beat);
    }
    col = mix(fogCol, col, exp(-dist * .076));
  } else {
    // Luminous distant rose-window sanctuary glow at the vanishing point.
    float vanish = exp(-length(rd.xy - vec2(0., .12)) * 4.5);
    float roseAng = atan(rd.y - .12, rd.x);
    float petals = .65 + .35 * cos(roseAng * 12. + t * .25);
    col += vec3(.65, .48, .36) * vanish * petals * (.75 + .48 * beat);
  }

  // Dramatic volumetric colored stained-glass sunbeams slanting across the nave.
  float marchEnd = min(dist, 18.5);
  vec3 shafts = vec3(0.);
  float stepLen = marchEnd / 24.;
  // Interleaved gradient noise eliminates grainy static while keeping beams silky.
  float dither = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  for (int i = 0; i < 24; i++) {
    float s = (float(i) + dither) * stepLen;
    vec3 vp = ro + rd * s;
    float bayId = floor((vp.z + .35) / 3.2);
    float zShift = mod(vp.z + vp.x * .24, 3.2) - 1.6;
    float beamZ = exp(-zShift * zShift * 5.2);
    // Diagonal sunbeams streaming down from the upper side windows toward the aisle.
    float diag = abs((vp.y - 1.45) - vp.x * .56);
    float beamCross = exp(-diag * diag * 1.55) * smoothstep(2.45, 1.35, abs(vp.x))
                    * smoothstep(.02, .38, vp.y);
    float haze = .54 + .46 * noise(vec2(vp.z * 1.6 - t * .28, vp.y * 2.1 + vp.x * 1.1));
    float dust = pow(noise(vp.xz * 7.5 + vec2(0., vp.y * 7.5 - t * .55)), 5.) * .85;
    float hue = hash(vec2(bayId, 4.));
    vec3 shaftCol = mix(vec3(1.45, .82, .26), vec3(.28, .68, 1.48), step(.48, hue));
    shaftCol = mix(shaftCol, vec3(1.35, .26, .4), step(.76, hash(vec2(bayId, 11.))) * .65);
    shafts += shaftCol * beamZ * beamCross * (haze + dust) * exp(-s * .085) * stepLen * .2;
  }
  col += shafts * (1.05 + .6 * beat);
  return col;
}

vec3 sunkenCathedral(vec2 p, float t) {
  p /= effectExtent().y;
  float beat = uPulse * uIntensity;

  vec3 ro = vec3(.16 * sin(t * .24), .82 + .07 * sin(t * .36), t * 1.05);
  vec3 target = ro + vec3(-.09 * sin(t * .24), .24 + .04 * cos(t * .29), 2.8);
  vec3 fwd = normalize(target - ro);
  vec3 right = normalize(cross(vec3(0., 1., 0.), fwd));
  vec3 up = cross(fwd, right);
  vec3 rd = normalize(fwd * 1.38 + right * p.x + up * p.y);

  if (rd.y < -.002) {
    float floorT = -ro.y / rd.y;
    if (floorT > 0. && floorT < 28.) {
      vec3 fp = ro + rd * floorT;
      if (abs(fp.x) < 2.35) {
        vec2 tile = abs(fract(fp.xz * vec2(.85, .625)) - .5);
        float seam = smoothstep(.46, .495, max(tile.x, tile.y));
        float wetWave = noise(fp.xz * 4.5 + vec2(0., t * .35)) - .5;
        vec3 reflDir = normalize(vec3(rd.x + wetWave * .026, -rd.y, rd.z + wetWave * .026));
        vec3 refl = cathedralShade(fp + vec3(0., .015, 0.), reflDir, t, beat);
        float fresnel = .28 + .66 * pow(1. - clamp(-rd.y, 0., 1.), 3.);
        vec3 marble = vec3(.018, .022, .034) * (1. - .55 * seam);
        float zPool = mod(fp.z, 3.2) - 1.6;
        float pool = exp(-zPool * zPool * 3.2) * smoothstep(2.2, .1, abs(fp.x));
        float hue = hash(vec2(floor(fp.z / 3.2), 4.));
        vec3 poolCol = mix(vec3(.56, .28, .09), vec3(.14, .28, .62), step(.48, hue));
        vec3 floorCol = mix(marble + poolCol * pool * (.42 + .35 * beat), refl, fresnel * (1. - .35 * seam));
        vec3 fogCol = vec3(.018, .026, .048) + vec3(.065, .048, .032) * (.5 + .5 * beat);
        return mix(fogCol, floorCol, exp(-floorT * .076));
      }
    }
  }

  return cathedralShade(ro, rd, t, beat);
}
`;
