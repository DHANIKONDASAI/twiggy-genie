const fs=require('fs'),path=require('path');
const base = fs.existsSync('server/public/index.html') ? 'server' : (fs.existsSync('public/index.html') ? '.' : null);
if(!base){console.error('FAILED: run this inside the twiggy-genie folder or its server folder');process.exit(1);}
const pub = path.join(base,'public');
const out=[];const V=s=>out.push(s);
for (const d of ['img','img/dishes','images']) {
  const p = path.join(pub,d);
  if (fs.existsSync(p)) {
    const f = fs.readdirSync(p).filter(n=>/\.(jpe?g|png|webp|avif)$/i.test(n));
    V('--- /'+d+' ('+f.length+' images)');
    f.forEach(n=>V('  '+n+' '+(fs.statSync(path.join(p,n)).size/1024).toFixed(0)+'kb'));
  } else V('--- /'+d+' does not exist');
}
const s = fs.readFileSync(path.join(pub,'index.html'),'utf8').split('\n');
const at = s.findIndex(l=>/salad\|bowl|quinoa/i.test(l));
V('');
V('photo table at line '+(at+1)+', showing lines '+(Math.max(0,at-18)+1)+' to '+(at+34));
s.slice(Math.max(0,at-18), at+34).forEach((l,i)=>V(String(Math.max(0,at-18)+i+1).padStart(4)+': '+l.slice(0,150)));
console.log(out.join('\n'));
