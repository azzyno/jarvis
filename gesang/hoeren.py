"""Versteht ein Erkenner den gesungenen Text? Nur zum Messen."""
import sys, json, re, subprocess, numpy as np, torch
sys.path.insert(0, '.'); n = sys.argv[1]; L = json.load(open('gesang/lieder.json'))[n]; soll = re.sub(r'\[[^\]]*\]', ' ', L['lyrics'])
norm = lambda t: re.sub(r'\s+', ' ', re.sub(r"[^\w ]|\d|_", ' ', t.lower())).strip().split()
x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'quiet', '-i', '/tmp/r/vocals.wav', '-ar', '16000', '-ac', '1', '-f', 'f32le', '-'], capture_output=True).stdout, np.float32).copy()
from transformers import AutoProcessor, AutoModelForMultimodalLM; M = 'hf-audio/omniasr-llm-1b-v2'; P = AutoProcessor.from_pretrained(M); m = AutoModelForMultimodalLM.from_pretrained(M, dtype=torch.float32).eval(); T = []
for i in range(0, len(x), 16000 * 12):
    s = x[i:i + 16000 * 13]
    if len(s) < 16000 or np.sqrt((s ** 2).mean()) < .008: continue
    with torch.inference_mode(): e = P.apply_transcription_request(audio=s, language='deu_Latn' if n == 'schweiz' else 'kmr_Latn', return_tensors='pt'); o = m.generate(**e, max_new_tokens=120); T.append(P.batch_decode(o, skip_special_tokens=True)[0])
h, r = norm(' '.join(T)), norm(soll); import difflib; tr = sum(b.size for b in difflib.SequenceMatcher(None, r, h, autojunk=False).get_matching_blocks()); ein = len(set(r) & set(h)) / len(set(r))
print('GESANG', n, 'Wörter wiedererkannt in Reihenfolge', tr, 'von', len(r), 'verschiedene', round(ein, 2)); json.dump(dict(soll=soll, gehoert=T, treffer=tr, von=len(r)), open(f'aus/gesang/{n}.json', 'w'), ensure_ascii=False, indent=1)
