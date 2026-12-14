# CLAUDE.md — DhillonDairy

## 1. Project Overview

You are working on **DhillonDairy**, a modern, responsive dairy management web application designed for a small, village-based dairy business that supplies fresh cow and buffalo milk to household customers.

The application will help the dairy owner manage customers, daily milk deliveries, milk pricing, monthly billing, payments, expenses, and business reports through one centralized platform.

This is a real-world business management application, not just a demo or portfolio UI.

Your responsibility is to develop a reliable, maintainable, production-ready application with accurate financial calculations, an intuitive user experience, and a mobile-first Progressive Web App (PWA).

### Application Identity

- **Application Name:** DhillonDairy
- **Short Name:** DhillonDairy
- **Brand Initials:** DD
- **Application Type:** Dairy Management System
- **Primary Users:** Dairy owner and household customers' records managed by the owner.
- **Target Customers:** Fewer than 20 household customers initially.
- **Primary Market:** Village and local household milk delivery business.
- **Default Language:** English.
- **Additional Language:** Hindi.
- **Currency:** Indian Rupee (INR / ₹).
- **Timezone:** Asia/Kolkata.
- **Primary Platform:** Responsive web application and installable PWA.
- **AI Integration:** Strictly prohibited. Do not introduce AI features, AI APIs, AI chatbots, or AI-based functionality.

---

# 2. Technology Stack

Use the following technology stack throughout the project.

| Category | Technology |
|---|---|
| Framework | Next.js (latest stable version) |
| Frontend | React |
| Programming Language | TypeScript |
| Routing | Next.js App Router |
| Styling | Tailwind CSS |
| UI Components | shadcn/ui |
| Icons | Lucide React |
| Database | Neon Serverless PostgreSQL |
| ORM | Drizzle ORM |
| Database Migrations | Drizzle Kit |
| Database Driver | postgres.js |
| Validation | Zod |
| Forms | React Hook Form |
| Authentication | Secure authentication implementation compatible with Next.js and Neon |
| Charts | Recharts |
| PDF Generation | @react-pdf/renderer |
| Internationalization | next-intl |
| PWA | Web App Manifest and Service Worker |
| Deployment | Vercel |
| Version Control | Git and GitHub |

### Important Technology Rules

1. Use Neon PostgreSQL as the only application database.
2. Do not use Supabase or Supabase-specific database or authentication services.
3. Use Drizzle ORM for all application database operations.
4. Use Drizzle Kit migrations to manage schema changes.
5. Use TypeScript strictly throughout the project.
6. Use Next.js Server Components by default.
7. Use Client Components only when interactivity requires them.
8. Use Server Actions for application mutations.
9. Use Route Handlers only when appropriate, such as secure PDF downloads or external integrations.
10. Never introduce Redis, BullMQ, microservices, or additional infrastructure without a demonstrated requirement.
11. Keep the application deployable on Vercel.
12. Use environment variables for credentials and configuration.
13. Never expose database credentials in browser code.

---

# 3. Core Business Requirements

DhillonDairy must support the following real-world business operations.

## 3.1 Customer Management

The dairy owner must be able to:

- Add household customers.
- Edit customer information.
- View customer details.
- Search customers by name or phone number.
- Store customer name, phone, address, and notes.
- Activate or deactivate customers.
- View customer delivery history.
- View customer billing history.
- View customer payment history.
- View outstanding balances.
- View customer-specific milk prices.
- Configure individual delivery schedules.

Customer records must remain available even after deactivation because historical invoices and delivery records must be preserved.

## 3.2 Milk Types

Support two milk types:

- Cow Milk
- Buffalo Milk

Both milk types must have independent prices and delivery quantities.

Do not hardcode milk prices anywhere in the frontend or backend.

---

# 4. Milk Pricing System — Critical Requirement

Implement a flexible pricing system supporting global default prices and customer-specific overrides.

This is one of the most important business requirements.

## 4.1 Default Global Milk Prices

The owner must be able to configure default milk prices in Settings.

Example:

| Milk Type | Default Price |
|---|---:|
| Cow Milk | ₹55/L |
| Buffalo Milk | ₹70/L |

These are illustrative values, not fixed application prices.

The owner should be able to change these prices whenever required.

## 4.2 Customer-Specific Pricing

By default, every customer should automatically use the global milk prices.

However, the owner must be able to override the default price for an individual customer.

Example:

| Customer | Milk Type | Applied Price |
|---|---|---:|
| Rahul | Cow | ₹55/L |
| Rahul | Buffalo | ₹70/L |
| Aman | Cow | ₹52/L |
| Aman | Buffalo | ₹70/L |
| Raj | Cow | ₹55/L |
| Raj | Buffalo | ₹68/L |

In this example:

- Rahul uses both default prices.
- Aman has a custom cow milk price.
- Raj has a custom buffalo milk price.

## 4.3 Pricing Priority

Implement the following pricing hierarchy:

1. Customer-specific milk price, if configured.
2. Otherwise, global default milk price for that milk type.
3. If no applicable price exists, prevent the delivery from being saved until the owner configures a price.

Never silently assume a price of zero.

## 4.4 Historical Price Preservation

This requirement is mandatory.

When a milk price changes:

- Do not overwrite historical delivery rates.
- Preserve the rate applied to every delivery.
- New deliveries must use the currently applicable price.
- Previously issued invoices must never change because of a new price.

Every delivery item must store a snapshot of:

- Milk type.
- Delivered quantity.
- Applied rate per litre.
- Calculated total amount.
- Delivery date.
- Delivery session.

Use effective dates for pricing changes.

If a customer has a custom price, changes to the global default must not unexpectedly overwrite that custom price.

The owner must be able to remove a custom override and return that customer to the global default price.

Provide clear UI indicators:

- Default Price
- Custom Customer Price

---

# 5. Daily Milk Delivery Management

The application must support two delivery sessions:

- Morning
- Evening

The owner should be able to select a date and delivery session and record actual deliveries for all active customers.

## Delivery Interface

Display customers in a simple, fast-entry interface.

Each customer should have:

- Customer name.
- Cow milk quantity.
- Buffalo milk quantity.
- Applied milk prices.
- Calculated amount.
- Delivery status.
- Optional notes.

Provide the following statuses:

- Delivered
- Skipped

Support:

- Normal deliveries.
- Extra milk quantities.
- Different quantities for different sessions.
- Missed deliveries.
- Customer-specific schedules.
- Historical delivery corrections with appropriate controls.

## Delivery Calculation

For every milk type:

Amount = Actual Delivered Quantity × Applicable Rate

Example:

Cow milk:
1.5 litres × ₹55 = ₹82.50

Buffalo milk:
1 litre × ₹70 = ₹70

Total delivery amount = ₹152.50

Skipped deliveries must not generate charges.

Only actual delivered quantities should be included in monthly invoices.

The delivery interface must be optimized for quick entry on mobile devices.

---

# 6. Customer Delivery Schedules

Allow the owner to configure expected quantities for each customer.

Example:

| Customer | Session | Cow | Buffalo |
|---|---|---:|---:|
| Rahul | Morning | 1 L | 0 L |
| Rahul | Evening | 0.5 L | 0.5 L |
| Aman | Morning | 1 L | 0 L |
| Aman | Evening | 1 L | 0 L |

These schedules are defaults, not mandatory delivery quantities.

The owner must always be able to modify actual quantities for a particular delivery without changing the customer's regular schedule.

---

# 7. Monthly Billing and Invoice Management

Use calendar-month billing.

Every billing period must run from the first day to the last day of the selected month.

Example:

December 2026:
December 1, 2026 – December 31, 2026.

## Billing Requirements

- Generate monthly bills for individual customers.
- Generate bills for all eligible customers.
- Show a billing preview before issuing invoices.
- Calculate bills from actual delivery records.
- Group charges by milk type and applicable rate.
- Include customer-specific pricing correctly.
- Exclude skipped deliveries.
- Include extra milk deliveries.
- Support manual adjustments with a recorded reason.
- Preserve historical invoice details.
- Prevent duplicate invoice generation.
- Maintain invoice numbering.
- Support draft, issued, and void invoice states.

## Example Invoice

Customer: Rahul

| Description | Quantity | Rate | Amount |
|---|---:|---:|---:|
| Cow Milk | 30 L | ₹55 | ₹1,650 |
| Buffalo Milk | 15 L | ₹70 | ₹1,050 |
| Total | | | ₹2,700 |

The actual billing engine must support different rates within the same month.

If prices change during a billing period, split the relevant invoice lines by the historical rate applied to each delivery.

## Invoice PDF

Generate professional PDF invoices containing:

- DhillonDairy logo.
- Dairy business name.
- Owner contact details.
- Customer details.
- Invoice number.
- Billing period.
- Cow milk summary.
- Buffalo milk summary.
- Quantities.
- Applicable rates.
- Subtotal.
- Adjustments.
- Payments received.
- Remaining balance.
- Invoice date.

Support Hindi-compatible PDF fonts in addition to English.

---

# 8. Payment Management

Support:

- Cash payments.
- UPI payments.
- Bank payments.
- Full payments.
- Partial payments.
- Advance payments.

Every payment must be associated with the correct customer.

Implement payment allocation so that a payment can be assigned to one or more outstanding invoices belonging to that same customer.

Example:

Invoice: ₹2,700

Payment received: ₹1,000

Outstanding: ₹1,700

If the customer pays ₹3,000:

- Allocate ₹2,700 to the invoice.
- Keep ₹300 as customer advance credit.

Do not confuse unallocated advance credit with an invoice payment.

All financial updates must be transaction-safe.

---

# 9. Expense Management

Create an expense management module.

Support the following expense categories:

- Transportation.
- Animal feed.
- Equipment.
- Maintenance.
- Electricity.
- Other expenses.

Each expense should contain:

- Expense title or description.
- Amount.
- Category.
- Expense date.
- Creation date.

Provide:

- Add expense.
- Edit expense.
- Delete or void incorrect expense records with appropriate history.
- Expense listing.
- Date filters.
- Category filters.
- Monthly expense summary.

Calculate estimated operating surplus as:

Collected Revenue − Recorded Expenses.

Clearly distinguish collected cash from invoiced revenue.

Do not label invoiced revenue as actual cash received.

---

# 10. Customer History

Every customer should have a dedicated profile containing:

1. Customer information.
2. Current milk prices.
3. Customer-specific price overrides.
4. Morning and evening schedules.
5. Complete delivery history.
6. Monthly invoices.
7. Payment history.
8. Outstanding balances.
9. Advance credit balance.

The owner should be able to select a month and view that customer's complete records.

Historical records must remain accessible after customer deactivation.

---

# 11. Dashboard and Reports

Create a professional dashboard displaying important business information.

## Dashboard Cards

- Total active customers.
- Today's total cow milk.
- Today's total buffalo milk.
- Today's total milk delivered.
- Current month's invoiced revenue.
- Current month's payments collected.
- Total outstanding balances.
- Current month's expenses.

## Dashboard Sections

- Today's morning delivery.
- Today's evening delivery.
- Recent payments.
- Recent expenses.
- Customers with outstanding balances.
- Monthly milk delivery trends.
- Revenue and expense summary.

## Reports

Create reports for:

- Daily milk delivery.
- Monthly milk delivery.
- Cow milk sales.
- Buffalo milk sales.
- Customer-wise delivery.
- Monthly invoiced revenue.
- Monthly payment collection.
- Outstanding balances.
- Monthly expenses.
- Estimated operating surplus.

Use Recharts for charts where they improve understanding.

Avoid unnecessary charts or decorative dashboard widgets.

---

# 12. Internationalization — English and Hindi

The application must support English and Hindi.

## Language Rules

- English is the default language.
- Hindi must be available as an additional language.
- Users can change the language from Settings.
- Language selection must persist across sessions.
- All navigation labels, forms, buttons, messages, tables, and validation errors must be translated.
- Avoid hardcoded UI strings.
- Use next-intl with structured translation dictionaries.

Recommended structure:

messages/
  en.json
  hi.json

Use English identifiers internally.

Example:

English: Customers

Hindi: ग्राहक

Changing the interface language must never alter existing business data.

Use an appropriate Devanagari-compatible font for Hindi.

---

# 13. PWA Requirements

DhillonDairy must be installable on Android and supported desktop browsers.

The application must behave like a modern mobile application when installed.

Implement:

- Web App Manifest.
- Service Worker.
- Application icons.
- Installable PWA support.
- Standalone display mode.
- Theme color.
- Background color.
- App update handling.
- Appropriate caching.
- Offline fallback page.
- Mobile-friendly navigation.

## Branding and PWA Icons

Create a professional DhillonDairy visual identity.

Brand initials: **DD**

The logo should:

- Use the letters DD.
- Look modern, minimal, and professional.
- Be recognizable at small sizes.
- Relate visually to the dairy/milk business.
- Work on light and dark backgrounds.
- Avoid overly complicated illustrations.
- Avoid generic AI-generated-looking branding.

Create suitable assets:

- Main logo.
- Favicon.
- 16×16 icon.
- 32×32 icon.
- 180×180 Apple touch icon.
- 192×192 PWA icon.
- 512×512 PWA icon.

Keep all branding assets consistent.

Suggested design direction:

- Deep forest green or dark teal.
- Fresh milk white.
- Subtle cream accents.
- Clean typography.
- Minimal DD monogram.

Use your design judgment to produce a polished visual identity.

## Offline Behavior

Internet connectivity is generally good, so prioritize reliable online data operations.

However:

- Cache static application assets.
- Provide a meaningful offline screen.
- Preserve unsaved form input where practical.
- Clearly indicate offline status.
- Do not report database operations as successful before server confirmation.
- Never create duplicate delivery records during retries.

Do not implement a complicated offline database synchronization engine unless a genuine requirement arises.

---

# 14. Frontend UI and Design Standards

The frontend must be modern, polished, professional, and suitable for a real dairy business.

Avoid generic dashboard templates and excessive decorative components.

## Visual Design

Use:

- Tailwind CSS.
- shadcn/ui.
- Lucide React.
- Consistent spacing.
- Clear typography.
- Subtle shadows.
- Rounded cards.
- Consistent border radii.
- Restrained colors.
- Clear visual hierarchy.

## Design Direction

The interface should feel:

- Trustworthy.
- Fresh.
- Clean.
- Professional.
- Simple.
- Friendly.
- Easy to operate.

Use a suitable palette built around dark teal/forest green, white, and soft cream.

Avoid excessive gradients, unnecessary animations, large decorative illustrations, and excessive colors.

## Responsive Requirements

The application must work properly on:

- Android phones.
- iPhones.
- Tablets.
- Laptops.
- Desktop monitors.

Mobile responsiveness is a priority.

### Desktop

Use a sidebar layout with:

- Logo and application name.
- Dashboard.
- Customers.
- Deliveries.
- Billing.
- Payments.
- Expenses.
- Reports.
- Settings.

### Mobile

Use a compact bottom navigation or appropriate mobile navigation drawer.

Optimize forms and delivery tables for small screens.

Avoid horizontal scrolling wherever possible.

Provide touch-friendly controls.

All buttons, dropdowns, dialogs, tables, and forms must be usable on mobile.

## UX Standards

- Use skeleton loaders where appropriate.
- Provide clear empty states.
- Show meaningful error messages.
- Display confirmation before destructive operations.
- Use toast notifications for successful and failed actions.
- Prevent duplicate form submissions.
- Provide helpful form validation.
- Maintain consistent loading states.

The most frequently used operation—recording daily deliveries—should require minimal clicks and typing.

---

# 15. Database Architecture

Use Neon PostgreSQL with Drizzle ORM.

Recommended core tables:

1. users
2. dairy_settings
3. customers
4. milk_prices
5. customer_rates
6. customer_schedules
7. deliveries
8. delivery_items
9. invoices
10. invoice_items
11. payments
12. payment_allocations
13. expenses

Additional tables may be introduced when justified by actual requirements, such as audit logs or business preferences.

## Database Design Rules

- Use UUID primary keys.
- Use proper foreign keys.
- Add indexes for frequently queried columns.
- Use unique constraints to prevent duplicate records.
- Use PostgreSQL transactions for multi-table financial operations.
- Store timestamps with timezone where appropriate.
- Use PostgreSQL DATE for business delivery dates.
- Use Asia/Kolkata as the business timezone.
- Use numeric/decimal database types for monetary amounts and milk quantities.
- Never use floating-point types for financial calculations.
- Preserve historical records.
- Avoid unnecessary cascading deletes on financial records.

## Pricing Schema

The database must support:

- Global default cow milk price.
- Global default buffalo milk price.
- Customer-specific cow milk override.
- Customer-specific buffalo milk override.
- Effective dates.
- Historical rate preservation.

Make the pricing model flexible enough to support future global price changes without corrupting existing invoices or deliveries.

## Financial Accuracy

Financial calculations are a top priority.

Follow these rules:

1. Never use JavaScript floating-point arithmetic as the authoritative financial calculation method.
2. Use integer paise or a reliable decimal arithmetic library.
3. Use PostgreSQL NUMERIC columns.
4. Define a consistent rounding strategy.
5. Perform related financial updates inside database transactions.
6. Validate payment allocations.
7. Prevent negative balances caused by incorrect calculations.
8. Preserve issued invoice snapshots.
9. Use idempotent operations for invoice generation and delivery saving.
10. Write automated tests for every important financial calculation.

---

# 16. Authentication and Security

This application initially serves one dairy owner.

Implement secure owner authentication.

Requirements:

- Secure login.
- Protected dashboard routes.
- Server-side session validation.
- Secure cookie handling.
- Password hashing if implementing custom authentication.
- No public access to business records.
- No credentials in client-side code.
- Validate every Server Action.
- Authorize every database operation.
- Never trust an owner ID supplied by the browser.
- Keep production secrets in Vercel environment variables.

Use a clear ownership strategy that can support additional dairy owners in the future without requiring a complete database redesign.

---

# 17. Recommended Next.js Folder Structure

Follow this modular architecture:

dairymitra/
│
├── app/
│   ├── [locale]/
│   │   ├── (auth)/
│   │   │   └── login/
│   │   ├── (dashboard)/
│   │   │   ├── dashboard/
│   │   │   ├── customers/
│   │   │   ├── deliveries/
│   │   │   ├── billing/
│   │   │   ├── payments/
│   │   │   ├── expenses/
│   │   │   ├── reports/
│   │   │   └── settings/
│   │   └── layout.tsx
│   │
│   ├── actions/
│   ├── api/
│   │   └── invoices/
│   ├── globals.css
│   └── manifest.ts
│
├── components/
│   ├── ui/
│   ├── layout/
│   ├── dashboard/
│   ├── customers/
│   ├── deliveries/
│   ├── billing/
│   ├── payments/
│   ├── expenses/
│   └── shared/
│
├── services/
│   ├── customer.service.ts
│   ├── pricing.service.ts
│   ├── delivery.service.ts
│   ├── billing.service.ts
│   ├── payment.service.ts
│   ├── expense.service.ts
│   └── report.service.ts
│
├── lib/
│   ├── db/
│   │   ├── index.ts
│   │   ├── schema.ts
│   │   └── relations.ts
│   ├── auth/
│   ├── validations/
│   ├── calculations/
│   ├── pdf/
│   ├── pwa/
│   ├── i18n/
│   └── utils.ts
│
├── messages/
│   ├── en.json
│   └── hi.json
│
├── public/
│   ├── icons/
│   ├── logo/
│   └── favicon.ico
│
├── drizzle/
├── tests/
├── drizzle.config.ts
├── next.config.ts
├── middleware.ts
├── package.json
├── tsconfig.json
├── .env.example
└── CLAUDE.md

Adapt this structure when justified, but maintain clear separation between presentation, business logic, database access, and validation.

---

# 18. Development Roadmap

Work in the following phases.

## Phase 1 — Project Foundation

- Initialize Next.js with TypeScript.
- Configure Tailwind and shadcn/ui.
- Configure Neon PostgreSQL.
- Configure Drizzle ORM.
- Create database schema.
- Configure migrations.
- Implement authentication.
- Implement owner data isolation.
- Create application layout.

## Phase 2 — Branding and Frontend

- Establish DhillonDairy branding.
- Create DD logo.
- Create favicon and PWA icon assets.
- Implement responsive sidebar.
- Implement mobile navigation.
- Create dashboard layout.
- Implement English/Hindi language switching.
- Create reusable UI components.

## Phase 3 — Customers and Pricing

- Implement customer CRUD.
- Implement global default milk prices.
- Implement customer-specific price overrides.
- Implement historical price records.
- Implement customer delivery schedules.
- Implement customer profile and history interface.

## Phase 4 — Daily Deliveries

- Implement morning delivery.
- Implement evening delivery.
- Load customer schedules.
- Load applicable milk prices.
- Enter actual quantities.
- Support skipped deliveries.
- Support extra deliveries.
- Calculate amounts.
- Implement delivery history.
- Implement daily milk summary.

## Phase 5 — Monthly Billing

- Implement calendar-month billing.
- Calculate bills from actual deliveries.
- Support historical pricing.
- Generate billing previews.
- Generate customer invoices.
- Prevent duplicate invoices.
- Implement issued and void invoice handling.
- Build invoice details.

## Phase 6 — Payments and Expenses

- Record customer payments.
- Implement partial payments.
- Implement advance payments.
- Implement payment allocation.
- Calculate outstanding balances.
- Implement expense management.
- Create monthly expense reports.

## Phase 7 — PDF and Reports

- Create professional PDF invoices.
- Support Hindi PDF fonts.
- Build daily reports.
- Build monthly reports.
- Build customer reports.
- Build revenue and collection reports.
- Build expense reports.

## Phase 8 — PWA and Deployment

- Configure web manifest.
- Configure service worker.
- Add installation support.
- Add PWA icons.
- Test mobile installation.
- Implement offline fallback.
- Configure Vercel deployment.
- Configure Neon production connection.
- Test production environment.
- Verify database migrations.
- Perform complete end-to-end testing.

---

# 19. Testing Requirements

Testing is mandatory, especially for billing and financial features.

Create automated tests for:

### Pricing

- Global default price.
- Customer-specific price override.
- Fallback to global pricing.
- Custom price removal.
- Mid-month price changes.
- Historical price preservation.

### Deliveries

- Morning delivery.
- Evening delivery.
- Cow milk.
- Buffalo milk.
- Skipped delivery.
- Extra delivery.
- Duplicate delivery prevention.
- Customer schedule changes.

### Billing

- Full calendar-month billing.
- Partial-month customer.
- Different milk prices.
- Historical pricing.
- Skipped delivery exclusion.
- Extra milk.
- Duplicate invoice prevention.
- Invoice adjustment.
- Issued invoice immutability.

### Payments

- Full payment.
- Partial payment.
- Advance payment.
- Multiple payments.
- Payment allocation.
- Over-allocation prevention.
- Outstanding balance.

### Application

- Authentication.
- Data ownership.
- Responsive layouts.
- English/Hindi switching.
- PWA installation.
- PDF generation.
- Production database connectivity.

Never consider a feature complete merely because its UI looks correct. Verify its actual database behavior and business calculations.

---

# 20. Coding Standards and Engineering Rules

Follow these standards throughout development.

## TypeScript

- Use strict TypeScript.
- Avoid `any`.
- Create reusable interfaces and types.
- Validate external inputs with Zod.
- Use type inference from Drizzle where practical.

## React and Next.js

- Prefer Server Components.
- Avoid unnecessary Client Components.
- Avoid unnecessary `useEffect`.
- Avoid duplicating server data in client state.
- Keep components modular.
- Use appropriate caching and revalidation.
- Follow current stable Next.js conventions.

## Database

- All queries must be properly scoped to the authenticated owner.
- Use transactions for multi-step business operations.
- Use migrations for schema changes.
- Avoid unnecessary queries.
- Add useful indexes.
- Never silently delete financial history.

## Code Quality

- Write clean, readable code.
- Use descriptive variable and function names.
- Avoid oversized files.
- Avoid duplicated business logic.
- Keep business logic out of UI components.
- Add error handling.
- Add meaningful comments where business rules are non-obvious.
- Remove unused imports and code.
- Keep dependencies minimal.

## UI

- Maintain a consistent design system.
- Use reusable components.
- Prioritize mobile usability.
- Avoid excessive animation.
- Use accessible controls.
- Provide loading, error, success, and empty states.
- Ensure Hindi text does not break layouts.

---

# 21. Environment Variables

Maintain `.env.example` with placeholders.

Expected configuration:

DATABASE_URL=

AUTH_SECRET=

NEXT_PUBLIC_APP_URL=

Additional authentication provider variables should only be introduced if required by the chosen authentication implementation.

Never commit `.env.local` or production secrets to GitHub.

For Neon, use the correct pooled connection string for normal serverless application queries where appropriate, and a direct connection for migration workflows if required by the chosen configuration.

---

# 22. Vercel Deployment Requirements

Deploy DhillonDairy on Vercel.

Requirements:

- Configure production environment variables.
- Configure Neon production database.
- Run Drizzle migrations before deploying schema-dependent application changes.
- Ensure production build succeeds.
- Test production login.
- Test customer creation.
- Test delivery saving.
- Test invoice generation.
- Test payment recording.
- Test PDF downloads.
- Test PWA installation.
- Verify mobile responsiveness.

Do not assume a successful local development build guarantees production functionality.

---

# 23. Strict Rules for Claude Code

These instructions are mandatory.

1. Do not implement the entire application in one step.
2. First inspect the existing project structure and files.
3. If the repository is empty, initialize the project using the specified stack.
4. Before implementing a phase, explain the proposed changes briefly.
5. Work in small, logically grouped tasks.
6. After each meaningful implementation, run TypeScript checks and relevant tests.
7. Fix errors before proceeding.
8. Never overwrite working functionality without understanding its purpose.
9. Do not create duplicate components, services, or database schemas.
10. Do not invent features outside the defined requirements.
11. Do not introduce AI functionality.
12. Do not use Supabase.
13. Do not replace Neon with another database.
14. Do not use Prisma or another ORM instead of Drizzle.
15. Do not hardcode milk prices.
16. Do not use floating-point arithmetic for authoritative financial calculations.
17. Do not modify historical delivery or invoice calculations when prices change.
18. Do not trust client-provided ownership identifiers.
19. Do not leave placeholder buttons or non-functional UI.
20. Do not mark a task complete until its functionality has been tested.

### Working with Existing Code

If the project already contains code:

- Inspect it before changing anything.
- Preserve working functionality.
- Identify existing dependencies.
- Reuse appropriate components and services.
- Avoid unnecessary rewrites.
- Explain breaking changes before implementing them.

### Git Rules

- Do not overwrite or discard user changes.
- Do not force-push.
- Do not commit secrets.
- Keep changes logically organized.
- Explain significant database migrations before applying them.

---

# 24. Claude Code Execution Workflow

At the beginning of a new session:

1. Read this entire CLAUDE.md file.
2. Inspect the current project structure.
3. Review package.json and existing dependencies.
4. Check existing database schema and migrations.
5. Identify completed and incomplete phases.
6. Summarize the current project status.
7. Propose the next smallest logical implementation task.
8. Wait for approval before undertaking a large architectural change.

After completing a task, provide:

- Files created.
- Files modified.
- Functionality implemented.
- Database changes.
- Tests performed.
- Build/type-check results.
- Known issues.
- Recommended next task.

Maintain a project progress document named `PROJECT_PROGRESS.md`.

Update it after completing each development phase so that future Claude Code sessions can continue without repeating work.

---

# 25. Definition of Done

DhillonDairy is considered ready for its first real-world release only when:

- The owner can securely log in.
- The owner can manage household customers.
- Global default cow and buffalo prices work.
- Individual customer prices can override global defaults.
- Historical prices are preserved.
- Morning and evening deliveries work.
- Actual delivery quantities are recorded correctly.
- Skipped deliveries are excluded from billing.
- Calendar-month invoices are accurate.
- Duplicate invoices are prevented.
- Partial and advance payments work.
- Outstanding balances are accurate.
- Expenses can be recorded and reported.
- Customer delivery history is accessible.
- Professional PDF invoices can be downloaded.
- English and Hindi switching works.
- The application is fully responsive.
- The application can be installed as a PWA.
- DD branding, logo, and favicon are implemented.
- Neon PostgreSQL is connected.
- Drizzle migrations work.
- Vercel deployment works.
- Critical business calculations have automated tests.
- No AI integration exists.

---

# 26. First Instruction to Claude

Start by reading this CLAUDE.md file and inspecting the current repository.

Do not immediately generate the complete application.

First provide:

1. Your understanding of DhillonDairy.
2. Confirmation of the required technology stack.
3. An assessment of the existing project, if any.
4. The proposed folder structure.
5. The proposed database architecture, especially the global default pricing and customer-specific override mechanism.
6. The authentication approach compatible with Neon.
7. The PWA and branding implementation approach.
8. A phased execution plan.

Identify any technical conflicts or missing requirements before coding.

After presenting the plan, begin with **Phase 1: Project Foundation** only after approval.

Your primary engineering priorities, in order, are:

1. Correct financial calculations.
2. Reliable database architecture.
3. Accurate daily delivery and monthly billing.
4. Simple and fast user experience.
5. Mobile-first responsive design.
6. Secure authentication and data isolation.
7. Maintainable and production-ready code.

**Build DhillonDairy as a dependable real-world dairy management application. Prioritize correctness, simplicity, performance, and usability over unnecessary complexity.**