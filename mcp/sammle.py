import requests,json,time,concurrent.futures as cf,re
from urllib.parse import urlparse
S=requests.Session(); L=[]; cur=None
for i in range(400):
    p={'version':'latest','limit':100}; 
    if cur: p['cursor']=cur
    for k in range(3):
        try: r=S.get('https://registry.modelcontextprotocol.io/v0/servers',params=p,timeout=40); r.raise_for_status(); break
        except Exception as e: time.sleep(3)
    j=r.json(); L+=j['servers']; cur=(j.get('metadata') or {}).get('nextCursor') or (j.get('metadata') or {}).get('next_cursor')
    if not cur: break
print('Server',len(L)); R=[]
for x in L:
    s=x['server']
    for q in s.get('remotes') or []:
        if q.get('type')=='streamable-http' and q.get('url','').startswith('https://') and '{' not in q['url']: R.append((s['name'],s.get('title') or '',(s.get('description') or '')[:140],q['url'],bool(q.get('headers'))))
print('entfernt erreichbar',len(R)); json.dump(R,open('mcp/alle.json','w'),ensure_ascii=False)
W=['fiverr','kiwi','trivago','booking','expedia','skyscanner','airbnb','google','gmail','youtube','microsoft','outlook','dropbox','spotify','soundcloud','apple','instagram','meta.com','facebook','tiktok','canva','adobe','figma','notion','todoist','github','vercel','netlify','cloudflare','supabase','stripe','twint','paypal','wise','revolut','salonkee','shopify','wix','webflow','hostinger','namecheap','homeassistant','home-assistant','hue','smartthings','tibber','audi','volkswagen','smartcar','suno','elevenlabs','bandcamp','distrokid','musicbrainz','deezer','zapier','make.com','n8n','ifttt','linkedin','trustpilot','yelp','tripadvisor','opentable','treatwell','fresha','square','sumup','bexio','klara','xero','quickbooks','sbb','swiss','deutschebahn','trainline','flixbus','uber','bolt','maps','weather','exa','firecrawl','browserbase','jina','deepwiki','context7','huggingface','replicate','zoom','slack','whatsapp','telegram','asana','trello','monday','clickup','airtable','evernote','onedrive','box.com','ikea','galaxus','digitec','ricardo','ebay','amazon','etsy','zalando','comparis','homegate','immoscout']
def eigen(name,url):
    d='.'.join(reversed(name.split('/')[0].split('.'))); h=urlparse(url).hostname or ''; return h==d or h.endswith('.'+'.'.join(d.split('.')[-2:]))
T=[x for x in R if any(w in (x[0].split('/')[0]+' '+x[3]).lower() for w in W) and eigen(x[0],x[3]) and not x[0].startswith('io.github.')]
print('Kandidaten vom Anbieter selbst',len(T))
H={'Content-Type':'application/json','Accept':'application/json, text/event-stream','User-Agent':'JARVIS-Pruefung/1.0'}; B={'jsonrpc':'2.0','id':1,'method':'initialize','params':{'protocolVersion':'2025-06-18','capabilities':{},'clientInfo':{'name':'JARVIS','version':'1'}}}
def pruef(x):
    n,t,d,u,kopf=x; o={'n':n,'t':t,'d':d,'u':u,'kopf':kopf}
    try:
        r=requests.post(u,json=B,headers=H,timeout=20); o['s']=r.status_code
        if r.status_code==200:
            sid=r.headers.get('mcp-session-id'); h={**H,**({'mcp-session-id':sid} if sid else {}),'mcp-protocol-version':'2025-06-18'}; requests.post(u,json={'jsonrpc':'2.0','method':'notifications/initialized'},headers=h,timeout=15); q=requests.post(u,json={'jsonrpc':'2.0','id':2,'method':'tools/list'},headers=h,timeout=25); m=re.findall(r'"name"\s*:\s*"([\w.-]+)"\s*,\s*"(?:title|description)',q.text); o['tools']=m[:30]
        elif r.status_code in (401,403):
            w=r.headers.get('www-authenticate',''); m=re.search(r'resource_metadata="([^"]+)"',w); p=urlparse(u); C=[m[1]] if m else []; C+=[f'https://{p.hostname}/.well-known/oauth-protected-resource{p.path.rstrip("/")}',f'https://{p.hostname}/.well-known/oauth-protected-resource']; AS=None
            for c in C:
                try: j=requests.get(c,timeout=12).json(); AS=(j.get('authorization_servers') or [None])[0]; break
                except Exception: pass
            a=AS or f'https://{p.hostname}'; q=urlparse(a); 
            for c in [f'{q.scheme}://{q.hostname}/.well-known/oauth-authorization-server{q.path.rstrip("/")}',f'{a.rstrip("/")}/.well-known/oauth-authorization-server',f'{a.rstrip("/")}/.well-known/openid-configuration']:
                try:
                    j=requests.get(c,timeout=12).json(); o['as']=j.get('issuer'); o['reg']=bool(j.get('registration_endpoint')); o['cimd']=bool(j.get('client_id_metadata_document_supported')); o['scopes']=(j.get('scopes_supported') or [])[:12]; break
                except Exception: pass
    except Exception as e: o['s']=str(e)[:60]
    return o
with cf.ThreadPoolExecutor(12) as ex: O=list(ex.map(pruef,T))
json.dump(O,open('mcp/geprueft.json','w'),ensure_ascii=False,indent=0)
