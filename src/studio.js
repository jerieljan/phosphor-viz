// Two ray-traced still lifes: magnetized ferrofluid and a spinning record.
export const studio = /* glsl */ `
// Distance from a direction to the nearest of n evenly spread points.
// Based on "Spherical Fibonacci Mapping" by Keinert et al., 2015.
float fibonacciDistance(vec3 p, float n) {
  const float phi = 1.61803399;
  float m = 1. - 1. / n;
  float around = atan(p.y, p.x + 1.e-7);
  float k = max(2., floor(log(n * 7.0248147 * (1. - p.z * p.z) + 1.e-6) / 0.96242365));
  float power = pow(phi, k) / 2.23606798;
  vec2 f = floor(vec2(power, power * phi) + .5);
  vec2 ka = 2. * f / n;
  vec2 kb = 6.2831853 * (fract((f + 1.) * phi) - (phi - 1.));
  mat2 inverseBasis = mat2(ka.y, -ka.x, kb.y, -kb.x) / (ka.y * kb.x - ka.x * kb.y);
  vec2 c = floor(inverseBasis * vec2(around, p.z - m));
  float nearest = 8.;
  for (int s = 0; s < 4; s++) {
    vec2 uv = vec2(float(s & 1), float(s >> 1));
    float z = m - dot(ka, uv + c);
    z = clamp(z, -1., 1.) * 2. - z;
    float i = floor(n * .5 - z * n * .5);
    float a = 6.2831853 * fract(i * phi);
    z = 1. - (2. * i + 1.) / n;
    vec3 q = vec3(vec2(cos(a), sin(a)) * sqrt(max(0., 1. - z * z)), z) - p;
    nearest = min(nearest, dot(q, q));
  }
  return sqrt(nearest);
}

float ferroSurface(vec3 p, float t, float beat) {
  // A suspended drop: spikes stand up wherever a circling magnet passes.
  vec3 b = p - vec3(0., .27 + .035 * sin(t * .9), 0.);
  float r = length(b);
  float drop = r - 1.12;
  if (drop < .06) {
    vec3 n = b / max(r, .001);
    vec3 magnetA = normalize(vec3(cos(t * .7), .75 * sin(t * .53), sin(t * .7)));
    vec3 magnetB = normalize(vec3(-sin(t * .43), -.8, cos(t * .61)));
    float pull = pow(max(0., .5 + .5 * dot(n, magnetA)), 4.) + .85 * pow(max(0., .5 + .5 * dot(n, magnetB)), 5.);
    n.xz = rotate(t * .16) * n.xz;
    n.xy = rotate(.5) * n.xy;
    float d = fibonacciDistance(n, 230.);
    float height = (.4 + .26 * beat) * pull * smoothstep(.02, .3, pull);
    drop = r - .62 - height * exp(-12. * sqrt(d * d + .0009)) - .03 * pull;
  }
  // The pool answers with its own hexagonal crown below the drop.
  float distance = length(p.xz);
  float crown = exp(-distance * distance * 2.3);
  vec2 cell = vec2(.19, .32909);
  vec2 q = rotate(-t * .11) * p.xz;
  vec2 h1 = mod(q, cell) - cell * .5, h2 = mod(q - cell * .5, cell) - cell * .5;
  float hex = sqrt(min(dot(h1, h1), dot(h2, h2)) + .0003);
  float swell = .5 + .5 * sin(distance * 7. - t * 2.6);
  float rise = crown * (.13 + .22 * beat + .16 * swell) * exp(-hex * 19.);
  rise += .006 * sin(distance * 21. - t * 5.) * exp(-distance * .9) * (.4 + 2. * beat);
  float pool = p.y + .86 - rise - .09 * crown;
  float blend = clamp(.5 + .5 * (pool - drop) / .1, 0., 1.);
  return mix(pool, drop, blend) - .1 * blend * (1. - blend);
}

// Softboxes and gels surround the subject, visible only in reflections.
vec3 ferroStudio(vec3 d) {
  vec3 col = mix(vec3(.008, .01, .018), vec3(.07, .085, .13), smoothstep(-.3, .9, d.y));
  col += vec3(.1, .15, .24) * exp(-abs(d.y - .08) * 7.);
  if (d.y > .04) {
    vec2 q = d.xz / d.y - vec2(-.35, .15);
    vec2 box = smoothstep(vec2(.0), vec2(.22), vec2(1.15, .62) - abs(q));
    float slats = .82 + .18 * smoothstep(-.3, .3, cos(q.x * 14.));
    col += vec3(2.5, 2.3, 2.) * box.x * box.y * slats;
  }
  float strip = smoothstep(.24, .08, abs(d.y - .12)) ;
  float around = atan(d.z, d.x);
  col += vec3(.1, .8, 1.9) * smoothstep(.62, .25, abs(around - 2.5)) * smoothstep(.75, .3, abs(d.y - .1));
  col += vec3(2.5, .56, .08) * smoothstep(.42, .12, abs(around + .35)) * smoothstep(.8, .35, abs(d.y - .08));
  col += vec3(1.4, .12, .4) * smoothstep(.55, .15, abs(around + 2.)) * strip;
  return col;
}

vec3 ferroNormal(vec3 p, float t, float beat, float e) {
  vec2 k = vec2(1., -1.);
  return normalize(k.xyy * ferroSurface(p + k.xyy * e, t, beat) + k.yyx * ferroSurface(p + k.yyx * e, t, beat)
                 + k.yxy * ferroSurface(p + k.yxy * e, t, beat) + k.xxx * ferroSurface(p + k.xxx * e, t, beat));
}

vec3 ferroShade(vec3 n, vec3 rd, vec3 light) {
  float facing = clamp(-dot(n, rd), 0., 1.);
  float fresnel = .27 + .73 * pow(1. - facing, 4.);
  // An oil film tints glancing reflections.
  vec3 film = .72 + .34 * cos(6.2831853 * (facing * 1.35 + vec3(.02, .3, .58)));
  return light * fresnel * mix(vec3(1.), film * 1.2, .5);
}

vec3 ferroRay(vec2 p, float t) {
  float beat = uPulse * uIntensity;
  float orbit = t * .1;
  vec3 ro = vec3(sin(orbit) * 4.1, .72 + .3 * sin(t * .17), cos(orbit) * 4.1);
  vec3 forward = normalize(vec3(0., -.13, 0.) - ro);
  vec3 right = normalize(cross(forward, vec3(0., 1., 0.)));
  vec3 rd = normalize(p.x * right + p.y * cross(right, forward) + 3.05 * forward);
  // Turn the lights with the camera so the subject is always well lit.
  mat2 rig = rotate(orbit);

  vec3 back = vec3(.008, .011, .02) + vec3(.045, .06, .1) * exp(-2.2 * dot(p - vec2(0., .1), p - vec2(0., .1)));
  // Skip the empty space above the pool and around the drop.
  vec3 center = ro - vec3(0., .27, 0.);
  float toward = dot(center, rd);
  bool drop = toward * toward - dot(center, center) + 1.4 > 0.;
  float surface = rd.y < -.001 ? (-.2 - ro.y) / rd.y : 1.e4;
  if (!drop && surface > 13.) return back;
  float travel = drop ? 2.2 : max(2.2, surface), gap = 1.;
  for (int i = 0; i < 84; i++) {
    gap = ferroSurface(ro + rd * travel, t, beat);
    if (gap < .0008 * travel || travel > 13.) break;
    travel += gap * .62;
  }
  if (travel > 13. || gap > .05) return back;
  vec3 pos = ro + rd * travel;
  vec3 n = ferroNormal(pos, t, beat, .0011 * travel);
  vec3 bounce = reflect(rd, n);
  vec3 lookup = bounce;
  lookup.xz = rig * lookup.xz;
  vec3 light = ferroStudio(lookup);
  // Follow one reflection where the drop and the pool can see each other.
  vec3 middle = pos - vec3(0., .27, 0.);
  float side = dot(middle, bounce);
  bool meets = side < 0. && dot(middle, middle) - side * side < 1.25;
  if (meets || bounce.y < -.05) {
    float s = .09;
    for (int i = 0; i < 30; i++) {
      float d = ferroSurface(pos + bounce * s, t, beat);
      if (d < .004 * (1. + s)) {
        vec3 hit = pos + bounce * s;
        vec3 n2 = ferroNormal(hit, t, beat, .006);
        vec3 second = reflect(bounce, n2);
        second.xz = rig * second.xz;
        light = ferroShade(n2, bounce, ferroStudio(second)) * 1.2;
        break;
      }
      s += max(d * .75, .012);
      if (s > 4.) break;
    }
  }
  vec3 col = ferroShade(n, rd, light) * 1.5 + vec3(.002, .003, .006);
  // Beats send a dull red heat through the valleys between spikes.
  float shell = length(pos - vec3(0., .27, 0.));
  col += vec3(.5, .045, .02) * beat * beat * exp(-max(0., shell - .66) * 26.) * step(shell, 1.1) * .4;
  // Let the pool sink into darkness before its horizon shows.
  float reach = length(pos.xz);
  return mix(back, col, exp(-1.1 * max(0., reach - .8)) * (1. - smoothstep(3., 6., reach)));
}

vec3 ferrofluid(vec2 p, float t) {
  vec2 extent = effectExtent();
  float fit = min(extent.y, extent.x * 1.05);
  // Two diagonal samples soften the mirror-bright edges of the spikes.
  vec2 shift = vec2(.25, .25) * 2. * extent.y / fit / uResolution.y;
  vec3 a = ferroRay(p / fit + shift, t), b = ferroRay(p / fit - shift, t);
  // Average after compressing highlights, as the eye sees the final edge.
  vec3 mean = .5 * (a / (1. + a) + b / (1. + b));
  return mean / (1. - mean);
}

// Local space: the stylus tip at the origin and the pivot along +x.
float tonearm(vec3 p, float reach) {
  float needle = trailDistance(vec2(length(vec2(p.x - p.y * .3, p.z)), p.y), vec2(0., .006), vec2(0., .055)) - .0045;
  vec3 c = abs(p - vec3(.045, .073, 0.)) - vec3(.055, .022, .026);
  float cartridge = length(max(c, 0.)) + min(max(c.x, max(c.y, c.z)), 0.) - .006;
  vec3 s = abs(p - vec3(.07, .11, 0.)) - vec3(.1, .003, .037 - .1 * max(0., p.x - .08));
  float shell = length(max(s, 0.)) + min(max(s.x, max(s.y, s.z)), 0.) - .005;
  vec3 a = vec3(.15, .113, 0.), b = vec3(reach, .2, 0.);
  float h = clamp(dot(p - a, b - a) / dot(b - a, b - a), 0., 1.);
  float tube = length(p - a - (b - a) * h) - .014 - .008 * smoothstep(.06, .0, h);
  vec3 lift = p - vec3(.02, .115, .04);
  float finger = length(vec3(lift.x, lift.y - lift.z * .4, max(0., abs(lift.z - .025) - .025))) - .0045;
  vec3 base = p - vec3(reach, 0., 0.);
  float post = max(length(base.xz) - .05 - .035 * step(base.y, .06), abs(base.y - .11) - .12);
  float weight = max(length(base.yz - vec2(.205, 0.)) - .046, abs(base.x - .15) - .045);
  float stub = max(length(base.yz - vec2(.205, 0.)) - .013, abs(base.x - .06) - .1);
  float mount = min(min(post, weight), stub) - .004;
  return min(min(min(needle, cartridge), shell), min(min(tube, finger), mount));
}

vec3 lampRoom(vec3 d, float t) {
  vec3 col = mix(vec3(.02, .009, .007), vec3(.006, .007, .016), smoothstep(-.1, .5, d.y));
  // Out-of-focus lights behind the turntable.
  for (int i = 0; i < 13; i++) {
    float k = float(i);
    vec2 seed = vec2(hash(vec2(k, 3.7)), hash(vec2(k, 8.1)));
    vec3 at = normalize(vec3((k - 6.) * .19 + .16 * seed.x + .03 * sin(t * .2 + k),
                             -.13 + .3 * seed.y * seed.y, -1.));
    float size = .022 + .05 * hash(vec2(k, 5.));
    float r = length(d - at) / size;
    float disc = (1. - smoothstep(.86, 1.04, r)) * (.6 + .5 * smoothstep(.4, .95, r));
    vec3 tint = mix(vec3(1., .43, .12), vec3(.12, .42, .7), step(.62, seed.x));
    col += tint * disc * (.1 + .13 * seed.y + .1 * uPulse * uIntensity * hash(vec2(k, 1.)));
  }
  return col;
}

vec3 midnightVinyl(vec2 p, float t) {
  vec2 extent = effectExtent();
  p /= min(extent.y, extent.x * .84);
  float beat = uPulse * uIntensity;
  float sway = .22 * sin(t * .11);
  vec3 ro = vec3(-.42 + sway, .86 + .1 * sin(t * .15), 1.62);
  vec3 forward = normalize(vec3(.13, -.01, .02) - ro);
  vec3 right = normalize(cross(forward, vec3(0., 1., 0.)));
  vec3 rd = normalize(p.x * right + p.y * cross(right, forward) + 1.9 * forward);
  float spin = t * 2.3;

  // Put the stylus and pivot on the right of the record.
  float grooveRadius = .73 + .07 * sin(t * .05);
  float needleAngle = .42;
  vec2 tip = grooveRadius * vec2(cos(needleAngle), sin(needleAngle));
  vec2 pivot = vec2(1.42, -.62);
  float reach = length(pivot - tip);
  vec2 armAxis = (pivot - tip) / reach;
  mat2 toArm = mat2(armAxis.x, -armAxis.y, armAxis.y, armAxis.x);
  vec3 lampAt = normalize(vec3(-.62, .62, -.75));
  vec3 windowAt = normalize(vec3(.9, .55, -.35));

  float floorAt = rd.y < -.001 ? -ro.y / rd.y : 1.e4;
  vec3 col = lampRoom(rd, t);
  if (floorAt < 6.) {
    vec3 pos = ro + rd * floorAt;
    float r = length(pos.xz);
    vec2 radial = pos.xz / max(r, .0001);
    vec2 turned = rotate(spin) * radial;
    float footprint = floorAt * 1.3 / uResolution.y / max(.15, -rd.y);
    vec3 bounce = reflect(rd, vec3(0., 1., 0.));
    vec3 halfLamp = normalize(lampAt - rd), halfWindow = normalize(windowAt - rd);

    float shadow = 1.;
    float s = .03;
    for (int i = 0; i < 14; i++) {
      vec3 q = pos + lampAt * s;
      q.xz = toArm * (q.xz - tip);
      float d = tonearm(q, reach);
      shadow = min(shadow, smoothstep(0., 1., .5 + 9. * d / s));
      s += clamp(d, .02, .12);
      if (s > .55) break;
    }

    vec3 surface;
    if (r > 1.075) {
      // Dark walnut plinth.
      float grain = fbm(vec2(pos.x * 1.7, pos.z * 21.) + .5 * noise(pos.xz * 3.));
      surface = vec3(.05, .021, .009) * (.35 + 1.5 * grain);
      surface += vec3(1., .5, .2) * pow(max(0., dot(halfLamp, vec3(0., 1., 0.))), 40.) * .3 * (.5 + grain);
      surface *= smoothstep(1.03, 1.3, r) * .75 + .25;
      surface *= .3 + .7 * shadow;
    } else if (r > 1.004) {
      // Strobe dots around the platter show the speed.
      float turn = atan(turned.y, turned.x) / 6.2831853;
      float row = (r - 1.012) / .029;
      vec2 dot2 = vec2((fract(turn * 132. + .5 * floor(row)) - .5) * .0465, (fract(row) - .5) * .029);
      float mark = 1. - smoothstep(.0065, .0065 + footprint * 1.4, length(dot2));
      mark *= step(0., row) * step(row, 2.);
      float sheen = exp(-60. * pow(dot(vec3(-radial.y, 0., radial.x), halfLamp), 2.));
      surface = vec3(.09, .085, .08) * (.35 + 2.2 * sheen) * (.3 + .7 * shadow);
      surface = mix(surface, vec3(.85, .8, .7) * (.12 + .7 * sheen), mark * .8);
      vec2 strobe = pos.xz - vec2(.35, 1.02);
      surface += vec3(1., .07, .02) * (mark + .12) * exp(-dot(strobe, strobe) * 11.) * (.65 + beat);
    } else if (r > .335) {
      // Groove walls face inward and outward, so they spread each reflection
      // across the record while keeping it narrow along the groove.
      vec3 along = vec3(-radial.y, 0., radial.x);
      vec3 across = vec3(radial.x, 0., radial.y);
      float loudness = noise(vec2(r * 74., 4.)) * .6 + .4 * noise(vec2(r * 21., 9.));
      float gaps = 0.;
      for (int i = 0; i < 5; i++) {
        float at = .405 + .121 * float(i) + .021 * sin(float(i) * 2.7);
        gaps = max(gaps, 1. - smoothstep(.0022, .0022 + footprint, abs(r - at)));
      }
      gaps = max(gaps, max(smoothstep(.976, .98, r), smoothstep(.372, .368, r)));
      float detail = 1. - smoothstep(.0012, .005, footprint);
      float cut = mix(.5, noise(vec2(r * 620., 2.)), detail);
      float audio = noise(turned * 46. * r + r * 90.);
      float wobble = .012 * sin(atan(turned.y, turned.x) * 2.);
      vec2 lampBand = vec2(dot(along, halfLamp) + wobble, dot(across, halfLamp));
      vec2 windowBand = vec2(dot(along, halfWindow) + wobble, dot(across, halfWindow));
      float tight = mix(210., 520., loudness);
      float lampGlow = exp(-lampBand.x * lampBand.x * tight) * exp(-lampBand.y * lampBand.y * 3.);
      float windowGlow = exp(-windowBand.x * windowBand.x * tight * .8) * exp(-windowBand.y * windowBand.y * 3.);
      float broad = exp(-lampBand.x * lampBand.x * 26.);
      float texture = (.25 + .95 * loudness) * (.35 + 1.1 * cut) * (.72 + .5 * audio);
      surface = vec3(.0045, .0045, .006);
      surface += vec3(1.2, .67, .32) * (lampGlow * 1.05 + broad * .06) * texture * shadow;
      surface += vec3(.13, .36, .75) * windowGlow * texture * .9;
      // Fine grooves act as a diffraction grating beside the main highlight.
      vec3 spectrum = .5 + .5 * cos(6.2831853 * (lampBand.y * 3.1 + vec3(0., .33, .67)));
      surface += spectrum * exp(-pow(abs(lampBand.x) - .085, 2.) * 900.) * .06 * texture * shadow;
      surface = mix(surface, vec3(.006) + lampRoom(bounce, t) * .3 + vec3(.5, .3, .16) * lampGlow, gaps);

      // Light the last few turns of the spiral with the sound just played.
      const float pitch = .0215;
      float behind = mod(needleAngle - atan(pos.z, pos.x), 6.2831853);
      float lanes = (r - grooveRadius) / pitch - behind / 6.2831853;
      float turn = max(0., floor(lanes + .5));
      float age = behind + 6.2831853 * turn;
      float played = spin - age;
      float level = noise(vec2(played * 5.3, 1.)) * .65 + .35 * noise(vec2(played * 17., 6.));
      level *= level * 1.9;
      float swing = .27 * level * sin(played * 74.) * detail;
      float offset = abs(lanes - turn + swing) * pitch;
      float width = .0011 + .0022 * level + footprint * .5;
      float fade = exp(-age * .15);
      vec3 hue = mix(vec3(1.5, .62, .14), vec3(.95, .1, .16), smoothstep(0., 9., age));
      hue = mix(hue, vec3(.16, .18, .75), smoothstep(7., 24., age));
      float line = exp(-offset * offset / (width * width));
      float halo = exp(-offset * 190.) * .24;
      surface += hue * (line * (.25 + 1.5 * level) + halo * level) * fade * (1. + 1.3 * beat);

      // Dust turns with the record.
      vec2 grid = rotate(spin) * pos.xz * 46.;
      float speck = step(.972, hash(floor(grid)));
      surface += vec3(.55, .42, .3) * speck * smoothstep(.09, .03, length(fract(grid) - .5)) * (.12 + lampGlow) * shadow;
    } else {
      // A printed paper label makes the rotation easy to see.
      vec2 q = turned * r;
      float edge = footprint;
      vec3 cream = vec3(.72, .56, .36), red = vec3(.6, .062, .025), ink = vec3(.028, .02, .03);
      surface = mix(cream, red, smoothstep(-edge, edge, q.y));
      float rays = sin(atan(q.y, q.x) * 14.);
      float fan = smoothstep(-edge * 14. / max(r, .04), edge * 14. / max(r, .04), rays);
      fan *= step(q.y, 0.) * smoothstep(.13, .13 + edge, r) * smoothstep(.245, .245 - edge, r);
      surface = mix(surface, ink, fan * .92);
      float disc = 1. - smoothstep(.1, .1 + edge, r);
      surface = mix(surface, mix(red, cream, smoothstep(-edge, edge, q.y)), disc);
      float rule = 1. - smoothstep(.0016, .0016 + edge, abs(r - .29));
      surface = mix(surface, ink, rule * .8);
      // Short bars suggest a track list without illegible lettering.
      vec2 text = vec2(q.x, (q.y - .135) / .024);
      float line = floor(text.y);
      float bar = step(abs(text.x), .055 + .055 * hash(vec2(line, 2.))) * step(.32, fract(text.y)) * step(fract(text.y), .68);
      surface = mix(surface, cream, bar * step(0., line) * step(line, 3.) * .85);
      surface *= .8 + .3 * noise(q * 260.);
      float sheen = pow(max(0., dot(halfLamp, vec3(0., 1., 0.))), 9.);
      surface *= vec3(1.2, .92, .68) * (.24 + .85 * sheen) * (.25 + .75 * shadow);
      surface *= 1. - .6 * exp(-abs(r - .333) * 130.);
      float spindle = 1. - smoothstep(.0145, .0145 + edge, r);
      surface = mix(surface, vec3(.3, .24, .18) + 1.1 * smoothstep(.009, .002, length(pos.xz - vec2(-.004, -.004))), spindle);
    }

    // The polished surface mirrors the arm above it.
    if (r < 1.004 && r > .335) {
      float m = .01;
      for (int i = 0; i < 20; i++) {
        vec3 q = pos + bounce * m;
        q.xz = toArm * (q.xz - tip);
        float d = tonearm(q, reach);
        if (d < .003) { surface = mix(surface, vec3(.19, .13, .085) * (.4 + 3. * q.y), .5); break; }
        m += max(d, .006);
        if (m > .9) break;
      }
    }
    col = mix(col, surface, exp(-max(0., floorAt - 2.1) * .72));
    // A pool of light from the sound under the needle.
    vec2 near = pos.xz - tip;
    col += vec3(1., .38, .09) * exp(-dot(near, near) * 62.) * (.05 + .3 * beat);
  }

  // Trace the tonearm in front of the record.
  float travel = .7;
  for (int i = 0; i < 60; i++) {
    vec3 q = ro + rd * travel;
    q.xz = toArm * (q.xz - tip);
    float d = tonearm(q, reach);
    if (d < .0009 * travel) {
      vec2 e = vec2(.0012, 0.);
      vec3 n = normalize(vec3(tonearm(q + e.xyy, reach), tonearm(q + e.yxy, reach), tonearm(q + e.yyx, reach)) - d);
      vec3 local = q;
      n.xz = n.xz * toArm;
      vec3 mirror = reflect(rd, n);
      float key = max(0., dot(n, lampAt));
      float edge = pow(1. - max(0., -dot(n, rd)), 4.);
      bool body = local.x < .108 && local.y < .1 && local.y > .044;
      vec3 metal = body ? vec3(.17, .022, .012) : vec3(.34, .31, .28);
      vec3 arm = metal * (key * vec3(1.1, .78, .48) + vec3(.045, .06, .09));
      arm += vec3(1.5, 1., .6) * pow(max(0., dot(mirror, lampAt)), body ? 24. : 60.);
      arm += vec3(.12, .35, .72) * pow(max(0., dot(mirror, windowAt)), 14.) * .7;
      arm += vec3(.35, .22, .13) * edge * .6;
      arm += vec3(1., .33, .07) * max(0., -n.y) * exp(-local.y * 14. - max(0., local.x) * 7.) * (.28 + 1.3 * beat);
      col = arm;
      break;
    }
    travel += d * .9;
    if (travel > min(floorAt, 5.)) break;
  }
  return col;
}
`;
