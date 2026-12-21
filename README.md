# ContentPilot AI

ContentPilot AI is a responsive workspace for creating and managing marketing content with Gemini. It includes a real Supabase authentication and persistence path when configured, plus an explicitly labeled browser-only demo workspace.

## Features

- Landing page, protected app shell, responsive navigation and theme switch
- Supabase email/password signup, login, password reset/recovery, persistent sessions and sign-out
- Gemini-backed content, blog and social generation through an Express API
- Editable, copyable and downloadable generated drafts
- Content library with search, type filter, date sort, editing, favorites and confirmed deletion
- Campaign create/edit/delete with description, audience, platform, date and status
- SEO analysis calculated from entered title, description, keyword and content
- Dashboard and usage charts computed from workspace data (no fabricated totals)
- Supabase schema with user-scoped Row Level Security

## Tech stack

React 19, TypeScript, Vite, Tailwind CSS 4, React Router, Lucide, Recharts, Express, Supabase, Gemini, Vitest, Testing Library and Playwright.

## Requirements and installation

Use Node.js 20.19+ or 22.12+ (Node 24 is also supported) and npm.

```powershell
cd contentpilot-ai
npm install
Copy-Item .env.example .env
```

Edit `.env` with the configuration below. Start the frontend and API in separate terminals:

```powershell
npm run dev
npm run server
```

The app is served at `http://localhost:5173`; the API listens on port `8787`.

## Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `GEMINI_API_KEY` | For generation | Private Gemini key, used by the Express server only |
| `GEMINI_MODEL` | No | Gemini model; defaults to `gemini-3.5-flash-lite` |
| `PORT` | No | API port; defaults to `8787` |
| `ALLOWED_ORIGINS` | Production | Comma-separated allowed browser origins |
| `VITE_API_BASE_URL` | Production | Public HTTPS base URL for the separately hosted API; leave empty for the local Vite proxy |
| `VITE_SUPABASE_URL` | For real auth/data | Supabase project URL for the browser client |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | For real auth/data | Supabase public publishable key (or legacy `VITE_SUPABASE_ANON_KEY`; never a service-role key) |
| `SUPABASE_URL` | Production AI auth | Server-side Supabase project URL used to validate bearer tokens |
| `SUPABASE_PUBLISHABLE_KEY` | Production AI auth | Server-side public publishable key (or legacy `SUPABASE_ANON_KEY`) used to validate bearer tokens |

Never put Gemini or Supabase service-role secrets in `VITE_*` variables. `.env` is ignored by Git.

## Supabase setup

1. Create a free project at Supabase.
2. In **Project Settings → API**, replace the example values for `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_URL`, and `SUPABASE_PUBLISHABLE_KEY` in `.env` with your project URL and public publishable key. The `your-project` / `your_supabase_publishable_key` examples are placeholders and will not authenticate. Existing `.env` files may continue to use the `*_ANON_KEY` names.
3. For a new project, run `supabase/schema.sql` in the Supabase SQL Editor. For an existing project, run the applicable files in `supabase/migrations/`; `20261221_create_ai_usage.sql` creates the AI analytics table and `20261221_create_saved_content.sql` creates the content library table. Both migrations configure authenticated grants and user-scoped RLS policies.
4. In **Authentication → Providers**, enable email/password. Configure email confirmation and allowed redirect URLs for localhost and the production domain.
5. Restart Vite (`npm run dev`) and the API (`npm run server`) after editing `.env`. The browser must use the `VITE_*` URL and anon key; never put a service-role key in the frontend.

The browser client reads `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (or legacy `VITE_SUPABASE_ANON_KEY`); the server reads `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` (or legacy `SUPABASE_ANON_KEY`) for AI session validation. Keep each URL/key pair from the same project. A legacy anon key is a three-part JWT with the `anon` role; the newer public key starts with `sb_publishable_`. The sign-in page reports malformed or mismatched legacy-key configuration without displaying the key.

Without Supabase config, use **Continue in demo workspace**. Demo content/campaigns/usage are stored locally in this browser; real account login, cloud storage, and production-authenticated AI are not available.

## Tests and checks

```powershell
npm run build
npm run lint
npm test
npx playwright install chromium
npm run test:e2e
```

Playwright starts the app and API automatically. E2E uses a mocked Gemini error response to avoid consuming API quota.

## Deployment

Deploy `dist/` to Vercel (or another static host). Deploy `server/index.js` to a Node.js host with the production variables above, including both server-side Supabase settings and `ALLOWED_ORIGINS` for the live HTTPS origin. Set `VITE_API_BASE_URL` to the backend’s HTTPS base URL when building the frontend; the Vite proxy is only for local development. In Supabase, add the deployed HTTPS origin and auth callback URLs. Follow [docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md).

For GitHub, create a repository, add this project as the local repo, ensure `.env` is not tracked, push the branch, and configure GitHub Actions. Never push API keys. The included workflow builds, lints, runs unit tests and Playwright.

## Known limitations

- Supabase and Gemini have not been verified against live credentials in this workspace; credentials and account setup are required.
- Demo workspace persistence is browser-local and is not user-isolated cloud storage.
- SEO readability is a heuristic estimate; SEO checks are rule-based rather than a search-ranking prediction.
- API rate limits use in-memory per-process counters; use a shared limiter for multi-instance production hosting.
- The SQL schema currently records usage events after successful client generation; usage can be absent if a database insert fails (the UI reports it).
- This project does not publish to social platforms or execute campaigns.
