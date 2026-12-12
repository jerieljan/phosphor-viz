// The order is shared by the selector and shader dispatch.
export const presetNames = [
  'Nebula drift', 'Silk waves', 'Fractal dream', 'Solar eclipse',
  'Hyperdrive', 'Liquid mercury', 'Ink garden', 'Crystal cavern',
  'Tidal glass', 'Lava lantern', 'Desert contours', 'Firefly forest', 'Prism dance',
  'Velocity streaks', 'Laser ballet', 'Firework bloom', 'Thunderstorm', 'Ember flames',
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

// Distance to a finite trail keeps bright heads and soft tails free of hard edges.
float trailDistance(vec2 p, vec2 a, vec2 b) {
  vec2 ab = b - a;
  float along = clamp(dot(p - a, ab) / max(dot(ab, ab), .00001), 0., 1.);
  return length(p - a - ab * along);
}
vec2 effectExtent() {
  return vec2(uResolution.x / uResolution.y, 1.)
    * mix(1., .75, step(uResolution.x, uResolution.y));
}
vec3 velocity(vec2 p, float t) {
  vec2 q = rotate(-.18 + .06 * sin(t * .12)) * p;
  vec3 col = vec3(.003, .006, .018);
  float span = length(effectExtent()) * 2. + 2.;
  for (int i = 0; i < 36; i++) {
    float k = float(i), seed = hash(vec2(k, 32.));
    float depth = .2 + .8 * seed;
    float head = (fract(t * (.22 + depth * .5) + hash(vec2(k, 8.))) - .5) * span;
    float lane = (hash(vec2(k, 9.)) - .5) * span;
    float tail = .12 + depth * .9 + uPulse * uIntensity * .16;
    float d = trailDistance(q, vec2(head - tail, lane), vec2(head, lane));
    float taper = smoothstep(head - tail - .04, head + .01, q.x);
    vec3 tint = mix(vec3(.015, .4, 1.), vec3(1., .055, .22), seed);
    float streak = exp(-d * (280. - depth * 100.)) * taper;
    col += tint * (streak * 1.4 + exp(-d * 30.) * taper * .09) * depth;
    col += vec3(.55, .85, 1.) * exp(-length(q - vec2(head, lane)) * 230.) * depth;
  }
  col += vec3(.015, .035, .09) * exp(-abs(q.y) * 3.);
  return col;
}
vec3 lasers(vec2 p, float t) {
  vec2 extent = effectExtent();
  float haze = fbm(p * 2.2 + vec2(t * .1, -t * .16));
  float wisps = fbm(p * 4. + vec2(-t * .15, t * .08));
  vec3 col = mix(vec3(.004, .01, .025), vec3(.025, .045, .075), haze);
  // Four independent projectors sweep overlapping fans through moving fog.
  for (int bankIndex = 0; bankIndex < 4; bankIndex++) {
    float bank = float(bankIndex);
    float side = bank < 2. ? 1. : -1.;
    vec2 source = vec2((bank / 3. * 1.76 - .88) * extent.x, -extent.y * .9);
    float sweep = side * .35 + sin(t * (.42 + bank * .035) + bank * 1.8) * .55;
    float spread = .075 + .045 * (.5 + .5 * sin(t * .37 + bank));
    vec3 tint = .5 + .5 * cos(vec3(0., 2.1, 4.2) + bank * 1.65 + t * .14);
    tint = mix(tint, vec3(.05, .65, 1.), .15);
    vec2 delta = p - source;
    float distanceFromSource = length(delta);
    float angleFromSource = atan(delta.x, delta.y);
    float sheet = 1. - smoothstep(spread * 3., spread * 4.8, abs(angleFromSource - sweep));
    col += tint * sheet * (.035 + haze * .16 + wisps * .06)
      * exp(-distanceFromSource * .27) * smoothstep(0., .12, delta.y);
    for (int ray = 0; ray < 9; ray++) {
      float fan = float(ray) - 4.;
      float angle = sweep + fan * spread;
      vec2 direction = vec2(sin(angle), cos(angle));
      float along = dot(delta, direction);
      float d = abs(delta.x * direction.y - delta.y * direction.x);
      float visible = smoothstep(0., .06, along) * exp(-max(along, 0.) * .18);
      float beam = exp(-d * 340.) * .7 + exp(-d * 65.) * .25;
      float fog = exp(-d * 10.) * (.15 + haze * .45) * .24;
      col += tint * (beam + fog) * visible * (.7 + .4 * uPulse * uIntensity);
    }
    col += tint * exp(-distanceFromSource * 38.) * 1.2;
    col += tint * exp(-distanceFromSource * 4.) * haze * .15;
  }
  // Faint airborne dust makes the space between the fans feel alive.
  col += stars(p + vec2(t * .015, -t * .025)) * haze * .22;
  return col;
}
vec3 fireworks(vec2 p, float t) {
  vec2 extent = effectExtent();
  float sky = smoothstep(-extent.y, extent.y, p.y);
  float smoke = fbm(p * 1.8 + vec2(t * .035, -t * .055));
  float wisps = fbm(p * 3.4 + vec2(-t * .04, t * .025));
  vec3 col = mix(vec3(.035, .018, .05), vec3(.005, .012, .035), sky);
  col += vec3(.045, .045, .085) * smoke * (.4 + .6 * wisps);
  col += stars(p) * (.5 + sky * .7) * (1. - smoke * .5);
  // Four distant shells and three large foreground shells overlap in time.
  for (int shell = 0; shell < 7; shell++) {
    float k = float(shell), foreground = step(3.5, k);
    float clock = t * (.62 + foreground * .07) + k * .79;
    float cycle = floor(clock / 4.6), age = mod(clock, 4.6);
    float seed = hash(vec2(cycle, k + 19.));
    vec2 center = vec2((hash(vec2(cycle, k + 2.)) - .5) * extent.x * 1.65,
                       mix(.1, .7, seed) * extent.y - foreground * .15);
    vec3 tint = .5 + .5 * cos(vec3(0., 2.1, 4.2) + seed * 6.28 + k);
    tint = mix(tint, vec3(1., .55, .12), .15);
    float launch = clamp(age / .6, 0., 1.);
    vec2 rocket = mix(vec2(center.x - .12, -extent.y - .15), center, launch);
    float rocketFade = 1. - smoothstep(.5, .63, age);
    col += vec3(1., .55, .15) * exp(-trailDistance(p, rocket, rocket - vec2(.018, .24)) * 180.) * rocketFade;
    float burst = max(age - .6, 0.);
    float alive = smoothstep(0., .04, burst) * (1. - smoothstep(1.6, 3.9, burst));
    float scale = mix(.48, 1.05, foreground) * min(1., extent.x * 1.4);
    float gravity = mix(.045, .085, foreground);
    float expansion = 1. - exp(-burst * 1.25);
    vec2 fallingCenter = center - vec2(0., gravity * burst * burst);
    float radius = scale * expansion;
    float smokeGlow = exp(-length(p - fallingCenter) * 2.5 / max(scale, .1));
    col += tint * smokeGlow * (smoke * .6 + wisps * .25) * alive * .32;
    col += tint * exp(-length(p - center) * 5.) * exp(-burst * 3.) * alive * .32;
    // Skip spark calculations outside each shell's conservative bounds.
    if (length(p - fallingCenter) < radius + .5 && alive > .001) {
      for (int spark = 0; spark < 48; spark++) {
        float j = float(spark), random = hash(vec2(j + k * 53., cycle));
        float angle = j * 2.399963 + random * .15;
        vec2 velocity = vec2(cos(angle), sin(angle)) * (.4 + random * .6) * scale;
        float previous = max(0., burst - .15 - random * .25);
        vec2 head = fallingCenter + velocity * expansion;
        vec2 tail = center + velocity * (1. - exp(-previous * 1.25))
          - vec2(0., gravity * previous * previous);
        float d = trailDistance(p, tail, head);
        float twinkle = .7 + .3 * sin(j * 7. + burst * 13.);
        float brightness = mix(.5, 1., foreground) * alive * twinkle;
        vec3 sparkTint = mix(tint, vec3(1., .55, .12), smoothstep(1.3, 3.7, burst) * .6);
        col += sparkTint * (exp(-d * mix(340., 220., foreground)) + .16 * exp(-d * 55.)) * brightness;
        col += vec3(1., .85, .6) * exp(-length(p - head) * 320.) * brightness * .65;
      }
    }
  }
  return col * (1. + uPulse * uIntensity * .12);
}
float lightningNoise(float y, float seed) {
  float cell = floor(y);
  return mix(hash(vec2(cell, seed)), hash(vec2(cell + 1., seed)), fract(y));
}
float lightningPath(float y, float seed) {
  return (lightningNoise(y * 7., seed) - .5) * .3
    + (lightningNoise(y * 23., seed + 3.) - .5) * .12;
}
vec3 thunderstorm(vec2 p, float t) {
  vec2 extent = effectExtent();
  float clock = t * .48;
  float strike = floor(clock), age = fract(clock);
  float seed = hash(vec2(strike, 91.));
  float flash = smoothstep(.02, .045, age) * (1. - smoothstep(.075, .23, age));
  float cloud = fbm(p * 2. + vec2(t * .12, -t * .03));
  float canopy = smoothstep(-.2, .9, p.y / extent.y);
  vec3 col = mix(vec3(.008, .018, .033), vec3(.05, .075, .12), cloud * canopy);
  float origin = (seed - .5) * extent.x * 1.4;
  float bolt = origin + lightningPath(p.y, strike);
  float d = abs(p.x - bolt);
  float height = smoothstep(-extent.y * .82, -extent.y * .6, p.y)
    * (1. - smoothstep(extent.y * .65, extent.y * .92, p.y));
  float glow = (exp(-d * 350.) + exp(-d * 60.) * .4) * height;
  for (int i = 0; i < 4; i++) {
    float k = float(i);
    float forkY = extent.y * (.5 - k * .28);
    float drop = forkY - p.y;
    float side = mod(k, 2.) * 2. - 1.;
    float fork = origin + lightningPath(forkY, strike) + side * drop * (.5 + seed * .4)
      + lightningPath(p.y, strike + k + 8.) * smoothstep(0., .15, drop);
    float branch = smoothstep(0., .025, drop) * (1. - smoothstep(.22, .55, drop));
    glow += exp(-abs(p.x - fork) * 280.) * branch * .6;
  }
  col += vec3(.5, .65, 1.) * glow * flash * (1.1 + uIntensity * .5);
  // Local cloud illumination, rather than a full-screen white flash.
  col += vec3(.12, .18, .32) * exp(-abs(p.x - origin) * 2.) * canopy * cloud * flash;
  float gust = .22 + .1 * sin(t * .43) + .045 * sin(t * .91);
  float mist = fbm(p * vec2(1.4, 3.) + vec2(t * .18, t * .04));
  col += vec3(.025, .04, .065) * mist * (1. - canopy * .6);
  // Each depth layer has its own wind, drop width, length, and speed.
  // Random offsets and speeds per column prevent a repeating rain lattice.
  for (int layer = 0; layer < 5; layer++) {
    float k = float(layer), depth = k / 4.;
    float scaleX = mix(65., 13., depth), scaleY = mix(9., 3.2, depth);
    float slant = gust + (depth - .5) * .14;
    vec2 rain = vec2(p.x + p.y * slant + t * .035 * depth, p.y) * vec2(scaleX, scaleY);
    float column = floor(rain.x);
    float columnSeed = hash(vec2(column, k + 61.));
    rain.y += t * mix(6., 11., depth) * (.65 + columnSeed * .8) + columnSeed * 17.;
    vec2 cell = vec2(column, floor(rain.y));
    float seedRain = hash(cell + k * 19.);
    vec2 local = fract(rain);
    float x = .15 + .7 * hash(cell + 8. + k);
    float y = .65 + .12 * hash(cell + 24.);
    float dropLength = mix(.16, .6, depth) * (.65 + .35 * hash(cell + 43.));
    float width = mix(.0012, .0035, depth) * (.65 + seedRain * .8);
    width = max(width, extent.y / uResolution.y * .8);
    float across = (local.x - x) / scaleX;
    float line = exp(-across * across / (width * width))
      * smoothstep(y - dropLength, y, local.y) * (1. - smoothstep(y, y + .05, local.y));
    float density = .48 + .12 * sin(t * .3 + k * 1.7);
    float light = .35 + depth * .8 + flash * exp(-abs(p.x - origin) * 2.);
    col += vec3(.19, .3, .45) * line * step(density, seedRain) * light;
  }
  return col;
}
vec3 flames(vec2 p, float t) {
  float height = vUv.y;
  vec2 q = vec2(p.x * 2.6, height * 3.);
  vec2 flow = vec2(fbm(q + vec2(0., -t * .8)), fbm(q * 1.7 + vec2(6., -t * 1.3)));
  float tongues = fbm(q * vec2(1.5, .7) + (flow - .5) * 2.4 + vec2(0., -t * 1.1));
  float fuel = 1. - height * 1.35 + (tongues - .5) * .9
    + .08 * uPulse * uIntensity * (1. - height);
  float body = smoothstep(.16, .5, fuel);
  float heat = clamp((fuel - .22) * 1.5, 0., 1.);
  vec3 hot = mix(vec3(.8, .035, .002), vec3(1.5, .42, .015), smoothstep(.05, .55, heat));
  hot = mix(hot, vec3(1.7, 1.2, .38), smoothstep(.5, 1., heat));
  vec3 col = vec3(.018, .003, .001) + hot * body;
  col += vec3(.12, .02, .002) * (1. - height) * flow.x;
  vec2 extent = effectExtent();
  for (int i = 0; i < 24; i++) {
    float k = float(i), seed = hash(vec2(k, 46.));
    float rise = fract(t * (.13 + seed * .14) + seed * 8.);
    float x = (hash(vec2(k, 12.)) - .5) * extent.x * 2.
      + sin(rise * 5. + t * .6 + k) * .08;
    vec2 ember = vec2(x, mix(-extent.y, extent.y * 1.1, rise));
    float d = trailDistance(p, ember, ember - vec2(.007, .025 + seed * .035));
    col += vec3(1., .27, .025) * exp(-d * 220.) * sin(rise * 3.14159) * .8;
  }
  return col;
}
`;
