---
status: done
priority: low
added: 2026-12-10
---

# Bench heal AI: hero-aware retune (dark)

Added `ARCADE_AI_BENCH_HEAL_SKIP` (empty) in `arcade-ai.ts`; `benchHeal` (`arcade-kit.ts`) refuses when `ArcadeView.selfHero` (new optional field, `observation.ts`) is listed. Flag stays false, goldens unchanged, no SIM_VERSION bump. Tests in `arcade-bench-heal.test.ts`.

Measurement: 2v2, 16 seeds, seed sets 1 and 5000, flag on vs off (estimates, about +-3pp noise). Flag on: set 1 ouroth +5.1 only; set 5000 abyssor -7.8, sindarosa -6.2, lavax +5.4. The sets disagree, so it is noise. With skip {ouroth, abyssor, sindarosa, lavax}: set 1 abyssor -5.1, set 5000 abyssor -7.3, pax +5.5: no improvement. Verdict NO-GO, skip list left empty, flag off. Parent: [support-bench-heal](../brainstorm/support-bench-heal.md).
