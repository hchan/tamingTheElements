---
status: done
added: 2026-12-16
sim: no
priority: medium
---

# known-red records cleanup (from audit 1216)

Audit found no entry to remove; both are valid (file and title exist, idea file exists). Fixes needed:

- cutin.spec.ts lavax entry: idea ideas/done/e2e-b6284cd-arena-ready-timeouts.md is done but no commit fixed the timeout. Next: add `test.setTimeout(180_000)` (as for idle-aura, hit-feel-capture) and repeat-run on the PC, then drop the entry.
- roster24-pick.spec.ts zephra entry: same idea, same state. Next: same 180 s timeout plus repeat run, then drop the entry.
- Both: point `idea` at a live (non-done) idea or reword the note so the done-idea link is not read as a fix.

The json edit is a separate builder (tools/ci/known-red.json is shared).
