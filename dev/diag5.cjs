const base='http://127.0.0.1:3001';
async function call(method, path, body, token, ms){
  const t0=Date.now();
  const ctl=new AbortController();
  const timer=setTimeout(()=>ctl.abort(), ms||15000);
  try{
    const r=await fetch(base+path,{method,headers:{'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{})},body:body?JSON.stringify(body):undefined,signal:ctl.signal});
    clearTimeout(timer);
    const text=await r.text();
    return {status:r.status, text:text.slice(0,300), ms:Date.now()-t0};
  }catch(e){
    clearTimeout(timer);
    return {status:0, text:(e.name==='AbortError'?'TIMED OUT after '+(ms||15000)+'ms':String(e.message)), ms:Date.now()-t0};
  }
}
(async()=>{
  const email='probe'+Date.now()+'@example.com';
  let token=null;
  for(const p of ['/api/auth/signup','/api/auth/register']){
    const r=await call('POST',p,{email,password:'probe12345',name:'Probe'});
    console.log(p+' -> '+r.status+' ('+r.ms+'ms) '+r.text);
    if(r.status>=200&&r.status<300){
      try{ const j=JSON.parse(r.text); token=j.token||j.accessToken||(j.user&&j.user.token)||j.session||null; }catch(e){}
      if(token) break;
    }
  }
  if(!token){
    const r=await call('POST','/api/auth/login',{email,password:'probe12345'});
    console.log('/api/auth/login -> '+r.status+' ('+r.ms+'ms) '+r.text);
    try{ const j=JSON.parse(r.text); token=j.token||j.accessToken||null; }catch(e){}
  }
  console.log('token: '+(token?'got one':'NONE'));
  if(!token) return process.exit(0);
  const c1=await call('GET','/api/cart',null,token);
  console.log('GET /api/cart -> '+c1.status+' ('+c1.ms+'ms) '+c1.text);
  const a=await call('POST','/api/cart/add',{dish_id:'D0827',quantity:1},token,20000);
  console.log('POST /api/cart/add -> '+a.status+' ('+a.ms+'ms) '+a.text);
  const c2=await call('GET','/api/cart',null,token);
  console.log('GET /api/cart again -> '+c2.status+' ('+c2.ms+'ms) '+c2.text);
  process.exit(0);
})();
