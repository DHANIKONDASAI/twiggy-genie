const fs=require('fs'),path=require('path');
const base = fs.existsSync('server/public/index.html') ? 'server' : (fs.existsSync('public/index.html') ? '.' : null);
if(!base){console.error('FAILED: run this inside the twiggy-genie folder or its server folder');process.exit(1);}
const html=path.join(base,'public','index.html');
let s=fs.readFileSync(html,'utf8');
if(s.indexOf('/*ui14-instant*/')>=0){console.log('already patched - nothing to do');process.exit(0);}
const JS=`
<script>
/*ui14-instant*/
var tgPending = [];
var tgLast = { items: [], total: null };
tgRenderCart = (function (orig) {
  return function (items, total) {
    tgLast = { items: items || [], total: (total == null ? null : total) };
    var merged = (items || []).slice();
    var extra = 0;
    tgPending.forEach(function (p) { merged.push(p); extra += (p.price || 0) * (p.quantity || 1); });
    orig(merged, total == null ? null : total + extra);
    var nodes = cartEl.querySelectorAll('.cart-line');
    var firstPending = nodes.length - tgPending.length;
    for (var i = 0; i < tgPending.length; i++) {
      var n = nodes[firstPending + i];
      if (n) { n.classList.add('cart-pending'); var pr = n.querySelector('.cl-price'); if (pr) pr.textContent = 'adding'; }
    }
  };
})(tgRenderCart);
addDishDirect = async function (d, btn) {
  if (!btn || btn.disabled) return;
  btn.disabled = true;
  btn.textContent = 'Adding';
  var pend = { name: d.name, restaurant: d.restaurant, price: d.price || 0, quantity: 1 };
  tgPending.push(pend);
  tgRenderCart(tgLast.items, tgLast.total);
  var r = null;
  if (d.id) {
    r = await tgFetchTimed('POST', '/api/cart/add', { dish_id: d.id, quantity: 1 }, 10000);
    if (!(r && r.ok)) r = await tgFetchTimed('POST', '/api/cart/add', { dishId: d.id, quantity: 1 }, 10000);
  }
  if (r && r.ok) {
    tgPending = [];
    btn.classList.add('added');
    btn.textContent = 'Added';
    await tgRefreshCart();
    setTimeout(function () { btn.classList.remove('added'); btn.textContent = 'Add'; btn.disabled = false; }, 1200);
    return;
  }
  tgPending = tgPending.filter(function (p) { return p !== pend; });
  tgRenderCart(tgLast.items, tgLast.total);
  btn.disabled = false;
  btn.textContent = 'Add';
  noteEl.textContent = 'Could not add that dish. The server did not answer.';
};
</script>
`;
const CSS = `
/*ui14-instant*/
.cart-line.cart-pending{opacity:.55}
.cart-line.cart-pending .cl-price{font-size:11px;font-weight:600;color:#b8ab96;letter-spacing:.04em;text-transform:uppercase}
`;
const j=s.lastIndexOf('</body>');
s=s.slice(0,j)+JS+s.slice(j);
const k=s.lastIndexOf('</style>');
s=s.slice(0,k)+CSS+s.slice(k);
fs.writeFileSync(html,s);
console.log('patched '+html+': Add shows the dish in the cart immediately and syncs with the server behind the scenes');
