const fs=require('fs');
function fail(m){ console.log('FAILED: '+m); process.exit(1); }
const file='server/src/index.ts';
if(!fs.existsSync(file)) fail('server/src/index.ts not found - run in the twiggy-genie folder');
if(!fs.existsSync(file+'.bak')) fail('no index.ts.bak backup found');

// 1. restore the original file
const original=fs.readFileSync(file+'.bak','utf8');
if(!/\/api\/cart\/add/.test(original)) fail('the backup does not look like your server file');
let src=original;

// 2. work out the where clause from the prisma schema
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
const acc=cartItem.charAt(0).toLowerCase()+cartItem.slice(1);
let where=null;
const ib=models[cartItem].body;
if(/\buserId\s+String/.test(ib)) where='{ userId: user.id }';
else {
  const relLine=ib.split('\n').find(l=>/@relation\(fields:\s*\[cart\w*\]/i.test(l));
  const relModel=relLine?relLine.trim().split(/\s+/)[1]:null;
  const cartModel=relModel&&models[relModel]?relModel:findModel(/^cart$/i);
  if(cartModel){
    const cb=models[cartModel].body;
    const field=/\buserId\s+String/.test(cb)?'userId':(/\buser_id\s+String/.test(cb)?'user_id':null);
    if(field) where='{ '+cartModel.charAt(0).toLowerCase()+cartModel.slice(1)+': { '+field+': user.id } }';
  }
}
if(!where) fail('could not work out how a cart item belongs to a user');

// 3. take the user-resolution lines straight out of the add route (line based, no brace counting)
const lines=src.split('\n');
const addAt=lines.findIndex(l=>/app\.post\(\s*['"]\/api\/cart\/add['"]/.test(l));
if(addAt<0) fail('could not find the /api/cart/add route');
const preamble=[];
for(let i=addAt+1;i<lines.length;i++){
  if(/req\.body|dish_id\s*[,}]/.test(lines[i])) break;
  preamble.push(lines[i]);
}
if(!preamble.length) fail('could not read the add route preamble');
const hasTry=preamble.some(l=>/\btry\s*\{/.test(l));
const body=[
  "app.post('/api/cart/clear', async (req: any, res: any) => {",
  ...preamble,
  '    await (db as any).'+acc+'.deleteMany({ where: '+where+' });',
  '    res.json({ ok: true });',
];
if(hasTry){
  body.push('  } catch (error: any) {');
  body.push('    res.status(500).json({ error: String(error && error.message ? error.message : error) });');
  body.push('  }');
}
body.push('});');
const route=body.join('\n')+'\n\n';

// 4. put it just before the server starts listening
let at=src.indexOf('app.listen(');
if(at<0) at=src.indexOf('app.use(\'/api/genie\'');
if(at<0) fail('could not find a safe place to put the route');
src=src.slice(0,at)+route+src.slice(at);

fs.writeFileSync(file,src);
console.log('restored '+file+' from the backup and added the clear route just before the server starts');
console.log('model accessor: db.'+acc+'   where: '+where);
console.log('\n--- the route ---');
console.log(route.trim());
