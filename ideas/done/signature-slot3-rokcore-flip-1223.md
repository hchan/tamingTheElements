---
status: done
added: 2026-12-23
priority: medium
sim: yes
parent: signature-slot3-rokcore
---
# Rokcore Stone Husk go-live (slot 3)

Goal: flip `STONE_SHELL_ENABLED` and `ARCADE_AI_SHELL_ON`, bump SIM_VERSION, re-measure (1v1 and 2v2, 16 seeds; GO = no hero moves 5pp or more), re-record goldens and baselines, Help lists rokcore, update the dark-flags ledger. Parent: [signature-slot3-rokcore](../brainstorm/signature-slot3-rokcore.md).

## Outcome

NO-GO, flip not landed (2026-12-23, SIM_VERSION 174, main 0a67d71). `STONE_SHELL_ENABLED` and `ARCADE_AI_SHELL_ON` were both set true in a worktree and measured against a flag-off record of the same tree (`balance:compare --ruleset arcade`, default 24-hero 1v1, 16 seeds, 4416 matches per run, scripted Normal AI). The flip was then reverted; no SIM bump, no golden or baseline re-record.

| Mode | Largest move | Others |
|---|---|---|
| 1v1, 16 seeds | rokcore 46.5% -> 54.3%, +7.8 pp (FAIL, bar is 5 pp) | next largest -1.3 pp (durrok, hyalia, kindrel); stalemates 1 -> 1, timeouts 0 -> 0 |
| 2v2, 16 seeds | not measured: the flag-on run was stopped once 1v1 was NO-GO | the flag-off 2v2 record exists (cost about 25 min under load 20-27) |

Reading: the 2026-12-10/11 measure gave rokcore +3.6 pp 1v1 (16 seeds) and +1.7 pp 2v2 (64 seeds). Now +7.8 pp. 16-seed 1v1 has a standard error near 2.6 pp per hero, so some of this is noise, but the move is about three standard errors and SIM_VERSION moved 166 -> 174 since the old measure (Hard AI changes at 172/173 do not touch Normal). Next step is a 1v1 re-measure at 64 seeds (`--seeds-2v2` does not apply; 1v1 has fixed 16 seeds in `FULL_PARAMS`, so this needs a `--seeds` option or a tree copy with the constant raised), and if it holds, a Rokcore Stone Husk retune (life 300 -> shorter, or cooldown 650 -> longer) before the flip.

Prepared but not committed (all straightforward, redo in minutes): SIM_VERSION 175 changelog line; tests that pin the flags false (`arcade-shell.test.ts`, `trap-shell.test.ts`, `trap-paint-moth.test.ts`, `action-bar-design-claims.test.ts`, `signature-traps-doc-flags.test.ts` eight -> nine live, `design-docs-status-round2.test.ts`, `dark-flags-ledger.test.ts` floor 35 -> 33); remove the two dark-flags rows; `docs/design/signature-traps.md` status line; `docs/design/archon-magic.md` SIM_VERSION line. `enabledSignatureHeroes` needs no code change (it reads `flags.shell`); add a test that `enabledSignatureHeroes()` contains `SHELL_OWNER` once the flag is true. Stale row to fix at flip time: the dark-flags ledger row for `ARCADE_AI_SHELL_ON` says "Flipped live at SIM_VERSION 169" while the flag is false.
