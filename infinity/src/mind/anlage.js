/* ANLAGE · Was es gibt und was es über Jahre wirklich gemacht hat. Rein, unit-getestet. Vergangenheit, keine Vorhersage und keine Empfehlung. */
/** s: Kürzel, n: Name, was: ein Satz ohne Wertung, seite: Angaben des Anbieters */
export const KLASSEN = {
  welt: { n: 'Welt', satz: 'Ein Fonds, tausende Firmen. Fällt eine um, merkst du es kaum.', L: [['VWRL.SW', 'Ganze Welt', 'Tausende Firmen aus Industrie- und Schwellenländern in einem Fonds'], ['VEUR.SW', 'Europa', 'Grosse Firmen aus den Industrieländern Europas'], ['CSSPX.SW', 'USA, 500 Grösste', 'Die 500 grössten Firmen der USA'], ['EIMI.SW', 'Schwellenländer', 'China, Indien, Brasilien und andere, grössere Schwankungen']] },
  schweiz: { n: 'Schweiz', satz: 'In Franken, vor deiner Haustür. Aber drei Firmen, Nestlé, Novartis und Roche, ziehen den ganzen Markt mit.', L: [['CHSPI.SW', 'Schweizer Börse', 'Alle grossen und mittleren Schweizer Firmen in einem Fonds'], ['NESN.SW', 'Nestlé', 'Einzelne Firma: Lebensmittel'], ['NOVN.SW', 'Novartis', 'Einzelne Firma: Medikamente'], ['UBSG.SW', 'UBS', 'Einzelne Firma: Bank'], ['ZURN.SW', 'Zurich', 'Einzelne Firma: Versicherung']] },
  immo: { n: 'Immobilien', satz: 'Häuser besitzen ohne Mieter am Telefon. Oder selber kaufen und den Mieter am Telefon haben.', L: [['SRFCHA.SW', 'Schweizer Immobilienfonds', 'Viele Wohn- und Geschäftshäuser in einem Fonds'], ['SPSN.SW', 'Swiss Prime Site', 'Bürohäuser und Läden in Schweizer Städten'], ['PSPN.SW', 'PSP Swiss Property', 'Büros, vor allem Zürich und Genf'], ['ALLN.SW', 'Allreal', 'Wohnen und Büro, Raum Zürich'], ['MOBN.SW', 'Mobimo', 'Wohnen und Gewerbe, ganze Schweiz']] },
  gold: { n: 'Gold & Krypto', satz: 'Zahlt nichts aus. Du lebst davon, dass es der Nächste teurer will.', L: [['GC=F', 'Gold', 'Eine Unze, in Franken gerechnet'], ['SI=F', 'Silber', 'Eine Unze, in Franken gerechnet'], ['BTC-USD', 'Bitcoin', 'In Franken gerechnet, schwankt am stärksten'], ['ETH-USD', 'Ethereum', 'In Franken gerechnet, schwankt sehr stark']] },
  tech: { n: 'Einzelne Firmen', satz: 'Eine Firma, ein Schicksal. Hier wird man reich oder still.', L: [['NVDA', 'Nvidia', 'Chips für künstliche Intelligenz'], ['AAPL', 'Apple', 'iPhone und Dienste'], ['MSFT', 'Microsoft', 'Software und Rechenzentren'], ['GOOGL', 'Alphabet', 'Google und YouTube'], ['TSLA', 'Tesla', 'Autos und Speicher']] },
};
const JAHR = 365.25 * 864e5;
/** Fremde Währung in Franken: jeder Punkt mit dem Wechselkurs seines Tages */
export function inFranken(serie, kurs) { if (!kurs || !kurs.length) return null; let j = 0; return serie.filter(p => p[0] >= kurs[0][0] - 9 * 864e5).map(([t, v]) => { while (j < kurs.length - 1 && kurs[j + 1][0] <= t) j++; return [t, v * kurs[j][1]]; }); }
/** Zuwachs, Schnitt pro Jahr, tiefster Fall und wie lange es dauerte, bis es wieder oben war */
export function rechne(serie) {
  const S = (serie || []).filter(p => p[1] > 0); if (S.length < 10) return null; const a = S[0], b = S[S.length - 1], jahre = (b[0] - a[0]) / JAHR; let hoch = a, tief = { fall: 0, von: a[0], bis: a[0] }, wieder = null; for (const p of S) { if (p[1] > hoch[1]) hoch = p; const f = p[1] / hoch[1] - 1; if (f < tief.fall) tief = { fall: f, von: hoch[0], bis: p[0], wert: hoch[1] }; }
  if (tief.fall < 0) { const z = S.find(p => p[0] > tief.bis && p[1] >= tief.wert); wieder = z ? z[0] : null; }
  return { mal: b[1] / a[1], jahre, proJahr: jahre >= .9 ? Math.pow(b[1] / a[1], 1 / jahre) - 1 : null, fall: tief.fall, fallVon: tief.von, fallBis: tief.bis, wiederOben: wieder, erholung: wieder ? (wieder - tief.von) / JAHR : null, von: a[0], bis: b[0] };
}
