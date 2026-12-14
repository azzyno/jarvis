/* JARVIS OMEGA 2080 · PRESENCE + PROJEKTWELTEN
   1) JARVIS-Erscheinung: volumetrischer Energiekern (Raymarching im Fragment-Shader), Orbitalringe, Fresnel-Saum.
      Reagiert auf den Sprachzustand (body[data-v] = idle | listening | thinking | speaking).
   2) Projektwelten: eigene generative Szenen für Onlyhair, NEXORA, HEVRA und AZZYNO (Canvas, nur sichtbar = animiert). */
(() => {
  const VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const FS = `precision highp float;
uniform vec2 uR;uniform float uT,uS,uA;uniform vec3 uC1,uC2;
float h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){return .55*n(p)+.28*n(p*2.03+3.1)+.17*n(p*4.07+7.7);}
mat2 r2(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float ring(vec3 ro,vec3 rd,vec3 nn,float R,float w){float d=dot(rd,nn);if(abs(d)<1e-3)return 0.;float t=-dot(ro,nn)/d;if(t<0.)return 0.;vec3 q=ro+rd*t;float e=abs(length(q)-R);return exp(-e*e/(w*w))*smoothstep(0.,.25,abs(d));}
void main(){
  vec2 uv=(gl_FragCoord.xy-.5*uR)/min(uR.x,uR.y);
  float sp=1.+uS*.6, t=uT*(.35+.25*uS);
  vec3 ro=vec3(0,0,3.9),rd=normalize(vec3(uv,-1.75));
  ro.xz*=r2(t*.3);rd.xz*=r2(t*.3);
  vec3 col=vec3(0);
  // Hintergrund: feine Sterne + Nebel
  vec2 g=floor(uv*120.);float st=step(.996,fract(sin(dot(g,vec2(12.9898,78.233)))*43758.5));col+=st*.5*vec3(.7,.85,1.)*(.6+.4*sin(uT*3.+g.x));
  col+=uC1*.05*exp(-dot(uv,uv)*1.6);
  float R=.62+.03*sin(uT*2.)+uA*.08;
  float b=dot(ro,rd),c=dot(ro,ro)-R*R,dsc=b*b-c;
  if(dsc>0.){
    float s=sqrt(dsc),t0=-b-s,t1=-b+s,dt=(t1-t0)/22.;float acc=0.;vec3 em=vec3(0);
    for(int i=0;i<22;i++){vec3 p=ro+rd*(t0+dt*(float(i)+.5));float r=length(p)/R;
      vec3 q=p*2.6;q.xy*=r2(uT*.2*sp);q.yz*=r2(uT*.13*sp);
      float d=fb(q+vec3(0,uT*.4*sp,0));d=pow(smoothstep(.46-.12*uA,.82,d),1.6)*(1.-r*r);
      float core=exp(-r*r*11.)*(1.1+uA*1.6);
      vec3 cc=mix(uC1,uC2,clamp(d*1.4+core*.3,0.,1.));em+=(cc*d*2.2+vec3(.85,.95,1.)*core*.5)*(1.-acc)*dt*3.;acc+=d*dt*1.2;}
    vec3 nrm=normalize(ro+rd*t0);float fr=pow(1.-abs(dot(nrm,rd)),3.);
    col+=em+mix(uC1,uC2,.5)*fr*1.2;
  }
  float dd=length(cross(rd,-ro));col+=uC1*.9*exp(-max(0.,dd-R)*7.)*.5; // Halo
  // Orbitalringe
  col+=vec3(.9,.97,1.)*ring(ro,rd,normalize(vec3(.3,1,.15)),1.05,.010)*1.1;
  col+=uC1*ring(ro,rd,normalize(vec3(-.5,1,.4)),1.28+.03*sin(uT),.008)*.9;
  col+=uC2*ring(ro,rd,normalize(vec3(.9,.4,-.2)),1.5,.006)*.7*(.5+.5*uS);
  // Sprechen: Schallwellen
  col+=uC2*uA*.35*smoothstep(.04,0.,abs(fract(length(uv)*2.2-uT*1.6)-.5)-.0)*exp(-length(uv)*2.);
  col=1.-exp(-col*1.1);col=pow(col,vec3(.92));
  gl_FragColor=vec4(col,1.);
}`;
  const PAL = { idle: [[.33, .7, 1], [.75, .9, 1]], listening: [[.3, .95, .85], [.8, 1, .95]], thinking: [[.62, .45, 1], [.92, .8, 1]], speaking: [[1, .72, .32], [1, .93, .78]] };
  function mountPresence(host) {
    const cv = document.createElement('canvas'); cv.className = 'px-cv'; host.prepend(cv);
    const gl = cv.getContext('webgl', { antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: /[?&]test/.test(location.search) }); if (!gl) { cv.remove(); return null; }
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
    const bf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = k => gl.getUniformLocation(pr, k), uR = U('uR'), uT = U('uT'), uS = U('uS'), uA = U('uA'), uC1 = U('uC1'), uC2 = U('uC2');
    let alive = true, vis = true, S = 0, A = 0, c1 = PAL.idle[0].slice(), c2 = PAL.idle[1].slice(); const t0 = performance.now();
    const io = new IntersectionObserver(e => { vis = e[0].isIntersecting; }); io.observe(host);
    const size = () => { const q = Math.min(1.5, devicePixelRatio) * (innerWidth < 600 ? .85 : .7); cv.width = Math.max(2, host.clientWidth * q | 0); cv.height = Math.max(2, host.clientHeight * q | 0); gl.viewport(0, 0, cv.width, cv.height); };
    size(); const ro = new ResizeObserver(size); ro.observe(host);
    const loop = () => { if (!alive) return; requestAnimationFrame(loop); if (!vis || document.hidden) return;
      const st = document.body.dataset.v || 'idle', p = PAL[st] || PAL.idle, tS = { idle: 0, listening: .5, thinking: 1, speaking: .8 }[st] || 0, tA = st === 'speaking' ? .55 + .45 * Math.abs(Math.sin(performance.now() / 120)) : st === 'listening' ? .3 : 0;
      S += (tS - S) * .05; A += (tA - A) * .2; for (let i = 0; i < 3; i++) { c1[i] += (p[0][i] - c1[i]) * .04; c2[i] += (p[1][i] - c2[i]) * .04; }
      gl.uniform2f(uR, cv.width, cv.height); gl.uniform1f(uT, (performance.now() - t0) / 1000); gl.uniform1f(uS, S); gl.uniform1f(uA, A); gl.uniform3fv(uC1, c1); gl.uniform3fv(uC2, c2); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    loop();
    return { stop() { alive = false; io.disconnect(); ro.disconnect(); try { const x = gl.getExtension('WEBGL_lose_context'); x && x.loseContext(); } catch (e) {} cv.remove(); } };
  }

  /* ---------- Projektwelten: generative Szenen ---------- */
  const ART = {
    // Onlyhair: fliessende Strähnen in Roségold
    onlyhair(g, w, h, t) { g.fillStyle = '#120c0d'; g.fillRect(0, 0, w, h); const gr = g.createRadialGradient(w * .8, h * .2, 0, w * .8, h * .2, w * .9); gr.addColorStop(0, 'rgba(232,170,150,.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.lineWidth = 1.1; for (let i = 0; i < 46; i++) { const k = i / 46; g.strokeStyle = `hsla(${18 + k * 18},${55 + k * 20}%,${58 + k * 18}%,${.16 + .5 * Math.sin(k * Math.PI)})`; g.beginPath();
        for (let x = -10; x <= w + 10; x += 8) { const y = h * (.25 + k * .55) + Math.sin(x * .012 + t * .6 + k * 4) * 18 * (1 - k * .4) + Math.sin(x * .031 - t * .9 + k * 9) * 6; x < 0 ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke(); } },
    // NEXORA: Schwarz/Anthrazit/Gold, präzise Geometrie, Raster mit Perspektive
    nexora(g, w, h, t) { g.fillStyle = '#0b0b0c'; g.fillRect(0, 0, w, h); const hz = h * .42; g.strokeStyle = 'rgba(212,175,95,.22)'; g.lineWidth = 1;
      for (let i = -14; i <= 14; i++) { g.beginPath(); g.moveTo(w / 2 + i * 8, hz); g.lineTo(w / 2 + i * w * .14, h); g.stroke(); }
      for (let j = 0; j < 12; j++) { const k = ((j + (t * .25) % 1) / 12), y = hz + (h - hz) * k * k; g.globalAlpha = k; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } g.globalAlpha = 1;
      const cx = w * .5, cy = hz - 6, r = Math.min(w, h) * .22; g.save(); g.translate(cx, cy); g.rotate(t * .15); g.strokeStyle = 'rgba(230,196,120,.85)'; g.lineWidth = 1.4;
      for (let s = 0; s < 3; s++) { g.beginPath(); for (let k = 0; k <= 6; k++) { const a = k / 6 * Math.PI * 2 + s * .35; g.lineTo(Math.cos(a) * r * (1 - s * .22), Math.sin(a) * r * (1 - s * .22) * .62); } g.stroke(); } g.restore();
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(0,0,0,.0)'); gr.addColorStop(1, 'rgba(0,0,0,.55)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); },
    // HEVRA: aufgehende Sonne (Wärme, Gemeinschaft) und verbundene Lichtpunkte
    hevra(g, w, h, t) { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1a0c10'); gr.addColorStop(1, '#2a1208'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      const cx = w * .5, cy = h * 1.02, R = h * .52; for (let i = 0; i < 21; i++) { const a = Math.PI + (i + .5) / 21 * Math.PI, l = R * (1.25 + .12 * Math.sin(t * 1.2 + i)); g.strokeStyle = `rgba(255,${170 + i % 3 * 20},70,${.18 + .12 * Math.sin(t + i)})`; g.lineWidth = 2; g.beginPath(); g.moveTo(cx + Math.cos(a) * R * .62, cy + Math.sin(a) * R * .62); g.lineTo(cx + Math.cos(a) * l, cy + Math.sin(a) * l); g.stroke(); }
      const sg = g.createRadialGradient(cx, cy, 0, cx, cy, R * .62); sg.addColorStop(0, 'rgba(255,214,120,.95)'); sg.addColorStop(1, 'rgba(255,140,60,.0)'); g.fillStyle = sg; g.beginPath(); g.arc(cx, cy, R * .62, Math.PI, 0); g.fill();
      const P = []; for (let i = 0; i < 26; i++) { const a = i * 2.39996, r = 20 + (i * 17) % (w * .45); P.push([w / 2 + Math.cos(a + t * .05) * r * 1.4, h * .38 + Math.sin(a + t * .05) * r * .35]); }
      g.strokeStyle = 'rgba(255,220,170,.16)'; g.lineWidth = 1; P.forEach((p, i) => P.forEach((q, j) => { if (j > i && Math.hypot(p[0] - q[0], p[1] - q[1]) < 70) { g.beginPath(); g.moveTo(...p); g.lineTo(...q); g.stroke(); } }));
      P.forEach((p, i) => { g.fillStyle = `rgba(255,236,200,${.5 + .5 * Math.sin(t * 2 + i)})`; g.beginPath(); g.arc(p[0], p[1], 1.8, 0, 7); g.fill(); }); },
    // AZZYNO: Studio – Spektrum und Wellenform
    azzyno(g, w, h, t) { g.fillStyle = '#0a0612'; g.fillRect(0, 0, w, h); const n = 48, bw = w / n;
      for (let i = 0; i < n; i++) { const k = i / n, v = .15 + .85 * Math.pow(Math.abs(Math.sin(t * 2.1 + i * .37) * Math.sin(t * 1.3 + i * .11) + .3 * Math.sin(t * 5 + i)), 1.5) * (1 - Math.abs(k - .5)); const bh = v * h * .62;
        const gr = g.createLinearGradient(0, h - bh, 0, h); gr.addColorStop(0, `hsla(${290 - k * 60},90%,68%,.95)`); gr.addColorStop(1, `hsla(${260 - k * 60},90%,40%,.1)`); g.fillStyle = gr; g.fillRect(i * bw + 1, h * .78 - bh * .7, bw - 2, bh * .7); g.globalAlpha = .18; g.fillRect(i * bw + 1, h * .78 + 2, bw - 2, bh * .25); g.globalAlpha = 1; }
      g.strokeStyle = 'rgba(255,255,255,.65)'; g.lineWidth = 1.4; g.beginPath(); for (let x = 0; x <= w; x += 3) { const y = h * .3 + Math.sin(x * .05 + t * 4) * 10 * Math.sin(x * .01 + t) + Math.sin(x * .13 - t * 6) * 3; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); },
  };
  const arts = new Set();
  let lastPA = 0; function paintAll(now) { requestAnimationFrame(paintAll); if (document.hidden || now - lastPA < 33) return; lastPA = now; for (const c of arts) { if (!c.isConnected) { arts.delete(c); continue; } if (!c._vis) continue; const w = c.clientWidth, h = c.clientHeight, q = Math.min(2, devicePixelRatio); if (c.width !== (w * q | 0)) { c.width = w * q | 0; c.height = h * q | 0; } const g = c.getContext('2d'); g.setTransform(q, 0, 0, q, 0, 0); ART[c.dataset.art] && ART[c.dataset.art](g, w, h, now / 1000); } }
  requestAnimationFrame(paintAll);
  const artIO = new IntersectionObserver(es => es.forEach(e => { e.target._vis = e.isIntersecting; }));
  function scanArt(root = document) { root.querySelectorAll('canvas[data-art]').forEach(c => { if (!arts.has(c)) { arts.add(c); artIO.observe(c); } }); }
  let P = null;
  window.PRESENCE = { mount(host) { if (P) P.stop(); P = host ? mountPresence(host) : null; return P; }, unmount() { if (P) { P.stop(); P = null; } }, scanArt };
})();
