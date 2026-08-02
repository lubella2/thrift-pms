# Thrift Store & Wholesale Package Management System

Mobile-first Next.js + Supabase app for a two-branch thrift clothing business:
individual item inventory, retail POS, quota-based wholesale packages,
customers, reservations, inter-branch transfers, reports, and owner settings.

## Stack
- Next.js 16 (App Router, TypeScript)
- Supabase (Postgres + Auth + RLS)
- Tailwind CSS v4
- Deploy target: Vercel

## 1. Create the Supabase project
1. Create a project at supabase.com.
2. In the SQL Editor, run every file in `supabase/migrations/` **in order**
   (001 through 010). Each is idempotent-ish (`if not exists`) but should
   still be run once, in sequence, since later files depend on earlier ones.
3. In Authentication > Providers, enable Email/Password.
4. Create your first user in Authentication > Users (or have them sign up
   from `/login` — but note this scaffold's login page only supports
   sign-in, not self-serve sign-up, since staff accounts should be
   provisioned by the Owner). After creating a user, go to
   Table Editor > profiles, find their row (auto-created by the
   `handle_new_user` trigger), and set `role = 'owner'` and a `branch_id`
   if desired.

## 2. Configure environment variables
Copy `.env.example` to `.env.local` and fill in your project's URL and anon
key from Project Settings > API.

```bash
cp .env.example .env.local
```

## 3. Run locally
```bash
npm install
npm run dev
```
Visit http://localhost:3000 — you'll be redirected to `/login`.

## 4. Deploy to Vercel
Push this repo to GitHub, import it in Vercel, and add the two environment
variables from `.env.local` in the Vercel project settings.

## What's implemented
- **Auth & roles**: Owner / Manager / Cashier, enforced both in the UI
  (`lib/nav.ts` filters navigation) and at the database layer (RLS policies
  in `009_rls_policies.sql` — the real source of truth for permissions).
- **Inventory**: search/filter by name, brand, size, color, branch, status;
  add-item form (Owner/Manager).
- **Retail POS**: search → cart → payment method → checkout, one tap per
  step, receipt shown on completion.
- **Wholesale packages**: pick a customer + a package template, then fill
  each category up to its configured quota. The database *rejects* any
  insert that would exceed a category's allowed quantity — this isn't just
  a UI restriction. The package auto-completes and links to a sales record
  once every category is full.
- **Package templates**: Owner can create/activate/deactivate templates and
  set the per-category allowed quantity, no code changes needed
  (Settings → Package templates).
- **Customers**: search, quick-add, purchase totals per customer.
- **Reservations**: reserve available items for a customer with an
  expiration date; items are locked (status `reserved`) until completed,
  cancelled, or expired. Run `select expire_overdue_reservations();` on a
  schedule (Supabase cron / pg_cron) to auto-expire.
- **Transfers**: Manager/Owner move available items between branches;
  confirming a transfer updates each item's `branch_id` immediately.
- **Reports**: revenue by branch/type, best-selling categories, top
  customers, sales by cashier, inventory value — filterable by date range.
- **Settings**: business name, branch names, package templates, and a
  simple user role/branch assignment table (creating logins themselves is
  done in the Supabase Auth dashboard, since that's the safest place to
  issue credentials).

## What's intentionally left for you to extend
- Photo upload to Supabase Storage (the `photo_url` column and UI slot
  exist; wiring the upload button is a small follow-up).
- Self-expiring reservations need a scheduled job (pg_cron in Supabase, or
  a Vercel Cron hitting a route that calls `expire_overdue_reservations()`).
- Audit log *writing* — the table, RLS, and read side exist; call
  `supabase.from('audit_logs').insert(...)` from the write actions you
  want tracked (deletes, template edits, voids) as you harden the app.
- PDF/print receipts — the checkout screens capture everything a receipt
  needs (`receipt_number`, items, totals, payment method); rendering that
  as a printable view is a UI-only addition.

## Design
A denim-and-swing-tag visual identity (deep indigo, warm mustard accent,
punched-tag cards, fabric-care-label grade badges) — see `app/globals.css`
for the token system.
