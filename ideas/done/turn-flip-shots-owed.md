---
status: done
priority: medium
added: 2026-11-30
sim: no
size: small
parent: turn-flip-squash
---
# Turn-flip real-game screenshots owed

turn-flip-squash (done) owes real-game screenshots of the flip. The spec `tests/e2e/turn-flip-shots.spec.ts` was committed unverified on branch worktree-agent-a3b2d8295bdf7c8ac (73d6ca396, never merged) and is listed as owed in tools/ci/owed-reruns.json. Bring the spec onto main, run it through the e2e router, read the frames, record whether the flip reads correctly.

## Progress
- DONE: spec run via the router and verdict recorded (attempt 2 below, PC job 20261130-150746-short-046efc, flip reads correctly).
- 2026-11-30 attempt 1: `pnpm e2e -- tests/e2e/turn-flip-shots.spec.ts` via router: PC job 20261130-105818-short-e057fe lost (rc 93, overlapped a unit job, memory pressure), then PC unreachable, exit 94, no Mac fallback. No frames captured, so whether the flip reads correctly is UNKNOWN. Spec brought onto main from 73d6ca396 (unrun). Rerun when the PC is up: `SHOT_DIR=<dir> pnpm e2e -- tests/e2e/turn-flip-shots.spec.ts`, read turn-flip-narrowest.png and turn-flip-after.png, then `pnpm idea:move`. Also clears the owed entry in tools/ci/owed-reruns.json.
- 2026-11-30 attempt 2: PC job 20261130-150746-short-046efc, 1 passed (exit 0). Frames read. turn-flip-narrowest.png: the boar is squashed to a narrow front-on sliver at full height with shadow and Hide ring intact, no tearing or pop. turn-flip-after.png: boar restored to full width, now facing the opposite way (right), same scale and position. Verdict: the flip reads correctly. Owed entry cleared in tools/ci/owed-reruns.json.

## Outcome

Done. `tests/e2e/turn-flip-shots.spec.ts` passed on the PC (job 20261130-150746-short-046efc, exit 0), frames read, verdict: the flip reads correctly; owed entry cleared in tools/ci/owed-reruns.json. The "OPEN slice" bullet was stale.
