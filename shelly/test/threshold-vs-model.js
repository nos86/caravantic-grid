// Produces the numbers quoted in docs/thermal-model.md. Usage: node threshold-vs-model.js
// 1) seconds until the model reaches 80% and 100% at constant current
// 2) switches to battery on real consumption: plain current threshold against the thermal model
const fs=require("fs"),vm=require("vm"),path=require("path");
const src=fs.readFileSync(path.join(__dirname,"../src/core.js"),"utf8")+";this.C=C;this.P=P;this.thermal=thermal;this.coreStep=coreStep;this.coreInit=coreInit;";
const core=()=>{const c={};vm.createContext(c);vm.runInContext(src,c);return c};
console.log("heat at start,I/L,s to 80%,s to 100%");
for(const x0 of [0,.5])for(const m of [1,1.13,1.25,1.45,2,3]){const c=core();c.P.L=6;const a=x0*(6*c.P.K)**2,x=[a,a,a];let t8="never",t1="never";
 for(let t=1;t<=7200;t++){const th=c.thermal(x,m*6);if(t8==="never"&&th>=.8)t8=t;if(th>=1){t1=t;break}}console.log([x0,m,t8,t1].join())}
const D={};for(const r of fs.readFileSync(path.join(__dirname,"data/consumption.csv"),"utf8").trim().split("\n").slice(1)){const [k,...v]=r.split(",").map(Number);D[k]=v}
const load=s=>{const q=D[Math.floor(s/60)];if(!q)return .52;const [a,b,m]=q;return a-b>.3?(s%60<60*(m-b)/(a-b)?a:b):m},ICH=1.42;
// Same states and return rules; the threshold variant acts as soon as the current exceeds L.
function run(L,plain){const c=core();c.P.L=L;c.coreInit("AUTO");let fb=[true,true],n=0,min=0;
 for(let s=0;s<30*3600;s++){const IL=load(s),I0=fb[0]?ICH:0,I1=fb[1]?IL:0,p=c.C.st;
  if(plain){const v=I0+I1>L?(fb[0]&&I1<=L?.9:1):0;c.thermal=()=>v}
  c.coreStep({fb,I0,I1,IL,ilOk:true,k1err:false,cfgOk:true});if(c.C.st==="ISL"){min++;if(p!=="ISL")n++}fb=[...c.C.cmd]}
 return [n,Math.round(min/60)]}
console.log("L,switches threshold,minutes on battery threshold,switches model,minutes on battery model");
for(const L of [4,6,10])console.log([L,...run(L,true),...run(L,false)].join());
