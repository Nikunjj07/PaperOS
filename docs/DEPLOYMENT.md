# Deployment
Production: https://letters.nikunjkabra.me (Vercel project `paperos`, Next.js, Node 24, pnpm, CLI deployment). Fallback: https://paperos-weld.vercel.app. Public intake is at `/`; `/dashboard` requires owner sign-in on each hostname. [Mailbox QR](paperos-mailbox-qr.png) points to the custom URL. Namecheap hosts DNS; only `letters` uses the Vercel CNAME. Keep the portfolio's apex, www and nameservers unchanged.

Six variables are Vercel Production secrets. The Vercel CLI can deploy explicitly; no Git auto-deploy was enabled. The first CLI deployment went directly to production. Keep production secrets out of preview builds and source uploads.

The linked PaperOS project already has migration 001, the home mailbox and `20261231020000_archive_favourites.sql` applied with signup disabled. Skip schema installation there. For another database apply the favourites migration after 001 and before deploying the app, so `archive_op` is available. Run `npm run check:supabase` for read-only checks using the local environment. It reports pending until the owner UUID and `home` mailbox are configured. The manual SQL below is for a fresh installation only.

1. Install Node.js 24 and pnpm 10.34.10 (`npm install -g pnpm@10.34.10` or prefix commands with `npx -y pnpm@10.34.10`). Run `pnpm install --frozen-lockfile` in this folder.
2. Create an isolated Supabase project. In Authentication disable new user signups. Add and confirm one email/password user manually; copy its UUID. Do not share passwords or secret keys in chat.
3. In SQL Editor run `supabase/migrations/001_mail.sql` once on the fresh project. It creates the RPC, tables, indexes and private `paperos` PNG bucket. Ensure no broad existing policies grant access to storage.objects. RLS is default-deny. Confirm anon and authenticated have no table/RPC grants. Seed the mailbox with the actual owner UUID:

```sql
insert into public.mailboxes(owner_id,slug)
values ('REPLACE-WITH-AUTH-UUID'::uuid,'home');
```

4. If `.env.local` is missing, copy `.env.example` to `.env.local`. In Supabase Connect / API Keys copy the project URL to `SUPABASE_URL`, publishable key to `SUPABASE_PUBLISHABLE_KEY` for Auth, and server secret key (or legacy service_role) to `SUPABASE_SECRET_KEY` for RPC and Storage. Set `PAPEROS_OWNER_USER_ID` to that UUID, `PAPEROS_DEFAULT_MAILBOX_SLUG=home`, `PAPEROS_HOURLY_LIMIT=20` (attempts per IP, positive integer). These are server variables. Keep local, preview and production projects separate. Restart after changes. No configuration means the public editor is usable but persistence and sign-in fail closed.
5. `pnpm dev`, open http://localhost:3000. Test a disposable anonymous letter, `/login`, Mailbox, Settings, Printer, Archive. Use `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm e2e` before release. `pnpm start` runs the production build.
6. For a new deployment, use this folder as project root. Next.js preset, Node 24, `pnpm install --frozen-lockfile`, `pnpm build`, default output. Add server variables in Settings for the intended environment. No workers or cron. Check `vercel deploy --dry` and the target project before publishing. The first CLI deployment can be production. For subsequent releases check a protected preview first. Verify native canvas, Sharp and font files by sending a synthetic photograph and handwritten letter. Vercel limits request size; never proxy full camera originals.
7. On HTTPS check incognito `/dashboard`, unauthorized POST requests, owner-only access, service key absence from client assets, pause, rate limit, media access, duplicate key handling, simultaneous claim and future delivery exclusion. Inspect counts without payload. Follow HARDWARE.md, then verify archive after reload. Promote only after approval. On issues pause intake, restore prior settings or roll back application deployment without deleting data.

Troubleshooting: 503 before login → check server variables. 403 after login → verify owner/slug row. Storage failure → private bucket, service key and free quota. 409 → refresh status. 429 → wait an hour. IP limiting assumes Vercel's trusted forwarding headers; a non-Vercel host uses a shared quota. Check staging and bucket manually if traffic stops after an interrupted upload. Access tokens expire on Supabase's schedule; log in again to recover.
