// @ts-nocheck
import fs from 'node:fs';
import { db } from './src/lib/db.js';

const BASES = ['http://localhost:3001', 'http://127.0.0.1:3001', 'http://[::1]:3001'];
let BASE = null;
async function call(method, path, body, token, ms = 10000) {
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

  for (const b of BASES) {
    BASE = b;
    const r = await call('GET', '/api/cart', null, null, 4000);
    V('base ' + b + ': ' + (r.status ? 'ANSWERS HTTP ' + r.status : 'no answer') + ' ' + r.ms + 'ms');
    if (r.status) break;
  }
  if (!BASE || !(await call('GET', '/api/cart', null, null, 4000)).status) { V('NO BASE ANSWERED'); console.log('\n' + out.join('\n')); process.exit(0); }

  let srcLines = [];
  try { srcLines = fs.readFileSync('server/src/service/commerce.ts', 'utf8').split('\n'); } catch (e) { V('commerce.ts unreadable: ' + e.message); }
  const idx = srcLines.findIndex((l) => /function\s+addToCart/.test(l));
  V('addToCart at line ' + (idx >= 0 ? idx + 1 : 'NOT FOUND'));

  const email = 'probe' + Date.now() + '@example.com';
  let token = null;
  for (const p of ['/api/auth/signup', '/api/auth/register', '/api/auth/login']) {
    const body = p.endsWith('login') ? { email, password: 'probe12345' } : { email, password: 'probe12345', name: 'Probe', address: 'Test 1', city: 'Hyderabad' };
    const r = await call('POST', p, body, null, 15000);
    V('auth ' + p + ': ' + (r.status ? 'HTTP ' + r.status : 'FAIL') + ' ' + r.ms + 'ms ' + r.text.slice(0, 80));
    if (r.status >= 200 && r.status < 300) { try { const j = JSON.parse(r.text); token = j.token || j.accessToken || null; } catch (e) {} }
    if (token) break;
  }

  if (token) {
    const a1 = await call('POST', '/api/cart/add', { dish_id: 'D0830', quantity: 1 }, token, 12000);
    V('add1: ' + (a1.status ? 'HTTP ' + a1.status : 'FAIL') + ' ' + a1.ms + 'ms ' + a1.text.slice(0, 120));
    const a2 = await call('POST', '/api/cart/add', { dish_id: 'D0830', quantity: 1 }, token, 12000);
    V('add2: ' + (a2.status ? 'HTTP ' + a2.status : 'FAIL') + ' ' + a2.ms + 'ms ' + a2.text.slice(0, 120));
    const c = await call('GET', '/api/cart', null, token, 10000);
    V('cart: ' + (c.status ? 'HTTP ' + c.status : 'FAIL') + ' ' + c.ms + 'ms ' + c.text.slice(0, 160));
    try {
      const u = await db.user.findUnique({ where: { email } });
      const n = u ? await db.cartItem.count({ where: { cart: { userId: u.id } } }) : -1;
      V('fresh user rows in DB: ' + n);
    } catch (e) { V('db check failed: ' + e.message); }
  } else V('no token, cart probe skipped');

  V('=== END ===');
  console.log('\n' + out.join('\n'));
  process.exit(0);
})();
