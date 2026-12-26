const fs=require('fs'),path=require('path');
const cands=['server/src/service/commerce.ts','src/service/commerce.ts','server/src/services/commerce.ts'];
const file=cands.find(f=>fs.existsSync(f));
if(!file){ console.log('FAILED: commerce.ts not found'); process.exit(1); }
const lines=fs.readFileSync(file,'utf8').split('\n');
console.log('file: '+file+'  ('+lines.length+' lines)');
const at=lines.findIndex(l=>/addToCart/.test(l));
if(at<0){ console.log('no addToCart in this file'); }
else{
  const from=Math.max(0,at-4), to=Math.min(lines.length,at+34);
  console.log('--- addToCart (from line '+(from+1)+') ---');
  lines.slice(from,to).forEach((l,i)=>console.log((from+i+1)+': '+l));
}
