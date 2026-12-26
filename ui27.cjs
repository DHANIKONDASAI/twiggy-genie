const fs=require('fs'),path=require('path'),https=require('https');
const base = fs.existsSync('server/public/index.html') ? 'server' : (fs.existsSync('public/index.html') ? '.' : null);
if(!base){console.error('FAILED: run this inside the twiggy-genie folder or its server folder');process.exit(1);}
const html=path.join(base,'public','index.html');
const imgDir=path.join(base,'public','img','dishes');
const UA={'User-Agent':'TwiggyGenieDemo/1.0 (student project; contact sai)'};
const CATS=[
 ['biryani','hyderabadi biryani'],['dosa','masala dosa'],['idli','idli sambar'],
 ['paneer','paneer butter masala'],['tikka','chicken tikka'],['dal','dal makhani'],
 ['noodles','hakka noodles'],['pizza','margherita pizza'],['burger','hamburger'],
 ['sandwich','club sandwich'],['soup','tomato soup'],['sweet','gulab jamun'],
 ['lassi','mango lassi'],['naan','naan bread'],['chaat','pani puri'],['thali','indian thali'],
];
function get(u,depth){
 return new Promise((res,rej)=>{
  https.get(u,{agent:false,headers:UA},r=>{
   if(r.statusCode>=300&&r.statusCode<400&&r.headers.location&&(depth||0)<4){r.resume();return get(new URL(r.headers.location,u).href,(depth||0)+1).then(res,rej);}
   if(r.statusCode!==200){r.resume();return rej(new Error('HTTP '+r.statusCode));}
   const c=[];r.on('data',d=>c.push(d));r.on('end',()=>res(Buffer.concat(c)));
  }).on('error',rej);
 });
}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function commonsThumbs(q){
 const u='https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch='+encodeURIComponent('filetype:bitmap '+q)+'&gsrlimit=6&gsrnamespace=6&prop=imageinfo&iiprop=url&iiurlwidth=960&format=json';
 const raw=(await get(u)).toString('utf8');
 let j;try{j=JSON.parse(raw);}catch(e){return [];}
 const pages=(j.query&&j.query.pages)||{};
 return Object.keys(pages).map(k=>{const ii=pages[k].imageinfo&&pages[k].imageinfo[0];return ii?(ii.thumburl||ii.url):null;}).filter(Boolean).map(x=>x.split('?')[0]);
}
async function ensure(slug,q){
 const dest=path.join(imgDir,slug+'.jpg');
 if(fs.existsSync(dest)&&fs.statSync(dest).size>25000) return true;
 try{
  const list=await commonsThumbs(q);
  for(const u of list.slice(0,4)){
   try{
    const b=await get(u);
    if(b.length>25000){ fs.writeFileSync(dest,b); console.log('  photo '+slug+' ok ('+Math.round(b.length/1024)+'kb)'); return true; }
   }catch(e){}
   await sleep(250);
  }
 }catch(e){ console.log('  photo '+slug+' lookup failed: '+e.message); }
 console.log('  photo '+slug+' skipped');
 return false;
}
const has=n=>fs.existsSync(path.join(imgDir,n+'.jpg'))&&fs.statSync(path.join(imgDir,n+'.jpg')).size>25000;
const first=(a,list)=>{for(const n of list){if(has(n))return '/img/dishes/'+n+'.jpg';}return a;};
(async()=>{
 if(!fs.existsSync(imgDir))fs.mkdirSync(imgDir,{recursive:true});
 for(const [slug,q] of CATS){ await ensure(slug,q); await sleep(200); }
 const L=(re,list)=>'  [/'+re+'/i, ['+list.map(x=>"'"+x+"'").join(', ')+']],';
 const rows=[
  L('biryani|pulao|handi|fried rice|jeera rice|rice', [first('/img/food1.jpg',['biryani']),'/img/food1.jpg']),
  L('dosa|uttapam|pesarattu', [first('/img/dishes/dosa1.jpg',['dosa']),'/img/dishes/dosa1.jpg','/img/food2.jpg']),
  L('idli|vada|sambar|upma|pongal', [first('/img/dishes/idli1.jpg',['idli']),'/img/dishes/idli1.jpg','/img/food2.jpg']),
  L('salad|bowl|quinoa|raita|sprout|slaw', ['/img/dishes/salad1.jpg','/img/dishes/sal2.jpg']),
  L('paneer|palak|kofta', [first('/img/dishes/pan2.jpg',['paneer']),'/img/dishes/pan2.jpg','/img/food3.jpg']),
  L('kebab|tikka|tandoori|chicken|mutton|grill|seekh|fish|egg', [first('/img/food3.jpg',['tikka']),'/img/food3.jpg','/img/food1.jpg']),
  L('masala|curry|thali|combo|gravy', [first('/img/dishes/pan2.jpg',['dal','thali']),'/img/dishes/pan2.jpg','/img/food1.jpg']),
  L('noodle|chowmein|manchurian|hakka|pasta', [first('/img/food1.jpg',['noodles']),'/img/food1.jpg']),
  L('pizza', [first('/img/food3.jpg',['pizza']),'/img/food3.jpg']),
  L('burger', [first('/img/food1.jpg',['burger']),'/img/food1.jpg']),
  L('sandwich|wrap|roll|shawarma', [first('/img/food2.jpg',['sandwich']),'/img/food2.jpg']),
  L('soup', [first('/img/food2.jpg',['soup']),'/img/food2.jpg']),
  L('sweet|jamun|halwa|kheer|dessert|gulab', [first('/img/food4.jpg',['sweet']),'/img/food4.jpg']),
  L('lassi|juice|shake|drink|coffee|tea|soda|water', [first('/img/food4.jpg',['lassi']),'/img/food4.jpg']),
  L('naan|roti|paratha|bread|chapati', [first('/img/food1.jpg',['naan']),'/img/food1.jpg']),
  L('chaat|puri|bhel|samosa|snack|pakora', [first('/img/food3.jpg',['chaat']),'/img/food3.jpg']),
 ];
 const fb=['/img/food1.jpg','/img/food2.jpg','/img/dishes/sal2.jpg','/img/dishes/pan2.jpg','/img/food3.jpg','/img/food4.jpg'];
 let s=fs.readFileSync(html,'utf8');
 if(s.indexOf('/*ui27-photos*/')>=0){console.log('already patched - nothing to do');process.exit(0);}
 const start=s.indexOf('const DISH_PHOTOS = [');
 const end=s.indexOf('\n];',start);
 if(start<0||end<0){console.error('FAILED: could not find the photo table, nothing changed');process.exit(1);}
 const table='const DISH_PHOTOS = [ /*ui27-photos*/\n'+rows.join('\n')+'\n]';
 s=s.slice(0,start)+table+s.slice(end+3);
 const fbStart=s.indexOf('const DISH_FALLBACK = [');
 const fbEnd=s.indexOf('];',fbStart);
 if(fbStart>=0&&fbEnd>fbStart){
  s=s.slice(0,fbStart)+'const DISH_FALLBACK = ['+fb.map(x=>"'"+x+"'").join(', ')+']'+s.slice(fbEnd+2);
 }
 fs.writeFileSync(html,s);
 const local=fs.readdirSync(imgDir).filter(n=>/\.jpg$/i.test(n));
 console.log('patched '+html+': '+local.length+' dish photos in /img/dishes, matched to 16 dish categories');
 process.exit(0);
})();
