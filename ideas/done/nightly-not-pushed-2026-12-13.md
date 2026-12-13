---
status: done
added: 2026-12-13
priority: high
---
# Nightly NOT PUSHED 2026-12-13

Cause: tonight's full e2e at 9c1acb0 had two new reds: tests/e2e/a11y-features.spec.ts:117 (key rebinding; expected slot3 "3", got "9") and tests/e2e/help-controls.spec.ts:33 (help height 2034 > 2000).
Both were already fixed on main (idea a11y-rebind-slot3-red; d9f2abba2 raised the help budget to 2100).
Plan: rerun both specs twice on current main through the PC router; change no code if green.

## Verdict
Both specs green on main c95f3b6 (HEAD 300cc20): two PC router runs, 14 passed 0 failed each (jobs short-8989df and short-202e47). Neither spec is in known-red.json. No code change needed; next push slot should go through.
