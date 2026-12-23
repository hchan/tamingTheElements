---
status: idea
added: 2026-12-23
priority: high
size: S
sim: no
class: chore
---
# Trim the three tour-challenges specs (full e2e under 30 min)

Files: tests/e2e/tour-challenges-ladder.spec.ts, tour-challenges-survival.spec.ts, tour-challenges-daily.spec.ts (one test each; 67 s, 47 s, 39 s = 153 s). Each takes 2 unconditional page.screenshot calls nothing asserts: gate them behind SHOT_DIR as earlier trims did. Then step to the KO and result instead of polling, keeping every expect. Never edit tests/e2e/support.

Acceptance: same tests and assertions, green twice, summed time 30%+ below the before runs. Note: tour-challenges-survival:29 was flaky last night; do not make it worse.
