const fs=require('fs'),https=require('https'),path=require('path');
const base = fs.existsSync('server/public/index.html') ? 'server' : (fs.existsSync('public/index.html') ? '.' : null);
if(!base){console.error('FAILED: run this from the twiggy-genie folder or from its server folder');process.exit(1);}
const pub=path.join(base,'public'), dir=path.join(pub,'img'), html=path.join(pub,'index.html');
console.log('using '+path.resolve(base)+' (found public/index.html there)');
fs.mkdirSync(dir,{recursive:true});
const U=['https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5a/%22Hyderabadi_Dum_Biryani%22.jpg/960px-%22Hyderabadi_Dum_Biryani%22.jpg','https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a4/Masala_Dosa_and_Vada.jpg/960px-Masala_Dosa_and_Vada.jpg','https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e0/Chicken_Tikka_Kebab.jpg/960px-Chicken_Tikka_Kebab.jpg','https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b7/Plant-fruit-bowl-dish-food-salad-1200225-pxhere.jpg/960px-Plant-fruit-bowl-dish-food-salad-1200225-pxhere.jpg'];
const get=(u,f)=>new Promise((ok,no)=>{https.get(u,{headers:{'User-Agent':'twiggy-genie-setup/1.0 (local dev)'}},r=>{if(r.statusCode>299&&r.statusCode<400&&r.headers.location){r.resume();return get(r.headers.location,f).then(ok,no);}if(r.statusCode!==200){r.resume();return no(new Error('HTTP '+r.statusCode+' for '+u));}const w=fs.createWriteStream(f);r.pipe(w);w.on('finish',()=>ok(fs.statSync(f).size));w.on('error',no);}).on('error',no);});
function patch(){
 let s=fs.readFileSync(html,'utf8');
 s=s.replace(/\n\/\*softhero2?\*\/[\s\S]*?(?=<\/style>)/g,'\n');
 const i=s.indexOf('.hero{');if(i<0)throw new Error('MISSING .hero in '+html);const j=s.indexOf('}',i);
 let b=s.slice(i,j);b=b.replace(/\s*background-(image|size|position|repeat)\s*:[^;}]*;?/g,'').replace(/\s+$/,'');
 s=s.slice(0,i)+b+';background:#231007'+s.slice(j);
 if(s.indexOf('class="hero-art"')<0){s=s.replace('<div class="hero">','<div class="hero"><div class="hero-art" aria-hidden="true"><span></span><span></span><span></span><span></span></div>',1);}
 const css=`\n/*softhero*/\n.hero-art{position:absolute;inset:-12%;z-index:0;pointer-events:none;filter:blur(6px) saturate(1.1) brightness(1)}\n.hero-art span{position:absolute;display:block;background-size:cover;background-position:center;background-repeat:no-repeat;-webkit-mask-image:radial-gradient(closest-side,#000 38%,rgba(0,0,0,.55) 62%,transparent 100%);mask-image:radial-gradient(closest-side,#000 38%,rgba(0,0,0,.55) 62%,transparent 100%)}\n.hero-art span:nth-child(1){left:-16%;top:-18%;width:82%;height:92%;background-image:url(/img/food1.jpg)}\n.hero-art span:nth-child(2){right:-18%;top:-20%;width:80%;height:88%;background-image:url(/img/food2.jpg)}\n.hero-art span:nth-child(3){left:-20%;bottom:-22%;width:84%;height:90%;background-image:url(/img/food3.jpg)}\n.hero-art span:nth-child(4){right:-16%;bottom:-18%;width:86%;height:92%;background-image:url(/img/food4.jpg)}\n.hero::after{content:'';position:absolute;inset:0;z-index:0;pointer-events:none;background:radial-gradient(72% 58% at 0% 0%,rgba(10,3,0,.62),rgba(10,3,0,0) 72%),linear-gradient(160deg,rgba(18,6,1,.74),rgba(12,4,0,.62)),radial-gradient(110% 80% at 88% 92%,rgba(255,140,50,.16),transparent 62%)}\n.hero>*{position:relative;z-index:1}\n.hero>.hero-art{position:absolute;inset:-12%;z-index:0}\n`;
 const k=s.lastIndexOf('</style>');if(k<0)throw new Error('MISSING </style> in '+html);
 s=s.slice(0,k)+css+s.slice(k);fs.writeFileSync(html,s);
 console.log('patched '+html+' (hero-art div: '+(s.indexOf('class="hero-art"')>-1?'yes':'no')+')');
}
(async()=>{
 for(let n=0;n<4;n++){const f=path.join(dir,'food'+(n+1)+'.jpg');
  if(fs.existsSync(f)&&fs.statSync(f).size>40000){console.log('have '+f+' ('+fs.statSync(f).size+' bytes)');continue;}
  const sz=await get(U[n],f);console.log('downloaded '+f+' ('+sz+' bytes)');}
 patch();
 console.log('DONE - hard refresh the page with Ctrl+Shift+R');
})().catch(e=>{console.error('FAILED: '+e.message);process.exit(1);});
