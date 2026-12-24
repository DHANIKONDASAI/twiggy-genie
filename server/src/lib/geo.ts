/**
 * Haversine great-circle distance between two points (km).
 * Travel time at 20 km/h, rounded up to whole minutes.
 */

const EARTH_RADIUS_KM = 6371;
const SPEED_KMH = 20;
const toRad = (x: number) => (x * Math.PI) / 180;

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(Math.min(1, a)));
}

export function travelMinutes(
  restaurantLat: number,
  restaurantLng: number,
  userLat: number,
  userLng: number,
): number {
  const km = haversineKm(restaurantLat, restaurantLng, userLat, userLng);
  const hours = km / SPEED_KMH;
  return Math.ceil(hours * 60);
}

/** ETA for a dish at a restaurant for this user: prep + travel, rounded up. */
export function etaMinutes(dishPrepMinutes: number, travelMin: number): number {
  return Math.ceil(dishPrepMinutes + travelMin);
}
