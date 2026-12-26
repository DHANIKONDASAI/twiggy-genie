const fs=require('fs'),path=require('path');
const base = fs.existsSync('server/public/index.html') ? 'server' : (fs.existsSync('public/index.html') ? '.' : null);
if(!base){console.error('FAILED: run this inside the twiggy-genie folder or its server folder');process.exit(1);}
const html=path.join(base,'public','index.html');
let s=fs.readFileSync(html,'utf8');
if(s.indexOf('/*ui30-crops*/')>=0){console.log('already patched - nothing to do');process.exit(0);}
const JS = `
<script>
/*ui30-crops*/
(function(){
  var POS=['50% 50%','32% 62%','68% 34%','50% 20%'];
  var SCALE=[1,1.16,1.26,1.1];
  function apply(){
    var imgs = Array.prototype.slice.call(document.querySelectorAll('.dc-photo img'));
    if(!imgs.length) return;
    var groups = {};
    imgs.forEach(function(img){
      var src = img.getAttribute('src') || '';
      if(!groups[src]) groups[src] = [];
      groups[src].push(img);
    });
    Object.keys(groups).forEach(function(src){
      var list = groups[src];
      list.forEach(function(img, i){
        var v = list.length > 1 ? (i % 4) : 0;
        img.style.objectPosition = POS[v];
        img.style.transform = v ? 'scale(' + SCALE[v] + ')' : '';
        img.style.transformOrigin = 'center';
      });
    });
  }
  var timer = null;
  function soon(){ if(timer) return; timer = setTimeout(function(){ timer = null; apply(); }, 120); }
  var obs = new MutationObserver(soon);
  obs.observe(document.body, { childList: true, subtree: true });
  setTimeout(apply, 600);
})();
</script>
`;
const CSS = `
<style>
/*ui30-crops*/
.dc-photo{overflow:hidden}
.dc-photo img{transition:transform .35s ease}
</style>
`;
const j=s.lastIndexOf('</body>');
s=s.slice(0,j)+CSS+JS+s.slice(j);
fs.writeFileSync(html,s);
console.log('patched '+html+': dishes that share a photo now get different crops, so no two cards look identical');
