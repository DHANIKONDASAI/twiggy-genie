const fs=require('fs'),path=require('path'),https=require('https');
const base = fs.existsSync('server/public/index.html') ? 'server' : (fs.existsSync('public/index.html') ? '.' : null);
if(!base){console.error('FAILED: run this inside the twiggy-genie folder');process.exit(1);}
const out=[];const V=s=>out.push(s);
function walk(d,depth,acc){ if(depth>4)return acc; let l=[]; try{l=fs.readdirSync(d,{withFileTypes:true});}catch(e){return acc;}
 for(const e of l){ if(e.name==='node_modules'||e.name==='.git'||e.name==='dist')continue; const p=path.join(d,e.name);
  if(e.isDirectory())walk(p,depth+1,acc); else if(/\.(json|csv|ts)$/i.test(e.name)&&fs.statSync(p).size>20000)acc.push(p);} return acc;}
const files=walk('.',0,[]);
V('=== PRICES ===');
V('big data files:');
files.slice(0,12).forEach(f=>V('  '+f+' '+(fs.statSync(f).size/1024).toFixed(0)+'kb'));
let shown=0;
for(const f of files){
 if(shown>=4)break;
 if(!/\.json$/i.test(f))continue;
 let txt='';try{txt=fs.readFileSync(f,'utf8');}catch(e){continue;}
 if(txt.indexOf('dosa')<0)continue;
 const re=/"name"\s*:\s*"([^"]*[Dd]osa[^"]*)"[^}]*?"price"\s*:\s*(\d+)/g;
 let m;const seen=[];
 while((m=re.exec(txt))&&seen.length<4)seen.push(m[1]+' = Rs '+m[2]);
 if(seen.length){ V('  in '+f+':'); seen.forEach(s=>V('    '+s)); shown++; }
}
if(!shown)V('  no dosa price found in the JSON files');

const imgDir=path.join(base,'public','img','dishes');
const UA={'User-Agent':'TwiggyGenieDemo/1.0 (student project)'};
function get(u,depth){return new Promise((res,rej)=>{https.get(u,{agent:false,headers:UA},r=>{
 if(r.statusCode>=300&&r.statusCode<400&&r.headers.location&&(depth||0)<4){r.resume();return get(new URL(r.headers.location,u).href,(depth||0)+1).then(res,rej);}
 if(r.statusCode!==200){r.resume();return rej(new Error('HTTP '+r.statusCode));}
 const c=[];r.on('data',d=>c.push(d));r.on('end',()=>res(Buffer.concat(c)));}).on('error',rej);});}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const RETRY=[['biryani','hyderabadi biryani'],['dosa','masala dosa'],['idli','idli'],['tikka','chicken tikka'],['dal','dal makhani'],['noodles','hakka noodles']];
(async()=>{
 V('');
 V('=== PHOTOS ===');
 for(const [slug,q] of RETRY){
  const dest=path.join(imgDir,slug+'.jpg');
  if(fs.existsSync(dest)&&fs.statSync(dest).size>25000){V('  '+slug+' already there');continue;}
  try{
   const u='https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch='+encodeURIComponent('filetype:bitmap '+q)+'&gsrlimit=5&gsrnamespace=6&prop=imageinfo&iiprop=url&iiurlwidth=960&format=json';
   const j=JSON.parse((await get(u)).toString('utf8'));
   const pages=(j.query&&j.query.pages)||{};
   const cands=Object.keys(pages).map(k=>{const ii=pages[k].imageinfo&&pages[k].imageinfo[0];return ii?(ii.thumburl||ii.url):null;}).filter(Boolean).map(x=>x.split('?')[0]);
   let saved=false;
   for(const c of cands.slice(0,3)){
    try{const b=await get(c); if(b.length>25000){fs.writeFileSync(dest,b);V('  '+slug+' ok ('+Math.round(b.length/1024)+'kb)');saved=true;break;}}catch(e){}
    await sleep(1500);
   }
   if(!saved)V('  '+slug+' skipped');
  }catch(e){V('  '+slug+' failed: '+e.message);}
  await sleep(2500);
 }
 V('=== END ===');
 console.log('\n'+out.join('\n'));
 process.exit(0);
})();
