// Coordinates for the landscape scenes span -1 to 1 vertically.
export const scenes = /* glsl */ `
vec3 gravityWell(vec2 p, float t) {
  vec2 extent = effectExtent();
  p /= min(extent.y, extent.x * 1.36);
  p = rotate(-.19 + .22 * sin(.13 * t)) * p;
  float beat = uPulse * uIntensity;
  float r = max(length(p), .0001);
  vec2 dir = p / r;
  float b = r / (.33 + .028 * sin(.19 * t));

  // Distort the stars around the shadow. The far side of the disc appears
  // above the hole, while the near side crosses in front of it.
  vec2 sky = p * (1. - .83 / max(1., b * b));
  float dust = fbm(sky * 2. + vec2(.015 * t, 0.));
  vec3 col = vec3(.002, .003, .009) + stars(sky) * .9
    + vec3(.08, .12, .26) * pow(dust, 4.) * smoothstep(.7, 3., b);
  col *= smoothstep(1., 1.04, b);

  // Approximate light bending at the disc crossing. Use inverse distance
  // so nearly edge-on rays can pass smoothly out of the luminous gas.
  float tilt = .15 + .064 * sin(t * .22);
  float theta = atan(sin(tilt), -dir.y * cos(tilt));
  float bend = 1. - cos(theta);
  float inv = sin(theta) / b + .185 * bend * bend / (b * b);
  float radius = 1. / max(inv, .01);
  float blueShift = .5 - .5 * dir.x;
  float heat = smoothstep(.07, .52, inv) * .72 + .28 * blueShift;
  vec3 hot = mix(vec3(1., .12, .015), vec3(1., .67, .28), heat);
  hot = mix(hot, vec3(.52, .82, 1.), smoothstep(.68, 1., heat) * blueShift);
  float inner = smoothstep(1.65, 2.3, radius);
  float gas = inner * smoothstep(.076, .32, inv);
  float detail = 1. - smoothstep(.009, .048, fwidth(log(radius)));
  if (gas > 0.) {
    vec2 orbit = normalize(vec2(cos(theta), dir.x * sin(theta)));
    // Bound the shear so the streams stay distinct even after hours of play.
    orbit = rotate(.92 * log(radius) - .59 * t + .33 * sin(radius - t * .52)) * orbit;
    float cloud = fbm(orbit * 3. + radius * 2.);
    float lane = log(radius) + .132 * cloud;
    float bands = noise(vec2(lane * 38., orbit.y * 4.));
    float streaks = mix(.5, noise(vec2(lane * 134., orbit.x * 5.)), detail);
    float filament = pow(.5 + .5 * sin(lane * 117. + 3. * streaks), 5.) * detail;
    float flow = .035 + 3.2 * cloud * cloud + .38 * bands + filament * (.5 + beat);
    float light = gas * flow * (.18 + 1.32 * blueShift * blueShift);
    col = col * (1. - gas) + hot * light * (.17 + bands * bands + .56 * streaks);
  }
  // A compressed second image below the shadow and a thin photon ring.
  float arc = abs(b - 1.03 - .23 * max(-dir.y, 0.));
  float ring = abs(b - 1.);
  float glint = exp(-ring * 130.) + .22 * exp(-ring * 16.);
  glint += smoothstep(-.1, .6, -dir.y) * (.5 * exp(-arc * 20.) + .6 * exp(-arc * 90.));
  col += vec3(1., .55, .26) * glint * (.45 + blueShift + beat) * (1. - .85 * gas);
  col += vec3(.62, .32, .15) * exp(-abs(p.y) * 9. - abs(p.x) * .9) * smoothstep(1., 1.6, b);
  return col;
}

vec3 neonExpress(vec2 p, float t) {
  p /= effectExtent().y;
  float beat = uPulse * uIntensity;
  float aspect = uResolution.x / uResolution.y;
  float pixel = 2. / uResolution.y;
  vec3 pink = vec3(1., .012, .21);
  vec3 ice = vec3(.016, .47, 1.);
  p = rotate(.029 * sin(t * .43)) * p;
  p.x += min(.16, aspect * .2) * sin(t * .38);
  p.y += .105;
  float y = abs(p.y);
  float road = step(p.y, 0.);
  float surface = noise(vec2(p.x * 23., y * 420. - 14. * t));
  vec2 q = vec2(p.x, y) + road * y * (surface - .5) * vec2(.064, .15);

  // Sunset and three rows of buildings, mirrored in the wet asphalt.
  vec3 col = mix(vec3(.011, .001, .057), vec3(.43, .018, .17), exp(-q.y * 3.8));
  col += stars(q) * smoothstep(.26, 1., y);
  float size = min(.39, aspect * .49);
  vec2 sun = (q - vec2(0., size * .86 + .065)) / size;
  float d = length(sun);
  float stripe = abs(fract(sun.y * 6. + .2 * t) - .5);
  float gap = clamp(.13 - .39 * sun.y, 0., .58);
  float stripes = mix(1., smoothstep(gap - .05, gap + .05, 2. * stripe), smoothstep(0., .09, gap));
  float disc = (1. - smoothstep(.99, 1.01, d)) * stripes;
  col += vec3(1., .119, .021) * exp(-d * d * 1.6) * (.89 + .44 * beat);
  col *= 1. - .95 * disc;
  col += mix(pink, vec3(1.9, .99, .085), smoothstep(-.77, .96, sun.y)) * disc * 1.62;

  for (int i = 0; i < 3; i++) {
    float k = float(i);
    float zoom = 17. - k * 5.;
    float offset = .23 * k + (.22 + .16 * k) * sin(t * .35);
    float x = q.x * zoom + offset;
    float id = floor(x);
    float seed = hash(vec2(id, k + 4.));
    float side = smoothstep(.07, .96, abs(id + .5 - offset) / (zoom * min(1., aspect)));
    float h = (.045 + .13 * seed + side * (.18 + .93 * seed * seed)) * (.82 + k * .25);
    float u = fract(x);
    float wall = abs(u - .5) - (.34 + .135 * seed);
    float roof = max(wall / zoom, q.y - h);
    float tower = max(abs(u - .5) / zoom - .0017, q.y - h - .095 * seed);
    vec3 neon = mix(ice, pink, step(.48, hash(vec2(id, k))));
    vec2 grid = vec2(u * 7., q.y * zoom * 11.);
    vec2 pane = abs(fract(grid) - .5);
    float lit = step(.68, hash(floor(grid) + id * 25.));
    float windows = (1. - smoothstep(.2, .41, max(pane.x, pane.y * 1.46))) * lit;
    vec3 building = vec3(.048, .004, .079) * (1. - .45 * k);
    building += neon * (.55 * windows + .38 * exp(-abs(roof) * 580.) * seed);
    col = mix(col, building, 1. - smoothstep(0., pixel, min(roof, tower)));
    col += neon * exp(-length(vec2((u - .5) / zoom, q.y - h - .095 * seed)) * 188.) * seed;
  }
  col *= mix(1., .085 + .43 * surface * surface, road);
  col += pink * exp(-y * 22.) * .48;
  float z = 1. / max(.016, y);
  float drift = .31 * sin(t * .38);
  float lateral = p.x * z + drift;
  float travel = z - t * 7.8;
  float fade = smoothstep(.01, .19, y);
  if (road > 0.) {
    float lane = abs(fract(lateral * .5 + .5) - .5);
    float dash = smoothstep(.48, .54, fract(travel * .31));
    float width = max(.009, pixel * z);
    float markings = (1. - smoothstep(0., width, lane)) * dash * .012 / width;
    col += vec3(.48, .39, .62) * markings * fade;
    col += vec3(.025, .003, .046) * surface * fade;
  }
  // Pass under paired banks of street lights. Project each lamp from its
  // depth so its mast, arm and reflection meet at the same point.
  for (int i = 0; i < 12; i++) {
    float depth = (float(i) + 1. - fract(t * 1.56)) * 5. + .001;
    float scale = 1. / depth;
    vec2 lamp = q * depth;
    lamp.x = abs(lamp.x + drift);
    lamp.y += 1. - 2. * road;
    vec3 neon = p.x < 0. ? ice : pink;
    float mast = trailDistance(vec2(abs(p.x * depth + drift), p.y * depth),
                               vec2(3.7, -1.), vec2(3.7, 1.75));
    float arm = trailDistance(lamp, vec2(3.7, 2.75), vec2(2.52, 3.32));
    float reflection = mix(1., .16 + .42 * surface, road);
    float glow = exp(-arm * 3.) * reflection + .36 * exp(-mast * 6.);
    float core = exp(-arm * 19.) * reflection + .6 * exp(-mast * 36.);
    col += (neon * (glow * (.77 + beat) + core * 2.) + vec3(.9) * core * core)
         * smoothstep(.014, .097, scale);
  }
  float rail = abs(abs(lateral) - 3.52);
  col += (p.x < 0. ? ice : pink) * (exp(-rail * 2.6) + 2. * exp(-rail * 30.)) * fade * road;
  return col;
}

// Local coordinates put the rim of the bell at y=0 and its apex near y=1.
vec3 medusa(vec2 p, float phase, float hue, float beat) {
  float stroke = sin(phase);
  p.x *= 1. + .085 * stroke;
  p.y *= 1. - .075 * stroke;
  float h = -p.y;
  vec3 blue = mix(vec3(.018, .38, 1.), vec3(.32, .045, .95), hue);
  vec3 pearl = mix(vec3(.31, 1., .95), vec3(1., .41, .73), hue);
  vec3 col = blue * .15 * exp(-1.8 * dot(p, p));
  if (abs(p.x) > 1.55 || h < -1.3 || h > 4.) return col;

  if (h > -.22) {
    // The stroke travels down the trailing arms with a delay.
    float sway = sin(h * 2.95 - phase) * h * .075;
    float x = p.x - sway;
    float veil = exp(-x * x * 4.) * exp(-max(h, 0.));
    col += blue * veil * .36 * smoothstep(-.22, .015, h);
    for (int j = 0; j < 15; j++) {
      float k = float(j);
      float seed = hash(vec2(k, 48.));
      float wave = h * (3.7 + seed) - phase + k * 4.6;
      float stem = (k - 7.) * .124 * (.86 + .1 * cos(h * 4. - phase));
      float dist = abs(x - stem - .115 * sin(wave) - .04 * sin(2.43 * wave + seed));
      float end = 1.35 + seed * 2.32;
      float fade = (1. - smoothstep(.18, end, h)) * smoothstep(-.21, .03, h);
      float beads = .62 + .38 * cos(43. * h - phase * 2. + k);
      col += (pearl * exp(-dist * 175.) * beads + blue * exp(-dist * 35.) * .28) * fade;
      // Wide folded inner arms catch highlights at the edges of each frill.
      if (j >= 5 && j <= 9) {
        float frill = sin(wave * 3. + sin(wave * 5.) + x * 9.);
        float width = .065 + .043 * frill;
        float edge = exp(-abs(dist - width) * 62.);
        col += (blue * .33 * exp(-dist * 10.) + pearl * edge * .39) * fade * (1. + .46 * frill);
      }
    }
  }

  if (h < .38) {
    // Project radial canals over a translucent dome. The two sides of
    // the ruffled skirt meet at the silhouette.
    float x = p.x;
    float span = sqrt(max(0., 1. - x * x));
    float z = sqrt(max(0., 1. - x * x - pow(max(p.y, 0.) / .87, 2.)));
    float angle = atan(x, z + .0001);
    float rib = angle * 20. + .43 * sin(phase + angle * 4.);
    float scallop = .039 * sin(rib) + .014 * sin(rib * 3. + phase);
    float skirt = p.y + .17 * span + scallop;
    float back = p.y - .17 * span - scallop;
    float radius = length(vec2(x, max(p.y, 0.) / .87));
    float outline = max(radius - 1., -skirt);
    float inside = 1. - smoothstep(-.012, .013, outline);
    float rim = exp(-abs(outline) * 64.);
    float canal = pow(.5 + .5 * cos(rib), 9.);
    float lace = pow(.5 + .5 * cos(71. * p.y + 3. * sin(rib) + phase), 6.);
    float light = pow(1. - z, 2.);
    float flesh = .11 + .33 * light + .18 * canal + .28 * lace * canal;
    col += blue * inside * flesh + pearl * rim * .88;
    col += pearl * inside * (.25 * exp(-abs(back) * 41.) + .4 * light + .13 * canal);
    col += blue * exp(-abs(outline) * 12.) * .34;
    vec2 core = vec2(x, (p.y - .21) * 1.45);
    float lobe = length(core) - .32 - .086 * sin(4. * atan(core.y, core.x + .0001) + phase * .43);
    col += (pearl * .42 + vec3(.55, .14, .08)) * exp(-abs(lobe) * 15.) * (1. + beat);
    col += vec3(.38, .65, .7) * exp(-length((p - vec2(-.31, .61)) * vec2(2., 3.)) * 3.);
  }
  return col;
}

vec3 moonJellies(vec2 p, float t) {
  p /= effectExtent().y;
  float aspect = uResolution.x / uResolution.y;
  float beat = uPulse * uIntensity;
  float beam = p.x / (1.75 - p.y * .66);
  float light = noise(vec2(beam * 9. + t * .12, t * .15))
              + .38 * noise(vec2(beam * 39. - t * .11, t * .08));
  vec3 col = vec3(.001, .005, .026) + vec3(.002, .105, .2)
           * exp((p.y - 1.) * 1.85) * (.5 + light * light);

  for (int i = 0; i < 9; i++) {
    float k = float(i);
    float seed = hash(vec2(k, 42.));
    float phase = t * (1.7 + seed * .6) + k * 2.4;
    float scale = .053 + .071 * seed;
    vec2 center = vec2((hash(vec2(k, 24.)) * 2. - 1.) * aspect, mod(seed * 13. + t * .063, 2.8) - 1.24);
    center.x += .11 * sin(.34 * t + k);
    if (i >= 6) {
      scale = i == 8 ? .421 : (i == 7 ? .245 : .17);
      // Stagger the three nearest bells vertically on narrow screens.
      float narrow = 1. - smoothstep(.5, 1.2, aspect);
      center.x = (i == 8 ? .1 : (i == 7 ? -.59 : .66)) * min(aspect, 1.84)
               + .14 * sin(.27 * t + k * 2.) * min(1., aspect);
      center.y = (i == 8 ? .27 : (i == 7 ? -.03 : .51)) + .21 * sin(.45 * t + k);
      center.y += narrow * (i == 8 ? -.06 : (i == 7 ? -.38 : .14));
    }
    scale *= min(1., aspect * 1.21);
    center.y += scale * .09 * sin(phase);
    vec2 jelly = rotate(.24 * sin(.45 * t + k) + .11) * (p - center) / scale;
    float depth = i == 8 ? 1. : (i >= 6 ? .64 : .106);
    col += medusa(jelly, phase, i == 8 ? .26 : (i == 7 ? .91 : seed), beat) * depth;
  }
  col += stars(p - vec2(.014, .055) * t) * vec3(.31, .81, .98) * (.43 + beat);
  return col;
}

float ridgeHeight(float x, float layer) {
  float ridge = fbm(vec2(x * 1.86, layer + 9.));
  float slopes = .16 * sin(x * 2.3 + layer) + .1 * sin(x * 4.3);
  return .034 - .167 * layer + slopes + (ridge - .5) * (.94 - .09 * layer);
}

// A flock crosses a moving panorama of ink washes. All layers move at
// different speeds, with the paper grain fixed to the screen.
vec3 crimsonFlight(vec2 p, float t) {
  p /= effectExtent().y;
  float aspect = uResolution.x / uResolution.y;
  float pixel = 2. / uResolution.y;
  float beat = uPulse * uIntensity;
  float grain = noise(p * vec2(380., 267.));
  float paper = fbm(p * vec2(5., 14.));
  vec3 cream = vec3(1.21, .908, .554);
  vec3 ink = vec3(.009, .012, .022);
  vec3 col = cream * (.72 + .55 * paper);
  vec2 center = vec2(.225 * min(aspect, 1.7) + .052 * sin(t * .24), .33 + .047 * cos(t * .21));
  float size = min(.386, aspect * .59);
  float sun = length(p - center) / size;
  vec3 vermilion = vec3(1.24, .051, .018) * (.83 + .3 * paper + .36 * beat);
  col = mix(vermilion, col, smoothstep(.99, 1.006, sun + .012 * (grain - .5)));
  float cloud = fbm(p * vec2(2., 18.) + vec2(t * .097, 0.));
  col = mix(col, cream, smoothstep(.59, .75, cloud) * .71);
  col += vec3(.23, .084, .012) * exp(-abs(sun - 1.) * 8.) * (1. + beat);

  for (int j = 0; j < 6; j++) {
    float k = float(j);
    float x = p.x + t * (.019 + .009 * k * k) + 33. * k;
    float h = ridgeHeight(x, k) - p.y;
    if (h < (j >= 4 ? -.42 : -.02)) continue;
    float distanceFade = k * .2;
    float wash = noise(vec2(x * 5. + h * 3., p.y * 1.14));
    vec3 far = vec3(.58, .363, .243);
    vec3 rock = mix(far, vec3(.012, .022, .033), sqrt(distanceFade));
    rock *= .56 + .8 * wash;
    float mist = smoothstep(.014, .47, h + .15 * (cloud - .5));
    rock += mix(vec3(.77, .61, .43), vec3(.09, .16, .21), distanceFade) * mist * (1. - distanceFade);
    col = mix(col, rock, smoothstep(-pixel, pixel, h + .012 * (grain - .5)));

    // Small broken tiers of needles along the two nearest ridges.
    if (j >= 4) {
      float count = j == 4 ? 45. : 14.;
      float cell = floor(x * count);
      float seed = hash(vec2(cell, k));
      float trunk = .32 + .36 * hash(vec2(cell, k + 8.));
      float u = abs(fract(x * count) - trunk);
      float base = ridgeHeight((cell + trunk) / count, k);
      float tree = (p.y - base) * count / (.8 + 3.38 * seed);
      float branch = .49 * (1. - tree) * (.28 + .44 * fract(tree * 7.) + .49 * grain);
      float pine = max(u - max(.032, branch), max(tree - 1., -.18 - tree));
      col = mix(col, rock, 1. - smoothstep(0., pixel * count, pine));
    }
  }

  // Wings bend at the wrist. A slight phase offset keeps the birds from
  // flapping in unison as the formation banks across the sun.
  for (int i = 0; i < 21; i++) {
    float k = float(i);
    float seed = hash(vec2(k, 31.));
    float spread = (k - 10.) * .102;
    vec2 bird = vec2(mod(.214 * t + spread + .19 * seed + aspect + .24, 2. * aspect + .48) - aspect - .24,
                     .34 + .12 * sin(.63 * t - spread * 3.) + .32 * (seed - .5) + .13 * abs(spread));
    float scale = .018 + .052 * seed * seed;
    vec2 q = rotate(.27 * sin(k * 6. + t)) * (p - bird) / scale;
    float u = abs(q.x);
    float flap = t * (3.6 + seed) + k * 12.;
    float wing = .58 * sin(flap) * u + .32 * sin(3.4 * u) - .14 * u * sin(flap - 1.);
    float width = .135 * (1. - u) + .072 * sin(u * 3.14);
    float mark = max(abs(q.y - wing) - width, u - 1.);
    mark = min(mark, length(q * vec2(1.65, .78)) - .174);
    col = mix(col, ink, 1. - smoothstep(0., pixel / scale, mark));
  }
  return col * (.83 + grain * .31);
}
`;
