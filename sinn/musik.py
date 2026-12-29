import requests,json,time
from gradio_client import Client
r=requests.get('https://huggingface.co/api/spaces',params={'search':'ace-step','limit':40,'full':'true'}).json()
for s in sorted(r,key=lambda s:-s.get('likes',0))[:12]: print(s['id'],s.get('likes'),(s.get('runtime') or {}).get('stage'),(s.get('runtime') or {}).get('hardware'),(s.get('cardData') or {}).get('license'))
for id in ['ACE-Step/Ace-Step-v1.5','ACE-Step/ACE-Step']:
    try:
        c=Client(id,verbose=False); a=c.view_api(return_format='dict')['named_endpoints']; print(id,{k:[p['parameter_name'] for p in v['parameters']][:40] for k,v in list(a.items())[:14]})
    except Exception as e: print(id,'E',str(e)[:300])
