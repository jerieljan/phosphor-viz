// The order is shared by the selector and shader dispatch.
export const presetNames = [
  'Nebula drift', 'Silk waves', 'Fractal dream', 'Solar eclipse',
  'Hyperdrive', 'Liquid mercury', 'Ink garden', 'Crystal cavern',
  'Tidal glass', 'Lava lantern', 'Desert contours', 'Firefly forest', 'Prism dance',
  'Velocity streaks', 'Laser ballet', 'Firework bloom', 'Thunderstorm', 'Ember flames',
];

export const additionalEffects = /* glsl */ `
vec3 eclipse(vec2 p, float t) {
  float beat = uPulse * uIntensity;
  float radius = min(.48, .54 * uResolution.x / uResolution.y);
  float r = length(p), d = r - radius, h = max(d, 0.);
  vec2 radial = p / max(r, .0001);
  // Bend fine streamers around slower plumes without a polar seam.
  float plume = fbm(radial * 3.6 + vec2(t * .09, -h * 2.));
  vec2 flow = rotate(h * (plume - .5) * 1.8 - .06 * t) * radial;
  float strands = noise(flow * 62. + h * 4. - t * .3);
  float reach = .07 + .52 * plume * plume + .06 * beat;
  vec3 col = vec3(.007, .009, .024) + stars(p) * smoothstep(.12, .55, h);
  col += vec3(.84, .19, .03) * exp(-h / reach) * (.22 + strands * strands);
  col += vec3(1., .46, .09) * exp(-h * 32.) * (.4 + plume + beat * .45);
  float pixel = 2. / uResolution.y;
  col += vec3(1., .81, .46) * exp(-abs(d) / max(pixel, .007)) * 2.;
  col *= smoothstep(-pixel, pixel, d);

  // Sunlight peeks around the limb and spreads along its tangent.
  vec2 light = rotate(.65 + .14 * t) * p - vec2(radius, 0.);
  float bead = length(light * vec2(1.7, .75));
  col += vec3(1., .65, .31) * exp(-bead * 15.) * (1.3 + beat);
  col += vec3(1., .94, .8) * exp(-bead * 55.) * 4.;
  return col;
}
vec3 hyperdrive(vec2 p, float t) {
  float beat = uPulse * uIntensity;
  vec2 drift = vec2(sin(t * .31), cos(t * .23)) * .16;
  p -= drift / (1. + dot(p, p) * 2.);
  float r = max(length(p), .001);
  float a = atan(p.y, p.x + .000001) + .12 * sin(t * .32 + r * .9);
  float depth = log(r);
  float pixel = 2. / max(uResolution.y, 1.);
  vec3 col = vec3(.003, .005, .022);
  // A rolling bank of light behind the stars gives the tunnel a curved wall.
  float wall = .5 + .5 * sin(5. * a + depth * 2. - t * .8);
  col += mix(vec3(.04, .009, .11), vec3(.008, .09, .24), wall)
       * exp(-r * 1.6) * (1. + .5 * beat);
  for (int i = 0; i < 3; i++) {
    float layer = float(i);
    float count = 72. + layer * 36.;
    float angle = (a / 6.2831853 + .5) * count + layer * .31;
    float lane = mod(floor(angle), count);
    float seed = hash(vec2(lane, layer));
    float travel = fract(depth * .56 - t * (.46 + layer * .16) + seed * 8. + .65) - .65;
    float tail = exp(-max(-travel, 0.) * (16. - 7. * beat))
               * (1. - smoothstep(0., .018, travel));
    float head = exp(-abs(travel) * 100.);
    float width = .00065 + r * (.0008 + .002 * seed);
    float d = abs(fract(angle) - .5) * 6.2831853 * r / count;
    float edge = max(width, pixel);
    float line = exp(-d * d / (edge * edge)) * width / edge;
    float bloom = exp(-d / (width * 3.5));
    vec3 hue = mix(vec3(.06, .26, 1.), vec3(.18, .94, 1.), seed);
    if (seed > .88) hue = vec3(1., .26, .12);
    col += (hue * tail * (line * 1.6 + bloom * .25) + vec3(.82, .94, 1.) * head * line * 2.)
         * smoothstep(.035, .42, r) * smoothstep(.12, .45, seed);
  }
  col += vec3(.2, .65, 1.) * (exp(-r * 17.) + .38 * exp(-abs(p.y) * 190. - abs(p.x) * 5.))
       * (1. + beat);
  return col * (1. + beat * .23);
}
float metalHeight(vec2 p, float t) {
  return sin(p.x * 3. + sin(p.y * 2. + t * .4))
    + .55 * sin(p.y * 4. - t * .3 + cos(p.x * 3.))
    + .2 * sin(p.x * 7. + p.y * 5. + t * .2);
}
vec3 mercury(vec2 p, float t) {
  float beat = uPulse * uIntensity;
  float h = metalHeight(p, t);
  vec2 gradient = vec2(metalHeight(p + vec2(.004, 0.), t) - h,
                       metalHeight(p + vec2(0., .004), t) - h) / .004;
  // A travelling ripple bends the reflected lights around a drifting impact.
  vec2 offset = p - vec2(.38 * sin(t * .27), .28 * cos(t * .31));
  float r = sqrt(dot(offset, offset) + .002);
  gradient += offset / r * cos(r * 19. - t * 3.2) * exp(-1.6 * r) * (.52 + .85 * beat);
  vec3 normal = normalize(vec3(-gradient * .45, 1.));
  vec3 reflection = reflect(vec3(0., 0., -1.), normal);
  // Reflect a cool skylight and a narrow copper light on opposite sides.
  float sky = reflection.y + .24 * reflection.x;
  float key = abs(sky - .42 - .14 * sin(t * .38));
  float rim = abs(reflection.x - .32 * reflection.z - .78);
  vec3 col = mix(vec3(.012, .019, .034), vec3(.28, .4, .55), smoothstep(-.08, .98, sky));
  col += vec3(.85, .94, 1.) * (exp(-key * key * 52.) + .65 * exp(-key * 55.));
  col += vec3(1., .46, .19) * (exp(-rim * 24.) + .23 * exp(-rim * 4.));
  col += vec3(.36, .58, .78) * exp(-abs(sky + .64) * 32.) * (1. + beat);
  return col * (.66 + .46 * smoothstep(-1.6, 1.2, h));
}
vec3 ink(vec2 p, float t) {
  vec3 paper = vec3(.95, .82, .64);
  float grain = noise(p * vec2(165., 240.));
  float beat = uPulse * uIntensity;
  if (uResolution.x < uResolution.y) p = vec2(p.y, -p.x) * 1.45;
  vec2 flow = vec2(fbm(p * 2. + t * .07), fbm(p * 2. + 7. - t * .06)) - .5;
  vec3 pigment = vec3(0.);
  for (int i = 0; i < 3; i++) {
    float k = float(i);
    vec2 center = vec2(.68 * sin(k * 2.1 + t * .16), .30 * cos(k * 2.4 - t * .12));
    vec2 q = p - center + rotate(k * 1.2) * flow * .58;
    float wash = fbm(q * 4. + k * 6. + t * .04);
    float wet = .36 + wash * .37 - length(q * vec2(.86, 1.));
    // A translucent bleed beyond the darker drying edge, with pigment caught in the paper.
    float bleed = smoothstep(-.16, .04, wet);
    float rim = exp(-abs(wet + .01 * (grain - .5)) * 72.);
    float bloom = .5 + .5 * sin(wet * 38. - t * .55 + wash * 6.);
    float pool = smoothstep(-.01, .12, wet) * (.5 + 1.7 * wash + .5 * bloom);
    vec3 dye = i == 0 ? vec3(.06, .78, 1.2) : (i == 1 ? vec3(1., .72, .1) : vec3(1.1, .14, .42));
    pigment += dye * (.35 * bleed + (.72 + .8 * beat) * rim + pool) * (.82 + .36 * grain);
  }
  return paper * exp(-pigment) * (1. - .07 * grain);
}
vec3 crystal(vec2 p, float t) {
  float beat = uPulse * uIntensity;
  vec2 q = rotate(.12 * sin(t * .13)) * p * 3.2;
  q += vec2(.24 * sin(t * .15), t * .065);
  vec2 cell = floor(q), local = fract(q);
  float first = 10., second = 10.;
  vec2 nearest = vec2(0.), normal = vec2(0.), runner = vec2(0.);
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 offset = vec2(float(x), float(y));
      vec2 id = cell + offset;
      vec2 point = .5 + .32 * sin(t * .2 + 6.283 * vec2(hash(id), hash(id + 8.)));
      vec2 delta = local - offset - point;
      float d = dot(delta, delta);
      if (d < first) {
        second = first; runner = normal;
        first = d; normal = delta; nearest = id;
      } else if (d < second) {
        second = d; runner = delta;
      }
    }
  }
  float seed = hash(nearest);
  // Each neighboring stone defines a bevel facing a different direction.
  vec2 axis = normal - runner;
  float inv = 1. / max(length(axis), .001);
  float edge = .5 * (second - first) * inv;
  vec2 light = rotate(t * .36) * vec2(.8, .6);
  float facing = dot(axis * inv, light);
  float bevel = 1. - smoothstep(.14, .15, edge);
  float sweep = .5 + .5 * sin(4. * p.x - 2. * p.y - t + seed * 4.);
  vec3 tint = mix(vec3(.045, .035, .23), vec3(.01, .53, .42), seed);
  float plane = .38 + .26 * sweep + dot(normal, light) * .3;
  vec3 col = tint * mix(plane, .48 + .42 * facing, bevel);
  float glint = pow(max(facing, 0.), 18.) * bevel * sweep;
  float seam = exp(-edge * 60.) * (.08 + .38 * sweep + .3 * beat);
  col += vec3(.55, .96, 1.) * (glint * (.65 + beat) + seam);
  return col + vec3(.16, .38, .52) * exp(-abs(edge - .145) * 110.) * sweep;
}
vec3 tidal(vec2 p, float t) {
  float beat = uPulse * uIntensity;
  float height = clamp(.5 + .5 * p.y, 0., 1.);
  // Refract a fan of sunbeams through the moving surface.
  float ray = (p.x + .65) / (1.65 - p.y);
  float swell = noise(vec2(ray * 6. - t * .18, t * .14));
  float shafts = noise(vec2(ray * 35. + 2. * swell, t * .32));
  float sun = exp(-abs(ray - .31) * 2.5);
  float light = height * height * (.32 + sun * (.8 + beat * .23));
  vec3 col = mix(vec3(.002, .022, .074), vec3(.012, .24, .31), height);
  col += vec3(.15, .66, .68) * light * (.12 + swell * shafts * shafts);

  // Compress the ripples into the distance and let their crossings sparkle.
  vec2 q = vec2(p.x, p.y - .88) * 3.4 / (1.25 - .78 * height);
  float caustic = 0.;
  for (int i = 0; i < 4; i++) {
    float k = float(i);
    q = rotate(.7) * q;
    q += .45 * vec2(sin(q.y * 1.7 + t * .23 + k), cos(q.x * 1.9 - t * .19));
    float ridge = abs(sin(q.x + sin(q.y + t * .2)) * cos(q.y - t * .12));
    caustic += pow(max(0., 1. - ridge), 18.) * .32;
  }
  float pool = (1. - smoothstep(.18, .84, height)) * (.5 + swell + .35 * beat);
  col += pool * caustic * (vec3(.018, .31, .36) + vec3(.44, .95, .72) * caustic);
  vec2 drift = p * 12. + vec2(sin(t * .31 + p.y * 3.), -t * .38);
  float seed = hash(floor(drift));
  vec2 mote = fract(drift) - .5;
  col += vec3(.57, .94, .86) * smoothstep(.89, 1., seed)
       * exp(-dot(mote, mote) * 310.) * (.15 + sun * shafts);
  return col;
}
vec3 lava(vec2 p, float t) {
  float beat = uPulse * uIntensity;
  vec2 span = effectExtent();
  float size = min(1., span.x * 1.48);
  float field = 0.;
  vec2 slope = vec2(0.);
  for (int i = 0; i < 9; i++) {
    float k = float(i);
    float phase = t * (.18 + .014 * k) + k * 1.7;
    vec2 center = span * vec2(.71 * sin(k * 2.4 + t * .15 + .32 * cos(phase)),
                              .85 * sin(phase));
    float radius = size * (.16 + .075 * sin(k * 2.1 + .6)) * (1. + .055 * beat);
    vec2 d = (p - center) / radius;
    float mass = 1. / (dot(d, d) + .44);
    field += mass;
    // The field gradient follows the surface even as two drops merge.
    slope += d * mass * mass * (size / radius);
  }
  float body = smoothstep(.84, 1.02, field);
  float rim = exp(-abs(field - .94) * 7.);
  vec3 normal = normalize(vec3(slope, .7 + field * field));
  float shine = max(0., dot(normal, vec3(-.48, .64, .6)));
  vec3 col = vec3(.026, .003, .042) + vec3(.21, .009, .032) * min(field, 1.);
  vec3 wax = mix(vec3(.48, .01, .045), vec3(1.2, .36, .018), smoothstep(1., 2.8, field));
  col += wax * body * (1. - .38 * normal.y + .22 * beat);
  col += vec3(1., .29, .055) * rim * (.44 + .24 * beat);
  return col + vec3(1., .74, .46) * body * pow(shine, 32.) * .85;
}
vec3 dunes(vec2 p, float t) {
  float beat = uPulse * uIntensity;
  float pixel = 2. / uResolution.y;
  vec3 haze = vec3(.68, .23, .105);
  vec3 col = haze;
  // Overlapping crests move faster in the foreground. Their slope separates
  // sunlit sand from the steep, sheltered face of each dune.
  for (int i = 0; i < 7; i++) {
    float layer = float(i);
    float depth = layer / 6.;
    float x = p.x * (2.8 - depth) - t * (.055 + .095 * depth) + layer * 4.2;
    float bend = x * 2.1 + layer + t * .07;
    float crest = 1.33 - .35 * layer + (.13 + .14 * depth) * sin(x) + .065 * sin(bend);
    float d = crest - p.y;
    float slope = cos(x) + .51 * cos(bend) - d * .93;
    float sun = smoothstep(-.4, .25, slope);
    vec3 sand = mix(vec3(.065, .018, .038), vec3(.95, .38, .09), sun);
    sand *= .45 + .65 * exp(-max(d, 0.) * 3.6);
    float ripple = sin(78. * d + 9. * sin(x + d * 3.) - t * .55);
    sand *= 1. + .085 * ripple * depth * smoothstep(.02, .16, d);
    float glint = exp(-abs(d) * 105.) * (.55 + .45 * sin(x * 2. + t * .62));
    sand += vec3(1., .58, .22) * glint * (.45 + beat);
    col = mix(col, mix(sand, haze, .58 * (1. - depth)), smoothstep(-pixel, pixel, d));
  }
  return col * (.9 + .2 * noise(p * 340.));
}
vec3 fireflies(vec2 p, float t) {
  vec2 extent = effectExtent();
  vec2 uv = p / extent;
  float beat = uPulse * uIntensity;
  float fog = fbm(p * vec2(2.4, 5.) - vec2(t * .065, 0.));
  float clearing = exp(-2. * uv.x * uv.x - 3. * (uv.y - .25) * (uv.y - .25));
  vec3 col = vec3(.004, .014, .022) + vec3(.024, .22, .21) * clearing * (.6 + fog);
  // Stagger distant trunks behind the mist and leave an opening in the foreground.
  for (int j = 0; j < 3; j++) {
    float layer = float(j);
    float x = uv.x * (8. - 2.5 * layer) + 13. * layer + .11 * sin(p.y * 3. + layer);
    float seed = hash(vec2(floor(x), 12.));
    float offset = fract(x) - .27 - seed * .46;
    float width = (.04 + seed * .09) * (1. - .34 * uv.y) + .14 * smoothstep(.42, .95, -uv.y);
    float trunk = 1. - smoothstep(width, width + .055 - .02 * layer, abs(offset));
    if (j == 2) trunk *= smoothstep(.18, .5, abs(uv.x));
    col *= 1. - trunk * (.34 + .28 * layer);
    col += vec3(.012, .044, .027) * fog * exp(-6. * abs(uv.y + .12 * layer));
  }
  col *= 1. - .86 * smoothstep(.42, .94, -uv.y + .32 * (fog - .5));
  for (int i = 0; i < 42; i++) {
    float k = float(i), seed = hash(vec2(k, 4.));
    vec2 center = vec2(hash(vec2(k, 1.)), hash(vec2(k, 2.))) * 2. - 1.;
    center += vec2(sin(t * (.12 + seed * .2) + k), cos(t * .23 + k * 2.)) * .16;
    float radius = mix(.007, .044, seed * seed) * min(1., sqrt(extent.x));
    float d = length(p - center * extent);
    float glow = exp(-d * d / (radius * radius));
    float halo = exp(-d / (radius * 2.5)) * (.19 + .18 * beat);
    float breath = .18 + pow(.5 + .5 * sin(t * (.85 + seed) + k * 1.8), 2.);
    vec3 tint = mix(vec3(.32, 1., .45), vec3(1., .66, .08), seed);
    col += tint * (glow * (1.5 + beat) + halo) * breath;
  }
  return col;
}
vec3 prism(vec2 p, float t) {
  float beat = uPulse * uIntensity;
  vec2 extent = effectExtent();
  p /= min(extent.x, extent.y);
  float a = atan(p.y, p.x + 1.e-7), r = length(p);
  a = abs(mod(a + t * .07 + .12 * sin(r * 4. - t * .35), 1.047198) - .523599);
  vec2 q = vec2(cos(a), sin(a)) * r;
  vec3 col = vec3(.006, .003, .022) + vec3(.11, .04, .27) * exp(-r * 2.6);
  vec3 spectrum = vec3(0., 2.0944, 4.1888);
  for (int i = 0; i < 6; i++) {
    float k = float(i);
    float phase = t * .43 - k * .83;
    vec2 center = vec2(.16 + .18 * k, .075 * k * (.6 + .4 * sin(phase)));
    vec2 z = rotate(k * .55 + t * .09) * (q - center);
    z.y *= 1.45;
    float diamond = abs(z.x) + abs(z.y);
    float shape = 1. - smoothstep(.19, .2, diamond);
    // Four angled faces surround a flat table. Split the rim into spectral bands.
    vec2 face = sign(z) * smoothstep(.076, .082, diamond);
    float light = .5 + .35 * dot(face, vec2(cos(phase), sin(phase)));
    float hue = k * 1.05 + t * .12 + face.y * .54 + z.x * 4.;
    vec3 tint = .52 + .48 * cos(spectrum + hue);
    vec3 edge = exp(-abs(diamond - vec3(.188, .195, .202)) * 95.);
    float glint = exp(-abs(diamond - .08) * 105.) + pow(light, 12.);
    col = mix(col, tint * (.09 + .76 * light * light) + glint * (.24 + beat), shape * .81);
    col += edge * (.26 + tint) * (.54 + .46 * beat);
  }
  return col;
}

// Distance to a finite trail keeps bright heads and soft tails free of hard edges.
float trailDistance(vec2 p, vec2 a, vec2 b) {
  vec2 ab = b - a;
  float along = clamp(dot(p - a, ab) / max(dot(ab, ab), .00001), 0., 1.);
  return length(p - a - ab * along);
}
vec3 velocity(vec2 p, float t) {
  vec2 q = p / effectExtent();
  float beat = uPulse * uIntensity;
  float pixel = 2. / uResolution.y;
  // Bank the whole field together, with the nearest trails bending furthest.
  q.y += q.x * (.28 + .13 * sin(t * .35));
  float bend = .14 * sin(q.x * 2.2 - t * .65);
  vec3 col = vec3(.003, .006, .022) + vec3(.017, .033, .085) * exp(-abs(q.y + bend) * 2.);
  for (int i = 0; i < 36; i++) {
    float k = float(i), seed = hash(vec2(k, 32.));
    float depth = .25 + .75 * seed;
    float lane = (k + hash(vec2(k, 9.))) * .076 - 1.368;
    float y = abs(q.y + bend * depth - lane);
    float tail = .45 + 1.18 * depth;
    float head = fract(t * (.17 + depth * depth * .58) + hash(vec2(k, 8.))) * (2.2 + tail) - 1.1;
    float behind = head - q.x;
    float taper = smoothstep(-.025, 0., behind) * (1. - smoothstep(0., tail, behind));
    float width = .002 + .006 * depth * depth;
    float line = max(width, pixel * .6);
    float core = exp(-y / line) * width / line;
    float glow = exp(-y * 27.) * (.13 + .15 * beat);
    vec3 tint = hash(vec2(k, 4.)) < .5 ? vec3(.01, .68, 1.) : vec3(1., .018, .12);
    col += tint * (core * 1.65 + glow) * taper * depth;
    col += mix(tint, vec3(1.), .7) * core * exp(-abs(behind) * 22.) * (1.4 + beat);
  }
  return col;
}
vec3 lasers(vec2 p, float t) {
  vec2 extent = effectExtent();
  float aspect = extent.x / extent.y;
  float beat = uPulse * uIntensity;
  float haze = fbm(p * 2.2 + vec2(t * .1, -t * .16));
  float wisps = noise(p * vec2(3., 8.) + vec2(-t * .15, t * .32));
  vec3 col = vec3(.003, .005, .02) + vec3(.012, .023, .051) * haze;
  // Mirrored pairs cross at different heights, then open on the beat.
  for (int i = 0; i < 4; i++) {
    float side = i < 2 ? 1. : -1.;
    float outer = (i == 0 || i == 3) ? 1. : 0.;
    vec2 source = vec2(-side * (.28 + .58 * outer), -.74 - .17 * outer) * extent;
    vec2 delta = p - source;
    float r = length(delta);
    float swing = sin(t * .62 + outer * 2.1);
    float sweep = atan(aspect * (side * (.25 + .18 * outer + .34 * swing) + .11 * sin(t * .85)));
    float spread = (.078 + .031 * cos(t * .91 + outer * 3.) + .018 * beat)
                 * clamp(aspect, .55, 1.25);
    vec3 tint = .5 + .5 * cos(vec3(0., 2.1, 4.2) + float(i) * 1.52 + t * .16);
    // Sample the nearest shaft so overlapping beams never wash out the source.
    float fan = (atan(delta.x, max(.0001, delta.y)) - sweep) / spread;
    float ray = clamp(floor(fan + .5), -4., 4.);
    float d = abs(fan - ray) * spread * r;
    float sheet = 1. - smoothstep(3.4, 5.2, abs(fan));
    float chase = .5 + .5 * cos(ray * 1.2 - t * 3. + outer * 2.);
    float width = max(.0017 + .0008 * r, 1.4 / uResolution.y);
    float core = exp(-d / width) * (.48 + .56 * chase + .4 * beat);
    float mist = sheet * (.035 + .19 * haze * wisps) + exp(-d * 57.) * (.12 + .21 * haze);
    float visibility = smoothstep(0., .055, delta.y) * exp(-r * .26) * (.7 + .3 * outer);
    col += (tint * (core + mist) + vec3(.14 * core * chase)) * visibility;
    col += tint * exp(-r * 22.) * .62 + vec3(.87, .95, 1.) * exp(-r * 112.);
  }
  return col + stars(p + vec2(t * .015, -t * .025)) * haze * .22;
}
vec3 fireworks(vec2 p, float t) {
  vec2 extent = effectExtent();
  float beat = uPulse * uIntensity;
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
    float kind = mod(cycle + k, 3.);
    float ring = 1. - step(.5, kind);
    float willow = step(1.5, kind);
    vec2 center = vec2((hash(vec2(cycle, k + 2.)) - .5) * extent.x * (1.65 - .55 * foreground),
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
    float gravity = mix(.045, .085, foreground) * (1. + .45 * willow);
    float expansion = 1. - exp(-burst * 1.25);
    vec2 fallingCenter = center - vec2(0., gravity * burst * burst);
    float radius = scale * expansion;
    float smokeGlow = exp(-length(p - fallingCenter) * 2.5 / max(scale, .1));
    col += tint * smokeGlow * (smoke * .6 + wisps * .25) * alive * (.32 + .22 * beat);
    col += mix(tint, vec3(1., .87, .64), .5) * exp(-length(p - center) * 8.)
         * exp(-burst * 4.) * alive * (1.6 + beat);
    // Skip spark calculations outside each shell's conservative bounds.
    if (length(p - fallingCenter) < radius + .5 + willow * .35 && alive > .001) {
      for (int spark = 0; spark < 48; spark++) {
        float j = float(spark), random = hash(vec2(j + k * 53., cycle));
        // Alternate double rings, spherical peonies and long golden willows.
        float inner = ring * step(32., j);
        float angle = mix(j * 2.399963 + random * .15, j * .19635 * (1. + inner) + seed * 6.28, ring);
        float speed = mix(.4 + random * .6, .89 - .43 * inner, ring);
        vec2 velocity = vec2(cos(angle), sin(angle)) * speed * scale;
        velocity.y += willow * (.24 * scale - .26 * velocity.y);
        float previous = max(0., burst - .15 - random * .25 - .36 * willow);
        vec2 head = fallingCenter + velocity * expansion;
        vec2 tail = center + velocity * (1. - exp(-previous * 1.25))
          - vec2(0., gravity * previous * previous);
        float d = trailDistance(p, tail, head);
        float twinkle = .7 + .3 * sin(j * 7. + burst * 13.);
        float brightness = mix(.5, 1., foreground) * alive * twinkle * (1. + .45 * beat);
        vec3 sparkTint = mix(tint, vec3(1., .55, .12), max(.78 * willow, smoothstep(1.3, 3.7, burst) * .6));
        sparkTint = mix(sparkTint, tint.zxy, inner);
        col += sparkTint * (exp(-d * mix(340., 220., foreground)) + .16 * exp(-d * 55.)) * brightness;
        col += vec3(1., .85, .6) * exp(-length(p - head) * 320.) * brightness * .65;
      }
    }
  }
  return col;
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
  float flash = smoothstep(.02, .065, age) * (1. - smoothstep(.08, .27, age));
  float yView = p.y / extent.y;
  float cloud = fbm(p * vec2(1.9, 3.4) + vec2(t * .12, -t * .03));
  float mist = fbm(p * vec2(1.4, 3.) + vec2(t * .18, t * .04));
  // A backlit shelf of cloud rolls across a pale break above the hills.
  float shelf = yView - .28 + (cloud - .5) * 1.65 + (mist - .5) * .6;
  float canopy = smoothstep(-.32, .3, shelf);
  float horizon = exp(-abs(yView + .48) * 2.3);
  vec3 col = vec3(.014, .032, .064) + vec3(.07, .16, .19) * horizon * (.5 + mist);
  col = mix(col, vec3(.006, .011, .027) + vec3(.04, .06, .1) * (1. - cloud), canopy);
  col += vec3(.036, .06, .1) * exp(-abs(shelf) * 5.) * (.6 + .25 * uPulse * uIntensity);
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
  float spill = exp(-abs(p.x - origin) * 2.) * flash;
  col += vec3(.12, .18, .32) * spill * canopy * cloud;
  float gust = .22 + .1 * sin(t * .43) + .045 * sin(t * .91);
  float ridge = -.65 + .32 * (noise(vec2(p.x * 2., 8.)) - .5)
                     + .09 * (noise(vec2(p.x * 11., 5.)) - .5);
  col *= .22 + .78 * smoothstep(ridge - .01, ridge + .01, yView);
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
    float light = (.24 + depth * .72 + .72 * spill) * (.55 + mist);
    col += vec3(.19, .3, .45) * line * step(density, seedRain) * light;
  }
  return col;
}
vec3 flames(vec2 p, float t) {
  float height = vUv.y;
  float beat = uPulse * uIntensity;
  float wind = .14 * sin(t * .79 - height * 5.);
  vec2 q = vec2((p.x - wind * height) * 2.6, height * 3.);
  float curl = fbm(q + vec2(0., -t * .8)) - .5;
  q.x += curl * (1.2 + height * 1.8);
  // A slower red curtain shows through gaps in the hotter foreground jets.
  float back = fbm(q * vec2(.85, .62) + vec2(6., -t * .66));
  float jet = fbm(q * vec2(1.65, .78) + vec2(back * 1.7, -t * 1.34));
  float fuel = .55 - height + (jet - .5) * 1.05 + .07 * beat;
  float veil = smoothstep(-.16, .19, .59 - height + (back - .5) * .94);
  vec3 col = vec3(.012, .003, .014) + vec3(.68, .032, .004) * veil * (.48 + back);
  vec3 hot = mix(vec3(.98, .105, .003), vec3(1.8, .69, .044), smoothstep(.01, .29, fuel));
  hot += vec3(.45, .55, .42) * smoothstep(.26, .58, fuel + curl * .34);
  col += hot * smoothstep(-.055, .085, fuel) * (.82 + .38 * beat);
  col += vec3(.37, .065, .012) * exp(-abs(fuel) * 29.);
  vec2 extent = effectExtent();
  for (int i = 0; i < 24; i++) {
    float k = float(i), seed = hash(vec2(k, 46.));
    float rise = fract(t * (.13 + seed * .14) + seed * 8.);
    float x = (hash(vec2(k, 12.)) - .5) * extent.x * 2.
      + sin(rise * 5. + t * .6 + k) * .08;
    vec2 ember = vec2(x, mix(-extent.y, extent.y * 1.1, rise));
    float sway = cos(rise * 5. + t * .6 + k);
    float d = trailDistance(p, ember, ember - vec2(.014 * sway, .017 + seed * .05));
    float spark = exp(-d * 195.) + .23 * exp(-d * 37.);
    col += vec3(1.5, .49, .047) * spark * sin(rise * 3.14159) * (.85 + beat);
  }
  return col;
}
`;
