// The order is shared by the selector and shader dispatch.
export const presetNames = [
  'Nebula drift', 'Silk waves', 'Fractal dream', 'Solar eclipse',
  'Hyperdrive', 'Liquid mercury', 'Ink garden', 'Crystal cavern',
  'Tidal glass', 'Lava lantern', 'Desert contours', 'Firefly forest', 'Prism dance',
];

export const additionalEffects = /* glsl */ `
vec3 eclipse(vec2 p, float t) {
  float r = length(p), a = atan(p.y, p.x);
  float turbulence = fbm(vec2(cos(a), sin(a)) * 4. + t * .09);
  float edge = .48 + .008 * sin(a * 7. + t);
  float corona = exp(-max(r - edge, 0.) * (7. + turbulence * 9.));
  float rays = pow(.5 + .5 * sin(a * 43. + turbulence * 14. + t * .2), 3.);
  vec3 col = vec3(1., .25, .025) * corona * (.25 + rays * .65);
  col += vec3(1., .75, .3) * exp(-abs(r - edge) * 160.) * 1.3;
  col += vec3(.4, .09, .01) * exp(-abs(r - edge) * 14.);
  col *= smoothstep(edge - .008, edge + .003, r);
  return col * (1. + uPulse * uIntensity * .25) + stars(p) * smoothstep(.6, 1., r);
}
vec3 hyperdrive(vec2 p, float t) {
  p += vec2(sin(t * .13), cos(t * .17)) * .08;
  float r = max(length(p), .001), a = atan(p.y, p.x);
  vec3 col = vec3(.003, .008, .025);
  for (int i = 0; i < 3; i++) {
    float layer = float(i);
    float angle = (a / 6.283185 + .5) * (90. + layer * 45.);
    float lane = floor(angle);
    float seed = hash(vec2(lane, layer));
    float travel = fract(log(r) * .55 - t * (.35 + layer * .1) + seed * 8.);
    float streak = pow(max(0., 1. - abs(fract(angle) - .5) * 2.), 14.);
    streak *= pow(travel, 18.) * step(.4, seed) * smoothstep(.04, .9, r);
    col += mix(vec3(.04, .35, 1.), vec3(.55, .9, 1.), seed) * streak * 2.;
  }
  col += vec3(.015, .055, .2) * exp(-r * 4.);
  return col * (1. + uPulse * uIntensity * .2);
}
float metalHeight(vec2 p, float t) {
  return sin(p.x * 3. + sin(p.y * 2. + t * .4))
    + .55 * sin(p.y * 4. - t * .3 + cos(p.x * 3.))
    + .2 * sin(p.x * 7. + p.y * 5. + t * .2);
}
vec3 mercury(vec2 p, float t) {
  float h = metalHeight(p, t);
  vec2 gradient = vec2(metalHeight(p + vec2(.004, 0.), t) - h,
                       metalHeight(p + vec2(0., .004), t) - h) / .004;
  vec3 normal = normalize(vec3(-gradient * .45, 1.));
  vec3 reflection = reflect(vec3(0., 0., -1.), normal);
  float strip = pow(.5 + .5 * sin(reflection.y * 7. + reflection.x * 3.), 14.);
  float broad = pow(max(0., dot(normal, normalize(vec3(-.5, .8, 1.)))), 4.);
  vec3 col = vec3(.035, .055, .08) + vec3(.55, .65, .72) * strip + broad * vec3(.15, .19, .23);
  col += vec3(.27, .12, .04) * pow(max(0., reflection.x), 5.);
  return col * (1. + uPulse * uIntensity * .12);
}
vec3 ink(vec2 p, float t) {
  vec3 paper = vec3(.95, .82, .64);
  vec2 flow = vec2(fbm(p * 2. + t * .07), fbm(p * 2. + 7. - t * .06)) - .5;
  vec3 pigment = vec3(0.);
  for (int i = 0; i < 3; i++) {
    float k = float(i);
    vec2 center = vec2(sin(k * 2.1 + t * .16), cos(k * 2.4 - t * .12)) * .5;
    float d = length(p - center + flow * .65);
    float edge = .48 + fbm(p * 4. + k * 6. + t * .04) * .3;
    float stain = 1. - smoothstep(edge - .15, edge + .04, d);
    vec3 dye = i == 0 ? vec3(.09, .8, .9) : (i == 1 ? vec3(.85, .65, .08) : vec3(.75, .12, .42));
    pigment += dye * stain * (1.5 + fbm(p * 8. + k) * 2.);
  }
  return paper * exp(-pigment) * (1. - .07 * noise(p * 180.));
}
vec3 crystal(vec2 p, float t) {
  vec2 q = rotate(.12 * sin(t * .13)) * p * 4.;
  vec2 cell = floor(q), local = fract(q);
  float first = 10., second = 10.;
  vec2 nearest = vec2(0.);
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 offset = vec2(float(x), float(y));
      vec2 id = cell + offset;
      vec2 point = .5 + .32 * sin(t * .2 + 6.283 * vec2(hash(id), hash(id + 8.)));
      float d = length(offset + point - local);
      if (d < first) { second = first; first = d; nearest = id; }
      else second = min(second, d);
    }
  }
  float seed = hash(nearest);
  vec3 tint = mix(vec3(.02, .07, .16), vec3(.2, .65, .5), seed);
  float facet = .25 + .65 * abs(sin(first * 3. + seed * 6. + t * .18));
  float seam = exp(-(second - first) * 65.);
  return tint * facet + vec3(.23, .75, .85) * seam * .32;
}
vec3 tidal(vec2 p, float t) {
  vec2 q = p * 3.;
  float caustic = 0.;
  for (int i = 0; i < 4; i++) {
    float k = float(i);
    q = rotate(.7) * q;
    q += .45 * vec2(sin(q.y * 1.7 + t * .23 + k), cos(q.x * 1.9 - t * .19));
    float ridge = abs(sin(q.x + sin(q.y + t * .2)) * cos(q.y - t * .12));
    caustic += pow(1. - ridge, 18.) * .16;
  }
  float depth = fbm(p * 2. + t * .03);
  return mix(vec3(.005, .035, .055), vec3(.025, .22, .25), depth)
    + vec3(.13, .75, .65) * caustic * (1. + uPulse * uIntensity * .25);
}
vec3 lava(vec2 p, float t) {
  float field = 0.;
  for (int i = 0; i < 7; i++) {
    float k = float(i);
    vec2 center = vec2(sin(k * 2.4 + t * .15) * .75,
                      sin(t * (.16 + k * .014) + k * 1.7) * .9);
    field += (.045 + .015 * sin(k)) / (dot(p - center, p - center) + .025);
  }
  float body = smoothstep(.72, 1.05, field);
  float rim = exp(-abs(field - .9) * 9.);
  vec3 col = vec3(.024, .003, .022);
  col += mix(vec3(.5, .025, .07), vec3(1., .28, .015), smoothstep(.9, 2.5, field)) * body;
  col += vec3(1., .4, .09) * rim * .3;
  return col * (1. + uPulse * uIntensity * .16);
}
vec3 dunes(vec2 p, float t) {
  p = rotate(-.4) * p;
  float drift = .5 + .22 * sin(p.x * 1.7 + t * .08) + .12 * sin(p.x * 3.2 - p.y * .6 - t * .06);
  float height = p.y * 5. + drift * 5. + sin(p.x * 1.2 + t * .08);
  float ridge = .5 + .5 * sin(height * 4.);
  float light = pow(ridge, 3.);
  float grain = noise(p * 350.);
  vec3 sand = mix(vec3(.055, .019, .009), vec3(.65, .29, .095), light);
  return sand * (.8 + .2 * grain) + vec3(.22, .085, .02) * drift;
}
vec3 fireflies(vec2 p, float t) {
  vec3 col = vec3(.003, .012, .009) + vec3(.012, .03, .016) * fbm(p * 2.);
  for (int i = 0; i < 42; i++) {
    float k = float(i), seed = hash(vec2(k, 4.));
    vec2 center = vec2(hash(vec2(k, 1.)) * 4. - 2., hash(vec2(k, 2.)) * 2.6 - 1.3);
    center += vec2(sin(t * (.12 + seed * .2) + k), cos(t * .15 + k * 2.)) * .18;
    float radius = mix(.008, .055, seed * seed);
    float d = length(p - center);
    float glow = exp(-d * d / (radius * radius));
    float halo = exp(-d / (radius * 3.)) * .1;
    float breath = .35 + .65 * pow(.5 + .5 * sin(t * .7 + k * 1.8), 2.);
    col += mix(vec3(.15, .65, .3), vec3(.9, .7, .14), seed) * (glow + halo) * breath;
  }
  return col;
}
vec3 prism(vec2 p, float t) {
  float a = atan(p.y, p.x), r = length(p);
  a = abs(mod(a + t * .07, 1.047198) - .523599);
  vec2 q = vec2(cos(a), sin(a)) * r;
  vec3 col = vec3(.006, .003, .022);
  for (int i = 0; i < 6; i++) {
    float k = float(i);
    vec2 z = rotate(k * .55 + t * .09) * (q - vec2(.22 + .19 * k, .035 * sin(t * .2 + k)));
    float diamond = abs(z.x) + abs(z.y) * 1.7;
    float shape = 1. - smoothstep(.17, .19, diamond);
    float edge = exp(-abs(diamond - .18) * 100.);
    vec3 tint = .5 + .5 * cos(vec3(0., 2.1, 4.2) + k * 1.2 + t * .08);
    col = mix(col, tint * (.12 + .35 * diamond), shape * .85);
    col += tint * edge * .38;
  }
  return col * (1. + uPulse * uIntensity * .2);
}
`;
