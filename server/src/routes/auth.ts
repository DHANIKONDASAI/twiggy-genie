import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { db } from '../lib/db.js';
import { createOpaqueToken } from '../lib/auth.js';

export const authRouter = Router();

const CITY_COORDS: Record<string, { lat: number; lng: number; address: string }> = {
  bengaluru: { lat: 12.9716, lng: 77.5946, address: 'MG Road, Bengaluru' },
  mumbai: { lat: 19.076, lng: 72.8777, address: 'Marine Drive, Mumbai' },
  delhi: { lat: 28.6139, lng: 77.209, address: 'Connaught Place, Delhi' },
  hyderabad: { lat: 17.385, lng: 78.4867, address: 'Charminar, Hyderabad' },
  chennai: { lat: 13.0827, lng: 80.2707, address: 'T Nagar, Chennai' },
  pune: { lat: 18.5204, lng: 73.8567, address: 'FC Road, Pune' },
};

function coordsFor(city: string) {
  const key = city.toLowerCase().replace(/\s+/g, '');
  const match = Object.keys(CITY_COORDS).find((k) => key.includes(k) || k.includes(key));
  return match ? CITY_COORDS[match] : CITY_COORDS.bengaluru;
}

const profileSchema = z.object({
  diet: z.enum(['veg', 'jain', 'eggetarian', 'nonveg']),
  allergens: z.array(z.string()).default([]),
  city: z.string().min(1),
  budget: z.number().positive().optional(),
});

const signupSchema = profileSchema.extend({
  email: z.string().email(),
  password: z.string().min(6),
  address: z.string().min(3),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

function publicUser(user: {
  id: string;
  email: string;
  address: string;
  city: string;
  diet: string;
  allergens: string[];
  budget: number | null;
}) {
  return {
    id: user.id,
    email: user.email,
    address: user.address,
    city: user.city,
    diet: user.diet,
    allergens: user.allergens,
    budget: user.budget,
  };
}

// POST /api/auth/signup - create an account with a profile, returns a bearer token
authRouter.post('/signup', async (req, res) => {
  const parse = signupSchema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: 'invalid_request', details: parse.error.flatten() });
    return;
  }
  const { email, password, address, diet, allergens, city, budget } = parse.data;

  const existing = await db.user.findUnique({ where: { email: email.toLowerCase() } });
  if (existing) {
    res.status(409).json({ error: 'email_taken' });
    return;
  }

  const coords = coordsFor(city);
  const token = createOpaqueToken();
  const user = await db.user.create({
    data: {
      email: email.toLowerCase(),
      password_hash: await bcrypt.hash(password, 10),
      address,
      city,
      lat: coords.lat,
      lng: coords.lng,
      diet,
      allergens,
      budget: budget ?? null,
      mcp_token: token,
      token_expires: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    },
  });

  res.status(201).json({ token, user: publicUser(user) });
});

// POST /api/auth/login - password check, issues a fresh bearer token
authRouter.post('/login', async (req, res) => {
  const parse = loginSchema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: 'invalid_request' });
    return;
  }
  const user = await db.user.findUnique({ where: { email: parse.data.email.toLowerCase() } });
  if (!user || !user.password_hash || user.password_hash === 'not_used') {
    res.status(401).json({ error: 'invalid_credentials' });
    return;
  }
  const ok = await bcrypt.compare(parse.data.password, user.password_hash);
  if (!ok) {
    res.status(401).json({ error: 'invalid_credentials' });
    return;
  }

  const token = createOpaqueToken();
  const updated = await db.user.update({
    where: { id: user.id },
    data: { mcp_token: token, token_expires: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) },
  });

  res.json({ token, user: publicUser(updated) });
});
