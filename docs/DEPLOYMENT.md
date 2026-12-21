# Deployment

## Frontend
Run `npm run build` and deploy `dist/` to Vercel or Netlify. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (or legacy `VITE_SUPABASE_ANON_KEY`) for Supabase, and set `VITE_API_BASE_URL` to the Node API’s HTTPS origin.

## Backend
Deploy `server/index.js` to a Node.js host. Set `GEMINI_API_KEY`, `GEMINI_MODEL`, `PORT`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` (or legacy `SUPABASE_ANON_KEY`), and `ALLOWED_ORIGINS` to the frontend HTTPS origin. The production API rejects generation requests unless the user's Supabase bearer token is valid.

## Supabase
Run `supabase/schema.sql`, enable email/password auth, and configure allowed callback URLs.

## GitHub and HTTPS release checklist

1. Initialize a Git repository, verify `.env` is ignored, and push the source and lockfile to a private or public GitHub repository.
2. Add the frontend and Node API as separate deployments; configure the environment variables in the corresponding host dashboards (never commit them).
3. Configure the Node host with `ALLOWED_ORIGINS=https://<your-frontend-domain>` and the required Supabase/Gemini values. Set `VITE_API_BASE_URL=https://<your-api-domain>` when building the frontend.
4. Attach/enable the hosting provider's HTTPS certificate for both domains, then use only HTTPS URLs in Supabase redirect/origin configuration.
5. Add the production frontend URL to Supabase Auth's site URL and redirect allow-list; verify signup confirmation and password recovery links.
6. Confirm the API health response, sign in, save content, and request a Gemini generation; inspect GitHub Actions for build/lint/unit/E2E results.

Use the actual domains assigned by the hosting providers; no deployment URL is assumed here.
