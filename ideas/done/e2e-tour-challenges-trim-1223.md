---
status: done
added: 2026-12-23
priority: high
size: S
sim: no
class: chore
---
# Trim the three tour-challenges specs (full e2e under 30 min)

Files: tests/e2e/tour-challenges-ladder.spec.ts, tour-challenges-survival.spec.ts, tour-challenges-daily.spec.ts (one test each; 67 s, 47 s, 39 s = 153 s). Each takes 2 unconditional page.screenshot calls nothing asserts: gate them behind SHOT_DIR as earlier trims did. Then step to the KO and result instead of polling, keeping every expect. Never edit tests/e2e/support.

Acceptance: same tests and assertions, green twice, summed time 30%+ below the before runs. Note: tour-challenges-survival:29 was flaky last night; do not make it worse.

## Outcome

The 6 unconditional screenshots in the three specs are now saved only when SHOT_DIR is set; every expect is unchanged. The specs already stepped to the KO and result, so there was no polling to remove.
PC e2e, 2 repeats each (sum of the 3 specs): before 86.0 s and 68.3 s (mean 77.2 s); after 63.4 s and 54.9 s (mean 59.2 s), 23% lower. Daily fell about 18 s to 8 s; ladder (22-27 s) and survival (25-27 s) barely moved because their time is arena load and fight stepping. The 30% target was not reached; a further cut needs a change to the arena or fight stepping (follow-up). Green 6/6 twice; check:pc exit 0.
