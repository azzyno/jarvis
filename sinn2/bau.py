import json,re,numpy as np,torch,os
from transformers import AutoTokenizer,AutoModel
from wordfreq import top_n_list
D=json.load(open('sinn/daten.json')); N,F=D['notizen'],D['fragen']; m='intfloat/multilingual-e5-small'; T=AutoTokenizer.from_pretrained(m); M=AutoModel.from_pretrained(m).eval()
V=set(range(4))|{T.mask_token_id or 1}
for l,n in [('de',160000),('en',60000),('tr',60000),('fr',30000),('it',30000),('es',15000)]:
    W=top_n_list(l,n); 
    for i in range(0,len(W),2000):
        for ids in T([x for w in W[i:i+2000] for x in (w,w.capitalize())],add_special_tokens=False)['input_ids']: V.update(ids)
j=json.loads(T.backend_tokenizer.to_str()); P=j['model']['vocab']; print('Vokabular',len(P),j['model']['type'],j.get('normalizer',{}).get('type'),j.get('pre_tokenizer'))
lat=re.compile(r"^[▁A-Za-zÀ-ɏḀ-ỿ0-9 -~’'«»„“”–…€°§]+$")
for i,(p,s) in enumerate(P):
    if len(p)<=3 and lat.match(p): V.add(i)
V=sorted(V); print('behalten',len(V)); neu={a:b for b,a in enumerate(V)}
E=M.embeddings.word_embeddings.weight.data[V].clone(); M.embeddings.word_embeddings=torch.nn.Embedding(len(V),E.shape[1]); M.embeddings.word_embeddings.weight.data=E
class W(torch.nn.Module):
    def __init__(s): super().__init__(); s.m=M
    def forward(s,ids,maske):
        h=s.m(input_ids=ids,attention_mask=maske).last_hidden_state; q=maske.unsqueeze(-1).float(); v=(h*q).sum(1)/q.sum(1); return v/v.norm(dim=1,keepdim=True)
w=W().eval(); ids=torch.ones(2,8,dtype=torch.long); torch.onnx.export(w,(ids,ids),'/tmp/e5.onnx',input_names=['ids','maske'],output_names=['v'],dynamic_axes={'ids':{0:'b',1:'n'},'maske':{0:'b',1:'n'},'v':{0:'b'}},opset_version=17,dynamo=False)
from onnxruntime.quantization import quantize_dynamic,QuantType
quantize_dynamic('/tmp/e5.onnx','sinn2/aus/sinn.onnx',weight_type=QuantType.QInt8,per_channel=True); print('MB',os.path.getsize('/tmp/e5.onnx')/1e6,os.path.getsize('sinn2/aus/sinn.onnx')/1e6)
json.dump([[P[i][0],round(P[i][1],2)] for i in V],open('sinn2/aus/woerter.json','w'),ensure_ascii=False,separators=(',',':'))
import onnxruntime as ort
S=ort.InferenceSession('sinn2/aus/sinn.onnx')
def enc(L):
    A=[]
    for t in L: i=T(t)['input_ids']; A.append(S.run(None,{'ids':np.array([[neu.get(x,3) for x in i]]),'maske':np.ones((1,len(i)),dtype=np.int64)})[0][0])
    return np.array(A)
E1,Q=enc(['passage: '+x for x in N]),enc(['query: '+f[0] for f in F]); C=Q@E1.T; r=[int((C[i]>C[i][k]).sum())+1 for i,(_,k) in enumerate(F)]; print('klein: erster',sum(x==1 for x in r),'unter drei',sum(x<=3 for x in r),'MRR',round(np.mean([1/x for x in r]),3)); print('beste Werte',np.round(C.max(1),3).tolist()); 
proben=['query: Wer kümmert sich um meine Abgaben ans Steueramt?','passage: Wir fliegen im Juli zwei Wochen nach Kreta.','query: Xwîn û Şoreş diçin malê','passage: Grüezi, was choschtet das? 41’200 Franken!  Äh … «ja»']
json.dump([[t,[neu.get(x,3) for x in T(t)['input_ids']],enc([t])[0].round(4).tolist()] for t in proben],open('sinn2/aus/probe.json','w'),ensure_ascii=False)
