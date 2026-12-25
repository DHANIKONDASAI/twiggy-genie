import { db } from '../lib/db.js';
import { travelMinutes } from '../lib/geo.js';
import {
  validateDishForUser,
  rejectionMessage,
  type DishLike,
} from '../lib/diet.js';

export const DELIVERY_FEE = 0;
const CONFIRMATION_TTL_MS = 10 * 60 * 1000;
const HIGH_VALUE_THRESHOLD = 2000;

export class CommerceError extends Error {
  public readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = 'CommerceError';
    this.code = code;
  }
}

async function getOrCreateCart(userId: string) {
  let cart = await db.cart.findUnique({ where: { userId } });
  if (!cart) {
    cart = await db.cart.create({ data: { userId } });
  }
  return cart;
}

export async function getOrCreateCartForUser(userId: string) {
  return getOrCreateCart(userId);
}

function dishToLike(d: any): DishLike {
  return {
    id: d.id,
    name: d.name,
    veg_type: d.veg_type,
    jain_friendly: !!d.jain_friendly,
    spice_level: d.spice_level,
    allergens: d.allergens ?? [],
    price: d.price,
  };
}

interface SearchFilters {
  query?: string;
  city?: string;
  cuisine?: string;
  veg_only?: boolean;
  max_price?: number;
  min_rating?: number;
  max_eta_minutes?: number;
  open_now?: boolean;
}

export async function searchRestaurants(
  user: { lat: number; lng: number },
  filters: SearchFilters,
) {
  const where: any = {};
  if (filters.open_now === true) where.is_open = true;
  if (typeof filters.min_rating === 'number')
    where.rating = { gte: filters.min_rating };

  const restaurants = await db.restaurant.findMany({ where });

  const minPrep = await db.dish.groupBy({
    by: ['restaurantId'],
    _min: { prep_minutes: true },
  });
  const minPrepByRestaurant = new Map(
    minPrep.map((m) => [m.restaurantId, m._min.prep_minutes ?? 0]),
  );

  const vegRestaurantIds = new Set(
    (
      await db.dish.findMany({
        where: { veg_type: 'veg' },
        select: { restaurantId: true },
        distinct: ['restaurantId'],
      })
    ).map((d) => d.restaurantId),
  );

  const minPrice = await db.dish.groupBy({ by: ['restaurantId'], _min: { price: true } });
  const minPriceByRestaurant = new Map(minPrice.map((m) => [m.restaurantId, m._min.price ?? 0]));

  const q = (filters.query || '').toLowerCase();
  const cityQ = (filters.city || '').toLowerCase();
  const cuisineQ = (filters.cuisine || '').toLowerCase();
  const now = new Date();

  return restaurants
    .map((r) => {
      const travel = travelMinutes(r.lat, r.lng, user.lat, user.lng);
      const prep = minPrepByRestaurant.get(r.id) ?? 0;
      const eta = Math.ceil(prep + travel);
      return { ...r, eta_minutes: eta };
    })
    .filter((r) => {
      if (q && !r.name.toLowerCase().includes(q) && !r.cuisine.toLowerCase().includes(q))
        return false;
      if (cityQ && !r.city.toLowerCase().includes(cityQ)) return false;
      if (cuisineQ && !r.cuisine.toLowerCase().includes(cuisineQ) && !r.name.toLowerCase().includes(cuisineQ) && !r.description.toLowerCase().includes(cuisineQ)) return false;
      if (typeof filters.max_price === 'number' && (minPriceByRestaurant.get(r.id) ?? 0) > filters.max_price) return false;
      if (filters.veg_only === true && !vegRestaurantIds.has(r.id)) return false;
      if (typeof filters.max_eta_minutes === 'number' && r.eta_minutes > filters.max_eta_minutes)
        return false;
      if (filters.open_now === true) {
        if (!r.is_open) return false;
        if (!isOpenNow(r.open_hours, now)) return false;
      }
      return true;
    })
    .sort((a, b) => b.rating - a.rating || a.eta_minutes - b.eta_minutes);
}

function isOpenNow(openHours: string, now: Date): boolean {
  const m = /^(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})$/.exec(openHours.trim());
  if (!m) return true;
  const [, sh, sm, eh, em] = m;
  const start = +sh * 60 + +sm;
  const end = +eh * 60 + +em;
  const t = now.getHours() * 60 + now.getMinutes();
  if (end <= start) return t >= start || t < end;
  return t >= start && t < end;
}

interface MenuFilters {
  veg?: boolean;
  jain_friendly?: boolean;
  max_price?: number;
  max_spice?: number;
  exclude_allergens?: string[];
}

export async function getMenu(restaurantId: string, user: any, filters: MenuFilters = {}) {
  const restaurant = await db.restaurant.findUnique({ where: { id: restaurantId } });
  if (!restaurant) throw new CommerceError('not_found', 'Restaurant not found');

  const where: any = { restaurantId };
  if (filters.veg === true) where.veg_type = 'veg';
  if (filters.jain_friendly === true) where.jain_friendly = true;
  if (typeof filters.max_price === 'number') where.price = { lte: filters.max_price };
  if (typeof filters.max_spice === 'number') where.spice_level = { lte: filters.max_spice };

  const dishes = await db.dish.findMany({
    where,
    orderBy: [{ rating: 'desc' }, { price: 'asc' }],
  });

  const exclude = new Set((filters.exclude_allergens || []).map((a: string) => a.toLowerCase()));
  return {
    restaurant,
    dishes: dishes
      .filter((d: any) => {
        if (exclude.size > 0) {
          const hit = (d.allergens || []).some((a: string) => exclude.has(a.toLowerCase()));
          if (hit) return false;
        }
        return validateDishForUser(dishToLike(d), {
          id: user.id,
          diet: user.diet,
          allergens: user.allergens,
        }).allowed;
      })
      .map(dishToLike),
  };
}

  export async function viewCart(user: any) {
  const cart = await getOrCreateCart(user.id);
  const items = await db.cartItem.findMany({
    where: { cartId: cart.id },
    include: { dish: true },
  });
  let subtotal = 0;
  const lineItems = items.map((it) => {
    const lineTotal = it.dish.price * it.quantity;
    subtotal += lineTotal;
    return {
      id: it.id,
      dish_id: it.dish.id,
      dish: dishToLike(it.dish),
      quantity: it.quantity,
      unit_price: it.dish.price,
      line_total: lineTotal,
    };
  });
  const total = subtotal + DELIVERY_FEE;
  return {
    cart_id: cart.id,
    items: lineItems,
    item_count: items.reduce((s, it) => s + it.quantity, 0),
    subtotal,
    delivery_fee: DELIVERY_FEE,
    total,
  };
}

export async function addToCart(user: any, dishId: string, quantity: number) {
  if (!quantity || quantity < 1) {
    throw new CommerceError('invalid_quantity', 'Quantity must be at least 1.');
  }
  const dish = await db.dish.findUnique({ where: { id: dishId } });
  if (!dish) throw new CommerceError('not_found', 'Dish not found');
  const check = validateDishForUser(dishToLike(dish), {
    id: user.id,
    diet: user.diet,
    allergens: user.allergens,
  });
  if (!check.allowed) {
    throw new CommerceError(check.reason, rejectionMessage(check.reason, dish.name));
  }
  const cart = await getOrCreateCart(user.id);
  const existing = await db.cartItem.findFirst({
    where: { cartId: cart.id, dishId },
  });
  if (existing) {
    await db.cartItem.update({
      where: { id: existing.id },
      data: { quantity: existing.quantity + quantity },
    });
  } else {
    await db.cartItem.create({
      data: { cartId: cart.id, dishId, quantity },
    });
  }
  return viewCart(user);
}

export async function previewOrder(user: any) {
  const cart = await viewCart(user);
  if (cart.item_count === 0) {
    throw new CommerceError('empty_cart', 'Your cart is empty. Add items before previewing.');
  }
  for (const item of cart.items) {
    const check = validateDishForUser(dishToLike(item.dish), {
      id: user.id,
      diet: user.diet,
      allergens: user.allergens,
    });
    if (!check.allowed) {
      throw new CommerceError(
        check.reason,
        `Cart item "${item.dish.name}" is not allowed for your profile: ${rejectionMessage(check.reason, item.dish.name)}`,
      );
    }
  }
  const expiresAt = new Date(Date.now() + CONFIRMATION_TTL_MS);
  const confirmation = await db.confirmation.create({
    data: {
      userId: user.id,
      cartId: cart.cart_id,
      expiresAt,
      used: false,
      total: cart.total,
    },
  });
  return {
    confirmation_id: confirmation.id,
    expires_at: confirmation.expiresAt.toISOString(),
    total: cart.total,
    items: cart.items,
  };
}

interface PlaceOrderInput {
  confirmation_id: string;
  confirm_above_2000?: boolean;
}

export async function placeOrder(user: any, input: PlaceOrderInput) {
  const confirmation = await db.confirmation.findUnique({
    where: { id: input.confirmation_id },
  });
  if (!confirmation) {
    throw new CommerceError('invalid_confirmation', 'No such confirmation id.');
  }
  if (confirmation.used) {
    throw new CommerceError('confirmation_used', 'This confirmation id has already been used.');
  }
  if (new Date(confirmation.expiresAt) <= new Date()) {
    throw new CommerceError('confirmation_expired', 'This confirmation id has expired.');
  }

  const cart = await viewCart(user);
  if (cart.item_count === 0) {
    throw new CommerceError('empty_cart', 'Your cart is empty.');
  }

  for (const item of cart.items) {
    const check = validateDishForUser(dishToLike(item.dish), {
      id: user.id,
      diet: user.diet,
      allergens: user.allergens,
    });
    if (!check.allowed) {
      throw new CommerceError(check.reason, rejectionMessage(check.reason, item.dish.name));
    }
  }

  if (cart.total > HIGH_VALUE_THRESHOLD && input.confirm_above_2000 !== true) {
    throw new CommerceError(
      'requires_high_value_confirmation',
      `Order total Rs ${cart.total} is above Rs 2000. Please confirm explicitly to place the order.`,
    );
  }

  const order = await db.order.create({
    data: {
      userId: user.id,
      status: 'PLACED',
      subtotal: cart.subtotal,
      delivery_fee: cart.delivery_fee,
      total: cart.total,
      items: {
        create: cart.items.map((it) => ({
          dishId: it.dish_id,
          quantity: it.quantity,
          price: it.unit_price,
        })),
      },
    },
    include: { items: { include: { dish: true } } },
  });

  await db.confirmation.update({
    where: { id: input.confirmation_id },
    data: { used: true, orderId: order.id },
  });

  await db.orderEvent.create({
    data: { orderId: order.id, status: 'PLACED', note: 'Order placed.' },
  });

  await db.cartItem.deleteMany({ where: { cartId: cart.cart_id } });

  startSimulator();

  return {
    order_id: order.id,
    status: order.status,
    total: order.total,
    items: order.items.map((it) => ({
      dish_id: it.dishId,
      dish: dishToLike(it.dish),
      quantity: it.quantity,
      price: it.price,
    })),
  };
}

export async function trackOrder(orderId: string) {
  const order = await db.order.findUnique({
    where: { id: orderId },
    include: {
      events: { orderBy: { createdAt: 'asc' } },
      items: { include: { dish: true } },
    },
  });
  if (!order) throw new CommerceError('not_found', 'Order not found');
  return {
    order_id: order.id,
    status: order.status,
    total: order.total,
    created_at: order.createdAt.toISOString(),
    events: order.events.map((e) => ({
      status: e.status,
      created_at: e.createdAt.toISOString(),
      note: e.note,
    })),
  };
}

export async function cancelOrder(orderId: string) {
  const order = await db.order.findUnique({ where: { id: orderId } });
  if (!order) throw new CommerceError('not_found', 'Order not found');
  if (order.status === 'OUT_FOR_DELIVERY' || order.status === 'DELIVERED') {
    throw new CommerceError(
      'not_cancellable',
      `Cannot cancel an order that is already ${order.status.toLowerCase()}.`,
    );
  }
  if (order.status === 'CANCELLED') {
    throw new CommerceError('already_cancelled', 'Order is already cancelled.');
  }
  const updated = await db.order.update({
    where: { id: orderId },
    data: { status: 'CANCELLED' },
  });
  await db.orderEvent.create({
    data: { orderId, status: 'CANCELLED', note: 'Order cancelled by user.' },
  });
  return { order_id: updated.id, status: updated.status };
}

const DWELL_MS: Record<string, number> = {
  PLACED: 30_000,
  ACCEPTED: 45_000,
  PREPARING: 60_000,
  OUT_FOR_DELIVERY: 90_000,
};
const NEXT_STATUS: Record<string, string> = {
  PLACED: 'ACCEPTED',
  ACCEPTED: 'PREPARING',
  PREPARING: 'OUT_FOR_DELIVERY',
  OUT_FOR_DELIVERY: 'DELIVERED',
};

let simulatorInterval: NodeJS.Timer | null = null;
let simulatorStarted = false;

export function startSimulator() {
  if (simulatorStarted) return;
  simulatorStarted = true;
  simulatorInterval = setInterval(tickSimulator, 5000);
  if (simulatorInterval) simulatorInterval.unref();
}

async function tickSimulator() {
  try {
    const orders = await db.order.findMany({
      where: {
        status: { in: ['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY'] },
      },
      include: { events: { orderBy: { createdAt: 'desc' }, take: 1 } },
    });
    const now = Date.now();
    for (const order of orders) {
      const last = order.events[0];
      const lastAt = last
        ? new Date(last.createdAt).getTime()
        : new Date(order.createdAt).getTime();
      const dwell = DWELL_MS[order.status];
      if (!dwell) continue;
      if (now - lastAt >= dwell) {
        const next = NEXT_STATUS[order.status];
        await db.order.update({ where: { id: order.id }, data: { status: next } });
        await db.orderEvent.create({
          data: { orderId: order.id, status: next, note: `Order status updated to ${next}.` },
        });
      }
    }
  } catch {
    // simulator must never crash the server
  }
}


export interface DishSearchFilters {
  query?: string;
  city?: string;
  veg_only?: boolean;
  jain_friendly?: boolean;
  max_price?: number;
  max_spice?: number;
  exclude_allergens?: string[];
  limit?: number;
}

export async function searchDishes(
  user: { lat: number; lng: number },
  filters: DishSearchFilters,
) {
  const where: any = {};
  const words = String(filters.query || '').trim().split(/\s+/).filter(Boolean);
  if (words.length > 0)
    where.AND = words.map((w) => ({ name: { contains: w, mode: 'insensitive' } }));
  if (typeof filters.max_price === 'number') where.price = { lte: filters.max_price };
  if (typeof filters.max_spice === 'number') where.spice_level = { lte: filters.max_spice };
  if (filters.veg_only === true) where.veg_type = 'veg';
  if (filters.jain_friendly === true) where.jain_friendly = true;

  const rows = await db.dish.findMany({ where, include: { restaurant: true }, take: 400 });
  const cityQ = (filters.city || '').toLowerCase();
  const exclude = (filters.exclude_allergens || [])
    .map((a) => String(a).trim().toLowerCase())
    .filter(Boolean);
  const limit = Math.min(Math.max(filters.limit ?? 12, 1), 40);

  return rows
    .filter((d: any) => {
      const r = d.restaurant;
      if (!r) return false;
      if (cityQ && !String(r.city).toLowerCase().includes(cityQ)) return false;
      if (r.is_open !== true) return false;
      if (exclude.length > 0) {
        const hit = (d.allergens ?? []).some((a: string) => {
          const k = String(a).toLowerCase();
          return exclude.some((e) => e === k || e + 's' === k || k + 's' === e);
        });
        if (hit) return false;
      }
      return true;
    })
    .map((d: any) => {
      const r = d.restaurant;
      const eta = Math.ceil((d.prep_minutes ?? 0) + travelMinutes(r.lat, r.lng, user.lat, user.lng));
      return {
        dish_id: d.id,
        name: d.name,
        price: d.price,
        veg_type: d.veg_type,
        jain_friendly: d.jain_friendly,
        spice_level: d.spice_level,
        allergens: d.allergens,
        restaurant_id: r.id,
        restaurant_name: r.name,
        city: r.city,
        rating: r.rating,
        eta_minutes: eta,
      };
    })
    .sort((a: any, b: any) => a.price - b.price || b.rating - a.rating)
    .slice(0, limit);
}
