const fs=require('fs'),path=require('path');
const base = fs.existsSync('server/public/index.html') ? 'server' : (fs.existsSync('public/index.html') ? '.' : null);
if(!base){console.error('FAILED: run this inside the twiggy-genie folder or its server folder');process.exit(1);}
const html=path.join(base,'public','index.html');
let s=fs.readFileSync(html,'utf8');
if(s.indexOf('/*ui4-dishes*/')>=0){console.log('already patched - nothing to do');process.exit(0);}
function rep(find,repl,label){ if(s.indexOf(find)<0){console.error('FAILED: could not find the '+label+' block, nothing changed');process.exit(1);} s=s.replace(find,repl); }

/* 1. render search results as dish cards */
rep(`function renderCart(payload) {`,
`const DISH_PHOTOS = [
  [/biryani|pulao|rice|fried rice/i, '/img/food1.jpg'],
  [/dosa|idli|uttapam|vada|south indian/i, '/img/food2.jpg'],
  [/kebab|tikka|tandoori|chicken|mutton|grill|seekh/i, '/img/food3.jpg'],
  [/salad|bowl|raita|curd|yoghurt|yogurt/i, '/img/food4.jpg'],
];
function dishPhoto(dish) {
  const raw = dish.image || dish.image_url || dish.imageUrl || dish.photo || dish.thumbnail;
  if (raw && /^(https?:|\\/)/.test(raw)) return raw;
  const hay = [dish.name, dish.restaurant].join(' ');
  for (const pair of DISH_PHOTOS) if (pair[0].test(hay)) return pair[1];
  return '/img/hero-spread.jpg';
}
function pickDishes(result) {
  const out = [];
  const seen = new Set();
  (function walk(value, depth) {
    if (!value || typeof value !== 'object' || depth > 4) return;
    if (Array.isArray(value)) { value.forEach(function (v) { walk(v, depth + 1); }); return; }
    const named = value.name || (value.dish && value.dish.name);
    if (named && (value.price !== undefined || value.restaurant || value.restaurant_name || value.restaurantName)) {
      if (!seen.has(named)) { seen.add(named); out.push(value); }
      return;
    }
    Object.keys(value).forEach(function (k) { walk(value[k], depth + 1); });
  })(result, 0);
  return out.slice(0, 8);
}
function normaliseDish(item) {
  const d = (item.dish && typeof item.dish === 'object') ? item.dish : item;
  const spice = d.spice_level !== undefined ? d.spice_level : (d.spiceLevel !== undefined ? d.spiceLevel : (item.spice_level !== undefined ? item.spice_level : item.spiceLevel));
  const eta = d.eta_minutes !== undefined ? d.eta_minutes : (d.eta !== undefined ? d.eta : (item.eta_minutes !== undefined ? item.eta_minutes : item.eta));
  const allergens = d.allergens || item.allergens || [];
  return {
    name: d.name || item.name || 'Dish',
    restaurant: item.restaurant_name || item.restaurantName || item.restaurant || d.restaurant_name || d.restaurant || '',
    price: Number(d.price !== undefined ? d.price : item.price) || 0,
    spice: (spice === null || spice === undefined) ? null : spice,
    eta: (eta === null || eta === undefined) ? null : eta,
    allergens: Array.isArray(allergens) ? allergens : [],
    image: d.image || d.image_url || d.imageUrl || item.image || item.image_url || item.imageUrl || '',
  };
}
function renderDishes(result, bubble) {
  const items = pickDishes(result).map(normaliseDish).filter(function (d) { return d.name !== 'Dish'; });
  if (!items.length) return false;
  const wrap = document.createElement('div');
  wrap.className = 'dish-grid';
  items.forEach(function (d) {
    const card = document.createElement('article');
    card.className = 'dish-card';
    const price = d.price ? rupees(d.price) : '';
    const chips = [];
    if (d.spice !== null) chips.push('Spice ' + d.spice + '/3');
    if (d.eta !== null) chips.push(d.eta + ' min');
    chips.push(d.allergens.length ? d.allergens.join(', ') : 'No allergens');
    card.innerHTML =
      '<div class="dc-photo"><img src="' + dishPhoto(d) + '" alt="' + escapeHtml(d.name) + '" loading="lazy" /></div>' +
      '<div class="dc-body">' +
        '<div class="dc-head"><h4>' + escapeHtml(d.name) + '</h4>' + (price ? '<span class="dc-price">' + price + '</span>' : '') + '</div>' +
        (d.restaurant ? '<div class="dc-rest">' + escapeHtml(d.restaurant) + '</div>' : '') +
        '<div class="dc-chips">' + chips.map(function (c) { return '<span>' + escapeHtml(c) + '</span>'; }).join('') + '</div>' +
      '</div>' +
      '<button class="dc-add" type="button">Add</button>';
    card.querySelector('.dc-add').addEventListener('click', function () {
      send('add ' + d.name + (d.restaurant ? ' from ' + d.restaurant : '') + ' to my cart');
    });
    wrap.appendChild(card);
  });
  const turn = bubble.closest('.turn');
  const host = turn && turn.parentNode ? turn.parentNode : logEl;
  host.insertBefore(wrap, turn ? turn.nextSibling : null);
  scrollDown();
  return true;
}
function renderCart(payload) {`,'dish cards');

/* 2. hook the search result into it */
rep(`        } else if (event.type === 'tool_result') {
          if (event.name === 'view_cart' || event.name === 'add_to_cart') renderCart(event.result);`,
`        } else if (event.type === 'tool_result') {
          if (/search/.test(event.name || '')) cardsShown = renderDishes(event.result, bubble) || cardsShown;
          if (event.name === 'view_cart' || event.name === 'add_to_cart') renderCart(event.result);`,'tool result hook');

rep(`  let reply = '';
  try {`,
`  let reply = '';
  let cardsShown = false;
  try {`,'reply state');

rep(`  if (reply) state.messages.push({ role: 'assistant', content: reply });`,
`  if (cardsShown && reply) {
    const lines = reply.split('\\n').map(function (l) { return l.trim(); }).filter(Boolean);
    const lead = lines[0] || '';
    const last = lines.length > 1 ? lines[lines.length - 1] : '';
    const keep = /\\?$/.test(last) ? lead + '\\n\\n' + last : lead;
    bubble.innerHTML = renderMarkdown(keep);
  }
  if (reply) state.messages.push({ role: 'assistant', content: reply });`,'trim reply');

/* 3. looks */
const CSS=`
/*ui4-dishes*/
.log{background-image:radial-gradient(760px 380px at 8% -6%,rgba(255,236,214,.9) 0%,transparent 62%),radial-gradient(620px 340px at 102% 8%,rgba(253,231,205,.75) 0%,transparent 60%);background-color:transparent}
.dish-grid{display:grid;gap:12px;max-width:92%;margin:2px 0 6px 38px}
.dish-card{display:grid;grid-template-columns:96px minmax(0,1fr) auto;align-items:center;gap:14px;background:#fffdfa;border:1px solid #f2e4d6;border-radius:20px;padding:12px;box-shadow:0 16px 34px rgba(120,60,20,.09);transition:transform .18s ease,box-shadow .18s ease,border-color .18s ease}
.dish-card:hover{transform:translateY(-2px);box-shadow:0 22px 44px rgba(120,60,20,.14);border-color:#f0cdae}
.dc-photo{width:96px;height:96px;border-radius:16px;overflow:hidden;background:#f7ede2}
.dc-photo img{width:100%;height:100%;object-fit:cover;display:block}
.dc-body{min-width:0}
.dc-head{display:flex;align-items:baseline;justify-content:space-between;gap:10px}
.dc-head h4{margin:0;font-size:14.5px;font-weight:700;color:#2c1a10;letter-spacing:-.01em;line-height:1.25}
.dc-price{font-size:14px;font-weight:800;color:#e8501c;white-space:nowrap}
.dc-rest{font-size:12px;color:#a08169;font-weight:600;margin-top:3px}
.dc-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:9px}
.dc-chips span{font-size:10.5px;font-weight:700;color:#8a6a55;background:#fdf3ea;border:1px solid #f4e3d2;border-radius:999px;padding:4px 9px}
.dc-add{align-self:center;border:none;border-radius:999px;padding:10px 18px;font-family:inherit;font-size:12.5px;font-weight:700;color:#fff;background:linear-gradient(150deg,#ff9a4d,#e8501c);box-shadow:0 10px 22px rgba(232,80,28,.28);cursor:pointer;transition:.16s}
.dc-add:hover{transform:translateY(-1px);box-shadow:0 14px 26px rgba(232,80,28,.36)}
.profile-btn{padding:5px 14px 5px 5px;gap:11px}
.profile-btn .pf-av{width:36px;height:36px;font-size:14px}
.profile-btn .pf-txt b{font-size:13.5px}
.profile-btn .pf-txt span{font-size:11px}
@media (max-width:720px){.dish-card{grid-template-columns:72px minmax(0,1fr);}.dc-photo{width:72px;height:72px}.dc-add{grid-column:1/-1;width:100%}}
`;
const k=s.lastIndexOf('</style>');
s=s.slice(0,k)+CSS+s.slice(k);
fs.writeFileSync(html,s);
console.log('patched '+html+': dish cards with photos, Add buttons, warmer chat canvas');
process.exit(0);
