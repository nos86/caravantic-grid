"""Random 12-hour days on the reference model: how often does the simulated breaker of the post trip?
Loads, faults, manual actions and limit changes are random but repeatable. The breaker already starts at 78% heat.
Usage: python3 stress.py [days, default 500] [heat assumed at startup, default 0.5]"""
import sys
from multiprocessing import Pool
from reference_model import Sim,scen
RULES=("lr","k1err","cfg","em","resc","low")  # everything that core.js does

def day(a):
    seed,start=a;x,ev,k=scen(seed);s=Sim(V=RULES,start=start,**k)
    for t,IL in enumerate(x): s.step(IL,ev.get(t,()));s.new=False
    return [state.split(":")[1] for _,state,what in s.log if what=="BREAKER TRIP"]  # mode at every trip

if __name__=="__main__":
    n=int(sys.argv[1]) if len(sys.argv)>1 else 500;start=float(sys.argv[2]) if len(sys.argv)>2 else .5
    with Pool() as p: days=p.map(day,[(seed,start) for seed in range(n)],chunksize=4)
    print(f"{n} days, {start:.0%} heat at startup: {sum(map(bool,days))} with a trip, {sum('AUTO' in d for d in days)} in AUTO")
