import json,time,numpy as np
D=json.load(open('sinn/daten.json')); N,F=D['notizen'],D['fragen']
def wert(n,E,Q):
    E=E/np.linalg.norm(E,axis=1,keepdims=True); Q=Q/np.linalg.norm(Q,axis=1,keepdims=True); S=Q@E.T; r=[int((S[i]>S[i][k]).sum())+1 for i,(_,k) in enumerate(F)]
    print(n,'erster Treffer',sum(x==1 for x in r),'unter drei',sum(x<=3 for x in r),'MRR',round(np.mean([1/x for x in r]),3),[ (F[i][0],N[int(S[i].argmax())][:40]) for i in range(len(F)) if r[i]>3][:6],flush=True)
from model2vec import StaticModel
for m in ['minishlab/potion-multilingual-128M']:
    t=time.time(); M=StaticModel.from_pretrained(m); print(m,M.embedding.shape,round(time.time()-t),'s'); q=[f[0] for f in F]; wert(m,M.encode(N),M.encode(q))
    e=M.embedding; print('tok',type(M.tokenizer), M.tokenizer.encode('Winterpneus',add_special_tokens=False).tokens)
from sentence_transformers import SentenceTransformer
for m,pq,pd in [('intfloat/multilingual-e5-small','query: ','passage: '),('BAAI/bge-m3','','')]:
    M=SentenceTransformer(m); wert(m,M.encode([pd+x for x in N]),M.encode([pq+f[0] for f in F]))
