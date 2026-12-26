const fs=require('fs');
const file='server/src/index.ts';
if(!fs.existsSync(file)){console.log('FAILED: '+file+' not found');process.exit(1);}
const lines=fs.readFileSync(file,'utf8').split('\n');
const at=lines.findIndex(l=>/['"]\/api\/cart\/add['"]/.test(l));
if(at<0){console.log('FAILED: could not find the add route');process.exit(1);}
console.log('--- /api/cart/add route (from line '+(at+1)+') ---');
lines.slice(at,at+30).forEach((l,i)=>console.log((at+i+1)+': '+l));
