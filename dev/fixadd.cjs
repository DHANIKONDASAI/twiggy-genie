const fs=require('fs');
function fail(m){ console.log('FAILED: '+m); process.exit(1); }
const file='server/src/index.ts';
if(!fs.existsSync(file)) fail('server/src/index.ts not found - run in the twiggy-genie folder');
const src=fs.readFileSync(file,'utf8');
const lines=src.split('\n');
const at=lines.findIndex(l=>/app\.(post|put)\(\s*['"]\/api\/cart\/add['"]/.test(l));
if(at<0) fail('could not find the /api/cart/add route');
let end=lines.length;
for(let i=at+1;i<lines.length;i++){ if(/^app\.(get|post|put|patch|delete|use)\(/.test(lines[i])){ end=i; break; } }
const oldRoute=lines.slice(at,end).join('\n');
console.log('--- the add route as it is now ---');
console.log(oldRoute.slice(0,1200));
console.log('--- end of the old route ---\n');

// reuse the same user resolution the route already had
const preamble=[];
for(let i=at+1;i<end;i++){
  if(/req\.body|dish_id\s*[,}]/.test(lines[i])) break;
  preamble.push(lines[i]);
}
if(!preamble.length) fail('could not read the route preamble');
const hasTry=preamble.some(l=>/\btry\s*\{/.test(l));

const body=[];
body.push("app.post('/api/cart/add', async (req: any, res: any) => {");
if(hasTry){
  body.push(...preamble);
  body.push("    const b = req.body || {};");
  body.push("    const dishId = b.dish_id || b.dishId || b.dish;");
  body.push("    const qty = Number(b.quantity || b.qty || 1) || 1;");
  body.push("    if (!dishId) return res.status(400).json({ error: 'dish_id is required' });");
  body.push("    const result = await commerce.addToCart(user, dishId, qty);");
  body.push("    res.json(result);");
  body.push("  } catch (error: any) {");
  body.push("    res.status(500).json({ error: String(error && error.message ? error.message : error) });");
  body.push("  }");
} else {
  body.push("  try {");
  body.push(...preamble.map(l=>'  '+l));
  body.push("    const b = req.body || {};");
  body.push("    const dishId = b.dish_id || b.dishId || b.dish;");
  body.push("    const qty = Number(b.quantity || b.qty || 1) || 1;");
  body.push("    if (!dishId) return res.status(400).json({ error: 'dish_id is required' });");
  body.push("    const result = await commerce.addToCart(user, dishId, qty);");
  body.push("    res.json(result);");
  body.push("  } catch (error: any) {");
  body.push("    res.status(500).json({ error: String(error && error.message ? error.message : error) });");
  body.push("  }");
}
body.push("});");
body.push('');

const next=[...lines.slice(0,at),...body,...lines.slice(end)];
fs.writeFileSync(file+'.bak2',src);
fs.writeFileSync(file,next.join('\n'));
console.log('--- the add route now ---');
console.log(body.join('\n'));
console.log('\nbackup saved as '+file+'.bak2');
