---
status: in-progress
added: 2026-12-23
priority: high
size: S
sim: no
class: e2e-trim
---

# Cut remaining arena-boot time in test builds

Owner goal: full e2e at most 30 min. On a quiet PC most per-test cost is arena boot (menu, Fight, round intro, arena ready),
about 2-4 s per test. After the audio and Large-portrait packs are skipped (queued elsewhere), find where the rest goes
(round-intro length, scene create, fonts, shader compile) and cut the biggest safe piece for test builds only.
Production unchanged; no src/core edits; do not touch load-list.ts or Preload.ts.

Acceptance: before and after arena-ready medians from tests/e2e/boot-profile.spec.ts, a test that fails without the cut.
