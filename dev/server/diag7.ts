// @ts-nocheck
import fs from 'node:fs';
import { db } from './src/lib/db.js';

const BASE = 'http://127.0.0.1:3001';
async function call(method, path, body, token, ms = 20000) {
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
    const text = await r.text();
    return { status: r.status, text: text.replace(/\s+/g, ' ').slice(0, 300), ms: Date.now() - t0 };
  } catch (e) {
    clearTimeout(timer);
    return { status: 0, text: e.name === 'AbortError' ? 'TIMED OUT after ' + ms + 'ms' : String(e.message), ms: Date.now() - t0 };
  }
}
function show(label, r) { console.log(label + ' -> ' + (r.status ? 'HTTP ' + r.status : 'FAIL') + ' in ' + r.ms + 'ms  ' + r.text); }

(async () => {
  console.log('--- 1. addToCart source ---');
  try {
    const src = fs.readFileSync('server/src/service/commerce.ts', 'utf8').split('\n');
    const idx = src.findIndex((l) => /function\s+addToCart/.test(l));
    const start = Math.max(0, idx - 2);
    console.log(src.slice(start, start + 60).map((l, i) => (start + i + 1) + ': ' + l).join('\n'));
  } catch (e) { console.log('could not read commerce.ts: ' + e.message); }

  console.log('\n--- 2. fresh account add ---');
  const email = 'probe' + Date.now() + '@example.com';
  let token = null;
  for (const p of ['/api/auth/signup', '/api/auth/register', '/api/auth/login']) {
    const body = p.endsWith('login')
      ? { email, password: 'probe12345' }
      : { email, password: 'probe12345', name: 'Probe', address: 'Test 1', city: 'Hyderabad' };
    const r = await call('POST', p, body, null, 15000);
    show(p, r);
    if (r.status >= 200 && r.status < 300) { try { const j = JSON.parse(r.text); token = j.token || j.accessToken || null; } catch (e) {} }
    if (token) break;
  }
  if (token) {
    show('POST /api/cart/add', await call('POST', '/api/cart/add', { dish_id: 'D0830', quantity: 1 }, token, 25000));
    show('GET /api/cart', await call('GET', '/api/cart', null, token, 15000));
  } else console.log('no token, skipping cart probe');

  console.log('\n--- 3. carts in the database ---');
  try {
    const users = await db.user.findMany({ select: { id: true, email: true } });
    console.log('users: ' + users.length);
    for (const u of users) {
      const items = await db.cartItem.count({ where: { cart: { userId: u.id } } });
      console.log('  ' + u.email + ' -> ' + items + ' cart items');
    }
  } catch (e) { console.log('db read failed: ' + e.message); }

  process.exit(0);
})();
