const fs = require('fs');
const path = require('path');
const root = process.cwd();
const out = [];
const V = (s) => out.push(s);
const read = (p) => { try { return fs.readFileSync(path.join(root, p), 'utf8'); } catch (e) { return null; } };

V('=== DEPLOY SHAPE ===');
for (const f of ['package.json', 'server/package.json', 'client/package.json', 'web/package.json']) {
  const t = read(f);
  if (!t) { V(f + ': absent'); continue; }
  try {
    const j = JSON.parse(t);
    V(f + ' name=' + (j.name || '?') + ' scripts=' + JSON.stringify(j.scripts || {}));
  } catch (e) { V(f + ': unparsable'); }
}

V('dirs: ' + fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory() && !/node_modules|\.git/.test(d.name)).map((d) => d.name).join(', '));

const mig = path.join(root, 'server/prisma/migrations');
V('prisma migrations: ' + (fs.existsSync(mig) ? fs.readdirSync(mig).length + ' folders' : 'NONE (needs db push)'));

const schema = read('server/prisma/schema.prisma') || '';
V('schema provider: ' + ((schema.match(/provider\s*=\s*"([^"]+)"/) || [])[1] || '?'));
V('schema models: ' + ((schema.match(/^model\s+(\w+)/gm) || []).map((m) => m.split(/\s+/)[1]).join(', ')));

const idx = read('server/src/index.ts') || '';
V('express.static: ' + (/express\.static\(([^)]*)\)/.exec(idx) || ['none'])[0]);
V('serves index.html: ' + /sendFile\([^)]*index\.html/.test(idx));
V('cors: ' + /cors\(/.test(idx));
V('app.listen line: ' + ((idx.match(/app\.listen\([^\n]*/) || ['none'])[0]));
V('trust proxy: ' + /trust proxy/.test(idx));

// env keys actually used
const keys = new Set();
const walk = (d) => {
  let ents = [];
  try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch (e) { return; }
  for (const e of ents) {
    if (/node_modules|\.git|dist|build/.test(e.name)) continue;
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.(ts|js|cjs|mjs)$/.test(e.name)) {
      const t = read(path.relative(root, p)) || '';
      let m; const re = /process\.env\.([A-Z0-9_]+)/g;
      while ((m = re.exec(t))) keys.add(m[1]);
    }
  }
};
walk(path.join(root, 'server/src'));
V('env keys in code: ' + [...keys].sort().join(', '));

// does the server reference a client build path?
const hits = [];
for (const f of ['server/src/index.ts', 'server/src/app.ts']) {
  const t = read(f) || '';
  t.split(/\r?\n/).forEach((l, i) => { if (/static|public|dist|client/i.test(l) && /app\.|express\./.test(l)) hits.push(f + ':' + (i + 1) + ' ' + l.trim().slice(0, 110)); });
}
V('static-related lines:\n  ' + (hits.slice(0, 8).join('\n  ') || 'none'));

console.log('\n' + out.join('\n'));
