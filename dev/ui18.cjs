const fs=require('fs'),path=require('path');
const base = fs.existsSync('server/public/index.html') ? 'server' : (fs.existsSync('public/index.html') ? '.' : null);
if(!base){console.error('FAILED: run this inside the twiggy-genie folder or its server folder');process.exit(1);}
const html=path.join(base,'public','index.html');
let s=fs.readFileSync(html,'utf8');
if(s.indexOf('/*ui18-add-debug*/')>=0){console.log('already patched - nothing to do');process.exit(0);}
const JS=`
<script>
/*ui18-add-debug*/
addDishDirect = function (d, btn) {
  if (!btn || btn.disabled) return;
  btn.disabled = true;
  btn.classList.add('added');
  btn.textContent = 'Added';
  setTimeout(function () { btn.classList.remove('added'); btn.textContent = 'Add'; btn.disabled = false; }, 900);
  noteEl.textContent = 'Saving ' + d.name + (d.id ? ' (' + d.id + ')' : ' (no id on this dish)') + '...';
  (async function () {
    var r = null, detail = 'no answer';
    if (d.id) {
      r = await tgFetchTimed('POST', '/api/cart/add', { dish_id: d.id, quantity: 1 }, 20000);
      if (r) { detail = 'HTTP ' + r.status; }
      if (!(r && r.ok)) {
        r = await tgFetchTimed('POST', '/api/cart/add', { dishId: d.id, quantity: 1 }, 20000);
        if (r) { detail += ' then HTTP ' + r.status; }
      }
    } else {
      detail = 'the dish has no id, so nothing was sent';
    }
    if (r && r.ok) {
      var fresh = await tgRefreshCart();
      noteEl.textContent = fresh ? 'Saved to your cart.' : 'Saved, but the cart could not be re-read.';
      return;
    }
    if (r && !r.ok) { try { detail += ' ' + JSON.stringify(await r.json()).slice(0, 200); } catch (e) {} }
    noteEl.textContent = 'Add failed: ' + detail;
  })();
};
tgRefreshCart = async function () {
  for (var attempt = 0; attempt < 2; attempt++) {
    try {
      var r = await tgFetchTimed('GET', '/api/cart', null, 8000);
      if (r && r.ok) {
        var m = tgCartModel(await r.json());
        if (m) { tgExtra = []; tgRenderCart(m.items, m.total); return true; }
      }
    } catch (e) {}
    await new Promise(function (res) { setTimeout(res, 400); });
  }
  return false;
};
</script>
`;
const j=s.lastIndexOf('</body>');
s=s.slice(0,j)+JS+s.slice(j);
fs.writeFileSync(html,s);
console.log('patched '+html+': Add reports exactly what the server said, and the cart only shows what the server really has');
