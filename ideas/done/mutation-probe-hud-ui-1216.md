---
status: done
added: 2026-12-16
priority: low
sim: no
---

# Mutation probe of hud and ui helper tests

Method: apply one hand mutation to a pure module, run only its test file, expect red, `git checkout` the mutation away (script kept in
scratch only, never committed). 35 mutations over 8 modules (kit-names skipped: recent changes; status-icons and guide-data not reached).
Test files extended: stun-bar-geometry, cancel-window, action-bar-cooldown, banner-lanes, assist-label (all `*.test.ts` beside the module).

| module | mutation | first run | test added |
| --- | --- | --- | --- |
| stun-bar-geometry | gap 1 to 2 | red | |
| stun-bar-geometry | mirror `team !== 0` to `=== 0` | red | |
| stun-bar-geometry | drop the `Math.min(1, ...)` fill clamp | green | fill 2 equals fill 1 width |
| stun-bar-geometry | pulseMinAlpha 0.45 to 0.4 | green | `stunPulseAlpha(0)` is 0.45 |
| stun-bar-geometry | drop the negative-tick wrap | green | tick -1 equals tick 24 |
| hit-tier-label | 'Super' to 'Ultra'; NaN fallback 0 to 1; ceil to round; drop the isFinite stun guard | red x4 | |
| cancel-window | `left < 0` to `<= 0`; `!== prev` to `> prev` | red x2 | |
| cancel-window | drop the zero-window guard (NaN fraction) | green | window 0 gives fraction 0 |
| cancel-window | text keyed on `left > 0` not `open` | green | open with 0 left reads "Cancel 0" |
| cast-lock | drop min(1); drop totalTicks finite check; drop totalTicks > 0 | red x3 | |
| action-bar-cooldown | `p < 0.125` to `<=` | green | p 0.125 has 12 points |
| action-bar-cooldown | `p < 0.375` to `< 0.4` | green | p 0.39 lies on the bottom edge |
| action-bar-cooldown | reduced shade; disabled no flash; `flashAgeMs <= 0` | red x3 | |
| banner-lanes | compactCard dropped; fightYields `&&` to `\|\|`; introClockStart max to min; centreBusy `\|\|` to `&&` | red x4 | |
| banner-lanes | `waited >= max` to `>` | green | cap is used up after exactly max ticks |
| banner-lanes | drop `Math.max(0, dt)` | green | negative dt never gives time back |
| assist-label | label text; drop enabled gate; step 0 vs 1; drop wrap | red x4 | |
| assist-label | count fallback `?? 0` to `?? 1` | green | unknown hero count is 0 |
| assist-label | name fallback `String(variant + 1)` to `String(variant)` | green | none: unreachable, no hero has a fourth variant (equivalent mutant) |
| stun-secs | NaN text; drop max(0); `> 0` to `>= 0`; ceilSecs max; ceil to floor | red x5 | |

Second run with the new cases: every mutation red except the equivalent one. Each new case was proved red with the mutation and green without.
