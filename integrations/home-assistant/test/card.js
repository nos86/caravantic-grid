// Opens the card in a browser with fake data: no errors and no command to the real relays.
// Usage: node card.js   (needs playwright; screenshots go to output/)
const {chromium}=require('playwright');const fs=require('fs'),path=require('path'),assert=require('assert');
const OUT=path.join(__dirname,'output');fs.mkdirSync(OUT,{recursive:true});
const st={};const set=(k,v,a={})=>st[k]={state:String(v),attributes:a,last_changed:new Date(Date.now()-6e5).toISOString()};
const base=()=>{for(const k in st)delete st[k];for(const [k,v] of Object.entries({'sensor.ac_grid_state':'FULL','sensor.ac_grid_breaker_heat':.3,'sensor.ac_grid_reason':'startup','select.ac_grid_mode':'AUTO','select.ac_grid_simulated_relays':'K0+K1','number.ac_grid_hook_up_limit':6,'number.ac_grid_return_delay':15,'number.ac_grid_breaker_margin':1.05,'number.ac_grid_override_duration':120,'switch.ac_grid_dry_run':'on','switch.battery_charger':'on','switch.inverter_input':'on','sensor.battery_charger_current':.638,'sensor.inverter_input_current':.651,'sensor.battery_charger_power':93.3,'sensor.inverter_input_power':129,'sensor.grid_power':222,'sensor.inverter_output_current':.62,'sensor.inverter_output_power':122,'sensor.shelly_2pm_temperature':60.4,'sensor.battery_charger_dc_current':5.7,'sensor.solar_current':.29,'sensor.solar_power':8,'sensor.alternator_current':0,'sensor.alternator_power':0,'sensor.battery_current':0,'sensor.battery_power':0,'sensor.battery_voltage':13.49,'sensor.battery_soc':99}))set(k,v);};
(async()=>{const b=await chromium.launch();
const js=fs.readFileSync(process.argv[2]||path.join(__dirname,'../card/grid-battery-card.js'),'utf8');
const queue=[],run=(...a)=>{queue.push(a)};   // all the cases first, then a few pages at a time
const show=async(n,view,w,dark,ch,act,cfg={})=>{base();ch&&ch();const now=structuredClone(st),p=await b.newPage({viewport:{width:w,height:900}});const er=[];p.on('pageerror',e=>er.push(e.message));p.on('console',m=>m.type()!='log'&&!(cfg.heat==='error'&&/no history/.test(m.text()))&&!(cfg.kvs&&cfg.kvs.error&&/no key/.test(m.text()))&&er.push(m.text()));
await p.setContent('<body style="margin:0"></body>');await p.addScriptTag({content:js});
await p.evaluate(([st,view,dark,cfg])=>{window.calls=[];const c=document.createElement('grid-battery-card');c.setConfig({view,...cfg.card,entities:{...(cfg.only?{}:USUAL_ENTITIES),...cfg.entities}});const z=Date.now()/1000;c.hass={states:st,themes:{darkMode:dark},services:{shelly:{get_kvs_value:{}}},entities:cfg.kvs===undefined?{}:{'sensor.ac_grid_state':{device_id:'d1'}},callService:async(...a)=>{calls.push(a)},callWS:async q=>{(window.asked??=[]).push(q);if(q.type==='call_service'){if(cfg.kvs.error)throw{message:'no key',translation_key:cfg.kvs.error};return{response:{value:cfg.kvs}}}if(cfg.heat==='error')throw Error('no history');const ago=t=>(Date.now()-Date.parse(t))/36e5,back=ago(q.start_time),end=ago(q.end_time);return{'sensor.ac_grid_breaker_heat':cfg.heat?cfg.heat.filter(e=>e.h<back&&e.h>=end).map(e=>({s:e.s,lu:z-e.h*3600})):[{s:'0.3',lu:z-7000},{s:'0.7',lu:z-3000},{s:'0.4',lu:z-1000}]}}};document.body.append(c);window.c=c},[now,view,dark,cfg]);
await p.waitForTimeout(900);if(act)act.check(await p.evaluate(act));await p.screenshot({path:path.join(OUT,n+'.png'),fullPage:true});assert.deepEqual(er,[],n);console.log('ok ',n);await p.close()};
const off=()=>{for(const k in st)if(/ac_grid|battery_charger|inverter_input|grid_power/.test(k))st[k].state='unavailable'};
const clic=()=>{const R=c.shadowRoot,q=x=>R.querySelector(x).dispatchEvent(new MouseEvent('click',{bubbles:true}));q('#relay-sockets');q('#relay-charger');q('#relay-sockets .tap-area');q('[data-mode=MANUAL]');q('#limit-buttons [data-limit="4"]');q('#margin-buttons [data-margin="1.05"]');q('#delay-plus');q('#restore-defaults');return calls};
clic.check=c=>{assert(c.length>0);for(const [d,,x,g] of c){const e=(g&&g.entity_id)||(x&&x.entity_id)||'';assert(d!=='switch'&&!String(e).startsWith('switch.'),'command to a real relay: '+e)}console.log('    commands sent:',c.map(q=>q[0]+'.'+q[1]).join(', '))};
// What the user reads. Hidden parts are left out.
const read=()=>{const R=c.shadowRoot,q=x=>R.querySelector(x),N=['hookUp','solar','alternator','inverter','charger','battery','sockets','loads'];const tech=R=>R.querySelector('#overview').hidden,on=e=>!e.closest('[hidden]'),all=x=>[...R.querySelectorAll(x)].filter(on);return{shown:[0,1,2,3,4,5,6,7].filter(i=>on(q('#icon-'+N[i]))).join(''),lines:[...q('#base-lines').children].flatMap((e,i)=>on(e)?[i]:[]).join(''),relays:all('.relay').length,grey:[0,1,2,3,4,5,6,7].filter(i=>on(q('#icon-'+N[i]))&&q('#icon-'+N[i]).classList.contains('inactive')).join(''),flow8:(()=>{const k=q('#flow-canvas');if(!k.width||tech(R))return'';const z=k.width/412,D=k.getContext('2d').getImageData(0,0,k.width,k.height).data;return[[44,200],[140,206],[239,299],[180,404],[44,390],[310,390],[240,180],[325,180]].flatMap(([x,y],i)=>D[(Math.round(y*z)*k.width+Math.round(x*z))*4+3]>0?[i]:[]).join('')})(),cards:all('section.card h2').map(e=>e.textContent),vals:all('dd').map(e=>e.textContent),sets:['#limit-value','#margin-text','#delay-value','#duration-value'].map(x=>q(x).textContent),steps:['#delay-minus','#delay-plus','#duration-minus','#duration-plus'].map(x=>q(x).disabled),rows:all('dt').map(e=>e.textContent),conf:q('#missing').hidden?null:q('#missing').textContent.replace(/\s+/g,' ').trim(),title:q('#title').textContent,why:q('#reason').textContent,hook:q('#hook-up-current').textContent,flow:q('#value-hookUp').textContent,labels:[0,1,2,3,4,5,6,7].map(i=>!on(q('#icon-'+N[i]))?'':q('#value-'+N[i]).textContent+'|'+q('#detail-'+N[i]).textContent),soc:q('#battery-charge').textContent,real:q('#real-relays').textContent,alerts:q('#alerts').textContent}};
const expect=f=>Object.assign(eval('('+read+')'),{check:f});
const drop=(...k)=>()=>{for(const x of k){assert(x in st,x);delete st[x]}};
const cases=async()=>{
await run('g_ok','overview',1100,false,null,expect(r=>assert.equal(r.conf,null)));
await run('h_nostate','overview',1100,false,drop('sensor.ac_grid_state'),expect(r=>{assert.match(r.conf,/^1 entity.*state: sensor\.ac_grid_state/);assert.equal(r.title,'Shelly state not found');assert.doesNotMatch(r.title+r.why+r.hook,/not connected|run on battery/i)}));
await run('i_off','overview',1100,false,off,expect(r=>{assert.equal(r.conf,null);assert.equal(r.title,'Hook-up not connected')}));
await run('j_partial','overview',1100,false,drop('sensor.inverter_input_current','switch.battery_charger','sensor.battery_soc'),expect(r=>{assert.match(r.conf,/^3 entities/);assert.match(r.why,/margin left is unknown/);assert.match(r.hook,/^n\/a/);assert.equal(r.flow,'n/a');assert.equal(r.soc,'n/a');assert.match(r.real,/charger unknown, grid to sockets closed/)}));
await run('p_labels','overview',1100,false,drop('sensor.inverter_output_current','sensor.inverter_output_power','sensor.battery_current','sensor.battery_power','sensor.solar_current','sensor.solar_power','sensor.battery_charger_power'),expect(r=>{for(const i of [1,3,5,6])assert.equal(r.labels[i],'n/a|n/a','label '+i);assert.equal(r.labels[7],'n/a|');assert.equal(r.labels[0],'1.3 A|n/a');assert.equal(r.labels[4],'0.6 A|n/a');assert.equal(r.labels[2],'0.0 A|0 W')}));
// 12 V loads are computed: unknown if a source is unavailable, fine if that source is not installed
await run('t_loads','overview',1100,false,()=>{st['sensor.solar_power'].state='unavailable'},expect(r=>assert.equal(r.labels[7],'n/a|')));
await run('u_loads','overview',1100,false,()=>{st['sensor.solar_power'].state='unavailable'},expect(r=>{assert.equal(r.labels[1],'');assert.match(r.labels[7],/ A\|\d+ W/)}),{entities:{solar_current:undefined,solar_power:undefined}});
await run('v_loads','overview',1100,false,()=>{st['sensor.battery_voltage'].state='unknown'},expect(r=>assert.equal(r.labels[7],'n/a|')));
await run('s_limit','overview',1100,false,drop('number.ac_grid_hook_up_limit'),expect(r=>{assert.match(r.why,/margin left is unknown/);assert.equal(r.hook,'1.3 of ? A')}));
await run('k_null','overview',1100,false,drop('sensor.solar_current','sensor.solar_power'),expect(r=>{assert.equal(r.conf,null);assert.equal(r.shown,'0234567');assert.equal(r.lines,'0123457')}),{entities:{solar_current:null,solar_power:null}});
// Not defined: not drawn. Defined but unknown: still drawn, as n/a
const no=(...k)=>Object.fromEntries(k.map(x=>[x,undefined]));
await run('q_noalt','overview',1100,false,null,expect(r=>{assert.equal(r.shown,'0134567');assert.equal(r.lines,'0123456')}),{entities:no('alternator_current','alternator_power')});
// No power entity: icons and lines follow the current. No current either way: grey
const alt=(a,w)=>()=>{st['sensor.alternator_current'].state=String(a);st['sensor.alternator_power'].state=String(w)},PW=['charger_power','inverter_input_power','hook_up_power','inverter_output_power','solar_power','alternator_power'];
await run('x_power','overview',1100,false,alt(12,160),expect(r=>{assert.equal(r.grey,'');assert.equal(r.flow8,'0124567')}));
await run('x_nopower','overview',1100,false,alt(12,160),expect(r=>{assert.equal(r.grey,'');assert.match(r.flow8,/^0124.*67$/);assert.equal(r.labels[2],'12.0 A|')}),{entities:no(...PW)});
await run('x_nocurrent','overview',1100,false,alt(12,160),expect(r=>{assert.equal(r.grey,'');assert.equal(r.flow8,'0124567')}),{entities:no('solar_current','alternator_current','inverter_output_current')});
await run('x_idle','overview',1100,false,alt(0,0),expect(r=>{assert.equal(r.grey,'2');assert.doesNotMatch(r.flow8,/7/)}),{entities:no(...PW)});
await run('x_island','overview',1100,false,()=>{st['sensor.ac_grid_state'].state='ISL';st['select.ac_grid_simulated_relays'].state='K0'},expect(r=>{assert.match(r.flow8,/3/);assert.doesNotMatch(r.flow8,/^0/);assert(!/[36]/.test(r.grey))}),{entities:no(...PW)});
await run('q_unkalt','overview',1100,false,()=>{for(const k of['current','power'])st['sensor.alternator_'+k].state='unknown'},expect(r=>{assert.equal(r.shown,'01234567');assert.equal(r.labels[2],'n/a|n/a')}));
const unk=(...k)=>()=>{for(const x of k){assert(x in st,x);st[x].state='unknown'}},SETS=['hook_up_limit','return_delay','breaker_margin','override_duration'].map(x=>'number.ac_grid_'+x);
await run('w_alerts','overview',1100,false,()=>{unk(...SETS,'sensor.battery_soc','sensor.inverter_output_power')();st['select.ac_grid_mode'].state='OVERRIDE'},expect(r=>{assert.match(r.alerts,/Automation pausedThe/);assert.doesNotMatch(r.alerts,/0 W|0%|\d h|limit set|after \d/)}));
await run('w_tech','technical',1100,false,unk(...SETS,'select.ac_grid_mode'),expect(r=>{assert.deepEqual(r.sets,['n/a','n/a','n/a','n/a']);assert.deepEqual(r.steps,[true,true,true,true]);for(const k of['Mode','Lr, return threshold'])assert.equal(r.vals[r.rows.indexOf(k)],'n/a',k)}));
// Alerts, computed by the card. ago: seconds since the last change
const AL={man:/Manual mode/,isl:/Running on battery/,ovr:/Automation paused/,trip:/may have trippedThe Shelly went/,unr:/Shelly unreachable/,bat:/Battery low/,load:/inverter limit/,prot:/own protection/,inact:/Protection inactive/,old:/too old for this card/,conf:/is not configured/};
const only=(...k)=>expect(r=>assert.deepEqual(Object.keys(AL).filter(x=>AL[x].test(r.alerts)),k));
const ch=(o,ago=600)=>()=>{for(const[k,v]of Object.entries(o)){assert(k in st,k);set(k,v)}for(const k in o)st[k].last_changed=new Date(Date.now()-ago*1e3).toISOString()};
const S='sensor.ac_grid_state',gone2=ago=>()=>{off();ch({[S]:'unavailable'},ago)()};
await run('y_none','overview',1100,false,null,only());
await run('y_man','overview',1100,false,ch({'select.ac_grid_mode':'MANUAL',[S]:'MAN'}),only('man'));
await run('y_ovr','overview',1100,false,ch({'select.ac_grid_mode':'OVERRIDE',[S]:'MAN'}),only('ovr'));
await run('y_isl','overview',1100,false,ch({[S]:'ISL'}),only('isl'));
await run('y_prot','overview',1100,false,ch({[S]:'ISL','sensor.ac_grid_reason':'Shelly protection'}),only('isl','prot'));
// The title gives the cause written by the script, and none if there is none
for(const [n,why,want] of [['th','th 100%',', limit exceeded'],['low','limit lowered',', limit lowered meanwhile'],['prot','Shelly protection',', Shelly protection'],['boot','startup',''],['unk','unknown','']])
await run('y_why_'+n,'overview',1100,false,ch({[S]:'ISL','sensor.ac_grid_reason':why}),expect(r=>{assert.equal(r.title,'Sockets on battery'+want);assert(r.alerts.includes('Running on battery'+want+'Back to'),r.alerts)}));
await run('y_bat','overview',1100,false,ch({'switch.inverter_input':'off','sensor.battery_soc':20}),only('bat'));
await run('y_bat21','overview',1100,false,ch({'switch.inverter_input':'off','sensor.battery_soc':21}),only());
await run('y_batgrid','overview',1100,false,ch({'sensor.battery_soc':10}),only());
await run('y_batunk','overview',1100,false,ch({[S]:'ISL','sensor.battery_soc':'unknown'}),only('isl'));
await run('y_start','overview',1100,false,ch({[S]:'START'},125),only('inact'));
await run('y_start0','overview',1100,false,ch({[S]:'START'},100),only());
await run('y_script','overview',1100,false,ch({'switch.ac_grid_dry_run':'off'},125),only('inact'));
await run('y_script0','overview',1100,false,()=>{ch({'switch.ac_grid_dry_run':'off'},20)();ch({[S]:'START'},130)()},only('inact'));
// Offline: the last heat is in the history, maybe far back if Home Assistant restarted
const H=(...x)=>({heat:x.map(([h,s])=>({h,s:String(s)}))});
await run('y_trip','overview',1100,false,gone2(125),only('trip'),H([.5,.5],[.04,.85],[.034,'unavailable']));
await run('y_trip0','overview',1100,false,gone2(100),only(),H([.04,.85],[.03,'unavailable']));
await run('y_cool','overview',1100,false,gone2(125),only(),H([.5,.9],[.04,.75],[.034,'unavailable']));
await run('y_old','overview',1100,false,gone2(125),only('trip'),H([30,.9],[29,'unavailable']));
// A value recorded after the Shelly went offline does not count
await run('y_after','overview',1100,false,gone2(125),only(),H([.04,.5],[.034,'unavailable'],[.01,.95]));
await run('y_nohist','overview',1100,false,gone2(125),only('unr'),H());
await run('y_error','overview',1100,false,gone2(125),only('unr'),{heat:'error'});
await run('y_noheat','overview',1100,false,gone2(125),only(),{...H(),entities:no('breaker_heat')});
await run('y_unknown','overview',1100,false,ch({[S]:'unknown'}),only(),H());
await run('y_tech','technical',1100,false,gone2(125),only());
// Delays pass with the page open and no news from Home Assistant. Only the clock of the page moves
const later=s=>{const f=eval(`(()=>{const now=Date.now;const A=()=>c.shadowRoot.querySelector('#alerts').textContent,a=A();Date.now=()=>now()+${s}e3;c._view.update();return new Promise(ok=>setTimeout(()=>ok([a,A()]),50))})`);return f};
const then=(s,x)=>Object.assign(later(s),{check:([a,b])=>{assert.doesNotMatch(a,AL[x]);assert.match(b,AL[x])}});
// The high load alert needs a threshold. Its delay is 10 seconds unless it is set
const W=(high_load_power,high_load_delay)=>({card:{high_load_power,high_load_delay}}),never=Object.assign(later(3600),{check:([,b])=>assert.doesNotMatch(b,AL.load)});
const load={[S]:'ISL','sensor.inverter_output_power':1950};
await run('z_load','overview',1100,false,ch(load),then(10,'load'),W(1900));
await run('z_load9','overview',1100,false,ch(load),Object.assign(later(8),{check:([,b])=>assert.doesNotMatch(b,AL.load)}),W(1900));
await run('z_trip','overview',1100,false,gone2(60),then(65,'trip'),H([.1,.9],[.01,'unavailable']));
await run('z_start','overview',1100,false,ch({[S]:'START'},60),then(65,'inact'));
await run('z_unset','overview',1100,false,ch(load),never);
await run('z_zero','overview',1100,false,ch(load),never,W(0));
await run('z_empty','overview',1100,false,ch(load),never,W(''));
await run('z_equal','overview',1100,false,ch(load),never,W(1950));
await run('z_text','overview',1100,false,ch(load),then(10,'load'),W('1900',''));
await run('z_low','overview',1100,false,ch({...load,'sensor.inverter_output_power':600}),then(10,'load'),W(500));
await run('z_nodelay','overview',1100,false,ch(load),only('isl','load'),W(1900,0));
await run('z_long','overview',1100,false,ch(load),then(30,'load'),W(1900,30));
await run('z_long29','overview',1100,false,ch(load),Object.assign(later(28),{check:([,b])=>assert.doesNotMatch(b,AL.load)}),W(1900,30));
await run('z_grid','overview',1100,false,ch({'sensor.inverter_output_power':1950}),never,W(1900));
// A short drop of the load starts the 10 seconds again
const drop1=()=>{const now=Date.now;let t=0;Date.now=()=>now()+t;const put=w=>{const h=c._hass,k='sensor.inverter_output_power';c.hass={...h,states:{...h.states,[k]:{...h.states[k],state:String(w)}}}};t=8e3;put(1950);put(1000);t=9e3;put(1950);t=15e3;put(1960);const a=c.shadowRoot.querySelector('#alerts').textContent;t=20e3;put(1960);return[a,c.shadowRoot.querySelector('#alerts').textContent]};
drop1.check=([a,b])=>{assert.doesNotMatch(a,AL.load);assert.match(b,AL.load)};
await run('z_drop','overview',1100,false,ch(load),drop1,W(1900));
// The mode entity disappears during an override: the card must keep updating
const gone=()=>{const h=c._hass;c.hass={...h,states:{...h.states,'select.ac_grid_mode':undefined}};return{ov:c.shadowRoot.querySelector('#override').hidden,t:c.shadowRoot.querySelector('#mode-text').textContent}};
gone.check=r=>assert.deepEqual(r,{ov:true,t:'Mode not available.'});
await run('w_gone','overview',1100,false,()=>{st['select.ac_grid_mode'].state='OVERRIDE';st['sensor.ac_grid_state'].state='MAN'},gone);
await run('q_nobat','overview',1100,false,null,expect(r=>{assert.equal(r.shown,'012346');assert.equal(r.lines,'014');assert(!r.cards.includes('Battery'))}),{entities:no('battery_charge','battery_current','battery_power','battery_voltage')});
await run('q_noinv','overview',1100,false,null,expect(r=>{assert.equal(r.shown,'012457');assert.equal(r.lines,'12567');assert.match(r.labels[7],/ A\|\d+ W/)}),{entities:no('inverter_output_current','inverter_output_power')});
await run('q_norel','overview',1100,false,null,expect(r=>{assert.equal(r.relays,0);assert.equal(r.real,'');assert(!r.cards.includes('Control'));assert.equal(r.hook,'1.3 A')}),{entities:no('simulated_relays','charger_relay','sockets_relay','mode','hook_up_limit')});
await run('q_solaronly','overview',1100,false,null,expect(r=>{assert.equal(r.shown,'1');assert.equal(r.title,'Shelly state not chosen');assert.deepEqual(r.cards,['Power flow, with simulated relays'])}),{only:true,entities:{solar_current:'sensor.solar_current',solar_power:'sensor.solar_power'}});
await run('q_techmin','technical',1100,false,null,expect(r=>{assert.deepEqual(r.cards,['Settings','Automation','Connection']);assert.deepEqual(r.rows,['State','Shelly 2PM','Version, script / card']);assert.match(r.vals[2],/^n\/a \/ /)}),{only:true,entities:{state:'sensor.ac_grid_state',return_delay:'number.ac_grid_return_delay'}});
await run('q_nothing','overview',420,true,null,expect(r=>{assert.equal(r.conf,null);assert.deepEqual(r.cards,[]);assert.equal(r.title,'Shelly state not chosen')}),{only:true});
await run('q_techno','technical',1100,false,null,expect(r=>{assert.deepEqual(r.cards,[]);assert.equal(r.conf,null)}),{only:true});
// The settings form offers every entity of the card exactly once, with a label and the right domain
const form=()=>{const F=customElements.get('grid-battery-card').getConfigForm(),l=F.schema.filter(q=>q.name==='entities').flatMap(q=>q.schema);return{keys:Object.keys(USUAL_ENTITIES).sort(),form:l.map(q=>q.name).sort(),extra:F.schema.filter(q=>q.name==='').flatMap(q=>q.schema).map(q=>[q.name,!!F.computeLabel(q)]),wrong:l.filter(q=>!F.computeLabel(q)||USUAL_ENTITIES[q.name].split('.')[0]!==q.selector.entity.filter.domain).map(q=>q.name)}};
form.check=r=>{assert.deepEqual(r.form,r.keys);assert.deepEqual(r.wrong,[]);assert.deepEqual(r.extra,[['high_load_power',true],['high_load_delay',true]])};
await run('r_form','overview',1100,false,null,form);
// Version and configuration of the script, read from the Shelly KVS
const K=(version,missing=[])=>({kvs:{version,missing}});
await run('k_same','overview',1100,false,null,only(),K('0.1.0'));
await run('k_text','overview',1100,false,null,only(),{kvs:JSON.stringify({version:'0.1.0',missing:[]})});
await run('k_newer','overview',1100,false,null,only(),K('0.10.0'));
await run('k_older','overview',1100,false,null,only('old'),K('0.0.9'));
await run('k_dev','overview',1100,false,null,only(),K('dev'));
await run('k_before','overview',1100,false,null,only('old'),{kvs:{error:'rpc_call_error'}});
await run('k_unread','overview',1100,false,null,only(),{kvs:{error:'device_communication_error'}});
await run('k_conf','overview',1100,false,null,expect(r=>{assert.match(r.alerts,/KVS: caravantic-em-mini\. /);assert.doesNotMatch(r.alerts,AL.old)}),K('0.1.0',['caravantic-em-mini']));
await run('k_off','overview',1100,false,off,only(),K('0.0.9'));
await run('k_tech','technical',1100,false,null,expect(r=>assert.match(r.vals[r.rows.indexOf('Version, script / card')],/^0\.1\.0 \/ /)),K('0.1.0'));
// Read once if all is well. After a restart of the script, once more, when it has had the time to write
const again=async()=>{const n=()=>asked.filter(q=>q.type==='call_service').length,a=n(),now=Date.now;let t=0;Date.now=()=>now()+t;const h=c._hass,k='switch.ac_grid_dry_run';t=36e5;c._view.update();const b=n();
 c.hass={...h,states:{...h.states,[k]:{...h.states[k],last_changed:new Date(Date.now()).toISOString()}}};const d=n();t+=6e3;c._view.update();return[a,b,d,n(),asked.find(q=>q.type==='call_service').service_data]};
again.check=r=>assert.deepEqual(r,[1,1,1,2,{device_id:'d1',key:'caravantic-script'}]);
await run('k_again','overview',1100,false,null,again,K('0.1.0'));
// The limit goes straight to the Shelly
const limit=()=>{c.shadowRoot.querySelector('#limit-buttons [data-limit="4"]').click();return calls};limit.check=c=>assert.equal(c[0][3].entity_id,'number.ac_grid_hook_up_limit');
await run('m_limit','technical',1100,false,null,limit);
// Card editor: a new configuration on a card already shown
const edit=()=>{c.setConfig({view:'technical'});const R=c.shadowRoot;return{t:R.querySelector('#technical').hidden,i:R.querySelector('#overview').hidden,stub:[undefined,{states:{'sensor.battery_soc':{}}}].map(h=>customElements.get('grid-battery-card').getStubConfig(h)),n:customCards.length}};
edit.check=r=>assert.deepEqual(r,{t:false,i:true,stub:[{view:'overview',entities:{}},{view:'overview',entities:{battery_charge:'sensor.battery_soc'}}],n:1});
await run('n_edit','overview',1100,false,null,edit);
await run('o_empty','overview',420,true,()=>{for(const k in st)delete st[k]},expect(r=>{assert.match(r.conf,/entities not found/);assert.equal(r.title,'Shelly state not found')}));
};
await (async()=>{await run('a_imp','overview',1100,false,null,clic);await run('b_isl','overview',420,true,()=>{st['sensor.ac_grid_state'].state='ISL'});await run('c_ovr','overview',1100,true,()=>{st['sensor.ac_grid_state'].state='MAN';st['select.ac_grid_mode'].state='OVERRIDE'});await run('d_tec','technical',1100,false);await run('e_off','overview',1100,false,off);await run('f_offt','technical',420,true,off);await cases()})();await Promise.all([1,2,3,4,5,6].map(async()=>{while(queue.length)await show(...queue.shift())}));await b.close()})().catch(e=>{console.error(e);process.exit(1)});
