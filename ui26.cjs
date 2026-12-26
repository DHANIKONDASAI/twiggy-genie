const fs=require('fs'),path=require('path');
const base = fs.existsSync('server/public/index.html') ? 'server' : (fs.existsSync('public/index.html') ? '.' : null);
if(!base){console.error('FAILED: run this inside the twiggy-genie folder or its server folder');process.exit(1);}
const html=path.join(base,'public','index.html');
let s=fs.readFileSync(html,'utf8');
if(s.indexOf('/*ui26-profile3*/')>=0){console.log('already patched - nothing to do');process.exit(0);}
const CSS = `
<style>
/*ui26-profile3*/
.profile-btn{background:#fff;border:1px solid rgba(120,80,40,.18);border-radius:999px;box-shadow:0 8px 20px -16px rgba(60,25,5,.55)}
.profile-btn .pf-txt b{color:#1d1207;font-size:13px}
.profile-btn .pf-txt span{color:#7c6754;font-size:11px}
.profile-menu{width:346px;max-width:calc(100vw - 24px);background:#fff;border:1px solid rgba(120,80,40,.16);border-radius:22px;box-shadow:0 30px 70px -30px rgba(60,25,5,.5),0 2px 6px rgba(60,25,5,.07);overflow:hidden}
.profile-menu::before{content:"";display:block;height:5px;background:linear-gradient(90deg,#ff9a5b 0%,#ff5f6d 55%,#c2478f 100%)}
.profile-menu .pm-head{padding:18px 18px 15px;margin-top:0;background:radial-gradient(170px 110px at 10% 0%,rgba(255,150,90,.16),transparent 70%);border-bottom:1px solid rgba(120,80,40,.1)}
.profile-menu .pm-id b{font-family:"Fraunces",Georgia,serif;font-size:18.5px;color:#1d1207;letter-spacing:-.01em}
.profile-menu .pm-id b::after{content:"\\2726";font-size:11px;color:#ff8a4c;margin-left:6px}
.profile-menu .pm-id span{font-size:12px;color:#7c6754}
.profile-menu .pf-av.lg{width:58px;height:58px;font-size:22px;box-shadow:inset 0 0 0 3px #fff,0 10px 22px -10px rgba(255,95,109,.9)}
.profile-menu .pm-rows{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:14px 16px 10px}
.profile-menu .pm-rows::after{content:"Your diet, allergens and budget apply to every order.";grid-column:1 / -1;font-size:11px;line-height:1.45;color:#9c8672;padding:6px 2px 0}
.profile-menu .pm-row{background:#fdf7f1;border:1px solid rgba(120,80,40,.1);border-radius:14px;padding:10px 12px;box-shadow:none}
.profile-menu .pm-row span{font-size:9.5px;letter-spacing:.14em;color:#9c8672}
.profile-menu .pm-row b{font-size:14.5px;color:#241609}
.profile-menu .pm-row:nth-child(3) b{font-family:"Fraunces",Georgia,serif;font-size:19px;color:#e0642f}
.profile-menu .pm-logout{width:calc(100% - 32px);margin:4px 16px 16px;background:#fff;border:1px solid rgba(120,80,40,.18);color:#b4552b;font-weight:700;border-radius:14px}
.profile-menu .pm-logout:hover{background:#fdf3e8}
</style>
`;
const j=s.lastIndexOf('</body>');
s=s.slice(0,j)+CSS+s.slice(j);
fs.writeFileSync(html,s);
console.log('patched '+html+': white card with a thin brand strip, near black text, warm stat tiles and a one line note');
