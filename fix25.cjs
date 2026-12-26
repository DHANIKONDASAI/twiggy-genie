const fs = require('fs');
const file = 'server/src/index.ts';
if (!fs.existsSync(file)) { console.error('FAILED: run this inside the twiggy-genie folder'); process.exit(1); }
let src = fs.readFileSync(file, 'utf8');
const out = [];
const V = (s) => out.push(s);

if (src.indexOf('/api/cart/remove') >= 0) {
  V('route already present');
} else {
  const lines = src.split('\n');
  let at = lines.findIndex((l) => /^\s*app\.listen\s*\(/.test(l));
  if (at < 0) { V('FAILED: could not find app.listen'); console.log(out.join('\n')); process.exit(1); }
  const route = [
    "// POST /api/cart/remove  { dish_id, quantity? } - quantity omitted removes the whole line",
    "app.post('/api/cart/remove', async (req: any, res: any) => {",
    "  const token = extractBearerToken(req.headers.authorization);",
    "  const user = token ? await getUserFromToken(token) : null;",
    "  if (!user) return res.status(401).json({ error: 'unauthorized' });",
    "  const dishId = (req.body && (req.body.dish_id || req.body.dishId)) || '';",
    "  if (!dishId) return res.status(400).json({ error: 'dish_id is required' });",
    "  try {",
    "    const cart = await (db as any).cart.findUnique({ where: { userId: user.id } });",
    "    if (!cart) return res.json({ ok: true });",
    "    const row = await (db as any).cartItem.findFirst({ where: { cartId: cart.id, dishId } });",
    "    if (!row) return res.json({ ok: true });",
    "    const drop = Number((req.body && req.body.quantity) || 0);",
    "    if (drop > 0 && row.quantity > drop) {",
    "      await (db as any).cartItem.update({ where: { id: row.id }, data: { quantity: row.quantity - drop } });",
    "    } else {",
    "      await (db as any).cartItem.delete({ where: { id: row.id } });",
    "    }",
    "    return res.json({ ok: true });",
    "  } catch (error: any) {",
    "    return res.status(500).json({ error: String((error && error.message) || error) });",
    "  }",
    "});",
    "",
  ];
  fs.copyFileSync(file, file + '.bak3');
  fs.writeFileSync(file, lines.slice(0, at).concat(route).concat(lines.slice(at)).join('\n'));
  V('inserted /api/cart/remove before app.listen at line ' + (at + 1) + ' (backup index.ts.bak3)');
}

const BASE = 'http://localhost:3001';
async function call(method, path, body, token, ms = 15000) {
  const t0 = Date.now();
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(BASE + path, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined, signal: ctl.signal });
    clearTimeout(timer);
    return { status: r.status, text: (await r.text()).replace(/\s+/g, ' '), ms: Date.now() - t0 };
  } catch (e) {
    clearTimeout(timer);
    return { status: 0, text: e.name === 'AbortError' ? 'TIMED OUT' : String(e.message), ms: Date.now() - t0 };
  }
}
const cart = (t) => { try { const j = JSON.parse(t); const c = j.cart || j; return ((c.items) || []).map((i) => (i.dish && i.dish.name ? i.dish.name : i.dish_id) + ' x' + (i.quantity || 1)).join(', ') || 'EMPTY'; } catch (e) { return 'unparsed'; } };

(async () => {
  V('waiting for the server to restart...');
  await new Promise((r) => setTimeout(r, 7000));
  V('=== VERDICT ===');
  const email = 'probe' + Date.now() + '@example.com';
  const su = await call('POST', '/api/auth/signup', { email, password: 'probe12345', name: 'Probe', address: 'Test 1', city: 'Hyderabad', diet: 'veg', allergens: [] }, null);
  let token = null;
  try { token = JSON.parse(su.text).token; } catch (e) {}
  V('signup: ' + su.status + ' token ' + (token ? 'yes' : 'no'));
  if (!token) { V('=== END ==='); console.log('\n' + out.join('\n')); process.exit(0); }

  await call('POST', '/api/cart/add', { dish_id: 'D0830', quantity: 1 }, token);
  await call('POST', '/api/cart/add', { dish_id: 'D0827', quantity: 2 }, token);
  V('cart: ' + cart((await call('GET', '/api/cart', null, token)).text));

  const r1 = await call('POST', '/api/cart/remove', { dish_id: 'D0830' }, token);
  V('remove D0830: ' + (r1.status ? 'HTTP ' + r1.status : 'FAIL') + ' ' + r1.ms + 'ms ' + r1.text.slice(0, 90) + ' || ' + cart((await call('GET', '/api/cart', null, token)).text));

  const r2 = await call('POST', '/api/cart/remove', { dish_id: 'D0827', quantity: 1 }, token);
  V('remove 1 of D0827: ' + (r2.status ? 'HTTP ' + r2.status : 'FAIL') + ' ' + r2.ms + 'ms || ' + cart((await call('GET', '/api/cart', null, token)).text));

  const r3 = await call('POST', '/api/cart/remove', { dish_id: 'D0827' }, token);
  V('remove rest: ' + (r3.status ? 'HTTP ' + r3.status : 'FAIL') + ' || ' + cart((await call('GET', '/api/cart', null, token)).text));

  V('=== END ===');
  console.log('\n' + out.join('\n'));
  process.exit(0);
})();
