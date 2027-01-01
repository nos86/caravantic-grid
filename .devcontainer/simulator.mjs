// Runs the script of shelly/ on a simulated Shelly 2PM, whose relays, measurements and virtual components
// are the "fake_" helpers of the test Home Assistant. The script has no access to anything else.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { login, onboarding, sleep } from './ha.mjs';

// Virtual component of the Shelly: helper that plays its part
const VC = {
  'number:200': 'input_number.fake_limit', 'number:201': 'input_number.fake_return_delay',
  'number:202': 'input_number.fake_margin', 'number:203': 'input_number.fake_override_duration',
  'number:204': 'input_number.fake_heat', 'number:205': 'input_number.fake_counter',
  'enum:200': 'input_select.fake_mode', 'enum:201': 'input_select.fake_state', 'enum:202': 'input_select.fake_relays',
  'text:200': 'input_text.fake_reason',
};
const OTHERS = ['input_boolean.fake_script', 'input_boolean.fake_k0', 'input_boolean.fake_k1', 'input_select.fake_speed',
  'input_select.fake_shelly_readings', 'input_number.fake_charger_current', 'input_number.fake_sockets_power'];
const USED = [...Object.values(VC), ...OTHERS];

const now = {};                    // value of each helper, as the script sees it
const inHA = {}, sent = {};        // value in Home Assistant; value on its way there
const flash = {};                  // Script.storage: survives a restart of the script
const parse = (id, state) => (id.startsWith('input_number.') ? Number(state) : state);
const on = id => now[id] === 'on';

const RESULTS = ['number:204', 'enum:201', 'text:200'].map(k => VC[k]); // only the script decides these
let script = null;                 // runs one second of the script; null = stopped

function received(id, state) {
  if (state === 'unavailable' || state === 'unknown') return;
  const v = inHA[id] = parse(id, state);
  if (id in sent && sent[id] === v) delete sent[id];
  else if (!script || !RESULTS.includes(id)) now[id] = v; // changed by someone else
}
function send(call) {
  for (const id of Object.values(VC)) {
    if (id in sent || now[id] === inHA[id]) continue;
    const domain = id.split('.')[0], select = domain === 'input_select';
    sent[id] = now[id];
    call(domain, select ? 'select_option' : 'set_value', { entity_id: id, [select ? 'option' : 'value']: now[id] });
  }
}

// Same API as in shelly/test/simulated-shelly.js. Anything else the script calls raises an error.
function boot() {
  const shelly = path => readFileSync(new URL('../shelly/' + path, import.meta.url), 'utf8');
  const start = Date.now();
  let uptime = 0, tick;
  const amps = () => now['input_number.fake_sockets_power'] / 230;
  const relay = i => {
    const output = on('input_boolean.fake_k' + i);
    return { output, current: !output ? 0 : i ? amps() : now['input_number.fake_charger_current'], temperature: { tC: 55 } };
  };
  const context = vm.createContext({
    print: s => console.log(s),
    Virtual: { getHandle: k => (k in VC ? { getValue: () => now[VC[k]], setValue: v => { now[VC[k]] = v; } } : null) },
    Timer: { set: (ms, repeat, f) => { tick = f; } },
    HTTPServer: { registerEndpoint() {} },
    Script: { storage: { getItem: k => flash[k] ?? null, setItem: (k, v) => { flash[k] = v; } } },
    Shelly: {
      getUptimeMs: () => uptime,
      getComponentStatus: (k, i) => (k === 'sys' ? { unixtime: Math.floor((start + uptime) / 1000), ram_free: 150000 } : relay(i)),
      call(method, params, done) {
        if (method !== 'HTTP.GET') throw new Error('Unexpected call: ' + method);
        done({ code: 200, body: JSON.stringify({ current: amps() }) }, 0);   // the EM Mini on the inverter output
      },
    },
  });
  vm.runInContext(['src/core.js', 'config.example.js', 'src/dry-run.js'].map(shelly).join('\n'), context);
  console.log('Script started');
  return () => { uptime += 1000; tick(); };
}

async function session() {
  if ((await onboarding()).some(s => s.step === 'user' && !s.done)) throw new Error('setup.mjs has not created the user yet');
  const token = await login();
  for (const id of Object.keys(sent)) delete sent[id];
  const ws = new WebSocket('ws://localhost:8123/api/websocket');
  let id = 0, due = 0;
  script = null;
  const say = msg => ws.send(JSON.stringify({ id: ++id, ...msg }));
  const closed = new Promise(r => { ws.onclose = ws.onerror = r; });
  let ready;
  const loaded = new Promise(r => { ready = r; });
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.type === 'auth_required') ws.send(JSON.stringify({ type: 'auth', access_token: token }));
    else if (m.type === 'auth_ok') say({ type: 'subscribe_entities', entity_ids: USED });
    else if (m.type === 'result' && !m.success) console.error('Home Assistant refused:', data);
    else if (m.type === 'event') {
      const { a = {}, c = {} } = m.event;   // added, changed
      for (const [e, v] of Object.entries(a)) received(e, v.s);
      for (const [e, v] of Object.entries(c)) if (v['+'] && 's' in v['+']) received(e, v['+'].s);
      if (USED.every(e => e in inHA)) ready();
    }
  };
  await Promise.race([loaded, closed]);
  console.log('Connected to Home Assistant');
  const timer = setInterval(() => {
    // Off: script stopped, or Shelly without power. Then it starts again from zero, with the files as they are now.
    if (!on('input_boolean.fake_script') || now['input_select.fake_shelly_readings'] === 'unavailable') { script = null; return; }
    try {
      if (!script) { script = boot(); due = 1; }
      for (due += parseInt(now['input_select.fake_speed']) / 10; due >= 1; due--) script();
      send((domain, service, service_data) => say({ type: 'call_service', domain, service, service_data }));
    } catch (e) {
      console.error('Script stopped by an error:', e);
      now['input_boolean.fake_script'] = 'off';
      say({ type: 'call_service', domain: 'input_boolean', service: 'turn_off', service_data: { entity_id: 'input_boolean.fake_script' } });
    }
  }, 100);
  await closed;
  clearInterval(timer);
  ws.close();
}

for (;;) {
  for (const k of Object.keys(inHA)) delete inHA[k];
  await session().catch(e => console.log('Waiting:', e.message));
  await sleep(2000);
}
