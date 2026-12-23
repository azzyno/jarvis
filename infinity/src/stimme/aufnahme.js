/* Tonaufnahme im Audio-Takt: auf 16 kHz umrechnen, in Stücken von 512 Werten weitergeben */
class Aufnahme extends AudioWorkletProcessor { constructor() { super(); this.f = new Float32Array(512); this.n = 0; this.r = sampleRate / 16000; this.pos = 0; this.alt = 0; this.sum = 0; this.z = 0; }
  process(E) { const x = E[0] && E[0][0]; if (!x) return true; for (let i = 0; i < x.length; i++) { this.sum += x[i]; this.z++; this.pos++; if (this.pos >= this.r) { this.pos -= this.r; this.f[this.n++] = this.sum / this.z; this.sum = 0; this.z = 0; if (this.n === 512) { this.port.postMessage(this.f); this.f = new Float32Array(512); this.n = 0; } } } return true; } }
registerProcessor('jarvis-aufnahme', Aufnahme);
