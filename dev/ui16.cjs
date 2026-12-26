const fs=require('fs'),path=require('path');
const base = fs.existsSync('server/public/index.html') ? 'server' : (fs.existsSync('public/index.html') ? '.' : null);
if(!base){console.error('FAILED: run this inside the twiggy-genie folder or its server folder');process.exit(1);}
const html=path.join(base,'public','index.html');
let s=fs.readFileSync(html,'utf8');
if(s.indexOf('/*ui16-merge*/')>=0){console.log('already patched - nothing to do');process.exit(0);}
const JS=`
<script>
/*ui16-merge*/
tgRenderCart = (function (orig) {
  return function (items, total) {
    var all = (items || []).concat(tgExtra || []);
    var map = {}, order = [];
    all.forEach(function (it) {
      var name = (tgName(it) || 'Dish');
      var rest = (tgRest(it) || '');
      var key = name.toLowerCase() + '|' + rest.toLowerCase();
      var qty = tgQty(it);
      var price = tgPrice(it);
      if (price === null) price = 0;
      if (!map[key]) { map[key] = { name: name, restaurant: rest, price: price, quantity: qty }; order.push(key); }
      else { map[key].quantity += qty; if (!map[key].price && price) map[key].price = price; }
    });
    var merged = order.map(function (k) { return map[k]; });
    var saved = tgExtra;
    tgExtra = [];
    tgLast = { items: merged, total: null };
    orig(merged, null);
    tgExtra = saved;
  };
})(tgRenderCart);
addDishDirect = function (d, btn) {
  if (!btn || btn.disabled) return;
  btn.disabled = true;
  btn.classList.add('added');
  btn.textContent = 'Added';
  var same = null;
  for (var i = 0; i < tgExtra.length; i++) {
    if ((tgExtra[i].name || '').toLowerCase() === (d.name || '').toLowerCase() && (tgExtra[i].restaurant || '') === (d.restaurant || '')) { same = tgExtra[i]; break; }
  }
  if (same) same.quantity += 1;
  else tgExtra.push({ name: d.name, restaurant: d.restaurant, price: d.price || 0, quantity: 1 });
  tgRenderCart(tgLast.items, tgLast.total);
  setTimeout(function () { btn.classList.remove('added'); btn.textContent = 'Add'; btn.disabled = false; }, 900);
  (async function () {
    var r = null;
    if (d.id) {
      r = await tgFetchTimed('POST', '/api/cart/add', { dish_id: d.id, quantity: 1 }, 20000);
      if (!(r && r.ok)) r = await tgFetchTimed('POST', '/api/cart/add', { dishId: d.id, quantity: 1 }, 20000);
    }
    if (r && r.ok) { setTimeout(function () { tgRefreshCart(); }, 1200); return; }
    noteEl.textContent = 'Could not add ' + d.name + '. The server did not answer.';
    tgRefreshCart();
  })();
};
</script>
`;
const j=s.lastIndexOf('</body>');
s=s.slice(0,j)+JS+s.slice(j);
fs.writeFileSync(html,s);
console.log('patched '+html+': the cart shows one line per dish with a quantity instead of a new row every tap');
