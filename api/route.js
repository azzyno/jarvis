// Route für JARVIS: Strecke + Fahrzeit (OSRM), Live-Verkehr (TomTom, falls Schlüssel gesetzt),
// nächste Zug-/ÖV-Verbindungen live (transport.opendata.ch), Wetter am Ziel (Open-Meteo),
// Links für Apple Karten und Google Maps (dort mit Live-Verkehr).
import { cors, getJson, geocode, forecast } from './_geo.js';

// Prefer official building-address search for street addresses; keep worldwide place lookup.
async function locate(query) {
  const q=String(query||'').trim().slice(0,120);
  if (/\d/.test(q)) {
    try {const d=await getJson('https://api3.geo.admin.ch/rest/services/ech/SearchServer?type=locations&origins=address&limit=3&searchText='+encodeURIComponent(q),5000); const a=d.results?.[0]?.attrs;
      if(a&&Number.isFinite(+a.lat)&&Number.isFinite(+a.lon)&&+a.lat>=45.7&&+a.lat<=48&&+a.lon>=5.8&&+a.lon<=10.7) return {name:String(a.label||q).replace(/<[^>]*>/g,''),lat:+a.lat,lon:+a.lon,quelle:'swisstopo Adresssuche'};
    } catch(e) {}
    throw new Error('Adresse nicht eindeutig gefunden. Bitte vollständige Schweizer Adresse oder Ort eingeben.');
  }
  return geocode(q);
}
const hits=new Map();
function permit(req){const ip=String(req.headers['x-forwarded-for']||req.socket?.remoteAddress||'unknown').split(',')[0].trim(),now=Date.now();if(hits.size>1500)for(const [k,v] of hits)if(v.until<now)hits.delete(k);if(hits.size>3000)return false;let v=hits.get(ip);if(!v||v.until<now){v={n:0,until:now+60000};hits.set(ip,v);}return ++v.n<=12;}

export default async function handler(req, res) {
  cors(req, res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  res.setHeader('Cache-Control','private, no-store');
  if(req.method!=='GET')return res.status(405).json({error:'Methode nicht erlaubt'});
  if(!permit(req))return res.status(429).json({error:'Zu viele Routenanfragen. Bitte kurz warten.'});
  const to = String(req.query.to || '').trim().slice(0, 120); if (!to) return res.status(400).json({ error: 'Ziel fehlt' });
  try {
    const ziel = await locate(to);
    let start;
    if (req.query.from) start = await locate(String(req.query.from));
    else if (req.query.lat != null && req.query.lon != null) {
      const lat = Number(req.query.lat), lon = Number(req.query.lon);
      if (!String(req.query.lat).trim() || !String(req.query.lon).trim() || !Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return res.status(400).json({ error: 'Ungültiger Startort' });
      start = { name: 'Freigegebener Standort', lat, lon };
    }
    else start = { name: 'Bern (Standard)', lat: 46.9480, lon: 7.4474 };

    const tasks = {
      auto: getJson(`https://router.project-osrm.org/route/v1/driving/${start.lon},${start.lat};${ziel.lon},${ziel.lat}?overview=simplified&geometries=geojson&alternatives=true`, 8000)
        .then(j => j.routes && j.routes[0] ? { km: Math.round(j.routes[0].distance / 100) / 10, minuten_ohne_verkehr: Math.round(j.routes[0].duration / 60), linie: j.routes[0].geometry?.coordinates || [] } : null).catch(() => null),
      verkehr: process.env.TOMTOM_KEY
        ? getJson(`https://api.tomtom.com/routing/1/calculateRoute/${start.lat},${start.lon}:${ziel.lat},${ziel.lon}/json?traffic=true&travelMode=car&maxAlternatives=2&routeRepresentation=polyline&computeTravelTimeFor=all&key=${process.env.TOMTOM_KEY}`, 8000)
          .then(j => {
            const r = (j.routes || []).filter(x => Number.isFinite(x.summary?.travelTimeInSeconds)).map(x => ({
              minuten_mit_verkehr: Math.round(x.summary.travelTimeInSeconds / 60),
              stau_minuten: Number.isFinite(x.summary.trafficDelayInSeconds) ? Math.round(x.summary.trafficDelayInSeconds / 60) : null,
              minuten_freier_verkehr: Number.isFinite(x.summary.noTrafficTravelTimeInSeconds)?Math.round(x.summary.noTrafficTravelTimeInSeconds/60):null,
              km: Math.round(x.summary.lengthInMeters / 100) / 10,
              ankunft: x.summary.arrivalTime, quelle: 'TomTom Live-Verkehr',
              linie: (x.legs || []).flatMap(l => (l.points || []).map(p => [p.longitude, p.latitude]))
            }));
            return r.length ? { ...r[0], alternativen: r.slice(1) } : null;
          }).catch(() => null)
        : Promise.resolve(null),
      oev: (async () => {
        const st = async (lat, lon) => { const j = await getJson(`https://transport.opendata.ch/v1/locations?x=${lat}&y=${lon}&type=station`, 6000); const L = (j.stations || []).filter(x => x.id); return (L.find(x => x.icon === 'train') || L[0] || {}).name; };
        const [a, b] = await Promise.all([st(start.lat, start.lon), st(ziel.lat, ziel.lon)]);
        if (!a || !b || a === b) return [];
        const j = await getJson(`https://transport.opendata.ch/v1/connections?from=${encodeURIComponent(a)}&to=${encodeURIComponent(b)}&limit=4`, 8000);
        return (j.connections || []).map(c => ({ ab: c.from?.departure, an: c.to?.arrival, dauer: c.duration?.replace(/^00d/, '').slice(0, 5), umstiege: c.transfers, verspaetung_min: c.from?.delay ?? null, gleis: c.from?.platform || '', produkte: (c.products || []).join(' · '), von: c.from?.station?.name, nach: c.to?.station?.name }));
      })().catch(() => []),
      wetter: forecast(ziel.lat, ziel.lon).catch(() => null),
    };
    const out = {}; await Promise.all(Object.entries(tasks).map(async ([k, p]) => { out[k] = await p; }));
    const s = `${start.lat},${start.lon}`, z = `${ziel.lat},${ziel.lon}`;
    res.setHeader('Cache-Control', 'private, no-store');
    return res.status(200).json({
      stand: new Date().toISOString(), start, ziel, ...out,
      live_verkehr_verbunden: !!out.verkehr,
      verkehr_status: out.verkehr ? 'live' : process.env.TOMTOM_KEY ? 'fehler' : 'verbindung_erforderlich',
      links: {
        apple: `https://maps.apple.com/?saddr=${s}&daddr=${z}&dirflg=d`,
        google: `https://www.google.com/maps/dir/?api=1&origin=${s}&destination=${z}&travelmode=driving`,
        sbb: `https://www.sbb.ch/de?von=${encodeURIComponent(start.name)}&nach=${encodeURIComponent(ziel.name)}`,
      },
      quellen: 'OSRM (Strecke), ' + (out.verkehr ? 'TomTom (Live-Verkehr), ' : '') + 'transport.opendata.ch (ÖV live), Open-Meteo (Wetter)',
    });
  } catch (e) { return res.status(502).json({ error: 'Start oder Ziel konnte nicht zuverlässig aufgelöst werden. Bitte Ort oder vollständige Schweizer Adresse prüfen.' }); }
}
