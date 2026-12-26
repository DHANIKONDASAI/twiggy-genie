const fs=require('fs'),path=require('path');
const base = fs.existsSync('server/public/index.html') ? 'server' : (fs.existsSync('public/index.html') ? '.' : null);
if(!base){console.error('FAILED: run this inside the twiggy-genie folder or its server folder');process.exit(1);}
const html=path.join(base,'public','index.html');
function patch(){
 let s=fs.readFileSync(html,'utf8');
 if(s.indexOf('/*ui8-cart*/')>=0){console.log('already patched - nothing to do');return;}

 // 1. Add button gives instant feedback
 const addOld="      send('add ' + d.name + (d.restaurant ? ' from ' + d.restaurant : '') + ' to my cart');";
 const addNew=addOld+"\n      card.querySelector('.dc-add').classList.add('added');\n      card.querySelector('.dc-add').textContent = 'Added';\n      setTimeout(function () { var b = card.querySelector('.dc-add'); if (b) { b.classList.remove('added'); b.textContent = 'Add'; } }, 1600);";
 if(s.indexOf(addOld)<0){console.error('FAILED: could not find the Add button handler, nothing changed');process.exit(1);}
 s=s.replace(addOld,addNew);

 // 2. Confirmation popup when the order is placed
 const placeOld="if (event.name === 'place_order') { noteEl.textContent = 'Order placed.'; renderOrder(event.result); }";
 const placeNew="if (event.name === 'place_order') { noteEl.textContent = 'Order placed.'; renderOrder(event.result); showOrderModal(event.result); }";
 if(s.indexOf(placeOld)<0){console.error('FAILED: could not find the place_order handler, nothing changed');process.exit(1);}
 s=s.replace(placeOld,placeNew);
 s=s.replace("if (event.name === 'preview_order') noteEl.textContent = 'Preview ready. Confirm to place it.';",
   "if (event.name === 'preview_order') { noteEl.textContent = 'Preview ready. Confirm to place it.'; var cb = document.getElementById('confirmOrder'); if (cb) { cb.disabled = false; cb.textContent = 'Confirm order'; cb.classList.add('ready'); } }");

 const CSS = `
/*ui8-cart*/
#cart{padding:2px 0}
.cart-head{display:flex;justify-content:space-between;align-items:center;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#9a8a76;margin-bottom:10px}
.cart-line{display:flex;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid rgba(120,90,50,.1)}
.cl-qty{flex:0 0 auto;min-width:24px;height:24px;border-radius:8px;background:#fdf1e3;color:#a8663a;font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center}
.cl-body{flex:1 1 auto;min-width:0}
.cl-name{font-size:13.5px;font-weight:600;color:#3a2d22;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cl-rest{font-size:11px;color:#a2957f;margin-top:1px}
.cl-price{flex:0 0 auto;font-size:13px;font-weight:700;color:#3a2d22}
.cart-total{display:flex;justify-content:space-between;align-items:baseline;margin-top:12px;font-size:12px;letter-spacing:.1em;text-transform:uppercase;color:#9a8a76}
.cart-total span:last-child{font-size:17px;font-weight:800;letter-spacing:0;text-transform:none;color:#2f2419}
.cart-confirm{width:100%;margin-top:14px;border:0;border-radius:14px;padding:13px 16px;font-size:14px;font-weight:700;color:#fff;cursor:pointer;
 background:linear-gradient(135deg,#ff8a3d,#ff5f6d);box-shadow:0 10px 22px -10px rgba(255,95,109,.75);transition:transform .15s ease,box-shadow .2s ease}
.cart-confirm:hover{transform:translateY(-1px);box-shadow:0 14px 26px -10px rgba(255,95,109,.85)}
.cart-confirm:disabled{opacity:.6;cursor:default;transform:none}
.cart-confirm.ready{animation:pulseReady 1.4s ease-in-out 3}
@keyframes pulseReady{0%,100%{box-shadow:0 10px 22px -10px rgba(255,95,109,.75)}50%{box-shadow:0 0 0 6px rgba(255,138,61,.18),0 10px 22px -10px rgba(255,95,109,.75)}}
.cart-empty{padding:18px 4px;text-align:center;color:#a2957f;font-size:12.5px;line-height:1.5}
.cart-empty span{display:block;font-size:22px;margin-bottom:6px}
.cart-empty p{margin:2px 0 0;font-size:11.5px;color:#b8ab96}
.dc-add.added{background:#e8f7ee;color:#1d8a4e;border-color:#bfe8cf}
.om-backdrop{position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;
 background:rgba(40,28,18,.42);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);opacity:0;transition:opacity .26s ease}
.om-backdrop.in{opacity:1}
.om-card{position:relative;width:min(340px,92vw);background:linear-gradient(170deg,#fffdf9,#fff4e8);border-radius:26px;padding:30px 24px 22px;text-align:center;
 box-shadow:0 30px 70px -24px rgba(60,35,15,.55);transform:translateY(14px) scale(.94);transition:transform .3s cubic-bezier(.2,.9,.3,1.2);overflow:hidden}
.om-backdrop.in .om-card{transform:translateY(0) scale(1)}
.om-card h2{margin:14px 0 4px;font-size:22px;letter-spacing:-.02em;color:#2f2419}
.om-sub{margin:0 0 18px;font-size:12.5px;color:#a2957f}
.om-check{width:64px;height:64px;margin:0 auto}
.om-check svg{width:64px;height:64px;display:block}
.om-check circle{fill:none;stroke:#ff7a45;stroke-width:3;stroke-dasharray:145;stroke-dashoffset:145;animation:drawCircle .55s ease forwards}
.om-check path{fill:none;stroke:#ff7a45;stroke-width:4;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:40;stroke-dashoffset:40;animation:drawTick .35s .4s ease forwards}
@keyframes drawCircle{to{stroke-dashoffset:0}}
@keyframes drawTick{to{stroke-dashoffset:0}}
.om-rows{display:flex;flex-direction:column;gap:8px;background:rgba(255,255,255,.72);border:1px solid rgba(190,150,105,.18);border-radius:16px;padding:12px 14px;margin-bottom:16px}
.om-row{display:flex;justify-content:space-between;align-items:baseline;font-size:12.5px;color:#9a8a76}
.om-row b{font-size:13.5px;color:#2f2419;letter-spacing:.01em}
.om-btn{width:100%;border:0;border-radius:14px;padding:13px;font-size:14px;font-weight:700;color:#fff;cursor:pointer;
 background:linear-gradient(135deg,#ff8a3d,#ff5f6d);box-shadow:0 10px 22px -10px rgba(255,95,109,.7)}
.om-btn:hover{filter:brightness(1.04)}
.om-burst{position:absolute;top:32px;left:50%;width:0;height:0;pointer-events:none}
.om-burst i{position:absolute;width:6px;height:6px;border-radius:2px;background:#ff8a3d;opacity:0;
 transform:rotate(var(--a)) translateY(0);animation:burst .9s var(--d) ease-out forwards}
.om-burst i:nth-child(3n){background:#ffd166}
.om-burst i:nth-child(3n+1){background:#ff5f6d}
.om-burst i:nth-child(4n){border-radius:50%}
@keyframes burst{0%{opacity:1;transform:rotate(var(--a)) translateY(0) scale(1)}100%{opacity:0;transform:rotate(var(--a)) translateY(-64px) scale(.5)}}
`;
 const k=s.lastIndexOf('</style>');
 s=s.slice(0,k)+CSS+s.slice(k);

 const JS = `
<script>
/*ui8-cart*/
renderCart = function (payload) {
  const data = payload && payload.data ? payload.data : payload;
  const items = data && (data.items || (data.cart && data.cart.items));
  if (!Array.isArray(items) || items.length === 0) {
    cartEl.innerHTML = '<div class="cart-empty"><span>\\uD83D\\uDED2</span>Your cart is empty<p>Tap Add on any dish to start your order.</p></div>';
    return;
  }
  let total = 0;
  let count = 0;
  const rows = items.map(function (item) {
    const qty = Number(item.quantity == null ? 1 : item.quantity);
    const unit = Number(item.price != null ? item.price : (item.dish && item.dish.price) || 0);
    total += unit * qty;
    count += qty;
    const name = item.name || (item.dish && item.dish.name) || 'Item';
    const rest = item.restaurant || (item.dish && item.dish.restaurant) || '';
    return '<div class="cart-line">' +
      '<div class="cl-qty">' + qty + '</div>' +
      '<div class="cl-body"><div class="cl-name">' + escapeHtml(name) + '</div>' +
        (rest ? '<div class="cl-rest">' + escapeHtml(rest) + '</div>' : '') + '</div>' +
      '<div class="cl-price">' + rupees(unit * qty) + '</div>' +
    '</div>';
  });
  const shown = data.total != null ? data.total : (data.cart && data.cart.total != null ? data.cart.total : total);
  cartEl.innerHTML =
    '<div class="cart-head"><span>' + count + (count === 1 ? ' item' : ' items') + '</span><span>Fresh</span></div>' +
    rows.join('') +
    '<div class="cart-total"><span>Total</span><span>' + rupees(shown) + '</span></div>' +
    '<button class="cart-confirm" type="button" id="confirmOrder">Confirm order</button>';
  const btn = document.getElementById('confirmOrder');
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
};
function showOrderModal(payload) {
  const data = payload && payload.data ? payload.data : payload;
  const order = (data && (data.order || data)) || {};
  const id = order.id || order.order_id || order.orderId || '';
  const total = order.total != null ? order.total : (order.order_total != null ? order.order_total : order.subtotal);
  const eta = order.eta_minutes != null ? order.eta_minutes : (order.eta != null ? order.eta : null);
  const old = document.getElementById('orderModal');
  if (old) old.remove();
  const el = document.createElement('div');
  el.className = 'om-backdrop';
  el.id = 'orderModal';
  let burst = '';
  for (let i = 0; i < 14; i++) burst += '<i style="--a:' + (i * 26) + 'deg;--d:' + (0.15 + i * 0.035).toFixed(2) + 's"></i>';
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
  let gone = false;
  function close() {
    if (gone) return;
    gone = true;
    el.classList.remove('in');
    setTimeout(function () { el.remove(); }, 280);
  }
  el.querySelector('.om-btn').addEventListener('click', function () {
    close();
    const panel = orderEl.closest('.panel') || orderEl;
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
 console.log('patched '+html+': cart panel with quantities + Confirm order, and an order-confirmed popup');
}
patch();
