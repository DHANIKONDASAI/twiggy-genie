# Twiggy Genie

Order food from any AI assistant, over MCP.

Twiggy Genie is three things in one repo:

1. **Twiggy Commerce API** - restaurants, menus, carts, orders and an order-status simulator, seeded from the supplied dataset.
2. **Twiggy MCP server** - a remote Streamable HTTP MCP endpoint at `/mcp`, authenticated per user with a bearer token, exposing the eight ordering tools.
3. **Genie** - Twiggy's own web agent. It talks to the *same* MCP endpoint a third-party assistant would use, streams its answer, and shows every tool call as it happens.

## Why it is built this way

Genie does not import the commerce service. It opens a real MCP client connection to `/mcp` with the user's bearer token, lists the tools, and calls them over the protocol. That means the web agent and Claude Desktop are the same client of the same contract - there is one code path for ordering, and the MCP server is exercised on every Genie request.

## Running locally

```bash
cd server
npm install
cp .env.example .env        # then set DATABASE_URL and GEMINI_API_KEY
npx prisma migrate deploy
npm run prisma:seed
npm run dev                 # http://localhost:3001
```

`.env` keys:

| Key | Meaning |
| --- | --- |
| `DATABASE_URL` | Postgres connection string |
| `PORT` | Server port, default 3001 |
| `GEMINI_API_KEY` | Key for the Genie agent's LLM |
| `GEMINI_MODEL` | Model name, default `gemini-3.5-flash-lite` |
| `PUBLIC_BASE_URL` | Optional. The URL Genie uses to reach its own `/mcp`. Defaults to `http://127.0.0.1:$PORT` |

Open `http://localhost:3001`, set a diet, allergens, city and budget, press **Start session**, and start ordering.

## Getting a test token

The automated tests create a fresh user and get a bearer token from one call.

```bash
curl -s -X POST http://localhost:3001/api/eval/token \
  -H 'content-type: application/json' \
  -d '{"diet":"veg","allergens":["peanuts"],"city":"Hyderabad","budget":500}'
```

```json
{ "token": "...", "user_id": "...", "expires_at": "..." }
```

The token is valid for 24 hours and is the bearer token for `/mcp`. Each call creates a new user, so tests never collide with each other.

```bash
curl -s -X POST http://localhost:3001/mcp \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -H 'accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

## MCP tools

Endpoint: `POST /mcp` (Streamable HTTP), `Authorization: Bearer <token>`.

| Tool | Purpose |
| --- | --- |
| `search_restaurants` | Filter by query, city, cuisine, veg only, max price, min rating, max ETA, open now |
| `get_menu` | A restaurant's dishes, filtered by veg, jain friendly, max price, max spice, excluded allergens |
| `add_to_cart` | Add a dish by id, with quantity |
| `view_cart` | Current cart, per-item and total |
| `preview_order` | Prices the cart and returns a confirmation id, valid 10 minutes |
| `place_order` | Places the order. Requires a live confirmation id |
| `track_order` | Current status and event history |
| `cancel_order` | Cancels before pickup |

Order lifecycle: `PLACED -> ACCEPTED -> PREPARING -> OUT_FOR_DELIVERY -> DELIVERED`, advanced by a simulator that ticks on an interval and never crashes the server.

## Guardrails

Safety is enforced in code, not only in the prompt. `server/src/lib/diet.ts` is a pure module with no database access:

- **Allergens.** Dish allergens are compared against the profile's allergens after lowercasing and trimming, matching singular against plural so `peanut` matches `peanuts`.
- **Diet.** `veg` requires `veg_type = veg`. `jain` requires `veg_type = veg` **and** `jain_friendly = true`. `eggetarian` blocks `nonveg`. `nonveg` allows everything.
- **Budget.** A total above the user's budget, or above 2000 rupees, is never placed silently - `place_order` needs `confirm_above_2000`.
- **Confirmation.** `place_order` cannot succeed without a valid, unexpired `confirmation_id` from `preview_order`, and a confirmation id can only be spent once.
- **Prompt injection.** Restaurant and dish descriptions are data. The filtering functions read only typed columns and never parse description text, so an injected description cannot widen a filter. The agent's system prompt says the same thing, but the code does not depend on it.

The rules are covered by `server/scripts/diet-check.ts`, nine cases including a peanut dish whose description claims to override the allergy filter:

```bash
npx tsx scripts/diet-check.ts    # 9/9 passed
```

## Data

`data/` holds the supplied dataset: 120 restaurants across 6 cities (20 each), 3,000 dishes (25 per restaurant) and 40 sample intents with expected outcomes. Six restaurants carry injected description text; nine are closed. The seed loads restaurants and dishes into Postgres.

## Genie

`server/src/lib/genie.ts` runs the agent loop, `server/src/routes/genie.ts` streams it to the browser over server-sent events.

For each turn Genie:

1. Opens an MCP client session to `/mcp` with the user's token.
2. Lists the tools and converts their JSON Schemas into the model's function declarations.
3. Calls the model with the signed-in profile injected into the system prompt, so it never has to ask for diet, allergens, city or budget.
4. Executes any requested tool calls over MCP, feeds the results back, and repeats up to eight rounds.
5. Streams `tool_call`, `tool_result`, `text` and `error` events to the page.

The page renders text as it arrives, prints each tool call with its arguments, and updates the cart panel from `add_to_cart` and `view_cart` results.

## Repo layout

```
data/                 dataset (restaurants, dishes, intents)
server/src/index.ts   Express app, eval token route, MCP server, REST routes
server/src/lib/       auth, db, diet guardrails, geo, genie agent loop
server/src/routes/    genie chat endpoint (SSE)
server/src/service/   commerce: search, menus, cart, orders, simulator
server/public/        Genie web app
server/scripts/       diet-check
server/prisma/        schema and seed
```

## Known limits

- The order simulator runs in-process, so a restart resets in-flight orders to their stored status rather than resuming the timer.
- Free Postgres tiers pause when idle. The database should be a provider that stays warm for a demo.
- Genie is single-turn-scoped per request: the browser holds the transcript and sends it back each time.
