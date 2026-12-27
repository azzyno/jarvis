"""Zählt Wortfolgen (3 Wörter) im freien Kurmancî-Text FineWeb-2 (ODC-By 1.0) und legt nur die Zählung ab. Sätze aus dem Prüfteil von Common Voice (CC0) bleiben draussen (pruefsaetze.txt, gekürzte Prüfsummen)."""
import collections, gzip, hashlib, os, re, unicodedata
from huggingface_hub import HfApi, hf_hub_download
import pyarrow.parquet as pq
OK = re.compile(r"^[abcçdeêfghiîjklmnopqrsştuûvwxyz]+$"); norm = lambda t: unicodedata.normalize('NFC', t).lower().replace('’', "'").replace('`', "'").replace('í', 'î').replace('ı', 'i')
raus = set(open('pruefsaetze.txt').read().split()); D = 'HuggingFaceFW/fineweb-2'; C1, C2, C3 = collections.Counter(), collections.Counter(), collections.Counter(); ns = nw = weg = 0; seen = set(); MAX = 260_000_000
def nimm(t):
    global ns, nw, weg
    for s in re.split(r'[.!?:;«»"“”()\n\r|•–—]+', norm(t)):
        W = re.findall(r"[^\W\d_]+", s)
        if not 2 <= len(W) <= 40 or sum(bool(OK.match(x)) for x in W) < len(W) * .92 or not any(c in 'êîûşç' for c in s): continue
        h = hashlib.sha1(' '.join(W).encode()).digest()
        if h.hex()[:12] in raus: weg += 1; continue
        k = h[:7]
        if k in seen: continue
        seen.add(k); X = ['<', '<'] + W; ns += 1; nw += len(W)
        for i in range(2, len(X)): C1[X[i]] += 1; C2[X[i-1], X[i]] += 1; C3[X[i-2], X[i-1], X[i]] += 1
        if len(C3) > 36_000_000:
            for k in [k for k, c in C3.items() if c == 1]: del C3[k]
print('LIZENZ', (HfApi().dataset_info(D).card_data or {}).get('license'))
F = sorted(f for f in HfApi().list_repo_files(D, repo_type='dataset') if f.startswith('data/kmr_Latn/train/')); print(F, flush=True)
for f in F:
    for b in pq.ParquetFile(hf_hub_download(D, f, repo_type='dataset')).iter_batches(1000, columns=['text']):
        for t in b['text'].to_pylist(): nimm(t)
        if nw > MAX: break
    print(f, ns, 'Sätze', nw, 'Wörter', weg, 'Prüfsätze entfernt', len(C3), flush=True)
    if nw > MAX: break
V = {w for w, c in C1.items() if c >= 6 and len(w) < 22}; V0 = V | {'<'}; print('Wortschatz', len(V))
def lege(n, L, mind, grenze):
    with gzip.open(n, 'wt') as o:
        for k, c in L.most_common(grenze):
            if c < mind: break
            k = (k,) if isinstance(k, str) else k
            if k[-1] in V and all(x in V0 for x in k): o.write(' '.join(k) + f' {c}\n')
lege('eins.tsv.gz', C1, 6, None); lege('zwei.tsv.gz', C2, 3, 4_000_000); lege('drei.tsv.gz', C3, 3, 6_000_000)
print('FERTIG', [os.path.getsize(x) for x in ('eins.tsv.gz', 'zwei.tsv.gz', 'drei.tsv.gz')])
