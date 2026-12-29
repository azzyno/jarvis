import requests,json,time,os
S='https://ace-music-ace-step-v1-5.hf.space'
r=requests.get('https://huggingface.co/api/spaces/ACE-Music/Ace-Step-v1.5').json(); print(json.dumps(r.get('runtime'))[:400], (r.get('cardData') or {}).get('license'), r.get('host')); S=r.get('host') or S
i=requests.get(S+'/gradio_api/info',timeout=60).json()['named_endpoints']
for k,v in i.items():
    if 'genera' in k and len(v['parameters'])>15:
        print(k,len(v['parameters']),[ (p['parameter_name'],p.get('parameter_default'),p.get('parameter_has_default')) for p in v['parameters']]); E=(k,v); break
k,v=E
W={'captions':'warm acoustic folk ballad, saz-like long-neck lute, soft frame drum, instrumental, intimate','prompt':'warm acoustic folk ballad, saz-like long-neck lute, soft frame drum, instrumental, intimate','caption':'warm acoustic folk ballad, saz-like long-neck lute, soft frame drum, instrumental, intimate','lyrics':'[instrumental]','audio_duration':30,'audio_duration_seconds':30,'batch_size':1,'batch_size_input':1,'instrumental':True,'audio_format':'mp3'}
print('LABELS',[(p['parameter_name'],p['label'],(p.get('python_type')or{}).get('type','')[:24],p.get('parameter_default')) for p in v['parameters']])
W.update({'param_4':W['caption'],'param_5':'[instrumental]','simple_query_input':'','param_15':30,'param_16':1,'param_18':'','param_32':False,'param_37':False,'param_38':False,'param_39':False})
LEER={'str':'','bool':False,'float':0,'int':0}
D=[W.get(p['parameter_name'], p.get('parameter_default') if p.get('parameter_has_default') else LEER.get((p.get('python_type')or{}).get('type'))) for p in v['parameters']]
print('D',D)
t=time.time(); H={}
if os.environ.get('HF'): H={'Authorization':'Bearer '+os.environ['HF']}
q=requests.post(S+'/gradio_api/call'+k,json={'data':D},headers=H,timeout=60); print(q.status_code,q.text[:300]); id=q.json()['event_id']
with requests.get(f'{S}/gradio_api/call{k}/{id}',stream=True,timeout=400,headers=H) as s:
    n=0
    for z in s.iter_lines(decode_unicode=True):
        if z: 
            n+=1
            if n<12 or 'complete' in z or 'error' in z or '.mp3' in z: print(round(time.time()-t),z[:700])
            if '.mp3' in z and 'url' in z:
                import re; u=re.search(r'https://[^"]+\.mp3',z)
                if u and not os.path.exists('musik2/aus/probe.mp3'): b=requests.get(u[0],headers=H).content; open('musik2/aus/probe.mp3','wb').write(b); print('mp3',len(b))
            if z.startswith('event: complete') or z.startswith('event: error'): ende=True
