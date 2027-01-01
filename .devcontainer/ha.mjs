// Access to the test Home Assistant, shared by setup.mjs and simulator.mjs
const HA = 'http://localhost:8123';
export const CLIENT = HA + '/', USER = 'demo', PASSWORD = 'demo';
let token;
export const api = async (method, path, body, form) => {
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

export const sleep = ms => new Promise(r => setTimeout(r, ms));
export const retry = async (what, f) => {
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
export const command = msg => new Promise((ok, fail) => {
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

// Steps of the first start. Once everything is done, the next start has no onboarding address any more
export const onboarding = () => api('GET', '/api/onboarding').catch(e => {
  if (e.message.includes(': 404 ')) return [];
  throw e;
});
export const login = async () => {
  const { flow_id } = await api('POST', '/auth/login_flow', { client_id: CLIENT, handler: ['homeassistant', null], redirect_uri: CLIENT });
  const result = await api('POST', '/auth/login_flow/' + flow_id, { client_id: CLIENT, username: USER, password: PASSWORD });
  if (result.type !== 'create_entry') throw new Error('Login as demo failed: was the password changed?');
  token = (await api('POST', '/auth/token', { client_id: CLIENT, grant_type: 'authorization_code', code: result.result }, true)).access_token;
  return token;
};
