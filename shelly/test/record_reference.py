"""Runs the Python reference model and records the Core inputs and outputs second by second.
Usage: python3 record_reference.py reference_model.py output.csv first_seed count"""
import sys,importlib.util
s=importlib.util.spec_from_file_location("st",sys.argv[1]);st=importlib.util.module_from_spec(s);s.loader.exec_module(st)
Base=st.Th;hook={}
class Th(Base):
    def __init__(s,c,fast,x=.78):
        super().__init__(c,fast,x)
        if fast: hook["boot"]=1; s.x=[.5]*3
    def step(s,I):
        if s.f: hook["f"](I)
        return super().step(I)
st.Th=Th
out=open(sys.argv[2],"w");a,n=int(sys.argv[3]),int(sys.argv[4]);b=lambda v:"1" if v else "0"
for seed in range(a,a+n):
    x,ev,k=st.scen(seed)
    ev={t:[("cfg",v) if q=="L" else (q,v) for q,v in e] for t,e in ev.items()}
    S=st.Sim(V=("lr","k1err","cfg","em","resc","low"),mcb=1.13,**k);last=[S.mode]
    out.write(f"S,{seed},{k['K']},{S.N},{S.TO}\n");row=[]
    def f(tot):
        IL=cur[0];I1=IL if tot>=IL and (S.fb[1] or S.err) and abs(tot-IL-(S.Ic if S.fb[0] else 0))<1e-9 else 0;I0=tot-I1
        row[:]=[b(S.fb[0]),b(S.fb[1]),repr(I0),repr(I1),repr(IL),b(S.em_age<30),b(S.err and not S.fb[1]),b(S.new),repr(S.L),S.mode if S.mode!=last[0] else "",b(hook.pop("boot",0))]
    hook["f"]=f;cur=[0];low=False
    for t,IL in enumerate(x):
        cur[0]=IL;row.clear();e=ev.get(t,())
        if not low and S.st=="ISL" and S.power and S.d["isl"]==120: low=True;e=[*e,("cfg",.8*S.L)]  # once a day, limit lowered on battery
        S.step(IL,e);S.new=False
        if row: out.write(",".join(row+[S.st,b(S.cmd[0]),b(S.cmd[1]),S.mode,"%.9f"%S.th])+"\n")
        last[0]=S.mode
