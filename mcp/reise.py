import sys,json; sys.argv=['x']; src=open('mcp/tief.py').read().split("f=zeig(")[0]; exec(src)
import traceback
def voll(u,n,a):
    m=M(u); T=m('tools/list')['result']['tools']; print('SCHEMA',json.dumps([t for t in T if t['name']==n][0]['inputSchema'])[:6000]); j=m('tools/call',{'name':n,'arguments':a}); print('ERGEBNIS',len(json.dumps(j)),json.dumps(j,ensure_ascii=False)[:5000])
try:
    voll('https://mcp.kiwi.com','search-flight',{'flyFrom':'Zurich','flyTo':'Berlin','departureDate':'12/02/2027','returnDate':'15/02/2027'})
except Exception: traceback.print_exc()
try:
    voll('https://mcp.trivago.com/mcp','trivago-accommodation-radius-search',{'latitude':52.52,'longitude':13.405,'arrival':'2027-02-12','departure':'2027-02-15'})
except Exception: traceback.print_exc()
import requests
for q in ['smart home','calendar','accounting switzerland','music distribution']:
    r=requests.get('https://registry.modelcontextprotocol.io/v0/servers',params={'search':q,'version':'latest','limit':5}); print(q,r.status_code,r.headers.get('access-control-allow-origin'),r.text[:300])
for s in ['victor-ace-step-jam','ace-music-ace-step-v1-5','mcp-tools-z-image-turbo']:
    r=requests.options(f'https://{s}.hf.space/gradio_api/call/generate/abc',headers={'Origin':'https://azzyno.github.io','Access-Control-Request-Method':'GET'}); g=requests.get(f'https://{s}.hf.space/gradio_api/call/generate/abc',headers={'Origin':'https://azzyno.github.io'},timeout=20,stream=True); print(s,r.status_code,r.headers.get('access-control-allow-origin'),g.status_code,g.headers.get('access-control-allow-origin'))
