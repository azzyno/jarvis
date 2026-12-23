/* JARVIS · die Gestalt. Ein lebendes Nervengeflecht: Krone, Kern und Wurzeln, die bis zum schwarzen Wasser reichen.
   Die Fasern sind beim Start gewachsen (Strömungsfeld), nicht gezeichnet. Beleuchtet wie echtes Haar (Kajiya-Kay) vom eigenen Kern und einem kalten Licht von hinten.
   Der Tonpegel der echten Stimme läuft als Licht den Nerven entlang: uH ist die Pegelspur der letzten Sekunde. */
import * as THREE from '../../vendor/three.module.min.js';
import { NOISE, noise3, rng } from './glsl.js';

export const HIST = 32;
const V3 = { add: (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], nrm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, x: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]] };
/** Wachstum: Stämme teilen sich immer weiter (wie Dendriten). Viele Fasern laufen gemeinsam im Bündel und trennen sich erst aussen. */
export function grow({ crown = 1500, roots = 420, arcs = 0, steps = 48 } = {}) {
  const n1 = noise3(11), n2 = noise3(29), n3 = noise3(47), r = rng(21), out = [], tips = [];
  const wob = (p, s, k) => [n1(p[0] * s, p[1] * s, p[2] * s) * k, n2(p[0] * s + 5, p[1] * s, p[2] * s) * k, n3(p[0] * s, p[1] * s + 9, p[2] * s) * k];
  function tree(p, d, len, depth, max, spread, down) {
    const q = V3.nrm([d[0], d[1] - (down ? .10 : -.02 * depth), d[2]]), mid = V3.add(V3.add(p, q, len * .5), wob(p, 2.1, len * .34)), end = V3.add(V3.add(p, q, len), wob(mid, 2.6, len * .42)), n = { p, mid, end, d: V3.nrm(V3.add(end, mid, -1)), kids: [], w: 1 };
    if (depth < max) { const c = depth < 2 ? 2 + (r() < .55) : 2 + (r() < .22), a0 = r() * 6.28; for (let i = 0; i < c; i++) { const u = V3.nrm(V3.x(n.d, Math.abs(n.d[1]) < .9 ? [0, 1, 0] : [1, 0, 0])), v = V3.x(n.d, u), a = a0 + i / c * 6.28 + r() * .7, k = spread * (.62 + r() * .75) * (i ? 1 : .55); n.kids.push(tree(end, V3.nrm([0, 1, 2].map(j => n.d[j] + (u[j] * Math.cos(a) + v[j] * Math.sin(a)) * k)), len * (.70 + r() * .16), depth + 1, max, spread, down)); } }
    return n; }
  const leafs = n => n.leaf ??= n.kids.length ? n.kids.reduce((a, k) => a + leafs(k), 0) : 1;
  function strand(T, bundle, kind, wmin, wvar) { const nodes = [T]; let n = T; while (n.kids.length) { let x = r() * leafs(n), i = 0; while (i < n.kids.length - 1 && (x -= leafs(n.kids[i])) > 0) i++; n = n.kids[i]; nodes.push(n); }
    const c = [T.p]; nodes.forEach(m => c.push(m.mid, m.end)); if (kind === 0 && r() < .5) c.pop(); const pts = [], a0 = r() * 6.28, rad = Math.sqrt(r()), tw = (r() - .5) * 5 + 2.4, ph = r() * 20, K = c.length - 1;
    for (let k = 0; k < steps; k++) { const s = k / (steps - 1), x = s * K, i = Math.min(K - 1, x | 0), t = x - i, g = j => c[Math.max(0, Math.min(K, j))], A = g(i - 1), B = g(i), C = g(i + 1), D = g(i + 2), p = [0, 1, 2].map(j => .5 * (2 * B[j] + (C[j] - A[j]) * t + (2 * A[j] - 5 * B[j] + 4 * C[j] - D[j]) * t * t + (3 * B[j] - A[j] - 3 * C[j] + D[j]) * t * t * t)), d = V3.nrm([0, 1, 2].map(j => (C[j] - A[j]) * (1 - t) + (D[j] - B[j]) * t)), u = V3.nrm(V3.x(d, Math.abs(d[1]) < .92 ? [0, 1, 0] : [1, 0, 0])), v = V3.x(d, u), a = a0 + s * tw, R = bundle * rad * (Math.exp(-s * 2.5) + .10 + .10 * s) * Math.min(1, .3 + s * 6), wb = wob([p[0] + ph, p[1], p[2]], 5, .014 + .05 * s * s);
      pts.push([0, 1, 2].map(j => p[j] + (u[j] * Math.cos(a) + v[j] * Math.sin(a)) * R + wb[j])); }
    out.push({ pts, kind, w: wmin + r() ** 3 * wvar }); return pts[steps - 1]; }
  const G = Math.PI * (3 - Math.sqrt(5)), NT = 15, trunks = Array.from({ length: NT }, (_, i) => { const y = 1 - (i + .5) / NT * 1.42, q = Math.sqrt(1 - y * y), a = i * G; return tree([Math.cos(a) * q * .05, y * .05, Math.sin(a) * q * .05], [Math.cos(a) * q, y, Math.sin(a) * q], .30 + r() * .06, 0, 4, .62, false); });
  for (let i = 0; i < crown; i++) tips.push(strand(trunks[i % NT], .072, 0, .0017, .0052));
  const stems = Array.from({ length: 6 }, (_, i) => { const a = i / 6 * 6.28 + .4; return tree([Math.cos(a) * .04, -.05, Math.sin(a) * .04], [Math.cos(a) * .30, -1, Math.sin(a) * .30], .48 + r() * .16, 0, 4, .34, true); });
  for (let i = 0; i < roots; i++) strand(stems[i % 6], .062, 1, .0016, .0046);
  /* Querverbindungen: weite Bögen von Rand zu Rand */
  for (let i = 0; i < arcs; i++) { const A = tips[(r() * tips.length) | 0], B = tips[(r() * tips.length) | 0], M = V3.nrm([A[0] + B[0], A[1] + B[1] + .5, A[2] + B[2]]), h = 1.12 + r() * .34, pts = []; for (let k = 0; k < steps; k++) { const t = k / (steps - 1), e = 4 * t * (1 - t), l = [0, 1, 2].map(j => A[j] * (1 - t) + B[j] * t); let p = [0, 1, 2].map(j => l[j] * (1 - e * .7) + M[j] * h * e * .7); p = V3.add(p, wob([p[0], p[1] + i, p[2]], 1.6, .12 * e)); pts.push(p); } out.push({ pts, kind: 0, w: .0013 + r() * .0012 }); }
  return out;
}

const MOVE = `
uniform float uT,uBreath,uOpen; uniform float uH[${HIST}]; uniform vec4 uS; uniform vec3 uG; uniform float uLook,uAct; float gGap;
vec3 live(vec3 p,float s,float kind,float seed){ float R=length(p);
  p*=1.+uBreath*(.035+.03*uOpen)*(1.-kind)+uOpen*.10*(1.-kind)*smoothstep(.2,1.,R);                  /* Atem und Öffnen */
  float k=kind*s*s; p.x+=k*(.10*sin(uT*.42+p.y*2.3+seed*2.)+.03*sin(uT*.9+seed*9.)); p.z+=k*(.10*cos(uT*.37+p.y*2.+seed*3.)+.03*cos(uT*.8+seed*7.));
  float w=(1.-kind)*smoothstep(.3,1.,R)*.016; p+=w*vec3(sin(uT*.7+p.y*4.+p.z*3.),sin(uT*.6+p.x*4.),cos(uT*.65+p.x*3.+p.y*3.));
  /* Blick: Die Krone teilt sich zum Gegenüber hin, dahinter liegt die Iris */ float ax=dot(p,uG); vec3 pe=p-uG*ax; float r=max(length(pe),.0005),rh=uLook*.262*smoothstep(-.03,.10,ax)*(1.+.04*sin(uT*.8+seed*9.)); gGap=1.-smoothstep(.10,.5,uLook)*smoothstep(.065,.02,r)*smoothstep(-.02,.05,ax); p+=pe/r*(sqrt(r*r+rh*rh*exp(-r*r*3.5))-r); return p; }
float trace(float s){ float x=clamp(s,0.,1.)*${(HIST - 1).toFixed(1)}; int i=int(floor(x)); float a=uH[i],b=uH[min(i+1,${HIST - 1})]; return mix(a,b,fract(x)); }`;

export function createMind({ crown, roots, dust = 1100, scale = .74 } = {}) {
  const group = new THREE.Group(); group.scale.setScalar(scale); const F = grow({ crown, roots }), S = F[0].pts.length, N = F.length, V = N * S * 2;
  const pos = new Float32Array(V * 3), tan = new Float32Array(V * 3), inf = new Float32Array(V * 4), wid = new Float32Array(V * 2), idx = new Uint32Array(N * (S - 1) * 6), ends = []; let v = 0, q = 0; const r = rng(99);
  F.forEach((f, i) => { const seed = r(); f.pts.forEach((p, k) => { const a = f.pts[Math.max(0, k - 1)], b = f.pts[Math.min(S - 1, k + 1)], t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...t) || 1, s = k / (S - 1);
      for (const side of [-1, 1]) { pos.set(p, v * 3); tan.set([t[0] / l, t[1] / l, t[2] / l], v * 3); inf.set([s, seed, f.kind, side], v * 4); wid.set([f.w, 0], v * 2); v++; }
      if (k < S - 1) { const o = (i * S + k) * 2; idx.set([o, o + 1, o + 2, o + 2, o + 1, o + 3], q); q += 6; } });
    if (r() < .62) ends.push({ p: f.pts[S - 1], seed, kind: f.kind }); if (r() < .3) { const k = 14 + ((r() * 26) | 0); ends.push({ p: f.pts[k], seed, kind: f.kind, s: k / (S - 1) }); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aT', new THREE.BufferAttribute(tan, 3)); g.setAttribute('aI', new THREE.BufferAttribute(inf, 4)); g.setAttribute('aW', new THREE.BufferAttribute(wid, 2)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 3);
  const U = { uT: { value: 0 }, uBreath: { value: 0 }, uOpen: { value: 0 }, uH: { value: new Array(HIST).fill(0) }, uS: { value: new THREE.Vector4() }, uEye: { value: new THREE.Vector3() }, uGrow: { value: 1 }, uPx: { value: 1 }, uFade: { value: 1 }, uG: { value: new THREE.Vector3(0, 0, 1) }, uLook: { value: 0 }, uAct: { value: 0 }, uMem: { value: 0 }, uHit: { value: 0 }, uEyeQ: { value: new THREE.Vector2() }, uCool: { value: new THREE.Color(.42, .66, .92) }, uWarm: { value: new THREE.Color(1., .64, .27) } };
  /* uS: x Denken, y Sprechen, z Zuhören, w Warnung */
  const fib = new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, vertexShader: `
attribute vec3 aT; attribute vec4 aI; attribute vec2 aW; uniform vec3 uEye; uniform float uGrow,uPx; varying vec3 vP,vT; varying vec4 vI; varying float vK,vGap;${MOVE}
void main(){ float s=aI.x; vec3 p=live(position,s,aI.z,aI.y); vGap=gGap; vec3 wp=(modelMatrix*vec4(p,1.)).xyz,t=normalize(mat3(modelMatrix)*aT),vd=normalize(cameraPosition-wp); vec3 sd=normalize(cross(t,vd));
  float taper=mix(1.25,.30,s)*(1.-smoothstep(.93,1.,s)*.8); float on=step(s,uGrow*1.02); float dist=distance(cameraPosition,wp); float w=max(aW.x*taper*length(modelMatrix[0].xyz),dist*uPx*.42); vK=min(1.,aW.x*taper*length(modelMatrix[0].xyz)/w);
  wp+=sd*aI.w*w*on; vP=wp; vT=t; vI=aI; gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.); }`, fragmentShader: `
varying vec3 vP,vT; varying vec4 vI; varying float vK,vGap; uniform vec3 uCool,uWarm,uEye; uniform float uGrow,uFade;${MOVE}
void main(){ float s=vI.x,seed=vI.y,kind=vI.z; if(s>uGrow) discard; vec3 T=normalize(vT),Vd=normalize(cameraPosition-vP); vec3 c0=uEye; vec3 L=c0-vP; float d=length(L); L/=max(d,1e-3);
  float side=vI.w; float round=sqrt(max(0.,1.-side*side));                                                    /* runder Querschnitt */
  float tl=dot(T,L),tv=dot(T,Vd); float dif=sqrt(max(0.,1.-tl*tl)); float sp=pow(max(0.,dif*sqrt(max(0.,1.-tv*tv))-tl*tv),26.);
  float R=length(vP-c0); float inner=1./(.10+d*d*10.);
  vec3 K=normalize(vec3(-.55,.75,-.95)); float kl=dot(T,K),kd=sqrt(max(0.,1.-kl*kl)),ks=pow(max(0.,kd*sqrt(max(0.,1.-tv*tv))-kl*tv),44.); float rim=smoothstep(.25,1.,R);
  vec3 K2=normalize(vec3(.9,.15,.45)); float k2=dot(T,K2),ks2=pow(max(0.,sqrt(max(0.,1.-k2*k2))*sqrt(max(0.,1.-tv*tv))-k2*tv),30.);
  vec3 c=uCool*.006*(.4+.6*round); c+=uWarm*inner*(dif*.060+sp*.50)*(.3+.7*round); c+=uCool*(kd*.012+ks*.80)*rim*round; c+=uCool*ks2*.20*rim*round;
  /* Stimme: Pegelspur läuft nach aussen. Denken: einzelne Impulse. Zuhören: Licht läuft nach innen. */
  float vo=trace(s*(.85+.3*seed)); float pul=0.; float th=mix(uS.x,uAct,kind); float a=fract(seed*7.13+uT*(.16+.22*seed)*(1.+uS.x*1.6)); float act=step(1.-(.05+.42*th),fract(seed*31.7+floor(seed*7.13+uT*(.16+.22*seed)*(1.+uS.x*1.6))*.618)); pul=act*exp(-pow((s-a)*26.,2.)); float b=fract(seed*5.7+uT*.55); float inw=uS.z*exp(-pow((1.-s-b)*13.,2.))*step(.45,seed);
  vec3 hot=mix(uWarm,vec3(1.,.93,.82),.55); c+=hot*vo*vo*(.12+2.2*step(.62,fract(seed*17.3)))*(.35+.65*round)*mix(1.,.6,s); c+=hot*pul*2.6; c+=vec3(.62,.82,1.)*inw*1.5;
  c=mix(c,c*vec3(1.35,.42,.26),uS.w*.7); c+=vec3(1.)*exp(-pow((s-uGrow)*22.,2.))*step(uGrow,.995)*1.6;
  if(vGap<.5) discard; gl_FragColor=vec4(c*vK*uFade*vGap,1.); }` });
  const fibres = new THREE.Mesh(g, fib); fibres.frustumCulled = false; group.add(fibres);

  /* Synapsen */
  const E = ends.length, ep = new Float32Array(E * 3), ei = new Float32Array(E * 3), en = new Float32Array(E).map((_, i) => ((i * 7919) % E) / E); ends.forEach((x, i) => { ep.set(x.p, i * 3); ei.set([x.s ?? 1, x.seed, x.kind], i * 3); });
  const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.BufferAttribute(ep, 3)); eg.setAttribute('aI', new THREE.BufferAttribute(ei, 3)); eg.setAttribute('aN', new THREE.BufferAttribute(en, 1)); eg.boundingSphere = g.boundingSphere;
  const syn = new THREE.Points(eg, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `
attribute vec3 aI; attribute float aN; uniform float uPx,uGrow,uMem,uHit; varying vec3 vC; uniform vec3 uCool,uWarm;${MOVE}
void main(){ float s=aI.x,seed=aI.y; vec4 mv=viewMatrix*modelMatrix*vec4(live(position,s,aI.z,seed),1.); gl_Position=projectionMatrix*mv; float vo=trace(s*(.85+.3*seed)); float tw=pow(.5+.5*sin(uT*(.5+seed*1.7)+seed*60.),6.); float e=.10+.5*tw*(.35+uS.x)+vo*2.2; vC=mix(uCool,vec3(1.,.84,.62),clamp(vo*1.6+tw*.5+aI.z*.2,0.,1.))*e*step(s,uGrow); float me=step(aN,uMem); /* echte Erinnerungen leuchten ruhig und warm */ vC+=vec3(1.,.80,.50)*me*(.55+.12*sin(uT*.6+seed*40.)+uHit*2.6)*step(s,uGrow); gl_PointSize=clamp((.011+.012*me+.012*uHit*me+.013*fract(seed*13.)+.014*vo)/(-mv.z*uPx),1.,64.); }`, fragmentShader: `
varying vec3 vC; uniform float uFade; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=exp(-d*d*9.)*1.8+smoothstep(1.,.0,d)*.12; gl_FragColor=vec4(vC*a*uFade,1.); }` })); syn.frustumCulled = false; group.add(syn);

  /* Kern: Glut im Innern, als Volumen auf einer Scheibe berechnet */
  const core = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: `varying vec2 q; uniform float uLook; void main(){ q=position.xy; vec4 mv=viewMatrix*modelMatrix*vec4(0.,0.,0.,1.); mv.xy+=position.xy*length(modelMatrix[0].xyz); mv.z+=.06+.12*uLook; gl_Position=projectionMatrix*mv; }`, fragmentShader: `
varying vec2 q; uniform float uT,uFade,uGrow,uBreath,uLook; uniform vec4 uS; uniform float uH[${HIST}]; uniform vec3 uWarm; uniform vec2 uEyeQ;${NOISE}
void main(){ float d=length(q); if(d>1.2) discard; float a=atan(q.y,q.x); vec3 sp=vec3(q*6.,uT*.35); float n=gn(sp)+.5*gn(sp*2.1+3.); float lv=uH[0]; float lk=smoothstep(.12,.58,uLook); float R=mix(.105,.05,lk)+.012*uBreath+.05*lv*(1.-lk)+.02*uS.x*sin(uT*3.);
  float body=smoothstep(R+.06,R*.2,d+n*.055)*(1.-lk); float glow=exp(-d*7.5)*.42*(1.-.55*lk)+exp(-d*2.6)*.05; float rays=pow(.5+.5*gn(vec3(cos(a)*2.6,sin(a)*2.6,uT*.12)),3.)*exp(-d*3.2)*.9;
  float e=.75+.25*uBreath+lv*2.2+uS.x*.35; vec3 c=mix(uWarm*vec3(1.,.86,.7),vec3(1.,.90,.74),body)*body*2.6*(.75+n*.6)+uWarm*(glow+rays*.42)*1.;
  /* Iris: feine Fasern um eine Pupille. Sie weitet sich beim Zuhören, zieht sich beim Denken zusammen und folgt dir. */
  float al=0.; if(lk>.01){ vec2 g=q-uEyeQ*.020; float x=length(g)/.205; vec2 gp=q-uEyeQ*.034; float ph=atan(g.y,g.x)+uS.x*.5*sin(uT*.7)*(1.-x); vec2 u=vec2(cos(ph),sin(ph)); float pr=.33+.085*uS.z-.055*uS.x+.05*lv+.012*sin(uT*1.1)+.012*gn(vec3(uT*.9,3.,1.)); float xp=length(gp)/.205;
    float f1=gn(vec3(u*7.5,x*1.3+uT*.03)),f2=gn(vec3(u*19.,x*2.2)),f3=gn(vec3(u*43.,x*3.)); float st=.5+f1*.55+f2*.42+f3*.34; float col=smoothstep(.62,.40,x+f1*.10); vec3 ic=mix(vec3(.34,.50,.66),vec3(1.,.66,.30),col); ic=mix(ic,vec3(.74,.86,.95),smoothstep(.62,1.05,st)*.55*(1.-col*.6));
    float ir=smoothstep(pr,pr+.05,xp)*smoothstep(1.,.86,x); float shade=.22+.90*smoothstep(1.,.50,x); vec3 ey=ic*pow(max(0.,st),1.7)*shade*ir*(.62+1.5*lv+.35*uS.z+.25*uS.x); ey+=vec3(1.,.74,.42)*exp(-pow((xp-pr-.03)*20.,2.))*(.42+1.6*lv);
    /* Licht läuft beim Zuhören nach innen, beim Sprechen nach aussen */ float tx=clamp(x*14.,0.,30.); float tr=mix(uH[int(tx)],uH[int(tx)+1],fract(tx)); ey+=vec3(1.,.82,.56)*tr*tr*ir*1.4; float inr=fract(-x*1.4-uT*.7); ey+=vec3(.6,.82,1.)*uS.z*exp(-pow((inr-.5)*9.,2.))*ir*.30;
    vec2 hl=g/.205-vec2(-.30,.36); ey+=vec3(.9,.96,1.)*exp(-dot(hl,hl)*90.)*.75; al=smoothstep(1.03,.93,x)*lk; c=mix(c,ey,al); c+=uWarm*exp(-max(0.,x-1.)*7.)*step(1.,x)*.16*lk; }
  c=mix(c,mix(c,vec3(dot(c,vec3(.33)))*vec3(.62,.84,1.1),.75),uS.z*.8*(1.-al)); c=mix(c,c*vec3(1.3,.35,.2),uS.w*.7); float k=uFade*smoothstep(0.,.25,uGrow)*smoothstep(1.2,.7,d); gl_FragColor=vec4(c*mix(e,1.,al)*k,al*k); }` })); core.renderOrder = 3; core.frustumCulled = false; group.add(core);
  /* Schwebstaub: macht das Licht im Raum sichtbar */
  const dp = new Float32Array(dust * 3), dr = rng(3); for (let i = 0; i < dust; i++) { const a = dr() * 6.2832, R = .5 + Math.pow(dr(), .7) * 4.6; dp.set([Math.cos(a) * R, -1.25 + dr() * 3.6, Math.sin(a) * R], i * 3); }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3)); const mote = new THREE.Points(dg, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `
uniform float uT,uPx; uniform vec3 uWarm,uCool; varying vec3 vC; varying float vB; void main(){ vec3 p=position; float s=fract(sin(dot(p.xz,vec2(12.9,78.2)))*43758.5); p+=vec3(sin(uT*.11+s*40.),sin(uT*.09+s*70.),cos(uT*.1+s*50.))*.16; vec4 mv=viewMatrix*modelMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; float z=-mv.z; float coc=abs(z-3.6)/z; float r=.0045+.03*coc*coc; vB=smoothstep(.1,.5,coc); float d=length(p); gl_PointSize=clamp(r/(z*uPx)*2.,1.,46.); float px=clamp(r/(z*uPx)*2.,1.,46.); vC=(uWarm*.55/(.4+d*d*2.)+uCool*.05)*(.25+s)*min(1.,.0060/r)*1.1; }`, fragmentShader: `varying vec3 vC; varying float vB; uniform float uFade,uGrow; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=mix(exp(-d*d*5.),smoothstep(1.,.82,d)*(.6+.4*smoothstep(.5,.95,d)),vB); gl_FragColor=vec4(vC*a*uFade*uGrow,1.); }` })); mote.frustumCulled = false; dg.setDrawRange(0, Math.round(dust * .14)); group.add(mote);

  const gz = new THREE.Vector2(), tmp = new THREE.Vector3(), inv = new THREE.Matrix4(); let look = 0, sac = 0, sx = 0, sy = 0, act = 0;
  let ht = 0; const H = U.uH.value, want = new THREE.Vector4(); let open = 0;
  return { group, U, mote, fibres: N,
    /** Zahl echter Erinnerungen, Gespräche und Aufgaben: jede ist ein leuchtender Knoten */ memories(n) { U.uMem.value = Math.min(.6, n / E); }, recall() { U.uHit.value = 1; },
    update(dt, t, st) { U.uT.value = t; U.uBreath.value = Math.sin(t * .95) * .5 + .5; want.set(st.think || 0, st.speak || 0, st.listen || 0, st.warn || 0); U.uS.value.lerp(want, Math.min(1, dt * 3.2)); open += ((st.listen ? .75 : st.speak ? .35 : 0) - open) * Math.min(1, dt * 2); U.uOpen.value = open;
      /* Aufmerksamkeit: in Ruhe ein Baum aus Licht, die Iris öffnet sich erst im Gespräch */
      const lw = st.listen ? 1 : st.speak ? .86 : st.think ? .72 : st.wach ? .5 : 0; look += (lw * (U.uGrow.value >= 1 ? 1 : 0) - look) * Math.min(1, dt * (lw > look ? 1.7 : .8)); U.uLook.value = look; act += ((st.act ? 1 : 0) - act) * Math.min(1, dt * 3); U.uAct.value = act; U.uHit.value *= Math.pow(.32, dt);
      if ((sac -= dt) < 0) { sac = .9 + Math.random() * 2.6; const k = st.think ? 1 : st.listen || st.speak ? .12 : .45; sx = (Math.random() - .5) * k; sy = (Math.random() - .35) * k; } /* kleine Blicksprünge: im Gespräch ruhig, beim Denken schweift der Blick */
      const G = st.gaze || { x: 0, y: 0 }; gz.x += (G.x + sx - gz.x) * Math.min(1, dt * 9); gz.y += (G.y + sy - gz.y) * Math.min(1, dt * 9); U.uEyeQ.value.copy(gz); group.rotation.set(-gz.y * .05 + (st.listen ? .05 : 0), gz.x * .10, 0);
      if (st.eye) { inv.copy(group.matrixWorld).invert(); U.uG.value.copy(st.eye).applyMatrix4(inv).normalize(); }
      ht += dt; const step = .034; while (ht > step) { ht -= step; for (let i = HIST - 1; i > 0; i--) H[i] = H[i - 1] * .985; } H[0] += ((st.level || 0) - H[0]) * Math.min(1, dt * 24); U.uEye.value.setFromMatrixPosition(group.matrixWorld); },
    dispose() { group.traverse(o => { o.geometry && o.geometry.dispose(); o.material && o.material.dispose(); }); } };
}
