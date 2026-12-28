"""Freie Fotos zum Prüfen des Freistellens: Fahrzeug, Produkt, Haar an Schaufensterpuppen (keine echten Personen), Hintergründe."""
import json, urllib.request, urllib.parse, io, os
from PIL import Image
K = {'User-Agent': 'jarvis-proben/1.0 (https://github.com/azzyno/jarvis)'}; hol = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers=K), timeout=90).read(); Q = []
W = {'fell': 'long haired cat portrait', 'fell2': 'Bernese mountain dog portrait'}
for k, w in W.items():
    u = 'https://commons.wikimedia.org/w/api.php?' + urllib.parse.urlencode(dict(action='query', format='json', generator='search', gsrnamespace=6, gsrlimit=25, gsrsearch=w + ' filetype:bitmap', prop='imageinfo', iiprop='url|size|extmetadata', iiurlwidth=1920)); n = 0
    try: d = json.loads(hol(u))
    except Exception as e: print(k, e); continue
    for p in sorted(d.get('query', {}).get('pages', {}).values(), key=lambda p: p['index']):
        i = p['imageinfo'][0]; m = i['extmetadata']; l = m.get('LicenseShortName', {}).get('value', '')
        if n >= 3 or i['width'] < 1800 or not l.lower().startswith(('cc0', 'cc by', 'public', 'pd')): continue
        try: b = Image.open(io.BytesIO(hol(i.get('thumburl') or i['url']))).convert('RGB')
        except Exception as e: print('nein', e); continue
        n += 1; b.save(f'schnitt/{k}-{n}.jpg', quality=90); Q.append(dict(datei=f'{k}-{n}.jpg', titel=p['title'], lizenz=l, urheber=m.get('Artist', {}).get('value', '')[:200], quelle=i['descriptionurl'])); print(k, n, p['title'], l)
json.dump(Q, open('schnitt/quellen-fell.json', 'w'), ensure_ascii=False, indent=1)
