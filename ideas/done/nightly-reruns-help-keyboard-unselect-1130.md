---
status: done
size: S
added: 2026-11-30
---
# Rerun the night's red specs on the PC and record the verdicts

From the 2026-11-29 night "Do next": rerun on the PC via the router (`--pc-only`) `tests/e2e/help-controls.spec.ts`, `tests/e2e/hero-unselect.spec.ts`, `tests/e2e/keyboard.spec.ts` (the `#help` no-trap test). Each spec: 3 repeats. Any that pass 3 of 3 are flakes: say so; any that fail get a fix in the same branch (view or test only, no src/core). Report the `e2e ran on:` lines. No known-red.json edits (held by another builder). No laptop gates.

Done: merged on main as 5204d3446 Merge Help chips e2e expects 3x2 grid (nightly-reruns-help-keyboard-unselect-1130).
