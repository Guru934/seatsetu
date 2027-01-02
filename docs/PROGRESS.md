# SeatSetu — Progress Log

Har task ke baad yahan dated entry jodo. Latest entry sabse upar.
Supervisor: Muse. Implementer: agy. Rules: `AGENTS.md`. Plan: `docs/ROADMAP.md`.

---

## 2027-01-02 — Live-demo review fixes (4 bugs, Go Small, agy)
- **Changes**:
  1. **WhatsApp reminder `"overoverdue"` typo (`src/lib/seat-utils.ts`)**:
     - **Root cause**: In `renderWhatsAppMessage`, Hinglish overdue mode first replaced `"date {dueDate} ko due hai"` with `"date {dueDate} se overdue hai"`, and then ran `.replaceAll("due hai", "overdue hai")`, which matched the substring inside `"overdue hai"` and produced `"overoverdue hai"`.
     - **Fix**: Switched to word-boundary regex replacements (`/\bdue hai\b/gi`, `/\bis due\b/gi`, `/date \{dueDate\} ko due hai/gi`) in both EN and Hinglish so `"overdue"` is never doubled.
  2. **Date format `MM/DD/YYYY` → `DD/MM/YYYY` (`src/lib/date.ts`, `src/components/Icons.tsx`, `src/components/DateInput.tsx`, and 6 form components)**:
     - **Root cause**: Native `<input type="date">` renders according to the browser/OS locale (`en-US` → `MM/DD/YYYY`), ignoring `en-IN` formatting elsewhere.
     - **Fix**: Added `formatDateDMY` in `src/lib/date.ts`, `IconCalendar` in `src/components/Icons.tsx`, and reusable `DateInput` (`src/components/DateInput.tsx`) that displays `DD/MM/YYYY` while overlaying the native `<input type="date">` (`showPicker()` on click + full mobile touch picker). Stored/emitted values remain ISO `YYYY-MM-DD`. Replaced all 6 `<input type="date">` usages (`StudentFormModal.tsx`, `JoinRequestsView.tsx`, `JoinRequestPage.tsx`, `FeesView.tsx`, `ExpensesSection.tsx`, `GoalTrackerCard.tsx`).
  3. **Shift auto check-out 30 min after shift end (`src/lib/attendance.ts`, `DashboardView.tsx`, `AttendanceView.tsx`, `StudentPortalPage.tsx`, `AttendCheckInPage.tsx`, `api/portal/[token]/route.ts`, `api/attendance/check/route.ts`, `api/attendance/status/route.ts`)**:
     - **Root cause**: Open sessions (`checkOut === null`) stayed counted as `"Andar"` indefinitely and accrued hours up to `now` (capped at 18h), inflating Avg Study hours for students who forgot to check out.
     - **Fix (read-time cap — zero cron, zero migration)**: Added `SHIFT_AUTO_CHECKOUT_GRACE_MINUTES = 30` and `resolveEffectiveCheckOut(record, shift, now)` in `src/lib/attendance.ts`. Open sessions resolve as auto checked out at `shift.endTime + 30 min` (IST), capping duration and removing the student from `"Andar"` / `isInsideNow`. Manual/QR check-outs are untouched; full-day shifts use their configured `endTime + 30 min`; overnight shifts wrap to the next day; sessions started after `endTime + 30 min` are skipped. Wired into all demo and live read paths (including Dashboard, AttendanceView with `(Auto)` label, Student Portal, Attend check-in, and API routes).
  4. **Seat Map Compact/Comfortable toggle contrast (`src/components/demo/SeatMapView.tsx`)**:
     - **Root cause**: Inactive button used muted `text-[#57534E]` next to the dark `#1C1917` active pill.
     - **Fix**: Updated pill border to `border-[#D6CFC2]` and inactive text to `text-[#292524] hover:bg-[#F4EFE6] hover:text-[#1C1917]` (active gets `shadow-xs`), preserving the warm-paper design language.
- **Verification**: `npx tsc --noEmit && npm run build` PASS (0 errors, 22/22 static pages). Regex & DMY sanity assertions passed.
- **Dependencies**: none added. **Migrations**: none. **Commit/push/deploy**: not performed.
- **Files touched**: `src/lib/seat-utils.ts`, `src/lib/date.ts`, `src/lib/attendance.ts`, `src/components/Icons.tsx`, `src/components/DateInput.tsx` (new), `src/components/demo/SeatMapView.tsx`, `src/components/demo/StudentFormModal.tsx`, `src/components/demo/JoinRequestsView.tsx`, `src/components/join/JoinRequestPage.tsx`, `src/components/demo/FeesView.tsx`, `src/components/demo/ExpensesSection.tsx`, `src/components/portal/GoalTrackerCard.tsx`, `src/components/demo/DashboardView.tsx`, `src/components/demo/AttendanceView.tsx`, `src/components/portal/StudentPortalPage.tsx`, `src/components/attend/AttendCheckInPage.tsx`, `src/app/api/portal/[token]/route.ts`, `src/app/api/attendance/check/route.ts`, `src/app/api/attendance/status/route.ts`, `docs/PROGRESS.md`.
- **Next**: Supervisor reviews diff, commits & deploys.

---

## 2027-01-01 — Phase 41 complete: /demo trial + login CTA banner & bug-hunt pass (agy)
- **Changes**:
  1. **Demo Conversion CTA (`src/components/demo/DemoApp.tsx`)**:
     - Added a slim, non-cluttered banner directly below `<header>` (demo mode only, `!isLive`, in normal flow so it never covers content) visible on mobile (~380px), tablet, and desktop.
     - Matches warm-paper / deep-teal design language (no gradients, no emoji icons) and respects EN/Hinglish toggle:
       - Primary CTA (`/login?mode=signup`): Hinglish `"14 din FREE trial shuru karein"` / EN `"Start 14-day FREE trial"`.
       - Secondary CTA (`/login`): `"Login"`.
     - Verified `/login?mode=signup` and `/login` are both handled in `src/components/auth/LoginView.tsx`.
  2. **Bugs found & fixed (Go Small)**:
     - **Custom shift reload wipe in demo (`src/lib/store.ts`)**: `isValidShift` only accepted hardcoded `"morning" | "evening" | "full_day"` IDs, so adding a custom shift in `/demo` and reloading caused `loadState()` to reject the saved state and wipe demo data back to seed. Fixed to accept any non-empty string shift ID.
     - **Reports Pending KPI label mismatch (`src/components/demo/ReportsView.tsx`)**: `buildMonthlyReport` computes `pendingStudents` as due in the selected month OR overdue, but the sublabel said `"Overdue + aaj due"` / `"Overdue + due today"`. Updated to `"Overdue + is mahine due"` / `"Overdue + due this month"`.
     - **Reports secondary KPI mobile overflow (`src/components/demo/ReportsView.tsx`)**: `grid-cols-3` at 380px gave each card ~105px width, squishing currency values and subtext. Updated to `grid-cols-2 sm:grid-cols-3` with Pending spanning `col-span-2 sm:col-span-1`.
     - **Dashboard Due-this-week sublabel mismatch (`src/components/demo/DashboardView.tsx`)**: `allDueThisWeekCount` includes both overdue students and those due in the next 7 days, while the sublabel only said `"Agle 7 din me due"` / `"Due in next 7 days"`. Updated to `"Overdue + agle 7 din me due"` / `"Overdue + next 7 days"`.
  3. **Larger / deferred items listed (NOT modified in this phase)**:
     - Custom shift time-range overlap check: `shiftsConflict()` in `src/lib/seat-utils.ts` checks `full_day` and identical IDs, not arbitrary start/end time overlap between two custom shifts.
     - `src/lib/store.ts` line 213: if all demo `paymentClaims` are ever cleared, `loadState()` re-seeds them when `length === 0` (currently unreachable since claims are approved/rejected rather than deleted).
     - `metadataBase` warning in Next.js build (`app/layout.tsx`) for resolving Open Graph / Twitter images — minor config cleanup for a future phase.
  4. **Supabase free-tier keep-alive note**:
     - No cron/keep-alive code added in this phase. Free-tier pausing after 7 quiet days is handled supervisor-side until upgrading to Pro.
- **Verification**: `npx tsc --noEmit && npm run build` PASS (0 errors, 22/22 static pages).
- **Dependencies**: none added. **Migrations**: none. **Commit/push/deploy**: not performed.
- **Files touched**: `src/components/demo/DemoApp.tsx`, `src/lib/store.ts`, `src/components/demo/ReportsView.tsx`, `src/components/demo/DashboardView.tsx`, `docs/PROGRESS.md`.
- **Next**: Supervisor reviews diff, commits & deploys so outreach traffic sees the trial + login CTA on `/demo`.

---

## 2027-01-01 — Phase 40 complete: full live test fixes (staff invite email, live polling, check-out guard UX, 3 polish fixes, agy)
- **Changes**:
  1. **Staff invite email & resend (`src/app/api/staff/invite/route.ts`, `src/app/api/staff/check-invite/route.ts`, `supabase/templates/invite.html`, `supabase/config.toml`, `src/components/demo/StaffManagementCard.tsx`, `src/components/demo/SettingsView.tsx`, `src/components/demo/DemoApp.tsx`, `src/components/app/AppShell.tsx`, `src/components/auth/LoginView.tsx`, `src/lib/i18n.ts`)**:
     - Added owner-authenticated `POST /api/staff/invite` route that verifies `is_library_owner` and reads `library.name`, `staff.name`, `staff.email` strictly from DB (never trusts caller payload). Calls `admin.auth.admin.inviteUserByEmail` with `invited_library_name` metadata and redirect to `/login?invite=1&library=...&email=...`; if the email already exists in Auth (resend or existing SeatSetu account), falls back cleanly to `resetPasswordForEmail` so a fresh password-set link goes out through Brevo SMTP.
     - Added branded Hinglish template `supabase/templates/invite.html` (`"Aapko {{ .Data.invited_library_name }} me SeatSetu par staff banaya gaya hai"`) and wired `[auth.email.template.invite]` in `supabase/config.toml`.
     - Added rate-limited `POST /api/staff/check-invite` returning only `{ invited: boolean }`. In `LoginView.tsx`, Sign Up tab checks invited status on email blur and **hides/skips required Library name** for invited staff. Invite link (`?invite=1` / `type=invite`) lands directly on password-set screen with a clear library invite banner.
     - In `StaffManagementCard.tsx`, added inline invite-sent / invite-failed banner right after adding staff plus a **"Dobara bhejein" / "Resend invite"** button on both the banner and every `invited` staff row (with loading state).
     - **Hosted Supabase / Brevo note**:
       - Paste `supabase/templates/invite.html` (subject: `SeatSetu — Aapko staff invite mila hai`) into Supabase Dashboard → *Authentication → Email Templates → Invite user*.
       - **Email sender display name** issue is a **Brevo SMTP setting** (not a code issue) — left untouched in code as requested.
  2. **Live update polling (`src/components/demo/DemoApp.tsx`, `src/components/app/AppShell.tsx`)**:
     - Added lightweight 30-second background polling (`onRefreshLive` calling `loadJoinRequests` + `loadAttendance`) when tab is visible, plus immediate refresh on `visibilitychange` back to visible.
     - Automatically refreshes Dashboard, Join Requests, Attendance, and pending join-request badges (sidebar, tablet rail, mobile More button) with zero page reload and no extra migration required.
  3. **Check-out double-tap guard message (`src/components/attend/AttendCheckInPage.tsx`, `src/components/portal/PortalQrScannerModal.tsx`)**:
     - Kept the 1-minute accidental double-tap guard so an entrance double-scan never immediately checks the student out.
     - Replaced the confusing `"double-tap ignore kiya gaya"` / `"Already recorded"` wording with clear Hinglish/EN guidance:
       - Right after check-in: `"Abhi-abhi check-in hua hai — thodi der (1 min) baad check-out karein."`
       - Right after check-out: `"Abhi-abhi check-out hua hai — thodi der (1 min) baad dobara check-in karein."`
  4. **Small fixes**:
     - **(a) Signup success banner (`src/components/auth/LoginView.tsx`)**: Cleared `info` state when switching between Sign In and Sign Up tabs so the confirmation banner does not linger on Sign Up.
     - **(b) Settings reload Attendance QR (`src/components/demo/AttendanceQrCard.tsx`)**: Cached resolved `{ joinCode, code }` in `sessionStorage` (`seatsetu_att_qr_cache_<libraryId>`, updated/cleared on regenerate or error) so the QR renders instantaneously on reload while refreshing silently in the background without blanking `qrDataUrl`.
     - **(c) Join page shift fees (`src/components/join/JoinRequestPage.tsx`)**: Added formatted monthly fee (`formatINR(sh.defaultFee)/mo`) to every shift option in the dropdown plus a clean subtle fee line under the select for the chosen shift.
- **Verification**: `npx tsc --noEmit && npm run build` PASS (0 errors, 22/22 static pages, new `/api/staff/invite` and `/api/staff/check-invite` routes built cleanly).
- **Dependencies**: none added. **Migrations**: none. **Commit/push/deploy**: not performed (supervisor handles).
- **Files touched**: `src/app/api/staff/invite/route.ts` (new), `src/app/api/staff/check-invite/route.ts` (new), `supabase/templates/invite.html` (new), `supabase/config.toml`, `src/lib/i18n.ts`, `src/components/demo/StaffManagementCard.tsx`, `src/components/demo/SettingsView.tsx`, `src/components/demo/DemoApp.tsx`, `src/components/app/AppShell.tsx`, `src/components/auth/LoginView.tsx`, `src/components/attend/AttendCheckInPage.tsx`, `src/components/portal/PortalQrScannerModal.tsx`, `src/components/demo/AttendanceQrCard.tsx`, `src/components/join/JoinRequestPage.tsx`, `docs/PROGRESS.md`.
- **Next**: Supervisor pastes `supabase/templates/invite.html` in Supabase Dashboard, verifies Brevo sender display name, reviews diff, commits & deploys.

---

## 2026-12-31 — Phase 39 complete: real signup test fixes (8 items, agy)
- **Changes**:
  1. **Fee due date double-advance fix (`src/lib/payments.ts`, `src/components/demo/DemoApp.tsx`)**:
     - **Root cause**: `StudentFormModal` defaulted a new student's `feeDueDate` to `joinDate + 1 month` (e.g. `2027-01-31` for a `2026-12-31` joiner). Recording their first full ₹600 payment on `2026-12-31` called `addMonths("2027-01-31", 1)` → `2027-02-28` (59 days!), while `dueDateSnapshot` on the receipt showed `2027-01-31`.
     - **Fix**: Updated `computePaymentCycleUpdate` to accept `{ paidDate, hasPriorPayments }`. When a brand-new student with zero prior full payments pays on a cycle whose `feeDueDate` is already strictly after `paidDate`, `nextDueDate` stays `student.feeDueDate` (`2027-01-31`) instead of double-advancing. For all full payments, `dueDateSnapshot` now equals `nextDueDate` so receipt, student list, and portal always display the exact same date. Wired into both `handleMarkPaid` and `handleApproveClaim` in `DemoApp.tsx` (works identically in demo and live Supabase modes).
  2. **Signup confirmation email template & message (`supabase/templates/confirmation.html`, `supabase/config.toml`, `src/lib/i18n.ts`)**:
     - Added Hinglish branded SeatSetu confirmation email template (`supabase/templates/confirmation.html`) and wired `[auth.email.template.confirmation]` in `supabase/config.toml`.
     - Updated post-signup message (`auth.infoSignUpVerify`): Hinglish `"Email par confirmation link bheja hai, spam bhi check karein, link dabakar login karein."` (EN equivalent updated too).
     - **Hosted Supabase action required (cannot be changed from code alone)**:
       - To change **From / sender name** from `"Supabase Auth"` to `"SeatSetu"`: configure **Custom SMTP** in Supabase Dashboard → *Project Settings → Auth → SMTP Settings* (e.g., Resend / Brevo / Zoho SMTP with verified sender domain like `noreply@seatsetu...`, sender name `SeatSetu`).
       - Paste `supabase/templates/confirmation.html` subject (`SeatSetu — Apna email confirm karein`) and body into Supabase Dashboard → *Authentication → Email Templates → Confirm signup* (or push config via CLI).
  3. **Confirmation link redirect & hash token handling (`src/components/auth/LoginView.tsx`, `src/components/LandingView.tsx`, `supabase/config.toml`)**:
     - Passed `emailRedirectTo: ${window.location.origin}/login?confirmed=1` in `supabase.auth.signUp`.
     - Added `https://seatsetu.vercel.app/login` and `https://seatsetu.vercel.app/app` to `additional_redirect_urls` in `supabase/config.toml`. (Also ensure these are added in Supabase Dashboard → *Authentication → URL Configuration → Redirect URLs*.)
     - Handled confirmation redirect (`?confirmed=1`, `type=signup`, `access_token=`) in `LoginView.tsx`, showing `"Email confirm ho gaya, ab login karein."` and clearing the URL hash cleanly.
     - Added fallback forwarder in `LandingView.tsx`: if an older/default confirmation link lands on `/#...type=signup` or `access_token=`, it immediately redirects to `/login` preserving query/hash.
  4. **Onboarding prefill & owner name greeting (`src/components/app/AppShell.tsx`, `src/components/app/OnboardingWizard.tsx`)**:
     - Read `full_name` and `library_name` from `session.user.user_metadata` in `AppShell.tsx` and passed them to `OnboardingWizard.tsx` to prefill both **Library name** and new **Owner name** field (saved as `owner_name` in `libraries`).
     - Updated `currentActor.name` in `AppShell.tsx` to prefer `state?.settings.ownerName || userFullName || userEmail?.split("@")[0] || "Owner"` so dashboard greeting uses the real owner name instead of email prefix. `SettingsView` already reads `settings.ownerName`.
  5. **Duplicate city fix (`src/lib/seat-utils.ts`, `DashboardView`, `DemoApp`, `FeesView`, `QrPosterCard`, `AttendanceQrCard`, `AttendCheckInPage`, `StudentPortalPage`)**:
     - Added `formatLocation(area, city)` helper that avoids appending `city` when `area` already equals or ends with `city` (fixes `"Test Area, Patna, Patna"` → `"Test Area, Patna"`).
  6. **Attendance QR poster loading & dummy placeholder (`src/components/demo/AttendanceQrCard.tsx`, `src/components/attend/AttendCheckInPage.tsx`)**:
     - Generated on-screen QR at crisp `512px` with `errorCorrectionLevel: "M"` (faster on phones) and replaced blank loading state with a spinner + clear `"Link load ho raha hai..."` / `"Loading link..."` input placeholder.
     - Changed mobile number placeholder in `AttendCheckInPage.tsx` from `"9835011201"` to dummy `"98765 43210"`.
  7. **Instant Fees collected total update (`src/components/demo/DemoApp.tsx`)**:
     - Updated `handleMarkPaid` in live Supabase mode to apply an **optimistic state update** immediately (updating `students` and prepending `payment` to `payments`), replacing the temp payment with the server-returned `savedPayment` on success and rolling back cleanly on error.
  8. **Onboarding summary unit & 14-day trial mention (`src/lib/i18n.ts`, `src/components/app/OnboardingWizard.tsx`)**:
     - Added optional `unit` parameter to `t.layout.previewTotal` so onboarding displays `"tables"` / `"cabins"` / `"rows"` accurately (e.g. `"5 tables · 100 seats"` instead of `"5 rows"`).
     - Updated onboarding badge (`"14 din FREE trial · 1 minute setup"`) and added a clear 14-day free trial callout banner.
- **Verification**: `npx tsc --noEmit && npm run build` PASS (0 errors, 20/20 static pages).
- **Dependencies**: none added. **Migrations**: none. **Commit/push/deploy**: not performed (supervisor handles).
- **Files touched**: `src/lib/payments.ts`, `src/lib/seat-utils.ts`, `src/lib/i18n.ts`, `src/components/auth/LoginView.tsx`, `src/components/LandingView.tsx`, `src/components/app/AppShell.tsx`, `src/components/app/OnboardingWizard.tsx`, `src/components/demo/DemoApp.tsx`, `src/components/demo/DashboardView.tsx`, `src/components/demo/FeesView.tsx`, `src/components/demo/AttendanceQrCard.tsx`, `src/components/demo/QrPosterCard.tsx`, `src/components/attend/AttendCheckInPage.tsx`, `src/components/portal/StudentPortalPage.tsx`, `supabase/config.toml`, `supabase/templates/confirmation.html` (new), `docs/PROGRESS.md`.
- **Next**: Supervisor applies SMTP + confirmation email template + Redirect URLs in Supabase Dashboard, reviews diff, pushes & deploys.

---

## 2026-12-31 — Phase 38 complete: jsqr fallback for portal QR scan (agy)
- **Dependency added (Guru approved 2026-12-31)**: `jsqr` (`^1.4.0`, zero sub-dependencies, bundles its own TypeScript types — no extra packages added).
- **Changes**:
  - Updated `src/components/portal/PortalQrScannerModal.tsx`:
    - Keeps native `BarcodeDetector` (`formats: ["qr_code"]`) as the fast path when available.
    - When `BarcodeDetector` is unavailable (e.g., iPhone Safari / Firefox) or its constructor throws, dynamically imports `jsqr` (`await import("jsqr")`, verified emitted as a separate lazy chunk `0o59_t-or4llz.js` / 127KB uncompressed) only after the camera stream starts. Handles both default and CJS interop shapes.
    - Reuses a single offscreen `<canvas>` with `willReadFrequently: true`, caps width to `640px` preserving aspect ratio, decodes with `jsQR(imageData.data, targetW, targetH, { inversionAttempts: "dontInvert" })`, and throttles scanning to `200ms` (`setTimeout`) instead of every frame.
    - Extracted shared `handleDecodedValue` so both `BarcodeDetector` and `jsqr` paths go through the exact same `parseAttendanceQrValue` / error / `submitAttendance` flow with zero duplicate logic.
    - Added `scanSessionRef` cancellation guard + `timeoutRef` cleanup so closing/reopening the modal mid-`getUserMedia` or mid-`import("jsqr")` stops tracks cleanly and never leaks state or timers.
    - Preserved Phase 37 behavior: `onAttendanceUpdatedRef` / `startScannerRef` keep demo QR simulate success feedback intact; camera permission denied (`NotAllowedError`/`PermissionDeniedError`) and camera start failures keep exact existing messages; `"unsupported"` phase is no longer triggered merely because `BarcodeDetector` is missing (only when `navigator.mediaDevices.getUserMedia` is unavailable or `jsqr` / 2D canvas context fails to initialize).
  - Phase 37 uncommitted files (`src/components/portal/StudentPortalPage.tsx`, `src/lib/review-prompt.ts`, `src/lib/store.ts`) were left completely untouched.
- **Verification**:
  - `npx tsc --noEmit && npm run build` PASS (0 errors, 20/20 static pages).
  - Confirmed `jsqr` (`topRightFinderPattern`) lives solely in separate dynamic chunk `.next/static/chunks/0o59_t-or4llz.js`.
- **Migrations**: none. **Deploy/commit/push**: not performed (supervisor handles).
- **Files touched (Phase 38)**: `package.json`, `package-lock.json`, `src/components/portal/PortalQrScannerModal.tsx`, `docs/PROGRESS.md`.
- **Next**: Supervisor reviews combined Phase 37 + Phase 38 diff, tests QR scan on iPhone Safari / Firefox + demo simulate, commits & deploys.

---

## 2026-12-31 — Phase 37 complete: Phase 36 live QA follow-up fixes (2 items, agy)
- **Changes**:
  1. **Demo QR simulate feedback (`src/components/portal/PortalQrScannerModal.tsx`, `src/components/portal/StudentPortalPage.tsx`)**:
     - **Root cause**: `StudentPortalPage` passed an inline `onAttendanceUpdated={() => { void loadPortal(); }}` callback. Clicking `"Demo: Attendance QR scan simulate karein"` updated `localStorage`, set `phase = "success"`, and called `onAttendanceUpdated()`, which triggered a parent re-render → new callback identity → new `submitAttendance` → new `startScanner` → `useEffect([open, startScanner, stopCamera])` re-ran and immediately reset `phase` back to `"unsupported"` (wiping the success feedback).
     - **Fix**: Stored `onAttendanceUpdated` and `startScanner` in refs inside `PortalQrScannerModal` so the open effect only starts the scanner on modal open (not on parent re-renders/attendance updates/language toggles). Wrapped demo simulation in `try/catch` for clear error feedback, and memoized `handleAttendanceUpdated` in `StudentPortalPage`. Simulate works cleanly in `unsupported` phase, shows green success (`Check-In ho gaya!` / `Check-Out ho gaya!` / `Pehle hi record ho chuka hai`), and refreshes hero/study-hours/attendance immediately behind the modal.
  2. **Google Review Card missing in demo (`src/lib/review-prompt.ts`, `src/lib/store.ts`, `src/components/portal/StudentPortalPage.tsx`)**:
     - **Root causes**: (a) Legacy Phase 34 global dismiss key (`seatsetu_review_dismissed = "1"`) permanently hid the card even on `/me/demo-token-st-1`; (b) `resetState()` / `writeFreshSeed()` never cleared demo tokens' per-student review keys (`seatsetu_review_done:<hash>`, `seatsetu_review_dismissed_at:<hash>`); (c) same-day stale unmodified pre-Phase-34 `seatsetu_demo_state_v3` had `googleReviewUrl: undefined`.
     - **Fix**: Added `ignoreLegacyGlobal` option to `isReviewHiddenLocally` (used only for `demo-token-*` portals so real/non-demo students keep legacy permanent dismiss + 90-day dismiss + review-done behavior 100% unchanged). Added `clearReviewStateForTokens` and called it inside `writeFreshSeed()` for demo tokens only (leaves `seatsetu_review_dismissed` and real-student keys untouched). Restored default `googleReviewUrl` in `loadState()` when missing on an unmodified (`!isDemoDirty()`) same-day demo seed. Synced `reviewHidden` on demo `storage` events. Card renders right after Payment Receipts (`Fees ki Raseed`) and before Recent Attendance (`Haal ki Haaziri`) in fresh demo state.
- **Verification**:
  - `npx tsc --noEmit && npm run build` PASS (0 errors, 20/20 static pages).
  - Node assertions verified `review-prompt.ts`: legacy global key still hides real tokens & stays untouched on demo reset; demo ignores legacy key; demo dismiss/done restore on reset; real 90-day dismiss & permanent done unchanged.
- **Dependencies**: none added. **Migrations**: none. No commit/push/deploy performed.
- **Files touched**: `src/lib/review-prompt.ts`, `src/lib/store.ts`, `src/components/portal/PortalQrScannerModal.tsx`, `src/components/portal/StudentPortalPage.tsx`, `docs/PROGRESS.md`.
- **Next**: Supervisor reviews diff, runs live QA on `/me/demo-token-st-1` (QR simulate + Google review card after reset), commits & deploys.

---

## 2026-12-31 — Phase 36 complete: student portal home-screen + QR scan + notice push + 3 polish (agy)
- **Migration (NOT applied — supervisor applies)**:
  - `supabase/migrations/0018_phase36_student_push_subscriptions.sql` makes `public.push_subscriptions.owner_id` nullable, adds nullable `student_id uuid references public.students(id) on delete cascade`, adds subject check constraint (`owner_id is not null or student_id is not null`), and adds partial indexes for student notice subscriptions. Existing owner RLS stays strictly `owner_id = auth.uid()`.
- **Changes**:
  1. **Home Screen Add — per-student direct launch (`src/app/me/[token]/manifest.webmanifest/route.ts`, `src/app/me/[token]/page.tsx`, `src/components/portal/PortalInstallCard.tsx`, `src/components/PwaProvider.tsx`)**:
     - Added dynamic per-student manifest route setting `start_url` & `scope` to `/me/<token>` so the Home Screen icon opens THAT student's portal directly.
     - Linked manifest & Apple Web App metadata via `generateMetadata` in `/me/[token]/page.tsx`.
     - Added `PortalInstallCard`: real 1-tap `beforeinstallprompt` install button on Android/Chrome (via `usePwa()`), clear 3-step `Share → Add to Home Screen → Add` instructions on iPhone Safari (noting auto-install button doesn't work on iPhone), and Chrome/menu fallback otherwise.
     - Suppressed `PwaProvider`'s duplicate floating bottom banner on `/me/*` routes while keeping `beforeinstallprompt` capture active.
  2. **Portal Attendance QR Scan (`src/components/portal/PortalQrScannerModal.tsx`, `src/lib/attendance.ts`, `src/app/api/attendance/check/route.ts`, `src/app/api/portal/[token]/route.ts`, `src/lib/types.ts`)**:
     - Added prominent optional **"Attendance QR scan karein"** / **"Scan Attendance QR"** button inside the portal hero card.
     - Zero new dependencies: uses `navigator.mediaDevices.getUserMedia` + native browser `BarcodeDetector` (`formats: ["qr_code"]`).
     - Added `parseAttendanceQrValue` helper validating `/attend/<joinCode>?c=<staticCode>` QR URLs.
     - Uses `portalToken` as identity (no phone number entry needed). Shows clear errors for invalid QR, replaced QR, and **wrong library** (both client-side via `expectedJoinCode` and server-side `wrong_library` response in `POST /api/attendance/check`).
     - Handles denied camera permission and unsupported browsers (`BarcodeDetector` missing) gracefully by guiding students to the existing phone camera poster scan / number check-in flow.
     - Demo mode supports QR scan simulation directly updating `localStorage` attendance (with 1-min double-tap dedupe + multiple daily sessions).
     - **Dependency proposal (NOT installed — needs supervisor approval)**: `BarcodeDetector` works natively on Chrome/Edge Android, but iOS Safari & Firefox do not ship it yet. If you want built-in in-portal camera scanning on iPhone Safari too, approve adding **`jsqr`** (~40KB gzipped, zero sub-dependencies) as a canvas fallback when `BarcodeDetector` is absent.
  3. **Notice Push Notification (`src/components/portal/PortalNoticePushCard.tsx`, `src/app/api/portal/[token]/push/route.ts`, `src/app/api/notifications/notice/route.ts`, `src/components/demo/DemoApp.tsx`)**:
     - Added **"Notice ki khabar paayein"** / **"Get notice alerts"** opt-in card on Student Portal.
     - On iPhone (when not standalone), clearly explains that notifications work **only after adding to Home Screen** (`Share → Add to Home Screen`).
     - Demo mode shows full interactive opt-in UI (`localStorage` persisted) with clear demo preview note.
     - `POST/DELETE /api/portal/[token]/push` links Web Push subscriptions to the active student (`student_id`), rate-limited, gracefully returns `503 migration_pending` until `0018` is applied.
     - `POST /api/notifications/notice` (owner-authenticated, reads `libraries.name` & `libraries.notice_text` from DB — never trusts caller text) pushes a short truncated notice to all opted-in students of that library, each opening `/me/<student_token>`. Wired best-effort into `DemoApp.tsx` `handleUpdateSettings` when a notice is published in live mode.
  4. **Polish — Students tab (`src/components/demo/StudentsView.tsx`)**:
     - Renamed WhatsApp portal share button from `"Portal"` to **`"Share Portal"`** (opens WhatsApp in new tab) and kept **`"Preview"`** clearly labeled separately (desktop table + 2-row 380px-friendly mobile card).
  5. **Polish — Fees → History Receipt Modal (`src/components/Modal.tsx`)**:
     - Rendered `Modal` through `createPortal(..., document.body)` so `ReceiptModal` on `Fees → History` (and every other modal) always opens as a true viewport-level in-page modal above any parent stacking context.
  6. **Polish — Google Review Card placement (`src/components/portal/StudentPortalPage.tsx`)**:
     - Moved `GoogleReviewCard` immediately **after** Payment Receipts (`Fees ki Raseed`) and **before** Recent Attendance (`Haal ki Haaziri`).
- **Verification**: `npx tsc --noEmit && npm run build` PASS (0 errors, 20/20 static pages; `/api/notifications/notice`, `/api/portal/[token]/push`, and `/me/[token]/manifest.webmanifest` built cleanly).
- **Dependencies**: none added. **Migration**: `0018_phase36_student_push_subscriptions.sql` created, NOT applied. No deploy/push performed.
- **Files touched**: `supabase/migrations/0018_phase36_student_push_subscriptions.sql` (new), `src/app/me/[token]/manifest.webmanifest/route.ts` (new), `src/app/api/portal/[token]/push/route.ts` (new), `src/app/api/notifications/notice/route.ts` (new), `src/components/portal/PortalInstallCard.tsx` (new), `src/components/portal/PortalQrScannerModal.tsx` (new), `src/components/portal/PortalNoticePushCard.tsx` (new), `src/app/me/[token]/page.tsx`, `src/app/api/portal/[token]/route.ts`, `src/app/api/attendance/check/route.ts`, `src/lib/types.ts`, `src/lib/attendance.ts`, `src/components/PwaProvider.tsx`, `src/components/Modal.tsx`, `src/components/portal/StudentPortalPage.tsx`, `src/components/demo/StudentsView.tsx`, `src/components/demo/DemoApp.tsx`, `docs/PROGRESS.md`.
- **Next**: Supervisor applies `0016`–`0018` migrations in Supabase, reviews git diff, decides on optional `jsqr` dependency for iOS Safari in-portal QR scanning, pushes & deploys.

---

## 2026-12-31 — Phase 35 complete: Google review card one-time display + 90-day dismiss (agy)
- **Migration (NOT applied — supervisor applies)**:
  - `supabase/migrations/0017_phase35_student_review_done.sql` adds nullable `review_done_at timestamptz` column to `public.students` (no anon RLS policy; writes happen solely via `POST /api/portal/[token]/review`).
- **Changes**:
  1. **One-time click & student-scoped persistence (`src/lib/review-prompt.ts`, `src/components/portal/StudentPortalPage.tsx`)**:
     - Added pure helper module using hashed per-token `localStorage` keys (`seatsetu_review_done:<hash>` and `seatsetu_review_dismissed_at:<hash>`) so each student/library has isolated state without storing raw portal tokens in key names.
     - Clicking the review card/link permanently hides it on that device immediately and records `review_done_at` on the student record (`POST /api/portal/[token]/review` with `keepalive: true` in live mode, `student.reviewDoneAt` in demo mode). Card unmount is deferred 150ms on link clicks so mobile browsers never cancel `target="_blank"` navigation.
  2. **"Review de diya hai" / "I already reviewed" button (`src/components/portal/GoogleReviewCard.tsx`)**:
     - Extracted compact mobile-first review card (`p-3.5`, wrapping headline + `whitespace-normal` button fitting cleanly inside 380px with zero overflow) with `"Review de diya hai"` (Hinglish) / `"I already reviewed"` (EN) button that permanently hides the card and persists `review_done_at`.
  3. **90-day `(×)` dismiss + legacy key support (`src/lib/review-prompt.ts`)**:
     - Dismissing with `(×)` stores a timestamp (`seatsetu_review_dismissed_at:<hash>`) and hides the card for 90 days; after 90 days it may reappear.
     - Legacy permanent key `"seatsetu_review_dismissed" === "1"` continues to keep the card permanently hidden. New writes never touch the legacy global key.
  4. **Secure portal-token API + safe fallback (`src/app/api/portal/[token]/review/route.ts`, `src/app/api/portal/[token]/route.ts`, `src/lib/types.ts`)**:
     - `POST /api/portal/[token]/review` validates active `portal_token`, applies sliding-window rate limiting (`10/10m` per IP+token scope, `30/10m` per IP), accepts no request body fields, and idempotently sets `review_done_at` once (`.is("review_done_at", null)`). Returns `503 migration_pending` gracefully if `0017` is not yet applied.
     - Updated `GET /api/portal/[token]` to return `student.reviewDoneAt` with ordered column fallbacks so `0012`/`0013` fields (`exam_name`, `exam_date`, `daily_goal_minutes`, `claims_disabled`) are preserved while `0017` is pending.
  5. **Phase 34 rules preserved**: Card stays hidden when `googleReviewUrl` is empty or fees are overdue (`dueDiff < 0`); receipt review link & print preview (`ReceiptModal.tsx`, `print.ts`) untouched.
- **Verification**: `npx tsc --noEmit && npm run build` PASS (0 errors, 19/19 static pages, `/api/portal/[token]/review` built). Verified distinct token hashes, 90-day cutoff math, and untouched legacy key via Node check.
- **Dependencies**: none added. No deploy/push performed. Migration `0017` NOT applied.
- **Files touched**: `supabase/migrations/0017_phase35_student_review_done.sql` (new), `src/lib/review-prompt.ts` (new), `src/app/api/portal/[token]/review/route.ts` (new), `src/components/portal/GoogleReviewCard.tsx` (new), `src/lib/types.ts`, `src/app/api/portal/[token]/route.ts`, `src/components/portal/StudentPortalPage.tsx`, `docs/PROGRESS.md`.
- **Next**: Supervisor applies `0016_phase34_review_notice.sql` and `0017_phase35_student_review_done.sql` in Supabase, reviews git diff, pushes & deploys.

---

## 2026-12-31 — Phase 34 complete: Google review link + Notice board + student portal fixes (10 items, agy)
- **Migration (NOT applied — supervisor applies)**:
  - `supabase/migrations/0016_phase34_review_notice.sql` adds nullable `google_review_url`, `notice_text`, and `notice_updated_at` columns to `public.libraries`.
  - Both `src/lib/db.ts` (`saveSettings`) and `src/app/api/portal/[token]/route.ts` gracefully fall back if the new columns are not yet present.
- **Changes**:
  1. **Google Review Link**:
     - Added optional `googleReviewUrl` field in `SettingsView.tsx` (persisted via `db.ts` / `store.ts` with `http(s)` safety check via `getSafeHttpUrl` in `print.ts`).
     - Added dismissible Google Review card on `StudentPortalPage.tsx` (star icon, `"Library pasand aayi? Google par review dein"`, hidden when empty, overdue, or dismissed via `localStorage`).
     - Added `"Google par review dein"` link below `ReceiptModal.tsx` and compact QR + link on print preview & printed receipt HTML (`print.ts`).
     - Sample Google review URL added to demo seed (`seed.ts`).
  2. **Notice Board**:
     - Created reusable `src/components/demo/NoticeBoardCard.tsx` for Dashboard (compact, owner-only) and Settings (one active notice at a time, 240 chars, date badge, clear/remove button).
     - Added dismissible amber strip on `StudentPortalPage.tsx` right below the seat card and above the fee card (`"Owner notice · 31 Dec — <text>"`), persisted per notice key in `localStorage` so a new notice shows again.
     - Sample notice added to demo seed (`seed.ts`).
  3. **Demo attendance sync**:
     - Replaced `Date.now()`-based live check-in jitter in `seed.ts` with deterministic IST schedule timestamps (clamped safely before `now - 5 min`).
     - Added `storage` & `visibilitychange` listeners in `StudentPortalPage.tsx` (demo mode) so owner check-in/out edits immediately sync with the portal.
  4. **New student empty-state line**: Added `"Pehla QR scan karte hi aapke study hours yahan dikhenge."` in Study Hours & Streak (when 0 attendance/minutes) and Recent Attendance.
  5. **Far-due fee buttons muted**: When `dueDiff >= 14` days and no partial payment is pending, `"UPI se pay karein"` and `"Maine pay kar diya"` render smaller/muted with a paid reassurance note; close/overdue dues stay prominent.
  6. **Hinglish portal headings**: Localized `Seat aur Table`, `Padhai ke ghante & Streak`, `Exam & Goal Tracker`, `Fees ki Raseed`, `Haal ki Haaziri`, `Owner ko Call`, `Abhi Andar`, and `Lagatar` in Hinglish mode (`StudentPortalPage.tsx`, `GoalTrackerCard.tsx`).
  7. **Portal preview button**: Added `"Portal dekhein"` (`Preview portal`) link opening `/me/<token>` in a new tab on desktop table + desktop/mobile overflow menus in `StudentsView.tsx`.
  8. **Install banner repositioned**: Moved the `"Add to Home Screen"` hint below the hero/seat/notice/fee/receipt/attendance cards as a compact single strip so student details appear immediately on first load.
  9. **Seat map filter & legend**: Renamed `any_free` to `"Kam se kam ek shift free"` / `"At least 1 shift free"` (`i18n.ts`), and made the legend `Free` count reflect the active shift view (`SeatMapView.tsx`).
  10. **Fees heading clarity**: Updated `tabDue` to `"Fees list · ${n} due"` in both EN and Hinglish (`i18n.ts`).
- **Verification**: `npx tsc --noEmit && npm run build` PASS (0 errors, 19/19 static pages).
- **Dependencies**: none added (`qrcode` already installed). No deploy/push performed. Migration `0016` NOT applied.
- **Files touched**: `supabase/migrations/0016_phase34_review_notice.sql` (new), `src/components/demo/NoticeBoardCard.tsx` (new), `src/lib/types.ts`, `src/lib/db.ts`, `src/lib/seed.ts`, `src/lib/store.ts`, `src/lib/print.ts`, `src/lib/i18n.ts`, `src/app/api/portal/[token]/route.ts`, `src/components/Icons.tsx`, `src/components/ReceiptModal.tsx`, `src/components/portal/StudentPortalPage.tsx`, `src/components/portal/GoalTrackerCard.tsx`, `src/components/demo/SettingsView.tsx`, `src/components/demo/DashboardView.tsx`, `src/components/demo/DemoApp.tsx`, `src/components/demo/FeesView.tsx`, `src/components/demo/StudentsView.tsx`, `src/components/demo/SeatMapView.tsx`, `docs/PROGRESS.md`.
- **Next**: Supervisor applies `0016_phase34_review_notice.sql` in Supabase, reviews git diff, pushes & deploys.

---

## 2026-12-31 — Phase 33 complete: live demo QA fixes (8 items, agy)
- **Changes**:
  1. **Seat Map header & Dashboard free-seat label (`src/components/demo/SeatMapView.tsx`, `src/components/demo/DashboardView.tsx`)**:
     - Block header now switches accurately with the active shift tab: in `All shifts` mode it shows `Fully free X · Half-booked Y` (Hinglish: `Poori free X · Half-booked Y`), and in single-shift mode (e.g. Morning / Evening) it shows exact shift-specific free count (`freeForViewInBlock`).
     - Dashboard KPI subtitle updated from `"shift khali"` to `"seats me shift free"` / `"seats with open shift"` so it clearly represents physical seat count, not slot count.
  2. **Fees Due List count & grammar (`src/components/demo/FeesView.tsx`, `src/lib/i18n.ts`)**:
     - Due list tab count now counts only students who actually have a due fee (overdue, due within 7 days, or partial balance due) instead of all students including paid ones.
     - Fixed singular/plural grammar in `overduePending` (`"1 student pending"` / `"N students pending"`), `overdueFees` (`"1 fee overdue hai"` / `"N fees overdue hain"`), and `pendingSub` (`"1 student"` / `"N students"`).
  3. **Reports vs Dashboard pending/due sublabels (`src/components/demo/ReportsView.tsx`, `src/components/demo/DashboardView.tsx`)**:
     - Added clear scope sublabels under both KPI cards: Reports Pending card shows `"Overdue + aaj due"` / `"Overdue + due today"`, Dashboard Due this week card shows `"Agle 7 din me due"` / `"Due in next 7 days"`.
  4. **Attendance demo seed future check-out & Not scanned label (`src/lib/seed.ts`, `src/components/demo/DashboardView.tsx`)**:
     - Clamped today's completed demo seed `checkOut` timestamps to strictly before `now - 5 min` (and falls back to live inside session if early morning before 06:30 IST) so demo never shows a future check-out time.
     - Replaced `"absent"` on Dashboard today's attendance summary with `"scan nahi kiya"` (Hinglish) / `"not scanned"` (EN).
  5. **Mobile Visual Seat Picker layout (`src/components/demo/VisualSeatPicker.tsx`)**:
     - Made `double` table rows with `<= 10` seats per side fit edge-to-edge on `380px` screens via responsive CSS grid (`minmax(0, 1fr)`) with compact mobile padding/typography — zero horizontal scroll.
     - Refactored picker modal body into a `flex flex-col max-h-[76dvh]` layout with an independently scrolling grid (`min-h-0 flex-1 overflow-y-auto`) and pinned `shrink-0` confirm bar below so it never overlaps the seat grid.
  6. **EN mode Hinglish audit (`src/lib/i18n.ts`, `src/components/demo/`)**:
     - Audited the entire EN dictionary (lines 1–1200) and components for Hinglish leftovers — verified zero Hinglish terms in EN mode (`"Hisaab"` exists only in Hinglish `nav.reports`; `"Aapka Library Business"` is not present in `src/`).
  7. **Demo stale data auto-reset & banner (`src/lib/store.ts`, `src/components/demo/DemoApp.tsx`)**:
     - Added daily date stamp (`seatsetu_demo_seed_date`) so demo auto-resets cleanly on every new day.
     - Tracked demo edits (`seatsetu_demo_dirty`) and added a compact dismissible top banner (`"Demo data purana/badla hua hai — fresh dekhne ke liye reset karein."` + `"Reset karein"` button) whenever demo data has been modified.
  8. **Calendar month due date audit (`src/lib/date.ts`, `src/lib/payments.ts`)**:
     - Verified `addMonths("2026-12-31", 1) === "2027-01-31"`, `addMonths("2027-01-31", 1) === "2027-02-28"`, `addMonths("2028-01-31", 1) === "2028-02-29"`, and `computePaymentCycleUpdate` uses `addMonths(student.feeDueDate, 1)`. (30 Jan observed during QA came from a student whose existing due date was 30 Dec, e.g., `st-18` seeded at `today - 1 day`.)
- **Verification**: `npx tsc --noEmit && npm run build` PASS (0 errors, 19/19 static pages).
- **Dependencies**: none added. No deploy/push performed.
- **Files touched**: `src/components/demo/SeatMapView.tsx`, `src/components/demo/DashboardView.tsx`, `src/components/demo/FeesView.tsx`, `src/components/demo/ReportsView.tsx`, `src/components/demo/VisualSeatPicker.tsx`, `src/components/demo/DemoApp.tsx`, `src/lib/i18n.ts`, `src/lib/seed.ts`, `src/lib/store.ts`, `docs/PROGRESS.md`.
- **Next**: Muse reviews git diff, pushes & deploys.

---

## 2026-12-31 — Promo video v2 fix: zero blank frames + exact voiceover-synced subtitles (agy)
- **Root cause found**:
  - Blank dark bezel frames at `00:00`, `00:08`, and `00:09` were caused by seeking (`-ss`) directly on VFR `adb screenrecord` MP4s (`120 tbr` / `90k tbn`) inside the `alphamerge`/`overlay` filtergraph, leaving initial PTS empty before the first decoded frame arrived.
  - End card also had a fade-to-black tail around `00:34`.
- **Fixes applied (`docs/video/assets/build_videos.py`, `docs/video/assets/render_cards.py`)**:
  1. Normalized every raw clip first to strict CFR `30fps` (`-fps_mode cfr`, `setpts=PTS-STARTPTS`, `tpad=stop_mode=clone`) into `docs/video/assets/norm/` before compositing, eliminating all blank frames.
  2. Verified `clip1_dashboard.mp4` (`0.00–4.55s`) and `clip2_seats.mp4` (real Morning/Evening seat map + Seat 7 half-booked detail) start immediately on live frames; kept `overlay=...:eof_action=repeat:shortest=0`.
  3. Replaced end-card fade-out with cream fade-in only (`fade=t=in:st=0:d=0.30:color=#FAF7F2`), keeping exact Rs499 launch offer & 14 din free design bright through `34.70s`.
  4. Listened to `voiceover.m4a` and ran `ffmpeg silencedetect` (`-32dB`, `d=0.18`) to align all 7 bottom subtitles word-for-word to `docs/video-30s-script.md`:
     - `0.00–4.55s`: `"Library chalate hain, par seat ka hisaab ab bhi register me hai?"`
     - `4.55–8.00s`: `"SeatSetu me poori library phone par dikhti hai —"`
     - `8.00–12.05s`: `"subah kaun si seat khaali hai, shaam kaun si, ek nazar me."`
     - `12.05–14.85s`: `"Fees ka reminder WhatsApp par ek tap me,"`
     - `14.85–18.15s`: `"aur payment hote hi receipt apne aap ban jati hai."`
     - `18.15–21.70s`: `"Student QR scan karke khud admission maang sakta hai,"`
     - `21.70–24.55s`: `"aur attendance bhi ek tap me lag jati hai."`
     - `24.55–34.70s`: End card (`Register chhodo, library phone se chalao`, `Sirf ₹499/month`, `14 din FREE try karein`, `seatsetu.vercel.app`, `by Gps Labs`).
- **Outputs**:
  - `docs/video/seatsetu-30s.mp4` (`1080×1920`, 30fps, H.264 + AAC 48kHz, **34.70s**, **5,249,918 bytes / ~5.01 MB**)
  - `~/Downloads/seatsetu-30s.mp4` (exact copy)
  - `docs/video/seatsetu-30s-wide.mp4` (`1920×1080`, 30fps, H.264 + AAC 48kHz, **34.70s**, **4,417,412 bytes / ~4.21 MB**)
- **Verification**: Generated and visually inspected `fps=1` contact sheets (`docs/video/audit/v2_contact_sheet_vertical.jpg`, `docs/video/audit/v2_contact_sheet_wide.jpg`) and close-ups (`v2_check_00s.jpg`, `v2_check_05s.jpg`, `v2_check_09s.jpg`) — **zero blank/black frames**, seat map clearly shows Morning/Evening tabs & Seat 7 detail, subtitles match voiceover word-for-word, no clipped text.
- **No app code touched, no dependencies added, no deploy/push performed.**
- **Files touched**: `docs/video/assets/render_cards.py`, `docs/video/assets/build_videos.py`, `docs/video/seatsetu-30s.mp4`, `docs/video/seatsetu-30s-wide.mp4`, `~/Downloads/seatsetu-30s.mp4`, `docs/video/audit/*`, `docs/PROGRESS.md`.

---

## 2026-12-31 — Promo video (34.7s) built from real phone screen recordings (agy)
- **Outputs**:
  - `docs/video/seatsetu-30s.mp4` (`1080×1920`, 9:16 vertical, 30fps, H.264 + AAC 48kHz, **34.70s**, **5,070,815 bytes / ~4.84 MB**)
  - `~/Downloads/seatsetu-30s.mp4` (exact copy)
  - `docs/video/seatsetu-30s-wide.mp4` (`1920×1080`, 16:9 wide, 30fps, H.264 + AAC 48kHz, **34.70s**, **4,335,837 bytes / ~4.13 MB**)
- **Audio**: ElevenLabs Hindi voiceover (`Monika Sogam`, 33.57s) trimmed, loudness-normalized (`loudnorm=-16 LUFS`), padded 1.2s for end card tail (`docs/video/assets/voiceover.m4a`, 34.70s). No copyrighted music added.
- **Real Phone Recording (`adb screenrecord`, `I2202`, DND ON during capture, restored after)**:
  - Demo reset to fresh seed state on `https://seatsetu.vercel.app/demo`.
  - Android status bar & Chrome URL bar cropped out of every frame (`y=246` / `y=108`) — zero personal notifications or data visible.
  - No real WhatsApp messages or payments sent (demo preview & demo Mark Paid only).
- **Shots synced to voiceover**:
  1. `0.00–4.70s`: Dashboard (`clip1_dashboard.mp4`) — `"Register chhodo!"`
  2. `4.70–8.20s`: Seat Map Morning/Evening switch (`clip2_seats.mp4`) — `"Poori Library Ek Nazar Me"`
  3. `8.20–12.15s`: Half-booked Seat 7 Detail (`clip2_seats.mp4`) — `"Half-Booked Seat Manage"`
  4. `12.15–14.95s`: Fees WhatsApp Remind preview (`clip3a_remind.mp4`) — `"1-Tap WhatsApp Remind"`
  5. `14.95–18.25s`: Mark Paid → auto Receipt `SS-2026-030` (`clip3b_receipt.mp4`) — `"Payment Par Pakki Receipt"`
  6. `18.25–21.80s`: Join Request Approve + Visual Seat Picker (`clip4a_join.mp4`) — `"QR Join & Smart Seat Picker"`
  7. `21.80–24.65s`: Attendance & Study Hours (`s4_attendance.png`, subtle zoom) — `"1-Tap Attendance & Hours"`
  8. `24.65–34.70s`: Premium End Card (`endcard_vertical.png` / `endcard_wide.png`, cream `#FAF7F2`, deep teal `#0F766E`, serif heading, SeatSetu & Gps Labs logos, `"Register chhodo, library phone se chalao"`, `"Launch Offer — Sirf ₹499/month"`, `"14 din FREE try karein"`, `seatsetu.vercel.app`, `by Gps Labs`).
- **Verification**: `ffprobe` checked on all 3 outputs. Extracted frames visually inspected (`docs/video/frames/v_01..05_*.png`, `w_02_*.png`, `w_05_*.png`) — zero clipped text, crisp readability.
- **No app code touched, no dependencies added, no deploy/push performed.**
- **Files created**: `docs/video/seatsetu-30s.mp4`, `docs/video/seatsetu-30s-wide.mp4`, `~/Downloads/seatsetu-30s.mp4`, `docs/video/assets/render_cards.py`, `docs/video/assets/build_videos.py`, `docs/video/assets/voiceover.m4a`, `docs/video/assets/*.png`, `docs/video/frames/*.png`, `docs/video/raw/*`.
- **Files updated**: `docs/PROGRESS.md`.

---

## 2026-12-31 — Phase 32 complete: final UI safai + custom shifts (9 items, agy)
- **Changes**:
  1. **Desktop Students table overflow (`src/components/demo/StudentsView.tsx`)**: Compacted desktop table to 5 columns (removed `min-w-[900px]`, merged Phone + Exam + Joined under Name, Seat + Shift in one column, compact action icons with Portal text shown at `xl:`). Full table fits cleanly around ~1274px with zero clipped actions. Mobile card untouched.
  2. **Add Student modal (`src/components/demo/StudentFormModal.tsx`, `src/lib/i18n.ts`)**: Removed `*` from optional `"Exam target"` label (EN & Hinglish). Made Cancel/Save footer sticky bottom inside the scrolling modal (`sticky bottom-0`).
  3. **Reset demo confirmation (`src/components/demo/DemoApp.tsx`)**: Replaced browser `window.confirm` with an in-app confirmation `Modal` (`resetConfirmOpen`).
  4. **Hinglish, dot separator & Sep dates (`src/lib/i18n.ts`, `src/components/demo/DashboardView.tsx`, `src/lib/date.ts`)**:
     - Fixed Hinglish overdue alert (`"2 fees overdue hai (...)"`) and `demoTestBody`.
     - Renamed top-right `landingPage` button to `"Website"` (EN & Hinglish) so it doesn't clash with sidebar `Home`.
     - Unified attendance summary separator to dot (`·`) in both EN and Hinglish.
     - Normalized `"Sept"` to `"Sep"` in `formatDateShort`, `formatDateFull`, and `formatMonthLabel`.
  5. **Staff claim banner amount guard (`src/components/demo/DashboardView.tsx`, `src/components/demo/FeesView.tsx`)**: Amount in claim banners is now shown strictly when `canReports` / `canViewReports` is true; staff with only Fees permission see count only.
  6. **Join page shift dropdown (`src/components/join/JoinRequestPage.tsx`)**: Gave Shift select its own full-width row so shift name + timings never truncate.
  7. **Attendance page footer & demo notice (`src/components/attend/AttendCheckInPage.tsx`)**: Added `"Powered by SeatSetu"` footer and demo notice banner in demo mode (matching Join page).
  8. **High-res 1024px+ QR poster PNG (`src/lib/qr-poster.ts` new, `src/components/demo/QrPosterCard.tsx`, `src/components/demo/AttendanceQrCard.tsx`)**: Bumped QR generation to `1024px` and added canvas-based `downloadQrPosterPng` exporting a print-ready `1200×1600` PNG poster with SeatSetu badge, library name, area/city, QR code, headline, subline, and URL (zero new dependencies).
  9. **Custom shifts "+ Add shift" (`src/lib/types.ts`, `src/lib/seat-utils.ts`, `src/components/demo/SettingsView.tsx`, `src/components/demo/BlockEditorCard.tsx`, `src/components/demo/RowLayoutEditor.tsx`, `supabase/migrations/0015_phase32_custom_shifts.sql` new)**:
     - Widened `Shift` type to `CoreShift | (string & {})` keeping existing 3 shifts (`morning`, `evening`, `full_day`) behavior intact.
     - Added `"+ Add shift"` button + inline creation form (name, start/end time, default fee) in Settings → Shifts with duplicate/validation checks and safe delete guard (cannot delete if active students assigned).
     - Works in demo mode (`localStorage`) and live mode (`public.shifts`).
     - Added migration `0015_phase32_custom_shifts.sql` (NOT applied — Muse applies) relaxing hardcoded check constraints on `public.shifts.id` and `public.join_requests.preferred_shift_id` and validating `submit_join_request` against the library's actual configured shifts.
- **Verification**: `npx tsc --noEmit && npm run build` PASS (0 errors, 19/19 static pages).
- **Dependencies**: none added. **Migration**: `0015_phase32_custom_shifts.sql` created, NOT applied. No deploy/push performed.
- **Files touched**: `src/lib/types.ts`, `src/lib/seat-utils.ts`, `src/lib/date.ts`, `src/lib/i18n.ts`, `src/lib/qr-poster.ts` (new), `src/components/demo/StudentsView.tsx`, `src/components/demo/StudentFormModal.tsx`, `src/components/demo/DemoApp.tsx`, `src/components/demo/DashboardView.tsx`, `src/components/demo/FeesView.tsx`, `src/components/demo/SettingsView.tsx`, `src/components/demo/BlockEditorCard.tsx`, `src/components/demo/RowLayoutEditor.tsx`, `src/components/demo/QrPosterCard.tsx`, `src/components/demo/AttendanceQrCard.tsx`, `src/components/join/JoinRequestPage.tsx`, `src/components/attend/AttendCheckInPage.tsx`, `supabase/migrations/0015_phase32_custom_shifts.sql` (new), `docs/PROGRESS.md`.
- **Next**: Muse applies `0015_phase32_custom_shifts.sql` in Supabase, reviews git diff, pushes & deploys.

---

## 2026-12-31 — Phase 31 complete: UI safai from external AI review (16 items, agy)
- **Changes**:
  1. **Desktop Students table (`src/components/demo/StudentsView.tsx`)**: Added `min-w-[900px]` inside `overflow-x-auto` wrapper with `whitespace-nowrap` on header, student name/phone/date, and actions so Delete icon never clips.
  2. **Compact Seat Map & table header (`src/components/demo/SeatMapRowRenderer.tsx`)**: Moved fee status dot to `absolute right-0.5 top-0.5` on compact tiles (no longer stuck next to seat number like `20`); made `"Table 1 · 1–20 [AC]  DOUBLE 10+10"` strip `sticky left-0` with `max-w-[calc(100vw-4.25rem)]` on mobile so `"DOUBLE 10+10"` never clips.
  3. **Add Student Modal (`src/components/demo/StudentFormModal.tsx`)**: Changed Fee/Exam/Gender row from 3-column to responsive 2-column (`sm:grid-cols-2`, Exam full-width) so labels/options never truncate.
  4. **Landing PWA Install Banner (`src/components/LandingView.tsx`, `src/components/PwaProvider.tsx`)**: Added `pb-20 sm:pb-6` bottom padding on landing footer; anchored desktop install banner to bottom-right floating corner card (`md:left-auto md:right-5 md:max-w-sm md:translate-x-0`).
  5. **Mobile Seat Map first-screen polish (`src/components/demo/SeatMapView.tsx`)**: Defaulted mobile (`< 640px`) to `compact` density when no saved preference exists; made filter pills a single-line horizontal scroll row; compacted legend onto one horizontal scroll strip so Hall A appears right on the first screen.
  6. **Attendance summary (`src/components/demo/DashboardView.tsx`)**: Updated format to `"11 present (6 inside) - 21 absent"` (Hinglish: `"11 haazir (6 andar) - 21 absent"`).
  7. **Unified date format (`src/lib/date.ts`, `src/components/demo/AttendanceView.tsx`)**: Updated shared `formatDateShort` to `"31 Dec 2026"` style (`day: "numeric", month: "short", year: "numeric"`) across the app; formatted Attendance header date via `formatDateFull`.
  8. **Hinglish sidebar nav & alert labels (`src/lib/i18n.ts`)**: Localized Hinglish nav (`Home`, `Haaziri`, `Hisaab`, `Aur`) and `alertsCard` (`Alerts & yaad-dilani`, `Notification set karein`).
  9. **Open in Fees highlight (`src/components/demo/FeesView.tsx`, `SeatDetailModal.tsx`, `SeatMapView.tsx`, `DemoApp.tsx`)**: Clicking `"Open in Fees"` switches to Due/All, scrolls to `#fee-student-<id>`, and applies a 2-second highlight ring.
  10. **Deduplicated controls (`src/components/demo/DemoApp.tsx`)**: Kept Reset demo only in sidebar footer (desktop) / rail & More sheet (tablet/mobile) and removed duplicate header/sub-bar buttons; kept single `LanguageToggle` in header and removed duplicate from More sheet.
  11. **Dashboard claim subtitle & search placeholder (`src/components/demo/DashboardView.tsx`, `src/lib/i18n.ts`)**: Claim card subtitle now shows amount (`"₹1,200 pending check"` / `"₹1,200 verify baki"`) without duplicate wording; shortened Students search placeholder to `"Search name, phone, seat, exam..."`.
  12. **WhatsApp template preview word break (`src/components/demo/WhatsAppTemplateCard.tsx`)**: Replaced `break-all` with `break-words` so words like `Dhanyawaad` never split.
  13. **Seat filter labels (`src/lib/types.ts`, `src/lib/seat-occupancy.ts`, `src/lib/i18n.ts`, `src/components/demo/SeatMapView.tsx`)**: Added `"free"` filter (`"Fully free"` / `"Poori free"`) and renamed `"any_free"` to `"Has a free shift"` / `"Ek shift free"`.
  14. **Distinct Chat & Portal icons (`src/components/Icons.tsx`, `src/components/demo/StudentsView.tsx`)**: Added `IconLink` for Portal button (desktop & mobile) distinct from Chat's `IconWhatsApp`.
  15. **Unique page titles**: Added Next.js `metadata.title` to `/demo`, `/login`, `/privacy`, `/terms`, `/join/[code]`, `/attend/[code]`, and `/me/[token]`.
  16. **Landing "Start free trial" (`src/components/LandingView.tsx`, `src/components/auth/LoginView.tsx`)**: Updated trial CTAs to `/login?mode=signup`; `LoginView` reads `?mode=signup` and opens Sign up tab directly.
- **Verification**:
  - `npx tsc --noEmit && npm run build` PASS (0 errors, 19/19 static pages).
  - Mobile `380×844` headless Chromium screenshots visually verified: `31-dashboard-mobile.png`, `31-seats-mobile.png`, `31-students-mobile.png`, `31-login-signup.png`.
- **Dependencies**: none added. No deploy/push performed.
- **Files touched**: `src/lib/date.ts`, `src/lib/types.ts`, `src/lib/seat-occupancy.ts`, `src/lib/i18n.ts`, `src/components/Icons.tsx`, `src/components/PwaProvider.tsx`, `src/components/LandingView.tsx`, `src/components/auth/LoginView.tsx`, `src/components/demo/DemoApp.tsx`, `src/components/demo/DashboardView.tsx`, `src/components/demo/StudentsView.tsx`, `src/components/demo/SeatMapView.tsx`, `src/components/demo/SeatMapRowRenderer.tsx`, `src/components/demo/SeatDetailModal.tsx`, `src/components/demo/StudentFormModal.tsx`, `src/components/demo/FeesView.tsx`, `src/components/demo/AttendanceView.tsx`, `src/components/demo/WhatsAppTemplateCard.tsx`, `src/app/demo/page.tsx`, `src/app/login/page.tsx`, `src/app/privacy/page.tsx`, `src/app/terms/page.tsx`, `src/app/join/[code]/page.tsx`, `src/app/attend/[code]/page.tsx`, `src/app/me/[token]/page.tsx`, `docs/PROGRESS.md`.
- **Next**: Muse reviews git diff & screenshots, then deploys & pushes.

---

## 2026-12-31 — Phase 30 complete: external AI review security fixes + README (agy)
- **Fixes & Proof**:
  1. **PORTAL TOKEN LEAK fixed (`src/app/api/attendance/check/route.ts`, `src/app/api/attendance/status/route.ts`, `src/components/attend/AttendCheckInPage.tsx`)**:
     - `portalToken` ab **sirf** tab return hota hai jab caller ne pehle se valid `portalToken` bheja ho (`verifiedByToken ? student.portal_token || null : null`). Phone-only request par hamesha `portalToken: null` return hota hai.
     - One-tap saved-device flow naam/seat/stats aur Check-In/Check-Out button ke saath bina portal link expose kiye kaam karta hai.
     - Demo mode (`AttendCheckInPage.tsx`) me bhi same parity lagayi gayi (phone-only par `portalToken: null`).
     - Audit proof: `grep -rn "portal_token" src/app/api/` confirms `/api/portal/[token]/*` sirf URL token match par lookup karte hain aur kabhi token return nahi karte; `/api/attendance/{check,status}` sirf `verifiedByToken` true hone par echo karte hain.
  2. **STAFF QR RESET blocked (`src/app/api/attendance/code/route.ts`)**:
     - `POST` ab RLS row visibility par bharosa nahi karta (kyunki `libraries_owner_select` active staff ko bhi SELECT deta hai).
     - Ab `ctx.client.rpc("is_library_owner", { p_library_id: libraryId })` **aur** `owned.owner_id === ctx.user.id` dono verify hote hain; staff ko `403 Only the library owner can reset the attendance QR code` milta hai.
  3. **RATE LIMIT added (`src/lib/rate-limit.ts`, `attendance/check`, `attendance/status`, `notifications/join-request`)**:
     - Zero-dependency in-memory sliding-window limiter with IP extraction (`x-forwarded-for` / `x-real-ip`), automatic expiry cleanup, and `MAX_BUCKETS = 5000` cap so memory leaks nahi honge.
     - Limits (shared library Wi-Fi friendly):
       - `POST /api/attendance/check`: **10 / 10 min per IP+phone/token**, **30 / 10 min per IP**.
       - `GET /api/attendance/status`: **20 / 10 min per IP+phone/token**, **60 / 10 min per IP**.
       - `POST /api/notifications/join-request`: **5 / 10 min per IP+joinCode**, **15 / 10 min per IP**.
     - `429` + `Retry-After` header; `AttendCheckInPage.tsx` me EN/Hinglish friendly message.
     - **Why in-memory (trade-off)**: free Supabase tier par per-request DB counter latency/load badhata hai; in-memory warm serverless instance par burst guessing turant rokta hai. Note: cold start/multi-instance par global state shared nahi hota — scale par Upstash Redis ya Postgres counter par shift karenge. Public `submit_join_request` DB RPC me `blocked` + `duplicate_pending` guards already active hain.
  4. **JOIN NOTIFICATION trusts DB only (`src/app/api/notifications/join-request/route.ts`, `src/components/join/JoinRequestPage.tsx`)**:
     - Caller ke bheje `name` aur `shift` ignore kar diye; ab latest pending row (`created_at >= now() - 10 min`, ordered desc) DB se padhkar `recentReq.name` aur `recentReq.preferred_shift_id` use hote hain.
     - `JoinRequestPage.tsx` ab sirf `{ joinCode }` bhejta hai.
  5. **DB FUNCTIONS hardening migration (`supabase/migrations/0014_phase30_security_hardening.sql`) — NOT applied (Muse applies)**:
     - `revoke execute on function public.claim_staff_invites() from public, anon; grant ... to authenticated;`
     - `revoke execute on function public.handle_new_library_subscription() from public, anon, authenticated;`
     - `alter function ... set search_path = public;` on all 9 functions missing it: `set_subscriptions_updated_at()`, `generate_join_code(text)`, `trg_set_library_join_code()`, `touch_push_sub_updated_at()`, `trg_set_library_attendance_secret()`, `trg_set_student_portal_token()`, `trg_assign_payment_receipt_no()`, `trg_library_staff_before_write()`, `trg_expenses_before_write()`.
  6. **README & env example (`README.md`, `.env.local.example`)**:
     - Root `README.md` created (private handbook style: live/demo links, features, tech stack, folder structure, local setup, migration order `0001..0014`, conventions).
     - `.env.local.example` audited against `grep -rn "process.env." src/` — exact match, zero real secrets.
- **Verification**: `npx tsc --noEmit && npm run build` PASS (0 errors, 19/19 static pages generated).
- **Dependencies**: none added. No deploy/push performed. Migration `0014` not applied.
- **Files touched**: `src/lib/rate-limit.ts` (new), `src/app/api/attendance/check/route.ts`, `src/app/api/attendance/status/route.ts`, `src/app/api/attendance/code/route.ts`, `src/app/api/notifications/join-request/route.ts`, `src/components/attend/AttendCheckInPage.tsx`, `src/components/join/JoinRequestPage.tsx`, `supabase/migrations/0014_phase30_security_hardening.sql` (new), `README.md` (new), `docs/PROGRESS.md`.
- **Next**: Muse applies `0014_phase30_security_hardening.sql` in Supabase, reviews git diff, pushes & deploys.

---

## 2026-12-31 — Phase 29 complete: one-tap attendance (remember device), multiple daily sessions & portal feedback footer (agy)
- **Context**: Guru's real library test feedback — entering mobile number on every QR scan is slow, and students couldn't check in again after checking out the same day.
- **Changes**:
  1. **Device yaad rakhe (`src/lib/attendance.ts`, `src/app/api/attendance/status/route.ts`, `src/components/attend/AttendCheckInPage.tsx`)**:
     - Added library-wise `localStorage` helpers (`seatsetu_attend_device_<joinCode>`): saves `{ phone, name, portalToken }` after the first successful check-in/out.
     - Added `GET /api/attendance/status` (validates `joinCode` + static attendance code strictly like `qr-info`, returns minimal single-student status with zero new anon RLS policies).
     - Returning students skip the phone form and see `"Namaste <First> ji"` / `"Hi <Name>"`, seat & today/7-day/streak stats, one big tap button (**`"Check-In Karein"`** or **`"Check-Out Karein"`**), and a small **`"Number badlein"` / `"Change number"`** link below for switching students.
     - If a remembered phone is no longer active (`student_not_found`), clears saved device gracefully and falls back to the phone form.
  2. **Dobara entry & 1-min double-tap ignore (`src/app/api/attendance/check/route.ts`, `src/components/attend/AttendCheckInPage.tsx`)**:
     - Removed `already_checked_out` / `completedToday` blocker so students can check in again after checking out on the same day.
     - Study hours already sum all sessions per day (`computeStudentStudyStats`); streak already counts unique calendar days (`Set<string>`).
     - Added 60-second (`ATTEND_DEDUPE_WINDOW_MS`) idempotent double-tap guard for both check-in and check-out: duplicate tap within 1 minute returns `{ ok: true, deduplicated: true }` without creating a duplicate row or flipping state.
     - Increased today's rows fetch limit in `/api/attendance/check` from 5 to 20.
     - **No DB migration needed**: `public.attendance` already has no unique constraint on `(library_id, student_id, attendance_date)`.
  3. **Portal feedback footer (`src/components/FeedbackFooter.tsx`)**:
     - Created reusable `FeedbackFooter` (EN/Hinglish) with mailto link to `gpslabs.official@gmail.com` (`SUPPORT_EMAIL`).
     - Added to `StudentPortalPage.tsx`, `AttendCheckInPage.tsx` (compact), and `JoinRequestPage.tsx` (compact).
  4. **Demo parity**: Demo attendance (`/attend/nalanda-demo?c=...`) supports device remembering, multiple daily sessions, and 1-min double-tap ignore using `localStorage`.
- **Verification**: `npx tsc --noEmit && npm run build` PASS (0 errors, `/api/attendance/status` built).
- **Dependencies**: none added. **Migrations**: none needed. No deploy/push performed.
- **Files touched**: `src/components/FeedbackFooter.tsx` (new), `src/app/api/attendance/status/route.ts` (new), `src/lib/attendance.ts`, `src/app/api/attendance/check/route.ts`, `src/components/attend/AttendCheckInPage.tsx`, `src/components/portal/StudentPortalPage.tsx`, `src/components/join/JoinRequestPage.tsx`, `docs/PROGRESS.md`.
- **Next**: Muse reviews git diff, pushes & deploys; Guru tests one-tap attendance + second session on phone.

---

## 2026-12-31 — Phase 28 complete: URGENT fix — live library QR posters using `nalanda-demo` (agy)
- **Root cause found**:
  1. `src/lib/db.ts` (`createLibraryFromOnboarding`): onboarding insert ne `join_code` bheja nahi tha aur return kiye gaye `settings` object me `joinCode` (plus `whatsappTemplate`, `reportDay`, `kioskPin`) missing tha. Isliye nayi library banane ke turant baad `settings.joinCode === undefined` reh gaya.
  2. `src/components/demo/QrPosterCard.tsx`: `settings.joinCode || DEMO_JOIN_CODE` fallback ke kaaran live library me bhi `https://seatsetu.vercel.app/join/nalanda-demo` ban raha tha (poster link, copy, PNG download, print sab me).
  3. `src/components/demo/AttendanceQrCard.tsx`: live mode me bhi `settings.joinCode || DEMO_JOIN_CODE` aur `getDemoStaticAttendanceCode(...)` fallback use ho raha tha, aur `/api/attendance/code` se aaya asli `data.joinCode` ignore ho raha tha — isse `/attend/nalanda-demo?c=<real_code>` bana aur scan par `"QR Code Not Active"` aaya.
  4. `src/lib/join-utils.ts` (`getJoinUrl`): empty `joinCode` par silently `DEMO_JOIN_CODE` return kar raha tha.
- **Fixes applied**:
  - `src/lib/db.ts`: `createLibraryFromOnboarding` ab `join_code: generateJoinCode(input.libraryName)` insert karta hai aur returned `settings` me `joinCode`, `whatsappTemplate`, `reportDay`, `kioskPin` include karta hai (exact match with `loadLibraryStateById`).
  - `src/lib/join-utils.ts`: `getJoinUrl` ab empty code par `""` return karta hai (no silent `nalanda-demo` fallback).
  - `src/lib/attendance.ts`: `getAttendUrl` ab empty `joinCode` ya `staticCode` par `""` return karta hai.
  - `src/components/demo/QrPosterCard.tsx`: `DEMO_JOIN_CODE` sirf `isDemo === true` par; live mode me missing `joinCode` par clear amber warning + disabled Copy/Open/Print/Download buttons (kabhi `nalanda-demo` nahi banega).
  - `src/components/demo/AttendanceQrCard.tsx`: `DEMO_JOIN_CODE` / demo fallback sirf `isDemo === true` par; live mode me `resolvedJoinCode` aur `staticCode` dono `/api/attendance/code` (GET + POST) ke asli `data.joinCode` & `data.code` se update hote hain; jab tak dono ready na hon tab tak URL/QR blank aur Copy/Open/Print/Download disabled rehte hain.
- **Audit & proof**:
  - `grep -rn "DEMO_JOIN_CODE\|nalanda" src/` verified: zero live-mode fallbacks remain. Sirf `seed.ts`, `store.ts`, `join-utils.ts` (constant), `attendance.ts` (demo default param), `QrPosterCard.tsx`/`AttendanceQrCard.tsx` (sirf `isDemo === true`), `JoinRequestPage.tsx` (sirf URL `/join/nalanda-demo` ya `/join/demo`), `AttendCheckInPage.tsx` (sirf URL `/attend/nalanda-demo`).
  - Code-path trace: `createLibraryFromOnboarding` ("Guru self study library") -> `join_code` generated e.g. `guru-self-study-libr-ydkipc` -> `settings.joinCode` populated -> Admission QR `/join/guru-self-study-libr-ydkipc` (`JoinRequestPage` calls `fetchPublicLibraryByJoinCode` -> asli library naam/area/shift & `submitPublicJoinRequest` with `library.joinCode`) -> Attendance QR fetches `/api/attendance/code` -> `{ joinCode, code }` -> `/attend/guru-self-study-libr-ydkipc?c=...` (`AttendCheckInPage` sees `isDemoCode === false`, verifies via `/api/attendance/qr-info`, checks in/out via `/api/attendance/check`).
  - Note: Existing live library `"Guru self study library"` ki Supabase `libraries.join_code` value confirm kar lein ki non-null hai (0006 trigger ke through already set honi chahiye; page refresh + deploy ke baad dono posters turant asli link dikhayenge).
- **Verification**: `npx tsc --noEmit && npm run build` PASS (0 errors).
- **Dependencies**: none added. No deploy/push performed.
- **Files touched**: `src/lib/db.ts`, `src/lib/join-utils.ts`, `src/lib/attendance.ts`, `src/components/demo/QrPosterCard.tsx`, `src/components/demo/AttendanceQrCard.tsx`, `docs/PROGRESS.md`.
- **Next**: Muse reviews git diff, pushes & deploys, then Guru hard-refreshes `/app` and tests both QR posters.

---

## 2026-12-31 — Phase 27 complete: pending claims seed guard, seat picker label cleanup & receipt print preview audit (agy)
- **Changes**:
  1. **Demo seed pending payment claims (`src/lib/seed.ts`, `src/lib/store.ts`)**:
     - Added explicit 7-day `expiresAt` on both seeded pending claims (`claim-1` Priya Kumari `₹600`, `claim-2` Ritu Sharma `₹600`) so they are always active after fresh load and demo reset.
     - Updated `loadState()` fallback so if a stale `localStorage` payload has missing or empty `paymentClaims` (`[]`), it restores the 2 seeded pending claims (normal in-session approve/reject retains approved/rejected records so it never re-adds them mid-session).
  2. **Seat picker label cleanup (`src/components/demo/VisualSeatPicker.tsx`)**:
     - When a different seat is already selected, replaced the confusing `"Best: Seat X"` label with `"Suggested tha: Seat X"` (Hinglish) / `"Was suggested: Seat X"` (EN) in muted styling; when no seat is selected yet it shows `"Suggested: Seat X"`.
     - Highlighted the chosen non-suggested seat with a subtle teal ring and `"Chuni seat"` / `"Selected"` badge in the trigger card so the selected seat stands out clearly.
  3. **Receipt print preview verification (`src/components/ReceiptModal.tsx`, `src/components/demo/FeesView.tsx`, `src/components/portal/StudentPortalPage.tsx`)**:
     - Audited all receipt and print call sites across `src/`: Fees history, post-mark-paid auto-open, and Student Portal all render through `ReceiptModal`, which opens the in-app **Receipt Print Preview** before calling `printHtmlSafely(buildReceiptPrintHtml(...))`. Zero direct native print calls found for receipts.
- **Verification**: `npx tsc --noEmit && npm run build` PASS (0 errors).
- **Dependencies**: none added. No deploy/push performed.
- **Files touched**: `src/lib/seed.ts`, `src/lib/store.ts`, `src/components/demo/VisualSeatPicker.tsx`, `docs/PROGRESS.md`.
- **Next**: Muse reviews git diff & pushes/deploys.

---

## 2026-12-31 — Phase 26 complete: browser retest fixes (6 items, EN/Hinglish) (agy)
- **Changes**:
  1. **Seat picker reasons tied strictly to selected seat (`src/components/demo/VisualSeatPicker.tsx`)**:
     - Amber `"Suggested:"` badge & reasons now appear **only** when the selected/draft seat is the actual top suggestion (`seatId === topSuggestedSeatId`).
     - When a user selects a different seat (e.g., Seat 8 instead of Seat 6), both the form summary card and picker footer clearly label it `"Yeh aapki chuni seat hai"` / `"Your selected seat"` and show only that seat's own matching reasons (never stale reasons from another seat).
  2. **Staff Dashboard greeting & Reports permission guard (`src/components/demo/DashboardView.tsx`, `src/components/demo/AlertsCard.tsx`, `src/components/demo/DemoApp.tsx`)**:
     - Passed `actorName` and `isOwner` to `DashboardView` so staff (e.g., Anjali) see their own name in the greeting instead of the owner's name.
     - Without `reports` permission, aggregate collection/due `₹` totals are hidden on the `Due This Week` KPI card, `Overdue` banner, and `AlertsCard` (count remains visible for Fees workflow). Join Requests remains governed by `admission` permission.
  3. **Shift availability overlap note (`src/components/demo/DashboardView.tsx`)**:
     - Added concise note under shift cards: `"Note: Full Day wale students dono shifts (Morning & Evening) me ginay jate hain."` / `"Note: Full Day students count in both Morning & Evening shifts."`
  4. **Single Cancel in nested visual seat picker (`src/components/Modal.tsx`, `src/components/demo/VisualSeatPicker.tsx`)**:
     - Added optional `zIndexClass`, `backdropClassName`, and `hideCloseButton` props to `Modal`.
     - Picker sheet renders cleanly above the form (`z-[60]`, darker backdrop, single `Cancel` button in footer) so closing the picker always returns to the form with zero duplicate Cancel buttons peeking through.
  5. **No default BPSC exam bias in Add Student (`src/components/demo/StudentFormModal.tsx`, `src/lib/auto-assign.ts`, `src/components/demo/DemoApp.tsx`)**:
     - `examTarget` now starts empty (`""` — `"Abhi chuna nahi (optional)"` / `"Not selected (optional)"`) instead of defaulting to `"BPSC"`.
     - `suggestSeats` skips `same_exam_nearby` when `examTarget` is empty or `"Other"`; Enquiry admission omits `"Other"` when prefilling the form.
  6. **Visible Demo Reset & Landing student count alignment (`src/components/demo/DemoApp.tsx`, `src/lib/i18n.ts`)**:
     - Added a prominent `"Demo reset karein"` / `"Reset demo data"` button directly in the demo header (desktop) and mobile demo sub-bar (plus More menu) so test data can be cleared back to seed state in one tap.
     - Updated landing CTA copy from hardcoded `"32 students"` to `"sample students"` (EN/Hinglish) so it never mismatches demo sessions.
- **Verification**: `npx tsc --noEmit && npm run build` PASS (0 errors).
- **Dependencies**: none added. No deploy/push performed.
- **Files touched**: `src/components/demo/VisualSeatPicker.tsx`, `src/components/demo/StudentFormModal.tsx`, `src/components/demo/DashboardView.tsx`, `src/components/demo/AlertsCard.tsx`, `src/components/demo/DemoApp.tsx`, `src/components/Modal.tsx`, `src/lib/auto-assign.ts`, `src/lib/i18n.ts`, `docs/PROGRESS.md`.
- **Next**: Muse reviews git diff & retests all 6 fixes in browser, then deploys & pushes.

---

## 2026-12-31 — Phase 25 complete: Dashboard top Join Requests & Payment Claims cards + remove unused Kiosk PIN UI (agy)
- **Changes**:
  1. **Dashboard top action cards (`src/components/demo/DashboardView.tsx`, `src/lib/i18n.ts`)**:
     - Added prominent top cards right below the Dashboard header (above KPI cards) so owners immediately see pending items on mobile without scrolling:
       - **Pending Join Requests** (`canAdmission`): amber card `"2 naye join request aaye hain"` / `"2 new join requests waiting"` with `"Dekhein →"` / `"View →"` button opening `Join Requests` directly.
       - **Pending Payment Claims** (`canFees`): teal card `"2 naye payment claim verify karna hai"` / `"2 payment claims waiting to verify"` with `"Dekhein →"` / `"View →"` button opening `Fees` directly.
     - Switched `pendingClaimsCount` in `DashboardView.tsx` to use `getEffectiveClaimStatus` so counts match `DemoApp.tsx` and `FeesView.tsx`.
     - Removed the duplicate lower Join Requests card and passed `0` for `pendingJoinCount`/`pendingClaimsCount` into `AlertsCard` to avoid showing the same alert twice. More menu badge left unchanged.
  2. **Removed unused Optional Kiosk PIN field (`src/components/demo/SettingsView.tsx`)**:
     - Removed the `Optional Kiosk PIN (4–6 digits)` input and its local state from Settings UI; Weekly Report Reminder Day now sits cleanly on its own row (`sm:max-w-xs`).
     - DB column (`kiosk_pin`) and `settings` spread left untouched so existing DB values are preserved.
- **Verification**: `npx tsc --noEmit && npm run build` PASS (0 errors).
- **Dependencies**: none added. No deploy/push performed.
- **Files touched**: `src/components/demo/DashboardView.tsx`, `src/components/demo/SettingsView.tsx`, `src/lib/i18n.ts`, `docs/PROGRESS.md`.
- **Next**: Muse reviews git diff, then deploys & pushes.

---

## 2026-12-31 — Phase 24 complete: visual seat picker across all seat-assignment flows (agy)
- **Why**: Replaced plain number-list `<select>` dropdowns with a visual table/row seat picker so the owner can see exactly where a seat is, its facing side, section label, and who sits nearby / shares the other shift.
- **Changes**:
  1. **`src/lib/seat-picker.ts` (new pure helper)**:
     - `getSeatPickerCellInfo`: computes per-seat visual state for the active shift (`free`, `half_free`, `booked`, `disabled`), `isSuggested`, occupant first names, and section label. Respects `excludeStudentId` so editing a student keeps their current seat selectable.
     - `getSeatContextInfo` & `formatSeatContextLine`: builds concise one-line summary (`"Seat 6 · Hall A · Table 1 · AC · Paas me: Anjali (Morning), Vikash (Morning), Saurabh (Morning)"` / EN `"Nearby: ..."`).
     - `getShortSectionBadge`: compact `G`/`B` badge on individual seat cells for Girls/Boys sections only (non-gender labels like `AC`/`Quiet` remain in full on the table/row header).
  2. **`src/components/demo/VisualSeatPicker.tsx` (new reusable component)**:
     - Compact trigger card inside forms showing selected seat, section/half-booked/suggested badges, `"Paas me"` context line, quick `"Best: Seat X"` jump button, and `"Seat badlein / Change seat"` / `"Seat chunein / Pick seat"` button so forms stay short on mobile.
     - Full visual picker bottom sheet (`Modal`, `maxWidthClass="max-w-2xl"`) with shift time & live free count, color legend (**Khaali / Free**, **Half (shift free)**, **Bhari / Booked**, **Suggested**), block tabs when multiple halls exist, opposite-facing `double` table layout (`1..10` across table strip from `20..11`), `cabin` strip, `single` wall row, extra/corner seats, and legacy flat-grid fallback.
     - Thumb-friendly cells (`min-h-[46px] min-w-[42px]`), amber ring + `"BEST"` badge on top smart suggestion, teal ring on chosen seat, disabled booked/blocked seats, internal horizontal row scroll (`hScroll=0`), and bottom confirmation footer with context line + smart suggestion reasons.
  3. **Safe nested modal handling (`src/components/Modal.tsx`)**:
     - Added modal stack tracking so opening the picker sheet over an Approve/Student modal preserves body scroll lock and pressing `Escape` closes only the topmost sheet.
  4. **Wired everywhere seats are selected**:
     - `src/components/demo/JoinRequestsView.tsx` (join request approve modal).
     - `src/components/demo/StudentFormModal.tsx` (covers add student, edit/seat change, enquiry admission, waiting list assign, and seat-map assign).
     - Smart suggestion reasons (half-booked gap-fill, same-gender nearby, same exam, preference match) and gender/section mismatch warnings preserved intact.
- **Verification**:
  - `npx tsc --noEmit && npm run build` PASS (0 errors).
  - Headless Chromium `380×844` screenshots inspected (`docs/mobile-audit/24-join-approve-modal.png`, `24-visual-seat-picker.png`, `24-student-form-modal.png`): **all `hScroll=0`**, Escape closes only the picker sheet (`Dialogs remaining after 1st Escape: 1`), redundant `"A"` chip removed from AC-row cells.
- **Dependencies**: none added. No deploy/push performed.
- **Files touched**: `src/lib/seat-picker.ts` (new), `src/components/demo/VisualSeatPicker.tsx` (new), `src/components/Modal.tsx`, `src/components/demo/JoinRequestsView.tsx`, `src/components/demo/StudentFormModal.tsx`, `docs/PROGRESS.md`.
- **Next**: Muse reviews git diff & screenshots, then deploys & pushes.

---

## 2026-12-31 — Phase 23 complete: mobile layout audit (380x844) + fixes (agy)
- **Method**: Headless Chromium (`159.0`) via CDP at **380×844** (2x scale, mobile touch) against local production server (`next start`). Screenshots saved in gitignored `docs/mobile-audit/` (added to `.gitignore`).
- **Fixes Applied (desktop layout untouched)**:
  1. **Demo Mobile Header (`src/components/demo/DemoApp.tsx`)**: Library name truncated to `"Nal..."` because `View as` dropdown crowded the top row. Moved `View as` selector into a clean compact bar directly below the header on `< sm` only (`sm:` desktop stays in header). Full library name + area now readable.
  2. **Students Mobile Cards (`src/components/demo/StudentsView.tsx`)**: `Edit` & `Delete` orphaned on a 2nd row below `Call / Chat / Portal / ⋯`. Made action row single-line (`flex-nowrap`, `whitespace-nowrap`) and moved `Edit` & `Delete` into the card's `⋯` overflow menu on mobile (desktop table unchanged). Saved **1,621px** vertical scroll across 32 cards (`8975px → 7354px`).
  3. **Fees Cards (`src/components/demo/FeesView.tsx`)**: `"WhatsApp remind"` wrapped to 2 lines next to `Mark paid`. Used compact `"Remind"` label on `< sm` with `whitespace-nowrap` (full label on `sm:+`). Every card now aligns `Remind / ✓ Mark paid / ⋯` on 1 crisp row.
  4. **Enquiry Cards (`src/components/demo/EnquiryView.tsx`)**: Red Trash button orphaned on a 2nd row. Made action bar single-line (`Call / WA / Admit / Trash`) with full labels kept on `sm:+`.
  5. **Reports Action Bar (`src/components/demo/ReportsView.tsx`)**: `Payments CSV` orphaned on a 2nd row. Changed `< sm` to full-width month picker + `grid-cols-2` (`Students CSV` | `Payments CSV`).
  6. **Dashboard Overdue Banner (`src/components/demo/DashboardView.tsx`)**: Aligned `Open fees →` cleanly top-right (`items-start justify-between`, `shrink-0 whitespace-nowrap`).
  7. **PWA Install Banner (`src/components/PwaProvider.tsx`)**: Converted multi-line mobile overlay card into a compact single-row bar on `< sm` so it no longer covers half the screen.
- **Per-Screen Audit Results (380×844, after fixes — ALL `hScroll=0px`, `clippedBtns=0`, `offscreenBtns=0`)**:
  - `/` (Landing): PASS (`hScroll=0px`, `height=6283px`)
  - `/login`: PASS (`hScroll=0px`, `height=844px`)
  - `/demo?tab=dashboard`: PASS (`hScroll=0px`, `height=3344px`) — full header + aligned `Open fees →`
  - `/demo?tab=seats`: PASS (`hScroll=0px`, `height=1387px`) — intentional internal horizontal row scroll
  - `/demo?tab=students`: PASS (`hScroll=0px`, `height=7354px`) — 1-row card actions, no orphan icons
  - `/demo?tab=fees`: PASS (`hScroll=0px`, `height=4412px`) — 1-row aligned card actions
  - `/demo?tab=waiting` (Enquiry): PASS (`hScroll=0px`, `height=1119px`) — 1-row actions, no orphan trash
  - `/demo?tab=attendance`: PASS (`hScroll=0px`, `height=2684px`)
  - `/demo?tab=reports`: PASS (`hScroll=0px`, `height=4434px`) — 2-up CSV buttons
  - `/demo?tab=settings`: PASS (`hScroll=0px`, `height=7173px`)
  - `/demo?tab=requests`: PASS (`hScroll=0px`, `height=1042px`)
  - More Bottom Sheet: PASS — all rows, badge, EN/Hinglish toggle, Home & Reset fit cleanly inside 844px
- **Dependencies**: none added. No deploy/push performed.
- **Verification**: `npx tsc --noEmit && npm run build` PASS (0 errors). Visually inspected before & after screenshots in `docs/mobile-audit/`.
- **Files touched**: `.gitignore`, `src/components/demo/DemoApp.tsx`, `src/components/demo/StudentsView.tsx`, `src/components/demo/FeesView.tsx`, `src/components/demo/EnquiryView.tsx`, `src/components/demo/ReportsView.tsx`, `src/components/demo/DashboardView.tsx`, `src/components/PwaProvider.tsx`, `docs/PROGRESS.md`.
- **Next**: Muse reviews git diff, then deploys & pushes.

---

## 2026-12-30 — Phase 22 complete: receipt print preview dialog + hide Seat Map due filter for non-fees staff (agy)
- **Receipt Print Preview (`src/components/ReceiptModal.tsx`)**:
  - Replaced direct native print call on the Receipt modal's **Print** button with an in-app **Receipt Print Preview** view (single-modal mode switch — zero nested modal z-index/Escape/scroll-lock conflicts).
  - Preview renders the full printable receipt matching `buildReceiptPrintHtml` (library name/area, receipt no, amount paid, method + part-payment badge, student, seat & shift, period, paid date, payment mode, total fee, total paid, balance due, discount, UTR/ref, note, received by, and SeatSetu footer).
  - **Close / Band karein** returns cleanly to the receipt without closing or freezing; **Print / Print karein** invokes `printHtmlSafely(buildReceiptPrintHtml(...))` via isolated hidden iframe (print CSS strictly for the receipt).
  - Covers Fees history receipts, auto-opened receipt after mark-paid, and Student Portal receipts automatically since all use `ReceiptModal`. Removed unused `print:*` classes from `ReceiptModal.tsx`.
- **Seat Map Due Filter Permission Guard (`src/components/demo/SeatMapView.tsx`)**:
  - Hid the `"Due/Overdue"` filter chip and count whenever `!canFees` (e.g., attendance-only staff like Deepak).
  - Added `effectiveFilter = !canFees && filter === "due" ? "all" : filter` so switching view-as role never leaves the map stuck on the hidden due filter.
- **Dependencies**: none added. No deploy/push performed.
- **Verification**: `npx tsc --noEmit && npm run build` PASS (0 errors).
- **Files touched**: `src/components/ReceiptModal.tsx`, `src/components/demo/SeatMapView.tsx`, `docs/PROGRESS.md`.
- **Next**: Muse retests receipt print preview (Fees history & post-mark-paid) and Deepak's Seat Map view, then deploys & pushes.

---

## 2026-12-30 — Phase 21 complete: browser full-test fixes + Waiting List → Enquiry register (agy)
- **Waiting List → Enquiry Register (no DB migration needed — reuses `waiting_list` table)**:
  - Created `src/components/demo/EnquiryView.tsx`: simple mobile-first Enquiry register inside More menu with name, mobile, preferred shift, note, **Call** / **WhatsApp** buttons, and **Admission karein / Admit student** (opens `StudentFormModal` prefilled).
  - Removed suggested-seat matching banners/boxes from `DashboardView.tsx`, `SeatMapView.tsx`, and `SeatDetailModal.tsx`.
  - Updated EN & Hinglish copy in `src/lib/i18n.ts` and `DemoApp.tsx` More menu from Waiting List → Enquiry Register.
- **1. Critical Staff Permission Leak Fix (Demo View-as + Live Staff)**:
  - `DemoApp.tsx`: `students` tab now strictly requires `canAdmission` (attendance-only staff like Deepak can no longer see student list or phone numbers).
  - `DashboardView.tsx`: gated `Due This Week` KPI, `Overdue` banner, `Upcoming due` list, `AlertsCard`, `Join Requests`, `Recent Payments`, `This Month` collection, and `Enquiry` card behind `canFees` / `canAdmission` / `canReports`.
  - `SeatDetailModal.tsx` (wired from `SeatMapView.tsx`): hides phone number, Edit, Vacate, and Assign when `!canAdmission`; hides fee amount, due date, due status badge, Open in Fees, and Remind when `!canFees`.
- **2. Consistent Balance + Receipt Breakdown + Auto-Open Receipt**:
  - Fixed `src/lib/reports.ts` (`overdueAmount`, `pendingAmount`) and `DashboardView.tsx` (`allDueThisWeekAmount`, overdue & upcoming rows) to use `getStudentBalanceSummary(s).balanceDue` instead of `s.monthlyFee`.
  - Updated `FeesView.tsx` Discount modal to show **Total fee**, **Paid so far**, **Discount**, and **Balance due**.
  - Updated `ReceiptModal.tsx` and `FeesView.tsx` to display **Total fee**, **Total paid**, and **Balance due** on every receipt.
  - Updated `handleMarkPaid` (`DemoApp.tsx` + `FeesView.tsx`) to **auto-open `ReceiptModal`** immediately after recording a payment.
- **3. Print Freeze Fix (In-App Print Preview + Safe Iframe Printing)**:
  - Created `src/lib/print.ts` (`printHtmlSafely`, `buildReceiptPrintHtml`, `buildQrPosterPrintHtml`) printing inside a hidden isolated `<iframe>` so the main app DOM never mutates or freezes.
  - Added in-app print preview modals on `QrPosterCard.tsx` and `AttendanceQrCard.tsx`, removed `print:fixed` overlay CSS, and switched `ReceiptModal.tsx` to safe iframe print.
- **4. Shift Time Single Source + Demo Seed Polish**:
  - Verified all views read shift times strictly from `settings.shifts` via `getShiftTimeRange`; bumped demo `STORAGE_KEY` in `src/lib/store.ts` to `seatsetu_demo_state_v3` so stale localStorage shift timings are cleared.
  - Updated `src/lib/seed.ts`: **2** pending join requests, **2** pending payment claims (for Approve & Reject testing), and varied realistic streaks (`12d`, `9d`, `7d`, `6d`, `5d`, `4d`, `3d`, `2d`, `1d`, `0d`).
  - Added Demo Plan & Renewal preview modal in `DemoApp.tsx` / `SettingsView.tsx` showing trial days left and UPI renewal steps.
- **5. Minor UI & Workflow Fixes**:
  - **Update banner (`PwaProvider.tsx`)**: now dismissible (`X`) and bottom-anchored so it never covers top navigation.
  - **WhatsApp reminder preview + overdue wording (`WhatsAppPreviewModal.tsx`, `seat-utils.ts`, `FeesView.tsx`, `DashboardView.tsx`)**: opens in-app preview before launching WhatsApp; switches `"due hai"` to `"overdue hai"` / `"is overdue"` when past due date.
  - **Range select (`SeatMapRowRenderer.tsx`, `SeatMapView.tsx`)**: stronger selected-seat highlight ring/outline; removed duplicate Exit button in header when `selectMode` is active.
  - **Validation error visibility (`StudentFormModal.tsx`, `EnquiryView.tsx`)**: auto-scrolls error banners into view.
  - **Template placeholder at cursor (`WhatsAppTemplateCard.tsx`)**: inserts `{name}`/`{amount}`/etc. at cursor position instead of appending to the end.
  - **Dashboard overdue deduplication (`DashboardView.tsx`)**: upcoming due list now excludes overdue students (`daysUntil >= 0 && daysUntil <= 7`).
  - **Attendance outside-shift warning (`DemoApp.tsx`)**: calls `evaluateShiftTimingFlag` on manual check-in, flags the record, and shows a warning toast.
  - **Bulk import sample duplicate (`src/lib/student-import.ts`, `StudentImportPanel.tsx`)**: uses an existing student's phone number so the duplicate sample row is properly flagged as Duplicate.
- **Dependencies**: none added. **Migrations**: none required (reuses `waiting_list`). No deploy/push performed.
- **Verification**: `npx tsc --noEmit && npm run build` PASS (0 errors).
- **Files touched**: `src/lib/print.ts` (new), `src/components/WhatsAppPreviewModal.tsx` (new), `src/components/demo/EnquiryView.tsx` (new), `src/components/ReceiptModal.tsx`, `src/components/PwaProvider.tsx`, `src/components/demo/QrPosterCard.tsx`, `src/components/demo/AttendanceQrCard.tsx`, `src/components/demo/DashboardView.tsx`, `src/components/demo/SeatDetailModal.tsx`, `src/components/demo/SeatMapView.tsx`, `src/components/demo/SeatMapRowRenderer.tsx`, `src/components/demo/FeesView.tsx`, `src/components/demo/DemoApp.tsx`, `src/components/demo/StudentFormModal.tsx`, `src/components/demo/StudentImportPanel.tsx`, `src/components/demo/WhatsAppTemplateCard.tsx`, `src/lib/reports.ts`, `src/lib/seat-utils.ts`, `src/lib/student-import.ts`, `src/lib/seed.ts`, `src/lib/store.ts`, `src/lib/i18n.ts`, `docs/PROGRESS.md`.
- **Next**: Muse verifies Phase 21 in browser (Deepak view-as permissions, Enquiry register, balance/receipt auto-open, safe print preview, demo plan & claims, WhatsApp preview, range select, bulk import duplicate), then deploys & pushes.

---

## 2026-12-30 — Phase 20 complete: final SeatSetu & Gps Labs logos everywhere + PNG/SVG exports (agy)
- **SeatSetu Logo (Option A — "Setu Arch + 2 Shifts")**:
  - Updated `src/components/Logo.tsx` (added exported `SeatSetuMark` + updated `Logo`, automatically updating landing nav/footer, app sidebar/rail/mobile header, login, demo, 404, onboarding, paywall, admin, join, attend, student portal, and legal pages).
  - Updated `public/offline.html` inline icon and bumped `public/sw.js` cache to `seatsetu-static-v2` so PWA users pick up the new icons.
  - Added small `SeatSetuMark` beside the "SeatSetu" header on both printable QR posters (`src/components/demo/QrPosterCard.tsx`, `src/components/demo/AttendanceQrCard.tsx`).
  - Regenerated favicon, PWA icons, apple touch icon, and OG image using `rsvg-convert` and `magick` (zero new dependencies):
    - `public/icons/icon.svg`, `src/app/icon.svg`, `public/favicon.ico` (16/32/48)
    - `public/icons/icon-192.png`, `public/icons/icon-512.png`
    - `public/icons/icon-maskable-192.png`, `public/icons/icon-maskable-512.png` (safe-zone padded on `#0F766E`)
    - `public/apple-touch-icon.png` (180×180, full-bleed `#0F766E`)
    - `public/og-image.png` (1200×630) + wired `openGraph` & `twitter` metadata and `favicon.ico`/`icon.svg` in `src/app/layout.tsx`.
  - Exported standalone assets: `docs/seatsetu-logo.svg`, `docs/seatsetu-logo.png` (1024×1024).
- **Gps Labs Logo (Option C — "Orbit & Lab Node")**:
  - Created `src/components/GpsLabsLogo.tsx` and added a compact `"by Gps Labs"` badge with the logo in the landing footer (`src/components/LandingView.tsx`).
  - Exported standalone assets: `docs/gpslabs-logo.svg`, `docs/gpslabs-logo.png` (1024×1024 on dark teal `#115E59` with WhatsApp circular-crop padding), `docs/gpslabs-logo-transparent.png` (1024×1024 transparent).
- **Verification**:
  - `grep -rn "M5 10V6\|M4 10h16\|M6 17v3\|M18 17v3\|chair\|Chair" src/ public/` -> `NONE FOUND`.
  - Visually inspected `docs/seatsetu-logo.png`, `docs/gpslabs-logo.png`, and `public/og-image.png`.
  - `npx tsc --noEmit && npm run build` PASS (pending confirmation in task-45).
- **Dependencies**: none added. No deploy/push performed.
- **Files touched**: `src/components/Logo.tsx`, `src/components/GpsLabsLogo.tsx` (new), `src/components/LandingView.tsx`, `src/components/demo/QrPosterCard.tsx`, `src/components/demo/AttendanceQrCard.tsx`, `src/app/layout.tsx`, `src/app/icon.svg` (new), `public/icons/icon.svg`, `public/icons/icon-192.png`, `public/icons/icon-512.png`, `public/icons/icon-maskable-192.png`, `public/icons/icon-maskable-512.png`, `public/apple-touch-icon.png`, `public/favicon.ico` (new), `public/og-image.png` (new), `public/offline.html`, `public/sw.js`, `docs/seatsetu-logo.svg` (new), `docs/seatsetu-logo.png` (new), `docs/gpslabs-logo.svg` (new), `docs/gpslabs-logo.png` (new), `docs/gpslabs-logo-transparent.png` (new), `docs/PROGRESS.md`.
- **Next**: Muse visually checks live pages, QR posters, PWA icons, and exports, then deploys & pushes.

---

## 2026-12-30 — Phase 19 complete: single payment flow (Fees only) & Students card cleanup (agy)
- **Goal**: Removed duplicate silent-UPI `Mark paid` buttons outside `FeesView` so **Fees** (with its Cash/UPI/date/note sheet) is the single source of truth for recording payments.
- **Changes**:
  - **`src/lib/seat-utils.ts`**: Added pure helpers `getWhatsAppChatUrl(phone)` (direct `wa.me/<phone>` chat with no prefilled reminder text) and `getPhoneCallUrl(phone)` (`tel:+91...`).
  - **`src/components/demo/StudentsView.tsx`**:
    - Removed `onMarkPaid` and unused `canFees` props.
    - Mobile cards: added due/balance status chip (`Due <date> · ₹<balance>` / `Baki <date> · ₹<balance>` when overdue, due within 7 days, or partial/discount; `Paid up to <date>` / `<date> tak paid` otherwise). Replaced **Mark paid** button with direct **Call** and **Chat** (plain WhatsApp chat, no reminder text). Kept **Portal WA** button intact.
    - Desktop table: replaced main reminder icon button with **Call** + direct **Chat** icon buttons, kept **Portal** button intact.
    - Moved **Fee reminder WA** into the `⋯` overflow menu on both mobile cards and desktop rows (always available even when no `portalToken`).
  - **`src/components/demo/DashboardView.tsx`**: Replaced duplicate `Mark paid` buttons in both the overdue banner and fees-due-this-week list with **Fees me pay / Open Fees** buttons navigating to the Fees page (`onNavigate("fees")`). Removed `onMarkPaid` prop.
  - **`src/components/demo/SeatDetailModal.tsx` & `src/components/demo/SeatMapView.tsx`**: Replaced `Mark paid (+1 mo)` with **Fees me kholein / Open in Fees** (shown only when `onOpenFees` is passed, i.e., user has `fees` permission). Replaced `onMarkPaid` prop with `onOpenFees`.
  - **`src/components/demo/DemoApp.tsx`**: Removed `onMarkPaid={(st) => handleMarkPaid(st, "UPI")}` from `DashboardView`, `SeatMapView`, and `StudentsView`. Passed `onOpenFees={canFees ? () => setTab("fees") : undefined}` to `SeatMapView`. Kept `FeesView` untouched as the single payment recording place.
- **Verification**:
  - `grep -rn "onMarkPaid" src/` confirms only `FeesView.tsx` and `DemoApp.tsx` (wiring `FeesView`).
  - `npx tsc --noEmit && npm run build` PASS (0 errors).
- **Dependencies**: none added. EN/Hinglish both supported. No deploy/push performed.
- **Files touched**: `src/lib/seat-utils.ts`, `src/components/demo/StudentsView.tsx`, `src/components/demo/DashboardView.tsx`, `src/components/demo/SeatDetailModal.tsx`, `src/components/demo/SeatMapView.tsx`, `src/components/demo/DemoApp.tsx`, `docs/PROGRESS.md`.
- **Next**: Muse verifies mobile (~380px) Students cards, Dashboard, Seat Detail modal, and Fees Cash/UPI sheet, then deploys & pushes.

---

## 2026-12-30 — Phase 18 complete: demo-ready fixes & unified occupancy (agy)
- **1. Unified Shift-Wise Occupancy (`src/lib/seat-occupancy.ts`, `reports.ts`, `DashboardView.tsx`, `ReportsView.tsx`)**:
  - Added single source of truth `computeLibraryOccupancySummary(settings, students)` used by **Dashboard** and **Reports** — mathematically identical to **Seat Map** filter counts (`computeSeatFilterCounts`).
  - Reports now shows a physical seat summary strip (`Physical occupied`, `Completely free`, `Half-booked`, `Full booked`) plus clear overlap breakdown on each shift row (`direct + Full Day overlap`, or `Full Day + partial-shift overlap`).
  - Dashboard Free Seats card now shows both physical empty seats and half-booked/any-shift-free counts; shift availability cards show both free and `used/enabled` + enrolled counts.
- **2. Realistic Demo Seed & Healthy Profit (`src/lib/seed.ts`)**:
  - **32 active students** on **27 physical seats** (40 total, 0 disabled): 8 Morning + 8 Evening (5 shared seats `1–5`, 3 Morning-only `6–8`, 3 Evening-only `9–11`) + 16 Full Day (`13–22, 25–30`).
  - **Verified numbers cross-check** (run via `tsx` against `createSeedState()`):
    - Physical: **40 total · 27 occupied (68%) · 13 completely free · 6 half-booked · 21 full booked · 19 any-shift free** (`13 + 6 + 21 = 40`).
    - Morning: **8 enrolled · 24/40 blocked (8 direct + 16 Full Day overlap, 60%) · 16 free** (matches Seat Map filter).
    - Evening: **8 enrolled · 24/40 blocked (8 direct + 16 Full Day overlap, 60%) · 16 free** (matches Seat Map filter).
    - Full Day: **16 enrolled · 27/40 blocked (16 direct + 11 partial-shift overlap, 68%) · 13 free** (matches completely free).
    - Overdue: **3 students** (`Priya Kumari`, `Ritu Sharma`, `Nidhi Bharti` = **₹2,200**).
    - Finance (`2026-12`): **₹23,100 collected** (29 payments: ₹14,800 UPI + ₹8,300 Cash) − **₹14,999 expenses** (Rent ₹8,500, Electricity ₹1,850, Staff ₹3,500, Internet ₹699, Other ₹450) = **+₹8,101 net profit**.
    - Attendance: **6 inside now with 0 seat conflicts**, **11 present today**, avg today **4h 34m (274 min)**, 69 completed sessions range **4h 05m–6h 41m** (avg **5h 24m**), top streak **7 days**.
- **3. Branded 404 Page (`src/app/not-found.tsx`)**:
  - Branded 404 with `<Logo />`, EN/Hinglish toggle, `"Page nahi mila"` / `"Page not found"`, **Home** + **Open Demo** buttons, and support email link.
- **4. Upgraded Signup Form + Terms & Privacy (`LoginView.tsx`, `LegalPage.tsx`, `/terms`, `/privacy`, `LandingView.tsx`)**:
  - Signup now requires **Your name**, **Library name**, **password >= 8 characters** (recovery also >= 8; login keeps 6+ for existing accounts), and **Terms & Privacy checkbox** linking to `/terms` and `/privacy`. Passes `full_name` & `library_name` into Supabase signup metadata.
  - Added clean shared `LegalPage.tsx` with `/terms` and `/privacy` routes (data collected, manual UPI billing, owner responsibility, contact `gpslabs.official@gmail.com`) and footer links on landing page.
- **5. Modal Hint Fix & Compact Fees Claim Banner (`Modal.tsx`, `SeatDetailModal.tsx`, `FeesView.tsx`)**:
  - Fixed `Modal.tsx` bottom padding (`pb-safe` was overriding `p-5` to `0.35rem`, clipping bottom hint lines on mobile). Removed `truncate` on waiting-list suggestion lines in `SeatDetailModal.tsx` so text wraps cleanly.
  - Made the **Pending Payment Claims** banner in `FeesView.tsx` compact/collapsible by default (shows count + ₹ total + **Dekhein / Review** button) so the due list stays near the top of the screen.
- **Dependencies**: none added. Live features & EN/Hinglish intact.
- **Files touched**: `src/lib/seat-occupancy.ts`, `src/lib/reports.ts`, `src/lib/seed.ts`, `src/components/demo/DashboardView.tsx`, `src/components/demo/ReportsView.tsx`, `src/components/demo/SeatDetailModal.tsx`, `src/components/demo/FeesView.tsx`, `src/components/Modal.tsx`, `src/components/auth/LoginView.tsx`, `src/components/LandingView.tsx`, `src/app/not-found.tsx` (new), `src/components/LegalPage.tsx` (new), `src/app/privacy/page.tsx` (new), `src/app/terms/page.tsx` (new), `docs/PROGRESS.md`.
- **Build**: `npx tsc --noEmit && npm run build` PASS (0 errors). No deploy, push, or migration apply performed.
- **Next**: Muse visually verifies demo occupancy across Dashboard/Reports/Seat Map, attendance durations/no overlap, healthy profit, compact Fees banner, Seat Detail modal, `/404`, `/login` signup, and `/terms` + `/privacy`, then deploys & pushes.

---

## 2026-12-30 — Phase 17 complete: contact/support + logo concepts + brand notes (agy)
- **1. Contact, Help/FAQ & Subtle Pan-India Copy**:
  - Created `src/lib/support.ts` as single source of truth for `SUPPORT_EMAIL` (`gpslabs.official@gmail.com`), `getSupportWhatsAppUrl` (`wa.me link` with pre-filled demo/support/renewal messages — **raw number never displayed in text anywhere**), `getSupportMailtoUrl`, and concise EN/Hinglish FAQs (`getSupportFaqs`).
  - Updated `src/components/LandingView.tsx`: added `#faq` (trial, payment/activation, data safety, bulk import, pan-India availability), `#contact` (`"Demo ke liye message karein"` with WhatsApp button + email mailto), footer WhatsApp icon button + email mailto, and nav links.
  - Softened Patna-only copy to `"Made in Patna · Libraries har jagah"` / `"Made in Patna · For study libraries everywhere"` in `src/lib/i18n.ts` and `src/app/layout.tsx`.
- **2. In-App Support & Billing Clarity**:
  - Added reusable `src/components/SupportCard.tsx` and icons (`IconMail`, `IconHelpCircle` in `src/components/Icons.tsx`).
  - Added `SupportCard` to `src/components/demo/SettingsView.tsx` and added a **Support & Help** button + modal in `src/components/demo/DemoApp.tsx` More menu (accessible to both owner & staff).
  - Upgraded `src/components/app/PlanPicker.tsx` and `SettingsView.tsx` subscription card to clearly show **current status**, **trial days left**, **expiry/valid-until date**, **UPI pay + activation steps**, and direct **WhatsApp / Email** support buttons for renewal verification.
- **3. Logo Concepts Preview (`docs/logo-concepts.html`)**:
  - Created standalone HTML preview with **3 SeatSetu SVG concepts** (Setu Arch + 2 Shifts, Modular “S” Desk Grid, Open Book + Seat Spark — replacing the old chair icon) and **3 Gps Labs SVG concepts** (Compass Pin + Spark, Signal “G” Monogram, Orbit & Lab Node) in brand teal/warm paper palette with dark/light/favicon previews and 1-line rationale each.
  - Live `src/components/Logo.tsx` untouched — awaiting Guru's selection.
- **4. Brand Name Research (`docs/brand-notes.md`)**:
  - Documented pros/cons of **SeatSetu** plus 5 alternative names (`DeskSetu`, `PadhaiDesk`, `LibDesk`, `KakshaOS`, `SeatMitra`) with meanings and Gps Labs pairing notes.
- **Verification**: grep confirmed `support number` appears ONLY inside `SUPPORT_WA_PATH` in `src/lib/support.ts` (never rendered as text). `npx tsc --noEmit && npm run build` PASS (0 errors). No new dependencies, no secrets, no deploy/push/migration.
- **Files touched**: `src/lib/support.ts` (new), `src/components/SupportCard.tsx` (new), `docs/logo-concepts.html` (new), `docs/brand-notes.md` (new), `src/components/Icons.tsx`, `src/components/LandingView.tsx`, `src/lib/i18n.ts`, `src/app/layout.tsx`, `src/components/demo/SettingsView.tsx`, `src/components/app/PlanPicker.tsx`, `src/components/demo/DemoApp.tsx`, `docs/PROGRESS.md`.
- **Next**: Guru reviews `docs/logo-concepts.html` and `docs/brand-notes.md` to pick final logos; Muse verifies landing contact/FAQ & in-app Support/Billing views, then deploys & pushes.

---

## 2026-12-30 — Phase 16 complete: strict payment claims + bulk student import (agy)
- **A. Strict Payment Claims**:
  - Created `supabase/migrations/0013_phase16_claim_strict_import.sql` (**NOT applied** — Muse to apply): adds `students.claims_disabled boolean`, widens `payment_claims.status` check to include `'expired'`, adds `payment_claims.expires_at` (`now() + 7 days`), and adds unique partial index `idx_payment_claims_unique_utr` on `(library_id, upper(trim(utr_ref)))` for `pending`/`approved` claims. No anon RLS policies added.
  - Added pure helpers in `src/lib/payments.ts`: `CLAIM_EXPIRY_DAYS = 7`, `CLAIM_DISABLE_REJECT_THRESHOLD = 2`, `normalizeUtr`, `isValidUtr`, `getClaimExpiryISO`, `isClaimExpired`, `getEffectiveClaimStatus`, `getStudentRejectedClaimCount`, `isDuplicateUtr`.
  - **Mandatory UTR + Auto amount/time**: `POST /api/portal/[token]/claim` requires a valid UTR (`400 utr_required` / `invalid_utr`), blocks duplicate UTRs across active/approved claims and recorded payments (`409 duplicate_utr`), blocks disabled students (`403 claims_disabled`), and ignores expired pending claims (>7 days). `StudentPortalPage.tsx` enforces required UTR (with EN/Hinglish helper text), blocks duplicate UTR in demo mode, and shows `claimsDisabled` / expiry notices.
  - **UPI Pay Note**: updated `StudentPortalPage.tsx` `upiPayUrl` `tn` note to include **student name + seat** (`Fee - <name> - Seat <seat>`).
  - **Owner Verification Checklist**: upgraded `FeesView.tsx` approve modal to show student name, seat/shift, amount, UTR/Ref, IST claim time, reminder to match UTR & amount in UPI/bank app, and tip about the portal UPI note.
  - **2-Rejection Disable Toggle**: when a student has 2+ rejected claims, `FeesView.tsx` surfaces `"Is student ke claim band karo"` / `"Disable claims for student"` (and `"Dobara chalu karein"` / `"Re-enable claims"` when disabled). Wired through `DemoApp.tsx` and `updateStudentClaimsDisabled` in `src/lib/db.ts` (+ graceful fallback if 0013 not applied yet).
  - **7-Day Expiry**: `GET /api/portal/[token]`, `FeesView.tsx`, `DemoApp.tsx` badge count, and `StudentPortalPage.tsx` compute effective claim status so claims auto-expire after 7 days and show clear expiry info.
- **B. Bulk Import Old Students (Zero new dependencies)**:
  - Built pure CSV/TSV parser & validator in `src/lib/student-import.ts`: handles file upload (CSV/TXT with quoted commas & BOM) and copy-paste tables (Excel/Sheets TSV or CSV), flexible header mapping (`Naam, Mobile, Shift, Seat number, Fee, Due date, Exam`), template CSV download (`buildStudentImportTemplateCSV`), demo sample data (`getSampleImportText` showing valid, error, and duplicate rows), duplicate mobile checks (existing + within batch), seat conflict checks, and **smart auto-assign** toggle using `suggestSeats`.
  - Built reusable `src/components/demo/StudentImportPanel.tsx` and `src/components/demo/StudentImportModal.tsx`: green valid rows, red/amber error & duplicate rows with clear EN/Hinglish reasons, and imports ONLY valid rows.
  - Wired into:
    - `StudentsView.tsx` (`Import` / `Import karein` button)
    - `SettingsView.tsx` (`Purane students import karo` card)
    - `AppShell.tsx` (optional **Step 2: Import existing students** screen right after onboarding completes, with **Skip** button)
    - `DemoApp.tsx` + `bulkInsertStudents` in `src/lib/db.ts`.
  - Added `IconUpload` in `src/components/Icons.tsx`.
- **Dependencies**: none added. Live features & EN/Hinglish intact.
- **Files touched**: `supabase/migrations/0013_phase16_claim_strict_import.sql` (new), `src/lib/student-import.ts` (new), `src/components/demo/StudentImportPanel.tsx` (new), `src/components/demo/StudentImportModal.tsx` (new), `src/lib/types.ts`, `src/lib/payments.ts`, `src/lib/db.ts`, `src/components/Icons.tsx`, `src/app/api/portal/[token]/claim/route.ts`, `src/app/api/portal/[token]/route.ts`, `src/components/portal/StudentPortalPage.tsx`, `src/components/demo/FeesView.tsx`, `src/components/demo/StudentsView.tsx`, `src/components/demo/SettingsView.tsx`, `src/components/demo/DemoApp.tsx`, `src/components/app/AppShell.tsx`, `docs/PROGRESS.md`.
- **Build**: `npx tsc --noEmit && npm run build` PASS (0 errors). No deploy, push, or migration apply performed.
- **Next**: Muse applies `supabase/migrations/0013_phase16_claim_strict_import.sql`, tests strict UTR claim / duplicate UTR / 2-rejection disable / 7-day expiry and CSV/paste bulk import (including onboarding Step 2 & demo sample), then deploys & pushes.

---

## 2026-12-30 — Phase 15 complete: WhatsApp portal link fix + streak motivation + goal tracker + UI help (agy)
- **1. WhatsApp Message Fix (No raw `upi://pay?...` links)**:
  - Removed automatic raw `upi://pay?...` link appending from `renderWhatsAppMessage` (`src/lib/seat-utils.ts`) and added `stripRawUpiLinks` so even custom saved templates never send raw `upi://` URLs inside WhatsApp text.
  - Now appends the student's clickable personal portal link (`"Fees pay karne ke liye apna page kholein (UPI button & receipt): <portal link>"` / EN equivalent) where the UPI pay button lives, plus plain-text `UPI ID: <upiId>`.
  - Passed `lang` into all `getWhatsAppReminderUrl` callers (`FeesView.tsx`, `SeatDetailModal.tsx`, `DashboardView.tsx`, `StudentsView.tsx`, `WhatsAppTemplateCard.tsx`). Updated `WhatsAppTemplateCard` preview to show a sample portal link and updated EN/Hinglish helper copy in `src/lib/i18n.ts`.
- **2. Student Portal Streak Motivation (`src/lib/goals.ts`, `StudentPortalPage.tsx`)**:
  - Added personal milestone messages (with student's first name, EN & Hinglish) for **3, 7, 15, and 30+ day** streaks ("Keep it up", "Well done", "You achieved it") plus a gentle nudge when today's attendance isn't marked yet.
- **3. Goal Tracker (`0012_phase15_student_goals.sql`, `GoalTrackerCard.tsx`, `PATCH /api/portal/[token]/goal`, `StudentFormModal.tsx`)**:
  - Created `supabase/migrations/0012_phase15_student_goals.sql` (**NOT applied** — Muse to apply): adds `exam_name text`, `exam_date date`, and `daily_goal_minutes integer` (`30..960` check constraint) on `public.students`. No anon RLS policies added.
  - Added `PATCH /api/portal/[token]/goal` strictly validating `portal_token` and allowlisting ONLY those 3 fields (students cannot modify any other data).
  - Updated `GET /api/portal/[token]` to return `examName`, `examDate`, `dailyGoalMinutes`, and `attendedToday` with graceful fallback if `0012` isn't applied yet.
  - Built `src/components/portal/GoalTrackerCard.tsx` showing exam countdown (`"Exam me X din baaki"` / EN), today's study goal progress bar (`3h/4h/6h/8h/10h` presets + custom hours), and inline edit mode (works in live & demo modes).
  - Added optional **Exam name** and **Exam date** inputs in owner `StudentFormModal.tsx`. Seeded sample goals on `st-1` and `st-2` in `src/lib/seed.ts`.
- **4. Student Card Portal WhatsApp Action (`StudentsView.tsx`)**:
  - Replaced the Copy Portal Link icon button with a direct **Send Portal Link on WhatsApp** button on both desktop table rows and mobile cards.
  - Moved **Copy portal link** and **Reset portal link** (plus fee reminder WA on mobile) into a compact overflow (`⋯`) menu with click-outside / Escape dismiss.
- **5. Dismissible UI Help Hints (`HelpHint.tsx`)**:
  - Added reusable `src/components/HelpHint.tsx` (persisted per key in `localStorage` so dismissed hints stay hidden).
  - Added concise EN/Hinglish hints on **Seat Map** (half-booked meaning), **Attendance** (static QR check-in/out explanation), **Fees** (what Claim Verify is), and **More Menu** (`DemoApp.tsx`) plus clear one-line descriptions under every More menu item.
- **Dependencies**: none added. Live features & EN/Hinglish intact.
- **Files touched**: `supabase/migrations/0012_phase15_student_goals.sql` (new), `src/lib/goals.ts` (new), `src/app/api/portal/[token]/goal/route.ts` (new), `src/components/portal/GoalTrackerCard.tsx` (new), `src/components/HelpHint.tsx` (new), `src/lib/types.ts`, `src/lib/seat-utils.ts`, `src/lib/db.ts`, `src/lib/seed.ts`, `src/lib/i18n.ts`, `src/app/api/portal/[token]/route.ts`, `src/components/portal/StudentPortalPage.tsx`, `src/components/demo/StudentFormModal.tsx`, `src/components/demo/StudentsView.tsx`, `src/components/demo/WhatsAppTemplateCard.tsx`, `src/components/demo/FeesView.tsx`, `src/components/demo/SeatDetailModal.tsx`, `src/components/demo/DashboardView.tsx`, `src/components/demo/SeatMapView.tsx`, `src/components/demo/AttendanceView.tsx`, `src/components/demo/DemoApp.tsx`, `docs/PROGRESS.md`.
- **Build**: `npx tsc --noEmit && npm run build` PASS (0 errors). New route: `/api/portal/[token]/goal`. Verified via grep: zero raw `upi://` links inside WhatsApp message builders. No deploy, push, or migration apply performed.
- **Next**: Muse applies `supabase/migrations/0012_phase15_student_goals.sql`, verifies WhatsApp portal link messages, streak motivation, goal tracker, student card portal WA button, and dismissible UI hints on phone (~380px), then deploys & pushes.

---

## 2026-12-30 — Phase 14 complete: fees card cleanup + cash/UPI sheet + landing visuals + expenses (agy)
- **1. Fees Card Cleanup & Cash/UPI Payment Sheet (`FeesView.tsx`, `DemoApp.tsx`)**:
  - Removed owner-side **UPI pay** button from fees due cards (kept UPI pay link inside student portal and WhatsApp reminders).
  - Kept only 2 main actions on each card: **WhatsApp remind** + **Mark paid**, with tighter compact padding so more students fit on one screen.
  - Moved **Discount / Waive** into a compact overflow (`⋯`) menu with click-outside / Escape dismiss.
  - Upgraded **Mark paid** sheet with prefilled balance amount (editable for part payments), **Cash / UPI** toggle (Cash default on manual entry; **UPI default** preserved on claim approve), **Payment date** input (defaults to today), and optional note. Updated `DemoApp.tsx` `handleMarkPaid` to pass `paidDate` into `PaymentRecord.paidDate`, `monthLabel`, and demo receipt numbering so receipts always match the chosen method and date.
- **2. Landing Page Visuals & Concise Copy (`LandingView.tsx`, `LandingVisuals.tsx`, `i18n.ts`)**:
  - Replaced plain hero grid with a **phone-frame live seat map preview** (`HeroPhoneSeatMapPreview`) built purely with CSS/SVG using real app colors, **double opposite-facing table layout** (`1–6` top, desk strip, `12–7` bottom), **half-booked** diagonal split cells, shift segment bars, compact legend, and overdue reminder preview.
  - Added **New Features Visual Grid** (`NewFeaturesVisualGrid`) with pure CSS/SVG preview cards for **Attendance QR**, **Student Portal (`/me`)**, **Auto Receipts (`SS-2026-042`)**, and **Staff Login**.
  - Shortened Hero, Problems, and Features copy in both **EN & Hinglish** so cards scan cleanly in one line. Zero external images or stock photos added.
- **3. Expenses & Profit Tracking (`0011_phase14_expenses.sql`, `ExpensesSection.tsx`, `ReportsView.tsx`, `reports.ts`)**:
  - Created `supabase/migrations/0011_phase14_expenses.sql` (**NOT applied** — Muse to apply): `public.expenses` table (`library_id`, `category` check `rent`/`electricity`/`staff_salary`/`internet`/`other`, `amount > 0`, `expense_date`, `note`, `created_by_id`, `created_by_name`, timestamps), index `(library_id, expense_date desc)`, `updated_at` trigger.
  - **RLS**: `SELECT` allowed for owner + active staff with `reports` permission (`has_library_permission(library_id, 'reports')`); `INSERT` / `UPDATE` / `DELETE` strictly owner-only (`is_library_owner(library_id)`).
  - Updated `src/lib/types.ts`, `src/lib/reports.ts`, `src/lib/db.ts` (graceful fallback if 0011 not applied yet), `src/lib/store.ts`, `src/lib/seed.ts` (5 demo expenses: Rent, Electricity, Staff salary, Internet, Other), `AppShell.tsx`, and `DemoApp.tsx`.
  - Updated `ReportsView.tsx` to show **Collected**, **Expenses**, and **Net profit (Collection − Expenses)** together, plus category-wise totals and owner-only add/edit/delete inside `ExpensesSection.tsx`.
- **Dependencies**: none added. Existing live features & EN/Hinglish intact.
- **Files touched**: `supabase/migrations/0011_phase14_expenses.sql` (new), `src/components/landing/LandingVisuals.tsx` (new), `src/components/demo/ExpensesSection.tsx` (new), `src/components/LandingView.tsx`, `src/components/demo/FeesView.tsx`, `src/components/demo/ReportsView.tsx`, `src/components/demo/DemoApp.tsx`, `src/components/app/AppShell.tsx`, `src/lib/types.ts`, `src/lib/reports.ts`, `src/lib/db.ts`, `src/lib/store.ts`, `src/lib/seed.ts`, `src/lib/i18n.ts`, `docs/PROGRESS.md`, `docs/ROADMAP.md`.
- **Build**: `npx tsc --noEmit && npm run build` PASS (0 errors). No deploy, push, or migration apply performed.
- **Next**: Muse applies `supabase/migrations/0011_phase14_expenses.sql`, visually verifies compact fees cards, Mark paid Cash/UPI/date sheet, landing visuals, and Reports profit/expenses UI, then deploys & pushes.

---

## 2026-12-30 — Phase 13 complete: staff login + owner-granted permissions (agy)
- **1. Staff Invite, Login & RLS (`0010_phase13_staff.sql`)**:
  - Created `supabase/migrations/0010_phase13_staff.sql` (**NOT applied** — Muse to apply): adds `public.library_staff` table (`id`, `library_id`, `user_id`, `email`, `name`, `permissions` jsonb, `status` `'invited' | 'active' | 'disabled'`, `invited_by`, timestamps), unique index `(library_id, lower(email))`, email-normalizing trigger, and audit columns `collected_by_name` / `collected_by_id` on `public.payments`.
  - Added `SECURITY DEFINER` helpers: `is_library_owner`, `is_library_member`, `has_library_permission`, and `claim_staff_invites()` (matches `auth.jwt() ->> 'email'` so a user signing up/logging in with email or Google auto-links to their invited library).
  - Updated RLS policies on `libraries`, `blocks`, `shifts`, `subscriptions`, `students`, `payments`, `payment_claims`, `waiting_list`, `join_requests`, `attendance`, and `library_staff`. Owner always retains full access; Settings, plan/billing, staff management, and library delete remain strictly owner-only.
- **2. Permissions & UI Guards (`src/lib/permissions.ts`, `StaffManagementCard.tsx`)**:
  - Added `StaffPermissionKey` (`admission`, `fees`, `attendance`, `reports`) and helpers in `src/lib/permissions.ts`.
  - Added owner-only `src/components/demo/StaffManagementCard.tsx` inside `SettingsView.tsx` to invite staff by email + name + permission checkboxes, edit permissions, disable/re-enable, or remove staff.
  - Updated `AppShell.tsx` to call `loadAccessibleLibraries` (auto-claiming invites via RPC), open staff libraries directly without forcing onboarding, show a simple Library Switcher when a user has multiple libraries, show calm disabled/expired notices for staff, and hide billing/PlanPicker from staff.
  - Updated `DemoApp.tsx` to filter sidebar, tablet rail, mobile bottom nav, and More sheet by permissions, redirect unauthorized active tab to Dashboard, and pass `canAdmission`/`canFees`/`canReports` to `DashboardView.tsx`, `StudentsView.tsx`, and `FeesView.tsx` (hiding ₹ collection totals when `reports` is unchecked).
- **3. Light Payment Audit**:
  - Attached `collectedByName` (and `collectedById` in live mode) when recording payments or approving claims.
  - Displayed collector name ("Received by" / "Kisne liya") in `FeesView.tsx` payment history rows, `ReceiptModal.tsx`, and `/api/portal/[token]`.
- **4. Demo Staff Preview**:
  - Seeded 2 demo staff members in `src/lib/seed.ts` (`Anjali Verma`: Admission + Fees + Attendance, NO Reports; `Deepak Kumar`: Attendance only) + backfilled `collectedByName` on sample payments.
  - Added compact **View as** dropdown in demo top bar (+ subtle preview banner) so Guru can test staff views immediately without signing up.
- **Dependencies**: none added. Live features (attendance, portal, receipts/part payment/claim, ₹499 plan, PWA/push, Google login, UPI `gpslabs@slc`, EN/Hinglish) intact. All new strings added in both EN & Hinglish i18n.
- **Files touched**: `supabase/migrations/0010_phase13_staff.sql` (new), `src/lib/types.ts`, `src/lib/permissions.ts` (new), `src/lib/i18n.ts`, `src/lib/db.ts`, `src/lib/seed.ts`, `src/lib/store.ts`, `src/app/api/portal/[token]/route.ts`, `src/components/ReceiptModal.tsx`, `src/components/demo/StaffManagementCard.tsx` (new), `src/components/demo/SettingsView.tsx`, `src/components/demo/FeesView.tsx`, `src/components/demo/DashboardView.tsx`, `src/components/demo/StudentsView.tsx`, `src/components/demo/DemoApp.tsx`, `src/components/app/AppShell.tsx`, `docs/PROGRESS.md`, `docs/ROADMAP.md`.
- **Build**: `npx tsc --noEmit && npm run build` PASS (0 errors). No deploy, push, or migration apply performed.
- **Next**: Muse applies `supabase/migrations/0010_phase13_staff.sql`, verifies staff invite/login/RLS/permissions & demo View-as toggle, then deploys & pushes.

---

## 2026-12-30 — Phase 12 complete: numbered receipts + part payments + payment claim verify (agy)
- **1. Numbered Receipts (`0009_phase12_receipts_claims.sql`, `ReceiptModal.tsx`)**:
  - Created `supabase/migrations/0009_phase12_receipts_claims.sql` (**NOT applied** — Muse to apply): adds `receipt_no`, `note`, `due_date_snapshot`, `discount_amount`, `is_partial`, and `utr_ref` to `public.payments`; backfills existing payments sequentially per library per year (`SS-2026-001`, ...); adds `trg_assign_payment_receipt_no` trigger with `pg_advisory_xact_lock` for collision-free sequential numbering and unique index `(library_id, receipt_no)`.
  - Added reusable printable `src/components/ReceiptModal.tsx` showing library name/area, receipt number, student name, seat/shift, amount, method, period/due date, paid date, discount, UTR, note, Print button, and manual WhatsApp (`wa.me`) share link with `?receipt=<id>` portal link.
  - Updated `FeesView.tsx` payment history to show `receiptNo`, part-payment badge, UTR/note, and one-tap **Receipt** button.
  - Updated `StudentPortalPage.tsx` payment history so every receipt is clickable and printable (also auto-opens on `?receipt=<id>`).
- **2. Part Payments & Discounts/Waivers (`src/lib/payments.ts`)**:
  - Extended `public.students` in `0009` with `paid_towards_due`, `discount_amount`, and `discount_reason`.
  - Pure logic in `src/lib/payments.ts`: `getStudentBalanceSummary`, `computePaymentCycleUpdate` (full payment advances due date by 1 month & resets counters; part payment keeps due date unchanged & increments `paidTowardsDue`), `generateNextReceiptNo` (demo mode), `buildReceiptWhatsAppUrl`, and `formatClaimTimeIST`.
  - Updated `FeesView.tsx` with Full/Part editable amount + note in **Mark Paid** modal, **Discount / Waive** modal (amount + reason; auto-advances if balance reaches ₹0), balance display on due list, and `Part payment` filter chip.
  - Updated `StudentsView.tsx` (desktop table & mobile cards), `DashboardView.tsx` (overdue amount uses remaining balance), `seat-utils.ts` (WhatsApp reminder & UPI link use remaining balance), and `StudentPortalPage.tsx` (balance breakdown + UPI prefilled with remaining balance).
- **3. Payment Claim Verification**:
  - Created `public.payment_claims` in `0009` with partial unique index `(library_id, student_id) where status = 'pending'` to prevent duplicate pending claims at DB level. **RLS is owner-only (NO anon policies)**.
  - Added `POST /api/portal/[token]/claim` validating unique `portal_token`, rejecting duplicate pending claims (`409 duplicate_pending` returning existing claim), inserting pending claim (fees stay unpaid), and sending Web Push alert to owner (`url: /app?tab=fees`, **no student phone number**).
  - Updated `GET /api/portal/[token]` to return balance summary, extended receipt fields, and student's own claims only.
  - Updated `StudentPortalPage.tsx` with **"I have paid" / "Maine pay kar diya"** modal (amount prefilled, optional UTR/reference & note), pending verification card (replaces form to block duplicates), and rejected claim card with optional reason.
  - Updated `FeesView.tsx` with **Pending Payment Claims** section (student, seat/shift, amount, UTR, note, IST time, Approve/Reject modals), `AlertsCard.tsx` (in-app pending claims alert), and Fees nav badge count in `DemoApp.tsx`.
- **Demo seed**: backfilled `SS-2026-001`..`007`, added part-payment student `Rohit Ranjan` (`st-3`, paid ₹300 / balance ₹300 + partial receipt `SS-2026-008`), and 1 pending payment claim (`Priya Kumari`, `st-2`, ₹600, UTR `436512349876`, `"Paid via PhonePe"`).
- **Dependencies**: none added. Existing live features intact. All new strings added in both EN & Hinglish i18n.
- **Files touched**: `supabase/migrations/0009_phase12_receipts_claims.sql` (new), `src/lib/types.ts`, `src/lib/payments.ts` (new), `src/lib/seat-utils.ts`, `src/lib/db.ts`, `src/lib/seed.ts`, `src/lib/store.ts`, `src/lib/i18n.ts`, `src/app/api/portal/[token]/route.ts`, `src/app/api/portal/[token]/claim/route.ts` (new), `src/components/ReceiptModal.tsx` (new), `src/components/demo/FeesView.tsx`, `src/components/demo/AlertsCard.tsx`, `src/components/demo/DashboardView.tsx`, `src/components/demo/StudentsView.tsx`, `src/components/demo/DemoApp.tsx`, `src/components/app/AppShell.tsx`, `src/components/portal/StudentPortalPage.tsx`, `docs/PROGRESS.md`, `docs/ROADMAP.md`.
- **Build**: `rm -rf .next/types && npx next typegen && npx tsc --noEmit && npm run build` PASS (0 errors). New route: `/api/portal/[token]/claim`. No deploy, push, or migration apply performed.
- **Next**: Muse applies `supabase/migrations/0009_phase12_receipts_claims.sql`, verifies receipts/part-payments/discounts/claims in demo & live, then deploys & pushes.

---

## 2026-12-30 — Phase 11.5 complete: static print-friendly attendance QR + portal-first flow (agy)
- **Static Print-Friendly Entrance QR**:
  - Removed daily rotation completely (`src/app/api/attendance/daily-token/route.ts` deleted; `computeDailyAttendanceToken`/`verifyDailyAttendanceToken`/`getDemoDailyToken` removed).
  - Replaced with permanent per-library static code derived from `libraries.attendance_secret` in `src/lib/attendance-server.ts` (`computeStaticAttendanceCode`, `verifyStaticAttendanceCode`, `generateAttendanceSecret`).
  - Added `GET/POST /api/attendance/code` (owner auth-guarded): `GET` returns the static code for `/attend/[joinCode]?c=<code>`; `POST` regenerates `attendance_secret` from Settings if misused (immediately invalidating the old printed poster).
  - Updated `AttendanceQrCard.tsx` (now also mounted inside `SettingsView.tsx` with `showRegenerate`) with **Print Once · Static** badge, clear **Regenerate Code** confirmation, and explicit UI note that the poster only needs reprinting if regenerated.
- **Practical Light Cheat Protection (No GPS)**:
  - `POST /api/attendance/check` and `/attend/[code]` demo mode validate static code, match registered 10-digit mobile number (or portal token), prevent duplicate check-out within 5 min (`too_soon_checkout`) and duplicate check-in after completing check-out today (`already_checked_out`), and run soft IST shift-timing check (`evaluateShiftTimingFlag`, ±90 min grace).
  - Added `flagged` & `flag_reason` columns to `public.attendance` in `supabase/migrations/0008_phase11_attendance_portal.sql` (**NOT applied** — Muse to apply), mapped in `src/lib/db.ts`, and surfaced as an amber **Review** badge in `AttendanceView.tsx` and a gentle warning on `/attend/[code]`.
- **Portal-First UX & Optional Attendance Copy**:
  - Admission & approval flow now ensures a `portalToken` is created (`demo-token-*` in demo mode) and immediately offers a ready **Send Portal Link on WhatsApp** button (`JoinRequestsView.tsx` confirmation & portal button + post-admission modal in `DemoApp.tsx`).
  - Added dismissible **"Add to Home Screen"** hint card on `StudentPortalPage.tsx`.
  - Updated `AttendanceView.tsx`, `AttendCheckInPage.tsx`, and `src/lib/i18n.ts` (EN & Hinglish) to clearly state attendance is **optional** (only students who scan build study hours & streaks, auto-updated on their personal portal) and weekly WhatsApp reports are optional one-tap actions (removed nagging report-day banner).
- **Demo Seed & Store**:
  - Added `attendanceCode` default in `src/lib/seed.ts` and `src/lib/store.ts` + one sample flagged session (`st-14` today) to showcase owner review badge.
- **Verification**: `grep` confirms 0 leftover `daily-token`/`dailyToken` references; `rm -rf .next/types && npx next typegen && npx tsc --noEmit && npm run build` PASS (0 errors). No deploy, push, or migration apply performed.
- **Files touched**: `supabase/migrations/0008_phase11_attendance_portal.sql`, `src/lib/types.ts`, `src/lib/attendance.ts`, `src/lib/attendance-server.ts`, `src/lib/join-utils.ts`, `src/lib/db.ts`, `src/lib/seed.ts`, `src/lib/store.ts`, `src/lib/i18n.ts`, `src/app/api/attendance/daily-token/route.ts` (deleted), `src/app/api/attendance/code/route.ts` (new), `src/app/api/attendance/qr-info/route.ts`, `src/app/api/attendance/check/route.ts`, `src/components/demo/AttendanceQrCard.tsx`, `src/components/demo/AttendanceView.tsx`, `src/components/demo/SettingsView.tsx`, `src/components/demo/JoinRequestsView.tsx`, `src/components/demo/DemoApp.tsx`, `src/components/attend/AttendCheckInPage.tsx`, `src/components/portal/StudentPortalPage.tsx`, `docs/PROGRESS.md`.
- **Next**: Muse applies `supabase/migrations/0008_phase11_attendance_portal.sql`, verifies static QR poster/regenerate, duplicate & shift-flag checks, and portal-first admission WhatsApp flow, then deploys & pushes.

---

## 2026-12-30 — Phase 11 complete: single-plan pricing, daily QR attendance, study hours/streak, student portal (agy)
- **Single-Plan Pricing**:
  - Updated `src/lib/billing.ts`: single plan **SeatSetu** (`id: "standard"`) — **₹499/month** launch offer (`₹599` crossed out), **₹4,990/year** (2 months free), 14-day free trial. `PAYMENT_UPI_ID = "gpslabs@slc"` preserved unchanged. Added `getPlanDisplayName` so legacy `basic`/`pro` rows remain valid and display cleanly.
  - Updated `src/components/LandingView.tsx`: single centered pricing card with **Launch Offer** badge, ₹599 strikethrough, ₹499/mo big, yearly option note, all features list, 14-day trial CTA.
  - Updated `src/components/app/PlanPicker.tsx` (Monthly/Yearly toggle + UPI pay link), `src/components/app/TrialBanner.tsx` (`₹499/mo · ₹4,990/yr`), `src/components/demo/SettingsView.tsx` (single-plan badge), and `src/components/admin/AdminDashboard.tsx` / `src/lib/admin.ts` (`+1m (₹499)`, `+1y (₹4990)`, `Trial +7d`, legacy Basic/Pro badge support).
- **Daily Rotating QR Attendance & Study Hours/Streak**:
  - Created migration `supabase/migrations/0008_phase11_attendance_portal.sql` (**NOT applied** — Muse to apply): widens `subscriptions_plan_check` to include `'standard'`; adds `libraries.attendance_secret` (auto-generated), `libraries.report_day` (0–6), `libraries.kiosk_pin` (optional 4–6 digits); adds `students.portal_token` (unique random, backfilled & triggered); creates `public.attendance` table with indexes and **owner-only RLS (NO anon access)**.
  - Added `src/lib/attendance.ts` (IST date helpers, session duration, today/week/month hours, consecutive streak calculation, deterministic demo token, manual `wa.me` weekly report & portal link builders — **zero auto WhatsApp API**).
  - Added `src/lib/attendance-server.ts` (HMAC daily token rotating automatically at midnight IST).
  - Added server API routes: `GET /api/attendance/daily-token` (owner auth-guarded), `GET /api/attendance/qr-info` (validates rotating token, returns library name/area/city/date only), `POST /api/attendance/check` (validates token + phone/portalToken, toggles check-in/out for that single student inside that library only).
  - Added Owner UI: `src/components/demo/AttendanceView.tsx` (Today & Live inside list with Check Out, Manual Mark search for no-phone students, Hours & Streaks leaderboard with one-tap `wa.me` Weekly Report, Daily Entrance QR poster via `AttendanceQrCard.tsx`). Wired new **Attendance** tab into `DemoApp.tsx`, compact Today's Attendance card on `DashboardView.tsx`, and Weekly Report Day + optional Kiosk PIN in `SettingsView.tsx`.
  - Added public check-in page `/attend/[code]` (`src/app/attend/[code]/page.tsx`, `src/components/attend/AttendCheckInPage.tsx`) supporting both live Supabase and `nalanda-demo` modes, EN/Hinglish toggle, and friendly expired-QR errors.
  - Seeded `portalToken` on all demo students and 7 days of realistic attendance records in `src/lib/seed.ts` (+ localStorage compatibility in `src/lib/store.ts`).
- **Student Portal (`/me/[token]`)**:
  - Added `GET /api/portal/[token]` (strictly looks up single active student by `portal_token`, returning only that student's seat + table, shift, library info, owner UPI, fee due date, payment receipts, study hours, streak, and recent attendance).
  - Added public page `/me/[token]` (`src/app/me/[token]/page.tsx`, `src/components/portal/StudentPortalPage.tsx`) with UPI pay button, receipts, study hours/streak, recent attendance, and EN/Hinglish toggle (works in both live and `demo-token-*` demo modes).
  - Added Copy Link, Send via WhatsApp (`wa.me`), and Reset Portal Token actions in `src/components/demo/StudentsView.tsx` (+ `resetStudentPortalToken` in `src/lib/db.ts` and `AppShell.tsx`).
- **Dependencies**: none added.
- **Files touched**: `supabase/migrations/0008_phase11_attendance_portal.sql` (new), `src/lib/types.ts`, `src/lib/billing.ts`, `src/lib/admin.ts`, `src/lib/attendance.ts` (new), `src/lib/attendance-server.ts` (new), `src/lib/seed.ts`, `src/lib/store.ts`, `src/lib/db.ts`, `src/lib/i18n.ts`, `src/app/api/attendance/daily-token/route.ts` (new), `src/app/api/attendance/qr-info/route.ts` (new), `src/app/api/attendance/check/route.ts` (new), `src/app/api/portal/[token]/route.ts` (new), `src/app/attend/[code]/page.tsx` (new), `src/app/me/[token]/page.tsx` (new), `src/components/attend/AttendCheckInPage.tsx` (new), `src/components/portal/StudentPortalPage.tsx` (new), `src/components/demo/AttendanceQrCard.tsx` (new), `src/components/demo/AttendanceView.tsx` (new), `src/components/LandingView.tsx`, `src/components/app/PlanPicker.tsx`, `src/components/app/TrialBanner.tsx`, `src/components/app/AppShell.tsx`, `src/components/admin/AdminDashboard.tsx`, `src/components/demo/DemoApp.tsx`, `src/components/demo/DashboardView.tsx`, `src/components/demo/StudentsView.tsx`, `src/components/demo/SettingsView.tsx`, `docs/PROGRESS.md`, `docs/ROADMAP.md`.
- **Build**: `npx tsc --noEmit && npm run build` PASS (0 errors). New routes: `/api/attendance/check`, `/api/attendance/daily-token`, `/api/attendance/qr-info`, `/api/portal/[token]`, `/attend/[code]`, `/me/[token]`.
- **Next**: Muse applies `supabase/migrations/0008_phase11_attendance_portal.sql`, visually verifies single-plan pricing, Attendance QR check-in, Study Hours/Streak WhatsApp report, and `/me/[token]` portal, then deploys & pushes.

---

## 2026-12-30 — Phase 10 complete: PWA install + Web Push notifications + pending badge fix (agy)
- **PWA Install**:
  - Added Next.js web app manifest `src/app/manifest.ts` (`/manifest.webmanifest`): `name: "SeatSetu — Study Library Manager"`, `short_name: "SeatSetu"`, `display: "standalone"`, `start_url: "/app"`, `scope: "/"`, `theme_color: "#0f766e"`, `background_color: "#FAF7F2"`.
  - Generated crisp PNG icons from existing SeatSetu logo: `public/icons/icon-192.png`, `public/icons/icon-512.png`, `public/icons/icon-maskable-192.png`, `public/icons/icon-maskable-512.png`, `public/icons/icon.svg`, and `public/apple-touch-icon.png` (180×180).
  - Added `public/sw.js` (app shell + static asset cache, network-first navigation with `/offline.html` fallback, **never caches** `/api/*`, `/auth/*`, `/_next/data/*`, or cross-origin/Supabase responses, handles `push`, `notificationclick`, and `SKIP_WAITING` update flow) and `public/offline.html`.
  - Updated `src/app/layout.tsx` with `applicationName`, `appleWebApp` (`capable: true`, `title: "SeatSetu"`), `icons` (PNG + apple-touch-icon), existing `viewport` (`themeColor: "#0f766e"`), and mounted `<PwaProvider>`.
  - Added `src/components/PwaProvider.tsx` + `src/lib/pwa.ts`: registers `/sw.js`, shows **new version available → Refresh** banner, handles `beforeinstallprompt` + iPhone Safari `"Share -> Add to Home Screen"` instructions, hides install UI once installed, renders one small dismissible install banner.
- **Notifications (Web Push + In-app Reminder Center)**:
  - Dependencies added (supervisor-approved): `web-push` + `@types/web-push` (devDependency). No other dependencies added.
  - Migration created (**NOT applied** — Muse to apply): `supabase/migrations/0007_push_subscriptions.sql` adding `public.push_subscriptions` (owner-only RLS policies for SELECT/INSERT/UPDATE/DELETE, FK to `libraries` & `auth.users`, `updated_at` trigger) and `trial_reminder_3d_sent_at` / `trial_reminder_1d_sent_at` dedupe columns on `public.subscriptions`.
  - Env vars generated locally in `.env.local` (values **never** printed/committed/reported) — **names only**: `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `CRON_SECRET` (plus `SUPABASE_SERVICE_ROLE_KEY` documented in `.env.local.example` for server cron & public join notification).
  - Server helpers: `src/lib/supabase-admin.ts` (service-role client + JWT auth helper) and `src/lib/push-server.ts` (`web-push` sender with automatic **404/410 expired subscription cleanup**).
  - API routes:
    - `POST/DELETE /api/push/subscribe` (auth-guarded, owner saves/removes device subscription).
    - `POST /api/push/test` (auth-guarded, sends test push to owner's subscribed devices).
    - `POST /api/notifications/join-request` (called after live public join request submit; verifies recent pending request in DB; sends instant push with **name + shift only, NO phone number**; opens `/app?tab=requests`).
    - `GET /api/cron/daily` (protected by `CRON_SECRET` using `timingSafeEqual`; returns **401** without/with wrong secret). Configured in `vercel.json` (`0 3 * * *` UTC = 8:30 AM IST). Sends morning fees digest (overdue count, due today/tomorrow count, total pending amount, **NO phone numbers**, opens `/app?tab=fees`) and trial ending reminders at 3 days & 1 day left (deduped via DB timestamps).
  - Owner UI:
    - `src/components/demo/NotificationsCard.tsx` inside Settings: enable/disable notifications toggle, test notification button, browser-unsupported & permission-denied states, privacy note, demo-mode local preview (no real server push in demo), and PWA install card (hidden once installed).
    - `src/components/demo/AlertsCard.tsx` on Dashboard: in-app reminder center showing pending join requests, overdue/due-soon fees, and trial days left (works even without push permission).
- **Phase 9 Pending Join-Request Badge Fix**:
  - Fixed `src/components/demo/DemoApp.tsx` tablet compact icon rail (`768px–1023px`) where `pendingJoinCount` badge was missing, and upgraded mobile **More** tab badge from a tiny dot to a numeric pill count (desktop sidebar + More sheet item already show exact count).
- **i18n**: added `pwa`, `notifications`, and `alertsCard` in both `en` and `hinglish` in `src/lib/i18n.ts`.
- **Verification**:
  - Local `next start` smoke check PASS: `/manifest.webmanifest` (200), `/sw.js` (200), `/offline.html` (200), all 5 icons (200), `/api/cron/daily` (401 without secret, 401 with wrong secret), `/api/push/subscribe` (401 without auth), `/api/push/test` (401 without auth).
  - Push cleanup review: `src/lib/push-server.ts` deletes rows returning HTTP `404` or `410`.
  - Privacy review: zero student mobile numbers included in join-request or fee-digest push payloads.
- **Files touched**: `package.json`, `package-lock.json`, `.env.local.example`, `vercel.json` (new), `supabase/migrations/0007_push_subscriptions.sql` (new), `public/sw.js` (new), `public/offline.html` (new), `public/apple-touch-icon.png` (new), `public/icons/*` (new), `src/app/manifest.ts` (new), `src/app/layout.tsx`, `src/app/api/push/subscribe/route.ts` (new), `src/app/api/push/test/route.ts` (new), `src/app/api/notifications/join-request/route.ts` (new), `src/app/api/cron/daily/route.ts` (new), `src/lib/types.ts`, `src/lib/pwa.ts` (new), `src/lib/supabase-admin.ts` (new), `src/lib/push-server.ts` (new), `src/lib/i18n.ts`, `src/components/Icons.tsx`, `src/components/PwaProvider.tsx` (new), `src/components/demo/NotificationsCard.tsx` (new), `src/components/demo/AlertsCard.tsx` (new), `src/components/demo/DashboardView.tsx`, `src/components/demo/SettingsView.tsx`, `src/components/demo/DemoApp.tsx`, `src/components/app/AppShell.tsx`, `src/components/join/JoinRequestPage.tsx`, `docs/PROGRESS.md`, `docs/ROADMAP.md`.
- **Build**: `npx tsc --noEmit && npm run build` PASS (0 errors). Routes include `/manifest.webmanifest`, `/api/cron/daily`, `/api/notifications/join-request`, `/api/push/subscribe`, `/api/push/test`.
- **Next**: Muse applies `supabase/migrations/0007_push_subscriptions.sql`, sets `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `CRON_SECRET`, and `SUPABASE_SERVICE_ROLE_KEY` in Vercel env, verifies PWA install + push alerts, then deploys & pushes.

---

## 2026-12-30 — Phase 9 complete: QR self-registration, smart auto seat assign, extra/corner seats (agy)
- **QR Join Requests (student self-registration + owner approval)**:
  - Migration created (**NOT applied** — Muse to apply): `supabase/migrations/0006_phase9_qr_gender.sql`:
    - `libraries.join_code` unique column + backfill + auto-generation trigger (`generate_join_code`).
    - `students.gender` and `waiting_list.gender` optional nullable columns (`'male' | 'female' | 'other'`).
    - `blocks.extra_seats` jsonb (`[]` default) for one-sided corner/wall/window seats.
    - `public.join_requests` table with partial unique index `(library_id, phone) where status = 'pending'` to prevent duplicate pending requests.
  - **Security & RLS**:
    - `anon` users have **NO** SELECT access to `libraries`, `students`, `payments`, `waiting_list`, or `join_requests`.
    - `anon` has an INSERT-only RLS policy on `join_requests` (`status = 'pending'`, 10-digit phone check, name length check).
    - Minimal `SECURITY DEFINER` RPCs for `/join/[code]`: `get_public_library_by_join_code(p_code)` (returns only name, area, city, owner_phone, shifts) and `submit_join_request(...)` (validates inputs, blocks spam/blocked phones, prevents duplicates).
    - Owners can SELECT/UPDATE/DELETE only their own library's requests. Optional admin SELECT policy matches `0004_admin.sql`.
  - **Public page `/join/[code]`** (`src/app/join/[code]/page.tsx` + `src/components/join/JoinRequestPage.tsx`):
    - EN/Hinglish toggle, short form (name, 10-digit mobile with `+91`, shift, exam, optional gender, preferred join date, optional notes), honeypot spam field, duplicate/blocked friendly errors, clear confirmation screen (`"Request bhej di gayi hai, library owner confirm karega"`) + owner WhatsApp/call links. Works in both Supabase live mode and demo mode (`nalanda-demo`, localStorage).
  - **Owner side (`JoinRequestsView.tsx`)**:
    - New **Join Requests** tab with pending badge count (desktop sidebar, mobile More sheet dot, and **Dashboard** pending requests card).
    - Pending / Approved / Rejected & Blocked filters, one-tap **Approve** (modal with smart suggested seat + customizable shift/fee/gender/seat + auto monthly fee due date + ready WhatsApp confirmation link), **Reject**, and **Block**.
    - Seeded 3 realistic pending join requests in `src/lib/seed.ts` for `/demo`.
  - **Settings QR Poster (`QrPosterCard.tsx`)**:
    - Uses supervisor-approved `qrcode` dependency (`@types/qrcode` devDependency) — zero external QR APIs.
    - Displays public join link, copy button, open page link, printable A4 poster (`window.print()` with `print:` layout), and PNG download.
- **Smart Auto Seat Assign (`src/lib/auto-assign.ts` + `src/lib/suggestion-text.ts`)**:
  - Pure scoring/ranking engine returning reasons & warnings:
    - (a) Section label match (`Girls`/`Boys`) — never auto-suggests mismatched section; shows warning on manual override.
    - (b) Half-booked gap filling — prioritizes open shifts on half-booked seats to preserve full free seats for Full Day students.
    - (c) Gender comfort — avoids isolating a female student in a row with predominantly male neighbors when better options exist; prefers same-gender neighbors; skipped when gender is unknown.
    - (d) Same exam/course proximity + AC/Quiet/Window/Corner/Wall preference matching.
  - Wired into: Join request Approve modal, Waiting List assign, StudentFormModal (**Auto-suggest seat** button + reason chips + manual mismatch warning + optional Gender field), and Dashboard waiting-list match suggestion.
- **Extra / Corner / Wall Seats**:
  - `Block.extraSeats?: ExtraSeat[]` with helpers in `src/lib/layout.ts` (`getExtraSeats`, `getExtraSeatMeta`, `isExtraSeat`, `getNextBlockSeatNumber`, `createBulkExtraSeats`).
  - `ExtraSeatsEditor.tsx` inside `BlockEditorCard.tsx`: bulk add count, continue/custom numbering, label presets (`Corner`, `Wall`, `Window`), optional section label, occupied-seat safety check on removal.
  - Added discoverable **`+ Wall row`** button in `RowLayoutEditor.tsx`.
  - `SeatMapView.tsx` renders a dedicated **"Extra seats"** group below the rows with full shift segments, filters, range select, and density support.
- **Small automations**:
  - Duplicate student mobile warning in `StudentFormModal.tsx` (`findDuplicateStudentByPhone`).
  - Dashboard smart waiting-list match card (`getBestWaitingMatch`, shift + gender aware).
- **Dependencies**: added `qrcode` (supervisor-approved) + `@types/qrcode` (devDependency). No other dependencies added.
- **i18n**: added `gender`, `joinRequests`, `qrPoster`, `autoAssign`, `extraSeats`, and nav labels in both `en` and `hinglish` in `src/lib/i18n.ts`.
- **Files touched**: `package.json`, `package-lock.json`, `supabase/migrations/0006_phase9_qr_gender.sql` (new), `src/lib/types.ts`, `src/lib/auto-assign.ts` (new), `src/lib/join-utils.ts` (new), `src/lib/suggestion-text.ts` (new), `src/lib/layout.ts`, `src/lib/seat-utils.ts`, `src/lib/seed.ts`, `src/lib/store.ts`, `src/lib/db.ts`, `src/lib/i18n.ts`, `src/components/Icons.tsx`, `src/components/join/JoinRequestPage.tsx` (new), `src/app/join/[code]/page.tsx` (new), `src/components/demo/QrPosterCard.tsx` (new), `src/components/demo/ExtraSeatsEditor.tsx` (new), `src/components/demo/JoinRequestsView.tsx` (new), `src/components/demo/BlockEditorCard.tsx`, `src/components/demo/RowLayoutEditor.tsx`, `src/components/demo/SeatMapView.tsx`, `src/components/demo/StudentFormModal.tsx`, `src/components/demo/WaitingListView.tsx`, `src/components/demo/DashboardView.tsx`, `src/components/demo/SettingsView.tsx`, `src/components/demo/DemoApp.tsx`, `src/components/app/AppShell.tsx`, `docs/PROGRESS.md`, `docs/ROADMAP.md`.
- **Build**: `npx tsc --noEmit && npm run build` PASS (0 errors). Routes: `/`, `/_not-found`, `/admin`, `/app`, `/demo`, `/join/[code]` (dynamic), `/login`.
- **Next**: Muse applies `supabase/migrations/0006_phase9_qr_gender.sql`, verifies `/join/nalanda-demo`, QR poster, Join Requests approve flow, smart auto-assign reasons/warnings, and Extra seats visually, then deploys & pushes.

---

## 2026-12-30 — Phase 8 complete: shift-aware seat map + seat filters + compact density (agy)
- **Visual design & occupancy logic (`src/lib/seat-occupancy.ts` + `SeatShiftSegments.tsx` + `SeatMapRowRenderer.tsx`)**:
  - Pure occupancy module in `src/lib/seat-occupancy.ts` computes per-seat shift-wise occupancy dynamically from configured non-`full_day` shifts (`getPartialShiftConfigs`, `getSeatOccupancySummary`, `matchesSeatFilter`, `computeSeatFilterCounts`, `getWaitingSuggestionForShift`).
  - Default view mode set to **`All shifts`** (`"all"`): owner immediately sees free vs half-booked (1 shift open) vs full booked seats in one glance without clicking through tabs. Specific shift tabs (`Morning`, `Evening`, `Full Day`) still highlight that shift's primary status while showing the shift segment bar for the other shifts.
  - Shift-aware seat cells:
    - **Free (0 shifts booked)**: light dashed emerald fill with empty dashed shift segments.
    - **Half-booked (partial occupancy, e.g. Morning only or Evening only)**: crisp diagonal/split teal-vs-light background (`linear-gradient(100deg, #CCFBF1 50%, #F7FDFB 50%)`), `Half` badge, and one filled + one dashed segment.
    - **Full booked (`full_day` OR all partial shifts booked)**: solid teal fill (`bg-teal-700 text-white`), `Full` badge when covered by a `full_day` student, and all segments filled.
    - **Fee status overlay**: amber (`Due ≤3d`) / rose (`Overdue`) borders & shape indicators sit cleanly over occupancy so both fee health and shift availability stay unmistakable.
    - Configurable shift segments: horizontal bar segments for ≤2 shifts (default Morning left, Evening right); switches automatically to compact dots when >2 shifts are configured.
  - Updated legend with swatches for Free, Half-booked (`1 shift free`), Full booked, Due ≤3d, Overdue, and Blocked (EN & Hinglish).
- **Seat filters (highlight, never hide layout)**:
  - Chips above seat map with live counts: **All seats**, **Free (any shift)**, **Half-booked**, **Free in Morning**, **Free in Evening** (generated dynamically from configured partial shifts), **Full booked**, **Overdue / Due**, plus **Clear filter**.
  - Active filter rings & lifts matching seats while dimming non-matching seats (`opacity-25`) so the hall table layout context never disappears. Works seamlessly alongside shift view tabs.
- **Verified filter counts on demo seed (`src/lib/seed.ts`, Hall A, 40 seats, 0 disabled)**:
  - Total seats: **40** (Table 1: 1–20, Table 2: 21–40)
  - Completely free (0 shifts booked): **17** (seat 12, 23, 24, 27–40)
  - Half-booked (1 shift booked, 1 free): **6** (Morning-only: 6, 7, 8; Evening-only: 9, 10, 11)
  - Full booked: **17** (shared M+E: 1–5 [5 seats] + `full_day`: 13–20, 21, 22, 25, 26 [12 seats])
  - Check: `17 free + 6 half + 17 full = 40` ✓
  - **Free (any shift)**: `17 + 6 = 23` (`23 + 17 full = 40`) ✓
  - **Free in Morning**: `17 free + 3 evening-only (9,10,11) = 20` ✓
  - **Free in Evening**: `17 free + 3 morning-only (6,7,8) = 20` ✓
  - **Overdue / Due (All shifts view)**: **6** (seat 2 expired, 3 expiring, 4 expired, 7 expiring, 14 expired, 15 expiring) ✓
  - Demo seed already clearly showcases all four states (Morning-only, Evening-only, Shared/Full Day, Free) — left untouched.
- **Seat detail sheet (`src/components/demo/SeatDetailModal.tsx`)**:
  - Extracted from `SeatMapView.tsx` to keep files modular and under ~400–500 lines.
  - Shows all shifts together: booked shifts display full student card + fee actions (`Mark paid`, `WhatsApp remind`, `Edit`, `Vacate`); free shifts show direct **`Assign <Shift>`** button opening the form pre-set to that shift, plus shift-aware waiting list suggestion (`Assign now`) when a waiting student matches that free shift.
  - Dedicated **Full Day availability** row with direct assign & waiting match when completely free.
- **Compact / Comfortable density toggle**:
  - Toggle persisted in `localStorage` (`seatsetu_map_density`).
  - **Compact**: ≥38px height / ≥34px width tap target (42px on `sm+`) showing only seat number + tiny due dot + shift segments bar so a 10-seat table row fits much better on mobile with minimal/no horizontal scroll.
  - **Comfortable**: full cell with seat number, optional section label, student name/shift info, and shift segments bar.
  - Works across `double` table strips, `cabin` partitions, `single` wall rows, and legacy flat-grid fallback.
- **i18n**: added Phase 8 strings to both `en.seatMap` and `hinglish.seatMap` in `src/lib/i18n.ts`. Grep check across new/updated files: **0 leaked hardcoded Hinglish strings**.
- **Dependencies**: none added.
- **Files touched**: `src/lib/types.ts`, `src/lib/seat-occupancy.ts` (new), `src/lib/i18n.ts`, `src/components/demo/SeatShiftSegments.tsx` (new), `src/components/demo/SeatDetailModal.tsx` (new), `src/components/demo/SeatMapRowRenderer.tsx`, `src/components/demo/SeatMapView.tsx`, `docs/PROGRESS.md`, `docs/ROADMAP.md`.
- **Build**: `npx tsc --noEmit && npm run build` PASS (0 errors). Routes: `/`, `/_not-found`, `/admin`, `/app`, `/demo`, `/login`.
- **Next**: Muse visually verifies Phase 8 (All shifts default, half-booked split cells, filters + dim/highlight, detail sheet, compact density on ~380px mobile), then deploys & pushes.

---

## 2026-12-30 — Phase 7 complete: real library seating layout + bulk setup + range select (agy)
- **Data model (backward compatible)**:
  - `src/lib/types.ts`: added `RowLayoutType` (`"double" | "single" | "cabin"`), `SeatRow` (`id`, `name`, `layoutType`, `seatsPerSide`, `seatStart`, `sectionLabel?`), `LayoutTemplate`, and optional `Block.layout?: SeatRow[]` + `Block.seatSections?: Record<string, string>`. Seat identity (`${blockId}:${seatNumber}`) remains completely stable; blocks without `layout` fall back seamlessly to the legacy flat grid.
  - Pure layout/generation logic in `src/lib/layout.ts`: `getRowSeatCount`, `getRowSeatEnd`, `getRowSeatNumbers`, `getRowSides` (opposite-facing reversed Side B for `double`: e.g. `1–10` top, `20–11` bottom), `getBlockOrderedSeatNumbers`, `findRowForSeat`, `getSeatSectionLabel`, `getSeatRowContext`, `generateSequentialRows`, `recomputeRowStarts`, `computeBlockMetricsFromRows`, `getSeatsInRange`, `formatRangeLabel`, `getStudentsAffectedByLayoutChange`, `findDuplicateRowSeats`, `applySectionLabelToSeats`, `getNextAvailableSeatStart`, and `LAYOUT_TEMPLATES` (`patna-100`, `cabin-48`, `small-32`, `wall-30`).
  - `src/lib/seat-utils.ts`: `getBlockSeatNumbers` delegates to `getBlockOrderedSeatNumbers`; `formatStudentSeatLabel` gained optional `includeRowContext` parameter (used across Dashboard, Students, and Fees to render context like `14 · Table 1`).
  - `src/lib/seed.ts`: updated default `Hall A` seed to real Patna layout (`Table 1`: double 10+10 seats `1–20`, `AC`; `Table 2`: double 10+10 seats `21–40`).
  - `src/lib/store.ts`: validates optional `layout` & `seatSections` while staying backward compatible with existing localStorage blocks.
  - `src/lib/db.ts`: maps `layout` and `seat_sections` on `blocks` load, onboarding insert, and settings upsert.
- **Supabase migration (NOT applied — Muse to apply)**:
  - Created `supabase/migrations/0005_block_layout.sql` adding `layout jsonb default null` and `seat_sections jsonb not null default '{}'::jsonb` to `public.blocks`. Existing RLS owner isolation (`0001_init.sql`) and admin SELECT (`0004_admin.sql`) policies apply automatically.
- **Bulk Setup Wizard & Row Editor (onboarding + Settings)**:
  - Created `src/components/demo/LayoutPreview.tsx` (live physical preview of double, cabin, and single rows) and `src/components/demo/BulkLayoutWizard.tsx` (ready templates: `5×10+10=100`, `Cabin 4×12`, `Small 2×8+8`, `Wall 3×10`; sequential numbering start; optional seat prefix & section label; live total count; one-click generate).
  - Embedded in `src/components/app/OnboardingWizard.tsx` and added via **Bulk setup wizard** button in `src/components/demo/SettingsView.tsx`.
  - Created `src/components/demo/RowLayoutEditor.tsx` inside `BlockEditorCard.tsx` (rename rows, change layout type, seats per side, section label, add/remove rows, sequential renumber, duplicate detection, and occupied-seat safety warnings with affected student list). Legacy flat-grid blocks can convert to row layout with one click.
- **Real Hall Seat Map & Range Select**:
  - Split cleanly into `src/components/demo/SeatMapRowRenderer.tsx` (`double` opposite-facing with table strip + reversed Side B, `cabin` partition dividers, `single` wall row bar, legacy flat-grid fallback; ≥44px tap targets; horizontal scroll inside row cards on mobile with zero page overflow; Phase 6 colour-blind friendly status styles) and `src/components/demo/RangeActionBar.tsx`.
  - `src/components/demo/SeatMapView.tsx`: added **Select mode** toggle — tap start seat, tap end seat to select entire range in numbering order; bulk **Disable** (skips occupied seats for safety & notifies count), **Enable**, **Apply/Clear section label** (with quick presets `Girls`, `AC`, `Quiet`), and **Cancel/Exit**.
  - Updated `DashboardView.tsx`, `StudentsView.tsx`, `FeesView.tsx` to display table/row context via `formatStudentSeatLabel(..., true, true)`.
- **i18n**: added full `layout` section to both `EN` and `HINGLISH` dictionaries in `src/lib/i18n.ts`. Grep check across new/updated UI components: **0 leaked hardcoded strings**.
- **Dependencies**: none added.
- **Files touched**: `supabase/migrations/0005_block_layout.sql` (new), `src/lib/types.ts`, `src/lib/layout.ts` (new), `src/lib/seat-utils.ts`, `src/lib/seed.ts`, `src/lib/store.ts`, `src/lib/db.ts`, `src/lib/i18n.ts`, `src/components/demo/LayoutPreview.tsx` (new), `src/components/demo/BulkLayoutWizard.tsx` (new), `src/components/demo/RowLayoutEditor.tsx` (new), `src/components/demo/SeatMapRowRenderer.tsx` (new), `src/components/demo/RangeActionBar.tsx` (new), `src/components/demo/SeatMapView.tsx`, `src/components/demo/BlockEditorCard.tsx`, `src/components/demo/SettingsView.tsx`, `src/components/demo/DemoApp.tsx`, `src/components/demo/DashboardView.tsx`, `src/components/demo/StudentsView.tsx`, `src/components/demo/FeesView.tsx`, `src/components/app/OnboardingWizard.tsx`, `docs/PROGRESS.md`, `docs/ROADMAP.md`.
- **Build**: `npx tsc --noEmit && npm run build` PASS (0 errors). Routes: `/`, `/_not-found`, `/admin`, `/app`, `/demo`, `/login`.
- **Next**: Muse applies `supabase/migrations/0005_block_layout.sql`, verifies demo & live seat maps visually (double opposite-facing, cabin, single, bulk wizard, range select), then deploys & pushes.

---

## 2026-12-30 — Phase 6 complete: premium UI redesign + EN/Hinglish toggle + full responsive polish (agy)
- **Design system (warm paper editorial, zero AI slop)**:
  - Palette in `src/app/globals.css`: warm paper background `#FAF7F2`, white card surface `#FFFFFF`, soft sand `#F4EFE6`, ink `#1C1917`, body `#44403C`, muted `#57534E` (AA+ contrast on white & warm paper), hairline warm border `#E7E2D9`, brand deep teal `#0F766E` / `#115E59`, amber accent `#B45309` used sparingly.
  - Typography via `next/font/google` in `src/app/layout.tsx`: `Inter` (`--font-inter`) for UI/body and `Fraunces` (`--font-fraunces`, `.font-display`) for editorial display headings. Zero added dependencies.
  - Colour-blind friendly seat map statuses in `SeatMapView.tsx`: distinct border style/thickness (dashed free, solid occupied, thick amber expiring, thick rose expired, hatched blocked) + distinct shape indicators (hollow ring, solid circle, rotated diamond, rounded square, ban icon) + text labels.
- **Language toggle (`EN | Hinglish`)**:
  - Default language: **English (`en`)**; toggle persists in `localStorage` key `seatsetu_lang` and updates `document.documentElement.lang` in `useEffect` (hydration-safe, zero mismatch).
  - Created `src/lib/i18n.ts` (typed `en` + `hinglish` dictionary covering landing, auth, onboarding, billing/trial/paywall, app shell, dashboard, seat map, students, student form, fees, waiting list, reports, settings, blocks, WhatsApp template card, admin dashboard, and aria-labels), `src/components/LanguageProvider.tsx`, and `src/components/LanguageToggle.tsx` (`EN | Hinglish` segmented control).
  - Updated `src/lib/types.ts` with `Language = "en" | "hinglish"` and `src/lib/date.ts` `formatDueBadge(iso, lang?)` (optional `lang` parameter).
  - Toggle placed consistently on landing header, login header, onboarding header, paywall header, admin header, app/demo top bar, and mobile More sheet.
  - **Grep audit**: ran `grep -rnE "karein|hoga|nahi|hai|din bache|jhanjhat|chahiye|mahine|bhejein|khatam|khaali" src/app src/components` — **0 leaked hardcoded UI strings** (only match is `WaitingListView.tsx:196`, which is the intentional `lang === "hinglish"` WhatsApp message branch). Exceptions kept as-is: seed/demo names, owner WhatsApp template content (`src/lib/seat-utils.ts`), UPI ID (`gpslabs@slc`), and plan names `Basic` / `Pro`.
- **Responsive navigation & layout**:
  - Mobile (<768px): redesigned cluttered 7-tab bottom bar into **5 clean primary tabs** (`Home`, `Seats`, `Students`, `Fees`, `More`) with `min-h-[56px]` tap targets, active top bar indicator, `pb-safe` safe-area padding, and `pb-28` main content clearance. Tapping **More** opens a bottom sheet with Waiting List, Reports, Settings, Plan & billing (live mode), full-width Language toggle, Home link, and Logout/Reset.
  - Tablet (768px–1023px): compact 76px fixed icon rail on the left with all 7 tabs + Plan/Logout/Reset controls.
  - Desktop (≥1024px): full 240px sidebar with library info card, Plan button (live mode), and Logout/Reset.
  - Modals (`Modal.tsx`): bottom sheet with grab indicator on mobile, centered dialog on `sm:`+.
  - Tables (`StudentsView.tsx`, `AdminDashboard.tsx`): horizontal scroll container on desktop/tablet, clean card lists on mobile; seat map grids scroll inside their block card without page-level horizontal overflow.
- **Functionality freeze respected**: no schema, DB, auth, Google login, or UPI (`gpslabs@slc`) behaviour changed.
- Dependencies: none added (`next/font/google` built-in).
- Files touched: `src/lib/types.ts`, `src/lib/i18n.ts` (new), `src/lib/date.ts`, `src/app/globals.css`, `src/app/layout.tsx`, `src/app/page.tsx`, `src/components/LandingView.tsx` (new), `src/components/LanguageProvider.tsx` (new), `src/components/LanguageToggle.tsx` (new), `src/components/Icons.tsx`, `src/components/Logo.tsx`, `src/components/Modal.tsx`, `src/components/auth/LoginView.tsx`, `src/components/app/OnboardingWizard.tsx`, `src/components/app/TrialBanner.tsx`, `src/components/app/PlanPicker.tsx`, `src/components/app/PaywallView.tsx`, `src/components/app/AppShell.tsx`, `src/components/admin/AdminDashboard.tsx`, `src/components/demo/DemoApp.tsx`, `src/components/demo/DashboardView.tsx`, `src/components/demo/SeatMapView.tsx`, `src/components/demo/StudentsView.tsx`, `src/components/demo/StudentFormModal.tsx`, `src/components/demo/FeesView.tsx`, `src/components/demo/WaitingListView.tsx`, `src/components/demo/ReportsView.tsx`, `src/components/demo/SettingsView.tsx`, `src/components/demo/BlockEditorCard.tsx`, `src/components/demo/WhatsAppTemplateCard.tsx`, `docs/PROGRESS.md`, `docs/ROADMAP.md`.
- Build: `npx tsc --noEmit && npm run build` PASS (0 errors). Routes: `/`, `/_not-found`, `/admin`, `/app`, `/demo`, `/login`.
- Next: Muse visually verifies across breakpoints (360, 390, 768, 1024, 1440), then deploys & pushes.

---

## 2026-12-30 — Payment UPI ID live (Muse)
- Guru ne Gps Labs UPI ID diya: gpslabs@slc. src/lib/billing.ts
  PAYMENT_UPI_ID me set kiya, build pass, Vercel production redeploy.
  Ab Plan lein / paywall par Basic 499 / Pro 999 ka UPI pay button
  seedha is ID par payment kholega (payee name: Gps Labs - SeatSetu).
  Payment ke baad activation admin dashboard se manual rahega.

---

## 2026-12-30 — Google login LIVE (Guru setup + Muse verify)
- Guru ne Google Cloud OAuth client banaya (Web application, redirect URI
  Supabase callback) aur Supabase Dashboard me Google provider enable karke
  Client ID/Secret save kiya. Skip nonce checks OFF, allow users without
  email OFF rakha.
- Muse ne verify kiya: auth settings me google=true, authorize endpoint
  accounts.google.com par sahi client_id + redirect_uri ke saath 302 deta
  hai. Google login ab live hai.
- Guru se galti se Supabase OAuth Server (auth app) ON ho gaya tha; Muse ne
  config.toml me auth.oauth_server.enabled=false karke config push se use
  band kar diya (humare kaam ka nahi tha).
- Bacha: payment UPI ID (Gps Labs handle), pehli library demo. Domain
  paying customers ke baad.

---

## 2026-12-30 — Live signup test PASS (Muse)
- Test account (Muse mailbox) se live Supabase par signup kiya: confirmation
  email aaya, redirect seatsetu.vercel.app par tha. Email confirm karke
  login, test library create, subscription trigger se 14-din trial auto
  (trial end 2027-01-13), RLS me owner ko sirf apni 1 library dikhi,
  is_admin() test user ke liye false. Test library + user baad me delete
  karke data saaf kar diya (libraries 0).
- Google login: code + guide ready, Guru ko Google Cloud OAuth + Supabase
  provider enable karna bacha hai. Payment UPI ID Guru dega (Gps Labs naam
  ka handle soch raha hai).

---

## 2026-12-30 — GitHub private repo + pending launch items (Muse)
- Guru ke kehne par poora project GitHub private repo Guru934/seatsetu me
  push kiya (initial commit, Phase 1-5). .env.local, .vercel, node_modules,
  .next, logs gitignore me hain; secret scan clean tha.
- Bacha hua: Google OAuth setup (Guru ko Google Cloud + Supabase dashboard
  me ek baar karna hai, guide docs/GOOGLE-LOGIN-SETUP.md), payment UPI ID
  (Guru Gps Labs naam ka UPI banane ka soch raha hai; milte hi
  src/lib/billing.ts PAYMENT_UPI_ID me lagega), live signup test.
- Domain paying customers ke baad lena hai (Guru decision).

---

## 2026-12-30 — Phase 5 complete: direct plan picker + /admin dashboard (agy)
- **A. Direct Plan Button & Shared PlanPicker**:
  - Created `src/components/app/PlanPicker.tsx` exporting reusable `PlanPicker` and `PlanPickerModal` (Basic ₹499/mo, Pro ₹999/mo, selectable cards, short features). Shows `upi://pay` button with chosen plan amount when `PAYMENT_UPI_ID` is set, otherwise `"Payment ke liye Gps Labs se sampark karein."` with note that remaining trial days carry over to paid period. No fake UPI/contact.
  - Updated `src/components/app/PaywallView.tsx` to reuse `<PlanPicker />` (zero duplication).
  - Updated `src/components/app/TrialBanner.tsx` with `"Plan lein"` button (responsive at ~380px width).
  - Updated `src/components/demo/SettingsView.tsx` & `src/components/demo/DemoApp.tsx` to show **Plan & Subscription** section (plan badge, status, days left, expiry, `"Plan lein / Upgrade karein"` / `"Renew / Upgrade karein"` button) in live mode only (`/demo` untouched).
  - Updated `src/components/app/AppShell.tsx` to wire `PlanPickerModal` and moved `subscriptionSummary` `useMemo` above early returns (fixes Rules of Hooks ordering).
- **B. Admin Dashboard (`/admin`)**:
  - Created `supabase/migrations/0004_admin.sql` (**NOT applied** — Muse will apply): `public.admin_users` (RLS on, no client policies, seeded `gurugovind6516@gmail.com`), `public.is_admin()` (`security definer`, `stable`, safe `search_path`), idempotent `admin_select_*` policies on all 7 tables, and `admin_update_subscriptions` ONLY on `public.subscriptions` (owners remain SELECT-only).
  - Added `AdminLibraryRow`, `AdminDashboardSummary`, `AdminDashboardData` to `src/lib/types.ts`.
  - Created `src/lib/admin.ts`: `checkIsAdmin`, `loadAdminDashboard` (5 parallel queries — libraries, subscriptions, students, payments using `paid_on`, blocks — aggregated client-side, no N+1), `activateLibraryPlan` (`greatest(now, trial_ends_at, current_period_end) + 1 month`), and `extendLibraryTrial` (`+7 days`).
  - Created `src/components/admin/AdminDashboard.tsx` & thin route `src/app/admin/page.tsx`: auth redirect to `/login`, non-admin guard (`"Ye page sirf admin ke liye hai"` + logout), 6 summary cards, search + status filter chips (`Sab/Trial/Paid/Expired`), responsive desktop table + mobile cards, and action buttons (`Basic +1m`, `Pro +1m`, `Trial +7d`) with confirm modal & feedback banner.
  - Updated `docs/ADMIN.md` with `/admin` usage, dashboard activation flow, SQL to add/remove admin emails, and kept the old SQL guide as backup.
- Dependencies: none added.
- Files touched: `supabase/migrations/0004_admin.sql` (new), `src/lib/types.ts`, `src/lib/admin.ts` (new), `src/components/app/PlanPicker.tsx` (new), `src/components/app/PaywallView.tsx`, `src/components/app/TrialBanner.tsx`, `src/components/app/AppShell.tsx`, `src/components/demo/DemoApp.tsx`, `src/components/demo/SettingsView.tsx`, `src/components/admin/AdminDashboard.tsx` (new), `src/app/admin/page.tsx` (new), `docs/ADMIN.md`, `docs/PROGRESS.md`, `docs/ROADMAP.md`.
- Build: `npx tsc --noEmit && npm run build` PASS (0 errors). Routes: `/`, `/admin`, `/app`, `/demo`, `/login`.
- Pending external steps: Muse applies `supabase/migrations/0004_admin.sql` in Supabase and deploys/pushes.

---

## 2026-12-30 — Phase 4.5 complete: trial, paywall, Google login UI, forgot password, landing polish (agy)
- 14-day free trial & subscription system (manual UPI model, no gateway):
  - Created `supabase/migrations/0003_subscriptions.sql` (**NOT applied** — Muse will apply in Supabase): `public.subscriptions` table (`library_id` PK/FK, `plan` check `trial/basic/pro`, `trial_ends_at`, `current_period_end`, `created_at`/`updated_at`), `updated_at` trigger, `SECURITY DEFINER` trigger creating a 14-day trial on new library insert, and backfill for existing libraries. RLS enabled with **SELECT-only** owner policy (no INSERT/UPDATE/DELETE policies so owners cannot extend their own plan).
  - Added `SubscriptionPlan`, `SubscriptionStatus`, `SubscriptionInfo` to `src/lib/types.ts`.
  - Added `src/lib/subscription.ts` (`getSubscriptionSummary` deriving status, days remaining, expiry date, `isExpiringSoon`).
  - Added `src/lib/billing.ts` with empty `PAYMENT_UPI_ID = ""` (no fake UPI ID), plan pricing constants, and `getSubscriptionUpiUrl`.
  - Updated `src/lib/db.ts` to load subscription safely (handles missing table gracefully before `0003` is applied).
  - Added `src/components/app/TrialBanner.tsx` (shows "Free trial: X din bache hain", switches to prominent amber banner at ≤3 days) and `src/components/app/PaywallView.tsx` (Basic ₹499/mo, Pro ₹999/mo, data-safe note, logout button, conditional UPI link or "Payment ke liye Gps Labs se sampark karein"). Wired into `src/components/app/AppShell.tsx` only — `/demo` is untouched.
  - Added `docs/ADMIN.md` (Hinglish guide + SQL snippets for viewing status, activating Basic/Pro 1 month, extending trial, RLS note).
- Google login: added "Google se login karein" button + divider in `src/components/auth/LoginView.tsx` calling `signInWithOAuth` (`provider: "google"`, `redirectTo: origin + "/app"`). Shows friendly Hinglish error if provider isn't enabled yet. Created `docs/GOOGLE-LOGIN-SETUP.md` (step-by-step Hinglish setup guide; **Guru needs to complete Google Cloud OAuth + enable Google provider in Supabase Dashboard**).
- Forgot password & recovery: added "Password bhool gaye?" flow in `LoginView.tsx` (`resetPasswordForEmail` with `redirectTo: origin + "/login"`) and recovery mode (`PASSWORD_RECOVERY` event / URL hash `type=recovery`) with new password form (`updateUser({ password })` → `/app`).
- Landing polish: updated pricing card CTAs in `src/app/page.tsx` to link to `/login` with clear "14 din free trial, card nahi chahiye" copy, keeping `/demo` as secondary link.
- Dependencies: none added. Domain work: skipped as requested.
- Files touched: `supabase/migrations/0003_subscriptions.sql` (new), `src/lib/types.ts`, `src/lib/billing.ts` (new), `src/lib/subscription.ts` (new), `src/lib/db.ts`, `src/components/app/TrialBanner.tsx` (new), `src/components/app/PaywallView.tsx` (new), `src/components/app/AppShell.tsx`, `src/components/auth/LoginView.tsx`, `src/app/page.tsx`, `docs/ADMIN.md` (new), `docs/GOOGLE-LOGIN-SETUP.md` (new), `docs/PROGRESS.md`, `docs/ROADMAP.md`.
- Build: `npx tsc --noEmit && npm run build` PASS (0 errors).
- Pending external steps: Muse applies `0003_subscriptions.sql` in Supabase; Guru configures Google OAuth provider (`docs/GOOGLE-LOGIN-SETUP.md`) and later adds real `PAYMENT_UPI_ID` in `src/lib/billing.ts`. No deploy/push/migration-apply done.

---

## 2026-12-30 — Phase 4 started: Vercel production deploy live (Muse)
- Guru ne Phase 4 start karne ko kaha. Domain wala doubt clear kiya: SaaS me
  EK hi domain hota hai sab libraries ke liye (jaise seatsetu.in), har
  library ke liye alag domain NAHI kharidna padta — har owner usi site par
  apne email se login karke sirf apni library dekhta hai (RLS isolation).
  Baad me chaahe to har library ko free subdomain (libraryname.seatsetu.in)
  ya paid custom domain add-on de sakte hain.
- Vercel production deploy LIVE: https://seatsetu.vercel.app
  (deployment seatsetu-86chxtvgh-gpslabs.vercel.app, build pass, landing
  verify ki). NEXT_PUBLIC_SUPABASE_URL + ANON_KEY production env me set kiye
  (.env.local se, values print nahi ki).
- Supabase auth config update: site_url https://seatsetu.vercel.app,
  redirect allow list me seatsetu.vercel.app/** + localhost:3000/**
  (supabase/config.toml banaya, config push se apply; email confirmation
  pehle jaisa ON raha). Isse signup confirmation email ka link ab live
  site par aayega, localhost par nahi.
- Login abhi email + password hai, Google login abhi NAHI hai. Google
  login ke liye Google Cloud OAuth client + Supabase me enable karna
  hoga (Guru ke Google account se ek baar setup), phir LoginView me
  "Google se login" button add hoga.
- Phase 4 bacha hua: custom domain kharidna (ek, Guru approval + payment),
  Google login, 14-din trial + subscription payment collection
  (Razorpay/UPI decision), pehli 5 libraries ko demo/onboarding, feedback.
- Next: Guru live site par signup -> onboarding -> /app test kare.

---

## 2026-12-30 — Phase 3 complete: WhatsApp templates, UPI pay, reports, overdue handling (agy)
- WhatsApp reminder template customizable: added `WhatsAppTemplateCard.tsx` inside Settings with Hinglish default template, clickable placeholders (`{name}`, `{amount}`, `{library}`, `{upi}`, `{dueDate}`), Reset Default button, and live preview. `getWhatsAppReminderUrl` / `renderWhatsAppMessage` in `src/lib/seat-utils.ts` now drive all `wa.me` links across Fees, Dashboard, and Students.
- UPI payment: added `getUpiPayUrl` (`upi://pay?pa=...&pn=...&am=...&cu=INR&tn=...`) in `src/lib/seat-utils.ts`; reminder messages automatically include UPI ID + `upi://pay` link when `upiId` is set. Added a direct **UPI Pay** link button on each student card in `FeesView.tsx`. No QR library added (link only, per scope).
- Monthly report & CSV export: added `src/lib/reports.ts` and `src/components/demo/ReportsView.tsx` (new Reports tab in `DemoApp.tsx` sidebar & mobile nav) showing month picker, collected (with UPI/Cash split), pending & overdue, naye students, chhode hue students, shift-wise occupancy bars, and browser-download CSV exports for Students and Payments. Tracked left/inactive students via `leftDate` + `leftStudents` in both demo (`localStorage`) and live (`db.ts` soft-delete via `status = 'inactive'`).
- Student expiry & auto due date: added `resolveMonthlyDueDate` in `src/lib/date.ts` to auto-calculate monthly cycle due date from admission date when missing (applied on load in `store.ts` & `db.ts`, and on save in `StudentFormModal.tsx`). Added highlighted Overdue alert banner + list on `DashboardView.tsx`, and Overdue highlight + filter chip on `StudentsView.tsx`.
- Migration created (NOT applied): `supabase/migrations/0002_phase3.sql` adds `libraries.whatsapp_template` (text) and `students.left_date` (date). Muse should apply this migration in Supabase before testing template persistence & left-student tracking in `/app`.
- Dependencies: none added.
- Files touched: `supabase/migrations/0002_phase3.sql` (new), `src/lib/types.ts`, `src/lib/date.ts`, `src/lib/seat-utils.ts`, `src/lib/reports.ts` (new), `src/lib/seed.ts`, `src/lib/store.ts`, `src/lib/db.ts`, `src/components/Icons.tsx`, `src/components/demo/WhatsAppTemplateCard.tsx` (new), `src/components/demo/ReportsView.tsx` (new), `src/components/demo/SettingsView.tsx`, `src/components/demo/FeesView.tsx`, `src/components/demo/DashboardView.tsx`, `src/components/demo/StudentsView.tsx`, `src/components/demo/StudentFormModal.tsx`, `src/components/demo/DemoApp.tsx`, `docs/PROGRESS.md`.
- Build: `npx tsc --noEmit && npm run build` PASS (0 errors).
- Next: Muse applies `0002_phase3.sql` in Supabase and verifies `/app` + `/demo`.

## 2026-12-30 — Supabase live + Phase 3 dispatched (Muse)
- Guru ne supabase login kiya; Muse ne terminal se seatsetu project banaya
  (Mumbai region, ref ubwqdibessdjycjfmmif), migration 0001 apply kiya,
  URL + anon key .env.local me daale. RLS verify: anon ko data nahi dikhta.
- Dev server restart, /login /app /demo teeno 200.
- Phase 3 agy ko dispatch (fresh session, gemini-helium-medium):
  WhatsApp template customizable, UPI link message me, monthly report + CSV,
  overdue highlight. Prompt: docs/phase3-prompt.txt, log: docs/phase3.log.
- Usage dispatch par: 5-hour 88%, weekly 67% remaining.


## 2026-12-30 — Vercel project created (Muse, terminal se)
- Guru ke kehne par terminal se try kiya: Vercel CLI pehle se logged in tha
  (guru934, team gpslabs, tableleaf-qr project maujood).
- SeatSetu ka alag Vercel project ban gaya: gpslabs/seatsetu, folder link ho gaya.
  Deploy abhi nahi kiya (Phase 4 me hoga, Guru approval par).
- Supabase CLI/token PC par nahi hai; Guru ko ek baar login karna hoga,
  uske baad Muse terminal se project + SQL setup karega.


## 2026-12-30 — Phase 2 complete: Supabase backend + owner auth (agy)
- Installed `@supabase/supabase-js` (only added dependency; no `@supabase/ssr` needed).
- SQL & Docs: created `supabase/migrations/0001_init.sql` (6 tables: `libraries`, `blocks`, `shifts`, `students`, `payments`, `waiting_list`, indexes on FKs, partial unique index preventing active seat+shift double-booking, full RLS policies for owner isolation) and Hinglish-friendly `supabase/README.md` + `.env.local.example` (`.env*.local` already gitignored).
- Data layer: added `src/lib/supabase.ts` (`isSupabaseConfigured`, `getSupabaseClient` returning `null` in demo mode) and `src/lib/db.ts` (`loadLibraryState`, `createLibraryFromOnboarding`, `saveSettings`, `upsertStudent`, `deleteStudent`, `recordPayment`, `addWaitingEntry`, `removeWaitingEntry` mapping DB rows ↔ `AppState`).
- Auth & Onboarding UI: added `/login` (`src/app/login/page.tsx`, `src/components/auth/LoginView.tsx`), `/app` (`src/app/app/page.tsx`, `src/components/app/AppShell.tsx`), and `src/components/app/OnboardingWizard.tsx`. Updated `src/components/demo/DemoApp.tsx` with optional `mode="supabase"`, async persistence handlers, and Logout button (`IconLogOut` in `src/components/Icons.tsx`).
- Demo mode (`/demo`) remains completely unchanged and public; `/app` guards on auth in Supabase mode and guides setup when env vars are missing.
- Files touched: `.env.local.example` (new), `supabase/migrations/0001_init.sql` (new), `supabase/README.md` (new), `src/lib/supabase.ts` (new), `src/lib/db.ts` (new), `src/components/auth/LoginView.tsx` (new), `src/components/app/OnboardingWizard.tsx` (new), `src/components/app/AppShell.tsx` (new), `src/app/login/page.tsx` (new), `src/app/app/page.tsx` (new), `src/components/demo/DemoApp.tsx`, `src/components/Icons.tsx`, `package.json`, `package-lock.json`, `docs/PROGRESS.md`, `docs/PHASE-NOTES.md`.
- Build: `npx tsc --noEmit && npm run build` PASS (0 errors, no env vars set).
- Next: Guru creates Supabase project `seatsetu`, runs `0001_init.sql`, pastes URL + anon key into `.env.local`, and tests `/login` → onboarding → `/app`.

## 2026-12-30 — Phase 1.5 complete: configurable seats & library settings (agy)
- Data model (`src/lib/types.ts`): added `LibrarySettings`, `Block`, `ShiftConfig`, `SeatRef`; migrated `Student` & `PaymentRecord` seat identity to `blockId + seatNumber` (`seatId = "${blockId}:${seatNumber}"`); added `"disabled"` to `SeatStatus`.
- Seed & Store (`src/lib/seed.ts`, `src/lib/store.ts`): default settings = 1 block `Hall A` (prefix `""`, start `1`, 40 seats, 8/row), shifts Morning 06:00–12:00 ₹600 / Evening 12:00–18:00 ₹600 / Full Day 06:00–22:00 ₹1000, UPI ID `nalandalibrary@upi`. Storage key bumped to `seatsetu_demo_state_v2` with strict shape validation that resets old/invalid state to seed.
- Pure helpers (`src/lib/seat-utils.ts`): block seat generation, display labels (`prefix + number`), dynamic totals/enabled/free counts, grouped free-seat picker helper, shift timing/fee helpers, UPI-aware WhatsApp reminders, and safety-check helpers for block resize/delete, shift delete, and seat disable.
- New Settings tab (`SettingsView.tsx`, `BlockEditorCard.tsx`, `IconSettings` + `IconBan` in `Icons.tsx`): edit library profile & UPI ID; add/edit/delete blocks (name, prefix, start, count, seats/row); toggle individual seats disabled/enabled; edit/delete/restore shifts & default fees. Safety warnings block shrinking/deleting blocks or shifts (or disabling seats) that have students, listing affected students.
- Updated `SeatMapView.tsx` (block-wise sections, `gridTemplateColumns` = `seatsPerRow`, greyed striped blocked seats), `DashboardView.tsx` (dynamic totals & shift cards), `StudentFormModal.tsx` (`<optgroup>` seat picker grouped by block showing only free seats for selected shift, fee prefilled from shift `defaultFee`), `StudentsView.tsx`, `FeesView.tsx`, `WaitingListView.tsx`, `DemoApp.tsx`, and one feature line in `src/app/page.tsx`.
- Files touched: `src/lib/types.ts`, `src/lib/seat-utils.ts`, `src/lib/seed.ts`, `src/lib/store.ts`, `src/components/Icons.tsx`, `src/components/demo/BlockEditorCard.tsx` (new), `src/components/demo/SettingsView.tsx` (new), `src/components/demo/SeatMapView.tsx`, `src/components/demo/DashboardView.tsx`, `src/components/demo/StudentFormModal.tsx`, `src/components/demo/StudentsView.tsx`, `src/components/demo/FeesView.tsx`, `src/components/demo/WaitingListView.tsx`, `src/components/demo/DemoApp.tsx`, `src/app/page.tsx`, `docs/PROGRESS.md`, `docs/PHASE-NOTES.md`.
- Build: `npx tsc --noEmit && npm run build` PASS (0 errors).
- Next: Phase 2 — Supabase backend, owner auth, RLS, and onboarding wizard.

## 2026-12-30 — Docs system + Phase 1.5 taiyaari (Muse)
- Guru ke kehne par `AGENTS.md` (repo root), `docs/ROADMAP.md`,
  `docs/PROGRESS.md` banaye. AGENTS.md me Guru ka Scope-of-Changes rule
  highest priority par rakha, file-structure rules aur workflow likha.
- Seat configurability ka design ROADMAP me likha: blocks/zones, seat
  numbering prefix, disabled seats, configurable shifts/fees. Phase 1.5
  isi par hoga — owner khud apni library ke hisaab se seats change karega.
- Next: Phase 1.5 agy ko dispatch (fresh session).

## 2026-12-30 — Phase 1 complete (agy, Muse supervised)
- Folder `~/Projects/seatsetu` banaya, `docs/BRIEF.md` likha, git init.
- agy session 1 (gemini-helium-medium, medium effort): Next.js 16 + TS +
  Tailwind v4 scaffold, landing page, /demo app — dashboard, shift-wise
  seat map (40 seats), students CRUD, fees + wa.me WhatsApp reminders,
  waiting list, realistic Patna seed (Nalanda Self-Study Library,
  Musallahpur Hat, 28 students), localStorage persistence, reset demo.
- Build: `npx tsc --noEmit && npm run build` PASS (agy report + log
  `docs/phase1.log`, notes `docs/PHASE-NOTES.md`).
- agy usage: dispatch par 5-hour 100% / weekly 70% bacha tha;
  Phase 1 ke baad 5-hour 96% / weekly 69%. Sirf ~4% 5-hour limit laga.
- Known limitation: seat count abhi seed me fixed 40 hai →
  Phase 1.5 me configurable hoga (Guru ki requirement).
- Supervisor check cron har 20 minute: `seatsetu-agy-supervisor`.
