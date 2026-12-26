const fs = require('fs');
const path = require('path');
const root = process.cwd();
const out = [];
const V = (s) => out.push(s);

function readMaybe(p) { try { return fs.readFileSync(p, 'utf8'); } catch (e) { return null; } }

// 1) find env files and derive an example from real keys, never values
const candidates = ['server/.env', '.env', 'server/.env.local'];
let envPath = candidates.find((p) => fs.existsSync(path.join(root, p)));
V('=== PACK: ENV + README ===');
if (envPath) {
  const raw = readMaybe(path.join(root, envPath));
  const lines = raw.split(/\r?\n/).filter((l) => l.trim() && !l.trim().startsWith('#'));
  const keys = lines.map((l) => l.split('=')[0].trim()).filter(Boolean);
  V('found ' + envPath + ' with keys: ' + keys.join(', '));
  const notes = {
    DATABASE_URL: 'postgresql://user:password@host:5432/dbname?sslmode=require',
    PORT: '3001',
    JWT_SECRET: 'change-me-to-a-long-random-string',
    NODE_ENV: 'development',
  };
  const body = ['# Copy to .env and fill in real values. Never commit .env.', '']
    .concat(keys.map((k) => (k + '=' + (notes[k] || '')).trim()))
    .join('\n') + '\n';
  const targets = ['server/.env.example', '.env.example'];
  for (const t of targets) {
    const full = path.join(root, t);
    if (fs.existsSync(full)) { V(t + ' already exists, left alone'); continue; }
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, body, 'utf8');
    V('wrote ' + t + ' (' + keys.length + ' keys)');
  }
} else {
  V('no .env found in ' + candidates.join(', '));
  // fall back to keys referenced in code
  const files = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (/node_modules|\.git|dist|build/.test(e.name)) continue;
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(ts|js|cjs|mjs)$/.test(e.name)) files.push(p);
    }
  };
  try { walk(path.join(root, 'server/src')); } catch (e) {}
  const found = new Set();
  for (const f of files) {
    const t = readMaybe(f) || '';
    const re = /process\.env\.([A-Z0-9_]+)/g;
    let m;
    while ((m = re.exec(t))) found.add(m[1]);
  }
  V('keys referenced in server/src: ' + [...found].sort().join(', '));
}

// 2) README shape
const readmePath = path.join(root, 'README.md');
const readme = readMaybe(readmePath);
if (readme) {
  const heads = readme.split(/\r?\n/).filter((l) => /^#{1,3}\s/.test(l));
  V('README headings: ' + heads.join(' | '));
  V('README bytes: ' + readme.length);
  const hasEval = /eval/i.test(readme);
  V('README mentions eval: ' + hasEval);
} else {
  V('no README.md at root');
}

console.log('\n' + out.join('\n'));
