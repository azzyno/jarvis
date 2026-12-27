/* FEINE ERDE. Bei Tag das Satellitenfoto von heute oder gestern (world/tagesfoto.js), darunter und als Rückfall Karten der Jahreszeit (NASA Blue Marble), Relief aus echten Höhen, bei Nacht die Stadtlichter (NASA Black Marble).
   Europa rund 3 Kilometer je Bildpunkt, die Alpen 700 Meter. Weiche Ränder zur Weltkarte. Geladen erst nach der Weltkarte. */
import * as THREE from '../../vendor/three.module.min.js';
import { tagesfoto, lichtgrenze } from '../world/tagesfoto.js';
import { sunPosition } from '../world/geo.js';
export const KARTEN_GLSL = `
uniform sampler2D uEuT,uEuR,uAlT,uAlR,uFoE,uFoW; uniform vec4 uKarte; uniform float uLicht;
float rand4(vec2 e,float b){ vec2 q=smoothstep(vec2(0.),vec2(b),e)*smoothstep(vec2(0.),vec2(b),1.-e); return q.x*q.y; }
vec2 grad(vec2 u){ return u*vec2(360.,180.)-vec2(180.,90.); }
/* Farbe, Neigung und Stadtlicht: von der Welt über Europa zu den Alpen */
void feineKarte(vec2 u,inout vec3 tag,inout vec3 rel,out float fein){ vec2 g=grad(u); fein=0.;
  vec2 e=(g-vec2(-30.,24.))/vec2(80.,44.); if(uKarte.x>.001){ float k=rand4(e,.05)*uKarte.x; if(k>0.){ tag=mix(tag,texture2D(uEuT,e).rgb,k); vec3 r=texture2D(uEuR,e).rgb; rel=mix(rel,vec3(r.xy*2.-1.,r.z*r.z),k); fein=k; } }
  vec2 a=(g-vec2(1.,42.5))/vec2(14.,8.); if(uKarte.y>.001){ float k=rand4(a,.12)*uKarte.y; if(k>0.){ tag=mix(tag,texture2D(uAlT,a).rgb,k); vec3 r=texture2D(uAlR,a).rgb; rel=mix(rel,vec3(r.xy*2.-1.,r.z*r.z),k); fein=max(fein,k); } } }
/* Satellitenfoto: rgb und wie weit es gilt. Nördlich der Lichtgrenze fehlen im Winter Aufnahmen. */
vec4 foto(vec2 u){ vec2 g=grad(u); vec4 f=vec4(0.); if(uKarte.w>.001) f=vec4(texture2D(uFoW,u).rgb,uKarte.w); vec2 e=(g-vec2(-30.,24.))/vec2(80.,44.); if(uKarte.z>.001){ float k=rand4(e,.04)*uKarte.z; if(k>0.) f=mix(f,vec4(texture2D(uFoE,e).rgb,1.),k); } f.a*=(1.-smoothstep(uLicht-7.,uLicht-1.6,g.y))*smoothstep(-86.,-80.,g.y); return f; }
float hell(vec3 c){ return dot(c,vec3(.3,.55,.15)); }`;
const basis = () => { const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); t.needsUpdate = true; return t; };
export function karten(U, asset, fertig = () => {}) {
  let weg = false, an = false; const stand = { europa: null, welt: null }; for (const k of ['uEuT', 'uEuR', 'uAlT', 'uAlR', 'uFoE', 'uFoW']) U[k] = { value: basis() }; U.uKarte = { value: new THREE.Vector4(0, 0, 0, 0) /* ohne Angabe wäre w = 1: ein Foto, das es noch nicht gibt, und alles Land schwarz */ }; U.uLicht = { value: 60 }; const ziel = new THREE.Vector4(0, 0, 0, 0);
  const setze = (k, t, srgb) => { if (weg) { t.dispose(); return false; } t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; const alt = U[k].value; U[k].value = t; alt.dispose(); return true; };
  const lade = (k, f, srgb) => new Promise(ja => new THREE.TextureLoader().load(asset('data/world/' + f), t => ja(setze(k, t, srgb)), undefined, () => ja(false)));
  const bild = (k, r) => { if (!r.bild) return false; const t = new THREE.Texture(r.bild); t.flipY = false; if (k === 'uFoW') t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; return setze(k, t, true); };
  return { stand, async lade(jetzt = new Date()) { if (an) return; an = true; const m = jetzt.getMonth(), z = m >= 10 || m <= 2 ? '12' : '07'; U.uLicht.value = lichtgrenze(sunPosition(jetzt).lat);
      const eu = Promise.all([lade('uEuT', `europa-tag-${z}.webp`, true), lade('uEuR', 'europa-relief.webp', false)]).then(r => { if (r.every(Boolean)) ziel.x = 1; }), al = Promise.all([lade('uAlT', `alpen-tag-${z}.webp`, true), lade('uAlR', 'alpen-relief.webp', false)]).then(r => { if (r.every(Boolean)) ziel.y = 1; });
      await eu; fertig(ziel.x === 1); const f = await tagesfoto('eu', jetzt); if (bild('uFoE', f)) { ziel.z = 1; stand.europa = f.tag; } const w = await tagesfoto('welt', jetzt); if (bild('uFoW', w)) { ziel.w = 1; stand.welt = w.tag; } await al; },
    update(dt) { U.uKarte.value.lerp(ziel, Math.min(1, dt * 1.2)); }, dispose() { weg = true; } };
}
