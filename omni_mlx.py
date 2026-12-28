"""omniASR-LLM-1B-v2 (Meta, Apache 2.0) für Apple-Chips: umwandeln, auf 4 Bit verkleinern, an 250 freien Aufnahmen messen. Dieselbe Rechnung wie später in der App."""
import json, os, sys, time, subprocess, re, tarfile, math, numpy as np, mlx.core as mx, mlx.nn as nn
from huggingface_hub import hf_hub_download, model_info
R = 'hf-audio/omniasr-llm-1b-v2'; assert (model_info(R).card_data or {}).get('license') == 'apache-2.0'; BIT = int(os.environ.get('BIT', 4)); BITE = int(os.environ.get('BITE', 4)); Z = 'omni'; os.makedirs(Z, exist_ok=True); os.makedirs('gehoer', exist_ok=True)
C = json.load(open(hf_hub_download(R, 'config.json'))); A, T = C['audio_config'], C['text_config']; print({k: A[k] for k in ('hidden_size', 'num_hidden_layers', 'num_attention_heads', 'layer_norm_eps', 'num_conv_pos_embeddings', 'num_conv_pos_embedding_groups', 'conv_kernel', 'conv_stride')}, {k: T.get(k) for k in ('hidden_size', 'num_hidden_layers', 'num_attention_heads', 'num_key_value_heads', 'head_dim', 'rms_norm_eps', 'rope_theta', 'rope_parameters', 'vocab_size', 'tie_word_embeddings')})
# ---------- umwandeln ----------
if not os.path.exists(f'{Z}/gewichte.safetensors'):
    p = hf_hub_download(R, 'model.safetensors'); W = mx.load(p); print(len(W), [k for k in W if '.layers.1.' in k or 'layers' not in k][:60]); aus = {}
    for k in sorted(W):
        v = W[k]; n = k.replace('model.audio_tower.', 'ohr.').replace('model.language_model.', 'text.').replace('model.multi_modal_projector.', 'bruecke.').replace('lm_head.', 'kopf.')
        if '.conv.weight' in n: aus[n] = v.transpose(0, 2, 1).astype(mx.float16)
        elif v.ndim == 2 and n.endswith('.weight') and v.shape[-1] % 64 == 0 and 'embed' not in n:
            b = BITE if n.startswith('ohr') else BIT; q, s, z = mx.quantize(v.astype(mx.float16), group_size=64, bits=b); aus[n] = q; aus[n[:-6] + 'scales'] = s; aus[n[:-6] + 'biases'] = z
        else: aus[n] = v.astype(mx.float16)
        mx.eval([aus[x] for x in aus if x.startswith(n.rsplit('.', 1)[0])])
    mx.save_safetensors(f'{Z}/gewichte.safetensors', aus, metadata={'format': 'mlx', 'bits': str(BIT), 'bits_ohr': str(BITE)}); del W, aus; mx.clear_cache()
print('Grösse', os.path.getsize(f'{Z}/gewichte.safetensors')); G = mx.load(f'{Z}/gewichte.safetensors'); mx.eval(list(G.values()))
# ---------- rechnen ----------
def lin(n, x):
    b = G.get(n + '.bias')
    if n + '.scales' in G: y = mx.quantized_matmul(x, G[n + '.weight'], G[n + '.scales'], G[n + '.biases'], group_size=64, bits=BITE if n.startswith('ohr') else BIT)
    else: y = x @ G[n + '.weight'].T
    return y if b is None else y + b
def ln(n, x, e=1e-5): return mx.fast.layer_norm(x, G[n + '.weight'], G[n + '.bias'], e)
def rms(n, x): return mx.fast.rms_norm(x, G[n + '.weight'], T['rms_norm_eps'])
gelu = nn.gelu
def ohr(x):
    x = mx.array((x - x.mean()) / np.sqrt(x.var() + 1e-5))[None, :, None].astype(mx.float16)
    for i, (k, s) in enumerate(zip(A['conv_kernel'], A['conv_stride'])): n = f'ohr.subsampling.conv_layers.{i}.'; x = gelu(ln(n + 'layer_norm', mx.conv1d(x, G[n + 'conv.weight'], stride=s) + G[n + 'conv.bias']))
    x = lin('ohr.subsampling.projection', ln('ohr.subsampling.layer_norm', x)); g = A['num_conv_pos_embeddings']; x = x + gelu((mx.conv1d(x, G['ohr.encode_positions.conv.weight'], padding=g // 2, groups=A['num_conv_pos_embedding_groups']) + G['ohr.encode_positions.conv.bias'])[:, :-1]); H = A['num_attention_heads']; d = A['hidden_size'] // H; B, L, _ = x.shape
    for i in range(A['num_hidden_layers']):
        n = f'ohr.layers.{i}.'; h = ln(n + 'layer_norm', x); q, k, v = [lin(n + f'attention.{c}_proj', h).reshape(B, L, H, d).transpose(0, 2, 1, 3) for c in 'qkv']; o = mx.fast.scaled_dot_product_attention(q, k, v, scale=d ** -.5); x = x + lin(n + 'attention.out_proj', o.transpose(0, 2, 1, 3).reshape(B, L, -1)); x = x + lin(n + 'feed_forward.output_dense', gelu(lin(n + 'feed_forward.intermediate_dense', ln(n + 'final_layer_norm', x))))
        if i % 8 == 7: mx.eval(x)
    return lin('bruecke', ln('ohr.layer_norm', x))
HT = T['num_attention_heads']; DT = T.get('head_dim') or T['hidden_size'] // HT; TH = T.get('rope_theta') or (T.get('rope_parameters') or {}).get('rope_theta', 1e4)
def text(x, K):
    B, L, _ = x.shape; o = K[0][0].shape[2] if K[0] else 0; m = 'causal' if L > 1 else None
    for i in range(T['num_hidden_layers']):
        n = f'text.layers.{i}.'; h = rms(n + 'input_layernorm', x); q, k, v = [lin(n + f'self_attn.{c}_proj', h).reshape(B, L, HT, DT).transpose(0, 2, 1, 3) for c in 'qkv']; q, k = [mx.fast.rope(y, DT, traditional=False, base=TH, scale=1.0, offset=o) for y in (q, k)]
        if K[i]: k = mx.concatenate([K[i][0], k], 2); v = mx.concatenate([K[i][1], v], 2)
        K[i] = (k, v); x = x + lin(n + 'self_attn.o_proj', mx.fast.scaled_dot_product_attention(q, k, v, scale=DT ** -.5, mask=m).transpose(0, 2, 1, 3).reshape(B, L, -1)); h = rms(n + 'post_attention_layernorm', x); x = x + lin(n + 'mlp.down_proj', nn.silu(lin(n + 'mlp.gate_proj', h)) * lin(n + 'mlp.up_proj', h))
    y = lin('kopf', rms('text.norm', x[:, -1:]))[:, 0].astype(mx.float32); return y - mx.logsumexp(y, -1, keepdims=True)
E = lambda ids: G['text.embed_tokens.weight'][mx.array(ids)]
def hoere(x, strahl=1, laenge=200):
    a = ohr(x); P = mx.concatenate([E(VOR)[None], a, E(NACH)[None]] if VOR else [a, E(NACH)[None]], 1); K = [None] * T['num_hidden_layers']; y = np.array(text(P, K))[0]
    if strahl == 1:
        o = []; t = int(y.argmax())
        while t != 2 and len(o) < laenge: o.append(t); t = int(mx.argmax(text(E([t])[None], K)[0]).item())
        return [(o, 0.)]
    top = np.argsort(-y)[:strahl]; S = [([int(t)], float(y[t])) for t in top]; F = [s for s in S if s[0][-1] == 2]; S = [s for s in S if s[0][-1] != 2]; K = [(mx.repeat(k, len(S), 0), mx.repeat(v, len(S), 0)) for k, v in K]
    for _ in range(laenge):
        if not S or len(F) >= strahl and max(s[1] / len(s[0]) for s in S) < sorted((f[1] / len(f[0]) for f in F), reverse=True)[strahl - 1]: break
        Y = np.array(text(E([s[0][-1] for s in S])[:, None], K)); X = Y + np.array([s[1] for s in S])[:, None]; I = np.argsort(-X.ravel())[:2 * strahl]; N, V = [], []
        for j in I:
            b, t = divmod(int(j), X.shape[1]); h = (S[b][0] + [t], float(X[b, t]))
            if t == 2: F.append(h)
            elif len(N) < strahl: N.append(h); V.append(b)
        S = N; ix = mx.array(V); K = [(k[ix], v[ix]) for k, v in K]; mx.eval([z for kv in K for z in kv])
    return [([t for t in f[0] if t != 2], f[1]) for f in sorted(F or S, key=lambda f: -f[1] / len(f[0]))[:strahl]]
# ---------- Vorspann und Wörter ----------
from transformers import AutoTokenizer; tok = AutoTokenizer.from_pretrained(R); s = open(hf_hub_download(R, 'chat_template.jinja')).read(); print(s); au = C['audio_token_id']
q = tok.apply_chat_template([{'role': 'user', 'content': [{'type': 'audio', 'audio': 'x'}, {'type': 'language', 'language': 'kmr_latn'}]}], chat_template=s, tokenize=False, add_generation_prompt=True); ids = tok(q, add_special_tokens=False)['input_ids']; print(repr(q), ids); i = ids.index(au); VOR, NACH = ids[:i], ids[i + 1:]
V = [tok.convert_ids_to_tokens(j) for j in range(T['vocab_size'])]; json.dump(dict(vor=VOR, nach=NACH, ende=2, worte=V, bit=BIT, bit_ohr=BITE, quelle=R), open(f'{Z}/worte.json', 'w'), ensure_ascii=False); print(V[:12], V[300:320], len(V))
norm = lambda t: re.sub(r'\s+', ' ', re.sub(r"[^\w' ]|\d|_", ' ', t.lower().replace('’', "'").replace('`', "'").replace('í', 'î').replace('ı', 'i').replace('i̇', 'i'))).strip()
def dist(a, b):
    d = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        q = d[0]; d[0] = i
        for j, y in enumerate(b, 1): q, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, q + (x != y))
    return d[-1]
D = json.load(open('saetze.json')); tf = tarfile.open(hf_hub_download('fsicoli/common_voice_22_0', 'audio/kmr/dev/kmr_dev_0.tar', repo_type='dataset')); N = {os.path.basename(m.name): m for m in tf.getmembers() if m.isfile()}
ton = lambda f: np.frombuffer(subprocess.run(['ffmpeg', '-v', 'quiet', '-i', '-', '-ar', '16000', '-ac', '1', '-f', 'f32le', '-'], input=tf.extractfile(N[f]).read(), capture_output=True).stdout, np.float32).copy(); X = [(f, norm(t), ton(f)) for f, t in D]
def alles(strahl, zahl=250):
    w = n = g = 0; aus = []; t0 = time.time()
    for f, r, x in X[:zahl]: L = [(norm(tok.decode(o, skip_special_tokens=True)), round(p, 3), len(o)) for o, p in hoere(x, strahl)]; h = L[0][0]; w += dist(r.split(), h.split()); n += len(r.split()); g += r == h; aus.append([f, r, L])
    t = time.time() - t0; print(f'ERGEBNIS mlx {BITE}/{BIT} Bit, Strahl {strahl}: {100 * w / n:.2f} % Wortfehler, {g} von {len(aus)} ganz richtig, {t:.0f} s für {sum(len(x) for *_, x in X[:zahl]) / 16000:.0f} s Ton, Speicher {mx.get_peak_memory() / 1e9:.2f} GB', flush=True); return aus
alles(1); json.dump(alles(8), open(f'gehoer/mlx-{BITE}-{BIT}-strahl8.json', 'w'), ensure_ascii=False)
json.dump(dict(datei=X[0][0], ton=[round(float(v), 5) for v in X[0][2][:80000]], ids=[int(t) for t in hoere(X[0][2][:80000])[0][0]]), open(f'{Z}/probe.json', 'w'))
