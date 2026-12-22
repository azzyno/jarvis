/* Wetter für Bern über das bestehende Backend (Open-Meteo, kostenlos).
   Zwischenspeicher 10 Minuten. Ohne Verbindung wird der letzte Wert als VERZÖGERT gezeigt – nie erfunden. */

const HOME = { lat: 46.948, lon: 7.4474, label: 'Bern' };
const FRESH = 10 * 60e3;

export function createWeather({ api, store, bus }) {
  let cur = store.read('wx');   // { at, data }
  async function get({ ort, force = false } = {}) {
    if (!ort && !force && cur && Date.now() - cur.at < FRESH) { const out = { ...cur.data, _status: 'LIVE', _at: cur.at }; bus.emit('weather', out); return out; }   /* auch aus dem Zwischenspeicher melden: sonst bleibt die Kopfzeile nach einem Neustart leer */
    const q = ort ? `weather?q=${encodeURIComponent(ort)}` : `weather?lat=${HOME.lat}&lon=${HOME.lon}&label=${HOME.label}`;
    try {
      const data = await api.call('weather', q);
      if (!ort) { cur = { at: Date.now(), data }; store.write('wx', cur); }
      api.mark('weather', 'LIVE', `${data.ort && data.ort.name || 'Bern'} · ${data.quelle || 'Open-Meteo'}`);
      const out = { ...data, _status: 'LIVE', _at: Date.now() }; bus.emit('weather', out); return out;
    } catch (e) {
      if (!ort && cur) { api.mark('weather', 'VERZÖGERT', `letzter Stand ${new Date(cur.at).toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' })} · ${e.message}`); const out = { ...cur.data, _status: 'VERZÖGERT', _at: cur.at }; bus.emit('weather', out); return out; }
      api.mark('weather', 'OFFLINE', e.message); bus.emit('weather', null); throw e;
    }
  }
  return { get, last: () => cur };
}
