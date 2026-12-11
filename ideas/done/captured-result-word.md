---
status: done
sim: no
size: S
added: 2026-12-08
---

# Result page says "Captured"

src/game/app/flow.ts shows `Captured {name}!` on the result page; players must never see Capture (Snag replaces it).
Change to `Snagged {name}!`, add a dom test, and extend tests/repo/no-banned-words.test.ts to scan src/game/app.
