const fs=require('fs'),path=require('path');
const files=[];
(function walk(dir,depth){
  let ents=[]; try{ents=fs.readdirSync(dir,{withFileTypes:true});}catch(e){return;}
  for(const e of ents){
    if(['node_modules','.git','dist','build','.next','coverage'].includes(e.name))continue;
    const p=path.join(dir,e.name);
    if(e.isDirectory()){ if(depth<4) walk(p,depth+1); }
    else if(/\.(ts|js|mjs)$/.test(e.name)) files.push(p);
  }
})('.',0);
const keep=/cart|order|checkout|genie|dish|menu/i;
const routes=new Set();
for(const f of files){
  let t=''; try{t=fs.readFileSync(f,'utf8');}catch(e){continue;}
  const re=/\b(?:app|router|server|api)\.(get|post|put|patch|delete|use)\s*\(\s*['"`]([^'"`]+)/g;
  let m;
  while((m=re.exec(t))){ if(keep.test(m[2])) routes.add(m[1].toUpperCase().padEnd(6)+m[2]); }
}
const list=[...routes].sort();
fs.writeFileSync('probe-out.txt', list.join('\n')+'\n');
(async()=>{
  for(const p of ['/api/cart','/api/order']){
    let s='no answer';
    try{
      const ctl=new AbortController(); const t=setTimeout(()=>ctl.abort(),2000);
      const r=await fetch('http://127.0.0.1:3001'+p,{signal:ctl.signal}); clearTimeout(t);
      s='HTTP '+r.status;
    }catch(e){}
    console.log('check 127.0.0.1:3001'+p+' -> '+s);
  }
  console.log('--- ROUTES IN YOUR PROJECT ---');
  if(!list.length) console.log('none matched cart/order/genie/dish');
  list.slice(0,22).forEach(r=>console.log(r));
  if(list.length>22) console.log('(+'+(list.length-22)+' more in probe-out.txt)');
})();
