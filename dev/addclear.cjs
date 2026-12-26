const fs=require('fs'),path=require('path');
function fail(msg){ console.log('FAILED: '+msg); console.log('nothing was changed'); process.exit(1); }

// 1. locate the server entry that holds the cart routes
const candidates=['server/src/index.ts','src/index.ts','server/index.ts','index.ts'];
let file=null;
for(const c of candidates){ if(fs.existsSync(c)){ const t=fs.readFileSync(c,'utf8'); if(/\/api\/cart\/add/.test(t)){ file=c; break; } } }
if(!file){
  for(const f of ['server/src/index.js','src/index.js']){ if(fs.existsSync(f)&&/\/api\/cart\/add/.test(fs.readFileSync(f,'utf8'))){ file=f; break; } }
}
if(!file) fail('could not find the file that defines /api/cart/add');
let src=fs.readFileSync(file,'utf8');
if(/\/api\/cart\/clear/.test(src)){ console.log('clear route already exists in '+file+' - nothing to do'); process.exit(0); }

// 2. find the cart model in the prisma schema
let model=null,userField=null;
for(const sp of ['server/prisma/schema.prisma','prisma/schema.prisma']){
  if(!fs.existsSync(sp)) continue;
  const sc=fs.readFileSync(sp,'utf8');
  const blocks=sc.split(/\nmodel\s+/).slice(1);
  for(const b of blocks){
    const name=b.split(/\s|\{/)[0].trim();
    if(!/cart/i.test(name)) continue;
    const body=b.slice(b.indexOf('{'));
    if(!/quantity/i.test(body)) continue;
    model=name;
    userField=/user_id\s/.test(body)?'user_id':(/userId\s/.test(body)?'userId':null);
    break;
  }
  if(model) break;
}
if(!model) fail('could not find a cart model in prisma/schema.prisma');

// 3. pull the user-resolution preamble out of the add route so the new route authenticates the same way
const routeRe=/app\.(post|get)\(\s*['"]\/api\/cart\/add['"]/;
const m=routeRe.exec(src);
if(!m) fail('could not find the /api/cart/add route registration');
const start=m.index;
let i=src.indexOf('{',start);
if(i<0) fail('could not find the start of the add route body');
let depth=0,end=-1;
for(let k=i;k<src.length;k++){
  const ch=src[k];
  if(ch==='{')depth++;
  else if(ch==='}'){depth--; if(depth===0){ end=k; break; } }
}
if(end<0) fail('could not find the end of the add route body');
const block=src.slice(i,end+1);
const bodyIdx=block.search(/req\.body|dish_id\s*[,}]/);
if(bodyIdx<0) fail('could not find where the add route reads the request');
let preamble=block.slice(1,bodyIdx);
const hasTry=/\btry\s*\{/.test(preamble);
preamble=preamble.replace(/\s*$/,'');

const closer=hasTry?'\n    res.json({ ok: true });\n  } catch (error: any) {\n    res.status(500).json({ error: String(error && error.message ? error.message : error) });\n  }':'\n    res.json({ ok: true });';
const route=
'\n\napp.post(\'/api/cart/clear\', async (req: any, res: any) => {'+
preamble+
'\n    await (db as any).'+model+'.deleteMany({ where: { '+userField+': user.id } });'+closer+'\n});\n';

// 4. insert right after the add route
let insertAt=end+1;
while(insertAt<src.length && /[\s;)]/.test(src[insertAt])) insertAt++;
src=src.slice(0,insertAt)+route+src.slice(insertAt);

fs.writeFileSync(file+'.bak',fs.readFileSync(file));
fs.writeFileSync(file,src);
console.log('added POST /api/cart/clear to '+file);
console.log('model: '+model+'  user field: '+userField+'  reuses the add route\'s auth preamble: '+(hasTry?'yes':'no'));
console.log('backup: '+file+'.bak');
console.log('\n--- the new route ---');
console.log(route.trim());
