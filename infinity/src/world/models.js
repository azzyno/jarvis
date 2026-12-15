/* WORLD ENGINE · Fahrzeug- und Personenmodelle (prozedural, keine fremden Assets)
   Fahrzeuge: Karosserie als Loft aus Querschnitten (Motorhaube, Frontscheibe, Dach, Heck), Fensterband, Leuchten, Zierleisten,
   Räder mit Felge und Reifen. Teile über das Attribut aPart: 0 Lack, 1 Glas, 2 Kunststoff, 3 Scheinwerfer, 4 Rücklicht, 5 Felge, 6 Reifen.
   Personen: natürliche Proportionen (≈ 7,5 Kopfhöhen), Gelenke über aBone, Gehbewegung im Vertex-Shader. */
import * as THREE from '../../vendor/three.module.min.js';

/* Fahrzeuge mit realen Abmessungen (Kompaktwagen, Limousine, SUV, Lieferwagen, Lastwagen, Gelenk-/Standardbus, Tram).
   Karosserie als glatter Loft aus Querschnitten; Fenster, Säulen, Leuchten, Radhäuser und Kühlergrill entstehen im Shader
   aus der Lage am Fahrzeug – dadurch scharfe Kanten ohne zusätzliche Geometrie. Seitenlinie über Stützpunkte [u, Höhe]. */
const TYPES = {
  kompakt:     { L: 4.28, W: 1.79, H: 1.46, wb: 2.63, fo: .88, R: .32, belt: .96, top: [[0, .98], [.025, 1.16], [.07, 1.36], [.16, 1.46], [.50, 1.45], [.64, 1.16], [.70, 1.02], [.96, .90], [1, .74]], pillars: [.17, .46] },
  limousine:   { L: 4.69, W: 1.83, H: 1.47, wb: 2.69, fo: .93, R: .32, belt: .95, top: [[0, .94], [.04, 1.0], [.12, 1.06], [.24, 1.44], [.30, 1.47], [.53, 1.46], [.66, 1.14], [.71, 1.02], [.96, .90], [1, .72]], pillars: [.27, .47] },
  suv:         { L: 4.51, W: 1.86, H: 1.66, wb: 2.68, fo: .90, R: .36, belt: 1.08, top: [[0, 1.12], [.02, 1.30], [.06, 1.58], [.14, 1.66], [.52, 1.65], [.66, 1.30], [.71, 1.15], [.96, 1.02], [1, .86]], pillars: [.15, .45] },
  lieferwagen: { L: 5.93, W: 2.02, H: 2.36, wb: 3.66, fo: .98, R: .37, belt: 1.12, top: [[0, 2.28], [.01, 2.34], [.80, 2.36], [.86, 2.10], [.90, 1.40], [.97, 1.10], [1, .90]], pillars: [], cargo: .80 },
  lastwagen:   { L: 8.60, W: 2.50, H: 3.50, wb: 5.0, fo: 1.3, R: .50, belt: 1.75, top: [[0, 3.45], [.01, 3.50], [.78, 3.50], [.79, 2.95], [.83, 2.95], [.985, 2.85], [1, 2.6]], pillars: [], cargo: .79, cab: .79 },
  bus:         { L: 12.0, W: 2.55, H: 3.10, wb: 5.9, fo: 2.7, R: .50, belt: 1.12, top: [[0, 2.95], [.012, 3.08], [.04, 3.10], [.97, 3.10], [.995, 2.95], [1, 2.7]], pillars: [.12, .24, .36, .5, .64, .78, .9], bus: true },
  tram:        { L: 31.0, W: 2.30, H: 3.40, wb: 20, fo: 3, R: .34, belt: 1.12, top: [[0, 3.0], [.01, 3.3], [.02, 3.4], [.98, 3.4], [.99, 3.3], [1, 3.0]], pillars: [.07, .14, .2, .27, .34, .41, .47, .53, .6, .66, .73, .8, .86, .93], bus: true, tram: true },
};
export const VEHICLE_TYPES = TYPES;
const lerpPts = (pts, u) => { if (u <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (u <= pts[i][0]) { const [a, va] = pts[i - 1], [b, vb] = pts[i], k = (u - a) / (b - a), s = k * k * (3 - 2 * k); return va + (vb - va) * (.5 * k + .5 * s); } return pts[pts.length - 1][1]; };

export function vehicleGeometry(kind) {
  const T = TYPES[kind], L = T.L, W = T.W, NX = T.bus ? 40 : 56, RING = 22;
  const pos = [], idx = [], top = [], belt = [], part = [];
  const clear = T.bus || T.cab ? .32 : kind === 'suv' ? .2 : .15;
  const st = [];
  for (let i = 0; i <= NX; i++) {
    const u = i / NX, t = lerpPts(T.top, u), endR = Math.min(u, 1 - u);
    const nose = T.bus ? Math.min(1, endR / .006) : Math.min(1, endR / .025);
    const bot = clear + (T.bus ? 0 : Math.max(0, .06 - endR) * 3.2);
    const hw = W / 2 * (T.bus ? .985 + .015 * nose : .9 + .1 * Math.sqrt(nose));
    st.push({ u, t, bot, hw });
  }
  for (const { u, t, bot, hw } of st) {
    const x = (u - .5) * L, bl = Math.min(T.belt, t - .05), rw = T.bus || T.cab || T.cargo ? hw * .97 : hw * .76;
    /* Querschnitt als Kurve: Boden → Flanke (leicht ausgestellt) → Schulter → Dachrand → Dachmitte */
    const half = [];
    for (let k = 0; k <= RING; k++) {
      const a = k / RING; let y, z;
      if (a < .08) { const q = a / .08; y = bot; z = hw * .88 * q; }
      else if (a < .16) { const q = (a - .08) / .08, ang = q * Math.PI / 2; y = bot + .1 * (1 - Math.cos(ang)); z = hw * .88 + hw * .12 * Math.sin(ang); }
      else if (a < .55) { const q = (a - .16) / .39; y = bot + .1 + (bl - bot - .1) * q; z = hw * (1 - .02 * Math.pow(2 * q - 1, 2)); }
      else if (a < .82) { const q = (a - .55) / .27; y = bl + (t - bl - .05) * q; z = hw + (rw - hw) * Math.pow(q, 1.15); }
      else { const q = (a - .82) / .18, ang = q * Math.PI / 2; y = t - .05 + .05 * Math.sin(ang); z = rw * Math.cos(ang); }
      half.push([y, z]);
    }
    const ringPts = [...half.map(([y, z]) => [y, -z]).reverse(), ...half.slice(1).map(([y, z]) => [y, z])];
    ringPts.forEach(([y, z]) => { pos.push(x, y, z); top.push(t); belt.push(bl); part.push(0); });
  }
  const M = 2 * RING + 1;
  for (let i = 0; i < NX; i++) for (let j = 0; j < M - 1; j++) { const a = i * M + j, b = a + 1, c = a + M, d = c + 1; idx.push(a, c, b, b, c, d); }
  /* Stirnseiten: Fächer aus der Mitte (Querschnitt ist konvex) */
  for (const [i, flip] of [[0, false], [NX, true]]) {
    const c0 = pos.length / 3; let cy = 0; for (let j = 0; j < M; j++) cy += pos[(i * M + j) * 3 + 1]; pos.push((i / NX - .5) * L, cy / M, 0); top.push(st[i].t); belt.push(T.belt); part.push(0);
    for (let j = 0; j < M - 1; j++) { const a = i * M + j, b = a + 1; flip ? idx.push(c0, b, a) : idx.push(c0, a, b); }
  }
  let g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aTop', new THREE.Float32BufferAttribute(top, 1)); g.setAttribute('aBelt', new THREE.Float32BufferAttribute(belt, 1)); g.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1));
  g.setIndex(idx); g.computeVertexNormals(); g = g.toNonIndexed();
  /* Räder: Reifen, Felge mit Speichenbild (im Shader), leicht nach aussen – bündig mit der Karosserie */
  const axles = T.tram ? [.1, .3, .7, .9] : T.cab ? [(T.fo) / L, (T.fo + T.wb) / L, (T.fo + T.wb + 1.35) / L].map(a => 1 - a) : [1 - T.fo / L, 1 - (T.fo + T.wb) / L];
  const wheels = [];
  for (const a of axles) for (const s of [-1, 1]) wheels.push(wheel(T.R, T.bus ? .3 : .22, (a - .5) * L, s * (W / 2 - (T.bus ? .17 : .12))));
  return merge([g, ...wheels], ['position', 'normal', 'aTop', 'aBelt', 'aPart']);
}
function wheel(r, w, x, z) {
  const tyre = new THREE.CylinderGeometry(r, r, w, 22, 1, true); tyre.rotateX(Math.PI / 2); tyre.translate(x, r, z);
  const rim = new THREE.CircleGeometry(r * .7, 22); if (z > 0) rim.rotateY(0); else rim.rotateY(Math.PI); rim.translate(x, r, z + Math.sign(z) * w * .45);
  const side = new THREE.RingGeometry(r * .7, r, 22); if (z < 0) side.rotateY(Math.PI); side.translate(x, r, z + Math.sign(z) * w * .5);
  const parts = [[tyre, 6], [rim, 5], [side, 6]].map(([g, p]) => { const n = g.toNonIndexed(), c = n.attributes.position.count;
    n.setAttribute('aPart', new THREE.Float32BufferAttribute(new Array(c).fill(p), 1)); n.setAttribute('aTop', new THREE.Float32BufferAttribute(new Array(c).fill(x), 1)); n.setAttribute('aBelt', new THREE.Float32BufferAttribute(new Array(c).fill(r), 1)); return n; });
  return merge(parts, ['position', 'normal', 'aTop', 'aBelt', 'aPart']);
}
function merge(list, keys) {
  const out = new THREE.BufferGeometry();
  keys.forEach(k => { const sz = list[0].attributes[k].itemSize, n = list.reduce((s, g) => s + g.attributes[k].array.length, 0), a = new Float32Array(n); let o = 0; list.forEach(g => { a.set(g.attributes[k].array, o); o += g.attributes[k].array.length; }); out.setAttribute(k, new THREE.BufferAttribute(a, sz)); });
  return out;
}

/** Fahrzeugmaterial: Metalllack mit Klarlack-Glanz, getöntes Glas mit Spiegelung, Säulen, Leuchten (nachts, beim Bremsen), Radhäuser */
export function vehicleMaterial(U, kind) {
  const T = TYPES[kind] || TYPES.kompakt;
  const m = new THREE.MeshStandardMaterial({ roughness: .3, metalness: .5 });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uNight: U.night, uWet: U.wet, uAnalysis: U.analysis });
    const pil = (T.pillars || []).map(p => `abs(u - ${p.toFixed(3)}) < ${(T.bus ? .006 : .018).toFixed(3)}`).join(' || ') || 'false';
    const axl = T.tram ? [.1, .3, .7, .9] : T.cab ? [] : [1 - T.fo / T.L, 1 - (T.fo + T.wb) / T.L];
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aPart, aTop, aBelt, aBrake; varying float vPart, vTop, vBelt, vBrake; varying vec3 vObj; varying vec3 vObjN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPart = aPart; vTop = aTop; vBelt = aBelt; vBrake = aBrake; vObj = position; vObjN = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform float uNight, uWet, uAnalysis; varying float vPart, vTop, vBelt, vBrake; varying vec3 vObj; varying vec3 vObjN;
      float part(){
        float P = floor(vPart + .5); if (P > .5) return P;
        float L = ${T.L.toFixed(2)}, W = ${T.W.toFixed(2)}, u = vObj.x / L + .5, y = vObj.y, az = abs(vObj.z);
        float front = step(.985, u) * step(.7, vObjN.x), rear = step(u, .015) * step(vObjN.x, -.7);
        /* Leuchten vorne/hinten */
        ${T.bus ? `if (front > .5 && y > .45 && y < .75 && az > W * .3) return 3.; if (rear > .5 && y > .5 && y < 1.1 && az > W * .36) return 4.;
                   if (front > .5 && y > 1.15 && y < vTop - .25) return 1.;` :
                  `if (front > .5 && y > vBelt - .32 && y < vBelt - .08 && az > W * .27 && az < W * .47) return 3.;
                   if (rear > .5 && y > vBelt - .2 && y < vBelt + .02 && az > W * .3) return 4.;
                   if (front > .5 && y > .32 && y < vBelt - .36 && az < W * .3) return 7.;`}
        /* Fensterband, Säulen, Dach */
        ${T.bus || T.cargo ? '' : 'if (rear > .5 && y > vBelt + .1 && y < vTop - .1 && az < W * .4) return 1.;'}
        if (y > vBelt + .03 && y < vTop - .07 && front < .5 && rear < .5) { if (${pil}) return 2.; ${T.cargo ? `if (u < ${T.cargo.toFixed(2)} && abs(vObjN.z) > .5) return 0.;` : ''} return 1.; }
        if (y < .3 && abs(vObjN.y) < .6) return 2.;
        ${axl.map(a => `if (abs(vObjN.z) > .6 && length(vec2(vObj.x - ${((a - .5) * T.L).toFixed(3)}, y - ${T.R.toFixed(2)})) < ${(T.R + .07).toFixed(2)}) return 8.;`).join('\n')}
        return 0.;
      }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float P = part();
        if (P == 1.) diffuseColor.rgb = vec3(.025, .03, .035);
        else if (P == 2.) diffuseColor.rgb = vec3(.035);
        else if (P == 3.) diffuseColor.rgb = vec3(.75, .78, .8);
        else if (P == 4.) diffuseColor.rgb = vec3(.35, .02, .02);
        else if (P == 5.) { float rr = length(vObj.xy - vec2(vTop, vBelt)) / vBelt, an = atan(vObj.y - vBelt, vObj.x - vTop); float sp = step(.55, abs(sin(an * 2.5))) * step(.25, rr) * step(rr, .62); diffuseColor.rgb = mix(vec3(.62, .63, .65), vec3(.06), sp + step(.66, rr) * .5); }
        else if (P == 6.) diffuseColor.rgb = vec3(.03);
        else if (P == 7.) diffuseColor.rgb = vec3(.03) + step(.5, fract(vObj.y * 22.)) * .02;
        else if (P == 8.) diffuseColor.rgb = vec3(.012);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.2, .8, 1.), uAnalysis * .6);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = P == 0. ? .18 : P == 1. ? .02 : P == 6. ? .92 : P == 5. ? .25 : P == 8. ? 1. : .4;
        roughnessFactor *= 1. - uWet * .3;`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        metalnessFactor = P == 0. ? .55 : P == 5. ? .9 : P == 1. ? .6 : 0.;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (P == 3.) totalEmissiveRadiance += vec3(1., .96, .88) * (.08 + uNight * 4.);
        if (P == 4.) totalEmissiveRadiance += vec3(1., .04, .02) * (uNight * 1.8 + vBrake * 2.6);
        ${T.bus ? 'if (P == 1.) totalEmissiveRadiance += vec3(1., .92, .78) * uNight * .35;' : ''}`);
  };
  return m;
}

/* ---------- Personen ---------- */
/** Körper aus Teilen, Höhe 1 = Körpergrösse; aBone: 0 Rumpf/Kopf, 1 linkes Bein, 2 rechtes Bein, 3 linker Arm, 4 rechter Arm; aZone: 0 Haut, 1 Oberteil, 2 Hose, 3 Schuhe, 4 Haar */
export function personGeometry() {
  const parts = [];
  const add = (geo, bone, zone, pivot) => { const g = geo.index ? geo.toNonIndexed() : geo, n = g.attributes.position.count;
    g.setAttribute('aBone', new THREE.Float32BufferAttribute(new Array(n).fill(bone), 1)); g.setAttribute('aZone', new THREE.Float32BufferAttribute(new Array(n).fill(zone), 1));
    g.setAttribute('aPivot', new THREE.Float32BufferAttribute(new Array(n).fill(pivot), 1)); parts.push(g); };
  /* Röhre aus elliptischen Querschnitten [x, y, z, halbe Breite, halbe Tiefe] – ergibt weiche, natürliche Körperformen */
  const tube = (sec, seg = 12, capEnds = true) => {
    const pos = [], idx = [];
    sec.forEach(([x, y, z, rx, rz]) => { for (let k = 0; k < seg; k++) { const a = k / seg * Math.PI * 2; pos.push(x + Math.cos(a) * rx, y, z + Math.sin(a) * rz); } });
    for (let i = 0; i < sec.length - 1; i++) for (let k = 0; k < seg; k++) { const a = i * seg + k, b = i * seg + (k + 1) % seg, c = a + seg, d = b + seg; idx.push(a, c, b, b, c, d); }
    if (capEnds) for (const [i, up] of [[0, false], [sec.length - 1, true]]) { const c0 = pos.length / 3; pos.push(sec[i][0], sec[i][1], sec[i][2]); for (let k = 0; k < seg; k++) { const a = i * seg + k, b = i * seg + (k + 1) % seg; up ? idx.push(c0, b, a) : idx.push(c0, a, b); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  };
  /* Rumpf: Schritt → Hüfte → Taille → Brust → Schultern → Hals */
  add(tube([[0, .47, 0, .07, .05], [0, .51, 0, .1, .075], [0, .56, 0, .098, .07], [0, .62, .002, .086, .062], [0, .69, .006, .098, .07], [0, .75, .004, .108, .068], [0, .79, 0, .118, .06], [0, .815, 0, .1, .052], [0, .835, 0, .045, .04], [0, .865, .006, .026, .028]], 14), 0, 1, 0);
  /* Kopf: Schädel mit Kinn; Haar entsteht im Shader auf der Kopfoberfläche */
  add(tube([[0, .86, .012, .022, .024], [0, .875, .014, .036, .042], [0, .9, .012, .047, .056], [0, .93, .006, .05, .06], [0, .955, .002, .046, .056], [0, .975, -.002, .034, .042], [0, .988, -.004, .014, .018]], 14), 0, 5, 0);
  for (const s of [-1, 1]) {
    const b = s < 0 ? 1 : 2, a = s < 0 ? 3 : 4, x = s * .055;
    /* Bein: Oberschenkel → Knie → Wade → Knöchel */
    add(tube([[x, .5, 0, .062, .066], [x, .42, .002, .056, .058], [x * 1.02, .34, .004, .046, .048], [x * 1.04, .27, .006, .038, .04], [x * 1.04, .2, -.004, .042, .045], [x * 1.04, .12, -.002, .034, .036], [x * 1.04, .06, 0, .026, .028]], 10), b, 2, .5);
    add(tube([[x * 1.04, .005, -.03, .03, .03], [x * 1.04, .03, -.03, .034, .036], [x * 1.04, .05, 0, .032, .05], [x * 1.04, .03, .06, .03, .035], [x * 1.04, .005, .075, .026, .02]].map(([px, py, pz, rx, rz]) => [px, py, pz, rx, rz]), 8), b, 3, .5);
    /* Arm: Schulter → Ellbogen → Handgelenk, leicht vom Körper abstehend */
    add(tube([[s * .13, .79, 0, .042, .044], [s * .145, .72, .002, .036, .038], [s * .152, .64, .004, .03, .032], [s * .155, .6, .01, .028, .03], [s * .158, .53, .02, .025, .026], [s * .16, .48, .024, .021, .019]], 10), a, 1, .8);
    add(tube([[s * .16, .48, .024, .02, .012], [s * .162, .45, .026, .024, .014], [s * .162, .42, .026, .018, .012]], 8), a, 0, .8);
  }
  const out = new THREE.BufferGeometry();
  ['position', 'normal', 'aBone', 'aZone', 'aPivot'].forEach(k => { const n = parts.reduce((s, g) => s + g.attributes[k].array.length, 0), arr = new Float32Array(n); let o = 0; parts.forEach(g => { arr.set(g.attributes[k].array, o); o += g.attributes[k].array.length; }); out.setAttribute(k, new THREE.BufferAttribute(arr, k === 'position' || k === 'normal' ? 3 : 1)); });
  return out;
}
/** Gehzyklus im Vertex-Shader: Beine pendeln um die Hüfte, Arme gegengleich, leichtes Wippen; Phase und Tempo je Instanz */
export function personMaterial(U) {
  const m = new THREE.MeshStandardMaterial({ roughness: .85 });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uTime: U.time, uAnalysis: U.analysis });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      uniform float uTime; attribute float aBone, aZone, aPivot; attribute vec4 aLook; attribute vec2 aWalk; varying float vZone; varying vec4 vLook; varying vec3 vObjP;
      mat3 rotX(float a){ float c = cos(a), s = sin(a); return mat3(1., 0., 0., 0., c, s, 0., -s, c); }`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      float ph = uTime * aWalk.x * 5.4 + aWalk.y * 6.283, sw = sin(ph) * .45 * step(.05, aWalk.x);
      float ang = aBone == 1. ? sw : aBone == 2. ? -sw : aBone == 3. ? -sw * .8 : aBone == 4. ? sw * .8 : 0.;
      objectNormal = rotX(ang) * objectNormal;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 pv = vec3(0., aPivot, 0.);
      if (aBone > .5) { transformed = rotX(ang) * (transformed - pv) + pv;
        if (aBone < 2.5) { float knee = max(0., -sin(ph + (aBone == 1. ? 0. : 3.1416))) * .5 * step(.05, aWalk.x); if (transformed.y < .28) transformed.z -= (.28 - transformed.y) * knee; } }
      transformed.y += abs(cos(ph)) * .012 * step(.05, aWalk.x);
      vZone = aZone; vLook = aLook; vObjP = position;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uAnalysis; varying float vZone; varying vec4 vLook; varying vec3 vObjP;')
      .replace('#include <color_fragment>', `#include <color_fragment>
      float Z = floor(vZone + .5);
      vec3 skin = mix(vec3(.86, .62, .5), vec3(.36, .22, .15), vLook.w);
      vec3 top = vec3(fract(vLook.x * 7.1), fract(vLook.x * 3.3 + .2), fract(vLook.x * 5.7 + .4)) * .55 + .06;
      top = mix(top, vec3(.12, .12, .14), step(.55, fract(vLook.x * 11.)));          /* Winter: viele dunkle Mäntel */
      vec3 pants = mix(vec3(.08, .1, .16), vec3(.28, .25, .22), vLook.y);
      vec3 hairC = mix(vec3(.05, .04, .03), vec3(.55, .42, .25), vLook.z);
      vec3 c = Z == 0. ? skin : Z == 1. ? top : Z == 2. ? pants : Z == 3. ? vec3(.05) : hairC;
      if (Z == 5.) { float longH = step(.7, vLook.z); float hair = step(.935, vObjP.y) + step(vObjP.z, -.012) * step(.885 - longH * .06, vObjP.y); float cap = step(.82, fract(vLook.x * 5.3)) * step(.94, vObjP.y);
        c = mix(skin, hairC, clamp(hair, 0., 1.)); c = mix(c, top * .6, cap); }
      if (Z == 2. && step(.62, fract(vLook.x * 3.7)) > .5 && vObjP.y > .36) c = top;     /* langer Mantel */
      diffuseColor.rgb = c;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.3, .85, 1.), uAnalysis * .6);`);
  };
  return m;
}
