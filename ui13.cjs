const fs=require('fs'),path=require('path');
const base = fs.existsSync('server/public/index.html') ? 'server' : (fs.existsSync('public/index.html') ? '.' : null);
if(!base){console.error('FAILED: run this inside the twiggy-genie folder or its server folder');process.exit(1);}
const html=path.join(base,'public','index.html');
let s=fs.readFileSync(html,'utf8');
if(s.indexOf('/*ui13-fastclear*/')>=0){console.log('already patched - nothing to do');process.exit(0);}
const JS=`
<script>
/*ui13-fastclear*/
tgRefreshCart = async function () {
  for (var attempt = 0; attempt < 3; attempt++) {
    try {
      var r = await tgFetchTimed('GET', '/api/cart', null, 4000);
      if (r && r.ok) {
        var m = tgCartModel(await r.json());
        if (m) { tgRenderCart(m.items, m.total); return true; }
      }
    } catch (e) {}
    await new Promise(function (res) { setTimeout(res, 400); });
  }
  return false;
};
clearCartDirect = async function (btn) {
  var t0 = Date.now();
  btn.disabled = true;
  btn.textContent = 'Clearing...';
  cartEl.innerHTML = '<div class="cart-empty"><span>\\u2728</span>Clearing your cart...<p>This takes a moment.</p></div>';
  var r = await tgFetchTimed('POST', '/api/cart/clear', {}, 8000);
  var ok = !!(r && r.ok);
  if (!ok) { r = await tgFetchTimed('DELETE', '/api/cart', null, 4000); ok = !!(r && r.ok); }
  var secs = ((Date.now() - t0) / 1000).toFixed(1);
  if (ok) {
    cartEl.innerHTML = '<div class="cart-empty"><span>\\u2713</span>Cart is empty<p>Tap Add on any dish to start your order.</p></div>';
    noteEl.textContent = 'Cart cleared in ' + secs + 's';
    var again = await tgRefreshCart();
    if (again) noteEl.textContent = 'Cart cleared in ' + (((Date.now() - t0) / 1000).toFixed(1)) + 's';
    return;
  }
  btn.disabled = false;
  btn.textContent = 'Clear cart';
  noteEl.textContent = 'Clear failed after ' + secs + 's. The server did not answer.';
  tgRefreshCart();
};
</script>
`;
const j=s.lastIndexOf('</body>');
s=s.slice(0,j)+JS+s.slice(j);
fs.writeFileSync(html,s);
console.log('patched '+html+': Clear cart empties the panel at once, shows how long the server took, and retries the refresh');
