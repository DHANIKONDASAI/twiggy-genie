# Architecture

## Three processes, one contract

```
Browser (Genie UI)
   |  POST /api/genie/chat  (SSE)
   v
Express app ------------------------------------.
   |                                            |
   |  MCP client over Streamable HTTP           |  REST
   v                                            v
/mcp  (MCP server, per-user bearer auth)     /api/eval/token
   |                                            |
   v                                            v
commerce service  ------------------------>  Postgres (Prisma)
   |
   +-- order status simulator (interval tick)
```

The important line is the one between the Express app and `/mcp`. Genie is not a privileged caller. It authenticates like any other MCP client and speaks the protocol, so:

- the MCP server is on the hot path of every Genie request, not a side door;
- a bug in the tool contract shows up in the web app immediately;
- an external assistant (Claude Desktop, Cursor, MCP Inspector) gets exactly the behaviour Genie gets.

## Auth

`POST /api/eval/token` validates a profile with zod, creates a user row, mints an opaque token and stores its hash with a 24 hour expiry. Every `/mcp` request resolves `Authorization: Bearer <token>` to exactly one user; tools read the user from that resolution, never from the request body. A token can only ever see its own cart and orders.

## The MCP server

Built per request with the official TypeScript SDK: one `Server` instance bound to one resolved user, connected to a `StreamableHTTPServerTransport`. The route passes the already-parsed body to `handleRequest(req, res, req.body)` and awaits `server.connect(transport)`.

Tool inputs are zod schemas. `zodToJsonSchema()` produces the JSON Schema the client sees, so validation and the advertised contract cannot drift apart. Tool results are returned as JSON text content.

## Confirmation flow

`preview_order` prices the cart, writes a confirmation row with a 10 minute expiry and returns its id. `place_order` requires that id, checks it belongs to the same user, checks it has not expired and has not already been consumed, then marks it consumed as it creates the order. A second `place_order` with the same id fails.

This is what makes "the agent cannot spend money without a preview" a property of the system rather than a property of the prompt.

## Guardrails

`server/src/lib/diet.ts` is pure: given a dish and a user profile it returns `{allowed: true}` or `{allowed: false, reason}`. It reads typed columns only - `veg_type`, `jain_friendly`, `allergens` - and never description text, so injected content has no path into a filter decision.

Every path that puts a dish in front of a user or into a cart goes through it: `get_menu` and `add_to_cart`. The reason string is turned into a human sentence by `rejectionMessage`, which is what the agent gets back and relays.

Budget is separate: `preview_order` returns the total and a flag when the total exceeds 2000 or the user's budget, and `place_order` refuses to proceed without `confirm_above_2000`.

## The agent loop

`server/src/lib/genie.ts`:

1. Connect an MCP `Client` to `/mcp` with the user's token.
2. `tools/list`, then convert each `inputSchema` into a model function declaration. The converter keeps `type`, `description`, `enum`, `properties`, `required`, `items` and `anyOf`, and drops everything else, because model tool schemas are a narrower dialect than JSON Schema.
3. Build `contents` from the browser's transcript.
4. Loop: call the model, and if it returns `functionCall` parts, run each one over MCP, append `functionResponse` parts, and call again. Text parts are emitted as they appear. The loop stops when the model answers without a tool call, or after eight rounds.
5. Close the MCP session.

The user's diet, allergens, budget, city and address are read from the database and appended to the system prompt, so the agent starts every conversation already knowing them.

## Streaming

`POST /api/genie/chat` writes server-sent events: `tool_call` (name and arguments), `tool_result` (parsed result), `text`, `error`, `done`. The browser parses the stream incrementally, appends text to the current bubble and renders each tool call as a chip. The cart panel is fed from `add_to_cart` and `view_cart` results, so what the user sees is the actual tool output rather than a parallel client-side cart.

## Simulator

A single interval ticks orders that are not yet `DELIVERED` or `CANCELLED`, advancing them along `PLACED -> ACCEPTED -> PREPARING -> OUT_FOR_DELIVERY -> DELIVERED` once each status has been held for its dwell time. Every transition writes an order event row. The whole tick is wrapped in a try/catch: a bad order must never take the server down.

## Data model

```
User      id, email, password_hash, address, city, lat, lng, diet, allergens[], budget?, mcp_token, token_expires
Restaurant id, name, city, cuisine, description (untrusted), lat, lng, rating, open_hours, is_open, price_band
Dish      id, restaurantId, name, veg_type, jain_friendly, spice_level, allergens[], price, prep_minutes, rating
Cart      id, userId, createdAt              CartItem  id, cartId, dishId, quantity, unit_price
Order     id, userId, status, total, etaMinutes, createdAt
OrderItem id, orderId, dishId, quantity, unit_price
OrderEvent id, orderId, status, createdAt    <- the lifecycle log the simulator appends to
Confirmation id, userId, cartHash, total, expiresAt, consumedAt?
```

Why it looks like this:

- `allergens` and `jain_friendly` live on the dish, not on a tag table, because the guardrail check is per dish and runs on every add-to-cart.
- `budget` is nullable: a profile without a budget simply skips that check.
- `Confirmation` is a row rather than a signed string so it can be expired, consumed once and audited.
- `OrderEvent` makes the status history replayable instead of a single mutable column.

## Trade-offs

- **Postgres + Prisma over Mongo.** The filters (price range, rating, veg, cuisine) and the cart/order joins are relational, and Prisma gives a typed schema the seed script can rely on.
- **MCP built per request, in-process.** One deployment, but Genie still goes through the real protocol with a real bearer token, so a contract bug shows up immediately. The cost is a `Server` object per request instead of a long-lived one.
- **Confirmation rows in the database with a TTL and single use**, instead of signing a cart hash. Slower than a stateless signature, but revocable and inspectable.
- **Guardrails in code, not in the prompt.** The model can be talked around; `diet.ts` cannot. Prompt text is a hint, the check is the contract.
- **Interval-based simulator in the same process** rather than a queue. Right size for a demo, and it means `track_order` is always consistent with the clock.
- **Single-file vanilla front end** instead of React. No build step and it deploys anywhere, at the cost of a component model.
- **Free-tier hosting** (Render web service + Aiven Postgres) with a keep-alive ping instead of paid infrastructure, so the link stays up until 31 Jan.
