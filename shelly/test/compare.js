// Replays the recorded inputs on the Core and compares state, commands, mode and th at every second.
// Usage: node compare.js core.js file.csv ...   (or the complete script, minified or not)
const fs=require("fs"),vm=require("vm"),rl=require("readline");
const TOL=1e-6; // on th, where 1 = breaker at its limit: the recording keeps 9 decimals
const src=fs.readFileSync(process.argv[2],"utf8");
// Only for the complete script, which also starts the dry run: here nothing calls it
const stubs=()=>({print(){},Virtual:{getHandle:()=>null},Timer:{set(){}},HTTPServer:{registerEndpoint(){}},Script:{storage:{getItem:()=>null,setItem(){}}},Shelly:{}});
(async()=>{let n=0,bad=0,sc=0,low=0,maxth=0,tr={};
for(const f of process.argv.slice(3)){let c,seed,k;
for await(const l of rl.createInterface({input:fs.createReadStream(f)})){const v=l.split(",");
 if(v[0]==="S"){seed=v[1];c=stubs();vm.createContext(c);vm.runInContext(src+";this.C=C;this.P=P;this.coreStep=coreStep;this.coreInit=coreInit;",c);c.P.K=+v[2];c.P.N=+v[3];c.P.TOVR=+v[4];sc++;k=0;continue}
 k++;const lowered=v[7]==="1"&&+v[8]<c.P.L;c.P.L=+v[8];if(v[10]==="1")c.coreInit(v[9]||c.C.mode);else if(v[9])c.C.mode=v[9];
 const p=c.C.st;c.coreStep({fb:[v[0]==="1",v[1]==="1"],I0:+v[2],I1:+v[3],IL:+v[4],ilOk:v[5]==="1",k1err:v[6]==="1",changed:v[7]==="1",lowered,site:false,cfgOk:true});n++;
 if(p!==c.C.st){const q=p+">"+c.C.st;tr[q]=(tr[q]||0)+1}
 const d=Math.abs(c.C.th-+v[15]);if(d>maxth)maxth=d;if(lowered)low++;
 if(c.C.st!==v[11]||c.C.cmd[0]!==(v[12]==="1")||c.C.cmd[1]!==(v[13]==="1")||c.C.mode!==v[14]||!(d<=TOL)){if(bad++<8)console.log("MISMATCH seed",seed,"row",k,c.C.st,c.C.cmd,c.C.mode,c.C.th,"expected",v.slice(11).join(" "))}
}}
console.log("days",sc,"seconds",n,"limits lowered",low,"mismatches",bad,"max th difference",maxth);console.log(tr);process.exit(bad?1:0)})();
