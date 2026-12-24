/* Lage im Gelände der Heimat: eine Einheit sind zehn Kilometer, Bern ist der Nullpunkt, +x Westen, +z Norden */
export const HEIM = { lat: 46.948, lon: 7.447, az: 180 }, BOX = { w: 6.80, o: 8.40, s: 45.90, n: 47.25 }, SX = 12.17, SZ = 15.01, HOCH = .16;   /* HOCH: Einheiten je Kilometer, überhöht */
/** Breite, Länge und Höhe über Meer in Kilometern → Lage im Gelände. Rein, unit-getestet. */
export const lage = (lat, lon, km = .55) => [-(lon - HEIM.lon) / (BOX.o - BOX.w) * SX, km * HOCH, (lat - HEIM.lat) / (BOX.n - BOX.s) * SZ];
