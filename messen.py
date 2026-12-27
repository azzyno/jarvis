import json, os, re, subprocess, sys, time, tarfile, torch, numpy as np
from huggingface_hub import hf_hub_download
def norm(t): t = t.lower().replace('’', "'").replace('`', "'").replace('í', 'î').replace('ı', 'i').replace('i̇', 'i'); return re.sub(r'\s+', ' ', re.sub(r"[^\w' ]|\d|_", ' ', t)).strip()
def dist(a, b):
    d = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        q = d[0]; d[0] = i
        for j, y in enumerate(b, 1): q, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, q + (x != y))
    return d[-1]
A = json.load(open('saetze.json')); T = tarfile.open(hf_hub_download('fsicoli/common_voice_22_0', 'audio/kmr/dev/kmr_dev_0.tar', repo_type='dataset')); N = {os.path.basename(m.name): m for m in T.getmembers() if m.isfile()}
def ton(f): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'quiet', '-i', '-', '-ar', '16000', '-ac', '1', '-f', 'f32le', '-'], input=T.extractfile(N[os.path.basename(f)]).read(), capture_output=True).stdout, np.float32).copy()
D = [(f, norm(t), ton(f if f.endswith('.mp3') else f + '.mp3')) for f, t in A]; print(len(D), 'Sätze', round(sum(len(x) for *_, x in D) / 16000), 's'); torch.set_num_threads(os.cpu_count()); os.makedirs('gehoer', exist_ok=True)
def werte(name, f):
    w = n = c = m = g = 0; t0 = time.time(); aus = []
    for i, r, x in D:
        h = norm(f(x)); e = dist(r.split(), h.split()); g += e == 0; w += e; n += len(r.split()); c += dist(r, h); m += len(r); aus.append([i, r, h])
    print(f'ERGEBNIS {name}: Wortfehler {100*w/n:.1f} Zeichenfehler {100*c/m:.1f} ganz richtig {g} von {len(D)}, {time.time()-t0:.0f} s', flush=True); json.dump(aus, open(f"gehoer/{name.replace('/', '_')}.json", 'w'), ensure_ascii=False)
    for a in aus[:6]: print('   ', a[1][:90], '|', a[2][:90])
# Dateinamen
M = sys.argv[1]
if 'omniasr' in M:
    import transformers; print(transformers.__version__); from transformers import AutoProcessor, AutoConfig; k = AutoConfig.from_pretrained(M); print(type(k).__name__, k.architectures); C = getattr(transformers, k.architectures[0]); P = AutoProcessor.from_pretrained(M); m = C.from_pretrained(M, dtype=torch.float32).eval(); print(sum(p.numel() for p in m.parameters()) / 1e6, 'Mio')
    def f(x):
        with torch.inference_mode():
            if 'ctc' in M: e = P(audio=x, sampling_rate=16000, return_tensors='pt'); return P.batch_decode(m(**e).logits.argmax(-1))[0]
            try: e = P(audio=x, sampling_rate=16000, language='kmr_Latn', return_tensors='pt')
            except Exception as q: print('Sprache anders', repr(q)[:200]); e = P.apply_transcription_request(audio=x, language='kmr_Latn', return_tensors='pt')
            o = m.generate(**e, max_new_tokens=160, num_beams=int(os.environ.get('STRAHL', 1))); L = e['input_ids'].shape[1] if 'input_ids' in e and o.shape[1] > e['input_ids'].shape[1] and (o[:, :e['input_ids'].shape[1]] == e['input_ids']).all() else 0; return P.batch_decode(o[:, L:], skip_special_tokens=True)[0]
else:
    from transformers import pipeline; p = pipeline('automatic-speech-recognition', model=M, device='cpu'); f = lambda x: p(x.copy())['text']
werte(M, f)
