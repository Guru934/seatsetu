# AGENTS.md — SeatSetu engineering rules

Every agent (agy, Codex, Muse) working in this repo MUST follow this file.
Supervisor: Muse. Owner: Guru (Gps Labs). Product brief: `docs/BRIEF.md`.
Roadmap: `docs/ROADMAP.md`. Live status: `docs/PROGRESS.md` — update it after every task.

## 1. Scope of Changes (Highest Priority)

Aim for small, focused commits by default so changes are easy to review. However prioritize engineering quality over diff size, and never force a small patch when a broader solution is technically superior.

**Go small:** Use a localized fix or addition when it solves the problem cleanly without adding technical debt.

**Go big:** Use a rewrite, new architecture, reusable module, or meaningful cleanup when it clearly improves the long-term health of the codebase. Propose the plan and get user approval before starting a broad rewrite or refactor.

If any other section or external workflow rule conflicts with this section, this section wins.

## 2. File structure

```
seatsetu/
  AGENTS.md              <- this file (rules for every agent)
  docs/
    BRIEF.md             <- product brief, phases, supervisor loop
    ROADMAP.md           <- detailed roadmap, decisions, seat-configuration design
    PROGRESS.md          <- live progress log (append after every task)
    PHASE-NOTES.md       <- latest phase summary from implementer
    phaseN-prompt.txt    <- exact prompt given to agy for phase N
    phaseN.log           <- agy run log
  src/
    app/                 <- Next.js routes only (page.tsx, layout.tsx, globals.css)
      page.tsx           <- landing page
      demo/page.tsx      <- demo app entry
    components/          <- reusable UI (Logo, Modal, Icons)
      demo/              <- demo-app views (DashboardView, SeatMapView, ...)
    lib/                 <- pure logic, no React
      types.ts           <- all shared types
      seed.ts            <- demo seed data
      store.ts           <- persistence (localStorage now, Supabase in Phase 2)
      seat-utils.ts      <- seat/shift/fee status rules
      date.ts            <- date + money formatting helpers
  public/                <- static assets
```

Rules:
- Routes stay thin: page.tsx composes components, logic lives in `src/lib`.
- One component per file, named in PascalCase, matching the export.
- Shared types only in `src/lib/types.ts`. No duplicate type definitions.
- No business logic inside JSX; compute in `src/lib` helpers, render in components.
- New feature = new file in the right folder, not a bigger existing file.
  If a file crosses ~400 lines, split it by responsibility.
- Keep dependencies minimal: next, react, tailwind. Adding any dependency
  needs supervisor approval recorded in PROGRESS.md.

## 3. Product rules that must never break

- Seats are CONFIGURABLE per library (see ROADMAP "Seat configuration design").
  Never hardcode seat count, numbering, shifts, or fees in components.
- Shift overlap: `full_day` conflicts with `morning` and `evening`;
  `morning` + `evening` may share one physical seat.
- Every button must work. No placeholder pages, no dead links.
- Mobile-first: owner uses a phone. Test layouts at ~380px width mentally.
- Hinglish-friendly copy for owner-facing text; English for technical terms.
- No secrets/API keys in code. No git push, no deploy without Guru's approval.

## 4. Workflow per task

1. Read AGENTS.md + docs/ROADMAP.md + docs/PROGRESS.md before coding.
2. Work only inside this folder.
3. After coding: `npx tsc --noEmit && npm run build` must pass.
4. Append a dated entry to docs/PROGRESS.md: what changed, files touched,
   build result, usage/limit notes, next step.
5. Final message: short summary + build result. No long essays.

## 5. Context & limit discipline

- One phase = one fresh agent session. Do not carry huge context across phases;
  the docs above are the memory.
- If context gets long mid-task: finish current file, update PROGRESS.md with
  exact pending work, stop cleanly. Supervisor starts a fresh session.
- Supervisor checks agy 5-hour/weekly usage before every dispatch and keeps
  each task bounded so one session cannot burn the whole limit.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
