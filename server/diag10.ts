// @ts-nocheck
import { db } from './src/lib/db.js';

const BASES = ['http://localhost:3001', 'http://127.0.0.1:3001'];
let BASE = null;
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

(async () => {
  const out = [];
  const V = (s) => out.push(s);
  V('=== VERDICT ===');
  for (const b of BASES) { BASE = b; const r = await call('GET', '/api/cart', null, null, 4000); if (r.status) { V('base ' + b + ' ok'); break; } }
  if (!(await call('GET', '/api/cart', null, null, 4000)).status) { V('NO BASE ANSWERED'); console.log('\n' + out.join('\n')); process.exit(0); }

  const email = 'probe' + Date.now() + '@example.com';
  const body = { email, password: 'probe12345', name: 'Probe', address: 'Test 1', city: 'Hyderabad', diet: 'veg', allergens: [] };
  let token = null;
  for (let attempt = 0; attempt < 3 && !token; attempt++) {
    const r = await call('POST', '/api/auth/signup', body, null, 15000);
    V('signup: ' + (r.status ? 'HTTP ' + r.status : 'FAIL') + ' ' + r.ms + 'ms ' + r.text.slice(0, 110));
    if (r.status >= 200 && r.status < 300) { try { const j = JSON.parse(r.text); token = j.token || j.accessToken || null; } catch (e) {} break; }
    try {
      const j = JSON.parse(r.text);
      const missing = Object.keys((j.details && j.details.fieldErrors) || {});
      if (!missing.length) break;
      missing.forEach((k) => { if (!(k in body)) body[k] = k === 'allergens' ? [] : k === 'diet' ? 'veg' : 'Test'; });
      V('filled missing fields: ' + missing.join(','));
    } catch (e) { break; }
  }

  if (!token) { V('no token, stopping'); V('=== END ==='); console.log('\n' + out.join('\n')); process.exit(0); }

  const a1 = await call('POST', '/api/cart/add', { dish_id: 'D0830', quantity: 1 }, token, 12000);
  V('add1: ' + (a1.status ? 'HTTP ' + a1.status : 'FAIL') + ' ' + a1.ms + 'ms ' + a1.text.slice(0, 130));
  const alive1 = await call('GET', '/api/cart', null, null, 4000);
  V('server alive after add1: ' + (alive1.status ? 'yes (' + alive1.status + ')' : 'NO'));
  const a2 = await call('POST', '/api/cart/add', { dish_id: 'D0830', quantity: 1 }, token, 12000);
  V('add2: ' + (a2.status ? 'HTTP ' + a2.status : 'FAIL') + ' ' + a2.ms + 'ms ' + a2.text.slice(0, 130));
  const c = await call('GET', '/api/cart', null, token, 10000);
  V('cart: ' + (c.status ? 'HTTP ' + c.status : 'FAIL') + ' ' + c.ms + 'ms ' + c.text.slice(0, 170));
  const alive2 = await call('GET', '/api/cart', null, null, 4000);
  V('server alive at end: ' + (alive2.status ? 'yes (' + alive2.status + ')' : 'NO'));
  try {
    const u = await db.user.findUnique({ where: { email } });
    const n = u ? await db.cartItem.count({ where: { cart: { userId: u.id } } }) : -1;
    V('fresh user rows in DB: ' + n);
  } catch (e) { V('db check failed: ' + e.message); }

  V('=== END ===');
  console.log('\n' + out.join('\n'));
  process.exit(0);
})();
