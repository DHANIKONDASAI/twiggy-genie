const fs = require('fs');

const file = 'server/src/index.ts';
if (!fs.existsSync(file)) { console.error('FAILED: run this inside the twiggy-genie folder'); process.exit(1); }
let src = fs.readFileSync(file, 'utf8');
const out = [];
const V = (s) => { out.push(s); };

if (src.indexOf('/api/cart/remove') >= 0) {
  V('route already present, not adding again');
} else {
  const lines = src.split('\n');
  const ci = lines.findIndex((l) => l.indexOf('/api/cart/clear') >= 0);
  if (ci < 0) { V('FAILED: could not find the /api/cart/clear route to anchor on'); console.log(out.join('\n')); process.exit(1); }
  let end = lines.findIndex((l, i) => i > ci && /^\s*app\.(get|post|put|delete|patch|use)\s*\(/.test(l));
  if (end < 0) { end = lines.length; V('clear route runs to the end of the file, appending there'); }
  const block = lines.slice(ci, end);
  V('clear route lines ' + (ci + 1) + ' to ' + end);
  V('file tail:'); lines.slice(Math.max(0, lines.length - 6)).forEach((l) => V('  | ' + l.trim().slice(0, 90)));
  block.slice(0, 10).forEach((l) => V('  ' + l.trim().slice(0, 100)));

  const authLine = block.find((l) => /const\s+[A-Za-z_$][\w$]*\s*=\s*await\s+[A-Za-z_$][\w$]*\(req\)/.test(l));
  const m = authLine && authLine.match(/const\s+([A-Za-z_$][\w$]*)\s*=\s*await\s+([A-Za-z_$][\w$]*)\(req\)/);
  const dbName = (block.find((l) => /\bdb\./.test(l)) || '').match(/([A-Za-z_$][\w$]*)\.cartItem|\bdb\./) ? 'db' : 'db';
  if (!m) { V('FAILED: could not read the auth pattern from the clear route'); console.log(out.join('\n')); process.exit(1); }
  const userVar = m[1];
  const authFn = m[2];
  V('auth pattern: const ' + userVar + ' = await ' + authFn + '(req)');

  const route = [
    '',
    "// POST /api/cart/remove  { dish_id, quantity? } - quantity omitted removes the whole line",
    "app.post('/api/cart/remove', async (req: any, res: any) => {",
    '  try {',
    '    const ' + userVar + ' = await ' + authFn + '(req);',
    '    if (!' + userVar + ') return res.status(401).json({ error: \'unauthorized\' });',
    '    const dishId = (req.body && (req.body.dish_id || req.body.dishId)) || \'\';',
    '    if (!dishId) return res.status(400).json({ error: \'dish_id is required\' });',
    '    const cart = await ' + dbName + '.cart.findUnique({ where: { userId: ' + userVar + '.id } });',
    '    if (!cart) return res.json({ ok: true });',
    '    const row = await ' + dbName + '.cartItem.findFirst({ where: { cartId: cart.id, dishId } });',
    '    if (!row) return res.json({ ok: true });',
    '    const drop = Number((req.body && req.body.quantity) || 0);',
    '    if (drop > 0 && row.quantity > drop) {',
    '      await ' + dbName + '.cartItem.update({ where: { id: row.id }, data: { quantity: row.quantity - drop } });',
    '    } else {',
    '      await ' + dbName + '.cartItem.delete({ where: { id: row.id } });',
    '    }',
    '    return res.json({ ok: true });',
    '  } catch (error: any) {',
    '    return res.status(500).json({ error: String((error && error.message) || error) });',
    '  }',
    '});',
  ];
  fs.copyFileSync(file, file + '.bak3');
  const next = lines.slice(0, end).concat(route).concat(lines.slice(end)).join('\n');
  fs.writeFileSync(file, next);
  V('inserted /api/cart/remove before line ' + (end + 1) + ' (backup at index.ts.bak3)');
}

const BASE = 'http://localhost:3001';
async function call(method, path, body, token, ms = 15000) {
  const t0 = Date.now();
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(BASE + path, {
      method,
      headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      signal: ctl.signal,
    });
    clearTimeout(timer);
    const text = (await r.text()).replace(/\s+/g, ' ');
    return { status: r.status, text, ms: Date.now() - t0 };
  } catch (e) {
    clearTimeout(timer);
    return { status: 0, text: e.name === 'AbortError' ? 'TIMED OUT' : String(e.message), ms: Date.now() - t0 };
  }
}
const cart = (t) => { try { const j = JSON.parse(t); const c = j.cart || j; return ((c.items) || []).map((i) => (i.dish && i.dish.name ? i.dish.name : i.dish_id) + ' x' + (i.quantity || 1)).join(', ') || 'EMPTY'; } catch (e) { return 'unparsed'; } };

(async () => {
  V('');
  V('waiting for the server to restart...');
  await new Promise((r) => setTimeout(r, 6000));
  V('=== VERDICT ===');
  const email = 'probe' + Date.now() + '@example.com';
  const su = await call('POST', '/api/auth/signup', { email, password: 'probe12345', name: 'Probe', address: 'Test 1', city: 'Hyderabad', diet: 'veg', allergens: [] }, null);
  let token = null;
  try { token = JSON.parse(su.text).token; } catch (e) {}
  V('signup: ' + su.status + ' token ' + (token ? 'yes' : 'no'));
  if (!token) { V('=== END ==='); console.log('\n' + out.join('\n')); process.exit(0); }

  await call('POST', '/api/cart/add', { dish_id: 'D0830', quantity: 1 }, token);
  await call('POST', '/api/cart/add', { dish_id: 'D0827', quantity: 2 }, token);
  const g1 = await call('GET', '/api/cart', null, token);
  V('cart: ' + cart(g1.text));

  const r1 = await call('POST', '/api/cart/remove', { dish_id: 'D0830' }, token);
  const g2 = await call('GET', '/api/cart', null, token);
  V('remove D0830: ' + (r1.status ? 'HTTP ' + r1.status : 'FAIL') + ' ' + r1.ms + 'ms ' + r1.text.slice(0, 90) + ' || ' + cart(g2.text));

  const r2 = await call('POST', '/api/cart/remove', { dish_id: 'D0827', quantity: 1 }, token);
  const g3 = await call('GET', '/api/cart', null, token);
  V('remove 1 of D0827: ' + (r2.status ? 'HTTP ' + r2.status : 'FAIL') + ' ' + r2.ms + 'ms || ' + cart(g3.text));

  const r3 = await call('POST', '/api/cart/remove', { dish_id: 'D0827' }, token);
  const g4 = await call('GET', '/api/cart', null, token);
  V('remove rest of D0827: ' + (r3.status ? 'HTTP ' + r3.status : 'FAIL') + ' || ' + cart(g4.text));

  V('=== END ===');
  console.log('\n' + out.join('\n'));
  process.exit(0);
})();
