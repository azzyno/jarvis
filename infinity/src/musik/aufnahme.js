/* Nimmt den Ton ungefiltert vom Mikrofon ab und merkt sich, wann das erste Stück kam */
registerProcessor('aufnahme', class extends AudioWorkletProcessor { process(e) { const x = e[0] && e[0][0]; if (x) { const k = x.slice(); this.port.postMessage({ x: k, t: currentTime }, [k.buffer]); } return true; } });
