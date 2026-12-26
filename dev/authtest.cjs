const http=require('http');
const PORT=Number(process.env.PORT||3001);
function call(method,p,body){return new Promise(res=>{
 const d=body?JSON.stringify(body):null;
 const r=http.request({host:'127.0.0.1',port:PORT,path:p,method,timeout:6000,
  headers:d?{'content-type':'application/json','content-length':Buffer.byteLength(d)}:{}},x=>{
  let b='';x.on('data',c=>b+=c);x.on('end',()=>res({s:x.statusCode,b:b.slice(0,500)}));});
 r.on('error',e=>res({err:e.code||e.message}));r.on('timeout',()=>{r.destroy();res({err:'timeout'});});
 if(d)r.write(d);r.end();});}
const email='probe'+Date.now()+'@example.com', password='probe123456';
(async()=>{
 console.log('server on port '+PORT);
 const up=await call('GET','/api/health');
 console.log('health -> '+(up.s||up.err)+' '+(up.b||''));
 const body={email,password,address:'Probe 1, Hyderabad',diet:'veg',city:'hyderabad',allergens:[],budget:500};
 const s=await call('POST','/api/auth/signup',body);
 console.log('\nSIGNUP '+email+' -> '+(s.s||s.err));
 console.log('  '+(s.b||'').replace(/\s+/g,' '));
 const l=await call('POST','/api/auth/login',{email,password});
 console.log('\nLOGIN same credentials -> '+(l.s||l.err));
 console.log('  '+(l.b||'').replace(/\s+/g,' '));
 const w=await call('POST','/api/auth/login',{email,password:'definitelywrong'});
 console.log('\nLOGIN wrong password -> '+(w.s||w.err));
 console.log('  '+(w.b||'').replace(/\s+/g,' '));
 console.log('\nVERDICT: '+(l.s===200?'login works on the server - the form is the problem':'login is broken on the server - see the status above'));
 process.exit(0);
})();
