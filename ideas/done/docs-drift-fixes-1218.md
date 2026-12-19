---
status: done
sim: no
added: 2026-12-18
priority: medium
---

# Docs drift fixes found by docs-claims tests (1218)

Four doc-vs-code drifts that the docs-claims tests in `tests/repo/` surfaced. Each was re-checked with grep on main on 2026-12-18 and is still open.

## Drifts

1. `docs/ARCHITECTURE.md` line 94 says `cooldownIdx(id, slot)` has "slot 0 primary, 1 secondary, 2 Capture" (three slots). Code: `ABILITY_SLOTS = 4` in `src/core/sim/state.ts:7`.
2. `docs/PARITY.md` row V05 (line 96) and `docs/ARCHITECTURE.md` lines 396-429 say a 1280x720 arena. Code: `DEFAULT_ARENA` in `src/core/sim/world.ts` is 1280x620 (play field under a 100 px HUD). The V05 "legacy" column may keep 1280x720; the port column must say 1280x620. The ARCHITECTURE lines describe the logical canvas, so check each before editing.
3. `docs/ONLINE-MEASURE.md` line 44 says "rollback window 6". Code: `ROLLBACK_WINDOW = 8` in `src/core/net/limits.ts:2`. Check whether the sample numbers were measured at 6 (then say so) or need a re-run.
4. `docs/CC-ANIMATION-AUDIT.md` stops at status id 22 (static). Code: `StatusId.blinded = 23` (`src/core/sim/systems/status.ts:36`), and `src/game/hud/status-icons.ts` has the HUD words `BLIND` (line 118) and `FROZEN` (line 119) that the audit does not list.

## Fix

- Edit each doc to match the code truth above (add a row for id 23 `blinded` and the BLIND and FROZEN chips to the audit).
- Find the matching docs-claims test (`tests/repo/architecture-doc-claims.test.ts`, `architecture-docs-claims.test.ts`, `cc-animation-audit-doc.test.ts`, `animation-art-docs-claims.test.ts`, and the PARITY and ONLINE-MEASURE doc tests) and flip its drift comment or `it.fails` to a plain passing assertion.
- No code under `src/` changes; docs and test comments only.

## Acceptance

- The four docs state the code values (4 slots, 1280x620, window 8, id 23 with BLIND and FROZEN).
- `pnpm exec vitest run tests/repo` docs-claims tests pass, and `pnpm gate:fast` is green.
