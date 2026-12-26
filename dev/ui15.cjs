const fs=require('fs'),path=require('path');
const base = fs.existsSync('server/public/index.html') ? 'server' : (fs.existsSync('public/index.html') ? '.' : null);
if(!base){console.error('FAILED: run this inside the twiggy-genie folder or its server folder');process.exit(1);}
const html=path.join(base,'public','index.html');
let s=fs.readFileSync(html,'utf8');
if(s.indexOf('/*ui15-instant-add*/')>=0){console.log('already patched - nothing to do');process.exit(0);}
const JS=`
<script>
/*ui15-instant-add*/
var tgExtra = [];
tgRenderCart = (function (orig) {
  return function (items, total) {
    tgLast = { items: items || [], total: (total == null ? null : total) };
    tgPending = [];
    var extra = 0;
    tgExtra.forEach(function (p) { extra += (p.price || 0) * (p.quantity || 1); });
    orig((items || []).concat(tgExtra), total == null ? null : total + extra);
  };
})(tgRenderCart);
tgRefreshCart = async function () {
  for (var attempt = 0; attempt < 3; attempt++) {
    try {
      var r = await tgFetchTimed('GET', '/api/cart', null, 6000);
      if (r && r.ok) {
        var m = tgCartModel(await r.json());
        if (m) { tgExtra = []; tgRenderCart(m.items, m.total); return true; }
      }
    } catch (e) {}
    await new Promise(function (res) { setTimeout(res, 500); });
  }
  return false;
};
addDishDirect = function (d, btn) {
  if (!btn || btn.disabled) return;
  btn.disabled = true;
  btn.classList.add('added');
  btn.textContent = 'Added';
  var row = { name: d.name, restaurant: d.restaurant, price: d.price || 0, quantity: 1 };
  tgExtra.push(row);
  tgRenderCart(tgLast.items, tgLast.total);
  setTimeout(function () { btn.classList.remove('added'); btn.textContent = 'Add'; btn.disabled = false; }, 900);
  (async function () {
    var r = null;
    if (d.id) {
      r = await tgFetchTimed('POST', '/api/cart/add', { dish_id: d.id, quantity: 1 }, 20000);
      if (!(r && r.ok)) r = await tgFetchTimed('POST', '/api/cart/add', { dishId: d.id, quantity: 1 }, 20000);
    }
    if (r && r.ok) {
      setTimeout(function () { tgRefreshCart(); }, 1200);
      return;
    }
    tgExtra = tgExtra.filter(function (x) { return x !== row; });
    tgRenderCart(tgLast.items, tgLast.total);
    noteEl.textContent = 'Could not add ' + d.name + '. The server did not answer.';
  })();
  setTimeout(function () {
    if (tgExtra.indexOf(row) >= 0) { tgExtra = tgExtra.filter(function (x) { return x !== row; }); }
  }, 30000);
};
</script>
`;
const j=s.lastIndexOf('</body>');
s=s.slice(0,j)+JS+s.slice(j);
fs.writeFileSync(html,s);
console.log('patched '+html+': Add is instant and never leaves a row stuck on adding');
