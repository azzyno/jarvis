"""Echtes Safari auf einem Mac: Musikvideo mit Ton schreiben, Auto freistellen. Seite: der öffentliche Testlink, Bilder und Lied frei."""
import base64, json, os, re, subprocess, time, sys
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.common.action_chains import ActionChains
from selenium.webdriver.support.ui import WebDriverWait as W
B = 'https://azzyno.github.io/jarvis/infinity/'; H = os.getcwd(); os.makedirs('safari/aus', exist_ok=True); E = {}
d = webdriver.Safari(); d.set_window_size(900, 1000); d.set_script_timeout(120); print(d.capabilities.get('browserVersion'), d.capabilities.get('platformVersion') or ''); E['safari'] = d.capabilities.get('browserVersion')
def bild(n): d.save_screenshot(f'safari/aus/{n}.png')
def datei(l, *p):
    i = W(d, 40).until(lambda x: x.find_element(By.CSS_SELECTOR, f'input[aria-label="{l}"]')); d.execute_script("arguments[0].hidden=false;arguments[0].style.cssText='display:block;width:200px;height:40px;opacity:1'", i); i.send_keys('\n'.join(os.path.join(H, x) for x in p))
def knopf(t, s=60): W(d, s).until(lambda x: [b for b in x.find_elements(By.CSS_SELECTOR, 'main button') if b.text.strip() == t and b.is_enabled()])[0].click()
def da(t, s=60): W(d, s).until(lambda x: t in x.find_element(By.TAG_NAME, 'main').text)
def holen(js, n):
    b = d.execute_async_script("const ja=arguments[arguments.length-1];(async()=>{" + js + "})().then(ja,e=>ja('FEHLER '+e))"); 
    if not b or b.startswith('FEHLER'): raise Exception(b)
    open(n, 'wb').write(base64.b64decode(b)); return n
try:
    d.get(B + '#/video'); E['kann'] = d.execute_async_script("const ja=arguments[0];(async()=>{const o={VideoEncoder:!!self.VideoEncoder,AudioEncoder:!!self.AudioEncoder};if(self.AudioEncoder)o.aac=(await AudioEncoder.isConfigSupported({codec:'mp4a.40.2',sampleRate:48000,numberOfChannels:2,bitrate:192000})).supported;if(self.VideoEncoder)o.h264=(await VideoEncoder.isConfigSupported({codec:'avc1.640028',width:1080,height:1920,bitrate:9e6,framerate:25,avc:{format:'avc'}})).supported;return JSON.stringify(o)})().then(ja,e=>ja('FEHLER '+e))"); print(E['kann'])
    datei('Lied wählen', 'aus/gesang/ballade.mp3'); da('Schläge in der Minute', 90); datei('Bilder und Clips wählen', 'schnitt/auto-1.jpg', 'schnitt/see-2.jpg', 'schnitt/nacht-1.jpg'); da('3 Aufnahmen'); knopf('15 s'); time.sleep(2); bild('video'); t = time.time(); knopf('Video drehen'); W(d, 600).until(lambda x: x.find_elements(By.CSS_SELECTOR, '.mv video')); E['drehen_s'] = round(time.time() - t, 1)
    f = holen("const v=document.querySelector('.mv video'),b=await(await fetch(v.src)).blob(),r=new FileReader();return await new Promise(j=>{r.onload=()=>j(r.result.split(',')[1]);r.readAsDataURL(b)})", 'safari/aus/film.mp4'); b = open(f, 'rb').read(); E['film'] = {'kB': len(b) // 1000, 'avc1': b.count(b'avc1'), 'mp4a': b.count(b'mp4a'), 'mass': d.execute_script("const v=document.querySelector('.mv video');return [v.videoWidth,v.videoHeight,v.duration]")}; E['spielt'] = d.execute_async_script("const ja=arguments[0],v=document.querySelector('.mv video');v.muted=true;v.play().then(()=>setTimeout(()=>ja(v.currentTime),2500),e=>ja('FEHLER '+e))")
except Exception as e: E['video_fehler'] = str(e)[:400]; bild('video-fehler')
print(json.dumps(E, ensure_ascii=False), flush=True)
try:
    d.get('about:blank'); d.get(B + '#/foto'); datei('Foto wählen', 'schnitt/auto-2.jpg'); t = time.time(); da('Fahr mit dem Finger', 240); E['sehen_s'] = round(time.time() - t, 1); c = d.find_element(By.CSS_SELECTOR, '.fs-bild'); w, h = c.size['width'], c.size['height']; A = ActionChains(d); A.move_to_element_with_offset(c, int(-.38 * w), int(.1 * h)).click_and_hold().move_to_element_with_offset(c, 0, int(-.05 * h)).move_to_element_with_offset(c, int(.35 * w), 0).release().perform(); t = time.time(); knopf('Weiter', 120); E['schneiden_s'] = round(time.time() - t, 1); time.sleep(2); bild('foto'); holen("const c=document.querySelector('.fs-bild');return c.toDataURL('image/jpeg',.9).split(',')[1]", 'safari/aus/foto.jpg')
except Exception as e: E['foto_fehler'] = str(e)[:400]; bild('foto-fehler')
print(json.dumps(E, ensure_ascii=False), flush=True)
try:
    d.get('about:blank'); d.get(B + '#/'); time.sleep(12); t = time.time(); E['flug_start'] = d.execute_async_script("const ja=arguments[0];import('./src/os.js').then(m=>m.OS.fliege({name:'Thun',text:'',lat:46.7597,lon:7.629})).then(ja,e=>ja('FEHLER '+e))"); W(d, 200).until(lambda x: x.find_elements(By.CSS_SELECTOR, '.flug[data-fertig][data-da]')); E['flug_s'] = round(time.time() - t, 1); E['dreiecke'] = d.find_element(By.CSS_SELECTOR, '.flug').get_attribute('data-dreiecke'); time.sleep(15); bild('flug')
except Exception as e: E['flug_fehler'] = str(e)[:400]; bild('flug-fehler')
print(json.dumps(E, ensure_ascii=False)); json.dump(E, open('safari/aus/ergebnis.json', 'w'), ensure_ascii=False, indent=1); d.quit()
