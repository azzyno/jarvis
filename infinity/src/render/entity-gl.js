/* Renderer der JARVIS-Präsenz: ein WebGL2-Kontext, eine aktive Erscheinungsform.
   Läuft im Renderthread (OffscreenCanvas) oder im Hauptthread. Kein Bibliotheksballast, < 12 MB Grafikspeicher. */
import { FORMS, QUAD_VS, neuralGeometry } from './forms.js';

const STATE_KEYS = ['think', 'speak', 'listen', 'research', 'task', 'warn', 'standby'];

export function createEntityRenderer(canvas, { onReport = () => {}, onLost = () => {}, onIntroDone = () => {}, now = () => performance.now() } = {}) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, depth: false, stencil: false, premultipliedAlpha: true, powerPreference: 'low-power', preserveDrawingBuffer: false });
  if (!gl) throw new Error('WebGL2 nicht verfügbar');
  const compile = (vs, fs) => {
    const sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { const e = gl.getShaderInfoLog(s); gl.deleteShader(s); throw new Error('Shader: ' + e); } return s; };
    const v = sh(gl.VERTEX_SHADER, vs), f = sh(gl.FRAGMENT_SHADER, fs), p = gl.createProgram();
    gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p); gl.deleteShader(v); gl.deleteShader(f);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('Programm: ' + gl.getProgramInfoLog(p));
    return p;
  };
  let prog = null, form = null, bufs = [], vao = null, geo = null, uni = {};

  function setForm(name) {
    const F = FORMS[name] || FORMS.core;
    if (form === name && prog) return;
    disposeForm();
    prog = compile(F.geo ? F.vs : QUAD_VS, F.fs); form = name;
    gl.useProgram(prog);
    vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    if (F.geo) {
      geo = neuralGeometry();
      const mk = data => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); bufs.push(b); return b; };
      geo.lb = mk(geo.lines); geo.pb = mk(geo.points);
      geo.aP = gl.getAttribLocation(prog, 'aP'); geo.aE = gl.getAttribLocation(prog, 'aE');
    } else {
      const b = gl.createBuffer(); bufs.push(b); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    }
    for (const n of ['uR', 'uT', 'uIntro', 'uVar', 'uSteps', 'uS', 'uS2', 'uSkyA', 'uSkyB', 'uSkyC', 'uPt', 'uPoint']) uni[n] = gl.getUniformLocation(prog, n);
  }
  function disposeForm() {
    bufs.forEach(b => gl.deleteBuffer(b)); bufs = [];
    if (vao) gl.deleteVertexArray(vao); vao = null;
    if (prog) gl.deleteProgram(prog); prog = null; geo = null; uni = {};
  }
  const bind = (buf, stride) => { gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(geo.aP); gl.vertexAttribPointer(geo.aP, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(geo.aE); gl.vertexAttribPointer(geo.aE, 2, gl.FLOAT, false, stride, 12); };

  /* Zustände weich überblenden; Sprachpegel springt (Wortgrenzen) und fällt weich ab */
  const target = Object.fromEntries(STATE_KEYS.map(k => [k, 0])), cur = { ...target };
  let level = 0, sky = { a: [.5, .7, .95], b: [1, .97, 1], c: [.22, .25, .31] };
  let fps = 60, steps = 64, running = false, raf = 0, last = 0, acc = 0, n = 0, t0 = now(), lost = false, cssW = 300, cssH = 300;
  let intro = 1, introDur = 0, introStart = 0, variant = 0, introDone = true;
  const tick = cb => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(cb) : setTimeout(() => cb(now()), 1000 / fps));
  const cancel = id => (typeof cancelAnimationFrame === 'function' ? cancelAnimationFrame(id) : clearTimeout(id));
  canvas.addEventListener && canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; running = false; onLost('Kontext vom System beendet'); });

  function frame() {
    if (!running) return;
    raf = tick(frame);
    const t = now(), dt = last ? t - last : 16;
    const cap = target.standby > .5 ? Math.min(fps, 24) : fps;          /* Standby spart Akku */
    if (last && dt < 1000 / cap - 2) return;
    last = t;
    const k = Math.min(1, dt / 260);
    for (const key of STATE_KEYS) cur[key] += (target[key] - cur[key]) * k;
    level *= Math.pow(.02, dt / 1000);
    if (!introDone) { intro = Math.min(1, (t - introStart) / introDur); if (intro >= 1) { introDone = true; onIntroDone(); } }
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(uni.uR, canvas.width, canvas.height); gl.uniform1f(uni.uT, (t - t0) / 1000);
    gl.uniform1f(uni.uIntro, intro); gl.uniform1f(uni.uVar, variant); gl.uniform1f(uni.uSteps, steps);
    gl.uniform4f(uni.uS, cur.think, cur.speak, cur.listen, cur.research);
    gl.uniform4f(uni.uS2, cur.task, cur.warn, cur.standby, Math.min(1, level));
    gl.uniform3fv(uni.uSkyA, sky.a); gl.uniform3fv(uni.uSkyB, sky.b); gl.uniform3fv(uni.uSkyC, sky.c);
    if (geo) {
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      gl.uniform1f(uni.uPt, Math.max(1, canvas.height / 260));
      gl.uniform1f(uni.uPoint, 0); bind(geo.lb, 20); gl.drawArrays(gl.LINES, 0, geo.nLines);
      gl.uniform1f(uni.uPoint, 1); bind(geo.pb, 20); gl.drawArrays(gl.POINTS, 0, geo.nPoints);
      gl.disable(gl.BLEND);
    } else gl.drawArrays(gl.TRIANGLES, 0, 3);
    acc += dt; n++;
    if (acc > 2000) { onReport(acc / n); acc = 0; n = 0; }
  }
  const api = {
    resize(w, h, ratio) { cssW = w; cssH = h; canvas.width = Math.max(64, Math.round(w * ratio)); canvas.height = Math.max(64, Math.round(h * ratio)); },
    quality({ dpr: r, fps: f }) { fps = f; steps = r < .9 ? 40 : r < 1.3 ? 52 : 64; api.resize(cssW, cssH, r); },
    form: setForm,
    /** Zustände aus services/presence.js: { think, speak, listen, research, task, warn, standby } */
    state(s) { for (const k of STATE_KEYS) target[k] = s && s[k] ? 1 : 0; },
    pulse(v = 1) { level = Math.min(1.4, level + v); },               /* echte Sprach-Ereignisse (Wortgrenzen) */
    sky(s) { if (s) sky = s; },
    intro(ms, v) { if (!ms) { intro = 1; introDone = true; return; } introDur = ms; introStart = now(); intro = 0; variant = v || 0; introDone = false; },
    skipIntro() { intro = 1; if (!introDone) { introDone = true; onIntroDone(); } },
    start() { if (running || lost) return; running = true; last = 0; raf = tick(frame); },
    stop() { running = false; cancel(raf); },
    destroy() { api.stop(); try { disposeForm(); const x = gl.getExtension('WEBGL_lose_context'); x && x.loseContext(); } catch (e) {} },
  };
  setForm('core');
  return api;
}
