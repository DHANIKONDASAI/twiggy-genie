// @ts-nocheck
const BASE = 'http://localhost:3001';
const out = [];
const V = (s) => out.push(s);

async function post(path, body, token) {
  const r = await fetch(BASE + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) },
    body: JSON.stringify(body || {}),
  });
  const text = await r.text();
  return { status: r.status, text };
}

(async () => {
  V('=== MCP CLIENT TEST ===');
  let Client, Transport;
  try {
    ({ Client } = await import('@modelcontextprotocol/sdk/client/index.js'));
    ({ StreamableHTTPClientTransport: Transport } = await import('@modelcontextprotocol/sdk/client/streamableHttp.js'));
    V('official MCP SDK loaded');
  } catch (e) {
    V('could not load the MCP SDK: ' + e.message);
    console.log('\n' + out.join('\n'));
    process.exit(0);
  }

  const t = await post('/api/eval/token', { diet: 'veg', allergens: [], city: 'Hyderabad', budget: 500 });
  let token = null;
  try { token = JSON.parse(t.text).token; } catch (e) {}
  V('eval token: ' + t.status + ' ' + (token ? 'yes' : 'no ' + t.text.slice(0, 120)));
  if (!token) { console.log('\n' + out.join('\n')); process.exit(0); }

  const client = new Client({ name: 'twiggy-check', version: '1.0.0' });
  const transport = new Transport(new URL(BASE + '/mcp'), { requestInit: { headers: { Authorization: 'Bearer ' + token } } });
  try {
    await client.connect(transport);
    V('connected to /mcp');
  } catch (e) {
    V('connect failed: ' + e.message);
    console.log('\n' + out.join('\n'));
    process.exit(0);
  }

  try {
    const tools = await client.listTools();
    V('tools: ' + tools.tools.map((x) => x.name).join(', '));
    const noSchema = tools.tools.filter((x) => !x.inputSchema || !x.inputSchema.properties);
    V('tools without an input schema: ' + (noSchema.length ? noSchema.map((x) => x.name).join(', ') : 'none'));
  } catch (e) { V('listTools failed: ' + e.message); }

  let dishId = null;
  try {
    const r = await client.callTool({ name: 'search_restaurants', arguments: { query: 'dosa', city: 'Hyderabad', veg_only: true, max_price: 500 } });
    const txt = JSON.stringify(r).slice(0, 400);
    V('search_restaurants: ' + txt);
    const m = txt.match(/D0\d{3}/);
    if (m) dishId = m[0];
  } catch (e) { V('search_restaurants failed: ' + e.message); }

  if (dishId) {
    try {
      const r = await client.callTool({ name: 'add_to_cart', arguments: { dish_id: dishId, quantity: 2 } });
      V('add_to_cart ' + dishId + ': ' + JSON.stringify(r).slice(0, 200));
    } catch (e) { V('add_to_cart failed: ' + e.message); }
  }

  let conf = null;
  try {
    const r = await client.callTool({ name: 'preview_order', arguments: {} });
    const s = JSON.stringify(r);
    V('preview_order: ' + s.slice(0, 260));
    const m = s.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/) || s.match(/confirmation[^A-Za-z0-9]{0,4}([A-Za-z0-9-]{6,})/i);
    if (m) conf = m[1] || m[0];
  } catch (e) { V('preview_order failed: ' + e.message); }

  try {
    const bad = await client.callTool({ name: 'place_order', arguments: { confirmation_id: 'not-a-real-id' } });
    V('place_order with a fake id: ' + JSON.stringify(bad).slice(0, 200));
  } catch (e) { V('place_order with a fake id was rejected: ' + e.message); }

  if (conf) {
    try {
      const r = await client.callTool({ name: 'place_order', arguments: { confirmation_id: conf } });
      V('place_order with the real id: ' + JSON.stringify(r).slice(0, 240));
    } catch (e) { V('place_order failed: ' + e.message); }
  } else V('no confirmation id found in the preview');

  try { await client.close(); } catch (e) {}
  V('=== END ===');
  console.log('\n' + out.join('\n'));
  process.exit(0);
})();
