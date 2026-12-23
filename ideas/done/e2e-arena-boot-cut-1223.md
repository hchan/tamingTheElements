---
status: done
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

## Outcome

No safe cut found; nothing shipped (negative result, phase table in .scratch/boot-phases.md, measured on the PC short lane).
Click-to-arena-ready (4 boots, median): before 2068 ms and 2025 ms (two identical runs, PC e2e jobs 091345-short-10604e and
091523-short-b4bd12); with the WebGL probe skipped in test builds 2025 ms (job 091832-short-66721c), i.e. unchanged, so it was reverted:
the ~700 ms first-GL-context cost only moves from the probe to Phaser's own context. The round intro is not in the arena-ready window
(manual stepping), and lazy view chunks load at 939-1051 ms, before the asset packs. Remaining time is the image/snd packs and their
texture upload (load-list.ts and Preload.ts, owned by queued branches) and the first GL context (hardware ANGLE A/B idea).
Follow-up filed: ideas/in-progress/e2e-arena-map-pack-lazy-1223.md.
