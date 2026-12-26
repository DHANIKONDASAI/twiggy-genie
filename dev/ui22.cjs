const fs=require('fs'),path=require('path');
const base = fs.existsSync('server/public/index.html') ? 'server' : (fs.existsSync('public/index.html') ? '.' : null);
if(!base){console.error('FAILED: run this inside the twiggy-genie folder or its server folder');process.exit(1);}
const html=path.join(base,'public','index.html');
let s=fs.readFileSync(html,'utf8');
if(s.indexOf('/*ui22-clear*/')>=0){console.log('already patched - nothing to do');process.exit(0);}
const JS = `
<script>
/*ui22-clear*/
(function(){
  function tok(){
    try { var sv=JSON.parse(localStorage.getItem('twiggy-session')||'null'); if(sv&&sv.token) return sv.token; } catch(e){}
    try { if (typeof state!=='undefined' && state && state.token) return state.token; } catch(e){}
    return '';
  }
  function note(m){ try { noteEl.textContent=m; } catch(e){} }
  function say(m){ try { addTurn('bot',m); } catch(e){ note(m); } }
  window.clearCartDirect = async function(btn){
    var t=tok();
    if(!t){ say('You are not signed in. Sign in again.'); return; }
    try { if(btn){ btn.disabled=true; btn.textContent='Clearing...'; } } catch(e){}
    note('Clearing the cart...');
    var msg='';
    try {
      var r=await fetch('/api/cart/clear',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+t},body:'{}'});
      var txt=await r.text();
      if(r.ok){
        try { tgExtra=[]; } catch(e){}
        try { tgLast={items:[],total:null}; } catch(e){}
        try { tgRenderCart([],null); } catch(e){}
        if(window.tg21Refresh) await window.tg21Refresh();
        msg='Cart cleared.';
        note('Cart is empty.');
      } else {
        msg='Clear failed: HTTP '+r.status+' '+txt.slice(0,160);
        note('Clear failed, see the chat.');
      }
    } catch(e){
      msg='Clear failed: '+e.message;
      note('Clear failed, see the chat.');
    }
    try { if(btn){ btn.disabled=false; btn.textContent='Clear cart'; } } catch(e){}
    say(msg);
  };
  document.addEventListener('click', function(ev){
    var el = ev.target && ev.target.closest ? ev.target.closest('button, a, [role="button"]') : null;
    if(!el) return;
    var t=(el.textContent||'').trim().toLowerCase();
    if(t==='clear' || t==='clear cart' || t==='clear all' || t==='empty cart'){
      ev.preventDefault();
      ev.stopImmediatePropagation();
      window.clearCartDirect(el);
    }
  }, true);
})();
</script>
`;
const j=s.lastIndexOf('</body>');
s=s.slice(0,j)+JS+s.slice(j);
fs.writeFileSync(html,s);
console.log('patched '+html+': Clear now deletes on the server, then redraws the cart from the server');
