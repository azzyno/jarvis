import requests,json,re
H={'Content-Type':'application/json','Accept':'application/json, text/event-stream','User-Agent':'JARVIS-Pruefung/1.0'}
def P(r):
    if 'event-stream' in r.headers.get('content-type',''):
        for l in r.text.splitlines():
            if l.startswith('data:'):
                try:
                    j=json.loads(l[5:]); 
                    if 'id' in j: return j
                except Exception: pass
        return {}
    try: return r.json()
    except Exception: return {'roh':r.text[:300]}
class M:
    def __init__(s,u):
        s.u=u; s.h=dict(H); r=requests.post(u,json={'jsonrpc':'2.0','id':1,'method':'initialize','params':{'protocolVersion':'2025-06-18','capabilities':{},'clientInfo':{'name':'JARVIS','version':'1'}}},headers=s.h,timeout=30); s.s=r.status_code; s.kopf=r.headers.get('www-authenticate'); s.j=P(r)
        if r.headers.get('mcp-session-id'): s.h['mcp-session-id']=r.headers['mcp-session-id']
        s.h['mcp-protocol-version']='2025-06-18'
        if s.s==200: requests.post(u,json={'jsonrpc':'2.0','method':'notifications/initialized'},headers=s.h,timeout=20)
    def __call__(s,m,p={}):
        r=requests.post(s.u,json={'jsonrpc':'2.0','id':5,'method':m,'params':p},headers=s.h,timeout=120); j=P(r); j['_s']=r.status_code; j['_w']=r.headers.get('www-authenticate'); return j
def zeig(u,voll=False):
    print('\n=====',u)
    try:
        m=M(u); print(m.s,m.kopf,json.dumps(m.j)[:500]); 
        if m.s!=200: return None
        T=(m('tools/list').get('result') or {}).get('tools') or []
        for t in T: print(' -',t['name'],json.dumps(t.get('annotations') or {}),(t.get('description') or '')[:200 if not voll else 900].replace('\n',' ')); 
        if voll: 
            for t in T: print('   schema',t['name'],json.dumps(t.get('inputSchema'))[:700])
        return m
    except Exception as e: print('Fehler',e)
def ruf(m,n,a,l=1200):
    if m: 
        try: j=m('tools/call',{'name':n,'arguments':a}); print('>>',n,a,j.get('_s'),j.get('_w'),json.dumps(j,ensure_ascii=False)[:l])
        except Exception as e: print('Fehler',n,e)
f=zeig('https://mcp.fiverr.com/mcp'); ruf(f,'list_orders',{})
for u in ['https://mcp.fiverr.com/.well-known/oauth-protected-resource','https://mcp.fiverr.com/.well-known/oauth-protected-resource/mcp','https://mcp.fiverr.com/.well-known/oauth-authorization-server','https://auth.fiverr.com/.well-known/oauth-authorization-server','https://huggingface.co/.well-known/oauth-authorization-server','https://ifttt.com/.well-known/oauth-protected-resource/mcp']:
    try: r=requests.get(u,timeout=20,headers={'User-Agent':H['User-Agent']}); print(u,r.status_code,r.text[:900])
    except Exception as e: print(u,e)
h=zeig('https://huggingface.co/mcp',True)
k=zeig('https://mcp.kiwi.com',True) or zeig('https://mcp.kiwi.com/mcp',True)
t=zeig('https://mcp.trivago.com/mcp',True)
zeig('https://www.kurdishtts.com/api/mcp',True)
e=zeig('https://mcp.exa.ai/mcp',True)
for u in ['https://mcp.ifttt.com/mcp','https://mcp.booking.com/mcp','https://mcp.skyscanner.net/mcp','https://mcp.expedia.com/mcp','https://mcp.spotify.com/mcp','https://mcp.meta.com/mcp','https://mcp.facebook.com/ads','https://mcp.bexio.com/mcp','https://mcp.sbb.ch/mcp','https://mcp.recordjet.com/mcp','https://mcp.audi.com/mcp','https://mcp.salonkee.com/mcp','https://mcp.salonkee.ch/mcp','https://mcp.instagram.com/mcp','https://mcp.box.com','https://mcp.hostinger.com','https://mcp.buffer.com/mcp','https://mcp.metricool.com/mcp','https://mcp.postiz.com/mcp','https://mcp.todoist.com','https://ai.todoist.net/mcp','https://mcp.figma.com/mcp','https://api.githubcopilot.com/mcp/','https://calendarmcp.googleapis.com/mcp/v1','https://gmailmcp.googleapis.com/mcp/v1','https://drivemcp.googleapis.com/mcp/v1','https://mapstools.googleapis.com/mcp']:
    try: m=M(u); print(u,m.s,(m.kopf or '')[:160],json.dumps(m.j)[:120])
    except Exception as x: print(u,str(x)[-90:])
