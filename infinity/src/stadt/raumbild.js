/* RAUMBILD · ein echtes Foto, in das man hineingehen kann. Zwei Netze aus dem Bild selbst, gezeichnet vom einen Grafikkontext des Raums.
   Ehrliche Grenze: Es ist ein Foto mit geschätzter Tiefe, keine vermessene Stadt. Der Schritt zur Seite endet, bevor Verdecktes erfunden aussähe. */
import { THREE } from '../space/stage.js';
const VS = `varying vec2 v; uniform sampler2D uT; uniform vec2 uTan; uniform float uFern,uAuf,uHin; void main(){ v=uv; vec4 t=texture2D(uT,uv); float d=(t.r*65280.+t.g*255.)/65535.; float z=1./(uFern+(1.-uFern)*d); z=mix(1./(uFern+(1.-uFern)*.35),z,uAuf); z*=1.+uHin; gl_Position=projectionMatrix*viewMatrix*vec4((uv.x*2.-1.)*uTan.x*z,(uv.y*2.-1.)*uTan.y*z,-z,1.); }`;
const FV = `varying vec2 v; uniform sampler2D uB; uniform float uHell; uniform vec2 uGr; void main(){ vec2 a=dFdx(v)*uGr,b=dFdy(v)*uGr; float zug=min(length(a),length(b)); if(zug<.34) discard; gl_FragColor=vec4(texture2D(uB,vec2(v.x,1.-v.y)).rgb*uHell,1.); }`;
const FH = `varying vec2 v; uniform sampler2D uB,uT; uniform float uHell; void main(){ if(texture2D(uT,v).b<.5) discard; gl_FragColor=vec4(texture2D(uB,v).rgb*uHell,1.); }`;
export const FERN = 1 / 14;
/** Wie weit darf er zur Seite? Viele Lücken: weniger. Rein, geprüft */
export const spiel = loecher => Math.max(.03, Math.min(.085, .1 - loecher * .22));
export function raumbild(renderer) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, 1, .05, 60), geo = new Map(); let A = null, alt = null, weg = false; const blick = { x: 0, y: 0, z: 0 }, will = { x: 0, y: 0, z: 0 };
  const tex = (q, w, h, fein) => { const t = w ? new THREE.DataTexture(q, w, h, THREE.RGBAFormat) : new THREE.Texture(q); t.flipY = !w; t.minFilter = t.magFilter = fein ? THREE.LinearFilter : THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; return t; };
  const netz = (w, h) => { const k = Math.min(1, 300 / Math.min(w, h)), a = Math.round(w * k), b = Math.round(h * k), n = a + 'x' + b; if (!geo.has(n)) geo.set(n, new THREE.PlaneGeometry(1, 1, a, b)); return geo.get(n); };
  function setze(bild, L) { const s = bild.width / bild.height, tan = Math.tan(28 * Math.PI / 180), T = s > 1 ? [tan * s / Math.max(1, s * .82), tan / Math.max(1, s * .82)] : [tan * s, tan]; /* Zeilen der Daten laufen von oben, die des Netzes von unten */ const dreh = q => { const z = L.w * 4, o = new Uint8Array(q.length); for (let y = 0; y < L.h; y++) o.set(q.subarray(y * z, y * z + z), (L.h - 1 - y) * z); return o; };
    const tB = tex(bild, 0, 0, true), tT = tex(dreh(L.tiefe), L.w, L.h), tH = tex(dreh(L.hinten), L.w, L.h), tF = tex(dreh(L.farbe), L.w, L.h, true), u = { uTan: { value: new THREE.Vector2(...T) }, uFern: { value: FERN }, uAuf: { value: 0 }, uHell: { value: 1 } };
    const m = (fs, x) => { const q = new THREE.Mesh(netz(L.w, L.h), new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: { ...u, ...x }, side: THREE.DoubleSide })); q.frustumCulled = false; return q; }, gr = new THREE.Vector2(), vorn = m(FV, { uB: { value: tB }, uT: { value: tT }, uHin: { value: 0 }, uGr: { value: gr } }), hint = m(FH, { uB: { value: tF }, uT: { value: tH }, uHin: { value: .004 } });
    if (alt) frei(alt); alt = A; A = { u, vorn, hint, gr, T, tex: [tB, tT, tH, tF], seite: spiel(L.loecher), t: 0, s }; scene.add(vorn, hint); if (alt) { scene.remove(alt.vorn, alt.hint); frei(alt); alt = null; } }
  const frei = a => { a.tex.forEach(t => t.dispose()); a.vorn.material.dispose(); a.hint.material.dispose(); };
  function male(dt, w, h) { if (!A || weg) return; A.t += dt; A.u.uAuf.value = 1 - Math.pow(1 - Math.min(1, A.t / 1.6), 3); for (const k of ['x', 'y', 'z']) blick[k] += (will[k] - blick[k]) * Math.min(1, dt * 4.5);
    const S = w / h, fit = Math.min(A.T[1], A.T[0] / S) * .93, m = A.seite; cam.fov = 2 * Math.atan(fit) * 180 / Math.PI; cam.aspect = S; cam.updateProjectionMatrix(); const x = blick.x * m, y = blick.y * m * .6, z = -blick.z * .30; cam.position.set(x, y, z); cam.lookAt(x * .12, y * .12, -3.2); cam.updateMatrixWorld(); A.gr.set(w / (2 * fit * S) * 2 * A.T[0], h / (2 * fit) * 2 * A.T[1]);
    renderer.setRenderTarget(null); renderer.setClearColor(0, 1); renderer.clear(); renderer.render(scene, cam); }
  return { setze, male, will, blick, get da() { return !!A; }, get seite() { return A ? A.seite : 0; }, zu() { weg = true; if (A) { scene.remove(A.vorn, A.hint); frei(A); } geo.forEach(g => g.dispose()); A = null; } };
}
