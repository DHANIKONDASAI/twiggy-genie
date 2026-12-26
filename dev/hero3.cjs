const fs=require('fs'),path=require('path');
const base = fs.existsSync('server/public/index.html') ? 'server' : (fs.existsSync('public/index.html') ? '.' : null);
if(!base){console.error('FAILED: run this from the twiggy-genie folder or its server folder');process.exit(1);}
const html=path.join(base,'public','index.html'), img=path.join(base,'public','img','food1.jpg');
let s=fs.readFileSync(html,'utf8');
if(!fs.existsSync(img)){console.error('FAILED: '+img+' is missing, so the biryani photo is not there');process.exit(1);}
s=s.replace(/\n\/\*(softhero2?|gridhero)\*\/[\s\S]*?(?=<\/style>)/g,'\n');
s=s.replace('<div class="hero-art" aria-hidden="true"><span></span><span></span><span></span><span></span></div>','');
const i=s.indexOf('.hero{');if(i<0)throw new Error('MISSING .hero in '+html);
const j=s.indexOf('}',i);
let b=s.slice(i,j);b=b.replace(/\s*background-(image|size|position|repeat)\s*:[^;}]*;?/g,'').replace(/\s+$/,'');
const bg=';background:#1d0d05;background-image:radial-gradient(70% 60% at 0% 0%,rgba(8,3,0,.55),rgba(8,3,0,0) 70%),linear-gradient(160deg,rgba(20,8,2,.66),rgba(10,3,0,.42)),url(/img/food1.jpg);background-size:auto,auto,cover;background-position:center,center,center;background-repeat:no-repeat';
s=s.slice(0,i)+b+bg+s.slice(j);
fs.writeFileSync(html,s);
console.log('patched '+html+': hero background is the biryani photo again');
