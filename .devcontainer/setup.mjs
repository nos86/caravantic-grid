// Prepares the test Home Assistant: demo user, MQTT connection, a made-up position. Safe to run again.
import { CLIENT, USER, PASSWORD, api, command, login, onboarding, retry } from './ha.mjs';

console.log('Waiting for Home Assistant...');
const steps = await retry('Home Assistant start', onboarding);
const todo = step => steps.some(s => s.step === step && !s.done);

if (todo('user')) await api('POST', '/api/onboarding/users', { client_id: CLIENT, name: 'Demo', username: USER, password: PASSWORD, language: 'en' });
await login();
for (const step of ['core_config', 'analytics']) if (todo(step)) await api('POST', '/api/onboarding/' + step);
if (todo('integration')) await api('POST', '/api/onboarding/integration', { client_id: CLIENT, redirect_uri: CLIENT });

// Codespaces reaches Home Assistant through a proxy, which must be trusted or every page is "400 Bad Request".
// Home Assistant restarts to try the new settings, and drops them after 5 minutes unless they are confirmed.
// It listens on localhost only: the password is public, and the containers share the network of the machine.
const trusted = c => c?.use_x_forwarded_for === true && String(c.server_host) === '127.0.0.1';
if (!trusted((await command({ type: 'http/config' })).stable)) {
  await retry('HTTP settings', async () => {
    const c = await command({ type: 'http/config' });
    if (trusted(c.pending) && !c.pending.error) return;   // with an error, it was dropped after the 5 minutes
    await command({ type: 'http/config/configure', config: { server_host: ['127.0.0.1'], server_port: 8123, use_x_forwarded_for: true, trusted_proxies: ['127.0.0.1', '::1'] } });
  });
  await retry('HTTP settings confirmation', async () => {
    const c = await command({ type: 'http/config' });
    if (trusted(c.stable)) return;
    if (c.active_config_type !== 'pending') throw new Error('not restarted yet');
    await command({ type: 'http/config/promote' });
  });
}

// The package in integrations/home-assistant needs a broker
const entries = await retry('Integrations', () => api('GET', '/api/config/config_entries/entry?domain=mqtt'));
if (!entries.length) {
  let flow = await api('POST', '/api/config/config_entries/flow', { handler: 'mqtt' });
  if (flow.type === 'form') flow = await api('POST', '/api/config/config_entries/flow/' + flow.flow_id, { broker: 'localhost', port: 1883, other_settings: { set_client_cert: false, set_ca_cert: 'off' } });
  if (flow.type !== 'create_entry') throw new Error('MQTT not configured: ' + JSON.stringify(flow));
}
// A dashboard that can be edited from the browser, unlike the ones in YAML. Created once: your changes stay
const playground = 'playground-card';
if (!(await command({ type: 'lovelace/dashboards/list' })).some(d => d.url_path === playground)) {
  const { views } = await command({ type: 'lovelace/config', url_path: 'repo-example' });
  await command({ type: 'lovelace/dashboards/create', url_path: playground, title: 'Playground', icon: 'mdi:pencil', mode: 'storage', show_in_sidebar: true, require_admin: false });
  await command({ type: 'lovelace/config/save', url_path: playground, config: { views } });
}

// Made-up position, in the Atlantic. No saved site: alert 1 stays on until a limit is chosen
await retry('MQTT', () => api('POST', '/api/services/mqtt/publish', { topic: 'caravantic/position', retain: true, payload: JSON.stringify({ ts: new Date().toISOString(), lat: 0.5, lon: 0.5 }) }));
console.log(`Home Assistant is ready: http://localhost:8123 User: ${USER}, password: ${PASSWORD}`);
