// @ts-nocheck
import { db } from './src/lib/db.js';

(async () => {
  const out = [];
  const V = (s) => out.push(s);
  V('=== CATALOGUE ===');
  try {
    const dishes = await db.dish.count();
    const rests = await db.restaurant.count();
    V('restaurants: ' + rests + ', dishes: ' + dishes);
  } catch (e) { V('count failed: ' + e.message); }
  try {
    const sample = await db.dish.findFirst();
    V('dish fields: ' + Object.keys(sample || {}).join(', '));
  } catch (e) { V('sample failed: ' + e.message); }
  try {
    const rests = await db.restaurant.findMany({ select: { city: true } });
    const by = {};
    rests.forEach((r) => { by[r.city] = (by[r.city] || 0) + 1; });
    V('restaurants by city: ' + Object.entries(by).map(([c, n]) => c + ' ' + n).join(', '));
  } catch (e) { V('city group failed: ' + e.message); }
  try {
    const burgers = await db.dish.count({ where: { name: { contains: 'burger' } } });
    const dosa = await db.dish.count({ where: { name: { contains: 'dosa' } } });
    const fries = await db.dish.count({ where: { name: { contains: 'fries' } } });
    V('name matches: burger ' + burgers + ', dosa ' + dosa + ', fries ' + fries);
  } catch (e) { V('name counts failed: ' + e.message); }
  try {
    const veg = await db.dish.count({ where: { veg_type: 'veg' } });
    V('veg dishes: ' + veg);
  } catch (e) { V('veg count failed: ' + e.message); }
  try {
    const prices = await db.dish.findMany({ select: { price: true } });
    const nums = prices.map((p) => Number(p.price)).filter((n) => !isNaN(n)).sort((a, b) => a - b);
    if (nums.length) V('price: min ' + nums[0] + ', median ' + nums[Math.floor(nums.length / 2)] + ', max ' + nums[nums.length - 1]);
  } catch (e) { V('price stats failed: ' + e.message); }
  try {
    const sample = await db.dish.findFirst({ where: { name: { contains: 'dosa' } } });
    V('a dosa row: ' + (sample ? sample.name + ' Rs ' + sample.price + ' @ ' + (sample.restaurant_name || sample.restaurant_id) : 'none'));
  } catch (e) { V('dosa sample failed: ' + e.message); }
  V('=== END ===');
  console.log('\n' + out.join('\n'));
  process.exit(0);
})();
