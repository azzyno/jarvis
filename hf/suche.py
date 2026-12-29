import requests,json
S=requests.Session()
for w in ['text-to-music','ace-step','music generation','song','heartmula','singing','Z-Image','FLUX.2','Qwen-Image','image generation','kurdish','kurmanji','swiss german','schweizerdeutsch','saz','stem separation']:
    r=S.get('https://huggingface.co/api/spaces',params={'search':w,'sort':'likes','direction':-1,'limit':14,'full':'true'},timeout=40)
    print('##',w)
    for x in r.json():
        d=x.get('cardData') or {}; rt=x.get('runtime') or {}
        print('  ',x['id'],'♥',x.get('likes'),x.get('sdk'),(rt.get('stage')),(rt.get('hardware') or {}).get('current') if isinstance(rt.get('hardware'),dict) else '', 'MCP' if 'mcp-server' in (x.get('tags') or []) else '',d.get('license') or '',','.join((d.get('models') or [])[:3]) if isinstance(d.get('models'),list) else '')
print('## MODELLE')
for w,t in [('kurmanji','automatic-speech-recognition'),('kurdish','automatic-speech-recognition'),('kmr','automatic-speech-recognition'),('swiss','automatic-speech-recognition'),('schweizerdeutsch','automatic-speech-recognition'),('kurmanji','text-to-speech'),('music','text-to-audio'),('song','text-to-audio')]:
    for so in ['downloads','lastModified']:
        r=S.get('https://huggingface.co/api/models',params={'search':w,'pipeline_tag':t,'sort':so,'direction':-1,'limit':14,'full':'true','cardData':'true'},timeout=40)
        print('##',w,t,so)
        for x in r.json(): d=x.get('cardData') or {}; print('  ',x['id'],x.get('downloads'),x.get('lastModified','')[:10],d.get('license') or [t for t in x.get('tags',[]) if t.startswith('license')],[ (m.get('results') or [{}])[0].get('metrics') for m in (d.get('model-index') or [])][:1])
# lauf 2
