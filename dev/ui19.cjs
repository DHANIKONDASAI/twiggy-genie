const fs=require('fs'),path=require('path');
const base = fs.existsSync('server/public/index.html') ? 'server' : (fs.existsSync('public/index.html') ? '.' : null);
if(!base){console.error('FAILED: run this inside the twiggy-genie folder or its server folder');process.exit(1);}
const html=path.join(base,'public','index.html');
let s=fs.readFileSync(html,'utf8');
if(s.indexOf('/*ui19-add-fast*/')>=0){console.log('already patched - nothing to do');process.exit(0);}
const JS=`
<script>
/*ui19-add-fast*/
addDishDirect = function (d, btn) {
  if (!btn || btn.disabled) return;
  btn.disabled = true;
  btn.classList.add('added');
  btn.textContent = 'Added';
  setTimeout(function () { btn.classList.remove('added'); btn.textContent = 'Add'; btn.disabled = false; }, 900);
  noteEl.textContent = 'Saving ' + d.name + '...';
  (async function () {
    var shapes = [{ dish_id: d.id, quantity: 1 }, { dishId: d.id, quantity: 1 }, { dish_id: d.id, qty: 1 }];
    var detail = '';
    for (var i = 0; i < shapes.length; i++) {
      var r = await tgFetchTimed('POST', '/api/cart/add', shapes[i], 5000);
      if (r && r.ok) {
        var fresh = await tgRefreshCart();
        noteEl.textContent = fresh ? 'Saved to your cart.' : 'Saved, but the cart could not be re-read.';
        return;
      }
      detail += (r ? 'HTTP ' + r.status : 'no answer') + ' ';
    }
    noteEl.textContent = 'Add failed: ' + detail;
  })();
};
</script>
`;
const j=s.lastIndexOf('</body>');
s=s.slice(0,j)+JS+s.slice(j);
fs.writeFileSync(html,s);
console.log('patched '+html+': Add tries the three body shapes the server might expect, five seconds each');
