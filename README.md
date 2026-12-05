<div align="center">

# Pothys Retail Suite

**GST billing, point of sale and inventory management for Pothys – Nagercoil, a textile showroom**

MongoDB · Express 5 · React 19 · Node.js 22 · TypeScript · Tailwind CSS v4 · shadcn/ui

### [▶ Try the live demo: pothys-retail-suite.vercel.app](https://pothys-retail-suite.vercel.app)

Sign in as `admin` / `Admin@123`, `meena` / `Manager@123` or `ravi` / `Cashier@123` ([what each role can do](#13-installation-and-running))

![Dashboard](docs/screenshots/02-dashboard.png)

</div>

---

## Table of contents

1. [Abstract](#1-abstract)
2. [Problem statement](#2-problem-statement)
3. [Objectives](#3-objectives)
4. [Features](#4-features)
5. [Screenshots](#5-screenshots)
6. [System architecture](#6-system-architecture)
7. [Technology stack](#7-technology-stack)
8. [Database design](#8-database-design)
9. [Business rules](#9-business-rules)
10. [API reference](#10-api-reference)
11. [Security](#11-security)
12. [Testing](#12-testing)
13. [Installation and running](#13-installation-and-running)
14. [Project structure](#14-project-structure)
15. [What changed from version 1](#15-what-changed-from-version-1)
16. [Limitations and future scope](#16-limitations-and-future-scope)
17. [Conclusion](#17-conclusion)

---

## 1. Abstract

Pothys Retail Suite is a full-stack web application that runs the billing counter and back office of a textile retail showroom. A cashier scans or searches products, picks a customer and produces a GST-compliant tax invoice in a few seconds. It can be printed on A4 or shared on WhatsApp. Behind the counter, managers track stock, receive purchase orders from suppliers, process returns, chase outstanding dues and read sales and GST reports. Admins manage staff accounts and the store details printed on every invoice.

The project is version 2 of a MERN billing system I first built two years ago. The backend was rewritten around a service layer with validated inputs, atomic stock updates, role-based access and an audit log. The frontend was rebuilt from scratch in TypeScript with a design language drawn from the store's brand: maroon, temple-gold and ivory.

## 2. Problem statement

Small and mid-sized textile retailers in Tamil Nadu commonly bill on desktop software or paper. That leaves them with:

- **Error-prone GST:** mixed 5% / 12% / 18% slabs, CGST + SGST for local buyers and IGST for out-of-state buyers are calculated by hand.
- **No live stock:** the counter can sell a saree the godown no longer has, and nobody knows what to reorder.
- **Untracked credit:** regular customers buy on account, and balances live in a notebook.
- **No accountability:** there is no record of who cancelled a bill or changed a price.
- **Slow month-end:** the GST summary and sales register are compiled by hand for the auditor.

## 3. Objectives

1. Bill a customer in under 30 seconds with barcode/SKU entry, keyboard shortcuts and automatic GST.
2. Keep stock correct under concurrent sales, returns, cancellations and purchase receipts.
3. Track every rupee owed, through part payments, credit sales, due dates and overdue flags.
4. Give each role exactly the screens it needs (cashier, manager, admin).
5. Produce GST-ready reports (rate-wise and HSN-wise) and a CSV sales register.
6. Look and feel like a product the store would be proud to use.

## 4. Features

### Billing counter (POS)
- Product grid with category filters, name/SKU/brand search, and a dedicated **barcode scanner box** (a scan adds the item instantly)
- Keyboard-first: `F2` focuses search, `F9` charges the bill, `Ctrl/⌘ K` opens global search
- Per-line quantity and discount, live CGST/SGST or IGST, rupee round-off
- Cash, UPI, card and bank-transfer payments, change calculation, and **part payment / credit sale** (button switches to *Save bill · collect ₹X*)
- Add a new customer without leaving the counter; walk-in sales must be paid in full

### Invoices and payments
- Printable **A4 tax invoice**: store GSTIN and state code, HSN, per-rate tax table, amount in words (Indian numbering), signatory block
- One-click **WhatsApp** share with the bill summary and balance due
- Statuses: *Paid*, *Partly paid*, *Unpaid*, *Overdue*, *Cancelled*
- Record payments later; void a payment (manager); cancel an invoice, which restores stock and reverses loyalty points
- **Sales returns** by line and quantity: stock is restocked and the refund is paid or adjusted against the balance

### Customers
- Customer ledger: total billed, paid, outstanding, invoice history and loyalty points
- Loyalty points earned on every named sale (configurable rate per ₹100)

### Inventory and purchasing
- Product catalogue in grid or table view; stock badges (in stock / low / out); archive instead of delete when a product has history
- **Stock adjustments** (damage, theft, correction, return to supplier, opening stock) with notes; stock can never go negative
- **Suppliers** and **purchase orders**: draft → received (stock goes up, exactly once) or cancelled

### Insights
- Dashboard: today's sales and collections, month-on-month growth, outstanding dues, overdue count, inventory value, a 7/30/90-day sales-vs-collections trend, category mix, recent invoices, low stock, team activity
- Reports with date presets or custom ranges: daily trend, category sales, payment-method split, top products, top customers, **GST summary by rate and by HSN**, **CSV sales register** export
- **Activity log:** who created, paid, returned, cancelled, adjusted or edited what, and when

### Administration
- Staff accounts with roles (admin / manager / cashier), activate/deactivate, password reset
- Store settings with a live invoice-header preview: name, tagline, address, GSTIN, state code, invoice prefix, payment terms, footer, loyalty rate
- Light and dark themes, collapsible sidebar, fully responsive down to phones

## 5. Screenshots

| | |
|---|---|
| **Sign in**<br>![Login](docs/screenshots/01-login.png) | **Billing counter (POS)**<br>![POS](docs/screenshots/03-pos.png) |
| **GST tax invoice**<br>![Invoice](docs/screenshots/04-invoice.png) | **Invoices**<br>![Invoices](docs/screenshots/05-invoices.png) |
| **Products**<br>![Products](docs/screenshots/06-products.png) | **Stock adjustments**<br>![Stock](docs/screenshots/07-stock.png) |
| **Customers**<br>![Customers](docs/screenshots/08-customers.png) | **Customer ledger**<br>![Customer](docs/screenshots/09-customer-detail.png) |
| **Reports**<br>![Reports](docs/screenshots/10-reports.png) | **Purchase order**<br>![PO](docs/screenshots/11-purchase-order.png) |
| **Payments**<br>![Payments](docs/screenshots/12-payments.png) | **Activity log**<br>![Activity](docs/screenshots/13-activity.png) |
| **Settings**<br>![Settings](docs/screenshots/14-settings.png) | **Dark mode**<br>![Dark](docs/screenshots/15-dashboard-dark.png) |
| **Global search (⌘K)**<br>![Search](docs/screenshots/16-command-palette.png) | **Mobile**<br><img src="docs/screenshots/17-mobile-dashboard.png" width="48%"> <img src="docs/screenshots/18-mobile-invoice.png" width="48%"> |

## 6. System architecture

```mermaid
flowchart LR
    subgraph Browser["Browser – React 19 SPA"]
        UI["Pages & components<br/>(shadcn/ui, Tailwind)"]
        RQ["TanStack Query<br/>cache"]
        UI --> RQ
    end
    subgraph API["Node.js – Express 5 API"]
        MW["helmet · CORS · rate limit<br/>JWT auth · role guard · zod validation"]
        R["Routes"]
        S["Services<br/>invoice · return · stock"]
        MW --> R --> S
    end
    DB[("MongoDB<br/>Mongoose models")]
    RQ -- "REST / JSON<br/>Bearer token" --> MW
    S --> DB
    R --> DB
```

- **Layered backend:** routes only parse and authorise. Business rules (totals, stock, ledger, loyalty, numbering) live in `services/`, so the POS, the API and the tests all go through the same code.
- **Stateless auth:** a JWT (8 h) in the `Authorization` header. The SPA stores it in `localStorage` and redirects to the sign-in page on a 401.
- **Server state on the client** is handled by TanStack Query (caching, background refresh, invalidation after mutations). List filters live in the URL, so every view can be bookmarked and shared.
- **Times** are stored in UTC and reported in India Standard Time, so "today" means the store's day.

## 7. Technology stack

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript, Vite, React Router 7, TanStack Query 5, Tailwind CSS v4, shadcn/ui (Radix), Recharts, cmdk, sonner, next-themes, lucide icons |
| Backend | Node.js 22, Express 5, Mongoose 9, zod 4, jsonwebtoken, bcryptjs, helmet, express-rate-limit, morgan |
| Database | MongoDB 6+ |
| Testing | Vitest, Supertest |
| Tooling | oxlint, concurrently |

## 8. Database design

```mermaid
erDiagram
    USER ||--o{ INVOICE : "creates"
    CUSTOMER ||--o{ INVOICE : "is billed"
    INVOICE ||--|{ INVOICE_LINE : "contains"
    PRODUCT ||--o{ INVOICE_LINE : "sold as"
    INVOICE ||--o{ PAYMENT : "is paid by"
    INVOICE ||--o{ SALES_RETURN : "may have"
    SUPPLIER ||--o{ PURCHASE_ORDER : "supplies"
    PURCHASE_ORDER ||--|{ PO_LINE : "contains"
    PRODUCT ||--o{ PO_LINE : "ordered as"
    PRODUCT ||--o{ STOCK_ADJUSTMENT : "is adjusted by"
    USER ||--o{ ACTIVITY_LOG : "performs"
```

| Collection | Purpose |
|---|---|
| `users` | Staff accounts, bcrypt password hash, role, active flag |
| `customers` | Name, unique mobile, address, GSTIN, running totals (billed / paid), loyalty points |
| `products` | SKU, barcode, category, HSN, price, cost, GST slab, stock, reorder level |
| `invoices` | Snapshot of every line (name, HSN, rate, tax) so old bills never change when prices do; totals; tax type; status; due date |
| `payments` | Amount, method, reference, who received it; numbered `PAY-YYMM-####` |
| `salesreturns` | Returned lines, refund method and amount |
| `suppliers`, `purchaseorders` | Purchasing; `PO-YYMM-####`, draft / received / cancelled |
| `stockadjustments` | Signed change, reason, before/after stock |
| `activitylogs` | Audit trail of every write action |
| `counters`, `settings` | Atomic document numbering; single store-settings document |

## 9. Business rules

**GST calculation** (mirrored on client and server, and the server is authoritative):

```
line taxable  = qty × rate − discount
line tax      = taxable × GST slab
intra-state   → CGST = SGST = tax / 2
inter-state   → IGST = tax
grand total   = round(Σ taxable + Σ tax)          // round-off shown on the bill
```

- **Stock** is changed with conditional atomic updates (`stock >= qty`), so two counters can never oversell the same last piece.
- **Numbering** uses an atomic counter per prefix and month: `INV-2612-0027`.
- **Credit:** a named customer may pay part now; *walk-in* sales must be paid in full. Payments cannot exceed the balance.
- **Overdue:** an unpaid balance past its due date (default 15 days, configurable).
- **Returns** cannot exceed the quantity sold minus earlier returns. An invoice with returns cannot be cancelled.
- **Cancelling** restores stock and the customer ledger and reverses exactly the loyalty points that bill earned.
- **Deleting** a product, customer or supplier that has history is refused or turned into an archive.

## 10. API reference

All routes are under `/api` and need `Authorization: Bearer <token>` except sign-in and health. Roles in brackets are the minimum required (admin can do everything).

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/auth/login` | Sign in with username or email; returns a JWT (rate-limited) |
| `GET` | `/auth/me` | Current user |
| `POST` | `/auth/change-password` | Change own password |
| `GET` `POST` `PATCH` | `/users`, `/users/:id` | Staff management [admin] |
| `GET` `POST` `PUT` `DELETE` | `/customers`, `/customers/:id` | Customers and ledger (delete [manager]) |
| `GET` | `/products`, `/products/:id`, `/products/categories`, `/products/lookup/:code` | Catalogue; lookup by SKU or barcode |
| `POST` `PUT` `DELETE` | `/products`, `/products/:id` | Create, edit, archive [manager] |
| `GET` `POST` | `/invoices`, `/invoices/:id` | List / filter / create; detail with payments and returns |
| `POST` | `/invoices/:id/cancel` | Cancel and restore stock [manager] |
| `GET` `POST` `DELETE` | `/payments`, `/payments/:id` | Record payment; void [manager] |
| `GET` `POST` | `/sales-returns` | Process a return [manager] |
| `GET` `POST` | `/stock-adjustments` | Adjust stock [manager] |
| `GET` `POST` `PUT` `DELETE` | `/suppliers`, `/suppliers/:id` | Suppliers [manager] |
| `GET` `POST` | `/purchase-orders`, `/purchase-orders/:id/receive`, `/purchase-orders/:id/cancel` | Purchasing [manager] |
| `GET` | `/reports/dashboard`, `/reports/sales-trend`, `/reports/category-sales`, `/reports/top-products`, `/reports/top-customers`, `/reports/payment-methods`, `/reports/gst` | Analytics (`?from=&to=` in IST) |
| `GET` | `/reports/sales-register.csv` | CSV export [manager] |
| `GET` `PUT` | `/settings` | Store settings (update [admin]) |
| `GET` | `/activity` | Audit log [manager] |
| `GET` | `/health` | Liveness and database status |

Errors are always `{ "message": "...", "details"?: [...] }` with a meaningful status: `400` validation, `401` sign-in needed, `403` role, `404`, `409` business conflict (e.g. *"Only 2 left in stock"*).

## 11. Security

- Passwords hashed with **bcrypt**; the hash is never returned by the API
- **JWT** with expiry; deactivated users are rejected on every request
- **Role-based access control** enforced on the server, not just hidden in the UI
- **zod validation** on every write (types, ranges, GSTIN and mobile formats, GST slabs)
- **helmet** security headers, a CORS allow-list, a 200 KB body limit, `x-powered-by` disabled
- **Rate limiting** on sign-in (20 attempts / 15 min)
- Regex search input is escaped; no raw user input reaches a query operator
- Secrets live in `.env` (not committed); `.env.example` documents them

## 12. Testing

```bash
npm test            # from the repo root, or: cd backend && npm test
```

The backend has **24 integration tests** (Vitest + Supertest). They run against a separate local database, `pothys_billing_test`, which is wiped at the start of each run; set `TEST_MONGODB_URI` to use another one.

| Area | What is verified |
|---|---|
| Auth | wrong password message, token required, no password hash leaks |
| Access control | cashier blocked from products/suppliers, only admin manages staff |
| Validation | mobile format, duplicate mobile (409), non-GST slab |
| GST maths | CGST/SGST split with discounts and round-off; IGST for inter-state |
| Invoice lifecycle | stock taken, initial payment, oversell refused with stock untouched, over-payment blocked, ledger updated, returns restock and refund, cancel restores stock, loyalty reversal, walk-in rules |
| Purchasing and stock | PO received exactly once, adjustment cannot go below zero, archive vs delete |
| Reports | dashboard figures, CSV register, GST summary |

```
 Test Files  1 passed (1)
      Tests  24 passed (24)
```

The frontend type-checks and builds with `npm run build` (`tsc -b && vite build`). Every screen was also exercised end to end in the browser as cashier, manager and admin.

## 13. Installation and running

**Prerequisites:** Node.js 18+ (22 recommended) and MongoDB 6+ running locally (or a MongoDB Atlas URI).

```bash
git clone https://github.com/Karthikx03/pothys-retail-suite.git
cd pothys-retail-suite
npm install && npm run install:all
cp backend/.env.example backend/.env      # then set JWT_SECRET (and MONGODB_URI if not local)
npm run seed                              # 36 products, 49 customers, 5 suppliers, ~3 months of sales
npm run dev                               # API on :5001, web on :8080
```

Open **http://localhost:8080** and sign in with a demo account:

| Role | Username | Password | Can |
|---|---|---|---|
| Admin | `admin` | `Admin@123` | Everything, including staff and settings |
| Manager | `meena` | `Manager@123` | Inventory, purchasing, returns, cancellations, reports |
| Cashier | `ravi` | `Cashier@123` | Billing, payments, customers |

**Environment variables** (`backend/.env`):

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `5001` | API port |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/pothys_billing` | Database |
| `JWT_SECRET` | dev-only fallback | **Required in production**: a long random string |
| `JWT_EXPIRES_IN` | `8h` | Session length |
| `CORS_ORIGIN` | `http://localhost:8080,http://localhost:5173` | Allowed front-end origins |
| `DEMO_MODE` | `false` | When `true`, staff accounts, passwords and store settings become read-only (used by the public demo) |

The frontend reads `VITE_API_URL`. It defaults to `http://localhost:5001/api` in development and to the same-origin `/api` in a production build.

### Live deployment (Vercel + MongoDB Atlas)

The public demo at **https://pothys-retail-suite.vercel.app** runs as a single Vercel project:

- `frontend/` is built with Vite and served as static files, with every non-API path rewritten to `index.html` so client-side routes work on refresh.
- `api/index.js` wraps the same Express app as a Vercel Function. It reuses one MongoDB connection across invocations, so warm requests skip the connection handshake.
- Data lives in a MongoDB Atlas cluster. The database user has `readWrite` on the app database only.
- `DEMO_MODE=true` keeps staff accounts, passwords and store settings read-only, so visitors can't lock each other out. Billing, payments, returns, stock and purchasing all work normally.

To deploy your own copy:

```bash
npx vercel link
npx vercel env add MONGODB_URI production   # your Atlas connection string
npx vercel env add JWT_SECRET production    # a long random string
npx vercel env add DEMO_MODE production     # optional: true
MONGODB_URI="<atlas uri>" npm run seed      # load the demo data into Atlas
npx vercel deploy --prod
```

`vercel.json` holds the build, function and rewrite settings. The API can also run as a long-lived server anywhere else with `npm start --prefix backend`.

## 14. Project structure

```
pothys-retail-suite/
├── api/index.js                # Vercel Function entry: wraps the Express app
├── vercel.json                 # Build, function and rewrite settings for Vercel
├── backend/
│   ├── src/
│   │   ├── app.js              # Express app: middleware and route mounting
│   │   ├── server.js           # DB connect, first-run admin, listen
│   │   ├── seed.js             # Realistic demo data
│   │   ├── middleware/         # auth (JWT, roles), validate (zod), error handler
│   │   ├── models/             # 12 Mongoose models
│   │   ├── routes/             # REST resources + zod schemas
│   │   ├── services/           # invoice, return and stock business logic
│   │   └── utils/              # money/GST, IST dates, pagination, errors
│   └── tests/api.test.js       # 24 integration tests
├── frontend/
│   └── src/
│       ├── pages/              # 19 screens (lazy-loaded)
│       ├── components/app/     # layout, POS pickers, dialogs, charts, badges
│       ├── components/ui/      # shadcn/ui primitives
│       ├── lib/                # api client, auth, GST maths, formatting, types
│       └── hooks/
└── docs/
    ├── screenshots/
    └── lovable-prompt.md       # UI brief used for the design
```

## 15. What changed from version 1

| Area | Version 1 (2024) | Version 2 (this release) |
|---|---|---|
| Frontend | React 18, JavaScript, hand-rolled components | React 19, **TypeScript**, shadcn/ui design system, data caching with TanStack Query |
| Billing | Invoice form | Keyboard-first **POS** with barcode scanning, credit sales, change calculation |
| GST | Single tax figure | CGST/SGST/IGST per line and per slab, HSN, round-off, amount in words, A4 tax invoice |
| Stock | Updated after save | Atomic, oversell-proof, with an adjustment history |
| Access | Single login | **Admin / manager / cashier** roles enforced on the API |
| Validation | Minimal | zod schemas on every write, consistent error format |
| Reports | Daily / monthly totals | Trends, categories, payment methods, top lists, **GST by rate & HSN**, CSV export |
| New modules | – | Returns, purchase orders, loyalty, activity log, settings, global search, dark mode |
| Quality | Manual testing | 24 automated integration tests |

## 16. Limitations and future scope

- **Offline billing:** a service worker and local queue so the counter keeps working when the internet drops
- **E-invoicing (IRN/QR)** through the GST portal for B2B bills above the threshold
- **Thermal receipt** (80 mm) print layout alongside A4
- **Multi-branch** stock and transfers between showrooms
- **SMS/WhatsApp Business API** for automatic receipts and due reminders, instead of a share link
- Barcode **label printing** from the product screen

## 17. Conclusion

Pothys Retail Suite turns a basic invoicing project into a system a showroom could run its day on. Billing is fast, tax is right, stock and dues stay consistent, and every action is accountable. The layered backend, typed frontend and automated tests make it straightforward to extend with the features listed above.

---

<div align="center">

Built by [Karthikx03](https://github.com/Karthikx03) · Released under the MIT licence

</div>
