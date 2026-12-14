# DhillonDairy

Dairy management PWA: customers, morning/evening milk deliveries, monthly billing, payments, expenses, reports. English + Hindi.

## First-time setup

1. `npm install`
2. Copy `.env.example` to `.env` and fill in:
   - `DATABASE_URL` — Neon **pooled** connection string
   - `DATABASE_URL_UNPOOLED` — Neon **direct** connection string (used for migrations)
   - `AUTH_SECRET` — random string, 32+ characters (`openssl rand -base64 48`)
   - `SEED_OWNER_EMAIL`, `SEED_OWNER_PASSWORD` (10+ chars), `SEED_OWNER_NAME` — your login
3. `npm run db:migrate` — creates all tables in Neon
4. `npm run db:seed` — creates your owner account
5. `npm run dev` → http://localhost:3000, sign in, then **Settings → set default Cow/Buffalo prices** before recording deliveries.

Optional demo data (dev only, never on production): `npm run db:sample`.

## Deploying to Vercel
Add `DATABASE_URL`, `AUTH_SECRET` and `NEXT_PUBLIC_APP_URL` as Vercel environment variables, run `npm run db:migrate` against the production database, then deploy. See `PROJECT_PROGRESS.md` for the verification checklist.

## Scripts
`npm test` (unit + DB integration tests) · `npm run typecheck` · `npm run build` · `npm run icons` (regenerate brand assets)
