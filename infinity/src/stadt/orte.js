/* Orte, die JARVIS wirklich begehbar zeigt, und wie man sie am schönsten sieht. d: Abstand in Metern, dreh: Blickrichtung (0 Nord, 90 Ost), neig: Blick nach unten in Grad, unten: Standort und Blickrichtung mitten auf der Strasse */
export const STAEDTE = {
  bern: { name: 'Bern', lat: 46.9475, lon: 7.4498, start: 'altstadt', stationen: {
    altstadt: { name: 'Altstadt', lat: 46.9476, lon: 7.4530, d: 1150, dreh: 262, neig: 25, unten: [46.94797, 7.4512, 266], text: 'Die Altstadt von Bern, seit 1983 Welterbe der UNESCO. Nach dem Brand von 1405 wurde sie in Sandstein neu gebaut.' },
    bahnhof: { name: 'Bahnhof', lat: 46.9489, lon: 7.4391, d: 460, dreh: 100, neig: 26, unten: [46.94851, 7.44015, 260], text: 'Der Bahnhof. In der Schweiz hat nur Zürich mehr Reisende.' },
    bundeshaus: { name: 'Bundeshaus', lat: 46.9466, lon: 7.4443, d: 330, dreh: 12, neig: 17, unten: [46.94738, 7.44372, 180], text: 'Das Bundeshaus. Der Kuppelbau steht seit 1902, hier tagt das Parlament.' },
    zytglogge: { name: 'Zytglogge', lat: 46.94797, lon: 7.4483, d: 290, dreh: 266, neig: 20, unten: [46.94796, 7.44925, 270], text: 'Der Zytglogge war das erste Westtor der Stadt. Die Uhr am Turm zeigt hier die richtige Zeit.' },
    muenster: { name: 'Münster', lat: 46.9472, lon: 7.4512, d: 340, dreh: 318, neig: 15, unten: [46.94797, 7.44978, 90], text: 'Das Berner Münster. Baubeginn war 1421, der Turm ist mit gut 100 Metern der höchste Kirchturm der Schweiz.' },
    baerenpark: { name: 'Bärenpark', lat: 46.9479, lon: 7.4592, d: 400, dreh: 75, neig: 24, unten: [46.9482, 7.45959, 270], text: 'Der Bärenpark am Ufer der Aare, gleich nach der Nydeggbrücke.' },
    aare: { name: 'Aareschlaufe', lat: 46.9477, lon: 7.4535, d: 1900, dreh: 285, neig: 38, unten: [46.94696, 7.45938, 290], text: 'Die Aareschlaufe. Auf drei Seiten schützte der Fluss die Stadt, darum wurde sie 1191 genau hier gegründet.' } } },
  koeniz: { name: 'Köniz', lat: 46.925, lon: 7.4084, start: 'schloss', stationen: {
    schloss: { name: 'Schloss Köniz', lat: 46.9210, lon: 7.4137, d: 420, dreh: 330, neig: 24, unten: [46.92121, 7.41415, 230], text: 'Schloss und Kirche Köniz. Die Kirche geht auf eine der ältesten Pfarreien der Region zurück.' },
    zentrum: { name: 'Zentrum', lat: 46.9243, lon: 7.4146, d: 800, dreh: 200, neig: 30, unten: [46.92451, 7.41522, 220], text: 'Das Zentrum von Köniz, dahinter der Gurten.' } } },
  thun: { name: 'Thun', lat: 46.7611, lon: 7.6297, start: 'schloss', stationen: {
    schloss: { name: 'Schloss Thun', lat: 46.7597, lon: 7.6298, d: 420, dreh: 20, neig: 18, unten: [46.75977, 7.62947, 120], text: 'Schloss Thun. Der Wohnturm mit seinen vier Ecktürmen stammt aus der Zeit um 1200.' },
    altstadt: { name: 'Altstadt', lat: 46.7590, lon: 7.6285, d: 900, dreh: 140, neig: 20, unten: [46.75922, 7.62803, 120], text: 'Die Altstadt von Thun an der Aare. Hinter ihr liegen der See und die Berner Alpen.' } } },
  steffisburg: { name: 'Steffisburg', lat: 46.7791, lon: 7.6364, start: 'dorf', stationen: {
    dorf: { name: 'Dorfkirche', lat: 46.7812, lon: 7.6345, d: 520, dreh: 160, neig: 21, unten: [46.78042, 7.63559, 330], text: 'Steffisburg mit der Dorfkirche. Im Süden stehen Stockhorn und Niesen.' },
    zentrum: { name: 'Zentrum', lat: 46.7785, lon: 7.6362, d: 1000, dreh: 340, neig: 32, unten: [46.77865, 7.63669, 350], text: 'Das Zentrum von Steffisburg.' } } },
};
/* Vier weitere Orte der Region: echte Aufnahmen, kein eigenes 3D-Modell. Von dort geht es weiter auf die Karte */
export const FOTOORTE = {
  muensingen: { name: 'Münsingen', lat: 46.8736, lon: 7.5610, weit: 1500, text: 'Münsingen liegt im Aaretal, auf halbem Weg zwischen Bern und Thun.', r: /m[uü]e?nsingen/ },
  schoenbuehl: { name: 'Schönbühl', lat: 47.0190, lon: 7.4985, weit: 1500, text: 'Urtenen-Schönbühl, nördlich von Bern. Gleich nebenan steht das Shoppyland.', r: /sch[oö]e?nb[uü]e?hl|shoppyland/ },
  buchsee: { name: 'Münchenbuchsee', lat: 47.0220, lon: 7.4500, weit: 1500, text: 'Münchenbuchsee. Hier kam 1879 der Maler Paul Klee zur Welt.', r: /m[uü]e?nchenbuchsee|\bbuchsi\b/ },
  gurten: { name: 'Gurten', lat: 46.9190, lon: 7.4405, weit: 1500, text: 'Der Gurten, 858 Meter hoch, ist der Hausberg der Stadt Bern.', r: /\bgurten\b/ } };
export const fotoOrt = t => Object.values(FOTOORTE).find(o => o.r.test(String(t || '').toLowerCase())) || null;
const NAMEN = [['bern', 'bundeshaus', /bundeshaus|parlament(?:sgeb|$)|bundesplatz/], ['bern', 'zytglogge', /zytglog|zeitglocken|kramgasse/], ['bern', 'muenster', /m[uü]nster(?!ingen)|münsterplattform/], ['bern', 'baerenpark', /b[aä]ren(?:park|graben)|nydegg/], ['bern', 'aare', /aare\s?schl[ae]|aareschleife/], ['bern', 'bahnhof', /bahnhof bern|berner bahnhof|hauptbahnhof bern|^bahnhof$/], ['bern', 'altstadt', /altstadt von bern|berner altstadt|^altstadt$/], ['koeniz', 'schloss', /schloss k[oö]e?niz/], ['thun', 'schloss', /schloss thun|thuner schloss/], ['koeniz', null, /\bk[oö]e?niz\b/], ['thun', null, /\bthun\b/], ['steffisburg', null, /steffisburg/], ['bern', null, /\bbern\b/]];
/** «Zytglogge», «Thun», «Berner Münster» → {stadt, station} oder null. Rein, geprüft. */
export function stadtFuer(text) { const t = String(text || '').toLowerCase().trim(); for (const [stadt, st, r] of NAMEN) if (r.test(t)) return { stadt, station: st || STAEDTE[stadt].start }; return null; }
/** Gehört ein Befehl für die Erde in Wirklichkeit in eine der begehbaren Städte? {stadt, station} oder null */
export function stadtBefehl(c) { if (!c) return null; if (c.action === 'rundgang' || c.action === 'strasse' || c.action === 'nearby') return { stadt: 'bern', station: null }; if (c.action !== 'fly') return null; const s = stadtFuer(c.ort); if (s) return s; const b = Number.isFinite(c.lat) && stadtBei(c.lat, c.lon); return b ? { stadt: b, station: null } : null; }
/** Liegt eine Koordinate in einem der Orte? */
export function stadtBei(lat, lon) { for (const [id, s] of Object.entries(STAEDTE)) if (Math.abs(lat - s.lat) < .007 && Math.abs(lon - s.lon) < (id === 'bern' ? .018 : .010)) return id; return null; }
export const RUNDFLUG = ['altstadt', 'bahnhof', 'bundeshaus', 'zytglogge', 'muenster', 'baerenpark', 'aare'];

/** Blick einer Station, immer von oben. Auf der Strasse zeigt JARVIS echte Fotografien */
export const blickVon = P => ({ lat: P.lat, lon: P.lon, d: P.d, dreh: P.dreh, neig: P.neig });
