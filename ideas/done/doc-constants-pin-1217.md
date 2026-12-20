---
status: done
added: 2026-12-17
priority: medium
size: S
sim: no
---
# Pin DETERMINISM.md stun-cap constants to code

Scanned ARCHITECTURE, DETERMINISM, PARITY and TESTING numbers against `src/core`. Drift found: the SIM_VERSION 104 and 118 notes quoted
`JUGGLE_STUN_STEP` 6, `COMBO_STUN_CAP_TICKS` 120 and `SUPER_COMBO_STUN_CAP_TICKS` 80, while code now has 4, 60 and 66. The docs now state
the current values; `tests/repo/determinism-stun-cap-doc.test.ts` pins them (and `STUN_IMMUNE_TICKS`).

Closed 2026-12-19: shipped in de1a84030
