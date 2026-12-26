// Boot for hosted deploys: push the schema, seed once if the catalogue is empty,
// then start the compiled server. Local dev keeps using `npm run dev`.
import { execSync, spawn } from 'node:child_process';

const base = process.env.PUBLIC_BASE_URL || process.env.RENDER_EXTERNAL_URL;
if (base) {
  process.env.PUBLIC_BASE_URL = /^https?:\/\//.test(base) ? base : 'https://' + base;
  console.log('PUBLIC_BASE_URL = ' + process.env.PUBLIC_BASE_URL);
}

console.log('pushing schema...');
try {
  execSync('npx prisma db push --skip-generate', { stdio: 'inherit' });
} catch (e) {
  console.error('schema push failed: ' + e.message);
}

let count = -1;
try {
  const { PrismaClient } = await import('@prisma/client');
  const prisma = new PrismaClient();
  count = await prisma.dish.count();
  await prisma.$disconnect();
  console.log('dishes in database: ' + count);
} catch (e) {
  console.error('could not count dishes: ' + e.message);
}

if (count === 0) {
  console.log('empty catalogue, seeding...');
  try {
    execSync('npm run prisma:seed', { stdio: 'inherit' });
    console.log('seed finished');
  } catch (e) {
    console.error('seed failed: ' + e.message);
  }
}

console.log('starting server...');
const child = spawn(process.execPath, ['dist/index.js'], { stdio: 'inherit', env: process.env });
child.on('exit', (code, signal) => {
  console.log('server exited: ' + (code ?? signal));
  process.exit(code ?? 0);
});
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => child.kill(sig));
