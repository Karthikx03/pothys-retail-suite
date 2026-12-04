Build "Pothys Retail Suite" — a production-quality billing, POS and inventory web app for Pothys – Nagercoil, a premium silk saree and textile showroom in Tamil Nadu, India. It is a FRONTEND ONLY. It talks to an existing REST API I already built. Do NOT use Supabase, Lovable Cloud, or any mock/fake data — every screen must read from and write to the API below.

## Tech
React + Vite + TypeScript, Tailwind, shadcn/ui, lucide-react, TanStack Query, React Router, react-hook-form + zod, Recharts, sonner toasts.
- API base URL: `import.meta.env.VITE_API_URL ?? "http://localhost:5001/api"`. Put it in `src/lib/api.ts` as a small fetch wrapper that adds `Authorization: Bearer <token>` (token in localStorage key `pothys_token`), parses JSON, throws an Error with the server's `message` field on non-2xx, and on 401 clears the token and redirects to /login.
- Money is Indian Rupees: format with `Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })` (₹1,23,456.00). Dates in en-IN, IST.
- All API ids are the `id` field. Lists return `{ data, total, page, limit, pages }` and accept `?q=&page=&limit=`.

## Look & feel
Elegant, premium, modern — inspired by Kanchipuram silk: deep maroon/burgundy primary (#7A1E3A), antique gold accent (#C9A24B), warm ivory background (#FBF7F0) in light mode, rich near-black with maroon tints in dark mode (add a theme toggle). Serif display font (Playfair Display) for headings/brand, Inter for UI. Subtle zari-style gold hairline borders, soft shadows, rounded-xl cards, generous spacing. Collapsible left sidebar with brand mark "Pothys" + "Nagercoil" and grouped nav (Overview: Dashboard, POS; Sales: Invoices, Payments, Returns, Customers; Inventory: Products, Stock adjustments, Purchase orders, Suppliers; Insights: Reports, Activity; Admin: Staff, Settings). Top bar: global search (Ctrl+K command palette jumping to pages and searching customers/products/invoices), theme toggle, user menu with name, role badge, "Change password" and "Sign out". Fully responsive (sidebar becomes a sheet on mobile). Every list has loading skeletons, empty states with an icon and call to action, and error states with retry. Use confirm dialogs for destructive actions. Hide nav items and buttons the user's role cannot use.

## Roles (from `user.role`)
- cashier: Dashboard, POS, Invoices, Payments, Customers, Products (read only).
- manager: everything except Staff and editing Settings.
- admin: everything.

## Pages and the API they use

### Login (/login)
Split layout: left a rich maroon panel with gold pattern, brand, tagline "Celebrate Shopping"; right the form (username or email + password, show/hide password). POST `/auth/login` body `{ identifier, password }` → `{ token, user }`. Show server error message inline. Show a small "Demo accounts" helper: admin / Admin@123, meena / Manager@123, ravi / Cashier@123 (click fills the form). GET `/auth/me` → `{ user }` restores the session on reload. POST `/auth/change-password` `{ currentPassword, newPassword }`.
User: `{ id, name, username, email, role, isActive, lastLoginAt }`.

### Dashboard (/)
GET `/reports/dashboard` →
`{ today: { revenue, invoices, collected }, month: { revenue, invoices, growth (percent or null), averageBill }, receivables: { outstanding, openInvoices, overdueInvoices }, customers, inventory: { lowStock, units, value }, recentInvoices: Invoice[], lowStockItems: Product[], activity: Activity[] }`
Greeting with the user's first name and today's date. KPI cards (Today's sales, This month with growth arrow, Outstanding dues with overdue count, Inventory value with low-stock count). Area chart of GET `/reports/sales-trend?days=30` → `{ data: [{ date: 'YYYY-MM-DD', revenue, invoices, collected }] }` with a 7/30/90 day toggle, showing revenue vs collected. Category donut from GET `/reports/category-sales` → `{ data: [{ category, revenue, units }] }` (managers only). Recent invoices table, low stock list (link to product), recent activity feed. Quick actions: New sale (POS), Add customer, Record payment.

### POS / New sale (/pos)
Fast counter billing screen. Left: product search (GET `/products?q=&active=true&limit=24`) as a grid of product cards (name, SKU, category chip, price, stock badge; disabled when stock is 0), category filter chips from GET `/products/categories` → `{ data: string[] }`, and a "Scan barcode / SKU" input that calls GET `/products/lookup/:code` and adds the product to the cart on Enter. Right: the bill — customer picker (search GET `/customers?q=`, with "Walk-in Customer" mobile 9000000000 preselected if found, plus an inline "New customer" dialog), cart lines with quantity steppers (never above stock), per-line flat discount in ₹, remove line; Intra-state / Inter-state toggle (taxType 'intra' | 'inter'); live totals preview computed client side: for each line taxable = qty × price − discount, tax = taxable × taxRate/100; show Subtotal, Discount, Taxable, CGST+SGST (or IGST), Round off, Grand total (rounded to nearest rupee). Payment section: method buttons Cash / UPI / Card / Bank, amount received (defaults to grand total; may be less for credit), reference, and for cash show change to return. Keyboard: F2 focus search, F9 charge. Submit: POST `/invoices`
`{ customerId, taxType, notes, items: [{ productId, quantity, discount }], payment?: { amount, method, reference } }` (omit payment when amount is 0). On success toast and navigate to the invoice page.

### Invoices (/invoices, /invoices/:id)
List with search (number, customer name/mobile), status tabs (All, Paid, Partial, Unpaid, Overdue, Cancelled → `?status=paid|partial|unpaid|overdue|cancelled`), date range (`from`, `to` as YYYY-MM-DD), pagination. Columns: number, date, customer, total, paid, balance, status badge (overdue shown in red when `isOverdue`).
Invoice: `{ id, invoiceNumber, invoiceDate, dueDate, customer: Customer, items: [{ id, product, name, sku, hsnCode, quantity, unitPrice, discount, taxRate, taxableValue, taxAmount, lineTotal, returnedQty }], taxType, subtotal, discountTotal, taxableTotal, cgst, sgst, igst, taxTotal, roundOff, grandTotal, amountPaid, amountReturned, balance, status: 'unpaid'|'partial'|'paid'|'cancelled', isOverdue, notes, createdBy: { name } }`.
Detail GET `/invoices/:id` → `{ invoice, payments: Payment[], returns: SalesReturn[], store: Settings }`. Render a beautiful printable A4 GST tax invoice (store name, address, GSTIN, phone from `store`; "TAX INVOICE"; bill-to customer; items table with HSN, qty, rate, discount, taxable, GST %, amount; tax summary; amount in words in Indian numbering (e.g. "Rupees Twelve Thousand Eight Hundred Eighty-Eight Only"); paid/balance; `store.invoiceFooter`; authorised signatory). "Print" uses window.print with print CSS that hides the app chrome. Side panel: payment history, returns, actions: Record payment (dialog, POST `/payments` `{ invoiceId, amount, method, reference, notes }`, amount defaults to balance and cannot exceed it), Process return (managers; dialog listing lines with returnable qty = quantity − returnedQty, reason select: defective, wrong_item, size_issue, damaged, customer_request, other; refundMethod: cash, upi, card, bank; POST `/sales-returns` `{ invoiceId, reason, refundMethod, notes, items: [{ lineId, quantity }] }`), Cancel invoice (managers, only when nothing paid/returned; POST `/invoices/:id/cancel`), Share on WhatsApp link with a text summary.

### Payments (/payments)
GET `/payments?q=&method=&from=&to=` list: number, date (`paidAt`), customer, invoice number (link), method badge, reference, amount. Managers can void a payment: DELETE `/payments/:id` (confirm). Payment: `{ id, paymentNumber, invoice: { id, invoiceNumber, grandTotal }, customer: { id, name, mobile }, amount, method, reference, paidAt, notes }`.

### Customers (/customers, /customers/:id)
List with search and a "With dues" toggle (`?withDues=true`), columns name, mobile, city, total billed, outstanding (red if > 0), loyalty points. Create/edit dialog (name, mobile 10 digits starting 6-9, email, address, city, GSTIN, notes): POST `/customers`, PUT `/customers/:id`; delete (managers) DELETE `/customers/:id`. Detail GET `/customers/:id` → `{ customer, invoices, payments }` with a profile card, ledger stats (billed, paid, outstanding, points) and tabs for invoices and payments.
Customer: `{ id, name, mobile, email, address, city, gstin, totalBilled, totalPaid, outstanding, loyaltyPoints, notes, createdAt }`.

### Products (/products)
Toggle grid/table view, search, category filter, "Low stock only" (`?lowStock=true`). Product cards with an elegant placeholder (gradient by category with the initials) when `imageUrl` is empty. Stock badge colours: 0 = red "Out of stock", isLowStock = amber, else green. Managers: create/edit sheet (name, SKU, barcode, category select, brand, description, price, cost price, GST slab select 0/5/12/18/28, HSN, opening stock (create only), reorder level, unit, image URL, active switch) → POST `/products`, PUT `/products/:id`; delete → DELETE `/products/:id` (response `{ archived: true }` means it was archived because it has sales — show that in a toast). Show margin % = (price − costPrice)/price.
Product: `{ id, name, sku, barcode, category, brand, description, price, costPrice, taxRate, hsnCode, stock, reorderLevel, unit, imageUrl, isActive, isLowStock }`.

### Stock adjustments (/stock) — managers
GET `/stock-adjustments` list (number, date, product, change +/− coloured, previous → new, reason, by `adjustedBy.name`). New adjustment dialog: product picker, Add / Remove toggle and quantity (send negative `change` for remove), reason (damage, theft, correction, return_to_supplier, opening_stock, other), notes → POST `/stock-adjustments` `{ productId, change, reason, notes }`.

### Purchase orders (/purchase-orders, /purchase-orders/:id) — managers
List with status tabs (pending, received, cancelled). Create page: supplier select (GET `/suppliers?limit=100`), expected date, line items (product picker, quantity, unit cost), tax amount, notes → POST `/purchase-orders` `{ supplierId, expectedDate, taxTotal, notes, items: [{ productId, quantity, unitCost }] }`. Detail page with "Mark as received" (POST `/purchase-orders/:id/receive`, explains it adds stock) and "Cancel" (POST `/purchase-orders/:id/cancel`).
PO: `{ id, poNumber, supplier, orderDate, expectedDate, receivedAt, items: [{ name, sku, quantity, unitCost, lineTotal }], subtotal, taxTotal, total, status }`.

### Suppliers (/suppliers) — managers
CRUD table + dialog: name, contactPerson, phone, email, address, city, gstin, paymentTermsDays, isActive, notes. GET/POST `/suppliers`, PUT/DELETE `/suppliers/:id`; GET `/suppliers/:id` → `{ supplier, orders }`.

### Returns (/returns) — managers
GET `/sales-returns` list: number, date, invoice number, customer, items, reason, total amount, refunded amount, refund method.

### Reports (/reports) — managers
Date range picker with presets (Today, Last 7 days, This month, Last 30 days, Last 90 days); all calls take `?from=YYYY-MM-DD&to=YYYY-MM-DD`. Tabs:
- Sales: trend chart, category bar chart, top products table GET `/reports/top-products` → `{ data: [{ productId, name, sku, units, revenue }] }`, top customers GET `/reports/top-customers` → `{ data: [{ customerId, name, mobile, invoices, revenue }] }`, payment method pie GET `/reports/payment-methods` → `{ data: [{ method, total, count }] }`.
- GST: GET `/reports/gst` → `{ rates: [{ rate, taxable, cgst, sgst, igst, totalTax }], hsn: [{ hsn, units, taxable, tax }], totals: { taxable, cgst, sgst, igst, totalTax } }` as GSTR-1 style tables.
- Export: "Download sales register (CSV)" fetching GET `/reports/sales-register.csv` with the auth header and saving the blob.

### Activity (/activity) — managers
GET `/activity` timeline: `{ id, userName, action, entity, message, createdAt }` with relative times and icons per entity.

### Staff (/staff) — admin
GET `/users` → `{ data: User[] }`; add user dialog POST `/users` `{ name, username, email, password, role }`; edit PATCH `/users/:id` (name, email, role, isActive, optional new password). Role badges.

### Settings (/settings)
GET `/settings`; admins can edit and PUT `/settings`: storeName, tagline, address, phone, email, gstin, stateCode, invoicePrefix (capital letters), defaultDueDays, invoiceFooter, loyaltyPointsPerHundred. Show a live invoice header preview.

Make it feel like a polished commercial product a real store would pay for: consistent spacing, crisp tables with sticky headers, tasteful micro-interactions, no lorem ipsum and no placeholder data.
