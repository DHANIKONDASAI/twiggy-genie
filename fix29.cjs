const fs=require('fs'),path=require('path'),https=require('https');
const base = fs.existsSync('server/public/index.html') ? 'server' : (fs.existsSync('public/index.html') ? '.' : null);
if(!base){console.error('FAILED: run this inside the twiggy-genie folder');process.exit(1);}
const out=[];const V=s=>out.push(s);
V('=== PRICES ===');
try{
 const raw=JSON.parse(fs.readFileSync('data/dishes.json','utf8'));
 const list=Array.isArray(raw)?raw:(raw.dishes||raw.data||Object.values(raw).find(v=>Array.isArray(v))||[]);
 V('dishes in data/dishes.json: '+list.length);
 const prices=list.map(d=>Number(d.price!=null?d.price:d.unit_price)).filter(n=>!isNaN(n)).sort((a,b)=>a-b);
 if(prices.length){
  const med=prices[Math.floor(prices.length/2)];
  V('price range: Rs '+prices[0]+' to Rs '+prices[prices.length-1]+', median Rs '+med);
 }
 const dosa=list.filter(d=>/dosa/i.test(String(d.name||''))).slice(0,5);
 if(dosa.length){ V('dosa dishes in the dataset:'); dosa.forEach(d=>V('  '+(d.name||'?')+' = Rs '+(d.price!=null?d.price:d.unit_price)+'  ['+(d.restaurant_name||d.restaurant_id||'')+']')); }
 else V('no dosa dish found in the dataset');
}catch(e){V('could not read data/dishes.json: '+e.message);}

const imgDir=path.join(base,'public','img','dishes');
const UA={'User-Agent':'TwiggyGenieDemo/1.0 (student project)'};
function get(u,depth){return new Promise((res,rej)=>{https.get(u,{agent:false,headers:UA},r=>{
 if(r.statusCode>=300&&r.statusCode<400&&r.headers.location&&(depth||0)<4){r.resume();return get(new URL(r.headers.location,u).href,(depth||0)+1).then(res,rej);}
 if(r.statusCode!==200){r.resume();return rej(new Error('HTTP '+r.statusCode));}
 const c=[];r.on('data',d=>c.push(d));r.on('end',()=>res(Buffer.concat(c)));}).on('error',rej);});}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const TITLES=[['biryani','Hyderabadi_biryani'],['dosa','Masala_dosa'],['idli','Idli'],['tikka','Chicken_tikka'],['noodles','Hakka_noodles']];
(async()=>{
 V('');
 V('=== PHOTOS (wikipedia) ===');
 for(const [slug,title] of TITLES){
  const dest=path.join(imgDir,slug+'.jpg');
  if(fs.existsSync(dest)&&fs.statSync(dest).size>25000){V('  '+slug+' already there');continue;}
  try{
   const j=JSON.parse((await get('https://en.wikipedia.org/api/rest_v1/page/summary/'+title)).toString('utf8'));
   let u=(j.originalimage&&j.originalimage.source)||(j.thumbnail&&j.thumbnail.source)||null;
   if(!u){V('  '+slug+' no picture on that page');continue;}
   let b=null;
   const big=u.replace(/\/(\d+)px-/, '/900px-');
   for(const cand of [big,u]){
    try{const d=await get(cand); if(d.length>25000){b=d;break;}}catch(e){}
   }
   if(b){fs.writeFileSync(dest,b);V('  '+slug+' ok ('+Math.round(b.length/1024)+'kb)');}
   else V('  '+slug+' download failed');
  }catch(e){V('  '+slug+' failed: '+e.message);}
  await sleep(2000);
 }
 V('=== END ===');
 console.log('\n'+out.join('\n'));
 process.exit(0);
})();
