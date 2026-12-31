# SeatSetu

Mobile-first SaaS web app for study libraries & reading rooms (built by **Gps Labs**).  
Manage configurable seats, overlapping shifts, fees, UPI payment claims, QR admissions, one-tap attendance, student portals, staff permissions, and monthly profit reports — in **EN / Hinglish**.

- **Live App:** [https://seatsetu.vercel.app](https://seatsetu.vercel.app)
- **Instant Demo (no login):** [https://seatsetu.vercel.app/demo](https://seatsetu.vercel.app/demo)
- **Owner / Staff Login:** [https://seatsetu.vercel.app/login](https://seatsetu.vercel.app/login)

---

## Key Features

- **Visual Seat Map & Shift Overlap** — Configurable halls/blocks, double/single/cabin rows, corner/extra seats, disabled seats. `full_day` automatically conflicts with `morning` & `evening`; `morning` + `evening` can share one physical seat.
- **Smart Auto-Assign & Visual Picker** — Suggests half-booked gap fills, same-gender/same-exam nearby seats, and shows live neighbor context while picking seats visually.
- **Fees, Discounts, Partial Payments & Receipts** — Cash/UPI tracking, printable receipt preview, WhatsApp reminder preview, and strict student payment claims (mandatory UTR, duplicate UTR block, 7-day auto-expiry, 2-rejection disable toggle).
- **QR Admission & Join Requests** — Library-specific `/join/[code]` poster with instant push notifications to the owner and one-tap seat approval.
- **QR Attendance (One-Tap)** — `/attend/[code]?c=...` remembers the student's device per library for one-tap Check-In / Check-Out, supports multiple daily sessions, and ignores accidental double-taps within 1 minute.
- **Private Student Portal (`/me/[token]`)** — Seat details, fee due date, UPI pay link, receipts, study hours/streak, and daily goal tracker.
- **Staff Roles & Permissions** — Invite staff with granular `{ admission, fees, attendance, reports }` permissions; settings, billing, and QR reset remain strictly owner-only.
- **Enquiry Register, Expenses & Reports** — Enquiry follow-ups, monthly expenses vs collections net profit, CSV exports, and daily cron push digest.
- **Bulk Student Import** — CSV/TSV file upload or copy-paste from Excel/Sheets with validation and smart auto-assign.
- **PWA + Web Push** — Installable mobile app with offline fallback and push alerts.

---

## Tech Stack

- **Framework:** Next.js 16 (App Router), React 19, TypeScript
- **Styling:** Tailwind CSS v4 (mobile-first, ~380px tested)
- **Backend & DB:** Supabase (PostgreSQL, Auth, Row-Level Security)
- **Utilities:** `qrcode`, `web-push` (minimal dependencies — no heavy UI kits)
- **Hosting:** Vercel (with Vercel Cron)

---

## Folder Structure

```text
seatsetu/
├── AGENTS.md                 # Engineering rules for agents
├── docs/                     # BRIEF, ROADMAP, PROGRESS, brand assets
├── public/                   # PWA manifest icons, offline page, sw.js
├── supabase/
│   └── migrations/           # Ordered SQL migrations (0001..0014)
└── src/
    ├── app/                  # Thin Next.js App Router pages & API routes
    │   ├── api/              # attendance, notifications, portal, push, cron
    │   ├── app/              # Live owner/staff app
    │   ├── attend/[code]/    # Public QR attendance page
    │   ├── demo/             # localStorage demo app
    │   ├── join/[code]/      # Public QR admission form
    │   ├── login/            # Auth page
    │   ├── me/[token]/       # Private student portal
    │   └── admin/            # Gps Labs admin dashboard
    ├── components/           # Reusable UI & feature views
    │   ├── app/              # Onboarding, paywall, trial banner, app shell
    │   ├── attend/           # Check-in/out UI
    │   ├── demo/             # Shared core workspace views (demo + live)
    │   ├── join/             # Public join request UI
    │   └── portal/           # Student portal UI
    └── lib/                  # Pure logic helpers (no React)
        ├── attendance*.ts    # Study stats, shift flag, QR HMAC helpers
        ├── db.ts             # Supabase client CRUD helpers
        ├── payments.ts       # Balance summary, UTR validation, claim expiry
        ├── rate-limit.ts     # Sliding-window API rate limiter
        ├── seat-*.ts         # Overlap, occupancy, visual picker helpers
        ├── seed.ts           # Realistic demo seed data
        ├── store.ts          # localStorage demo store
        ├── supabase*.ts      # Browser & server admin Supabase clients
        └── types.ts          # Shared TypeScript types
```

---

## Local Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   ```bash
   cp .env.local.example .env.local
   ```
   - **Demo Mode (`/demo`):** Leave Supabase keys empty — runs completely in `localStorage`.
   - **Live Mode (`/app`):** Fill in `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, VAPID keys, and `CRON_SECRET`. Never commit `.env.local` or expose `service_role` / `VAPID_PRIVATE_KEY` to client code.

3. **Apply Supabase migrations (live mode only):**
   Run SQL files in `supabase/migrations/` in numeric order (`0001_init.sql` through `0014_phase30_security_hardening.sql`) via Supabase SQL Editor or CLI.

4. **Start dev server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) (or `/demo`).

5. **Type-check & build before pushing:**
   ```bash
   npx tsc --noEmit && npm run build
   ```

---

## Internal Docs & Conventions

- Engineering rules & product invariants: [AGENTS.md](./AGENTS.md)
- Roadmap & architecture decisions: [docs/ROADMAP.md](./docs/ROADMAP.md)
- Live phase-by-phase changelog: [docs/PROGRESS.md](./docs/PROGRESS.md)
- Support: `gpslabs.official@gmail.com`

Private repository — all rights reserved by **Gps Labs**.
