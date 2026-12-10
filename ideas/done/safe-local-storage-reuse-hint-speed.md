---
status: done
added: 2026-12-08
sim: no
size: S
---

# Reuse safeLocalStorage in first-run-hint and battleSpeed

local-save-store.ts documents safeLocalStorage() as the one copy of the localStorage guard, yet first-run-hint.ts and fixed-step-driver.ts (battleSpeed) keep their own. Replace both with safeLocalStorage(); add a battleSpeed test for a throwing getter. Leave touch-layout.ts alone.
