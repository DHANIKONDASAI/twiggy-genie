import crypto from 'crypto';
import { db } from './db.js';

export type TokenUser = {
  id: string;
  email: string;
  city: string;
  address: string;
  lat: number;
  lng: number;
  diet: string;
  allergens: string[];
  budget: number | null;
};

/** Create an opaque bearer token. */
export function createOpaqueToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

/** Resolve a bearer token to exactly one user, or null if invalid/expired. */
export async function getUserFromToken(token: string): Promise<TokenUser | null> {
  if (!token) return null;
  const user = await db.user.findUnique({
    where: { mcp_token: token },
  });
  if (!user) return null;
  if (user.token_expires && new Date(user.token_expires) <= new Date()) return null;
  return {
    id: user.id,
    email: user.email,
    city: user.city,
    address: user.address,
    lat: user.lat,
    lng: user.lng,
    diet: user.diet,
    allergens: user.allergens,
    budget: user.budget ?? null,
  };
}

/** Extract the bearer token from an "Authorization: Bearer <token>" header. */
export function extractBearerToken(authHeader: string | undefined): string | null {
  if (!authHeader) return null;
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  return match ? match[1] : null;
}
