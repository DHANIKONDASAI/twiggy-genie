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
