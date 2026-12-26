# FirmExpo Ecom — ecom.firmexpo.com

B2B sourcing marketplace for heavy materials and industrial equipment, built for FirmExpo. Buyers select the products they need, send one request for quotation (RFQ) to up to 20 matching dealers, compare quotes, message dealers and award the deal. There is no direct checkout — every order starts as a quote request.

The app is a standalone Next.js 15 application with its own MySQL database (`firmexpo_ecom`), separate from the main firmexpo.com website. Dealers are synced one-way (read-only) from the website's database (`firmexpo`) into the marketplace.

## Tech stack

- Next.js 15.5 (App Router, server actions, Turbopack) on port 3001
- React 19, TypeScript, Tailwind CSS v4
- Prisma 6 with MySQL (`mysql2` driver)
- Session-cookie authentication with bcrypt password hashes
- Zod validation, Nodemailer (optional SMTP)
- Fonts bundled locally via `@fontsource/laila` and `@fontsource/inter`

## Quick start

```bash
npm install                 # installs dependencies and generates the Prisma client
npx prisma db push          # create/update tables in firmexpo_ecom
npm run db:seed             # admin user, demo buyer, demo dealers, demo products, initial dealer sync
npm run sync:dealers        # (optional) re-run the dealer sync from firmexpo.com
npm run dev                 # http://localhost:3001
```

Requires a reachable MySQL server with both `firmexpo` (source, read-only) and `firmexpo_ecom` (app) databases. Copy `.env.example` to `.env` and fill in the values first.

### Demo accounts (from the seed)

| Role   | Email                                       | Password       | Lands on    |
| ------ | ------------------------------------------- | -------------- | ----------- |
| Admin  | `admin@firmexpo.com`                        | `Admin@1234`   | `/admin`    |
| Buyer  | `buyer@demo.firmexpo.com`                   | `Buyer@1234`   | `/account`  |
| Dealer | `sales@northbridge-industrial.example`      | `Dealer@1234`  | `/dealer`   |

Seeded credentials come from `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `DEMO_BUYER_PASSWORD` and `DEMO_DEALER_PASSWORD` in `.env`. Dealers synced from firmexpo.com can sign in with their synced email or claim their account at `/register?tab=dealer` by setting a password.

## Scripts

| Command                | What it does                                                             |
| ---------------------- | ------------------------------------------------------------------------ |
| `npm run dev`          | Start the dev server on port 3001 (Turbopack)                            |
| `npm run build`        | Production build                                                         |
| `npm run start`        | Start the production server on port 3001                                 |
| `npm run typecheck`    | `tsc --noEmit`                                                           |
| `npm run lint`         | ESLint (`eslint-config-next`)                                            |
| `npm run db:push`      | Push `prisma/schema.prisma` to `DATABASE_URL`                            |
| `npm run db:seed`      | Idempotent seed: admin, demo buyer, demo dealers/products, reviews       |
| `npm run sync:dealers` | Run the firmexpo.com → ecom dealer sync and print the JSON result        |
| `npm run verify`       | End-to-end backend verification of matching, quoting, awards and reviews |

## Environment variables

| Variable               | Required | Purpose                                                                                  |
| ---------------------- | -------- | ---------------------------------------------------------------------------------------- |
| `DATABASE_URL`         | yes      | MySQL URL for the ecom database (`firmexpo_ecom`)                                        |
| `SOURCE_DATABASE_URL`  | for sync | Read-only MySQL URL of the firmexpo.com website database                                 |
| `NEXT_PUBLIC_SITE_URL` | yes      | Public origin, e.g. `https://ecom.firmexpo.com` (used in emails, sitemap, canonical URLs) |
| `SESSION_SECRET`       | yes      | Secret mixed into session token hashing                                                 |
| `AUTO_SYNC_MINUTES`    | no       | Opportunistic dealer sync interval on public pages (default 15; `0` disables)           |
| `MAX_INQUIRY_DEALERS`  | no       | Upper bound of dealers notified per inquiry (default and max 20)                         |
| `SEED_DEMO_DATA`       | no       | Set `false` to skip demo dealers, products and reviews during `db:seed`                  |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `ADMIN_NAME` | for seed | Admin bootstrap account                                                         |
| `DEMO_BUYER_EMAIL` / `DEMO_BUYER_PASSWORD` / `DEMO_DEALER_PASSWORD` | for seed | Demo accounts                                                   |
| `SMTP_HOST` `SMTP_PORT` `SMTP_USER` `SMTP_PASS` `SMTP_FROM` | no | When `SMTP_HOST` is set emails are delivered; otherwise every email is stored in `email_logs` |
| `SYNC_SECRET`          | no       | Shared secret for `POST /api/sync/dealers` (external cron). Without it only an admin session may call it |

## How the marketplace works

1. **Browse** — buyers browse `/products`, `/categories` and `/dealers` (or search) without an account. A product has no price; only a typical lead time, MOQ and specs.
2. **Basket / inquiry list** — buyers add products with quantities (kept in `localStorage`). At `/basket` they enter delivery destination, required-by date, budget and notes.
   - **Requirement form (no catalog match)** — when `/products` search or filters return nothing, the empty state shows a description form (`components/RequirementForm.tsx`). The buyer describes what they need, adds delivery details and submits (`createRequirementInquiryAction` → `createRequirementInquiry` in `lib/inquiries.ts`). The inquiry stores the description in `notes` and one custom `InquiryItem` (no `productId`, quantity `1 lot`), and `matchDealersForRequirement` in `lib/matching.ts` infers categories and products from the text, the search query and the active category filter; if nothing matches it routes the requirement to Prime/top-rated active dealers instead. The draft is kept in `localStorage` while the buyer signs in, so the form survives the login round trip.
3. **Send inquiry** — on submit the server matches active dealers by product category, brand and tags (`lib/matching.ts`), ranks Prime Dealers first, then match score and rating, caps at 20 and records an inquiry with one recipient row per dealer.
4. **Dealers quote** — notified dealers sign in at `/dealer`, open the RFQ, and submit a quote line by line (unit price, condition, availability, remarks) plus currency, lead time, validity, warranty, payment and delivery terms. Dealers can decline with a reason. Quotes can be revised while the inquiry is open.
5. **Compare & communicate** — the buyer sees every quote at `/inquiries/[id]`, compares totals and terms, and messages dealers in per-dealer threads. Dealers reply from the RFQ page. Buyer contact details (email/phone) are only revealed to the dealer whose quote is awarded.
6. **Award** — when the buyer accepts a quote, the inquiry becomes `AWARDED`, the winning quote `ACCEPTED`, other quotes `REJECTED`, and other recipients `NOT_SELECTED`. The winning dealer receives the buyer's contact details; the buyer sees the dealer's contact details.
7. **Review** — after the award the buyer can leave one rating and review for the winning dealer. Reviews feed the dealer's public rating.
8. **Admin** — admins manage dealers (tier, active/inactive), the product catalogue (create, edit, publish/draft, feature, delete), view all inquiries read-only, and run the dealer sync.

Privacy rule: before an award, dealers only see the buyer's name, company and country. They never see the buyer's email or phone until they win the deal.

## Routes

| Area        | Routes                                                                                          |
| ----------- | ----------------------------------------------------------------------------------------------- |
| Public      | `/`, `/products`, `/products/[slug]`, `/categories`, `/categories/[slug]`, `/dealers`, `/dealers/[id]`, `/basket`, `/how-it-works` |
| Auth        | `/login`, `/register` (buyer registration and dealer account claim)                              |
| Buyer       | `/account` (dashboard, inquiries, notifications), `/inquiries/[id]` (quotes, messages, award, review) |
| Dealer      | `/dealer`, `/dealer/rfqs`, `/dealer/rfqs/[id]`, `/dealer/profile`                                 |
| Admin       | `/admin`, `/admin/dealers`, `/admin/products`, `/admin/products/new`, `/admin/products/[id]`, `/admin/inquiries`, `/admin/sync` |
| API & SEO   | `GET /api/health`, `POST /api/sync/dealers`, `/robots.txt`, `/sitemap.xml`, `/og`, `/llms.txt`, `/manifest.webmanifest` |

`middleware.ts` guards `/account`, `/inquiries`, `/dealer` and `/admin` by session cookie; pages themselves enforce roles again with `requireUser` / `requireRole`.

## Dealer sync

`lib/sync.ts` reads active dealer rows from the `firmexpo` database (`SOURCE_DATABASE_URL`) and upserts them into `dealers`:

- New website dealers are created with `source = FIRMEXPO`.
- Existing FirmExpo-sourced dealers have name, company, contact, address, description, brands, categories, highlights, supply range/regions, images and visibility refreshed.
- Website dealers that disappeared or became inactive are marked `isActive = false`; they remain linked to historical quotes.
- Tier (Prime / Listed) is owned by the ecom admin console and never overwritten by sync.
- `DEMO` and `MANUAL` dealers are never touched by sync.
- FirmExpo-sourced dealers see a read-only profile in the dealer portal and are told to update their details on firmexpo.com.
- Every run writes a `sync_logs` record (counts, status, message, trigger).

Sync is triggered by: the admin Sync console (`/admin/sync`), `npm run sync:dealers`, opportunistic auto-refresh on public pages when the last successful sync is older than `AUTO_SYNC_MINUTES`, and the cron endpoint:

```bash
curl -X POST https://ecom.firmexpo.com/api/sync/dealers \
  -H "x-sync-secret: $SYNC_SECRET"
```

The endpoint also accepts `Authorization: Bearer $SYNC_SECRET`, `?secret=`, or an authenticated admin session when no secret is set.

## Notifications

`lib/notify.ts` creates in-app `notifications` (per user or per dealer, shown in buyer `/account`, dealer `/dealer` and admin-synced panels) and records an `email_logs` row for every outgoing email. If `SMTP_HOST` is configured the email is sent through Nodemailer and marked `SENT`; otherwise it stays `LOGGED` so notification history is still auditable in `/admin/sync`.

## SEO and AI search

- **Canonicals and social cards**: every public page sets `alternates.canonical`, `openGraph` and `twitter` (`summary_large_image`) through helpers in `lib/seo.ts`. Social images are rendered on demand by `GET /og` (`app/og/route.tsx`, 1200×630 PNG) from `kind`, `title` and `subtitle` query parameters, so products, dealers, categories and listings each get their own card.
- **Structured data (JSON-LD)**: `Organization` + `WebSite` (with `SearchAction`) in the root layout; `Product` + `BreadcrumbList` on product pages; `Organization` (with `AggregateRating` once reviews exist) on dealer profiles; `WebPage`/`CollectionPage` + `ItemList` on the home page, catalog, category and dealer directory pages; `FAQPage` + `HowTo` on `/how-it-works`; `BreadcrumbList` wherever a visible breadcrumb is shown. No `Offer` is emitted because prices only exist inside dealer quotes.
- **Indexing controls**: private areas (`/account`, `/inquiries`, `/basket`, `/dealer`, `/admin`, `/login`, `/register`) are `noindex` via page metadata and disallowed in `app/robots.ts`; internal search results (`?q=`) are `noindex, follow`; `q` and `sort` never appear in canonicals. `app/robots.ts` also lists explicit rules for major search and AI crawlers (Googlebot, Bingbot, GPTBot, OAI-SearchBot, ChatGPT-User, ClaudeBot, Claude-SearchBot, PerplexityBot, Applebot, CCBot, …) allowing public pages and blocking the private paths.
- **Sitemap**: `app/sitemap.ts` lists static pages, all categories, published products and up to 500 active dealers with `lastModified` derived from product and dealer `updatedAt` timestamps.
- **AI answer engines**: `GET /llms.txt` (`app/llms.txt/route.ts`) serves a Markdown brief following the llmstxt.org layout — summary, key facts (RFQ model, dealer matching, privacy rules), key pages, all categories, a sample of featured products, buyer and dealer steps, FAQs and notes for AI assistants. Steps and FAQs are shared with `/how-it-works` through `lib/content.ts`.
- **Web app manifest**: `app/manifest.ts` serves `/manifest.webmanifest` with the site name, theme colours and icons.
- `NEXT_PUBLIC_SITE_URL` must be the production origin (`https://ecom.firmexpo.com`) so canonicals, Open Graph URLs, sitemap and JSON-LD use production absolute URLs.

## Project structure

```
app/
  actions/        server actions: auth, inquiry, dealer, admin
  admin/          admin console pages
  api/            health and sync endpoints
  account/        buyer dashboard
  inquiries/      buyer inquiry detail (quotes, threads, award, review)
  dealer/         dealer portal (overview, RFQs, profile)
  products/ categories/ dealers/ basket/ how-it-works/ login/ register/
  og/             dynamic Open Graph image route (1200×630)
  llms.txt/       Markdown brief for AI assistants
  layout.tsx globals.css robots.ts sitemap.ts manifest.ts not-found.tsx
components/       shared UI, site header/footer, inquiry/, dealer/, admin/, JsonLd,
                  RequirementForm (free-text requirement on empty product search)
lib/              prisma client, auth, catalog, products, directory, dealers,
                  matching, inquiries, sync, notify, format, site, action-state,
                  content (how-it-works steps + FAQs), seo (metadata + JSON-LD helpers)
prisma/           schema.prisma and idempotent seed.ts
scripts/          sync-dealers.ts, verify.ts
public/           logo and static assets
middleware.ts     cookie-based route guard
```

## Design

Tailwind v4 theme tokens and component classes live in `app/globals.css` (`btn`, `btn-primary`, `btn-outline`, `btn-ghost`, `btn-dark`, `btn-danger`, `btn-green`, `card`, `card-pad`, `input`, `select`, `textarea`, `label`, `badge`, `alert`, `data-table`, `kicker`, `display`, `lead`, …). Brand colours: ember `#ec740a`, ink `#17222e`, paper `#fffdf9`.

## Deployment notes

- Run on port 3001 behind a reverse proxy (nginx/Caddy) for `ecom.firmexpo.com` with TLS.
- Build with `npm run build` and run with `npm run start` (or a process manager such as systemd/PM2).
- Keep `firmexpo` and `firmexpo_ecom` as separate databases; the source connection only needs `SELECT` privileges.
- Set a strong `SESSION_SECRET` and an admin password different from the seed default.
- Health probe: `GET /api/health` returns `200` with `{ "ok": true, "status": "healthy" }` and `503` when the database is unreachable.
