# LeadFlow

**Claude does the thinking. LeadFlow manages the business.**

A lightweight CRM (leads, companies, pipeline, follow-ups, reports) whose data you can also drive in plain English from Claude, through a remote **MCP** server. The app contains **no AI of its own**: no LLM API keys, no AI SDKs. You bring your own Claude subscription and connect it as a custom connector.

> **Status of this code: written, not yet run.** It was authored in a sandbox with no network access, so nothing has been installed, built, deployed, or connected to a real Supabase project or to Claude. See [What has and hasn't been verified](#what-has-and-hasnt-been-verified). Expect a short first-run shakeout.

---

## Architecture

```
 Claude (your subscription)
        │  MCP · Streamable HTTP (JSON-RPC over HTTPS)
        ▼
┌───────────────────────── Next.js 15 app (Vercel) ─────────────────────────┐
│  /api/mcp/<MCP_SECRET>   ← MCP server (official TS SDK, stateless)        │
│  /api/leads · /followups · /settings   ← REST API (cookie-session auth)   │
│  UI: server components read data, client components mutate via REST       │
│                    └──────────── src/lib/db.ts ────────────┘              │
│            one shared data layer used by BOTH the UI/REST and MCP         │
└────────────────────────────────────┬──────────────────────────────────────┘
                                     ▼
                      Supabase Postgres (service-role key, server only)
```

- **One data layer, three entry points.** `src/lib/db.ts` is the only code that touches the database. The REST API, server-rendered pages and MCP tools all call it, so a lead Claude creates is exactly what the UI shows, and validation (`src/lib/validation.ts`) is shared.
- **Single deployment.** The MCP server is a route in the same Next.js app, so Vercel hosts both (Vercel is a public HTTPS host and works as the "compatible host" for MCP). No second service to run.
- **Stateless MCP.** A fresh MCP server is built per request (`sessionIdGenerator: undefined`), which is the right model for serverless.

## Stack

Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS · Lucide · Recharts · Sonner (toasts) · Supabase Postgres · `@modelcontextprotocol/sdk` · Zod.

**Note on shadcn/ui:** the shadcn CLI needs network access, so instead of generating its files the UI uses a small hand-written component set (`src/components/ui.tsx`: Card, Button, Modal, Badge, …) in the same style (Tailwind tokens, Lucide icons). You can run `npx shadcn@latest init` later and swap components in if you prefer.

---

## Setup

### 1. Supabase
1. Create a project at supabase.com.
2. SQL Editor → run `supabase/migrations/001_schema.sql`.
3. *(Optional)* run `supabase/seed.sql` for clearly-labelled demo data (`[DEMO]` notes, `example.com` emails, "(Demo)" companies). Remove it with the two `delete` statements in the file header.
4. Project Settings → API: copy the **Project URL** and the **service_role** key.

### 2. Environment
```bash
cp .env.example .env.local
```
Fill in `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `APP_PASSWORD`, and generate two secrets:
```bash
openssl rand -hex 32   # → SESSION_SECRET
openssl rand -hex 32   # → MCP_SECRET
```
The service-role key is **server-only**; nothing in the code prefixes it with `NEXT_PUBLIC_`.

### 3. Run locally
```bash
npm install
npm run dev          # http://localhost:3000  (log in with APP_PASSWORD)
npm run typecheck
```

### 4. Deploy (Vercel)
1. Push to GitHub (`.env*` files are git-ignored, so no secrets are committed).
2. Import the repo in Vercel (framework: Next.js, no config needed).
3. Add the environment variables from `.env.example` in Project → Settings → Environment Variables.
4. Deploy. Your MCP endpoint is `https://<your-domain>/api/mcp/<MCP_SECRET>`.

---

## Connect Claude

1. In Claude: **Settings → Connectors → Add custom connector**. (Availability of custom connectors depends on your Claude plan.)
2. Name: `LeadFlow`. URL: `https://<your-domain>/api/mcp/<MCP_SECRET>`.
3. Enable the connector in a chat, then try:

> Add a new customer named Rahul Sharma from ABC Technologies. His email is rahul@example.com. He is interested in a software subscription worth 25000 rupees. Add him as a new lead and create a follow-up for Monday.

Expected: Claude calls `create_lead`, then `create_followup` (resolving "Monday" to a `YYYY-MM-DD` date). Open LeadFlow → **Leads** shows Rahul; **Follow-ups** shows the task; change his status by hand on the lead page and it persists.

### Tools
| Tool | Purpose |
|---|---|
| `create_lead` | Create a lead; the company is found-or-created |
| `get_leads` | List with `status`, `query`, `page`, `page_size` |
| `get_lead` | By `lead_id`, `email` or `name`; returns matches to choose from if a name is ambiguous |
| `update_lead` | `lead_id` + `fields` |
| `delete_lead` | **Two-step**: without `confirm: true` it deletes nothing and returns a preview |
| `create_followup` | `lead_id`, `title`, `notes`, `due_date` (YYYY-MM-DD) |
| `get_followups` | Date range, completed flag, overdue-only |
| `complete_followup` | `followup_id` |
| `get_dashboard_stats` | Totals, new leads, won, pipeline value, conversion rate |
| `get_sales_pipeline` | Count and value per stage |

Every tool executes a real Supabase query via `src/lib/db.ts`; none return canned data.

---

## Tests

### Automated MCP smoke test
```bash
MCP_URL=https://<your-domain>/api/mcp/<MCP_SECRET> npm run test:mcp
```
Checks: wrong secret → 401; `initialize`; all 10 tools listed; invalid email rejected; create → get → search → follow-up → update → stats/pipeline → complete; unknown lead id errors cleanly; **unconfirmed delete deletes nothing**; confirmed delete removes the lead. It creates one `ZZ Smoke Test …` lead and removes it at the end.

### Manual test cases
| # | Case | Expected |
|---|---|---|
| 1 | Log in with wrong / right password | Error / dashboard |
| 2 | Visit `/leads` logged out | Redirect to `/login` |
| 3 | Add lead (valid) | Toast, appears in table and Overview |
| 4 | Add lead with bad email / empty name | Inline error, nothing saved |
| 5 | Edit lead, clear its company | Saved; company shows "—" |
| 6 | Delete lead from table | Confirm dialog, then removed |
| 7 | Search "acme"; filter by status; sort by deal value; page through | Results update via URL params |
| 8 | Drag a card to another Kanban column | Persists after reload; activity logged; reverts + error toast if the API fails |
| 9 | Follow-ups: tick complete, switch tabs, create, delete | Moves between Upcoming / Overdue / Completed |
| 10 | Reports page | Charts match the leads in the database |
| 11 | Settings: save profile / business / preferences | Persist after reload |
| 12 | Claude scenario above | See "Connect Claude" |
| 13 | Open the app in a private window | Requires login |
| 14 | Mobile width (≈380px) | Drawer navigation, scrollable tables/board |

## Security model

- **No AI keys or SDKs** in the app.
- **Web UI**: one shared password (`APP_PASSWORD`) → HMAC-signed, `httpOnly`, `SameSite=Lax`, 7-day session cookie, enforced by middleware on every page and `/api/*` route.
- **MCP endpoint**: bearer-style secret in the URL path (compared in constant time), or `Authorization: Bearer <secret>`. Claude's connector form doesn't allow custom headers, hence the path secret. Treat the URL like a password; rotate by changing `MCP_SECRET`.
- **Database**: RLS is enabled on every table with *no* policies and `anon`/`authenticated` privileges revoked, so the public Supabase keys can't read or write anything. Only the server's service-role key can.
- **Input validation**: Zod schemas on every REST body and MCP tool input; LIKE wildcards escaped in searches.
- **Destructive actions**: `delete_lead` requires an explicit `confirm: true`; the UI uses a confirm dialog.

## Known limitations

- **Single tenant.** One owner, one shared password, one MCP secret. The `users` table and `assigned_to` exist, but there is no per-user login, so "no cross-user data access" is satisfied by there being one account, not by per-user isolation. Multi-user means Supabase Auth, an `owner_id` on each table, and real RLS policies.
- **Secret-in-URL** auth for MCP is pragmatic, not best practice (URLs can land in logs). The upgrade path is OAuth, which the MCP spec supports.
- No login rate limiting beyond a 400 ms delay.
- Stats and reports aggregate in application code over up to 10,000 leads; move to SQL views/RPC beyond that.
- The Pipeline page shows the 100 most recently updated leads; the leads search covers name, email, phone and company only.
- Company records are created from leads; there is no standalone company editor yet.
- Settings "preferences" currently affect only the default lead source.
- "Last contacted" is edited manually; it isn't auto-updated by activity.
- Drag-and-drop uses native HTML5 DnD; touch devices use the per-card stage selector.

## What has and hasn't been verified

| | |
|---|---|
| All source files written; local imports all resolve | ✅ checked |
| TypeScript **syntax** parses cleanly; `test-mcp.mjs` passes `node --check` | ✅ checked |
| `npm install`, `next build`, type-check against real dependency types | ❌ not run (no network) |
| SQL migrations run on a real Postgres | ❌ not run |
| MCP server answering real requests; `npm run test:mcp` | ❌ not run |
| Deployed on Vercel | ❌ not deployed |
| Connected to Claude as a custom connector | ❌ not connected |
| UI visually checked in a browser / on mobile | ❌ not seen |

**Most likely first-run snags** (small, but unverified): the exact import path/export name of the SDK's web-standard Streamable HTTP transport (`@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js`) in the installed version; minor TypeScript strictness errors from `npm run typecheck`; Supabase embed names (`company:companies(...)`, `owner:users(...)`) if you alter the foreign keys.
