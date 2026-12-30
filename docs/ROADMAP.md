# SeatSetu — Roadmap

Product: seat management SaaS for Patna study libraries. Price ₹499–999/month.
Supervisor: Muse. Implementer: agy (fresh session per phase).
Rules: `AGENTS.md`. Live status: `docs/PROGRESS.md`.

## Phase 1 — Front-end MVP demo ✅ (2026-12-30)
- [x] Next.js + TypeScript + Tailwind scaffold
- [x] Landing page (Hinglish sales page, pricing, demo CTA)
- [x] Demo: dashboard, seat map (shift-wise), students, fees + WhatsApp
      reminder links, waiting list, seed data, localStorage persistence
- [x] Build passes (`tsc --noEmit && npm run build`)

## Phase 1.5 — Configurable seats & library settings (next)
Har library alag hoti hai — owner khud sab change kar sake:
- [ ] Settings screen: library name, area, owner phone, UPI ID
- [ ] Seat configuration: total seats badhana/ghatana, blocks/zones
      (e.g. Hall A / Hall B, AC / Non-AC), rows ke hisaab se seat map layout
- [ ] Seat numbering: prefix + start number (e.g. A-1..A-40, ya 101..160)
- [ ] Kisi seat ko disable/block karna (tooti seat, staff seat)
- [ ] Shifts configurable: naam, timing, default fee per shift
      (Morning ₹600 / Evening ₹600 / Full Day ₹1,000 jaisa slab)
- [ ] Seat delete/shrink par safety: jis seat par student hai, use hatane
      se pehle warning + student ko dusri seat par move karne ka option
- [ ] Settings localStorage me persist, demo reset par seed settings wapas

### Seat configuration design (data model)
```
LibrarySettings {
  libraryName, area, ownerPhone, upiId
  blocks: Block[]            // 1..n halls/zones
  shifts: ShiftConfig[]      // id, name, startTime, endTime, defaultFee
}
Block {
  id, name                   // "Hall A", "AC Hall"
  seatPrefix                 // "A-", "" etc.
  seatStart                  // 1, 101, ...
  seatCount                  // kitni seats is block me
  seatsPerRow                // map layout ke liye
  disabledSeats: number[]    // blocked seat numbers
}
Seat identity = blockId + seatNumber (display = prefix + number)
Student.seatId references that identity, never a bare index.
```
- Seat map block-wise sections me dikhega, har block ki apni grid.
- Total seats = sab blocks ke seatCount ka jod; dashboard isi se calculate karega.
- Phase 2 me yahi model Supabase tables banega:
  `libraries`, `blocks`, `seats` (generated), `shifts`, `students`,
  `payments`, `waiting_list` — isliye abhi se model sahi rakho.

## Phase 2 — Backend + owner accounts
- [ ] Supabase: auth (phone OTP ya email), Postgres tables upar wale model par
- [ ] Row-Level Security: har owner sirf apni library dekhe
- [ ] Onboarding wizard: signup → library setup → seats configure → pehla student
- [ ] localStorage demo mode landing page par bana rahe (sales demo ke liye)

## Phase 3 — Owner ke roz ke kaam
- [ ] WhatsApp reminder templates owner-customizable + UPI ID message me
- [ ] UPI payment link / QR, payment par auto mark-paid (gateway baad me)
- [ ] Monthly report: collection, pending, occupancy; CSV export
- [ ] Student view (link se apni seat + fee due dekhe)
- [ ] Attendance (optional, owner demand par)

## Phase 4 — Launch
- [x] Vercel deploy (2026-12-30, https://seatsetu.vercel.app live)
- [ ] Custom domain — EK domain sab libraries ke liye, per-library domain nahi; landing final polish
- [x] Google login UI + setup guide (2026-12-30; Google Cloud OAuth + Supabase provider enable karna Guru ko pending, dekho `docs/GOOGLE-LOGIN-SETUP.md`)
- [x] Forgot password & recovery flow (2026-12-30, `LoginView.tsx`)
- [x] Pricing page + 14-din free trial + manual UPI paywall + admin SQL guide (2026-12-30; migration `0003_subscriptions.sql` applied)
- [x] Direct plan picker ("Plan lein" in trial banner & Settings) + `/admin` dashboard (2026-12-30; migration `0004_admin.sql` apply hona pending)
- [x] Phase 6: Premium warm-paper UI redesign, `EN | Hinglish` language toggle (default EN), colour-blind friendly seat map, 5-tab mobile nav + More sheet, tablet icon rail (2026-12-30; Muse visual verify + deploy pending)
- [x] Phase 7: Real library seating layout (double opposite-facing tables, single wall rows, cabin partitions), bulk setup wizard with templates (100+ seats in one click), row layout editor with safety warnings, range select bulk actions, `0005_block_layout.sql` migration (2026-12-30; Muse verify + apply 0005 + deploy pending)
- [x] Phase 8: Shift-aware seat map (`All shifts` default, split half-booked cells, configurable shift segments/dots, updated legend), seat filter chips with counts (highlight/dim without hiding layout), shift-wise seat detail sheet with shift-aware waiting suggestions, Compact/Comfortable density toggle persisted in localStorage (2026-12-30; Muse verify + deploy pending)
- [x] Phase 9: Automation — QR student self-registration (`/join/[code]`) with owner approval, printable QR poster (`qrcode`), smart auto seat assign (gap-fill + gender/section + exam/pref aware with reasons & warnings), extra/corner/wall seats + `+ Wall row`, duplicate phone detection, dashboard waiting-list match, migration `0006_phase9_qr_gender.sql` (2026-12-30; Muse verify + apply 0006 + deploy pending)
- [x] Phase 10: PWA install (`manifest.webmanifest`, icons 192/512 + maskable + apple-touch-icon, `sw.js` + `offline.html`, update prompt, install banner + iOS guide), Web Push notifications (`web-push`, migration `0007_push_subscriptions.sql`, join-request alert, daily fee digest & trial reminders cron `/api/cron/daily`, Settings toggle + test notification, Dashboard AlertsCard, demo preview), Phase 9 tablet/mobile pending join-request badge fix (2026-12-30; Muse verify + apply 0007 + set Vercel env + deploy pending)
- [x] Phase 11: Single-plan pricing (`SeatSetu` ₹499/mo launch offer, ₹599 crossed out, ₹4,990/yr, legacy Basic/Pro compatible), daily rotating QR attendance (`/attend/[code]`, manual mark, study hours/streak, manual `wa.me` weekly report), student portal (`/me/[token]` with UPI pay, receipts, hours/streak, reset token), migration `0008_phase11_attendance_portal.sql` (2026-12-30; Muse verify + apply 0008 + deploy pending)
- [x] Phase 12: Numbered receipts (`SS-YYYY-NNN`, printable + WhatsApp share), part payments & discount/waive with balance tracking, student UPI payment claim verify flow (`/api/portal/[token]/claim`, duplicate block, owner push + in-app alert + approve/reject), migration `0009_phase12_receipts_claims.sql` (2026-12-30; Muse verify + apply 0009 + deploy pending)
- [x] Phase 13: Staff login + owner-granted permissions (`library_staff`, email/Google auto-link via `claim_staff_invites()`, scoped RLS for `admission`/`fees`/`attendance`/`reports`, owner-only Settings/billing/staff/delete, library switcher, light payment collector audit, demo staff View-as toggle), migration `0010_phase13_staff.sql` (2026-12-30; Muse verify + apply 0010 + deploy pending)
- [x] Phase 14: Compact fees cards (WhatsApp remind + Mark paid only, Discount in `⋯` menu, Cash/UPI + date Mark paid sheet), landing page visuals (phone-frame opposite-facing seat map preview, QR/portal/receipts/staff visual cards, concise EN/Hinglish copy), monthly expenses & profit tracking in Reports (owner-only CRUD, `reports` permission view), migration `0011_phase14_expenses.sql` (2026-12-30; Muse verify + apply 0011 + deploy pending)
- [ ] Patna me pehle 5 libraries ko demo + onboarding (Musallahpur Hat / Boring Road)
- [ ] Feedback loop: owner ki dikkat → PROGRESS.md → next phase

## Decisions log
- 2026-12-30: Naam **SeatSetu by Gps Labs** (Muse ne rakha, Guru badal sakte hain).
- 2026-12-30: Stack Next.js + TS + Tailwind; Phase 1 localStorage demo,
  Phase 2 Supabase. Reason: pehle bechne layak demo, backend baad me.
- 2026-12-30: Shifts day-one se model me hain (morning/evening/full_day),
  kyunki Patna libraries shift-wise seat bechti hain.
- 2026-12-30: Guru ka rule — chhote focused changes default, lekin
  engineering quality diff size se upar (AGENTS.md §1, highest priority).
- 2026-12-30: Seats har library ke hisaab se owner-configurable hongi
  (Phase 1.5), hardcoded 40-seat demo sirf seed hai.
