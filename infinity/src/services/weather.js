/* Wetter für Bern über das bestehende Backend (Open-Meteo, kostenlos).
   Zwischenspeicher 10 Minuten. Ohne Verbindung wird der letzte Wert als VERZÖGERT gezeigt – nie erfunden. */

const HOME = { lat: 46.948, lon: 7.4474, label: 'Bern' };
const FRESH = 10 * 60e3;

export function createWeather({ api, store, bus }) {
  let cur = store.read('wx');   /* { at, data } */
  /* Schneehöhe und genaue Wetterlage direkt bei Open-Meteo: Nur wo wirklich Schnee liegt, ist die Stadt weiss */
  let boden = { at: 0, w: null }; const lage = async () => { if (Date.now() - boden.at < 3 * FRESH) return boden.w; boden.at = Date.now(); try { const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${HOME.lat}&longitude=${HOME.lon}&current=snow_depth,weather_code,cloud_cover,temperature_2m`, { signal: AbortSignal.timeout(6000) }); const c = r.ok ? (await r.json()).current : null; boden.w = c && { schneehoehe: c.snow_depth ?? null, code: c.weather_code, wolken: c.cloud_cover != null ? c.cloud_cover / 100 : null }; } catch { boden.w = null; } return boden.w; };
  const melde = out => { bus.emit('weather', out); lage().then(b => { if (b && out && out.jetzt) bus.emit('weather', { ...out, jetzt: { ...out.jetzt, schneehoehe: b.schneehoehe, code: out.jetzt.code ?? b.code, wolken: out.jetzt.wolken ?? b.wolken } }); }); };
  async function get({ ort, force = false } = {}) {
    if (!ort && !force && cur && Date.now() - cur.at < FRESH) { const out = { ...cur.data, _status: 'LIVE', _at: cur.at }; melde(out); return out; }   /* auch aus dem Zwischenspeicher melden: sonst bleibt die Kopfzeile nach einem Neustart leer */
    const q = ort ? `weather?q=${encodeURIComponent(ort)}` : `weather?lat=${HOME.lat}&lon=${HOME.lon}&label=${HOME.label}`;
    try {
      const data = await api.call('weather', q);
      if (!ort) { cur = { at: Date.now(), data }; store.write('wx', cur); }
      api.mark('weather', 'LIVE', `${data.ort && data.ort.name || 'Bern'} · ${data.quelle || 'Open-Meteo'}`);
      const out = { ...data, _status: 'LIVE', _at: Date.now() }; ort ? bus.emit('weather', out) : melde(out); return out;
    } catch (e) {
      if (!ort && cur) { api.mark('weather', 'VERZÖGERT', `letzter Stand ${new Date(cur.at).toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' })} · ${e.message}`); const out = { ...cur.data, _status: 'VERZÖGERT', _at: cur.at }; bus.emit('weather', out); return out; }
      api.mark('weather', 'OFFLINE', e.message); bus.emit('weather', null); throw e;
    }
  }
  return { get, last: () => cur };
}
