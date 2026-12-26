const fs=require('fs'),path=require('path');
const base = fs.existsSync('server/public/index.html') ? 'server' : (fs.existsSync('public/index.html') ? '.' : null);
if(!base){console.error('FAILED: run this inside the twiggy-genie folder or its server folder');process.exit(1);}
const html=path.join(base,'public','index.html');
let s=fs.readFileSync(html,'utf8');
if(s.indexOf('/*ui31-fallback*/')>=0){console.log('already patched - nothing to do');process.exit(0);}
const dir=path.join(base,'public','img','dishes');
const have=fs.existsSync(dir)?fs.readdirSync(dir).filter(n=>/\.(jpe?g|png|webp)$/i.test(n)&&fs.statSync(path.join(dir,n)).size>25000):[];
const P=n=>have.indexOf(n+'.jpg')>=0?("'/img/dishes/"+n+".jpg'"):null;
const pick=(names,fb)=>names.map(P).filter(Boolean)[0]||fb;
const MAP=[
 ['biryani|pulao|fried rice|jeera|rice', pick(['biryani'],"'/img/food1.jpg'")],
 ['dosa|uttapam|pesarattu', pick(['dosa','dosa1'],"'/img/dishes/dosa1.jpg'")],
 ['idli|vada|sambar|upma|pongal', pick(['idli','idli1'],"'/img/food2.jpg'")],
 ['salad|bowl|quinoa|raita|sprout|slaw', pick(['salad1','salad','sal2'],"'/img/dishes/sal2.jpg'")],
 ['paneer|palak|kofta', pick(['paneer','pan2'],"'/img/food3.jpg'")],
 ['kebab|tikka|tandoori|chicken|mutton|grill|seekh|fish|egg', pick(['tikka'],"'/img/food3.jpg'")],
 ['masala|curry|thali|combo|gravy|dal', pick(['dal','thali','pan2'],"'/img/food1.jpg'")],
 ['noodle|chowmein|manchurian|hakka|pasta', pick(['noodles'],"'/img/food1.jpg'")],
 ['pizza', pick(['pizza'],"'/img/food3.jpg'")],
 ['burger', pick(['burger'],"'/img/food1.jpg'")],
 ['sandwich|wrap|roll|shawarma', pick(['sandwich'],"'/img/food2.jpg'")],
 ['soup', pick(['soup'],"'/img/food2.jpg'")],
 ['sweet|jamun|halwa|kheer|dessert|gulab', pick(['sweet'],"'/img/food4.jpg'")],
 ['lassi|juice|shake|drink|coffee|tea|soda|water', pick(['lassi'],"'/img/food4.jpg'")],
 ['naan|roti|paratha|bread|chapati', pick(['naan'],"'/img/food1.jpg'")],
 ['chaat|puri|bhel|samosa|snack|pakora', pick(['chaat'],"'/img/food3.jpg'")],
];
const table = MAP.map(([re,p])=>'    [/'+re+'/i, '+p+']').join(',\n');
const JS = `
<script>
/*ui31-fallback*/
(function(){
  var MAP = [
${table}
  ];
  var DEFAULT = "'/img/food1.jpg'";
  function pick(text){
    var t = String(text || '');
    for (var i = 0; i < MAP.length; i++) { if (MAP[i][0].test(t)) return MAP[i][1]; }
    return DEFAULT;
  }
  document.addEventListener('error', function(ev){
    var img = ev.target;
    if (!img || img.tagName !== 'IMG' || img.getAttribute('data-tgfix') === '1') return;
    img.setAttribute('data-tgfix', '1');
    img.src = pick(img.getAttribute('alt') || '');
  }, true);
  function sweep(){
    var imgs = document.querySelectorAll('.dc-photo img');
    for (var i = 0; i < imgs.length; i++) {
      var im = imgs[i];
      if (im.getAttribute('data-tgfix') === '1') continue;
      if (im.complete && im.naturalWidth === 0 && im.getAttribute('src')) {
        im.setAttribute('data-tgfix', '1');
        im.src = pick(im.getAttribute('alt') || '');
      }
    }
  }
  setInterval(sweep, 1200);
  setTimeout(sweep, 500);
})();
</script>
`;
const j=s.lastIndexOf('</body>');
s=s.slice(0,j)+JS+s.slice(j);
fs.writeFileSync(html,s);
console.log('patched '+html+': any dish photo that fails to load is swapped for a matching local one (have: '+have.join(', ')+')');
