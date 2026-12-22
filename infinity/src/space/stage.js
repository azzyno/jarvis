/* RAUM · eine einzige, durchgehende Szene. Schwarzes Wasser, Dunkelheit, Licht.
   HDR-Rechnung in Halbgenauigkeit → Spiegelung im Wasser → Lichthof in fünf Stufen → Lichtstrahlen → Filmentwicklung (Tonwert, Korn, Randabfall).
   Ein Grafikkontext für alles, auch für die Erde: borrow() leiht ihn der World Engine, ohne Schnitt. */
import * as THREE from '../../vendor/three.module.min.js';
import { NOISE } from './glsl.js';
export { THREE };

const QUAD = `varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }`;
const pass = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: QUAD, fragmentShader, uniforms, depthTest: false, depthWrite: false });
export const WATER = -1.12;

export function createStage({ canvas, dpr = 2, samples = 4, reflect = .5 }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance', stencil: false });
  renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.autoClear = false; renderer.setPixelRatio(1);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, 1, .02, 4000), mcam = new THREE.PerspectiveCamera(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), qs = new THREE.Scene(), qc = new THREE.Camera(); qs.add(quad); quad.frustumCulled = false; scene.matrixWorldAutoUpdate = true;
  const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...o });
  let W = 0, H = 0, main, mirror, mips = [], ray, fade = null, fxT = null;   /* fxT: halb aufgelöstes Ziel für Sehstrahl-Bilder (deep.js) */
  const wU = { uM: { value: null }, uT: { value: 0 }, uMat: { value: new THREE.Matrix4() }, uLv: { value: 0 }, uC: { value: new THREE.Vector3() }, uFade: { value: 1 } };
  /* Wasser: Spiegelung mit Fresnel, feine Dünung, Ringe unter JARVIS im Takt der Stimme */
  const water = new THREE.Mesh(new THREE.PlaneGeometry(240, 240).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: wU, vertexShader: `varying vec3 vP; varying vec4 vR; uniform mat4 uMat; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vR=uMat*w; gl_Position=projectionMatrix*viewMatrix*w; }`, fragmentShader: `
varying vec3 vP; varying vec4 vR; uniform sampler2D uM; uniform float uT,uLv,uFade; uniform vec3 uC;${NOISE}vec3 skyc(vec3 n,float t){ float y=abs(n.y); float hz=exp(-y*7.); float cl=.5+.5*gn(vec3(n.xz*2.4,t*.02)); float key=pow(max(0.,dot(n,normalize(vec3(-.5,.12,-1.)))),7.); return vec3(.0004,.0006,.0009)+vec3(.0026,.0042,.0062)*hz*cl+vec3(.0065,.0092,.0125)*key*exp(-y*3.4)*cl; }
float hgt(vec2 p){ float d=length(p-uC.xz); float n=gn(vec3(p*.9,uT*.16))*.55+gn(vec3(p*2.6+7.,uT*.26))*.2+gn(vec3(p*7.+3.,uT*.45))*.05; float ring=sin(d*17.-uT*5.2)*exp(-d*1.25)*(.05+uLv*.5); return n*.055+ring*.05; }
void main(){ vec3 V=cameraPosition-vP; float dist=length(V); V/=dist; float e=.012+.004*dist; float h=hgt(vP.xz); vec2 g=vec2(hgt(vP.xz+vec2(e,0.))-h,hgt(vP.xz+vec2(0.,e))-h)/e; g*=1./(1.+dist*.12); vec3 N=normalize(vec3(-g.x,1.,-g.y));
  vec2 uv=vR.xy/vR.w; float far=clamp(dist*.03,0.,1.); vec2 off=g*vec2(.13,.30)/(1.+dist*.10); float lod=.6+min(2.2,dist*.10); vec3 r=vec3(0.); float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.23)))*43758.5); for(int i=0;i<6;i++){ float k=(float(i)+j)/6.; vec2 o=vec2(sin(k*21.)*.006,(k-.5)*.050)*(.4+dist*.10); r+=min(textureLod(uM,uv+off*(.7+k*.6)+o,lod).rgb,vec3(6.)); } r/=6.;
  float F=.035+.965*pow(1.-max(0.,dot(N,V)),4.2); vec3 c=r*F*1.2+vec3(.0008,.0013,.0019)*(.5+N.x*2.); float fog=exp(-dist*.055); c=mix(skyc(vec3(-V.x,0.,-V.z),uT),c,fog); gl_FragColor=vec4(c*uFade,1.); }` })); water.position.y = WATER; water.renderOrder = -5; scene.add(water);
  /* Himmel: fast schwarz, am Horizont ein Hauch kaltes Licht */
  const dome = new THREE.Mesh(new THREE.SphereGeometry(180, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { uT: wU.uT, uFade: wU.uFade }, vertexShader: `varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }`, fragmentShader: `varying vec3 d; uniform float uT,uFade;${NOISE}vec3 skyc(vec3 n,float t){ float y=abs(n.y); float hz=exp(-y*7.); float cl=.5+.5*gn(vec3(n.xz*2.4,t*.02)); float key=pow(max(0.,dot(n,normalize(vec3(-.5,.12,-1.)))),7.); return vec3(.0004,.0006,.0009)+vec3(.0026,.0042,.0062)*hz*cl+vec3(.0065,.0092,.0125)*key*exp(-y*3.4)*cl; } void main(){ vec3 c=skyc(normalize(d),uT); gl_FragColor=vec4(c*uFade,1.); }` })); dome.renderOrder = -10; scene.add(dome);

  const bright = pass(`varying vec2 v; uniform sampler2D t; uniform vec2 px; void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec2 o=vec2(i==0||i==3?-1.:1.,i<2?-1.:1.)*px; vec3 s=min(texture2D(t,v+o).rgb,vec3(24.)); c+=s/(1.+max(s.r,max(s.g,s.b)))*.25; } float m=max(c.r,max(c.g,c.b)); c=c/max(1e-3,1.-m); gl_FragColor=vec4(c,1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() } });
  const down = pass(`varying vec2 v; uniform sampler2D t; uniform vec2 px; void main(){ vec3 c=texture2D(t,v).rgb*4.; c+=texture2D(t,v+px*vec2(-1,-1)).rgb+texture2D(t,v+px*vec2(1,-1)).rgb+texture2D(t,v+px*vec2(-1,1)).rgb+texture2D(t,v+px).rgb; gl_FragColor=vec4(c/8.,1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() } });
  const up = pass(`varying vec2 v; uniform sampler2D t,b; uniform vec2 px; uniform float k; void main(){ vec3 c=vec3(0.); for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){ float w=(x==0?2.:1.)*(y==0?2.:1.); c+=texture2D(t,v+vec2(x,y)*px).rgb*w; } gl_FragColor=vec4(texture2D(b,v).rgb+c/16.*k,1.); }`, { t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() }, k: { value: .85 } });
  const rays = pass(`varying vec2 v; uniform sampler2D t; uniform vec2 c; void main(){ vec2 d=(c-v)/22.*.62; vec2 p=v+d*(fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.23)))*43758.5)); vec3 s=vec3(0.); float w=1.; for(int i=0;i<22;i++){ s+=max(texture2D(t,p).rgb-.16,0.)*w; w*=.93; p+=d; } gl_FragColor=vec4(s/22.,1.); }`, { t: { value: null }, c: { value: new THREE.Vector2(.5, .5) } });
  const copy = pass(`varying vec2 v; uniform sampler2D t; void main(){ gl_FragColor=vec4(texture2D(t,v).rgb,1.); }`, { t: { value: null } }), strahlen = { max: 520000 }, fxScale = () => Math.min(.62, Math.sqrt(strahlen.max / Math.max(1, W * H)));   /* höchstens rund eine halbe Million Sehstrahlen */
  const film = pass(`varying vec2 v; uniform sampler2D t,b,r,f,s; uniform float uT,uB,uR,uExp,uBlur,uFade,uAsp,uWarp; uniform vec2 px;
vec3 agx(vec3 x){ x=mat3(.842479,.0423282,.0423757,.0784336,.878469,.0784336,.0792237,.0791661,.879143)*x; x=clamp((log2(max(x,1e-10))+12.47393)/16.5,0.,1.); vec3 a=x*x,b=a*a; return 15.5*b*a-40.14*b*x+31.96*b-6.868*a*x+.4298*a+.1191*x-.00232; }
void main(){ vec2 q=v-.5; float rr=dot(q,q); vec2 ca=q*rr*.010; vec3 c=vec3(texture2D(t,v-ca).r,texture2D(t,v).g,texture2D(t,v+ca).b); if(uWarp>.003){ vec3 w=vec3(0.); float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.23)))*43758.5); for(int i=0;i<12;i++){ float k=(float(i)+j)/12.; w+=texture2D(t,.5+q*(1.-uWarp*.55*k)).rgb; } c=mix(c,w/12.,min(1.,uWarp*3.)); } vec3 bl=texture2D(b,v).rgb; vec3 soft=texture2D(s,v).rgb; c=mix(c,soft,uBlur); c+=bl*uB+texture2D(r,v).rgb*uR; c*=uExp;
  c=agx(c); c=mat3(1.196879,-.0528969,-.0529716,-.0980209,1.151903,-.0980435,-.0990297,-.0989612,1.151074)*c; c=pow(max(c,0.),vec3(2.2)); c=pow(c,vec3(1.28))*1.34;
  vec2 vq=q*vec2(mix(1.,uAsp,.35),1.); c*=1.-smoothstep(.18,.95,length(vq))*.55; c=pow(clamp(c,0.,1.),vec3(1./2.2)); float g=fract(sin(dot(gl_FragCoord.xy+fract(uT)*91.7,vec2(12.9898,78.233)))*43758.5453)-.5; c+=g*.022*(1.-c*.6); vec3 o=texture2D(f,v).rgb; gl_FragColor=vec4(mix(c,o,uFade),1.); }`, { t: { value: null }, b: { value: null }, r: { value: null }, s: { value: null }, f: { value: null }, uT: { value: 0 }, uB: { value: .16 }, uR: { value: .55 }, uExp: { value: 1.25 }, uBlur: { value: 0 }, uFade: { value: 0 }, uAsp: { value: 1 }, uWarp: { value: 0 }, px: { value: new THREE.Vector2() } });
  const run = (m, target) => { quad.material = m; renderer.setRenderTarget(target); renderer.render(qs, qc); };

  function resize(w = canvas.clientWidth, h = canvas.clientHeight, d = dpr) {
    dpr = d; const nw = Math.max(2, Math.round(w * d)), nh = Math.max(2, Math.round(h * d)); if (nw === W && nh === H) return; W = nw; H = nh; renderer.setSize(W, H, false);
    [main, mirror, ray, ...mips.flat()].forEach(x => x && x.dispose()); main = rt(W, H, { depthBuffer: true, samples }); mirror = rt(Math.max(2, W * reflect | 0), Math.max(2, H * reflect | 0), { depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); mips = []; let a = W >> 1, b = H >> 1; for (let i = 0; i < 6; i++) { mips.push([rt(a, b), rt(a, b)]); a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); } ray = rt(W >> 2, H >> 2);
    camera.aspect = W / H; film.uniforms.uAsp.value = W / H; if (fade) { fade.dispose(); fade = null; } film.uniforms.uFade.value = 0;
  }
  const bias = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1), light = new THREE.Vector3(), dirv = new THREE.Vector3();
  function render(t, { light: lp = null, blur = 0, exposure = 1.25, bloom = .16, rays: rk = .55, level = 0, fx = null, warp = 0 } = {}) {
    camera.updateProjectionMatrix(); camera.updateMatrixWorld(); wU.uT.value = t; wU.uLv.value = level; dome.position.copy(camera.position);
    if (water.visible) { /* Kamera an der Wasserlinie spiegeln */
      mcam.copy(camera, false); mcam.position.set(camera.position.x, 2 * WATER - camera.position.y, camera.position.z); camera.getWorldDirection(dirv); mcam.up.set(-camera.up.x, camera.up.y, -camera.up.z).multiplyScalar(1); mcam.lookAt(mcam.position.x + dirv.x, mcam.position.y - dirv.y, mcam.position.z + dirv.z); mcam.updateMatrixWorld(); mcam.projectionMatrix.copy(camera.projectionMatrix);
      /* Bild ist seitenrichtig: x wird in der Projektion gespiegelt berücksichtigt */
      water.visible = false; const dy = dome.position.y; dome.position.copy(mcam.position); renderer.setRenderTarget(mirror); renderer.setClearColor(0, 1); renderer.clear(); renderer.render(scene, mcam); dome.position.y = dy; dome.position.copy(camera.position); water.visible = true; wU.uM.value = mirror.texture; wU.uMat.value.copy(bias).multiply(mcam.projectionMatrix).multiply(mcam.matrixWorldInverse); }
    if (fx) { const k = fxScale(), a = Math.max(2, W * k | 0), b = Math.max(2, H * k | 0); if (!fxT || fxT.width !== a || fxT.height !== b) { fxT && fxT.dispose(); fxT = rt(a, b); } run(fx, fxT); } else if (fxT) { fxT.dispose(); fxT = null; }
    renderer.setRenderTarget(main); renderer.setClearColor(0, 1); renderer.clear(); if (fx) { copy.uniforms.t.value = fxT.texture; run(copy, main); } renderer.render(scene, camera);
    bright.uniforms.t.value = main.texture; bright.uniforms.px.value.set(.5 / W, .5 / H); run(bright, mips[0][0]);
    for (let i = 1; i < 6; i++) { down.uniforms.t.value = mips[i - 1][0].texture; down.uniforms.px.value.set(1 / mips[i - 1][0].width, 1 / mips[i - 1][0].height); run(down, mips[i][0]); }
    let src = mips[5][0]; for (let i = 4; i >= 0; i--) { up.uniforms.t.value = src.texture; up.uniforms.b.value = mips[i][0].texture; up.uniforms.px.value.set(1 / src.width, 1 / src.height); run(up, mips[i][1]); src = mips[i][1]; }
    if (lp) { light.copy(lp).project(camera); rays.uniforms.c.value.set(light.x * .5 + .5, light.y * .5 + .5); rays.uniforms.t.value = mips[2][0].texture; run(rays, ray); }
    const f = film.uniforms; f.t.value = main.texture; f.b.value = mips[0][1].texture; f.s.value = mips[2][0].texture; f.r.value = ray.texture; f.f.value = fade ? fade.texture : main.texture; f.uT.value = t; f.uB.value = bloom; f.uR.value = lp ? rk : 0; f.uExp.value = exposure; f.uBlur.value = blur; f.uWarp.value = warp; run(film, null);
  }
  /** Speicher freigeben, solange die World Engine zeichnet */
  function free() { [main, mirror, ray, fxT, ...mips.flat()].forEach(x => x && x.dispose()); fxT = null; main = mirror = ray = null; mips = []; W = H = 0; }
  function own() { renderer.setRenderTarget(null); renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.autoClear = false; renderer.shadowMap.enabled = false; renderer.setPixelRatio(1); W = H = 0; resize(); }
  resize();
  return { strahlen, free, own, THREE, renderer, scene, camera, water, dome, wU, film, resize, render, get size() { return [W, H]; }, get dpr() { return dpr; }, dispose() { [main, mirror, ray, fade, fxT, ...mips.flat()].forEach(x => x && x.dispose()); renderer.dispose(); try { renderer.forceContextLoss(); } catch (e) {} } };
}
