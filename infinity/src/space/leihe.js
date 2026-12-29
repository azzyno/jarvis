/* LEIHE · ein Grafikkontext für Flug und begehbare Aufnahmen. Steht die 3D-Welt schon, leiht sie ihren. Sonst entsteht ein eigener, kleiner, und wird danach ganz abgebaut. So muss niemand die ganze Welt laden, um Thun zu sehen. */
import { OS } from '../os.js';
export const geht = () => !!(OS.resources && OS.resources.allowed3d());
export async function leihe(name = 'flug') {
  /* Die offene Weltkarte zeichnet schon mit diesem Kontext: zuerst sauber verlassen, dann einen eigenen nehmen */
  if (OS.space && OS.space.alive && OS.space.alive() && OS.space.borrowed && OS.space.borrowed()) { OS.go('#/'); for (let i = 0; i < 60 && OS.space; i++) await new Promise(f => setTimeout(f, 80)); if (OS.space) return null; await new Promise(f => setTimeout(f, 60)); }
  if (OS.space && OS.space.alive && OS.space.alive() && OS.space.borrow) { const s = OS.space; return { r: s.borrow(), zurueck: () => s.giveBack() }; }
  const { THREE } = await import('./stage.js'); let r = null, tot = false; const ab = () => { if (tot) return; tot = true; if (r) { r.dispose(); r.forceContextLoss(); r.domElement.width = r.domElement.height = 1; r = null; OS.resources.contextDestroyed(); } };
  const l = OS.resources.request(name, 150, ab); if (!l.ok) return null; try { r = new THREE.WebGLRenderer({ canvas: document.createElement('canvas'), antialias: true, alpha: false, powerPreference: 'high-performance', stencil: false }); } catch (e) { OS.resources.release(l.id); return null; } OS.resources.contextCreated(); r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.autoClear = false; r.setPixelRatio(1);
  return { r, zurueck() { OS.resources.release(l.id); ab(); if (OS.himmel) OS.himmel.wechsel(); } };
}
