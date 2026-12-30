---
status: done
added: 2026-12-30
priority: high
class: bug
---

# Two fighters in reach: their damage numbers add into one total

White pops, gold numbers and grey numbers merged by position alone. When two fighters traded blows in reach, the screen showed
one "67" where each had lost 33.

## Outcome

Every number now keeps the id of the fighter who was hit; only that fighter's hits add into it or count towards the cap of four.
Test: `src/game/fx/number-owner.test.ts` (the white and gold cases run real sim events through EventFx and the sink; the gold one
raises the hits to super strength; grey is a model test, as grounded bodies are 80 px apart, past the grey reach).
Screenshot (temporary spec, removed): `.scratch/remote-e2e/20261230-135525-short-2c6514/shots-named/`, two numbers side by side.
