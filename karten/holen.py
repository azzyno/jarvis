"""Weltkarten der NASA (gemeinfrei) in 8192 x 4096 für Geräte mit genug Grafikspeicher."""
import io, urllib.request, numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None; N = 'https://eoimages.gsfc.nasa.gov/images/imagerecords/'
def hol(u): print('hole', u, flush=True); return Image.open(io.BytesIO(urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'jarvis-karten/1.0 (https://github.com/azzyno/jarvis)'}), timeout=300).read())).convert('RGB')
def suche(w):
    import json, urllib.parse
    u = 'https://commons.wikimedia.org/w/api.php?' + urllib.parse.urlencode(dict(action='query', format='json', generator='search', gsrnamespace=6, gsrlimit=30, gsrsearch=w, prop='imageinfo', iiprop='url|size|extmetadata')); d = json.loads(urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'jarvis-karten/1.0 (https://github.com/azzyno/jarvis)'}), timeout=60).read()); L = []
    for p in d.get('query', {}).get('pages', {}).values():
        i = p['imageinfo'][0]; liz = i['extmetadata'].get('LicenseShortName', {}).get('value', ''); print('  ', p['title'], i['width'], i['height'], i['size'] // 1000000, 'MB', liz, flush=True)
        if abs(i['width'] / i['height'] - 2) < .01 and i['width'] >= 8192 and i['size'] < 2.5e8 and 'ublic domain' in liz: L.append((p['title'], i['url']))
    return L
def gleich(a, b): x, y = [np.asarray(i.resize((512, 256), Image.LANCZOS), np.float32).ravel() for i in (a, b)]; return float(np.corrcoef(x, y)[0, 1])
alt = {k: Image.open(f'karten/earth-{k}-2048.jpg').convert('RGB') for k in ('day', 'night')}
def beste(k, W):
    C = []; da = set()
    for w in W:
        for t, u in suche(w):
            if u in da: continue
            da.add(u)
            try: b = hol(u); g = gleich(b, alt[k]); print('GLEICH', k, t, round(g, 4), flush=True); C.append((g, t, u, b.resize((8192, 4096), Image.LANCZOS))); b.close()
            except Exception as e: print('nein', t, str(e)[:100], flush=True)
    if not C: return
    C.sort(key=lambda x: -x[0]); g, t, u, b = C[0]; print('BESTE', k, t, u, g)
    if g > .9: b.save(f'karten/earth-{k}-8192.jpg', quality=80, progressive=True, subsampling=2)
beste('day', ['world.topo.bathy blue marble', 'Blue Marble Next Generation topography bathymetry 21600'])
beste('night', ['Black Marble 2016 night lights world map', 'BlackMarble 2016 3km'])
