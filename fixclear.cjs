const fs=require('fs');
function fail(m){ console.log('FAILED: '+m); process.exit(1); }
const file='server/src/index.ts';
if(!fs.existsSync(file)) fail('server/src/index.ts not found - run this in the twiggy-genie folder');
let src=fs.readFileSync(file,'utf8');

// prisma models
const sp=['server/prisma/schema.prisma','prisma/schema.prisma'].find(p=>fs.existsSync(p));
if(!sp) fail('schema.prisma not found');
const sc=fs.readFileSync(sp,'utf8');
const models={};
for(const b of sc.split(/\nmodel\s+/).slice(1)){
  const name=b.split(/[\s{]/)[0].trim();
  const body=b.slice(b.indexOf('{'));
  models[name]=body;
}
const cartModel=Object.keys(models).find(n=>/cartitem/i.test(n)) || Object.keys(models).find(n=>/cart/i.test(n) && /quantity/i.test(models[n]));
if(!cartModel) fail('no cart item model in the schema');
const mb=models[cartModel];
const acc=cartModel.charAt(0).toLowerCase()+cartModel.slice(1);
const has=(re)=>re.test(mb);

let where=null;
if(has(/\buserId\s/)) where='{ userId: user.id }';
else if(has(/\buser_id\s/)) where='{ user_id: user.id }';
else {
  const rel=mb.match(/\b(cart|Cart)\s+[A-Z]/);
  const cartRel=rel?rel[1]:null;
  if(cartRel && models[cartRel]){
    const cb=models[cartRel];
    if(/\buserId\s/.test(cb)) where='{ '+cartRel.charAt(0).toLowerCase()+cartRel.slice(1)+': { userId: user.id } }';
    else if(/\buser_id\s/.test(cb)) where='{ '+cartRel.charAt(0).toLowerCase()+cartRel.slice(1)+': { user_id: user.id } }';
  }
}
console.log('--- '+cartModel+' model ---');
console.log(mb.split('\n').slice(0,14).map(l=>l.trim()).filter(Boolean).join('\n'));
if(!where){
  console.log('\n--- other models ---');
  Object.keys(models).filter(n=>/cart|user/i.test(n)).forEach(n=>{
    console.log('['+n+'] '+models[n].split('\n').slice(0,10).map(l=>l.trim()).filter(Boolean).join(' | '));
  });
  fail('could not work out how a cart item belongs to a user');
}

const line='    await (db as any).'+acc+'.deleteMany({ where: '+where+' });';
const broken=/await \(db as any\)\.[A-Za-z]+\.deleteMany\(\{ where: \{ null: user\.id \} \}\);/;
if(broken.test(src)){
  src=src.replace(broken,line);
} else if(src.indexOf(line)>=0){
  console.log('already fixed'); 
} else {
  const anyDelete=/await \(db as any\)\.[A-Za-z]+\.deleteMany\([^\n]*\);/;
  if(!anyDelete.test(src)) fail('could not find the clear route body to fix');
  src=src.replace(anyDelete,line);
}
fs.writeFileSync(file,src);
console.log('\nfixed the clear route in '+file);
console.log(line.trim());
console.log('\nmodel accessor: db.'+acc+'   where: '+where);
