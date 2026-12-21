# Project architecture

## Runtime shape

- `src/App.tsx` contains router composition and the current page components.
- `src/lib/backend.ts` creates the optional browser Supabase client and centralizes user-scoped content, campaign and usage persistence. If no Supabase session is active, it uses the browser-only demo store.
- `src/lib/seo.ts` contains deterministic SEO measurements and rule-based suggestions.
- `src/components/AnalyticsCharts.tsx` holds the Recharts visualizations and is loaded lazily to keep the initial bundle smaller.
- `server/index.js` exposes health and Gemini generation endpoints. It validates requests, rate limits requests, restricts CORS, checks Supabase bearer tokens when configured, and holds the Gemini key server-side.
- `supabase/schema.sql` creates profile, saved-content, campaign and AI-usage tables with user-scoped RLS.

## Data flow

1. Supabase Auth provides a persistent client session.
2. The browser sends the session bearer token with AI generation requests.
3. The Node API validates that token using Supabase Auth before calling Gemini when server Supabase variables are configured.
4. Successful generation events and saved content/campaigns are written to the Supabase tables with the authenticated `user_id`; RLS is the final data boundary.
5. With no Supabase session, the deliberately labeled demo uses namespaced browser storage and does not provide account security or cross-device sync.

## Production boundaries

The browser uses only the Supabase public anon key. Gemini secrets must be server-side. Production AI requests require server-side Supabase URL/key configuration; set the allowed frontend HTTPS origin explicitly.
