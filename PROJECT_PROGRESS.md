# DhillonDairy — Project Progress

_Last updated: 2026-12-14. Stack: Next.js 16 (App Router) · React 19 · TypeScript (strict) · Tailwind 4 · shadcn/ui (base-ui) · Drizzle ORM + Drizzle Kit · postgres.js · Neon PostgreSQL · Zod · React Hook Form · next-intl · Recharts · @react-pdf/renderer · jose + bcryptjs auth._

## Status: all 8 roadmap phases implemented

| Phase | Status | Notes |
|---|---|---|
| 1 Foundation | Done | Schema + migration `drizzle/0000_init.sql`, custom auth, owner scoping (`owner_id` on every table), layout |
| 2 Branding & frontend | Done | DD logo/icons (`scripts/generate-icons.mjs`), sidebar + mobile bottom nav, EN/HI via next-intl |
| 3 Customers & pricing | Done | CRUD, deactivate (never delete), global prices, per-customer overrides, schedules, profile with month history |
| 4 Deliveries | Done | Fast-entry grid (date + session), schedule defaults, skipped/extra, ± steppers, locked after invoice issue |
| 5 Billing | Done | Calendar-month preview, drafts, adjustments w/ reason, issue/void, duplicate prevention, numbering `DD-00001` |
| 6 Payments & expenses | Done | Cash/UPI/bank, partial/advance, oldest-first or targeted allocation, void; expenses with void + filters |
| 7 PDF & reports | Done | Invoice PDF (English + Hindi fonts), 8 report views + charts |
| 8 PWA & deploy prep | Done (deploy = user step) | Manifest, service worker, offline page, update prompt, install button, security headers |

## Key design decisions
- **Money**: decimal strings + `decimal.js` (never JS floats), PostgreSQL `NUMERIC`. Rounding: half-up to paise, once per delivery line (`lib/calculations/money.ts`).
- **Pricing** (`lib/calculations/pricing.ts`): customer override in force on the delivery date → else global default in force on that date → else **refuse to save** (never zero). Prices are append-only with `effective_from`; an override is removed by appending a `NULL` price row. Every `delivery_items` row snapshots milk type, quantity, rate and amount.
- **Idempotency**: unique `(customer, date, session)` on deliveries; unique live invoice per `(owner, customer, period_start)` (partial index excluding void); retries update instead of duplicating.
- **Invoices**: draft (auto-refreshes from deliveries) → issued (frozen; deliveries for that customer-month become read-only) → void (kept on record, can be regenerated with a new number).
- **Ledger** (`services/ledger.service.ts`): outstanding = issued invoices − allocations from *active* payments; advance credit = active payments − their effective allocations. Voiding a payment or invoice automatically re-opens/returns money. Advance credit is auto-applied when an invoice is issued.
- **Auth**: bcrypt password, signed HTTP-only JWT cookie (`dd_session`), `proxy.ts` optimistic redirect + real server-side checks (`requireOwnerId`) in every action/page/route; DB-backed login throttling (5/IP, 25/email per 15 min); CSP + security headers.
- **Services take a `Db` argument** so the same business code runs on postgres.js (app) and PGlite (tests).

## Verification performed
- `tsc --noEmit` clean; ESLint 0 errors; `next build` succeeds.
- **50 automated tests** (`npm test`): calculations/pricing/allocation/dates, i18n key parity, PDF rendering (EN + HI), and 24 DB integration tests on a real Postgres engine covering pricing, mid-month changes, deliveries (idempotency, skipped, extra, schedules), billing (calendar month, historical rates, duplicates, adjustments, immutability, void/regenerate), payments (partial, advance, multi-invoice, targeted, void), expenses, reports (invoiced ≠ collected) and cross-owner isolation.
- Runtime smoke test on a production build against real PostgreSQL: all pages in `en` and `hi`, PDF download (200 with session / 401 without), real login Server Action incl. lockout, manifest, service worker, offline page, security headers.

## Not verified (needs a real device / your environment)
- Visual QA on physical phones/tablets, PWA install prompt on Android, and `beforeinstallprompt` behaviour.
- Vercel deployment and Neon production connectivity (credentials are yours).
- Server Actions were verified for login only via raw HTTP; the other mutations are covered by the service-level tests and type-checked forms, but not clicked through in a browser.

## Known limitations / next ideas
- One owner per deployment (schema already supports more owners; there is no signup UI by design).
- Customer schedules are per session (not per weekday).
- No audit-log table (voids keep their reason on the record).
- Offline: static assets + offline screen only; writes require connectivity by design.

## Commands
`npm run dev` · `npm run build` · `npm test` · `npm run typecheck` · `npm run db:generate` · `npm run db:migrate` · `npm run db:seed` · `npm run db:sample` (dev demo data) · `npm run icons`
