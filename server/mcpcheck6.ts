// @ts-nocheck
const BASE = 'http://localhost:3001';
const out = [];
const V = (s) => out.push(s);
const txt = (res) => { try { return (res.content || []).map((c) => c.text || '').join('\n'); } catch (e) { return ''; } };
const cut = (s, n) => (s || '').replace(/\s+/g, ' ').slice(0, n);

(async () => {
  V('=== MCP: ORDER, TRACK, CANCEL ===');
  const { Client } = await import('@modelcontextprotocol/sdk/client/index.js');
  const { StreamableHTTPClientTransport } = await import('@modelcontextprotocol/sdk/client/streamableHttp.js');
  const t = await fetch(BASE + '/api/eval/token', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ diet: 'veg', allergens: [], city: 'Hyderabad', budget: 500 }) });
  const token = (await t.json()).token;
  const client = new Client({ name: 'twiggy-order-check', version: '1.0.0' });
  await client.connect(new StreamableHTTPClientTransport(new URL(BASE + '/mcp'), { requestInit: { headers: { Authorization: 'Bearer ' + token } } }));

  const list = await client.listTools();
  for (const name of ['track_order', 'cancel_order', 'place_order']) {
    const tl = list.tools.find((x) => x.name === name);
    if (!tl) { V(name + ': MISSING'); continue; }
    const req = (tl.inputSchema && tl.inputSchema.required) || [];
    const props = Object.keys((tl.inputSchema && tl.inputSchema.properties) || {});
    V(name + ' schema -> required: [' + req.join(', ') + '] props: [' + props.join(', ') + ']');
  }

  const call = async (name, args) => {
    try { return txt(await client.callTool({ name, arguments: args || {} })); }
    catch (e) { return 'MCP ERROR: ' + (e && e.message ? e.message : String(e)); }
  };

  const s = await call('search_dishes', { query: 'dosa', city: 'Hyderabad', veg_only: true, max_price: 500 });
  const dishId = (s.match(/D\d{4}/) || [])[0];
  V('dish -> ' + dishId);
  V('add -> ' + cut(await call('add_to_cart', { dish_id: dishId, quantity: 1 }), 90));

  const prev = await call('preview_order', {});
  const conf = (prev.match(/confirmation id:\s*([A-Za-z0-9]+)/i) || [])[1];
  V('preview -> ' + cut(prev, 130));

  const placed = await call('place_order', { confirmation_id: conf });
  V('place -> ' + cut(placed, 160));
  const uuid = (placed.match(/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i) || [])[1];
  V('order id -> ' + (uuid || 'none'));

  for (const key of ['order_id', 'orderId']) {
    V('track with ' + key + ' -> ' + cut(await call('track_order', { [key]: uuid }), 170));
  }
  for (const key of ['order_id', 'orderId']) {
    V('cancel with ' + key + ' -> ' + cut(await call('cancel_order', { [key]: uuid }), 170));
  }
  V('track after cancel -> ' + cut(await call('track_order', { order_id: uuid }), 170));

  try { await client.close(); } catch (e) {}
  V('=== END ===');
  console.log('\n' + out.join('\n'));
  process.exit(0);
})();
