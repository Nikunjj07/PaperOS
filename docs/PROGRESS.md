# Progress

## Preview download placement — released 3 January 2027

Published `3ae3300` on `dpl_AZgAReoYT2JapNiGTaPe4Jynscjz`. On letters.nikunjkabra.me the Morning Post length appeared 33 px below the canvas and both download buttons 72 px below it at 1068×768 and 360×810. PNG and PDF downloads succeeded at both sizes.

Prevented scrollable previews from shrinking the paper under the length and export controls. Verified the controls start below the rendered canvas at 1068×600 and 360×810. Production build, targeted lint, letter and newspaper download scenarios passed.

## The Paper Post — released 2 January 2027

Published `a0eabc6` on `dpl_363thBqyzsi59rFBrMWSjTvF7VRB` at https://letters.nikunjkabra.me/daily-newspaper. Applied `20270102010000_newspaper.sql` and confirmed no pending migrations. Public database credentials were denied; server access passed. Switched Slow Times to Good News Network after Positive News returned 403. All four public issues loaded with no missing sources, appeared on the calendar and returned identical signed content on repeat. Mobile Chrome rendered all four at 384 dots, 1482–1807 rows, without horizontal overflow. The private Gazette exported PNG and PDF. Guest send returned 403, stats and continuation 401, and the dashboard redirected to login. Vercel CLI's temporary automation bypass was revoked and removal verified.

A disposable hosted Personal Gazette passed scheduling, deduplication, exclusive claim, strip continuation, simulated confirmation, archive, favourites and cleanup. No physical print.

Final production rebuild and both newspaper browser scenarios passed, including the simulated multi-strip owner transfer and manual continuation prompt. The transfer left the archived count unchanged. All four mailbox tests passed after tightening the snapshot constraint to reject nested notes and mismatched issue keys.

Added `/daily-newspaper`, the dashboard printing shortcut, five illustrated editions, Sunday specials, numbered stamps, public issue snapshots, private journal fields, downloads and invited delivery. Reused the private attachment and confirmation flow. Long newspapers render as one proof and split into manually approved transfers.

Reviewed desktop and 360 px mobile screenshots of the homepage, edition picker and Personal Gazette. The full 11-scenario browser suite passed on the first production build. All 49 isolated unit tests passed with two workers, including digital QR decoding and repeatable stamp artwork. Lint, type checking and the production dependency audit passed. After switching the feed, the six newspaper tests, targeted lint, type checking and Vercel build passed.

## Delhi location examples

Location Souvenirs and Pocket Planetarium now share the Delhi placeholder and coordinates. Regenerated the star map proof. All 42 unit tests, both affected mobile browser scenarios, lint, type checking and production build passed locally. Recorded newspaper concept revisions in DECISIONS.md. No deployment or hardware changes.

## Sending limits

Published `8ff26d6` to letters.nikunjkabra.me on Vercel deployment `dpl_DnKmHTF5LMgHBdNvWYXtZgVDB9ZC`. A second disposable hosted mailbox accepted two consecutive scheduled entries and blocked the third at its lifetime cap. Cleanup passed. Live guest checks confirmed the invitation gate, public PNG/PDF downloads, send denial (403) and owner-only limit changes (401). The deployed sender view displayed all three limits with a simulated access response.

Removed the wait between sends. Added six presets and optional daily, weekly and lifetime limits to invitation creation and editing. The default remains three letters per day; the shared mailbox cap is 20 per IST day. Printer code unchanged.

Confirmed `20270101010000_sending_limits.sql` already installed on hosted PaperOS with no pending migrations. An isolated hosted Star Map submission allowed an immediate second reservation, then enforced a weekly limit of one after editing. Revocation, scheduling, duplicate handling, claim, simulated confirmation, archive, favourites and cleanup passed. No physical print.

Local verification: 42 unit tests, all nine browser scenarios, production build, lint, type checking, formatting and the production dependency audit passed. Browser tests verified presets, edits, replacement, back-to-back sends, daily, weekly and lifetime errors, and continued downloads. A separate PGlite clock simulation with the database in Los Angeles verified exact retry times across midnight IST, the Monday weekly reset and a lifetime cap that persisted the following week. Checked custom fields in Chrome at 320, 390, 768 and 1280 px using a sample invitation.

## Invite-only sending

Added single-use sender codes and a separate remembered browser session, private owner management, rate limits, replacement and revocation. All 41 unit tests, nine browser scenarios, typecheck, lint, dependency audit and production build passed locally. Separate browser contexts verified public download, single redemption, replacement and immediate revocation. Printer code unchanged.

Published `2e670bf` to letters.nikunjkabra.me after applying `20261231130000_invite_sending.sql`. Supabase checks passed, including an isolated Star Map invitation, submission, revocation, simulated confirmation, archive and cleanup. Live guest review required a code, PNG/PDF downloads worked on mobile, uninvited send returned 403 and owner invitation endpoints returned 401. No outstanding migrations or Vercel automation bypass entries. No physical print.

## Miniature Comic Strips

Production build, lint, typecheck and dependency audit passed. Seven browser scenarios passed initially. After scoping the Shuffle error assertion to the main content, both the comic scenario and six-width responsive check passed on the rebuilt mobile layout.

Added random xkcd picks, shuffle, optional hover text, a note, mobile artwork and credited thermal output. The hosted disposable mailbox passed 13 checks including private artwork recovery, simulated confirmation, favourites and cleanup. Live xkcd picks in local mobile Chrome returned #3333 and #2715. Saved a 384-dot proof of #2715. All 40 unit tests passed. Physical readability and production deployment remain pending.

## Homepage

Grouped eight illustrated links under Letters & postcards and Paper keepsakes. Removed card numbers and arrows. The homepage uses two columns on phones and tablets and four on desktop. The responsive test checks both groups, artwork, titles and row counts at six widths. Existing sending URLs remain unchanged.

## Mailbox and stationery

Added a downloadable public mailbox QR, owner-only archive favourites and filtering, local PNG and 56 mm PDF exports in review and archive, custom headings, three decorative trims and three border choices. Added a third 48-dot feed step (~6 mm more). Build, typecheck, lint, audit, 36 unit tests and seven browser scenarios passed. Applied the archive migration to hosted PaperOS; confirmed anonymous RPC denial and favourite add/filter/remove with an isolated Star Map. Hardware measurements remain pending.

## Pocket Planetarium

Switched the composer and printed timestamps to IST and removed the solar scale caption. Regenerated the four-slip proof. Production build, lint, 37 unit tests and the Planetarium mobile browser scenario passed locally.

Revised proof includes light and dark charts, illustrated planets and lunar terrain. With default padding, the sample charts use about 9% and 27% black dots respectively across the illustration rows. No change to device settings. The production build, all 36 unit tests, all six browser scenarios, lint and type checking passed.

All three sky prints passed hosted Supabase checks with disposable records, including exclusive claims, simulated confirmation, archive retrieval and cleanup. Physical output remains unverified.

## Location Souvenirs

Map credits appear beside the public thermal preview during composition and review. All three private souvenir print layouts omit the credit lines. Include attribution when sharing maps publicly.

Local implementation of three templates. Verified public Jaipur search results and a mobile poster preview from real street tiles at 26.9124, 75.7873. Production build, lint, typecheck, production dependency audit and 31 unit tests passed. All five browser scenarios passed across runs, including a targeted rerun after correcting the souvenir test selectors. Hosted storage and physical printing remain unverified for souvenirs.

## Music Memories

Local implementation includes home and dashboard links, a dedicated composer and a 384-dot receipt. Production build, lint, strict type checking, 29 unit tests and four Chrome scenarios passed. Verified QR decoding, responsive layouts, submission, simulated printing, explicit confirmation and archived receipt artwork with isolated fixtures. Increased the browser test timeout for the longer receipt without changing printer pacing.

Hosted Supabase: all 11 checks passed using local server code and a disposable mailbox. Verified scheduled exclusion, duplicate submission, exclusive claim, private artwork pixels, denied public reads, no automatic confirmation, synthetic confirmation and archive retrieval. Removed test records and PNG. No deployment or physical print.

## Spotify autofill

Added editable Music block metadata and opt-in Spotify cover artwork. Verified three public track lookups locally, including multiple artists and one retry after a transient failure. Checked cover inclusion and the mobile layout in Chrome without submitting. Unit tests (28), lint and production dependency audit passed.

## 2026-12-30 · Production launch

Attached `letters.nikunjkabra.me` to `paperos`. Owner saved the Namecheap CNAME. Vercel confirmed configuration and issued HTTPS. Direct TLS verification against the Vercel endpoint returned PaperOS home and letter composer 200, intake enabled, anonymous dashboard redirect and stats 401. The portfolio at apex and www returned 200. Some resolvers initially cached the previous missing record. Regenerated and digitally decoded the mailbox QR for the custom hostname.

Deployed https://paperos-weld.vercel.app via the authenticated Vercel CLI, Next.js/Node 24 and six production-only secrets. First deployment was automatically assigned to production. Public HTTPS intake, seven mobile layouts, login redirect, invalid session denial and six anonymous private action denials passed. No server secret markers in ten public JS files. Seven Supabase connectivity checks passed.

Production synthetic scheduled submission and duplicate succeeded. Moved only the generated request into a temporary mailbox; verified future exclusion, one winner across simultaneous claims, text and private PNG pixel equality, blocked public reads, and release. Removed the test PNG and both test rows. No actual mail claimed or print confirmed. Owner confirmed hosted login and Android Chrome printing. Physical QR and final quality sign-off pending. Mailbox QR in docs digitally decoded. No connected phone was available to the agent.

## Thermal bitmap lettering

Production build, standalone typecheck and all three isolated Chrome scenarios passed. Regular and bold Thermal note samples each matched all 5,760 bytes between Chrome and the server canvas.

Added Settings → Regular text font → Thermal, with a live sample and a matching sticky note. Classic and Crisp remain selectable and previous saved preferences are preserved. Generated and inspected 20/24/30 px bitmap sizes from the bundled DM Sans Semibold. Every ink dot of each of the 612 glyph bitmaps belongs to a solid 2×2 square. Bold adds a horizontal dot. No printer command, energy, speed or hosted preference changes. Lint and 24 unit tests passed. Physical verification pending.

## Sticky note refinement

Production build, standalone typecheck and all three Chrome scenarios passed with the semibold update using isolated fixtures and simulated Bluetooth.

Owner found the 1-bit image note more intact than hardware text. Keep hardware text diagnostic-only. Switched the note and regular Crisp text to DM Sans 600 at threshold 160, with actual 700 for Bold. Chrome measured 3151 black dots for the two note labels compared with 3412 previously (excluding rules and checkbox). No energy, speed, or saved preference changes. Lint and 21 unit tests passed. Physical darkness remains unverified.

## 2026-12-30 · Sticky note trial

Final production build, standalone typecheck and all three Chrome scenarios passed, including saving Crisp text and sending the hardware text sample via simulated Bluetooth.

Added manual hardware text/image comparison, then switched the fixed note to true bold DM Sans and added opt-in Crisp text for regular lettering. Chrome bitmap inspected at 384×120. Both mode jobs differ only in BE payload and checksum. Lint and 21 unit checks passed. No live settings write or physical print.

## 2026-12-30 · Broken horizontal lines

Owner photo shows intermittent two-dot lines with comparatively solid squares. Recreated the 384×216 quality check in Chrome with native grayscale, padding 12, regular text, default contrast and sharpness. Independently decoded all 12 LZO blocks with lzokay; exact source equality and 360 consecutive black dots on each of rows 60, 61, 94, 95. Saved the reconstructed synthetic bitmap as `public/quality-check.png` and verified localhost serves it unchanged. No physical transmission. Compare this image in iPrint before changing hardware parameters.

## 2026-12-30 · Print quality

Owner reported broken strokes and spacing with the grayscale strip, mountain and greeting. Native grayscale now reinforces fine text outlines by 0.55 px without changing the energy command. The server canvas rendered 1,363 black dots for the regular 24 px Lora greeting (previously 947). Added Print quality check with a single feed for text, controls and image. Build, types, lint, 20 units and three simulated Chrome scenarios passed. Physical result pending.

## 2026-12-30 · Android-derived grayscale levels

Chrome: all three Playwright scenarios passed, including cancellation and acceptance of the level 6 warning, manual strip approval and simulated image transfer.

Owner supplied a photo of the initial grayscale strip and mountain test next to a darker iPrint to-do list. Exact test depth unknown. Replaced the grayscale 4100 ceiling with seven Android-derived AF values through 5945. Removed software depth adjustments for native grayscale only. Added a pre-test warning and confirmation above level 4. Production build, lint, standalone types and 19 unit tests passed, including all seven AF frames and identical grayscale raster bytes at 1/4/7. No physical print or hosted settings change performed.

## 2026-12-30 · Optional native grayscale

Added manual Image → Native grayscale, shared 16-shade preview, capped SC03h transfer and physical strip approval per connection and depth. Monochrome remains the default. Production build, typecheck, lint, 18 unit tests and all three Chrome scenarios passed with isolated fixtures. Playwright finished across a harness restart; `.last-run.json` reported passed with zero failures. The local dashboard bundle includes the grayscale test. No hosted changes or physical jobs. Owner verification pending per HARDWARE.md.

## 2026-12-30 · Manual printer tuning

Playwright: 3/3 passed, including saving Text mode at depth 6 and transmitting a comparison strip over simulated GATT.

Owner confirmed printing but reported pale text and images. Implemented manual Text/Image profiles, software depth 1–7, bold, contrast, sharpening, and short depth comparison. Fixed normal energy for both profiles; longer pauses for dense bursts and latched overheat disconnect with a minimum one-minute cooldown. No hosted write or physical test print performed. Build, standalone types, lint and 14 Vitest checks passed. Existing hosted preferences returned Image 4/7 and Floyd through the updated local app. Next physical check: see HARDWARE.md.
## 2026-12-29 · Local implementation and verification

Implemented the seven send formats, printed preview, server validation, Supabase migration and API, owner dashboard, mailbox lifecycle, calibration and SC03h transfer. Public dev server verified on localhost:3000. No remote deployment.

* Node 24.12, pnpm 10.34.10 via npx, Next 16.5.3. Production build, ESLint and standalone strict TypeScript passed. An initial parallel typecheck raced Next's generated files; sequential rerun passed.
* Vitest: 11 passing across 4 suites, including PGlite migration/queue, media sanitation, QR decode and mock GATT. Production audit clean after upgrading Sharp to 0.35.6.
* Chrome production-build tests passed for all seven submissions, exact confirmation, owner restriction, polling, content-free counts, competing API claims, simulated failure, refresh/retry, archive/reprint, image retrieval, intake pause and logout. Responsive checks passed at 360, 390, 430, 768, 1024 and 1440 px after fixing hidden file input overflow. Reviewed desktop, tablet and phone screenshots. Keyboard dialog, touch drawing and over-limit checks passed separately after disambiguating the dialog selector.

Final combined Playwright rerun: 3/3 passed in 1.2 minutes. Reviewed the blind mailbox and over-limit error screenshots. No server environment names or mock access token found in generated static JS.

## Historical provisioning notes (before launch)

Hosted project `xxasltpojewuppdyerga` linked with CLI 3.8. With approval, applied 001_mail.sql after dry run and pushed only auth.enable_signup=false. Verified four RLS-enabled tables, no anon or authenticated SELECT, server RPC grant and no anonymous RPC access. Never inspect `.env.local`.

With approval, dry-ran and applied 20261229181719_create_home_mailbox.sql for the verified owner. One empty home mailbox, no outstanding migrations. All seven `npm run check:supabase` checks passed. Running app returned 200 for prefs (accepting) and 401 for anonymous stats. Next: owner sign-in and live submission. Further hosted changes and live submissions require approval. Real media roundtrip, concurrent sessions, HTTPS deployment and physical calibration remain pending.
