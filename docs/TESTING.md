# Verification

For an authorised hosted newspaper test, use `npx tsx@4.21.0 --env-file=.env.local scripts/verify-music.ts --live Newspaper`. The script creates a disposable mailbox and a synthetic Personal Gazette, checks the `continue_strip` RPC during a simulated transfer and cleans up the fixture. It never connects to Bluetooth or publishes journal notes.

To rerun the newspaper checks, build with `pnpm build`, then run `pnpm exec playwright test -g newspaper`. The browser fixture uses a loopback Supabase contract and simulated Bluetooth. `pnpm exec vitest run tests/unit --maxWorkers=2 --testTimeout=15000` limits CPU contention during canvas tests. The SQL tests include a public-edition row with nested private notes and require PostgreSQL to reject it.

The Paper Post: use isolated RSS, weather, currency, Wikipedia and xkcd fixtures. Check all five mastheads, IST numbering and Sundays, missing sources, snapshot replay, tamper rejection, private attachments and byte-for-byte strip reconstruction in both raster modes. Browser fixtures cover the calendar, local journal, downloads, invitation gate, scheduling and owner controls. PGlite enforces archive access, immutable rows, live print tokens, stale recovery and confirmation. On real paper, verify the QR links, upside-down answer, handwritten lines and tear-off fortune, then try a multi-strip issue with manual cooling checks. Confirm only after inspecting every strip.

Sending limits: local PostgreSQL redeems an invitation before migrating and checks access with the new defaults. It covers consecutive sends, failed writes, duplicates, scheduled submissions, competing requests, edits, replacements, daily and weekly resets in IST, lifetime caps, disabled limits and mailbox capacity. Browser tests exercise presets and custom limits at mobile width, then check daily, weekly and lifetime errors on the same open review. Verify HTTP 429, `Retry-After` only for timed limits, and continued PNG download. Run the hosted verification below only after installing the limits migration; the disposable mailbox checks that a second reservation can follow immediately and lowering a weekly limit preserves usage.

Invitation checks: isolated PostgreSQL exercises owner and role restrictions, single redemption, replacement, revocation, expiry, rate limiting and gated queue writes. Browser fixtures use separate owner and guest contexts, verify public download, code reuse denial and loss of access from an open review. `verify-music.ts --live` now creates and revokes a disposable invitation inside the isolated mailbox and removes its redemption counter. Run hosted checks only with approval and the invitation migration installed.

Miniature Comic Strips: unit fixtures cover attribution binding, source restrictions, wide strips, bounded retries and hover text. Browser fixtures exercise picking, shuffling, preserving a note after failure and reviewing at 360 px. With hosted test authorization, append `Comic` after `--live` in the verification command below for a disposable mailbox round trip. The [digital proof](comic-proof.png) is a monochrome adaptation of [Pando](https://xkcd.com/2715/) by Randall Munroe ([CC BY-NC 2.5](https://creativecommons.org/licenses/by-nc/2.5/)).

Pocket Planetarium: regenerate the digital proof with `npx tsx@4.21.0 scripts/planetarium-proof.ts docs/planetarium-light-dark-illustrated.png`. The four samples show both Star Map themes, Moon Memory and Solar System Snapshot with names for 2024-02-14 21:42 UTC+05:30 in Delhi. Paper edges are simulated. Tests cover lunar phases, latitude, equivalent instants, dark raster coverage at three margins, appearance validation, optional planet labels and mobile review. Check physical clarity and print-head temperature separately.

Browser fixtures decode the mailbox QR, load sender and archive downloads as PNG and PDF, verify paper dimensions, and test the favourite filter. The hosted verification script below accepts an optional quoted sky template after `--live`, and checks saved stationery plus favourite add/filter/remove.

Location Souvenirs: unit tests exercise template limits, coordinate validation and independent photo/map round trips with isolated storage. Browser fixtures use a synthetic vector tile and search result. For a live data check, search Delhi or enter `28.6139, 77.2090`, name the place, switch templates, and review without sending. Search and tile availability depend on external services.

With explicit live authorization and hosted credentials in `.env.local`, run `npx tsx@4.21.0 --env-file=.env.local scripts/verify-music.ts --live`. This runs local server code against a disposable hosted mailbox. It exercises a synthetic database confirmation without connecting to a device and removes the fixture in `finally`. It does not verify a deployed UI or physical delivery.

Music Memories: run `pnpm test` for calendar dates, length limits, Surprise exclusion and decoding a rendered Spotify QR. Run `pnpm build` then `pnpm e2e` for widths from 360 to 1440 px, a mobile receipt with synthetic artwork, manual metadata, dedication, listening date, place and memory, plus owner confirmation and archived PNG recovery. The fixture simulates Bluetooth. Physical acceptance still requires the owner to print a receipt and scan the QR on paper.

Spotify: parser tests use synthetic metadata with entities and multiple artists, check link boundaries, byte limits, image host restrictions, deduplication and compatibility with older Music blocks. Chrome intercepts metadata and cover requests locally to test editing during lookup, changing links, including artwork and manual fallback. For a live smoke check use a public Spotify track at `/send/music` without sending the letter.

With explicit approval only, `node --env-file=.env.local scripts/verify-launch.mjs --live https://letters.nikunjkabra.me` exercises production submission and live service-side retrieval. It checks uninvited denial, creates a temporary invitation, verifies one-time redemption, creates a scheduled synthetic request briefly visible in counts, isolates it before claiming, then cleans up. Redemption and intake rate-limit hits remain until expiry. This does not test a physical print or mark mail delivered.

Thermal lettering: verify all 204 glyphs at each of three sizes for 2×2 support, distinct uppercase I and lowercase l, integer centering, wrap, unchanged signatures, unsupported text fallback selection, identical monochrome and grayscale coverage, saved preferences and sticky note weights. Physical rendering is a separate owner check.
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
* Manual tuning: unit tests cover monotonic midtone coverage across seven depths, increased text coverage, QR preservation, legacy preferences, single-job comparison strip, fixed energy, and simulated in-transfer heat alerts followed by a ready status. Verify cooldown with simulated notifications only. Never induce real overheating for a test.

2026-12-30 raster observations (software only): a 360×160 solid gray 145/255 patch at 100% contrast, no sharpening and Floyd–Steinberg yielded 43.2% black coverage at depth 4, 56.0% at 7. Lora 24 px “PaperOS” rendered by the server canvas in Image mode with regular strokes produced 432 and 648 black dots respectively. Physical darkness depends on the roll and printer.

2026-12-30 grayscale: checked sample, solid and random rasters with an independent lzokay 2.1.0 decoder (13 LZO blocks including partial tails, exact bytes). Unit tests verify packet layout, all seven Android-derived energy commands, stable raster at levels 1/4/7, 16-level preview parity, QR decoding and approval reset. Chrome uses simulated Bluetooth to exercise cancellation and confirmation at level 6, strip approval and image transfer. These checks do not establish physical compatibility, darkness or temperature.
