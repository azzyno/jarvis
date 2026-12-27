/* RAUM · eine einzige, durchgehende Szene: Erde, Heimat, All.
   HDR-Rechnung in Halbgenauigkeit → Lichthof in fünf Stufen → Lichtstrahlen → Filmentwicklung (Tonwert, Korn, Randabfall).
   Ein Grafikkontext für alles, auch für die Erde: borrow() leiht ihn der World Engine, ohne Schnitt. */
import * as THREE from '../../vendor/three.module.min.js';
import { NOISE } from './glsl.js';
export { THREE };

const QUAD = `varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }`;
const pass = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: QUAD, fragmentShader, uniforms, depthTest: false, depthWrite: false });
export function createStage({ canvas, dpr = 2, samples = 4 }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance', stencil: false });
  renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.autoClear = false; renderer.setPixelRatio(1);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, 1, .02, 4000), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), qs = new THREE.Scene(), qc = new THREE.Camera(); qs.add(quad); quad.frustumCulled = false; scene.matrixWorldAutoUpdate = true;
  const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...o });
  let W = 0, H = 0, main, mips = [], ray, fade = null, fxT = null;   /* fxT: halb aufgelöstes Ziel für Sehstrahl-Bilder (deep.js) */
  const bright = pass(`varying vec2 v; uniform sampler2D t; uniform vec2 px; void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec2 o=vec2(i==0||i==3?-1.:1.,i<2?-1.:1.)*px; vec3 s=min(texture2D(t,v+o).rgb,vec3(24.)); c+=s/(1.+max(s.r,max(s.g,s.b)))*.25; } float m=max(c.r,max(c.g,c.b)); c=c/max(1e-3,1.-m); gl_FragColor=vec4(c,1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() } });
  const down = pass(`varying vec2 v; uniform sampler2D t; uniform vec2 px; void main(){ vec3 c=texture2D(t,v).rgb*4.; c+=texture2D(t,v+px*vec2(-1,-1)).rgb+texture2D(t,v+px*vec2(1,-1)).rgb+texture2D(t,v+px*vec2(-1,1)).rgb+texture2D(t,v+px).rgb; gl_FragColor=vec4(c/8.,1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() } });
  const up = pass(`varying vec2 v; uniform sampler2D t,b; uniform vec2 px; uniform float k; void main(){ vec3 c=vec3(0.); for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){ float w=(x==0?2.:1.)*(y==0?2.:1.); c+=texture2D(t,v+vec2(x,y)*px).rgb*w; } gl_FragColor=vec4(texture2D(b,v).rgb+c/16.*k,1.); }`, { t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() }, k: { value: .85 } });
  const rays = pass(`varying vec2 v; uniform sampler2D t; uniform vec2 c; void main(){ vec2 d=(c-v)/22.*.62; vec2 p=v+d*(fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.23)))*43758.5)); vec3 s=vec3(0.); float w=1.; for(int i=0;i<22;i++){ vec2 r=min(p,1.-p); s+=max(texture2D(t,p).rgb-.16,0.)*w*smoothstep(-.002,.06,min(r.x,r.y)); w*=.93; p+=d; } gl_FragColor=vec4(s/22.,1.); }`, { t: { value: null }, c: { value: new THREE.Vector2(.5, .5) } });
  const copy = pass(`varying vec2 v; uniform sampler2D t; void main(){ gl_FragColor=vec4(texture2D(t,v).rgb,1.); }`, { t: { value: null } }), strahlen = { max: 520000 }, fxScale = () => Math.min(.62, Math.sqrt(strahlen.max / Math.max(1, W * H)));   /* höchstens rund eine halbe Million Sehstrahlen */
  const film = pass(`varying vec2 v; uniform sampler2D t,b,r,f,s; uniform float uT,uB,uR,uExp,uBlur,uFade,uAsp,uWarp,uSat; uniform vec2 px;
vec3 agx(vec3 x){ x=mat3(.842479,.0423282,.0423757,.0784336,.878469,.0784336,.0792237,.0791661,.879143)*x; x=clamp((log2(max(x,1e-10))+12.47393)/16.5,0.,1.); vec3 a=x*x,b=a*a; return 15.5*b*a-40.14*b*x+31.96*b-6.868*a*x+.4298*a+.1191*x-.00232; }
void main(){ vec2 q=v-.5; float rr=dot(q,q); vec2 ca=q*rr*.010; vec3 c=vec3(texture2D(t,v-ca).r,texture2D(t,v).g,texture2D(t,v+ca).b); if(uWarp>.003){ vec3 w=vec3(0.); float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.23)))*43758.5); for(int i=0;i<12;i++){ float k=(float(i)+j)/12.; w+=texture2D(t,.5+q*(1.-uWarp*.55*k)).rgb; } c=mix(c,w/12.,min(1.,uWarp*3.)); } vec3 bl=texture2D(b,v).rgb; vec3 soft=texture2D(s,v).rgb; c=mix(c,soft,uBlur); c+=bl*uB+texture2D(r,v).rgb*uR; c*=uExp;
  c=agx(c); c=mat3(1.196879,-.0528969,-.0529716,-.0980209,1.151903,-.0980435,-.0990297,-.0989612,1.151074)*c; c=pow(max(c,0.),vec3(2.2)); c=pow(c,vec3(1.28))*1.34; c=max(vec3(0.),mix(vec3(dot(c,vec3(.25,.6,.15))),c,uSat));
  vec2 vq=q*vec2(mix(1.,uAsp,.35),1.); c*=1.-smoothstep(.18,.95,length(vq))*.55; c=pow(clamp(c,0.,1.),vec3(1./2.2)); float g=fract(sin(dot(gl_FragCoord.xy+fract(uT)*91.7,vec2(12.9898,78.233)))*43758.5453)-.5; c+=g*.022*(1.-c*.6); vec3 o=texture2D(f,v).rgb; gl_FragColor=vec4(mix(c,o,uFade),1.); }`, { t: { value: null }, b: { value: null }, r: { value: null }, s: { value: null }, f: { value: null }, uT: { value: 0 }, uB: { value: .16 }, uR: { value: .55 }, uExp: { value: 1.25 }, uBlur: { value: 0 }, uFade: { value: 0 }, uAsp: { value: 1 }, uWarp: { value: 0 }, uSat: { value: 1 }, px: { value: new THREE.Vector2() } });
  const run = (m, target) => { quad.material = m; renderer.setRenderTarget(target); renderer.render(qs, qc); };

  function resize(w = canvas.clientWidth, h = canvas.clientHeight, d = dpr) {
    dpr = d; const nw = Math.max(2, Math.round(w * d)), nh = Math.max(2, Math.round(h * d)); if (nw === W && nh === H) return; W = nw; H = nh; renderer.setSize(W, H, false);
    [main, ray, ...mips.flat()].forEach(x => x && x.dispose()); main = rt(W, H, { depthBuffer: true, samples }); mips = []; let a = W >> 1, b = H >> 1; for (let i = 0; i < 6; i++) { mips.push([rt(a, b), rt(a, b)]); a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); } ray = rt(W >> 2, H >> 2);
    camera.aspect = W / H; film.uniforms.uAsp.value = W / H; if (fade) { fade.dispose(); fade = null; } film.uniforms.uFade.value = 0;
  }
  const light = new THREE.Vector3();
  function render(t, { light: lp = null, blur = 0, exposure = 1.25, bloom = .16, rays: rk = .55, fx = null, warp = 0, sat = 1 } = {}) {
    camera.updateProjectionMatrix(); camera.updateMatrixWorld(); 
    if (fx) { const k = fxScale(), a = Math.max(2, W * k | 0), b = Math.max(2, H * k | 0); if (!fxT || fxT.width !== a || fxT.height !== b) { fxT && fxT.dispose(); fxT = rt(a, b); } run(fx, fxT); } else if (fxT) { fxT.dispose(); fxT = null; }
    renderer.setRenderTarget(main); renderer.setClearColor(0, 1); renderer.clear(); if (fx) { copy.uniforms.t.value = fxT.texture; run(copy, main); } renderer.render(scene, camera);
    bright.uniforms.t.value = main.texture; bright.uniforms.px.value.set(.5 / W, .5 / H); run(bright, mips[0][0]);
    for (let i = 1; i < 6; i++) { down.uniforms.t.value = mips[i - 1][0].texture; down.uniforms.px.value.set(1 / mips[i - 1][0].width, 1 / mips[i - 1][0].height); run(down, mips[i][0]); }
    let src = mips[5][0]; for (let i = 4; i >= 0; i--) { up.uniforms.t.value = src.texture; up.uniforms.b.value = mips[i][0].texture; up.uniforms.px.value.set(1 / src.width, 1 / src.height); run(up, mips[i][1]); src = mips[i][1]; }
    /* Strahlen nur, wenn die Lichtquelle vor der Kamera und nah am Bild steht: Dahinter gespiegelt ergäbe sie eine falsche Kante */ let nah = 0; if (lp) { light.copy(lp).applyMatrix4(camera.matrixWorldInverse); const vorn = light.z < 0; light.copy(lp).project(camera); nah = vorn ? Math.max(0, Math.min(1, 1.9 - Math.max(Math.abs(light.x), Math.abs(light.y)))) : 0; } if (nah > 0) { rays.uniforms.c.value.set(light.x * .5 + .5, light.y * .5 + .5); rays.uniforms.t.value = mips[2][0].texture; run(rays, ray); }
    const f = film.uniforms; f.t.value = main.texture; f.b.value = mips[0][1].texture; f.s.value = mips[2][0].texture; f.r.value = ray.texture; f.f.value = fade ? fade.texture : main.texture; f.uT.value = t; f.uB.value = bloom; f.uR.value = rk * nah; f.uExp.value = exposure; f.uBlur.value = blur; f.uWarp.value = warp; f.uSat.value = sat; run(film, null);
  }
  /** Speicher freigeben, solange die World Engine zeichnet */
  function free() { [main, ray, fxT, ...mips.flat()].forEach(x => x && x.dispose()); fxT = null; main = ray = null; mips = []; W = H = 0; }
  function own() { renderer.setRenderTarget(null); renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.autoClear = false; renderer.shadowMap.enabled = false; renderer.setPixelRatio(1); W = H = 0; resize(); }
  resize();
  return { strahlen, free, own, THREE, renderer, scene, camera, film, resize, render, get size() { return [W, H]; }, get dpr() { return dpr; }, dispose() { [main, ray, fade, fxT, ...mips.flat()].forEach(x => x && x.dispose()); renderer.dispose(); try { renderer.forceContextLoss(); } catch (e) {} } };
}
