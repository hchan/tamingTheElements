---
status: in-progress
added: 2026-12-17
priority: medium
---
# own-element-fx reduced-motion red (nightly 8ba063d)

Nightly on 8ba063d failed `tests/e2e/own-element-fx.spec.ts:105` ("reduced motion: a static glow: ages advance but the drawn parts do not change"); no idea or known-red entry existed.

## Result: flake, no code change

Rerun on the PC with `pnpm e2e -- tests/e2e/own-element-fx.spec.ts --repeat-each 5`: 35 passed, 0 failed (7 tests x 5; the :105 test passed 5 of 5).
e2e ran on: PC (queue job raw-20261217-093238-short-2f0faf, short lane, sha 506c995 = snapshot of HEAD 949e277) -> exit 0

The failing assertion was not captured (no active-count vs part-count evidence), so the cause is unconfirmed. Suspect: the foe stepping onto its own patch changing the active count, or the part count while reduced. If it recurs, capture the probe values in the failure message first.
