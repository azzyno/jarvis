// Live-Flugzeuge für JARVIS (ADS-B von adsb.lol, frei, ohne Schlüssel) und Flugroute (adsbdb).
//   /api/flights?lat=46.9&lon=7.4&nm=150   → Flugzeuge im Umkreis (max. 250 Seemeilen)
//   /api/flights?cs=SWR72                  → Route und Airline zu einem Rufzeichen
import { cors } from './_geo.js';

async function get(url, ms = 9000) {
  const ac = new AbortController(); const to = setTimeout(() => ac.abort(), ms);
  try { const r = await fetch(url, { headers: { 'User-Agent': 'JARVIS-private-dashboard/1.0' }, signal: ac.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); }
  finally { clearTimeout(to); }
}
const cache=new Map(), pending=new Map(); let retryPrimary=0,retryFallback=0,lastFallback=0;
async function aircraft(lat,lon,nm){const k=[lat.toFixed(2),lon.toFixed(2),nm].join('/'),now=Date.now(),old=cache.get(k);if(old&&now-old.at<30000)return old.data;if(pending.has(k))return pending.get(k);const work=(async()=>{let d,source,link;const [a,b,r]=k.split('/');if(Date.now()>=retryPrimary){try{d=await get('https://api.adsb.lol/v2/point/'+a+'/'+b+'/'+r,4500);if(!Array.isArray(d.ac))throw Error('Invalid ADS-B response');source='adsb.lol';link='https://adsb.lol/';}catch{retryPrimary=Date.now()+60000;d=null;}}if(!d&&Date.now()>=retryFallback&&Date.now()-lastFallback>=1100){lastFallback=Date.now();try{d=await get('https://opendata.adsb.fi/api/v3/lat/'+a+'/lon/'+b+'/dist/'+r,4500);if(!Array.isArray(d.ac))throw Error('Invalid ADS-B response');source='adsb.fi';link='https://adsb.fi/';}catch{retryFallback=Date.now()+60000;d=null;}}if(!d)throw Error('Flugdaten vorübergehend nicht verfügbar');const data={d,source,link,stand:new Date().toISOString()};if(cache.size>300)cache.clear();cache.set(k,{at:Date.now(),data});return data;})();pending.set(k,work);try{return await work;}finally{pending.delete(k);}}
const ap = a => a && ({ iata: a.iata_code, icao: a.icao_code, name: a.name, stadt: a.municipality, land: a.country_name, lat: a.latitude, lon: a.longitude });

export default async function handler(req, res) {
  cors(req, res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const cs = String(req.query.cs || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (cs) {
      const d = await get('https://api.adsbdb.com/v0/callsign/' + cs).catch(() => null);
      const f = d && d.response && d.response.flightroute;
      res.setHeader('Cache-Control', 's-maxage=21600, stale-while-revalidate=86400');
      if (!f) return res.status(200).json({ cs, route: null });
      return res.status(200).json({ cs, airline: f.airline && f.airline.name, von: ap(f.origin), nach: ap(f.destination), iata: f.callsign_iata });
    }
    const lat = +req.query.lat, lon = +req.query.lon, nm = Math.max(5, Math.min(250, Math.round(+req.query.nm || 150)));
    if (req.query.lat==null||req.query.lon==null||!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180) return res.status(400).json({ error: 'lat/lon fehlen' });
    const {d,source,link,stand}=await aircraft(lat,lon,nm);
    const ac = (d.ac || []).filter(a => Number.isFinite(a.lat) && Number.isFinite(a.lon) && (a.seen_pos == null || a.seen_pos < 60)).slice(0, 1500).map(a => ({
      h: a.hex, c: (a.flight || '').trim(), r: a.r || '', t: a.t || '', la: +a.lat.toFixed(4), lo: +a.lon.toFixed(4),
      al: a.alt_baro === 'ground' ? 0 : (a.alt_baro ?? a.alt_geom ?? null), g: a.alt_baro === 'ground' ? 1 : 0,
      gs: a.gs != null ? Math.round(a.gs) : null, tr: a.track != null ? Math.round(a.track) : (a.true_heading != null ? Math.round(a.true_heading) : 0),
      vr: a.baro_rate ?? a.geom_rate ?? 0, sq: a.squawk || '', em: a.emergency && a.emergency !== 'none' ? a.emergency : (['7700', '7600', '7500'].includes(a.squawk) ? 'squawk ' + a.squawk : ''), cat: a.category || '',
    }));
    res.setHeader('Cache-Control', 's-maxage=25');
    return res.status(200).json({ quelle: source+' (ADS-B, Community-Empfänger)', quellenlink:link, stand, radius_nm: nm, total: ac.length, ac });
  } catch (e) { res.setHeader('Retry-After','60');res.setHeader('Cache-Control','no-store');return res.status(503).json({error:'Flugdaten vorübergehend nicht verfügbar. Bitte später erneut abrufen.'}); }
}
