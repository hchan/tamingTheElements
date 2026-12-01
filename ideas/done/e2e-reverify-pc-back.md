---
status: done
added: 2026-12-01
---

# Re-verify PC-less fixes on main via the e2e router (e2e-reverify-pc-back)

Results (all headless, short lane on the PC, one run at a time):

| Spec | Result | e2e ran on |
|---|---|---|
| arcade-tag.spec.ts x3 (before fix) | picker Tab-order test 3/3 green (d27cb7df1 holds); 2v2 red at the KO live-region line (spec ~136), 23 of 24 pass | PC (job 20261201-201957-short-2cdab8, short lane) -> exit 1 |
| arcade-tag.spec.ts 2v2 x5 (spec fix v1: MutationObserver log) | 2 of 5 green; 3 red from PC load (page.goto / arena ready timeouts, PC load1 up to 50) and one KO line still unseen | PC (job 20261201-203313-short-500fac, short lane) -> exit 1 |
| arcade-tag.spec.ts 2v2 x5 (spec fix v2: log plus a rendered frame per poll, 10 s) | 4 of 5 green; the one red is "arena ready" timeout at load1 42.8, not the assertion | PC (job 20261201-205549-short-ce9d63, short lane) -> exit 1 |
| online-lobby-demo.spec.ts (lobby "Old" row) | 2 passed | PC (job 20261201-212235-short-ca7c76, short lane) -> exit 0 |
| idle-motif.spec.ts x5 | 20 passed | PC (job 20261201-213513-short-5d512d, short lane) -> exit 0 |
| guide.spec.ts + help-shot.spec.ts | 2 passed | PC (job 20261201-213812-short-75f5af, short lane) -> exit 0 |

Help shot (1280x720 full page) reads clearly: numbered how-to-fight list, key-cap action bar, Trap and Element listed. guide.spec.ts takes no screenshot, so there is no Guide Trap-card shot to judge.

Cause of the 2v2 red: the live-region line "Sindarosa is down. Pax steps in." is throttled by the announcer (1.5 s minimum gap after the tag-back line) and a "Healed." line can take the region first, so a poll of the current text misses it. The spec now records every text the regions hold and renders a frame per poll.
