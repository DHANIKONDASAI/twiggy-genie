const fs=require('fs'),path=require('path');
const base = fs.existsSync('server/public/index.html') ? 'server' : (fs.existsSync('public/index.html') ? '.' : null);
if(!base){console.error('FAILED: run this inside the twiggy-genie folder or its server folder');process.exit(1);}
const html=path.join(base,'public','index.html');
let s=fs.readFileSync(html,'utf8');
if(s.indexOf('/*ui24-profile*/')>=0){console.log('already patched - nothing to do');process.exit(0);}
const CSS = `
<style>
/*ui24-profile*/
.profile-btn{display:flex;align-items:center;gap:10px;padding:7px 12px 7px 8px;border:1px solid rgba(190,150,105,.28);background:linear-gradient(180deg,#fffdfa,#fff6ee);border-radius:999px;box-shadow:0 10px 24px -18px rgba(120,60,20,.85);cursor:pointer;transition:transform .18s ease,box-shadow .18s ease}
.profile-btn:hover{transform:translateY(-1px);box-shadow:0 16px 30px -20px rgba(120,60,20,.95)}
.pf-av{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;font-weight:800;font-size:14px;color:#fff;background:linear-gradient(140deg,#ff9a5b,#ff5f6d 62%,#c2478f);box-shadow:inset 0 0 0 2px rgba(255,255,255,.35),0 6px 14px -8px rgba(255,95,109,.9);position:relative}
.pf-av::after{content:"\\2726";position:absolute;top:-5px;right:-5px;font-size:10px;color:#ffb37a;text-shadow:0 0 7px rgba(255,150,90,.95)}
.pf-av.lg{width:52px;height:52px;font-size:20px;box-shadow:inset 0 0 0 3px rgba(255,255,255,.5),0 10px 22px -12px rgba(255,95,109,.95)}
.profile-menu{position:absolute;right:0;top:calc(100% + 10px);width:330px;padding:0;border:1px solid rgba(190,150,105,.24);border-radius:22px;background:linear-gradient(180deg,#fffdfa 0%,#fff7ef 100%);box-shadow:0 30px 70px -28px rgba(90,40,10,.55);overflow:hidden;z-index:60}
.profile-menu::before{content:"";display:block;height:58px;background:linear-gradient(120deg,#ffb37a 0%,#ff7f6a 46%,#d95ea0 100%)}
.pm-head{display:flex;align-items:center;gap:12px;padding:0 16px;margin-top:-30px}
.pm-id{display:flex;flex-direction:column;gap:2px;padding-bottom:4px}
.pm-id b{font-size:13.5px;color:#2f2419}
.pm-id span{font-size:11.5px;color:#8d6b55}
.pm-rows{display:grid;gap:7px;padding:12px 14px 6px}
.pm-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:9px 12px;border:1px solid rgba(190,150,105,.18);border-radius:13px;background:rgba(255,255,255,.8)}
.pm-row span{display:flex;align-items:center;gap:8px;font-size:10.5px;letter-spacing:.12em;text-transform:uppercase;color:#a2896f}
.pm-row b{font-size:13px;color:#2f2419;font-weight:700;text-align:right}
.pm-row:nth-child(1) span::before{content:"\\1F957"}
.pm-row:nth-child(2) span::before{content:"\\1F4CD"}
.pm-row:nth-child(3) span::before{content:"\\20B9";font-weight:800;color:#c47a3f}
.pm-row:nth-child(4) span::before{content:"\\26A0"}
.pm-logout{width:calc(100% - 28px);margin:6px 14px 14px;border:0;border-radius:13px;padding:11px 14px;font-size:13px;font-weight:700;color:#a8663a;background:#fdf1e3;cursor:pointer;transition:background .18s ease,transform .18s ease}
.pm-logout:hover{background:#f9e4d0;transform:translateY(-1px)}
</style>
`;
const j=s.lastIndexOf('</body>');
s=s.slice(0,j)+CSS+s.slice(j);
fs.writeFileSync(html,s);
console.log('patched '+html+': the profile button is a gradient pill and the popup is a card with a banner, icon rows and a proper log out button');
