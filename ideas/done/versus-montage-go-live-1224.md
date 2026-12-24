---
status: done
priority: medium
added: 2026-12-24
sim: no
size: M
---

# versus-montage-go-live-1224

Goal: Players see the versus and match-end montage and the hero-select backdrop. All are built and wired but only behind the dev-only flag ff=vsMontage. Remove the flag so they always run; reduced motion keeps the still version. Installed splash art only, no new art. Update the flag tests, online-quick-kit.ts and any docs/TESTING.md flag row.

Files: src/game/platform/flags.ts, src/game/app/vs-montage-wire.ts, src/ui/screens/hero-select-backdrop.ts, src/game/app/arcade-versus.ts, src/game/app/tour-cards.ts, src/game/app/online-quick-flow.ts, src/game/app/online-quick-deps.ts, tests/e2e/vs-montage-steps.spec.ts

Test: src/game/app/vs-montage-wire.dom.test.ts, src/ui/screens/hero-select-backdrop.dom.test.ts, src/game/app/tour-cards-montage.dom.test.ts and src/game/app/online-quick-montage.dom.test.ts run with no flag in the URL and expect the montage or backdrop; they fail on main.

Acceptance: Real-game screenshots of hero select, Versus loading, a win and a loss are readable; no added wait before a match; the code half of splash-and-montage-art is recorded as done.

## Outcome (2026-12-24)

The `vsMontage` flag is gone: the versus and match-end montage (Versus, World Tour, Online) and the hero-select backdrop are always on. Reduced motion shows the still version, and nothing waits on the montage.

Tests: `src/game/app/vs-montage-wire.dom.test.ts`, `src/ui/screens/hero-select-backdrop.dom.test.ts`, `src/game/app/tour-cards-montage.dom.test.ts` and `src/game/app/online-quick-montage.dom.test.ts` run with no flag (12 of 12 failed on the old source). `tests/e2e/vs-montage-steps.spec.ts` takes real-game shots into `.scratch/vs-montage-shots/` (hero select, Versus loading, win, loss, tour ending).

Reading of the shots: all headings and hero names are readable. The art is subtle on Versus loading and hero select; follow-up in [montage-art-barely-visible](../brainstorm/montage-art-barely-visible.md). No real-game shot of the online result screen was taken. The code half of [splash-and-montage-art](../brainstorm/splash-and-montage-art.md) is done; the art half stays with the art session.
