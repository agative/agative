# Agative — Backend API

Fastify + TypeScript API for the Agative AI design agent. Deploys to **Railway**, stores data in **Supabase**, and runs the design agent through **OpenRouter** (`anthropic/claude-haiku-4.5`).

## Stack

| Concern | Choice |
|---|---|
| Server | Fastify 5 (TypeScript, ESM) |
| LLM | OpenRouter → Claude Haiku 4.5 (`src/lib/openrouter.ts`) |
| DB | Supabase (service-role, server-side) |
| Validation | Zod |
| Hosting | Railway (Nixpacks) |

> **LLM note:** OpenRouter is an OpenAI-compatible gateway, so calls go to `/api/v1/chat/completions` rather than the Anthropic SDK. All LLM I/O is isolated in `src/lib/openrouter.ts` — to call the Anthropic API directly instead, swap that one file for `@anthropic-ai/sdk`.

## Project layout

```
src/
  server.ts            # entrypoint (listen + graceful shutdown)
  app.ts               # Fastify factory: plugins + routes
  env.ts               # zod-validated environment
  plugins/supabase.ts  # Supabase client decorator
  lib/openrouter.ts    # OpenRouter chat client (swap point for Anthropic SDK)
  services/agent.ts    # the design agent: prompt -> brand kit
  schemas/generate.ts  # zod request/response schemas
  routes/
    health.ts          # GET  /health
    generate.ts        # POST /api/generate
    waitlist.ts        # POST /api/waitlist
supabase/schema.sql    # tables + RLS
```

## Endpoints

| Method | Path | Body | Notes |
|---|---|---|---|
| `GET` | `/health` | — | Health check (Railway uses this) |
| `POST` | `/api/generate` | `{ "prompt": string }` | Runs the agent → returns `{ id, brandKit }`. 10/min/IP |
| `POST` | `/api/waitlist` | `{ "email": string, "source"?: string }` | Adds to waitlist. 5/min/IP |

**Example**

```bash
curl -s localhost:8080/api/generate \
  -H 'content-type: application/json' \
  -d '{"prompt":"A futuristic cyberpunk dog coin named NEON on Solana"}' | jq
```

Returns:

```json
{
  "id": "…",
  "brandKit": {
    "name": "Neon", "ticker": "NEON", "tagline": "…",
    "palette": { "background": "#…", "primary": "#…", "accent": "#…", "text": "#…" },
    "fonts": { "display": "…", "mono": "…" },
    "logoConcept": "…", "socialBio": "…", "memeIdeas": ["…","…","…"]
  }
}
```

## Local development

1. **Install** (Node ≥ 20):
   ```bash
   npm install
   ```
2. **Configure** — copy `.env.example` → `.env` and fill in:
   - `OPENROUTER_API_KEY` (https://openrouter.ai/keys)
   - `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` (Supabase → Project Settings → API)
3. **Create tables** — run `supabase/schema.sql` in the Supabase SQL editor.
4. **Run**:
   ```bash
   npm run dev        # tsx watch, pretty logs
   ```
5. **Type-check / build**:
   ```bash
   npm run typecheck
   npm run build && npm start
   ```

## Deploy to Railway

1. Create a Railway project from this repo (root = `backend/`, or set the service root directory).
2. Railway auto-detects Nixpacks → runs `npm install`, `npm run build`, then `npm run start`.
3. Set environment variables in the Railway service:
   - `NODE_ENV=production`
   - `OPENROUTER_API_KEY`, `OPENROUTER_MODEL` (optional, defaults to `anthropic/claude-haiku-4.5`)
   - `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`
   - `CORS_ORIGINS=https://agative.xyz,https://www.agative.xyz`
   - `PORT` is provided by Railway automatically.
4. Health check path is `/health` (configured in `railway.json`).

## Security notes

- The **service-role** Supabase key bypasses RLS — it lives only on the server, never in the frontend.
- Tables have RLS enabled with no public policies, so the anon key can't touch them.
- `trustProxy` is on so rate-limiting sees the real client IP behind Railway's proxy.
- Add the deployed Railway URL to the frontend's fetch base URL when wiring up the UI.
