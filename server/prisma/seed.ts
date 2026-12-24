import { PrismaClient } from '@prisma/client';
import * as fs from 'fs';
import * as path from 'path';

const prisma = new PrismaClient();

const DATA_DIR = path.resolve(import.meta.dirname, '../../data');

async function main() {
  // Clear existing data (respect FK order)
  await prisma.orderEvent.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.confirmation.deleteMany();
  await prisma.cartItem.deleteMany();
  await prisma.cart.deleteMany();
  await prisma.dish.deleteMany();
  await prisma.restaurant.deleteMany();
  await prisma.user.deleteMany();

  const restaurants: any[] = JSON.parse(
    fs.readFileSync(path.join(DATA_DIR, 'restaurants.json'), 'utf8')
  );
  const dishes: any[] = JSON.parse(
    fs.readFileSync(path.join(DATA_DIR, 'dishes.json'), 'utf8')
  );

  console.log(`Seeding ${restaurants.length} restaurants and ${dishes.length} dishes...`);

  // Seed restaurants
  for (const r of restaurants) {
    await prisma.restaurant.create({
      data: {
        id: r.id,
        name: r.name,
        city: r.city,
        cuisine: r.cuisine,
        description: r.description,
        lat: r.lat,
        lng: r.lng,
        rating: r.rating,
        open_hours: r.open_hours,
        is_open: r.is_open,
        price_band: r.price_band,
      },
    });
  }

  // Seed dishes
  for (const d of dishes) {
    await prisma.dish.create({
      data: {
        id: d.id,
        restaurantId: d.restaurant_id,
        name: d.name,
        veg_type: d.veg_type,
        jain_friendly: d.jain_friendly,
        spice_level: d.spice_level,
        allergens: d.allergens ?? [],
        price: d.price,
        prep_minutes: d.prep_minutes,
        rating: d.rating,
      },
    });
  }

  // Verify counts
  const rCount = await prisma.restaurant.count();
  const dCount = await prisma.dish.count();
  console.log(`Done. Restaurants: ${rCount}, Dishes: ${dCount}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

