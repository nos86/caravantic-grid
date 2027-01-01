// A simulated Shelly 2PM that runs the script of shelly/. Used by simulator.mjs and check.mjs.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// Virtual component of the Shelly: helper that plays its part
export const VC = {
  'number:200': 'input_number.fake_limit', 'number:201': 'input_number.fake_return_delay',
  'number:202': 'input_number.fake_margin', 'number:203': 'input_number.fake_override_duration',
  'number:204': 'input_number.fake_heat', 'number:205': 'input_number.fake_counter',
  'enum:200': 'input_select.fake_mode', 'enum:201': 'input_select.fake_state', 'enum:202': 'input_select.fake_relays',
  'text:200': 'input_text.fake_reason',
};

// Same files and order as shelly/build.sh: check.mjs compares the two
export const source = () => ['src/core.js', 'config.example.js', 'src/dry-run.js']
  .map(path => readFileSync(new URL('../shelly/' + path, import.meta.url), 'utf8')).join('');

// Same API as in shelly/test/simulated-shelly.js. Anything else the script calls raises an error.
// now: value of each helper. flash: Script.storage, which survives a restart. Returns the function that runs one second.
export function boot(now, flash, print = console.log) {
  const start = Date.now();
  let uptime = 0, tick;
  const amps = () => now['input_number.fake_sockets_power'] / 230;
  const relay = i => {
    const output = now['input_boolean.fake_k' + i] === 'on';
    return { output, current: !output ? 0 : i ? amps() : now['input_number.fake_charger_current'], temperature: { tC: 55 } };
  };
  const context = vm.createContext({
    print,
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
  vm.runInContext(source(), context);
  print('Script started');
  return () => { uptime += 1000; tick(); };
}
