# Architecture
Browser → Next route handlers → owner-scoped Supabase PostgreSQL and private Storage. Only the owner browser sends BLE data. See HARDWARE.md.

## Boundaries
`/` and `/send/[format]` are public. Composer keeps editing state in React and assembles a validated version-1 Letter. Time Capsule adds a UTC release time to one of six stored formats. Private `/dashboard` is dynamic, server checks Supabase Auth getUser and configured ID. No public sign-up. API repeats the check on every private operation. Data tables have RLS with no user policies and no user grants. The service role alone calls mail_op with the configured owner/mailbox. Never expose that key.

`POST /api/{action}` accepts only JSON, rejects cross-site browser requests, returns private no-store responses. Errors use `{error: string}`. Public:

- `prefs {}` returns validated settings for preview and intake state.
- `send {key:UUID,letter}` validates blocks, graphemes, PNG signatures, normalized sizes, layout and time. Reserves random staging paths, uploads private PNG files then commits the document with paths and unique request ID. Retries with the same key return success if already committed. No tracking response. Max body 3.9 MB, media 1.2M data URL characters each, max 3 images and 8 blocks.
- `login {email,password}` sets a short-lived access cookie only for the configured owner. `logout {}` removes it. No refresh token persisted.

Private:

- `save` takes the full settings object. `stats {}` returns only counts, last print, preferences, active status and an uncertain recovery token when applicable. Poll every ten seconds. `archive {offset}` paginates 20 printed IDs/timestamps and `view {id}` resolves a printed letter with private media.
- `claim {}` and `retry {token}` return a fresh attempt token, creation time and hydrated letter. `release`, `start`, `uncertain`, `confirm` take `{token}`. Conflict returns 409. SQL row lock on mailboxes and partial unique index enforce one unresolved job per mailbox. Tokens rotate on retry.

```mermaid
stateDiagram-v2
 pending --> claimed: available at database time
 claimed --> pending: unsent release or 2 min expiry
 claimed --> printing: accepted start
 printing --> uncertain: completion, interruption or 5 min expiry
 uncertain --> claimed: explicit retry
 claimed --> uncertain: abandoned retry
 uncertain --> printed: physical confirmation
 printing --> printed: physical confirmation
```

`available_at`, creation time and UUID determine order. Claims recover on the next operation. Failed start acknowledgment stops transmission. A tab crash after start requires resolution. Reprints use archive data only. Nothing is displayed during blind rendering; an owner with developer tools can inspect the network. Retry after connectivity returns or sign in again. An unreadable attachment blocks that oldest item until restored.

## Rendering
`letters.ts` translates validated blocks into `Printable`. `render.ts` measures wrapped graphemes, checks height before allocation, draws text and graphics at 384 logical dots and dithers photo regions only. Final threshold produces the preview and packed 48-byte LSB rows. `printer.ts` frames those rows for Web Bluetooth; test and archive use the same path. The server uses the same layout for admission, without sending anything to a printer.
