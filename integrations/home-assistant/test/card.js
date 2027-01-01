// Opens the card in a browser with fake data: no errors and no command to the real relays.
// Usage: node card.js   (needs playwright; screenshots go to output/)
const {chromium}=require('playwright');const fs=require('fs'),path=require('path'),assert=require('assert');
const OUT=path.join(__dirname,'output');fs.mkdirSync(OUT,{recursive:true});
const st={};const set=(k,v,a={})=>st[k]={state:String(v),attributes:a,last_changed:new Date(Date.now()-6e5).toISOString()};
const ALERTS=['1_new_hook_up','2_manual_mode','3_limit_exceeded','4_override','5_breaker_tripped','6_battery_low','7_high_load_on_battery','8_shelly_protection','9_protection_inactive'];
const base=()=>{for(const k in st)delete st[k];for(const [k,v] of Object.entries({'sensor.ac_grid_state':'FULL','sensor.ac_grid_breaker_heat':.3,'sensor.ac_grid_reason':'startup','select.ac_grid_mode':'AUTO','select.ac_grid_simulated_relays':'K0+K1','number.ac_grid_hook_up_limit':6,'number.ac_grid_return_delay':15,'number.ac_grid_breaker_margin':1.13,'number.ac_grid_override_duration':120,'number.ac_grid_hook_up_counter':1,'switch.ac_grid_dry_run':'on','switch.battery_charger':'on','switch.inverter_input':'on','sensor.battery_charger_current':.638,'sensor.inverter_input_current':.651,'sensor.battery_charger_power':93.3,'sensor.inverter_input_power':129,'sensor.grid_power':222,'sensor.inverter_output_current':.62,'sensor.inverter_output_power':122,'sensor.shelly_2pm_temperature':60.4,'sensor.battery_charger_dc_current':5.7,'sensor.solar_current':.29,'sensor.solar_power':8,'sensor.alternator_current':0,'sensor.alternator_power':0,'sensor.battery_current':0,'sensor.battery_power':0,'sensor.battery_voltage':13.49,'sensor.battery_soc':99}))set(k,v);set('number.grid_limit',6);for(const i of ALERTS)set('binary_sensor.grid_alert_'+i,'off');set('sensor.grid_last_position','x',{lat:45,lon:9});set('sensor.grid_memory','x',{lat_s:45,lon_s:9});};
(async()=>{const b=await chromium.launch();
const js=fs.readFileSync(path.join(__dirname,'../card/grid-battery-card.js'),'utf8');
const run=async(n,view,w,dark,ch,act,cfg={})=>{base();ch&&ch();const p=await b.newPage({viewport:{width:w,height:900}});const er=[];p.on('pageerror',e=>er.push(e.message));p.on('console',m=>m.type()!='log'&&er.push(m.text()));
await p.setContent('<body style="margin:0"></body>');await p.addScriptTag({content:js});
await p.evaluate(([st,view,dark,cfg])=>{window.calls=[];const c=document.createElement('grid-battery-card');c.setConfig({view,entities:{...(cfg.only?{}:E0),...cfg.entities}});const z=Date.now()/1000;c.hass={states:st,themes:{darkMode:dark},callService:async(...a)=>{calls.push(a)},callWS:async()=>({'sensor.ac_grid_breaker_heat':[{s:'0.3',lu:z-7000},{s:'0.7',lu:z-3000},{s:'0.4',lu:z-1000}]})};document.body.append(c);window.c=c},[st,view,dark,cfg]);
await p.waitForTimeout(900);if(act)act.check(await p.evaluate(act));await p.screenshot({path:path.join(OUT,n+'.png'),fullPage:true});assert.deepEqual(er,[],n);console.log('ok ',n);await p.close()};
const off=()=>{for(const k in st)if(/ac_grid|battery_charger|inverter_input|grid_power/.test(k))st[k].state='unavailable'};
const clic=()=>{const R=c.shadowRoot,q=x=>R.querySelector(x).dispatchEvent(new MouseEvent('click',{bubbles:true}));q('#r0');q('#r1');q('#r0 .hit');q('[data-m=MANUAL]');q('#lim [data-x="4"]');q('#kk [data-k="1.05"]');q('#n\\+');q('#df');return calls};
clic.check=c=>{assert(c.length>0);for(const [d,,x,g] of c){const e=(g&&g.entity_id)||(x&&x.entity_id)||'';assert(d!=='switch'&&!String(e).startsWith('switch.'),'command to a real relay: '+e)}console.log('    commands sent:',c.map(q=>q[0]+'.'+q[1]).join(', '))};
// What the user reads. Hidden parts are left out.
const read=()=>{const R=c.shadowRoot,q=x=>R.querySelector(x);const on=e=>!e.closest('[hidden]'),all=x=>[...R.querySelectorAll(x)].filter(on);return{shown:[0,1,2,3,4,5,6,7].filter(i=>on(q('#i'+i))).join(''),lines:[...q('#l0').children].flatMap((e,i)=>on(e)?[i]:[]).join(''),relays:all('.rl').length,cards:all('section.card h2').map(e=>e.textContent),vals:all('dd').map(e=>e.textContent),sets:['#lv','#kt','#no','#oo'].map(x=>q(x).textContent),steps:['#n-','#n\\+','#o-','#o\\+'].map(x=>q(x).disabled),rows:all('dt').map(e=>e.textContent),conf:q('#cf').hidden?null:q('#cf').textContent,title:q('#st').textContent,why:q('#why').textContent,hook:q('#ga').textContent,flow:q('#v0').textContent,labels:[0,1,2,3,4,5,6,7].map(i=>!on(q('#i'+i))?'':q('#v'+i).textContent+'|'+q('#w'+i).textContent),soc:q('#soc').textContent,real:q('#rv').textContent,alerts:q('#als').textContent}};
const expect=f=>Object.assign(eval('('+read+')'),{check:f});
const drop=(...k)=>()=>{for(const x of k){assert(x in st,x);delete st[x]}};
const cases=async()=>{
await run('g_ok','overview',1100,false,null,expect(r=>assert.equal(r.conf,null)));
await run('h_nostate','overview',1100,false,drop('sensor.ac_grid_state'),expect(r=>{assert.match(r.conf,/^1 entity.*st: sensor\.ac_grid_state/);assert.equal(r.title,'Shelly state not found');assert.doesNotMatch(r.title+r.why+r.hook,/not connected|run on battery/i)}));
await run('i_off','overview',1100,false,off,expect(r=>{assert.equal(r.conf,null);assert.equal(r.title,'Hook-up not connected')}));
await run('j_partial','overview',1100,false,drop('sensor.inverter_input_current','switch.battery_charger','sensor.battery_soc'),expect(r=>{assert.match(r.conf,/^3 entities/);assert.match(r.why,/margin left is unknown/);assert.match(r.hook,/^n\/a/);assert.equal(r.flow,'n/a');assert.equal(r.soc,'n/a');assert.match(r.real,/charger unknown, grid to sockets closed/)}));
await run('p_labels','overview',1100,false,drop('sensor.inverter_output_current','sensor.inverter_output_power','sensor.battery_current','sensor.battery_power','sensor.solar_current','sensor.solar_power','sensor.battery_charger_power'),expect(r=>{for(const i of [1,3,5,6])assert.equal(r.labels[i],'n/a|n/a','label '+i);assert.equal(r.labels[7],'n/a|');assert.equal(r.labels[0],'1.3 A|n/a');assert.equal(r.labels[4],'0.6 A|n/a');assert.equal(r.labels[2],'0.0 A|0 W')}));
// 12 V loads are computed: unknown if a source is unavailable, fine if that source is not installed
await run('t_loads','overview',1100,false,()=>{st['sensor.solar_power'].state='unavailable'},expect(r=>assert.equal(r.labels[7],'n/a|')));
await run('u_loads','overview',1100,false,()=>{st['sensor.solar_power'].state='unavailable'},expect(r=>{assert.equal(r.labels[1],'');assert.match(r.labels[7],/ A\|\d+ W/)}),{entities:{sa:undefined,sw:undefined}});
await run('v_loads','overview',1100,false,()=>{st['sensor.battery_voltage'].state='unknown'},expect(r=>assert.equal(r.labels[7],'n/a|')));
await run('s_limit','overview',1100,false,drop('number.ac_grid_hook_up_limit'),expect(r=>{assert.match(r.why,/margin left is unknown/);assert.equal(r.hook,'1.3 of ? A')}));
await run('k_null','overview',1100,false,drop('sensor.solar_current','sensor.solar_power'),expect(r=>{assert.equal(r.conf,null);assert.equal(r.shown,'0234567');assert.equal(r.lines,'0123457')}),{entities:{sa:null,sw:null}});
await run('l_alert','overview',1100,false,()=>{drop('binary_sensor.grid_alert_2_manual_mode')();set('binary_sensor.my_manual','on')},expect(r=>{assert.equal(r.conf,null);assert.match(r.alerts,/Manual mode/)}),{entities:{al2:'binary_sensor.my_manual'}});
// Not defined: not drawn. Defined but unknown: still drawn, as n/a
const no=(...k)=>Object.fromEntries(k.map(x=>[x,undefined]));
await run('q_noalt','overview',1100,false,null,expect(r=>{assert.equal(r.shown,'0134567');assert.equal(r.lines,'0123456')}),{entities:no('aa','aw')});
await run('q_unkalt','overview',1100,false,()=>{for(const k of['current','power'])st['sensor.alternator_'+k].state='unknown'},expect(r=>{assert.equal(r.shown,'01234567');assert.equal(r.labels[2],'n/a|n/a')}));
const unk=(...k)=>()=>{for(const x of k){assert(x in st,x);st[x].state='unknown'}},SETS=['hook_up_limit','return_delay','breaker_margin','override_duration','hook_up_counter'].map(x=>'number.ac_grid_'+x);
await run('w_alerts','overview',1100,false,()=>{unk(...SETS,'sensor.battery_soc','sensor.inverter_output_power')();for(const i of ALERTS)set('binary_sensor.grid_alert_'+i,'on')},expect(r=>{assert.match(r.alerts,/New hook-upChoose/);assert.match(r.alerts,/Automation pausedThe/);assert.match(r.alerts,/no gridReduce/);assert.doesNotMatch(r.alerts,/0 W|0%|\d h|limit set|after \d/)}));
await run('w_tech','technical',1100,false,unk(...SETS,'select.ac_grid_mode'),expect(r=>{assert.deepEqual(r.sets,['n/a','n/a','n/a','n/a']);assert.deepEqual(r.steps,[true,true,true,true]);for(const k of['Mode','Lr, return threshold','Hook-up counter'])assert.equal(r.vals[r.rows.indexOf(k)],'n/a',k)}));
// The mode entity disappears during an override: the card must keep updating
const gone=()=>{const h=c._h;c.hass={...h,states:{...h.states,'select.ac_grid_mode':undefined}};return{ov:c.shadowRoot.querySelector('#ov').hidden,t:c.shadowRoot.querySelector('#mt').textContent}};
gone.check=r=>assert.deepEqual(r,{ov:true,t:'Mode not available.'});
await run('w_gone','overview',1100,false,()=>{st['select.ac_grid_mode'].state='OVERRIDE';st['sensor.ac_grid_state'].state='MAN'},gone);
await run('q_nobat','overview',1100,false,null,expect(r=>{assert.equal(r.shown,'012346');assert.equal(r.lines,'014');assert(!r.cards.includes('Battery'))}),{entities:no('soc','ba','bw','bv')});
await run('q_noinv','overview',1100,false,null,expect(r=>{assert.equal(r.shown,'012457');assert.equal(r.lines,'12567');assert.match(r.labels[7],/ A\|\d+ W/)}),{entities:no('il','wl')});
await run('q_norel','overview',1100,false,null,expect(r=>{assert.equal(r.relays,0);assert.equal(r.real,'');assert(!r.cards.includes('Control'));assert.equal(r.hook,'1.3 A')}),{entities:no('relays','k0','k1','mode','L')});
await run('q_solaronly','overview',1100,false,null,expect(r=>{assert.equal(r.shown,'1');assert.equal(r.title,'Shelly state not chosen');assert.deepEqual(r.cards,['Power flow, with simulated relays'])}),{only:true,entities:{sa:'sensor.solar_current',sw:'sensor.solar_power'}});
await run('q_techmin','technical',1100,false,null,expect(r=>{assert.deepEqual(r.cards,['Settings','Automation','Connection and location']);assert.deepEqual(r.rows,['State','Shelly 2PM'])}),{only:true,entities:{st:'sensor.ac_grid_state',N:'number.ac_grid_return_delay'}});
await run('q_nothing','overview',420,true,null,expect(r=>{assert.equal(r.conf,null);assert.deepEqual(r.cards,[]);assert.equal(r.title,'Shelly state not chosen')}),{only:true});
await run('q_techno','technical',1100,false,null,expect(r=>{assert.deepEqual(r.cards,[]);assert.equal(r.conf,null)}),{only:true});
// The settings form offers every entity of the card exactly once, with a label and the right domain
const form=()=>{const F=customElements.get('grid-battery-card').getConfigForm(),l=F.schema.filter(q=>q.name==='entities').flatMap(q=>q.schema);return{keys:Object.keys(E0).sort(),form:l.map(q=>q.name).sort(),wrong:l.filter(q=>!F.computeLabel(q)||E0[q.name].split('.')[0]!==q.selector.entity.filter.domain).map(q=>q.name)}};
form.check=r=>{assert.deepEqual(r.form,r.keys);assert.deepEqual(r.wrong,[])};
await run('r_form','overview',1100,false,null,form);
// The limit helper is optional: without it the limit goes straight to the Shelly
const limit=()=>{c.shadowRoot.querySelector('#lim [data-x="4"]').click();return calls};limit.check=c=>assert.equal(c[0][3].entity_id,'number.ac_grid_hook_up_limit');
await run('m_limit','technical',1100,false,drop('number.grid_limit'),limit,{entities:{setL:null}});
// Card editor: a new configuration on a card already shown
const edit=()=>{c.setConfig({view:'technical'});const R=c.shadowRoot;return{t:R.querySelector('#vt').hidden,i:R.querySelector('#vi').hidden,stub:[undefined,{states:{'sensor.battery_soc':{}}}].map(h=>customElements.get('grid-battery-card').getStubConfig(h)),n:customCards.length}};
edit.check=r=>assert.deepEqual(r,{t:false,i:true,stub:[{view:'overview',entities:{}},{view:'overview',entities:{soc:'sensor.battery_soc'}}],n:1});
await run('n_edit','overview',1100,false,null,edit);
await run('o_empty','overview',420,true,()=>{for(const k in st)delete st[k]},expect(r=>{assert.match(r.conf,/entities not found/);assert.equal(r.title,'Shelly state not found')}));
};
await Promise.all([1].map(async()=>{await run('a_imp','overview',1100,false,null,clic);await run('b_isl','overview',420,true,()=>{st['sensor.ac_grid_state'].state='ISL';for(const i of['1_new_hook_up','3_limit_exceeded'])set('binary_sensor.grid_alert_'+i,'on')});await run('c_ovr','overview',1100,true,()=>{st['sensor.ac_grid_state'].state='MAN';st['select.ac_grid_mode'].state='OVERRIDE';set('binary_sensor.grid_alert_4_override','on')});await run('d_tec','technical',1100,false);await run('e_off','overview',1100,false,off);await run('f_offt','technical',420,true,off);await cases()}));await b.close()})().catch(e=>{console.error(e);process.exit(1)});
