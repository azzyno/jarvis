# Verzeichnis der Häuser von swisstopo, in kleine Stücke geschnitten. Die Häuser selbst kommen weiter von swisstopo.
import json,urllib.request,urllib.parse,os,gzip,math,concurrent.futures as cf,sys
R='https://3d.geo.admin.ch/ch.swisstopo.swissbuildings3d.3d/v1/'
def hol(u):
    for i in range(4):
        try:
            q=urllib.request.Request(u,headers={'Accept-Encoding':'gzip','User-Agent':'jarvis-test'}); r=urllib.request.urlopen(q,timeout=60); d=r.read(); return json.loads(gzip.decompress(d) if d[:2]==b'\x1f\x8b' else d)
        except Exception as e: err=e
    raise err
j=hol(R+'tileset.json'); print(json.dumps(j)[:1300]); aus='haus/aus'; os.makedirs(aus,exist_ok=True)
def c(n): x=n.get('content') or (n.get('contents') or [None])[0]; return x and (x.get('uri') or x.get('url'))
rohl=[0,0]
def auf(n,basis):   # externe Verzeichnisse einhängen
    u=c(n); K=[auf(k,basis) for k in n.get('children',[])]
    if u and '.json' in u:
        v=urllib.parse.urljoin(basis,u); t=hol(v); rohl[0]+=1; rohl[1]+=len(json.dumps(t)); return dict(b=n['boundingVolume'],e=n['geometricError'],u=None,k=[auf(t['root'],v)]+K)
    return dict(b=n['boundingVolume'],e=n['geometricError'],u=u and urllib.parse.urljoin(basis,u),k=K)
teil={}
for k in j['root']['children']: teil['sb3' if 'sb3_0' in c(k) else 'sb2']=k
fassung=c(teil['sb3']).split('/')[0]
def rund(b):
    if 'region' in b: r=b['region']; f=lambda x,s:(math.floor if s<0 else math.ceil)(x*1e7)/1e7; return {'region':[f(r[0],-1),f(r[1],-1),f(r[2],1),f(r[3],1),math.floor(r[4]),math.ceil(r[5])]}
    k=next(iter(b)); return {k:[round(x,1) for x in b[k]]}
def zahl(n): n['z']=(1 if n['u'] else 0)+sum(zahl(k) for k in n['k']); return n['z']
def knapp(n):
    while not n['u'] and len(n['k'])==1: n=n['k'][0]
    return n
nr=[0]; gr=[]
def schreib(n,fern):
    n=knapp(n); o={'boundingVolume':rund(n['b']),'geometricError':round(n['e'],1)}
    if n['u']: o['content']={'uri':n['u'].replace(R+fassung+'/','../') if False else n['u']}
    K=[k for k in n['k'] if k['z']]
    if fern and n['z']<=180 and n['z']>0 and (K or n['u']):
        nr[0]+=1; d=json.dumps({'asset':{'version':'1.0'},'geometricError':o['geometricError'],'root':{**schreib(n,False),'refine':'ADD'}},separators=(',',':')); open(f'{aus}/{name}-{nr[0]}.json','w').write(d); gr.append((len(d),len(gzip.compress(d.encode())))); return {'boundingVolume':o['boundingVolume'],'geometricError':o['geometricError'],'content':{'uri':f'{name}-{nr[0]}.json'}}
    if K: o['children']=[schreib(k,fern) for k in K]
    return o
for name in ('sb3','sb2'):
    rohl[:]=[0,0]; w=auf(teil[name],R); print(name,'Häuserkacheln',zahl(w),'Verzeichnisse',rohl,flush=True); nr[0]=0; gr.clear(); x=schreib(w,True); d=json.dumps({'asset':{'version':'1.0'},'fassung':fassung,'geometricError':x['geometricError'],'root':{**x,'refine':'ADD'}},separators=(',',':')); open(f'{aus}/{name}.json','w').write(d); print(name,'Stücke',nr[0],'Wurzel gz',len(gzip.compress(d.encode())),'mittel gz',sum(g for _,g in gr)/max(1,len(gr)),'gesamt',sum(a for a,_ in gr)/1e6,'gz',sum(g for _,g in gr)/1e6,flush=True)
