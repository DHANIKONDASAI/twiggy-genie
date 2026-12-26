const fs=require('fs'),path=require('path');
const base = fs.existsSync('server/public/index.html') ? 'server' : (fs.existsSync('public/index.html') ? '.' : null);
if(!base){console.error('FAILED: run this inside the twiggy-genie folder or its server folder');process.exit(1);}
const html=path.join(base,'public','index.html');
let s=fs.readFileSync(html,'utf8');
if(s.indexOf('/*ui23-remove*/')>=0){console.log('already patched - nothing to do');process.exit(0);}
const JS = `
<script>
/*ui23-remove*/
(function(){
  function tok(){
    try { var sv=JSON.parse(localStorage.getItem('twiggy-session')||'null'); if(sv&&sv.token) return sv.token; } catch(e){}
    try { if (typeof state!=='undefined' && state && state.token) return state.token; } catch(e){}
    return '';
  }
  function note(m){ try { noteEl.textContent=m; } catch(e){} }
  function say(m){ try { addTurn('bot',m); } catch(e){ note(m); } }
  function build(payload){
    var c = payload && (payload.cart || payload);
    var raw = (c && c.items) || (payload && payload.items) || [];
    return raw.map(function(it){
      var d = it.dish || {};
      return { id: it.dish_id || it.dishId || d.id || '', name: d.name || it.name || 'Dish', restaurant: d.restaurant_name || '', price: d.price || 0, quantity: it.quantity || 1 };
    });
  }
  window.__tgCart = [];
  function draw(payload){
    window.__tgCart = build(payload);
    var plain = window.__tgCart.map(function(i){ return { name: i.name, restaurant: i.restaurant, price: i.price, quantity: i.quantity }; });
    try { tgExtra = []; } catch(e){}
    try { tgLast = { items: plain, total: null }; } catch(e){}
    try { tgRenderCart(plain, null); } catch(e){}
    setTimeout(decorate, 0);
  }
  function decorate(){
    var rows = document.querySelectorAll('.cart-line');
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      if (row.querySelector('.cl-remove')) continue;
      var it = window.__tgCart[i];
      if (!it || !it.id) continue;
      var b = document.createElement('button');
      b.className = 'cl-remove';
      b.type = 'button';
      b.textContent = '\\u2212';
      b.title = it.quantity > 1 ? 'Remove one ' + it.name : 'Remove ' + it.name;
      b.style.cssText = 'flex:0 0 auto;border:0;background:#fdf1e3;color:#a8663a;font-weight:800;font-size:15px;line-height:1;border-radius:9px;padding:6px 9px;cursor:pointer';
      b.addEventListener('click', function(dishId, name, qty){
        return function(ev){ ev.preventDefault(); ev.stopPropagation(); removeOne(dishId, name, qty); };
      }(it.id, it.name, it.quantity));
      row.appendChild(b);
    }
  }
  async function removeOne(dishId, name, qty){
    var t = tok();
    if (!t) { say('You are not signed in. Sign in again.'); return; }
    try {
      var body = qty > 1 ? { dish_id: dishId, quantity: 1 } : { dish_id: dishId };
      var r = await fetch('/api/cart/remove', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + t }, body: JSON.stringify(body) });
      var txt = await r.text();
      if (!r.ok) { say('Could not remove ' + name + ': HTTP ' + r.status + ' ' + txt.slice(0, 140)); return; }
      if (qty <= 1) note('Removed ' + name + '.');
      await window.tg21Refresh();
    } catch(e) { say('Could not remove ' + name + ': ' + e.message); }
  }
  window.tg21Refresh = async function(){
    var t = tok();
    if (!t) { note('Not signed in. Sign in again.'); return; }
    try {
      var r = await fetch('/api/cart', { headers: { authorization: 'Bearer ' + t } });
      if (!r.ok) { note('Cart read failed: HTTP ' + r.status); return; }
      draw(await r.json());
    } catch(e) { note('Cart read failed: ' + e.message); }
  };
  var orig = tgRenderCart;
  tgRenderCart = function(items, total){ orig(items, total); setTimeout(decorate, 0); };
  setTimeout(function(){ try { window.tg21Refresh(); } catch(e){} }, 700);
})();
</script>
`;
const j=s.lastIndexOf('</body>');
s=s.slice(0,j)+JS+s.slice(j);
fs.writeFileSync(html,s);
console.log('patched '+html+': each cart line now has a minus button that removes one, and the row goes away at zero');
