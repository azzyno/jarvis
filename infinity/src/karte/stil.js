/* KARTENBILD · eigener Stil auf den freien Kacheln von OpenFreeMap (OpenMapTiles-Schema, Daten © OpenStreetMap). Tag, Nacht und Jahreszeit kommen aus dem echten Kalender. */
export function farben({ tag = false, jahr = {}, schnee = 0 }) {
  const gras = tag ? (schnee > .4 ? '#e9edf0' : jahr.name === 'Winter' ? '#cbcfb4' : jahr.name === 'Herbst' ? '#d2cf9f' : jahr.name === 'Frühling' ? '#bfdc9c' : '#b9d597') : schnee > .4 ? '#232b35' : jahr.name === 'Herbst' ? '#1f1c14' : jahr.name === 'Winter' ? '#151a19' : '#12201a';
  const wald = tag ? (schnee > .4 ? '#d3dadd' : jahr.name === 'Winter' ? '#b3b59c' : jahr.name === 'Herbst' ? '#cf9f5b' : jahr.name === 'Frühling' ? '#9ccb7c' : '#8fbd77') : schnee > .4 ? '#1c242d' : jahr.name === 'Herbst' ? '#2a1f12' : jahr.name === 'Winter' ? '#111716' : '#0e1b15';
  return tag ? { grund: schnee > .4 ? '#f3f5f7' : '#eeeae2', gras, wald, wasser: '#8db8d2', haus: '#d9d2c5', hausH: '#e6dfd2', strasse: '#ffffff', rand: '#cbc3b5', haupt: '#ffe2a6', autobahn: '#f2b45f', weg: '#c9beab', bahn: '#8d8779', text: '#2b2824', halo: '#fbf8f2', leise: '#6b655b', grenze: '#a59c8d', stadt: '#e6e0d5' }
    : { grund: schnee > .4 ? '#161c25' : '#0d1015', gras, wald, wasser: '#0f2436', haus: '#1b1e24', hausH: '#262a32', strasse: '#474d58', rand: '#07080b', haupt: '#7a705a', autobahn: '#a87f43', weg: '#343943', bahn: '#5c616c', text: '#f1ede6', halo: '#0a0c10', leise: '#b9b4ab', grenze: '#5c616b', stadt: '#13171d' };
}
const z = (...p) => ['interpolate', ['exponential', 1.5], ['zoom'], ...p], N = ['Noto Sans Regular'], F = ['Noto Sans Bold'], NAME = ['coalesce', ['get', 'name:de'], ['get', 'name']];
export const KACHELN = 'https://tiles.openfreemap.org';
export function stil(o = {}) {
  const c = farben(o), q = { source: 'k' }, art = (...k) => ['match', ['get', 'class'], k, true, false], linie = (id, filter, farbe, breite, mehr = {}, minzoom = 5) => ({ id, type: 'line', ...q, 'source-layer': 'transportation', minzoom, filter, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': farbe, 'line-width': breite, ...mehr } });
  const klein = art('minor', 'service', 'busway'), mittel = art('primary', 'secondary', 'tertiary', 'trunk'), tunnel = ['case', ['==', ['get', 'brunnel'], 'tunnel'], .35, 1];
  return { version: 8, name: 'JARVIS', glyphs: KACHELN + '/fonts/{fontstack}/{range}.pbf', sources: { k: { type: 'vector', url: KACHELN + '/planet' } }, light: { anchor: 'viewport', intensity: .35, color: '#fff' },
    sky: { 'sky-color': o.tag ? '#9dbfd8' : '#0b0f16', 'horizon-color': o.tag ? '#e7e6df' : '#1a1d24', 'fog-color': c.grund, 'sky-horizon-blend': .6, 'horizon-fog-blend': .5, 'fog-ground-blend': .7 },
    layers: [
      { id: 'grund', type: 'background', paint: { 'background-color': c.grund } },
      { id: 'stadt', type: 'fill', ...q, 'source-layer': 'landuse', filter: art('residential', 'commercial', 'industrial', 'retail'), paint: { 'fill-color': c.stadt } },
      { id: 'gras', type: 'fill', ...q, 'source-layer': 'landcover', filter: art('grass', 'farmland', 'wetland'), paint: { 'fill-color': c.gras, 'fill-opacity': .8 } },
      { id: 'wald', type: 'fill', ...q, 'source-layer': 'landcover', filter: art('wood', 'forest'), paint: { 'fill-color': c.wald, 'fill-opacity': .85 } },
      { id: 'eis', type: 'fill', ...q, 'source-layer': 'landcover', filter: art('ice'), paint: { 'fill-color': o.tag ? '#f7fbff' : '#2c3642' } },
      { id: 'park', type: 'fill', ...q, 'source-layer': 'park', minzoom: 8, paint: { 'fill-color': c.gras, 'fill-opacity': .5 } },
      { id: 'wasser', type: 'fill', ...q, 'source-layer': 'water', paint: { 'fill-color': c.wasser } },
      { id: 'fluss', type: 'line', ...q, 'source-layer': 'waterway', paint: { 'line-color': c.wasser, 'line-width': z(8, .5, 14, 3, 18, 14) } },
      linie('weg', art('path', 'pedestrian', 'track'), c.weg, z(13, .6, 16, 2, 19, 9), {}, 13),
      linie('klein-rand', klein, c.rand, z(12, .8, 16, 9, 19, 34), {}, 13), linie('mittel-rand', mittel, c.rand, z(6, .8, 13, 5, 16, 15, 19, 48), {}, 7), linie('auto-rand', art('motorway'), c.rand, z(5, 1.4, 13, 8, 16, 20, 19, 58)),
      linie('klein', klein, c.strasse, z(12, .5, 16, 7, 19, 30), { 'line-opacity': tunnel }, 12), linie('mittel', mittel, c.haupt, z(6, .5, 13, 3.4, 16, 12, 19, 42), { 'line-opacity': tunnel }, 6), linie('auto', art('motorway'), c.autobahn, z(5, .8, 13, 5.5, 16, 16, 19, 50), { 'line-opacity': tunnel }),
      linie('bahn', art('rail', 'transit'), c.bahn, z(9, .5, 14, 1.4, 18, 4), {}, 9), { id: 'schwellen', type: 'line', ...q, 'source-layer': 'transportation', minzoom: 14, filter: art('rail', 'transit'), paint: { 'line-color': c.bahn, 'line-width': z(14, 3, 18, 11), 'line-dasharray': [.15, 1.4] } },
      { id: 'grenze', type: 'line', ...q, 'source-layer': 'boundary', filter: ['<=', ['get', 'admin_level'], 4], paint: { 'line-color': c.grenze, 'line-width': ['case', ['==', ['get', 'admin_level'], 2], 1.4, .6], 'line-dasharray': [4, 2] } },
      { id: 'haus', type: 'fill', ...q, 'source-layer': 'building', minzoom: 13, maxzoom: 15, paint: { 'fill-color': c.haus } },
      { id: 'haus3', type: 'fill-extrusion', ...q, 'source-layer': 'building', minzoom: 15, paint: { 'fill-extrusion-color': c.hausH, 'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 15, 0, 15.6, ['coalesce', ['get', 'render_height'], 6]], 'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0], 'fill-extrusion-opacity': .82 } },
      { id: 'strassenname', type: 'symbol', ...q, 'source-layer': 'transportation_name', minzoom: 14, layout: { 'symbol-placement': 'line', 'text-field': NAME, 'text-font': N, 'text-size': z(14, 11, 18, 15) }, paint: { 'text-color': c.leise, 'text-halo-color': c.halo, 'text-halo-width': 1.4 } },
      { id: 'halt', type: 'symbol', ...q, 'source-layer': 'poi', minzoom: 14.5, filter: ['match', ['get', 'class'], ['railway', 'bus'], true, false], layout: { 'text-field': NAME, 'text-font': N, 'text-size': 11, 'text-max-width': 8 }, paint: { 'text-color': c.leise, 'text-halo-color': c.halo, 'text-halo-width': 1.4 } },
      { id: 'wassername', type: 'symbol', ...q, 'source-layer': 'water_name', layout: { 'text-field': NAME, 'text-font': N, 'text-size': 13, 'text-letter-spacing': .08 }, paint: { 'text-color': o.tag ? '#3d6d8a' : '#6d9cbd', 'text-halo-color': c.wasser, 'text-halo-width': 1 } },
      { id: 'ort-klein', type: 'symbol', ...q, 'source-layer': 'place', minzoom: 11, filter: art('village', 'suburb', 'quarter', 'neighbourhood', 'hamlet'), layout: { 'text-field': NAME, 'text-font': N, 'text-size': z(11, 12, 15, 16), 'text-max-width': 8 }, paint: { 'text-color': c.leise, 'text-halo-color': c.halo, 'text-halo-width': 1.6 } },
      { id: 'ort', type: 'symbol', ...q, 'source-layer': 'place', minzoom: 4, maxzoom: 15, filter: art('city', 'town'), layout: { 'text-field': NAME, 'text-font': F, 'text-size': z(4, 11, 10, 17, 14, 23), 'text-max-width': 8, 'symbol-sort-key': ['get', 'rank'] }, paint: { 'text-color': c.text, 'text-halo-color': c.halo, 'text-halo-width': 1.8 } },
      { id: 'land', type: 'symbol', ...q, 'source-layer': 'place', maxzoom: 7, filter: art('country'), layout: { 'text-field': NAME, 'text-font': F, 'text-size': z(1, 10, 5, 18), 'text-max-width': 7 }, paint: { 'text-color': c.text, 'text-halo-color': c.halo, 'text-halo-width': 1.8 } },
    ] };
}
