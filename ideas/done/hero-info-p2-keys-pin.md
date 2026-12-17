---
status: done
added: 2026-12-12
priority: medium
---

# Hero info: pin Player 2 key labels to P2_BINDINGS

The hero panel shows Player 2's keys as literals (`SLOT_KEYS` 'U'/'O', `TRAP_KEY_P2` 'M' in `src/ui/screens/hero-info.ts`). Nothing ties them to `P2_BINDINGS` in `src/game/input/local-two.ts`; `hero-info.test.ts` compares them to the same literals. Part of [action-bar-rethink-hero-kits](../in-progress/action-bar-rethink-hero-kits.md) WP4 (P1 half: [hero-info-keys-from-bindings](../done/hero-info-keys-from-bindings.md)).

- **Test:** `tests/repo/hero-info-p2-keys.test.ts` (new; tests/repo may import src/game/input): `SLOT_KEYS[0][1]`, `SLOT_KEYS[1][1]`, `TRAP_KEY_P2` equal `codeLabel` of `P2_BINDINGS.slot1[0]`, `slot2[0]`, `trap[0]` (mirror `tests/repo/help-controls-p2.test.ts`).
- **Comments:** hero-info.ts lines 78-79 are two stacked doc comments on one export; keep one, and say it repeats `P2_BINDINGS` because `src/ui` may not import `src/game/input` (`.dependency-cruiser.cjs`), not "P2 has no binding table".
- **Acceptance:** test passes; editing `P2_BINDINGS.trap` alone fails it; typecheck and lint clean; no runtime change. Size S, no sim.
