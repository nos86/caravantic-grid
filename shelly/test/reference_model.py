"""Python model of the Core with a simulated hook-up, breaker and faults: an independent reference for core.js.
The thermal model is an estimate based on a type C curve: it compares variants, it does not predict real trips."""
import math,random
W=(.18,.38,.44);T=(5.6,57.,870.)
AC=[1-math.exp(-1/t) for t in T];AH=[1-math.exp(-2/t) for t in T]
class Th:
    def __init__(s,c,fast,x=.78): s.c=c;s.f=fast;s.x=[x]*3
    def step(s,I):
        u=(I/s.c)**2;r=0
        for j in range(3):
            d=u-s.x[j]; s.x[j]+=d*((AH if s.f and d>0 else AC)[j]); r+=W[j]*s.x[j]
        return r
Measured=Th  # heat counted from zero at startup: only what was really measured
class Sim:
    """V: set of enabled options ("low": rules of the Core when the limit is lowered). World: load(t)->A, ev{t:[(action,value)]}"""
    def __init__(s,L=6.,K=1.13,N=15,TO=120,V=(),mcb=1.13,Icharge=1.42,sh=10.):
        s.L=L;s.K=K;s.N=N;s.TO=TO;s.V=set(V);s.mcb=mcb;s.Ic=Icharge;s.sh=sh
        s.fb=[True,True];s.saved="AUTO";s.power=True;s.emok=True;s.boot()
        s.br=Th(mcb*L,False);s.log=[];s.c=dict(K0=0,K1=0,trip=0,ovr=0);s.t=0;s.tisl=0;s.imax=0;s.off_until=None;s.err=False;s.em_age=0;s.wh=0;s.new=False
    def boot(s):
        s.st="START";s.cmd=list(s.fb);s.mode=s.saved;s.im=Th(s.K*s.L,True);s.my=Measured(s.K*s.L,True,0.);s.low=False;s.d={};s.err=False
    def dur(s,n,c): s.d[n]=s.d.get(n,0)+1 if c else 0;return s.d[n]
    def go(s,x):
        s.log.append((s.t,s.st,x));s.st=x
        for k in("r","g","g2","isl"): s.d[k]=0
        if x=="FULL": s.cmd[0]=True
        if x=="NOCH": s.cmd[0]=False
        if x in("FULL","NOCH"): s.cmd[1]=True
        if x=="ISL": s.cmd[1]=False
        if x=="MAN": s.cmd=list(s.fb);s.d["o"]=0
        if x=="AUTO":
            s.d["m"]=0; s.go(("FULL" if s.fb[0] else "NOCH") if s.fb[1] else "ISL")
    def setmode(s,m): s.mode=m;s.saved=m
    def step(s,IL,ev=()):
        s.t+=1
        for a,v in ev:
            if a=="power":
                if v and not s.power: s.power=True;s.boot()
                elif not v: s.power=False
            elif a=="reboot": s.boot()
            elif a=="K0" and s.power: s.fb[0]=v
            elif a=="K1" and s.power: s.fb[1]=v
            elif a=="mode" and s.power: s.setmode(v)
            elif a=="em": s.emok=v
            elif a=="L": s.L=v;s.im.c=s.K*v;s.br.c=s.mcb*v;s.new=True
            elif a in("cfg","site"):  # new setting: new L (the real breaker does not change) / new site
                old=s.im.c;s.L=v;s.im.c=s.K*v;s.new=True
                s.my.c=s.im.c
                if a=="site": s.im.x=[0.]*3;s.my.x=[0.]*3
                elif "resc" in s.V:
                    for h in(s.im,s.my): h.x=[q*(old/h.c)**2 for q in h.x]
                    if "low" in s.V and s.im.c<old:  # the startup guess is made again for the new limit
                        s.low=True;s.im.x=[max(m,min(q,.5)) for q,m in zip(s.im.x,s.my.x)]
        if s.off_until and s.t>=s.off_until: s.off_until=None;s.power=True;s.boot()
        I0=s.Ic if s.power and s.fb[0] else 0; I1=IL if s.power and s.fb[1] else 0; tot=I0+I1
        s.imax=max(s.imax,tot)
        if s.power and s.fb[1] and I1>s.sh: s.fb[1]=False;s.err=True;s.c["K1"]+=1
        s.wh+=((195 if I0 else 0)-((20+IL*255) if not I1 and IL else 0))/3600
        if s.br.step(tot)>=1 or tot>5*s.L:
            s.c["trip"]+=1;s.log.append((s.t,s.st+":"+s.mode,"BREAKER TRIP"));s.power=False;s.off_until=s.t+900;s.br.x=[.3]*3;return
        if not s.power: return
        s.em_age=0 if s.emok else s.em_age+1; ok=s.em_age<30
        s.my.step(tot);low=s.low;s.low=False
        th=s.im.step(tot);s.th=th;Lr=(.7**.5*s.K*s.L if 'lr' in s.V else s.L-max(.2,.05*s.L));st=s.st;V=s.V
        if st=="START":
            s.cmd=list(s.fb)
            if s.mode=="MANUAL": s.go("MAN")
            else: s.setmode("AUTO");s.go("AUTO")
        elif st=="MAN":
            s.cmd=list(s.fb); o=s.dur("o",s.mode=="OVERRIDE")
            if s.mode=="AUTO": s.go("AUTO")
            elif o>=60*s.TO or("ovr_th" in V and s.mode=="OVERRIDE" and th>=1 and s.fb[1]): s.setmode("AUTO");s.go("AUTO")
        else:
            mis=s.dur("m",s.fb!=s.cmd)
            if s.mode!="AUTO": s.go("MAN")
            elif mis>=2: s.c["ovr"]+=1;s.setmode("OVERRIDE");s.go("MAN")
            elif s.new and "cfg" in V and not(low and st=="ISL"): s.new=False;s.err=False;s.go("FULL" if s.fb[0] else "NOCH")
            elif st in("FULL","NOCH"):
                r=s.dur("r",I1+1.45<=Lr and(th<.7 if "res" in V else True))
                if th>=1 or("k1err" in V and s.err and not s.fb[1]): s.go("ISL")
                elif st=="FULL" and th>=.8: s.go("NOCH")
                elif st=="NOCH" and r>=60: s.go("FULL")
            elif st=="ISL":
                if low: s.d["g"]=s.d["g2"]=0  # limit lowered on battery: stay there, the count restarts
                s.tisl+=1; i=s.dur("isl",True); g=s.dur("g",ok and IL<=Lr)
                g2=s.dur("g2",(not ok or IL<=Lr) if "em" in V else not ok)
                if i==3: s.cmd[0]=True
                if g>=60*s.N or g2>=3600: s.go("FULL" if s.fb[0] else "NOCH")
        # relays obey one step later; outside moves persist (a command is sent only when it changes)
        if s.st!="MAN":
            p=getattr(s,"prev",None)
            for k in(0,1):
                if p is None or s.cmd[k]!=p[k] or s.st!=st:
                    if s.fb[k]!=s.cmd[k]:
                        if s.fb[k]: s.c["K%d"%k]+=1
                        s.fb[k]=s.cmd[k]
                        if k==1: s.err=False
        s.prev=list(s.cmd)

def scen(seed,T_=12*3600):
    r=random.Random(seed);L=r.choice([3.,4.,6.,6.,4.,10.,16.]);K=r.choice([1.05,1.13,1.13,1.17]);x=[.53]*T_
    for _ in range(r.randint(2,6)):
        a=r.randrange(T_-600);d=r.choice([60,180,600,1500,3000]);p=r.choice([2.5,4.,5.,5.8,7.,8.,9.]);k=r.choice(["steady","pulsed","fast"])
        for t in range(a,min(T_,a+d)):
            on=k=="steady" or(t%60<r_on(k)) if k!="fast" else t%20<9
            if on: x[t]=min(10.6,x[t]+p)
    ev={}
    def add(t,*e): ev.setdefault(t,[]).append(e)
    for _ in range(r.randint(0,5)):
        t=r.randrange(1,T_-3700);q=r.choice(["K0","K1","man","reboot","black","em","emflap","L"])
        if q in("K0","K1"): add(t,q,r.random()<.4)
        elif q=="man": add(t,"mode","MANUAL");add(t+r.randrange(60,3600),"mode","AUTO")
        elif q=="reboot": add(t,"reboot",0)
        elif q=="black": add(t,"power",False);add(t+r.randrange(5,3600),"power",True)
        elif q=="em": add(t,"em",False);add(t+r.randrange(20,3600),"em",True)
        elif q=="emflap":
            for z in range(t,T_-60,r.choice([300,600,800])): add(z,"em",False);add(z+45,"em",True)
        elif q=="L": add(t,"L",r.choice([4.,6.,10.]))
    return x,ev,dict(L=L,K=K)
def r_on(k): return 36
def one(a):
    seed,V,mcb=a[:3];x,ev,k=scen(seed); KF=None
    if len(a)>3: k['K']=a[3]
    s=Sim(V=V,mcb=mcb,**k);low=0;stuck=0;bad=0;ovr=0;ovmax=0;mm=0;k0h=[]
    for t,IL in enumerate(x):
        c0=s.c["K0"];s.step(IL,ev.get(t,()))
        if s.c["K0"]>c0:k0h.append(t)
        Lr=s.L-max(.2,.05*s.L) if "lr" not in s.V else .7**.5*s.K*s.L
        low=low+1 if s.power and s.st=="ISL" and IL<=Lr else 0;stuck=max(stuck,low)
        ovr=ovr+1 if s.power and s.st=="MAN" and s.mode=="OVERRIDE" else 0;ovmax=max(ovmax,ovr)
        mm=mm+1 if s.power and s.st in("FULL","NOCH","ISL") and s.fb!=s.cmd else 0;bad=max(bad,mm)
    ch=max([sum(1 for q in k0h if z<=q<z+3600) for z in k0h] or [0])
    return seed,[(b) for a_,b,c in s.log if c=="BREAKER TRIP"],stuck//60,ovmax//60,bad,ch,s.c["K0"],s.c["K1"],s.c["ovr"],round(s.wh)
