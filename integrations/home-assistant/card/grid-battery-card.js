// Home Assistant card "grid-battery-card", v1. Optional: the automation runs in the Shelly without Home Assistant.
// DRY RUN: it never commands the real relays. Tapping a relay in the diagram moves only the SIMULATED one.
const CSS=String.raw`
:host{display:block;--bg:light-dark(#dfe3e6,#111417);--card:light-dark(#fff,#1d2226);--ink:light-dark(#12161a,#f1f3f4);--mute:light-dark(#505a62,#a5afb7);--line:light-dark(#cbd2d7,#39424a);--red:light-dark(#c3200f,#ff7a6c);--amb:light-dark(#8f4f00,#ffbf5e);--ambf:light-dark(#fff0d6,#3a2a10);--on:light-dark(#0b63c4,#74b6ff);--onk:light-dark(#fff,#0d1216);
--g:light-dark(#1f6fe0,#5aa2ff);--b:light-dark(#0b9273,#3fe0b4);--s:light-dark(#d98200,#ffbf3d);--a:light-dark(#8a4fd0,#c79bff);--ba:light-dark(#d3dae0,#333c45)}
*{box-sizing:border-box;min-width:0}[hidden]{display:none!important}
main{max-width:1120px;margin:auto;padding:16px;color:var(--ink);background:var(--bg);font:16px/1.5 Inter,Roboto,system-ui,sans-serif}
h1{font-size:28px;line-height:1.1;margin:0}h2{font-size:16px;line-height:1.3;margin:0 0 10px;font-weight:600}p{margin:0}
.mute,small{color:var(--mute);font-size:14px}
.row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
button{font:inherit;min-height:44px;padding:0 14px;border-radius:10px;border:1px solid var(--line);background:none;color:inherit;cursor:pointer}
button[aria-pressed=true]{background:var(--on);border-color:var(--on);color:var(--onk);font-weight:600}
:focus-visible{outline:3px solid var(--on);outline-offset:2px}.mi{cursor:pointer}#sc2{pointer-events:none}
header{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px 20px;margin:0 0 12px}
nav{display:flex;gap:4px;background:var(--card);padding:4px;border-radius:14px}nav a{display:grid;place-items:center;min-height:44px;padding:0 18px;border-radius:10px;color:inherit;text-decoration:none}nav a[aria-current]{background:var(--ink);color:var(--card);font-weight:600}
.card{background:var(--card);border-radius:14px;padding:16px}
.top{display:grid;gap:10px;margin-bottom:12px}#st{font-size:clamp(24px,4vw,32px);line-height:1.1;font-weight:680;margin:0}#why{color:var(--mute);margin-top:4px}
.al{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px 16px;background:var(--ambf);border-radius:14px;padding:12px 16px}.al b{display:block}.al.r b{color:var(--red)}.al button{border-color:var(--amb);background:var(--card)}
.g{display:grid;grid-template-columns:minmax(0,11fr) minmax(0,9fr);gap:12px;align-items:start}.col{display:grid;gap:12px}
.t{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:start}
.big{font-size:40px;font-weight:680;line-height:1;font-variant-numeric:tabular-nums}.big span{font-size:18px;font-weight:400;color:var(--mute)}
.bar{height:12px;border-radius:6px;background:var(--ba);position:relative;margin:12px 0 8px;overflow:hidden}.bar i{position:absolute;inset:0;border-radius:6px;background:var(--on);transform-origin:left;transform:scaleX(var(--p,0));transition:transform .35s ease-out,background .3s}.bar.w i{background:light-dark(#d98200,#ffbf3d)}.bar.r i{background:var(--red)}
.seg{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:8px}.seg button{padding:0 6px}
.fl{padding:8px 8px 14px;background:radial-gradient(110% 80% at 50% 45%,light-dark(#fff,#242b33),light-dark(#f1f4f6,#14181c))}.fl h2{padding:8px 8px 0;margin:0}
.fb{position:relative;max-width:540px;margin:auto;aspect-ratio:412/578}.fb>*{position:absolute;inset:0;width:100%;height:100%}
svg text{fill:var(--mute);text-anchor:middle;font-size:13px}svg .s{text-anchor:start}svg .v{fill:var(--ink);font-weight:660;font-size:17px;font-variant-numeric:tabular-nums}svg .w{font-size:12px}svg #sc2{fill:#fff}
.base{fill:none;stroke:var(--ba);stroke-width:3;stroke-linecap:round;stroke-linejoin:round}
.im{transition:opacity .6s,filter .6s}.im.no{opacity:.4;filter:grayscale(1)}
.rl .d{fill:var(--card);stroke:var(--g);stroke-width:2;transition:stroke .3s}.rl .c{fill:var(--g);stroke:none;transition:fill .3s}.rl line{stroke:var(--g);stroke-width:3.2;stroke-linecap:round;transform-box:view-box;transition:transform .45s cubic-bezier(.3,1.5,.5,1),stroke .3s}.rl.op .d{stroke:var(--red)}.rl.op .c{fill:var(--red)}.rl.op line{stroke:var(--red);transform:rotate(38deg)}.rl.un{opacity:.45;cursor:default}.rl{cursor:pointer;outline:none}.rl .hit{fill:transparent;stroke:none}.rl:not(.un):hover .d{stroke-width:3.5}.rl:focus-visible .d{stroke:var(--on);stroke-width:5}#cmd.o{background:var(--ambf)}#cmd.o button{border-color:var(--amb);background:var(--card)}
.stp{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 0;border-top:1px solid var(--line)}.stp>div:first-child{flex:1}.stp .q{display:flex;align-items:center;gap:6px;flex:none}.stp .q button{width:44px;padding:0;font-size:20px}.stp output{min-width:72px;text-align:center;font-weight:600;font-variant-numeric:tabular-nums}
.set{padding:10px 0;border-top:1px solid var(--line);display:grid;gap:8px}.set:first-of-type{border:0;padding-top:0}
dl{display:grid;grid-template-columns:minmax(0,1fr) auto;margin:0}dt,dd{padding:7px 0;border-top:1px solid var(--line);margin:0}dt{color:var(--mute)}dd{text-align:end;font-weight:600;font-variant-numeric:tabular-nums;padding-left:12px}dl>:nth-child(-n+2){border:0}
#hc{width:100%;height:170px;display:block}#hc text{font-size:12px;text-anchor:start}
details{margin-top:20px}summary{min-height:44px;display:flex;align-items:center;cursor:pointer;font-weight:600}summary::before{content:"+";width:1.2em}details[open] summary::before{content:"−"}li{margin:6px 0;max-width:75ch}
@media(max-width:760px){.g,.t{grid-template-columns:minmax(0,1fr)}.sim{grid-template-columns:minmax(0,1fr)}.sim .row{justify-content:flex-start}}
@media(max-width:480px){.fb text{font-size:15px}svg .v{font-size:19px}svg .w{font-size:15px}.fl{padding-inline:0}.fl h2{padding-inline:16px}nav{width:100%}nav a{flex:1}}
@media(prefers-reduced-motion:reduce){*{transition:none!important}}
.dry{border:1px dashed var(--amb);border-radius:14px;padding:10px 14px;margin-bottom:12px;background:var(--ambf)}.rl.un{cursor:default}.rl .sm{fill:var(--amb);font-size:11px;font-weight:600}button:disabled,input:disabled{opacity:.45;cursor:default}`,HTML=String.raw`<main><div class="dry" id="pv"><b>Dry run: simulated relays.</b> The diagram shows what the automation would do. Tapping a relay moves only the simulated one. The hook-up is not protected. Currents and power are real measurements.<br><b id="rv"></b></div><div class="dry" id="cf" role="status" hidden><b id="cn"></b> <span>Correct them in the card settings, or clear the ones you do not have.</span><details style="margin:0"><summary>Show the list</summary><ul id="cl"></ul></details></div><div id="vi"><div class="top"><section class="card" aria-live="polite"><p id="st"></p><p id="why"></p><div class="bar" id="rb" hidden><i></i></div></section><div id="als" style="display:grid;gap:10px"></div></div>
<div class="g"><section class="card fl"><h2>Power flow, with simulated relays</h2><div class="fb"><svg viewBox="0 0 412 578" id="l0" aria-hidden="true"></svg><canvas id="cx" aria-hidden="true"></canvas><svg viewBox="0 0 412 578">
<defs>
<linearGradient id="qm" x2="0" y2="1"><stop stop-color="#f4f6f8"/><stop offset="1" stop-color="#9aa5b0"/></linearGradient>
<linearGradient id="qd" x2="0" y2="1"><stop stop-color="#66717d"/><stop offset="1" stop-color="#2c333b"/></linearGradient>
<linearGradient id="qb" x2="0" y2="1"><stop stop-color="#4aa3f5"/><stop offset="1" stop-color="#135a9f"/></linearGradient>
<linearGradient id="qp" x2="1" y2="1"><stop stop-color="#3c6fd0"/><stop offset="1" stop-color="#10264f"/></linearGradient>
<linearGradient id="ql" x2="0" y2="1"><stop style="stop-color:light-dark(#ffb51f,#ffe08a)" stop-opacity=".85"/><stop offset="1" style="stop-color:light-dark(#ffb51f,#ffe08a)" stop-opacity="0"/></linearGradient>
<linearGradient id="qr" x2="0" y2="1"><stop stop-color="#ef6a5c"/><stop offset="1" stop-color="#b02f25"/></linearGradient>
<radialGradient id="qs"><stop stop-color="#fff3b0"/><stop offset=".45" stop-color="#ffc233"/><stop offset="1" stop-color="#ffc233" stop-opacity="0"/></radialGradient>
</defs><g id="l1"></g></svg></div></section>
<div class="col">
<section class="card" id="cmd"><h2>Control</h2><div class="seg" id="md"><button data-m="AUTO">Automatic</button><button data-m="MANUAL">Manual</button></div>
<div id="ov" hidden><p><b>Override active</b></p><p class="mute" id="ot"></p><div class="bar w" id="ob"><i></i></div><div class="row"><button id="oa">Back to automatic</button><button id="om">Keep manual</button></div></div>
<p class="mute" id="mt" style="margin-top:10px"></p></section>
<section class="card"><h2>Hook-up</h2><div class="big" id="ga"></div><div class="bar" id="gb"><i></i></div><small id="gt"></small></section>
<section class="card"><h2>Battery</h2><div class="big" id="soc"></div><div class="bar" id="sb"><i></i></div><small id="bt"></small></section>
</div></div></div>
<div id="vt"><div class="t">
<section class="card"><h2>Settings</h2>
<div class="set"><div><b>Hook-up limit: <span id="lv"></span></b></div><div class="seg" id="lim"></div></div>
<div class="set"><div><b>Breaker margin (K)</b><br><small id="kt"></small></div><div class="seg" id="kk"><button data-k="1.05">Low</button><button data-k="1.13">Medium</button><button data-k="1.17">High</button></div></div>
<div class="stp"><div><b>Return delay (N)</b><br><small>Minutes below the threshold before going back to the grid</small></div><div class="q"><button id="n-" aria-label="Decrease N">−</button><output id="no"></output><button id="n+" aria-label="Increase N">+</button></div></div>
<div class="stp"><div><b>Override duration (T_OVR)</b><br><small>Then back to automatic</small></div><div class="q"><button id="o-" aria-label="Decrease T_OVR">−</button><output id="oo"></output><button id="o+" aria-label="Increase T_OVR">+</button></div></div>
<button id="df" style="margin-top:8px">Restore defaults</button></section>
<section class="card"><h2>Estimated heat of the hook-up breaker</h2><div class="big" id="th"></div><svg id="hc" role="img" aria-label="Estimated heat over the last two hours"></svg><small>Last 2 hours. At 80% charging stops, at 100% the sockets switch to battery.</small></section>
<section class="card"><h2>Automation</h2><dl id="d1"></dl></section>
<section class="card"><h2>Connection and location</h2><dl id="d2"></dl></section>
</div></div>
</main>`;
// Entities of the card and their usual names. A card added from the picker starts with the ones that exist.
// An entity that is not in the configuration is not installed: its part of the card is not drawn. al1..al9 are the nine alerts.
const E0={st:'sensor.ac_grid_state',th:'sensor.ac_grid_breaker_heat',why:'sensor.ac_grid_reason',mode:'select.ac_grid_mode',L:'number.ac_grid_hook_up_limit',setL:'number.grid_limit',
N:'number.ac_grid_return_delay',K:'number.ac_grid_breaker_margin',TO:'number.ac_grid_override_duration',site:'number.ac_grid_hook_up_counter',script:'switch.ac_grid_dry_run',relays:'select.ac_grid_simulated_relays',
k0:'switch.battery_charger',k1:'switch.inverter_input',i0:'sensor.battery_charger_current',i1:'sensor.inverter_input_current',w0:'sensor.battery_charger_power',w1:'sensor.inverter_input_power',gw:'sensor.grid_power',
il:'sensor.inverter_output_current',wl:'sensor.inverter_output_power',temp:'sensor.shelly_2pm_temperature',dc:'sensor.battery_charger_dc_current',
sa:'sensor.solar_current',sw:'sensor.solar_power',aa:'sensor.alternator_current',aw:'sensor.alternator_power',ba:'sensor.battery_current',bw:'sensor.battery_power',bv:'sensor.battery_voltage',soc:'sensor.battery_soc',
gps:'sensor.grid_last_position',mem:'sensor.grid_memory',
al1:'binary_sensor.grid_alert_1_new_hook_up',al2:'binary_sensor.grid_alert_2_manual_mode',al3:'binary_sensor.grid_alert_3_limit_exceeded',al4:'binary_sensor.grid_alert_4_override',al5:'binary_sensor.grid_alert_5_breaker_tripped',al6:'binary_sensor.grid_alert_6_battery_low',al7:'binary_sensor.grid_alert_7_high_load_on_battery',al8:'binary_sensor.grid_alert_8_shelly_protection',al9:'binary_sensor.grid_alert_9_protection_inactive'};
// Settings form of the card: title, icon, open at first, [key, domain, label]. The domains are the ones the card can read or command.
const FORM=[
['Shelly: state and settings','mdi:chip',true,[['st','sensor','State'],['th','sensor','Estimated breaker heat'],['why','sensor','Reason for the state'],['mode','select','Mode'],['L','number','Hook-up limit'],['N','number','Return delay'],['K','number','Breaker margin'],['TO','number','Override duration'],['site','number','Hook-up counter'],['script','switch','Script running'],['relays','select','Simulated relays']]],
['Shelly: relays and measurements','mdi:electric-switch',false,[['k0','switch','Real relay K0, battery charger (only read)'],['k1','switch','Real relay K1, grid to sockets (only read)'],['i0','sensor','Charger current'],['w0','sensor','Charger power'],['i1','sensor','Inverter input current'],['w1','sensor','Inverter input power'],['gw','sensor','Total power from the hook-up'],['temp','sensor','Shelly temperature']]],
['Inverter and battery','mdi:battery',false,[['il','sensor','Inverter output current'],['wl','sensor','Inverter output power'],['soc','sensor','Battery charge'],['ba','sensor','Battery current'],['bw','sensor','Battery power'],['bv','sensor','Battery voltage'],['dc','sensor','Charger output current (DC)']]],
['Solar and alternator','mdi:solar-power',false,[['sa','sensor','Solar current'],['sw','sensor','Solar power'],['aa','sensor','Alternator current'],['aw','sensor','Alternator power']]],
['Helpers: limit and position','mdi:map-marker',false,[['setL','number','Limit helper, also saves the position'],['gps','sensor','Current position'],['mem','sensor','Saved positions']]],
['Alerts','mdi:alert',false,[['al1','binary_sensor','1. New hook-up'],['al2','binary_sensor','2. Manual mode'],['al3','binary_sensor','3. Limit exceeded'],['al4','binary_sensor','4. Override'],['al5','binary_sensor','5. Breaker tripped'],['al6','binary_sensor','6. Battery low'],['al7','binary_sensor','7. High load on battery'],['al8','binary_sensor','8. Shelly protection'],['al9','binary_sensor','9. Protection inactive']]]];
const LABEL={view:'View',...Object.fromEntries(FORM.flatMap(g=>g[3].map(([k,,l])=>[k,l])))};
// icon, ampere, watt: sensor opened on tap. null = computed by the card, no sensor.
const mi=E=>[[E.gw,null,E.gw],[E.sa,E.sa,E.sw],[E.aa,E.aa,E.aw],[E.il,E.il,E.wl],[E.i0,E.i0,E.w0],[E.soc,E.ba,E.bw],[E.il,E.il,E.wl],[null,null,null]];
const REL=['NONE','K0','K1','K0+K1'];
class GridBatteryCard extends HTMLElement{
static getStubConfig(h){return{view:'overview',entities:Object.fromEntries(Object.entries(E0).filter(q=>h&&h.states[q[1]]))}}
static getConfigForm(){return{schema:[
{name:'view',selector:{select:{mode:'dropdown',options:[{value:'overview',label:'Overview'},{value:'technical',label:'Technical'}]}}},
...FORM.map(([title,icon,expanded,l])=>({type:'expandable',name:'entities',title,icon,expanded,schema:l.map(([name,domain])=>({name,selector:{entity:{filter:{domain}}}}))}))],
computeLabel:q=>LABEL[q.name]}}
setConfig(c){this._c=c||{};if(!this._m)return;this._m.stop();this._m=null;if(this._h&&this.isConnected)this._build()}
getCardSize(){return 12}
getGridOptions(){return{columns:'full'}}
set hass(h){this._h=h;if(!this._m&&this.isConnected)this._build();const d=h.themes&&h.themes.darkMode?'dark':'light';if(this._d!==d){this._d=d;this.style.colorScheme=d;this._m&&this._m.pal()}this._m&&this._m.update()}
connectedCallback(){if(this._h&&!this._m)this._build();this._m&&this._m.start()}
disconnectedCallback(){this._m&&this._m.stop()}
_build(){const R=this.shadowRoot||this.attachShadow({mode:'open'}),host=this,E={...this._c.entities},MI=mi(E);R.innerHTML='<style>'+CSS+'</style>'+HTML;
const tech=this._c.view==='technical',$=i=>R.getElementById(i),f=(n,d=0)=>(Math.abs(n)<.5*10**-d?0:n).toLocaleString((host._h&&host._h.locale&&host._h.locale.language)||'en',{minimumFractionDigits:d,maximumFractionDigits:d});
const tx=(e,v)=>{if(e.textContent!==v)e.textContent=v},s=k=>host._h.states[k],ok=k=>{const e=s(k);return!!e&&e.state!=='unavailable'&&e.state!=='unknown'},num=(k,z=0)=>{const v=ok(k)?parseFloat(s(k).state):NaN;return isNaN(v)?z:v},att=(k,a)=>s(k)?s(k).attributes[a]:undefined;
const ser=(d,v,id,x)=>host._h.callService(d,v,x,{entity_id:id}).catch(e=>console.warn('grid-battery-card',e.message));
$('vi').hidden=tech;$('vt').hidden=!tech;$('pv').hidden=host._c.dry_run===false;
const S={L:10,K:1.13,N:15,TO:120,mode:'AUTO',st:'START',fb:[true,true],th:0,site:0};let hist=[],hT=0;
const kl=()=>S.K*S.L,Lr=()=>Math.sqrt(.7)*kl();
const PIC={
g:'<rect x="15" y="64" width="42" height="6" rx="2" fill="#4a535d"/><rect x="21" y="8" width="30" height="58" rx="5" fill="url(#qm)" stroke="#69747f"/><rect x="19" y="3" width="34" height="11" rx="5" fill="url(#qb)"/><g fill="#1c62b5" stroke="#0d3d78"><circle cx="36" cy="28" r="8"/><circle cx="36" cy="48" r="8"/></g><g fill="#0b2340"><circle cx="36" cy="28" r="5"/><circle cx="36" cy="48" r="5"/></g><g fill="#dfe6ee"><circle cx="34" cy="29.500" r="1.100"/><circle cx="38" cy="29.500" r="1.100"/><circle cx="36" cy="26" r="1.100"/><circle cx="34" cy="49.500" r="1.100"/><circle cx="38" cy="49.500" r="1.100"/><circle cx="36" cy="46" r="1.100"/></g><circle cx="46" cy="61" r="1.800" fill="#5fe08a"/>',
s:'<circle cx="57" cy="14" r="15" fill="url(#qs)"/><path d="M24 56L20 69M48 56L52 69" stroke="#8b96a1" stroke-width="3" stroke-linecap="round"/><path d="M15 20H57L68 57H4Z" fill="url(#qp)" style="stroke:light-dark(#6f7b87,#dbe3ec)" stroke-width="2.500" stroke-linejoin="round"/><path d="M25.500 20L20 57M36 20V57M46.500 20L52 57M12 31H60M8.500 43.500H63.500" stroke="#9fc0f5" stroke-width="1" opacity=".75"/><path d="M18 22H31L15 55H7Z" fill="#fff" opacity=".13"/>',
a:'<path d="M60 27h6v16h-6" fill="none" stroke="#7d8894" stroke-width="5" stroke-linejoin="round"/><path d="M17 57h38l-5 12H22z" fill="#39424b" stroke="#69747f"/><rect x="10" y="32" width="52" height="27" rx="3" fill="url(#qd)" stroke="#808b96"/><rect x="7" y="22" width="58" height="12" rx="2" fill="url(#qm)" stroke="#69747f"/><rect x="29" y="3" width="14" height="8" rx="2" fill="#20262c" stroke="#69747f"/><rect x="11" y="9" width="50" height="14" rx="5" fill="url(#qr)" stroke="#7a1f18"/><path d="M19 14h34M19 18h34" stroke="#7a1f18" stroke-width="1.500"/><g fill="#56616c"><circle cx="13" cy="28" r="1.700"/><circle cx="28" cy="28" r="1.700"/><circle cx="44" cy="28" r="1.700"/><circle cx="59" cy="28" r="1.700"/></g><path d="M16 38L33 61h6L56 38Q36 33 16 38z" fill="none" stroke="#0d1013" stroke-width="3" stroke-linejoin="round"/><g fill="url(#qm)" stroke="#4a535d"><circle cx="21" cy="42" r="7"/><circle cx="51" cy="42" r="7"/><circle cx="36" cy="54" r="8.500"/></g><g fill="#39424b"><circle cx="21" cy="42" r="2.200"/><circle cx="51" cy="42" r="2.200"/><circle cx="36" cy="54" r="2.800"/></g>',
c:'<path d="M20 58v10M52 58v10" stroke="#11161b" stroke-width="5" stroke-linecap="round"/><path d="M52 58v10" stroke="#d3423a" stroke-width="3" stroke-linecap="round"/><rect x="5" y="14" width="62" height="46" rx="6" fill="url(#qb)" stroke="#0c4176"/><path d="M12 14v8M19 14v8M26 14v8M33 14v8M40 14v8M47 14v8M54 14v8M61 14v8" stroke="#0c4176" stroke-width="2.500"/><path d="M39 27L28 42h7l-2 12 12-16h-7z" fill="#fff"/><g fill="#8ff0a8"><circle cx="14" cy="34" r="2"/><circle cx="14" cy="42" r="2"/></g><circle cx="14" cy="50" r="2" fill="#0c4176"/>',
i:'<rect x="3" y="16" width="66" height="44" rx="6" fill="url(#qd)" stroke="#808b96"/><rect x="9" y="23" width="30" height="20" rx="3" fill="#0a1512"/><path d="M12 33c3-10 6-10 9 0s6 10 9 0 4-6 6-3" fill="none" stroke="#5ff0c4" stroke-width="2.200" stroke-linecap="round"/><path d="M10 50h28M10 54h28" stroke="#161b20" stroke-width="2"/><circle cx="54" cy="38" r="12" fill="#14191e" stroke="#98a3ae"/><path d="M54 38c-1-5 0-9 4-9 2 4 0 7-4 9 5-1 9 0 9 4-4 2-7 0-9-4 1 5 0 9-4 9-2-4 0-7 4-9-5 1-9 0-9-4 4-2 7 0 9 4z" fill="#87929d"/>',
p:'<rect x="2" y="14" width="68" height="46" rx="8" fill="url(#qm)" stroke="#808b96"/><g fill="#cfd6dd" stroke="#8a95a0" stroke-width="1.500"><circle cx="20" cy="37" r="14"/><circle cx="52" cy="37" r="14"/></g><g fill="#22282e"><circle cx="15" cy="37" r="2.400"/><circle cx="25" cy="37" r="2.400"/><circle cx="47" cy="37" r="2.400"/><circle cx="57" cy="37" r="2.400"/></g><path d="M18 24h4M18 50h4M50 24h4M50 50h4" stroke="#6b7680" stroke-width="3"/>',
u:'<path d="M20 31H52L68 70H4Z" fill="url(#ql)"/><path d="M36 2V13" stroke="#98a3ae" stroke-width="3"/><path d="M17 32a19 19 0 0 1 38 0z" fill="url(#qm)" stroke="#69747f"/><path d="M27 32a9 8 0 0 0 18 0z" fill="#fff2bd"/>',
b:'<rect x="11" y="7" width="13" height="9" rx="2" fill="#d3423a"/><rect x="48" y="7" width="13" height="9" rx="2" fill="#11161b" stroke="#56616c"/><rect x="2" y="14" width="68" height="54" rx="7" fill="url(#qd)" stroke="#808b96"/><rect x="8" y="24" width="56" height="34" rx="4" fill="#0c1014"/><rect id="lv2" x="10" y="26" width="52" height="30" rx="3" fill="#1fa884"/>'};
const D=[['Hook-up',52,108,'g',0],['Solar',195,108,'s',0],['Alternator',338,108,'a',0],['Inverter',52,299,'i',1],['Charger',178,299,'c',2],['Battery',300,299,'b',1],['230 V sockets',52,478,'p',3],['12 V loads',300,478,'u',3]];
const P=[['g',[44,150],[44,262]],['g',[64,150],[64,206],[178,206],[178,262]],['g',[217,299],[261,299]],['b',[290,340],[290,404],[64,404],[64,336]],['g',[44,336],[44,440]],['b',[310,340],[310,440]],['s',[195,154],[195,180],[290,180],[290,262]],['a',[338,152],[338,180],[310,180],[310,262]]];
const line=p=>p.map(([x,y],i)=>{if(!i)return `M${x} ${y}`;const n=p[i+1];if(!n)return `L${x} ${y}`;const u=(a,b)=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1]);return[a[0]+(b[0]-a[0])/l*14,a[1]+(b[1]-a[1])/l*14]},q=u([x,y],p[i-1]),w=u([x,y],n);return `L${q}Q${x} ${y} ${w}`}).join('');
PIC.i=PIC.i.replace(/(<path d="M54 38c[^>]*\/>)/,'<g id="fan">$1</g>');
$('l0').innerHTML=P.map(([,...p])=>`<path class="base" d="${line(p)}"/>`).join('');
$('l1').innerHTML=D.map(([n,x,y,k,m],i)=>{const [a,b,c]=[[x,y-88,''],[x+22,y+54,'s'],[x,y+54,''],[x,y+56,'']][m];return `<g class="im" id="i${i}" transform="translate(${x-36} ${y-36})"><rect width="72" height="72" fill="transparent"/>${PIC[k]}</g><text class="${c}" id="n${i}" x="${a}" y="${b}">${n}</text><text class="v ${c}" id="v${i}" x="${a}" y="${b+18}"></text><text class="w ${c}" id="w${i}" x="${a}" y="${b+33}"></text>`}).join('')+'<text id="sc2" class="v" x="300" y="310"></text>'
+[[44,232,0],[121,206,-90]].map(([x,y,r],i)=>`<g class="rl" id="r${i}" role="switch" tabindex="0" aria-label="${i?'Simulated charger relay':'Simulated grid-to-sockets relay'}"><text class="sm" x="${i?121:92}" y="${i?183:236}">simulated</text><g transform="translate(${x} ${y}) rotate(${r})"><circle class="hit" r="27"/><circle class="d" r="16"/><circle class="c" cy="-7" r="2.6"/><circle class="c" cy="7" r="2.6"/><g transform="translate(0 7)"><line x1="0" y1="0" x2="0" y2="-14" style="transform-origin:0 0"/></g></g></g>`).join('');
const F=[...$('l0').children].map((e,i)=>{const n=e.getTotalLength(),pt=[];for(let s=0;s<=n;s+=3){const q=e.getPointAtLength(s);pt.push([q.x,q.y])}const q=e.getPointAtLength(n);pt.push([q.x,q.y]);return{n,pt,c:P[i][0],k:P[i][0],w:0,p:0,a:0,off:0}});
F[2].off=F[1].n+44;F[3].off=F[5].off=F[6].n+78;const offG=F[0].n+74,offB=F[3].off+F[3].n+20;F[4].off=offG;
const cv=$('cx'),cx=cv.getContext('2d'),col={};
const pal=()=>{const e=document.createElement('i');R.querySelector('main').append(e);for(const k of 'gbsa'){e.style.color=`var(--${k})`;col[k]=getComputedStyle(e).color}e.style.color='light-dark(rgb(255,255,255),rgb(255,255,255))';e.remove()};
let sc=1;const fit=()=>{const r=cv.getBoundingClientRect();if(!r.width)return;const d=Math.min(2,devicePixelRatio||1);cv.width=r.width*d;cv.height=r.height*d;sc=cv.width/412;pal()};const ro=new ResizeObserver(fit);ro.observe(cv);
const at=(o,s)=>{const i=Math.min(o.pt.length-2,Math.max(0,Math.floor(s/3))),a=o.pt[i],b=o.pt[i+1],k=i===o.pt.length-2?(s-i*3)/(o.n-i*3||1):(s-i*3)/3;return[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k]};
const trace=(o,a,b)=>{cx.beginPath();cx.moveTo(...at(o,a));for(let i=Math.floor(a/3)+1;i*3<b&&i<o.pt.length;i++)cx.lineTo(...o.pt[i]);cx.lineTo(...at(o,b));cx.stroke()};
const still=matchMedia('(prefers-reduced-motion:reduce)');
const PER=230,TAIL=84,VEL=105;let clk=0;
function paint(dt){clk+=dt*VEL;const dark=getComputedStyle(R.querySelector('main')).color.match(/\d+/)[0]>128;
cx.setTransform(sc,0,0,sc,0,0);cx.clearRect(0,0,412,578);cx.lineJoin=cx.lineCap='round';
for(const o of F){const sw=o.k!==o.c,on=o.w>0&&!sw;if(on)o.p+=(o.w-o.p)*(1-Math.exp(-dt*4));
o.a=still.matches?+on:Math.max(0,Math.min(1,o.a+(on?dt:-dt)/.3));if(sw&&o.a<=0){o.c=o.k;o.off=o.c==='g'?offG:offB}
if(o.a<=0)continue;const w=3+3*Math.min(1,Math.sqrt(o.p/1800)),A=o.a*o.a*(3-2*o.a);cx.strokeStyle=col[o.c];cx.lineWidth=w;
cx.globalAlpha=A*(still.matches?1:.42);trace(o,0,o.n);if(still.matches)continue;
for(let e=((clk-o.off)%PER+PER)%PER-PER;e<o.n+TAIL;e+=PER)for(let k=1;k<=14;k++){const u=k/14,s=Math.max(0,e-TAIL*u),z=Math.min(o.n,e+10*u);if(z-s<.5)continue;
cx.strokeStyle=col[o.c];cx.lineWidth=w;cx.globalAlpha=A*.13;trace(o,s,z);
if(dark&&k<8){cx.strokeStyle='#fff';cx.globalAlpha=A*.07;trace(o,s,z)}
if(k%3===0){cx.strokeStyle=col[o.c];cx.lineWidth=w+7;cx.globalAlpha=A*(dark?.055:.04);trace(o,s,z)}}}
cx.globalAlpha=1}
$('lim').innerHTML=[4,6,10].map(x=>`<button data-x="${x}">${x} A</button>`).join('');
const setL=v=>ser('number','set_value',E.setL||E.L,{value:v}),setN=(k,v)=>ser('number','set_value',E[k],{value:v}),setM=m=>ser('select','select_option',E.mode,{option:m});
$('lim').onclick=e=>{const x=e.target.dataset.x;if(x)setL(+x)};
$('md').onclick=e=>{const m=e.target.dataset.m;if(m)setM(m)};const tog=i=>{if(!on||S.st==='START'||!ok(E.relays))return;const v=[...S.fb];v[i]=!v[i];ser('select','select_option',E.relays,{option:REL[v[0]+2*v[1]]})};[1,0].forEach((i,j)=>{const e=$('r'+j);e.onclick=()=>tog(i);e.onkeydown=v=>{if(v.key===' '||v.key==='Enter'){v.preventDefault();tog(i)}}});
$('oa').onclick=()=>setM('AUTO');$('om').onclick=()=>setM('MANUAL');
$('kk').onclick=e=>{const k=e.target.dataset.k;if(k)setN('K',+k)};
MI.forEach((q,i)=>['i','v','w'].forEach((p,j)=>{const k=q[j];if(!k)return;const e=$(p+i),open=()=>{if(s(k))host.dispatchEvent(new CustomEvent('hass-more-info',{detail:{entityId:k},bubbles:true,composed:true}))};e.classList.add('mi');e.onclick=open;if(!j){e.setAttribute('role','button');e.setAttribute('tabindex','0');e.setAttribute('aria-label','Details: '+D[i][0]);e.onkeydown=v=>{if(v.key===' '||v.key==='Enter'){v.preventDefault();open()}}}}));
const stp=(b,k,d,lo,hi)=>$(b).onclick=()=>{S[k]=Math.max(lo,Math.min(hi,S[k]+d));setN(k,S[k]);ui()};stp('n-','N',-1,11,60);stp('n+','N',1,11,60);stp('o-','TO',-15,15,480);stp('o+','TO',15,15,480);
$('df').onclick=()=>{for(const [k,v] of [['K',1.13],['N',15],['TO',120]])if(E[k])setN(k,v)};
const hm=q=>{const m=Math.max(1,Math.ceil(q/60));return m>=60?Math.floor(m/60)+' h'+(m%60?' '+m%60+' min':''):m+' min'};
const bar=(e,p,c='')=>{e.className='bar '+c;e.style.setProperty('--p',Math.max(0,Math.min(1,p)))};
const NM={START:'Start-up',FULL:'FULL GRID',NOCH:'NO CHARGING',ISL:'ISLAND',MAN:'MANUAL / OVERRIDE'};
const km=()=>{const g=E.gps,m=E.mem,a=att(g,'lat'),b=att(m,'lat_s'),r=Math.PI/180;if(a==null||b==null)return null;const x=(att(g,'lon')-att(m,'lon_s'))*r*Math.cos((a+b)/2*r),y=(a-b)*r;return 6371*Math.hypot(x,y)};
// What is drawn. Nodes in the order of D, lines in the order of P with the two nodes they join.
const d=(...k)=>k.some(x=>E[x]),show=(e,c)=>e.toggleAttribute('hidden',!c),box=(i,q='section')=>$(i).closest(q);
const has=[d('i0','i1','w0','w1','gw'),d('sa','sw'),d('aa','aw'),d('il','wl'),d('i0','w0','dc'),d('soc','ba','bw','bv'),d('il','wl'),!!(E.bw&&E.bv)];
const link=[[0,3],[0,4],[4,5],[5,3],[3,6],[5,7],[1,5],[2,5]].map(([a,b])=>has[a]&&has[b]);
has.forEach((c,i)=>['i','n','v','w'].forEach(p=>show($(p+i),c)));link.forEach((c,i)=>show($('l0').children[i],c));
[0,1].forEach(i=>show($('r'+i),link[i]&&E.relays));show($('sc2'),E.soc);show(box('cx'),has.some(Boolean));
show($('cmd'),E.mode);show(box('ga'),d('i0','i1','w0','w1','gw'));show($('ga'),d('i0','i1'));show($('gb'),E.L&&d('i0','i1'));
show(box('soc'),d('soc','ba','bw'));show($('soc'),E.soc);show($('sb'),E.soc);show($('bt'),d('ba','bw'));
show(box('lim','.set'),d('L','setL'));show(box('kk','.set'),E.K);show(box('no','.stp'),E.N);show(box('oo','.stp'),E.TO);show($('df'),d('K','N','TO'));show(box('lim'),d('L','setL','K','N','TO'));show(box('th'),E.th);
let alertKey='',missKey='',on=false;
// Not in Home Assistant at all: wrong name or disabled entity. Different from "unavailable", which means the device is off.
const lost=k=>!!E[k]&&!s(E[k]),cl=k=>ok(E[k])?(s(E[k]).state==='on'?'closed':'open'):'unknown';
// Reading with its unit, or n/a: a missing measurement must not look like a real zero
const val=(k,d,u,q=ok(k))=>!k?'':q?f(num(k),d)+' '+u:'n/a';
function conf(){const m=Object.keys(E0).filter(lost),key=m.join();if(key===missKey)return;missKey=key;$('cf').hidden=!m.length;
tx($('cn'),m.length===1?'1 entity not found in Home Assistant.':m.length+' entities not found in Home Assistant.');
$('cl').replaceChildren(...m.map(k=>{const e=document.createElement('li');e.textContent=k+': '+E[k];return e}))}
function ui(){conf();on=ok(E.st);const noSt=!s(E.st),mA=ok(E.i0)&&ok(E.i1),hasSoc=ok(E.soc),mW=ok(E.w0)&&ok(E.w1),mU=ok(E.bw)&&ok(E.bv)&&[[1,'sw'],[2,'aw'],[3,'wl']].every(([i,k])=>!has[i]||ok(E[k]));
if(on){S.st=s(E.st).state;S.mode=ok(E.mode)?s(E.mode).state:S.mode;for(const k of['L','N','K','TO','site'])S[k]=num(E[k],S[k]);S.th=num(E.th);const r=[ok(E.k0)?s(E.k0).state==='on':true,ok(E.k1)?s(E.k1).state==='on':true];
S.fb=S.st==='FULL'?[true,true]:S.st==='NOCH'?[false,true]:S.st==='ISL'?[true,false]:r;S.real=r;const q=ok(E.relays)?REL.indexOf(s(E.relays).state):-1;if(q>=0)S.fb=[q%2===1,q>1]}
tx($('rv'),on&&d('k0','k1')?'Real relays now: '+[E.k0&&'charger '+cl('k0'),E.k1&&'grid to sockets '+cl('k1')].filter(Boolean).join(', ')+'.':'');
const load=num(E.il),wl=num(E.wl),k1=on&&S.fb[1],k0=on&&S.fb[0],a=k0?num(E.i0):0,b=k1?num(E.i1):0,I=a+b,gw=(k0?num(E.w0):0)+(k1?num(E.w1):0),lr=Lr(),isl=on&&S.st==='ISL';
const bv=num(E.bv,13.4),soc=num(E.soc),ba=num(E.ba),bw=num(E.bw),sw=num(E.sw),aw=num(E.aw),dcA=num(E.dc),dcW=dcA*bv,inv=noSt||on&&S.real&&S.real[1]?0:wl/.9,ut=Math.max(0,dcW+sw+aw-bw-inv),mT=mU&&(!k0||!has[4]||ok(E.dc)),tR=ok(E.N)&&ok(E.L)&&ok(E.K),M=ok(E.mode)?S.mode:'',tap=E.relays?'Move the simulated relays in the diagram. ':'';
let t,y;if(!E.st){t='Shelly state not chosen';y='Choose it in the card settings. Without it the card says nothing about the hook-up.'}
else if(noSt){t='Shelly state not found';y='Card configuration problem: it says nothing about the hook-up.'}
else if(!on){t='Hook-up not connected';y='The sockets run on battery. If only the Shelly wifi is missing, the script carries on by itself.'}
else if(S.st==='START'){t='Shelly starting';y='The script is reading the stored settings.'}
else if(M==='OVERRIDE'){t='Automation paused';y="A relay was moved by hand. The automation does not act until the override ends."}
else if(S.st==='MAN'){t='Manual control';y=tap+'The automation does not act.'}
else if(isl){t='Sockets on battery, limit exceeded';y=!tR?'Back to the grid when the load drops.':ok(E.il)&&load<=lr?'Back to the grid after '+S.N+' min in a row below '+f(lr,1)+' A.':'Back to the grid once the sockets stay below '+f(lr,1)+' A for '+S.N+' min.'}
else if(S.st==='NOCH'){t='On grid, charging paused';y='Sockets and charger together exceed the limit. The sockets come first.'}
else{t='On grid, battery charging';y=!d('i0','i1')||!E.L?'':!mA?'Current not measured: the margin left is unknown.':!ok(E.L)?'Limit not available: the margin left is unknown.':S.th>=.7&&I>S.L?'Close to the limit: charging will pause soon.':f(Math.max(0,S.L-I),1)+' A left before the limit.'}
tx($('st'),t);tx($('why'),y);
const pw=z=>d('w0','w1')?(mW?f(gw)+' W':z):val(E.gw,0,'W');
const av=i=>ok(E['al'+i])&&s(E['al'+i]).state==='on',A=[];
if(av(1))A.push(['New hook-up'+(ok(E.L)?', limit set to '+f(S.L)+' A':''),'Choose its rating.',(d('L','setL')?[4,6,10]:[]).map(x=>[x+' A',()=>setL(x)])]);
if(av(2))A.push(['Manual mode','The limit is not protected.',E.mode?[['Back to AUTO',()=>setM('AUTO')]]:[]]);
if(av(3))A.push(['Limit exceeded, running on battery',tR?'Back to the grid after '+S.N+' min below '+f(lr,1)+' A.':'Back to the grid when the load drops.',[]]);
if(av(4))A.push(['Automation paused'+(ok(E.TO)?' for '+hm(S.TO*60):''),'The limit is not protected.',E.mode?[['Back to AUTO',()=>setM('AUTO')]]:[]]);
if(av(5))A.push(['The hook-up breaker may have tripped','The Shelly went offline while the breaker was hot.',[],'r']);
if(av(6))A.push(['Battery low and no grid'+(ok(E.soc)?', '+f(soc)+'%':''),'Reduce the load or connect the hook-up.',[],'r']);
if(av(7))A.push(["Load close to the inverter limit",ok(E.wl)?f(wl)+' W from the battery.':'',[],'r']);
if(av(8))A.push(['The Shelly opened K1 for its own protection','Check temperature and load.',[],'r']);
if(av(9))A.push(['Protection inactive','The script on the Shelly is stopped or does not start.',[],'r']);
const key=A.map(q=>q[0]).join('|');if(key!==alertKey){alertKey=key;$('als').innerHTML=A.map((q,i)=>`<div class="al ${q[3]||''}"><div><b>${q[0]}</b><span></span></div><div class="row">${q[2].map(z=>`<button>${z[0]}</button>`).join('')}</div></div>`).join('')}
[...$('als').children].forEach((e,i)=>{tx(e.querySelector('span'),A[i][1]);e.querySelectorAll('button').forEach((z,j)=>z.onclick=A[i][2][j][1])});
$('ga').innerHTML=noSt?'Unknown':on?(mA?f(I,1):'n/a')+(E.L?' <span>of '+(ok(E.L)?f(S.L):'?')+' A</span>':ok(E.i0)&&ok(E.i1)?' <span>A</span>':''):'Not connected';bar($('gb'),on&&!(mA&&ok(E.L))?0:I/S.L,I>S.L?'r':I>.9*S.L?'w':'');
tx($('gt'),noSt?'':!on?'The limit can be set when the Shelly is connected.':pw('Power not available')+(ok(E.L)&&S.L===10?'. 10 A is the Shelly maximum.':''));
R.querySelectorAll('#lim button').forEach(z=>z.setAttribute('aria-pressed',ok(E.L)&&+z.dataset.x===S.L&&!av(1)));
R.querySelectorAll('#md button').forEach(z=>z.setAttribute('aria-pressed',z.dataset.m===M));
R.querySelectorAll('.seg button,.q button,#df,#ov button').forEach(z=>z.disabled=!on);for(const [b,k] of [['n-','N'],['n+','N'],['o-','TO'],['o+','TO']])$(b).disabled=!on||!ok(E[k]); // a step from an unknown value would write a wrong one
const ovr=on&&M==='OVERRIDE';$('cmd').className='card'+(ovr?' o':'');$('md').hidden=ovr;$('ov').hidden=!ovr;if(ovr){const q=(Date.now()-new Date(s(E.mode).last_changed))/1000,z=Math.max(0,60*S.TO-q);show($('ob'),ok(E.TO));tx($('ot'),ok(E.TO)?'Back to automatic by itself in about '+hm(z)+'.':'');bar($('ob'),z/(60*S.TO),'w')}
tx($('mt'),!M?'Mode not available.':!E.relays?(M==='MANUAL'?'It stays like this until you choose Automatic.':ovr?'':'The Shelly decides.'):ovr?'You can still move the simulated relays in the diagram.':M==='MANUAL'?'Move the simulated relays in the diagram. It stays like this until you choose Automatic.':'The Shelly decides. Tapping a simulated relay in the diagram starts an override.');
tx($('soc'),hasSoc?f(soc)+'%':'n/a');bar($('sb'),soc/100,soc<=20?'r':'');tx($('bt'),!E.ba?val(E.bw,0,'W'):!ok(E.ba)?'Current not available':Math.abs(ba)<.05?'Idle':(ba>0?'Charging at ':'Discharging at ')+f(Math.abs(ba),1)+' A'+(ok(E.bw)?' ('+f(Math.abs(bw))+' W)':''));
// Icons and lines only, never shown as a number: without a power entity, what is active comes from the current
const act=(w,i,v)=>E[w]?num(E[w]):num(E[i])*v,wS=act('sw','sa',bv),wA=act('aw','aa',bv),wI=act('wl','il',230),w0=act('w0','i0',230),inS=k1||noSt?0:wI/.9;
[k1?act('w1','i1',230):0,k0?w0:0,k0?(E.dc?dcW:w0):0,inS,wI,ut,wS,wA].forEach((w,i)=>F[i].w=w<2||!link[i]?0:w);F[4].k=k1?'g':'b';
[[!d('i0','i1')?'':noSt||on&&!mA?'n/a':on?f(I,1)+' A':'none',on,on?pw('n/a'):''],[val(E.sa,1,'A'),wS>0,val(E.sw,0,'W')],[val(E.aa,1,'A'),wA>0,val(E.aw,0,'W')],[val(E.il,1,'A'),(E.il?load:wl)>0,val(E.wl,0,'W')],[k0?val(E.i0,1,'A'):noSt?'n/a':'off',k0,k0?val(E.w0,0,'W'):''],[(ba>.05?'+':'')+val(E.ba,1,'A'),1,val(E.bw,0,'W')],[val(E.il,1,'A'),(E.il?load:wl)>0,val(E.wl,0,'W')],[mT?f(ut/bv,1)+' A':'n/a',1,mT?f(ut)+' W':'']].forEach(([p,o,w],i)=>{$('i'+i).classList.toggle('no',!o);tx($('v'+i),p);tx($('w'+i),w)});
tx($('sc2'),hasSoc?f(soc)+'%':'?');$('lv2').setAttribute('width',52*soc/100);$('lv2').setAttribute('fill',soc<=20?'#d3423a':'#1fa884');
[k1,k0].forEach((q,j)=>{$('r'+j).setAttribute('aria-checked',q);$('r'+j).setAttribute('aria-disabled',!on)});$('r0').setAttribute('class','rl'+(k1||!on?'':' op')+(on?'':' un'));$('r1').setAttribute('class','rl'+(k0||!on?'':' op')+(on?'':' un'));
if(!tech)return;
R.querySelectorAll('#kk button').forEach(z=>z.setAttribute('aria-pressed',ok(E.K)&&Math.abs(+z.dataset.k-S.K)<.001));
tx($('kt'),!ok(E.K)?'n/a':({1.05:'1.05: for hot or old hook-up posts. ',1.13:'1.13: default. ',1.17:'1.17: uses more, with a higher risk of a trip. '}[S.K]||f(S.K,2)+'. ')+(ok(E.L)?'Tolerates '+f(kl(),1)+' A continuous.':''));
tx($('lv'),ok(E.L)?f(S.L)+' A':'n/a');tx($('no'),ok(E.N)?S.N+' min':'n/a');tx($('oo'),ok(E.TO)?hm(S.TO*60):'n/a');tx($('th'),on&&ok(E.th)?f(S.th*100)+'%':'n/a');
const dl=(e,all)=>{const r=all.filter(q=>q[0]);show(e.closest('section'),r.length);if(e.children.length!==r.length*2)e.innerHTML=r.map(()=>'<dt></dt><dd></dd>').join('');r.forEach(([,p,q],i)=>{tx(e.children[2*i],p);tx(e.children[2*i+1],q)})},nd=x=>on?x:'n/a',D2=km(),ca=x=>x?'closed':'open';
const rel=(n,i,k)=>[d('relays',k),n+(E.relays?', simulated'+(E[k]?' / real':''):', real'),nd([E.relays&&ca(S.fb[i]),E[k]&&cl(k)].filter(Boolean).join(' / '))];
dl($('d1'),[[E.st,'State',nd(NM[S.st])],[E.why,'Reason',nd(ok(E.why)?s(E.why).state||'none':'n/a')],[E.mode,'Mode',nd(M||'n/a')],rel('K0 charger',0,'k0'),rel('K1 grid to sockets',1,'k1'),[E.i0,'I0, charger',nd(val(E.i0,2,'A'))],[E.i1,'I1, inverter input',nd(val(E.i1,2,'A'))],[E.il,'IL, inverter output',val(E.il,2,'A')],[E.L&&E.K,'Lr, return threshold',nd(ok(E.L)&&ok(E.K)?f(lr,2)+' A':'n/a')]]);
dl($('d2'),[[E.st,'Shelly 2PM',noSt?'not configured':on?'connected':'unreachable'],[E.script,'Script',nd(ok(E.script)?(s(E.script).state==='on'?'running':'stopped'):'n/a')],[E.il,'EM Mini',!s(E.il)?'not configured':ok(E.il)?'connected':'unreachable'],[E.site,'Hook-up counter',nd(ok(E.site)?String(S.site):'n/a')],[E.gps&&E.mem,'Distance from the saved location',D2==null?'n/a':D2<1?'under 1 km':f(D2)+' km'],[E.al1,'Limit confirmed here',nd(!ok(E.al1)?'n/a':av(1)?'no':'yes')],[E.temp,'2PM temperature',ok(E.temp)?f(num(E.temp),1)+' °C':'n/a']]);
if(Date.now()-hT>60000){hT=Date.now();history()}}
async function history(){if(!E.th)return;try{const z=Date.now(),r=await host._h.callWS({type:'history/history_during_period',start_time:new Date(z-72e5).toISOString(),end_time:new Date(z).toISOString(),entity_ids:[E.th],minimal_response:true,no_attributes:true}),l=(r[E.th]||[]).map(q=>[(q.lu||q.lc)*1000,parseFloat(q.s)]);
const o=[];let j=0,v=NaN;for(let i=0;i<240;i++){const q=z-72e5+(i+1)*3e4;while(j<l.length&&l[j][0]<=q)v=l[j++][1];if(!isNaN(v))o.push(v)}hist=o;chart()}catch(e){console.warn('grid-battery-card history',e.message)}}
function chart(){const e=$('hc'),w=e.clientWidth,H=170;if(!w)return;const y=v=>H-8-v/1.2*(H-20),x=i=>i/239*(w-2);const o=240-hist.length;
e.setAttribute('viewBox',`0 0 ${w} ${H}`);e.innerHTML=[[.8,'80% charging stops'],[1,'100% to battery']].map(([v,l])=>`<line x1="0" x2="${w}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)" stroke-width="1"/><text x="0" y="${y(v)-4}">${l}</text>`).join('')+`<line x1="0" x2="${w}" y1="${y(0)}" y2="${y(0)}" stroke="var(--line)"/><polyline fill="none" stroke="var(--on)" stroke-width="2" stroke-linejoin="round" points="${hist.map((v,i)=>x(i+o).toFixed(1)+','+y(Math.min(1.2,v)).toFixed(1)).join(' ')}"/>`}
let alive=false,last=0,fa=0,fv=0,ut2=0;
function frame(now){if(!alive)return;const dt=Math.min(.1,Math.max(0,(now-last)/1000));last=now;if((ut2+=dt)>5){ut2=0;ui()}
if(!tech){if(!sc||!cv.width||cv.width===300)fit();paint(dt);const tv=F[3].w>0?200+F[3].w*.35:F[4].w>0?70:0;fv+=(tv-fv)*(1-Math.exp(-dt*1.5));if(!still.matches){fa=(fa+fv*dt)%360;$('fan').setAttribute('transform',`rotate(${fa.toFixed(1)} 54 38)`)}}requestAnimationFrame(frame)}
this._m={update:ui,pal,stop(){alive=false;ro.disconnect()},start(){if(alive)return;alive=true;ro.observe(cv);last=performance.now();requestAnimationFrame(frame)}};
ui();this._m.start()}}
if(!customElements.get('grid-battery-card'))customElements.define('grid-battery-card',GridBatteryCard);
window.customCards=window.customCards||[];window.customCards.push({type:'grid-battery-card',name:'Grid and battery',description:'Power flow and settings of Caravantic Grid. Needs the script on a Shelly 2PM: dry run, simulated relays',documentationURL:'https://github.com/nos86/caravantic-grid/blob/main/integrations/home-assistant/README.md'});
