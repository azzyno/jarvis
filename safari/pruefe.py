"""Echtes Safari auf einem Mac: neue Oberfläche. Seite: der öffentliche Testlink. Keine persönlichen Daten."""
import json, os, platform, time
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait as W
B = 'https://azzyno.github.io/jarvis/infinity/'; M = platform.machine(); os.makedirs('safari/aus', exist_ok=True); E = {}
d = webdriver.Safari(); d.set_script_timeout(60); E['safari'] = d.capabilities.get('browserVersion'); js = d.execute_script
def bild(n): d.save_screenshot(f'safari/aus/neu-{n}-{M}.png')
def mess(sek): return d.execute_async_script("const ja=arguments[1],T=[];let l=0,t0=performance.now();requestAnimationFrame(function f(j){if(l)T.push(j-l);l=j;j-t0<arguments[0]*1000?requestAnimationFrame(f):(T.sort((a,b)=>a-b),ja({bilder:T.length,mittel:T.reduce((a,b)=>a+b,0)/T.length,p95:T[Math.floor(T.length*.95)],max:T[T.length-1]}))}.bind(null))".replace("arguments[0]*1000", str(sek * 1000)), sek)
for name, w, h in [('computer', 1280, 860), ('schmal', 480, 940)]:
    try:
        d.set_window_size(w, h); d.get('about:blank'); t = time.time(); d.get(B + '#/'); W(d, 90).until(lambda x: js("return document.documentElement.dataset.ready==='1'")); a = {'bereit_s': round(time.time() - t, 1)}
        try: W(d, 40).until(lambda x: js("return document.body.dataset.kugel==='da'"))
        except Exception: pass
        time.sleep(6); a['kugel'] = js("return JSON.parse(JSON.stringify(INFINITY.state().kugel))"); a['build'] = js("return INFINITY.state().build"); a['webgl'] = js("const g=document.createElement('canvas').getContext('webgl2');const e=g&&g.getExtension('WEBGL_debug_renderer_info');return g?g.getParameter(e?e.UNMASKED_RENDERER_WEBGL:g.VERSION):null"); a['fenster'] = js("return [innerWidth,innerHeight]"); bild(name + '-start')
        a['takt'] = mess(4)
        if js("return document.body.dataset.leiste") == 'zu': js("document.getElementById('menue').click()"); time.sleep(1.5); bild(name + '-leiste')
        for r in ['#/finanzen', '#/welt/alltag', '#/studio/neu/bild', '#/karte', '#/raum/erde', '#/']:
            t = time.time(); js("location.hash=arguments[0]", r); n = r[2:].split('/')[0] or 'home'; W(d, 60).until(lambda x: js("return document.body.dataset.route") == n); a[r] = round(time.time() - t, 2); time.sleep(5 if 'raum' in r or 'karte' in r else 1.2); bild(name + '-' + (r[2:].replace('/', '_') or 'zurueck'))
        js("INFINITY.handle('Wie viel ist 12 mal 12?')"); time.sleep(4); bild(name + '-antwort'); a['fehler'] = js("return INFINITY.state().errors")
    except Exception as e: a = {**locals().get('a', {}), 'abbruch': str(e)[:300]}; bild(name + '-abbruch')
    E[name] = a; print(json.dumps(E, ensure_ascii=False), flush=True)
json.dump(E, open(f'safari/aus/neu-{M}.json', 'w'), ensure_ascii=False, indent=1); d.quit()
