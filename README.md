# PaperOS
Letters from Everywhere — a private thermal mailbox. See docs/DEPLOYMENT.md and docs/HARDWARE.md.

Use Node 24 and pnpm 10.34.10. On PowerShell:

```powershell
npx.cmd -y pnpm@10.34.10 install --frozen-lockfile
Copy-Item .env.example .env.local
# Fill in .env.local after following docs/DEPLOYMENT.md
npx.cmd -y pnpm@10.34.10 dev
```

Open http://localhost:3000 to compose. Sign in at `/login` to connect, test and print. The editor works without credentials; sending and dashboard access require Supabase. Only confirm a letter after seeing the paper.

`pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm e2e` (installed Chrome). See [tests](docs/TESTING.md), [architecture](docs/ARCHITECTURE.md), [status](docs/PROGRESS.md), [blockers](docs/BLOCKERS.md).

Original illustrations in `src/components/Art.tsx`. Lora, Caveat and Courier Prime are bundled with OFL notices. DM Sans and Fraunces are installed locally via Fontsource.
