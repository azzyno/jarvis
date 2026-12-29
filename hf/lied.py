from gradio_client import Client
import time,shutil
L="""[verse]
Li ber çemê Firatê
Ba tê, bîna axê tê
Dilê min li rê dimîne
Heta roj ji nû ve tê

[chorus]
Were, were, em bi hev re
Di bin stêrkan de bimeşin
Dengê me bila bilind be
Heta çiya jî bibihîzin"""
for s,k in [('victor/ace-step-jam',dict(prompt='Kurdish folk pop ballad, warm male baritone vocal, saz baglama plucked melody, frame drum daf, soft strings, live studio recording, intimate, 84 bpm, D minor',lyrics=L,audio_duration=60,infer_step=8,guidance_scale=7,seed=11,lora_name_or_path='',lora_weight=.8,api_name='/generate'))]:
    t=time.time()
    try:
        r=Client(s,verbose=False).predict(**k); print('OK',s,time.time()-t,r); shutil.copy(r if isinstance(r,str) else r[0],'gradio/lied.'+str(r if isinstance(r,str) else r[0]).split('.')[-1])
    except Exception as e: print('NEIN',s,time.time()-t,type(e),str(e)[:900])
