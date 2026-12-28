"""Warum hakt es in echtem Safari? 1) Rechenkern ONNX je Modell und Optimierungsstufe. 2) Videoschreiber: Warteschlange, Reihenfolge, Tempo je Betriebsart."""
import json, os, platform
from selenium import webdriver
os.makedirs('safari/aus', exist_ok=True); d = webdriver.Safari(); d.set_window_size(900, 1000); d.set_script_timeout(240); E = {'chip': platform.machine(), 'safari': d.capabilities.get('browserVersion')}; d.get('https://azzyno.github.io/jarvis/infinity/#/foto')
def js(n, code):
    try: E[n] = d.execute_async_script("const ja=arguments[arguments.length-1];(async()=>{" + code + "})().then(ja,e=>ja('FEHLER '+(e&&e.message||e)))")
    except Exception as x: E[n] = 'ZEIT ' + str(x)[:120]
    print(n, json.dumps(E[n], ensure_ascii=False)[:600], flush=True)
B = "const ort=await import('/jarvis/infinity/vendor/ort/ort.wasm.min.mjs');ort.env.wasm.numThreads=1;ort.env.wasm.wasmPaths=location.origin+'/jarvis/infinity/vendor/ort/';"
for m, inp in (('schnitt/bild', "{pixel_values:new ort.Tensor('float32',new Float32Array(3*1048576),[1,3,1024,1024])}"), ('tiefe/tiefe', "{[S.inputNames[0]]:new ort.Tensor('float32',new Float32Array(3*392*392).fill(.3),[1,3,392,392])}")):
    for g in ('all', 'extended', 'basic', 'disabled'):
        js(f'{m} {g}', B + f"let t=performance.now();const S=await ort.InferenceSession.create(location.origin+'/jarvis/infinity/assets/{m}.onnx',{{executionProviders:['wasm'],graphOptimizationLevel:'{g}'}});const l=performance.now()-t;t=performance.now();const I={inp};if(!(S.inputNames[0] in I)){{I[S.inputNames[0]]=Object.values(I)[0];}}const r=await S.run({{[S.inputNames[0]]:I[S.inputNames[0]]}});const o=r[S.outputNames[0]];return ['geht',Math.round(l),Math.round(performance.now()-t),o.dims.join(),+o.data[5]]")
for art in ('quality', 'realtime'):
    for c, w, h in (('avc1.640028', 1080, 1920), ('avc1.4d0028', 1080, 1920), ('avc1.42001f', 720, 1280)):
        js(f'film {art} {c} {w}', f"const O=[],Q=[];let f=null;const V=new VideoEncoder({{output(k){{O.push([k.timestamp,Math.round(performance.now()-t0)])}},error(e){{f=e.message}}}});const t0=performance.now();V.configure({{codec:'{c}',width:{w},height:{h},bitrate:8e6,framerate:25,latencyMode:'{art}',avc:{{format:'avc'}}}});const C=document.createElement('canvas');C.width={w};C.height={h};const x=C.getContext('2d');for(let i=0;i<60;i++){{x.fillStyle='hsl('+i*6+' 60% 50%)';x.fillRect(0,0,{w},{h});const F=new VideoFrame(C,{{timestamp:i*40000,duration:40000}});V.encode(F,{{keyFrame:i%50===0}});F.close();Q.push(V.encodeQueueSize);await new Promise(r=>setTimeout(r,20));}}const vor=O.length;const e=await Promise.race([V.flush().then(()=>'fertig'),new Promise(r=>setTimeout(()=>r('haengt'),60000))]);const T=O.map(o=>o[0]);return {{fehler:f,vorher:vor,am_ende:O.length,flush:e,schlange:Q.filter((_,i)=>i%6===0),geordnet:T.every((v,i)=>!i||v>T[i-1]),erster_ms:O[0]&&O[0][1],letzter_ms:O.length&&O.at(-1)[1]}}")
json.dump(E, open(f'safari/aus/ursache-{platform.machine()}.json', 'w'), ensure_ascii=False, indent=1); d.quit()
