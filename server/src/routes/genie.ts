import { Router } from 'express';
import { runGenie, type ChatTurn } from '../lib/genie.js';
import { extractBearerToken, getUserFromToken } from '../lib/auth.js';
import { db } from '../lib/db.js';

export const genieRouter = Router();

genieRouter.post('/chat', async (req, res) => {
  const token = extractBearerToken(req.headers.authorization);
  const user = token ? await getUserFromToken(token) : null;
  if (!user) {
    res.status(401).json({ error: 'unauthorized' });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    res.status(500).json({ error: 'missing_gemini_key' });
    return;
  }

  const raw = Array.isArray(req.body?.messages) ? req.body.messages : [];
  const history: ChatTurn[] = raw
    .filter((message: { role?: string; content?: string }) => typeof message?.content === 'string')
    .map((message: { role?: string; content: string }) => ({
      role: message.role === 'assistant' ? 'assistant' : 'user',
      content: message.content,
    }));

  if (history.length === 0) {
    res.status(400).json({ error: 'empty_messages' });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  let profile: string | undefined;
  try {
    const saved = await db.user.findUnique({
      where: { id: (user as { id: string }).id },
      select: { diet: true, allergens: true, budget: true, city: true, address: true },
    });
    if (saved) {
      profile = [
        `diet ${saved.diet}`,
        `allergens ${saved.allergens.length ? saved.allergens.join(', ') : 'none'}`,
        `budget ${saved.budget ?? 'not set'}`,
        `city ${saved.city ?? 'unknown'}`,
        `address ${saved.address ?? 'unknown'}`,
      ].join('; ');
    }
  } catch {
    profile = undefined;
  }

  const port = Number(process.env.PORT) || 3001;
  const baseUrl = process.env.PUBLIC_BASE_URL || `http://127.0.0.1:${port}`;

  try {
    await runGenie({
      token: token as string,
      baseUrl,
      apiKey,
      model: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
      history,
      profile,
      onEvent: (event) => {
        res.write(`data: ${JSON.stringify(event)}\n\n`);
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    res.write(`data: ${JSON.stringify({ type: 'error', message })}\n\n`);
  } finally {
    res.end();
  }
});

