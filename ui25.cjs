const fs=require('fs'),path=require('path');
const base = fs.existsSync('server/public/index.html') ? 'server' : (fs.existsSync('public/index.html') ? '.' : null);
if(!base){console.error('FAILED: run this inside the twiggy-genie folder or its server folder');process.exit(1);}
const html=path.join(base,'public','index.html');
let s=fs.readFileSync(html,'utf8');
if(s.indexOf('/*ui25-profile2*/')>=0){console.log('already patched - nothing to do');process.exit(0);}
const CSS = `
<style>
/*ui25-profile2*/
.profile-btn{border-radius:999px;background:linear-gradient(180deg,#fffdfa,#fff5ec);border:1px solid rgba(190,150,105,.3)}
.profile-menu{width:344px;max-width:calc(100vw - 24px);border-radius:24px;background:#fffdfa;border:1px solid rgba(190,150,105,.26);box-shadow:0 40px 90px -40px rgba(90,40,10,.6),0 1px 0 #fff inset}
.profile-menu::before{display:none}
.profile-menu .pm-head{align-items:center;gap:14px;padding:20px 18px 16px;margin-top:0;background:radial-gradient(150px 90px at 14% 0%,rgba(255,158,94,.35),transparent 72%);border-bottom:1px solid rgba(190,150,105,.16)}
.profile-menu .pm-id b{font-family:"Fraunces",Georgia,serif;font-size:17px;letter-spacing:-.01em;color:#2b1a10;display:flex;align-items:center;gap:6px}
.profile-menu .pm-id b::after{content:"\\2726";font-size:11px;color:#ff9a5b}
.profile-menu .pm-id span{font-size:11.5px;color:#9a8574}
.profile-menu .pf-av.lg{width:56px;height:56px;font-size:21px}
.profile-menu .pm-rows{display:grid;grid-template-columns:1fr 1fr;gap:9px;padding:14px 16px 8px}
.profile-menu .pm-row{flex-direction:column;align-items:flex-start;gap:5px;padding:11px 12px;border-radius:14px;background:#fff;border:1px solid rgba(190,150,105,.2);box-shadow:0 8px 18px -16px rgba(120,60,20,.9)}
.profile-menu .pm-row span{font-size:9.5px;letter-spacing:.14em;color:#b09a84}
.profile-menu .pm-row span::before{content:none}
.profile-menu .pm-row b{font-size:14px;color:#2b1a10;text-align:left}
.profile-menu .pm-row:nth-child(3) b{font-family:"Fraunces",Georgia,serif;font-size:18px;color:#c2632f}
.profile-menu .pm-logout{width:calc(100% - 32px);margin:8px 16px 16px;border-radius:14px;background:#fdf3e8;color:#a8663a;border:1px solid rgba(190,150,105,.28)}
.profile-menu .pm-logout:hover{background:#f9e7d6}
</style>
`;
const j=s.lastIndexOf('</body>');
s=s.slice(0,j)+CSS+s.slice(j);
fs.writeFileSync(html,s);
console.log('patched '+html+': profile popup is a clean card - soft glow header, serif name, four stat tiles and a quiet log out');
