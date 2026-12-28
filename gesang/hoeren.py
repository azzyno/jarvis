"""Versteht ein Erkenner den gesungenen Text? Nur zum Messen."""
import sys, json, re, subprocess, numpy as np, torch
sys.path.insert(0, '.'); n = sys.argv[1]; L = json.load(open('gesang/lieder.json'))[n]; soll = re.sub(r'\[[^\]]*\]', ' ', json.load(open('gesang/lieder.json'))[n.split('-')[0]]['lyrics'])
norm = lambda t: re.sub(r'\s+', ' ', re.sub(r"[^\w ]|\d|_", ' ', t.lower())).strip().split()
x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'quiet', '-i', '/tmp/r/vocals.wav', '-ar', '16000', '-ac', '1', '-f', 'f32le', '-'], capture_output=True).stdout, np.float32).copy()
from transformers import AutoProcessor, AutoModelForMultimodalLM; M = 'hf-audio/omniasr-llm-1b-v2'; P = AutoProcessor.from_pretrained(M); m = AutoModelForMultimodalLM.from_pretrained(M, dtype=torch.float32).eval(); T = []
for i in range(0, len(x), 16000 * 12):
    s = x[i:i + 16000 * 13]
    if len(s) < 16000 or np.sqrt((s ** 2).mean()) < .008: continue
    with torch.inference_mode(): e = P.apply_transcription_request(audio=s, language='deu_Latn' if n == 'schweiz' else 'kmr_Latn', return_tensors='pt'); o = m.generate(**e, max_new_tokens=120); T.append(P.batch_decode(o, skip_special_tokens=True)[0])
h, r = norm(' '.join(T)), norm(soll); import difflib; tr = sum(b.size for b in difflib.SequenceMatcher(None, r, h, autojunk=False).get_matching_blocks()); ein = len(set(r) & set(h)) / len(set(r))
print('GESANG', n, 'Wörter wiedererkannt in Reihenfolge', tr, 'von', len(r), 'verschiedene', round(ein, 2)); json.dump(dict(soll=soll, gehoert=T, treffer=tr, von=len(r)), open(f'aus/gesang/{n}.json', 'w'), ensure_ascii=False, indent=1)

# Zweites Mass: Wie gut passt der Ton zum richtigen Text, verglichen mit falschen Texten gleicher Länge? Unabhängig vom freien Erkennen.
import torchaudio.functional as TF, random
from transformers import AutoConfig; import transformers; del m; M2 = 'hf-audio/omniasr-ctc-1b-v2'; k = AutoConfig.from_pretrained(M2); C = getattr(transformers, k.architectures[0]); P2 = AutoProcessor.from_pretrained(M2); m2 = C.from_pretrained(M2, dtype=torch.float32).eval(); lp = []
for i in range(0, len(x), 16000 * 20):
    s = x[i:i + 16000 * 20]
    if len(s) < 8000: continue
    with torch.inference_mode(): lp.append(m2(**P2(audio=s, sampling_rate=16000, return_tensors='pt')).logits.log_softmax(-1)[0])
lp = torch.cat(lp); tk = P2.tokenizer; bl = tk.pad_token_id if k.pad_token_id is None else k.pad_token_id
def wert(W):
    ids = tk(' '.join(W), add_special_tokens=False).input_ids; ids = [t for t in ids if t != bl]
    if len(ids) * 2 > len(lp): return None
    a, s = TF.forced_align(lp[None], torch.tensor([ids]), blank=bl); q = s[0][a[0] != bl]; return float(q.exp().mean())
random.seed(1); V = json.load(open('saetze.json')); topf = [w for _, t in V for w in norm(t)]; echt = wert(r); falsch = [wert([random.choice(topf) for _ in r]) for _ in range(6)]; falsch = [f for f in falsch if f is not None]; print('PASSUNG', n, 'richtiger Text', echt, 'falsche Texte', falsch); d = json.load(open(f'aus/gesang/{n}.json')); d.update(passung=echt, passung_falsch=falsch); json.dump(d, open(f'aus/gesang/{n}.json', 'w'), ensure_ascii=False, indent=1)
