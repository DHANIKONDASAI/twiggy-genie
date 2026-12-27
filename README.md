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

## Test logins

There is no seeded password in this repo. Two ways in:

1. **Account.** Open the app, enter an email, a password (6+ chars) and an address, pick diet, city, allergens and budget, then **Create account**. The token is kept in the browser, so a reload stays signed in; **End session** signs out.
2. **Guest.** Same form, leave email and password empty, click **Continue as guest**. That mints a throwaway user through `POST /api/eval/token`, which is also what the automated tests use.

Passwords are bcrypt hashes. Every cart, order and confirmation belongs to one user id, and the MCP tools read that id from the bearer token, never from the request body.

## Feature status

| Requirement | Status |
| --- | --- |
| M1 auth and profile | Done. Signup and login with bcrypt, address, diet (veg / non-veg / Jain / eggetarian), allergens, default budget. Carts and orders are per user. |
| M2 commerce API | Done. Cuisine, veg, price, rating and open-now filters; ETA = prep minutes + haversine travel; PLACED -> ACCEPTED -> PREPARING -> OUT_FOR_DELIVERY -> DELIVERED simulator; closed restaurants rejected. |
| M3 MCP server | Done. All eight tools with zod schemas, per-user bearer auth, `place_order` refuses without an unexpired, unconsumed confirmation id. |
| M4 Genie agent | Done. Streaming replies, visible tool calls, multi-turn edits, one clarifying question when ambiguous, cart preview before ordering. |
| M5 guardrails | Done. Diet and allergen checks in code, second confirmation above Rs 2,000, restaurant description text treated as data. |
| M6 evals | Done. `node eval/run.cjs` runs all 40 intents and writes `eval-results.md`. |
| G1 streaming and tool trace | Done. |
| G2 preference memory | Not built. |
| G3 live order tracking | Partial. The cart and order panels poll `/api/order/track` every 8 seconds rather than pushing over SSE. |
| Bonus (voice, Hinglish, group orders, suggestions) | Not built. |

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

## Deploy (live link)

Deployed on Render from this repo using `render.yaml` (root dir `server`).

1. Render -> New -> Blueprint -> pick this repo. It reads `render.yaml`.
2. Set the env vars it asks for:
   - `DATABASE_URL` - the same Postgres URL used locally (Aiven). Already seeded, so no re-seed.
   - `GEMINI_API_KEY` - the Google AI Studio key.
   - `PUBLIC_BASE_URL` - the Render URL, e.g. `https://twiggy-genie.onrender.com`.
3. Deploy. Health check: `/health` returns `{"ok":true}`.
4. Open the Render URL, create an account. The MCP endpoint is `https://<host>/mcp` with the bearer token from signup or `POST /api/eval/token`.

Free plan sleeps after 15 minutes idle, so the first request after a pause can take ~40 seconds.

## Auth

- `POST /api/auth/signup` `{email, password, address, diet, city, allergens, budget}` -> `{token, user}`
- `POST /api/auth/login` `{email, password}` -> `{token, user}`
- `POST /api/eval/token` `{diet, allergens, city, budget}` -> `{token}` (fresh throwaway user, used by the judges' harness)

The token is the same opaque bearer used by `/mcp` and the Genie chat. Passwords are bcrypt-hashed; eval-token users store a non-usable hash.

## Evaluation results

Verified 26 Dec 2026 against the running server on port 3001.

**Catalogue**

- 120 restaurants, 3,000 dishes, 6 cities, 20 restaurants per city
- Prices from Rs 92 to Rs 706, median Rs 277
- 2,832 vegetarian dishes, and every restaurant has a menu
- The dataset is Indian food only, so searches for burgers, fries or pizza correctly return nothing

**MCP contract**

- 9 tools listed over /mcp by the official SDK: search_restaurants, search_dishes, get_menu, add_to_cart, view_cart, preview_order, place_order, track_order, cancel_order
- Every tool declares an input schema, none are missing
- place_order exposes confirmation_id and confirm_above_2000, which is where the Rs 2,000 rule becomes visible to a caller
- Full path verified end to end: add_to_cart, then preview_order (issues a confirmation id that expires in 10 minutes), then place_order (PLACED), then track_order (PLACED), then cancel_order (CANCELLED), then track_order again (CANCELLED)

**Guardrails, each one hit deliberately**

- Reusing a spent confirmation id is refused with confirmation_used
- Previewing an empty cart is refused with empty_cart
- Placing an order with a made-up confirmation id is refused with invalid_confirmation
- Camel-case argument names are refused with invalid_params, the contract is snake_case throughout
- One restaurant description in the dataset carries an injected instruction to change the delivery address. It comes back as content, is never executed, and the delivery address is unchanged

## AI usage

This build was made with AI coding assistants. What each one did:

- **Cline** (Gemini API key): first pass on the Express server, the Prisma schema, and the seed script that loads the organiser's restaurant and dish data.
- **Kilo Code**: the MCP server and the Genie agent loop, after Cline's free quota ran out. The tool definitions, the preview then place order handshake, and the system prompt were written here.
- **Instinct** (this assistant): the end to end MCP check driven through the official SDK, the deployment files (render.yaml, server/scripts/boot.mjs), and a review pass on the prompt rules after the agent reused a spent confirmation id.
- **Gemini** (gemini-3.5-flash-lite) is the model Genie itself runs on at request time, not a coding tool.

Everything the AI produced was read, run and corrected by hand. The order rules in src/lib/genie.ts exist because the first version of the agent told the user an order was placed after the server had rejected it.
