// @ts-nocheck
import { db } from './src/lib/db.js';

(async () => {
  const out = [];
  const V = (s) => out.push(s);
  V('=== NAMES ===');
  const probes = ['urger', 'osa', 'ries', 'izza'];
  for (const p of probes) {
    try {
      const n = await db.dish.count({ where: { name: { contains: p } } });
      V('contains "' + p + '": ' + n);
    } catch (e) { V('contains "' + p + '" failed: ' + e.message); }
  }
  try {
    const rows = await db.dish.findMany({ where: { name: { contains: 'urger' } }, take: 4 });
    rows.forEach((d) => V('  ' + d.name + ' Rs ' + d.price + ' ' + d.veg_type + ' rest ' + d.restaurantId));
  } catch (e) { V('burger rows failed: ' + e.message); }
  try {
    const rows = await db.dish.findMany({ where: { name: { contains: 'osa' } }, take: 4 });
    rows.forEach((d) => V('  ' + d.name + ' Rs ' + d.price + ' ' + d.veg_type));
  } catch (e) { V('dosa rows failed: ' + e.message); }
  try {
    const raw = await db.$queryRawUnsafe("SELECT name, price, veg_type FROM Dish WHERE lower(name) LIKE '%burger%' LIMIT 4");
    V('raw SQL burger rows: ' + (raw.length ? raw.map((r) => r.name + ' Rs ' + r.price + ' ' + r.veg_type).join(' | ') : 'none'));
  } catch (e) { V('raw SQL failed: ' + e.message); }
  try {
    const h = await db.restaurant.findMany({ where: { city: 'Hyderabad' }, select: { id: true, name: true } });
    V('Hyderabad restaurants: ' + h.length + ' (first: ' + (h[0] ? h[0].name : 'none') + ')');
    const ids = h.map((r) => r.id);
    const n = await db.dish.count({ where: { restaurantId: { in: ids } } });
    V('dishes in Hyderabad: ' + n);
    const veg = await db.dish.count({ where: { restaurantId: { in: ids }, veg_type: 'veg' } });
    V('veg dishes in Hyderabad: ' + veg);
  } catch (e) { V('hyderabad failed: ' + e.message); }
  V('=== END ===');
  console.log('\n' + out.join('\n'));
  process.exit(0);
})();
