// Prepares the test Home Assistant: demo user, MQTT connection, a made-up position. Safe to run again.
const HA = 'http://localhost:8123', CLIENT = HA + '/', USER = 'demo', PASSWORD = 'demo';
let token;
const api = async (method, path, body, form) => {
  const r = await fetch(HA + path, {
    method,
    signal: AbortSignal.timeout(10_000),   // while it starts, Home Assistant may accept a connection and never answer
    headers: {
      ...(token && { Authorization: 'Bearer ' + token }),
      ...(body && !form && { 'Content-Type': 'application/json' }),
    },
    body: form ? new URLSearchParams(body) : body && JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`${method} ${path}: ${r.status} ${await r.text()}`);
  return r.json();
};

const sleep = ms => new Promise(r => setTimeout(r, ms));
const retry = async (what, f) => {
  for (const end = Date.now() + 180_000; ;) {
    try {
      return await f();
    } catch (e) {
      if (Date.now() > end) throw new Error(what + ': gave up after 3 minutes', { cause: e });
      await sleep(1000);
    }
  }
};
// One WebSocket command: some settings have no REST address
const command = msg => new Promise((ok, fail) => {
  const ws = new WebSocket(HA.replace('http', 'ws') + '/api/websocket');
  // Closing a socket that is still connecting raises another error: the handlers go first
  const end = (f, x) => { clearTimeout(timer); ws.onerror = ws.onmessage = null; f(x); ws.close(); };
  const timer = setTimeout(() => end(fail, new Error(msg.type + ': no answer')), 10_000);
  ws.onerror = () => end(fail, new Error(msg.type + ': connection failed'));
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.type === 'auth_required') ws.send(JSON.stringify({ type: 'auth', access_token: token }));
    else if (m.type === 'auth_ok') ws.send(JSON.stringify({ id: 1, ...msg }));
    else if (m.type === 'result' && m.success) end(ok, m.result);
    else end(fail, new Error(msg.type + ': ' + data));
  };
});

console.log('Waiting for Home Assistant...');
// Once everything is done, the next start has no onboarding address any more
const steps = await retry('Home Assistant start', () => api('GET', '/api/onboarding').catch(e => {
  if (e.message.includes(': 404 ')) return [];
  throw e;
}));
const todo = step => steps.some(s => s.step === step && !s.done);

if (todo('user')) await api('POST', '/api/onboarding/users', { client_id: CLIENT, name: 'Demo', username: USER, password: PASSWORD, language: 'en' });
const { flow_id } = await api('POST', '/auth/login_flow', { client_id: CLIENT, handler: ['homeassistant', null], redirect_uri: CLIENT });
const login = await api('POST', '/auth/login_flow/' + flow_id, { client_id: CLIENT, username: USER, password: PASSWORD });
if (login.type !== 'create_entry') throw new Error('Login as demo failed: was the password changed?');
token = (await api('POST', '/auth/token', { client_id: CLIENT, grant_type: 'authorization_code', code: login.result }, true)).access_token;
for (const step of ['core_config', 'analytics']) if (todo(step)) await api('POST', '/api/onboarding/' + step);
if (todo('integration')) await api('POST', '/api/onboarding/integration', { client_id: CLIENT, redirect_uri: CLIENT });

// Codespaces reaches Home Assistant through a proxy, which must be trusted or every page is "400 Bad Request".
// Home Assistant restarts to try the new settings, and drops them after 5 minutes unless they are confirmed.
const trusted = c => c?.use_x_forwarded_for === true;
if (!trusted((await command({ type: 'http/config' })).stable)) {
  await retry('HTTP settings', async () => {
    const c = await command({ type: 'http/config' });
    if (trusted(c.pending) && !c.pending.error) return;   // with an error, it was dropped after the 5 minutes
    await command({ type: 'http/config/configure', config: { server_port: 8123, use_x_forwarded_for: true, trusted_proxies: ['127.0.0.1', '::1', '172.16.0.0/12'] } });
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
console.log(`Home Assistant is ready on port 8123. User: ${USER}, password: ${PASSWORD}`);
