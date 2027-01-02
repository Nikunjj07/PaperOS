# Decisions — 2026-12-29

## The Paper Post

Use five illustrated edition cards. Volume 01 begins 1 January 2027 IST, and the three-digit issue resets every January. Keep the number in the masthead, omit prices and “Today’s Little Joy”, and credit PaperOS. Sunday editions have an extra section or longer journal space. The stamp motif rotates through three drawings per edition; the perforation pattern and number distinguish individual days.

Freeze the first published public issue per date, edition and weather city, including explicit notices for unavailable sources. Only today's issue can fetch live data. Personal Gazette notes and sender names never enter the shared archive. Submitted newspapers use the existing private invitation and mailbox flow. Long issues split at element boundaries with a manual check before each additional strip. Reprints start from the beginning.

## Invite-only sending

Each invitation has independent optional daily, weekly and lifetime limits. No minimum interval applies between sends. The default is three per day. Presets populate editable fields; clearing a field sends an explicit null. Weeks begin Monday IST. PostgreSQL checks reservation and queue insertion under the existing mailbox lock. Only a new insert increments the counters. The shared mailbox count uses creation time regardless of schedule or print status. Editing or replacing an invitation preserves all three counters, even while a limit is disabled. No per-letter sender identifier is added. Only the restricted invitation table holds the last accepted calendar date and counters; these are omitted from the management and sender APIs. A 429 names the limiting rule and includes `Retry-After` in seconds for calendar resets. A lifetime cap requires an owner change and has no retry time. Existing IP attempt limits still apply.

Keep public composition, review and downloads independent of mailbox access. The owner manages individual codes through authenticated routes. Codes use eight random symbols from a 32-character alphabet. Pending codes remain valid until redeemed, replaced or revoked. Each redemption issues a separate 256-bit browser secret in an HttpOnly, SameSite=Strict cookie scoped to /api and Secure on production. Store only HMAC digests with separate purposes using the existing server key. Key rotation invalidates pending codes and browser access; issue replacements. No invitation identifiers, browser secrets or labels on letters. This is bearer access, not identity verification.

Redemption attempts are limited to ten valid-format requests per mailbox/IP per 15 minutes using the existing intake table. Non-Vercel development uses a shared quota. The application checks access before processing mail. PostgreSQL locks the mailbox for redemption, replacement, revocation, upload reservation and final submission; access must still be valid at insertion. Keep `paperos_internal` out of the Supabase Data API exposed schemas. Owner login and sender access are independent.

## Miniature Comic Strips

Only the server contacts xkcd.com and imgs.xkcd.com. Limit redirects, payload size, decoded pixels and elapsed time. Try three random numbers, then up to two random compact examples if needed. Exclude the previous pick. Screen for aspect ratio, width and dark coverage; senders still judge lettering. The server authenticates the selected PNG and credit together before intake. The private snapshot follows the version-1 letter workflow, so printing never depends on a second xkcd request. No new secrets, schema migration or printer commands.

## Pocket Planetarium

Star Map defaults to Light. Dark uses alternating device pixels inside the sky circle with white stars and linework. Optional curved constellation labels and bright star names are limited to avoid crowding. Rings identify planets geometrically above the horizon, regardless of daylight. Sky print appearance is saved with the block. Moon surface markings are procedural illustrations of approximate maria and craters. Solar System Snapshot uses miniature planets with optional names where space permits. None of these options change printer depth, mode, or timing.

The version-1 envelope stores only validated inputs. The shared renderer draws the sky locally using Astronomy Engine and a bundled subset of d3-celestial (see `public/sky-catalog-license.txt`). Star Map uses a north-up horizon projection, bright stars through magnitude 4.25 and selected constellation lines; it ignores atmospheric visibility and daylight. Only a selected Star Map stores place data. New sky prints use IST (UTC+05:30). Archived offsets still determine the astronomical moment, displayed in IST. The Moon uses geocentric illumination and distance, a north-up schematic and decorative craters. Solar orbits have equally spaced radii and calculated heliocentric ecliptic longitudes. No new environment variables or database migrations.

## Location Souvenirs

Explicit place searches go from the browser to Photon. Decimal coordinate input skips Photon. The browser fetches public OpenFreeMap vector tiles for the selected area, draws roads and a centre marker, and crops one snapshot to the template. The mailbox stores coordinates rounded to four decimals, editable place name, selected content and private PNGs. The server normalizes both map and photo. Reprints never query a map provider. The map uses the ink rendering path while photos respect the owner's manual configuration. No API keys, migration or extra bucket required. Areas without visible roads require another selection.

## Music Memories

The public `/music-memories` route adds an optional `receipt` object to a single Music block in the existing version-1 envelope. Older Music blocks keep their previous layout. Surprise rejects receipt blocks. No database migration, new environment variables, changes to printer settings or additional storage permissions are needed.

## Spotify metadata

`POST /api/spotify` accepts only a 22-character track ID, constructs a fixed Spotify HTTPS path and rejects redirects. Read at most 128 KiB of public HTML metadata with a timeout, a small process-local cache and a concurrency limit. No audio, embed scripts, Spotify credentials, share tokens or sender fields are needed for lookup. Spotify may change or restrict its public page metadata; preserve manual entry and retry. The browser displays the cover directly from the Spotify image CDN without a referrer. Only an explicit sender action adds it to the existing private PNG workflow. The optional editable details line is stored with the block, so no migration is needed.

PaperOS Thermal is an optional fixed bitmap font for regular text. Generate `src/lib/thermal-font.json` with `node scripts/build-thermal-font.mjs` using the bundled DM Sans Semibold (SIL OFL 1.1, `public/fonts/dm-sans-OFL.txt`). The same masks and integer advances drive wrapping, preview, server admission and printing. Reinforce the thinnest parts of each glyph at generation time; never dilate completed pages, QR codes, pictures or drawings. For unsupported characters render the entire block through the prior Crisp text path to preserve shaping. No automatic printer mode changes.

2026-12-30 update: fixed energy 5000 applies to monochrome only. At the owner's request Native grayscale now follows the Android-derived reference through level 7 (5945), replacing the former 4100 cap. No software depth boost in this mode. Native grayscale is a separate opt-in under Image with no automatic selection or fallback. Levels above 4 require confirmation before calibration. Approval stays in memory for the current connection and tested depth. The saved preference alone cannot authorize a print. See HARDWARE.md for evidence and limits.

1. Accepted: use pnpm through npx on Node 24 as pnpm isn't installed globally. Commit lockfile for reproducible Vercel installs.
2. Accepted: follow NuPrint image mode due to lowercase hardware evidence. Avoid generic Cat Printer heat ranges and lattice commands. Physical calibration still required.
3. Server-only Supabase client and HttpOnly, same-site access cookie. Reauthenticate after token expiry; avoids browser database permissions. Route handlers check user ID and RPC checks owner/slug. One SQL transaction per operation serializes by mailbox; fine at personal volume.
4. Reuse Canvas layout with @napi-rs/canvas for server validation, Sharp to decode and strip metadata, PNGs in private Storage. Browser measurements remain authoritative for output. Font fallback and shaping can vary by OS. No EXIF, original uploads, external URLs or private letter caches needed.
5. Keep Express/Redis/workers out. Stage file names transactionally; a later valid submission cleans abandoned uploads older than one hour. Persistent rate limit by hashed proxy IP; local development shares a single quota. Archive has no delete operation.
6. PGlite + loopback HTTP fixtures exercise SQL and application clients when Docker and Supabase aren't provisioned. Playwright injects BLE only in the test browser. No application switch can enable these fixtures.

## 2026-12-30 — Manual depth
Text and Image are explicit rendering choices. Depth 1–7, bold, sharpness and contrast affect rasterization only. Retire the three hardware energy presets and use the reference image energy (5000) at all depths. Existing `density` fields are accepted and discarded on read; new values default to Image, depth 4, regular strokes, contrast 100%, sharpness 0%. No migration required. Never infer a hardware energy from the iPrint slider or switch modes based on letter contents.
