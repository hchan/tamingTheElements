---
status: in-progress
added: 2026-12-17
priority: low
size: S
sim: no
---

# REPO-MAP and FUN-DESIGN cite dead test file names

`docs/REPO-MAP.md` named `action-bar-kits-shot.spec.ts` (deleted in 293e6dc06) and `docs/FUN-DESIGN.md` cited a nonexistent `sim.property.test.ts`. Point them at `kit-names.test.ts` and `src/core/sim/systems/arcade/stun-properties.test.ts` (its fuzz covers "no stun chain past COMBO_STUN_CAP_TICKS"), and pin it: `tests/repo/repo-map.test.ts` and `tests/repo/doc-test-names.test.ts` check every backticked `*.spec.ts` / `*.test.ts` in `docs/*.md` (not WEBRTC-PLAN.md, not `docs/design/*`) is a tracked file. Docs and tests only.
