const fs=require('fs'),path=require('path'),https=require('https');
const base = fs.existsSync('server/public/index.html') ? 'server' : (fs.existsSync('public/index.html') ? '.' : null);
if(!base){console.error('FAILED: run this inside the twiggy-genie folder or its server folder');process.exit(1);}
const imgDir=path.join(base,'public','img'), img=path.join(imgDir,'hero-spread.jpg'), html=path.join(base,'public','index.html');
const URLS=['https://upload.wikimedia.org/wikipedia/commons/4/48/Butter_chicken_curry%2C_chana_masala%2C_garlic_naan%2C_samosa_%2824532684364%29.jpg'];
const CSS=`
/*hero8*/
#gate .gate-card .hero{color:#fff;background:#160a03;background-image:linear-gradient(100deg,rgba(10,4,1,.97) 0%,rgba(10,4,1,.93) 38%,rgba(10,4,1,.58) 62%,rgba(10,4,1,.06) 90%),url(/img/hero-spread.jpg);background-size:auto,cover;background-position:center,52% 40%;background-repeat:no-repeat;padding:30px 30px 26px}
#gate .gate-card .hero:before{display:none!important}
.hero h1{font-size:33px;margin:15px 0 10px}
.hero p{font-size:14px;line-height:1.55;margin:0 0 14px;max-width:30ch}
.hero .points{list-style:none;padding:0;margin:0 0 15px;display:grid;gap:9px;font-size:12.8px;line-height:1.45;color:rgba(255,255,255,.92);max-width:32ch}
.hero .points li{display:flex;gap:9px;align-items:flex-start}
.hero .points b{flex:0 0 17px;height:17px;border-radius:50%;background:rgba(255,150,60,.25);border:1px solid rgba(255,170,90,.6);color:#ffd6ad;font-size:10px;line-height:15px;text-align:center;margin-top:1px;font-weight:400}
.hero .dishes{display:grid;grid-template-columns:repeat(4,1fr);gap:9px;margin:0 0 13px;max-width:92%}
.hero .dish{background:rgba(26,13,5,.62);border:1px solid rgba(255,255,255,.24);border-radius:14px;padding:11px 4px 12px;text-align:center;-webkit-backdrop-filter:blur(7px);backdrop-filter:blur(7px)}
.hero .dish img{width:32px;height:32px;border-radius:50%;object-fit:cover;display:block;margin:0 auto 6px;border:1px solid rgba(255,255,255,.5)}
.hero .dish span{display:block;font-size:11.5px;font-weight:600;color:#fff;letter-spacing:.01em}
.hero .dish em{display:none!important}
.hero .mock{font-size:12px;max-width:88%}
`;
function get(u){return new Promise((res,rej)=>{https.get(u,{headers:{'User-Agent':'Mozilla/5.0 twiggy-genie'}},r=>{
  if(r.statusCode>=300&&r.statusCode<400&&r.headers.location)return get(new URL(r.headers.location,u).href).then(res,rej);
  if(r.statusCode!==200)return rej(new Error('HTTP '+r.statusCode));
  const c=[];r.on('data',d=>c.push(d));r.on('end',()=>res(Buffer.concat(c)));}).on('error',rej);});}
function patch(){let s=fs.readFileSync(html,'utf8');
  s=s.replace(/\n\/\*hero[0-9]\*\/[\s\S]*?(?=<\/style>)/g,'\n');
  const k=s.lastIndexOf('</style>');s=s.slice(0,k)+CSS+s.slice(k);
  fs.writeFileSync(html,s);
  console.log('patched '+html+': hero photo is the curry spread');}
(async()=>{
 if(!fs.existsSync(imgDir))fs.mkdirSync(imgDir,{recursive:true});
 if(fs.existsSync(img)&&fs.statSync(img).size>50000){patch();return;}
 for(const u of URLS){try{const b=await get(u);if(b.length>50000){fs.writeFileSync(img,b);patch();return;}}catch(e){console.error('download failed: '+e.message);}}
 console.error('FAILED: save the photo I sent as public/img/hero-spread.jpg and run node hero8.cjs again.');
 process.exit(1);
})();
