import json,time,subprocess,os,hashlib,sys
from playwright.sync_api import sync_playwright
SV=subprocess.Popen(['python3','-m','http.server','8000','-d','land/app'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1); P={}; os.makedirs('land/daten',exist_ok=True); N=[0]
with sync_playwright() as pw:
    b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']); p=b.new_page(viewport={'width':430,'height':932})
    def ant(r):
        if 'admin.ch' not in r.url or r.status!=200 or r.url in P: return
        try: d=r.body()
        except Exception: return
        n=hashlib.sha1(r.url.encode()).hexdigest()[:12]; open('land/daten/'+n,'wb').write(d); N[0]+=len(d); P[r.url]=[n,r.headers.get('content-type')]
    p.on('response',ant); p.goto('http://localhost:8000/?lat=46.7597&lon=7.6290&w=430&h=932&s=sparsam')
    for r in (.5,1.0,-.4):
        p.evaluate('r=>Object.assign(F.will,{r})',r); t=time.time()
        while time.time()-t<70:
            time.sleep(2); s=p.evaluate('F.stand')
            if time.time()-t>14 and not s['laedt']: break
        print(r,s,len(P),N[0]/1e6,flush=True)
    p.screenshot(path='land/aus/nimm.png')
json.dump(P,open('land/daten/plan.json','w')); SV.kill()
