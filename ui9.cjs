const fs=require('fs'),path=require('path');
const base = fs.existsSync('server/public/index.html') ? 'server' : (fs.existsSync('public/index.html') ? '.' : null);
if(!base){console.error('FAILED: run this inside the twiggy-genie folder or its server folder');process.exit(1);}
const html=path.join(base,'public','index.html');
function patch(){
 let s=fs.readFileSync(html,'utf8');
 if(s.indexOf('/*ui9-parse*/')>=0){console.log('already patched - nothing to do');return;}

 const prevOld="if (event.name === 'preview_order') { noteEl.textContent = 'Preview ready. Confirm to place it.'; var cb = document.getElementById('confirmOrder'); if (cb) { cb.disabled = false; cb.textContent = 'Confirm order'; cb.classList.add('ready'); } }";
 const prevAlt="if (event.name === 'preview_order') noteEl.textContent = 'Preview ready. Confirm to place it.';";
 if(s.indexOf(prevOld)>=0){ s=s.replace(prevOld,"if (event.name === 'preview_order') { noteEl.textContent = 'Preview ready. Confirm to place it.'; renderPreview(event.result); var cb = document.getElementById('confirmOrder'); if (cb) { cb.disabled = false; cb.textContent = 'Confirm order'; cb.classList.add('ready'); } }"); }
 else if(s.indexOf(prevAlt)>=0){ s=s.replace(prevAlt,"if (event.name === 'preview_order') { noteEl.textContent = 'Preview ready. Confirm to place it.'; renderPreview(event.result); }"); }
 else { console.error('FAILED: could not find the preview_order handler, nothing changed'); process.exit(1); }

 const JS = `
<script>
/*ui9-parse*/
function tgParse(p) {
  var v = p;
  if (typeof v === 'string') { try { v = JSON.parse(v); } catch (e) { return null; } }
  for (var i = 0; i < 3; i++) {
    if (v && typeof v === 'object' && !Array.isArray(v) && v.result && typeof v.result === 'object') {
      var r = v.result;
      var hasOwn = v.items || v.cart || v.lines || v.order || v.orderId || v.id;
      if (!hasOwn) v = r; else break;
    } else break;
  }
  return v;
}
function tgNum(x) { var n = Number(x); return isFinite(n) ? n : null; }
function tgName(o) {
  if (!o || typeof o !== 'object') return '';
  return o.name || o.title || o.dishName || o.dish_name || o.itemName || o.label ||
    (o.dish && (o.dish.name || o.dish.title)) || (o.item && (o.item.name || o.item.title)) || '';
}
function tgRest(o) {
  if (!o || typeof o !== 'object') return '';
  return o.restaurant || o.restaurantName || o.restaurant_name || o.vendor || o.kitchen ||
    (o.dish && (o.dish.restaurant || o.dish.restaurantName)) || '';
}
function tgPrice(o) {
  if (!o || typeof o !== 'object') return null;
  var c = [o.price, o.unitPrice, o.unit_price, o.priceAtBooking, o.amount, o.cost, o.rate];
  if (o.dish) c = c.concat([o.dish.price, o.dish.unitPrice, o.dish.amount]);
  for (var i = 0; i < c.length; i++) { var n = tgNum(c[i]); if (n !== null) return n; }
  return null;
}
function tgQty(o) {
  if (!o || typeof o !== 'object') return 1;
  var c = [o.quantity, o.qty, o.count, o.units, o.numberOfItems, o.qtyValue];
  for (var i = 0; i < c.length; i++) { var n = tgNum(c[i]); if (n !== null && n > 0) return n; }
  return 1;
}
function tgScoreArray(arr) {
  var score = 0;
  for (var i = 0; i < arr.length; i++) {
    var o = arr[i];
    if (!o || typeof o !== 'object' || Array.isArray(o)) return -1;
    var s = 0;
    if (tgName(o)) s += 3;
    if (tgPrice(o) !== null) s += 3;
    if (o.quantity != null || o.qty != null) s += 1;
    if (o.dish || o.dishId || o.dish_id || o.itemId) s += 1;
    if (s === 0) return -1;
    score += s;
  }
  return score;
}
function tgFindItems(root) {
  var best = null, bestScore = 1;
  (function walk(node, depth) {
    if (!node || typeof node !== 'object' || depth > 7) return;
    if (Array.isArray(node)) {
      if (node.length) { var sc = tgScoreArray(node); if (sc > bestScore) { bestScore = sc; best = node; } }
      for (var i = 0; i < node.length && i < 40; i++) walk(node[i], depth + 1);
      return;
    }
    var keys = Object.keys(node);
    for (var k = 0; k < keys.length; k++) walk(node[keys[k]], depth + 1);
  })(root, 0);
  return best;
}
function tgFindNumber(root, skip) {
  var keys = ['total', 'grandTotal', 'grand_total', 'totalAmount', 'total_amount', 'totalPrice', 'total_price', 'subtotal', 'subTotal', 'payable', 'orderTotal', 'amount'];
  var found = null;
  (function walk(node, depth) {
    if (found !== null || !node || typeof node !== 'object' || depth > 7) return;
    if (Array.isArray(node)) { if (node === skip) return; for (var i = 0; i < node.length; i++) walk(node[i], depth + 1); return; }
    for (var i = 0; i < keys.length; i++) { var n = tgNum(node[keys[i]]); if (n !== null) { found = n; return; } }
    var ks = Object.keys(node);
    for (var j = 0; j < ks.length; j++) walk(node[ks[j]], depth + 1);
  })(root, 0);
  return found;
}
function tgCartModel(payload) {
  var data = tgParse(payload);
  if (!data || typeof data !== 'object') return null;
  var items = tgFindItems(data);
  if (!items) return null;
  var total = tgFindNumber(data, items);
  return { items: items, total: total };
}
function tgRenderCart(items, total) {
  if (!Array.isArray(items) || items.length === 0) {
    cartEl.innerHTML = '<div class="cart-empty"><span>\\uD83D\\uDED2</span>Your cart is empty<p>Tap Add on any dish to start your order.</p></div>';
    return;
  }
  var sum = 0, count = 0;
  var rows = items.map(function (item) {
    var qty = tgQty(item);
    var unit = tgPrice(item);
    if (unit === null) unit = 0;
    sum += unit * qty;
    count += qty;
    var name = tgName(item) || 'Dish';
    var rest = tgRest(item);
    return '<div class="cart-line">' +
      '<div class="cl-qty">' + qty + '</div>' +
      '<div class="cl-body"><div class="cl-name">' + escapeHtml(String(name)) + '</div>' +
        (rest ? '<div class="cl-rest">' + escapeHtml(String(rest)) + '</div>' : '') + '</div>' +
      '<div class="cl-price">' + rupees(unit * qty) + '</div>' +
    '</div>';
  });
  var shown = (total !== null && total !== undefined) ? total : sum;
  cartEl.innerHTML =
    '<div class="cart-head"><span>' + count + (count === 1 ? ' item' : ' items') + '</span><span>Fresh</span></div>' +
    rows.join('') +
    '<div class="cart-total"><span>Total</span><span>' + rupees(shown) + '</span></div>' +
    '<button class="cart-confirm" type="button" id="confirmOrder">Confirm order</button>';
  var btn = document.getElementById('confirmOrder');
  if (btn) {
    btn.addEventListener('click', function () {
      btn.disabled = true;
      btn.textContent = 'Placing order...';
      send('confirm order');
      setTimeout(function () {
        var b = document.getElementById('confirmOrder');
        if (b) { b.disabled = false; b.textContent = 'Confirm order'; }
      }, 12000);
    });
  }
}
function tgFetchCart() {
  if (!state.token) return;
  fetch('/api/cart', { headers: { authorization: 'Bearer ' + state.token } })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (j) { var m = tgCartModel(j); if (m) tgRenderCart(m.items, m.total); } })
    .catch(function () {});
}
renderCart = function (payload) {
  var m = tgCartModel(payload);
  if (!m) { tgFetchCart(); return; }
  tgRenderCart(m.items, m.total);
};
function tgFindOrder(payload) {
  var data = tgParse(payload);
  if (!data || typeof data !== 'object') return null;
  var items = tgFindItems(data);
  var best = null;
  (function walk(node, depth) {
    if (best || !node || typeof node !== 'object' || depth > 7) return;
    if (Array.isArray(node)) { if (node === items) return; for (var i = 0; i < node.length; i++) walk(node[i], depth + 1); return; }
    var id = node.id || node.orderId || node.order_id || node.orderNumber || node.order_number || node.reference;
    var status = node.status || node.state;
    var total = node.total != null ? node.total : (node.totalAmount != null ? node.totalAmount : node.orderTotal);
    if (id && (status || total != null)) { best = { id: String(id), status: status ? String(status) : '', total: total, eta: node.eta_minutes != null ? node.eta_minutes : (node.eta != null ? node.eta : null) }; return; }
    var ks = Object.keys(node);
    for (var j = 0; j < ks.length; j++) walk(node[ks[j]], depth + 1);
  })(data, 0);
  if (!best) {
    var t = tgFindNumber(data, items);
    var anyId = data.orderId || data.order_id || data.id || (data.order && (data.order.id || data.order.orderId));
    if (anyId) best = { id: String(anyId), status: '', total: t, eta: null };
  }
  return best;
}
renderPreview = function (payload) {
  var m = tgCartModel(payload);
  var ord = tgFindOrder(payload);
  var total = m && m.total != null ? m.total : (ord && ord.total != null ? ord.total : null);
  var count = m && m.items ? m.items.reduce(function (n, i) { return n + tgQty(i); }, 0) : null;
  var rows = [];
  rows.push('<div class="line"><span>Status</span><span class="pill ok">ready to confirm</span></div>');
  if (count !== null) rows.push('<div class="line"><span>Items</span><span>' + count + '</span></div>');
  if (total != null) rows.push('<div class="total"><span>Total</span><span>' + rupees(total) + '</span></div>');
  orderEl.innerHTML = rows.join('');
  if (m && m.items) tgRenderCart(m.items, m.total);
};
function showOrderModal(payload) {
  var ord = tgFindOrder(payload);
  var m = tgCartModel(payload);
  var id = ord ? ord.id : '';
  var total = ord && ord.total != null ? ord.total : (m && m.total != null ? m.total : null);
  var eta = ord && ord.eta != null ? ord.eta : null;
  if (m && m.items) tgRenderCart(m.items, m.total);
  var old = document.getElementById('orderModal');
  if (old) old.remove();
  var el = document.createElement('div');
  el.className = 'om-backdrop';
  el.id = 'orderModal';
  var burst = '';
  for (var i = 0; i < 14; i++) burst += '<i style="--a:' + (i * 26) + 'deg;--d:' + (0.15 + i * 0.035).toFixed(2) + 's"></i>';
  el.innerHTML =
    '<div class="om-card">' +
      '<div class="om-burst">' + burst + '</div>' +
      '<div class="om-check"><svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="23"/><path d="M15 27l7 7 15-16"/></svg></div>' +
      '<h2>Order confirmed</h2>' +
      '<p class="om-sub">The kitchen has your order.</p>' +
      '<div class="om-rows">' +
        (id ? '<div class="om-row"><span>Order</span><b>#' + escapeHtml(String(id).slice(0, 8)).toUpperCase() + '</b></div>' : '') +
        (total != null ? '<div class="om-row"><span>Total paid</span><b>' + rupees(total) + '</b></div>' : '') +
        (eta != null ? '<div class="om-row"><span>Arrives in</span><b>' + escapeHtml(String(eta)) + ' min</b></div>' : '') +
      '</div>' +
      '<button class="om-btn" type="button">Track my order</button>' +
    '</div>';
  document.body.appendChild(el);
  requestAnimationFrame(function () { el.classList.add('in'); });
  var gone = false;
  function close() {
    if (gone) return;
    gone = true;
    el.classList.remove('in');
    setTimeout(function () { el.remove(); }, 280);
  }
  el.querySelector('.om-btn').addEventListener('click', function () {
    close();
    var panel = orderEl.closest('.panel') || orderEl;
    if (panel.scrollIntoView) panel.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  el.addEventListener('click', function (e) { if (e.target === el) close(); });
  setTimeout(close, 9000);
}
</script>
`;
 const j=s.lastIndexOf('</body>');
 s=s.slice(0,j)+JS+s.slice(j);
 fs.writeFileSync(html,s);
 console.log('patched '+html+': cart now reads the real tool result, plus an order preview panel');
}
patch();
