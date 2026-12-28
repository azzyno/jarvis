"""Mischung in drei Spuren teilen: Die Schätzungen des Modells dienen nur als Maske. So ergibt die Summe der Spuren wieder genau die Mischung."""
import sys, subprocess, json, numpy as np
R, N, H = 48000, 4096, 1024
def lies(f): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '2', '-ar', str(R), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2).astype(np.float64)
W = np.hanning(N + 1)[:N]
def st(x): x = np.pad(x, (N, N + H)); return np.stack([np.fft.rfft(x[i:i + N] * W) for i in range(0, len(x) - N, H)])
def ist(S, n):
    y = np.zeros(len(S) * H + N); w = np.zeros_like(y)
    for i, s in enumerate(S): y[i * H:i * H + N] += np.fft.irfft(s, N) * W; w[i * H:i * H + N] += W * W
    return (y / np.maximum(w, 1e-3))[N:N + n]
n, ziel = sys.argv[1], sys.argv[2]; m, d, b = lies(f'/tmp/r/{n}.wav'), lies('/tmp/r/drums.wav'), lies('/tmp/r/bass.wav'); L = min(map(len, (m, d, b))); aus = {k: np.zeros((L, 2)) for k in ('schlag', 'bass', 'rest')}
for c in (0, 1):
    X, D, B = st(m[:L, c]), np.abs(st(d[:L, c])), np.abs(st(b[:L, c])); A = np.abs(X); Q = np.maximum(A - np.hypot(D, B), 0); T = D ** 2 + B ** 2 + Q ** 2 + 1e-9
    aus['schlag'][:, c] = ist(X * D ** 2 / T, L); aus['bass'][:, c] = ist(X * B ** 2 / T, L); aus['rest'][:, c] = m[:L, c] - aus['schlag'][:, c] - aus['bass'][:, c]
g = .89 / max(1e-6, np.abs(m).max()); info = {'pegel': {}}
for k, x in aus.items():
    info['pegel'][k] = round(float(10 * np.log10((x ** 2).mean() / (m ** 2).mean())), 1); p = subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(R), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '128k', f'{ziel}/{n}-{k}.mp3'], input=(x * g).astype(np.float32).tobytes(), check=True)
# Tempo aus dem Schlagzeug: Einsätze, Autokorrelation
s = np.abs(np.diff(np.log1p(20 * np.abs(st(aus['schlag'].mean(1) + aus['bass'].mean(1)))), axis=0)); o = np.maximum(s, 0).sum(1); o = o - o.mean(); ac = np.correlate(o, o, 'full')[len(o):]; fs = R / H; best = max(((ac[int(round(fs * 60 / t)) - 1] + .5 * ac[int(round(2 * fs * 60 / t)) - 1], t) for t in np.arange(60, 180, .25))); info.update(bpm=float(best[1]), dauer=round(L / R, 2)); json.dump(info, open(f'{ziel}/{n}.json', 'w')); print('BETT', n, info)
