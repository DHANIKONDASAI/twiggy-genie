const fs=require('fs'),path=require('path'),http=require('http');
const base=fs.existsSync('server')?'server':'.';
function find(dir,out){for(const f of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,f.name);
 if(f.isDirectory()){if(!/node_modules|\.git|dist|build/.test(f.name))find(p,out);}
 else if(/\.(ts|js|tsx|jsx)$/.test(f.name)&&/auth|login|user/i.test(f.name))out.push(p);}return out;}
function readEnv(p){const o={};if(fs.existsSync(p))for(const l of fs.readFileSync(p,'utf8').split(/\r?\n/)){const m=l.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);if(m)o[m[1]]=m[2];}return o;}
const env=readEnv(path.join(base,'.env'));
const ports=[...new Set([env.PORT,process.env.PORT,3001,3000,8080].filter(Boolean).map(Number))];
function call(port,method,p,body){return new Promise(res=>{
 const data=body?JSON.stringify(body):null;
 const r=http.request({host:'127.0.0.1',port,path:p,method,timeout:4000,headers:data?{'Content-Type':'application/json','Content-Length':Buffer.byteLength(data)}:{}},x=>{
  let b='';x.on('data',d=>b+=d);x.on('end',()=>res({status:x.statusCode,body:b.slice(0,400)}));});
 r.on('error',e=>res({error:e.code||e.message}));r.on('timeout',()=>{r.destroy();res({error:'timeout'});});
 if(data)r.write(data);r.end();});}
(async()=>{
 console.log('== files that look like auth ==');
 const files=find(base,[]);
 files.forEach(f=>console.log('  '+f));
 const main=files.find(f=>/auth\.(ts|js)$/.test(f))||files[0];
 if(main){const src=fs.readFileSync(main,'utf8').split(/\r?\n/);
  const hits=src.map((l,i)=>[i+1,l]).filter(([i,l])=>/router\.(post|get)|app\.(post|get)|@(Post|Get)|login|register|signup|bcrypt|jwt\.sign/i.test(l)).slice(0,25);
  console.log('\n== key lines in '+main+' ('+src.length+' lines) ==');
  hits.forEach(([i,l])=>console.log('  '+i+': '+l.trim().slice(0,160)));}
 for(const port of ports){
  const health=await call(port,'GET','/api/health').catch(()=>({}));
  const root=await call(port,'GET','/');
  console.log('\n== port '+port+' ==');
  console.log('  GET /            -> '+(root.status||root.error));
  console.log('  GET /api/health  -> '+(health.status||health.error));
  if(root.error&&health.error)continue;
  for(const p of ['/api/auth/login','/api/login','/api/auth/signin']){
   const r=await call(port,'POST',p,{email:'probe@example.com',password:'wrongpass123'});
   console.log('  POST '+p+' -> '+(r.status||r.error)+' '+(r.body||'').replace(/\s+/g,' ').slice(0,180));}
 }
 console.log('\n== env keys present ==');
 console.log('  '+Object.keys(env).join(', ').replace(/SECRET|KEY|PASS/gi,k=>k+'(hidden)')||'  none');
 process.exit(0);
})();
