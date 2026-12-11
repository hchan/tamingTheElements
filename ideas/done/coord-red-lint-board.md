---
status: done
added: 2026-12-10
priority: high
---

# Clear the reds the full-lint PC gate exposed

The `--full` PC gate (pc-gate-full-lint) found reds that changed-file lint had hidden on main.

What shipped: removed 5 unnecessary type assertions in src/game/app/board-run.ts; `dailyShareLine` in src/game/app/daily-challenge.ts uses `String(Math.round(...))`; src/ui/screens/team-stack.ts reads `getPrefs().reduceMotion` instead of the raw `prefers-reduced-motion` query (the reduce-motion source guard failed), and its dom test stub now answers the reduce query.
