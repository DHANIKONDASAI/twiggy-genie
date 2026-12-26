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

  const cart = await call('view_cart', {});
  V('view_cart before -> ' + cut(cart, 110));

  const prev = await call('preview_order', {});
  V('preview_order -> ' + cut(prev, 150));

  const conf = (prev.match(/confirmation id:\s*([A-Za-z0-9]+)/i) || [])[1];
  if (!conf) { V('no confirmation id in preview'); console.log('\n' + out.join('\n')); process.exit(0); }
  V('confirmation id -> ' + conf);

  const placed = await call('place_order', { confirmation_id: conf });
  V('place_order -> ' + cut(placed, 220));

  const orderId = (placed.match(/(?:order id|orderId|order_id)["\s:]+([A-Za-z0-9_-]+)/i) || [])[1];
  V('order id -> ' + (orderId || 'see text above'));

  const track = await call('track_order', orderId ? { order_id: orderId } : {});
  V('track_order -> ' + cut(track, 200));

  const cancel = await call('cancel_order', orderId ? { order_id: orderId } : {});
  V('cancel_order -> ' + cut(cancel, 200));

  const reuse = await call('place_order', { confirmation_id: conf });
  V('reuse same confirmation -> ' + cut(reuse, 140));

  try { await client.close(); } catch (e) {}
  V('=== END ===');
  console.log('\n' + out.join('\n'));
  process.exit(0);
})();
