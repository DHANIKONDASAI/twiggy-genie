const fs=require('fs'),path=require('path'),https=require('https');
const base = fs.existsSync('server/public/index.html') ? 'server' : (fs.existsSync('public/index.html') ? '.' : null);
if(!base){console.error('FAILED: run this inside the twiggy-genie folder or its server folder');process.exit(1);}
const html=path.join(base,'public','index.html');
const imgDir=path.join(base,'public','img','dishes');
const UA={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36','Accept':'image/avif,image/webp,image/jpeg,*/*'};
const IMAGES=[
 {slug:'salad1',fb:'/img/food4.jpg',url:'https://upload.wikimedia.org/wikipedia/commons/5/5f/Greek_Salad_Choriatiki.jpg'},
 {slug:'salad3',fb:'/img/food4.jpg',url:'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/62/Vegetable_Salad_Cuisine.jpg/960px-Vegetable_Salad_Cuisine.jpg'},
];
function get(u){return new Promise((res,rej)=>{https.get(u,{agent:false,headers:UA},r=>{
 if(r.statusCode>=300&&r.statusCode<400&&r.headers.location)return get(new URL(r.headers.location,u).href).then(res,rej);
 if(r.statusCode!==200)return rej(new Error('HTTP '+r.statusCode));
 const c=[];r.on('data',d=>c.push(d));r.on('end',()=>res(Buffer.concat(c)));}).on('error',rej);});}
async function ensure(){
 if(!fs.existsSync(imgDir))fs.mkdirSync(imgDir,{recursive:true});
 for(const img of IMAGES){
  const dest=path.join(imgDir,img.slug+'.jpg');
  if(fs.existsSync(dest)&&fs.statSync(dest).size>20000){img.path='/img/dishes/'+img.slug+'.jpg';continue;}
  try{const b=await get(img.url);
   if(b.length>20000){fs.writeFileSync(dest,b);img.path='/img/dishes/'+img.slug+'.jpg';console.log('  photo '+img.slug+' ok');}
   else{img.path=img.fb;console.log('  photo '+img.slug+' too small, using the old one');}
  }catch(e){img.path=img.fb;console.log('  photo '+img.slug+' failed ('+e.message+'), using the old one');}
 }
}
function patch(){
 let s=fs.readFileSync(html,'utf8');
 if(s.indexOf('/*ui6-salad*/')>=0){console.log('already patched - nothing to do');return;}
 const P=n=>IMAGES.find(i=>i.slug===n).path;
 const platter=fs.existsSync(path.join(imgDir,'sal2.jpg'))?'/img/dishes/sal2.jpg':'/img/food4.jpg';
 const line="  [/salad|bowl|quinoa|raita|sprout|slaw/i, ['"+P('salad1')+"','"+platter+"','"+P('salad3')+"']],";
 const re=/\n  \[\/salad[^\n]*\],/;
 if(!re.test(s)){console.error('FAILED: could not find the salad photo line, nothing changed');process.exit(1);}
 s=s.replace(re,'\n'+line);
 const oldHay="  const hay = [dish.name, dish.restaurant].join(' ');";
 if(s.indexOf(oldHay)>=0) s=s.replace(oldHay,"  const hay = String(dish.name || '');");
 const CSS=`
/*ui6-salad*/
.dc-photo img{object-position:center 55%}
`;
 const k=s.lastIndexOf('</style>');
 s=s.slice(0,k)+CSS+s.slice(k);
 fs.writeFileSync(html,s);
 console.log('patched '+html+': real salad photos, and photos now match the dish name only');
}
(async()=>{ await ensure(); patch(); process.exit(0); })();
