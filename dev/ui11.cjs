const fs=require('fs'),path=require('path');
const base = fs.existsSync('server/public/index.html') ? 'server' : (fs.existsSync('public/index.html') ? '.' : null);
if(!base){console.error('FAILED: run this inside the twiggy-genie folder or its server folder');process.exit(1);}
const html=path.join(base,'public','index.html');
function patch(){
 let s=fs.readFileSync(html,'utf8');
 if(s.indexOf('/*ui11-direct*/')>=0){console.log('already patched - nothing to do');return;}

 // keep the dish id so Add can hit the API directly
 const idOld="    name: d.name || item.name || 'Dish',";
 const idNew="    id: d.id || d.dish_id || d.dishId || item.dish_id || item.dishId || item.id || '',\n    name: d.name || item.name || 'Dish',";
 if(s.indexOf(idOld)<0){console.error('FAILED: could not find normaliseDish, nothing changed');process.exit(1);}
 s=s.replace(idOld,idNew);

 // Add button goes straight to POST /api/cart/add
 const addOld="    card.querySelector('.dc-add').addEventListener('click', function () {\n      send('add ' + d.name + (d.restaurant ? ' from ' + d.restaurant : '') + ' to my cart');";
 const addNew="    card.querySelector('.dc-add').addEventListener('click', function () {\n      addDishDirect(d, card.querySelector('.dc-add'));";
 if(s.indexOf(addOld)<0){console.error('FAILED: could not find the Add click handler, nothing changed');process.exit(1);}
 s=s.replace(addOld,addNew);

 const JS = `
<script>
/*ui11-direct*/
function tgApi(method, url, body) {
  return fetch(url, {
    method: method,
    headers: { 'content-type': 'application/json', authorization: 'Bearer ' + state.token },
    body: body ? JSON.stringify(body) : undefined,
  });
}
function tgCartModelFrom(payload) { return tgCartModel(payload); }
async function tgRefreshCart() {
  try {
    const r = await tgApi('GET', '/api/cart');
    if (!r.ok) return false;
    const m = tgCartModelFrom(await r.json());
    if (m) { tgRenderCart(m.items, m.total); return true; }
  } catch (e) {}
  return false;
}
async function addDishDirect(d, btn) {
  if (!btn || btn.disabled) return;
  btn.disabled = true;
  btn.textContent = 'Adding';
  let ok = false;
  if (d && d.id) {
    const bodies = [{ dish_id: d.id, quantity: 1 }, { dishId: d.id, quantity: 1 }];
    for (let i = 0; i < bodies.length && !ok; i++) {
      try { const r = await tgApi('POST', '/api/cart/add', bodies[i]); if (r.ok) ok = true; } catch (e) {}
    }
  }
  if (ok) {
    btn.classList.add('added');
    btn.textContent = 'Added';
    await tgRefreshCart();
    setTimeout(function () { btn.classList.remove('added'); btn.textContent = 'Add'; btn.disabled = false; }, 1200);
    return;
  }
  btn.disabled = false;
  btn.textContent = 'Add';
  send('add ' + d.name + (d.restaurant ? ' from ' + d.restaurant : '') + ' to my cart');
}
async function placeOrderDirect(btn) {
  btn.disabled = true;
  btn.textContent = 'Placing order...';
  try { await tgApi('POST', '/api/order/preview', {}); } catch (e) {}
  let res = null, payload = null;
  const bodies = [{}, { confirm: true }];
  for (let i = 0; i < bodies.length && !res; i++) {
    try {
      const r = await tgApi('POST', '/api/order/place', bodies[i]);
      if (r.ok) { res = r; try { payload = await r.json(); } catch (e) { payload = null; } }
    } catch (e) {}
  }
  if (res) {
    showOrderModal(payload || {});
    tgRefreshCart();
    return;
  }
  btn.disabled = false;
  btn.textContent = 'Confirm order';
  send('confirm order');
}
async function clearCartDirect(btn) {
  btn.disabled = true;
  btn.textContent = 'Clearing...';
  const tries = [['DELETE', '/api/cart', null], ['POST', '/api/cart/clear', {}], ['POST', '/api/cart/empty', {}], ['POST', '/api/cart/reset', {}]];
  let ok = false;
  for (let i = 0; i < tries.length && !ok; i++) {
    try { const r = await tgApi(tries[i][0], tries[i][1], tries[i][2]); if (r.ok) ok = true; } catch (e) {}
  }
  if (ok) { await tgRefreshCart(); return; }
  btn.disabled = false;
  btn.textContent = 'Clear cart';
  send('clear my cart');
}
renderCart = function (payload) {
  var m = tgCartModel(payload);
  if (!m) { tgRefreshCart(); return; }
  tgRenderCart(m.items, m.total);
};
tgRenderCart = (function (orig) {
  return function (items, total) {
    orig(items, total);
    var btn = document.getElementById('confirmOrder');
    if (!btn) return;
    var holder = document.createElement('div');
    holder.className = 'cart-actions';
    btn.parentNode.insertBefore(holder, btn);
    holder.appendChild(btn);
    var clear = document.createElement('button');
    clear.type = 'button';
    clear.className = 'cart-clear';
    clear.textContent = 'Clear cart';
    holder.appendChild(clear);
    clear.addEventListener('click', function () { clearCartDirect(clear); });
    var fresh = btn.cloneNode(true);
    btn.parentNode.replaceChild(fresh, btn);
    fresh.addEventListener('click', function () { placeOrderDirect(fresh); });
  };
})(tgRenderCart);
</script>
`;
 const j=s.lastIndexOf('</body>');
 s=s.slice(0,j)+JS+s.slice(j);

 const CSS = `
/*ui11-direct*/
.cart-actions{display:flex;flex-direction:column;gap:8px;margin-top:14px}
.cart-actions .cart-confirm{margin-top:0}
.cart-clear{border:1px solid rgba(190,150,105,.35);background:rgba(255,255,255,.7);color:#8a6a4a;border-radius:14px;padding:11px;font-size:13px;font-weight:600;cursor:pointer}
.cart-clear:hover{background:#fff;border-color:rgba(190,150,105,.6)}
.cart-clear:disabled{opacity:.6;cursor:default}
`;
 const k=s.lastIndexOf('</style>');
 s=s.slice(0,k)+CSS+s.slice(k);

 fs.writeFileSync(html,s);
 console.log('patched '+html+': Add, Confirm order and Clear cart now call your API directly');
}
patch();
