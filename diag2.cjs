const fs=require('fs'),path=require('path');
const file='server/src/index.ts';
if(!fs.existsSync(file)){ console.log('FAILED: '+file+' not found'); process.exit(1); }
const src=fs.readFileSync(file,'utf8');
const lines=src.split('\n');
console.log('file has '+lines.length+' lines');

let esbuild=null;
for(const p of ['server/node_modules/esbuild','node_modules/esbuild']){
  try{ esbuild=require(path.resolve(p)); break; }catch(e){}
}
if(!esbuild){ console.log('esbuild not found - cannot syntax check'); }
else{
  try{
    esbuild.transformSync(src,{loader:'ts'});
    console.log('SYNTAX OK - the file parses');
  }catch(e){
    const errs=e.errors||[];
    if(!errs.length) console.log('error: '+e.message);
    errs.slice(0,3).forEach(function(err){
      console.log('\n--- SYNTAX ERROR ---');
      console.log('line '+(err.location?err.location.line:0)+':'+(err.location?err.location.column:0)+'  '+err.text);
      if(err.location){
        const n=err.location.line;
        for(let i=Math.max(1,n-4);i<=Math.min(lines.length,n+2);i++){
          console.log((i===n?'>> ':'   ')+i+': '+lines[i-1]);
        }
      }
    });
  }
}
console.log('\n--- LAST 18 LINES OF THE FILE ---');
lines.slice(-18).forEach(function(l,i){ console.log((lines.length-18+i+1)+': '+l); });
