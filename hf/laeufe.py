import json,time,shutil,os,traceback,requests
from gradio_client import Client
os.makedirs('hf/aus',exist_ok=True)
for s in ['mcp-tools/Z-Image-Turbo','Tongyi-MAI/Z-Image','black-forest-labs/FLUX.2-klein-9B','ACE-Music/Ace-Step-v1.5','victor/ace-step-jam','multimodalart/omnivoice-singing','WenjaDebug/schweizerdeutsch-demo','webml-community/songpress-studio','Mothersuperior/yue2-hum-to-song','GoranSALIH/none']:
    print('\n=====',s,flush=True)
    try:
        r=requests.get('https://huggingface.co/api/spaces/'+s,timeout=30).json(); print((r.get('runtime') or {}).get('stage'),(r.get('runtime') or {}).get('hardware'),(r.get('cardData') or {}).get('license'),[x['rfilename'] for x in r.get('siblings',[])][:25])
        if r.get('sdk')!='gradio': continue
        c=Client(s,verbose=False); a=c.view_api(return_format='dict')
        for n,e in a['named_endpoints'].items(): print(' ',n,[(p['parameter_name'],p.get('parameter_default') if not isinstance(p.get('parameter_default'),str) else p['parameter_default'][:40],(p.get('python_type') or {}).get('type','')[:60]) for p in e['parameters']][:60])
    except Exception as e: print('Fehler',str(e)[:300])
def tu(s,name,**k):
    t=time.time()
    try:
        c=Client(s,verbose=False); r=c.predict(api_name=name,**k); print('OK',s,name,round(time.time()-t,1),str(r)[:600]); return r
    except Exception as e: print('NEIN',s,name,round(time.time()-t,1),str(e)[:500]); return None
