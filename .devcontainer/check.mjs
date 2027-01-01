// Checks that the test bench, the package and the card still match the script of shelly/. Needs node only.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { VC, boot, source } from './virtual-shelly.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const components = Object.fromEntries(JSON.parse(read('shelly/components.json')).map(c => [`${c.type}:${c.id}`, c.config]));

execFileSync('sh', [new URL('../shelly/build.sh', import.meta.url).pathname, 'config.example.js']);
assert.equal(source(), read('shelly/dist/caravantic-dry-run.shelly.js'), 'virtual-shelly.mjs and shelly/build.sh join different files');
console.log('ok  the simulator runs the script that build.sh produces');

assert.deepEqual(Object.keys(VC).sort(), Object.keys(components).sort(), 'virtual-shelly.mjs and components.json');
const fake = read('.devcontainer/home-assistant/fake_devices.yaml');
const field = (block, name) => block.match(new RegExp(`^ +${name}: (.*)$`, 'm'))?.[1];
const list = text => text?.replace(/[[\]]/g, '').split(', ');
for (const [id, helper] of Object.entries(VC)) {
  const c = components[id], block = fake.match(new RegExp(`^  ${helper.split('.')[1]}:\\n(?:    .*\\n)+`, 'm'))?.[0];
  assert(block, `${helper} is not in fake_devices.yaml`);
  if (c.options) assert.deepEqual(list(field(block, 'options')), c.options, `${id}: options of ${helper}`);
  if ('min' in c) {
    for (const k of ['min', 'max']) assert.equal(Number(field(block, k)), c[k], `${id}: ${k} of ${helper}`);
    assert.equal(Number(field(block, 'step')), c.meta.ui.step, `${id}: step of ${helper}`);
  }
}
console.log('ok  the fake devices have the limits and options of components.json');

const helpers = read('integrations/home-assistant/package/grid_battery.yaml'), core = read('shelly/src/core.js');
const compared = entity => [...helpers.matchAll(new RegExp(`is_state\\('${entity}', ?'(.*?)'\\)`, 'g'))].map(m => m[1]).filter(v => v !== 'unavailable');
for (const v of compared('sensor.ac_grid_state')) assert(components['enum:201'].options.includes(v), `the package waits for the state ${v}`);
for (const v of compared('select.ac_grid_mode')) assert(components['enum:200'].options.includes(v), `the package waits for the mode ${v}`);
for (const v of compared('sensor.ac_grid_reason')) assert(core.includes(`"${v}"`), `the package waits for the reason "${v}"`);
const limit = helpers.match(/- name: Grid limit\n(?: {8}.*\n)+/)[0];
for (const k of ['min', 'max']) assert.equal(Number(field(limit, k)), components['number:200'][k], `Grid limit in the package: ${k}`);
const card = read('integrations/home-assistant/card/grid-battery-card.js');
for (const [key, id] of [['N', 'number:201'], ['TO', 'number:203']]) {
  const ranges = [...card.matchAll(new RegExp(`stp\\('[^']+','${key}',-?\\d+,(\\d+),(\\d+)\\)`, 'g'))].map(m => [Number(m[1]), Number(m[2])]);
  const { min, max } = components[id];
  assert.deepEqual(ranges, [[min, max], [min, max]], `${key} in the card`);
}
const reset = Object.fromEntries([...card.match(/for\(const \[k,v\] of \[(\['K'.*?\])\]\)/)[1].matchAll(/'(\w+)',([\d.]+)/g)].map(m => [m[1], Number(m[2])]));
const initial = id => components[id].default_value;
assert.deepEqual(reset, { K: initial('number:202'), N: initial('number:201'), TO: initial('number:203') }, '"Restore defaults" in the card');
assert.deepEqual([...card.match(/const REL=\[(.*?)\]/)[1].matchAll(/'(.*?)'/g)].map(m => m[1]), components['enum:202'].options, 'simulated relays in the card');
console.log('ok  the package and the card have the same limits, defaults and options');

// The whole cycle, as in the README: a call to the Shelly that the simulator does not know stops here
const now = Object.fromEntries(Object.entries(VC).map(([id, helper]) => [helper, initial(id)]));
Object.assign(now, {
  'input_number.fake_limit': 6, 'input_number.fake_charger_current': 1.4, 'input_number.fake_sockets_power': 100,
  'input_boolean.fake_k0': 'on', 'input_boolean.fake_k1': 'on',
});
const second = boot(now, {}, () => {}), seen = [];
const run = (watts, seconds) => {
  now['input_number.fake_sockets_power'] = watts;
  for (let i = 0; i < seconds; i++) {
    second();
    if (now[VC['enum:201']] !== seen.at(-1)) seen.push(now[VC['enum:201']]);
  }
};
run(100, 60);
run(1700, 600);
run(100, 1000);
assert.deepEqual(seen, ['FULL', 'NOCH', 'ISL', 'FULL'], 'overload and return to the grid');
console.log('ok  overload on the simulated Shelly:', seen.join(' > '));
