/* JARVIS · Grafikmodi (SINGULARITY OS, Phase 1)
   CINEMATIC · BALANCED · PERFORMANCE – automatisch nach Gerät erkannt, manuell umschaltbar.
   Wird vor city3d.js geladen; 3D-Welt, Skyline-Panels, Flugzeuge und Satelliten lesen GFX.p. */
(() => {
  const KEY = 'jv_gfx';
  const MODES = {
    CINEMATIC:   { name: 'Cinematic',   sse: 6,  sseSwiss: 8,  dpr: 2,   msaa: 4, fog: true,  planes: 60, panels: 8, sats: 400, cache: 512, trails: true,  intro: 11, fps: 0 },
    BALANCED:    { name: 'Balanced',    sse: 12, sseSwiss: 16, dpr: 1.5, msaa: 2, fog: true,  planes: 30, panels: 6, sats: 160, cache: 192, trails: true,  intro: 8,  fps: 0 },
    PERFORMANCE: { name: 'Performance', sse: 12, sseSwiss: 16, dpr: 1.5,   msaa: 1, fog: false, planes: 12, panels: 4, sats: 40, cache: 96,  trails: false, intro: 4,  fps: 30 },
    BATTERY:     { name: 'Battery Saver', sse: 32, sseSwiss: 36, dpr: 1, msaa: 1, fog: false, planes: 6, panels: 4, sats: 0, cache: 64, trails: false, intro: 3, fps: 20 },
  };
  const mobile = matchMedia('(max-width:700px)').matches || /iPhone|iPad|Android/.test(navigator.userAgent);
  function detect() {
    const mem = navigator.deviceMemory || 8, cores = navigator.hardwareConcurrency || 4;
    const save = navigator.connection && navigator.connection.saveData;
    if (save || mem <= 2 || cores <= 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return 'PERFORMANCE';
    if (/iPhone|iPod/.test(navigator.userAgent)) return 'PERFORMANCE';   // iPhone: Safari beendet Seiten mit zu viel Grafikspeicher
    if (mobile) return 'BALANCED';
    return cores >= 8 && mem >= 8 ? 'CINEMATIC' : 'BALANCED';
  }
  let manual = null; try { manual = localStorage.getItem(KEY); } catch (e) {}
  if (!MODES[manual]) manual = null;
  let mode = manual || detect(), downgraded = false;
  const subs = new Set();

  /* Auf einen laufenden Cesium-Viewer anwenden (ohne Neustart) */
  function apply(viewer, tileset, google) {
    const p = MODES[mode];
    if (!viewer || viewer.isDestroyed()) return;
    const dpr = devicePixelRatio || 1;
    viewer.useBrowserRecommendedResolution = false;
    viewer.resolutionScale = Math.min(dpr, p.dpr) / dpr;
    try { viewer.scene.msaaSamples = p.msaa; } catch (e) {}
    viewer.scene.fog.enabled = p.fog;
    viewer.targetFrameRate = p.fps || undefined;
    if (tileset) tileset.maximumScreenSpaceError = google ? p.sse : p.sseSwiss;
    viewer.scene.requestRender();
  }
  function set(m, byUser) {
    if (!MODES[m]) return;
    mode = m;
    if (byUser) { manual = m; try { localStorage.setItem(KEY, m); } catch (e) {} }
    subs.forEach(f => { try { f(mode, MODES[mode]); } catch (e) {} });
  }
  function auto() { manual = null; try { localStorage.removeItem(KEY); } catch (e) {} set(detect()); }

  /* Laufzeit-Wächter: Im Automatik-Modus eine Stufe zurück, wenn es dauerhaft ruckelt */
  let fr = [], last = 0;
  function watch(now) {
    requestAnimationFrame(watch);
    if (document.hidden || manual || downgraded || !document.body.classList.contains('sk-ready')) { last = now; return; }
    if (last) fr.push(now - last); last = now;
    if (fr.length < 240) return;
    const avg = fr.reduce((a, b) => a + b, 0) / fr.length; fr = [];
    if (avg > 1000 / 22 && mode !== 'PERFORMANCE') { downgraded = true; set(mode === 'CINEMATIC' ? 'BALANCED' : 'PERFORMANCE'); window.APP && APP.toast && APP.toast('Grafik automatisch auf ' + MODES[mode].name + ' gestellt, damit es flüssig bleibt.'); }
  }
  requestAnimationFrame(watch);

  window.GFX = {
    MODES, mobile,
    get mode() { return mode; }, get p() { return MODES[mode]; }, get manual() { return manual; }, detected: detect,
    set: m => set(m, true), auto, apply, on: f => subs.add(f),
  };
})();
