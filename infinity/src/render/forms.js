/* JARVIS ALIVE · Shader der vier Erscheinungsformen.
   Alle Formen teilen sich EINEN WebGL2-Kontext; beim Wechsel wird das alte Programm gelöscht.
   Gemeinsame Eingänge (alle aus echten Zuständen, siehe services/presence.js):
     uS  = (denkt, spricht, hört zu, recherchiert)   uS2 = (Aufgabe, Warnung, Standby, Sprachpegel)
     uIntro 0→1 Entstehung · uVar Variante der Entstehung · uSkyA/B/C Umgebungslicht (Tageszeit/Wetter) */

const HEAD = `#version 300 es
precision highp float;
out vec4 o;
uniform vec2 uR; uniform float uT, uIntro, uVar, uSteps;
uniform vec4 uS, uS2; uniform vec3 uSkyA, uSkyB, uSkyC;
#define THINK uS.x
#define SPEAK uS.y
#define LISTEN uS.z
#define RESEARCH uS.w
#define TASK uS2.x
#define WARN uS2.y
#define STANDBY uS2.z
#define LEVEL uS2.w
float h3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
float smin(float a, float b, float k){ float h = clamp(.5 + .5 * (b - a) / k, 0., 1.); return mix(b, a, h) - k * h * (1. - h); }
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float ease(float x){ x = clamp(x, 0., 1.); return x * x * (3. - 2. * x); }
vec3 accent(){ return mix(vec3(.55, .82, 1.), vec3(1., .72, .38), WARN); }        /* Eisblau, bei Warnung Bernstein */
/* Studio-Umgebung, getönt nach Tageszeit und Wetter */
vec3 env(vec3 r){
  float y = r.y;
  vec3 c = mix(uSkyC * .18, uSkyA, smoothstep(-.4, .95, y));
  c += uSkyC * .45 * smoothstep(-.45, -.98, y);
  c += uSkyB * exp(-abs(y - .03) * 22.) * .75;
  c += vec3(1.45) * smoothstep(.06, 0., abs(r.x - .5)) * smoothstep(.05, .3, y) * smoothstep(.95, .5, y);
  c += uSkyA * 1.3 * smoothstep(.035, 0., abs(r.x + .68)) * smoothstep(-.3, .4, y);
  c += vec3(2.4) * pow(max(dot(r, normalize(vec3(-.35, .85, .5))), 0.), 90.);
  c += accent() * smoothstep(.06, 0., abs(r.z + .9)) * .5;
  return c * (1. - .45 * STANDBY); }
float edge(vec2 uv){ vec2 a = abs(uv) / vec2(.5 * uR.x / uR.y, .5); return 1. - smoothstep(.62, .98, max(a.x, a.y)); }
vec3 tone(vec3 c){ c = c / (1. + c * .42); return pow(c, vec3(.96)); }
vec2 sph(vec3 ro, vec3 rd, float r){ float b = dot(ro, rd), c = dot(ro, ro) - r * r, h = b * b - c; if (h < 0.) return vec2(-1.); h = sqrt(h); return vec2(-b - h, -b + h); }
`;

const CAM = `
  vec2 uv = (gl_FragCoord.xy - .5 * uR) / uR.y;
  vec3 ro = vec3(0., .02, 3.2), rd = normalize(vec3(uv, -2.1));
  float ca = uT * .05 * (1. - .7 * STANDBY);
  ro.xz *= rot(ca); rd.xz *= rot(ca);
`;

/* ---------- INFINITY CORE: Glaskugel, darin Chromringe und ein Energiekern ---------- */
const CORE = HEAD + `
float sdT(vec3 p, vec2 t){ vec2 q = vec2(length(p.xz) - t.x, p.y); return length(q) - t.y; }
float grow(){ return ease((uIntro - .25) / .55); }
float rings(vec3 p){
  p *= .54 / .6;
  float t = uT * (.22 + .9 * THINK + 1.4 * RESEARCH + .5 * TASK) * (1. - .75 * STANDBY), s = mix(.05, 1., grow());
  vec3 q = p; q.xy *= rot(t * .7 + uVar * 2.1); q.yz *= rot(t * .5 + TASK * 1.57);
  float d = sdT(q, vec2(.40 * s, .011));
  q = p; q.yz *= rot(-t * .6 + 1.2 + uVar); q.xz *= rot(t * .4);
  d = min(d, sdT(q, vec2(.33 * s, .009)));
  q = p; q.xz *= rot(t * .9); q.xy *= rot(.9 + uVar * 1.3 + TASK * .6);
  d = min(d, sdT(q, vec2(.255 * s, .013)));
  return d; }
float coreD(vec3 p){ float s = ease((uIntro - .5) / .4);
  return length(p) - (.085 + .035 * SPEAK * (.6 + LEVEL) + .015 * sin(uT * 1.7)) * s + (n3(p * 7. + uT * .6) - .5) * .045 * s; }
void main(){` + CAM + `
  float R = .54 * ease((uIntro - .15) / .5);
  vec3 col = vec3(0.); float al = 0.;
  vec2 hs = sph(ro, rd, max(R, .001));
  /* Lichtpunkt, aus dem der Kern entsteht */
  float seed = exp(-length(uv) * 22.) * (1. - ease((uIntro - .2) / .5)) * step(.01, uIntro) * 2.5;
  col += vec3(.8, .92, 1.) * seed; al = max(al, seed);
  if (hs.x > 0. && R > .01) {
    vec3 p = ro + rd * hs.x, n = normalize(p);
    /* Zuhören: die Hülle zittert leicht wie eine Wasseroberfläche */
    n = normalize(n + LISTEN * .05 * vec3(sin(p.y * 30. - uT * 8.), 0., cos(p.x * 30. - uT * 7.)));
    float ndv = max(dot(n, -rd), 0.), F = .04 + .96 * pow(1. - ndv, 4.);
    vec3 refl = env(reflect(rd, n));
    vec3 r2 = refract(rd, n, 1. / 1.22);
    /* Inneres: Chromringe und Kern, Volumenleuchten */
    float t = 0., len = hs.y - hs.x; vec3 inside = vec3(0.); float cov = 0., glow = 0.;
    for (int i = 0; i < 64; i++) { if (float(i) >= uSteps || t > len) break;
      vec3 q = p + r2 * t;
      float dr = rings(q), dc = coreD(q), d = min(dr, dc);
      glow += exp(-max(dc, 0.) * 26.) * .045 + exp(-max(dr, 0.) * 90.) * .006 * (THINK + RESEARCH + TASK);
      if (d < .0015) {
        vec2 e = vec2(.0015, 0.);
        vec3 nn = normalize(vec3(min(rings(q + e.xyy), coreD(q + e.xyy)) - min(rings(q - e.xyy), coreD(q - e.xyy)),
                                  min(rings(q + e.yxy), coreD(q + e.yxy)) - min(rings(q - e.yxy), coreD(q - e.yxy)),
                                  min(rings(q + e.yyx), coreD(q + e.yyx)) - min(rings(q - e.yyx), coreD(q - e.yyx))));
        float cn = n3(q * 18. + uT * 1.5);
        inside = dc < dr ? mix(accent() * .9, vec3(1.), pow(max(dot(nn, -r2), 0.), 3.) * .8) * (.7 + .6 * cn) * (1. + 1.2 * THINK + SPEAK * LEVEL) : env(reflect(r2, nn)) * vec3(1.35, 1.42, 1.55) + accent() * pow(1. - abs(dot(nn, -r2)), 2.) * .6;
        cov = 1.; break; }
      t += max(d * .8, .004); }
    /* Recherchieren: ein Lichtband tastet das Innere ab */
    float scan = RESEARCH * exp(-pow((p.y - sin(uT * 2.2) * .45) * 14., 2.)) * .5;
    /* Aufgabe: Energiewelle läuft nach aussen */
    float wave = TASK * exp(-pow((length(p.xy) - fract(uT * .8) * .6) * 18., 2.)) * .4;
    vec3 glass = vec3(.06, .09, .14) * (1. - cov) + inside * cov + accent() * (glow * (1. + 1.4 * THINK + .8 * SPEAK) + scan + wave);
    float rim = pow(1. - ndv, 3.);
    vec3 disp = vec3(.55, .78, 1.) * rim * .5 + vec3(1., .75, .55) * pow(1. - ndv, 7.) * .25;    /* Lichtbrechungssaum */
    col += refl * F + glass * (1. - F) + disp;
    al = max(al, clamp(F + cov * .95 + glow * 1.4 + rim * .35 + .16 + scan + wave, 0., 1.));
  }
  /* kreisende Lichtteilchen auf geneigter Bahn */
  for (int k = 0; k < 5; k++) { float fk = float(k);
    float a = uT * (.35 + .25 * THINK + .5 * RESEARCH) + fk * 1.2566 + uVar;
    vec2 pp = vec2(cos(a) * .52, sin(a) * .11 - .01) * ease((uIntro - .55) / .4);
    float behind = step(0., sin(a)) * step(length(uv), R * .62);
    float g = exp(-length(uv - pp) * 160.) * 1.4 * (1. - behind) * (1. - .6 * STANDBY);
    col += accent() * g; al = max(al, g); }
  float halo = edge(uv) * exp(-length(uv) * 3.4) * (.12 + .18 * THINK + .2 * SPEAK + .15 * WARN) * (1. - al) * ease(uIntro * 2.);
  col += accent() * halo * .9; al = max(al, halo);
  o = vec4(tone(col), al) * edge(uv);
}`;

/* ---------- SENTINEL: abstrakte menschliche Gestalt aus Glas und Licht ---------- */
const SENTINEL = HEAD + `
float sdE(vec3 p, vec3 r){ float k0 = length(p / r), k1 = length(p / (r * r)); return k0 * (k0 - 1.) / k1; }
float sdCap(vec3 p, vec3 a, vec3 b, float r){ vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h) - r; }
float body(vec3 p){
  float br = sin(uT * 1.2) * .006 * (1. - STANDBY);
  vec3 hp = p - vec3(0., .44 + br, 0.);
  hp.xz *= rot(sin(uT * .31) * .22 * (1. - LISTEN) * (1. - STANDBY));
  hp.yz *= rot(-.08 * LISTEN + .06 * STANDBY);
  float head = sdE(hp, vec3(.155, .2, .17));
  float neck = sdCap(p, vec3(0., .2, -.01), vec3(0., .3, -.01), .065);
  float sh = sdCap(p, vec3(-.36, .05 + br, -.02), vec3(.36, .05 + br, -.02), .1);
  float chest = sdE(p - vec3(0., -.12, -.01), vec3(.33, .3, .17));
  float d = smin(head, neck, .07); d = smin(d, sh, .1); d = smin(d, chest, .12);
  d = max(d, -(p.y + .34));                                         /* unten offen geschnitten */
  return d; }
void main(){` + CAM + `
  float g = ease((uIntro - .1) / .7);
  vec3 col = vec3(0.); float al = 0.;
  float t = 0., d = 1.; bool hit = false;
  for (int i = 0; i < 72; i++) { if (float(i) >= uSteps) break; d = body(ro + rd * t); if (d < .0016) { hit = true; break; } t += d * .9; if (t > 5.) break; }
  if (hit) {
    vec3 p = ro + rd * t; vec2 e = vec2(.0016, 0.);
    vec3 n = normalize(vec3(body(p + e.xyy) - body(p - e.xyy), body(p + e.yxy) - body(p - e.yxy), body(p + e.yyx) - body(p - e.yyx)));
    float ndv = max(dot(n, -rd), 0.), F = .04 + .96 * pow(1. - ndv, 4.);
    /* Entstehung: die Gestalt baut sich von unten nach oben aus Licht auf */
    float build = smoothstep(p.y - .05, p.y + .05, mix(-.5, .8, g));
    vec3 refl = env(reflect(rd, n));
    /* Inneres: Lichtfäden fliessen durch das Glas */
    vec3 r2 = refract(rd, n, 1. / 1.2), em = vec3(0.);
    for (int k = 1; k < 16; k++) { vec3 q = p + r2 * (.006 + float(k) * .03);
      if (body(q) > .002) break;
      float f = pow(abs(sin(q.y * 30. + q.x * 6. + (n3(q * 3. + uT * .25) - .5) * 7. - uT * (1.2 + 3. * THINK + 4. * RESEARCH))), 60.);
      float heart = exp(-length(q - vec3(0., -.05, .03)) * 14.) * (.6 + 1.2 * SPEAK * (.5 + LEVEL) + .5 * THINK);
      em += accent() * (f * (.11 + .12 * THINK + .12 * RESEARCH) + heart * .14); }
    /* Blicklinie: dezentes Lichtband statt Gesicht */
    float visor = exp(-pow((p.y - .45) * 60., 2.)) * step(.0, n.z) * smoothstep(.12, .0, abs(p.x)) * (.5 + .8 * LISTEN + .5 * THINK);
    vec3 glass = vec3(.02, .03, .05) + em + accent() * visor * 1.6;
    col = refl * F * 1.3 + glass * (1. - F) * .9 + accent() * pow(1. - ndv, 2.4) * 1.1;
    vec3 lightForm = accent() * (.5 + 1.4 * pow(abs(sin(p.y * 55. - uT * 5.)), 10.));   /* noch nicht gebildete Teile: Licht */
    col = mix(lightForm, col, build);
    al = clamp(.08 + F * 1.1 + pow(1. - ndv, 2.2) * .7 + length(em) * .9 + visor, 0., 1.) * mix(.35, 1., build) * step(.001, g);
  }
  float halo = edge(uv) * exp(-length(uv - vec2(0., .05)) * 3.) * (.1 + .16 * THINK + .2 * SPEAK + .15 * WARN) * (1. - al) * g;
  col += accent() * halo; al = max(al, halo);
  o = vec4(tone(col), al) * edge(uv);
}`;

/* ---------- MINIMAL: kompakter Chromtropfen mit einem Ring ---------- */
const MINIMAL = HEAD + `
float sdT(vec3 p, vec2 t){ vec2 q = vec2(length(p.xz) - t.x, p.y); return length(q) - t.y; }
float map(vec3 p){
  float s = ease((uIntro - .1) / .6);
  float d = length(p) - .36 * s - .012 * sin(uT * 1.1) - .03 * SPEAK * (.5 + LEVEL) + (n3(p * 2.6 + uT * .3) - .5) * (.02 + .04 * THINK);
  vec3 q = p; q.xy *= rot(.42); q.xz *= rot(uT * (.3 + THINK + RESEARCH));
  return min(d, sdT(q, vec2(.54 * s, .006 + .004 * TASK))); }
void main(){` + CAM + `
  float t = 0., d = 1.; bool hit = false;
  for (int i = 0; i < 56; i++) { if (float(i) >= uSteps) break; d = map(ro + rd * t); if (d < .0018) { hit = true; break; } t += d * .9; if (t > 5.) break; }
  vec3 col = vec3(0.); float al = 0.;
  if (hit) { vec3 p = ro + rd * t; vec2 e = vec2(.0018, 0.);
    vec3 n = normalize(vec3(map(p + e.xyy) - map(p - e.xyy), map(p + e.yxy) - map(p - e.yxy), map(p + e.yyx) - map(p - e.yyx)));
    float fr = pow(1. - max(dot(n, -rd), 0.), 3.);
    vec3 irid = .5 + .5 * cos(6.2831 * (fr * 1.1 + vec3(0., .33, .67)) + uT * .15);
    col = mix(env(reflect(rd, n)) * .8, env(reflect(rd, n)) * 1.2 + irid * .14, fr) + accent() * fr * (.3 + .8 * THINK + .5 * LISTEN);
    al = 1.; }
  float halo = edge(uv) * exp(-length(uv) * 4.) * (.12 + .2 * THINK + .2 * SPEAK + .15 * WARN) * (1. - al) * ease(uIntro * 2.);
  col += accent() * halo; al = max(al, halo);
  o = vec4(tone(col), al) * edge(uv);
}`;

/* ---------- NEURAL: räumliches Netz aus Knoten und Verbindungen (Geometrie, kein Raymarching) ---------- */
const NEURAL_VS = `#version 300 es
in vec3 aP; in vec2 aE;           /* aE.x = Position entlang der Kante 0..1, aE.y = Zufallsphase */
uniform vec2 uR; uniform float uT, uIntro, uPt; uniform vec4 uS, uS2;
out float vT; out float vPh; out float vZ;
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
void main(){
  vec3 p = aP * (1. + .03 * sin(uT * 1.3 + aE.y * 6.) + .05 * uS.y * (.5 + uS2.w));
  p.xz *= rot(uT * (.07 + .2 * uS.x + .35 * uS.w) * (1. - .7 * uS2.z)); p.yz *= rot(.35);
  float z = 3.2 - p.z;
  gl_Position = vec4(p.x * 3.3 / z * uR.y / uR.x, p.y * 3.3 / z, 0., 1.);
  gl_PointSize = uPt * (3. + 2.4 * fract(aE.y * 7.)) * (3.6 / z);
  vT = aE.x; vPh = aE.y; vZ = clamp((4. - z) / 1.6, 0., 1.);
}`;
const NEURAL_FS = `#version 300 es
precision highp float;
in float vT; in float vPh; in float vZ; out vec4 o;
uniform float uT, uIntro, uPoint; uniform vec4 uS, uS2;
void main(){
  vec3 acc = mix(vec3(.55, .82, 1.), vec3(1., .72, .38), uS2.y);
  float show = step(fract(vPh * 13.7), uIntro * 1.2);
  float act = uS.x + uS.w + uS2.x + .6 * uS.y;
  if (uPoint > .5) {
    vec2 q = gl_PointCoord * 2. - 1.; float r = dot(q, q); if (r > 1.) discard;
    float a = exp(-r * 3.) * (.5 + .5 * vZ) * show * (1. - .5 * uS2.z);
    o = vec4(mix(acc, vec3(1.), .35) * a, a);
  } else {
    float tr = fract(uT * (.25 + .6 * act) + vPh);
    float pulse = exp(-pow((vT - tr) * 10., 2.)) * (.15 + act);
    float a = (.16 + .7 * pulse) * (.35 + .65 * vZ) * show * step(vT, uIntro * 1.4) * (1. - .5 * uS2.z);
    o = vec4(acc * a, a);
  }
}`;

export const FORMS = {
  core: { label: 'Infinity Core', mb: 10, fs: CORE },
  sentinel: { label: 'Sentinel', mb: 10, fs: SENTINEL },
  neural: { label: 'Neural', mb: 6, geo: true, vs: NEURAL_VS, fs: NEURAL_FS },
  minimal: { label: 'Minimal', mb: 6, fs: MINIMAL },
};
export const QUAD_VS = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

/* Netz für NEURAL: drei Schalen, Kanten zu nächsten Nachbarn. Deterministisch (fester Startwert). */
export function neuralGeometry(seed = 7) {
  let s = seed; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const nodes = [];
  [[.24, 22], [.44, 42], [.64, 60]].forEach(([r, n], shell) => {
    for (let i = 0; i < n; i++) {
      const y = 1 - (i + .5) / n * 2, rr = Math.sqrt(1 - y * y), a = i * 2.39996 + rnd() * .4;
      const j = r * (1 + (rnd() - .5) * .18);
      nodes.push({ p: [Math.cos(a) * rr * j, y * j * .92, Math.sin(a) * rr * j], shell, ph: rnd() });
    }
  });
  const edges = [];
  const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  nodes.forEach((a, i) => {
    const near = nodes.map((b, j) => [j, d2(a.p, b.p)]).filter(([j]) => j !== i).sort((x, y) => x[1] - y[1]);
    near.slice(0, 3).forEach(([j]) => { if (i < j) edges.push([i, j]); });
    const inner = near.find(([j]) => nodes[j].shell === a.shell - 1); if (inner) edges.push([i, inner[0]]);
  });
  const SEG = 6, lines = [];
  edges.forEach(([i, j]) => { const a = nodes[i].p, b = nodes[j].p, ph = rnd();
    for (let k = 0; k < SEG; k++) { const t0 = k / SEG, t1 = (k + 1) / SEG;
      const L = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
      lines.push(...L(t0), t0, ph, ...L(t1), t1, ph); } });
  const pts = []; nodes.forEach(n => pts.push(...n.p, 0, n.ph));
  return { lines: new Float32Array(lines), points: new Float32Array(pts), nLines: lines.length / 5, nPoints: nodes.length };
}
