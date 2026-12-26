const fs=require('fs'),path=require('path'),https=require('https');
const base = fs.existsSync('server/public/index.html') ? 'server' : (fs.existsSync('public/index.html') ? '.' : null);
if(!base){console.error('FAILED: run this inside the twiggy-genie folder or its server folder');process.exit(1);}
const imgDir=path.join(base,'public','img'), img=path.join(imgDir,'hero-spread.jpg'), html=path.join(base,'public','index.html');
const CSS=`
/*ui13*/
body{background:linear-gradient(160deg,#fff7ee 0%,#fbe4ce 38%,#f4c9a4 100%)!important}
.bgmesh,.blob{display:none!important}
#gate{padding:26px}
#gate .gate-card{border-radius:26px;border:1px solid rgba(255,255,255,.8);box-shadow:0 34px 90px rgba(74,32,6,.26);overflow:hidden;background:#fff}
#gate .gate-card .hero{color:#fff;background:#160a03;background-image:linear-gradient(100deg,rgba(8,3,0,.96) 0%,rgba(8,3,0,.9) 42%,rgba(8,3,0,.46) 66%,rgba(8,3,0,.05) 92%),url(/img/hero-spread.jpg);background-size:auto,cover;background-position:center,52% 40%;background-repeat:no-repeat;padding:30px 30px 26px}
#gate .gate-card .hero:before{display:none!important}
.hero h1{font-size:34px;line-height:1.04;margin:16px 0 12px;text-shadow:0 2px 22px rgba(0,0,0,.55);color:#fff}
.hero h1 span{color:inherit!important}
.hero p{font-size:13.5px;line-height:1.6;margin:0 0 14px;max-width:30ch;color:rgba(255,255,255,.96);text-shadow:0 1px 14px rgba(0,0,0,.6)}
.hero .points{list-style:none;padding:0;margin:0 0 15px;display:grid;gap:9px;font-size:12.5px;line-height:1.45;color:rgba(255,255,255,.96);max-width:32ch;text-shadow:0 1px 10px rgba(0,0,0,.55)}
.hero .points li{display:flex;gap:9px;align-items:flex-start}
.hero .points b{flex:0 0 17px;height:17px;border-radius:50%;background:rgba(255,255,255,.2);border:1px solid rgba(255,255,255,.6);color:#fff;font-size:10px;line-height:15px;text-align:center;margin-top:1px;font-weight:400}
.hero .dishes{display:flex;align-items:center;gap:0;margin:0 0 12px;padding:0;background:none;border:none;box-shadow:none;-webkit-backdrop-filter:none;backdrop-filter:none;max-width:94%}
.hero .dishes:after{content:"Biryani • Dosa • Kebab • Salad and more";margin-left:12px;font-size:11.5px;line-height:1.3;color:rgba(255,255,255,.9);text-shadow:0 1px 8px rgba(0,0,0,.6)}
.hero .dish{background:none;border:none;border-radius:0;padding:0;position:static;text-align:left}
.hero .dish:before{display:none!important}
.hero .dish img{width:34px;height:34px;border-radius:50%;object-fit:cover;display:block;margin:0 0 0 -11px;border:2px solid rgba(255,255,255,.82);box-shadow:0 6px 16px rgba(0,0,0,.45)}
.hero .dish:first-child img{margin-left:0}
.hero .dish span{display:none}
.hero .mock{font-size:12px;max-width:88%;background:rgba(255,255,255,.98);border:1px solid rgba(255,255,255,.9);box-shadow:0 18px 44px rgba(0,0,0,.3)}
.signin{background:linear-gradient(180deg,#fffdfb 0%,#fff 60%);padding:28px 32px 24px}
.signin h2{font-size:24px;letter-spacing:-.02em;color:#2c1a10}
.signin .sub{font-size:12.5px;line-height:1.55;color:#8d6b55;margin:0 0 14px}
.field{margin-bottom:11px}
.field label{display:block;font-size:9.8px;letter-spacing:.1em;text-transform:uppercase;color:#a17d64;font-weight:700;margin-bottom:5px}
.field input,.field select{height:42px;border-radius:12px;border:1px solid #eedfd0;background:#fdf9f5;color:#3b2416;font-size:13.5px;padding:0 13px;box-shadow:inset 0 1px 2px rgba(120,70,30,.06);transition:border-color .16s,box-shadow .16s,background .16s;width:100%}
.field input::placeholder{color:#c9ae9a}
.field input:focus,.field select:focus{outline:none;border-color:#f2701d;background:#fff;box-shadow:0 0 0 4px rgba(242,112,29,.14)}
.field select{appearance:none;-webkit-appearance:none;background-image:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'><path d='M1 1.5 6 6.5l5-5' fill='none' stroke='%23b07a52' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'/></svg>");background-repeat:no-repeat;background-position:right 13px center;padding-right:34px}
.grid2{gap:11px}
.btn{height:48px;border-radius:13px;font-size:14px;font-weight:700;letter-spacing:.01em;margin-top:7px;background:linear-gradient(180deg,#ff8a3d 0%,#ee5a12 100%);box-shadow:0 12px 26px rgba(238,90,18,.34),inset 0 1px 0 rgba(255,255,255,.4);color:#fff;border:none}
.btn:hover{transform:translateY(-1px);box-shadow:0 16px 32px rgba(238,90,18,.44),inset 0 1px 0 rgba(255,255,255,.4)}
.links{margin-top:13px;gap:18px}
.links button{font-size:13px;font-weight:600;color:#b8560f}
.fine{font-size:10.8px;line-height:1.5;color:#a98b76;margin-top:12px}

.hero .steps{margin-top:auto;display:grid;gap:9px;max-width:96%;padding:0;background:none;border:none;box-shadow:none;-webkit-backdrop-filter:none;backdrop-filter:none}
.hero .step{display:flex;align-items:baseline;gap:10px;font-size:12.5px;line-height:1.35;color:rgba(255,255,255,.96);text-shadow:0 1px 10px rgba(0,0,0,.6)}
.hero .step i{font-style:normal;font-size:11px;font-weight:600;color:rgba(255,255,255,.62);min-width:9px;text-align:left}
`;
const INNER=`
      <div class="logo"><span class="mark">T</span> Twiggy Genie</div>
      <h1>Food ordering that <span>never breaks your rules</span></h1>
      <p>Tell Genie what you feel like eating. It searches real menus, respects your diet and allergies, and only places the order after you say yes.</p>
      <ul class="points">
        <li><b>&#10003;</b>Diet and allergen checks enforced on the server, not by the model</li>
        <li><b>&#10003;</b>Delivery time from prep plus real travel distance</li>
        <li><b>&#10003;</b>Nothing above your budget or &#8377;2000 goes through without a second yes</li>
      </ul>
      <div class="dishes">
        <div class="dish"><img src="/img/food1.jpg" alt="Biryani" /><span>Biryani</span></div>
        <div class="dish"><img src="/img/food2.jpg" alt="Dosa" /><span>Dosa</span></div>
        <div class="dish"><img src="/img/food3.jpg" alt="Kebab" /><span>Kebab</span></div>
        <div class="dish"><img src="/img/food4.jpg" alt="Salad" /><span>Salad</span></div>
      </div>
      <div class="steps">
        <div class="step"><i>1</i><span>Tell Genie what you feel like</span></div>
        <div class="step"><i>2</i><span>It checks diet, allergens and budget</span></div>
        <div class="step"><i>3</i><span>You say yes, then it orders</span></div>
      </div>
    `;
function patch(){
  let s=fs.readFileSync(html,'utf8');
  s=s.replace(/\n\/\*(softhero2?|gridhero|hero[0-9]+)\*\/[\s\S]*?(?=<\/style>)/g,'\n');
  s=s.replace(/<div class="hero-art"[\s\S]*?<\/div>\s*(?=<div class="mock"|<div class="dishes"|<ul)/g,'');
  const start=s.indexOf('<div class="hero">');
  if(start<0)throw new Error('MISSING <div class="hero"> in '+html);
  const i=start+'<div class="hero">'.length;
  let depth=1,end=-1;const re=/<div\b|<\/div>/g;re.lastIndex=i;let m;
  while((m=re.exec(s))){depth+=m[0]==='</div>'?-1:1;if(depth===0){end=m.index;break;}}
  if(end<0)throw new Error('could not find the end of the hero block');
  s=s.slice(0,i)+INNER+s.slice(end);
  const k=s.lastIndexOf('</style>');s=s.slice(0,k)+CSS+s.slice(k);
  fs.writeFileSync(html,s);
  console.log('patched '+html+': three-step row under the dish icons');
}
function get(u){return new Promise((res,rej)=>{https.get(u,{agent:false,headers:{'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36','Accept':'image/avif,image/webp,image/jpeg,*/*'} },r=>{
  if(r.statusCode>=300&&r.statusCode<400&&r.headers.location)return get(new URL(r.headers.location,u).href).then(res,rej);
  if(r.statusCode!==200)return rej(new Error('HTTP '+r.statusCode));
  const c=[];r.on('data',d=>c.push(d));r.on('end',()=>res(Buffer.concat(c)));}).on('error',rej);});}
function fromDownloads(){
  const dl=path.join(process.env.USERPROFILE||process.env.HOME||'.','Downloads');
  if(!fs.existsSync(dl))return null;
  const hits=fs.readdirSync(dl).filter(f=>/^(hero-spread|1000131|a0c1d43c).*\.jpe?g$/i.test(f))
    .map(f=>({f,t:fs.statSync(path.join(dl,f)).mtimeMs})).sort((a,b)=>b.t-a.t);
  return hits.length?path.join(dl,hits[0].f):null;
}
(async()=>{
  if(!fs.existsSync(imgDir))fs.mkdirSync(imgDir,{recursive:true});
  if(!(fs.existsSync(img)&&fs.statSync(img).size>50000)){
    const local=fromDownloads();
    if(local){fs.copyFileSync(local,img);console.log('using '+local);}
    else{
      const URLS=['https://commons.wikimedia.org/wiki/Special:FilePath/Butter_chicken_curry,_chana_masala,_garlic_naan,_samosa_(24532684364).jpg?width=1400','https://upload.wikimedia.org/wikipedia/commons/4/48/Butter_chicken_curry%2C_chana_masala%2C_garlic_naan%2C_samosa_%2824532684364%29.jpg'];
      let ok=false;
      for(const u of URLS){try{const b=await get(u);if(b.length>50000){fs.writeFileSync(img,b);ok=true;break;}}catch(e){console.error('download failed: '+e.message);}}
      if(!ok){console.error('FAILED: save the photo I sent into your Downloads folder as hero-spread.jpg, then run node hero10.cjs again.');process.exit(1);}
    }
  }
  patch();
  process.exit(0);
})();
