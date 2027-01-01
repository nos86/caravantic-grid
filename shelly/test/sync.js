// The script, its example configuration and components.json must describe the same virtual components.
// Usage: node sync.js ../dist/caravantic-dry-run.min.js
const fs=require("fs"),path=require("path"),vm=require("vm"),assert=require("assert");
const src=fs.readFileSync(process.argv[2],"utf8"),list=JSON.parse(fs.readFileSync(path.join(__dirname,"../components.json"),"utf8"));
const comp=Object.fromEntries(list.map(c=>[c.type+":"+c.id,c.config])),ids=Object.keys(comp).sort();
assert.equal(ids.length,list.length,"duplicate id in components.json");
const load=(vc,code=src)=>{const c=vm.createContext({print(){},Virtual:{getHandle:k=>k in vc?{getValue:()=>vc[k],setValue(){}}:null},Timer:{set(){}},HTTPServer:{registerEndpoint(){}},Script:{storage:{getItem:()=>null,setItem(){}}},Shelly:{}});
 vm.runInContext(code,c);return s=>vm.runInContext(s,c)};
const defaults=Object.fromEntries(ids.map(k=>[k,comp[k].default_value])),run=load(defaults),VC=run("VC");
assert.deepEqual(Object.values(VC).sort(),ids,"components used by the script and components.json");
const names=Object.keys(run("P"));
// without components, the values come from the source files
const core=load({},fs.readFileSync(path.join(__dirname,"../src/core.js"),"utf8")),bare=load({});
for(const k of names){const c=comp[VC[k]],P=()=>run("P."+k),put=v=>run("setParams({"+k+":"+v+"})"),step=c.meta.ui.step;
 assert.equal(core("P."+k),c.default_value,k+": default in core.js and components.json");
 assert.equal(bare("P."+k),c.default_value,k+": default in the configuration and components.json");
 for(const v of [c.min,c.max]){put(v);assert.equal(P(),v,k+": "+v+" is allowed by components.json, refused by the script")}
 for(const v of [c.min-step,c.max+step]){put(c.default_value);put(v);assert.equal(P(),c.default_value,k+": "+v+" is refused by components.json, allowed by the script")}}
for(const m of comp[VC.mode].options){run("setParams({mode:'"+m+"'})");assert.equal(run("C.mode"),m,"mode "+m)}
assert.deepEqual([...run("REL")],comp[VC.relays].options,"simulated relays");
// every state named in the source, and no other
const text=fs.readFileSync(path.join(__dirname,"../src/core.js"),"utf8"),used=new Set(["START"]);
for(const m of text.matchAll(/go\("(\w+)"|\? "(FULL)" : "(NOCH)"/g))for(const s of m.slice(1))if(s)used.add(s);
assert.deepEqual([...used].sort(),[...comp[VC.st].options].sort(),"states in core.js and components.json");
console.log("ok  script, configuration and components.json agree on",ids.length,"components");
