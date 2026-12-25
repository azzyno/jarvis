/* Ressourcenmanager (GPU-Governor).
   Grundregeln, von Anfang an statt nachträglich:
   1. Höchstens EIN aktiver WebGL-Kontext. Wer einen Kontext will, braucht eine Zuteilung (lease).
      Eine neue Zuteilung beendet die vorherige vollständig.
   2. Jede Zuteilung meldet ihren geschätzten Grafikspeicher. Über dem Budget wird abgelehnt.
   3. Qualitätsstufen mit Hysterese: zu langsame Bilder → Stufe runter; lange stabil → Stufe rauf.
   4. Unsichtbare Seite → alles pausiert. Kontextverlust → Rückfallgestalt, Oberfläche läuft weiter. */

export const TIERS = {
  hoch:       { label: 'Hoch',        scale: 1.0,  maxDpr: 2,    fps: 60 },
  ausgewogen: { label: 'Ausgewogen',  scale: .8,   maxDpr: 1.5,  fps: 60 },
  sparsam:    { label: 'Sparsam',     scale: .6,   maxDpr: 1.0,  fps: 30 },
};
const ORDER = ['sparsam', 'ausgewogen', 'hoch'];

export function detectDevice(nav = navigator, win = globalThis) {
  const ua = nav.userAgent || '';
  const ios = /iPhone|iPad|iPod/.test(ua) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1);
  const mobile = ios || /Android|Mobile/i.test(ua) || (win.matchMedia && win.matchMedia('(pointer:coarse)').matches);
  return { ios, mobile, dpr: win.devicePixelRatio || 1, memoryGB: nav.deviceMemory || null, cores: nav.hardwareConcurrency || null };
}

/* Laborschalter nur für lokale Tests mit Software-Grafik (localStorage inf:labor = 1): kein Leistungsrückfall */
const LAB = (() => { try { return localStorage.getItem('inf:labor') === '1'; } catch (e) { return false; } })();
export function createResources({ bus, log, device = detectDevice(), guard, store }) {
  const budgetMB = device.ios ? 160 : device.mobile ? 220 : 600;    // Grafik-Budget für INFINITY selbst
  const s = store.settings();
  let tier = s.quality !== 'auto' && TIERS[s.quality] ? s.quality : (guard.safe ? 'sparsam' : device.mobile ? 'ausgewogen' : 'hoch');
  let auto = s.quality === 'auto';
  let lease = null, contextsLive = 0, contextsTotal = 0, lastShift = 0, good = 0, frameMs = 0, paused = document.hidden;
  let overload = 0, overloaded = false;

  function setTier(t, why) {
    if (!TIERS[t] || t === tier) return;
    tier = t; lastShift = performance.now(); good = 0;
    log.info('gpu', `Qualität ${TIERS[t].label} (${why})`);
    bus.emit('gpu:tier', { tier, ...TIERS[tier] });
  }

  const api = {
    schont: false,
    budgetMB, device,
    tier: () => tier,
    params: () => ({ tier, ...TIERS[tier], dpr: Math.min(device.dpr, TIERS[tier].maxDpr) * TIERS[tier].scale, paused }),
    allowed3d: () => store.settings().entity3d && !guard.hold3d && !overloaded,
    /** Grafikkontext anfordern. owner: Name; mb: geschätzter Speicher; release: beendet den Kontext vollständig */
    request(owner, mb, release) {
      if (!api.allowed3d()) return { ok: false, reason: guard.hold3d ? 'pausiert nach Absturz' : overloaded ? 'Leistungsrückfall' : '3D ausgeschaltet' };
      if (mb > budgetMB) return { ok: false, reason: `Budget überschritten (${mb}/${budgetMB} MB)` };
      if (lease && lease.owner !== owner) { log.info('gpu', `Kontext von ${lease.owner} freigegeben für ${owner}`); api.release(lease.id); }
      const id = Math.random().toString(36).slice(2);
      lease = { id, owner, mb, release, at: Date.now() };
      bus.emit('gpu:lease', { owner, mb });
      return { ok: true, id };
    },
    release(id) {
      if (!lease || lease.id !== id) return;
      const l = lease; lease = null;
      try { l.release && l.release(); } catch (e) { log.error('gpu', e); }
      bus.emit('gpu:lease', null);
    },
    contextCreated() { contextsLive++; contextsTotal++; },
    contextDestroyed() { contextsLive = Math.max(0, contextsLive - 1); },
    /** Renderer melden ihre mittlere Bildzeit (ms). Daraus folgt die automatische Qualitätsstufe. */
    report(ms) {
      frameMs = ms; if (paused) return;
      /* Leistungsrückfall: kann das Gerät selbst die sparsamste Stufe nicht flüssig zeichnen (> 120 ms pro Bild, 3 Messungen),
         wird 3D für diese Sitzung beendet – die ruhige CSS-Gestalt übernimmt, Prozessor und Akku werden entlastet. */
      if (tier === 'sparsam' && ms > 120 && !LAB) { if (++overload >= 3 && !overloaded) { overloaded = true; log.warn('gpu', `Leistungsrückfall: ${ms.toFixed(0)} ms pro Bild`); bus.emit('gpu:overload', ms); if (lease) api.release(lease.id); } } else overload = 0;
      if (!auto) return;
      const target = 1000 / TIERS[tier].fps, t = performance.now(), i = ORDER.indexOf(tier);
      /* 30 Bilder pro Sekunde sind auf dem iPhone oft der Stromsparmodus, kein schwaches Gerät: erst deutlich darunter wird gespart */
      if (ms > Math.max(target * 1.6, 42) && t - lastShift > 4000 && i > 0) return setTier(ORDER[i - 1], `${ms.toFixed(1)} ms pro Bild`);
      if (ms < Math.max(target * 1.1, 36)) { if (++good > 8 && t - lastShift > 20000 && i < ORDER.length - 1 && !(guard.safe && ORDER[i + 1] === 'hoch')) setTier(ORDER[i + 1], 'stabil'); } else good = 0;
    },
    setQuality(q) { auto = q === 'auto'; store.set({ quality: q }); if (!auto) setTier(q, 'Einstellung'); else bus.emit('gpu:tier', { tier, ...TIERS[tier] }); },
    snapshot: () => ({ tier, auto, overloaded, budgetMB, lease: lease && { owner: lease.owner, mb: lease.mb }, contextsLive, contextsTotal, frameMs: +frameMs.toFixed(1), paused, safe: guard.safe, hold3d: guard.hold3d, crashes: guard.crashes, device }),
  };
  document.addEventListener('visibilitychange', () => { paused = document.hidden; bus.emit('gpu:paused', paused); });
  return api;
}
