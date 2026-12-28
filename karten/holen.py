"""Weltkarten der NASA (gemeinfrei) in 8192 x 4096 für Geräte mit genug Grafikspeicher."""
import io, urllib.request, numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None; N = 'https://eoimages.gsfc.nasa.gov/images/imagerecords/'
def hol(u): print('hole', u, flush=True); return Image.open(io.BytesIO(urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0 jarvis-karten'}), timeout=300).read())).convert('RGB')
def erste(L):
    for u in L:
        try: return hol(u), u
        except Exception as e: print('nein', e, flush=True)
def gleich(a, b): x, y = [np.asarray(i.resize((512, 256), Image.LANCZOS), np.float32).ravel() for i in (a, b)]; return float(np.corrcoef(x, y)[0, 1])
alt = {k: Image.open(f'karten/earth-{k}-2048.jpg').convert('RGB') for k in ('day', 'night')}
C = []
for m, r in (('07', '73000/73751'), ('01', '73000/73580'), ('12', '73000/73909')):
    e = erste([f'{N}{r}/world.topo.bathy.2004{m}.3x21600x10800.jpg', f'{N}{r}/world.topo.bathy.2004{m}.3x21600x10800.png'])
    if e: g = gleich(e[0], alt['day']); print('Tag', m, round(g, 4)); C.append((g, e[0].resize((8192, 4096), Image.LANCZOS), m)); e[0].close()
C.sort(key=lambda x: -x[0]); C[0][1].save('karten/earth-day-8192.jpg', quality=80, progressive=True, subsampling=2); print('TAG', C[0][2], C[0][0])
e = erste([f'{N}144000/144898/BlackMarble_2016_3km.jpg', f'{N}144000/144898/BlackMarble_2016_01deg.jpg', f'{N}144000/144897/BlackMarble_2016_3km_geo.jpg'])
if e: print('NACHT', e[0].size, gleich(e[0], alt['night'])); e[0].resize((8192, 4096), Image.LANCZOS).save('karten/earth-night-8192.jpg', quality=80, progressive=True, subsampling=2)
