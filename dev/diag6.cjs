const bases=['http://localhost:3001','http://127.0.0.1:3001','http://[::1]:3001'];
async function call(base,method,path,body,token,ms){
  const t0=Date.now();
  const ctl=new AbortController();
  const timer=setTimeout(()=>ctl.abort(), ms||15000);
  try{
    const r=await fetch(base+path,{method,headers:{'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{})},body:body?JSON.stringify(body):undefined,signal:ctl.signal});
    clearTimeout(timer);
    const text=await r.text();
    return {status:r.status, text:text.slice(0,400), ms:Date.now()-t0};
  }catch(e){
    clearTimeout(timer);
    return {status:0, text:(e.name==='AbortError'?'TIMED OUT':String(e.message)), ms:Date.now()-t0};
  }
}
(async()=>{
  let base=null;
  for(const b of bases){
    const r=await call(b,'GET','/api/cart',null,null,3000);
    console.log(b+' -> '+(r.status?('HTTP '+r.status+' in '+r.ms+'ms'):r.text));
    if(r.status && !base) base=b;
  }
  if(!base){ console.log('\nNO SERVER ANSWERING on 3001. Start it with: npm --prefix server run dev'); process.exit(0); }
  console.log('\nusing '+base);
  const email='probe'+Date.now()+'@example.com';
  let token=null;
  for(const p of ['/api/auth/signup','/api/auth/register','/api/auth/login']){
    const body=p.endsWith('login')?{email,password:'probe12345'}:{email,password:'probe12345',name:'Probe'};
    const r=await call(base,'POST',p,body,null,20000);
    console.log(p+' -> '+(r.status?('HTTP '+r.status+' in '+r.ms+'ms '+r.text):r.text));
    if(r.status>=200&&r.status<300){ try{ const j=JSON.parse(r.text); token=j.token||j.accessToken||null; }catch(e){} }
    if(token) break;
  }
  if(!token){ console.log('could not get a token, stopping'); process.exit(0); }
  const a=await call(base,'POST','/api/cart/add',{dish_id:'D0827',quantity:1},token,25000);
  console.log('POST /api/cart/add -> '+(a.status?('HTTP '+a.status+' in '+a.ms+'ms '+a.text):a.text));
  const c=await call(base,'GET','/api/cart',null,token,10000);
  console.log('GET /api/cart after -> '+(c.status?('HTTP '+c.status+' in '+c.ms+'ms '+c.text):c.text));
  process.exit(0);
})();
