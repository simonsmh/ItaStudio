"""Bake short-range ambient occlusion for static glTF vehicle geometry. Units are metres.
Build-only dependencies: numpy, scipy, embreex. Not required to run the site.
"""
import json,sys
import numpy as np
from embreex.rtcore_scene import EmbreeScene
from embreex.mesh_construction import TriangleMesh
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from pathlib import Path

directory=Path(sys.argv[1])
parts=json.load(open(directory/'mesh.json'))
scene=EmbreeScene()
meshes=[]
def geometry(i):
    a=np.fromfile(directory/(str(i)+'.xyz'),'<f4').reshape(-1,3)
    n=np.fromfile(directory/(str(i)+'.norm'),'<f4').reshape(-1,3)
    f=np.fromfile(directory/(str(i)+'.ind'),'<i4').reshape(-1,3)
    return a,n,f
for i,part in enumerate(parts):
    if part['role'] in ('glass','lens','red'):continue
    v,n,f=geometry(i)
    meshes.append(TriangleMesh(scene,v,f))
def normalize(a):return a/np.maximum(1.e-8,np.linalg.norm(a,axis=1)[:,None])

def regions(v,f):
    unique,inv=np.unique(v.round(4),axis=0,return_inverse=True)
    ef=inv.ravel()[f]
    edges=np.concatenate((ef[:,[0,1]],ef[:,[1,2]],ef[:,[2,0]])).T
    count,label=connected_components(coo_matrix((np.ones(edges.shape[1]),edges),shape=(len(unique),)*2),directed=False)
    group=label[inv.ravel()]
    ids=np.zeros(len(v),dtype=np.float32)
    for j in range(count):
        mask=group==j
        lo=v[mask].min(0)
        hi=v[mask].max(0)
        if hi[0]<-1.15 and lo[1]>.58 and hi[1]>.82 and lo[2]<-.55 and hi[2]>.55:
            ids[mask]=1
        elif lo[1]>.84 and max(-lo[2],hi[2])>.99:
            ids[mask]=2
        elif lo[2]>.28 or hi[2]<-.28:
            ids[mask]=3
    return ids
def adjacency(v,n,f):
    a,b=np.concatenate((f[:,[0,1]],f[:,[1,2]],f[:,[2,0]])).T
    weights=np.clip((np.sum(n[a]*n[b],axis=1)-.72)/.26,0,1)
    g=coo_matrix((weights,(a,b)),shape=(len(v),)*2).tocsr()
    g=g+g.T
    return g.multiply(1./np.maximum(1.,np.array(g.sum(axis=1)))).tocsr()
def bake(v,n,f,num):
    # Low-discrepancy cosine-weighted hemisphere, tangent frame per vertex.
    z=np.array([0.,0.,1.],dtype=np.float32)
    t=np.cross(n,z)
    t[np.abs(n[:,2])>.99]=[0.,1.,0.]
    t=normalize(t)
    b=normalize(np.cross(n,t))
    light=np.zeros(len(v),'f')
    seeds=np.random.default_rng(439)
    offsets=seeds.uniform(0,6.283185,len(v)).astype('f')
    orig=np.ascontiguousarray(v+n*.0016,dtype='f')
    for j in range(num):
        r=np.float32(np.sqrt((j+.5)/num))
        phi=offsets+np.float32(j*2.39996323)
        direction=n*np.sqrt(1-r*r)+r*(t*np.cos(phi)[:,None]+b*np.sin(phi)[:,None])
        hit=scene.run(orig,np.ascontiguousarray(direction,dtype='f'),query='DISTANCE')
        light+=np.clip(1.-hit/.42,0,1)**2
    visibility=1-light/num
    g=adjacency(v,n,f)
    for _ in range(2):
        smooth=g.dot(visibility)
        visibility=np.where(smooth>.01,visibility*.56+smooth*.44,visibility)
    return np.maximum(.09,visibility**1.38)
for i,part in enumerate(parts):
    v,n,f=geometry(i)
    role=part['role']
    if role=='paint' and sys.argv[2].split('-')[0]=='model3':
        zones=regions(v,f)
        zones.tofile(directory/(str(i)+'.regions'))
    if role in ('glass','lens','red','light','rear'):continue
    ao=bake(v,n,f,48 if role in ('paint','rim','trim','rubber') else 14)
    ao.astype('<f4').tofile(directory/(str(i)+'.ao'))
