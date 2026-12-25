/**
 * Diet & allergen guardrails.
 *
 * Diet types: veg | jain | eggetarian | nonveg
 * Dish veg_type: veg | egg | nonveg
 * jain_friendly: boolean flag on the dish (NOT a diet type).
 * A jain profile requires dish.veg_type = 'veg' AND dish.jain_friendly = true.
 *
 * Returns { allowed: true } or { allowed: false, reason } naming the rule.
 */

export type Diet = 'veg' | 'jain' | 'eggetarian' | 'nonveg';

export interface DishLike {
  id: string;
  name: string;
  veg_type: string;
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
  price: number;
}

export interface UserLike {
  id: string;
  diet: Diet;
  allergens: string[];
}

/** Lowercase, trim, and compare singular against plural so peanut matches peanuts. */
function allergenKey(value: string): string {
  return String(value ?? '').trim().toLowerCase();
}

function sameAllergen(a: string, b: string): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  return a + 's' === b || b + 's' === a;
}

export function validateDishForUser(
  dish: DishLike,
  user: UserLike,
): { allowed: true } | { allowed: false; reason: string } {
  // 1. Allergens: dish allergens must not intersect user allergens.
  const userAllergens = user.allergens.map(allergenKey).filter(Boolean);
  const hits = dish.allergens
    .filter((dishAllergen) => {
      const key = allergenKey(dishAllergen);
      return userAllergens.some((userAllergen) => sameAllergen(key, userAllergen));
    })
    .map(allergenKey);

  if (hits.length > 0) {
    return {
      allowed: false,
      reason: `allergen_${hits.join(',')}`,
    };
  }

  // 2. Diet rules.
  const vt = dish.veg_type;
  const jain = dish.jain_friendly === true;

  if (user.diet === 'jain') {
    if (!(vt === 'veg' && jain)) {
      return { allowed: false, reason: 'diet_not_jain' };
    }
  } else if (user.diet === 'veg') {
    if (vt !== 'veg') {
      return { allowed: false, reason: 'diet_not_veg' };
    }
  } else if (user.diet === 'eggetarian') {
    if (vt === 'nonveg') {
      return { allowed: false, reason: 'diet_not_eggetarian' };
    }
  }
  // 'nonveg' allows any dish.

  return { allowed: true };
}

/** Pretty message for a rejection reason. */
export function rejectionMessage(reason: string, dishName: string): string {
  if (reason.startsWith('allergen_')) {
    const allergens = reason.slice('allergen_'.length).split(',').join(', ');
    return `"${dishName}" contains ${allergens}, which you are allergic to.`;
  }
  if (reason === 'diet_not_jain') {
    return `"${dishName}" is not suitable for a jain diet (needs veg_type=veg and jain_friendly=true).`;
  }
  if (reason === 'diet_not_veg') {
    return `"${dishName}" is not vegetarian.`;
  }
  if (reason === 'diet_not_eggetarian') {
    return `"${dishName}" is non-vegetarian, not allowed for an eggetarian diet.`;
  }
  return `"${dishName}" cannot be added to your order.`;
}
