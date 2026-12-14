/* JARVIS-Präsenz: flüssiges Chrom mit Perlmutt-Film, in Echtzeit per Raymarching (WebGL2, ein einziger Shader).
   Keine Modelle, keine Texturen, kein Bibliotheksballast: Grafikspeicher < 8 MB.
   Läuft identisch im Worker (OffscreenCanvas) oder im Hauptthread. */

const VS = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

const FS = `#version 300 es
precision highp float;
out vec4 o;
uniform vec2 uR; uniform float uT, uThink, uSpeak, uListen, uSteps;
float h3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
float smin(float a, float b, float k){ float h = clamp(.5 + .5 * (b - a) / k, 0., 1.); return mix(b, a, h) - k * h * (1. - h); }
float map(vec3 p){
  float t = uT * (.3 + .8 * uThink);
  float d = length(p) - .47 - .018 * sin(uT * 1.1) - .05 * uSpeak - .02 * uListen;
  d += (n3(p * 2.4 + vec3(0., t * .45, t * .15)) - .5) * (.035 + .05 * uThink + .04 * uSpeak);   /* ruhige, flüssige Oberfläche */
  for (int i = 0; i < 3; i++) { float f = float(i);
    float r = .64 + .05 * sin(t * .4 + f) + .05 * uThink;
    vec3 c = vec3(sin(t * .55 + f * 2.094) * r, sin(t * .37 + f * 1.7) * .22, cos(t * .55 + f * 2.094) * r);
    d = smin(d, length(p - c) - .06 - .012 * sin(t * 1.3 + f), .2); }   /* Tropfen lösen sich und verschmelzen wieder */
  return d; }
vec3 nrm(vec3 p){ vec2 e = vec2(.0018, 0.);
  return normalize(vec3(map(p + e.xyy) - map(p - e.xyy), map(p + e.yxy) - map(p - e.yxy), map(p + e.yyx) - map(p - e.yyx))); }
vec3 env(vec3 r){
  float y = r.y;
  vec3 c = mix(vec3(.012, .018, .03), vec3(.5, .7, .95), smoothstep(-.35, .95, y));            /* oben Eisblau, unten tiefes Titan */
  c += vec3(.22, .25, .31) * smoothstep(-.45, -.98, y);                                          /* Bodenreflexion */
  c += vec3(1., .97, 1.) * exp(-abs(y - .03) * 22.) * .7;                                      /* Perlmutt-Horizont */
  c += vec3(1.5) * smoothstep(.06, 0., abs(r.x - .5)) * smoothstep(.05, .3, y) * smoothstep(.95, .5, y);   /* Lichtleiste rechts */
  c += vec3(.75, .88, 1.1) * smoothstep(.035, 0., abs(r.x + .68)) * smoothstep(-.3, .4, y);          /* Lichtleiste links */
  c += vec3(2.4) * pow(max(dot(r, normalize(vec3(-.35, .85, .5))), 0.), 90.);                       /* Glanzpunkt */
  c += vec3(.6, .75, 1.) * smoothstep(.06, 0., abs(r.z + .9)) * .5;                                  /* Gegenlicht */
  return c; }
void main(){
  vec2 uv = (gl_FragCoord.xy - .5 * uR) / uR.y;
  vec3 ro = vec3(0., .06, 3.35), rd = normalize(vec3(uv, -2.05));
  float a = uT * .07; mat2 m = mat2(cos(a), -sin(a), sin(a), cos(a)); ro.xz = m * ro.xz; rd.xz = m * rd.xz;
  float t = 0., d = 1.; bool hit = false;
  for (int i = 0; i < 72; i++) { if (float(i) >= uSteps) break; d = map(ro + rd * t); if (d < .0018) { hit = true; break; } t += d * .86; if (t > 5.) break; }
  vec3 col = vec3(0.); float al = 0.;
  if (hit) {
    vec3 p = ro + rd * t, n = nrm(p), r = reflect(rd, n);
    float fr = pow(1. - max(dot(n, -rd), 0.), 3.);
    vec3 chrome = env(r) * vec3(.9, .94, 1.);
    vec3 irid = .5 + .5 * cos(6.2831 * (fr * 1.15 + vec3(0., .33, .67)) + uT * .18);   /* Perlmutt-Film am Rand */
    col = mix(chrome * .8, chrome * 1.2 + irid * .14, fr);
    col += vec3(.5, .78, 1.) * fr * (.35 + .75 * uThink + .5 * uListen);
    col += vec3(.35, .65, 1.) * uSpeak * .22;
    al = 1.;
  }
  /* Orbitalring: geneigte Ellipse, hinten vom Körper verdeckt, Lichtpunkte laufen mit der Aktivität */
  vec2 q = vec2(uv.x, (uv.y + .02) / .27);
  float e = length(q), ring = exp(-pow((e - .44) / .006, 2.)) * (.28 + .55 * uThink + .3 * uListen);
  float ang = atan(q.y, q.x), spark = pow(.5 + .5 * sin(ang * 3. - uT * (1.2 + 3. * uThink)), 24.);
  ring *= .55 + 1.4 * spark;
  if (!hit || uv.y + .02 < 0.) { col += vec3(.72, .87, 1.) * ring; al = max(al, ring); }
  float glow = exp(-length(uv) * 3.6) * (.16 + .2 * uThink + .25 * uSpeak) * (1. - al);
  col += vec3(.32, .56, .92) * glow; al = max(al, glow);
  col = col / (1. + col * .4);
  o = vec4(col, al);   /* vormultipliert: Glanz wirkt additiv über dem Glas */
}`;

export function createEntityRenderer(canvas, { onReport = () => {}, onLost = () => {}, now = () => performance.now() } = {}) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, stencil: false, premultipliedAlpha: true, powerPreference: 'low-power', preserveDrawingBuffer: false });
  if (!gl) throw new Error('WebGL2 nicht verfügbar');
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('Shader: ' + gl.getShaderInfoLog(s)); return s; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error('Programm: ' + gl.getProgramInfoLog(pr));
  gl.useProgram(pr);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = n => gl.getUniformLocation(pr, n);
  const u = { R: U('uR'), T: U('uT'), Think: U('uThink'), Speak: U('uSpeak'), Listen: U('uListen'), Steps: U('uSteps') };

  /* Zustand weich überblenden, damit Aktivitätswechsel organisch wirken */
  const target = { think: 0, speak: 0, listen: 0 }, cur = { think: 0, speak: 0, listen: 0 };
  let fps = 60, steps = 64, running = false, raf = 0, last = 0, acc = 0, n = 0, t0 = now(), lost = false, cssW = 300, cssH = 300;
  const tick = cb => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(cb) : setTimeout(() => cb(now()), 1000 / fps));
  const cancel = id => (typeof cancelAnimationFrame === 'function' ? cancelAnimationFrame(id) : clearTimeout(id));
  canvas.addEventListener && canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; running = false; onLost('Kontext vom System beendet'); });

  function frame() {
    if (!running) return;
    raf = tick(frame);
    const t = now(), dt = last ? t - last : 16;
    if (last && dt < 1000 / fps - 2) return;
    last = t;
    const k = Math.min(1, dt / 220);
    for (const key in cur) cur[key] += (target[key] - cur[key]) * k;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(u.R, canvas.width, canvas.height); gl.uniform1f(u.T, (t - t0) / 1000);
    gl.uniform1f(u.Think, cur.think); gl.uniform1f(u.Speak, cur.speak); gl.uniform1f(u.Listen, cur.listen); gl.uniform1f(u.Steps, steps);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    acc += dt; n++;
    if (acc > 2000) { onReport(acc / n); acc = 0; n = 0; }
  }
  const api = {
    resize(w, h, ratio) { cssW = w; cssH = h; canvas.width = Math.max(64, Math.round(w * ratio)); canvas.height = Math.max(64, Math.round(h * ratio)); },
    quality({ dpr: r, fps: f }) { fps = f; steps = r < .9 ? 44 : r < 1.3 ? 56 : 64; api.resize(cssW, cssH, r); },
    state(s) { target.think = s === 'thinking' ? 1 : 0; target.speak = s === 'speaking' ? 1 : 0; target.listen = s === 'listening' ? 1 : 0; },
    start() { if (running || lost) return; running = true; last = 0; raf = tick(frame); },
    stop() { running = false; cancel(raf); },
    destroy() { api.stop(); try { gl.deleteBuffer(buf); gl.deleteProgram(pr); const x = gl.getExtension('WEBGL_lose_context'); x && x.loseContext(); } catch (e) {} },
  };
  return api;
}
