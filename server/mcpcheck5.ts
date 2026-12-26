// @ts-nocheck
const BASE = 'http://localhost:3001';
const out = [];
const V = (s) => out.push(s);
const txt = (res) => { try { return (res.content || []).map((c) => c.text || '').join('\n'); } catch (e) { return ''; } };
const cut = (s, n) => (s || '').replace(/\s+/g, ' ').slice(0, n);

(async () => {
  V('=== MCP ORDER: FULL HAPPY PATH ===');
  const { Client } = await import('@modelcontextprotocol/sdk/client/index.js');
  const { StreamableHTTPClientTransport } = await import('@modelcontextprotocol/sdk/client/streamableHttp.js');
  const t = await fetch(BASE + '/api/eval/token', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ diet: 'veg', allergens: [], city: 'Hyderabad', budget: 500 }) });
  const token = (await t.json()).token;
  const client = new Client({ name: 'twiggy-order-check', version: '1.0.0' });
  await client.connect(new StreamableHTTPClientTransport(new URL(BASE + '/mcp'), { requestInit: { headers: { Authorization: 'Bearer ' + token } } }));
  V('connected');

  const call = async (name, args) => {
    try { return txt(await client.callTool({ name, arguments: args || {} })); }
    catch (e) { return 'MCP ERROR: ' + (e && e.message ? e.message : String(e)); }
  };

  const s = await call('search_dishes', { query: 'dosa', city: 'Hyderabad', veg_only: true, max_price: 500 });
  const dishId = (s.match(/D\d{4}/) || [])[0];
  V('search_dishes -> ' + (dishId || 'no dish id') + ' | ' + cut(s, 160));
  if (!dishId) { console.log('\n' + out.join('\n')); process.exit(0); }

  V('add_to_cart -> ' + cut(await call('add_to_cart', { dish_id: dishId, quantity: 2 }), 120));
  V('view_cart -> ' + cut(await call('view_cart', {}), 130));

  const prev = await call('preview_order', {});
  V('preview_order -> ' + cut(prev, 150));
  const conf = (prev.match(/confirmation id:\s*([A-Za-z0-9]+)/i) || [])[1];
  if (!conf) { V('no confirmation id'); console.log('\n' + out.join('\n')); process.exit(0); }
  V('confirmation id -> ' + conf);

  const placed = await call('place_order', { confirmation_id: conf });
  V('place_order -> ' + cut(placed, 240));
  const orderId = (placed.match(/(?:order id|orderId|order_id)["\s:]+([A-Za-z0-9_-]+)/i) || [])[1];

  V('track_order -> ' + cut(await call('track_order', orderId ? { order_id: orderId } : {}), 200));
  V('cancel_order -> ' + cut(await call('cancel_order', orderId ? { order_id: orderId } : {}), 200));
  V('reuse same confirmation -> ' + cut(await call('place_order', { confirmation_id: conf }), 150));
  V('cart after -> ' + cut(await call('view_cart', {}), 110));

  try { await client.close(); } catch (e) {}
  V('=== END ===');
  console.log('\n' + out.join('\n'));
  process.exit(0);
})();
