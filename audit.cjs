const fs = require('fs');
const path = require('path');
const out = [];
const V = (s) => out.push(s);
function walk(dir, depth, acc) {
  if (depth > 4) return acc;
  let list = [];
  try { list = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return acc; }
  for (const d of list) {
    if (d.name === 'node_modules' || d.name === '.git' || d.name === 'dist' || d.name === 'build') continue;
    const p = path.join(dir, d.name);
    if (d.isDirectory()) walk(p, depth + 1, acc);
    else if (/\.(ts|tsx|js|mjs|cjs|json|md)$/.test(d.name)) acc.push(p);
  }
  return acc;
}
const files = walk('.', 0, []);
let blob = '';
for (const f of files) { try { blob += '\n/*FILE ' + f + '*/\n' + fs.readFileSync(f, 'utf8'); } catch (e) {} }

V('=== AUDIT ===');
V('files scanned: ' + files.length);

const tools = ['search_restaurants', 'get_menu', 'add_to_cart', 'view_cart', 'preview_order', 'place_order', 'track_order', 'cancel_order'];
V('');
V('MCP tool names (must match exactly):');
tools.forEach((t) => V('  ' + (blob.indexOf("'" + t + "'") >= 0 || blob.indexOf('"' + t + '"') >= 0 ? 'YES ' : 'MISSING ') + t));

V('');
V('Required endpoints and rules:');
const checks = [
  ['/api/eval/token', '/api/eval/token'],
  ['MCP endpoint /mcp', '/mcp'],
  ['confirmation id in preview/place', 'confirmationId'],
  ['Rs 2000 confirm threshold', '2000'],
  ['prompt-injection guard', 'injection'],
  ['order status simulator', 'OUT_FOR_DELIVERY'],
];
checks.forEach(([label, needle]) => V('  ' + (blob.indexOf(needle) >= 0 ? 'YES ' : 'MISSING ') + label));

V('');
V('Submission files:');
['README.md', 'ARCHITECTURE.md', '.env.example', 'vercel.json', 'render.yaml'].forEach((f) => {
  const found = files.some((p) => p.split(path.sep).pop().toLowerCase() === f.toLowerCase());
  V('  ' + (found ? 'YES ' : 'MISSING ') + f);
});
const evalFile = files.filter((p) => /eval/i.test(p) && !/eval\//.test(p));
V('  eval script files: ' + (evalFile.length ? evalFile.slice(0, 4).join(', ') : 'NONE'));
V('');
V('=== END ===');
console.log('\n' + out.join('\n'));
