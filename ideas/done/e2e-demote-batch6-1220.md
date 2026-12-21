---
status: done
added: 2026-12-20
priority: high
class: process
---
# e2e-demote-batch6-1220

Demote low-value e2e specs to P2 (sprite-sheets, arcade-stage-floors, trap-art, first-run-hint, own-element-fx, stage-hazards, perf, playtest-replay) to shrink the important nightly tier.

## Outcome

Demoted to P2: sprite-sheets, arcade-stage-floors, first-run-hint, own-element-fx, stage-hazards, perf, playtest-replay; trap-art's P1 override (World Tour lead hero traps) also set to P2. perf keeps its P0 override (menu loads without Phaser), so perf.spec stays in the important set. None of the files is the only KO/online/snag/super coverage. Important tier serial seconds: 2157 (73 files) -> 1634 (66 files). Repo tier tests: 18 files, 144 tests green.
