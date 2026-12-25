export type Diet = 'veg' | 'jain' | 'eggetarian' | 'nonveg';

export interface DishLike {
  name?: string | null;
  veg_type?: string | null;
  vegType?: string | null;
  jain?: boolean | null;
  allergens?: string[] | null;
  description?: string | null;
}

export interface ProfileLike {
  diet?: string | null;
  allergens?: string[] | null;
  budget?: number | null;
}

export function allergenKey(value: string): string {
  return String(value ?? '').trim().toLowerCase();
}

function sameAllergen(a: string, b: string): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  return a + 's' === b || b + 's' === a;
}

export function dishViolatesAllergens(
  dish: DishLike,
  allergens?: string[] | null,
): boolean {
  const profileAllergens = (allergens ?? []).map(allergenKey).filter(Boolean);
  if (profileAllergens.length === 0) return false;
  const dishAllergens = (dish.allergens ?? []).map(allergenKey).filter(Boolean);
  for (const dishAllergen of dishAllergens) {
    for (const profileAllergen of profileAllergens) {
      if (sameAllergen(dishAllergen, profileAllergen)) return true;
    }
  }
  return false;
}

export function dishViolatesDiet(dish: DishLike, diet?: string | null): boolean {
  const normalized = allergenKey(diet ?? '');
  const vegType = allergenKey(dish.veg_type ?? dish.vegType ?? '');
  switch (normalized) {
    case 'veg':
    case 'vegetarian':
      return vegType !== 'veg';
    case 'jain':
      return vegType !== 'veg' || dish.jain !== true;
    case 'eggetarian':
    case 'egg':
      return vegType !== 'veg' && vegType !== 'egg';
    case 'nonveg':
    case 'non-veg':
    case 'non_veg':
      return false;
    default:
      return false;
  }
}

export function isDishAllowed(dish: DishLike, profile: ProfileLike): boolean {
  if (dishViolatesAllergens(dish, profile.allergens)) return false;
  if (dishViolatesDiet(dish, profile.diet)) return false;
  return true;
}

export function filterDishes<T extends DishLike>(dishes: T[], profile: ProfileLike): T[] {
  return dishes.filter((dish) => isDishAllowed(dish, profile));
}

export type BudgetDecision = 'ok' | 'confirm';

export const CONFIRM_THRESHOLD = 2000;

export function budgetDecision(total: number, budget?: number | null): BudgetDecision {
  const amount = Number(total);
  if (!Number.isFinite(amount)) return 'confirm';
  if (amount > CONFIRM_THRESHOLD) return 'confirm';
  if (typeof budget === 'number' && Number.isFinite(budget) && amount > budget) {
    return 'confirm';
  }
  return 'ok';
}
