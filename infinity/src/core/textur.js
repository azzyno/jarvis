/* TEXTUR · Wie fein muss ein Bild sein? So fein, wie der Bildschirm es zeigen kann, und nie mehr, als der Grafikspeicher trägt. Rein, unit-getestet. */
/** Grafikspeicher eines Bildes samt Verkleinerungen, in MB */
export const mb = (w, h) => w * h * 4 * 4 / 3 / 1e6;
/** px: Bildpunkte, über die sich die ganze Breite des Bildes auf dem Schirm spannt. anteil: wie viel vom Grafikbudget dieses eine Bild haben darf */
export function waehle({ stufen, px, budgetMB, maxTex = 4096, tier = 'ausgewogen', anteil = .3, seite = 2, sparen = false }) {
  const S = [...stufen].sort((a, b) => a - b), darf = S.filter(w => w <= maxTex && mb(w, w / seite) <= budgetMB * anteil); if (!darf.length || tier === 'sparsam' || sparen) return S[0]; const reicht = darf.find(w => w >= px * .85); return reicht || darf[darf.length - 1]; }
/** Umfang einer Kugel auf dem Schirm in Bildpunkten: Radius im Bild mal zwei Pi */
export function umfang({ hoehe, dpr = 1, fov, abstand, radius }) { if (!(abstand > radius)) return Infinity; const w = Math.asin(Math.min(1, radius / abstand)); return 2 * Math.PI * (hoehe * dpr / 2) * Math.tan(w) / Math.tan(fov * Math.PI / 360); }
/** Kennzahl des Geräts: spart er Daten oder hat er wenig Speicher? */
export const spart = (nav = navigator) => !!(nav.connection && nav.connection.saveData) || (nav.deviceMemory || 8) <= 2;
