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
def gibs(k, ebene, zeit=''):
    aus = Image.new('RGB', (8192, 4096))
    for x in range(4):
        for y in range(2):
            u = 'https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&SRS=EPSG:4326&STYLES=&FORMAT=image/jpeg&LAYERS=%s&WIDTH=2048&HEIGHT=2048&BBOX=%d,%d,%d,%d%s' % (ebene, -180 + 90 * x, 90 - 90 * (y + 1), -90 + 90 * x, 90 - 90 * y, zeit)
            aus.paste(hol(u), (2048 * x, 2048 * y))
    g = gleich(aus, alt[k]); print('GIBS', k, ebene, round(g, 4), flush=True); return g, aus
def titel(k, T):
    for t in T:
        try: b = hol('https://commons.wikimedia.org/wiki/Special:FilePath/' + t); print('GLEICH', t, b.size, round(gleich(b, alt[k]), 4), flush=True); yield gleich(b, alt[k]), b.resize((8192, 4096), Image.LANCZOS)
        except Exception as e: print('nein', t, str(e)[:100], flush=True)
for k, E, T in (('day', ['BlueMarble_ShadedRelief_Bathymetry', 'BlueMarble_NextGeneration', 'BlueMarble_ShadedRelief'], ['Whole_world_-_land_and_oceans_12000.jpg']), ('night', ['VIIRS_Black_Marble', 'VIIRS_CityLights_2012'], [])):
    C = []
    for e in E:
        for z in ('', '&TIME=2016-01-01'):
            try: C.append(gibs(k, e, z)); break
            except Exception as x: print('nein', e, str(x)[:120], flush=True)
    C += list(titel(k, T))
    if C: C.sort(key=lambda c: -c[0]); print('BESTE', k, C[0][0]); C[0][1].save(f'karten/earth-{k}-8192.jpg', quality=80, progressive=True, subsampling=2)
