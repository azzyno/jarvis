/* VERTRAULICH: Was gehört niemandem ausser dem Boss? Finanzen, Unternehmen, Mails, Termine, Dokumente, Gedächtnis.
   Solche Antworten spricht das Gerät selbst. An die externe Stimme gehen sie nur, wenn er es ausdrücklich erlaubt. Im Zweifel gilt: vertraulich. Rein, unit-getestet. */
export const PRIVATE_WERKZEUGE = new Set(['akte_suchen', 'buch_auswerten', 'buch_lesen', 'buch_eintragen', 'buch_kategorie', 'dienst_suchen', 'dienst_tun', 'mails', 'projekte', 'projekt_aendern', 'kalender', 'gedaechtnis_suchen', 'umsatz_eintragen', 'finanz_eintragen', 'finanzen', 'fahrzeuge', 'auftrag_anlegen', 'auftrag_stoppen', 'agentenbericht', 'ziel_setzen', 'vertiefen', 'vorhaben', 'dokumente', 'tresor', 'merken', 'aufgabe_notieren', 'gewohnheiten', 'mail_lesen', 'mail_entwurf', 'fahrt', 'fahrzeug_eintragen', 'marke_festhalten', 'auftraege', 'vorhaben_starten', 'vorhaben_stand', 'preis_beobachten', 'ziele', 'ziel_stand']);
const FIRMA = /\b(?:onlyhair|nexora|xw[iî]n\s+ser[iî]no|azzyno|shoppyland|salonkee)\b/i;
const GELD = /\b(?:lohn|gehalt|salär|miete|mietzins|hypothek\w*|konto\w*|kontostand|iban|depot\w*|saxo|vermögen|schulden|kredit\w*|umsatz\w*|umsätze\w*|fixkosten|einnahmen|ausgaben|rechnung(?:en)?|offerte\w*|steuer(?:n|erklärung)?|budget|prämie\w*|police\w*|vertrag\w*|verträge\w*|lagerbestand|mahnung\w*)\b/i;
const EIGEN = /\b(?:mein\w*|dein\w*|unser\w*|du|dir|dich|ich|mir|mich|boss|min)\b/i;
const PERSON = /\b(?:e-?mails?|postfach|posteingang|termin(?:e|en|s)?|kalender|besprechung\w*|arzt\w*|diagnose\w*|befund\w*|passwort\w*|tresor|dokument\w*|personal\w*|mitarbeiter\w*|kund(?:e|en|in|innen)|lieferant\w*|geburtstag\w*|kontrollschild|gemerkt|notiert|erinner\w*)\b/i;
export function vertraulich({ text = '', frage = '', werkzeuge = [], erinnert = false } = {}) {
  if (erinnert || werkzeuge.some(w => PRIVATE_WERKZEUGE.has(w && w.name || w) || /^a_/.test(w && w.name || w))) return true;
  const t = String(text), alles = t + ' ' + String(frage); if (FIRMA.test(alles)) return true;
  if (GELD.test(alles) && EIGEN.test(alles)) return true;
  return PERSON.test(t) && EIGEN.test(t);
}
