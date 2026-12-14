---
status: brainstorm
added: 2026-12-14
priority: high
---

# cutin and roster24-pick arena-ready timeouts (full run b6284cd)

Full run on b6284cd (job raw-20261214-060829-full-7f501a): cutin.spec.ts:63 (lavax super cut-in) and roster24-pick.spec.ts:12 (zephra pick boots the arena) both time out "waiting for arena ready". Earlier nights fixed the same class with a 180 s timeout (idle-aura, hit-feel-capture, fx-hurl-hoof).

goal: rerun both once through the PC router, decide load-timeout vs a real boot regression (check the zephra and lavax sheets and the arena boot path), and fix or record it. Prefer the 180 s describe timeout only if the arena boot is merely slow under SwiftShader.
files: tests/e2e/cutin.spec.ts, tests/e2e/roster24-pick.spec.ts; src only if a real regression is found
test: pnpm e2e -- those two specs via the PC router, before and after
acceptance: both green on merged main, or recorded in tools/ci/known-red.json with cause and owner
sim: no
