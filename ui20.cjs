const fs=require('fs'),path=require('path');
const base = fs.existsSync('server/public/index.html') ? 'server' : (fs.existsSync('public/index.html') ? '.' : null);
if(!base){console.error('FAILED: run this inside the twiggy-genie folder or its server folder');process.exit(1);}
const html=path.join(base,'public','index.html');
let s=fs.readFileSync(html,'utf8');
if(s.indexOf('/*ui20-add-report*/')>=0){console.log('already patched - nothing to do');process.exit(0);}
const JS=`
<script>
/*ui20-add-report*/
addDishDirect = function (d, btn) {
  if (!btn || btn.disabled) return;
  btn.disabled = true;
  btn.classList.add('added');
  btn.textContent = 'Added';
  setTimeout(function () { btn.classList.remove('added'); btn.textContent = 'Add'; btn.disabled = false; }, 900);
  noteEl.textContent = 'Saving ' + d.name + '...';
  (async function () {
    var b = addTurn('bot', 'Checking the cart with your server...');
    var shapes = [{ dish_id: d.id, quantity: 1 }, { dishId: d.id, quantity: 1 }];
    var lines = ['dish id: ' + (d.id || 'none')];
    for (var i = 0; i < shapes.length; i++) {
      var body = shapes[i];
      var label = Object.keys(body)[0];
      var r = await tgFetchTimed('POST', '/api/cart/add', body, 6000);
      if (r && r.ok) {
        var fresh = await tgRefreshCart();
        b.innerHTML = renderMarkdown('Saved ' + d.name + ' to your cart' + (fresh ? '.' : ', but the cart could not be re-read.'));
        noteEl.textContent = fresh ? 'Saved to your cart.' : 'Saved, but the cart could not be re-read.';
        return;
      }
      var detail = r ? 'HTTP ' + r.status : 'no answer in 6s';
      if (r && !r.ok) { try { detail += ' ' + JSON.stringify(await r.json()).slice(0, 220); } catch (e) {} }
      lines.push(label + ' -> ' + detail);
    }
    b.innerHTML = renderMarkdown('Add failed.\\n\\n' + lines.join('\\n'));
    noteEl.textContent = 'Add failed, see the chat.';
  })();
};
</script>
`;
const j=s.lastIndexOf('</body>');
s=s.slice(0,j)+JS+s.slice(j);
fs.writeFileSync(html,s);
console.log('patched '+html+': Add writes the server answer straight into the chat so it cannot be missed');
