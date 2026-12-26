const fs=require('fs'),path=require('path');
const base = fs.existsSync('server/public/index.html') ? 'server' : (fs.existsSync('public/index.html') ? '.' : null);
if(!base){console.error('FAILED: run this inside the twiggy-genie folder or its server folder');process.exit(1);}
const html=path.join(base,'public','index.html');
let s=fs.readFileSync(html,'utf8');
if(s.indexOf('/*ui17-clear-debug*/')>=0){console.log('already patched - nothing to do');process.exit(0);}
const JS=`
<script>
/*ui17-clear-debug*/
clearCartDirect = async function (btn) {
  var t0 = Date.now();
  btn.disabled = true;
  btn.textContent = 'Clearing...';
  cartEl.innerHTML = '<div class="cart-empty"><span>\\u2728</span>Clearing your cart...<p>This takes a moment.</p></div>';
  var r = await tgFetchTimed('POST', '/api/cart/clear', {}, 15000);
  var detail = '';
  if (r) {
    detail = 'HTTP ' + r.status;
    if (!r.ok) { try { detail += ' ' + JSON.stringify(await r.json()).slice(0, 160); } catch (e) {} }
  } else {
    detail = 'no answer from the server';
  }
  var secs = ((Date.now() - t0) / 1000).toFixed(1);
  if (r && r.ok) {
    tgExtra = [];
    var fresh = await tgRefreshCart();
    if (fresh) {
      var left = cartEl.querySelectorAll('.cart-line').length;
      if (left === 0) { noteEl.textContent = 'Cart cleared in ' + secs + 's'; return; }
      noteEl.textContent = 'Server said cleared but ' + left + ' items are still there (' + secs + 's).';
      return;
    }
    noteEl.textContent = 'Cleared in ' + secs + 's but the cart could not be re-read.';
    return;
  }
  btn.disabled = false;
  btn.textContent = 'Clear cart';
  noteEl.textContent = 'Clear failed after ' + secs + 's: ' + detail;
  tgRefreshCart();
};
</script>
`;
const j=s.lastIndexOf('</body>');
s=s.slice(0,j)+JS+s.slice(j);
fs.writeFileSync(html,s);
console.log('patched '+html+': Clear cart now reports exactly what the server said');
