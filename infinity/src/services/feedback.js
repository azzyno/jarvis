/* Haptik und Systemklänge – beides abschaltbar, Klänge standardmässig aus.
   Klänge werden synthetisiert (WebAudio), keine Dateien, nichts wird geladen.
   Haptik: Android über navigator.vibrate; iPhone (Safari 18+) über den nativen Schalter, der beim Umschalten ein Haptik-Signal auslöst. */

export function createFeedback({ store }) {
  let ac = null, sw = null;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
  function haptic(kind = 'light') {
    if (!store.settings().haptics) return;
    if (navigator.vibrate) { navigator.vibrate(kind === 'warn' ? [12, 40, 12] : kind === 'medium' ? 14 : 8); return; }
    if (ios) {
      if (!sw) { sw = document.createElement('label'); sw.setAttribute('aria-hidden', 'true'); sw.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;pointer-events:none';
        const i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); i.tabIndex = -1; sw.append(i); document.body.append(sw); }
      sw.click();
    }
  }
  function sound(kind = 'tap') {
    if (!store.settings().sounds) return;
    try {
      ac = ac || new (globalThis.AudioContext || globalThis.webkitAudioContext)();
      if (ac.state === 'suspended') ac.resume();
      const t = ac.currentTime, g = ac.createGain(), o = ac.createOscillator(), f = ac.createBiquadFilter();
      const P = { tap: [1320, 1320, .025, .05], open: [660, 990, .05, .35], close: [990, 560, .045, .28], listen: [520, 780, .05, .22], warn: [220, 196, .06, .4] }[kind] || [880, 880, .03, .1];
      o.type = kind === 'warn' ? 'triangle' : 'sine'; o.frequency.setValueAtTime(P[0], t); o.frequency.exponentialRampToValueAtTime(P[1], t + P[3] * .8);
      f.type = 'lowpass'; f.frequency.value = 2600;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(P[2], t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + P[3]);
      o.connect(f).connect(g).connect(ac.destination); o.start(t); o.stop(t + P[3] + .05);
    } catch (e) {}
  }
  return { haptic, sound, both: (k, s) => { haptic(k); sound(s || k); } };
}
