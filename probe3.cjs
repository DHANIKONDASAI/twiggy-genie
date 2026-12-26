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
const hits=[];
for(const f of files){
  let t=''; try{t=fs.readFileSync(f,'utf8');}catch(e){continue;}
  if(/['"`]\/cart/.test(t) || /cart\/add/.test(t)) hits.push({f,t});
}
console.log('--- CART FILES ---');
hits.forEach(h=>console.log(h.f));
const pick=[];
for(const h of hits){
  const lines=h.t.split('\n');
  lines.forEach((ln,i)=>{
    if(/router\.|prisma\.|quantity|deleteMany|delete\(|upsert|create\(|update\(|userId|import |require\(/.test(ln)){
      pick.push(h.f+':'+(i+1)+': '+ln.trim().slice(0,110));
    }
  });
}
console.log('--- CART CODE (first 26 lines) ---');
pick.slice(0,26).forEach(l=>console.log(l));
if(pick.length>26) console.log('(+'+(pick.length-26)+' more)');
