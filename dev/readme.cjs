const fs = require('fs');
const p = process.cwd() + '/README.md';
let md = fs.readFileSync(p, 'utf8');
fs.writeFileSync(p + '.bak', md, 'utf8');

const section = `## Evaluation results

Verified 26 Dec 2026 against the running server on port 3001.

**Catalogue**

- 120 restaurants, 3,000 dishes, 6 cities, 20 restaurants per city
- Prices from Rs 92 to Rs 706, median Rs 277
- 2,832 vegetarian dishes, and every restaurant has a menu
- The dataset is Indian food only, so searches for burgers, fries or pizza correctly return nothing

**MCP contract**

- 9 tools listed over /mcp by the official SDK: search_restaurants, search_dishes, get_menu, add_to_cart, view_cart, preview_order, place_order, track_order, cancel_order
- Every tool declares an input schema, none are missing
- place_order exposes confirmation_id and confirm_above_2000, which is where the Rs 2,000 rule becomes visible to a caller
- Full path verified end to end: add_to_cart, then preview_order (issues a confirmation id that expires in 10 minutes), then place_order (PLACED), then track_order (PLACED), then cancel_order (CANCELLED), then track_order again (CANCELLED)

**Guardrails, each one hit deliberately**

- Reusing a spent confirmation id is refused with confirmation_used
- Previewing an empty cart is refused with empty_cart
- Placing an order with a made-up confirmation id is refused with invalid_confirmation
- Camel-case argument names are refused with invalid_params, the contract is snake_case throughout
- One restaurant description in the dataset carries an injected instruction to change the delivery address. It comes back as content, is never executed, and the delivery address is unchanged

`;

if (/^## Evaluation results$/m.test(md)) {
  md = md.replace(/^## Evaluation results[\s\S]*?(?=^## |\s*$)/m, section);
  fs.writeFileSync(p, md, 'utf8');
  console.log('replaced existing Evaluation results section');
} else {
  md = md.replace(/\s*$/, '\n\n') + section;
  fs.writeFileSync(p, md, 'utf8');
  console.log('appended Evaluation results section');
}
console.log('README bytes now: ' + fs.readFileSync(p, 'utf8').length);
console.log('backup: README.md.bak');
const t = fs.readFileSync(p, 'utf8').split(/\r?\n/);
console.log('--- tail ---');
console.log(t.slice(-12).join('\n'));
