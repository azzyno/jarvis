import json,time,subprocess
from playwright.sync_api import sync_playwright
SV=subprocess.Popen(['python3','-m','http.server','8000','-d','land/app'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1); A={}
with sync_playwright() as pw:
    b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    for n,lat,lon,w,h,s,S in [('thun',46.7597,7.6290,440,956,'voll',[dict(d=760,n=.56,r=.5),dict(d=240,n=.45,r=1.4),dict(d=9000,n=.5,r=2.9),dict(x=9000,z=9000,d=5000,n=.35,r=3.0)]),('bern',46.9480,7.4474,960,600,'voll',[dict(d=760,n=.56,r=.5),dict(d=300,n=.5,r=-1)]),('klein',46.9480,7.4474,440,956,'sparsam',[dict(d=760,n=.56,r=.5)])]:
        p=b.new_page(viewport={'width':w,'height':h}); K=[]; N=[0,0]; U={}; p.on('console',lambda m:K.append(m.text[:200]) if m.type in('error','warning') else None); p.on('pageerror',lambda e:K.append('E '+str(e)[:300]))
        def ant(r):
            if 'admin.ch' in r.url: U.setdefault((r.status, r.url.split('/')[2], r.url.split('/')[-3] if 'wmts' in r.url else r.url.split('/')[5] if len(r.url.split('/'))>5 else ''),[]).append(r.url); N[0]+=1; N[1]+=int(r.headers.get('content-length') or 0)
        p.on('response',ant); p.goto(f'http://localhost:8000/?lat={lat}&lon={lon}&w={w}&h={h}&s={s}'); t=time.time(); A[n]=[]
        for i,o in enumerate(S):
            p.evaluate('o=>Object.assign(F.will,o)',o); t0=time.time()
            while time.time()-t0<70:
                time.sleep(2); st=p.evaluate('F.stand')
                if time.time()-t0>14 and st['laedt']==0: break
            time.sleep(3); p.screenshot(path=f'land/aus/{n}-{i}.png'); A[n].append({**p.evaluate('F.stand'),'s':round(time.time()-t0,1),'anfragen':N[0],'mb_netz':round(N[1]/1e6,1),'log':p.evaluate('L')}); print(n,i,A[n][-1],K[:1],flush=True)
        [print("   ",k,len(v),v[0][-60:],v[-1][-60:]) for k,v in sorted(U.items(),key=str)]
        p.close()
json.dump(A,open('land/aus/stand.json','w'),indent=1)
SV.kill()
