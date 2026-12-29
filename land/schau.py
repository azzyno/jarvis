import json,time,subprocess,sys
from urllib.parse import quote
from playwright.sync_api import sync_playwright
SV=subprocess.Popen(['python3','-m','http.server','8000','-d','land/app'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
V=[('normal','sparsam',{}),('spar','spar',{}),('voll2','voll',{})]
with sync_playwright() as pw:
    b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    for n,s,f in V:
        c=b.new_context(viewport={'width':440,'height':956}); p=c.new_page(); U={}
        def fertig(q):
            if 'admin.ch' not in q.url and 'assets/land' not in q.url: return
            try: g=q.sizes()['responseBodySize']
            except Exception: return
            k='verzeichnis' if 'assets/land' in q.url else 'bild' if 'wmts' in q.url else 'gelaende' if 'terrain' in q.url else 'haus.json' if '.json' in q.url else 'haus'; x=U.setdefault(k,[0,0]); x[0]+=1; x[1]+=g/1e6
        p.on('requestfinished',fertig); p.on('pageerror',lambda e:print('E',str(e)[:200]))
        ziel=f'http://localhost:8000/?lat=46.7597&lon=7.6290&w=440&h=956&s={s}&f={quote(json.dumps(f))}'
        for lauf in (1,2):
            U.clear(); p.goto(ziel); t0=time.time()
            while time.time()-t0<75:
                time.sleep(2); st=p.evaluate('F.stand')
                if time.time()-t0>14 and st['laedt']==0 and not st['wartet']: break
            time.sleep(2); st=p.evaluate('F.stand')
            if lauf==1: p.screenshot(path=f'land/aus/v-{n}.png')
            print(n,lauf,round(time.time()-t0),'MB',round(sum(x[1] for x in U.values()),1),{k:(x[0],round(x[1],1)) for k,x in U.items()},{k:st[k] for k in('teile','dreiecke','bilder','mb','boden','fehler')},p.evaluate('L')[:2],flush=True)
        c.close()
SV.kill()
