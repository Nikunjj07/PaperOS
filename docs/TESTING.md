# Verification
Record actual runs in PROGRESS. Keep hardware observations separate.

With Node 24 and dependencies installed, run in order:

```sh
pnpm lint
pnpm test
pnpm build
pnpm typecheck
pnpm e2e
pnpm audit --prod
```

Do not run `tsc` while Next is regenerating `.next/types`. Chrome stable must be installed for Playwright (override `PLAYWRIGHT_CHANNEL` for another installed channel). Leave loopback ports 3111 and 3112 free. Browser tests start the production build and a separate test-only HTTP process on loopback. They override Supabase variables in that process, never require an existing database, and generate disposable data and screenshots under `test-results/`.

* Vitest: reference packets, flow decoding and corruption, model matching, timeout, simulated GATT order, concurrent send rejection, disconnects, binary packing, dithering, graphemes, measured layout, QR decoding via jsQR, height, music URLs, dates, field and block limits, Sharp normalization, metadata removal and invalid files.
* PostgreSQL integration: `tests/unit/mail.test.ts` loads the migration in PGlite with isolated roles, minimal auth/storage schemas, anonymous denial, owner mismatch, duplicate and rate handling, queue ordering, parallel requests, lease expiry, stale attempts, uncertain recovery and archive. PGlite serializes statements; test independent real connections in a staging Supabase project before production.
* Playwright: `tests/fixture.mjs` emulates the HTTP contracts for Auth, PNG storage and PostgREST with the actual SQL function running in PGlite. Fake GATT is injected by Playwright. Verify desktop and narrow forms, delivery, privacy, count refresh, interrupted writes and reprints. Never use real letters in screenshots.
* External: use DEPLOYMENT.md for real RLS, authentication and Storage, then HARDWARE.md for Windows Chrome/Edge and Android Chrome, printed samples and QR scan. Browser tests cannot establish these results.
