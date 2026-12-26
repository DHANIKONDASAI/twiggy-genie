const fs=require('fs');
function fail(m){ console.log('FAILED: '+m); process.exit(1); }
const file='server/src/index.ts';
if(!fs.existsSync(file)) fail('server/src/index.ts not found - run in the twiggy-genie folder');
let src=fs.readFileSync(file,'utf8');
const sp=['server/prisma/schema.prisma','prisma/schema.prisma'].find(p=>fs.existsSync(p));
if(!sp) fail('schema.prisma not found');
const sc=fs.readFileSync(sp,'utf8');
const models={};
for(const b of sc.split(/\nmodel\s+/).slice(1)){
  const name=b.split(/[\s{]/)[0].trim();
  models[name]={body:b.slice(b.indexOf('{'))};
}
const findModel=(re)=>Object.keys(models).find(n=>re.test(n));
const cartItem=findModel(/^cartitem$/i)||findModel(/cart/i);
if(!cartItem) fail('no cart item model');
const ib=models[cartItem].body;
const acc=cartItem.charAt(0).toLowerCase()+cartItem.slice(1);
let where=null;
if(/\buserId\s+String/.test(ib)) where='{ userId: user.id }';
else if(/\buser_id\s+String/.test(ib)) where='{ user_id: user.id }';
else {
  const relLine=ib.split('\n').find(l=>/@relation\(fields:\s*\[(cart\w*)\]/i.test(l));
  const relModel=relLine?(relLine.trim().split(/\s+/)[1]):null;
  const cartModel=relModel&&models[relModel]?relModel:findModel(/^cart$/i);
  if(cartModel){
    const cb=models[cartModel].body;
    const field=/\buserId\s+String/.test(cb)?'userId':(/\buser_id\s+String/.test(cb)?'user_id':null);
    if(field) where='{ '+cartModel.charAt(0).toLowerCase()+cartModel.slice(1)+': { '+field+': user.id } }';
  }
}
if(!where) fail('could not work out how a cart item belongs to a user');

const line='    await (db as any).'+acc+'.deleteMany({ where: '+where+' });';
const broken=/await \(db as any\)\.[A-Za-z]+\.deleteMany\(\{ where: \{ null: user\.id \} \}\);/;
if(broken.test(src)) src=src.replace(broken,line);
else if(src.indexOf(line)>=0) console.log('already fixed');
else {
  const anyDelete=/await \(db as any\)\.[A-Za-z]+\.deleteMany\([^\n]*\);/;
  if(!anyDelete.test(src)) fail('could not find the clear route body');
  src=src.replace(anyDelete,line);
}
fs.writeFileSync(file,src);
const i=src.indexOf("app.post('/api/cart/clear'");
console.log('--- the clear route now reads ---');
console.log(src.slice(i,src.indexOf('});',i)+3));
console.log('\nmodel accessor: db.'+acc);
