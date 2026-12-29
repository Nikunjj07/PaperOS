# Decisions — 2026-12-29
1. Accepted: use pnpm through npx on Node 24 as pnpm isn't installed globally. Commit lockfile for reproducible Vercel installs.
2. Accepted: follow NuPrint image mode due to lowercase hardware evidence. Avoid generic Cat Printer heat ranges and lattice commands. Physical calibration still required.
3. Server-only Supabase client and HttpOnly, same-site access cookie. Reauthenticate after token expiry; avoids browser database permissions. Route handlers check user ID and RPC checks owner/slug. One SQL transaction per operation serializes by mailbox; fine at personal volume.
4. Reuse Canvas layout with @napi-rs/canvas for server validation, Sharp to decode and strip metadata, PNGs in private Storage. Browser measurements remain authoritative for output. Font fallback and shaping can vary by OS. No EXIF, original uploads, external URLs or private letter caches needed.
5. Keep Express/Redis/workers out. Stage file names transactionally; a later valid submission cleans abandoned uploads older than one hour. Persistent rate limit by hashed proxy IP; local development shares a single quota. Archive has no delete operation.
6. PGlite + loopback HTTP fixtures exercise SQL and application clients when Docker and Supabase aren't provisioned. Playwright injects BLE only in the test browser. No application switch can enable these fixtures.
