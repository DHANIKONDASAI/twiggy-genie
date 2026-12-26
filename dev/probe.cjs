const fs=require('fs'),path=require('path');
const out=[];
function walk(dir,depth){
  let ents=[]; try{ents=fs.readdirSync(dir,{withFileTypes:true});}catch(e){return;}
  for(const e of ents){
    if(['node_modules','.git','dist','build','.next','coverage'].includes(e.name))continue;
    const p=path.join(dir,e.name);
    if(e.isDirectory()){ if(depth<4) walk(p,depth+1); }
    else if(/\.(ts|js|mjs)$/.test(e.name)) out.push(p);
  }
}
walk('.',0);
const routes=new Set();
for(const f of out){
  let t=''; try{t=fs.readFileSync(f,'utf8');}catch(e){continue;}
  const re=/\b(?:app|router|server|api)\.(get|post|put|patch|delete|use)\s*\(\s*['"`]([^'"`]+)/g;
  let m;
  while((m=re.exec(t))){ routes.add(m[1].toUpperCase()+' '+m[2]+'   ('+f+')'); }
}
console.log('=== ROUTES FOUND ===');
const list=[...routes].sort();
if(!list.length) console.log('(none - maybe routes live in a different folder)');
list.forEach(r=>console.log(r));

(async()=>{
  const base=process.env.PROBE_BASE||'http://localhost:3001';
  const cands=[
    ['GET','/api/cart'],['GET','/api/cart/items'],['GET','/api/genie/cart'],
    ['POST','/api/cart/clear'],['POST','/api/cart/empty'],['DELETE','/api/cart'],
    ['POST','/api/order/preview'],['POST','/api/order/place'],['POST','/api/order/confirm'],['POST','/api/orders']
  ];
  console.log('\n=== LIVE PROBE '+base+' ===');
  for(const [m,p] of cands){
    try{
      const ctl=new AbortController(); const t=setTimeout(()=>ctl.abort(),2500);
      const r=await fetch(base+p,{method:m,headers:{'content-type':'application/json'},body:m==='GET'?undefined:'{}',signal:ctl.signal});
      clearTimeout(t);
      console.log(m+' '+p+' -> '+r.status);
    }catch(e){ console.log(m+' '+p+' -> '+(e.name==='AbortError'?'timeout':'no answer')); }
  }
  process.exit(0);
})();
