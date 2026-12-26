// @ts-nocheck
import { db } from './src/lib/db.js';

const BASE = 'http://localhost:3001';
async function call(method, path, body, token, ms = 12000) {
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
const items = (t) => { try { const j = JSON.parse(t); const c = j.cart || j; return ((c.items) || []).map((i) => (i.dish && i.dish.name ? i.dish.name : i.dish_id) + ' x' + (i.quantity || 1)).join(', ') || 'EMPTY'; } catch (e) { return 'unparsed'; } };

(async () => {
  const out = [];
  const V = (s) => out.push(s);
  V('=== VERDICT ===');
  const email = 'probe' + Date.now() + '@example.com';
  const body = { email, password: 'probe12345', name: 'Probe', address: 'Test 1', city: 'Hyderabad', diet: 'veg', allergens: [] };
  const su = await call('POST', '/api/auth/signup', body, null, 15000);
  let token = null;
  try { token = JSON.parse(su.text).token; } catch (e) {}
  V('signup: ' + su.status + ' token ' + (token ? 'yes' : 'no'));
  if (!token) { V('=== END ==='); console.log('\n' + out.join('\n')); process.exit(0); }

  const a1 = await call('POST', '/api/cart/add', { dish_id: 'D0830', quantity: 1 }, token);
  const a2 = await call('POST', '/api/cart/add', { dish_id: 'D0827', quantity: 2 }, token);
  V('add D0830: ' + a1.status + ' | add D0827: ' + a2.status);
  const g1 = await call('GET', '/api/cart', null, token);
  V('cart before clear: ' + items(g1.text));

  for (const [m, p] of [['POST', '/api/cart/clear'], ['DELETE', '/api/cart'], ['POST', '/api/cart/empty']]) {
    const r = await call(m, p, m === 'DELETE' ? null : {}, token);
    const g = await call('GET', '/api/cart', null, token);
    V(m + ' ' + p + ': ' + (r.status ? 'HTTP ' + r.status : 'FAIL') + ' ' + r.ms + 'ms ' + r.text.slice(0, 70) + ' || after: ' + items(g.text));
  }

  const u = await db.user.findUnique({ where: { email } });
  const n = u ? await db.cartItem.count({ where: { cart: { userId: u.id } } }) : -1;
  V('DB rows after clear attempts: ' + n);

  const a3 = await call('POST', '/api/cart/add', { dish_id: 'D0830', quantity: 1 }, token);
  const g3 = await call('GET', '/api/cart', null, token);
  V('add after clear: ' + a3.status + ' || cart now: ' + items(g3.text));
  const n2 = u ? await db.cartItem.count({ where: { cart: { userId: u.id } } }) : -1;
  V('DB rows after that add: ' + n2);

  V('=== END ===');
  console.log('\n' + out.join('\n'));
  process.exit(0);
})();
