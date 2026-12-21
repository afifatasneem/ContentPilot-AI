# Test report

Run the following checks after changes:

```powershell
npm run build
npm run lint
npm test
npm run test:e2e
```

The unit suite covers landing/auth states, protected routes, demo generation/save/library/delete flow, and deterministic SEO calculations. The Playwright suite covers protected routing/demo access, SEO metric updates, and the missing-Gemini error path (mocked so the test cannot consume provider quota).

Live Supabase authentication/database and live Gemini requests require project credentials and are not represented as verified by these automated tests.

## Latest local run

- Production build: passed.
- Oxlint: passed.
- Vitest: 7 tests passed.
- `npm audit --omit=dev`: 0 vulnerabilities.
- API probes: health returned `200`; malformed JSON returned `400`; missing Gemini configuration returned `503`.
- Playwright: one isolated protected-route/demo smoke test passed. Later full-suite and SEO browser attempts did not complete because local Edge/Node processes exited or ran out of memory (`1455` / V8 allocation failures). Chromium download stopped at `ENOSPC`; rerun the suite on a machine with sufficient memory/disk or in CI.
