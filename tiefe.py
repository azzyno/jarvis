"""Genehmigter Test: Depth Anything V2 Small (Apache 2.0) an sechs freien Fotos von Bern. Nur Dateien mit freier Lizenz."""
import os, time, json, shutil, re, requests, numpy as np, onnxruntime as ort
from huggingface_hub import hf_hub_download, model_info
from PIL import Image
os.makedirs('tiefe', exist_ok=True); R = 'onnx-community/depth-anything-v2-small'; i = model_info(R, files_metadata=True); u = model_info('depth-anything/Depth-Anything-V2-Small'); lu = (u.card_data or {}).get('license'); print('Lizenz Ursprung:', lu, '| Fassung:', (i.card_data or {}).get('license'), i.sha)
assert lu == 'apache-2.0', 'Lizenz nicht frei'
print([(s.rfilename, s.size) for s in i.siblings if s.rfilename.endswith('.onnx')]); UA = {'User-Agent': 'JARVIS-Probe/1.0 (https://github.com/azzyno/jarvis)'}
W = {n: hf_hub_download(R, 'onnx/' + n) for n in ['model.onnx', 'model_quantized.onnx']}; shutil.copy(W['model_quantized.onnx'], 'tiefe/tiefe-klein-q8.onnx')
S = requests.get('https://commons.wikimedia.org/w/api.php', params=dict(action='query', format='json', formatversion=2, prop='imageinfo', iiprop='url|extmetadata|size|mime', iiurlwidth=1600, generator='search', gsrnamespace=6, gsrlimit=30, gsrsearch='haswbstatement:P6731=Q63348069 nearcoord:450m,46.9480,7.4475'), headers=UA).json()['query']['pages']
F = []
for s in S:
    x = s['imageinfo'][0]; e = x['extmetadata']; l = e.get('LicenseShortName', {}).get('value', '')
    if x['mime'] != 'image/jpeg' or not re.match(r'(?i)^(cc0|cc by(-sa)? \d|public domain)', l) or re.search(r'(?i)portrait|people|interior|innen|inside|detail', s['title']): continue
    b = requests.get(x['thumburl'], headers=UA).content; n = len(F); open(f'tiefe/{n}.jpg', 'wb').write(b); F.append(dict(datei=f'{n}.jpg', titel=s['title'], urheber=re.sub('<[^>]+>', '', e.get('Artist', {}).get('value', '')).strip(), lizenz=l, lizenz_url=e.get('LicenseUrl', {}).get('value'), quelle=x['descriptionurl'])); time.sleep(1)
    if len(F) == 6: break
for f in F:
    im = Image.open('tiefe/' + f['datei']).convert('RGB'); 
    for n, p in W.items():
        for k in (252, 518) if 'quant' in n else (518,):
            s = k / min(im.size); g = [max(14, round(v * s / 14) * 14) for v in im.size]; a = (np.asarray(im.resize(g, Image.BICUBIC), np.float32) / 255 - [.485, .456, .406]) / [.229, .224, .225]; o = ort.InferenceSession(p, providers=['CPUExecutionProvider']); t = time.time(); d = o.run(None, {o.get_inputs()[0].name: a.transpose(2, 0, 1)[None].astype(np.float32)})[0][0]; t = time.time() - t; d = (d - d.min()) / (d.max() - d.min()); Image.fromarray((d * 65535).astype(np.uint16)).save(f"tiefe/{f['datei'][0]}-{'voll' if 'quant' not in n else 'q8'}-{k}.png"); print(f['datei'], n, g, round(t, 2), 's'); f.setdefault('zeiten', {})[f'{n}-{k}'] = round(t, 2)
json.dump(dict(modell=R, sha=i.sha, lizenz=lu, fotos=F), open('tiefe/quelle.json', 'w'), ensure_ascii=False, indent=1)
