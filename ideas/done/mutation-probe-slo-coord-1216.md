---
status: done
added: 2026-12-16
priority: medium
sim: no
---

# Hand-mutation probe of slo-logic, coord-tick, pool-disk, pool-battery

Same method as mutation-probe-ci-pure-1216: one mutation per row, only the module's own repo tests run (slo-*, coord-tick*, pool-disk + pool-check, pool-check + battery-floor-docs), reverted by `git checkout`. Rows that were green got a case in tests/repo/ci-pure-mutation-probes-2.test.ts, red under the mutation (checked by running that file alone) and green without it.

| Module | Mutation | Before | Test added |
| --- | --- | --- | --- |
| slo-logic | levelFor `>= escalate` to `>` | red | |
| slo-logic | nightly late `ageH >` to `>=` | green | pending exactly maxRunH |
| slo-logic | merge `min >` to `>=` | green | lock exactly mergeLockMin |
| slo-logic | lanes stuck `>=` to `>` stuckMin | green | stuck exactly stuckMin |
| slo-logic | gate place `>` to `>=` 30 min | green | exactly 30 min ok |
| slo-logic | detect `ageMs >` to `>=` | green | exactly maxAgeMs |
| slo-logic | isAcked `<=` to `<` | red | |
| slo-logic | push exit 22 warn to breach | red | |
| slo-logic | late missed drop `1 +` | red | |
| slo-logic | rest `<= nowMs` to `<` | green | slot judged exactly restWaitH after |
| slo-logic | gate `s + HOUR_MS > nowMs` to `>=` | green | none (equivalent: top slot starts at or before now) |
| slo-logic | gate `hours > slotLastHour` to `>=` | green | 22:00 slot counts |
| coord-tick | load `l1 >= 28` to `>` | green | load1 28 |
| coord-tick | starved `n > STARVED_MAX` to `>=` | green | 2 candidates starved |
| coord-tick | SLO warn exit 30 to 31 | red | |
| coord-tick | stale move `n !== '0'` dropped | green | `stale-ideas 0` prints nothing |
| coord-tick | countCandidates `n > 0` to `> 1` | red | |
| coord-tick | DIAGNOSE 22 text case | green | exit 22 verdict |
| coord-tick | `Math.max(sloBad.length, 1)` to 0 | green | warn with no SLO lines says 1 |
| coord-tick | countMerges sha `{4,40}` to `{1,40}` | green | 3-char stamp unknown |
| coord-tick | agentCountsLine `slug ?? ''` to `'x'` | green | empty and missing slug |
| pool-disk | low `<` to `<=` | red | |
| pool-disk | emergency `<` to `<=` | red | |
| pool-disk | `Math.min(1, want)` to 2 | red | |
| pool-disk | parseWant `[1-9]\d*` to `\d*` | red | |
| pool-disk | `1048576` to `1000000` | red | |
| pool-disk | df column 3 to 2 | red | |
| pool-disk | freeGb drop `fake !== ''` | green | empty override ignored |
| pool-battery | `<=` to `<` floor | red | |
| pool-battery | verdict drop `pct !== undefined` | green | none (equivalent: `undefined <= 20` is false) |
| pool-battery | regex `\d{1,3}` to `{1,2}` | green | 100% |
| pool-battery | `platform !== 'darwin'` flipped | red | |
| pool-battery | fake `/^\d+$/` unanchored | green | `12abc` unreadable |
| pool-battery | fake empty check dropped | green | none (host dependent: only differs when pmset runs) |

First run used a glob that matched no files (vitest exits 0), so all slo and coord rows read green; they were rerun with real file lists.
