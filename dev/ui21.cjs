const fs=require('fs'),path=require('path');
const base = fs.existsSync('server/public/index.html') ? 'server' : (fs.existsSync('public/index.html') ? '.' : null);
if(!base){console.error('FAILED: run this inside the twiggy-genie folder or its server folder');process.exit(1);}
const html=path.join(base,'public','index.html');
let s=fs.readFileSync(html,'utf8');
if(s.indexOf('/*ui21-hard*/')>=0){console.log('already patched - nothing to do');process.exit(0);}
const JS = `
<script>
/*ui21-hard*/
(function(){
  function tok(){
    try { var sv=JSON.parse(localStorage.getItem('twiggy-session')||'null'); if(sv&&sv.token) return sv.token; } catch(e){}
    try { if (typeof state!=='undefined' && state && state.token) return state.token; } catch(e){}
    return '';
  }
  function note(m){ try { noteEl.textContent=m; } catch(e){} }
  function say(m){ try { addTurn('bot',m); } catch(e){ note(m); } }
  function render(payload){
    var items=[];
    try {
      var c = payload && (payload.cart || payload);
      var raw = (c && c.items) || (payload && payload.items) || [];
      for (var i=0;i<raw.length;i++){
        var it=raw[i], d=it.dish||{};
        items.push({ name: d.name||it.name||'Dish', restaurant: d.restaurant_name||it.restaurant||'', price: d.price||it.price||0, quantity: it.quantity||1 });
      }
    } catch(e){}
    try { tgExtra=[]; } catch(e){}
    try { tgLast={items:items,total:null}; } catch(e){}
    try { tgRenderCart(items,null); } catch(e){}
    return items;
  }
  window.tg21Refresh = async function(){
    var t=tok();
    if(!t){ note('Not signed in. Sign in again.'); return; }
    try {
      var r=await fetch('/api/cart',{headers:{authorization:'Bearer '+t}});
      if(!r.ok){ note('Cart read failed: HTTP '+r.status); return; }
      render(await r.json());
    } catch(e){ note('Cart read failed: '+e.message); }
  };
  addDishDirect = async function(d, btn){
    try { if(btn) btn.disabled=false; } catch(e){}
    var name=(d&&d.name)||'Dish';
    var id=(d&&(d.id||d.dish_id||d.dishId))||'';
    if(!id){ say('That dish has no id, so it cannot be added.'); return; }
    var b=null;
    try { b=addTurn('bot','Saving '+name+'...'); } catch(e){}
    note('Saving '+name+'...');
    var t=tok();
    if(!t){ if(b){ try{ b.textContent='You are not signed in. Sign in again and try.'; }catch(e){} } note('Not signed in.'); return; }
    var msg='';
    try {
      var r=await fetch('/api/cart/add',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+t},body:JSON.stringify({dish_id:id,quantity:1})});
      var txt=await r.text();
      if(r.ok){
        render(JSON.parse(txt));
        await window.tg21Refresh();
        msg='Added '+name+' to your cart.';
        note('Saved to your cart.');
      } else {
        msg='Add failed: HTTP '+r.status+' '+txt.slice(0,180);
        note('Add failed, see the chat.');
      }
    } catch(e){
      msg='Add failed: '+e.message;
      note('Add failed, see the chat.');
    }
    if(b){ try { b.textContent=msg; } catch(e){} }
  };
  setTimeout(function(){ try{ window.tg21Refresh(); }catch(e){} }, 600);
})();
</script>
`;
const j=s.lastIndexOf('</body>');
s=s.slice(0,j)+JS+s.slice(j);
fs.writeFileSync(html,s);
console.log('patched '+html+': Add reads the token itself, always reports the result, and the cart shows only what the server has');
