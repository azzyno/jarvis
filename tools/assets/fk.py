import numpy as np
from glbio import *
def mat(t, r, s):
    x, y, z, w = r; R = np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])
    M = np.eye(4); M[:3, :3] = R * np.array(s)[None, :]; M[:3, 3] = t; return M
def trs(n): return (np.array(n.get('translation', [0, 0, 0]), float), np.array(n.get('rotation', [0, 0, 0, 1]), float), np.array(n.get('scale', [1, 1, 1]), float))
def parents(j):
    P = {}
    for i, n in enumerate(j['nodes']):
        for c in n.get('children', []): P[c] = i
    return P
def worlds(j, over=None):
    over = over or {}; P = parents(j); W = {}
    def w(i):
        if i in W: return W[i]
        t, r, s = trs(j['nodes'][i]);
        if i in over: t, r = over[i].get('t', t), over[i].get('r', r)
        M = mat(t, r, s); W[i] = (w(P[i]) @ M) if i in P else M; return W[i]
    for i in range(len(j['nodes'])): w(i)
    return W
def m2q(M):
    R = M[:3, :3] / np.linalg.norm(M[:3, :3], axis=0)[None, :]; tr = R.trace()
    if tr > 0: s = np.sqrt(tr + 1) * 2; q = [(R[2,1]-R[1,2])/s, (R[0,2]-R[2,0])/s, (R[1,0]-R[0,1])/s, .25*s]
    elif R[0,0] > R[1,1] and R[0,0] > R[2,2]: s = np.sqrt(1+R[0,0]-R[1,1]-R[2,2])*2; q = [.25*s, (R[0,1]+R[1,0])/s, (R[0,2]+R[2,0])/s, (R[2,1]-R[1,2])/s]
    elif R[1,1] > R[2,2]: s = np.sqrt(1+R[1,1]-R[0,0]-R[2,2])*2; q = [(R[0,1]+R[1,0])/s, .25*s, (R[1,2]+R[2,1])/s, (R[0,2]-R[2,0])/s]
    else: s = np.sqrt(1+R[2,2]-R[0,0]-R[1,1])*2; q = [(R[0,2]+R[2,0])/s, (R[1,2]+R[2,1])/s, .25*s, (R[1,0]-R[0,1])/s]
    return qnorm(np.array(q))
