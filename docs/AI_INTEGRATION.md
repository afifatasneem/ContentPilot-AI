# AI integration

## Request path

The browser posts a bounded prompt to `POST /api/generate`; it never receives the Gemini API key. The server validates the prompt length, applies per-IP rate limiting, validates a Supabase bearer token when server Supabase configuration is present, and calls the configured Gemini model.

## Setup

Set `GEMINI_API_KEY` on the Node server and optionally `GEMINI_MODEL` (defaults to `gemini-2.5-flash`). For production, also configure `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` (or legacy `SUPABASE_ANON_KEY`), and `ALLOWED_ORIGINS`. Never use the Supabase service-role key in the browser or for user-facing API authentication.

The API reads `.env` when its Node process starts. Restart `npm run server` after changing `GEMINI_API_KEY` or `GEMINI_MODEL`. `GET /api/health` reports whether a key is loaded and the active model, but never returns the key. If Gemini rejects a generation request, the server logs the provider HTTP status and a redacted provider message; the API response includes the same safe diagnostic.

When configuration is missing, the endpoint responds with a useful error; it does not return placeholder AI output. Blog, generator and social tools display provider errors and do not save failed generations.

## Usage analytics

After generation succeeds, the signed-in client writes an `ai_usage` record using the user's Supabase session and RLS. Demo usage is stored locally. If usage persistence fails, generated text remains available and an analytics warning is displayed.
