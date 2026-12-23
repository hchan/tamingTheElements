---
status: in-progress
added: 2026-12-21
size: M
priority: high
sim: no
class: chore
---

# Make each e2e page boot cheaper

Goal: spec trims keep failing because page boots dominate (arcade-defence.spec.ts: 6 boots of 4-8 s in a 59 s spec). Merging boots is a dead end, so profile boot (page load to menu/match ready) and cut cost per boot, in test/dev builds only or without player-visible change. Target: boots at least 20% faster for the full e2e at 30 min or less.

## Profile (2026-12-21, PC short lane, scratch spec)

Warm boot to arena ready is only 1.5-1.6 s (cold 2.0 s): goto/JS 0.3 s, Preload of 173 images (24.5 MB) + 35 audio about 0.65-0.8 s, arena build about 0.5 s. The 4-8 s per boot seen in arcade-defence.spec.ts is therefore NOT asset preload; look at what else runs per boot there (lazy arcade chunk, round-1 intro stepping, waits, SwiftShader frame cost under load).
Possible cut, not taken: a test-build manifest subset for Preload (needs a safe per-scene asset list; best case saves about 0.3-0.5 s of about 1.5 s, borderline 20%, and risks missing textures in other specs; audio skip would break arcade-audio specs).
Next step: per-spec `performance.mark` around goto, waitForArena and the first step, to find where the 4-8 s goes.
## Profile 2 (2026-12-22, PC short lane, scratch spec, not committed)

Baseline `e2e -- tests/e2e/arcade-defence.spec.ts`: 5 passed, 54.2 s (tests 7.1, 12.1, 4.6, 4.6, 15.2 s). `e2e ran on: PC (queue job raw-20261222-230337-short-012f33, short lane, sha 831ec21 = snapshot of HEAD 3ccddf2, 2026-12-22T15:08-08:00) -> exit 0`.
Per-phase laps for three demo boots in one test (ms; goto / canvas / arena ready / step(91) / 1 frame / first `arena.defence()`):
- Classic `arenaDemo`: 292 / 229 / 1325 / 14 / 12 / 37. Boot about 1.9 s.
- `arenaDemo,arcade`: 542 / 132 / 1145 / 50 / 132 / 946 and 2147 / 79 / 1121 / 32 / 116 / 888. Boot about 1.9-3.4 s; goto varies (one 2.1 s outlier).
Findings: waitForArena is a constant about 1.1-1.3 s (Preload + arena build, as before); stepping is trivial (5-50 ms); the only extra Arcade cost is the first `defence()` call, about 0.9 s (lazy defence-view chunk load and first view build). Boots are 2-3 s here, not 4-8 s, so the rest of each test's time is test-side (per-test fixture and context, 120-step loops with frame waits in the long tests, the second match load in `trails`, Quit-to-menu teardown), not a shared helper cost. No test-only knob removes the 1.1 s arena wait or the 0.9 s lazy view build without changing Preload or loading the defence chunk eagerly in test builds (which would only move the cost into every Classic boot).
Outcome: no change made; target (20% on arcade-defence) not reached, no safe cut in a shared helper. Left in brainstorm. Candidates for a follow-up: (1) a test-build `modulepreload`/eager import of the defence chunk started during Preload so the 0.9 s overlaps the 1.1 s load (src change, needs a Classic-never-loads check adjusted); (2) per-test teardown and the 12-15 s tests' own phases, measured the same way.

Follow-up 2026-12-22 (e2e-defence-prefetch-1222): tried `if (flags.arcade) void import('../hud/round-view')` at the top of `enterPlay` in src/game/app/main.ts (flag is dev/test only; round-view statically pulls defence-view; Classic untouched). Result on the PC, same snapshot base bd56eaf, short lane, one run each:
- arcade-defence.spec.ts before 47.8 s (earlier baseline 54.2 s), after 57.3 s. Before: `e2e ran on: PC (queue job raw-20261222-232112-short-491f2e ... sha 71602ee = snapshot of HEAD bd56eaf) -> exit 0`; after: `e2e ran on: PC (queue job raw-20261222-233855-short-fc7ced ... sha d541585 = snapshot of HEAD a8fdfd7) -> exit 0`.
- arcade-rounds.spec.ts before 54.3 s, after 37.7 s. Before: `raw-20261222-232254-short-ef071d`, after: `raw-20261222-234825-short-71c9c2`, both exit 0.
The two specs moved in opposite directions by 10 to 17 s (PC load 9-12 and other jobs running), far above the 0.9 s per boot the change could save (about 1.5-3% of a 48 s spec). No gain demonstrable above run-to-run noise, under the 5% bar, so the src change was NOT committed. A real measurement needs per-phase laps (as above) over several repeats, not spec wall time.

Progress 2026-12-23: S1 measure in progress (tests/e2e/boot-profile.spec.ts, P2).
