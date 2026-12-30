# SeatSetu by Gps Labs — Study Library Seat Management SaaS

## Product
SaaS for self-study libraries in Patna (Musallahpur Hat, Boring Road, Kankarbagh).
Owners currently manage seats, fees and waiting lists in registers + WhatsApp.
SeatSetu replaces that. Target price: ₹499–999/month per library.

## Users
- Library owner / manager (primary, pays)
- Students (later: seat availability, fee due view)

## Core MVP features
1. Seat map: visual grid of seats, status free / occupied / expiring soon / expired
2. Student list: name, phone, seat, plan (monthly), join date, fee due date, exam target (BPSC/UPSC/SSC/Banking/NEET/JEE)
3. Fee management: due list, mark paid, payment history, WhatsApp reminder link (wa.me deep link with prefilled Hinglish message) — no WhatsApp API in MVP
4. Waiting list: add student, when a seat frees up suggest next waiting student
5. Dashboard: total seats, occupied, free, fees due this week, monthly collection
6. Shifts: libraries sell seats by shift (morning/evening/full day) — seat can have different students per shift. Model this from day one.
7. Landing page to sell to library owners: Hinglish-friendly copy, pricing ₹499/₹999, demo CTA, Patna-focused.

## Tech decisions (supervisor: Muse)
- Next.js (App Router) + TypeScript + Tailwind CSS. Deploy target Vercel later.
- Phase 1: fully working front-end demo with seed data + localStorage persistence. No backend, no auth, no Supabase yet (Phase 2).
- Mobile-first: owner will use phone mostly. Hindi/Hinglish labels where natural, English for technical terms.
- Clean, fast, no heavy libraries. No paid APIs. No secrets in code.

## Rules for agy (implementer)
- Work ONLY inside this project folder. Never touch files outside it.
- Do not git push, do not deploy, do not install global packages.
- Small, verifiable steps. After each phase: run build/lint, fix errors.
- Write a short PHASE-NOTES.md update at end of each phase: what was done, how to run, what is pending.
- If context gets long, stop cleanly after finishing current file and note pending work in PHASE-NOTES.md. Supervisor will start a fresh session.
- Seed data must look like a real Patna library: Indian names, BPSC/SSC aspirants, fees ₹600–1,200/month, shifts.

## Phases
- Phase 1: Scaffold + landing page + dashboard + seat map + students + fees + waiting list (localStorage demo). Build must pass.
- Phase 2: Supabase backend + auth + multi-library (owner accounts).
- Phase 3: WhatsApp reminders automation, UPI payment links, student view, reports.
- Phase 4: Polish, deploy to Vercel, sales page final.

## Supervisor loop
Muse assigns one phase at a time, reviews diff + build output, checks agy usage
(5-hour limit) before each dispatch, and starts a fresh agy session per phase
to avoid context overflow. Guru approves direction changes.
