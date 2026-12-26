// @ts-nocheck
const BASE = 'http://localhost:3001';
const out = [];
const V = (s) => out.push(s);

function parse(res) {
  try {
    const c = res && res.content && res.content[0];
    if (c && c.type === 'text') { try { return JSON.parse(c.text); } catch (e) { return c.text; } }
  } catch (e) {}
  return res;
}
function findDishId(obj) {
  let hit = null;
  const walk = (v, depth) => {
    if (hit || depth > 6 || v == null) return;
    if (Array.isArray(v)) return v.forEach((x) => walk(x, depth + 1));
    if (typeof v === 'object') {
      for (const k of Object.keys(v)) {
        const val = v[k];
        if (typeof val === 'string' && /^(dish_id|id)$/.test(k) && /^D\d{3,}$/.test(val)) { hit = val; return; }
        walk(val, depth + 1);
      }
    }
  };
  walk(obj, 0);
  return hit;
}
function findConf(obj) {
  let hit = null;
  const walk = (v, depth) => {
    if (hit || depth > 6 || v == null) return;
    if (Array.isArray(v)) return v.forEach((x) => walk(x, depth + 1));
    if (typeof v === 'object') {
      for (const k of Object.keys(v)) {
        const val = v[k];
        if (typeof val === 'string' && /confirmation/i.test(k)) { hit = val; return; }
        walk(val, depth + 1);
      }
    }
  };
  walk(obj, 0);
  return hit;
}

(async () => {
  V('=== MCP ORDER, END TO END ===');
  const { Client } = await import('@modelcontextprotocol/sdk/client/index.js');
  const { StreamableHTTPClientTransport } = await import('@modelcontextprotocol/sdk/client/streamableHttp.js');
  const t = await fetch(BASE + '/api/eval/token', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ diet: 'veg', allergens: [], city: 'Hyderabad', budget: 500 }) });
  const token = (await t.json()).token;
  const client = new Client({ name: 'twiggy-order-check', version: '1.0.0' });
  await client.connect(new StreamableHTTPClientTransport(new URL(BASE + '/mcp'), { requestInit: { headers: { Authorization: 'Bearer ' + token } } }));
  V('connected');

  const call = async (name, args) => {
    const raw = await client.callTool({ name, arguments: args || {} });
    return { raw, p: parse(raw) };
  };

  const s = await call('search_dishes', { query: 'dosa', city: 'Hyderabad', veg_only: true, max_price: 500 });
  const dishId = findDishId(s.p);
  let names = '?';
  try { names = (JSON.stringify(s.p).match(/"name":"[^"]+"/g) || []).slice(0, 3).join(', '); } catch (e) {}
  V('search_dishes -> dish ' + (dishId || 'none') + ' (' + names + ')');
  if (!dishId) { V('stopping, no dish id'); console.log('\n' + out.join('\n')); process.exit(0); }

  const a = await call('add_to_cart', { dish_id: dishId, quantity: 2 });
  V('add_to_cart -> ' + JSON.stringify(a.p).slice(0, 180));
  const v = await call('view_cart', {});
  V('view_cart -> ' + JSON.stringify(v.p).slice(0, 200));

  const p = await call('preview_order', {});
  const conf = findConf(p.p);
  V('preview_order -> confirmation ' + (conf || 'none') + ' | ' + JSON.stringify(p.p).slice(0, 160));
  if (!conf) { V('stopping, no confirmation id'); console.log('\n' + out.join('\n')); process.exit(0); }

  const o = await call('place_order', { confirmation_id: conf });
  V('place_order -> ' + JSON.stringify(o.p).slice(0, 240));
  const track = await call('track_order', {});
  V('track_order -> ' + JSON.stringify(track.p).slice(0, 200));
  const cancel = await call('cancel_order', {});
  V('cancel_order -> ' + JSON.stringify(cancel.p).slice(0, 200));

  try { await client.close(); } catch (e) {}
  V('=== END ===');
  console.log('\n' + out.join('\n'));
  process.exit(0);
})();
