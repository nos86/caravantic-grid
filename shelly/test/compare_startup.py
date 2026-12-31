"""Compares two startup assumptions on simulated days: breaker at 78% heat (early prototype) and v1
(50%, assumed heat rescaled, limit lowered in ISLAND).
Usage: python3 compare_startup.py reference_model.py first_seed count"""
import sys,importlib.util
s=importlib.util.spec_from_file_location("st",sys.argv[1]);st=importlib.util.module_from_spec(s);s.loader.exec_module(st)
a,n=int(sys.argv[2]),int(sys.argv[3]);B=st.Th;r={}
for v,x0 in(("78%",.78),("v1",.5)):
    class Th(B):
        def __init__(s,c,fast,x=.78): super().__init__(c,fast,x0 if fast else x);s.y=[0.]*3
        def step(s,I):
            if s.f:
                x,s.x=s.x,s.y;super().step(I);s.y,s.x=s.x,x
            return super().step(I)
    st.Th=Th;tot=[0,0,0,0];w=[]
    for seed in range(a,a+n):
        x,ev,k=st.scen(seed);S=st.Sim(V=("lr","k1err","cfg","em","resc"),mcb=1.13,**k)
        for t,IL in enumerate(x):
            e=ev.get(t,())
            if v=="v1" and S.power and e:
                q=[]
                for A,V in e:
                    if A not in("cfg","L"): q.append((A,V));continue
                    low=V<S.L;o=S.im.c;S.L=V;S.im.c=S.K*V;R=(o/S.im.c)**2
                    if A=="L": S.br.c=S.mcb*V
                    S.im.x=[z*R for z in S.im.x];S.im.y=[z*R for z in S.im.y]
                    if low: S.im.x=[max(y,min(z,.5)) for y,z in zip(S.im.y,S.im.x)]
                    if low and S.st=="ISL": S.d["g"]=S.d["g2"]=0
                    else: S.new=True
                e=q
            if any(A=="site" for A,_ in e): S.im.y=[0.]*3
            S.step(IL,e);S.new=False
        tr=[l for l in S.log if l[2]=="BREAKER TRIP"]
        tot[0]+=bool(tr);tot[1]+=len(tr);tot[3]+=sum(l[2]=="ISL" for l in S.log)
        for l in tr:
            if "AUTO" in l[1]: tot[2]+=1;w.append((seed,)+l)
    r[v]=(tot,w)
print(a,"days with a trip, trips, trips in AUTO, switches to battery:",r)
