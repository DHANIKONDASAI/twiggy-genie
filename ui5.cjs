const fs=require('fs'),path=require('path'),https=require('https');
const base = fs.existsSync('server/public/index.html') ? 'server' : (fs.existsSync('public/index.html') ? '.' : null);
if(!base){console.error('FAILED: run this inside the twiggy-genie folder or its server folder');process.exit(1);}
const html=path.join(base,'public','index.html');
const imgDir=path.join(base,'public','img','dishes');
const UA={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36','Accept':'image/avif,image/webp,image/jpeg,*/*'};
const IMAGES=[
 {slug:'bir1',fb:'/img/food1.jpg',url:'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c0/Chicken_Hyderabadi_Biryani.JPG/960px-Chicken_Hyderabadi_Biryani.JPG'},
 {slug:'bir2',fb:'/img/food1.jpg',url:'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/09/Vegetable_Biryani_IMG_001.jpg/960px-Vegetable_Biryani_IMG_001.jpg'},
 {slug:'dos1',fb:'/img/food2.jpg',url:'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/43/Masala_dosa_01.jpg/960px-Masala_dosa_01.jpg'},
 {slug:'dos2',fb:'/img/food2.jpg',url:'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d0/Plain_Dosa_from_North_India.jpg/960px-Plain_Dosa_from_North_India.jpg'},
 {slug:'dos3',fb:'/img/food2.jpg',url:'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b4/Rava_Mysore_Dosa.jpg/960px-Rava_Mysore_Dosa.jpg'},
 {slug:'idl1',fb:'/img/food2.jpg',url:'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/02/Idli_Sambar-Noida-UP-SP004.jpg/960px-Idli_Sambar-Noida-UP-SP004.jpg'},
 {slug:'sal1',fb:'/img/food4.jpg',url:'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/64/Healthy_quinoa_salad_with_dried_fruit.jpg/960px-Healthy_quinoa_salad_with_dried_fruit.jpg'},
 {slug:'sal2',fb:'/img/food4.jpg',url:'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/94/Salad_platter.jpg/960px-Salad_platter.jpg'},
 {slug:'pan1',fb:'/img/food1.jpg',url:'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f9/Panir_Tikka_Indian_cheese_grilled.jpg/960px-Panir_Tikka_Indian_cheese_grilled.jpg'},
 {slug:'pan2',fb:'/img/food1.jpg',url:'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b7/Palakpaneer_Rayagada_Odisha_0009.jpg/960px-Palakpaneer_Rayagada_Odisha_0009.jpg'},
 {slug:'keb1',fb:'/img/food3.jpg',url:'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/31/Chicken_tikka_in_Araku_Valley%2C_Andhra_Pradesh_01.jpg/960px-Chicken_tikka_in_Araku_Valley%2C_Andhra_Pradesh_01.jpg'},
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
 if(s.indexOf('/*ui5-variety*/')>=0){console.log('already patched - nothing to do');return;}
 const start=s.indexOf('const DISH_PHOTOS = [');
 const endMark='function pickDishes(result) {';
 const end=s.indexOf(endMark);
 if(start<0||end<0){console.error('FAILED: could not find the dish photo block, nothing changed');process.exit(1);}
 const P=n=>IMAGES.find(i=>i.slug===n).path;
 const block=`const DISH_PHOTOS = [
  [/biryani|pulao|handi|fried rice/i, ['${P('bir1')}','${P('bir2')}']],
  [/dosa|uttapam|pesarattu/i, ['${P('dos1')}','${P('dos2')}','${P('dos3')}']],
  [/idli|vada|sambar|upma|pongal/i, ['${P('idl1')}','${P('dos2')}']],
  [/salad|bowl|quinoa|raita|sprout/i, ['${P('sal1')}','${P('sal2')}']],
  [/paneer|palak|kofta/i, ['${P('pan1')}','${P('pan2')}']],
  [/kebab|tikka|tandoori|chicken|mutton|grill|seekh|fish/i, ['${P('keb1')}','${P('pan1')}']],
  [/masala|curry|thali|combo/i, ['${P('pan2')}','${P('bir2')}','${P('pan1')}']],
];
const DISH_FALLBACK = ['${P('bir2')}','${P('dos3')}','${P('sal2')}','${P('pan2')}'];
function dishHash(text) { let h = 0; for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0; return Math.abs(h); }
function dishPhoto(dish, used) {
  const raw = dish.image || dish.image_url || dish.imageUrl || dish.photo || dish.thumbnail;
  if (raw && /^(https?:|\\/)/.test(raw)) return raw;
  const hay = [dish.name, dish.restaurant].join(' ');
  for (let i = 0; i < DISH_PHOTOS.length; i++) {
    if (DISH_PHOTOS[i][0].test(hay)) {
      const list = DISH_PHOTOS[i][1];
      const key = 'c' + i;
      const n = used[key] || 0;
      used[key] = n + 1;
      return list[n % list.length];
    }
  }
  const n = used.f || 0;
  used.f = n + 1;
  return DISH_FALLBACK[n % DISH_FALLBACK.length];
}
`;
 s=s.slice(0,start)+block+s.slice(end);
 if(s.indexOf('const used = {};')<0){ s=s.replace("wrap.className = 'dish-grid';","wrap.className = 'dish-grid';\n  const used = {};"); }
 s=s.replace('dishPhoto(d)', 'dishPhoto(d, used)');
 const oldName=`  document.getElementById('pfEmail').textContent = email;
  document.getElementById('pmEmail').textContent = email;
  document.getElementById('pfMeta').textContent = bits.filter(Boolean).join(' · ');
  document.getElementById('pmAddr').textContent = profile.address || 'No address saved';`;
 if(s.indexOf(oldName)<0){console.error('FAILED: could not find the profile block, nothing changed');process.exit(1);}
 s=s.replace(oldName,`  const at = email.indexOf('@');
  const displayName = at > 0 ? email.slice(0, at).replace(/[._-]+/g, ' ').replace(/(^|\\s)\\S/g, function (c) { return c.toUpperCase(); }) : email;
  document.getElementById('pfEmail').textContent = displayName;
  document.getElementById('pfMeta').textContent = at > 0 ? email : (bits.filter(Boolean).join(' · ') || 'Guest');
  document.getElementById('pmEmail').textContent = displayName;
  document.getElementById('pmAddr').textContent = (at > 0 ? email + ' · ' : '') + (profile.address || 'No address saved');`);
 const CSS=`
/*ui5-variety*/
.profile-btn .pf-av{position:relative}
.profile-btn .pf-av:after{content:"";position:absolute;right:-1px;bottom:-1px;width:10px;height:10px;border-radius:50%;background:#22b573;border:2px solid #fff}
.profile-btn .pf-txt b{font-size:13.5px;text-transform:capitalize}
.profile-btn .pf-txt span{font-size:10.5px;color:#b09a86}
`;
 const k=s.lastIndexOf('</style>');
 s=s.slice(0,k)+CSS+s.slice(k);
 fs.writeFileSync(html,s);
 console.log('patched '+html+': varied dish photos per dish, profile shows name and email');
}
(async()=>{ await ensure(); patch(); process.exit(0); })();
