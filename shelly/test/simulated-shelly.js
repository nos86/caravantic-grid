// Runs the complete dry-run script on a simulated Shelly. Any unexpected call fails the test.
// Usage: node simulated-shelly.js caravantic-dry-run.shelly.js data/consumption.csv
const fs=require("fs"),vm=require("vm"),assert=require("assert");
const src=fs.readFileSync(process.argv[2],"utf8"),csv=fs.readFileSync(process.argv[3],"utf8");
function world(o={}){const w={t:0,real:[true,true],err:[],emOk:true,il:()=>0.5,store:o.store||{},kvs:o.kvs||{"caravantic-em-mini":"192.0.2.10","caravantic-charger-amps":1.45},vc:o.bare?{}:Object.assign({"number:200":6,"number:201":15,"number:202":1.05,"number:203":120,"enum:200":"AUTO","enum:201":"START","number:204":0,"text:200":"","enum:202":"NONE"},o.vc),set:{},ep:{},calls:{},prints:[],after:[],ms:1000,L:0};
 const g={print:s=>w.prints.push(s),JSON,Math,
 Virtual:{getHandle:k=>k in w.vc?{getValue:()=>w.vc[k],setValue:v=>{assert(["enum:200","enum:201","number:204","text:200","enum:202"].includes(k),"FORBIDDEN WRITE "+k);w.set[k]=(w.set[k]||0)+1;w.after.push([k,v])}}:null},
 Timer:{set:(ms,rep,f)=>{assert.equal(ms,1000);w.tick=f}},
 HTTPServer:{registerEndpoint:(n,f)=>{w.ep[n]=f}},
 Script:{storage:{getItem:k=>k in w.store?w.store[k]:null,setItem:(k,v)=>{assert(v.length<=1024&&k.length<=16);w.store[k]=v;w.writes=(w.writes||0)+1}}},
 Shelly:{getUptimeMs:()=>w.ms,getComponentStatus:(k,i)=>k==="sys"?{unixtime:1798630000+w.t,ram_free:150000}:
   {output:w.real[i],current:w.real[i]?(i?w.il():1.42):0,errors:i&&w.err.length?w.err:undefined,temperature:{tC:60}},
  call:(m,p,cb)=>{if(m==="KVS.Get")return p.key in w.kvs?cb({etag:"x",value:w.kvs[p.key]},0):cb(null,-105,"not found");
   if(m==="KVS.Set"){assert.equal(p.key,"caravantic-script");assert(typeof p.value==="string"&&p.value.length<=253&&p.key.length<=42);w.kvs[p.key]=p.value;w.kvsWrites=(w.kvsWrites||0)+1;return}
   w.calls[m]=(w.calls[m]||0)+1;assert.equal(m,"HTTP.GET","FORBIDDEN CALL "+m);assert.equal(p.url,"http://192.0.2.10/rpc/EM1.GetStatus?id=0");
   w.emOk?cb({code:200,body:JSON.stringify({current:w.il(),act_power:0})},0):cb(null,-104,"timeout")}}};
 w.c=vm.createContext(g);vm.runInContext(src,w.c);w.eval=s=>vm.runInContext(s,w.c);
 w.run=(n,dt=1000)=>{for(let i=0;i<n;i++){w.t++;w.ms+=dt;w.tick();for(const [k,v] of w.after)w.vc[k]=v;w.after=[]}};
 w.get=n=>{const r={send(){}};w.ep[n]({},r);return r.body};w.st=()=>w.eval("C.st+' '+C.mode");return w}
let ok=0;const T=(n,f)=>{f();ok++;console.log("ok  "+n)};
T("low load: stays on grid, no false override",()=>{const w=world();w.eval("setParams({L:6})");w.run(7200);assert.equal(w.st(),"FULL AUTO");assert(!w.get("log").includes("OVERRIDE"))});
T("overload: NOCH, simulated ISLAND with the real K1 closed, return after N",()=>{const w=world();w.eval("setParams({L:6})");w.run(600);w.il=()=>9;w.run(1200);assert.equal(w.st(),"ISL AUTO");assert.deepEqual(w.real,[true,true]);
 w.il=()=>0.5;w.run(890);assert.equal(w.st(),"ISL AUTO");w.run(20);assert.equal(w.st(),"FULL AUTO");assert(!w.get("log").includes("by hand"))});
T("th_real stays high while the simulated th falls",()=>{const w=world();w.eval("setParams({L:6})");w.il=()=>9;w.run(3000);assert.equal(w.st().slice(0,3),"ISL");assert(w.eval("thr")>1.5&&w.eval("C.th")<.5)});
T("real relay moved by hand: override, back after 120 min",()=>{const w=world();w.run(100);w.real[0]=false;w.run(3);assert.equal(w.st(),"MAN OVERRIDE");w.run(7150);assert.equal(w.st(),"MAN OVERRIDE");w.run(60);assert.equal(w.st().split(" ")[1],"AUTO")});
T("MANUAL never expires, AUTO ends it",()=>{const w=world();w.run(10);w.eval("setParams({mode:'MANUAL'})");w.run(20000);assert.equal(w.st(),"MAN MANUAL");w.eval("setParams({mode:'AUTO'})");w.run(2);assert.equal(w.st(),"FULL AUTO")});
T("EM Mini silent in ISLAND: return after one hour",()=>{const w=world();w.eval("setParams({L:4})");w.il=()=>9;w.run(900);assert.equal(w.st(),"ISL AUTO");w.emOk=false;w.il=()=>0.5;w.run(3500);assert.equal(w.st(),"ISL AUTO");w.run(150);assert.notEqual(w.st(),"ISL AUTO")});
T("Shelly protection on K1: ISLAND, not override",()=>{const w=world();w.run(100);w.real[1]=false;w.err=["overtemp"];w.run(5);assert.equal(w.st(),"ISL AUTO")});
T("new limit in ISLAND: restarts from ONLINE",()=>{const w=world();w.eval("setParams({L:4})");w.il=()=>9;w.run(900);w.eval("setParams({L:10})");w.run(1);assert.notEqual(w.st().slice(0,3),"ISL")});
T("out-of-range settings are rejected",()=>{const w=world();w.eval("setParams({L:99,N:1,K:9})");assert.deepEqual(JSON.parse(w.eval("JSON.stringify(P)")),{L:6,K:1.05,N:15,TOVR:120})});
T("late timer: no seconds are lost",()=>{const w=world();w.run(300,1500);assert(Math.abs(w.eval("now")-450)<=1)});
T("restart: last events are kept",()=>{const w=world();w.eval("setParams({L:4})");w.il=()=>9;w.run(900);const z=world({store:w.store});assert(z.get("log").includes(">ISL"))});
T("7 days: bounded memory and flash writes",()=>{const w=world();w.eval("setParams({L:6})");w.il=()=>w.t%5400<900?8:0.5;w.run(604800);assert(w.eval("evs.length")<=15&&w.eval("mins.length")<=30);console.log("    events",w.eval("evN"),"flash writes",w.writes,"bytes /log",w.get("log").length,"/min",w.get("min").length)});
T("components: L changed, state and th published",()=>{const w=world();w.run(5);assert.equal(w.vc["enum:201"],"FULL");assert.equal(w.vc["text:200"],"startup");w.vc["number:200"]=2;w.il=()=>9;w.run(900);assert.equal(w.eval("P.L"),2);assert.equal(w.vc["enum:201"],"ISL");
 const th=w.vc["number:204"];assert(Math.abs(th*20-Math.round(th*20))<1e-6);w.il=()=>0.5;w.vc["number:200"]=10;w.run(2);assert.notEqual(w.vc["enum:201"],"ISL");assert(w.set["enum:200"]===undefined)});
T("components: MANUAL, AUTO, timed OVERRIDE written back",()=>{const w=world();w.run(5);w.vc["enum:200"]="MANUAL";w.run(9000);assert.equal(w.st(),"MAN MANUAL");w.vc["enum:200"]="AUTO";w.run(3);assert.equal(w.st(),"FULL AUTO");
 w.real[0]=false;w.run(6);assert.equal(w.vc["enum:200"],"OVERRIDE");w.vc["enum:200"]="AUTO";w.run(6);assert.equal(w.st().split(" ")[1],"AUTO");w.vc["enum:200"]="OVERRIDE";w.run(7100);assert.equal(w.vc["enum:200"],"OVERRIDE");w.run(200);assert.equal(w.vc["enum:200"],"AUTO")});
T("restart: MANUAL is kept, OVERRIDE is not; settings restored",()=>{let w=world({vc:{"enum:200":"MANUAL","number:200":3}});w.run(5);assert.equal(w.st(),"MAN MANUAL");assert.equal(w.eval("P.L"),3);w=world({vc:{"enum:200":"OVERRIDE"}});w.run(5);assert.equal(w.vc["enum:200"],"AUTO")});
T("runs without virtual components",()=>{const z=world({bare:true});z.run(5);assert.equal(z.st(),"FULL AUTO")});
T("tap on simulated relays: override, real relays untouched, back to automatic",()=>{const w=world();w.run(10);assert.equal(w.vc["enum:202"],"K0+K1");w.vc["enum:202"]="K0";w.run(4);assert.equal(w.st(),"MAN OVERRIDE");assert.equal(w.vc["enum:202"],"K0");assert.deepEqual(w.real,[true,true]);
 w.vc["enum:202"]="NONE";w.run(5);assert.equal(w.st(),"MAN OVERRIDE");assert.equal(w.eval("V.join()"),"false,false");w.vc["enum:202"]="K0+K1";w.run(5);w.vc["enum:200"]="AUTO";w.run(5);assert.equal(w.st(),"FULL AUTO");
 w.vc["enum:202"]="K1";w.run(7300);assert.equal(w.st().split(" ")[1],"AUTO");w.vc["enum:200"]="MANUAL";w.run(5);w.vc["enum:202"]="K0";w.run(9000);assert.equal(w.st(),"MAN MANUAL");assert.equal(w.vc["enum:202"],"K0");assert.deepEqual(w.real,[true,true])});
T("simulated K1 open, then AUTO: ISLAND and return, enum in sync",()=>{const w=world();w.run(10);w.vc["enum:202"]="K0";w.run(5);w.vc["enum:200"]="AUTO";w.run(6);assert.equal(w.st(),"ISL AUTO");w.run(905);assert.equal(w.st(),"FULL AUTO");assert.equal(w.vc["enum:202"],"K0+K1")});
T("startup at 10 A, then 4 A at low load: stays on grid",()=>{const w=world({vc:{"number:200":10}});w.il=()=>.05;w.run(1);assert(w.eval("C.th")<.5);w.run(409);w.vc["number:200"]=4;w.run(600);assert.equal(w.st(),"FULL AUTO");assert(w.eval("C.th")<.3);const z=world({vc:{"number:200":10}});z.il=()=>.05;z.run(10);z.vc["number:200"]=2;z.run(3);assert(z.eval("C.th")<=.5);assert.equal(z.st(),"FULL AUTO")});
T("limit lowered in ISLAND: stays on battery and the count restarts",()=>{const w=world({vc:{"number:200":4}});w.il=()=>9;w.run(1200);assert.equal(w.st(),"ISL AUTO");w.il=()=>.5;w.run(600);w.vc["number:200"]=2;w.run(3);assert.equal(w.st(),"ISL AUTO");assert.equal(w.vc["text:200"],"limit lowered");w.run(880);assert.equal(w.st(),"ISL AUTO");w.run(25);assert.equal(w.st(),"FULL AUTO")});
T("limit raised in ISLAND: immediate return",()=>{const w=world({vc:{"number:200":4}});w.il=()=>9;w.run(1200);w.il=()=>.5;w.run(60);assert.equal(w.st(),"ISL AUTO");w.vc["number:200"]=6;w.run(3);assert.equal(w.st(),"FULL AUTO")});
T("real overload, then a lower limit: measured heat still counts",()=>{const w=world({vc:{"number:200":10}});w.il=()=>7;w.run(900);assert.equal(w.st().slice(0,4),"FULL");w.vc["number:200"]=4;w.run(3);assert.equal(w.st(),"ISL AUTO")});
T("installation from the KVS, status written once",()=>{const w=world({kvs:{"caravantic-em-mini":"192.0.2.10","caravantic-charger-amps":"2.5"}});assert.equal(w.eval("I_CHG"),2.5);
 assert.deepEqual(JSON.parse(w.kvs["caravantic-script"]),{version:"dev",missing:[]});assert.equal(w.kvsWrites,1);assert(!w.get("log").includes("MISSING"));const z=world({kvs:w.kvs});assert.equal(z.kvsWrites,undefined)});
T("values missing or wrong in the KVS: reported, the script runs",()=>{for(const kvs of [{},{"caravantic-em-mini":"http://192.0.2.10/","caravantic-charger-amps":"1,45"},{"caravantic-em-mini":"","caravantic-charger-amps":0},{"caravantic-em-mini":5,"caravantic-charger-amps":null},{"caravantic-charger-amps":true},{"caravantic-charger-amps":[2]}]){
 const w=world({kvs});w.run(5);assert.equal(w.st(),"FULL AUTO");assert.equal(w.eval("I_CHG"),1.45);assert.deepEqual(w.calls,{});assert.deepEqual(JSON.parse(w.kvs["caravantic-script"]).missing,["caravantic-em-mini","caravantic-charger-amps"]);assert(w.get("log").includes("MISSING IN THE KVS"))}});
T("no EM Mini (\"none\"): no HTTP calls, return after one hour",()=>{const w=world({kvs:{"caravantic-em-mini":"none","caravantic-charger-amps":1.45}});assert.deepEqual(JSON.parse(w.kvs["caravantic-script"]).missing,[]);w.eval("setParams({L:4})");w.il=()=>9;w.run(900);assert.equal(w.st(),"ISL AUTO");w.il=()=>.5;w.run(3700);assert.notEqual(w.st(),"ISL AUTO");assert.deepEqual(w.calls,{})});
// real consumption of a camper over 30 hours: minutes from the start
const D={};for(const r of csv.trim().split("\n").slice(1)){const [k,...v]=r.split(",").map(Number);D[k]=v}
console.log("minutes of real consumption:",Object.keys(D).length);
for(const L of [2,4,6,10])T("real consumption with L="+L,()=>{const w=world();w.eval("setParams({L:"+L+"})");w.il=()=>{const s=w.t,q=D[Math.floor(s/60)];if(!q)return .52;const [a,b,m]=q;return a-b>.3?(s%60<60*(m-b)/(a-b)?a:b):m};
 w.run(30*3600);const h=w.prints.filter(x=>x.startsWith("[dry-run]"));const n=k=>h.filter(x=>x.includes(k)).length;assert(!h.some(x=>x.includes("by hand")));assert.deepEqual(Object.keys(w.calls),["HTTP.GET"]);
 console.log("    on battery",n(">ISL"),"times, charging paused",n(">NOCH"),"| max th_real",Math.max(...w.get("min").split("\n").slice(1,-1).map(r=>+r.split(",")[3])).toFixed(2),"in the last 30 rows")});
console.log("passed",ok);
