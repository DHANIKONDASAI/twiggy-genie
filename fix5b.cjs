const fs=require('fs');
const p='server/public/index.html';
let h=fs.readFileSync(p,'utf8').replace(/\r\n/g,'\n');
const miss=[];
const rep=(a,b)=>{if(!h.includes(a)){miss.push(a.slice(0,45));return;}h=h.split(a).join(b);};

rep('<div class="setup" id="setup">','<div class="card"><div class="setup" id="setup">');
rep(`    </div>
    <h2 style="margin-top:24px">Cart</h2>
    <div id="cart"><div class="empty">Nothing yet.</div></div>
    <div id="status" class="status"></div>`,
`    </div></div>
    <h2>Cart</h2>
    <div class="card" id="cart"><div class="empty">Nothing yet.</div></div>
    <div id="status" class="status"></div>
    <h2>Order</h2>
    <div class="card" id="order"><div class="empty">No order yet.</div></div>`);

rep(`function addMessage(role, text) {
  const el = document.createElement('div');
  el.className = 'msg ' + (role === 'user' ? 'user' : 'bot');
  el.textContent = text;`,
`function escapeHtml(value) {
  return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function renderMarkdown(text) {
  const lines = escapeHtml(text).split('\\n');
  const out = [];
  let list = [];
  const flush = () => {
    if (list.length) { out.push('<ul>' + list.map((item) => '<li>' + item + '</li>').join('') + '</ul>'); list = []; }
  };
  for (const raw of lines) {
    const line = raw.trim();
    if (/^[-*]\\s+/.test(line)) { list.push(inline(line.replace(/^[-*]\\s+/, ''))); continue; }
    flush();
    out.push(inline(raw));
  }
  flush();
  return out.join('<br>');

  function inline(value) {
    return value.replace(/\\*\\*(.+?)\\*\\*/g, '<b>$1</b>').replace(/\`([^\`]+)\`/g, '<code>$1</code>');
  }
}

function addMessage(role, text) {
  const el = document.createElement('div');
  el.className = 'msg ' + (role === 'user' ? 'user' : 'bot');
  if (role === 'user') el.textContent = text;
  else el.innerHTML = renderMarkdown(text);`);

rep(`        reply += event.text;
        bubble.textContent = reply;`,`        reply += event.text;
        bubble.innerHTML = renderMarkdown(reply);`);

rep(`const cartEl = document.getElementById('cart');`,
`const cartEl = document.getElementById('cart');
const orderEl = document.getElementById('order');
let trackTimer = null;

function renderOrder(payload) {
  const data = payload && payload.data ? payload.data : payload;
  const order = data && (data.order || data);
  if (!order || typeof order !== 'object') return;
  const id = order.id || order.order_id || order.orderId || '';
  const status = String(order.status || '').replace(/_/g, ' ');
  const total = order.total ?? order.order_total ?? order.subtotal;
  if (!id && !status) return;
  const rows = [];
  if (status) rows.push('<div class="cart-item"><span>Status</span><span class="pill">' + escapeHtml(status) + '</span></div>');
  if (id) rows.push('<div class="cart-item"><span>Order id</span><span>' + escapeHtml(String(id).slice(0, 8)) + '</span></div>');
  if (total != null) rows.push('<div class="cart-total"><span>Total</span><span>' + rupees(total) + '</span></div>');
  orderEl.innerHTML = rows.join('');
  if (id && !trackTimer) {
    trackTimer = setInterval(() => trackOrder(id), 8000);
    trackOrder(id);
  }
}

async function trackOrder(id) {
  try {
    const res = await fetch('/api/order/track/' + encodeURIComponent(id), { headers: { authorization: 'Bearer ' + state.token } });
    if (!res.ok) return;
    const data = await res.json();
    renderOrder(data);
  } catch (error) {}
}`);

rep(`        if (event.name === 'place_order') statusEl.textContent = 'Order placed.';`,
`        if (event.name === 'place_order') { statusEl.textContent = 'Order placed.'; renderOrder(event.result); }
        if (event.name === 'track_order') renderOrder(event.result);`);

fs.writeFileSync(p,h);
console.log('misses:', miss);
