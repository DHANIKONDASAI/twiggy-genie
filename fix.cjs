const fs = require('fs');
const p = 'src/index.ts';
let c = fs.readFileSync(p, 'utf8');
const before = c.length;
c = c.replace(/\n[ \t]*outputSchema: zodToJsonSchema\(z\.object\(\{\}\)\),/g, '');
const i = c.indexOf("name: 'get_menu',");
if (i >= 0) {
  const key = 'inputSchema: zodToJsonSchema(getMenuSchema),';
  const j = c.indexOf(key, i);
  const end = c.indexOf('\n      },', j);
  if (j > 0 && end > 0) c = c.slice(0, j + key.length) + c.slice(end);
}
fs.writeFileSync(p, c);
console.log('bytes', before, '->', c.length, 'left:', (c.match(/outputSchema/g) || []).length);
