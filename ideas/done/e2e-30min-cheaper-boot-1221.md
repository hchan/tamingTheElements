---
status: done
added: 2026-12-21
size: M
priority: high
sim: no
class: chore
---

# Make each e2e page boot cheaper

## Outcome

**Declined 2026-12-24 (year-end triage). The 20% boot target is not proven, and the rest is test-only work that players never see.**

What exists on main, all for test builds only:
- Sounds are not preloaded unless `?ff=audio` ([e2e-boot-defer-audio-1223](../done/e2e-boot-defer-audio-1223.md), `src/game/assets/load-list-audio-defer.test.ts`).
- Large portraits and unused art are skipped ([e2e-arena-map-pack-lazy-1223](../done/e2e-arena-map-pack-lazy-1223.md), `src/game/assets/load-list-arena-packs.test.ts`).

Measured:
- Click to arena ready, median of 4 boots: 2988 ms before and 1785 ms after the last skip (source: e2e-arena-map-pack-lazy-1223; single runs on a busy PC).
- Against the earlier baseline of 2025 to 2068 ms ([e2e-arena-boot-cut-1223](../done/e2e-arena-boot-cut-1223.md)) the same 1785 ms is about 12% lower (arithmetic). The runs were not held to one load or base, so neither figure proves 20%.
- The nightly important tier took 15m09s of Playwright time on 2026-12-24 at cc8b603, 175 tests (source: `pnpm nightly:status`). That is inside the 30 minute goal. The full tier was not timed for this triage.
- Tried with no gain: defence chunk prefetch (below), HTTP/2 ([e2e-boot-http2-1223](../done/e2e-boot-http2-1223.md)), skipping the WebGL probe (e2e-arena-boot-cut-1223). A bundled test server was already in place ([e2e-boot-s5-bundle-server-1223](../done/e2e-boot-s5-bundle-server-1223.md)).

Still not done: S4 (start the arena build while the last assets load; expected 0.15 to 0.3 s, estimate) was never tried. To pick this up again, take S4 and measure it with `tests/e2e/boot-profile.spec.ts`, several repeats before and after on a quiet PC.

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

Progress 2026-12-23: S1 measure DONE (tests/e2e/boot-profile.spec.ts, P2); slices S2-S5 below, not implemented.

## S1 measure (2026-12-23, e2e-30min-cheaper-boot-1221): where one boot spends its time

Probe: `tests/e2e/boot-profile.spec.ts` (P2 tier, long gate, not in the nightly important set; no src marks: browser Resource/Navigation timing, a 5 ms sampler of the existing `__TTE__` hook, `#menu`, `#game canvas`). 3 boots of the menu (`/`) and 3 of the arena demo (`/?ff=arenaDemo&manual=1&seed=7`), fresh context each, PC SwiftShader short lane, PC load about 12.9 at the time (2 other jobs). `e2e ran on: PC (queue job raw-20261223-072355-short-9681f9, short lane, sha 2cd123d = snapshot of HEAD 80d2855) -> exit 0`; `PC e2e 20261223-072355-short-9681f9 2cd123d short x1: 1 passed`. Raw table: `.scratch/remote-e2e/20261223-072355-short-9681f9/`. One job only: numbers are 3 boots, ms since navigation start, min-max.

| Phase (arena demo boot) | start-end ms | cost ms |
|---|---|---|
| navigation response | 0-4 | 4 |
| scripts fetched + app JS up (`__TTE__` hook; 41 script requests, unbundled) | 4-250 | 57-249 |
| Phaser boot to canvas (lazy phaser chunk fetch + WebGL init) | 266-456 | about 100-210 after hook |
| Preload, images: fx (96 files, 5.2 MB) | 273-942 | about 500-670 |
| Preload, images: map (50 files, 6.6 MB) | 655-977 | queued behind fx |
| Preload, images: floor + background (7 files, 5 MB) | 812-1092 | queued behind map |
| Preload, audio (35 files, 2.3-2.5 MB) | 812-1396 | tail: last to finish |
| Preload total (first asset to last asset end) | 273-1396 | 770-930 |
| Arena create + views (last asset end to `viewsReady`) | 1042-1906 | 510-720 |
| Total boot to match ready | 0-1761..1906 | 1760-1910 |

Menu boot (`/`): `#menu` element at 14 ms, interactive (menu buttons, `__TTE__` hook) at 41-82 ms. The menu is not a cost centre; every second of boot is the match path (the menu path never loads Phaser or the 207 assets).

Top 3 cost centres (arena boot, of about 1.8 s):
1. Preload about 0.8-0.9 s (46%): 173 images + 35 audio, 24 MB, in one 6-connection HTTP/1.1 queue (map starts at 655 ms only after fx is under way; audio ends last, 0.2-0.45 s after the last image). Many of these (the 50 world-map files, menu key art, 18 root images) are not used by the arena.
2. Arena create + views about 0.5-0.7 s (30%): runs strictly after Preload ends (texture upload to SwiftShader GL, view build); nothing overlaps it with the load tail.
3. Scripts + Phaser boot to canvas about 0.27-0.46 s (18%): 41 unbundled script requests plus the lazy Phaser chunk, serialised before the first asset request.

Caveats: single PC job under load 12.9; the e2e server is not the production bundle (41 scripts), so script cost is an upper bound; Resource end times are network-end, not decode; audio decode time is hidden inside the audio tail.

### Proposed S slices (target: at least 20% off boot, about 0.4 s of 1.8 s)

- S2 "skip unused packs per scene" (files: `src/game/scenes/Preload.ts`, `src/game/assets/load-list.ts` plus a test). Approach: in dev/test builds only (`flags`), when `?ff=arenaDemo` (or any `ff` that goes straight to the Arena), load only the arena packs and skip `img/map` (50 files, 6.6 MB) and menu art; Board/Tour loads its own pack lazily if a texture is missing. Expected saving 0.25-0.4 s (fewer requests ahead of floor/background/audio in the queue). Risk: medium; a spec that jumps from the demo arena into the map would find missing textures (lazy load in Board plus a repo test listing per-scene keys).
- S3 "test-build audio deferral" (files: `Preload.ts`, the audio loader under `src/game/audio/`, a fixture in `tests/e2e/support/`). Approach: audio is the last asset to finish (0.2-0.45 s past the images); in test builds load audio after PRELOAD_READY (or only with `?audio=1`), opted in by arcade-audio specs. Expected saving 0.2-0.4 s on most specs. Risk: medium; specs asserting sound events must opt in (needs a `git grep` list first).
- S4 "overlap arena build with the preload tail" (files: `src/game/scenes/Arena.ts`, `Preload.ts`). Approach: start sim/world creation and the lazy chunks (defence view, terrain) when the image queue drains, not after audio and PRELOAD_READY. Expected saving 0.15-0.3 s of the 0.5-0.7 s. Risk: higher (init ordering in the Arena scene). First add a finer per-step mark inside Arena create in test builds (S4a).
- S5 "fewer, larger requests for the e2e server" (files: `playwright.config.ts` webServer or the vite config for the e2e server, no src). Approach: serve the production bundle (about 6 scripts, not 41) and, if the server supports it, HTTP/2 or higher per-host concurrency. Expected saving 0.1-0.25 s of script cost plus a shorter asset queue. Risk: low for players (none), medium for test config (risk row; every spec boots through it, needs a full gate:commit).

S2 and S3 together cover the 20% bar (0.45-0.8 s); S5 is the cheapest to try. Nothing here is implemented.

Progress 2026-12-23 (e2e-boot-s5-bundle-server-1223): S5 moot, the e2e webServer already runs tools/ci/e2e-server.ts = `vite build --mode test` + `vite preview`; the 41 scripts are its rollup chunks, not unbundled modules. No config change, no PC run.
Progress 2026-12-23 (e2e-boot-s2-skip-packs-1223): S2 mostly already on main (arenaPacksOnly/deferUnusedArt skip map Large, victory, pria, corners; audio deferred unless ?ff=audio; tests in src/game/assets/load-list-arena-packs.test.ts). Re-measured boot-profile on main c83e009 (3 arena boots): arena views ready 1231-1534 ms (S1: 1761-1906), pack.img end 788-968 ms, arena images 16 packs-files 12.9 MB. Left in a direct-to-arena boot: img/map 27 files 1.8 MB (fighter sheets for any picked hero), img/menu 1.6 MB, fx 5.1 MB. A further skip would save under 1.8 MB of 13 MB (inside noise) and needs a per-match hero list plus lazy load in CharacterView, so NO src change committed. `e2e ran on: PC (queue job raw-20261223-215954-short-1c4a28, short lane, sha e69b3fe, 2026-12-23T14:00-08:00) [MISMATCH: tested e69b3fe (snapshot base c83e009), HEAD is c83e009; the only diff was the uncommitted scaffolded idea file] -> exit 99; spec itself 1 passed`. No after run (no src change).

Progress 2026-12-23 (e2e-trim-ability-fx-1223): ability-fx.spec.ts is already rotated and trimmed (bdcaeb6f7, f8b92f899, a998a299e); e2e-durations.json (426 s) is stale. Measured on the PC: default day 5 tests 50.1 s (a0874ca); pinned set (TTE_E2E_ABILITY_FX_DAY=20447) 3 tests 31.1 s (3.6 + 10.1 + 13.1). Only candidate (fold the 3.6 s snag test into the chips test) is about 12%, under the 20% bar, so NO spec change committed. `e2e ran on: PC (queue job raw-20261223-221108-short-d98a5c, short lane, sha d1ba818, 2026-12-23T14:11-08:00) [MISMATCH: tested d1ba818 (snapshot base 11da274), HEAD is 11da274; only diff was the uncommitted scaffolded idea file] -> exit 99; spec itself 3 passed`.
Progress 2026-12-23 (e2e-trim-hero-facing-sweep-1223): hero-facing-sweep.spec.ts is already rotated and trimmed (recorded 1021 s is stale); measured 2 passed in 45 s (zephra 36.5 s boot-bound). No spec change. `e2e ran on: PC (queue job raw-20261223-220303-short-b7c513, short lane, sha 94374a1, 2026-12-23T14:09-08:00) [MISMATCH: snapshot base 11da274 vs HEAD 11da274, only uncommitted idea files differ] -> exit 99; spec itself 2 passed`.
