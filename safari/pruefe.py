"""Echtes Safari auf einem Mac: Musikvideo mit Ton schreiben, Auto freistellen. Seite: der öffentliche Testlink, Bilder und Lied frei."""
import platform, base64, json, os, re, subprocess, time, sys
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.common.action_chains import ActionChains
from selenium.webdriver.support.ui import WebDriverWait as W
B = 'https://azzyno.github.io/jarvis/infinity/'; H = os.getcwd(); os.makedirs('safari/aus', exist_ok=True); E = {}
d = webdriver.Safari(); d.set_window_size(900, 1000); d.set_script_timeout(120); print(d.capabilities.get('browserVersion'), d.capabilities.get('platformVersion') or ''); E['safari'] = d.capabilities.get('browserVersion')
def bild(n): d.save_screenshot(f'safari/aus/{n}-{platform.machine()}.png')
def datei(l, *p):
    """Dateien als Bytes in die Seite geben: Was der Treiber selbst übergibt, darf Safari im Prüflauf nicht lesen"""
    i = W(d, 40).until(lambda x: x.find_element(By.CSS_SELECTOR, f'input[aria-label="{l}"]')); d.execute_script("window.__D=[];if(!window.__T){window.__T=[];new MutationObserver(M=>M.forEach(m=>m.addedNodes.forEach(n=>{if(n.nodeType===1&&/toast/.test(n.className+(n.parentElement||{}).className))__T.push(n.textContent)}))).observe(document.body,{childList:true,subtree:true})}")
    for x in p:
        b = base64.b64encode(open(os.path.join(H, x), 'rb').read()).decode(); d.execute_script("window.__B=''")
        for k in range(0, len(b), 400000): d.execute_script("window.__B+=arguments[0]", b[k:k + 400000])
        d.execute_script("const r=atob(window.__B),u=new Uint8Array(r.length);for(let i=0;i<r.length;i++)u[i]=r.charCodeAt(i);window.__D.push(new File([u],arguments[0],{type:arguments[1]}));window.__B=''", os.path.basename(x), 'audio/mpeg' if x.endswith('mp3') else 'image/jpeg')
    E.setdefault('gegeben', []).append(d.execute_script("const t=new DataTransfer();window.__D.forEach(f=>t.items.add(f));arguments[0].files=t.files;const n=arguments[0].files.length;arguments[0].dispatchEvent(new Event('change',{bubbles:true}));return n", i))
def knopf(t, s=60): W(d, s).until(lambda x: [b for b in x.find_elements(By.CSS_SELECTOR, 'main button') if b.text.strip() == t and b.is_enabled()])[0].click()
def da(t, s=60): W(d, s).until(lambda x: t in x.find_element(By.TAG_NAME, 'main').text)
def holen(js, n):
    b = d.execute_async_script("const ja=arguments[arguments.length-1];(async()=>{" + js + "})().then(ja,e=>ja('FEHLER '+e))"); 
    if not b or b.startswith('FEHLER'): raise Exception(b)
    open(n, 'wb').write(base64.b64decode(b)); return n
try:
    d.get(B + '#/video'); E['kann'] = d.execute_async_script("const ja=arguments[0];(async()=>{const o={VideoEncoder:!!self.VideoEncoder,AudioEncoder:!!self.AudioEncoder};if(self.AudioEncoder)o.aac=(await AudioEncoder.isConfigSupported({codec:'mp4a.40.2',sampleRate:48000,numberOfChannels:2,bitrate:192000})).supported;if(self.VideoEncoder)o.h264=(await VideoEncoder.isConfigSupported({codec:'avc1.640028',width:1080,height:1920,bitrate:9e6,framerate:25,avc:{format:'avc'}})).supported;return JSON.stringify(o)})().then(ja,e=>ja('FEHLER '+e))"); print(E['kann'])
    datei('Lied wählen', 'aus/gesang/ballade.mp3'); da('Schläge in der Minute', 240); datei('Bilder und Clips wählen', 'schnitt/auto-1.jpg', 'schnitt/see-2.jpg', 'schnitt/nacht-1.jpg'); da('3 Aufnahmen'); knopf('15 s'); time.sleep(2); bild('video'); t = time.time(); d.execute_script("const o=URL.createObjectURL;URL.createObjectURL=b=>{if(b&&b.type==='video/mp4')window.__F=b;return o.call(URL,b)}"); knopf('Video drehen'); W(d, 600).until(lambda x: x.find_elements(By.CSS_SELECTOR, '.mv video')); E['drehen_s'] = round(time.time() - t, 1)
    f = holen("const b=window.__F,r=new FileReader();return await new Promise(j=>{r.onload=()=>j(r.result.split(',')[1]);r.readAsDataURL(b)})", f'safari/aus/film-{platform.machine()}.mp4'); b = open(f, 'rb').read(); E['film'] = {'kB': len(b) // 1000, 'avc1': b.count(b'avc1'), 'mp4a': b.count(b'mp4a'), 'mass': d.execute_script("const v=document.querySelector('.mv video');return [v.videoWidth,v.videoHeight,v.duration]")}; E['spielt'] = d.execute_async_script("const ja=arguments[0],v=document.querySelector('.mv video');v.muted=true;v.play().then(()=>setTimeout(()=>ja(v.currentTime),2500),e=>ja('FEHLER '+e))")
except Exception as e: E['video_fehler'] = [str(e)[:300], d.execute_script('return window.__T||[]')]; bild('video-fehler')
print(json.dumps(E, ensure_ascii=False), flush=True)
try:
    d.get('about:blank'); d.get(B + '#/foto'); datei('Foto wählen', 'schnitt/auto-2.jpg'); t = time.time(); da('Fahr mit dem Finger', 240); E['sehen_s'] = round(time.time() - t, 1); c = d.find_element(By.CSS_SELECTOR, '.fs-bild'); w, h = c.size['width'], c.size['height']; A = ActionChains(d); A.move_to_element_with_offset(c, int(-.38 * w), int(.1 * h)).click_and_hold().move_to_element_with_offset(c, 0, int(-.05 * h)).move_to_element_with_offset(c, int(.35 * w), 0).release().perform(); t = time.time(); knopf('Weiter', 120); E['schneiden_s'] = round(time.time() - t, 1); time.sleep(2); bild('foto'); holen("const c=document.querySelector('.fs-bild');return c.toDataURL('image/jpeg',.9).split(',')[1]", f'safari/aus/foto-{platform.machine()}.jpg')
except Exception as e: E['foto_fehler'] = [str(e)[:300], d.execute_script('return window.__T||[]')]; bild('foto-fehler')
print(json.dumps(E, ensure_ascii=False), flush=True)
try:
    d.get('about:blank'); d.get(B + '#/'); time.sleep(12); E['webgl'] = d.execute_script("const g=document.createElement('canvas').getContext('webgl2');return g?g.getParameter(g.VERSION):null"); t = time.time(); E['flug_start'] = d.execute_async_script("const ja=arguments[0];import('./src/os.js').then(m=>m.OS.fliege({name:'Thun',text:'',lat:46.7597,lon:7.629})).then(ja,e=>ja('FEHLER '+e))"); W(d, 200).until(lambda x: x.find_elements(By.CSS_SELECTOR, '.flug[data-fertig][data-da]')); E['flug_s'] = round(time.time() - t, 1); E['dreiecke'] = d.find_element(By.CSS_SELECTOR, '.flug').get_attribute('data-dreiecke'); time.sleep(15); bild('flug')
except Exception as e: E['flug_fehler'] = str(e)[:400]; bild('flug-fehler')
E['stand']='inf-36.0.4'; json.dump(E, open(f'safari/aus/ergebnis-{platform.machine()}.json', 'w'), ensure_ascii=False, indent=1); d.quit()
