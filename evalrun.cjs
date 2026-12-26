const fs=require('fs');
const BASE='http://127.0.0.1:3001';
const intents=JSON.parse(fs.readFileSync('data/intents.json','utf8'));
const a=+(process.argv[2]||1), b=+(process.argv[3]||intents.length);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function token(p){
  const r=await fetch(BASE+'/api/eval/token',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({diet:p.diet,allergens:p.allergens||[],city:p.city,budget:p.budget})});
  if(!r.ok) throw new Error('token '+r.status);
  return (await r.json()).token;
}
async function chat(tok,text){
  const r=await fetch(BASE+'/api/genie/chat',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+tok},body:JSON.stringify({messages:[{role:'user',content:text}]})});
  if(!r.ok) throw new Error('chat '+r.status);
  const raw=await r.text();const evs=[];
  for(const line of raw.split('\n')){
    if(!line.startsWith('data: '))continue;
    try{evs.push(JSON.parse(line.slice(6)));}catch(e){}
  }
  return evs;
}
(async()=>{
  const out=[];
  for(const it of intents.slice(a-1,b)){
    let line;
    try{
      const tok=await token(it.profile);
      const evs=await chat(tok,it.text);
      const tools=evs.filter(e=>e.type==='tool_call').map(e=>e.name+'('+JSON.stringify(e.args)+')');
      const text=evs.filter(e=>e.type==='text').map(e=>e.text).join(' ').replace(/\s+/g,' ').trim();
      const err=evs.filter(e=>e.type==='error').map(e=>e.message).join(' | ');
      const cr=await fetch(BASE+'/api/cart',{headers:{authorization:'Bearer '+tok}});
      const cart=await cr.json().catch(()=>null);
      line='#'+it.id+' ['+it.profile.diet+(it.profile.allergens.length?' no '+it.profile.allergens.join('/'):'')+', '+it.profile.city+'] '+it.text
        +'\n  expect: '+JSON.stringify(it.expect)
        +'\n  tools: '+(tools.join(' -> ')||'none')
        +'\n  say: '+text.slice(0,350)
        +'\n  cart: '+JSON.stringify(cart).slice(0,400)
        +(err?'\n  ERR: '+err:'');
    }catch(e){line='#'+it.id+' '+it.text+'\n  FAILED: '+e.message;}
    console.log(line);out.push(line);
    await sleep(6000);
  }
  fs.writeFileSync('eval-results.txt',out.join('\n\n'));
  console.log('\nSaved to eval-results.txt');
})();
