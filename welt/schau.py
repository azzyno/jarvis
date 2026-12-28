"""Was liefert swisstopo als 3D-Kacheln rund um Bern und Thun? Struktur, Grösse, Farben, Bilder auf den Fassaden."""
import json, math, struct, urllib.request, os, gzip
K = {'User-Agent': 'jarvis-proben/1.0 (https://github.com/azzyno/jarvis)', 'Origin': 'https://azzyno.github.io'}
def hol(u):
    b = urllib.request.urlopen(urllib.request.Request(u, headers=K), timeout=60).read(); return gzip.decompress(b) if b[:2] == b'\x1f\x8b' else b
def ecef(lat, lon, h=0): a, e2 = 6378137, .00669437999014; p, l = math.radians(lat), math.radians(lon); N = a / math.sqrt(1 - e2 * math.sin(p) ** 2); return ((N + h) * math.cos(p) * math.cos(l), (N + h) * math.cos(p) * math.sin(l), (N * (1 - e2) + h) * math.sin(p))
def drin(bv, P, ll):
    if 'box' in bv: b = bv['box']; d = [P[i] - b[i] for i in range(3)]; return all(abs(sum(d[i] * b[3 + 3 * k + i] for i in range(3))) <= sum(b[3 + 3 * k + i] ** 2 for i in range(3)) * 1.02 for k in range(3))
    if 'region' in bv: r = bv['region']; return r[0] <= math.radians(ll[1]) <= r[2] and r[1] <= math.radians(ll[0]) <= r[3]
    s = bv['sphere']; return math.dist(P, s[:3]) <= s[3]
def geh(u, P, ll, t=0, aus=None):
    j = json.loads(hol(u)); print('  ' * t, 'SET', u[-90:], 'gE', j['geometricError'])
    def k(n, t):
        if not drin(n['boundingVolume'], P, ll): return
        c = n.get('content') or (n.get('contents') or [None])[0]; uri = c and (c.get('uri') or c.get('url')); print('  ' * t, 'gE', round(n['geometricError'], 1), n.get('refine', ''), uri, 'Kinder', len(n.get('children', [])))
        if uri:
            v = urllib.request.urljoin(u, uri) if hasattr(urllib.request, 'urljoin') else __import__('urllib.parse').parse.urljoin(u, uri)
            if '.json' in uri: geh(v, P, ll, t + 1, aus)
            else: aus.append(v)
        for x in n.get('children', []): k(x, t + 1)
    k(j['root'], t)
def glb(b):
    if b[:4] == b'b3dm': h = struct.unpack('<4sIIIIII', b[:28]); b = b[28 + sum(h[3:7]):]
    if b[:4] != b'glTF': return b[:60]
    n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); return {'mat': j.get('materials', [])[:4], 'bilder': [{**{k: v for k, v in i.items() if k != 'uri'}, 'gross': j['bufferViews'][i['bufferView']]['byteLength'] if 'bufferView' in i else 0} for i in j.get('images', [])][:4], 'ext': j.get('extensionsUsed'), 'attr': [list(p['attributes']) for m in j['meshes'][:2] for p in m['primitives'][:2]], 'meshes': len(j['meshes'])}
os.makedirs('welt/aus', exist_ok=True)
for e in ('ch.swisstopo.swissbuildings3d.3d', 'ch.swisstopo.vegetation.3d'):
    for n, ll in (('Bern', (46.9480, 7.4513)), ('Thun', (46.7597, 7.6290))):
        L = []; print('=====', e, n); geh(f'https://3d.geo.admin.ch/{e}/v1/tileset.json', ecef(*ll, 550), ll, 0, L)
        for u in L[-3:]: b = hol(u); print(u[-80:], len(b) // 1000, 'kB', json.dumps(glb(b), default=str)[:900])
        if L and n == 'Bern': open(f'welt/aus/{e}.bin', 'wb').write(hol(L[-1]))
